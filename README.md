<p align="center">
  <img src="store/icon512.png" width="112" alt="Chessic logo: a white knight on a green tile">
</p>

<h1 align="center">Chessic</h1>

<p align="center">
  <b>Free, open-source chess opening trainer for Chrome.</b><br>
  Drills, lessons, puzzles, a human-like bot and Stockfish review, all on your device.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/chessic-chess-opening-tra/hhfchgljagchbachgeejffnaieoacdho?utm_source=github&utm_medium=readme&utm_campaign=install-button"><img src="https://img.shields.io/badge/Install%20from%20the%20Chrome%20Web%20Store-2f8f4e?style=for-the-badge&logo=googlechrome&logoColor=white" height="40" alt="Install Chessic from the Chrome Web Store"></a>
</p>

<p align="center">
  <b><a href="https://chessic.aleyas.in">Website: chessic.aleyas.in</a></b> ·
  <b><a href="https://chromewebstore.google.com/detail/chessic-chess-opening-tra/hhfchgljagchbachgeejffnaieoacdho?utm_source=github&utm_medium=readme&utm_campaign=top-link">Chrome Web Store</a></b>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/realhood/chessic?color=2f8f4e" alt="License: GPL-3.0"></a>
  <a href="https://github.com/realhood/chessic/commits/main"><img src="https://img.shields.io/github/package-json/v/realhood/chessic?label=version&color=2f8f4e" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-2f8f4e" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/no%20account%2C%20no%20ads-free%20forever-2f8f4e" alt="No account, no ads, free forever">
</p>

<p align="center">
  <img src="store/promo-marquee.png" alt="Chessic: the free chess opening trainer for Chrome, shown in Chrome's side panel">
</p>

## Install

[Add Chessic to Chrome](https://chromewebstore.google.com/detail/chessic-chess-opening-tra/hhfchgljagchbachgeejffnaieoacdho?utm_source=github&utm_medium=readme&utm_campaign=install-text), then open it with the toolbar icon or Alt+Shift+O.

## Features

- **Repertoire drills** with spaced repetition (FSRS): every position where it's your move comes back just before you'd forget it.
- **61 guided lessons**: 22 openings for White, 31 for Black and 8 famous traps, with an explanation after every move.
  Follow the arrows once, then play the line from memory.
- **3,177 openings and variations** to search by name or moves, learn from either side, add to your lines or play out against
  the bot. The opening's name shows on the board as you play.
- **Popular openings by rating**: pick your rating range and see what players there really choose, counted from 461,702 Lichess
  games, with why each opening is good, what to watch out for, and the variations you will meet most.
- **Practise against every variation**: the opponent picks a different named line each time, so you learn to answer what comes
  instead of reciting one line. Each guided opening also explains the plan, not only the moves.
- **31 key endgames** in three levels, from basic mates to Lucena, Philidor and Vancura. You play them out against Stockfish; a
  move that throws the win or draw away is taken back and explained. Every starting position is proven by a tablebase.
- **Puzzles**: 26,600+ real-game puzzles from the Lichess database, by tactic or by opening (137 of them), at your level. Each one
  ends with a short explanation of the idea. Seven ways to play: rated, Daily five, Storm (3 minutes), Streak, Three lives,
  12 famous games with their stories, and your own misses. Day streaks, records and badges, all kept on your device.
- **Practice games** against Maia, a bot that plays like a 1100–1900 human, or Stockfish, with an optional blunder guard,
  live score and move marks. Friend mode lets two players take turns on one board.
- **Analyze any finished game**: paste a Lichess or Chess.com link, or a PGN. Your game, a friend's or a champion's.
- **Game review** of your finished Lichess and Chess.com games: evaluation graph, the site's own accuracy plus Chessic's,
  every mistake with the better move. Try your own moves on the board, with the engine's three best lines and a score bar live.
  Step with buttons or arrow keys. Your blunders become drills.
- **Light on your computer**: engines start when needed and shut down after a minute unused.
- **Private by design**: no account, no server, no ads. It never reads or changes the websites you visit.

## Screenshots

<table>
  <tr>
    <td><img src="store/screenshot-1.png" alt="Drill: a correction arrow shows the repertoire move Nf3"></td>
    <td><img src="store/screenshot-2.png" alt="Practice game against Maia with live score and a blunder marked"></td>
  </tr>
  <tr>
    <td><img src="store/screenshot-3.png" alt="Game review with evaluation graph and Chess.com accuracy"></td>
    <td><img src="store/screenshot-4.png" alt="Endgame trainer: build a bridge in the Lucena position"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="store/screenshot-5.png" width="50%" alt="Openings library: search 3,177 openings and variations"></td>
  </tr>
</table>

## About

Chrome extension (Manifest V3) built with Vite and TypeScript. Repertoire drills use spaced repetition (FSRS, via the
MIT-licensed ts-fsrs). Runs entirely on your device, with no server and no account.

## Develop

```bash
npm install
npm test          # scheduling + repertoire parsing
npm run build     # outputs dist/
npm run maia      # optional: rebuild public/maia/*.onnx from the Maia weights (needs `brew install lc0`)
npm run icons     # optional: redraw the PNG icons from public/icon.svg (needs Google Chrome)
npm run puzzles   # optional: rebuild public/puzzles.json from the Lichess puzzle database (needs zstd; streams ~311 MB)
```

To run your own build: open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and pick `dist/`.
Open it with the toolbar icon or Alt+Shift+O.
`npm run dev` serves `/sidepanel.html` for quick UI work (it uses localStorage instead of chrome.storage).

## How it works

The panel has six tabs (Train, Play, Learn, Puzzles, Games, My lines) under a header showing how many positions are due
and your puzzle rating. The board appears when something is on it and belongs to the tab that started it, so other tabs can be
browsed without ending a game. The board uses the standard Lichess pieces, shows coordinates and legal-move dots, highlights a king in check,
and comes in brown, green or blue (My lines tab).


- Repertoire: one line of moves per row (`1. e4 e5 2. Nf3 Nc6`). White and Black have their own lines. Every position where it's your turn becomes a card;
  where two of your lines part, either move counts as known and the panel asks for the one that is due.
- Drill: the panel shows the most overdue card. A correct move comes back after 10 minutes, then days, then ever longer gaps,
  as FSRS predicts you would start to forget it. A miss shows the right move as an arrow and brings the card back in 10 minutes.
  Progress saved by the older SM-2 version is converted on load.
- Analyze any game (Games tab): paste a link to a finished Lichess or Chess.com game, yours or anyone's, or its PGN from any site.
  Lichess gives a game from its link. Chess.com's public API can only list a player's games, so for its links the panel also asks for
  one player's name and looks through the last 12 months that player played.
- My games: choose Lichess or Chess.com. Each keeps its own username, and only the chosen site's last 20 finished games are shown.
  Each game shows where it left your prep. If you played the wrong move, that position goes back into review (once per game).
  If your opponent played something your prep doesn't cover, **Add this line** puts the line in your repertoire so you can add your reply.
  Both sites' public APIs allow requests from the extension, so it needs no extra permissions.
- Lessons: 61 guided lessons: 22 openings for White, 31 for Black, and 8 famous traps (Legal's Mate, Fried Liver, Halosar,
  Blackburne Shilling, Englund, Lasker, Noah's Ark, and stopping Scholar's Mate). The panel plays the opponent's moves and you find yours,
  with a short explanation after each one. Finish one and add its line to your repertoire. Lessons live in `src/lessons.ts`,
  one line plus one note per learner move.
- Openings library: `public/openings.json` holds the 3,865 named lines of [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)
  (CC0; rebuild with `npm run openings`). Each is stored with a hash of its final position, so names are found whatever the move order.
- Popular at your rating: `public/popular.json` holds, for eight rating ranges, how often each move is played in 12 key positions, with
  results, plus how often each named variation is reached. It is counted from real rated games in the
  [Lichess database](https://database.lichess.org) (CC0): blitz and slower, players within 150 points, no bots, no abandoned games.
  A part of a month is enough: rebuild with `MONTH=2026-11 npm run popular`, which stops by itself after 25 minutes. Results are only shown from 1,000 games up,
  and only called good or bad when the gap to the average is at least 2 points and three standard errors. The build fails if a list hides moves people
  really play. Reasons live in `src/popular.ts`, notes on variations in `src/variations.ts`.
- Endgames: `src/endgames.ts` holds the 31 themes, `public/endgames.json` up to 8 starting positions each, all checked with the
  Lichess tablebase by `npm run endgames`. Positions are mirrored and swap colours at random. During play Stockfish is the
  referee: tested on about 800 moves with known results, it never called a correct move a mistake, and missed 2 losing moves in
  the drawn endings. Solved endgames come back with FSRS, in another position.
- Resources: games use one single-threaded Stockfish for both the bot and the score, because at depth 12 more threads cost about
  five times the memory and answer no faster. Game review uses one core for the report and one for the live lines, which stop thinking after 2.5 s.
  Maia runs in its own worker. WebAssembly memory never shrinks, so unused workers are closed after a minute.
- Game review: **Analyze** on any game runs Stockfish 19 (lite, WASM) on every position.
  It shows each side's accuracy and every inaccuracy (?!), mistake (?) and blunder (??). An evaluation graph shows the whole game; click it to jump to any move. Buttons
  under the board step through it. A marked move carries its mark on the board, with the better move one click away. The board always shows the position after one single move, and moving a piece
  starts a side line. A second Stockfish shows its three best lines live, in about 0.2 s. Keys: ← → for one
  move, ↑ ↓ for the ends, F to flip, E for the engine. Move labels use Lichess's thresholds, and accuracy is a port of Lichess's
  formula (a volatility-weighted mean averaged with a harmonic mean, so one blunder costs what it should). Given Lichess's own
  evaluations, it reproduced Lichess's accuracy exactly for 74 of 75 analysed games (the other was 1 point off).
  When the site has its own accuracy for the game (Chess.com always, Lichess for analysed games), that number is shown
  first, exactly as the site reports it, with Chessic's underneath.
- Play: practice games against a human-like bot (Maia, rated 1100, 1300, 1500, 1700 or 1900) or Stockfish at four strengths
  (Easy uses Skill Level 0 at depth 2, Strongest full strength at depth 12). Maia picks the moves people of that rating
  actually play, sampled so it varies like a person; it runs in the browser through onnxruntime-web, about 0.1 s a move.
  With the blunder guard on, a full-strength engine checks each of your moves; if one gives up 15+ win-chance points
  (Lichess's blunder line), or three pawns when you are already worse, it is taken back with a "look again" message. Every
  new blunder is stopped; play the same move again to insist.
  With live score on (default), a score bar shows the evaluation after every move, the move list marks ?!, ? and ??
  the moment a move is played (yours and the bot's), and the game ends with a count of each side's blunders and mistakes.
- Going back in a practice game: the buttons under the board and the arrow keys step through the moves so far. Play a different move
  from any earlier position and the game goes on from there. **Take back** undoes your last move and the reply, also after the game has ended. Moves
  taken back don't count in the final tally, but their blunders stay in Train as drills.
- Friend mode (Play tab, Opponent: a friend): two players take turns on the panel's board. No guard; every move is
  scored for both sides, both players' mistakes become drills, and an End game button replaces Resign.
  "Show marks: one move later" holds each verdict and score until the next move is played (works against the bot too).
- Fix my blunders: positions where the guard stopped you, and your blunders and mistakes found by any engine review,
  become drills in Train (answer: the engine's best move, or another move about as good), scheduled with FSRS like repertoire cards.
- Puzzles: pick a tactic or an opening. Your puzzle rating uses Glicko-2 with the settings Lichess uses
  for puzzles (`src/glicko.ts`, tested against the values in Lichess's own tests): it starts at 1500 and moves fast, then settles, and shows a "?"
  until it is sure enough. A tactic picked in advance hints at the answer, so it counts less, with Lichess's weights. The next puzzle is
  an unseen one within about 200 points of your rating. A hint, or a puzzle seen before, leaves the rating as it is.
- Puzzle challenges never change the rating. The Daily five are chosen from the date alone, so everyone gets the same ones
  without a server. Storm uses Lichess's rules: combos of 5, 12, 20 and 30 moves win time, a miss costs 10 seconds. The famous
  games in `src/famous.ts` are checked for legality by a test, and their solutions were checked with Stockfish.
  `public/puzzles.json` holds the most popular, well-tested puzzles from the Lichess database (CC0): up to 5 per
  opening and 70 per tactic in each 200-point rating band, for openings with at least 12. It's committed, so building needs no download.
- Fair play: the engine only sees finished games. Games from Lichess and Chess.com come from their public APIs, and a game still in
  progress is refused. A pasted PGN must carry a result. The extension never reads chess-site pages, so it can't follow a live game.
