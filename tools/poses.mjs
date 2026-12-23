// node tools/poses.mjs <έξοδος.png>: φύλλο με όλες τις στάσεις, από μπροστά και στο πλάι.
import { writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const b = await open(), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.goto('http://localhost:5183/tools/pose.html'); await p.waitForFunction('window.T', { timeout: 20000 });
const url = await p.evaluate(() => {
  const { boxer: B, r, shot } = T, w = 260, h = 380, sheet = document.createElement('canvas'); const list = [];
  const go = (n, f) => { for (let i = 0; i < n; i++) { B.update(1 / 60); f?.(i); } };
  const strike = (k, s, z = 'head') => () => { B.throw(k, s, z); go(Math.floor((B.strike.T.wind + B.strike.T.hit * .97) * 60)); };
  const poses = { guard: () => go(30), jab: strike('jab', 'L'), cross: strike('cross', 'R'), hookL: strike('hook', 'L'), hookR: strike('hook', 'R'), upR: strike('upper', 'R'), bodyR: strike('cross', 'R', 'body'),
    wind: () => { B.throw('hook', 'L'); go(26); }, slip: () => { B.s.lean.to = 1; go(40); }, duck: () => { B.s.duck.to = 1; go(40); }, cover: () => { B.s.cover.to = 1; go(40); }, hit: () => { B.hit({ kind: 'hook', zone: 'head', x: 1, power: 1 }); go(6); }, down: () => { B.s.down.to = 1; go(90); } };
  const names = Object.keys(poses); sheet.width = w * names.length; sheet.height = h * 2; const c = sheet.getContext('2d'); c.font = '20px Arial'; c.fillStyle = '#fff';
  names.forEach((n, i) => { B.strike = null; for (const k in B.s) { B.s[k].to = B.s[k].x = B.s[k].v = 0; } go(20); poses[n]();
    shot(w, h, 0, 1.25, 3.4, .95, 36); c.drawImage(r.domElement, i * w, 0, w, h); shot(w, h, 2.9, 1.3, 1.9, .95, 36); c.drawImage(r.domElement, i * w, h, w, h); c.fillText(n, i * w + 6, 22); });
  return sheet.toDataURL('image/jpeg', .85);
});
writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
