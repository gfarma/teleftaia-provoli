// Φωτογραφίες από το ίδιο το παιχνίδι. node tools/shots.mjs <φάκελος> [πλάτος ύψος] [σκηνή...]
import { open } from './chrome.mjs';
const [out, w = 1280, h = 720, ...only] = process.argv.slice(2), b = await open(), p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)));
await p.goto(process.env.URL ?? 'http://localhost:5183/'); await p.waitForFunction('window.__game'); await p.evaluate(() => __game.coreReady);
await p.evaluate(() => { window.requestAnimationFrame = () => 0; window.run = (s, f) => { for (let i = 0; i < s * 60; i++) { f?.(i); __game.tick(1 / 60); } }; });
const S = {
  menu: () => run(1),
  guard: () => { const g = __game; g.input = 'keys'; g.startFight(); g.fight.quiet = true; run(4.2); },
  jab: () => { __game.fight.r.wait = 99; __game.playerPunch({ kind: 'jab', side: 'L', zone: 'head', power: .9 }); run(.1); },
  cross: () => { run(.8); __game.playerPunch({ kind: 'cross', side: 'R', zone: 'head', power: .9 }); run(.12); },
  hook: () => { run(.8); __game.playerPunch({ kind: 'hook', side: 'L', zone: 'head', power: .9 }); run(.13); },
  incoming: () => { run(1); const f = __game.fight; f.quiet = false; f.r.combo = ['cross']; f.r.wait = 0; run(.5); },
  hurt: () => { const f = __game.fight; f.p.hp = 34; run(.2); },
  close: () => { const f = __game.fight; f.p.hp = 100; f.quiet = true; f.r.strike = null; run(2); const g = __game, r = g.renderer; g.cam.fov = 20; g.cam.updateProjectionMatrix(); run(.1); },
  count: () => { __game.cam.fov = 50; __game.cam.updateProjectionMatrix(); const f = __game.fight; f.phase = 'countdown'; f.t = 2.5; run(.4); },
};
for (const [n, f] of Object.entries(S)) { await p.evaluate(f); if (only.length && !only.includes(n)) continue; await p.screenshot({ path: `${out}/${n}.png` }); }
console.log('level', await p.evaluate(() => __game.level)); Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]).then(() => process.exit(0));
