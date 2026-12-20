import { Chess } from 'chess.js';

// Only finished standard games: both APIs leave out games in progress by default.
export type SiteAccuracy = { site: 'Chess.com' | 'Lichess'; w: number; b: number };
export type Game = { id: string; url: string; white: string; black: string; ended: number; sans: string[]; siteAccuracy?: SiteAccuracy };

// The site's own accuracy for a game, when it has one: both numbers must be real percentages.
export function siteAccuracy(site: SiteAccuracy['site'], w: unknown, b: unknown): SiteAccuracy | undefined {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  return ok(w) && ok(b) ? { site, w, b } : undefined;
}

const notFound = (site: string, status: number) =>
  new Error(status === 404 ? `${site}: user not found` : `${site}: request failed (${status})`);

export async function lichessGames(user: string, max = 20): Promise<Game[]> {
  const res = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&moves=true&accuracy=true`, {
    headers: { Accept: 'application/x-ndjson' },
  });
  if (!res.ok) throw notFound('Lichess', res.status);
  return (await res.text())
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((g) => g.variant === 'standard' && g.moves && !['created', 'started'].includes(g.status)) // fair play: never a live game
    .map((g) => ({
      id: `li:${g.id}`,
      url: `https://lichess.org/${g.id}`,
      white: g.players.white.user?.name ?? 'Stockfish',
      black: g.players.black.user?.name ?? 'Stockfish',
      ended: g.lastMoveAt ?? g.createdAt ?? 0,
      sans: g.moves.split(' '),
      // only games analysed on Lichess carry an accuracy
      siteAccuracy: siteAccuracy('Lichess', g.players.white.analysis?.accuracy, g.players.black.analysis?.accuracy),
    }));
}

export async function chessComGames(user: string, max = 20): Promise<Game[]> {
  const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`);
  if (!res.ok) throw notFound('Chess.com', res.status);
  const { archives } = await res.json();
  // the current month can be nearly empty, so look at the last two, one request at a time as Chess.com asks
  const months = [];
  for (const url of archives.slice(-2)) {
    const r = await fetch(url);
    if (!r.ok) throw notFound('Chess.com', r.status);
    months.push(await r.json());
  }
  return months
    .flatMap((m) => m.games)
    .filter((g) => g.rules === 'chess' && g.pgn)
    .slice(-max)
    .reverse()
    .flatMap((g) => {
      const chess = new Chess();
      try {
        chess.loadPgn(g.pgn);
      } catch {
        return []; // skip a malformed PGN rather than fail the whole import
      }
      return [{ id: `cc:${g.uuid}`, url: g.url, white: g.white.username, black: g.black.username, ended: (g.end_time ?? 0) * 1000, sans: chess.history(),
        siteAccuracy: siteAccuracy('Chess.com', g.accuracies?.white, g.accuracies?.black) }];
    });
}
