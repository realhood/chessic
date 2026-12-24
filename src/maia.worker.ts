import * as ort from 'onnxruntime-web/wasm';
import { encode, legalPolicy, type MaiaLevel } from './maia.ts';

ort.env.wasm.numThreads = 1; // the network is small; one thread avoids nested workers
// the runtime's .wasm is packaged by Vite next to this bundle (assets/), never loaded from a CDN

let loaded: { level: MaiaLevel; session: Promise<ort.InferenceSession> } | undefined; // one network at a time

self.onmessage = async ({ data: { level, sans }, ports: [port] }: MessageEvent<{ level: MaiaLevel; sans: string[] }>) => {
  try {
    if (loaded?.level !== level) {
      loaded?.session.then((s) => s.release()).catch(() => {});
      loaded = { level, session: ort.InferenceSession.create(`/maia/maia-${level}.onnx`) };
    }
    const s = await loaded.session;
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', encode(sans), [1, 112, 8, 8]) });
    const policy = s.outputNames.find((n) => n.includes('policy')) ?? s.outputNames[0];
    port.postMessage({ policy: legalPolicy(sans, out[policy].data as Float32Array) });
  } catch (e) {
    loaded = undefined;
    port.postMessage({ error: (e as Error).message });
  }
};
