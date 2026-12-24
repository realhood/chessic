// Openings people choose, how often each strength plays them, and how they do with them, counted from real games.
export type Tally = [white: number, draw: number, black: number];
// One tally per rating range. `moves`: by spot id, the spot itself ('') and each move played there. `names`: positions of the library.
export type PopularFile = { from: string; to: string; games: number; moves: Record<string, Record<string, Tally[]>>; names: Record<string, Tally[]> };

// Lower edges of the rating ranges (Lichess ratings).
export const bands = [0, 1000, 1200, 1400, 1600, 1800, 2000, 2200];
export const bandName = (i: number) => (i === 0 ? `Under ${bands[1]}` : i === bands.length - 1 ? `${bands[i]} and up` : `${bands[i]}–${bands[i + 1]}`);
export const bandOf = (rating: number) => bands.findLastIndex((b) => rating >= b);

export const games = (t: Tally) => t[0] + t[1] + t[2];
export const score = (t: Tally, color: 'w' | 'b') => (100 * (t[color === 'w' ? 0 : 2] + t[1] / 2)) / games(t);
export const FLOOR = 1000; // fewer games than this say too little about results

// How one move does in one range. `edge` is its score minus the average score from the same spot, only when there are
// enough games; `clear` when that gap is at least 2 points and three standard errors. `next` is the share one range up.
export type Row = { move: string; share: number; games: number; edge?: number; clear: boolean; next?: number };
export function rank(spot: Record<string, Tally[]>, moves: string[], color: 'w' | 'b', band: number): Row[] {
  const all = spot[''];
  const none: Tally = [0, 0, 0];
  const share = (m: string, i: number) => games(spot[m]?.[i] ?? none) / Math.max(1, games(all[i]));
  return moves.map((move) => {
    const t = spot[move]?.[band] ?? none;
    const n = games(t);
    const edge = n >= FLOOR ? score(t, color) - score(all[band], color) : undefined;
    const known = all[band + 1] && games(all[band + 1]) >= FLOOR;
    return { move, share: share(move, band), games: n, edge, clear: edge !== undefined && Math.abs(edge) >= Math.max(2, 150 / Math.sqrt(n)), next: known ? share(move, band + 1) : undefined };
  }).sort((a, b) => b.share - a.share);
}

// A spot is a position where you decide; its choices are the moves people play there.
export type Choice = { move: string; title: string; lessons?: string[]; why: string; care: string };
export type Spot = { id: string; side: 'w' | 'e4' | 'd4'; title: string; line: string; choices: Choice[] };
const c = (move: string, title: string, why: string, care: string, ...lessons: string[]): Choice => ({ move, title, why, care, lessons });
export const colorOf = (s: Spot) => (s.side === 'w' ? 'w' : 'b');

export const spots: Spot[] = [
  { id: 'first', side: 'w', title: 'Your first move', line: '', choices: [
    c('e4', 'King’s Pawn', 'Takes the centre and frees your queen and bishop at once. Leads to open games full of tactics.', 'Black has many different answers, so you need a simple plan against each: 1…e5, the Sicilian, the French and the Caro-Kann.'),
    c('d4', 'Queen’s Pawn', 'Takes the centre with a pawn the queen already protects. Games are steadier, and one set-up can cover a lot.', 'The fight is slower. Learn where the pawn breaks are, usually c4 or e4.'),
    c('c4', 'English Opening', 'Fights for d5 from the side and avoids much of what Black has prepared.', 'It is flexible, so you need to understand plans and not only moves.', 'english'),
    c('Nf3', 'Réti and flank set-ups', 'Develops first, stops …e5, and keeps d4 and c4 possible.', 'Easy to drift without a plan. Decide early how you will attack the centre.', 'reti', 'kings-indian-attack'),
    c('b3', 'Nimzo-Larsen Attack', 'The bishop on b2 aims straight at Black’s kingside, and few opponents have studied it.', 'You let Black build a centre, so be ready to attack it.'),
    c('f4', 'Bird Opening', 'Controls e5 and prepares a kingside attack.', 'It weakens your king. First learn what to do against 1…e5, From’s Gambit.'),
    c('g3', 'Hungarian Opening', 'A safe start: the bishop goes to g2 and you castle quickly.', 'It does nothing in the centre yet. Follow up with d4, c4 or e4.'),
    c('e3', 'Van’t Kruijs Opening', 'Solid, and it can become a Queen’s Pawn game later.', 'Too modest: Black gets an equal centre for free. 1. e4 or 1. d4 ask more of Black.'),
  ] },
  { id: 'e4e5', side: 'w', title: 'After 1. e4 e5', line: 'e4 e5', choices: [
    c('Nf3', 'King’s Knight', 'Develops and attacks e5 in one move. The Italian, the Ruy Lopez and the Scotch all start here.', 'Also know what to do against 2…Nf6 (the Petroff) and 2…d6 (the Philidor).'),
    c('Bc4', 'Bishop’s Opening', 'Heads for Italian positions while avoiding the Petroff, and keeps f4 possible.', 'Don’t count on a quick mate on f7. Develop as if Black sees everything.'),
    c('Nc3', 'Vienna Game', 'Protects e4 and prepares f4. Natural-looking replies can go wrong quickly.', 'After 2…Nf6 3. f4 the right answer is 3…d5. Be ready for it.', 'vienna-gambit'),
    c('f4', 'King’s Gambit', 'Gives a pawn for the centre and an open f-file. Good practice for attacking.', 'Your own king gets drafty too. Not for you if you like quiet games.', 'kings-gambit'),
    c('d4', 'Center Game and Danish Gambit', 'Opens the centre on move two.', 'If you take back with the queen, Black wins time by attacking it. The Scotch (2. Nf3 first) avoids that.'),
    c('Qh5', 'Early queen attack', 'Beats people who don’t see the threat of mate on f7.', 'Once it is defended, your queen is chased and you fall behind. Learn it mainly so you can beat it.', 'stop-scholars-mate'),
    c('d3', 'Quiet pawn move', 'Protects e4 and keeps the game simple.', 'It shuts in your own bishop and lets Black do as they like. 2. Nf3 is more useful.'),
  ] },
  { id: 'knights', side: 'w', title: 'After 1. e4 e5 2. Nf3 Nc6', line: 'e4 e5 Nf3 Nc6', choices: [
    c('Bc4', 'Italian Game', 'Every move develops or fights for the centre, and the bishop aims at f7, Black’s weakest square.', 'Against 3…Nf6 play the calm 4. d3, or learn 4. Ng5 properly.', 'italian', 'evans-gambit', 'fried-liver'),
    c('Bb5', 'Ruy Lopez', 'Keeps lasting pressure on the knight that guards e5. A main weapon of world champions for over a century.', 'Black has many good answers, so it takes more study than the Italian.', 'ruy-lopez', 'ruy-exchange'),
    c('d4', 'Scotch Game', 'Opens the centre at once, so pieces come out fast and there is less to remember.', 'Your knight on d4 is attacked early. Know the replies 4…Bc5 and 4…Nf6.', 'scotch', 'scotch-gambit'),
    c('Nc3', 'Three and Four Knights', 'Simple, natural development. Hard to get a bad position with.', 'It puts less pressure on Black, so you have to outplay them later.', 'four-knights', 'halosar-trap'),
    c('c3', 'Ponziani Opening', 'Prepares d4 with a big centre, and few opponents know the best reply.', 'It takes c3 away from your knight. After 3…d5 or 3…Nf6 Black is comfortable.'),
    c('d3', 'Quiet pawn move', 'Safe and easy to play.', 'It blocks your own bishop. Play 3. Bc4 first, then d3.'),
  ] },
  { id: 'vs-sicilian', side: 'w', title: 'Against the Sicilian (1. e4 c5)', line: 'e4 c5', choices: [
    c('Nf3', 'Open Sicilian', 'Prepares d4, which gives you space, fast development and real attacking chances.', 'Black’s systems differ a lot. Learn one set-up against each, starting with 2…d6 and 2…Nc6.'),
    c('Nc3', 'Closed Sicilian', 'Keeps the centre closed and builds a kingside attack with g3 and f4.', 'It is slow. Watch Black’s play on the queenside.'),
    c('d4', 'Smith-Morra Gambit', 'Gives a pawn for quick development and open files.', 'If the attack stops, you are a pawn down. Keep making threats.', 'smith-morra'),
    c('c3', 'Alapin', 'Prepares d4 so you can take back with a pawn, and it avoids most Sicilian theory.', 'Learn the two main replies, 2…d5 and 2…Nf6.', 'alapin'),
    c('Bc4', 'Bowdler Attack', 'Natural and quick to develop.', 'Black answers …e6 and …d5 and wins time by hitting the bishop. 2. Nf3 is the better move order.'),
    c('f4', 'McDonnell Attack', 'Goes for the kingside from move two.', '2…d5 is a strong answer. Playing Nc3 first avoids it.'),
    c('d3', 'Quiet pawn move', 'Avoids theory and often becomes a King’s Indian set-up with g3 and Bg2.', 'It gives Black an easy share of the centre.', 'kings-indian-attack'),
  ] },
  { id: 'vs-french', side: 'w', title: 'Against the French (1. e4 e6 2. d4 d5)', line: 'e4 e6 d4 d5', choices: [
    c('e5', 'Advance Variation', 'Takes space and shuts in the c8 bishop. The plan is easy to understand.', 'Black will attack d4 with …c5, …Nc6 and …Qb6. Have it protected.'),
    c('exd5', 'Exchange Variation', 'Opens the position with nothing to memorise.', 'It frees Black’s bad bishop, so the position is equal.'),
    c('Nc3', 'Classical and Winawer', 'Protects e4 and keeps the tension. White’s most ambitious choice.', 'Black can pin the knight with 3…Bb4, which leads to sharp lines you must know.'),
    c('Nd2', 'Tarrasch Variation', 'Protects e4 and avoids the pin, so your pawns stay healthy.', 'It blocks your c1 bishop for a while, and 3…c5 gives Black free play.', 'french-tarrasch'),
    c('Bd3', 'Bishop to d3', 'Protects e4 and develops.', 'After 3…dxe4 4. Bxe4 Nf6 Black gains time against the bishop. 3. Nc3 or 3. Nd2 is better.'),
  ] },
  { id: 'vs-caro', side: 'w', title: 'Against the Caro-Kann (1. e4 c6 2. d4 d5)', line: 'e4 c6 d4 d5', choices: [
    c('e5', 'Advance Variation', 'Takes space and makes Black’s bishop on f5 a target.', 'Black hits back with …c5. Develop quickly and don’t only push pawns.', 'caro-short'),
    c('exd5', 'Exchange Variation', 'Simple development with a clear plan on the kingside. Little theory.', 'Easy for Black too. Playing c4 next (the Panov) makes it sharper.'),
    c('Nc3', 'Classical Variation', 'Develops and protects e4. After the trade on e4 you have a strong central knight.', 'Black’s position is solid, so you need patience.'),
    c('Nd2', 'Modern move order', 'Usually the same as 3. Nc3 after the trade on e4, and it stays clear of your c-pawn.', 'It blocks the c1 bishop until the knight moves.'),
    c('f3', 'Fantasy Variation', 'Keeps a big centre and surprises many Caro-Kann players.', 'It weakens your king a little. Know the reply 3…dxe4 4. fxe4 e5.'),
  ] },
  { id: 'd4d5', side: 'w', title: 'After 1. d4 d5', line: 'd4 d5', choices: [
    c('c4', 'Queen’s Gambit', 'Offers a wing pawn to win the centre, and Black can’t safely keep it. You get space and clear plans.', 'Know the three main replies: 2…e6, 2…c6 and 2…dxc4.', 'queens-gambit'),
    c('Bf4', 'London System', 'One solid set-up against almost everything, which leaves study time for tactics and endgames.', 'Don’t play on autopilot. Watch for an early …c5 and …Qb6 hitting b2.', 'london'),
    c('Nf3', 'Knight first', 'Useful in every plan: you can still choose the Queen’s Gambit, the London or the Colle.', 'Have a plan ready for move three.', 'colle'),
    c('Nc3', 'Jobava London and Veresov', 'Quick development with ideas like Nb5 and castling queenside.', 'The knight blocks your c-pawn, so be active before Black takes over the queenside.', 'jobava-london'),
    c('e3', 'Quiet pawn move', 'Solid, and can become a Colle.', 'It locks in the c1 bishop. Playing Bf4 first gets it out.', 'colle'),
    c('e4', 'Blackmar-Diemer Gambit', 'Gives a pawn for open lines and quick threats. Fun in fast games.', 'Against careful defence you are simply a pawn down.'),
  ] },
  { id: 'd4nf6', side: 'w', title: 'After 1. d4 Nf6', line: 'd4 Nf6', choices: [
    c('c4', 'Main lines', 'Takes the most space and keeps every strong plan open, including the Catalan.', 'You need an answer to the King’s Indian and the Nimzo-Indian.', 'catalan'),
    c('Bf4', 'London System', 'The same set-up as against 1…d5, so there is less to learn.', 'Against …g6 set-ups your bishop bites on a solid d6 and e5. Play h3 to keep it.', 'london'),
    c('Nf3', 'Knight first', 'Flexible: the London, the Colle and the main lines are all still possible.', 'Decide by move three.', 'colle'),
    c('Nc3', 'Jobava and Veresov', 'Prepares e4 and quick play.', 'After 2…d5 the c-pawn is blocked, so use your pieces actively.', 'jobava-london'),
    c('Bg5', 'Trompowsky Attack', 'Takes Black out of their prepared defence on move two.', 'You may give the bishop for a knight. Know what you want back: doubled pawns or space.', 'trompowsky'),
    c('e3', 'Quiet pawn move', 'Safe and simple.', 'It locks in the c1 bishop and gives Black a free hand.'),
  ] },

  { id: 'e4', side: 'e4', title: 'Your answer to 1. e4', line: 'e4', choices: [
    c('e5', 'Classical reply', 'Takes your share of the centre and opens lines for your bishop and queen. The best school for learning chess.', 'White can choose many openings, so learn one answer to the Italian, the Scotch and the Ruy Lopez.', 'two-knights', 'petroff', 'philidor', 'berlin', 'marshall', 'blackburne-shilling', 'noahs-ark'),
    c('c5', 'Sicilian Defense', 'Fights for the centre from the side and unbalances the game, so you can play to win as Black.', 'There is a lot to learn. Pick one line and stay with it, and prepare for the sidelines too.', 'najdorf', 'dragon', 'accelerated-dragon', 'taimanov', 'sveshnikov'),
    c('e6', 'French Defense', 'Very sturdy, with a clear plan: attack White’s centre with …c5 and …f6.', 'The c8 bishop is often stuck behind your own pawns. Finding it a job is the main problem.', 'french-advance', 'french-classical', 'french-winawer'),
    c('c6', 'Caro-Kann Defense', 'Solid pawns, and the light bishop often gets out before you play …e6.', 'You have less space at first. Know how to free yourself with …c5.', 'caro-kann', 'caro-advance', 'caro-exchange'),
    c('d5', 'Scandinavian Defense', 'You decide the opening on move one, and there is little to memorise.', 'After 2. exd5 Qxd5 3. Nc3 your queen moves again. Choose its square and learn it well.', 'scandinavian'),
    c('d6', 'Pirc Defense', 'Lets White build a centre, then hits it. The same set-up works against almost anything.', 'If you wait too long, White rolls over you. Strike with …e5 or …c5 in time.', 'pirc'),
    c('g6', 'Modern Defense', 'The bishop goes to g7 first, and you choose your pawn moves after seeing White’s plan.', 'White gets a lot of space, so you must be comfortable defending first.'),
    c('b6', 'Owen Defense', 'The bishop on b7 presses on e4 at once, and few people know it.', 'White gets the whole centre and good attacking chances.'),
    c('Nf6', 'Alekhine Defense', 'Invites White’s pawns forward so you can attack them later.', 'Your knight gets chased. If White supports the centre well, you are short of space.', 'alekhine'),
    c('Nc6', 'Nimzowitsch Defense', 'Unusual and playable, and it can still become a 1…e5 game.', 'The knight blocks your c-pawn, which makes it harder to challenge the centre.'),
  ] },
  { id: 'd4', side: 'd4', title: 'Your answer to 1. d4', line: 'd4', choices: [
    c('d5', 'Classical reply', 'Stops e4 and takes an equal share of the centre. The easiest answer to understand.', 'Next, choose your reply to 2. c4 below, and have a set-up against the London.', 'against-london'),
    c('Nf6', 'Indian Defenses', 'Stops e4 with a piece and keeps your pawn plan secret. The King’s Indian and the Nimzo-Indian start here.', 'You need to know which defence you are heading for. See 2. c4 below.', 'kings-indian', 'nimzo-indian'),
    c('e6', 'Horwitz Defense', 'You can still choose the Queen’s Gambit Declined, a Dutch or a Nimzo-Indian.', 'White can answer 2. e4, and then you are in a French.'),
    c('e5', 'Englund Gambit', 'Sets a trap: White can lose quickly after taking the pawn carelessly.', 'Against correct play you are just a pawn down with nothing for it.', 'englund-trap'),
    c('c5', 'Old Benoni', 'Attacks d4 at once and unbalances the game.', 'After 2. d5 White has more space. Playing 1…Nf6 first is the better version.', 'modern-benoni'),
    c('g6', 'Modern Defense', 'The same set-up you can use against 1. e4, so there is less to learn.', 'White can take the whole centre. You must hit back with …c5 or …e5.'),
    c('f5', 'Dutch Defense', 'Grabs e4 and aims for the king from move one.', 'It loosens your own king. Watch the diagonal from h5 to e8 in the first moves.', 'leningrad-dutch'),
    c('d6', 'Old Indian set-ups', 'Prepares …e5 and can turn into a King’s Indian or a Pirc.', 'White may trade queens after …e5, so be ready for an early endgame.'),
    c('c6', 'Slav or Caro-Kann set-up', 'Prepares …d5 with a solid pawn chain.', 'White can answer 2. e4, and then you are in a Caro-Kann.', 'slav'),
    c('b6', 'English Defense', 'The bishop on b7 fights for e4 from far away.', 'White gets a big centre. You must attack it soon.'),
    c('Nc6', 'Mikenas Defense', 'Surprises White on move one.', 'White gains time with d5, and your c-pawn is blocked.'),
  ] },
  { id: 'qg', side: 'd4', title: 'Against the Queen’s Gambit (1. d4 d5 2. c4)', line: 'd4 d5 c4', choices: [
    c('e6', 'Queen’s Gambit Declined', 'The most trusted answer: a strong point on d5, easy development and a safe king.', 'The c8 bishop needs a plan, such as …b6, or free yourself with …c5.', 'qgd', 'lasker-trap'),
    c('c6', 'Slav Defense', 'Holds d5 without locking in the c8 bishop. Solid and easy to understand.', 'Careful with …Bf5 too early: White often answers Qb3, hitting b7.', 'slav', 'semi-slav'),
    c('dxc4', 'Queen’s Gambit Accepted', 'Take the pawn, give it back, and use the time to develop freely.', 'Don’t try to hold the pawn with …b5. That usually costs you the queenside.', 'qga'),
    c('Nf6', 'Marshall Defense', 'Looks natural, and many people play it.', 'After 3. cxd5 Nxd5 4. e4 White gains time and the centre. 2…e6 or 2…c6 is better.'),
    c('Nc6', 'Chigorin Defense', 'Fights with pieces instead of pawns.', 'You often give a bishop for a knight, and White gets the centre.'),
    c('e5', 'Albin Countergambit', 'Gives a pawn for a strong one on d4 and quick play, with a famous trap.', 'If White develops calmly, the pawn on d4 becomes weak.', 'lasker-trap'),
    c('c5', 'Austrian Defense', 'Hits the centre at once.', 'White takes on d5 and gets the better pawns.'),
    c('Bf5', 'Baltic Defense', 'Gets the light bishop out before …e6.', 'It leaves b7 and d5 short of defenders. White answers cxd5 and Qa4+ or Qb3.'),
  ] },
  { id: 'indian', side: 'd4', title: 'After 1. d4 Nf6 2. c4', line: 'd4 Nf6 c4', choices: [
    c('e6', 'Nimzo-Indian family', 'Leads to the Nimzo-Indian after 3. Nc3 and the Queen’s Indian after 3. Nf3. Among Black’s most respected defences.', 'You need both, because White chooses which one you get.', 'nimzo-indian', 'queens-indian', 'qgd'),
    c('g6', 'King’s Indian and Grünfeld', 'The King’s Indian gives one set-up and an attack on the king. The Grünfeld hits White’s centre with pieces.', 'In the King’s Indian you are in a race, so don’t start your attack late.', 'kings-indian', 'grunfeld'),
    c('c5', 'Benoni and Benko', 'Unbalances the game: queenside play and an open diagonal for your bishop.', 'White gets space and a strong pawn on d5. Risky if you play slowly.', 'modern-benoni', 'benko'),
    c('d5', 'Marshall Defense', 'Looks natural.', 'After 3. cxd5 Nxd5 4. e4 White gains time and the centre. Play …e6 first.'),
    c('d6', 'Old Indian Defense', 'Prepares …e5 with a solid position.', 'A little passive. The bishop on e7 does less than on g7.'),
    c('e5', 'Budapest Gambit', 'Gives a pawn for a moment and usually wins it back with active pieces.', 'White can give the pawn back for a calm edge. Know where your knight goes after 3. dxe5.'),
    c('c6', 'Slav move order', 'Prepares …d5 and often becomes a Slav.', 'White can stop …d5 plans with an early Nc3 and e4.', 'slav'),
    c('b6', 'Early queenside set-up', 'Heads for a Queen’s Indian.', 'White may get e4 in. Playing 2…e6 first is safer.'),
  ] },
];
