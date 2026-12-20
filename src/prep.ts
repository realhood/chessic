import { Chess } from 'chess.js';
import { key } from './repertoire.ts';

export type Verdict =
  | { kind: 'end'; ply: number } // left the book only where the prep runs out
  | { kind: 'mine' | 'theirs'; ply: number; played: string; expected: string[]; fen: string };

export function checkGame(tree: Map<string, Set<string>>, sans: string[], color: 'w' | 'b'): Verdict {
  const chess = new Chess();
  for (let ply = 0; ply < sans.length; ply++) {
    const fen = chess.fen();
    const book = tree.get(key(fen));
    if (!book) return { kind: 'end', ply };
    const turn = chess.turn();
    const played = chess.move(sans[ply]).san;
    if (book.has(played)) continue;
    return { kind: turn === color ? 'mine' : 'theirs', ply, played, expected: [...book], fen };
  }
  return { kind: 'end', ply: sans.length };
}

export const moveLabel = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'} ${san}`;
