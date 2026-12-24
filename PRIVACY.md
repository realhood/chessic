# Privacy policy

Chessic is a free, open-source Chrome extension. It has no account, no server and no analytics.

## What stays on your device

Everything the extension stores lives in Chrome's local extension storage on your computer and is never sent anywhere:
your repertoire, training progress, blunder drills, puzzle rating and history, lesson progress, settings, and the
Lichess and Chess.com usernames you enter. Removing the extension deletes all of it.

## What leaves your device

Only when you press **Show my last 20 games** or **Analyze this game**, the extension downloads finished games from the public
APIs of Lichess (`lichess.org`) or Chess.com (`api.chess.com/pub`). The request contains the username you typed or the
id of the game you linked to, which those sites already publish. A PGN you paste stays on your device. Nothing else is sent, and no data goes to the extension's author
or any third party. Your use of those sites is covered by their own privacy policies.

## What the extension does not do

- It does not read, change or interact with any website you visit, including Chess.com and Lichess. It has no permission
  to access web pages.
- It does not collect personal information, browsing history, or usage data.
- It does not sell or share data, and it shows no ads.

## Permissions

| Permission | Why |
| --- | --- |
| `sidePanel` | Shows the trainer in Chrome's side panel. |
| `storage` | Saves your progress on your device. |
| `alarms` | Updates the due-count badge and schedules the daily reminder. |
| `notifications` | Shows the daily "positions due for review" reminder. |

## Contact

Questions about this policy: open an issue on the project's GitHub repository.

Last updated: 24 December 2026.
