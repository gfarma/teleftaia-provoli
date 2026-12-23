// Φτιάχνει τα δεδομένα του test: node tools/sim.mjs [όνομα...]   (θέλει npm run dev)
// Με THUMBS=<φάκελος> ALL=1 βγάζει μόνο εικόνες, για ψεύτικη κάμερα (tools/live.mjs).
import { writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const SETUPS = {
  laptop: { seed: 7, w: 320, h: 180, fov: 43, dist: 1.7, camY: 1.15, lookY: 1.30, fps: 30, light: 1, noise: 10, hit: [.14, .22] },
  far: { seed: 21, w: 320, h: 180, fov: 43, dist: 2.5, camY: 1.0, lookY: 1.1, fps: 30, light: .8, noise: 14, hit: [.14, .24] },
  phone: { seed: 33, w: 180, h: 320, fov: 66, dist: 1.7, camY: .9, lookY: 1.12, fps: 30, light: .9, noise: 12, hit: [.13, .20] },
  eye: { seed: 58, w: 320, h: 180, fov: 43, dist: 1.8, camY: 1.55, lookY: 1.35, fps: 30, light: 1, noise: 10, hit: [.14, .22] },
  unseen1: { seed: 101, w: 320, h: 180, fov: 40, dist: 2.0, camY: 1.35, lookY: 1.3, fps: 30, light: .9, noise: 12, hit: [.13, .24] },
  unseen2: { seed: 202, w: 320, h: 180, fov: 46, dist: 2.2, camY: .85, lookY: 1.1, fps: 30, light: .8, noise: 12, hit: [.13, .24] },
  dim: { seed: 45, w: 320, h: 180, fov: 43, dist: 1.8, camY: 1.15, lookY: 1.30, fps: 24, light: .35, noise: 26, hit: [.16, .26] },
};
const only = process.argv.slice(2), b = await open(), thumb = process.env.THUMBS;
for (const [n, cfg] of Object.entries(SETUPS)) {
  if (only.length && !only.includes(n)) continue;
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:5183/tools/sim.html'); await p.waitForFunction('window.run');
  const t0 = Date.now(), r = await p.evaluate((c) => window.run(c), { ...cfg, thumbs: !!thumb, all: !!process.env.ALL, ...(process.env.ALL && { w: 640, h: 360, max: 30 }) });
  if (thumb) r.thumbs.forEach((u, i) => writeFileSync(`${thumb}/${n}-${String(i).padStart(4, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
  delete r.thumbs; if (process.env.ALL) { writeFileSync(`${thumb}/labels.json`, JSON.stringify(r.labels)); await p.close(); continue; } writeFileSync(`test/data/sim-${n}.json`, JSON.stringify(r));
  console.log(n, 'frames', r.frames.length, 'found', r.frames.filter((f) => f.p).length, 'infer ms', r.ms.toFixed(1), 'took', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  await p.close();
}
await b.close();
