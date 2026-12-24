import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { endings, slipped, transform } from './endgames.ts';
import { lessons } from './lessons.ts';
import { plans } from './plans.ts';

const positions: Record<string, string[]> = JSON.parse(readFileSync('public/endgames.json', 'utf8'));

test('every endgame has positions, and mirroring or swapping keeps them legal', () => {
  assert.deepEqual(Object.keys(positions).sort(), endings.map((e) => e.id).sort());
  for (const e of endings) {
    assert.ok(positions[e.id].length >= 2, e.id);
    for (const fen of positions[e.id]) {
      const moves = new Chess(transform(fen, false, false)).moves().length;
      assert.ok(moves > 0, fen);
      for (const [m, s] of [[true, false], [false, true], [true, true]]) assert.equal(new Chess(transform(fen, m, s)).moves().length, moves, fen);
    }
  }
});

test('mirroring and swapping colours', () => {
  assert.equal(transform('8/1P6/8/8/8/8/7k/K7 w', true, false), '8/6P1/8/8/8/8/k7/7K w - - 0 1');
  assert.equal(transform('8/1P6/8/8/8/8/7k/K7 w', false, true), 'k7/7K/8/8/8/8/1p6/8 b - - 0 1');
});

test('a result counts as thrown away only when the score clearly says so', () => {
  assert.ok(slipped('win', 0) && !slipped('win', 400));
  assert.ok(slipped('draw', -600) && !slipped('draw', -60));
});

test('every guided opening has a plan, and no plan is left over', () => {
  assert.deepEqual(Object.keys(plans).sort(), lessons.filter((l) => !l.trap).map((l) => l.id).sort());
});
