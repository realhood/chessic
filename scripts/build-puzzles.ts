// Usage: npm run puzzles  (streams the Lichess puzzle database, CC0, and writes public/puzzles.json)
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { createSelector } from '../src/puzzles.ts';

const selector = createSelector();
let n = 0;
for await (const line of createInterface({ input: process.stdin })) {
  selector.add(line);
  if (++n % 1_000_000 === 0) console.error(`${n / 1_000_000}M rows read`);
}
const set = selector.result();
writeFileSync(new URL('../public/puzzles.json', import.meta.url), JSON.stringify(set));
console.error(`${n} rows read, ${Object.keys(set).length} openings, ${Object.values(set).flat().length} puzzles kept`);
