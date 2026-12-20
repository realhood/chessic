import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card as FsrsCard } from 'ts-fsrs';

// FSRS memory state, stored as JSON with dates as epoch ms.
type Memory = Omit<FsrsCard, 'due' | 'last_review'> & { last_review?: number };
export type Card = { id: string; fen: string; san: string; due: number; m: Memory };

const DAY = 86_400_000;
const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));

const store = ({ due, last_review, ...rest }: FsrsCard) => ({ due: due.getTime(), m: { ...rest, last_review: last_review?.getTime() } });

export function newCard(fen: string, san: string): Card {
  return { id: `${fen}|${san}`, fen, san, ...store(createEmptyCard(new Date(0))) };
}

// A correct move rates Good, a wrong one Again.
export function grade(c: Card, correct: boolean, now = Date.now()): Card {
  const { last_review, ...rest } = c.m;
  const card: FsrsCard = { ...rest, due: new Date(c.due), last_review: last_review === undefined ? undefined : new Date(last_review) };
  return { ...c, ...store(scheduler.next(card, new Date(now), correct ? Rating.Good : Rating.Again).card) };
}

export function nextDue(cards: Card[], now = Date.now()): Card | undefined {
  return cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due)[0];
}

type Sm2Card = { id: string; fen: string; san: string; due: number; ef: number; interval: number; reps: number };

// Converts progress saved by the SM-2 version: interval becomes stability, ease becomes difficulty.
export function migrate(c: Card | Sm2Card): Card {
  if ('m' in c) return c;
  const fresh = newCard(c.fen, c.san);
  if (!c.reps) return { ...fresh, due: c.due };
  const difficulty = Math.min(10, Math.max(1, 5 + ((2.5 - c.ef) / 1.2) * 5)); // ease 2.5 -> 5, 1.3 -> 10
  return {
    ...fresh,
    due: c.due,
    m: { ...fresh.m, state: State.Review, stability: c.interval, difficulty, reps: c.reps, scheduled_days: c.interval, last_review: c.due - c.interval * DAY },
  };
}
