import type { Eval } from './review.ts';

// WebAssembly memory never shrinks, so an unused engine is shut down; it restarts in under 0.1 s.
export const IDLE_MS = 60_000;

type Search = { depth?: number; movetime?: number; skill?: number; lines?: number };

// One candidate line while the engine thinks, scored from the side to move's view.
export type Line = { depth: number; rank: number; cp: number; mate?: number; pv: string[] };
export function parseInfo(text: string): Line | undefined {
  const m = text.match(/^info depth (\d+) .*?(?:multipv (\d+) )?score (cp|mate) (-?\d+) (.*?)pv ([a-h].*)$/);
  if (!m || /bound/.test(m[5])) return;
  const n = Number(m[4]);
  const mate = m[3] === 'mate' ? n : undefined;
  return { depth: Number(m[1]), rank: Number(m[2] ?? 1), cp: mate === undefined ? n : mate > 0 ? 10000 : -10000, mate, pv: m[6].trim().split(' ') };
}

// Stockfish 19 lite, started on first use. `threaded` uses several CPU cores when the page is cross-origin isolated (the
// manifest sets this): worth its memory for a full review, not for the short searches of a game.
export function createEngine(threaded = false) {
  const multi = threaded && globalThis.crossOriginIsolated === true;
  let worker: Worker | undefined;
  let pending: { onLine: (line: string) => void; reject: (e: Error) => void } | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let generation = 0; // stop() bumps it, which cancels the searches still queued

  const stop = (e = new Error('cancelled')) => {
    generation++;
    clearTimeout(idle);
    worker?.terminate();
    worker = undefined;
    const p = pending;
    pending = undefined;
    p?.reject(e);
  };

  // A WASM load failure inside the worker never reaches onerror, so wait for 'readyok' with a deadline.
  const start = () =>
    new Promise<void>((resolve, reject) => {
      const w = (worker = new Worker(multi ? 'stockfish/stockfish-19-lite.js' : 'stockfish/stockfish-19-lite-single.js'));
      const timer = setTimeout(() => stop(new Error('the chess engine did not start')), 20_000);
      w.onmessage = (e) => pending?.onLine(String(e.data));
      w.onerror = (e) => stop(new Error(e.message || 'engine failed to load'));
      pending = {
        reject: (e) => (clearTimeout(timer), reject(e)),
        onLine: (line) => {
          if (line !== 'readyok') return;
          clearTimeout(timer);
          pending = undefined;
          resolve();
        },
      };
      w.postMessage('uci');
      if (multi) {
        // leave one core for the browser
        w.postMessage(`setoption name Threads value ${Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1))}`);
        w.postMessage('setoption name Hash value 64');
      }
      w.postMessage('isready');
    });

  const search = (fen: string, { depth = 12, movetime, skill = 20, lines = 1 }: Search, onLine?: (l: Line) => void) =>
    new Promise<Eval>((resolve, reject) => {
      let cp = 0;
      pending = {
        reject,
        onLine: (line) => {
          const m = line.match(/ score (cp|mate) (-?\d+)/);
          const info = onLine && parseInfo(line);
          if (info) onLine(info);
          if (m) cp = m[1] === 'cp' ? Number(m[2]) : Number(m[2]) > 0 ? 10000 : -10000; // mate 0 = side to move is mated
          if (line.startsWith('bestmove')) {
            pending = undefined;
            resolve({ cp, best: line.split(' ')[1] });
          }
        },
      };
      worker!.postMessage(`setoption name Skill Level value ${skill}`); // 0-20; below 20 it plays weaker moves on purpose
      worker!.postMessage(`setoption name MultiPV value ${lines}`);
      worker!.postMessage(`position fen ${fen}`);
      worker!.postMessage(`go depth ${depth}${movetime ? ` movetime ${movetime}` : ''}`); // stops at whichever comes first
    });

  // One search at a time: a new request waits for the previous one, so answers never cross.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const mine = generation;
    clearTimeout(idle);
    const next = queue
      .catch(() => {})
      .then(async () => {
        if (mine !== generation) throw new Error('cancelled');
        if (!worker) await start();
        return job();
      })
      .finally(() => {
        if (queue !== next) return; // more searches are waiting
        clearTimeout(idle);
        idle = setTimeout(stop, IDLE_MS);
      });
    queue = next;
    return next;
  };
  // A live analysis gives way to whatever is asked next.
  let live = false;
  let wanted = 0;
  const pause = () => {
    wanted++;
    if (live) worker?.postMessage('stop');
  };
  return {
    threads: multi,
    evaluate(fen: string, options: Search = {}): Promise<Eval> {
      pause();
      return enqueue(() => search(fen, options));
    },
    // Thinks about a position and reports its best lines as they deepen, until paused, asked something else, or deep enough.
    analyse(fen: string, lines: number, onLine: (l: Line) => void): Promise<void> {
      pause();
      const id = wanted;
      return enqueue(async () => {
        if (id !== wanted) return; // the reader has moved on
        live = true;
        try {
          await search(fen, { depth: 24, movetime: 15_000, lines }, (l) => id === wanted && onLine(l));
        } finally {
          live = false;
        }
      });
    },
    pause,
    stop: () => stop(),
  };
}
