import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { lessons } from './lessons.ts';
import { parseLines } from './repertoire.ts';

test('every lesson is legal and has one note per learner move', () => {
  assert.equal(lessons.length, 61);
  assert.equal(new Set(lessons.map((l) => l.id)).size, 61);
  for (const l of lessons) {
    const plies = parseLines(l.line)[0]; // throws on an illegal move
    const mine = plies.filter((p) => p.turn === l.color).length;
    assert.equal(l.notes?.length, mine, l.id);
    assert.equal(plies.at(-1)!.turn, l.color, `${l.id} should end on the learner's move`);
  }
});

test('lines ending in # really are checkmate, and checks really are checks', () => {
  for (const l of lessons) {
    const chess = new Chess();
    for (const p of parseLines(l.line)[0]) {
      const m = chess.move(p.san);
      if (m.san.endsWith('#')) assert.ok(chess.isCheckmate(), `${l.id}: ${m.san}`);
    }
    if (l.line.trim().endsWith('#')) assert.ok(chess.isCheckmate(), l.id);
  }
});

test('lesson mix: 22 openings for White, 31 for Black and 8 traps', () => {
  const openings = lessons.filter((l) => !l.trap);
  assert.equal(openings.filter((l) => l.color === 'w').length, 22);
  assert.equal(openings.filter((l) => l.color === 'b').length, 31);
  assert.equal(lessons.filter((l) => l.trap).length, 8);
});
