import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { famous } from './famous.ts';
import { badges, comboBonus, createSelector, dailyPuzzles, dailyResult, dayStreak, describe, newRating, parsePuzzles, pickPuzzle, today, type Daily, type Puzzle } from './puzzles.ts';

const puzzle = (id: string, rating: number): Puzzle => ({ id, rating, fen: '', moves: [], themes: [], opening: '', plays: 0 });

test('rating moves up on a win and down on a loss, more for surprises', () => {
  assert.ok(newRating(1500, 1500, true) === 1516 && newRating(1500, 1500, false) === 1484);
  assert.ok(newRating(1500, 1900, true) - 1500 > newRating(1500, 1100, true) - 1500);
});

test('pickPuzzle takes one of the nearest unseen puzzles, and starts over once all are seen', () => {
  const all = Array.from({ length: 40 }, (_, i) => puzzle(`p${i}`, 1000 + 10 * i));
  assert.equal(pickPuzzle(all, 1200, new Set(), () => 0)?.id, 'p20');
  assert.equal(pickPuzzle(all, 1200, new Set(['p20', 'p19', 'p21']), () => 0)?.id, 'p18');
  assert.ok(Math.abs(pickPuzzle(all, 1200, new Set(), () => 0.99)!.rating - 1200) <= 60);
  assert.equal(pickPuzzle(all, 1200, new Set(all.map((p) => p.id)), () => 0)?.id, 'p20');
  assert.equal(pickPuzzle([], 1200, new Set()), undefined);
});

test('selector keeps the best of each band, drops doubtful rows, and round-trips', () => {
  const s = createSelector({ perOpening: 2, perTheme: 1 });
  s.add('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate');
  const fen = 'r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24';
  const row = (id: string, rating: number, pop: number, tags = 'Italian_Game Italian_Game_Two_Knights', rd = 75, plays = 2400, marks = 'short') =>
    s.add(`${id},${fen},f2g3 e6e7,${rating},${rd},${pop},${plays},${marks},https://lichess.org/x,${tags},`);
  row('p1', 1210, 90); row('p2', 1250, 99); row('p3', 1290, 95); // same band: keep p2, p3
  row('f1', 1210, 90, '', 75, 2400, 'fork pin'); row('f2', 1220, 95, '', 75, 2400, 'discoveredCheck fork');
  row('low', 1500, 50); row('shaky', 1500, 99, undefined, 200); row('rare', 1500, 99, undefined, 75, 10);
  row('bad', 1500, 99, 'Italian_Game'.replace('_', ',')); // malformed tag splits columns
  const got = parsePuzzles(JSON.parse(JSON.stringify(s.result(1))));
  assert.deepEqual(got.map((p) => p.id), ['f1', 'f2', 'p2', 'p3']);
  assert.deepEqual(got[1].themes, ['discoveredAttack', 'fork']);
  assert.deepEqual(got[2], { id: 'p2', fen, moves: ['f2g3', 'e6e7'], rating: 1250, themes: [], opening: 'Italian_Game', plays: 2000 });
  assert.match(describe(got[1]).title, /Discovered/);
  assert.equal(describe(got[1], 'fork').title, 'Fork');
  assert.match(describe(got[2]).source, /Italian Game\. Tried about 2,000 times/);
});

test('the daily five: same all day, different tomorrow, and the streak needs every day', () => {
  const all = Array.from({ length: 3000 }, (_, i) => puzzle(`p${i}`, 500 + i));
  const ids = (day: string) => dailyPuzzles(all, day).map((p) => p.id).join();
  assert.equal(ids('2026-12-24'), ids('2026-12-24'));
  assert.equal(new Set(Array.from({ length: 28 }, (_, i) => ids(`2026-02-${String(i + 1).padStart(2, '0')}`))).size, 28);
  let d: Daily = { day: '', results: [], streak: 0, last: '' };
  const finish = (day: string) => { for (let i = 0; i < 5; i++) d = dailyResult(d, day, i % 2 === 0); };
  finish('2026-12-31');
  finish('2027-01-01');
  assert.equal(dayStreak(d, '2027-01-02'), 2); // still alive before today's five are done
  assert.deepEqual(today(d, '2027-01-02').results, []);
  assert.equal(dayStreak(d, '2027-01-03'), 0);
  d = dailyResult(d, '2027-01-02', true); // started, not finished
  assert.equal(dayStreak(d, '2027-01-03'), 0);
  finish('2027-01-05');
  assert.equal(d.streak, 1);
});

test('combo bonuses and badges', () => {
  assert.deepEqual([4, 5, 12, 20, 30, 35, 40].map(comboBonus), [0, 3, 5, 7, 10, 0, 10]);
  const none = { solved: 0, storm: 0, streak: 0, lives: 0, days: 0, famous: [], rating: 1500 };
  assert.equal(badges.filter(([, , won]) => won(none)).length, 0);
  assert.ok(badges.every(([, , won]) => won({ solved: 1e4, storm: 99, streak: 99, lives: 99, days: 99, famous: famous.map((f) => f.id), rating: 3000 })));
});

test('famous games are legal, and the solver finds the first move', () => {
  for (const f of famous) {
    const chess = new Chess();
    const sans = f.moves.split(' ').map((m) => chess.move(m).san);
    assert.equal(sans.join(' '), f.moves, f.id);
    assert.ok(f.find >= 3 && f.find < sans.length + 1, f.id);
  }
});

test('every shipped puzzle can be played through', { skip: !existsSync('public/puzzles.json') }, () => {
  const all = parsePuzzles(JSON.parse(readFileSync('public/puzzles.json', 'utf8')));
  assert.ok(all.length > 5000 && new Set(all.map((p) => p.id)).size === all.length);
  for (const p of all.filter((_, i) => i % 7 === 0)) {
    const chess = new Chess(p.fen);
    for (const m of p.moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); // throws when illegal
    assert.ok(p.moves.length % 2 === 0 && p.rating > 0 && p.themes.every(Boolean) && p.opening !== undefined, p.id);
  }
});
