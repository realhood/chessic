import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { parseLines } from './repertoire.ts';

test('every lesson is legal and has one note per learner move', () => {
  assert.equal(lessons.length, 10);
  assert.equal(new Set(lessons.map((l) => l.id)).size, 10);
  for (const l of lessons) {
    const plies = parseLines(l.line)[0]; // throws on an illegal move
    const mine = plies.filter((p) => p.turn === l.color).length;
    assert.equal(l.notes.length, mine, l.id);
    assert.equal(plies.at(-1)!.turn, l.color, `${l.id} should end on the learner's move`);
  }
});
