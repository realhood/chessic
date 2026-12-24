import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asGood, blunderCards, givesAway, judge, moveLoss, reviewGame, winPct } from './review.ts';

test('win curve and thresholds', () => {
  assert.equal(winPct(0), 50);
  assert.ok(winPct(300) > 75 && winPct(-300) < 25);
  assert.equal(judge(4), undefined);
  assert.equal(judge(5), 'inaccuracy');
  assert.equal(judge(12), 'mistake');
  assert.equal(judge(40), 'blunder');
});

test('a move that drops a piece is a blunder; best moves are never judged', async () => {
  // Scholar's-mate-ish line: Black's 3...Nf6?? allows Qxf7#
  const sans = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'.split(' ');
  const table: Record<number, { cp: number; best: string }> = {
    0: { cp: 30, best: 'e2e4' }, 1: { cp: -30, best: 'e7e5' }, 2: { cp: 30, best: 'f1c4' },
    3: { cp: -20, best: 'b8c6' }, 4: { cp: 20, best: 'd1h5' }, 5: { cp: -40, best: 'g7g6' },
    6: { cp: 10000, best: 'h5f7' }, 7: { cp: -10000, best: '(none)' },
  };
  let n = 0;
  const r = await reviewGame(sans, async () => table[n++]);
  assert.ok(r);
  const nf6 = r.moves[5];
  assert.equal(nf6.san, 'Nf6');
  assert.equal(nf6.judgement, 'blunder');
  assert.equal(nf6.bestSan, 'g6');
  assert.equal(r.moves[6].judgement, undefined); // Qxf7# is the best move
  assert.ok(r.accuracy.w > r.accuracy.b);
});

test('cancelling stops the review', async () => {
  const r = await reviewGame(['e4'], async () => ({ cp: 0, best: 'e2e4' }), () => false);
  assert.equal(r, undefined);
});

test('moveLoss: dropping from equal to -5 is a blunder, keeping the balance is not', () => {
  assert.equal(judge(moveLoss(0, 500)), 'blunder'); // after my move the opponent is +5
  assert.equal(moveLoss(0, 0), 0);
  assert.equal(judge(moveLoss(30, -10)), undefined);
  assert.equal(moveLoss(-10000, -10000), 0, 'nothing to lose in a lost position');
});

test('blunderCards keeps only my blunders and mistakes, answered with the best move', async () => {
  const sans = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'.split(' ');
  const table = [30, -30, 30, -20, 20, -40, 10000, -10000].map((cp, i) => ({ cp, best: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g7g6', 'h5f7', '(none)'][i] }));
  let n = 0;
  const r = await reviewGame(sans, async () => table[n++]);
  const black = blunderCards(r!.moves, 'b');
  assert.equal(black.length, 1);
  assert.equal(black[0].san, 'g6');
  assert.equal(black[0].fen, r!.moves[5].fen);
  assert.equal(blunderCards(r!.moves, 'w').length, 0);
});

test('Lichess per-move accuracy: exact formula, perfect when win chance holds', async () => {
  const { moveAccuracy } = await import('./review.ts');
  assert.equal(moveAccuracy(50, 50), 100);
  assert.equal(moveAccuracy(40, 55), 100);
  // 10 points of win chance lost: 103.1668 * e^(-0.4354) - 3.1669 + 1
  assert.ok(Math.abs(moveAccuracy(50, 40) - 64.585) < 0.01, String(moveAccuracy(50, 40)));
  assert.equal(moveAccuracy(100, 0), 0);
});

test('game accuracy: one blunder costs far more than a plain average would', async () => {
  const { gameAccuracy } = await import('./review.ts');
  assert.deepEqual(gameAccuracy([20, 20, 20, 20, 20]), { w: 100, b: 100 });
  // White keeps the balance for 20 moves, then hangs a queen (+0.2 -> -9)
  const cps = [...Array(41).fill(20), -900, -900];
  const acc = gameAccuracy(cps);
  assert.equal(acc.b, 100);
  const plainMean = (20 * 100 + 9) / 21; // what the old plain average gave: about 95
  assert.ok(acc.w < 80 && plainMean > 95, `got ${acc.w}`);
});

test('evaluations are capped at ±10 pawns, as on Lichess', async () => {
  const { winPct } = await import('./review.ts');
  assert.equal(winPct(5000), winPct(1000));
  assert.equal(winPct(-10000), winPct(-1000));
});

test('moves next to a missing evaluation are left out, as on Lichess', async () => {
  const { gameAccuracy } = await import('./review.ts');
  assert.ok(gameAccuracy([20, 20, 900, 900, 900]).b < 100, "Black's 1...?? (White goes +0.2 to +9) counts");
  // the same blunder next to a missing evaluation is left out
  assert.deepEqual(gameAccuracy([20, 20, null, 900, 900]), { w: 100, b: 100 });
});

test('the guard also speaks up when the game is already going badly', () => {
  assert.ok(givesAway(20, -400)); // a level game thrown away
  assert.ok(givesAway(-700, -1500)); // hanging more when already lost
  assert.ok(givesAway(-900, -10000)); // walking into mate
  assert.ok(givesAway(-2233, -2660)); // still speaks up when hopelessly lost
  assert.ok(!givesAway(-10000, -10000)); // mated whatever you play
  assert.ok(!givesAway(-700, -800));
  assert.ok(!givesAway(1500, 900)); // still winning easily
  assert.ok(!givesAway(30, -40));
});

test('a drill takes another move when it is about as good', () => {
  assert.ok(asGood(40, 20)); // two sound moves
  assert.ok(asGood(10000, 1200)); // mate or an easy win
  assert.ok(asGood(-10, 60)); // the check now likes it even better
  assert.ok(!asGood(300, 60)); // lets the win slip
  assert.ok(!asGood(0, -10000));
  assert.ok(!asGood(-1500, -2100)); // hangs more in a lost position
});
