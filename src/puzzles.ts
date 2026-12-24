// The tactics a puzzle can be about, with what to say once it is solved. The order matters: a puzzle is described by the first
// one it has, so the special ones come first.
export const themes: Record<string, [title: string, about: string]> = {
  smotheredMate: ['Smothered mate', 'The king is boxed in by its own army, and a lone knight finishes it. Nobody can even step aside to help.'],
  enPassant: ['En passant', 'The strangest rule in chess, and here it is the best move on the board. Your opponent may ask for the rulebook.'],
  underPromotion: ['Underpromotion', 'You could have a queen, and you say no. Sometimes a knight or a rook does what a queen cannot.'],
  bodenMate: ['Boden’s mate', 'Two bishops cross their diagonals like scissors, with the king caught between the blades.'],
  arabianMate: ['Arabian mate', 'A rook and a knight corner the king. This pattern is one of the oldest known, from before the modern queen existed.'],
  anastasiaMate: ['Anastasia’s mate', 'A knight and a rook trap the king on the edge. It is named after a novel from 1803, not after a player.'],
  hookMate: ['Hook mate', 'Rook, knight and pawn link arms, and the king’s own pawn blocks the last way out.'],
  doubleCheck: ['Double check', 'Two pieces give check at once. Blocking or capturing cannot stop both, so the king has to run.'],
  zugzwang: ['Zugzwang', 'If only you could say “pass”! Every move makes things worse, and your opponent has to choose one.'],
  xRayAttack: ['X-ray', 'A piece works straight through another one, as if it were not there.'],
  interference: ['Interference', 'Drop a piece between two defenders and their phone line goes dead.'],
  intermezzo: ['In-between move', 'Everyone expects you to take back. First, a small surprise.'],
  clearance: ['Clearance', 'Your own piece is in the way, so it leaves with a bang and the square is free.'],
  quietMove: ['Quiet move', 'No check, no capture, no noise. That is why it is so easy to miss.'],
  attraction: ['Attraction', 'Offer something tasty and the king or queen steps onto exactly the wrong square.'],
  capturingDefender: ['Removing the defender', 'Take away the bodyguard first. Then help yourself.'],
  deflection: ['Deflection', 'A defender has one important job. Give it something else to do.'],
  backRankMate: ['Back-rank mate', 'The pawns that were meant to protect the king turned out to be its prison. Give your own king some air!'],
  trappedPiece: ['Trapped piece', 'It walked in happily, and now it cannot walk out.'],
  skewer: ['Skewer', 'A pin turned around: the big piece must move, and the one behind it pays.'],
  discoveredAttack: ['Discovered attack', 'One piece steps aside and the one behind it does the damage. Two threats for one move.'],
  promotion: ['Promotion', 'The smallest piece on the board finally gets the top job.'],
  sacrifice: ['Sacrifice', 'Give something now, get back much more. The hard part is trusting it.'],
  fork: ['Fork', 'One piece, two targets, and only one of them can be saved.'],
  pin: ['Pin', 'That piece would love to move, but something more valuable stands right behind it.'],
  defensiveMove: ['Defence', 'Not every puzzle is an attack. Here you had to find the one move that keeps everything together.'],
  hangingPiece: ['Free piece', 'Someone left this undefended. Always check before you think of something clever.'],
  mateIn1: ['Mate in one', 'One move and it is over. Checks first, always.'],
  mateIn2: ['Mate in two', 'The first move closes the door, and the second one locks it.'],
  mateIn3: ['Mate in three', 'Three moves, and the king never gets a choice that helps.'],
  pawnEndgame: ['Pawn endgame', 'Only kings and pawns, where a single step can decide the whole game.'],
  rookEndgame: ['Rook endgame', 'The most common endgame there is. Active rook, active king.'],
  superGM: ['Top grandmasters', ''],
  master: ['Masters', ''],
};

// `themes` holds one character per theme (its place in the file's theme list), so 20,000 puzzles stay small.
export type Puzzle = { id: string; fen: string; moves: string[]; rating: number; themes: string[]; opening: string; plays: number };
export type PuzzleFile = { themes: string[]; openings: string[]; rows: string[] };
export const parsePuzzles = (f: PuzzleFile): Puzzle[] =>
  f.rows.map((r) => {
    const [id, fen, moves, rating, marks, opening, plays] = r.split(',');
    return {
      id, fen, moves: moves.split(' '), rating: Number(rating), // UCI; the first move is the opponent's
      themes: [...marks].map((c) => f.themes[parseInt(c, 36)]), opening: opening && f.openings[Number(opening)], plays: Number(plays) * 1000,
    };
  });

// What to tell the player after a puzzle. Everything here comes from the puzzle's own data.
export function describe(p: Puzzle, chosen = ''): { title: string; about: string; source: string } {
  const key = [chosen, ...Object.keys(themes)].find((t) => themes[t]?.[1] && p.themes.includes(t)); // the tactic being practised first
  const [title, about] = key ? themes[key] : ['Winning move', 'The whole position turns on this one idea.'];
  const who = p.themes.includes('superGM') ? 'a game with one of the world’s top players' : p.themes.includes('master') ? 'a game with a titled player' : 'a real game on Lichess';
  return {
    title, about,
    source: `From ${who}${p.opening ? `, ${p.opening.replaceAll('_', ' ')}` : ''}.${p.plays ? ` Tried about ${p.plays.toLocaleString('en')} times there.` : ''}`,
  };
}

export function newRating(rating: number, puzzleRating: number, won: boolean, k = 32) {
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  return Math.round(rating + k * ((won ? 1 : 0) - expected));
}

// An unseen puzzle close to the wanted rating, one of the nearest few so runs differ; starts over once all are seen.
export function pickPuzzle(all: Puzzle[], rating: number, seen: Set<string>, random = Math.random): Puzzle | undefined {
  const fresh = all.filter((p) => !seen.has(p.id));
  const near = (fresh.length ? fresh : all).map((p) => [Math.abs(p.rating - rating), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 12);
  return near[Math.floor(random() * near.length)]?.[1];
}

// ---- Timed and endless runs ----

export type RunMode = 'storm' | 'streak' | 'lives';
// How hard the nth puzzle of a run is: easy to begin with, then a steady climb.
export const runRating = (mode: RunMode, n: number) => Math.min(2700, mode === 'storm' ? 600 + 40 * n : 700 + 60 * n);
export const STORM_MS = 180_000;
export const MISS_MS = 10_000;
// Seconds won when this many correct moves in a row are reached, as in Lichess's Puzzle Storm.
export const comboBonus = (combo: number) => ({ 5: 3, 12: 5, 20: 7, 30: 10 })[combo] ?? (combo > 30 && combo % 10 === 0 ? 10 : 0);

// ---- The daily five ----

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayBefore = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d - 1));
};
export const dailyRatings = [800, 1100, 1400, 1700, 2000];
// The same five for everyone on a date, chosen from the date alone, so nothing has to be fetched.
export function dailyPuzzles(all: Puzzle[], day: string): Puzzle[] {
  return dailyRatings.map((r, i) => {
    const pool = all.filter((p) => Math.abs(p.rating - r) < 100);
    let h = 2166136261;
    for (const c of `${day}/${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; // spread neighbouring dates apart
    return pool[(h ^ (h >>> 13)) % pool.length | 0] ?? pool[0];
  });
}
export type Daily = { day: string; results: boolean[]; streak: number; last: string }; // last: the latest day finished
export const today = (d: Daily, day: string): Daily => (d.day === day ? d : { ...d, day, results: [] });
export const dayStreak = (d: Daily, day: string) => (d.last === day || d.last === dayBefore(day) ? d.streak : 0);
export function dailyResult(d: Daily, day: string, won: boolean): Daily {
  const results = [...today(d, day).results, won];
  if (results.length < dailyRatings.length || d.last === day) return { ...d, day, results };
  return { day, results, streak: dayStreak(d, day) + 1, last: day };
}

// ---- Badges ----

export type PuzzleStats = { solved: number; storm: number; streak: number; lives: number; days: number; famous: string[]; rating: number };
export const badges: [title: string, how: string, earned: (s: PuzzleStats) => boolean][] = [
  ['Warm-up', 'Solve 10 puzzles', (s) => s.solved >= 10],
  ['Hundred club', 'Solve 100 puzzles', (s) => s.solved >= 100],
  ['Tactics machine', 'Solve 1,000 puzzles', (s) => s.solved >= 1000],
  ['Three in a row', 'Finish the daily five 3 days running', (s) => s.days >= 3],
  ['Full week', 'Finish the daily five 7 days running', (s) => s.days >= 7],
  ['Habit formed', 'Finish the daily five 30 days running', (s) => s.days >= 30],
  ['Storm chaser', 'Score 15 in Storm', (s) => s.storm >= 15],
  ['Eye of the storm', 'Score 30 in Storm', (s) => s.storm >= 30],
  ['On a roll', 'Reach a streak of 10', (s) => s.streak >= 10],
  ['Unstoppable', 'Reach a streak of 25', (s) => s.streak >= 25],
  ['Survivor', 'Score 20 with three lives', (s) => s.lives >= 20],
  ['Historian', 'Solve every famous game', (s) => s.famous.length >= 12],
];

// ---- Build-time: which puzzles to keep ----

type Candidate = { row: string[]; popularity: number; plays: number };
export function createSelector({ perOpening = 5, perTheme = 70 } = {}) {
  const keys = Object.keys(themes);
  const bands = new Map<string, Candidate[]>();
  const keep = (k: string, c: Candidate, max: number) => {
    const list = bands.get(k) ?? [];
    if (list.length === max && list[max - 1].popularity > c.popularity) return;
    list.push(c);
    list.sort((a, b) => b.popularity - a.popularity || b.plays - a.plays);
    bands.set(k, list.slice(0, max));
  };
  let header: string[] | undefined;
  return {
    add(line: string) {
      const f = line.trim().split(',');
      if (!header) return void (header = f);
      if (f.length !== header.length) return; // stray comma: columns would shift
      const get = (name: string) => f[header!.indexOf(name)] ?? '';
      const tag = get('OpeningTags').split(' ')[0];
      const family = /^[\w-]+$/.test(tag) ? tag : '';
      const rating = Number(get('Rating'));
      const popularity = Number(get('Popularity'));
      const plays = Number(get('NbPlays'));
      if (!(rating > 0) || Number(get('RatingDeviation')) > 90 || popularity < 85 || plays < 300) return;
      if (get('FEN').split(' ').length !== 6 || !/^([a-h][1-8]){2}[qrbn]?( ([a-h][1-8]){2}[qrbn]?)+$/.test(get('Moves'))) return;
      const found = get('Themes').split(' ').map((t) => (t === 'discoveredCheck' ? 'discoveredAttack' : t)).filter((t, i, a) => keys.includes(t) && a.indexOf(t) === i);
      const c = { row: [get('PuzzleId'), get('FEN'), get('Moves'), String(rating), found.map((t) => keys.indexOf(t).toString(36)).join(''), family, String(Math.round(plays / 1000) || '')], popularity, plays };
      const band = Math.floor(rating / 200);
      if (family) keep(`o ${family} ${band}`, c, perOpening);
      for (const t of found) keep(`t ${t} ${band}`, c, perTheme);
    },
    result(minPerOpening = 12): PuzzleFile {
      const size = new Map<string, number>();
      for (const [k, list] of bands) if (k[0] === 'o') size.set(k.split(' ')[1], (size.get(k.split(' ')[1]) ?? 0) + list.length);
      const openings = [...size].filter(([, n]) => n >= minPerOpening).map(([f]) => f).sort();
      const rows = new Map<string, string[]>();
      for (const [k, list] of bands) {
        if (k[0] === 'o' && !openings.includes(k.split(' ')[1])) continue;
        for (const { row } of list) rows.set(row[0], row.map((v, i) => (i === 5 ? (openings.includes(v) ? String(openings.indexOf(v)) : '') : v)));
      }
      return { themes: keys, openings, rows: [...rows.values()].sort((a, b) => Number(a[3]) - Number(b[3]) || (a[0] < b[0] ? -1 : 1)).map((r) => r.join(',')) };
    },
  };
}
