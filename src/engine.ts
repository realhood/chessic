import type { Eval } from './review.ts';

// Stockfish 19 lite. `threaded` uses several CPU cores when the page is cross-origin isolated (the manifest sets this);
// otherwise, as under `npm run dev`, it falls back to the single-threaded build. `skill` (0-20) weakens its moves.
export function createEngine(skill?: number, threaded = false) {
  const multi = threaded && globalThis.crossOriginIsolated === true;
  const worker = new Worker(multi ? 'stockfish/stockfish-19-lite.js' : 'stockfish/stockfish-19-lite-single.js');
  let pending: { onLine: (line: string) => void; reject: (e: Error) => void } | undefined;
  let failure: Error | undefined;
  worker.onmessage = (e) => pending?.onLine(String(e.data));
  const fail = (e: Error) => {
    failure ??= e;
    pending?.reject(failure);
    pending = undefined;
  };
  worker.onerror = (e) => fail(new Error(e.message || 'engine failed to load'));

  // A WASM load failure inside the worker never reaches onerror, so wait for 'readyok' with a deadline.
  const ready = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('the chess engine did not start')), 20_000);
    pending = {
      reject: (e) => (clearTimeout(timer), reject(e)),
      onLine: (line) => {
        if (line !== 'readyok') return;
        clearTimeout(timer);
        pending = undefined;
        resolve();
      },
    };
  });
  worker.postMessage('uci');
  if (skill !== undefined) worker.postMessage(`setoption name Skill Level value ${skill}`);
  if (multi) {
    // leave one core for the browser
    worker.postMessage(`setoption name Threads value ${Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1))}`);
    worker.postMessage('setoption name Hash value 64');
  }
  worker.postMessage('isready');
  ready.catch(() => {}); // reported to whoever asks for a move, not as an uncaught error

  const run = (fen: string, depth: number, movetime?: number) =>
    new Promise<Eval>((resolve, reject) => {
      if (failure) return reject(failure);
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
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}${movetime ? ` movetime ${movetime}` : ''}`); // stops at whichever comes first
    });

  // One search at a time: a new request waits for the previous one, so answers never cross.
  let queue: Promise<unknown> = ready;
  return {
    threads: multi,
    evaluate(fen: string, depth = 12, movetime?: number): Promise<Eval> {
      const next = queue.catch(() => {}).then(() => run(fen, depth, movetime));
      queue = next;
      return next;
    },
    stop() {
      failure = new Error('cancelled');
      worker.terminate();
      pending?.reject(failure);
      pending = undefined;
    },
  };
}
