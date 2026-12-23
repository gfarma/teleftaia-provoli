import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from '../src/game/fight.js';
import { FOES } from '../src/foes.js';
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const idle = { guard: 0, slip: 0, duck: false };
function match(seed, player, foe) {
  const f = new Fight({ rng: rng(seed), foe }), log = []; f.begin(); let t = 0;
  while (f.phase !== 'over' && t < 900) { t += 1 / 60; const me = player(f, t) ?? idle; log.push(...f.update(1 / 60, me)); }
  return { f, log, t };
}
const throwEvery = (gap, power, look) => { let next = 0; return (f, t) => { if (f.phase === 'round' && t > next) { next = t + gap; const L = Math.random() < 0.5; f.punch({ kind: L ? 'jab' : 'cross', side: L ? 'L' : 'R', zone: 'head', power }); } return look?.(f) ?? idle; }; };
const wins = (make, n = 20, foe) => { let w = 0; for (let i = 1; i <= n; i++) if (match(i * 977, make(), foe).f.winner === 'player') w++; return w / n; };

test('όποιος στέκεται άπραγος χάνει', () => { assert.equal(match(5, () => idle).f.winner, 'rival'); });
test('κάθε αγώνας τελειώνει', () => { for (let i = 1; i < 12; i++) assert.equal(match(i, throwEvery(0.9, 0.5)).f.phase, 'over'); });
// Παίκτης που αμύνεται σωστά σε ένα μέρος των γροθιών. Αλλιώς έχει τα γάντια απλά ψηλά, όχι πάντα, και ποτέ όσο χτυπά
const defender = (gap, power, skill) => { let next = 0, seen = null, plan = null, out = -9; const r = rng(gap * 1e5 | 0); return (f, t) => { if (f.phase === 'count') return { guard: 1, tight: 1, slip: 0, duck: false }; if (f.phase === 'round' && t > next) { next = t + gap * (.7 + .6 * r()); out = t; const L = r() < .5, k = r(); f.punch({ kind: k < .7 ? (L ? 'jab' : 'cross') : k < .88 ? 'hook' : 'upper', side: L ? 'L' : 'R', zone: 'head', power }); } const s = f.r.strike; if (s && s !== seen) { seen = s; plan = r() < skill; } const on = s && s.phase !== 'wind' && plan; return { guard: t - out > .5 && r() < .8 ? 1 : 0, tight: 0, slip: on && s.kind !== 'hook' ? 1 : 0, duck: !!on && s.kind === 'hook' }; }; };
for (const foe of FOES) test(`δυσκολία: ${foe.name}`, () => {
  const wild = wins(() => throwEvery(0.35, 0.4), 20, foe), low = wins(() => defender(1.0, .45, .25), 30, foe), mid = wins(() => defender(.9, .55, .55), 30, foe), good = wins(() => defender(.75, .65, .85), 30, foe); console.log(foe.name, 'κοπανάει', wild, 'αρχάριος', low, 'μέτριος', mid, 'καλός', good);
  assert.ok(wild <= .25, `μόνο κοπανάει ${wild}`); assert.ok(mid >= .4, `μέτριος ${mid}`); assert.ok(good >= .8, `καλός ${good}`); assert.ok(good >= mid && mid >= low);
});
test('κλειστά γάντια στην ώρα τους σταματούν τη γροθιά και ανοίγουν τον αντίπαλο', () => { const f = new Fight({ rng: () => 0.6, foe: { style: { cross: 1 } } }); f.begin(); let e; for (let i = 0; i < 900 && !e; i++) e = f.update(1 / 60, { guard: 1, tight: 1, slip: 0, duck: false }).find((q) => q.type === 'hit' && q.by === 'rival'); assert.equal(e.result, 'perfect'); assert.ok(e.dmg < 2); assert.ok(f.r.openT > .4); });
test('το σκύψιμο γλιτώνει το κροσέ, το γέρσιμο όχι', () => {
  for (const [me, want] of [[{ guard: 0, slip: 0, duck: true }, 'miss'], [{ guard: 0, slip: 1, duck: false }, 'clean'], [{ guard: 1, tight: 0, slip: 0, duck: false }, 'blocked'], [{ guard: 1, tight: 1, slip: 0, duck: false }, 'perfect']]) {
    const f = new Fight({ rng: () => 0.6, foe: { style: { hook: 1 } } }); f.begin(); let got;
    for (let i = 0; i < 900 && !got; i++) got = f.update(1 / 60, me).find((e) => e.type === 'hit' && e.by === 'rival' && e.s.kind === 'hook');
    assert.equal(got.result, want);
  }
});
