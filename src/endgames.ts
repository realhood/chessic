// Key endgames, played out against Stockfish. scripts/build-endgames.ts turns each seed into several positions,
// every one proven by the Lichess tablebase, in public/endgames.json. The side to move is the player's.
export type Ending = { id: string; level: 1 | 2 | 3; title: string; goal: 'win' | 'draw'; idea: string; seeds: string[] };

export const levelNames = { 1: 'First endgames', 2: 'Club player', 3: 'Advanced' } as const;

// Ideas name no squares: positions are mirrored and swap colours, so only the idea stays the same.
export const endings: Ending[] = [
  { id: 'two-rooks', level: 1, title: 'Mate with two rooks', goal: 'win', idea: 'Use the rooks as a ladder: one guards a rank, the other checks on the next. If the king comes close, swing a rook to the far side.', seeds: ['8/8/8/4k3/8/8/8/RR2K3 w'] },
  { id: 'queen-mate', level: 1, title: 'Mate with a queen', goal: 'win', idea: 'Shrink the king’s box with the queen, a knight’s move away from it. Then bring your king. Watch out for stalemate.', seeds: ['8/8/8/4k3/8/8/8/3QK3 w'] },
  { id: 'rook-mate', level: 1, title: 'Mate with a rook', goal: 'win', idea: 'The rook cuts the king off, your king takes the opposition, and a rook check then pushes it back one rank at a time.', seeds: ['8/8/8/4k3/8/8/8/R3K3 w'] },
  { id: 'opposition', level: 1, title: 'King and pawn: win with the opposition', goal: 'win', idea: 'Lead with the king, not the pawn. Face the other king with one square between you when it is their move.', seeds: ['4k3/8/4K3/4P3/8/8/8/8 w', '8/8/2k5/8/2K5/8/2P5/8 w', '8/8/4k3/8/8/4K3/4P3/8 w'] },
  { id: 'opposition-draw', level: 1, title: 'King and pawn: hold the draw', goal: 'draw', idea: 'Stay in front of the pawn. When you must step back, go straight back, so you can take the opposition when their king comes forward.', seeds: ['8/8/8/4k3/4P3/4K3/8/8 b', '8/4k3/8/3KP3/8/8/8/8 b', '3k4/8/3P4/3K4/8/8/8/8 b'] },
  { id: 'square', level: 1, title: 'Catch the pawn', goal: 'draw', idea: 'Picture a square from the pawn to its last rank. If your king can step into it, you catch the pawn.', seeds: ['8/8/8/8/1P4k1/8/8/7K b', '8/8/8/P3k3/8/8/8/7K b', '8/8/8/8/P4k2/8/8/7K b'] },
  { id: 'rook-pawn', level: 1, title: 'Draw against a rook pawn', goal: 'draw', idea: 'Reach the corner in front of the pawn, or lock their king in front of it. A rook pawn cannot force you out.', seeds: ['2k5/8/K7/P7/8/8/8/8 b', '8/2k5/8/KP6/8/8/8/8 b', '8/2k5/K7/P7/8/8/8/8 b'] },
  { id: 'queen-v-pawn', level: 1, title: 'Queen against a pawn about to promote', goal: 'win', idea: 'Check until their king has to block its own pawn. Each time it does, bring your king one step closer.', seeds: ['8/8/8/7K/Q7/8/3kp3/8 w', '7K/8/8/8/8/8/3pk3/Q7 w', 'K7/8/8/8/8/8/6pk/3Q4 w'] },
  { id: 'outside-passer', level: 1, title: 'The outside passed pawn', goal: 'win', idea: 'Use the far pawn as bait: while their king chases it, yours eats the pawns on the other side.', seeds: ['8/8/4k3/1p6/1P2K2P/8/8/8 w', '8/5k2/8/1p2K3/1P5P/8/8/8 w', '8/8/4k3/1p4p1/1P4P1/4K3/7P/8 w'] },

  { id: 'lucena', level: 2, title: 'Lucena: build a bridge', goal: 'win', idea: 'Check their king one file further away, then bring your rook to the fourth rank. It will block the checks when your king steps out.', seeds: ['1K1k4/1P6/8/8/8/8/r7/2R5 w', '2K1k3/2P5/8/8/8/8/1r6/3R4 w', '3K1k2/3P4/8/8/8/8/2r5/4R3 w'] },
  { id: 'philidor', level: 2, title: 'Philidor: the third-rank defence', goal: 'draw', idea: 'Keep your rook on the rank in front of their king. Once the pawn steps onto it, go to the far end and check from behind.', seeds: ['4k3/R7/8/3KP3/8/8/7r/8 b', '3k4/R7/8/2KP4/8/8/7r/8 b', '4k3/7R/8/3KP3/8/8/r7/8 b'] },
  { id: 'back-rank', level: 2, title: 'Rook endgame: back-rank defence', goal: 'draw', idea: 'Against a knight or rook pawn you can simply wait: keep the rook on your back rank and the king in front of the pawn.', seeds: ['r5k1/1R6/5K2/6P1/8/8/8/8 b', 'r5k1/1R6/6K1/6P1/8/8/8/8 b'] },
  { id: 'cut-off', level: 2, title: 'Rook endgame: king cut off', goal: 'win', idea: 'Your rook keeps their king away from the pawn. Support the pawn with your king and head for the Lucena position.', seeds: ['1r6/8/5k2/8/1PK5/8/8/4R3 w', '1r6/8/6k1/8/1PK5/8/8/5R2 w', '2r5/8/6k1/8/2PK4/8/8/5R2 w'] },
  { id: 'rook-v-pawn', level: 2, title: 'Rook against a far-advanced pawn', goal: 'win', idea: 'Your king has to come back in time. Approach from the side away from their king, or cut that king off along a rank.', seeds: ['8/8/8/8/R7/3kp3/8/6K1 w', '8/K7/8/2kp4/8/8/8/7R w'] },
  { id: 'triangulation', level: 2, title: 'Triangulation: lose a move', goal: 'win', idea: 'The position is won if it is their turn. Walk your king around a triangle: their king cannot copy it.', seeds: ['8/2k5/p1P5/P1K5/8/8/8/8 w', '2k5/8/p1P5/P2K4/8/8/8/8 w'] },
  { id: 'breakthrough', level: 2, title: 'Pawn breakthrough', goal: 'win', idea: 'Three pawns against three: push the middle one first. Whichever way they take, another pawn gets through.', seeds: ['6k1/ppp5/8/PPP5/8/8/8/6K1 w', '8/ppp5/8/PPP5/8/8/8/k6K w'] },
  { id: 'reti', level: 2, title: 'Réti’s idea: two aims at once', goal: 'draw', idea: 'Move the king diagonally, so it comes closer to their pawn and to your own at the same time.', seeds: ['7K/8/k1P5/7p/8/8/8/8 w'] },
  { id: 'wrong-bishop', level: 2, title: 'The wrong bishop', goal: 'draw', idea: 'Their bishop does not control the corner where the pawn promotes. Get your king to that corner and stay there.', seeds: ['8/5k2/8/5K1P/8/3B4/8/8 b', '8/8/5k2/7P/5K2/3B4/8/8 b', '8/8/4k3/7P/5K2/3B4/8/8 b'] },
  { id: 'queen-v-far-pawn', level: 2, title: 'Pawn holds against a queen', goal: 'draw', idea: 'With a rook or bishop pawn one step from promoting, hide in the corner: taking the pawn, or closing in, is stalemate.', seeds: ['8/P1K5/8/8/8/8/6k1/q7 w', 'K7/2P5/8/8/8/2q5/8/6k1 w', '1K6/P7/1q6/8/8/8/6k1/8 w'] },
  { id: 'knight-v-pawn', level: 2, title: 'Knight stops a pawn', goal: 'draw', idea: 'Aim for the square in front of the pawn, or give a fork. A pawn that takes the knight or runs past it decides the game.', seeds: ['8/8/1P6/K7/8/8/4n3/7k b', '8/P3n3/1K6/8/8/8/8/6k1 b', '8/3n4/P7/8/1K6/8/8/7k b', '8/1P2n3/8/8/2K5/8/8/6k1 b', '8/8/2P5/8/8/n1K5/8/6k1 b', '2n5/1P6/8/8/2K5/8/8/6k1 b'] },
  { id: 'two-bishops', level: 2, title: 'Mate with two bishops', goal: 'win', idea: 'Side by side, the bishops make a wall. Push the king back with it, bring your own king, and mate in a corner.', seeds: ['8/8/8/4k3/8/8/8/2B1KB2 w'] },

  { id: 'vancura', level: 3, title: 'Vancura: draw against a rook pawn', goal: 'draw', idea: 'Attack the pawn from the side, so their rook stays stuck in front of it. If their king comes close, check it from the side.', seeds: ['R7/6k1/P4r2/8/1K6/8/8/8 b', 'R7/6k1/P4r2/1K6/8/8/8/8 b', 'R7/6k1/5r2/P7/1K6/8/8/8 b'] },
  { id: 'short-side', level: 3, title: 'Rook endgame: king to the short side', goal: 'draw', idea: 'If you must leave the pawn’s path, go to the side with fewer files. Your rook needs the long side for its checks.', seeds: ['6k1/3R4/4K3/4P3/8/8/8/1r6 b', '5k2/R7/4K3/4P3/8/8/8/4r3 b', '4k3/R7/4K3/4P3/8/8/8/4r3 b'] },
  { id: 'rook-pawn-rook', level: 3, title: 'Free the king in front of a rook pawn', goal: 'win', idea: 'Your king is locked in by its own pawn. Bring your rook next to it to win the exit, and only then step out.', seeds: ['K7/P3k3/8/8/8/8/1r6/7R w', 'K7/P4k2/8/8/8/8/1r6/7R w', 'K7/P4k2/8/8/8/8/1r6/2R5 w'] },
  { id: 'connected-pawns', level: 3, title: 'Two connected pawns beat a rook', goal: 'win', idea: 'Two pawns side by side on the sixth rank are stronger than a rook when their king is far away. Push!', seeds: ['8/8/1PP5/8/8/5k2/7r/K7 w'] },
  { id: 'opposite-bishops', level: 3, title: 'Opposite-coloured bishops: hold two pawns', goal: 'draw', idea: 'Being two pawns down can still be a draw. Stop the pawns on the colour your bishop controls and attack one, so their king is tied down.', seeds: ['8/4k3/8/3PP3/3KB3/8/8/2b5 b', '8/3k4/3b4/3PP3/2B1K3/8/8/8 b'] },
  { id: 'bishop-pawn', level: 3, title: 'Bishop and pawn against bishop', goal: 'win', idea: 'Drive their bishop off the diagonal that stops the pawn by offering a trade. The shorter that diagonal, the easier it is.', seeds: ['1b6/8/1P6/3K4/k7/8/8/6B1 w', 'K2k4/7b/2P5/8/B7/8/8/8 w', '8/5b2/1P1K4/8/3k3B/8/8/8 w', '8/8/2P5/1K3k1B/8/8/8/6b1 w'] },
  { id: 'queen-v-rook', level: 3, title: 'Queen against rook', goal: 'win', idea: 'Bring your king next to theirs and lose a move, so that the rook has to leave its king. Then win it with a fork.', seeds: ['1k6/1r6/2K5/Q7/8/8/8/8 w', '8/8/8/3k4/3r4/8/8/Q3K3 w'] },
  { id: 'rook-v-bishop', level: 3, title: 'Hold a rook with a bishop', goal: 'draw', idea: 'Go to a corner your bishop does not control. There the bishop can always block the check on the edge.', seeds: ['7k/8/6K1/8/2b5/8/8/3R4 b'] },
  { id: 'rook-v-knight', level: 3, title: 'Hold a rook with a knight', goal: 'draw', idea: 'Keep the knight next to your king and stay out of the corner.', seeds: ['4k3/8/3K1n2/8/8/8/8/R7 b', '1n1k4/8/3K4/8/8/8/8/7R b'] },
  { id: 'bishop-knight', level: 3, title: 'Mate with bishop and knight', goal: 'win', idea: 'Mate only works in a corner of your bishop’s colour. Drive the king to the edge, then along it with the knight’s help.', seeds: ['8/8/8/4k3/8/8/8/2B1K1N1 w'] },
];

const swapCase = (s: string) => s.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));

// Mirrors left and right, and/or swaps the colours. Without castling rights the result stays the same.
export function transform(fen: string, mirror: boolean, swap: boolean) {
  const [board, turn] = fen.split(' ');
  let ranks = board.split('/');
  if (mirror) ranks = ranks.map((r) => [...r].reverse().join(''));
  if (swap) ranks = ranks.map(swapCase).reverse();
  return `${ranks.join('/')} ${swap ? (turn === 'w' ? 'b' : 'w') : turn} - - 0 1`;
}

// How bad the engine's score must be, from the player's view, to say a result was thrown away (centipawns). Tuned against
// 800 moves with tablebase results: no correct move was called a mistake; 2 subtle losing moves in 160 drawn endings slipped by.
export const slipped = (goal: 'win' | 'draw', cp: number) => (goal === 'win' ? cp < 100 : cp < -160);
