import test from 'node:test';
import assert from 'node:assert/strict';
import { Fight } from '../src/game/fight.js';
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const idle = { guard: 0, slip: 0, duck: false };
function match(seed, player) {
  const f = new Fight({ rng: rng(seed) }), log = []; f.begin(); let t = 0;
  while (f.phase !== 'over' && t < 900) { t += 1 / 60; const me = player(f, t) ?? idle; log.push(...f.update(1 / 60, me)); }
  return { f, log, t };
}
const throwEvery = (gap, power, look) => { let next = 0; return (f, t) => { if (f.phase === 'round' && t > next) { next = t + gap; const L = Math.random() < 0.5; f.punch({ kind: L ? 'jab' : 'cross', side: L ? 'L' : 'R', zone: 'head', power }); } return look?.(f) ?? idle; }; };
const wins = (make, n = 20) => { let w = 0; for (let i = 1; i <= n; i++) if (match(i * 977, make()).f.winner === 'player') w++; return w / n; };

test('όποιος στέκεται άπραγος χάνει', () => { assert.equal(match(5, () => idle).f.winner, 'rival'); });
test('κάθε αγώνας τελειώνει', () => { for (let i = 1; i < 12; i++) assert.equal(match(i, throwEvery(0.9, 0.5)).f.phase, 'over'); });
test('όποιος χτυπά και αμύνεται κερδίζει συχνά, όποιος μόνο χτυπά δύσκολα', () => {
  const good = wins(() => throwEvery(0.7, 0.6, (f) => ({ guard: 1, slip: f.r.strike?.phase === 'hit' && f.r.strike.kind !== 'hook' && f.rng() < 0.6 ? 1 : 0, duck: false })));
  const wild = wins(() => throwEvery(0.35, 0.4));
  assert.ok(good >= 0.7, `καλός παίκτης ${good}`); assert.ok(wild <= 0.6, `μόνο χτυπά ${wild}`); assert.ok(good > wild);
});
test('το σκύψιμο γλιτώνει το κροσέ, το γέρσιμο όχι', () => {
  for (const [me, want] of [[{ guard: 0, slip: 0, duck: true }, 'miss'], [{ guard: 0, slip: 1, duck: false }, 'clean'], [{ guard: 1, slip: 0, duck: false }, 'blocked']]) {
    const f = new Fight({ rng: () => 0.6 }); f.begin(); let got;
    for (let i = 0; i < 900 && !got; i++) got = f.update(1 / 60, me).find((e) => e.type === 'hit' && e.by === 'rival' && e.s.kind === 'hook');
    assert.equal(got.result, want);
  }
});
