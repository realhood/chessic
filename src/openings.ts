import { key } from './repertoire.ts';

// Named openings from lichess-org/chess-openings (CC0), built by scripts/build-openings.ts.
// family -> [variation ('' for the family itself), moves in SAN, position hash]
export type Variation = [string, string, string];
export type Book = Record<string, Variation[]>;
export type Opening = { name: string; family: string; variation: string; sans: string[] };

// 32-bit FNV-1a of a position, ignoring move counters: shorter to ship than the position itself.
export function hash(fen: string) {
  let h = 0x811c9dc5;
  for (const c of key(fen)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

export const fullName = (family: string, variation: string) => (variation ? `${family}: ${variation}` : family);

export const nameIndex = (book: Book) =>
  new Map(Object.entries(book).flatMap(([family, vs]) => vs.map(([v, , h]) => [h, fullName(family, v)] as const)));

// Several move orders can share a name; the list shows the first (shortest) one.
export function listing(book: Book): Opening[] {
  const seen = new Set<string>();
  return Object.entries(book).flatMap(([family, vs]) =>
    vs.flatMap(([variation, moves]) => {
      const name = fullName(family, variation);
      if (seen.has(name)) return [];
      seen.add(name);
      return [{ name, family, variation, sans: moves.split(' ') }];
    }));
}

// The side that chooses an opening: by its name where that says so, otherwise whoever plays the move that defines it.
export function ownerOf(book: Book, family: string): 'w' | 'b' {
  if (/Defen[cs]e|Accepted|Declined|Countergambit/.test(family)) return 'b';
  if (/Game|Opening|Attack|System/.test(family)) return 'w';
  return Math.min(...book[family].map(([, moves]) => moves.split(' ').length)) % 2 ? 'w' : 'b';
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/defence/gi, 'defense').toLowerCase();

// Every word must appear in the name, or the text must start the moves ("e4 c5" or "1. e4 c5").
export function searchOpenings(all: Opening[], query: string, limit = 60): Opening[] {
  const q = fold(query).trim();
  if (!q) return [];
  const words = q.split(/\s+/);
  const moves = q.replace(/\d+\.+\s*/g, '').replace(/\s+/g, ' ');
  return all
    .filter((o) => {
      const name = fold(o.name);
      return words.every((w) => name.includes(w)) || o.sans.join(' ').toLowerCase().startsWith(moves);
    })
    .sort((a, b) => Number(fold(b.name).startsWith(q)) - Number(fold(a.name).startsWith(q)) || a.sans.length - b.sans.length)
    .slice(0, limit);
}
