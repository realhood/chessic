import type { Eval } from './review.ts';

// WebAssembly memory never shrinks, so an unused engine is shut down; it restarts in under 0.1 s.
export const IDLE_MS = 60_000;

type Search = { depth?: number; movetime?: number; skill?: number };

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

  const search = (fen: string, { depth = 12, movetime, skill = 20 }: Search) =>
    new Promise<Eval>((resolve, reject) => {
      let cp = 0;
      pending = {
        reject,
        onLine: (line) => {
          const m = line.match(/ score (cp|mate) (-?\d+)/);
          if (m) cp = m[1] === 'cp' ? Number(m[2]) : Number(m[2]) > 0 ? 10000 : -10000; // mate 0 = side to move is mated
          if (line.startsWith('bestmove')) {
            pending = undefined;
            resolve({ cp, best: line.split(' ')[1] });
          }
        },
      };
      worker!.postMessage(`setoption name Skill Level value ${skill}`); // 0-20; below 20 it plays weaker moves on purpose
      worker!.postMessage(`position fen ${fen}`);
      worker!.postMessage(`go depth ${depth}${movetime ? ` movetime ${movetime}` : ''}`); // stops at whichever comes first
    });

  // One search at a time: a new request waits for the previous one, so answers never cross.
  let queue: Promise<unknown> = Promise.resolve();
  return {
    threads: multi,
    evaluate(fen: string, options: Search = {}): Promise<Eval> {
      const mine = generation;
      clearTimeout(idle);
      const next = queue
        .catch(() => {})
        .then(async () => {
          if (mine !== generation) throw new Error('cancelled');
          if (!worker) await start();
          return search(fen, options);
        })
        .finally(() => {
          if (queue !== next) return; // more searches are waiting
          clearTimeout(idle);
          idle = setTimeout(stop, IDLE_MS);
        });
      queue = next;
      return next;
    },
    stop: () => stop(),
  };
}
