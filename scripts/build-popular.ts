// Usage: zstd -dcq <lichess_db_standard_rated_YYYY-MM.pgn.zst> | node scripts/build-popular.ts
// Replays the first moves of real games from the Lichess database (CC0) and counts, by rating, which move people play at each
// spot of src/popular.ts and which named positions they reach. Writes public/popular.json. Part of a month is enough.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { bandOf, bands, games, spots, type Tally } from '../src/popular.ts';
import { hash, nameIndex, type Book } from '../src/openings.ts';

const PLIES = 16;
const names = nameIndex(JSON.parse(readFileSync('public/openings.json', 'utf8')) as Book);
const spotAt = new Map(spots.map((s) => {
  const chess = new Chess();
  for (const san of s.line ? s.line.split(' ') : []) chess.move(san);
  const legal = chess.moves();
  for (const { move } of s.choices) if (!legal.includes(move)) throw new Error(`${s.id}: ${move} is not legal`);
  return [hash(chess.fen()), s.id] as const;
}));
const none = (): Tally[] => bands.map(() => [0, 0, 0]);
const counts = new Map<string, Tally[]>();
let read = 0;
let used = 0;
let from = '9';
let to = '';

// Games that start alike share the work: a tree of moves, where a late branch is only played out once a second game takes it.
// shortcut: a game that is alone on its branch after move 4 is not counted towards deeper names, count all if rare lines matter.
type Game = { sans: string[]; band: number; result: number; passed: Set<string> };
type Node = { fen: string; name?: string; spot?: string; next: Map<string, Node | Game> };
const node = (fen: string): Node => ({ fen, name: names.get(hash(fen)), spot: spotAt.get(hash(fen)), next: new Map() });
const root = node(new Chess().fen());
const bump = (label: string, g: Game) => {
  if (g.passed.has(label)) return;
  g.passed.add(label);
  let c = counts.get(label);
  if (!c) counts.set(label, (c = none()));
  c[g.band][g.result]++;
};
function walk(at: Node, i: number, g: Game) {
  let n = at;
  for (; ; i++) {
    if (n.name) bump(`n|${n.name}`, g);
    const san = g.sans[i];
    if (!san) return;
    if (n.spot) {
      bump(`m|${n.spot}|`, g);
      bump(`m|${n.spot}|${san}`, g);
    }
    let next = n.next.get(san);
    if (!next && i >= 8) return void n.next.set(san, g);
    if (!next || 'sans' in next) {
      const waiting = next;
      const chess = new Chess(n.fen);
      chess.move(san);
      n.next.set(san, (next = node(chess.fen())));
      if (waiting) walk(next, i + 1, waiting);
    }
    n = next;
  }
}

let tags: Record<string, string> = {};
const finish = (line: string) => {
  read++;
  const t = tags;
  tags = {};
  const [w, b] = [Number(t.WhiteElo), Number(t.BlackElo)];
  const [base, inc] = (t.TimeControl ?? '').split('+').map(Number);
  // blitz and slower, two people of about the same strength, played to a real end
  if (!(base + 40 * inc >= 180) || !(Math.abs(w - b) <= 150) || t.WhiteTitle === 'BOT' || t.BlackTitle === 'BOT') return;
  if (!/^(Normal|Time forfeit)$/.test(t.Termination ?? '')) return;
  const result = ['1-0', '1/2-1/2', '0-1'].indexOf(t.Result);
  const sans = line.replace(/\{[^}]*\}/g, '').split(/\s+/).filter((s) => /^[a-hKQRBNO]/.test(s)).slice(0, PLIES).map((s) => s.replace(/[?!]+$/, ''));
  if (result < 0 || sans.length < 4) return; // left at the start
  used++;
  if (t.UTCDate < from) from = t.UTCDate;
  if (t.UTCDate > to) to = t.UTCDate;
  walk(root, 0, { sans, band: bandOf((w + b) / 2), result, passed: new Set() });
};
let rest = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) {
  const lines = (rest + chunk).split('\n');
  rest = lines.pop()!;
  for (const l of lines) {
    if (l[0] === '[') {
      const at = l.indexOf(' ');
      tags[l.slice(1, at)] = l.slice(at + 2, -2);
    } else if (l.startsWith('1. ')) finish(l.slice(0, 1500)); // the moves come last
    else if (l) tags = {}; // a game without moves
  }
}
const sum = (t: Tally[]) => t.reduce((a, x) => a + games(x), 0);
const moves = Object.fromEntries(spots.map((s) => {
  const get = (m: string) => counts.get(`m|${s.id}|${m}`) ?? none();
  const listed = s.choices.reduce((a, c) => a + sum(get(c.move)), 0) / sum(get(''));
  const missing = [...counts].filter(([k]) => k.startsWith(`m|${s.id}|`)).map(([k, t]) => [k.split('|')[2], sum(t) / sum(get(''))] as const)
    .filter(([m, x]) => m && x > 0.02 && !s.choices.some((c) => c.move === m));
  console.error(`${s.id.padEnd(12)} ${sum(get(''))} games, listed ${(100 * listed).toFixed(1)}%`, missing.map(([m, x]) => `${m} ${(100 * x).toFixed(1)}%`).join(' '));
  if (listed < 0.88) process.exitCode = 1; // the list would hide moves people really play
  return [s.id, Object.fromEntries(['', ...s.choices.map((c) => c.move)].map((m) => [m, get(m)]))];
}));
// Leave out names too few people reached to say anything about.
const kept = [...counts].filter(([k, t]) => k.startsWith('n|') && sum(t) >= 200).map(([k, t]) => [k.slice(2), t]);
writeFileSync('public/popular.json', JSON.stringify({ from, to, games: used, moves, names: Object.fromEntries(kept) }));
console.error(`${read} games read, ${used} used, ${from} to ${to}; ${kept.length} names kept`);
