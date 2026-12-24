import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer, play, PROVISIONAL, ratePuzzle, weightOf, type Glicko } from './glicko.ts';

const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

// The expected values are from Lichess's own GlickoCalculatorTest.
test('gives the same numbers as Lichess’s calculator', () => {
  const even: Glicko = { rating: 1500, rd: 350, vol: 0.06 };
  near(play(even, even, 1, 0).rating, 1662.21, 0.005);
  near(play(even, even, 0, 0).rating, 1337.79, 0.005);
  near(play(even, even, 1, 0).rd, 290.2305, 0.00005);
  near(play(even, even, 1, 0).vol, 0.0599993, 0.0000001);
  const [a, b]: Glicko[] = [{ rating: 1400, rd: 79, vol: 0.06 }, { rating: 1550, rd: 110, vol: 0.065 }];
  near(play(a, b, 1, 0).rating, 1422.63, 0.005);
  near(play(b, a, 0, 0).rating, 1506.32, 0.005);
  near(play(a, b, 0, 0).rating, 1389.99, 0.005);
  near(play(b, a, 1, 0).rating, 1568.9, 0.005);
  near(play(a, b, 1, 0).rd, 77.4956, 0.00005);
  near(play(b, a, 1, 0).rd, 105.8706, 0.00005);
});

test('a harder puzzle is worth more, and a chosen theme counts less', () => {
  const me: Glicko = { rating: 1500, rd: 60, vol: 0.09 };
  const gain = (puzzle: number, won: boolean, theme = '') => ratePuzzle(me, puzzle, won, theme).rating - 1500;
  assert.ok(gain(1800, true) > gain(1500, true) && gain(1500, true) > gain(1200, true) && gain(1200, true) > 0);
  assert.ok(gain(1200, false) < gain(1500, false) && gain(1500, false) < gain(1800, false) && gain(1800, false) < 0);
  near(gain(1500, true, 'fork'), gain(1500, true) * 0.2, 1e-9);
  assert.deepEqual([weightOf('', true), weightOf('backRankMate', true), weightOf('mateIn2', false), weightOf('rookEndgame', true)], [1, 0.1, 0.7, 0.7]);
});

test('a new player settles near their real strength and the "?" goes away', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const strength of [900, 1500, 2100]) {
    let me = newPlayer;
    let sum = 0;
    for (let i = 0; i < 300; i++) {
      const puzzle = me.rating + (random() + random() - 1) * 200;
      me = ratePuzzle(me, puzzle, random() < 1 / (1 + 10 ** ((puzzle - strength) / 400)));
      if (i >= 200) sum += me.rating / 100;
    }
    near(sum, strength, 90);
    assert.ok(me.rd < PROVISIONAL && me.rd >= 45);
  }
  // no run of results can break it
  let low = newPlayer;
  for (let i = 0; i < 200; i++) low = ratePuzzle(low, 400, false);
  assert.ok(low.rating === 400 && Number.isFinite(low.rd) && low.vol <= 0.1);
});
