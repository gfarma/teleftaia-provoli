// Πότε ρίχνεις και τι: ευθεία, κροσέ, άπερκατ, ή τίποτα. Μικρό νευρωνικό δίκτυο που βλέπει τα τελευταία 0,3 δευτερόλεπτα κάθε χεριού.
// Εκπαιδεύτηκε με γροθιές αληθινών πυγμάχων ιδωμένες από πολλές κάμερες (tools/sim-real.mjs, tools/train_kind.py). Το παράθυρο υπολογίζεται μόνο εδώ.
import NET from './kind-net.js';
export const KINDS = ['straight', 'hook', 'upper', 'none'], WORLD = .36, STEPS = 10, GAP = 1 / 30, WIDE = 15;
const NAMES = ['x', 'y', 'ex', 'ey', 'w0', 'w1', 'w2', 'e0', 'e1', 'e2'];

// h, o: τα δύο χέρια από το Moves. body: { x, y, turn } με το ίδιο ιστορικό. x θετικό = προς τα έξω.
export function look(h, o, body, side, out = new Float32Array(STEPS * WIDE)) {
  const H = h.hist, now = H.at(-1).t; let a = H.length - 1, b = o.hist.length - 1, c = body.length - 1; const m = side === 'L' ? 1 : -1, pick = (L, i, t) => { while (i > 0 && L[i].t > t) i--; return i; }, mix = (L, i, t, f) => { const p = L[i], n = L[Math.min(L.length - 1, i + 1)], u = n.t > p.t ? Math.max(0, Math.min(1, (t - p.t) / (n.t - p.t))) : 0; return f(p) * (1 - u) + f(n) * u; };
  for (let k = 0; k < STEPS; k++) { const t = now - k * GAP, at = k * WIDE; a = pick(H, a, t); NAMES.forEach((n, j) => { out[at + j] = mix(H, a, t, (q) => q[n]); }); if (b >= 0) { b = pick(o.hist, b, t); out[at + 10] = mix(o.hist, b, t, (q) => q.x); out[at + 11] = mix(o.hist, b, t, (q) => q.y); } else out[at + 10] = out[at + 11] = 0; c = pick(body, c, t); out[at + 12] = mix(body, c, t, (q) => q.x) * m; out[at + 13] = mix(body, c, t, (q) => q.y); out[at + 14] = mix(body, c, t, (q) => q.turn) * m; }
  return out;
}
export function classify(f, net = NET) {
  let a = new Float32Array(f.length), hidden; for (let i = 0; i < a.length; i++) a[i] = Math.max(-5, Math.min(5, (f[i] - net.mean[i]) / net.std[i]));
  net.layers.forEach(({ w, b }, l) => { const n = b.length, o = new Float32Array(n), last = l === net.layers.length - 1; for (let i = 0; i < n; i++) { let s = b[i]; const r = i * a.length; for (let j = 0; j < a.length; j++) s += w[r + j] * a[j]; o[i] = last ? s : Math.max(0, s); } if (last) hidden = a; a = o; }); return { logits: a, hidden };
}
export const soft = (z) => { const m = Math.max(...z), e = Array.from(z, (v) => Math.exp(v - m)), s = e.reduce((x, y) => x + y); return e.map((v) => v / s); };
