import { Chess } from 'chess.js';
import { newCard, type Card } from './srs.ts';

export type Eval = { cp: number; best: string }; // cp from the side to move's view, best move in UCI
export type Evaluate = (fen: string) => Promise<Eval>;
export type Judgement = 'inaccuracy' | 'mistake' | 'blunder';
export type MoveReview = {
  ply: number; san: string; fen: string; from: string; to: string;
  bestSan?: string; bestFrom?: string; bestTo?: string; loss: number; judgement?: Judgement;
};

// Lichess's win-chance curve, 0-100 from White's view
export const winPct = (whiteCp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * whiteCp)) - 1);

// Lichess thresholds: 0.1 / 0.2 / 0.3 of winning chances on a -1..1 scale = 5 / 10 / 15 points here
export const judge = (loss: number): Judgement | undefined =>
  loss >= 15 ? 'blunder' : loss >= 10 ? 'mistake' : loss >= 5 ? 'inaccuracy' : undefined;

// Win-chance points a move gives up. cpBefore: mover's view before the move; cpAfter: opponent's view after it.
export const moveLoss = (cpBefore: number, cpAfter: number) => Math.max(0, winPct(cpBefore) - winPct(-cpAfter));

// Drill cards for the player's own blunders and mistakes: the position before, with the engine's move as the answer.
export function blunderCards(moves: MoveReview[], color: 'w' | 'b'): Card[] {
  return moves
    .filter((m) => (m.ply % 2 === 0 ? 'w' : 'b') === color && (m.judgement === 'blunder' || m.judgement === 'mistake') && m.bestSan)
    .map((m) => newCard(m.fen, m.bestSan!));
}

// Lichess's per-move accuracy formula
const moveAccuracy = (loss: number) => Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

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
  // shortcut: plain mean; Lichess also weights by volatility. Fine for a personal review.
  const accuracy = (side: 0 | 1) => {
    const own = moves.filter((m) => m.ply % 2 === side);
    return own.length ? Math.round(own.reduce((s, m) => s + moveAccuracy(m.loss), 0) / own.length) : 100;
  };
  return { moves, accuracy: { w: accuracy(0), b: accuracy(1) } };
}
