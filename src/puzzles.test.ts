import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSelector, newRating, pickPuzzle, type PuzzleRow } from './puzzles.ts';

test('rating moves up on a win and down on a loss, more for surprises', () => {
  assert.ok(newRating(1500, 1500, true) === 1516 && newRating(1500, 1500, false) === 1484);
  assert.ok(newRating(1500, 1900, true) - 1500 > newRating(1500, 1100, true) - 1500);
});

test('pickPuzzle prefers unseen puzzles near the rating', () => {
  const rows: PuzzleRow[] = [['a', '', '', 1200, ''], ['b', '', '', 1500, ''], ['c', '', '', 1550, '']];
  assert.equal(pickPuzzle(rows, 1520, new Set())?.[0], 'b');
  assert.equal(pickPuzzle(rows, 1520, new Set(['b']))?.[0], 'c');
  assert.equal(pickPuzzle(rows, 1520, new Set(['a', 'b', 'c']))?.[0], 'b'); // all seen: start over
});

test('selector keeps quality puzzles, top per band, and drops small families', () => {
  const s = createSelector(2);
  s.add('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate');
  const fen = 'r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24';
  const row = (id: string, rating: number, pop: number, tags = 'Italian_Game Italian_Game_Two_Knights', rd = 75, plays = 1000) =>
    s.add(`${id},${fen},f2g3 e6e7,${rating},${rd},${pop},${plays},mate short,https://lichess.org/x,${tags},`);
  row('p1', 1210, 90); row('p2', 1250, 99); row('p3', 1290, 95); // same band: keep p2, p3
  row('p4', 1650, 97);
  row('low', 1500, 50); row('shaky', 1500, 99, undefined, 200); row('rare', 1500, 99, undefined, 75, 10); row('none', 1500, 99, '');
  row('bad', 1500, 99, 'Italian_Game'.replace('_', ',')); // malformed tag splits columns
  assert.deepEqual(s.result(1), { Italian_Game: [['p3', fen, 'f2g3 e6e7', 1290, 'mate short'], ['p2', fen, 'f2g3 e6e7', 1250, 'mate short'], ['p4', fen, 'f2g3 e6e7', 1650, 'mate short']].sort((a, b) => (a[3] as number) - (b[3] as number)) });
  assert.deepEqual(s.result(4), {});
});
