// Everything the page says, in one place: the HTML, the Markdown copy, llms.txt and the structured data are all made from it.
// `since` is the Chessic version a feature arrived in; build.mjs marks it when the Chrome Web Store still serves an older one.
export const url = 'https://chessic.aleyas.in/';
export const store = 'https://chromewebstore.google.com/detail/chessic-chess-opening-tra/hhfchgljagchbachgeejffnaieoacdho';
export const github = 'https://github.com/realhood/chessic';
export const checked = '24 December 2026'; // when the comparison facts were last read on the sites below

export const title = 'Chessic: free chess opening trainer for Chrome';
export const description =
  'Learn chess openings and remember them with spaced repetition. A free Chrome extension with lessons, endgames, puzzles and game review. No account.';
export const headline = 'Learn chess openings and remember them';
export const intro =
  'Chessic is a free chess trainer in Chrome’s side panel. Openings, endgames, puzzles, practice games and game review, next to whatever you are doing. No account, no ads, no daily limit.';

export const features = [
  {
    id: 'openings', name: 'Opening lessons', since: '1.4.0', partly: true, shot: 'lesson', alt: 'Chessic lesson for the Italian Game with the plan explained under the board',
    title: 'Learn the plan, then the moves',
    text: 'Pick from 61 guided lessons, or search 3,177 named openings and variations. Each lesson tells you what you are trying to do before it shows you the moves, and gives the reason for each one.',
    points: ['53 openings and 8 famous traps', 'Search by name or by moves, like “Najdorf” or “e4 c5”', 'One click adds a line to your daily practice'],
    versus: 'The opening explorers on Lichess and Chess.com are great for looking up what people play. Chessic turns a line into a lesson, and the lesson into something you practise.',
  },
  {
    id: 'popular-openings', name: 'Popular openings by rating', since: '1.7.0', shot: 'popular', alt: 'Chessic showing how often each rating plays the Sicilian Defense, with why it is good and what to watch out for',
    title: 'See what players at your rating really play',
    text: 'Choose your rating range and see the most played openings for White and Black, counted from about 460,000 real Lichess games. Each one tells you why it’s good, what to watch out for, and which variations you will meet most.',
    points: ['Eight rating ranges, from under 1000 to 2200 and up', 'Sort by popularity, by results, or by what grows one range up', 'Go straight from a statistic to a lesson or a practice game'],
    versus: 'Lichess has a much bigger opening explorer that you can filter by rating. Chessic adds the reasons in plain words, and a lesson one click away.',
  },
  {
    id: 'spaced-repetition', name: 'Spaced repetition', since: '1.0.0', shot: 'drill', alt: 'A Chessic drill: an arrow shows the correct move after a mistake',
    title: 'Each move comes back just before you forget it',
    text: 'Chessic asks you for the next move in your own lines. Moves you know come back after days or weeks, and moves you miss come back in minutes. It uses FSRS, a modern scheduling method that learns from your answers.',
    points: ['Paste your own lines or a PGN', 'Separate lines for White and Black', 'A small badge shows how many moves are due'],
    versus: 'Chessbook uses the same FSRS method and does it well. Its free plan stops at 200 saved moves, and unlimited moves cost $8 a month. Chessic has no cap.',
  },
  {
    id: 'variations', name: 'Practice against variations', since: '1.4.0', shot: 'variations', alt: 'Practising the Caro-Kann Defense against 91 variations in Chessic',
    title: 'Your opponent won’t follow the book',
    text: 'Choose an opening and the other side plays a different named variation every time. The Caro-Kann alone has 91 of them. You learn to answer what comes, not to recite one line.',
    points: ['Works for every opening in the library', 'Shows how many variations you have met', 'Names the variation as it appears'],
    versus: 'A course usually takes you down one line at a time. Here the surprise is the exercise.',
  },
  {
    id: 'endgames', name: 'Endgame trainer', since: '1.4.0', shot: 'endgame', alt: 'Chessic endgame trainer explaining that Kh4 loses and Kf4 holds the draw',
    title: 'Win the endgames you should win',
    text: 'Play 31 essential endgames against Stockfish, from basic mates to Lucena, Philidor and Vancura. If a move throws the result away, you see it at once, take it back and try again.',
    points: ['Three levels, from first endgames to advanced', '238 starting positions, also mirrored, so you learn the idea and not one picture', 'Solved endgames come back later in a new position'],
    versus: 'A free Chess.com account opens the first position in each endgame section. In Chessic every position is open from the start.',
  },
  {
    id: 'puzzles', name: 'Puzzles', since: '1.6.0', partly: true, shot: 'puzzles', alt: 'Chessic puzzles tab with rated puzzles, Daily five, Storm, Streak and Three lives',
    title: '26,600 puzzles, seven ways to play',
    text: 'Real-game puzzles at your level, by tactic or by the openings you play. Go for a day streak with the Daily five, race the clock in Storm, or see how far one life takes you in Streak.',
    points: ['Every puzzle ends with a short explanation of the idea', 'Puzzles you miss are kept for another try', 'Badges and personal records, kept on your computer'],
    versus: 'A free Chess.com account gets 3 puzzles a day, and one Puzzle Rush a day after the first day. Lichess is free and unlimited, and it is where these puzzles come from. Chessic adds explanations and a list of your misses.',
  },
  {
    id: 'famous-games', name: 'Famous games', since: '1.6.0', shot: 'famous', alt: 'The solved Opera Game puzzle in Chessic with the story behind it',
    title: 'Find the moves that made history',
    text: 'Morphy at the Paris opera. Bobby Fischer at 13. Kasparov chasing a king across the board. You get the position, you find the move, and then you read the story and open the whole game.',
    points: ['12 famous finishes, from around 1750 to 1999', 'Solutions checked with Stockfish', 'Open the full game on the analysis board'],
    versus: 'Most puzzles are anonymous positions. These are the ones you will want to show a friend, and you can try three of them at the top of this page.',
  },
  {
    id: 'practice-games', name: 'Practice games', since: '1.9.0', partly: true, shot: 'guard', alt: 'The blunder guard in Chessic stopping a losing bishop move',
    title: 'A bot that plays like a person, and a guard for your blunders',
    text: 'Maia was trained on human games, so it makes the kind of mistakes people make at 1100 to 1900. The blunder guard stops you when you are about to give something away and asks you to look again.',
    points: ['Maia at five levels, Stockfish at four', 'Take a move back, or try another one from any earlier position', 'Every stopped blunder becomes a drill', 'Or play a friend on the same board'],
    versus: 'Chess.com gives free accounts one game a month against its Coach. Chessic’s guard is there in every game you play against a bot.',
  },
  {
    id: 'game-review', name: 'Game review and analysis', since: '1.5.0', partly: true, shot: 'review', alt: 'Chessic analysis board with a marked blunder, the score bar and three Stockfish lines',
    title: 'Review every game, not one a day',
    text: 'Paste a link to any finished Lichess or Chess.com game, or choose a site and load your own last 20. Step through it, try your own moves, and see Stockfish’s three best lines live. Your mistakes become drills.',
    points: ['Evaluation graph, move marks and accuracy', 'Shows the site’s own accuracy too, when it has one', 'Runs on your computer, gently: about 2.5 seconds of thinking per position'],
    versus: 'A free Chess.com account gets one full review a day. Lichess allows 40 server analyses a day. Chessic has no limit, because your own computer does the work.',
  },
  {
    id: 'private', name: 'Private and open source', since: '1.0.0', shot: 'my-lines', alt: 'The My lines tab in Chessic, where your own opening lines are kept',
    title: 'It’s yours. Nobody is watching',
    text: 'Your lines, progress and records stay in your browser. There is no account and no tracking, and Chessic has no permission to read the pages you visit. The code is public, so anyone can check.',
    points: ['No sign-up, no ads, nothing to buy', 'Only contacts Lichess or Chess.com when you ask for your games', 'Open source under GPL-3'],
    versus: 'Lichess and Listudy are free and open source too, and well worth using. Chessic is the one that sits beside your tabs.',
  },
];

export const compare = {
  columns: ['Chessic', 'Chess.com, free account', 'Lichess', 'Chessbook, free plan', 'Chessable, free account'],
  rows: [
    ['Price of everything', 'Free', 'Paid plans', 'Free', '$8 a month', 'Paid courses and PRO'],
    ['Drill your own opening lines', 'Unlimited', 'Not listed', 'Not listed', 'Up to 200 moves', 'Inside courses'],
    ['Puzzles', '26,600, no daily limit', '3 a day', 'Unlimited', 'Not listed', 'Inside courses'],
    ['Timed puzzle runs', 'Unlimited', '1 a day', 'Unlimited', 'Not listed', 'Not listed'],
    ['Full game review', 'Unlimited, on your computer', '1 a day', '40 a day on their servers', 'Checks games against your lines', 'Not listed'],
    ['Play other people online', 'No', 'Yes', 'Yes', 'Not listed', 'Not listed'],
    ['Phone app', 'No', 'Yes', 'Yes', 'Yes', 'Yes'],
  ],
  sources: [
    ['Chess.com membership levels', 'https://support.chess.com/en/articles/8562418-what-does-each-level-of-premium-membership-get-you'],
    ['Lichess features', 'https://lichess.org/features'],
    ['Chessbook pricing', 'https://chessbook.com/pricing'],
    ['Chessable on the App Store', 'https://apps.apple.com/us/app/chessable/id1523279049'],
    ['Listudy', 'https://listudy.org/en'],
  ],
  honest: [
    ['You want to play people, or train on your phone', 'Use Lichess or Chess.com. Chessic is a desktop trainer and has no online games.'],
    ['You want a full course by a grandmaster', 'Look at Chessable. Chessic’s lessons are short by design.'],
    ['You want free practice at your desk, without an account', 'That is exactly what Chessic is for.'],
  ],
};

export const faq = [
  ['Is Chessic really free?', 'Yes. Every feature is free, there is no paid plan, and there are no ads. The code is open source under the GPL-3 licence.'],
  ['Do I need a Chess.com or Lichess account?', 'No. You only enter a username if you want to review your own finished games. Lessons, drills, endgames, puzzles and practice games work without one.'],
  ['How do I memorise chess openings with it?', 'Take a lesson, or paste lines you already play. Chessic then asks you for the moves, and brings each one back just before you are likely to forget it. A few minutes a day is enough.'],
  ['Does it help me during live games?', 'No. Chessic never helps during a live game on Chess.com or Lichess, and it cannot see the page you are on. The engine only looks at finished games, puzzles and games you play inside Chessic.'],
  ['Which browsers does it work in?', 'Google Chrome on a computer. It opens in Chrome’s side panel, so you can keep it next to any page.'],
  ['Will it slow down my computer?', 'It is built to be light. The engine uses one processor core, or two while a review report is being prepared, and stops thinking when it has an answer.'],
  ['Where do the puzzles and bots come from?', 'The puzzles come from the free Lichess puzzle database. Maia is a research project trained on human games, and Stockfish is the open-source engine used for analysis.'],
];
