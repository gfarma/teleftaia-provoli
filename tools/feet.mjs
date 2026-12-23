// Μετρά αν τα πόδια γλιστρούν ή βυθίζονται, και αν το γάντι φτάνει στον στόχο. node tools/feet.mjs  (θέλει npm run dev)
import { open } from './chrome.mjs';
const b = await open(['--force_high_performance_gpu']), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto('http://localhost:5183/tools/pose.html'); await p.waitForFunction('window.T', { timeout: 20000 });
console.log(await p.evaluate(() => {
  const { boxer: B } = T, dt = 1 / 60, q = (a, k) => +a.sort((x, y) => x - y)[Math.floor(a.length * k)].toFixed(3), out = {};
  const walk = (n, each) => { const v = [], low = []; let was = null, far = 0, jump = 0, h0 = null; for (let i = 0; i < n; i++) { each?.(i); B.update(dt); const f = { L: B.feet.L.clone(), R: B.feet.R.clone() }; for (const s of 'LR') { low.push(f[s].y); if (was && f[s].y < .10 && was[s].y < .10) v.push(Math.hypot(f[s].x - was[s].x, f[s].z - was[s].z) / dt); } was = f; far = Math.max(far, Math.hypot(B.head.x, B.head.z - .1)); if (h0) jump = Math.max(jump, h0.distanceTo(B.head) / dt); h0 = B.head.clone(); } return { 'γλίστρημα μέσο m/s': q(v, .5), '90%': q(v, .9), 'χαμηλότερο πέλμα': q(low, 0), 'ο αστράγαλος σε ηρεμία': .085, 'μακρύτερα από τη θέση του m': +far.toFixed(2), 'πιο γρήγορο κεφάλι m/s': +jump.toFixed(1) }; };
  out['στάση, 60 δευτερόλεπτα'] = walk(3600);
  const miss = []; const K = [['jab', 'L', 'head'], ['cross', 'R', 'head'], ['hook', 'L', 'head'], ['hook', 'R', 'head'], ['upper', 'R', 'head'], ['upper', 'L', 'head'], ['cross', 'R', 'body'], ['jab', 'L', 'body']]; let a = null;
  out['γροθιές, 60 δευτερόλεπτα'] = walk(3600, (i) => { if (a && a.t >= a.T.wind + a.T.hit && !a.seen) { a.seen = 1; miss.push(Math.abs(B.hand[a.side].z - (a.aim.z - .215))); } if (i % 90 === 0) { const k = K[(i / 90) % K.length]; a = B.throw(...k); a.aim = { x: 0, y: 1.52, z: 1.24 }; } });
  out['το γάντι χάνει τον στόχο, m'] = { μέσο: q(miss, .5), χειρότερο: q(miss, .999) }; return out;
})); Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]).then(() => process.exit(0)); // ο Chrome μερικές φορές αργεί να κλείσει
