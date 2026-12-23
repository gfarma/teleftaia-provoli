// Οι κινήσεις κρίνονται με γραμμένα δεδομένα: ένα 3D σώμα μπροστά σε εικονική κάμερα, περασμένο από την αληθινή αναγνώριση.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, score } from './score.mjs';
import { Moves } from '../src/input/moves.js';

for (const n of ['laptop', 'far', 'phone', 'eye', 'unseen1', 'unseen2']) test(`γροθιές: ${n}`, () => {
  const r = score(load(`sim-${n}`));
  assert.ok(r.found / r.n >= 0.9, `βρήκε ${r.found}/${r.n}: ${r.missed}`);
  assert.ok(r.side / r.found >= 0.98, `σωστό χέρι ${r.side}/${r.found}`);
  assert.ok(r.kind / r.found >= 0.9, `σωστό είδος ${r.kind}/${r.found}: ${r.wrong}`);
  assert.ok(r.extra.length <= 5, `ψεύτικες ${r.extra}`);
  assert.ok(r.medianLag <= 80, `καθυστέρηση ${r.medianLag}`);
  assert.ok(r.defence.filter((d) => d.lag !== null && d.lag < 150).length / r.defence.length >= 0.8, JSON.stringify(r.defence));
});
test('με λίγο φως δεν καταρρέει', () => { const r = score(load('sim-dim')); assert.ok(r.found / r.n >= 0.75, `${r.found}/${r.n}`); });
test('ο έλεγχος μπορεί να αποτύχει: με χέρια ανάποδα πέφτει', () => {
  const d = load('sim-laptop'); for (const f of d.frames) if (f.p) for (const [a, b] of [[15, 16]]) for (let k = 0; k < 7; k++) [f.p[a * 7 + k], f.p[b * 7 + k]] = [f.p[b * 7 + k], f.p[a * 7 + k]];
  const r = score(d); assert.ok(r.side / r.n < 0.5, `${r.side}/${r.n}`);
});
test('χωρίς σώμα δεν βγαίνουν κινήσεις, και το λέει', () => {
  const m = new Moves(); let t = 0; const d = load('sim-laptop'); for (const f of d.frames.slice(0, 60)) m.update(f.p, t = f.t / 1000);
  const ev = []; for (let i = 0; i < 40; i++) ev.push(...m.update(null, t += 1 / 30)); assert.deepEqual(ev.map((e) => e.type), ['lost']);
});
test('όλα τα κείμενα είναι ελληνικά και χωρίς μεγάλη παύλα', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html', 'src/words.js']) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); assert.ok(!/[—–]/.test(s), f);
    if (f.endsWith('html')) { const words = s.replace(/<head>[^]*<\/head>/, '').replace(/<[^>]+>/g, ' ').match(/[A-Za-z]{3,}/g) ?? []; assert.deepEqual(words.filter((w) => !['Shift', 'Windows'].includes(w)), []); }
  }
});
