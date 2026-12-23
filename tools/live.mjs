// Ολόκληρη η διαδρομή με ψεύτικη κάμερα: κουμπί, άδεια, αναγνώριση, πρόβα, αγώνας. node tools/live.mjs <κάμερα.mjpeg> <φάκελος εικόνων> [δευτερόλεπτα]
import { open } from './chrome.mjs';
const [cam, out, secs = 50] = process.argv.slice(2), b = await open([...(process.env.GPU ? ['--force_high_performance_gpu'] : []), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${cam}`]), p = await b.newPage();
await p.setViewport(process.env.PHONE ? { width: 852, height: 393, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1536, height: 816 }); const hosts = new Set();
p.on('request', (r) => r.url().startsWith('http') && hosts.add(new URL(r.url()).host)); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && !/XNNPACK|OpenGL|landmark_proj|inference_feedback/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)));
const t0 = Date.now(); await p.goto(process.env.URL ?? 'http://localhost:5183/'); await p.waitForSelector('#withCam:not(:disabled)', { timeout: 30000 }); console.log('έτοιμο σε', Date.now() - t0, 'ms');
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 7937); }), 'κάμερα πριν το πάτημα:', await p.evaluate(() => __game.tracker.running));
await p.click('#withCam'); let s = '', shots = 0;
for (let i = 0; i < secs * 2; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const q = await p.evaluate(() => { const g = __game, t = g.tracker.stats; return { step: document.body.dataset.screen + ' ' + document.getElementById('stepTitle').textContent, thrown: g.fight?.p.thrown, landed: g.fight?.p.landed, dodged: g.fight?.p.dodged, fps: g.fps | 0, level: g.level, cam: t.fps | 0, ms: +t.ms.toFixed(1), pure: +(t.pure ?? 0).toFixed(1), delay: t.delay && +t.delay.toFixed(1), headTop: +g.moves.headTop.toFixed(2) }; });
  if (process.env.SKIP && /Σκύψε|Γείρε/.test(q.step) && q.step.startsWith('setup')) await p.click('#skip');
  if (q.step !== s || i % 16 === 0) { s = q.step; console.log(((Date.now() - t0) / 1000).toFixed(1), JSON.stringify(q)); if (i % 16 === 0 || shots < 3) await p.screenshot({ path: `${out}/live${shots++}.png` }); }
}
console.log('από την αναγνώριση ως το γάντι, ms:', await p.evaluate(() => { const a = __game.lagLog.sort((x, y) => x - y); return [a.length, a[a.length >> 1]?.toFixed(2), a.at(-1)?.toFixed(2)]; })); console.log('συνδέσεις:', [...hosts].join(', ')); await b.close();
