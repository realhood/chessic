import { Chess, type Move } from 'chess.js';
import { lc0Moves } from './lc0-moves.ts';

// Maia (CSSLab, GPL-3.0): Leela networks trained to play like humans of a given rating.
// Encoding follows Leela's classical 112-plane input (lc0 src/neural/encoder.cc).
export const maiaLevels = [1100, 1300, 1500, 1700, 1900] as const;
export type MaiaLevel = (typeof maiaLevels)[number];

const moveIndex = new Map(lc0Moves.map((m, i) => [m, i]));
const PIECES = 'pnbrqk';

// Square index from the side to move's view: Black sees the board with ranks flipped.
const sq = (square: string, black: boolean) => {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return (black ? 7 - rank : rank) * 8 + file;
};
const name = (i: number) => String.fromCharCode(97 + (i % 8)) + String(Math.floor(i / 8) + 1);

// Leela's policy slot for a legal move. Castling is the king moving onto its own rook (e1h1, e1a1).
export function policyIndex(m: Move, black: boolean): number | undefined {
  let to: string = m.to;
  if (m.isKingsideCastle()) to = `h${m.to[1]}`;
  if (m.isQueensideCastle()) to = `a${m.to[1]}`;
  const promo = m.promotion && m.promotion !== 'n' ? m.promotion : '';
  return moveIndex.get(name(sq(m.from, black)) + name(sq(to, black)) + promo);
}

// 112 planes of 8x8 for the position after `sans` (played from the start), last 8 positions as history.
export function encode(sans: string[]): Float32Array {
  const chess = new Chess();
  const boards = [chess.board()];
  const keys = [chess.fen().split(' ').slice(0, 4).join(' ')];
  for (const san of sans) {
    chess.move(san);
    boards.push(chess.board());
    keys.push(chess.fen().split(' ').slice(0, 4).join(' '));
  }
  const us = chess.turn();
  const black = us === 'b';
  const planes = new Float32Array(112 * 64);
  const fill = (plane: number, v = 1) => planes.fill(v, plane * 64, plane * 64 + 64);
  for (let i = 0; i < 8; i++) {
    const h = boards.length - 1 - i;
    if (h < 0) break; // before the start position: Leela leaves these planes empty
    const base = i * 13;
    for (const row of boards[h]) {
      for (const p of row) {
        if (!p) continue;
        const plane = base + (p.color === us ? 0 : 6) + PIECES.indexOf(p.type);
        planes[plane * 64 + sq(p.square, black)] = 1;
      }
    }
    if (keys.slice(0, h).includes(keys[h])) fill(base + 12); // seen before: repetition
  }
  const [, , castling, , rule50] = chess.fen().split(' ');
  const [ourK, ourQ, theirK, theirQ] = black ? ['k', 'q', 'K', 'Q'] : ['K', 'Q', 'k', 'q'];
  if (castling.includes(ourQ)) fill(104);
  if (castling.includes(ourK)) fill(105);
  if (castling.includes(theirQ)) fill(106);
  if (castling.includes(theirK)) fill(107);
  if (black) fill(108);
  fill(109, Number(rule50));
  fill(111); // all ones: helps the network see the board edge
  return planes;
}

// Turns Leela's 1858 policy logits into probabilities over the legal moves, most likely first.
export function legalPolicy(sans: string[], logits: ArrayLike<number>) {
  const chess = new Chess();
  for (const san of sans) chess.move(san);
  const black = chess.turn() === 'b';
  const scored = chess.moves({ verbose: true }).flatMap((m) => {
    const i = policyIndex(m, black);
    return i === undefined ? [] : [{ san: m.san, logit: logits[i] }];
  });
  const max = Math.max(...scored.map((s) => s.logit));
  const exps = scored.map((s) => Math.exp(s.logit - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return scored.map((s, i) => ({ san: s.san, p: exps[i] / sum })).sort((a, b) => b.p - a.p);
}

// Picks a move the way a player of that rating might: sharpened sampling, so it usually plays its top choice
// but varies like a person. `rand` is injectable for tests.
export function choose(policy: { san: string; p: number }[], rand = Math.random) {
  const w = policy.map((m) => m.p ** 2);
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < policy.length; i++) if ((r -= w[i]) <= 0) return policy[i].san;
  return policy[0].san;
}

type Session = { run: (feeds: Record<string, unknown>) => Promise<Record<string, { data: ArrayLike<number> }>>; inputNames: readonly string[]; outputNames: readonly string[] };
const sessions = new Map<MaiaLevel, Promise<Session>>();

async function session(level: MaiaLevel): Promise<Session> {
  const ort = await import('onnxruntime-web/wasm');
  // the runtime's .wasm is packaged by Vite next to this bundle (assets/), never loaded from a CDN
  ort.env.wasm.numThreads = 1; // the network is small; one thread avoids nested workers
  if (!sessions.has(level)) sessions.set(level, ort.InferenceSession.create(`maia/maia-${level}.onnx`) as Promise<Session>);
  return sessions.get(level)!;
}

export async function maiaPolicy(level: MaiaLevel, sans: string[]) {
  const ort = await import('onnxruntime-web/wasm');
  const s = await session(level);
  const input = new ort.Tensor('float32', encode(sans), [1, 112, 8, 8]);
  const out = await s.run({ [s.inputNames[0]]: input });
  const policyName = s.outputNames.find((n) => n.includes('policy')) ?? s.outputNames[0];
  return legalPolicy(sans, out[policyName].data);
}
