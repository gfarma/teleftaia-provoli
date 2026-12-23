// Από αρθρώσεις σε κινήσεις πυγμαχίας. Καθαρά μαθηματικά, χωρίς κάμερα και οθόνη, για να δοκιμάζεται με γραμμένα δεδομένα.
//
// Σύστημα: μονάδα είναι το πλάτος των ώμων (SW), αρχή το μέσο των ώμων, x θετικό προς το ΑΡΙΣΤΕΡΟ του παίκτη, y προς τα πάνω,
// f = πόσο μπροστά από τον ώμο είναι το χέρι.
import { MOVES as T } from '../tuning.js';
import { look, classify, soft, KINDS, WORLD } from './kind.js';
import NET from './kind-net.js';

const NOSE = 0, S = { L: 11, R: 12 }, E = { L: 13, R: 14 }, W = { L: 15, R: 16 }, IDX = { L: 19, R: 20 }, HIP = [23, 24];
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (dt, tau) => 1 - Math.exp(-dt / tau);

const newHand = () => ({ x: 0, y: 0, f: 0, vx: 0, vy: 0, vf: 0, speed: 0, seen: 0, home: null, hist: [], punch: null, armed: true, last: -9, height: 0 });

export class Moves {
  constructor(aspect = 16 / 9, tune = T) { this.aspect = aspect; this.T = tune; this.sense = 1; this.reset(); } // sense: ευαισθησία, 1.3 πιάνει πιο αργές γροθιές

  reset() {
    this.sw = 0; this.world = 0.36; this.base = null; this.still = 0; this.t = null; this.lostFor = 0;
    this.ready = false; this.hands = { L: newHand(), R: newHand() };
    this.head = { x: 0, y: 0, vx: 0, vy: 0 }; this.slip = 0; this.duck = false; this.guard = 0; this.tracked = false;
    this.headTop = 1.15; // πόσο ψηλά φτάνουν οι γροθιές του στο κεφάλι. Εξαρτάται από το ύψος της κάμερας, οπότε το μαθαίνει.
    this.id = 0; this.body = []; this.net ??= NET; this.learning = false; // στην πρόβα, πριν μάθει πού είναι η κάμερα
  }

  // p: Float32Array 33×7 (x, y, z, ορατότητα, και θέση σε μέτρα). t σε δευτερόλεπτα. Επιστρέφει τα νέα γεγονότα.
  update(p, t) {
    const ev = [], dt = this.t === null ? 1 / 30 : Math.min(0.2, Math.max(0.004, t - this.t)); this.t = t;
    const at = (i) => ({ x: p[i * 7] * this.aspect, y: p[i * 7 + 1], v: p[i * 7 + 3], X: p[i * 7 + 4], Y: p[i * 7 + 5], Z: p[i * 7 + 6] });
    if (p) { const a = at(S.L), b = at(S.R); if (Math.min(a.v, b.v) < this.T.minVis) p = null; }
    if (!p) {
      this.lostFor += dt; if (this.lostFor > 0.5 && this.tracked) { this.tracked = false; ev.push({ type: 'lost' }); }
      return ev;
    }
    if (this.lostFor > 0.5) for (const s of 'LR') Object.assign(this.hands[s], newHand());
    this.lostFor = 0; if (!this.tracked) { this.tracked = true; ev.push({ type: 'found' }); }

    const L = at(S.L), R = at(S.R), nose = at(NOSE);
    // Το πλάτος των ώμων μικραίνει όταν στρίβεις. Κρατά το μεγάλο και πέφτει αργά, ώστε η μονάδα να μένει σταθερή.
    const raw = Math.hypot(L.x - R.x, L.y - R.y), torso = Math.hypot((L.x + R.x) / 2 - (at(HIP[0]).x + at(HIP[1]).x) / 2, (L.y + R.y) / 2 - (at(HIP[0]).y + at(HIP[1]).y) / 2);
    const w = Math.max(raw, Math.min(at(HIP[0]).v, at(HIP[1]).v) > 0.6 ? torso * 0.55 : 0);
    this.sw = this.sw ? mix(this.sw, w, smooth(dt, w > this.sw ? 0.35 : 2.5)) : w;
    const sw = this.sw, c = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 };

    // Κεφάλι σε σχέση με τη συνηθισμένη του θέση. Η αργή προσαρμογή δέχεται ότι μετακινήθηκες.
    if (!this.base) this.base = { x: nose.x, y: nose.y, cx: c.x, cy: c.y };
    const hx = (nose.x - this.base.x) / sw, hy = -(nose.y - this.base.y) / sw, k = 0.75;
    this.head.vx = mix(this.head.vx, (hx - this.head.x) / dt, 0.5); this.head.vy = mix(this.head.vy, (hy - this.head.y) / dt, 0.5);
    this.head.x = mix(this.head.x, hx, k); this.head.y = mix(this.head.y, hy, k);
    this.headFast = Math.max(Math.abs(this.head.vx), (this.headFast ?? 0) - dt * 25);
    if (!this.ready) {
      this.still = Math.abs(this.head.vx) + Math.abs(this.head.vy) < 1.2 ? this.still + dt : 0;
      for (const [q, v] of [['x', nose.x], ['y', nose.y]]) this.base[q] = mix(this.base[q], v, smooth(dt, 0.25));
      if (this.still > this.T.calibrate) { this.ready = true; ev.push({ type: 'ready' }); }
    } else {
      const away = Math.abs(this.head.x) > 0.25 || Math.abs(this.head.y) > 0.25, tau = away ? 9 : 2.5;
      for (const [q, v] of [['x', nose.x], ['y', nose.y]]) this.base[q] = mix(this.base[q], v, smooth(dt, tau));
    }

    this.body.push({ t, x: this.head.x, y: this.head.y, turn: (R.Z - L.Z) / WORLD }); while (this.body[0].t < t - .5) this.body.shift(); // κεφάλι και στρίψιμο των ώμων
    for (const s of 'LR') this.#measure(s, at, c, sw, dt, t);
    for (const s of 'LR') this.#judge(s, dt, t, ev);

    // Άμυνα
    const H = this.hands, g = this.T.guard;
    const up = (h) => h.seen < 0.3 && h.y > -g.below + 0.55 && Math.abs(h.x) < g.wide && !(h.punch && this.t - h.punch.t < 0.25);
    this.guard = Math.min(1, Math.max(0, this.guard + ((up(H.L) && up(H.R)) || (up(H.L) && H.R.punch) || (up(H.R) && H.L.punch) ? dt : -dt) / g.on));
    // Κλειστά γάντια: και οι δύο καρποί δίπλα στο πρόσωπο
    const face = { x: (nose.x - c.x) / sw, y: (c.y - nose.y) / sw }, gap = (s) => Math.hypot(H[s].x * (s === 'L' ? 1 : -1) - face.x, (H[s].y - face.y) * 0.9); this.gap = H.L.seen < 0.3 && H.R.seen < 0.3 ? Math.max(gap('L'), gap('R')) : 9; this.tight = this.gap < (this.tightAt ?? g.tight) && !H.L.punch && !H.R.punch ? 1 : 0;
    if (this.ready) {
      const { on, off } = this.T.slip, x = this.head.x + this.head.vx * this.T.lead;
      const slip = this.slip ? (Math.abs(this.head.x) > off && Math.sign(this.head.x) === this.slip ? this.slip : 0) : Math.abs(x) > on ? Math.sign(x) : 0;
      if (slip !== this.slip) { this.slip = slip; ev.push({ type: 'slip', side: slip > 0 ? 'L' : slip < 0 ? 'R' : null, t }); }
      const y = this.head.y + this.head.vy * this.T.lead, d = this.duck ? this.head.y < -this.T.duck.off : y < -this.T.duck.on;
      if (d !== this.duck) { this.duck = d; ev.push({ type: 'duck', on: d, t }); }
    }
    return ev;
  }

  #measure(s, at, c, sw, dt, t) {
    const h = this.hands[s], w = at(W[s]), e = at(E[s]), sh = at(S[s]), m = s === 'L' ? 1 : -1;
    h.fresh = w.v >= this.T.minVis;
    if (!h.fresh) { h.seen += dt; if (h.seen > 0.35) { h.home = null; h.punch = null; } return; }
    // Το χέρι μετριέται από τους ώμους, αλλά αν ο κορμός τινάζεται η γρήγορη κίνηση δεν πρέπει να μετρήσει για γροθιά.
    const x = (w.x - c.x) / sw * m, y = (c.y - w.y) / sw, f = (sh.Z - w.Z) / this.world; // x θετικό = προς τα έξω
    const el = (c.y - e.y) / sw;
    if (!h.home) { Object.assign(h, { x, y, f, vx: 0, vy: 0, vf: 0, home: { x, y, f }, hist: [], seen: 0 }); }
    h.seen = 0;
    const px = h.x, py = h.y, pf = h.f, k = this.T.smoothing;
    h.x = x; h.y = y; h.f = mix(h.f, f, k);
    h.vx = (x - px) / dt; h.vy = (y - py) / dt; h.vf = (h.f - pf) / dt; h.elbow = el; h.ex = mix(h.ex ?? (e.x - c.x) / sw * m, (e.x - c.x) / sw * m, .5); h.ey = mix(h.ey ?? el, el, .5);
    h.speed = Math.hypot(h.vx, h.vy, h.vf * 0.6);
    const w3 = [(w.X - sh.X) * m, sh.Y - w.Y, sh.Z - w.Z].map((v) => v / WORLD), e3 = [(e.X - sh.X) * m, sh.Y - e.Y, sh.Z - e.Z].map((v) => v / WORLD); // καρπός και αγκώνας από τον ώμο: έξω, πάνω, μπροστά
    h.hist.push({ t, x, y, f: h.f, el, ex: (e.x - c.x) / sw * m, ey: el, w0: w3[0], w1: w3[1], w2: w3[2], e0: e3[0], e1: e3[1], e2: e3[2] }); while (h.hist[0].t < t - 0.45) h.hist.shift();
  }

  // Κάθε καρέ ρωτά το δίκτυο για κάθε χέρι: ρίχνει τώρα γροθιά, και ποια;
  #judge(s, dt, t, ev) {
    const P = this.T.punch, h = this.hands[s], o = this.hands[s === 'L' ? 'R' : 'L']; if (!h.fresh) return;
    if (h.speed < P.settle) { const q = smooth(dt, 0.12); for (const a of ['x', 'y', 'f']) h.home[a] = mix(h.home[a], h[a], q); }
    if (h.hist.length < 4 || t - h.hist[0].t < 0.12) return;
    const r = classify(look(h, o, this.body, s), this.net), p = soft(r.logits), now = 1 - p[3], hit = P.calm * (h.hit ?? 0) + (1 - P.calm) * now; h.hit = hit; h.p = p; h.seenAs = r; // ένα μόνο σίγουρο καρέ δεν αρκεί
    if (h.punch) { this.#follow(s, h, t, ev); if (t - h.punch.t > P.decide) h.punch = null; }
    if (!h.armed) { if (t - h.last > P.cooldown && (hit < P.rearm || t - h.last > 0.5)) h.armed = true; return; }
    const on = Math.min(0.9, Math.max(0.25, P.on - (this.sense - 1) * 0.55));
    if (!this.ready || hit < on || h.speed < P.speed) return;
    h.armed = false; h.last = t; h.punch = { id: ++this.id, side: s, t, peak: h.speed, top: h.y, home: { ...h.home }, votes: [0, 0, 0], seen: [], kind: null, family: null, zone: 'head', power: 0 };
    this.#follow(s, h, t, ev); ev.push({ type: 'punch', side: s, t, punch: h.punch });
  }

  // Το είδος ξεκαθαρίζει στα επόμενα καρέ, όσο το γάντι ταξιδεύει ήδη στην οθόνη. Τα νεότερα καρέ μετρούν περισσότερο.
  #follow(s, h, t, ev) {
    const u = h.punch, P = this.T.punch; if (t - u.t > P.decide) return; const first = u.kind === null;
    u.peak = Math.max(u.peak, h.speed); u.top = Math.max(u.top, h.y); const w = 1 + (t - u.t) * 14, m = Math.max(...h.seenAs.logits.slice(0, 3)); for (let k = 0; k < 3; k++) u.votes[k] += (h.seenAs.logits[k] - m) * w; u.seen.push(h.seenAs.hidden);
    const f = KINDS[u.votes.indexOf(Math.max(...u.votes))], was = u.kind; u.family = f; u.kind = f === 'straight' ? (s === 'L' ? 'jab' : 'cross') : f;
    const under = this.headTop - u.top; // πόσο πιο χαμηλά από τις γροθιές σου στο κεφάλι
    u.zone = under > P.bodyBelow && (f === 'straight' || (under > P.bodyBelow + 0.4 && this.head.y < -0.15)) ? 'body' : 'head'; // κροσέ και άπερκατ στο σώμα θέλουν και λύγισμα στα γόνατα
    u.power = Math.min(1, Math.max(0.15, (u.peak - P.weak) / (P.strong - P.weak)));
    if (!first && was !== u.kind) ev.push({ type: 'kind', side: s, t, punch: u });
  }

  // Μαθαίνει το στυλ σου: στην πρόβα ξέρει τι σου ζήτησε να ρίξεις, και μετακινεί λίγο το τελευταίο στρώμα του δικτύου.
  personalise(samples) { // [{ family, seen: [κρυφά στρώματα] }]
    const base = NET.layers.at(-1), W0 = base.w, n = base.w.length / 4, w = Float32Array.from(W0), b = Float32Array.from(base.b), set = samples.flatMap((s) => s.seen.map((x) => [x, KINDS.indexOf(s.family)])).filter(([x, k]) => x && k >= 0 && k < 3); if (!set.length) return 0;
    for (let it = 0; it < 80; it++) for (const [x, k] of set) { const z = [0, 1, 2].map((c) => { let v = b[c]; for (let i = 0; i < n; i++) v += w[c * n + i] * x[i]; return v; }), p = soft(z); for (let c = 0; c < 3; c++) { const g = (p[c] - (c === k ? 1 : 0)) * 0.02; b[c] -= g; for (let i = 0; i < n; i++) w[c * n + i] -= g * x[i] * 0.3 + (w[c * n + i] - W0[c * n + i]) * 0.004; } }
    this.net = { ...NET, layers: [...NET.layers.slice(0, -1), { w, b }] }; return set.length;
  }

  // Στην πρόβα χτυπάς πρώτα στο κεφάλι. Από εκεί μαθαίνει πού βρίσκεται η κάμερα.
  learnHead(tops) { if (tops.length) this.headTop = Math.max(...tops); }

  // Πού θα είναι το χέρι όταν φανεί στην οθόνη.
  handAt(s, ahead = this.T.lead) { const h = this.hands[s], q = Math.min(ahead, 0.09); return { x: h.x + h.vx * q * 0.6, y: h.y + h.vy * q * 0.6, f: h.f + h.vf * q * 0.5, ex: h.ex ?? 0, ey: h.ey ?? 0, ok: h.seen < 0.35 && !!h.home }; }
}
