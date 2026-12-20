import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REVIEW_URL, shouldAskForRating } from './rating.ts';

test('rating prompt shows once, only after 10 good moments', () => {
  assert.equal(shouldAskForRating(0, false), false);
  assert.equal(shouldAskForRating(9, false), false);
  assert.equal(shouldAskForRating(10, false), true);
  assert.equal(shouldAskForRating(50, true), false, 'never again after an answer');
  assert.match(REVIEW_URL, /\/reviews\?utm_source=chessic/);
});
