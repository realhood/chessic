// Starter lessons. Paid packs can use this same shape: one note per move the learner makes.
export type Lesson = { id: string; title: string; color: 'w' | 'b'; line: string; notes: string[] };

export const lessons: Lesson[] = [
  {
    id: 'italian', title: 'Italian Game', color: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3',
    notes: [
      'Take the centre and open lines for your queen and bishop.',
      'Develop with a threat: the knight attacks e5.',
      'The bishop aims at f7, the weakest square in Black’s camp.',
      'Prepare d4 to build a big pawn centre later.',
      'The quiet Giuoco Pianissimo: e4 is protected and you castle next.',
    ],
  },
  {
    id: 'ruy-lopez', title: 'Ruy Lopez', color: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1',
    notes: [
      'Take the centre and open lines for your queen and bishop.',
      'Develop with a threat: the knight attacks e5.',
      'Pressure the knight that defends e5.',
      'Keep the pressure. Taking on c6 is playable but gives up the bishop pair.',
      'Castle first: if Black takes on e4, Re1 wins the pawn back.',
      'Protect e4 and get ready for c3 and d4.',
    ],
  },
  {
    id: 'scotch', title: 'Scotch Game', color: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4',
    notes: [
      'Take the centre and open lines for your queen and bishop.',
      'Develop with a threat: the knight attacks e5.',
      'Strike in the centre at once instead of slow manoeuvring.',
      'Recapture with a strong central knight and free play for your pieces.',
    ],
  },
  {
    id: 'london', title: 'London System', color: 'w',
    line: '1. d4 d5 2. Bf4 Nf6 3. e3 e6 4. Nf3 c5 5. c3 Nc6 6. Nbd2',
    notes: [
      'Claim the centre with the queen’s pawn.',
      'Develop the dark-squared bishop before e3 locks it in.',
      'Support d4 and open the light-squared bishop.',
      'Develop and control e5.',
      'Meet ...c5 by keeping a firm pawn chain.',
      'The knight supports e4 and leaves c3 for the pawn.',
    ],
  },
  {
    id: 'queens-gambit', title: 'Queen’s Gambit', color: 'w',
    line: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3',
    notes: [
      'Claim the centre with the queen’s pawn.',
      'Offer a wing pawn to pull Black’s d-pawn away from the centre.',
      'Add pressure to d5.',
      'Pin the knight that defends d5.',
      'Open the diagonal for your light-squared bishop.',
      'Finish developing and get ready to castle.',
    ],
  },
  {
    id: 'najdorf', title: 'Sicilian Najdorf', color: 'b',
    line: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6',
    notes: [
      'Fight for d4 with a wing pawn: an unbalanced, ambitious defence.',
      'Keep the knight out of e5 and open your c8 bishop.',
      'Trade a wing pawn for a centre pawn.',
      'Develop with a threat on e4.',
      'The Najdorf move: stop Nb5 and Bb5, and prepare ...e5 or ...b5.',
    ],
  },
  {
    id: 'caro-kann', title: 'Caro-Kann Classical', color: 'b',
    line: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6',
    notes: [
      'Prepare ...d5 while keeping your c8 bishop free.',
      'Challenge e4 straight away.',
      'Release the tension on your terms.',
      'Develop the bishop outside the pawn chain, with tempo on the knight.',
      'Keep the bishop on its good diagonal.',
    ],
  },
  {
    id: 'french-advance', title: 'French Advance', color: 'b',
    line: '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6',
    notes: [
      'Prepare ...d5 with solid support.',
      'Challenge the centre.',
      'Hit the base of White’s pawn chain.',
      'Add pressure on d4.',
      'Pile up on d4 and eye b2.',
    ],
  },
  {
    id: 'qgd', title: 'Queen’s Gambit Declined', color: 'b',
    line: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O',
    notes: [
      'Meet d4 with a classical stake in the centre.',
      'Decline the gambit and keep a firm hold on d5.',
      'Develop and defend d5.',
      'Break the pin calmly.',
      'King to safety; ...h6, ...b6 or ...Nbd7 come next.',
    ],
  },
  {
    id: 'kings-indian', title: 'King’s Indian Defence', color: 'b',
    line: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5',
    notes: [
      'Control e4 without committing a pawn.',
      'Prepare to fianchetto your bishop.',
      'The bishop on the long diagonal is the soul of this defence.',
      'Stop e5 and prepare ...e5 yourself.',
      'Castle before the centre opens.',
      'Strike back in the centre: the key King’s Indian break.',
    ],
  },
];
