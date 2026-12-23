// Φιλμ από τα μάτια του παίκτη. node tools/film.mjs <έξοδος.jpg>
import { writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const b = await open(['--force_high_performance_gpu']), p = await b.newPage(); await p.setViewport({ width: 960, height: 540 }); p.on('pageerror', (e) => console.log('ERR', e.stack?.slice(0, 400))); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 300)));
await p.goto(process.env.URL ?? 'http://localhost:5183/'); await p.waitForFunction('window.__game'); await p.evaluate(() => __game.coreReady);
const url = await p.evaluate(() => {
  const g = __game, W = 320, H = 180, cols = 7, dt = 1 / 60, cv = g.renderer.domElement; window.requestAnimationFrame = () => 0; g.input = 'keys'; g.startFight(); g.fight.quiet = true; const run = (s) => { for (let i = 0; i < Math.round(s * 60); i++) g.tick(dt); }; run(4); g.fight.r.wait = 99;
  const rows = [...[['jab', 'L'], ['cross', 'R'], ['hook', 'L'], ['hook', 'R'], ['upper', 'R'], ['cross', 'R', 'body']].map(([kind, side, zone = 'head']) => [() => g.playerPunch({ kind, side, zone, power: .85 }), .033]), ...['jab', 'cross', 'hook', 'upper'].map((k) => [() => { const f = g.fight; f.quiet = false; f.r.combo = [k]; f.r.wait = 0; g.tick(dt); f.quiet = true; f.r.combo = []; }, .10])];
  const c = document.createElement('canvas'); c.width = W * cols; c.height = H * rows.length; const x = c.getContext('2d'); rows.forEach(([go, gap], y) => { g.fight.p.hp = 100; g.fight.r.hp = 480; g.fight.r.openT = 1; run(1.4); go(); for (let i = 0; i < cols; i++) { g.tick(dt); x.drawImage(cv, i * W, y * H, W, H); run(gap - dt); } }); return c.toDataURL('image/jpeg', .85);
});
writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]).then(() => process.exit(0)); // ο Chrome μερικές φορές αργεί να κλείσει
