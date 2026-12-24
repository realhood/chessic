import { Chess } from 'chess.js';

// Only finished standard games: both APIs leave out games in progress by default.
export type SiteAccuracy = { site: 'Chess.com' | 'Lichess'; w: number; b: number };
export type Game = { id: string; url: string; white: string; black: string; ended: number; sans: string[]; result?: 'w' | 'b' | 'd'; siteAccuracy?: SiteAccuracy };

// The site's own accuracy for a game, when it has one: both numbers must be real percentages.
export function siteAccuracy(site: SiteAccuracy['site'], w: unknown, b: unknown): SiteAccuracy | undefined {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  return ok(w) && ok(b) ? { site, w, b } : undefined;
}

const notFound = (site: string, status: number) =>
  new Error(status === 404 ? `${site}: user not found` : `${site}: request failed (${status})`);

// A finished standard game from Lichess' JSON, or nothing. Fair play: never a live game.
export function fromLichess(g: any): Game | undefined {
  if (g.variant !== 'standard' || !g.moves || ['created', 'started'].includes(g.status)) return;
  const name = (c: 'white' | 'black') => g.players[c].user?.name ?? (g.players[c].aiLevel ? 'Stockfish' : 'Anonymous');
  return {
    id: `li:${g.id}`,
    url: `https://lichess.org/${g.id}`,
    white: name('white'),
    black: name('black'),
    ended: g.lastMoveAt ?? g.createdAt ?? 0,
    sans: g.moves.split(' '),
    result: g.winner ? (g.winner === 'white' ? 'w' : 'b') : 'd',
    // only games analysed on Lichess carry an accuracy
    siteAccuracy: siteAccuracy('Lichess', g.players.white.analysis?.accuracy, g.players.black.analysis?.accuracy),
  };
}

export async function lichessGames(user: string, max = 20): Promise<Game[]> {
  const res = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&moves=true&accuracy=true`, {
    headers: { Accept: 'application/x-ndjson' },
  });
  if (!res.ok) throw notFound('Lichess', res.status);
  return (await res.text()).split('\n').filter(Boolean).flatMap((l) => fromLichess(JSON.parse(l)) ?? []);
}

export async function lichessGame(id: string): Promise<Game> {
  const res = await fetch(`https://lichess.org/game/export/${id}?accuracy=true`, { headers: { Accept: 'application/json' } });
  if (res.status === 404) throw new Error('Lichess has no game with this link.');
  if (!res.ok) throw notFound('Lichess', res.status);
  const game = fromLichess(await res.json());
  if (!game) throw new Error('Only finished games of standard chess can be analyzed.');
  return game;
}

// Games from a set-up position can't be replayed from the normal start, so they are left out.
const customStart = (chess: Chess) => {
  const fen = chess.getHeaders().FEN;
  return !!fen && fen !== new Chess().fen();
};

export function fromChessCom(g: any): Game | undefined {
  if (g.rules !== 'chess' || !g.pgn) return;
  const chess = new Chess();
  try {
    chess.loadPgn(g.pgn);
  } catch {
    return; // skip a malformed PGN rather than fail the whole import
  }
  if (customStart(chess)) return;
  return { id: `cc:${g.uuid}`, url: g.url, white: g.white.username, black: g.black.username, ended: (g.end_time ?? 0) * 1000, sans: chess.history(),
    result: g.white.result === 'win' ? 'w' : g.black.result === 'win' ? 'b' : 'd',
    siteAccuracy: siteAccuracy('Chess.com', g.accuracies?.white, g.accuracies?.black) };
}

async function chessComJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw notFound('Chess.com', res.status);
  return res.json();
}
const archivesOf = async (user: string): Promise<string[]> =>
  (await chessComJson(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`)).archives;

export async function chessComGames(user: string, max = 20): Promise<Game[]> {
  // the current month can be nearly empty, so look at the last two, one request at a time as Chess.com asks
  const months = [];
  for (const url of (await archivesOf(user)).slice(-2)) months.push(await chessComJson(url));
  return months.flatMap((m) => m.games).filter((g) => g.rules === 'chess' && g.pgn).slice(-max).reverse().flatMap((g) => fromChessCom(g) ?? []);
}

// Chess.com's public API cannot look a game up by its link, only list what a player played, month by month.
const MONTHS = 12;
export async function chessComGame(link: { id: string; daily: boolean }, user: string, onMonth: (month: string) => void): Promise<Game> {
  for (const url of (await archivesOf(user)).slice(-MONTHS).reverse()) {
    onMonth(url.split('/').slice(-2).join('/'));
    const found = (await chessComJson(url)).games.find((g: any) => {
      const l = parseGameInput(g.url);
      return l?.kind === 'chesscom' && l.id === link.id && l.daily === link.daily;
    });
    if (!found) continue;
    const game = fromChessCom(found);
    if (!game) throw new Error('Only finished games of standard chess can be analyzed.');
    return game;
  }
  throw new Error(`Not among ${user}’s games of the last ${MONTHS} months they played. Check the name, or paste the PGN instead (on Chess.com: Share, then PGN).`);
}

export type GameInput = { kind: 'lichess'; id: string; black: boolean } | { kind: 'chesscom'; id: string; daily: boolean } | { kind: 'pgn'; pgn: string };
// What someone pasted: a link to a game, or the game itself as PGN.
export function parseGameInput(text: string): GameInput | undefined {
  const s = text.trim();
  const li = /^(?:https?:\/\/)?(?:www\.)?lichess\.org\/(?:game\/export\/)?([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(\/black)?(?:\/white)?\/?(?:[?#]\S*)?$/.exec(s);
  if (li) return { kind: 'lichess', id: li[1], black: !!li[2] };
  const cc = /^(?:https?:\/\/)?(?:[a-z]+\.)?chess\.com\/(?:[a-z-]+\/)*?(?:(?:analysis\/)?game\/(?:(live|daily)\/)?|(live|daily)\/(?:game\/)?)(\d+)(?:\/[a-z]+)?\/?(?:[?#]\S*)?$/i.exec(s);
  if (cc) return { kind: 'chesscom', id: cc[3], daily: (cc[1] ?? cc[2] ?? '').toLowerCase() === 'daily' };
  if (/^\[\w+ "/.test(s) || /(^|\s)1\.\s*[a-hNO]/.test(s)) return { kind: 'pgn', pgn: s };
}

export function pgnGame(pgn: string): Game {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    throw new Error('These moves could not be read. Copy the whole PGN and try again.');
  }
  if (customStart(chess)) throw new Error('This game starts from a set-up position. Only games from the normal start can be analyzed.');
  const tags = chess.getHeaders();
  const sans = chess.history();
  if (!sans.length) throw new Error('There are no moves in this PGN.');
  // Fair play: a game without a result may still be going on.
  const end = /(1-0|0-1|1\/2-1\/2)\s*$/.exec(pgn.trim())?.[1] ?? tags.Result;
  const result = ({ '1-0': 'w', '0-1': 'b', '1/2-1/2': 'd' } as const)[end as string] ?? (chess.isCheckmate() ? (chess.turn() === 'w' ? 'b' : 'w') : chess.isDraw() ? 'd' : undefined);
  if (!result) throw new Error('This game has no result yet. Only finished games can be analyzed: the PGN should end with 1-0, 0-1 or 1/2-1/2.');
  const name = (v: string | null | undefined, or: string) => (v && v !== '?' ? v : or);
  return { id: `pgn:${sans.length}`, url: '', white: name(tags.White, 'White'), black: name(tags.Black, 'Black'), ended: 0, sans, result };
}
