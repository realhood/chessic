import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // pre-bundling moves onnxruntime-web away from its .wasm file, so leave it as is (dev server only)
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  worker: { format: 'es' },
  build: { target: 'chrome120', rollupOptions: { input: 'sidepanel.html' } },
});
