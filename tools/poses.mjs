// node tools/poses.mjs <έξοδος.jpg> [strike|idle|react]: φιλμ με τη ροή κάθε κίνησης, από τα μάτια σου και από το πλάι.
import { writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const b = await open(['--force_high_performance_gpu']), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.goto('http://localhost:5183/tools/pose.html'); await p.waitForFunction('window.T', { timeout: 20000 });
const url = await p.evaluate((what) => {
  const { boxer: B, r, shot, lib } = T, w = 190, h = 270, cols = 12, dt = 1 / 60, rows = [], go = (n) => { for (let i = 0; i < n; i++) B.update(dt); };
  const film = (name, first, gap) => rows.push({ name, first, gap });
  if (what === 'strike') for (const [k, s, z] of [['jab', 'L', 'head'], ['cross', 'R', 'head'], ['hook', 'L', 'head'], ['hook', 'R', 'head'], ['upper', 'R', 'head'], ['upper', 'L', 'head'], ['cross', 'R', 'body']]) film(`${k} ${s} ${z}`, () => { const a = B.throw(k, s, z); a.aim = { x: 0, y: 1.52, z: 1.02 }; }, 5);
  if (what === 'idle') for (let i = 0; i < 4; i++) film('στάση ' + i, () => B.motion.idle(0), 12);
  if (what === 'react') { const H = (kind, x, zone = 'head') => () => B.hit({ kind, zone, x, power: .9 }); film('ευθεία', H('cross', 1), 4); film('κροσέ', H('hook', -1), 4); film('άπερκατ', H('upper', 1), 4); film('σώμα', H('cross', 1, 'body'), 4); film('σκύψιμο', () => { B.s.duck.to = 1; }, 4); film('γέρσιμο', () => { B.s.lean.to = 1; }, 4); film('μαζεύεται', () => { B.s.cover.to = 1; }, 4); film('παραπατά', () => B.stagger(), 8); film('πέφτει', () => B.fall(), 7); film('σηκώνεται', () => { B.fall(); go(110); B.rise(); }, 21); }
  const c = document.createElement('canvas'); c.width = w * cols; c.height = h * 2 * rows.length; const g = c.getContext('2d'); g.font = '18px Arial'; g.fillStyle = '#ff0';
  rows.forEach((o, y) => { B.strike = null; for (const k in B.s) { B.s[k].to = B.s[k].x = B.s[k].v = 0; } B.motion.p.fill(0); B.motion.idle(0); go(50); o.first(); for (let i = 0; i < cols; i++) { shot(w, h, 0, 1.45, 2.5, .98, 44); g.drawImage(r.domElement, i * w, y * h * 2, w, h); shot(w, h, 2.7, 1.2, .4, .92, 44); g.drawImage(r.domElement, i * w, y * h * 2 + h, w, h); if (B.strike) g.fillText(B.strike.phase, i * w + 5, y * h * 2 + 40); go(o.gap); } g.fillText(o.name, 5, y * h * 2 + 18); });
  return c.toDataURL('image/jpeg', .85);
}, process.argv[3] ?? 'strike');
writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]).then(() => process.exit(0)); // ο Chrome μερικές φορές αργεί να κλείσει
