// [id, fen, moves (UCI, first one is the opponent's), rating, themes]
export type PuzzleRow = [string, string, string, number, string];
export type PuzzleSet = Record<string, PuzzleRow[]>; // opening family -> puzzles

export function newRating(rating: number, puzzleRating: number, won: boolean, k = 32) {
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  return Math.round(rating + k * ((won ? 1 : 0) - expected));
}

// The unseen puzzle closest to the player's rating; starts over once all are seen.
export function pickPuzzle(rows: PuzzleRow[], rating: number, seen: Set<string>): PuzzleRow | undefined {
  const fresh = rows.filter((r) => !seen.has(r[0]));
  return (fresh.length ? fresh : rows).reduce<PuzzleRow | undefined>(
    (best, r) => (!best || Math.abs(r[3] - rating) < Math.abs(best[3] - rating) ? r : best),
    undefined,
  );
}

type Candidate = { row: PuzzleRow; popularity: number; plays: number };

// Build-time: keep the most popular, well-tested puzzles per opening family and 200-point rating band.
export function createSelector(perBand = 4) {
  const bands = new Map<string, Candidate[]>();
  let header: string[] | undefined;
  return {
    add(line: string) {
      const f = line.trim().split(',');
      if (!header) return void (header = f);
      if (f.length !== header.length) return; // stray comma: columns would shift
      const get = (name: string) => f[header!.indexOf(name)] ?? '';
      const family = get('OpeningTags').split(' ')[0];
      const rating = Number(get('Rating'));
      const c: Candidate = {
        row: [get('PuzzleId'), get('FEN'), get('Moves'), rating, get('Themes')],
        popularity: Number(get('Popularity')),
        plays: Number(get('NbPlays')),
      };
      if (!family || !/^[\w-]+$/.test(family) || !(rating > 0)) return;
      if (Number(get('RatingDeviation')) > 90 || c.popularity < 85 || c.plays < 300) return;
      if (get('FEN').split(' ').length !== 6 || !/^([a-h][1-8]){2}[qrbn]?( ([a-h][1-8]){2}[qrbn]?)+$/.test(get('Moves'))) return;
      const k = `${family}|${Math.floor(rating / 200)}`;
      const list = bands.get(k) ?? [];
      list.push(c);
      list.sort((a, b) => b.popularity - a.popularity || b.plays - a.plays);
      bands.set(k, list.slice(0, perBand));
    },
    result(minPerFamily = 12): PuzzleSet {
      const set: PuzzleSet = {};
      for (const [k, list] of bands) (set[k.split('|')[0]] ??= []).push(...list.map((c) => c.row));
      for (const [family, rows] of Object.entries(set)) {
        if (rows.length < minPerFamily) delete set[family];
        else rows.sort((a, b) => a[3] - b[3]);
      }
      return set;
    },
  };
}
