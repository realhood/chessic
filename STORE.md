# Chrome Web Store listing

Copy these into the Developer Dashboard. Store assets are in `store/`.

## Store listing

**Title** (from `public/_locales/en/messages.json`; other languages in `store/listing-translations.md`): Chessic: Chess Opening Trainer & Puzzles

**Summary** (from `public/_locales/en/messages.json`, 132 characters max):
Learn chess openings with spaced repetition, lessons, puzzles, a human-like bot and engine review. Free and private.

**Category:** Education · **Language:** English

**Description:**

Chessic is a free chess opening trainer that helps you learn your openings and stop repeating the same mistakes. It lives in Chrome's side panel,
runs entirely on your computer, and is free and open source: no account, no ads, no subscription.

TRAIN YOUR REPERTOIRE
• Paste your lines and drill every position where it is your move.
• Spaced repetition (FSRS) brings each position back just before you would forget it.
• A badge shows how many positions are due, and a daily reminder keeps you on track.

LEARN OPENINGS
• 61 guided lessons: 22 openings for White, 31 for Black and 8 famous traps, from the Italian, Ruy Lopez and London to the
  Najdorf, Caro-Kann, Grünfeld and Berlin, plus Legal's Mate, the Fried Liver and the Lasker Trap.
• A short explanation after every move, then play the line from memory. One click adds it to your lines.
• See which openings are popular at your rating, counted from 460,000 real Lichess games, with why each is good and what to watch out for.
• Search 3,177 named openings and variations by name or moves, and play any of them out against the bot.
• See the opening's name as you play.
• Practise against every variation: the opponent plays a different line each time.
• Learn the plan behind each opening, not only the moves.

MASTER KEY ENDGAMES
• 31 essential endgames in three levels: basic mates, the opposition, Lucena, Philidor, Vancura and more.
• Play them out against Stockfish. A move that throws the result away is taken back and explained.
• Solved endgames come back later in a new position, so you learn the idea, not the diagram.

ANALYZE ANY FINISHED GAME
• Paste a Lichess or Chess.com game link, or a PGN: your game, a friend's or a champion's.
• Or choose Lichess or Chess.com and load your own last 20 games.
• See exactly where each game left your preparation; your own mistakes go back into review.
• Review any finished game with Stockfish: an evaluation graph, the same accuracy Chess.com or Lichess shows for
  that game, and every inaccuracy, mistake and blunder with the better move.
• Step through any finished game with buttons or arrow keys, and try your own moves on the board.
• See Stockfish's three best lines and a score bar live for every position you look at.

PLAY AND PRACTISE
• Play a human-like bot (Maia, rated 1100 to 1900) or Stockfish at four strengths.
• Optional blunder guard stops every new blunder and asks you to look again.
• Go back in a practice game: take a move back, or try another one from any earlier position.
• Live score and move marks, shown right away or one move later.
• Friend mode: two players take turns on one board.
• Every blunder becomes a drill, so you practise the position until you get it right.

PUZZLES, SEVEN WAYS
• 26,600+ real-game puzzles from the Lichess puzzle database, by tactic or by opening.
• Your puzzle rating adapts, so each puzzle matches your level. Every puzzle ends with a short explanation.
• Daily five, Storm (3 minutes), Streak, Three lives, and a list of the ones you missed.
• 12 famous games: find the winning moves of Morphy, Fischer and Kasparov, and read their stories.
• Day streaks, personal records and badges.

PRIVATE BY DESIGN
• Everything is stored on your device. The extension never reads or changes the websites you visit.
• The only network requests are the ones you start, to download the finished games you ask for.

FOR STUDY, NOT FOR LIVE GAMES
Chess sites do not allow engine help during games. Chessic is built for preparation and review: its engine only
analyses finished games, puzzles and games played inside the panel.

Chessic is not affiliated with or endorsed by Lichess or Chess.com.

## Privacy practices tab

**Single purpose:** Help players learn chess openings and improve through drills, lessons, puzzles, practice games and
review of their finished games.

**Permission justifications:**
- `sidePanel`: the whole app runs in Chrome's side panel.
- `storage`: saves the user's repertoire, progress and settings on their device.
- `alarms`: refreshes the due-review badge and schedules the daily reminder.
- `notifications`: shows the optional daily "positions due for review" reminder.

**Host permissions:** none.

**Remote code:** No. All JavaScript and WebAssembly (Stockfish, ONNX runtime) and the Maia models are packaged in the
extension.

**Data usage:** The extension does not collect or transmit user data. Check every "does not" box and certify the
disclosures. Privacy policy URL: link to PRIVACY.md in the public GitHub repository.

## Assets

- `store/screenshot-1.png` … `screenshot-5.png`: 1280×800 screenshots.
- `store/promo-small.png`: 440×280 small promo tile.
- `store/promo-marquee.png`: 1400×560 marquee promo tile (optional; used if the item is featured).
- `store/store-icon128.png`: store icon, 96×96 artwork with transparent padding, as Google recommends.
- `store/icon512.png`: large icon for the website, GitHub and social posts.
- `store/social-preview.png`: 1280×640 GitHub social preview (Settings > General > Social preview).
