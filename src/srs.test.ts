import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, migrate, newCard, nextDue } from './srs.ts';
import { buildCards } from './repertoire.ts';

test('FSRS: correct answers space out, a miss brings the card back soon', () => {
  const MIN = 60_000, DAY = 86_400_000;
  let c = newCard('f', 'e4');
  assert.equal(c.due, 0);
  c = grade(c, true, 0);
  assert.ok(c.due > 0 && c.due <= 15 * MIN, 'first success is a short learning step');
  c = grade(c, true, c.due);
  const firstGap = c.due - c.m.last_review!;
  assert.ok(firstGap >= DAY, 'graduates to days');
  c = grade(c, true, c.due);
  assert.ok(c.due - c.m.last_review! > firstGap, 'gaps grow');
  const missed = grade(c, false, c.due);
  assert.ok(missed.due - missed.m.last_review! <= 15 * MIN && missed.m.lapses === 1);
  assert.equal(JSON.parse(JSON.stringify(missed)).due, missed.due); // survives storage
});

test('migrate keeps SM-2 progress and leaves FSRS cards alone', () => {
  const DAY = 86_400_000;
  const old = { id: 'f|e4', fen: 'f', san: 'e4', due: 20 * DAY, ef: 2.5, interval: 6, reps: 2 };
  const c = migrate(old);
  assert.equal(c.due, 20 * DAY);
  assert.equal(c.m.stability, 6);
  assert.equal(c.m.last_review, 14 * DAY);
  assert.ok(grade(c, true, c.due).due - c.due > 6 * DAY, 'a review after migration keeps growing');
  assert.equal(migrate({ ...old, reps: 0, due: 5 }).due, 5);
  assert.equal(migrate(c), c);
});

test('nextDue picks the oldest due card only', () => {
  const a = { ...newCard('a', 'x'), due: 5 }, b = { ...newCard('b', 'y'), due: 2 }, later = { ...newCard('c', 'z'), due: 99 };
  assert.equal(nextDue([a, b, later], 10)?.id, b.id);
  assert.equal(nextDue([later], 10), undefined);
});

test('buildCards makes cards for my side only and merges shared moves', () => {
  const cards = buildCards('1. e4 e5 2. Nf3 Nc6\n1. e4 c5 2. Nf3 1-0', 'w');
  assert.deepEqual(cards.map((c) => c.san).sort(), ['Nf3', 'Nf3', 'e4']);
  assert.equal(buildCards('1. e4 e5 2. Nf3', 'b').length, 1);
  assert.throws(() => buildCards('1. e4 e4', 'w'), /Line 1: illegal move "e4"/);
});
