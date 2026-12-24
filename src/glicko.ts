// Glicko-2 (http://www.glicko.net/glicko/glicko2.pdf) with the settings Lichess uses for puzzles: solving counts as one game
// against the puzzle. The rating comes with a deviation (how unsure it is) that shrinks as you play, so a new player moves
// fast and an experienced one slowly.
export type Glicko = { rating: number; rd: number; vol: number };
export const newPlayer: Glicko = { rating: 1500, rd: 500, vol: 0.09 };
export const PROVISIONAL = 110; // from this deviation up Lichess shows a "?" after the rating

const SCALE = 173.7178;
const TAU = 0.75;
const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));

// One game: score 1 for a win, 0 for a loss. `periods` lets the deviation grow a little before the game, as Lichess does.
export function play(me: Glicko, other: Glicko, score: number, periods = 1): Glicko {
  const mu = (me.rating - 1500) / SCALE;
  const phi = me.rd / SCALE;
  const go = g(other.rd / SCALE);
  const expected = 1 / (1 + Math.exp(-go * (mu - (other.rating - 1500) / SCALE)));
  const v = 1 / (go * go * expected * (1 - expected));
  const delta = v * go * (score - expected);
  // step 5: the new volatility, by the Illinois method
  const a = Math.log(me.vol ** 2);
  const f = (x: number) => (Math.exp(x) * (delta ** 2 - phi ** 2 - v - Math.exp(x))) / (2 * (phi ** 2 + v + Math.exp(x)) ** 2) - (x - a) / TAU ** 2;
  let A = a;
  let B = a - TAU;
  if (delta ** 2 > phi ** 2 + v) B = Math.log(delta ** 2 - phi ** 2 - v);
  else while (f(B) < 0) B -= TAU;
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; Math.abs(B - A) > 1e-6 && i < 1000; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) [A, fA] = [B, fB];
    else fA /= 2;
    [B, fB] = [C, fC];
  }
  const vol = Math.exp(A / 2);
  const newPhi = 1 / Math.sqrt(1 / (phi ** 2 + periods * vol ** 2) + 1 / v);
  return { rating: 1500 + SCALE * (mu + newPhi ** 2 * go * (score - expected)), rd: SCALE * newPhi, vol };
}

// A theme chosen in advance hints at the answer, so Lichess counts the result only in part.
const plain = new Set(['pawnEndgame', 'rookEndgame', 'master', 'superGM']);
const obvious = (theme: string) => ['enPassant', 'doubleCheck', 'mateIn1'].includes(theme) || theme.endsWith('Mate');
export const weightOf = (theme: string, won: boolean) =>
  !theme ? 1 : obvious(theme) ? (won ? 0.1 : 0.4) : plain.has(theme) ? (won ? 0.7 : 0.8) : won ? 0.2 : 0.7;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
// shortcut: every puzzle gets the same deviation; ours are all under 90, store each one's own if that ever changes.
const PUZZLE_RD = 80;
export function ratePuzzle(me: Glicko, puzzleRating: number, won: boolean, theme = ''): Glicko {
  const next = play(me, { rating: puzzleRating, rd: PUZZLE_RD, vol: 0.09 }, won ? 1 : 0);
  const w = weightOf(theme, won);
  const mix = (a: number, b: number) => a * (1 - w) + b * w;
  return {
    rating: Math.max(400, clamp(mix(me.rating, next.rating), me.rating - 700, me.rating + 700)),
    rd: clamp(mix(me.rd, next.rd), 45, 500),
    vol: Math.min(0.1, mix(me.vol, next.vol)),
  };
}
