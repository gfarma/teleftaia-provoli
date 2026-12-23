import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Library, Motion, AT } from '../src/render/motion.js';
const lib = new Library(JSON.parse(readFileSync(new URL('../public/moves/boxing.json', import.meta.url))));
test('κάθε γροθιά του αντιπάλου έχει καταγραφή', () => { for (const [kind, side] of [['jab', 'L'], ['cross', 'R'], ['hook', 'L'], ['hook', 'R'], ['upper', 'L'], ['upper', 'R']]) assert.ok(lib.find({ type: 'strike', kind, side, zone: 'head' }).length, kind + side); });
test('στην επαφή το χέρι είναι μπροστά και τεντωμένο', () => { for (const c of lib.find({ type: 'strike' })) { const p = lib.sample(c, c.contact, new Float64Array(lib.w)), o = AT[c.side]; assert.ok(p[o.sh + 2] + p[o.up + 2] * .26 + p[o.fore + 2] * .27 > .25, `${c.kind} ${c.side} ${c.at}`); } });
test('αλλαγή κίνησης χωρίς άλμα', () => {
  let s = 5; const m = new Motion(lib, () => (s = (s * 16807) % 2147483647) / 2147483647); let worst = 0, was = null;
  for (let i = 0; i < 3000; i++) { if (i % 47 === 0) m.play(m.pick({ type: 'strike' }), .1, .2); else if (i % 47 === 40) m.idle(); const p = m.update(1 / 60); assert.ok(p.every(Number.isFinite)); if (was) worst = Math.max(worst, Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2])); was = Float64Array.from(p); }
  assert.ok(worst < .07, `λεκάνη ${worst} m σε ένα καρέ`);
});
