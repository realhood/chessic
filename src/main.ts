import { Chessground } from 'chessground';
import type { Key } from 'chessground/types';
import type { DrawShape } from 'chessground/draw';
import { Chess, SQUARES, type Move, type Square } from 'chess.js';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import './panel.css';
import { grade, migrate, newCard, nextDue, type Card } from './srs.ts';
import { buildCards, buildTree, key, parseLines, toLine } from './repertoire.ts';
import { checkGame, moveLabel } from './prep.ts';
import { chessComGame, chessComGames, lichessGame, lichessGames, parseGameInput, pgnGame, type Game } from './games.ts';
import { bandName, bands, colorOf, games as gamesIn, rank, spots, type PopularFile, type Row, type Spot } from './popular.ts';
import { about } from './variations.ts';
import { lessons, type Lesson } from './lessons.ts';
import { asGood, blunderCards, givesAway, judge, moveLoss, reviewGame, winPct, type Eval, type Judgement, type MoveReview } from './review.ts';
import { createEngine, type Line } from './engine.ts';
import { createCursor } from './cursor.ts';
import {
  badges, comboBonus, dailyPuzzles, dailyRatings, dailyResult, dayStreak, describe, localDay, MISS_MS, parsePuzzles, pickPuzzle,
  runRating, STORM_MS, themes, today, type Daily, type Puzzle, type PuzzleFile, type RunMode,
} from './puzzles.ts';
import { newPlayer, PROVISIONAL, ratePuzzle } from './glicko.ts';
import { famous, type Famous } from './famous.ts';
import { choose, type MaiaLevel } from './maia.ts';
import { maiaPolicy } from './maia-client.ts';
import { hash, listing, nameIndex, ownerOf, searchOpenings, type Book, type Opening } from './openings.ts';
import { endings, levelNames, slipped, transform, type Ending } from './endgames.ts';
import { plans } from './plans.ts';
import { REVIEW_URL, shouldAskForRating } from './rating.ts';

type Color = 'w' | 'b';
type Board = 'brown' | 'green' | 'blue';
type Kind = 'info' | 'good' | 'bad' | 'busy';
type Level = 'easy' | 'medium' | 'hard' | 'max' | `maia${MaiaLevel}`;
type State = {
  color: Color; lines: Record<Color, string>; cards: Card[]; // color: the side shown in My lines
  lichess: string; chesscom: string; site: 'lichess' | 'chesscom'; seen: string[]; band: number; // band: rating range for popular openings
  puzzleRating: number; puzzleRd: number; puzzleVol: number; // Glicko-2: the rating, how unsure it is, how steady
  puzzlesSeen: string[]; puzzleFamily: string; lessonsDone: string[]; board: Board;
  puzzles: { solved: number; best: Record<RunMode, number>; days: number; famous: string[]; misses: string[]; daily: Daily };
  engineOn: boolean; // live engine while looking through a game
  endings: Card[]; // one per endgame tried, id `|<ending id>`
  fixes: Card[]; goodMoments: number; ratingAnswered: boolean;
  play: { opponent: 'bot' | 'friend'; color: Color | 'r'; level: Level; guard: boolean; live: boolean; timing: 'now' | 'next' };
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusEl = $('status');
const linesEl = $<HTMLTextAreaElement>('lines');
const errorEl = $('error');
const panel = $('panel');

// A group of radio buttons, used like a select.
const radio = (name: string) => {
  const all = () => [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];
  return {
    get value() { return all().find((i) => i.checked)!.value; },
    set value(v: string) { for (const i of all()) i.checked = i.value === v; },
    onchange(fn: () => void) { for (const i of all()) i.onchange = fn; },
  };
};

// Falls back to localStorage so the panel also runs under `npm run dev`.
const store = globalThis.chrome?.storage?.local;
async function load(): Promise<State> {
  const saved = store ? (await store.get('state')).state : JSON.parse(localStorage.getItem('state') ?? 'null');
  const s: State = {
    color: 'w', lines: { w: '', b: '' }, cards: [], lichess: '', chesscom: '', site: saved?.chesscom && !saved.lichess ? 'chesscom' : 'lichess', seen: [], band: 2,
    // a rating from before Glicko-2 is a good start, but not a sure one
    puzzleRating: newPlayer.rating, puzzleRd: (saved?.puzzleRating ?? 1500) === 1500 ? newPlayer.rd : 150, puzzleVol: newPlayer.vol,
    puzzlesSeen: [], puzzleFamily: '', lessonsDone: [], board: 'brown',
    fixes: [], endings: [], engineOn: true, goodMoments: 0, ratingAnswered: false, ...saved,
    play: { opponent: 'bot', color: 'w', level: 'maia1300', guard: true, live: true, timing: 'now', ...saved?.play },
    puzzles: {
      solved: 0, best: { storm: 0, streak: 0, lives: 0 }, days: 0, famous: [], misses: [], daily: { day: '', results: [], streak: 0, last: '' },
      ...saved?.puzzles,
    },
  };
  if (saved && !saved.lines) s.lines[s.color] = saved.text ?? ''; // saved when a repertoire had one colour
  return { ...s, cards: s.cards.map(migrate) }; // progress saved before FSRS
}
function save() {
  store ? store.set({ state }) : localStorage.setItem('state', JSON.stringify(state));
  refreshStats();
}

const boardEl = $('board');
const ground = Chessground(boardEl, {
  coordinates: true,
  animation: { duration: 180 },
  events: {
    // Turning the board builds a new one. A redraw still waiting for the old one then marks new arrows as drawn, and they
    // never appear, so once it has run, forget that and draw again.
    insert: () => requestAnimationFrame(() => {
      ground.state.drawable.prevSvgHash = '';
      ground.state.dom.redraw();
    }),
  },
});

let state = await load();

const side = (c: Color) => (c === 'w' ? 'white' : 'black');
const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const button = (text: string, onclick: () => void, cls = 'btn') => el('button', { className: cls, textContent: text, onclick });
const say = (text: string, kind: Kind = 'info') => {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
};

// ---- Tabs, stats and board theme ----

// The board belongs to the tab that started the activity. Other tabs can be browsed without ending it.
let tab = 'train';
let home = 'train';
let active = false;
let scroll = 0; // where the list was when the activity started

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role=tab]')];
function sync() {
  const on = active && tab === home;
  $('activity').hidden = !on;
  for (const s of document.querySelectorAll<HTMLElement>('.tab')) s.hidden = s.id !== `tab-${tab}` || (on && mode !== 'drill');
  // chessground remembers where the board was; this makes it measure again
  if (on) dispatchEvent(new Event('resize'));
  refreshStats();
}
function openTab(name: string) {
  tab = name;
  for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.tab === name));
  sync();
  scrollTo(0, 0);
  if (name === 'puzzles') loadPuzzles().catch(() => ($('puzzle-topic').replaceChildren(new Option('Could not load the puzzles. Reopen this tab.', ''))));
  if (name === 'lessons') {
    renderLibrary();
    renderPopular();
    renderEndings();
  }
}
for (const t of tabs) {
  t.onclick = () => {
    openTab(t.dataset.tab!);
    if (tab === 'train' && !active) show();
  };
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => tabs.find((t) => t.dataset.tab === b.dataset.go)!.click();

// As on Lichess, a "?" marks a rating that is still finding its level.
const ratingText = () => `${Math.trunc(state.puzzleRating)}${state.puzzleRd >= PROVISIONAL ? '?' : ''}`;
function refreshStats() {
  const now = Date.now();
  const due = allCards().filter((c) => c.due <= now).length;
  const dueAll = due + state.endings.filter((c) => c.due <= now).length;
  const known = state.cards.filter((c) => c.m.state === 2).length; // FSRS Review state
  $('st-due').textContent = String(dueAll);
  $('st-known').textContent = String(known);
  $('st-learning').textContent = String(state.cards.length - known);
  $('st-fixes').textContent = String(state.fixes.length);
  const pill = $('due-pill');
  pill.textContent = `${dueAll} due`;
  pill.classList.toggle('hot', dueAll > 0);
  pill.title = dueAll ? `${dueAll} position${dueAll === 1 ? ' is' : 's are'} ready to review. Click to go to Train.` : 'Nothing to review now. Click to go to Train.';
  $('rating-pill').textContent = `Puzzles ${ratingText()}`;
  $('puzzle-rating').textContent = ratingText();
  $('puzzle-unsure').hidden = state.puzzleRd < PROVISIONAL;
  if (tab === 'puzzles') renderPuzzles();
  const drilling = active && mode === 'drill';
  $('train-start').hidden = drilling || !due;
  $('train-start').textContent = `Review ${due} position${due === 1 ? '' : 's'}`;
  const repeat = state.endings.filter((c) => c.due <= now).length;
  $('train-ending').hidden = !repeat;
  $('train-ending').textContent = `Repeat ${repeat} endgame${repeat === 1 ? '' : 's'}`;
  $('train-done').hidden = due + repeat > 0;
  $('train-title').textContent = allCards().length ? 'All caught up' : 'Start with an opening';
  $('rate-card').hidden = !shouldAskForRating(state.goodMoments, state.ratingAnswered);
  $('rep-count').textContent = state.cards.length ? `${state.cards.length} positions to practise` : '';
  const upcoming = [...allCards(), ...state.endings].filter((c) => c.due > now).map((c) => c.due);
  $('next-review').textContent = upcoming.length
    ? `Next review: ${new Date(Math.min(...upcoming)).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`
    : 'Learn one and add its line, or paste the lines you already play. Chessic then brings each move back just before you forget it.';
}

function setBoard(b: Board) {
  document.documentElement.dataset.board = b;
  for (const s of document.querySelectorAll<HTMLButtonElement>('[data-board].swatch')) s.setAttribute('aria-pressed', String(s.dataset.board === b));
}
for (const s of document.querySelectorAll<HTMLButtonElement>('.swatch')) {
  s.onclick = () => {
    state = { ...state, board: s.dataset.board as Board };
    setBoard(state.board);
    save();
  };
}
setBoard(state.board);

// The analysis buttons and their keys, the same as on Chess.com and Lichess. Keys work anywhere in the panel, except while
// typing in a field or using a modifier.
let nav: Record<string, () => void> | undefined; // set while a game is on the board
function showNav(buttons: NonNullable<typeof nav>) {
  nav = buttons;
  $('board-nav').hidden = false;
  for (const b of document.querySelectorAll<HTMLElement>('[data-nav]')) b.hidden = !buttons[b.dataset.nav!];
}
const navKeys: Record<string, string> = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', Home: 'first', ArrowDown: 'last', End: 'last', f: 'flip', e: 'engine' };
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-nav]')) b.onclick = () => nav?.[b.dataset.nav!]?.();
document.addEventListener('keydown', (e) => {
  if (!nav || $('activity').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
  if (!navKeys[e.key]) return;
  e.preventDefault(); // stop the arrows from scrolling the panel
  nav[navKeys[e.key]]?.();
});

// ---- Board helpers ----

// Each mode bumps the session, so timers and analysis left over from another mode do nothing.
let session = 0;
let mode: 'drill' | 'ending' | 'lesson' | 'review' | 'puzzle' | 'play' = 'drill';
const engine = createEngine(); // games: the bot, the score and the blunder guard
const analyst = createEngine(); // the review's report, so it never holds up the live engine
let reviewing = false;

// Ends whatever is on the board.
function reset() {
  session++;
  active = false;
  nav = undefined;
  engine.pause();
  $('board-nav').hidden = $('engine-lines').hidden = true;
  if (reviewing) analyst.stop(); // abandon a running analysis
  reviewing = false;
  panel.replaceChildren();
  document.querySelector('.promo')?.remove(); // an unanswered promotion choice belongs to the old mode
  $('evalbar').hidden = true;
  $('act-opening').textContent = '';
  ground.setAutoShapes([]);
  ground.set({ movable: { color: undefined } });
}
function enter(next: typeof mode, title: string) {
  if (!active) scroll = scrollY;
  reset();
  mode = next;
  active = true;
  home = next === 'drill' ? 'train' : tab;
  $('act-title').textContent = title;
  sync();
  if (tab === home) scrollTo(0, 0);
}
function close() {
  reset();
  sync();
  scrollTo(0, scroll);
}
$('act-close').onclick = close;

// Names the opening on the board; a position without a name keeps the last one.
let names: Map<string, string> | undefined;
let openings: Opening[] = [];
let book: Promise<Book> | undefined;
const loadBook = () =>
  (book ??= fetch('openings.json')
    .then((r) => r.json())
    .then((b: Book) => {
      names = nameIndex(b);
      openings = listing(b);
      return b;
    }));
loadBook().catch(() => (book = undefined)); // tried again when the library opens
const showOpening = (...fens: string[]) => {
  const name = fens.map((f) => names?.get(hash(f))).findLast(Boolean);
  if (name) $('act-opening').textContent = name === $('act-title').textContent ? '' : name;
};

const later = (fn: () => void, ms: number) => {
  const s = session;
  setTimeout(() => s === session && fn(), ms);
};

function dests(chess: Chess) {
  const d = new Map<Key, Key[]>();
  for (const s of SQUARES) {
    const ms = chess.moves({ square: s, verbose: true });
    if (ms.length) d.set(s, ms.map((m) => m.to));
  }
  return d;
}

// Shows a position, highlighting the last move and a king in check.
function place(chess: Chess, last?: { from: string; to: string }) {
  if (mode !== 'puzzle' && mode !== 'ending') showOpening(chess.fen());
  ground.set({
    fen: chess.fen(),
    turnColor: side(chess.turn()),
    check: chess.inCheck(),
    ...(last ? { lastMove: [last.from as Key, last.to as Key] } : {}),
  });
}

// Lets the learner move for the side to move; reports the move as SAN.
function ask(chess: Chess, onMove: (san: string) => void) {
  place(chess);
  const turn = side(chess.turn());
  ground.set({
    movable: {
      free: false,
      color: turn,
      dests: dests(chess),
      showDests: true,
      events: {
        after: async (from, to) => {
          ground.set({ movable: { color: undefined } });
          const promotes = chess.moves({ square: from as Square, verbose: true }).some((m) => m.to === to && m.promotion);
          const promotion = promotes ? await pickPromotion(chess.turn()) : undefined;
          onMove(new Chess(chess.fen()).move({ from, to, promotion }).san);
        },
      },
    },
  });
}

// Asks which piece a pawn becomes. Escape, or clicking outside, picks a queen.
function pickPromotion(color: Color): Promise<string> {
  const names: Record<string, string> = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
  const label = (p: string) => names[p][0].toUpperCase() + names[p].slice(1);
  return new Promise((resolve) => {
    const done = (p: string) => {
      box.remove();
      resolve(p);
    };
    // `cg-wrap` lets the row reuse the board's own piece images (chessground styles `.cg-wrap piece.<role>.<color>`)
    const row = el('div', { className: 'promo-row cg-wrap' },
      ...Object.keys(names).map((p) =>
        el('button', { className: 'promo-btn', title: label(p), ariaLabel: label(p), onclick: (e) => (e.stopPropagation(), done(p)) },
          el('piece' as 'span', { className: `${names[p]} ${side(color)}` }))));
    const box = el('div', { className: 'promo', role: 'dialog', ariaLabel: 'Promote the pawn to', onclick: () => done('q') }, row);
    box.addEventListener('keydown', (e) => e.key === 'Escape' && done('q'));
    document.querySelector('.board-wrap')!.append(box);
    row.querySelector('button')!.focus();
  });
}

const arrow = (fen: string, san: string) => {
  const m = new Chess(fen).move(san);
  return { orig: m.from as Key, dest: m.to as Key, brush: 'green' };
};

// ---- Drill: repertoire cards and blunder fixes ----

const allCards = () => [...state.cards, ...state.fixes];

function regrade(id: string, correct: boolean) {
  const g = (c: Card) => (c.id === id ? grade(c, correct) : c);
  state = { ...state, cards: state.cards.map(g), fixes: state.fixes.map(g), goodMoments: state.goodMoments + (correct ? 1 : 0) };
  save();
}

// Adds new blunder drills; positions already drilled keep their progress.
function addFixes(cards: Card[]) {
  const have = new Set(state.fixes.map((c) => c.id));
  const fresh = cards.filter((c) => !have.has(c.id));
  if (fresh.length) {
    state = { ...state, fixes: [...state.fixes, ...fresh] };
    save();
  }
  return fresh.length;
}

function show() {
  const cards = allCards();
  const card = nextDue(cards);
  if (!card) {
    if (active && mode === 'drill') reset();
    return sync();
  }
  enter('drill', `Review · ${cards.filter((c) => c.due <= Date.now()).length} left`);
  const chess = new Chess(card.fen);
  const isFix = state.fixes.some((c) => c.id === card.id);
  const drill = () =>
    ask(chess, async (san) => {
      const correct = san === card.san;
      // Two lines can part here (Najdorf or Dragon): the other one is not a mistake.
      if (!correct && !isFix && state.cards.some((c) => c.san === san && key(c.fen) === key(card.fen))) {
        say(`${san} is in your lines too. Now find your other move here.`);
        ground.set({ lastMove: undefined });
        place(chess);
        return drill();
      }
      // The stored move is only the engine's favourite, so another good one counts too.
      if (!correct && isFix) {
        const s = session;
        say(`Checking ${san}…`, 'busy');
        const after = (move: string) => {
          const c = new Chess(card.fen);
          c.move(move);
          return engine.evaluate(c.fen(), { depth: 12, movetime: 500 }).then((e) => -e.cp);
        };
        const good = await Promise.all([after(card.san), after(san)]).then(([best, mine]) => asGood(best, mine), () => false);
        if (s !== session) return;
        if (good) {
          regrade(card.id, true);
          say(`${san} is good too. The engine’s first choice is ${card.san}.`, 'good');
          return later(show, 2000);
        }
      }
      regrade(card.id, correct);
      if (correct) {
        say(`Correct: ${card.san}`, 'good');
        later(show, 600);
      } else {
        say(`Not quite. ${isFix ? 'The best move' : 'Your move'} here is ${card.san}.`, 'bad');
        ground.set({ fen: card.fen });
        ground.setAutoShapes([arrow(card.fen, card.san)]);
        later(show, 2000);
      }
    });
  ground.set({ orientation: side(chess.turn()), lastMove: undefined });
  say(isFix ? `Fix a past blunder: find a good move for ${colorName(chess.turn())}.` : `Your move as ${colorName(chess.turn())}: play the move from your lines.`);
  drill();
}
$('train-start').onclick = show;

// The My lines editor: one text per colour, kept while switching between them.
const repColor = radio('rep-color');
const drafts = { ...state.lines };
let editing = state.color;
repColor.value = editing;
linesEl.value = drafts[editing];
function edit(color: Color) {
  drafts[editing] = linesEl.value;
  editing = color;
  repColor.value = color;
  linesEl.value = drafts[color];
  errorEl.textContent = '';
}
repColor.onchange(() => edit(repColor.value as Color));

const turnOf = (fen: string) => fen.split(' ')[1] as Color;
function setRepertoire(color: Color, text: string): string | undefined {
  let cards: Card[];
  try {
    cards = buildCards(text, color);
  } catch (e) {
    return (e as Error).message;
  }
  const old = new Map(state.cards.map((c) => [c.id, c]));
  state = {
    ...state,
    color,
    lines: { ...state.lines, [color]: text },
    // keep progress on cards that survived the edit, and the other colour's cards
    cards: [...state.cards.filter((c) => turnOf(c.fen) !== color), ...cards.map((c) => old.get(c.id) ?? c)],
  };
  drafts[color] = text;
  if (editing === color) linesEl.value = text;
  save();
}

// The rating card: either answer hides it for good.
const answerRating = () => {
  state = { ...state, ratingAnswered: true };
  save();
};
$<HTMLAnchorElement>('rate-yes').href = REVIEW_URL;
$('rate-yes').addEventListener('click', answerRating);
$('rate-no').addEventListener('click', answerRating);

$('save').addEventListener('click', () => {
  drafts[editing] = linesEl.value;
  const shown = editing;
  for (const c of [shown === 'w' ? 'b' : 'w', shown] as Color[]) {
    if (drafts[c] === state.lines[c]) continue;
    const error = setRepertoire(c, drafts[c]);
    if (!error) continue;
    edit(c);
    errorEl.textContent = error;
    return;
  }
  openTab('train');
  show();
});

// ---- Lessons ----

const item = (title: string, line: string, id: string, onclick: () => void) =>
  el('li', {}, el('button', { className: 'item', onclick },
    el('b', {}, title, el('span', { className: 'done', textContent: state.lessonsDone.includes(id) ? '✓ Done' : '' })),
    el('small', { textContent: line }),
  ));
const lessonFilter = radio('lessons');
function renderLessons() {
  const shown = lessons.filter((l) => (lessonFilter.value === 't' ? l.trap : !l.trap && l.color === lessonFilter.value));
  $('lessons-list').replaceChildren(...shown.map((l) => item(l.trap ? `${l.title} (${colorName(l.color)})` : l.title, l.line, l.id, () => runLesson(l))));
  $('lessons-progress').textContent = `${lessons.filter((l) => state.lessonsDone.includes(l.id)).length} of ${lessons.length} done`;
}
lessonFilter.onchange(renderLessons);
renderLessons();

// Any opening in the library runs as a lesson without notes.
const toLesson = (b: Book, o: Opening): Lesson => ({ id: `lib:${o.name}`, title: o.name, color: ownerOf(b, o.family), line: toLine(o.sans) });
const openingItem = (b: Book, o: Opening, title = o.name) => {
  const l = toLesson(b, o);
  // long variations of one family start alike, so show how this one ends
  const from = o.sans.length > 8 ? (o.sans.length - 5) & ~1 : 0;
  const tail = o.sans.slice(from).map((s, i) => (i % 2 ? s : `${(from + i) / 2 + 1}. ${s}`)).join(' ');
  return item(title, from ? `… ${tail}` : l.line, l.id, () => runLesson(l));
};
async function renderLibrary() {
  const box = $('families');
  if (box.childElementCount) return;
  let b: Book;
  try {
    b = await loadBook();
  } catch {
    book = undefined;
    return void ($('library-count').textContent = 'Could not load. Open this tab again.');
  }
  if (box.childElementCount) return; // opened twice while loading
  const families = Map.groupBy(openings, (o) => o.family);
  $('library-count').textContent = `${openings.length.toLocaleString()} names`;
  box.replaceChildren(...[...families].sort((x, y) => y[1].length - x[1].length).map(([family, os]) => {
    const list = el('ul', { className: 'items' });
    const start = common(os);
    const others = os.filter((o) => o.sans.length > start.length).length;
    const d = el('details', { className: 'family' }, el('summary', {}, family, el('span', { textContent: String(os.length) })), list);
    // the rows exist only while the family is open
    d.ontoggle = () => list.replaceChildren(...(d.open ? [
      ...(others > 1 ? [el('li', {}, button(`Practise against all ${others} variations`, () => runVariations(family, start, ownerOf(b, family)), 'btn primary small'))] : []),
      ...os.map((o) => openingItem(b, o, o.variation || 'Main line')),
    ] : []));
    return d;
  }));
}
// ---- Popular openings by rating ----

let popular: Promise<PopularFile> | undefined;
const loadPopular = () => (popular ??= fetch('popular.json').then((r) => r.json()));
const popSide = radio('pop-side');
const bandEl = $<HTMLSelectElement>('pop-band');
const spotEl = $<HTMLSelectElement>('pop-spot');
const sortEl = $<HTMLSelectElement>('pop-sort');
bandEl.append(...bands.map((_, i) => new Option(bandName(i), String(i), false, i === state.band)));
const fillSpots = () => {
  const mine = spots.filter((s) => s.side === popSide.value);
  spotEl.replaceChildren(...mine.map((s) => new Option(s.title, s.id)));
  $('pop-spot-field').hidden = mine.length < 2;
};
fillSpots();
popSide.onchange(() => (fillSpots(), renderPopular()));
bandEl.onchange = () => {
  state = { ...state, band: Number(bandEl.value) };
  save();
  renderPopular();
};
spotEl.onchange = sortEl.onchange = () => renderPopular();

const percent = (v: number) => (v >= 0.095 ? `${Math.round(v * 100)}%` : `${(v * 100).toFixed(1)}%`);
const points = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
async function renderPopular() {
  const spot = spots.find((s) => s.id === spotEl.value)!;
  const { band } = state;
  let f: PopularFile;
  try {
    [f] = await Promise.all([loadPopular(), loadBook()]);
  } catch {
    popular = undefined;
    return void ($('pop-source').textContent = 'Could not load the statistics. Open this tab again.');
  }
  if (spot.id !== spotEl.value || band !== state.band) return; // changed while loading
  const rows = rank(f.moves[spot.id], spot.choices.map((c) => c.move), colorOf(spot), band);
  const growth = (r: Row) => (r.next === undefined ? 0 : r.next - r.share);
  if (sortEl.value === 'edge') rows.sort((a, b) => (b.edge ?? -99) - (a.edge ?? -99));
  if (sortEl.value === 'next') rows.sort((a, b) => growth(b) - growth(a));
  const title = (r: Row) => spot.choices.find((c) => c.move === r.move)!.title;
  const riser = rows.reduce((a, r) => (growth(r) > growth(a) ? r : a), rows[0]);
  $('pop-next').hidden = growth(riser) < 0.005;
  $('pop-next').replaceChildren(el('b', { textContent: 'One range up: ' }), `players rated ${bandName(band + 1)} choose the ${title(riser)} more often (${percent(riser.share)} → ${percent(riser.next ?? 0)}). So you will also face it more.`);
  $('pop-list').replaceChildren(...rows.map((r) => popularRow(f, spot, r)));
  const day = (d: string) => new Date(`${d.replaceAll('.', '-')}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
  $('pop-source').textContent = `Counted from ${f.games.toLocaleString()} rated Lichess games (blitz and slower, ${f.from === f.to ? day(f.from) : `${day(f.from)} to ${day(f.to)}`}), ${gamesIn(f.moves[spot.id][''][band]).toLocaleString()} of them in this position at this rating. Chess.com ratings use another scale, so look at the ranges next to yours too. Popular or well scoring does not mean best for you: practice matters more.`;
}
function popularRow(f: PopularFile, spot: Spot, r: Row) {
  const c = spot.choices.find((x) => x.move === r.move)!;
  const color = colorOf(spot);
  const start = spot.line ? spot.line.split(' ') : [];
  const sans = [...start, r.move];
  const bar = el('i');
  bar.style.width = percent(r.share);
  const tags = el('span', { className: 'tags' });
  if (r.edge !== undefined && r.clear) tags.append(el('span', { className: `tag ${r.edge > 0 ? 'good' : 'bad'}`, textContent: r.edge > 0 ? 'Scores well' : 'Scores below average' }));
  if (r.next !== undefined && r.next > r.share * 1.15 && r.next - r.share > 0.005) tags.append(el('span', { className: 'tag warn', textContent: 'Grows one range up' }));
  const body = el('div', { className: 'body' });
  const d = el('details', { className: 'family pop' },
    el('summary', {}, el('b', {}, c.title, ' ', el('small', { textContent: moveLabel(start.length, r.move) })), el('span', { className: 'share', textContent: percent(r.share) }), el('span', { className: 'meter' }, bar), tags),
    body);
  d.ontoggle = () => body.replaceChildren(...(d.open ? popularBody() : []));
  const popularBody = () => {
    const all = f.moves[spot.id];
    const shares = bands.map((_, i) => gamesIn(all[r.move][i]) / Math.max(1, gamesIn(all[''][i])));
    const top = Math.max(...shares);
    const trend = el('div', { className: 'trend', role: 'img', ariaLabel: `Share by rating: ${shares.map((s, i) => `${bandName(i)} ${percent(s)}`).join(', ')}` }, ...shares.map((s, i) => {
      const col = el('i');
      col.style.height = `${(100 * s) / top}%`;
      return el('div', { className: i === state.band ? 'on' : '' }, el('span', { textContent: percent(s) }), col, el('span', { textContent: i ? String(bands[i]) : `<${bands[1]}` }));
    }));
    const result = r.edge === undefined
      ? `Only ${r.games.toLocaleString()} games at this rating, too few to judge results.`
      : `${colorName(color)} scores ${points(r.edge)} points per 100 games compared with the average move here${r.clear ? '' : ', too small a gap to matter'} (${r.games.toLocaleString()} games).`;
    const guided = lessons.filter((l) => c.lessons?.includes(l.id));
    // the variations people of this rating really reach, most common first
    const met = openings
      .filter((o) => o.sans.length > sans.length && sans.every((s, i) => o.sans[i] === s) && f.names[o.name])
      .map((o) => ({ o, n: gamesIn(f.names[o.name][state.band]) })).filter((x) => x.n >= 20).sort((a, b) => b.n - a.n).slice(0, 8);
    return [
      el('p', {}, el('b', { textContent: 'Why it’s good: ' }), c.why),
      el('p', {}, el('b', { textContent: 'Watch out: ' }), c.care),
      el('p', { className: 'hint', textContent: 'How often each rating plays it' }), trend,
      el('p', { className: 'hint', textContent: result }),
      ...(guided.length ? [el('h2', { className: 'section', textContent: 'Learn it step by step' }), el('ul', { className: 'items' }, ...guided.map((l) => item(l.title, l.line, l.id, () => runLesson(l))))] : []),
      ...(met.length ? [
        el('h2', { className: 'section', textContent: 'Most common variations' }),
        el('ul', { className: 'items' }, ...met.map(({ o, n }) => {
          const l = { id: `lib:${o.name}`, title: o.name, color, line: toLine(o.sans) } as Lesson;
          const li = item(o.name, l.line, l.id, () => runLesson(l));
          li.firstElementChild!.append(el('span', { className: 'hint', textContent: `${about[o.name] ? `${about[o.name]} ` : ''}${n.toLocaleString()} games.` }));
          return li;
        })),
      ] : []),
      el('div', { className: 'row' }, button('Practise against all variations', () => runVariations(c.title, sans, color), 'btn small'), button('Play it against the bot', () => runPlay(sans, color), 'btn small')),
    ];
  };
  return d;
}

// The moves every variation of a family starts with.
const common = (os: Opening[]) => {
  const first = os.reduce((a, o) => (o.sans.length < a.length ? o.sans : a), os[0].sans);
  const n = first.findIndex((s, i) => os.some((o) => o.sans[i] !== s));
  return n < 0 ? first : first.slice(0, n);
};
const searchEl = $<HTMLInputElement>('opening-search');
searchEl.oninput = async () => {
  const b = await loadBook();
  const found = searchOpenings(openings, searchEl.value);
  const searching = !!searchEl.value.trim();
  $('browse').hidden = searching;
  $('search-results').hidden = !searching;
  $('search-count').textContent = found.length ? `${found.length === 60 ? 'First 60' : found.length} matching` : 'No opening matches. Try a shorter word, or moves like e4 c5.';
  $('search-list').replaceChildren(...found.map((o) => openingItem(b, o)));
};

// First pass: follow the arrows and read why. Then the same line from memory.
function runLesson(lesson: Lesson, recall = false) {
  enter('lesson', lesson.title);
  const sans = parseLines(lesson.line)[0].map((p) => p.san);
  const chess = new Chess();
  let i = 0;
  let note = 0;
  let misses = 0;
  ground.set({ orientation: side(lesson.color), fen: 'start', lastMove: undefined, check: false });
  say(recall ? `From memory: play the ${colorName(lesson.color)} moves.` : `You play ${colorName(lesson.color)}. Follow the arrows.`);
  const other: Color = lesson.color === 'w' ? 'b' : 'w';
  if (!lesson.notes && sans.length > 1) panel.append(button(`Learn it as ${colorName(other)}`, () => runLesson({ ...lesson, color: other }, recall), 'btn small'));
  const plan = plans[lesson.id] ? [el('p', { className: 'plan' }, el('b', { textContent: 'The plan: ' }), plans[lesson.id])] : [];
  panel.append(...plan);
  const play = (san: string) => {
    const m = chess.move(san);
    i++;
    place(chess, m);
  };
  const step = () => {
    if (i === sans.length) return finish();
    if (chess.turn() !== lesson.color) return later(() => (play(sans[i]), step()), 500);
    if (!recall) ground.setAutoShapes([arrow(chess.fen(), sans[i])]);
    ask(chess, (san) => {
      if (san === sans[i]) {
        play(san);
        misses = 0;
        ground.setAutoShapes([]);
        say(lesson.notes ? `${san}: ${lesson.notes[note++]}` : `${san}. Good.`, 'good');
      } else {
        misses++;
        ground.set({ lastMove: undefined });
        place(chess, chess.history({ verbose: true }).at(-1)); // not the rejected move
        say(misses > 1 || !recall ? 'Follow the arrow.' : `${san} isn't the move in this line. Try again.`, 'bad');
        if (misses > 1) ground.setAutoShapes([arrow(chess.fen(), sans[i])]);
      }
      step();
    });
  };
  const finish = () => {
    say(recall ? 'You know this line. Add it to your lines to keep it.' : `${statusEl.textContent} Now try it from memory.`, 'good');
    state = { ...state, lessonsDone: [...new Set([...state.lessonsDone, lesson.id])], goodMoments: state.goodMoments + 3 };
    save();
    renderLessons();
    const again = button('Try from memory', () => runLesson(lesson, true), recall ? 'btn' : 'btn primary');
    const add = button('Add to my lines', () => {
      const text = state.lines[lesson.color];
      setRepertoire(lesson.color, text.split('\n').includes(lesson.line) ? text : `${text.trimEnd()}\n${lesson.line}`.trimStart());
      add.textContent = 'Added ✓';
      add.disabled = true;
    }, recall ? 'btn primary' : 'btn');
    panel.replaceChildren(again, add, button('Play it against the bot', () => runPlay(sans, lesson.color)), ...plan);
    const deeper = openings.filter((o) => o.sans.length > sans.length && sans.every((s, k) => o.sans[k] === s)).sort((x, y) => x.sans.length - y.sans.length);
    if (deeper.length) {
      loadBook().then((b) => panel.append(
        ...(deeper.length > 1 ? [button(`Practise against all ${deeper.length} variations`, () => runVariations(lesson.title, sans, lesson.color))] : []),
        el('h2', { className: 'section', textContent: `Go deeper: ${deeper.length} variation${deeper.length === 1 ? '' : 's'} from here` }),
        el('ul', { className: 'items' }, ...deeper.slice(0, 8).map((o) => openingItem(b, o))),
      ));
    }
  };
  step();
}

// The opponent picks a different variation each time, preferring ones not met yet, so a line is recognised rather than
// recited. Any named move counts for the learner.
function runVariations(title: string, start: string[], color: Color, met = new Set<string>()) {
  enter('lesson', `${title}: variations`);
  const lines = openings.filter((o) => o.sans.length > start.length && start.every((s, i) => o.sans[i] === s));
  const chess = new Chess();
  const sans: string[] = [];
  ground.set({ orientation: side(color), fen: 'start', lastMove: undefined, check: false });
  const play = (san: string) => {
    const m = chess.move(san);
    sans.push(m.san);
    place(chess, m);
    for (const o of lines) if (o.sans.length === sans.length && o.sans.every((s, i) => s === sans[i])) met.add(o.name);
  };
  start.forEach(play);
  const count = el('p', { className: 'hint' });
  panel.append(count);
  say(`You play ${colorName(color)}. Answer whatever comes.`);
  let misses = 0;
  const step = () => {
    count.textContent = `Met ${met.size} of ${new Set(lines.map((o) => o.name)).size} variations.`;
    const ahead = lines.filter((o) => o.sans.length > sans.length && sans.every((s, i) => o.sans[i] === s));
    const next = [...new Set(ahead.map((o) => o.sans[sans.length]))];
    if (!next.length) {
      say('End of the named moves. What is your plan from here?', 'good');
      state = { ...state, goodMoments: state.goodMoments + 1 };
      save();
      panel.replaceChildren(
        button('Next variation', () => runVariations(title, start, color, met), 'btn primary'),
        button('Play on against the bot', () => runPlay(sans, color)), count);
      return;
    }
    if (chess.turn() !== color) {
      const fresh = ahead.filter((o) => !met.has(o.name));
      const from = fresh.length ? fresh : ahead;
      return later(() => (play(from[Math.floor(Math.random() * from.length)].sans[sans.length]), step()), 500);
    }
    ask(chess, (san) => {
      if (next.includes(san)) {
        misses = 0;
        ground.setAutoShapes([]);
        play(san);
        say(`${san} is a known move here.`, 'good');
      } else {
        misses++;
        ground.set({ lastMove: undefined });
        place(chess, chess.history({ verbose: true }).at(-1));
        say(misses > 1 ? `Known moves: ${next.join(', ')}.` : `${san} has no name here. Try a more usual move.`, 'bad');
        if (misses > 1) ground.setAutoShapes(next.slice(0, 6).map((s) => arrow(chess.fen(), s)));
      }
      step();
    });
  };
  step();
}

// ---- Endgames ----

let positions: Promise<Record<string, string[]>> | undefined;
const loadPositions = () => (positions ??= fetch('endgames.json').then((r) => r.json()));
const endingCard = (e: Ending) => state.endings.find((c) => c.san === e.id);
const goalText = { win: 'Win', draw: 'Hold the draw' };

function renderEndings() {
  const status = (e: Ending) => {
    const c = endingCard(e);
    if (!c) return '';
    return c.due <= Date.now() ? el('span', { className: 'tag warn', textContent: 'Repeat' }) : el('span', { className: 'done', textContent: '✓ Solved' });
  };
  $('endings-list').replaceChildren(...([1, 2, 3] as const).flatMap((level) => {
    const mine = endings.filter((e) => e.level === level);
    return [
      el('h2', { className: 'section' }, levelNames[level], el('span', { className: 'hint', textContent: `${mine.filter(endingCard).length} of ${mine.length}` })),
      el('ul', { className: 'items' }, ...mine.map((e) => el('li', {}, el('button', { className: 'item', onclick: () => runEnding(e) },
        el('b', {}, e.title, status(e)), el('small', { textContent: goalText[e.goal] }))))),
    ];
  }));
}
$('train-ending').onclick = () => {
  const due = nextDue(state.endings);
  const e = endings.find((x) => x.id === due?.san);
  openTab('lessons');
  learnView.value = 'endgames';
  syncLearn();
  if (e) runEnding(e);
};

// Played out against Stockfish. Every move is checked: one that throws the result away is taken back and explained.
async function runEnding(e: Ending, last = '') {
  enter('ending', e.title);
  const mine = session;
  say('Setting up the position…', 'busy');
  let list: string[];
  try {
    list = (await loadPositions())[e.id];
  } catch {
    positions = undefined;
    if (mine === session) say('Could not load the endgames. Close this and try again.', 'bad');
    return;
  }
  if (mine !== session) return;
  const others = list.filter((f) => f !== last);
  const base = others[Math.floor(Math.random() * others.length)] ?? list[0];
  const chess = new Chess(transform(base, Math.random() < 0.5, Math.random() < 0.5));
  const me = chess.turn();
  const queens = () => chess.findPiece({ type: 'q', color: me }).length;
  const startQueens = queens();
  let clean = true;
  let held = 0;
  let best: Eval | undefined; // the engine's view of the position the player is looking at
  const hint = button('Hint', async () => {
    const fen = chess.fen();
    hint.disabled = true;
    try {
      best = await engine.evaluate(fen, { depth: 18, movetime: 800 });
      if (mine !== session || chess.fen() !== fen) return;
      clean = false;
      const m = uci(best.best);
      ground.setAutoShapes([{ orig: m.from as Key, dest: m.to as Key, brush: 'green' }]);
    } catch (err) {
      if (mine === session) down(err);
    } finally {
      hint.disabled = false;
    }
  }, 'btn small');
  const idea = el('p', { className: 'plan' }, el('b', { textContent: 'The idea: ' }), e.idea);
  panel.append(hint, button('Another position', () => runEnding(e, base), 'btn small'), idea);
  ground.set({ orientation: side(me), lastMove: undefined });
  const down = (err: unknown) => {
    engine.stop();
    say(`The chess engine stopped (${(err as Error).message}). Close this and try again.`, 'bad');
  };
  const goal = `${goalText[e.goal]} as ${colorName(me)}.`;

  const finish = (text: string) => {
    ground.set({ movable: { color: undefined } });
    ground.setAutoShapes([]);
    const card = grade(endingCard(e) ?? newCard('', e.id), clean);
    // FSRS starts with steps of minutes, made for single moves; a whole endgame solved can rest until tomorrow at least
    if (clean) card.due = Math.max(card.due, Date.now() + 86_400_000);
    const days = Math.round((card.due - Date.now()) / 86_400_000);
    state = { ...state, endings: [...state.endings.filter((c) => c.san !== e.id), card], goodMoments: state.goodMoments + (clean ? 1 : 0) };
    save();
    renderEndings();
    say(`${text} ${clean ? `No slips. It comes back ${days <= 1 ? 'tomorrow' : `in ${days} days`}, in another position.` : 'It comes back soon, because you needed help.'}`, 'good');
    const next = endings[endings.indexOf(e) + 1];
    panel.replaceChildren(
      button('Another position', () => runEnding(e, base), clean ? 'btn' : 'btn primary'),
      ...(next ? [button('Next endgame', () => runEnding(next), clean ? 'btn primary' : 'btn')] : []), idea);
  };

  const turn = () => {
    ask(chess, async (san) => {
      const before = chess.fen();
      const m = chess.move(san);
      place(chess, m);
      ground.setAutoShapes([]);
      if (chess.isCheckmate()) return finish('Checkmate!');
      let after: Eval;
      const gone = async () => {
        if (chess.isDraw()) return e.goal === 'win';
        after = await engine.evaluate(chess.fen(), { depth: 14, movetime: 400 });
        if (!slipped(e.goal, -after.cp)) return false;
        after = await engine.evaluate(chess.fen(), { depth: 26, movetime: 1500 }); // look twice before calling it a mistake
        return slipped(e.goal, -after.cp);
      };
      try {
        if (await gone()) {
          if (mine !== session) return;
          clean = false;
          best = await engine.evaluate(before, { depth: 20, movetime: 800 });
          if (mine !== session) return;
          if (slipped(e.goal, best.cp)) {
            // the engine only now sees that an earlier move was the mistake, so nothing here can be right
            say(`${e.goal === 'win' ? 'The win' : 'The draw'} slipped away a few moves ago. Start this one again.`, 'bad');
            ground.set({ movable: { color: undefined } });
            return;
          }
          chess.undo();
          ground.set({ lastMove: undefined });
          place(chess, chess.history({ verbose: true }).at(-1));
          const b = uci(best.best);
          ground.setAutoShapes([{ orig: b.from as Key, dest: b.to as Key, brush: 'green' }]);
          say(`${san} ${e.goal === 'win' ? 'lets the win slip' : 'loses'}. ${new Chess(before).move(b).san} keeps it. Try again.`, 'bad');
          return turn();
        }
      } catch (err) {
        return void (mine === session && down(err));
      }
      if (mine !== session) return;
      if (chess.isDraw()) return finish('Draw. You held it!');
      if (e.goal === 'win' && !e.title.startsWith('Mate')) {
        if (queens() > startQueens && -after!.cp >= 700) return finish('The new queen wins easily. Well done!');
        const men = chess.board().flat().filter((p) => p);
        if (men.filter((p) => p!.color !== me).length === 1 && men.some((p) => p!.color === me && 'qr'.includes(p!.type))) return finish('Only a basic mate is left. Well done!');
      }
      if (e.goal === 'draw' && ++held === 12) return finish('Twelve moves without a slip: you held the draw!');
      say(e.goal === 'win' ? `${san} keeps the win. ${goal}` : `${san} holds. ${goal}`, 'good');
      later(() => {
        place(chess, chess.move(uci(after.best)));
        if (chess.isCheckmate()) return finish('Checkmate.'); // cannot follow a move that held
        if (chess.isDraw()) return e.goal === 'draw' ? finish('Draw. You held it!') : (say('It ended in a draw. Try another position.', 'bad'), void 0);
        turn();
      }, 250);
    });
  };
  say(goal);
  turn();
}

const learnView = radio('learn');
const syncLearn = () => {
  $('learn-openings').hidden = learnView.value !== 'openings';
  $('learn-endgames').hidden = learnView.value !== 'endgames';
};
learnView.onchange(syncLearn);

// ---- Puzzles ----

const topicEl = $<HTMLSelectElement>('puzzle-topic');
const levelPick = radio('puzzle-level');
const familyName = (f: string) => f.replaceAll('_', ' ');
let allPuzzles: Puzzle[] = [];
let puzzlesLoading: Promise<void> | undefined;

// The topic is '' for everything, `t:<theme>` for a tactic, or an opening family.
const topicPuzzles = (topic: string) =>
  topic ? allPuzzles.filter((p) => (topic.startsWith('t:') ? p.themes.includes(topic.slice(2)) : p.opening === topic)) : allPuzzles;
const loadPuzzles = () =>
  (puzzlesLoading ??= fetch('puzzles.json')
    .then((r) => r.json())
    .then((f: PuzzleFile) => {
      allPuzzles = parsePuzzles(f);
      const count = new Map<string, number>();
      for (const p of allPuzzles) for (const k of [p.opening, ...p.themes.map((x) => `t:${x}`)]) count.set(k, (count.get(k) ?? 0) + 1);
      const group = (label: string, options: [string, string][]) => {
        const g = el('optgroup', { label });
        g.append(...options.map(([value, text]) => new Option(`${text} (${count.get(value)})`, value)));
        return g;
      };
      topicEl.replaceChildren(
        new Option(`Everything (${allPuzzles.length.toLocaleString('en')})`, ''),
        group('Tactics', Object.keys(themes).filter((k) => count.has(`t:${k}`)).map((k): [string, string] => [`t:${k}`, themes[k][0]]).sort((a, b) => (a[1] < b[1] ? -1 : 1))),
        group('Openings', f.openings.map((o) => [o, familyName(o)])),
      );
      topicEl.value = state.puzzleFamily;
      if (topicEl.selectedIndex < 0) topicEl.value = '';
      renderPuzzles();
    })
    .catch((e) => {
      puzzlesLoading = undefined; // tried again when the tab opens
      throw e;
    }));

const puzzleStats = () => ({ ...state.puzzles.best, solved: state.puzzles.solved, days: state.puzzles.days, famous: state.puzzles.famous, rating: state.puzzleRating });
const earned = () => badges.filter(([, , won]) => won(puzzleStats())).map(([title]) => title);

function renderPuzzles() {
  const { solved, best, daily, misses, famous: found } = state.puzzles;
  const day = localDay();
  const done = today(daily, day).results.length;
  $('puzzle-solved').textContent = solved.toLocaleString('en');
  $('puzzle-days').textContent = String(dayStreak(daily, day));
  const item = (title: string, text: string, tag: string, start: () => void, off = false) =>
    el('li', {}, el('button', { type: 'button', onclick: () => void loadPuzzles().then(start, () => {}), disabled: off },
      el('span', {}, el('strong', { textContent: title }), el('br'), el('small', { className: 'sub', textContent: text })),
      el('span', { className: 'tag', textContent: tag })));
  const record = (n: number) => (n ? `Best ${n}` : 'New');
  $('puzzle-modes').replaceChildren(
    item('Daily five', 'Five new puzzles every day, from easy to hard. Finish them to grow your day streak.', done ? `${done}/5` : 'Today', runDaily),
    item('Storm', 'As many as you can in 3 minutes. Good runs win extra time, a miss costs 10 seconds.', record(best.storm), () => runRun('storm')),
    item('Streak', 'No clock. They get harder and harder, and one miss ends it.', record(best.streak), () => runRun('streak')),
    item('Three lives', 'No clock, and two misses are forgiven.', record(best.lives), () => runRun('lives')),
    item('Famous games', 'Find the moves that made history, and read the story behind them.', `${found.length}/${famous.length}`, () => runFamous(famous.find((f) => !found.includes(f.id)) ?? famous[0])),
    item('Fix my misses', misses.length ? 'Puzzles you got wrong. Solve one and it leaves the list.' : 'Puzzles you get wrong are kept here for another try.', String(misses.length), runMisses, !misses.length),
  );
  const mine = earned();
  $('badge-count').textContent = `${mine.length} of ${badges.length}`;
  $('badges').replaceChildren(...badges.map(([title, how]) => el('li', { className: mine.includes(title) ? 'won' : '' }, el('strong', { textContent: title }), el('span', { textContent: how }))));
}

$('puzzle-start').addEventListener('click', async () => {
  await loadPuzzles();
  state = { ...state, puzzleFamily: topicEl.value };
  save();
  runRated(topicEl.value);
});

const uci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

type Solve = {
  onMove?: () => void; // a correct move
  onEnd: (won: boolean, best: string) => void; // best: the move that was missed
  retry?: (san: string) => void; // called instead of ending on a wrong move
  pause?: number; // before the opponent's moves
};
// Puts a puzzle on the board and plays it through. Returns a function that shows where to start.
function solve(fen: string, moves: string[], { onMove, onEnd, retry, pause = 500 }: Solve) {
  const chess = new Chess(fen);
  const me: Color = chess.turn() === 'w' ? 'b' : 'w'; // the first move is the opponent's
  let i = 0;
  ground.setAutoShapes([]);
  ground.set({ orientation: side(me), lastMove: undefined, movable: { color: undefined } });
  place(chess);
  const step = () => {
    if (i >= moves.length) return onEnd(true, '');
    if (chess.turn() !== me) return later(() => (place(chess, chess.move(uci(moves[i++]))), step()), pause);
    ask(chess, (san) => {
      ground.setAutoShapes([]);
      const expected = new Chess(chess.fen()).move(uci(moves[i])).san;
      const m = chess.move(san);
      if (san === expected || chess.isCheckmate()) {
        i = chess.isCheckmate() ? moves.length : i + 1; // any mate solves it, as on Lichess
        place(chess, m);
        onMove?.();
        return step();
      }
      chess.undo();
      place(chess);
      if (retry) return retry(san), step();
      ground.setAutoShapes([arrow(chess.fen(), expected)]);
      onEnd(false, expected);
    });
  };
  step();
  return () => chess.turn() === me && i < moves.length && ground.setAutoShapes([{ orig: moves[i].slice(0, 2) as Key, brush: 'green' }]);
}
const toPlay = (fen: string) => `${fen.split(' ')[1] === 'w' ? 'Black' : 'White'} to play`;

// Counts a finished puzzle, keeps misses for later, and reports badges won by it.
function record(p: Puzzle, won: boolean) {
  const before = earned();
  const s = state.puzzles;
  const misses = s.misses.filter((id) => id !== p.id);
  state.puzzles = { ...s, solved: s.solved + (won ? 1 : 0), misses: won ? misses : [...misses, p.id].slice(-200) };
  if (won) state.goodMoments++;
  state.puzzlesSeen = [...state.puzzlesSeen.filter((id) => id !== p.id), p.id].slice(-5000);
  return before;
}
const newBadges = (before: string[]) => {
  const won = earned().filter((b) => !before.includes(b));
  return won.length ? [el('p', { className: 'plan', textContent: `New badge: ${won.join(', ')}!` })] : [];
};
const story = (title: string, ...lines: string[]) => el('div', { className: 'story' }, el('strong', { textContent: title }), ...lines.map((l, i) => el('p', { className: i ? 'hint' : '', textContent: l })));
const puzzleStory = (p: Puzzle, chosen?: string) => {
  const d = describe(p, chosen);
  return [story(d.title, d.about, d.source), el('a', { className: 'btn', href: `https://lichess.org/training/${p.id}`, target: '_blank', textContent: 'Open on Lichess' })];
};
const hintButton = (show: () => unknown, used = () => {}) => button('Hint', () => (used(), show()));

function runRated(topic: string) {
  // around your level, not exactly on it: up to 200 points easier or harder, mostly close
  const spread = (Math.random() + Math.random() - 1) * 200;
  const p = pickPuzzle(topicPuzzles(topic), state.puzzleRating + Number(levelPick.value) + spread, new Set(state.puzzlesSeen));
  if (!p) return;
  const theme = topic.startsWith('t:') ? topic.slice(2) : '';
  const repeat = state.puzzlesSeen.includes(p.id); // only once every puzzle of the topic is used up
  enter('puzzle', `Puzzles · ${topic ? (topic.startsWith('t:') ? themes[topic.slice(2)][0] : familyName(topic)) : 'Everything'}`);
  let hinted = false;
  say(`${toPlay(p.fen)}. Rated ${p.rating}.`);
  const show = solve(p.fen, p.moves, {
    onMove: () => say('Good move. Keep going.', 'good'),
    onEnd: (won, best) => {
      const old = Math.trunc(state.puzzleRating);
      const why = repeat ? 'you have seen this one before' : won && hinted ? 'unchanged after a hint' : '';
      if (!why) {
        const next = ratePuzzle({ rating: state.puzzleRating, rd: state.puzzleRd, vol: state.puzzleVol }, p.rating, won, theme);
        [state.puzzleRating, state.puzzleRd, state.puzzleVol] = [next.rating, next.rd, next.vol];
      }
      const before = record(p, won);
      save();
      const delta = Math.trunc(state.puzzleRating) - old;
      say(`${won ? 'Solved!' : `Not quite: the move was ${best}.`} Your rating: ${ratingText()} (${why || `${delta >= 0 ? '+' : ''}${delta}`}).`, won ? 'good' : 'bad');
      panel.replaceChildren(...newBadges(before), button('Next puzzle', () => runRated(topic), 'btn primary'), ...puzzleStory(p, topic.replace('t:', '')));
    },
  });
  panel.append(hintButton(show, () => (hinted = true)));
}

function runDaily() {
  const day = localDay();
  const now = today(state.puzzles.daily, day);
  const n = now.results.length;
  enter('puzzle', 'Daily five');
  const dots = (results: boolean[]) => el('div', { className: 'dots', role: 'img', ariaLabel: `${results.filter(Boolean).length} of ${results.length} solved` },
    ...dailyRatings.map((_, i) => el('i', { className: i < results.length ? (results[i] ? 'good' : 'bad') : '' })));
  const wrapUp = (results: boolean[]) => {
    const streak = dayStreak(state.puzzles.daily, day);
    return `Today: ${results.filter(Boolean).length} of 5. Day streak: ${streak}. Five new ones tomorrow.`;
  };
  const p = dailyPuzzles(allPuzzles, day)[Math.min(n, 4)];
  if (n >= 5) {
    ground.set({ fen: p.fen, lastMove: undefined, check: false });
    say(wrapUp(now.results), 'good');
    return panel.append(dots(now.results));
  }
  say(`Puzzle ${n + 1} of 5, rated ${p.rating}. ${toPlay(p.fen)}.`);
  panel.append(dots(now.results));
  solve(p.fen, p.moves, {
    onMove: () => say('Good move. Keep going.', 'good'),
    onEnd: (won, best) => {
      const before = record(p, won);
      const daily = dailyResult(state.puzzles.daily, day, won);
      state.puzzles = { ...state.puzzles, daily, days: Math.max(state.puzzles.days, daily.streak) };
      save();
      const last = daily.results.length >= 5;
      say(`${won ? 'Solved!' : `Not quite: the move was ${best}.`}${last ? ` ${wrapUp(daily.results)}` : ''}`, won ? 'good' : 'bad');
      panel.replaceChildren(dots(daily.results), ...newBadges(before), ...(last ? [] : [button('Next puzzle', runDaily, 'btn primary')]), ...puzzleStory(p));
    },
  });
}

const runNames: Record<RunMode, string> = { storm: 'Storm', streak: 'Streak', lives: 'Three lives' };
// Storm, Streak and Three lives: puzzle after puzzle on one board until the clock or the misses end it.
function runRun(kind: RunMode) {
  enter('puzzle', runNames[kind]);
  const seen = new Set(state.puzzlesSeen);
  const before = earned();
  const missed: Puzzle[] = [];
  let score = 0;
  let combo = 0;
  let ends = 0; // the clock starts with the first move
  const scoreEl = el('strong', { textContent: '0' });
  const sideEl = el('strong');
  const noteEl = el('span', { textContent: kind === 'storm' ? 'Starts with your first move' : '' });
  panel.append(el('div', { className: 'hud' }, el('div', {}, scoreEl, el('br'), el('span', { textContent: 'solved' })), el('div', {}, sideEl, el('br'), noteEl)));
  const left = () => (ends ? Math.max(0, ends - Date.now()) : STORM_MS);
  const draw = () => {
    scoreEl.textContent = String(score);
    if (kind === 'storm') {
      const s = Math.ceil(left() / 1000);
      sideEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      sideEl.classList.toggle('low', s <= 15);
      if (ends) noteEl.textContent = `${combo} in a row`;
    } else {
      sideEl.textContent = kind === 'lives' ? '♥'.repeat(3 - missed.length) + '♡'.repeat(missed.length) : `Best ${state.puzzles.best.streak}`;
    }
  };
  const finish = () => {
    const old = state.puzzles.best[kind];
    state.puzzles = { ...state.puzzles, best: { ...state.puzzles.best, [kind]: Math.max(old, score) } };
    save();
    enter('puzzle', runNames[kind]); // stops the clock and anything still moving
    say(`${kind === 'storm' ? 'Time is up!' : 'The run is over.'} You solved ${score}. ${score > old ? 'A new best!' : `Your best is ${old}.`}`, score > old ? 'good' : 'info');
    const last = missed.at(-1);
    if (last) {
      const c = new Chess(last.fen);
      place(c, c.move(uci(last.moves[0])));
      ground.setAutoShapes([{ orig: last.moves[1].slice(0, 2) as Key, dest: last.moves[1].slice(2, 4) as Key, brush: 'green' }]);
      ground.set({ orientation: side(c.turn()) });
    }
    panel.append(...newBadges(before), button('Play again', () => runRun(kind), 'btn primary'),
      ...(missed.length ? [button(`Fix my misses (${state.puzzles.misses.length})`, runMisses), story('The last one you missed', describe(last!).about, describe(last!).source)] : []));
  };
  const tick = () => {
    if (ends && !left()) return finish();
    draw();
    later(tick, 250);
  };
  const next = () => {
    const p = pickPuzzle(allPuzzles, runRating(kind, score + missed.length), seen)!;
    seen.add(p.id);
    say(`${toPlay(p.fen)}.`);
    const start = () => (ends ||= Date.now() + STORM_MS);
    solve(p.fen, p.moves, {
      pause: 300,
      onMove: () => {
        if (kind !== 'storm') return;
        start();
        const bonus = comboBonus(++combo);
        ends += bonus * 1000;
        if (bonus) say(`${combo} in a row: +${bonus} seconds!`, 'good');
      },
      onEnd: (won, best) => {
        record(p, won);
        if (won) score++;
        else {
          missed.push(p);
          combo = 0;
          if (kind === 'storm') {
            start();
            ends -= MISS_MS;
          }
          say(`The move was ${best}.${kind === 'storm' ? ' −10 seconds.' : ''}`, 'bad');
        }
        draw();
        if (kind === 'storm' ? !left() : missed.length >= (kind === 'lives' ? 3 : 1)) return later(finish, 900);
        later(next, won ? 350 : kind === 'storm' ? 700 : 1600);
      },
    });
  };
  if (kind === 'storm') tick();
  else draw();
  next();
}

function runMisses() {
  const byId = new Map(allPuzzles.map((p) => [p.id, p]));
  const p = state.puzzles.misses.map((id) => byId.get(id)).find(Boolean);
  enter('puzzle', 'Fix my misses');
  if (!p) {
    state.puzzles = { ...state.puzzles, misses: [] };
    save();
    return say('Nothing left to fix. Well done!', 'good');
  }
  say(`${toPlay(p.fen)}. You missed this one before.`);
  const show = solve(p.fen, p.moves, {
    onMove: () => say('Good move. Keep going.', 'good'),
    onEnd: (won, best) => {
      const before = record(p, won); // a second miss goes to the back of the list
      save();
      const n = state.puzzles.misses.length;
      say(won ? `Fixed! ${n} left.` : `Not quite: the move was ${best}. It stays on the list.`, won ? 'good' : 'bad');
      panel.replaceChildren(...newBadges(before), ...(n ? [button('Next one', runMisses, 'btn primary')] : []), ...puzzleStory(p));
    },
  });
  panel.append(hintButton(show));
}

function runFamous(f: Famous) {
  enter('puzzle', f.title);
  const chess = new Chess();
  const all = f.moves.split(' ').map((san) => chess.move(san));
  const fen = all[f.find - 2].before;
  say(`${f.players}. ${toPlay(fen)}: find what was played.`);
  const others = document.createElement('select');
  others.ariaLabel = 'Choose a famous game';
  others.onchange = () => runFamous(famous.find((g) => g.id === others.value)!);
  others.append(
    ...famous.map((g) => new Option(`${state.puzzles.famous.includes(g.id) ? '✓ ' : ''}${g.title} (${g.rating})`, g.id, false, g.id === f.id)));
  const show = solve(fen, all.slice(f.find - 2).map((m) => m.lan), {
    pause: 700,
    onMove: () => say('That is what was played!', 'good'),
    retry: (san) => say(`${san} was not the move played. Try again, or take a hint.`, 'bad'), // history, not a test: other moves may win too
    onEnd: () => {
      const before = earned();
      const s = state.puzzles;
      if (!s.famous.includes(f.id)) state.puzzles = { ...s, solved: s.solved + 1, famous: [...s.famous, f.id] };
      save();
      say('You found it, just like they did.', 'good');
      const next = famous.find((g) => !state.puzzles.famous.includes(g.id));
      panel.replaceChildren(...newBadges(before), story(f.title, f.story, `${f.players}.`),
        ...(next ? [button('Next famous game', () => runFamous(next), 'btn primary')] : []),
        button('Look at the whole game', () => {
          const [white, black] = f.players.split(',')[0].split(' vs ');
          runReview({ id: `famous:${f.id}`, url: '', white, black, ended: 0, sans: all.map((m) => m.san) }, all[f.find - 1].color, all[f.find - 1].color === 'w' ? black : white, all[f.find - 1].color === 'w' ? white : black, false);
        }));
    },
  });
  panel.append(hintButton(show), others);
}

// ---- Game review ----

const marks = { inaccuracy: '?!', mistake: '?', blunder: '??' };

const markColor = { inaccuracy: '#e3a21a', mistake: '#e06c1f', blunder: '#c0392b' };

// A finished game on an analysis board: step through it, try other moves, and see what the engine thinks of any position.
// The report (marks, accuracy, graph) is worked out in the background and added when it is ready.
async function runReview(game: Game, color: Color, opponent: string, meLabel = 'Your accuracy', mineToo = true) {
  enter('review', mineToo ? `Game vs ${opponent}` : `${game.white} vs ${game.black}`); // mineToo: false for a game by others
  const mine = session;
  const cursor = createCursor(game.sans);
  let review: Awaited<ReturnType<typeof reviewGame>>;
  let graph: ReturnType<typeof evalGraph> | undefined;
  let fen = ''; // the position on the board
  let badge: DrawShape[] = [];
  const linesEl = $('engine-lines');
  const report = el('p', { className: 'hint' });
  const summary = el('div', { className: 'accuracy' });
  const actions = el('div', { className: 'row' });
  const sideline = el('div', { className: 'sideline', hidden: true });
  const sheet = el('div', { className: 'sheet' });
  const cells = game.sans.map((san, i) => {
    if (i % 2 === 0) sheet.append(el('i', { textContent: `${i / 2 + 1}.` }));
    const b = el('button', { type: 'button', onclick: () => go(() => cursor.goto(i + 1)) }, san);
    sheet.append(b);
    return b;
  });
  panel.append(sideline, sheet, actions, report, summary);

  let auto = 0; // the running autoplay, 0 when stopped
  const setAuto = (id: number) => {
    auto = id;
    document.querySelector('[data-nav=auto]')!.setAttribute('aria-pressed', String(id > 0));
  };
  const go = (move: () => unknown) => {
    setAuto(0);
    move();
    show();
  };
  const tick = (id: number) => {
    if (auto !== id) return;
    if (!cursor.next()) return setAuto(0);
    show();
    later(() => tick(id), 1000);
  };
  const setEngine = () => document.querySelector('[data-nav=engine]')!.setAttribute('aria-pressed', String(state.engineOn));
  setEngine();
  setAuto(0);
  showNav({
    first: () => go(cursor.first),
    prev: () => go(cursor.prev),
    next: () => go(cursor.next),
    last: () => go(cursor.last),
    auto: () => (auto ? setAuto(0) : (setAuto(Date.now()), tick(auto))),
    flip: () => ground.toggleOrientation(),
    engine: () => {
      state = { ...state, engineOn: !state.engineOn };
      save();
      setEngine();
      think();
    },
  });

  const setScore = (whiteCp: number, text = scoreText(whiteCp)) => {
    $('evalbar').hidden = false;
    $('eval-fill').style.width = Math.abs(whiteCp) >= 10000 ? (whiteCp > 0 ? '100%' : '0%') : `${winPct(whiteCp)}%`;
    $('eval-text').textContent = text;
  };

  // The live engine: three best lines, an arrow for the first, and the score bar.
  const think = () => {
    const at = fen;
    const chess = new Chess(at);
    const white = chess.turn() === 'w' ? 1 : -1;
    ground.setAutoShapes(badge);
    const known = !cursor.depth ? review?.whiteCp[cursor.ply] : undefined;
    if (known !== undefined) setScore(known);
    linesEl.hidden = !state.engineOn;
    $('evalbar').hidden = !state.engineOn && known === undefined;
    const head = el('p', { className: 'hint' });
    linesEl.replaceChildren(head);
    engine.pause();
    if (!state.engineOn) return;
    if (chess.isGameOver()) {
      const mated = chess.isCheckmate();
      setScore(mated ? -white * 10000 : 0, mated ? 'Checkmate' : 'Draw');
      return void (head.textContent = mated ? 'Checkmate.' : 'The game is drawn here.');
    }
    head.textContent = 'Thinking…';
    const found: Line[] = [];
    let timer = 0;
    const draw = () => {
      timer = 0;
      if (mine !== session || at !== fen || !state.engineOn || !found[0]) return;
      const best = found[0];
      head.textContent = `Stockfish 19 · depth ${best.depth} · click a line to play it`;
      setScore(best.cp * white, best.mate === undefined ? undefined : `${best.mate * white > 0 ? '' : '−'}M${Math.abs(best.mate)}`);
      const m = uci(best.pv[0]);
      ground.setAutoShapes([...badge, { orig: m.from as Key, dest: m.to as Key, brush: 'green' }]);
      linesEl.replaceChildren(head, ...found.filter(Boolean).map((l) => {
        const c = new Chess(at);
        const start = cursor.path().length;
        const sans = l.pv.slice(0, 8).map((u) => c.move(uci(u)).san);
        const text = sans.map((s, i) => ((start + i) % 2 ? (i ? s : `${(start + 1) / 2}… ${s}`) : `${(start + i) / 2 + 1}. ${s}`)).join(' ');
        const cp = l.cp * white;
        return el('button', { type: 'button', title: text, onclick: () => go(() => cursor.play(sans[0])) },
          el('b', { className: cp >= 0 ? 'white' : '', textContent: l.mate === undefined ? scoreText(cp) : `${cp > 0 ? '' : '−'}M${Math.abs(l.mate)}` }),
          el('span', { textContent: text }));
      }));
    };
    engine.analyse(at, 3, (l) => {
      found[l.rank - 1] = l;
      timer ||= setTimeout(draw, 120); // the engine reports far faster than anyone reads
    }).catch((e) => {
      if (mine === session && at === fen) head.textContent = `The engine stopped (${(e as Error).message}). Move on to restart it.`;
    });
  };

  // Draws the position after exactly the moves the cursor has reached.
  const show = () => {
    document.querySelector('.promo')?.remove(); // an unanswered promotion belongs to the position we are leaving
    const path = cursor.path();
    const chess = new Chess();
    const fens = [chess.fen()];
    let last: Move | undefined;
    for (const san of path) {
      last = chess.move(san);
      fens.push(chess.fen());
    }
    fen = chess.fen();
    const { ply, depth, side: own } = cursor;
    const m = !depth && ply ? review?.moves[ply - 1] : undefined;
    badge = m?.judgement && last ? [{ orig: last.to as Key, label: { text: marks[m.judgement], fill: markColor[m.judgement] } }] : [];
    $('act-opening').textContent = '';
    showOpening(...fens); // stepping back must also step the name back
    ground.set({ lastMove: undefined, movable: { color: undefined } });
    place(chess, last);
    if (!chess.isGameOver()) ask(chess, (san) => go(() => cursor.play(san)));

    const label = last ? moveLabel(path.length - 1, last.san) : '';
    if (!last) say('Start of the game. Step through it, or move a piece to try something else.');
    else if (depth) say(`${label}, in your own line.`);
    else if (m?.judgement) {
      say(`${label} was ${m.judgement === 'inaccuracy' ? 'an' : 'a'} ${m.judgement}.${m.bestSan ? ` ${m.bestSan} was best.` : ''}`, 'bad');
      if (m.bestSan) statusEl.append(button(`Try ${m.bestSan}`, () => go(() => (cursor.goto(ply - 1), cursor.play(m.bestSan!))), 'btn small'));
    } else say(m && m.bestSan === m.san ? `${label}: the engine’s first choice too.` : label, m ? 'good' : 'info');

    cells.forEach((b, i) => b.setAttribute('aria-pressed', String(!depth && i === ply - 1)));
    const cell = cells[ply - 1];
    sheet.scrollTop = cell ? cell.offsetTop - sheet.clientHeight / 2 : 0; // only the list scrolls, never the panel
    graph?.select(ply - 1);
    sideline.hidden = !own.sans.length;
    sideline.replaceChildren(
      ...own.sans.map((san, i) => {
        const n = own.at + i;
        const b = el('button', { type: 'button', className: 'm', onclick: () => go(() => cursor.gotoSide(i + 1)) }, n % 2 === 0 || !i ? moveLabel(n, san) : san);
        b.setAttribute('aria-pressed', String(depth === i + 1));
        return b;
      }),
      ...(depth ? [button('Back to the game', () => go(() => cursor.goto(own.at)), 'btn small')] : []));
    think();
  };
  const playFrom = button('Play from here against the bot', () => {
    const sans = cursor.path();
    if (!new Chess(fen).isGameOver()) runPlay(sans, new Chess(fen).turn());
  }, 'btn small');
  actions.append(playFrom);

  reviewing = true;
  ground.set({ orientation: side(color), check: false });
  show();
  try {
    review = await reviewGame(
      game.sans,
      // Depth 16 finds the same mistakes as searches many times longer; the time limit is for slow computers.
      (f) => analyst.evaluate(f, { depth: 16, movetime: 300 }),
      (done, total) => {
        if (mine === session) report.textContent = `Preparing the report: ${Math.round((done / total) * 100)}%`;
      },
    );
  } catch (e) {
    if (mine === session) report.textContent = `The report failed: ${(e as Error).message}. You can still use the board.`;
  } finally {
    if (mine === session) {
      reviewing = false;
      analyst.stop(); // give its memory back at once
    }
  }
  if (mine !== session) return;
  if (!review) return think();
  const done = review;
  const other: Color = color === 'w' ? 'b' : 'w';
  const added = mineToo ? addFixes(blunderCards(done.moves, color)) : 0;
  report.textContent = added ? `${added} of your mistakes added to Train as drills.` : '';
  // The site's own accuracy leads when the site has one (it is the number the player sees there); Chessic's follows.
  const site = game.siteAccuracy;
  const pct = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
  const stat = (c: Color, label: string) =>
    el('div', { className: 'stat' },
      el('strong', { textContent: pct(site ? site[c] : done.accuracy[c]) }),
      el('span', { textContent: label }),
      el('small', { className: 'sub', textContent: site ? `${site.site} · Chessic ${done.accuracy[c]}%` : 'Chessic, Lichess method' }));
  summary.append(stat(color, meLabel), stat(other, opponent));
  if (done.moves.length) summary.before((graph = evalGraph(done.whiteCp, done.moves, (p) => go(() => cursor.goto(p + 1)))));
  const judged = done.moves.filter((m) => m.judgement);
  for (const m of judged) cells[m.ply].append(el('span', { className: `mark ${m.judgement}`, textContent: marks[m.judgement!] }));
  const own = judged.filter((m) => (m.ply % 2 === 0 ? 'w' : 'b') === color);
  if (own.length) {
    actions.prepend(button(`${mineToo ? 'My next' : 'Next'} mistake (${own.length})`, () => go(() => {
      const at = cursor.ply - 1;
      cursor.goto((own.find((m) => m.ply > at) ?? own[0]).ply + 1);
    }), 'btn small primary'));
  }
  show();
}

// White's win chance over the game: white fills from the bottom, dots mark inaccuracies, mistakes and blunders.
// Click or use the arrow keys to pick a move.
function evalGraph(whiteCp: number[], moves: MoveReview[], onPick: (ply: number) => void) {
  const n = moves.length;
  const x = (i: number) => (n ? (i / n) * 100 : 0);
  const y = (i: number) => 100 - winPct(whiteCp[i]);
  const pts = whiteCp.map((_, i) => `${x(i).toFixed(2)},${y(i).toFixed(2)}`).join(' ');
  const box = el('div', { className: 'evalgraph', tabIndex: 0, role: 'slider', ariaLabel: 'Evaluation graph. Pick a move.' });
  box.ariaValueMin = '1';
  box.ariaValueMax = String(n);
  // markup built from numbers only
  box.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="0,100 ${pts} 100,100" fill="#f3f1ec"/>
    <line x1="0" y1="50" x2="100" y2="50" stroke="#8a847b" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/></svg>`;
  for (const m of moves) {
    if (!m.judgement) continue;
    const dot = el('span', { className: `dot ${m.judgement}` });
    dot.style.left = `${x(m.ply + 1)}%`;
    dot.style.top = `${y(m.ply + 1)}%`;
    box.append(dot);
  }
  const cursor = el('span', { className: 'cursor', hidden: true });
  box.append(cursor);
  const pick = (ply: number) => n && onPick(Math.max(0, Math.min(n - 1, ply)));
  box.onclick = (e) => {
    const r = box.getBoundingClientRect();
    pick(Math.round(((e.clientX - r.left) / r.width) * n) - 1);
  };
  return Object.assign(box, {
    select(ply: number) {
      cursor.hidden = false; // ply -1 is the start of the game
      cursor.style.left = `${x(ply + 1)}%`;
      box.ariaValueNow = String(ply + 1);
      box.ariaValueText = moves[ply] ? moveLabel(ply, moves[ply].san) : 'Start of the game';
    },
  });
}

// ---- Practice games with a blunder guard ----

const levels: Record<'easy' | 'medium' | 'hard' | 'max', { skill: number; depth: number }> = {
  easy: { skill: 0, depth: 2 },
  medium: { skill: 5, depth: 5 },
  hard: { skill: 12, depth: 9 },
  max: { skill: 20, depth: 12 },
};
const playOpp = radio('opponent');
const playColor = radio('play-color');
const playLevelEl = $<HTMLSelectElement>('play-level');
const playGuardEl = $<HTMLInputElement>('play-guard');
const playLiveEl = $<HTMLInputElement>('play-live');
const playTimingEl = $<HTMLSelectElement>('play-timing');
playOpp.value = state.play.opponent;
playColor.value = state.play.color;
playLevelEl.value = state.play.level;
playGuardEl.checked = state.play.guard;
playLiveEl.checked = state.play.live;
playTimingEl.value = state.play.timing;
// Bot-only options hide in friend mode; the guard never applies to a friend game.
const syncPlayOptions = () => {
  const friend = playOpp.value === 'friend';
  $('timing-option').hidden = !playLiveEl.checked;
  $('bot-options').hidden = friend;
  $('guard-option').hidden = friend;
  $('play-hint').textContent = friend
    ? 'Take turns on this board. Every move is scored for both players, and mistakes become drills in Train.'
    : 'Positions where the guard stops you, and blunders found when you review the game, become drills in Train.';
};
playOpp.onchange(syncPlayOptions);
playLiveEl.onchange = syncPlayOptions;
syncPlayOptions();

$('play-start').addEventListener('click', () => {
  state = {
    ...state,
    play: {
      opponent: playOpp.value as 'bot' | 'friend',
      color: playColor.value as Color | 'r',
      level: playLevelEl.value as Level,
      guard: playGuardEl.checked,
      live: playLiveEl.checked,
      timing: playTimingEl.value as 'now' | 'next',
    },
  };
  save();
  runPlay();
});

// White's score as text: +1.3, -0.4, or who is mating.
const scoreText = (whiteCp: number) =>
  Math.abs(whiteCp) >= 10000 ? (whiteCp > 0 ? 'White mates' : 'Black mates') : `${whiteCp >= 0 ? '+' : '−'}${Math.abs(whiteCp / 100).toFixed(1)}`;

type Verdict = { ply: number; san: string; mover: Color; j?: Judgement; best?: string; whiteCp: number; span: HTMLElement };

// `start` and `as` begin a bot game from the end of an opening line.
function runPlay(start: string[] = [], as?: Color) {
  const { level, live, timing } = state.play;
  const friend = !as && state.play.opponent === 'friend';
  const guard = state.play.guard && !friend; // no guard against a friend
  const me: Color = as ?? (friend ? 'w' : state.play.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : state.play.color);
  const maia = level.startsWith('maia') ? (Number(level.slice(4)) as MaiaLevel) : undefined;
  const title = friend ? 'Two players' : maia ? `Maia ${maia}` : `Stockfish, ${level === 'max' ? 'strongest' : level}`;
  enter('play', title);
  let mine = session;
  // One core: at this depth more cores cost five times the memory and answer no faster.
  const score = (fen: string) => engine.evaluate(fen, { depth: 12, movetime: 500 });
  const chess = new Chess();
  const sans: string[] = [];
  const tally = { w: { mistake: 0, blunder: 0 }, b: { mistake: 0, blunder: 0 } };
  const name = (c: Color) => (friend ? colorName(c) : c === me ? 'You' : 'The bot');
  const done: { verdict: Verdict; after: Eval }[] = []; // by ply, for the moves played here (not the opening line)
  let view = 0; // the ply on the board: sans.length, or less while looking back
  let attempt = 0; // a newer try at a move replaces one still being judged
  let undone = 0;
  const warned = new Set<string>(); // the guard stops each blunder once; playing the same move again goes through
  let saves = 0;
  let pending: Verdict | undefined; // with 'one move later', the latest verdict waits here
  // Score of the current position from the side to move's view; each move is judged against it.
  let cur: Promise<Eval>;
  const moveList = el('div', { className: 'movelist' });
  const note = el('p', { className: 'note' });
  const addMove = (san: string) => {
    const span = el('span', { className: 'm' }, sans.length % 2 ? '' : `${sans.length / 2 + 1}. `, san);
    sans.push(san);
    moveList.append(span);
    moveList.scrollTop = moveList.scrollHeight;
    return span;
  };
  ground.set({ orientation: side(me), fen: 'start', lastMove: undefined, check: false });
  for (const san of start) {
    const m = chess.move(san);
    addMove(m.san);
    place(chess, m);
  }
  view = sans.length;
  cur = score(chess.fen());

  const showScore = (whiteCp: number) => {
    if (!live) return;
    $('evalbar').hidden = false;
    $('eval-fill').style.width = `${winPct(whiteCp)}%`;
    $('eval-text').textContent = scoreText(whiteCp);
  };
  const showGame = () => {
    panel.replaceChildren(moveList, note);
    if (live) $('evalbar').hidden = false;
  };
  // Puts a move's mark, message and score on screen.
  const reveal = (v: Verdict) => {
    if (!live) return;
    showScore(v.whiteCp);
    const a = v.j === 'inaccuracy' ? 'an' : 'a';
    if (v.j) {
      v.span.append(el('span', { className: v.j, textContent: marks[v.j] }));
      note.textContent = friend || v.mover === me
        ? `${friend ? `${name(v.mover)}: ` : ''}${moveLabel(v.ply, v.san)}${marks[v.j]} was ${a} ${v.j}.${v.best ? ` Better was ${v.best}.` : ''}`
        : `The bot played ${moveLabel(v.ply, v.san)}${marks[v.j]}, ${a} ${v.j}. Can you punish it?`;
    } else if (friend || v.mover === me) note.textContent = ''; // the bot's ordinary replies don't wipe your verdict
  };

  const finish = (text: string, kind: Kind) => {
    if (pending) reveal(pending); // the game is over, so nothing waits any more
    pending = undefined;
    goTo(sans.length, true);
    enter('play', title); // ends this game's callbacks
    const count = (t: { mistake: number; blunder: number }) => `${t.blunder} blunder${t.blunder === 1 ? '' : 's'}, ${t.mistake} mistake${t.mistake === 1 ? '' : 's'}`;
    const a = friend ? 'White' : 'You';
    const b = friend ? 'Black' : 'Bot';
    const mineT = friend ? tally.w : tally[me];
    const theirT = friend ? tally.b : tally[me === 'w' ? 'b' : 'w'];
    say(`${text} ${a}: ${count(mineT)}. ${b}: ${count(theirT)}.${saves ? ` The guard stopped ${saves}.` : ''}${undone ? ` Taken back: ${undone}.` : ''}`, kind);
    showGame();
    const white = friend ? 'White' : me === 'w' ? 'You' : 'Bot';
    const black = friend ? 'Black' : me === 'b' ? 'You' : 'Bot';
    panel.append(
      button('New game', () => runPlay(start, as), 'btn primary'),
      button('Review this game', () =>
        runReview({ id: `practice:${Date.now()}`, url: '', white, black, ended: Date.now(), sans }, me, friend ? 'Black' : 'Bot', friend ? 'White' : 'Your accuracy')),
      ...(lastTurn() < 0 ? [] : [button('Take back and play on', () => {
        enter('play', title);
        controls();
        takeBack();
      })]),
    );
  };
  // A failed engine ends the game with a message instead of a silent freeze; the next game starts fresh engines.
  const engineDown = (e: unknown) => {
    if (mine !== session) return;
    engine.stop();
    enter('play', title);
    say(`The chess engine stopped (${(e as Error).message}). Start a new game, or reload the extension if it keeps happening.`, 'bad');
    panel.append(button('New game', () => runPlay(start, as), 'btn primary'));
  };
  cur.then((e) => mine === session && sans.length === start.length && showScore(chess.turn() === 'w' ? e.cp : -e.cp)).catch(engineDown);

  // ---- Going back: look at earlier moves, and play on from any of them ----
  const history = () => chess.history({ verbose: true });
  const at = (n: number) => (n < sans.length ? new Chess(history()[n].before) : chess);
  const evalAt = (n: number) => (n === sans.length ? cur : done[n - 1] ? Promise.resolve(done[n - 1].after) : score(at(n).fen()));
  const goTo = (n: number, still = false) => {
    view = Math.max(0, Math.min(sans.length, n));
    document.querySelector('.promo')?.remove(); // an unanswered promotion belongs to the position we are leaving
    [...moveList.children].forEach((m, i) => m.classList.toggle('on', view < sans.length && i === view - 1));
    ground.set({ lastMove: undefined, movable: { color: undefined } });
    const here = at(view);
    place(here, history()[view - 1]);
    const v = done[view - 1]?.verdict;
    if (v && v !== pending) showScore(v.whiteCp);
    if (still) return;
    const myMove = friend || here.turn() === me;
    if (view === sans.length) return void (myMove ? humanTurn() : say('The bot is thinking…', 'busy'));
    const label = view ? `After ${moveLabel(view - 1, sans[view - 1])}` : 'The start of the game';
    say(`${label}. ${myMove ? 'Play another move to go on from here, or step forward to return.' : 'Step forward to return.'}`);
    if (myMove) askMove(view);
  };
  // Drops every move from ply n on. Anything still being worked out for them is ignored.
  const rewind = (n: number) => {
    mine = ++session;
    undone++;
    for (const d of done.splice(n)) if (d?.verdict.j && d.verdict.j !== 'inaccuracy') tally[d.verdict.mover][d.verdict.j]--;
    while (sans.length > n) {
      sans.pop();
      chess.undo();
      moveList.lastElementChild!.remove();
    }
    if (done[n - 1]) cur = Promise.resolve(done[n - 1].after);
    else {
      cur = score(chess.fen()); // not judged yet: the start, or a move of the opening line
      cur.then((e) => mine === session && sans.length === n && showScore(chess.turn() === 'w' ? e.cp : -e.cp)).catch(engineDown);
    }
    if (pending && pending.ply >= n) pending = undefined;
    note.textContent = '';
  };
  // Where the last move of yours was played; -1 when there is none.
  const lastTurn = () => {
    let n = sans.length - 1;
    if (!friend) while (n >= 0 && (n % 2 ? 'b' : 'w') !== me) n--;
    return n;
  };
  const takeBack = () => {
    const n = lastTurn();
    if (n < 0) return;
    rewind(n);
    goTo(n);
  };
  const controls = () => {
    mine = session;
    showGame();
    showNav({ first: () => goTo(0), prev: () => goTo(view - 1), next: () => goTo(view + 1), last: () => goTo(sans.length), flip: () => ground.toggleOrientation() });
    panel.append(button('Take back', takeBack), friend ? button('End game', () => finish('Game ended.', 'info')) : button('Resign', () => finish('You resigned.', 'bad')));
  };
  controls();

  // Plays a move and judges it: before/after are engine scores from the mover's and then the opponent's view.
  const commit = (san: string, before: Eval, after: Eval) => {
    const fen = chess.fen();
    const mover = chess.turn();
    const ply = sans.length;
    const m = chess.move(san);
    const span = addMove(m.san);
    const best = before.best && before.best !== '(none)' ? new Chess(fen).move(uci(before.best)).san : undefined;
    const j: Judgement | undefined = best === m.san ? undefined : judge(moveLoss(before.cp, after.cp));
    if (j && j !== 'inaccuracy') tally[mover][j]++;
    if (j && j !== 'inaccuracy' && best && (friend || mover === me)) addFixes([newCard(fen, best)]); // drill it later
    const v: Verdict = { ply, san: m.san, mover, j, best, whiteCp: chess.turn() === 'w' ? after.cp : -after.cp, span };
    if (timing === 'next') {
      if (pending) reveal(pending);
      pending = v;
    } else reveal(v);
    warned.clear(); // insisting means playing the same move again at once, not coming back to it later
    done[ply] = { verdict: v, after };
    cur = Promise.resolve(after);
    goTo(sans.length, true);
    if (chess.isCheckmate()) {
      const loser = chess.turn();
      return finish(friend ? `Checkmate. ${name(loser === 'w' ? 'b' : 'w')} wins!` : loser === me ? 'Checkmate. The bot wins.' : 'Checkmate. You win!', !friend && loser === me ? 'bad' : 'good');
    }
    if (chess.isDraw() || chess.isStalemate()) return finish('Draw.', 'info');
    if (friend || chess.turn() === me) humanTurn();
    else later(botTurn, 150);
  };

  const botTurn = async () => {
    const s = session;
    say(maia ? `The ${maia}-rated bot is thinking…` : 'The bot is thinking…', 'busy');
    try {
      const before = await cur;
      // Maia picks a human move for its rating; Stockfish levels use a weakened engine.
      const san = maia
        ? choose(await maiaPolicy(maia, sans))
        : new Chess(chess.fen()).move(uci((await engine.evaluate(chess.fen(), levels[level as keyof typeof levels])).best)).san;
      const test = new Chess(chess.fen());
      test.move(san);
      const after = await score(test.fen());
      if (s === session) commit(san, before, after);
    } catch (e) {
      if (s === session) engineDown(e);
    }
  };
  const humanTurn = () => {
    say(friend ? `${colorName(chess.turn())} to move.` : guard ? 'Your move. Blunder guard is on.' : 'Your move.');
    askMove(sans.length);
  };
  // Your move at ply n: the current position, or an earlier one, where a different move drops what came after it.
  const askMove = (n: number) =>
    ask(at(n), async (san) => {
      if (san === sans[n]) return goTo(n + 1); // the move already played there
      const s = session;
      const mineNow = ++attempt;
      const fen = at(n).fen();
      let before: Eval, after: Eval;
      try {
        before = await evalAt(n);
        const test = new Chess(fen);
        test.move(san);
        after = await score(test.fen());
      } catch (e) {
        return void (s === session && engineDown(e));
      }
      if (s !== session || mineNow !== attempt) return;
      const best = before.best && before.best !== '(none)' ? new Chess(fen).move(uci(before.best)).san : undefined;
      const key = `${fen} ${san}`;
      if (guard && !warned.has(key) && san !== best && givesAway(before.cp, -after.cp)) {
        warned.add(key);
        saves++;
        if (best && judge(moveLoss(before.cp, after.cp)) === 'blunder') addFixes([newCard(fen, best)]); // not from lost positions
        goTo(n, true); // shows the bot's last move, not the rejected one
        say(`Look again: ${san} gives a lot away. Check what your opponent threatens and what is undefended. Play it again if you're sure.`, 'bad');
        return askMove(n);
      }
      if (n < sans.length) rewind(n);
      commit(san, before, after);
    });
  if (friend || chess.turn() === me) humanTurn();
  else later(botTurn, 150);
}

// ---- My games ----

const siteNames = { lichess: 'Lichess', chesscom: 'Chess.com' };
const site = radio('site');
const userEl = $<HTMLInputElement>('username');
const gamesStatus = $('games-status');
const results = $<HTMLUListElement>('results');
const myNames = () => [state.lichess, state.chesscom].filter(Boolean).map((u) => u.toLowerCase());

// Each site keeps its own username, and only the chosen site's games are on screen.
function syncSite() {
  const s = site.value as State['site'];
  state = { ...state, site: s };
  $('user-label').textContent = `${siteNames[s]} username`;
  userEl.value = state[s];
  gamesStatus.textContent = '';
  $('results-title').hidden = true;
  results.replaceChildren();
}
site.value = state.site;
syncSite();
site.onchange(() => (syncSite(), save()));

const outcome = (game: Game, color: Color): [string, 'good' | 'bad' | 'warn'] | undefined =>
  game.result && (game.result === 'd' ? ['Draw', 'warn'] : game.result === color ? ['Won', 'good'] : ['Lost', 'bad']);

function addResult(game: Game, color: Color, note: string, line?: string) {
  const opponent = color === 'w' ? game.black : game.white;
  const actions = el('div', { className: 'row' }, button('Analyze', () => runReview(game, color, opponent), 'btn small primary'));
  if (line) {
    actions.append(button('Add this line', () => {
      edit(color);
      linesEl.value = `${linesEl.value.trimEnd()}\n${line}`.trimStart();
      openTab('repertoire');
      linesEl.focus();
      errorEl.textContent = 'Add your reply to the end of the new line, then save.';
    }, 'btn small'));
  }
  const end = outcome(game, color);
  results.append(el('li', { className: 'result' },
    el('div', {}, el('a', { href: game.url, target: '_blank', textContent: `vs ${opponent}` }), ...(end ? [el('span', { className: `tag ${end[1]}`, textContent: end[0] })] : [])),
    el('span', { className: 'hint', textContent: `${new Date(game.ended).toLocaleDateString([], { day: 'numeric', month: 'short' })} · you played ${colorName(color)} · ${Math.ceil(game.sans.length / 2)} moves` }),
    ...(note ? [el('span', { textContent: note })] : []),
    actions,
  ));
}

// The last finished games from the chosen site, newest first. Where you have saved lines, each game is checked against them.
$('my-form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = $<HTMLButtonElement>('import');
  const from = state.site;
  const user = userEl.value.trim();
  if (!user) return void (gamesStatus.textContent = `Enter your ${siteNames[from]} username.`);
  state = { ...state, [from]: user };
  save();
  results.replaceChildren();
  $('results-title').hidden = true;
  gamesStatus.textContent = `Loading your games from ${siteNames[from]}…`;
  btn.disabled = true;
  let games: Game[];
  try {
    games = await (from === 'lichess' ? lichessGames(user) : chessComGames(user));
  } catch (err) {
    if (from === state.site) gamesStatus.textContent = err instanceof TypeError ? `Could not reach ${siteNames[from]}. Check your connection and try again.` : `${(err as Error).message}.`;
    return;
  } finally {
    btn.disabled = false;
  }
  if (from !== state.site) return; // switched to the other site meanwhile
  games.sort((a, b) => b.ended - a.ended);
  const trees = { w: buildTree(state.lines.w), b: buildTree(state.lines.b) };
  const seen = new Set(state.seen);
  const requeued = new Set<string>();
  for (const game of games) {
    const color: Color = game.white.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
    if (!state.lines[color].trim()) {
      addResult(game, color, ''); // no lines for this colour yet
      continue;
    }
    let v;
    try {
      v = checkGame(trees[color], game.sans, color);
    } catch {
      continue; // one unreadable game shouldn't stop the import
    }
    if (v.kind === 'end') {
      addResult(game, color, `Followed your lines through move ${Math.ceil(v.ply / 2)}.`);
    } else if (v.kind === 'theirs') {
      addResult(game, color, `They played ${moveLabel(v.ply, v.played)}, which your lines don't cover.`, toLine(game.sans.slice(0, v.ply + 1)));
    } else {
      // requeue once per game, so re-importing doesn't punish the same mistake again
      const fresh = !seen.has(game.id);
      if (fresh) {
        state.cards = state.cards.map((c) => (key(c.fen) === key(v.fen) ? grade(c, false) : c));
        requeued.add(key(v.fen));
      }
      addResult(game, color, `You left your lines with ${moveLabel(v.ply, v.played)}. Your move: ${v.expected.join(' or ')}.${fresh ? ' Queued for review.' : ''}`);
    }
    seen.add(game.id);
  }
  state.seen = [...seen].slice(-1000);
  save();
  if (requeued.size && active && mode === 'drill') show();
  $('results-title').hidden = !games.length;
  $('results-title').textContent = `${siteNames[from]} games of ${user}`;
  gamesStatus.textContent = [
    games.length ? `${games.length} finished game${games.length > 1 ? 's' : ''}, newest first.` : `No finished games found on ${siteNames[from]}.`,
    requeued.size ? `${requeued.size} position${requeued.size > 1 ? 's' : ''} queued for review.` : '',
  ].filter(Boolean).join(' ');
};

// Any finished game, from a link or from its PGN. A Chess.com link also needs one player's name.
const anyEl = $<HTMLTextAreaElement>('any-game');
const playerEl = $<HTMLInputElement>('any-player');
const syncAny = () => {
  const cc = parseGameInput(anyEl.value)?.kind === 'chesscom';
  if (cc && $('any-player-field').hidden) playerEl.value = state.chesscom;
  $('any-player-field').hidden = !cc;
  $('any-hint').textContent = cc
    ? 'Chess.com can only list games by player, so enter the name of White or Black.'
    : 'Yours or anyone’s: a friend’s, a streamer’s, a champion’s. Finished games only.';
  $('any-error').textContent = '';
};
anyEl.oninput = syncAny;
anyEl.onkeydown = (e) => {
  if (e.key !== 'Enter' || e.shiftKey || parseGameInput(anyEl.value)?.kind === 'pgn') return;
  e.preventDefault();
  $<HTMLFormElement>('any-form').requestSubmit();
};
$('any-form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = $<HTMLButtonElement>('any-go');
  const status = $('any-status');
  const fail = (text: string) => void ($('any-error').textContent = text);
  fail('');
  const input = parseGameInput(anyEl.value);
  if (!input) return fail(anyEl.value.trim() ? 'This is not a Lichess or Chess.com game link. Open the game, copy its address, and paste it here.' : 'Paste a game link or PGN first.');
  const player = playerEl.value.trim();
  if (input.kind === 'chesscom' && !player) {
    fail('Enter the username of White or Black.');
    return playerEl.focus();
  }
  btn.disabled = true;
  status.textContent = 'Getting the game…';
  try {
    const game = input.kind === 'pgn' ? pgnGame(input.pgn)
      : input.kind === 'lichess' ? await lichessGame(input.id)
      : await chessComGame(input, player, (month) => (status.textContent = `Looking through ${player}’s games of ${month}…`));
    if (tab !== 'games') return; // gone elsewhere meanwhile: don't take over the board
    const names = myNames();
    const mine = names.includes(game.white.toLowerCase()) ? 'w' : names.includes(game.black.toLowerCase()) ? 'b' : undefined;
    const color: Color = mine ?? (input.kind === 'lichess' && input.black ? 'b' : 'w');
    const [me, other] = color === 'w' ? [game.white, game.black] : [game.black, game.white];
    mine ? runReview(game, color, other) : runReview(game, color, other, me, false);
  } catch (err) {
    fail(err instanceof TypeError ? 'Could not reach the site. Check your connection and try again.' : (err as Error).message);
  } finally {
    btn.disabled = false;
    status.textContent = '';
  }
};

show();
