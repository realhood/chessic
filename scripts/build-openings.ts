// Turns the Lichess openings TSV files (stdin, CC0) into public/openings.json. Run with `npm run openings`.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseLines } from '../src/repertoire.ts';
import { hash, type Book } from '../src/openings.ts';
import { Chess } from 'chess.js';

const book: Book = {};
const rows = readFileSync(0, 'utf8').split('\n').map((l) => l.split('\t')).filter((r) => r.length === 3 && r[0] !== 'eco');
for (const [, name, pgn] of rows) {
  const sans = parseLines(pgn)[0].map((p) => p.san); // throws on an illegal move
  const chess = new Chess();
  for (const s of sans) chess.move(s);
  const at = name.indexOf(': ');
  const [family, variation] = at < 0 ? [name, ''] : [name.slice(0, at), name.slice(at + 2)];
  (book[family] ??= []).push([variation, sans.join(' '), hash(chess.fen())]);
}
for (const vs of Object.values(book)) vs.sort((a, b) => a[0].localeCompare(b[0]) || a[1].length - b[1].length);
writeFileSync('public/openings.json', JSON.stringify(book));
const names = new Set(Object.entries(book).flatMap(([f, vs]) => vs.map((v) => `${f}|${v[0]}`)));
console.log(`${rows.length} lines, ${names.size} names, ${Object.keys(book).length} families`);
