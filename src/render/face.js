// Το πρόσωπο ζει: ανοιγοκλείνει μάτια, σε κοιτά, σφίγγεται όταν ρίχνει, πονά όταν τρώει, λαχανιάζει όταν κουράζεται.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), NAMES = ['blink', 'squint', 'wide', 'brow', 'worry', 'open', 'part', 'snarl', 'grimace', 'clench', 'puff'];
export class Face {
  constructor(root, eyeMat, skinU) {
    this.meshes = []; root.traverse((o) => { if (o.morphTargetDictionary && 'blink' in o.morphTargetDictionary) this.meshes.push(o); }); this.eye = eyeMat.userData.u; this.skin = skinU;
    this.v = Object.fromEntries(NAMES.map((n) => [n, 0])); this.t = 0; this.nextBlink = 1; this.blinkT = 9; this.pain = 0; this.shock = 0; this.effort = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0 };
  }
  // Χτύπημα: τα μάτια κλείνουν αμέσως, το στόμα τραβιέται, η γκριμάτσα σβήνει αργά.
  hit(power, zone, side, blocked) {
    const k = blocked ? .35 : 1; this.pain = Math.max(this.pain, (.45 + power * .75) * k); this.shock = Math.max(this.shock, k); if (zone === 'body') this.gasp = k;
    if (!blocked) { const u = zone === 'body' ? this.skin.uBody : side === 'L' ? this.skin.uHitR : this.skin.uHitL; u.value = clamp(u.value + .10 + power * .22, 0, .85); }
  }
  // to: πού βρίσκονται τα μάτια σου ως προς τα δικά του. s: { strike, tired, dazed, down }
  update(dt, to, s) {
    this.t += dt; const t = this.t, v = this.v, a = s.strike, w = Object.fromEntries(NAMES.map((n) => [n, 0])), tired = s.tired;
    this.pain *= Math.exp(-dt * 1.9); this.shock *= Math.exp(-dt * 9); this.gasp = (this.gasp ?? 0) * Math.exp(-dt * 2.2);
    const eff = a ? a.phase === 'hit' ? 1 : a.phase === 'wind' ? .45 : .35 : 0; this.effort += (eff - this.effort) * (1 - Math.exp(-dt * 16));
    if (t > this.nextBlink) { this.blinkT = 0; this.nextBlink = t + (Math.random() < .18 ? .28 : 1.6 + Math.random() * 3.4); } this.blinkT += dt; const b = this.blinkT < .06 ? this.blinkT / .06 : 1 - clamp((this.blinkT - .08) / .12);
    const breath = .5 + .5 * Math.sin(t * (2.0 + tired * 2.2)), pain = clamp(this.pain), daze = s.dazed ? 1 : 0;
    w.blink = clamp(Math.max(b, this.shock * 1.15, daze * (.42 + .16 * Math.sin(t * 2.3)), s.down * .55) + tired * .10); w.squint = clamp(.04 + this.effort * .50 + pain * .7); w.wide = clamp((s.surprise ?? 0)); w.brow = clamp(.30 + this.effort * .6 + pain * .35 - daze * .4 - tired * .15); w.worry = clamp(pain * .45 + daze * .7 + tired * .35 - this.effort * .3);
    w.snarl = clamp(this.effort * .45 + pain * .6); w.grimace = clamp(pain * .85 + this.effort * .18); w.clench = clamp(.30 + this.effort * .4 - tired * .5 - pain * .3 - this.gasp) * (a?.phase === 'hit' ? .3 : 1); w.puff = a?.phase === 'hit' ? .7 : clamp((tired - .3) * breath * .5);
    w.part = clamp(tired * .55 + pain * .5 + daze * .5); w.open = clamp((tired - .15) * (.18 + .42 * breath) + pain * .30 + this.gasp * .75 + daze * .28 + s.down * .3 + (a?.phase === 'hit' ? .10 : 0), 0, .85);
    for (const n of NAMES) { const fast = n === 'blink' ? 60 : w[n] > v[n] ? 24 : 7; v[n] += (w[n] - v[n]) * (1 - Math.exp(-dt * fast)); }
    for (const m of this.meshes) for (const n of NAMES) m.morphTargetInfluences[m.morphTargetDictionary[n]] = v[n];
    const g = this.gaze; if (t > g.next) { g.next = t + .35 + Math.random() * 1.5; const r = daze ? .16 : .035; g.tx = (Math.random() - .5) * 2 * r; g.ty = (Math.random() - .5) * r - (Math.random() < .22 && !daze ? .10 : 0); } // μικρά, γρήγορα πηδήματα του βλέμματος, πότε πότε στους ώμους σου
    const q = 1 - Math.exp(-dt * 45); g.x += (clamp(to.x + g.tx, -.42, .42) - g.x) * q; g.y += (clamp(to.y + g.ty, -.30, .30) - g.y) * q; this.eye.uX.value = g.x; this.eye.uY.value = g.y; this.eye.uRedEye.value = tired;
    for (const k of ['uHitL', 'uHitR', 'uBody']) this.skin[k].value *= Math.exp(-dt * .012); this.skin.uRed.value = clamp(tired * .55 + s.time * .25);
  }
}
