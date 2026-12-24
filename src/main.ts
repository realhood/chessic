import { Chessground } from 'chessground';
import type { Key } from 'chessground/types';
import { Chess, SQUARES, type Square } from 'chess.js';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import './panel.css';
import { grade, migrate, newCard, nextDue, type Card } from './srs.ts';
import { buildCards, buildTree, key, parseLines, toLine } from './repertoire.ts';
import { checkGame, moveLabel } from './prep.ts';
import { chessComGames, lichessGames, type Game } from './games.ts';
import { lessons, type Lesson } from './lessons.ts';
import { blunderCards, judge, moveLoss, reviewGame, winPct, type Eval, type Judgement, type MoveReview } from './review.ts';
import { createEngine } from './engine.ts';
import { newRating, pickPuzzle, type PuzzleSet } from './puzzles.ts';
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
  lichess: string; chesscom: string; seen: string[];
  puzzleRating: number; puzzlesSeen: string[]; puzzleFamily: string; lessonsDone: string[]; board: Board;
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
    color: 'w', lines: { w: '', b: '' }, cards: [], lichess: '', chesscom: '', seen: [],
    puzzleRating: 1500, puzzlesSeen: [], puzzleFamily: '', lessonsDone: [], board: 'brown',
    fixes: [], endings: [], goodMoments: 0, ratingAnswered: false, ...saved,
    play: { opponent: 'bot', color: 'w', level: 'maia1300', guard: true, live: true, timing: 'now', ...saved?.play },
  };
  if (saved && !saved.lines) s.lines[s.color] = saved.text ?? ''; // saved when a repertoire had one colour
  return { ...s, cards: s.cards.map(migrate) }; // progress saved before FSRS
}
function save() {
  store ? store.set({ state }) : localStorage.setItem('state', JSON.stringify(state));
  refreshStats();
}

const boardEl = $('board');
const ground = Chessground(boardEl, { coordinates: true, animation: { duration: 180 } });
new ResizeObserver(() => requestAnimationFrame(() => ground.redrawAll())).observe(boardEl);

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
  if (on) ground.redrawAll(); // chessground remembers where the board was, and it moved
  for (const s of document.querySelectorAll<HTMLElement>('.tab')) s.hidden = s.id !== `tab-${tab}` || (on && mode !== 'drill');
  refreshStats();
}
function openTab(name: string) {
  tab = name;
  for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.tab === name));
  sync();
  scrollTo(0, 0);
  if (name === 'puzzles') loadPuzzles().catch(() => say('Could not load puzzles.', 'bad'));
  if (name === 'lessons') {
    renderLibrary();
    renderEndings();
  }
}
for (const t of tabs) {
  t.onclick = () => {
    openTab(t.dataset.tab!);
    if (tab === 'train' && !active) show();
  };
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => openTab(b.dataset.go!);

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
  $('rating-pill').textContent = `Puzzles ${state.puzzleRating}`;
  $('puzzle-rating').textContent = String(state.puzzleRating);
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

// Review shortcuts work anywhere in the panel, except while typing in a field or using a modifier.
document.addEventListener('keydown', (e) => {
  if (!reviewNav || $('activity').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target as HTMLElement;
  if (t.closest('input, textarea, select, [contenteditable]')) return;
  if (reviewNav(e.key)) e.preventDefault(); // stop the arrows from scrolling the panel
});

// ---- Board helpers ----

// Each mode bumps the session, so timers and analysis left over from another mode do nothing.
let session = 0;
let mode: 'drill' | 'ending' | 'lesson' | 'review' | 'puzzle' | 'play' = 'drill';
const engine = createEngine(); // games: the bot, the score and the blunder guard
const analyst = createEngine(true); // full game review, on several cores
let reviewing = false;
let reviewNav: ((key: string) => boolean) | undefined; // keyboard handler of the review on screen

// Ends whatever is on the board.
function reset() {
  session++;
  active = false;
  reviewNav = undefined;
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
    ask(chess, (san) => {
      const correct = san === card.san;
      // Two lines can part here (Najdorf or Dragon): the other one is not a mistake.
      if (!correct && !isFix && state.cards.some((c) => c.san === san && key(c.fen) === key(card.fen))) {
        say(`${san} is in your lines too. Now find your other move here.`);
        ground.set({ lastMove: undefined });
        place(chess);
        return drill();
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
  // shortcut: a fix accepts only the engine's best move, even where another move also wins; add engine checking if that annoys
  say(isFix ? `Fix a past blunder: find the best move for ${colorName(chess.turn())}.` : `Your move as ${colorName(chess.turn())}: play the move from your lines.`);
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

const familyEl = $<HTMLSelectElement>('family');
const familyName = (f: string) => f.replaceAll('_', ' ');
let puzzleSet: PuzzleSet | undefined;

async function loadPuzzles() {
  if (puzzleSet) return puzzleSet;
  puzzleSet = (await fetch('puzzles.json').then((r) => r.json())) as PuzzleSet;
  familyEl.replaceChildren(
    ...Object.keys(puzzleSet)
      .sort()
      .map((f) => new Option(`${familyName(f)} (${puzzleSet![f].length})`, f)),
  );
  if (state.puzzleFamily in puzzleSet) familyEl.value = state.puzzleFamily;
  return puzzleSet;
}
$('puzzle-start').addEventListener('click', async () => {
  await loadPuzzles();
  state = { ...state, puzzleFamily: familyEl.value };
  save();
  runPuzzle(familyEl.value);
});

const uci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

function runPuzzle(family: string) {
  const row = pickPuzzle(puzzleSet![family] ?? [], state.puzzleRating, new Set(state.puzzlesSeen));
  if (!row) return;
  enter('puzzle', `Puzzles · ${familyName(family)}`);
  const [id, fen, line, rating, themes] = row;
  const moves = line.split(' ');
  const chess = new Chess(fen);
  const me: Color = chess.turn() === 'w' ? 'b' : 'w'; // the first move is the opponent's
  let i = 0;
  ground.set({ orientation: side(me), lastMove: undefined });
  place(chess);
  say(`Rated ${rating}. ${colorName(me)} to play: find the best move.`);
  const done = (won: boolean, text: string) => {
    const before = state.puzzleRating;
    state.puzzleRating = newRating(before, rating, won);
    if (won) state.goodMoments++;
    state.puzzlesSeen = [...state.puzzlesSeen.filter((p) => p !== id), id].slice(-5000);
    save();
    const delta = state.puzzleRating - before;
    say(`${text} Rating ${state.puzzleRating} (${delta >= 0 ? '+' : ''}${delta}). Themes: ${themes.split(' ').join(', ')}.`, won ? 'good' : 'bad');
    panel.append(
      button('Next puzzle', () => runPuzzle(family), 'btn primary'),
      el('a', { className: 'btn', href: `https://lichess.org/training/${id}`, target: '_blank', textContent: 'Open on Lichess' }),
    );
  };
  const step = () => {
    if (i >= moves.length) return done(true, 'Solved!');
    if (chess.turn() !== me) return later(() => (place(chess, chess.move(uci(moves[i++]))), step()), 500);
    ask(chess, (san) => {
      const expected = new Chess(chess.fen()).move(uci(moves[i])).san;
      const m = chess.move(san);
      if (san === expected || chess.isCheckmate()) {
        i = chess.isCheckmate() ? moves.length : i + 1; // any mate solves it, as on Lichess
        place(chess, m);
        say('Good move. Keep going.', 'good');
        return step();
      }
      chess.undo();
      place(chess);
      ground.setAutoShapes([arrow(chess.fen(), expected)]);
      done(false, `Not quite: the move was ${expected}.`);
    });
  };
  step();
}

// ---- Game review ----

const marks = { inaccuracy: '?!', mistake: '?', blunder: '??' };

async function runReview(game: Game, color: Color, opponent: string, meLabel = 'Your accuracy') {
  enter('review', `Game vs ${opponent}`);
  const mine = session;
  reviewing = true;
  ground.set({ orientation: side(color), fen: 'start', lastMove: undefined, check: false });
  let r;
  try {
    r = await reviewGame(
      game.sans,
      // up to 0.3 s per position: with all cores that searches about 9x more than the single-threaded build
      (fen) => analyst.evaluate(fen, { depth: 22, movetime: 300 }),
      (done, total) => say(`Analysing your game vs ${opponent}: ${Math.round((done / total) * 100)}%${analyst.threads ? '' : ' (single core)'}`, 'busy'),
    );
  } catch (e) {
    if (mine === session) {
      say(`Review failed: ${(e as Error).message}. Try again, or reload the extension.`, 'bad');
    }
    return;
  } finally {
    if (mine === session) {
      reviewing = false;
      analyst.stop(); // it holds about 500 MB on several cores, so give it back at once
    }
  }
  if (!r || mine !== session) return;
  const other: Color = color === 'w' ? 'b' : 'w';
  const review = r;
  const added = addFixes(blunderCards(review.moves, color));
  say(`Review done.${added ? ` ${added} of your mistakes added to Train as drills.` : ''} Click the graph or a marked move to see it on the board.`, 'good');
  // The site's own accuracy leads when the site has one (it is the number the player sees there); Chessic's follows.
  const site = game.siteAccuracy;
  const pct = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
  const stat = (c: Color, label: string) =>
    el('div', { className: 'stat' },
      el('strong', { textContent: pct(site ? site[c] : review.accuracy[c]) }),
      el('span', { textContent: label }),
      el('small', { className: 'sub', textContent: site ? `${site.site} · Chessic ${review.accuracy[c]}%` : 'Chessic, Lichess method' }));
  panel.append(el('div', { className: 'accuracy' }, stat(color, meLabel), stat(other, opponent)));
  const list = el('ul', { className: 'moves' });
  const buttons = new Map<number, HTMLButtonElement>();
  // Shows the position before a marked move with both arrows, or the position after any other move.
  let current = -1;
  const showPly = (ply: number) => {
    current = ply;
    const m = review.moves[ply];
    graph.select(ply);
    $('act-opening').textContent = '';
    showOpening(...review.moves.slice(0, ply + 1).map((r) => r.fen)); // stepping back must also step the name back
    for (const [p, b] of buttons) b.setAttribute('aria-pressed', String(p === ply));
    ground.set({ lastMove: undefined });
    if (m.judgement) {
      place(new Chess(m.fen));
      ground.setAutoShapes([
        { orig: m.from as Key, dest: m.to as Key, brush: 'red' },
        ...(m.bestFrom ? [{ orig: m.bestFrom as Key, dest: m.bestTo as Key, brush: 'green' }] : []),
      ]);
      say(`${moveLabel(m.ply, m.san)} was ${m.judgement === 'inaccuracy' ? 'an' : 'a'} ${m.judgement}. Red: the move played. Green: the engine's choice, ${m.bestSan}.`, 'bad');
    } else {
      const chess = new Chess(m.fen);
      chess.move(m.san);
      ground.setAutoShapes([]);
      place(chess, m);
      say(`${moveLabel(m.ply, m.san)} · score ${scoreText(review.whiteCp[ply + 1])}`);
    }
  };
  const graph = evalGraph(review.whiteCp, review.moves, showPly);
  const last = review.moves.length - 1;
  // Same keys as Chess.com and Lichess: arrows step through moves, up/Home and down/End jump to the ends.
  const keys: Record<string, () => number> = {
    ArrowRight: () => Math.min(last, current + 1),
    ArrowLeft: () => Math.max(0, current - 1),
    ArrowUp: () => 0,
    Home: () => 0,
    ArrowDown: () => last,
    End: () => last,
  };
  reviewNav = (key) => {
    if (!keys[key] || last < 0) return false;
    showPly(keys[key]());
    return true;
  };
  panel.append(graph, el('p', { className: 'hint', textContent: '← → step through moves · ↑ ↓ first and last move' }));
  const marked = review.moves.filter((m) => m.judgement);
  if (!marked.length) return void panel.append(el('span', { className: 'hint', textContent: 'No inaccuracies or worse. Clean game!' }));
  for (const m of marked) {
    const who = (m.ply % 2 === 0 ? 'w' : 'b') === color ? 'You' : opponent;
    const b = el('button', { type: 'button', onclick: () => showPly(m.ply) },
      el('span', { className: `judge ${m.judgement}`, textContent: marks[m.judgement!] }),
      `${moveLabel(m.ply, m.san)} · ${who} · best ${m.bestSan ?? '–'}`,
    );
    buttons.set(m.ply, b);
    list.append(el('li', {}, b));
  }
  panel.append(list);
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
      cursor.hidden = false;
      cursor.style.left = `${x(ply + 1)}%`;
      box.ariaValueNow = String(ply + 1);
      box.ariaValueText = moveLabel(ply, moves[ply].san);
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
  const mine = session;
  // One core: at this depth more cores cost five times the memory and answer no faster.
  const score = (fen: string) => engine.evaluate(fen, { depth: 12, movetime: 500 });
  const chess = new Chess();
  const sans: string[] = [];
  const tally = { w: { mistake: 0, blunder: 0 }, b: { mistake: 0, blunder: 0 } };
  const name = (c: Color) => (friend ? colorName(c) : c === me ? 'You' : 'The bot');
  let warnedFen = ''; // the guard stops a blunder once per position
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
  cur = score(chess.fen());

  const showScore = (whiteCp: number) => {
    if (!live) return;
    $('evalbar').hidden = false;
    $('eval-fill').style.width = `${winPct(whiteCp)}%`;
    $('eval-text').textContent = scoreText(whiteCp);
  };
  const showGame = () => {
    panel.append(moveList, note);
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
    enter('play', title); // ends this game's callbacks
    const count = (t: { mistake: number; blunder: number }) => `${t.blunder} blunder${t.blunder === 1 ? '' : 's'}, ${t.mistake} mistake${t.mistake === 1 ? '' : 's'}`;
    const a = friend ? 'White' : 'You';
    const b = friend ? 'Black' : 'Bot';
    const mineT = friend ? tally.w : tally[me];
    const theirT = friend ? tally.b : tally[me === 'w' ? 'b' : 'w'];
    say(`${text} ${a}: ${count(mineT)}. ${b}: ${count(theirT)}.${saves ? ` The guard stopped ${saves}.` : ''}`, kind);
    showGame();
    const white = friend ? 'White' : me === 'w' ? 'You' : 'Bot';
    const black = friend ? 'Black' : me === 'b' ? 'You' : 'Bot';
    panel.append(
      button('New game', () => runPlay(start, as), 'btn primary'),
      button('Review this game', () =>
        runReview({ id: `practice:${Date.now()}`, url: '', white, black, ended: Date.now(), sans }, me, friend ? 'Black' : 'Bot', friend ? 'White' : 'Your accuracy')),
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
  showGame();
  if (friend) {
    panel.append(
      button('Flip board', () => ground.toggleOrientation()),
      button('End game', () => finish('Game ended.', 'info')),
    );
  } else panel.append(button('Resign', () => finish('You resigned.', 'bad')));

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
    cur = Promise.resolve(after);
    place(chess, m);
    if (chess.isCheckmate()) {
      const loser = chess.turn();
      return finish(friend ? `Checkmate. ${name(loser === 'w' ? 'b' : 'w')} wins!` : loser === me ? 'Checkmate. The bot wins.' : 'Checkmate. You win!', !friend && loser === me ? 'bad' : 'good');
    }
    if (chess.isDraw() || chess.isStalemate()) return finish('Draw.', 'info');
    if (friend || chess.turn() === me) humanTurn();
    else later(botTurn, 150);
  };

  const botTurn = async () => {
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
      if (mine === session) commit(san, before, after);
    } catch (e) {
      engineDown(e);
    }
  };
  const humanTurn = () => {
    const fen = chess.fen();
    say(friend ? `${colorName(chess.turn())} to move.` : guard ? 'Your move. Blunder guard is on.' : 'Your move.');
    const askMove = () =>
      ask(chess, async (san) => {
        let before: Eval, after: Eval;
        try {
          before = await cur;
          const test = new Chess(fen);
          test.move(san);
          after = await score(test.fen());
        } catch (e) {
          return engineDown(e);
        }
        if (mine !== session) return;
        if (guard && warnedFen !== fen && judge(moveLoss(before.cp, after.cp)) === 'blunder') {
          warnedFen = fen;
          saves++;
          if (before.best && before.best !== '(none)') addFixes([newCard(fen, new Chess(fen).move(uci(before.best)).san)]);
          ground.set({ lastMove: undefined });
          place(chess, chess.history({ verbose: true }).at(-1)); // show the bot's last move, not the rejected one
          say(`Look again: ${san} gives a lot away. Check what your opponent threatens and what is undefended. Play it again if you're sure.`, 'bad');
          return askMove();
        }
        commit(san, before, after);
      });
    askMove();
  };
  if (friend || chess.turn() === me) humanTurn();
  else later(botTurn, 150);
}

// ---- My games ----

const lichessEl = $<HTMLInputElement>('lichess');
const chesscomEl = $<HTMLInputElement>('chesscom');
const gamesStatus = $('games-status');
const results = $<HTMLUListElement>('results');
lichessEl.value = state.lichess;
chesscomEl.value = state.chesscom;

function addResult(game: Game, color: Color, opponent: string, tag: [string, 'good' | 'bad' | 'warn'], text: string, line?: string) {
  const actions = el('div', { className: 'row' });
  if (line) {
    actions.append(button('Add this line', () => {
      edit(color);
      linesEl.value = `${linesEl.value.trimEnd()}\n${line}`.trimStart();
      openTab('repertoire');
      linesEl.focus();
      errorEl.textContent = 'Add your reply to the end of the new line, then save.';
    }, 'btn small'));
  }
  actions.append(button('Review with engine', () => runReview(game, color, opponent), 'btn small'));
  results.append(el('li', { className: 'result' },
    el('div', {}, el('a', { href: game.url, target: '_blank', textContent: `vs ${opponent}` }), el('span', { className: `tag ${tag[1]}`, textContent: tag[0] })),
    el('span', { textContent: text }),
    actions,
  ));
}

// Reviews the most recent finished game across both sites, from your side of the board.
$('latest').addEventListener('click', async () => {
  const btn = $<HTMLButtonElement>('latest');
  state = { ...state, lichess: lichessEl.value.trim(), chesscom: chesscomEl.value.trim() };
  save();
  if (!state.lichess && !state.chesscom) return void (gamesStatus.textContent = 'Enter at least one username.');
  gamesStatus.textContent = 'Finding your latest game…';
  btn.disabled = true;
  const fetched = await Promise.allSettled([
    state.lichess ? lichessGames(state.lichess, 1) : [],
    state.chesscom ? chessComGames(state.chesscom, 1) : [],
  ]);
  btn.disabled = false;
  const users = [state.lichess, state.chesscom].filter(Boolean).map((u) => u.toLowerCase());
  const game = fetched
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter((g) => users.includes(g.white.toLowerCase()) || users.includes(g.black.toLowerCase()))
    .sort((a, b) => b.ended - a.ended)[0];
  const errors = fetched.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []));
  if (!game) return void (gamesStatus.textContent = ['No finished game found.', ...errors].join(' '));
  const color: Color = users.includes(game.white.toLowerCase()) ? 'w' : 'b';
  gamesStatus.textContent = `Latest game: vs ${color === 'w' ? game.black : game.white}, ${new Date(game.ended).toLocaleString()}.`;
  runReview(game, color, color === 'w' ? game.black : game.white);
});

$('import').addEventListener('click', async () => {
  const btn = $<HTMLButtonElement>('import');
  state = { ...state, lichess: lichessEl.value.trim(), chesscom: chesscomEl.value.trim() };
  save();
  results.replaceChildren();
  if (!state.lines.w.trim() && !state.lines.b.trim()) return void (gamesStatus.textContent = 'Save your lines first (My lines), or learn an opening and add it.');
  if (!state.lichess && !state.chesscom) return void (gamesStatus.textContent = 'Enter at least one username.');
  gamesStatus.textContent = 'Loading games…';
  btn.disabled = true;
  const users = [state.lichess, state.chesscom].filter(Boolean).map((u) => u.toLowerCase());
  const fetched = await Promise.allSettled([
    state.lichess ? lichessGames(state.lichess) : [],
    state.chesscom ? chessComGames(state.chesscom) : [],
  ]);
  btn.disabled = false;
  const errors = fetched.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []));
  const games = fetched.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const trees = { w: buildTree(state.lines.w), b: buildTree(state.lines.b) };
  const seen = new Set(state.seen);
  let checked = 0;
  const requeued = new Set<string>();
  for (const game of games) {
    const color: Color = users.includes(game.white.toLowerCase()) ? 'w' : 'b';
    if (!state.lines[color].trim()) continue; // no lines for this colour yet
    const opponent = color === 'w' ? game.black : game.white;
    checked++;
    let v;
    try {
      v = checkGame(trees[color], game.sans, color);
    } catch {
      continue; // one unreadable game shouldn't stop the import
    }
    if (v.kind === 'end') {
      addResult(game, color, opponent, ['In prep', 'good'], `Followed your prep through move ${Math.ceil(v.ply / 2)}.`);
    } else if (v.kind === 'theirs') {
      addResult(game, color, opponent, ['New line', 'warn'], `They played ${moveLabel(v.ply, v.played)}, which your prep doesn't cover.`, toLine(game.sans.slice(0, v.ply + 1)));
    } else {
      // requeue once per game, so re-importing doesn't punish the same mistake again
      const fresh = !seen.has(game.id);
      if (fresh) {
        state.cards = state.cards.map((c) => (key(c.fen) === key(v.fen) ? grade(c, false) : c));
        requeued.add(key(v.fen));
      }
      addResult(game, color, opponent, ['Left prep', 'bad'], `You played ${moveLabel(v.ply, v.played)}. Your move: ${v.expected.join(' or ')}.${fresh ? ' Queued for review.' : ''}`);
    }
    seen.add(game.id);
  }
  state.seen = [...seen].slice(-1000);
  save();
  if (requeued.size && active && mode === 'drill') show();
  gamesStatus.textContent = [
    `Checked ${checked} of your recent games against your lines.`,
    requeued.size ? `${requeued.size} position${requeued.size > 1 ? 's' : ''} queued for review.` : '',
    ...errors,
  ].filter(Boolean).join(' ');
});

show();
