import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromChessCom, fromLichess, parseGameInput, pgnGame, siteAccuracy } from './games.ts';

test('site accuracy is kept only when both numbers are real percentages', () => {
  assert.deepEqual(siteAccuracy('Chess.com', 78.2, 75.8), { site: 'Chess.com', w: 78.2, b: 75.8 });
  assert.equal(siteAccuracy('Lichess', undefined, 80), undefined); // game not analysed
  assert.equal(siteAccuracy('Chess.com', '78', 75), undefined);
  assert.equal(siteAccuracy('Chess.com', 120, 75), undefined);
  assert.equal(siteAccuracy('Chess.com', Number.NaN, 75), undefined);
});

test('game links and PGN are recognised', () => {
  const li = (black = false) => ({ kind: 'lichess', id: 't3NGVJ4H', black });
  assert.deepEqual(parseGameInput('https://lichess.org/t3NGVJ4H'), li());
  assert.deepEqual(parseGameInput(' lichess.org/t3NGVJ4H/black#12 '), li(true));
  assert.deepEqual(parseGameInput('https://lichess.org/t3NGVJ4Habcd'), li()); // the player's own link
  assert.equal(parseGameInput('https://lichess.org/tournament/8MH6fqwH'), undefined);
  assert.equal(parseGameInput('https://lichess.org.evil.com/t3NGVJ4H'), undefined);
  const cc = (daily = false) => ({ kind: 'chesscom', id: '123456', daily });
  for (const u of ['https://www.chess.com/game/live/123456', 'https://www.chess.com/live/game/123456', 'https://www.chess.com/game/123456?move=3', 'https://www.chess.com/analysis/game/live/123456/review', 'chess.com/game/live/123456'])
    assert.deepEqual(parseGameInput(u), cc(), u);
  assert.deepEqual(parseGameInput('https://www.chess.com/game/daily/123456'), cc(true));
  assert.equal(parseGameInput('https://www.chess.com/member/hikaru'), undefined);
  assert.equal(parseGameInput('hello'), undefined);
  assert.equal(parseGameInput('1. e4 e5')?.kind, 'pgn');
});

test('a PGN needs a result, because a game without one may still be going on', () => {
  const g = pgnGame('[White "Ann"]\n[Black "Ben"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
  assert.deepEqual([g.white, g.black, g.result, g.sans.length], ['Ann', 'Ben', 'b', 4]);
  assert.equal(pgnGame('1. f3 e5 2. g4 Qh4#').result, 'b'); // mate speaks for itself
  assert.throws(() => pgnGame('[Result "*"]\n\n1. e4 e5 *'), /no result/);
  assert.throws(() => pgnGame('1. e4 e5 2. Nf3'), /no result/);
  assert.throws(() => pgnGame('1. e4 e5 2. Ke7 1-0'), /could not be read/);
});

test('unfinished and variant games from Lichess are refused', () => {
  const raw = { id: 'abc', variant: 'standard', status: 'mate', moves: 'e4 e5', winner: 'black', players: { white: { user: { name: 'A' } }, black: { aiLevel: 3 } } };
  assert.deepEqual([fromLichess(raw)?.result, fromLichess(raw)?.black], ['b', 'Stockfish']);
  assert.equal(fromLichess({ ...raw, status: 'started' }), undefined);
  assert.equal(fromLichess({ ...raw, variant: 'atomic' }), undefined);
});

test('games from a set-up position are refused, the normal start is fine', () => {
  const pgn = (fen: string) => `[SetUp "1"]\n[FEN "${fen}"]\n[Result "1-0"]\n\n1. e4 1-0`;
  const g = (p: string) => ({ rules: 'chess', pgn: p, uuid: 'u', url: '', white: { username: 'A', result: 'win' }, black: { username: 'B', result: 'resigned' } });
  const normal = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const custom = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
  assert.deepEqual([fromChessCom(g(pgn(normal)))?.result, fromChessCom(g(pgn(custom)))], ['w', undefined]);
  assert.equal(pgnGame(pgn(normal)).sans.length, 1);
  assert.throws(() => pgnGame(pgn(custom)), /set-up position/);
});
