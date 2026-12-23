// Από αρθρώσεις σε κινήσεις πυγμαχίας. Καθαρά μαθηματικά, χωρίς κάμερα και οθόνη, για να δοκιμάζεται με γραμμένα δεδομένα.
//
// Σύστημα: μονάδα είναι το πλάτος των ώμων (SW), αρχή το μέσο των ώμων, x θετικό προς το ΑΡΙΣΤΕΡΟ του παίκτη, y προς τα πάνω,
// f = πόσο μπροστά από τον ώμο είναι το χέρι.
import { MOVES as T } from '../tuning.js';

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
    this.id = 0; this.learning = false; // στην πρόβα, πριν μάθει πού είναι η κάμερα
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

    for (const s of 'LR') this.#measure(s, at, c, sw, dt, t);
    for (const s of 'LR') this.#judge(s, dt, t, ev);

    // Άμυνα
    const H = this.hands, g = this.T.guard;
    const up = (h) => h.seen < 0.3 && h.y > -g.below + 0.55 && Math.abs(h.x) < g.wide && !h.punch;
    this.guard = Math.min(1, Math.max(0, this.guard + ((up(H.L) && up(H.R)) || (up(H.L) && H.R.punch) || (up(H.R) && H.L.punch) ? dt : -dt) / g.on));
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
    h.vx = (x - px) / dt; h.vy = (y - py) / dt; h.vf = (h.f - pf) / dt; h.elbow = el;
    h.speed = Math.hypot(h.vx, h.vy, h.vf * 0.6);
    h.hist.push({ t, x, y, f: h.f, el }); while (h.hist[0].t < t - 0.45) h.hist.shift();
  }

  #judge(s, dt, t, ev) {
    const P = this.T.punch, h = this.hands[s], { x, y } = h; if (!h.fresh) return;
    if (h.punch) this.#follow(s, h, t);
    if (!h.armed) {
      const back = Math.hypot(x - h.home.x, y - h.home.y) < 0.35;
      if (t - h.last > P.cooldown && (h.speed < P.settle || back)) { h.armed = true; h.punch = null; h.home = { x, y, f: h.f }; }
      return;
    }
    if (h.speed < P.settle) { const q = smooth(dt, 0.12); for (const a of ['x', 'y', 'f']) h.home[a] = mix(h.home[a], h[a], q); return; }

    // Πόσο έφυγε μέσα στο παράθυρο, και προς τα πού.
    const from = h.hist.find((o) => o.t >= t - P.window) ?? h.hist[0];
    const dx = x - from.x, dy = y - from.y, df = h.f - from.f, d = Math.hypot(dx, dy, Math.max(0, df) * 0.6);
    // Στο τέντωμα το βάθος γίνεται αναξιόπιστο, οπότε σε πολύ γρήγορη κίνηση αρκεί να μην είναι πίσω.
    const forward = h.f > (h.speed > 16 ? -0.05 : 0.32), inward = dx < 0.12, rising = dy > 0.12, down = dy < -0.18;
    const aimed = x < 0.95 && x > -0.48 && y > -0.55;         // καταλήγει μπροστά στο σώμα, όχι στο πλάι ή στο γόνατο
    const good = forward && aimed && (this.learning || y < this.headTop + 0.75) && inward && (rising || dx < -0.14 || df > 0.25) && !(down && dx > -0.25);
    // Όταν σκύβεις, γέρνεις ή σηκώνεις τα χέρια, κινούνται όλα μαζί. Στη γροθιά ένα χέρι φεύγει μόνο του.
    const o = this.hands[s === 'L' ? 'R' : 'L'], os = Math.hypot(o.vx, o.vy);
    const both = o.vx * h.vx + o.vy * h.vy > 0.6 * os * Math.hypot(h.vx, h.vy) && os > P.together * h.speed && os > 1.5;
    // Στο σταυρωτό στρίβει και το κεφάλι λίγο. Μόνο το αληθινό γέρσιμο, που είναι πολύ πιο γρήγορο, ανεβάζει τον πήχη.
    const need = P.speed + Math.max(0, this.headFast - P.freeHead) * P.taxSide + Math.max(0, Math.abs(this.head.vy) - 1.5) * P.taxDown + (h.home.y < -0.5 ? P.fromLow : 0);
    // Με χαμηλή κάμερα η γροθιά ανεβαίνει ψηλά και γρήγορα στην εικόνα, με κάμερα στα μάτια σχεδόν δεν κουνιέται.
    const rise = dy > Math.abs(dx) * 1.5 ? P.rising * Math.min(1, Math.max(0.38, this.learning ? 0 : this.headTop / 1.5)) : 0;
    if (this.ready && good && !both && d > P.reach / this.sense && h.speed > Math.max(need, rise) / this.sense) {
      h.armed = false; h.last = t;
      h.punch = { id: ++this.id, side: s, t, peak: h.speed, top: y, home: { ...h.home }, out: Math.max(...h.hist.map((o) => o.x)) - h.home.x, dip: h.home.y - Math.min(...h.hist.map((o) => o.y)), low: Math.min(...h.hist.map((o) => o.y)), el: h.elbow, kind: null, zone: 'head', power: 0 };
      this.#follow(s, h, t); ev.push({ type: 'punch', side: s, t, punch: h.punch });
    }
  }

  // Το είδος ξεκαθαρίζει στα επόμενα δύο με τρία καρέ, όσο το γάντι ταξιδεύει ήδη στην οθόνη.
  #follow(s, h, t) {
    const u = h.punch; if (t - u.t > 0.13) return;
    u.peak = Math.max(u.peak, h.speed); u.top = Math.max(u.top, h.y); u.el = Math.max(u.el, h.elbow);
    if (u.dip > 0.38 && u.top - u.low > 0.55 && u.top > u.home.y + 0.1) u.kind = 'upper';
    else if (u.out > 0.30) u.kind = 'hook';
    else u.kind = s === 'L' ? 'jab' : 'cross';
    u.zone = (u.kind === 'upper' ? u.top + 0.25 : u.top) < this.bodyLine ? 'body' : 'head';
    u.power = Math.min(1, Math.max(0.15, (u.peak - this.T.punch.speed) / (this.T.punch.strong - this.T.punch.speed)));
  }

  // Στην πρόβα χτυπάς πρώτα στο κεφάλι. Από εκεί μαθαίνει πού βρίσκεται η κάμερα.
  learnHead(tops) { if (tops.length) this.headTop = Math.max(...tops); }
  get bodyLine() { return this.headTop * 0.77 - this.T.punch.bodyBelow; } // μετρημένο σε τρία ύψη κάμερας

  // Πού θα είναι το χέρι όταν φανεί στην οθόνη.
  handAt(s, ahead = this.T.lead) { const h = this.hands[s], q = Math.min(ahead, 0.09); return { x: h.x + h.vx * q * 0.6, y: h.y + h.vy * q * 0.6, f: h.f + h.vf * q * 0.5, ok: h.seen < 0.35 && !!h.home }; }
}
