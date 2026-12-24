import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { bandOf, bands, games, rank, spots, type PopularFile, type Tally } from './popular.ts';
import { lessons } from './lessons.ts';
import { listing } from './openings.ts';
import { about } from './variations.ts';

const file: PopularFile = JSON.parse(readFileSync('public/popular.json', 'utf8'));

test('ratings fall into the right range', () => {
  assert.deepEqual([400, 999, 1000, 1399, 2199, 2200, 3000].map(bandOf), [0, 0, 1, 2, 6, 7, 7]);
});

test('every choice is legal, has numbers, and points at real lessons', () => {
  const ids = new Set(lessons.map((l) => l.id));
  for (const s of spots) {
    const chess = new Chess();
    for (const san of s.line ? s.line.split(' ') : []) chess.move(san);
    for (const c of s.choices) {
      assert.ok(chess.moves().includes(c.move), `${s.id} ${c.move}`);
      assert.equal(file.moves[s.id][c.move].length, bands.length);
      for (const l of c.lessons ?? []) assert.ok(ids.has(l), l);
    }
    // the list must not hide moves people really play
    const n = (m: string) => file.moves[s.id][m].reduce((a, t) => a + games(t), 0);
    assert.ok(s.choices.reduce((a, c) => a + n(c.move), 0) / n('') > 0.88, s.id);
  }
});

test('notes use real library names', () => {
  const book = new Set(listing(JSON.parse(readFileSync('public/openings.json', 'utf8'))).map((o) => o.name));
  for (const name of Object.keys(about)) assert.ok(book.has(name), name);
});

test('ranking uses shares, and judges results only with enough games', () => {
  const fill = (t: Tally) => bands.map(() => t);
  const spot = { '': fill([5000, 0, 5000]), e4: fill([4000, 0, 3000]), h4: fill([500, 0, 100]) };
  const [first, second] = rank(spot, ['h4', 'e4'], 'w', 0);
  assert.deepEqual([first.move, first.share, first.clear], ["e4", 0.7, true]);
  assert.equal(first.edge!.toFixed(1), '7.1');
  assert.equal(second.edge, undefined);
  assert.ok(rank(spot, ['e4'], 'b', 0)[0].edge! < 0);
  assert.equal(rank(spot, ['e4'], 'w', bands.length - 1)[0].next, undefined);
});
