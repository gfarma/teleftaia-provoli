import { defineConfig } from 'vite';
import { statSync, readdirSync } from 'node:fs';
// Αληθινά μεγέθη για τη μπάρα προόδου, μετρημένα στο build.
const size = (f) => statSync(new URL(`./public/${f}`, import.meta.url)).size;
const core = ['models/dani.glb', 'models/dani-skin.webp', 'models/dani-relief.webp', 'models/glove.glb', 'models/glove-near.glb', 'models/arm.glb', 'moves/boxing.json', 'models/stathis-skin.webp', 'models/stathis-relief.webp', ...readdirSync(new URL('./public/cinema/', import.meta.url)).map((f) => `cinema/${f}`), ...readdirSync(new URL('./public/snd/', import.meta.url)).map((f) => `snd/${f}`)].reduce((a, f) => a + size(f), 0);
const track = size('vendor/vision_wasm_module_internal.wasm') + size('models/pose_landmarker_lite.task');
export default defineConfig({
  base: './',
  define: { __CORE_BYTES__: core, __TRACK_BYTES__: track },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  worker: { format: 'es' },
  server: { port: 5183, strictPort: true, hmr: false },
});
