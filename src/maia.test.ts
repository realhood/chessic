import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { lc0Moves } from './lc0-moves.ts';
import { choose, encode, legalPolicy, policyIndex } from './maia.ts';

const set = (planes: Float32Array, plane: number) =>
  [...planes.slice(plane * 64, plane * 64 + 64)].flatMap((v, i) => (v ? [i] : []));

test('start position: our pawns on rank 2, theirs on rank 7, castling and edge planes', () => {
  const p = encode([]);
  assert.deepEqual(set(p, 0), [8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(set(p, 6), [48, 49, 50, 51, 52, 53, 54, 55]);
  assert.deepEqual(set(p, 5), [4]); // our king e1
  assert.equal(set(p, 13).length, 0, 'no history before the start');
  for (const plane of [104, 105, 106, 107, 111]) assert.equal(set(p, plane).length, 64);
  assert.equal(set(p, 108).length, 0, 'white to move');
});

test('Black to move sees the board flipped, history in the same view', () => {
  const p = encode(['e4']);
  assert.deepEqual(set(p, 0), [8, 9, 10, 11, 12, 13, 14, 15], 'black pawns look like rank 2');
  assert.ok(set(p, 6).includes(4 * 8 + 4), 'white e4 pawn appears on rank 5 from Black’s view');
  assert.equal(set(p, 108).length, 64);
  assert.ok(set(p, 13 + 6).includes(52), 'previous position: white e2 pawn seen on rank 7');
});

test('repetition plane and fifty-move counter', () => {
  const p = encode(['Nf3', 'Nf6', 'Ng1', 'Ng8']); // back to the start position
  assert.equal(set(p, 12).length, 64);
  assert.equal(p[109 * 64], 4);
});

test('policy slots: mirrored for Black, castling as king onto rook, knight promotion plain', () => {
  const idx = (fen: string, san: string) => {
    const c = new Chess(fen);
    return lc0Moves[policyIndex(c.move(san), c.turn() === 'w')!];
  };
  assert.equal(idx('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e4'), 'e2e4');
  assert.equal(idx('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'e5'), 'e2e4');
  assert.equal(idx('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O'), 'e1h1');
  assert.equal(idx('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1', 'O-O-O'), 'e1a1');
  assert.equal(idx('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a8=N'), 'a7a8');
  assert.equal(idx('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a8=Q'), 'a7a8q');
});

test('legalPolicy and choose', () => {
  const logits = new Float32Array(1858);
  logits[lc0Moves.indexOf('e2e4')] = 5;
  logits[lc0Moves.indexOf('d2d4')] = 4;
  const pol = legalPolicy([], logits);
  assert.equal(pol.length, 20);
  assert.equal(pol[0].san, 'e4');
  assert.ok(Math.abs(pol.reduce((a, m) => a + m.p, 0) - 1) < 1e-6);
  assert.equal(choose(pol, () => 0), 'e4');
  assert.equal(choose(pol, () => 0.999999), pol.at(-1)!.san);
});
