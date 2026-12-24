import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { hash, listing, nameIndex, ownerOf, searchOpenings, type Book } from './openings.ts';

const book: Book = JSON.parse(readFileSync('public/openings.json', 'utf8'));
const names = nameIndex(book);
const all = listing(book);
const after = (...sans: string[]) => {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return names.get(hash(c.fen()));
};

test('names a position whatever the move order', () => {
  assert.equal(after('e4', 'c5'), 'Sicilian Defense');
  assert.equal(after('d4', 'd5', 'c4', 'e6'), after('c4', 'e6', 'd4', 'd5'));
  assert.equal(after('a4', 'a5', 'h4', 'h5', 'Ra3'), undefined);
});

test('no two positions share a hash', () => {
  assert.equal(names.size, Object.values(book).flat().length);
});

test('search finds names, British spelling, missing accents and moves', () => {
  const first = (q: string) => searchOpenings(all, q)[0]?.name;
  assert.equal(first('najdorf'), 'Sicilian Defense: Najdorf Variation');
  assert.equal(first('sicilian defence'), 'Sicilian Defense');
  assert.match(first('grunfeld'), /^Grünfeld/);
  assert.equal(first('1. e4 c6'), 'Caro-Kann Defense');
  assert.deepEqual(searchOpenings(all, 'zzz'), []);
  assert.deepEqual(searchOpenings(all, '  '), []);
});

test('each family belongs to the side that chooses it', () => {
  for (const f of ['Italian Game', 'Ruy Lopez', 'English Opening', 'Four Knights Game']) assert.equal(ownerOf(book, f), 'w', f);
  for (const f of ['Sicilian Defense', "King's Indian Defense", "Queen's Gambit Declined"]) assert.equal(ownerOf(book, f), 'b', f);
});
