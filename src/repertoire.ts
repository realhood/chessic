import { Chess } from 'chess.js';
import { newCard, type Card } from './srs.ts';

type Ply = { fen: string; san: string; turn: 'w' | 'b' };

// Ignores halfmove/fullmove counters so transpositions match.
export const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export function parseLines(text: string): Ply[][] {
  return text.split('\n').map((line, i) => {
    const sans = line
      .replace(/\d+\.+/g, ' ')
      .split(/\s+/)
      .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    const chess = new Chess();
    return sans.map((san) => {
      const fen = chess.fen();
      const turn = chess.turn();
      try {
        return { fen, turn, san: chess.move(san).san };
      } catch {
        throw new Error(`Line ${i + 1}: illegal move "${san}"`);
      }
    });
  });
}

// One card per position where it is the trainee's turn; duplicates across lines merge.
export function buildCards(text: string, color: 'w' | 'b'): Card[] {
  const cards = new Map<string, Card>();
  for (const ply of parseLines(text).flat()) {
    if (ply.turn !== color) continue;
    const c = newCard(ply.fen, ply.san);
    cards.set(c.id, c);
  }
  return [...cards.values()];
}

// Every repertoire position (both sides to move) and the moves it allows.
export function buildTree(text: string): Map<string, Set<string>> {
  const tree = new Map<string, Set<string>>();
  for (const { fen, san } of parseLines(text).flat()) {
    const k = key(fen);
    tree.set(k, (tree.get(k) ?? new Set()).add(san));
  }
  return tree;
}

export const toLine = (sans: string[]) =>
  sans.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
