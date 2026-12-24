import { IDLE_MS } from './engine.ts';
import type { MaiaLevel } from './maia.ts';

let worker: Worker | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;

// Asks the network for move probabilities. It runs in its own worker so the board never stutters, and the worker is
// closed when unused, which is the only way to give its memory back.
export function maiaPolicy(level: MaiaLevel, sans: string[]): Promise<{ san: string; p: number }[]> {
  clearTimeout(idle);
  const w = (worker ??= new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' }));
  return new Promise((resolve, reject) => {
    const close = () => {
      w.terminate();
      if (worker === w) worker = undefined;
    };
    const { port1, port2 } = new MessageChannel(); // one channel per question, so answers never cross
    port1.onmessage = ({ data }) => {
      port1.close();
      clearTimeout(idle);
      idle = setTimeout(close, IDLE_MS);
      data.error ? reject(new Error(data.error)) : resolve(data.policy);
    };
    w.onerror = (e) => (close(), reject(new Error(e.message || 'the bot failed to load')));
    w.postMessage({ level, sans }, [port2]);
  });
}
