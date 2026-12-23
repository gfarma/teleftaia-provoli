// Παίζει καταγραφές αληθινών πυγμάχων (tools/build_moves.py) και περνά από τη μία στην άλλη χωρίς άλμα.
// Μία στάση είναι 54 αριθμοί: λεκάνη, στροφές κορμού και κεφαλιού, κατευθύνσεις χεριών, θέσεις ποδιών.
export const AT = { hip: 0, qHip: 3, qChest: 7, qHead: 11, L: { clav: 15, up: 18, fore: 21, sh: 24, foot: 39, toe: 42 }, R: { clav: 27, up: 30, fore: 33, sh: 36, foot: 45, toe: 48 }, head: 51 };
const QUATS = [AT.qHip, AT.qChest, AT.qHead], GROUND = [AT.hip, AT.L.foot, AT.R.foot], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };

export class Library {
  constructor(json) {
    const b = atob(json.data), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    this.d = new Int16Array(u.buffer); Object.assign(this, { w: json.width, k: 1 / json.scale, fps: json.fps, clips: json.clips });
    for (const c of this.clips) c.len = (c.n - 1) / this.fps;
  }
  find(f) { return this.clips.filter((c) => Object.entries(f).every(([k, v]) => c[k] === v)); }
  sample(c, t, out) {
    const f = clamp(t * this.fps, 0, c.n - 1.001), i = Math.floor(f), u = f - i, a = (c.at + i) * this.w, b = a + this.w, { d, k } = this;
    for (let j = 0; j < this.w; j++) out[j] = (d[a + j] * (1 - u) + d[b + j] * u) * k;
    for (const q of QUATS) { let dot = 0; for (let j = 0; j < 4; j++) dot += d[a + q + j] * d[b + q + j]; const s = dot < 0 ? -1 : 1; let n = 0; for (let j = 0; j < 4; j++) { out[q + j] = (d[a + q + j] * (1 - u) + s * d[b + q + j] * u) * k; n += out[q + j] ** 2; } n = Math.sqrt(n); for (let j = 0; j < 4; j++) out[q + j] /= n; }
    return out;
  }
}

export class Motion {
  constructor(lib, rng = Math.random) { this.lib = lib; this.rng = rng; this.p = new Float64Array(lib.w); this.raw = new Float64Array(lib.w); this.off = new Float64Array(lib.w); this.vel = new Float64Array(lib.w); this.base = [0, 0]; this.since = 9; this.span = .3; this.last = {}; this.home = [0, 0]; this.still = { L: true, R: true }; this.idle(0); this.update(0); }
  pick(f) { const l = this.lib.find(f), key = JSON.stringify(f), rest = l.length > 1 ? l.filter((c) => c !== this.last[key]) : l; return this.last[key] = rest[this.rng() * rest.length | 0]; }
  idle(span = .34) { const c = this.pick({ type: 'idle' }); this.play(c, 0, span); this.end = c.len - .30; this.mode = 'idle'; }
  // Ξεκινά άλλη καταγραφή. Η διαφορά από τη στάση που είχε σβήνει μέσα σε span δευτερόλεπτα (inertialization).
  play(c, t, span = .22) {
    const { lib, p } = this, next = lib.sample(c, t, new Float64Array(lib.w)); this.base = [p[0] - next[0], p[2] - next[2]]; if (!span) this.base = [0, 0];
    for (const g of GROUND) { next[g] += this.base[0]; next[g + 2] += this.base[1]; }
    for (const q of QUATS) { let dot = 0; for (let j = 0; j < 4; j++) dot += p[q + j] * next[q + j]; if (dot < 0) for (let j = 0; j < 4; j++) p[q + j] *= -1; }
    for (let j = 0; j < lib.w; j++) this.off[j] = span ? p[j] - next[j] : 0;
    this.clip = c; this.t = t; this.since = 0; this.span = span || 1; this.mode = 'clip';
  }
  update(dt, rate = 1) {
    this.low = this.clip.type === 'fall' || (this.clip.type === 'rise' && this.t < 3.0);
    const { lib, raw, p } = this, was = [raw[AT.L.foot], raw[AT.L.foot + 2], raw[AT.R.foot], raw[AT.R.foot + 2]]; this.t += dt * rate; this.since += dt;
    if (this.t >= (this.mode === 'idle' ? this.end : this.clip.len - .08)) { if (this.clip.type === 'fall') this.t = this.clip.len - .08; else this.idle(this.clip.type === 'rise' ? .5 : .34); }
    lib.sample(this.clip, this.t, raw);
    if (dt > 0) for (const [s, i] of [['L', 0], ['R', 2]]) { const g = AT[s].foot, v = Math.hypot(raw[g] - was[i], raw[g + 2] - was[i + 1]) / dt; this.still[s] = raw[g + 1] < .105 && (v < .45 || v > 8); }
    // Επιστροφή στη θέση του μόνο όσο τα πόδια πατούν βήμα, ώστε να μη γλιστρά.
    if (dt > 0 && !this.low) { const v = Math.hypot(raw[AT.L.foot] - was[0], raw[AT.L.foot + 2] - was[1]) / dt + Math.hypot(raw[AT.R.foot] - was[2], raw[AT.R.foot + 2] - was[3]) / dt, k = v > 8 ? 0 : clamp((v - .25) / 1.4) * dt * 2.6; this.base[0] += (this.home[0] - p[0]) * k; this.base[1] += (this.home[1] - p[2]) * k; }
    const w = 1 - smooth(this.since / this.span); for (let j = 0; j < lib.w; j++) p[j] = raw[j] + this.off[j] * w;
    for (const g of GROUND) { p[g] += this.base[0]; p[g + 2] += this.base[1]; }
    for (const q of QUATS) { const n = Math.hypot(p[q], p[q + 1], p[q + 2], p[q + 3]); for (let j = 0; j < 4; j++) p[q + j] /= n; }
    return p;
  }
}
