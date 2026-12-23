// Από βίντεο σε κινήσεις σώματος, για δοκιμές.
// node tools/extract.mjs <φάκελος βίντεο> <έξοδος> <1|2 άνθρωποι> [id...]   (θέλει npm run dev)
import { writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { open } from './chrome.mjs';
const [dir, out, poses = '2', ...only] = process.argv.slice(2);
const W = 320, H = 180;
const files = readdirSync(dir).filter((f) => f.endsWith('.mp4') && (!only.length || only.includes(f.slice(0, -4))));
const b = await open(), p = await b.newPage();
let body;
await p.setRequestInterception(true);
p.on('request', (r) => r.url().endsWith('/__raw') ? r.respond({ contentType: 'application/octet-stream', body }) : r.continue());
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:5183/tools/extract.html');
await p.waitForFunction('window.run');
for (const f of files) {
  body = execFileSync(ffmpeg, ['-v', 'error', '-i', join(dir, f), '-t', '10', '-vf', `fps=30,scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e9 });
  const r = await p.evaluate((...a) => window.run('/__raw', 30, ...a), +poses, W, H);
  writeFileSync(join(out, f.replace('.mp4', '.json')), JSON.stringify(r));
  console.log(f, r.on, 'frames', r.frames.length, 'found', r.frames.filter((x) => x.p).length, 'ms', r.ms.toFixed(1));
}
await b.close();
