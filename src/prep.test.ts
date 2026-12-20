import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, toLine } from './repertoire.ts';
import { checkGame, moveLabel } from './prep.ts';

const tree = buildTree('1. e4 e5 2. Nf3 Nc6 3. Bb5\n1. e4 c5 2. Nf3');

test('my deviation is reported with the expected move', () => {
  const v = checkGame(tree, 'e4 e5 Nf3 Nc6 Bc4'.split(' '), 'w');
  assert.equal(v.kind, 'mine');
  assert.ok(v.kind !== 'end' && v.played === 'Bc4' && v.expected[0] === 'Bb5' && v.ply === 4);
});

test('opponent leaving the book is reported as theirs', () => {
  const v = checkGame(tree, 'e4 c6 d4'.split(' '), 'w');
  assert.ok(v.kind === 'theirs' && v.played === 'c6' && v.ply === 1);
});

test('prep followed to its end, including transpositions', () => {
  assert.deepEqual(checkGame(tree, 'e4 e5 Nf3 Nc6 Bb5 a6'.split(' '), 'w'), { kind: 'end', ply: 5 });
  const t = buildTree('1. Nf3 d5 2. d4\n1. d4 d5 2. Nf3 Nf6');
  assert.deepEqual(checkGame(t, 'Nf3 d5 d4 Nf6'.split(' '), 'b'), { kind: 'end', ply: 4 });
});

test('labels and lines', () => {
  assert.equal(moveLabel(4, 'Bc4'), '3. Bc4');
  assert.equal(moveLabel(1, 'c6'), '1... c6');
  assert.equal(toLine(['e4', 'c6', 'd4']), '1. e4 c6 2. d4');
});
