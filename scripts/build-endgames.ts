// Turns the seeds in src/endgames.ts into public/endgames.json: nearby positions with the same result, each one proven by
// the Lichess tablebase (positions with 8 pieces are only known as "maybe"). Run with `npm run endgames` (a few minutes).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Chess, type Square } from 'chess.js';
import { endings } from '../src/endgames.ts';

const PER_ENDING = 8;
type Probe = { category: string; moves: { san: string; category: string }[] };
async function probe(fen: string): Promise<Probe> {
  for (;;) {
    const r = await fetch(`https://tablebase.lichess.ovh/standard?fen=${fen.replaceAll(' ', '_')}`);
    if (r.ok) return r.json() as Promise<Probe>;
    if (r.status !== 429) throw new Error(`${r.status} for ${fen}`);
    await new Promise((x) => setTimeout(x, 60_000)); // asked to slow down
  }
}
const legal = (fen: string) => {
  try {
    const c = new Chess(fen);
    const them = c.turn() === 'w' ? 'b' : 'w';
    return !c.isGameOver() && !c.isAttacked(c.findPiece({ type: 'k', color: them })[0], c.turn());
  } catch {
    return false;
  }
};
// Every position with one piece other than a pawn (or, for `far`, the first two) moved a step.
function* near(fen: string) {
  const c = new Chess(fen);
  for (const p of c.board().flat()) {
    if (!p || p.type === 'p') continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]]) {
      const file = p.square.charCodeAt(0) + dx;
      const rank = Number(p.square[1]) + dy;
      if (file < 97 || file > 104 || rank < 1 || rank > 8) continue;
      const to = (String.fromCharCode(file) + rank) as Square;
      if (c.get(to)) continue;
      const d = new Chess(fen, { skipValidation: true });
      d.remove(p.square);
      d.put({ type: p.type, color: p.color }, to);
      yield d.fen().split(' ').slice(0, 2).join(' ');
    }
  }
}
const file = 'public/endgames.json';
const only = process.argv.slice(2); // ids to rebuild; the others keep their positions
const out: Record<string, string[]> = only.length && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
for (const e of endings.filter((x) => !only.length || only.includes(x.id))) {
  const list: string[] = [];
  const consider = async (short: string, seed: boolean) => {
    const fen = `${short} - - 0 1`;
    if (list.includes(short) || !legal(fen)) return seed && fail(e.id, short, 'illegal');
    const { category, moves } = await probe(fen);
    if (category !== e.goal && category !== `maybe-${e.goal}`) return seed && fail(e.id, short, category);
    const good = moves.filter((m) => (e.goal === 'win' ? /loss/.test(m.category) : /draw/.test(m.category)));
    // taking something or promoting at once would end the exercise before it starts
    if (good.some((m) => /[x=]/.test(m.san))) return seed && fail(e.id, short, 'over in one move');
    if (seed || good.length <= moves.length * 0.8 || /mate/i.test(e.title)) list.push(short); // some moves must be able to go wrong
  };
  for (const s of e.seeds) await consider(s, true);
  // take steps from the seeds in turn, spread over the pieces, until there are enough
  const queues = e.seeds.map((s) => [...near(s)]).map((q) => q.filter((_, i) => i % 3 === 0).concat(q.filter((_, i) => i % 3)));
  for (let i = 0; list.length < PER_ENDING && queues.some((q) => q[i]); i++) for (const q of queues) if (q[i] && list.length < PER_ENDING) await consider(q[i], false);
  out[e.id] = list;
  console.log(e.id, list.length);
}
function fail(id: string, fen: string, why: string): never {
  throw new Error(`${id}: ${fen} is ${why}`);
}
writeFileSync(file, JSON.stringify(out));
