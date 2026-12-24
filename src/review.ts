import { Chess } from 'chess.js';
import { newCard, type Card } from './srs.ts';

export type Eval = { cp: number; best: string }; // cp from the side to move's view, best move in UCI
export type Evaluate = (fen: string) => Promise<Eval>;
export type Judgement = 'inaccuracy' | 'mistake' | 'blunder';
export type MoveReview = {
  ply: number; san: string; fen: string; from: string; to: string;
  bestSan?: string; bestFrom?: string; bestTo?: string; loss: number; judgement?: Judgement;
};

// Lichess's win-chance curve, 0-100 from White's view; evaluations are capped at ±1000 cp (scalachess eval.scala)
export const winPct = (whiteCp: number) => {
  const cp = Math.max(-1000, Math.min(1000, whiteCp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
};

// Lichess thresholds: 0.1 / 0.2 / 0.3 of winning chances on a -1..1 scale = 5 / 10 / 15 points here
export const judge = (loss: number): Judgement | undefined =>
  loss >= 15 ? 'blunder' : loss >= 10 ? 'mistake' : loss >= 5 ? 'inaccuracy' : undefined;

// Win-chance points a move gives up. cpBefore: mover's view before the move; cpAfter: opponent's view after it.
export const moveLoss = (cpBefore: number, cpAfter: number) => Math.max(0, winPct(cpBefore) - winPct(-cpAfter));

// Is another move about as good as the best one? Both scores are from the mover's view.
export const asGood = (best: number, other: number) => !judge(moveLoss(best, -other)) && !givesAway(best, other);

// Drill cards for the player's own blunders and mistakes: the position before, with the engine's move as the answer.
export function blunderCards(moves: MoveReview[], color: 'w' | 'b'): Card[] {
  return moves
    .filter((m) => (m.ply % 2 === 0 ? 'w' : 'b') === color && (m.judgement === 'blunder' || m.judgement === 'mistake') && m.bestSan)
    .map((m) => newCard(m.fen, m.bestSan!));
}

// Port of Lichess's AccuracyPercent (lila modules/analyse/src/main/AccuracyPercent.scala, AGPL), win% before/after a move.
export function moveAccuracy(before: number, after: number) {
  if (after >= before) return 100;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (before - after)) - 3.166924740191411;
  return Math.min(100, Math.max(0, raw + 1)); // +1: Lichess's bonus for imperfect analysis
}

const std = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
};

// Game accuracy per side, as Lichess computes it: the mean of a volatility-weighted mean and a harmonic mean.
// `whiteCps` has one evaluation per position (start included), from White's view; null where there is none,
// and like Lichess, moves touching a missing evaluation are left out.
export function gameAccuracy(whiteCps: (number | null)[]): { w: number; b: number } {
  const wp = whiteCps.map((cp) => (cp === null ? null : winPct(cp)));
  const size = Math.max(2, Math.min(8, Math.floor((whiteCps.length - 1) / 10)));
  const first = wp.slice(0, size);
  const windows: (number | null)[][] = Array(Math.max(0, Math.min(size, wp.length) - 2)).fill(first);
  for (let i = 0; i + size <= wp.length; i++) windows.push(wp.slice(i, i + size));
  if (wp.length < size) windows.push(wp); // Scala's sliding yields the whole list when it is shorter
  const weights = windows.map((w) => (w.includes(null) ? null : Math.max(0.5, Math.min(12, std(w as number[])))));
  const per: Record<'w' | 'b', { acc: number; weight: number }[]> = { w: [], b: [] };
  for (let i = 0; i + 1 < wp.length && i < weights.length; i++) {
    const [p, n, weight] = [wp[i], wp[i + 1], weights[i]];
    if (p === null || n === null || weight === null) continue;
    const white = i % 2 === 0;
    per[white ? 'w' : 'b'].push({ acc: white ? moveAccuracy(p, n) : moveAccuracy(n, p), weight });
  }
  const side = (xs: { acc: number; weight: number }[]) => {
    if (!xs.length) return 100;
    const weighted = xs.reduce((a, x) => a + x.acc * x.weight, 0) / xs.reduce((a, x) => a + x.weight, 0);
    const harmonic = xs.length / xs.reduce((a, x) => a + 1 / Math.max(1, x.acc), 0);
    return Math.round((weighted + harmonic) / 2);
  };
  return { w: side(per.w), b: side(per.b) };
}

export async function reviewGame(sans: string[], evaluate: Evaluate, onProgress?: (done: number, total: number) => boolean | void) {
  const chess = new Chess();
  const fens = [chess.fen()];
  const played = sans.map((san) => {
    const m = chess.move(san);
    fens.push(chess.fen());
    return m;
  });
  const whiteCp: number[] = [];
  const best: string[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (onProgress?.(i, fens.length) === false) return; // cancelled
    const e = await evaluate(fens[i]);
    whiteCp.push(i % 2 ? -e.cp : e.cp);
    best.push(e.best);
  }
  const moves: MoveReview[] = played.map((m, ply) => {
    const diff = winPct(whiteCp[ply]) - winPct(whiteCp[ply + 1]);
    const loss = Math.max(0, ply % 2 ? -diff : diff);
    const b = best[ply];
    const bestMove = b && b !== '(none)' ? new Chess(fens[ply]).move({ from: b.slice(0, 2), to: b.slice(2, 4), promotion: b[4] }) : undefined;
    const isBest = bestMove?.san === m.san;
    return {
      ply, san: m.san, fen: fens[ply], from: m.from, to: m.to,
      bestSan: bestMove?.san, bestFrom: bestMove?.from, bestTo: bestMove?.to,
      loss, judgement: isBest ? undefined : judge(loss),
    };
  });
  return { moves, whiteCp, accuracy: gameAccuracy(whiteCp) }; // whiteCp: one score per position, for the graph
}

// Should the guard stop this move? Scores are from the mover's view. Winning chances alone miss a piece hung in a position that
// is already bad, where they are close to zero anyway, so a drop of three pawns counts too unless the mover still wins easily.
export function givesAway(before: number, after: number): boolean {
  const cap = (cp: number) => Math.max(-9000, Math.min(9000, cp)); // mate scores; lower caps go quiet in lost games
  return judge(moveLoss(before, -after)) === 'blunder' || (after < 500 && cap(before) - cap(after) >= 300);
}
