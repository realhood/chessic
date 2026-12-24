import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCursor } from './cursor.ts';
import { parseInfo } from './engine.ts';

test('one step is one move, in both directions', () => {
  const c = createCursor(['e4', 'e5', 'Nf3']);
  const seen = [c.path().length];
  while (c.next()) seen.push(c.path().length);
  while (c.prev()) seen.push(c.path().length);
  assert.deepEqual(seen, [0, 1, 2, 3, 2, 1, 0]);
});

test('own moves make a side line and leave the game alone', () => {
  const c = createCursor(['e4', 'e5', 'Nf3']);
  c.play('e4'); // the game's own move
  assert.deepEqual([c.ply, c.depth], [1, 0]);
  c.play('c5');
  c.play('Nf3');
  assert.deepEqual(c.path(), ['e4', 'c5', 'Nf3']);
  c.prev();
  c.play('Nf3'); // same move again: keep the line
  assert.equal(c.side.sans.length, 2);
  c.prev();
  c.play('d4'); // another move: replace the rest
  assert.deepEqual(c.side.sans, ['c5', 'd4']);
  c.goto(1);
  c.next();
  assert.deepEqual(c.path(), ['e4', 'e5']); // forward from the game stays in the game
  c.gotoSide(2);
  assert.deepEqual(c.path(), ['e4', 'c5', 'd4']);
  assert.equal(c.next(), false);
  c.goto(3);
  c.play('Nc6'); // on past the end of the game
  assert.deepEqual(c.path(), ['e4', 'e5', 'Nf3', 'Nc6']);
});

test('reads engine lines', () => {
  assert.deepEqual(parseInfo('info depth 12 seldepth 20 multipv 2 score cp -35 nodes 1 nps 2 hashfull 0 tbhits 0 time 9 pv e7e5 g1f3'), { depth: 12, rank: 2, cp: -35, mate: undefined, pv: ['e7e5', 'g1f3'] });
  assert.deepEqual(parseInfo('info depth 9 seldepth 5 multipv 1 score mate -3 nodes 1 pv a1a2'), { depth: 9, rank: 1, cp: -10000, mate: -3, pv: ['a1a2'] });
  assert.equal(parseInfo('info depth 12 multipv 1 score cp 10 lowerbound nodes 1 pv e2e4'), undefined);
  assert.equal(parseInfo('info string hello'), undefined);
});
