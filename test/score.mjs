// Συγκρίνει τι αναγνωρίστηκε με το τι έγινε στ' αλήθεια.
import { readFileSync, readdirSync } from 'node:fs';
import { Moves } from '../src/input/moves.js';
import { MOVES } from '../src/tuning.js';
export const load = (n) => JSON.parse(readFileSync(new URL(`./data/${n}.json`, import.meta.url)));
export const sims = () => readdirSync(new URL('./data/', import.meta.url)).filter((f) => f.startsWith('sim-')).map((f) => f.slice(0, -5));

// Όπως στην πρόβα: οι τρεις πρώτες ευθείες στο κεφάλι δείχνουν πού βρίσκεται η κάμερα.
function rehearse(d, tune) {
  const m = new Moves(d.aspect, tune), tops = [];
  const first = d.labels?.filter((l) => l.zone === 'head' && /jab|cross/.test(l.kind)).slice(0, 3) ?? [];
  for (const f of d.frames) { m.update(f.p, f.t / 1000); for (const l of first) if (f.t >= l.full && f.t < l.full + 34) tops.push(m.hands[l.side].y); }
  return tops;
}
export function play(d, tune = MOVES) {
  const m = new Moves(d.aspect, tune), ev = []; m.learnHead(rehearse(d, tune));
  for (const f of d.frames) ev.push(...m.update(f.p, f.t / 1000));
  return ev;
}
export function score(d, tune) {
  const ev = play(d, tune), hits = ev.filter((e) => e.type === 'punch').map((e) => ({ ...e, t: e.t * 1000 }));
  const truth = d.labels.filter((l) => l.side), r = { n: truth.length, found: 0, side: 0, kind: 0, zone: 0, lag: [], extra: [], missed: [], wrong: [] };
  for (const l of truth) {
    const i = hits.findIndex((h) => h.t > l.t - 70 && h.t < l.full + 110 && !h.used);
    if (i < 0) { r.missed.push(`${l.kind} ${l.side} ${l.zone} @${l.t}`); continue; }
    const h = hits[i]; h.used = true; r.found++; r.lag.push(h.t - l.t);
    const u = h.punch; if (h.side === l.side) r.side++; if (u.kind === l.kind) r.kind++; if (u.zone === l.zone) r.zone++;
    if (h.side !== l.side || u.kind !== l.kind || u.zone !== l.zone) r.wrong.push(`${l.kind} ${l.side} ${l.zone} → ${u.kind} ${h.side} ${u.zone} top ${u.top.toFixed(2)} out ${u.out.toFixed(2)} dip ${u.dip.toFixed(2)}`);
  }
  for (const h of hits) if (!h.used) { const during = d.labels.filter((l) => l.t <= h.t).at(-1); r.extra.push(`${h.punch.kind} ${h.side} @${h.t | 0} (${during?.kind ?? '-'} +${(h.t - (during?.t ?? 0)) | 0})`); }
  r.lag.sort((a, b) => a - b); r.medianLag = r.lag[r.lag.length >> 1];
  r.defence = d.labels.filter((l) => /slip|duck/.test(l.kind)).map((l) => {
    const e = ev.find((e) => (l.kind === 'duck' ? e.type === 'duck' && e.on : e.type === 'slip' && e.side === l.kind[4]) && e.t * 1000 > l.t && e.t * 1000 < l.end);
    return { kind: l.kind, lag: e ? e.t * 1000 - l.t : null };
  });
  return r;
}
if (process.argv[1].endsWith('score.mjs')) for (const n of sims()) {
  const r = score(load(n)); console.log(`\n== ${n}: βρήκε ${r.found}/${r.n}, χέρι ${r.side}, είδος ${r.kind}, στόχος ${r.zone}, ψεύτικες ${r.extra.length}, καθυστέρηση μέση ${r.medianLag} χειρότερη ${r.lag.at(-1)}`);
  console.log(' χαμένες', r.missed.join(' | ')); console.log(' ψεύτικες', r.extra.join(' | ')); console.log(' λάθος', r.wrong.join('\n   ')); console.log(' άμυνα', r.defence.map((x) => `${x.kind}:${x.lag?.toFixed(0)}`).join(' '));
}
