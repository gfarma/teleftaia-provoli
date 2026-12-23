// Ο χώρος από διάφορα σημεία. node tools/tour.mjs <έξοδος.jpg>
import { writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const b = await open(['--force_high_performance_gpu']), p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('pageerror', (e) => console.log('ERR', e.stack?.slice(0, 600))); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && !/404|GroupMarker/.test(m.text()) && console.log(m.text().slice(0, 700)));
await p.goto(process.env.URL ?? 'http://localhost:5183/'); await p.waitForFunction('window.__game'); await p.evaluate(() => __game.coreReady);
const url = await p.evaluate(() => {
  const g = __game, W = 1000, H = 562, cv = g.renderer.domElement, c = document.createElement('canvas'); window.requestAnimationFrame = () => 0; c.width = W * 2; c.height = H * 3; const x = c.getContext('2d'); let n = 0; const run = (s) => { for (let i = 0; i < s * 60; i++) g.tick(1 / 60); }, shot = (hook) => { g.camHook = hook ? () => { hook(g.cam); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); } : null; g.draw(); x.drawImage(cv, (n % 2) * W, (n / 2 | 0) * H, W, H); n++; };
  run(1); shot(); g.input = 'keys'; g.startFight(); g.fight.quiet = true; run(4.4); shot(); const v = (px, py, pz, lx, ly, lz, f) => (c) => { c.position.set(px, py, pz); c.lookAt(lx, ly, lz); c.fov = f; }; shot(v(1.5, 1.7, 2.6, -5.5, 1.4, -7.5, 48)); shot(v(-1.5, 1.7, 2.6, 6.0, 1.5, -7.5, 48)); shot(v(3.8, 3.4, 5.5, -1, 1.2, -4, 62)); g.camHook = null;
  g.playerPunch({ kind: 'cross', side: 'R', zone: 'head', power: 1 }); g.fight.r.openT = 1; run(1.3); g.replay.play(); for (let i = 0; i < 70; i++) g.tick(1 / 60); shot(); return c.toDataURL('image/jpeg', .88);
});
writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); Promise.race([b.close(), new Promise((r) => setTimeout(r, 2000))]).then(() => process.exit(0));
