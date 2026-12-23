// Μέτρηση πάνω σε γροθιές αληθινών πυγμάχων. node test/real.mjs <αρχείο.json...>
import { readFileSync } from 'node:fs'; import { Moves } from '../src/input/moves.js';
export function load(p) { const d = JSON.parse(readFileSync(p)); if (d.keep) for (const f of d.frames) if (f.p) { const a = new Float32Array(33 * 7); d.keep.forEach((k, i) => a.set(f.p.slice(i * 7, i * 7 + 7), k * 7)); f.p = a; } return d; }
export const opt = { net: null, group: null, tune: undefined };
export function run(d, on = () => {}, sense = 1) {
  const m = new Moves(d.aspect, opt.tune); if (opt.net) m.net = opt.net; const tops = [], first = d.labels.filter((l) => l.zone === 'head' && /jab|cross/.test(l.kind)).slice(0, 6); m.sense = sense; m.learning = true; m.ready = true;
  for (const f of d.frames) { m.update(f.p, f.t / 1000); for (const l of first) if (f.t >= l.full && f.t < l.full + 34) tops.push(m.hands[l.side].y); }
  const top = tops.sort((a, b) => a - b)[Math.floor(tops.length * .7)] ?? 1.15; m.reset(); m.sense = sense; m.learnHead([top]); m.ready = true; // στο παιχνίδι έχει ήδη σταθεί ακίνητος στην πρόβα
  const ev = []; for (const f of d.frames) { const e = m.update(f.p, f.t / 1000); ev.push(...e); on(m, f.t / 1000, e); } return ev;
}
export const truth = (d, side, t) => d.labels.find((l) => l.side === side && t > l.t - 110 && t < l.full + 130), family = (k) => (k === 'jab' || k === 'cross' ? 'straight' : k);
export function score(d) {
  const mine = (l) => opt.group === null || (l.clip !== undefined && (1 + l.clip % 30011) % 5 === opt.group);
  const hits = run(d).filter((e) => e.type === 'punch'), used = new Set(), r = { straight: [0, 0, 0], hook: [0, 0, 0], upper: [0, 0, 0], ψεύτικες: 0, mix: {}, lag: [] };
  for (const e of hits) { const l = truth(d, e.side, e.t * 1000); if (!l || used.has(l)) { if (!d.labels.some((q) => q.side === e.side && e.t * 1000 > q.t - 260 && e.t * 1000 < q.full + 260)) r.ψεύτικες++; else r.διπλές = (r.διπλές ?? 0) + 1; continue; } used.add(l); if (!mine(l)) continue; const a = family(l.kind), b = family(e.punch.kind); r[a][1]++; r[a][2] += a === b; r.lag.push(e.t * 1000 - l.t); if (a !== b) r.mix[a + '→' + b] = (r.mix[a + '→' + b] ?? 0) + 1; }
  for (const l of d.labels) if (l.side && mine(l)) r[family(l.kind)][0]++; r.lag.sort((a, b) => a - b); r.lag = r.lag[r.lag.length >> 1]; return r;
}
if (process.argv[1].endsWith('real.mjs')) { const T = {}, args = process.argv.slice(2); while (args[0]?.startsWith('--')) { const [k, v] = [args.shift(), args.shift()]; if (k === '--net') opt.net = (await import('file:///' + v)).default; if (k === '--group') opt.group = +v; } for (const p of args) { const d = load(p), r = score(d), secs = d.frames.at(-1).t / 1000; for (const k of ['straight', 'hook', 'upper']) { T[k] ??= [0, 0, 0]; r[k].forEach((v, i) => { T[k][i] += v; }); } T.f = (T.f ?? 0) + r.ψεύτικες; T.s = (T.s ?? 0) + secs; for (const k in r.mix) (T.mix ??= {})[k] = (T.mix[k] ?? 0) + r.mix[k]; console.log(p.split('/').at(-1), ...['straight', 'hook', 'upper'].map((k) => `${k} ${r[k][1]}/${r[k][0]} σωστό είδος ${r[k][2]}`), 'ψεύτικες', r.ψεύτικες, 'διπλές', r.διπλές ?? 0, 'καθυστέρηση', r.lag); } console.log('ΣΥΝΟΛΟ', ...['straight', 'hook', 'upper'].map((k) => `${k}: πιάνει ${(100 * T[k][1] / T[k][0]).toFixed(0)}%, σωστό είδος ${(100 * T[k][2] / Math.max(1, T[k][1])).toFixed(0)}%`), 'ψεύτικες', T.f, 'σε', T.s | 0, 'δευτ.', JSON.stringify(T.mix)); }
