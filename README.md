# Chessic

Free, open-source chess opening trainer for Chrome (Manifest V3): drill your opening repertoire with spaced repetition (FSRS, via the MIT-licensed ts-fsrs).
Runs entirely on your device, with no server and no account.

## Develop

```bash
npm install
npm test          # scheduling + repertoire parsing
npm run build     # outputs dist/
npm run maia      # optional: rebuild public/maia/*.onnx from the Maia weights (needs `brew install lc0`)
npm run icons     # optional: redraw the PNG icons from public/icon.svg (needs Google Chrome)
npm run puzzles   # optional: rebuild public/puzzles.json from the Lichess puzzle database (needs zstd; streams ~311 MB)
```

Load it: `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and pick `dist/`.
Open it with the toolbar icon or Alt+Shift+O.
`npm run dev` serves `/sidepanel.html` for quick UI work (it uses localStorage instead of chrome.storage).

## How it works

The panel has five tabs (Train, Lessons, Puzzles, My games, Repertoire) under a header showing how many positions are due
and your puzzle rating. The board uses the standard Lichess pieces, shows coordinates and legal-move dots, highlights a king in check,
and comes in brown, green or blue (Repertoire tab).


- Repertoire: one line of moves per row (`1. e4 e5 2. Nf3 Nc6`). Every position where it's your turn becomes a card.
- Drill: the panel shows the most overdue card. A correct move comes back after 10 minutes, then days, then ever longer gaps,
  as FSRS predicts you would start to forget it. A miss shows the right move as an arrow and brings the card back in 10 minutes.
  Progress saved by the older SM-2 version is converted on load.
- My games: enter your Lichess and/or Chess.com username and check your last 20 finished games per site.
  Each game shows where it left your prep. If you played the wrong move, that position goes back into review (once per game).
  If your opponent played something your prep doesn't cover, **Add this line** puts the line in your repertoire so you can add your reply.
  Both sites' public APIs allow requests from the extension, so it needs no extra permissions.
- Lessons: 30 lessons: 10 openings for White, 12 for Black, and 8 famous traps (Legal's Mate, Fried Liver, Halosar,
  Blackburne Shilling, Englund, Lasker, Noah's Ark, and stopping Scholar's Mate). The panel plays the opponent's moves and you find yours,
  with a short explanation after each one. Finish one and add its line to your repertoire. Lessons live in `src/lessons.ts`,
  one line plus one note per learner move. Paid packs can use the same format.
- Game review: **Review** on any game in My games runs Stockfish 19 (lite, single-threaded WASM) on every position.
  It shows each side's accuracy and every inaccuracy (?!), mistake (?) and blunder (??). An evaluation graph shows the whole game; click it to jump to any move. Keyboard, as on Chess.com and Lichess:
  ← → step through moves, ↑ or Home for the first move, ↓ or End for the last. Click a marked move to see the move played
  (red arrow) and the engine's choice (green). Move labels use Lichess's thresholds, and accuracy is a port of Lichess's
  formula (a volatility-weighted mean averaged with a harmonic mean, so one blunder costs what it should). Given Lichess's own
  evaluations, it reproduced Lichess's accuracy exactly for 74 of 75 analysed games (the other was 1 point off).
  When the site has its own accuracy for the game (Chess.com always, Lichess for analysed games), that number is shown
  first, exactly as the site reports it, with Chessic's underneath.
- Play: practice games against a human-like bot (Maia, rated 1100, 1300, 1500, 1700 or 1900) or Stockfish at four strengths
  (Easy uses Skill Level 0 at depth 2, Strongest full strength at depth 12). Maia picks the moves people of that rating
  actually play, sampled so it varies like a person; it runs in the browser through onnxruntime-web, about 0.1 s a move.
  With the blunder guard on, a full-strength engine checks each of your moves; if one gives up 15+ win-chance points
  (Lichess's blunder line) it is taken back once with a "look again" message. Play it again to insist.
  With live score on (default), a score bar shows the evaluation after every move, the move list marks ?!, ? and ??
  the moment a move is played (yours and the bot's), and the game ends with a count of each side's blunders and mistakes.
- Friend mode (Play tab, Opponent: a friend): two players take turns on the panel's board. No guard; every move is
  scored for both sides, both players' mistakes become drills, and Flip board / End game buttons replace Resign.
  "Show marks: one move later" holds each verdict and score until the next move is played (works against the bot too).
- Review my latest game (Games tab): finds your most recent finished game on Lichess or Chess.com and reviews it.
- Fix my blunders: positions where the guard stopped you, and your blunders and mistakes found by any engine review,
  become drills in Train (answer: the engine's best move), scheduled with FSRS like repertoire cards.
- Puzzles: pick an opening and solve puzzles from real games in it. Your puzzle rating moves up or down after each one
  (Elo against the puzzle's rating), and the next puzzle is the unseen one closest to your rating.
  `public/puzzles.json` holds the most popular, well-tested puzzles from the Lichess database (CC0): up to 4 per opening
  and 200-point rating band, for openings with at least 12. It's committed, so building needs no download.
- Fair play: the engine only ever sees finished games loaded from the Lichess and Chess.com APIs.
  There is no way to give it a position or a PGN, and the extension never reads chess-site pages, so it can't help in a live game.
- Background: a badge shows how many cards are due, and a daily notification fires when reviews are waiting.

## License

GPL-3.0-or-later (see [LICENSE](LICENSE)), as required by chessground, Stockfish, Maia and Leela's move table.
Copyright (C) 2026 Reza Aleyasin. Privacy: see [PRIVACY.md](PRIVACY.md); nothing leaves your device except requests to
Lichess and Chess.com for your finished games.

## Engines and models

- Stockfish 19 lite (stockfish.js, GPL-3.0). The analysis engine is the multi-threaded build: the manifest makes the panel
  cross-origin isolated, so it uses all but one CPU core (about 9x the search speed of one core). Game reviews search each
  position for up to 0.3 s. Under `npm run dev` it falls back to the single-threaded build.
- Maia 1100-1900 (CSSLab/maia-chess, GPL-3.0), converted to ONNX with Leela Chess Zero's `leela2onnx`. The board encoding
  and move order follow Leela's classical 112-plane input (`src/maia.ts`, `src/lc0-moves.ts` from lc0, GPL-3.0).
- onnxruntime-web (MIT) runs Maia; its WebAssembly file is packaged by Vite, never loaded from a CDN.
- Package size is about 39 MB: Maia models 17 MB, ONNX runtime 15 MB, Stockfish 3.5 MB.
