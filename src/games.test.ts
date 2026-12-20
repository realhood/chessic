import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteAccuracy } from './games.ts';

test('site accuracy is kept only when both numbers are real percentages', () => {
  assert.deepEqual(siteAccuracy('Chess.com', 78.2, 75.8), { site: 'Chess.com', w: 78.2, b: 75.8 });
  assert.equal(siteAccuracy('Lichess', undefined, 80), undefined); // game not analysed
  assert.equal(siteAccuracy('Chess.com', '78', 75), undefined);
  assert.equal(siteAccuracy('Chess.com', 120, 75), undefined);
  assert.equal(siteAccuracy('Chess.com', Number.NaN, 75), undefined);
});
