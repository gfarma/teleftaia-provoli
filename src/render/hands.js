// Τα δικά σου χέρια. Ακολουθούν συνεχώς το σώμα σου. Όταν ρίχνεις, το χέρι παίρνει τον δρόμο αληθινής γροθιάς και καταλήγει στον αντίπαλο.
import * as THREE from 'three';
import { twoBone } from './boxer.js';
import { Motion, AT } from './motion.js';
import { realSkin } from './materials.js';
import { Arm } from './arm.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, _m = new THREE.Matrix4();
const GUARD = { L: V(-.165, -.215, -.43), R: V(.175, -.235, -.37) }, UP = .26, FORE = .27; // στον χώρο της κάμερας
const LAUNCH = .17; // τόσο κρατά η εκτόξευση στην καταγραφή. Παίζεται πιο γρήγορα, όσο χρειάζεται για να προλάβει την επαφή.

export class Hands {
  constructor(camera, gloveMesh, gloveMat, armModel, map, relief, library) {
    this.cam = camera; this.h = {}; this.lib = library; this.live = new Motion(library); this.buf = new Float64Array(library.w); this.body = { y: 0, r: 0, z: 0 };
    let skinGeo; armModel.traverse((o) => { if (o.isMesh) skinGeo = o.geometry; }); const skinMat = realSkin(skinGeo, map, relief, { uSweat: { value: .16 }, uRed: { value: 0 }, uHitL: { value: 0 }, uHitR: { value: 0 }, uBody: { value: 0 } }, { color: 0xa29a92, userData: { metres: .44 } });
    for (const s of 'LR') {
      const g = new THREE.Group(), mesh = gloveMesh.clone(), arm = new Arm(armModel, skinMat, s); mesh.material = gloveMat; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); if (s === 'R') g.scale.x = -1; camera.add(g, arm.group);
      this.h[s] = { g, arm, p: GUARD[s].clone(), el: V(), sh: V(), base: null, punch: null, shake: 0, mean: null, turn: .25 };
    }
    this.t = 0;
  }
  // Από τον χώρο της καταγραφής (z μπροστά, x αριστερά) στον χώρο της κάμερας.
  #read(p, s) { const o = AT[s], v = (i, k = 1) => V(-p[i] * k, p[i + 1] * k, -p[i + 2] * k), sh = v(o.sh), el = sh.clone().add(v(o.up, UP)); return { sh, el, wr: el.clone().add(v(o.fore, FORE)) }; }
  // target: σημείο στον κόσμο όπου θα βρει. T: χρόνος ως την επαφή.
  #clip(u) { const own = this.lib.find({ type: 'strike', kind: u.kind, side: u.side, zone: u.zone }).length; return this.live.pick({ type: 'strike', kind: u.kind, side: u.side, zone: own ? u.zone : 'head' }); }
  punch(u, target, T) {
    const h = this.h[u.side], clip = this.#clip(u), end = this.#read(this.lib.sample(clip, clip.contact, this.buf), u.side), start = this.#read(this.lib.sample(clip, clip.contact - LAUNCH * .8, this.buf), u.side);
    h.punch = { u, kind: u.kind, clip, end, T, t: 0, t0: 0, target: target.clone(), d0: h.p.clone().sub(start.wr), e0: h.el.clone().sub(start.el), s0: h.sh.clone().sub(start.sh), bounce: 0 };
  }
  // Η αναγνώριση ξεκαθάρισε το είδος ενώ το χέρι ταξιδεύει: γυρίζει στη σωστή τροχιά από εκεί που βρίσκεται.
  rekind(side, target, T) {
    const h = this.h[side], q = h.punch; if (!q || q.t > q.T || q.kind === q.u.kind) return; const clip = this.#clip(q.u), left = Math.max(.03, T - q.t), u = Math.min(1, q.t / (q.t + left)), now = this.#read(this.lib.sample(clip, clip.contact - LAUNCH * .8 * (1 - u) ** 1.25, this.buf), side), end = this.#read(this.lib.sample(clip, clip.contact, this.buf), side);
    Object.assign(q, { kind: q.u.kind, clip, end, T: q.t + left, t0: q.t, target: target.clone(), d0: h.p.clone().sub(now.wr), e0: h.el.clone().sub(now.el), s0: h.sh.clone().sub(now.sh) });
  }
  impact(side, blocked) { const q = this.h[side].punch; if (q) q.bounce = blocked ? 1 : .3; }
  visible(v) { for (const s of 'LR') { this.h[s].g.visible = v; this.h[s].arm.group.visible = v; } }
  knock(k) { for (const s of 'LR') this.h[s].shake = k; }

  // track: { L: {x, y, f, ok}, R } από την κάμερα, ή null. guard 0..1 και breath 0..1
  update(dt, track, guard, breath) {
    this.t += dt; const t = this.t, P = this.live.update(dt * (track ? .5 : .85)), k = 1 - Math.exp(-dt * 22); let by = 0, br = 0, bz = 0;
    for (const s of 'LR') {
      const h = this.h[s], m = s === 'L' ? -1 : 1, z = track?.[s], want = GUARD[s].clone(), idle = this.#read(P, s);
      h.mean ??= idle.wr.clone(); h.mean.lerp(idle.wr, 1 - Math.exp(-dt / 1.5)); const sway = idle.wr.clone().sub(h.mean); // μόνο η μικρή, αληθινή κίνηση γύρω από τη στάση
      want.addScaledVector(sway, track ? .12 : .32 * (1 - guard * .7)); want.y -= (1 - breath) * .04;
      if (z?.ok) { // η «φυσική» θέση του χεριού σου μαθαίνεται, ώστε να μη μετρά πού είναι η κάμερα
        if (!h.base) h.base = { x: z.x, y: z.y, f: z.f, ex: z.ex, ey: z.ey }; const near = Math.hypot(z.x - h.base.x, z.y - h.base.y) < .5, q = 1 - Math.exp(-dt / (near ? 2 : 7)); for (const a of ['x', 'y', 'f', 'ex', 'ey']) h.base[a] += (z[a] - h.base[a]) * q;
        want.x += m * clamp((z.x - h.base.x) * .21, -.24, .36); want.y += clamp((z.y - h.base.y) * .18, -.36, .24); want.z -= clamp((z.f - h.base.f) * .24, -.11, .27);
      } else if (!track) want.lerp(V(m * .085, -.085, -.30), guard);
      if (h.shake > .01) { want.x += (Math.random() - .5) * .02 * h.shake; want.z += .11 * h.shake; want.y -= .02 * h.shake; h.shake *= Math.exp(-dt * 8); }
      const sh = V(m * .20, -.27, .06), el = V(m * .27, -.50, -.10).addScaledVector(want.clone().sub(GUARD[s]), .45); if (z?.ok && h.base) { el.x += m * clamp((z.ex - h.base.ex) * .22, -.12, .28); el.y += clamp((z.ey - h.base.ey) * .24, -.12, .34); } let turn = .25; const q = h.punch;
      if (q) {
        const wide = q.kind === 'hook' || q.kind === 'upper'; // αυτές συνεχίζουν πολύ μετά την επαφή, εδώ βρίσκουν σώμα και σταματούν
        q.t += dt; const u = clamp(q.t / q.T), c = q.clip.contact, at = q.t < q.T ? c - LAUNCH * .8 * (1 - u) ** 1.25 : c + (q.t - q.T - .02) * (wide ? .55 : 1.15), r = this.#read(this.lib.sample(q.clip, Math.max(0, at), this.buf), s), gone = 1 - ease(clamp((q.t - q.t0) / (q.T - q.t0)) * 1.05), over = clamp((q.t - q.T - .02) / .30), hold = q.t < q.T ? ease(clamp((q.t - q.t0 * .5) / (q.T - q.t0 * .5))) : 1 - ease(over * 1.15);
        const aim = this.cam.worldToLocal(q.target.clone()), fix = aim.addScaledVector(aim.clone().normalize(), -.15).sub(q.end.wr); // όσο λείπει ώστε η αληθινή τροχιά να καταλήξει πάνω του
        r.wr.addScaledVector(q.d0, gone).addScaledVector(fix, hold); r.el.addScaledVector(q.e0, gone).addScaledVector(fix, hold * .55); r.sh.addScaledVector(q.s0, gone).addScaledVector(fix, hold * .22);
        if (q.t > q.T) r.wr.z += q.bounce * .09 * Math.sin(clamp((q.t - q.T) / .12) * Math.PI);
        const w = wide ? ease((over - .08) / .80) : ease((over - .35) / .65); h.p.copy(r.wr).lerp(want, w); h.el.copy(r.el).lerp(el, w); h.sh.copy(r.sh).lerp(sh, w); turn = q.kind === 'upper' ? .25 - 1.05 * hold : q.kind === 'hook' ? .25 + .35 * hold : .25 + .72 * hold;
        const g = hold * (.5 + .5 * q.u.power); by += -m * (q.kind === 'jab' ? -.018 : .035) * g; br += m * (q.kind === 'upper' ? -.022 : .014) * g; bz += (q.kind === 'jab' ? .035 : .06) * g; if (over >= 1) h.punch = null;
      } else { const f = 1 - Math.exp(-dt * (track ? 38 : 15)); h.p.lerp(want, f); h.el.lerp(el, f); h.sh.lerp(sh, f); }
      h.sh.z = Math.max(h.sh.z, .07); h.sh.y = Math.min(h.sh.y, -.20); // ο ώμος μένει πίσω από τα μάτια σου
      const D = h.p.distanceTo(h.sh), L = Math.max(1, D / ((UP + FORE) * .985)), pole = h.el.clone().sub(h.sh.clone().add(h.p).multiplyScalar(.5)); if (pole.lengthSq() < 1e-4) pole.set(m * .4, -1, .1);
      const [E, W] = twoBone(h.sh, h.p, UP * L, FORE * L, pole), dir = W.clone().sub(E).normalize(), up = V(m, .1, .35).multiplyScalar(1 - Math.abs(turn)).add(V(0, turn, .15)), zz = dir.clone().negate(), x = V().crossVectors(up, zz).normalize(), y = V().crossVectors(zz, x);
      h.g.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, zz)); h.g.position.copy(W); h.arm.update(h.sh, E, W, y);
    }
    this.body.y += (by - this.body.y) * k; this.body.r += (br - this.body.r) * k; this.body.z += (bz - this.body.z) * k; // όλο το σώμα σου μπαίνει πίσω από τη γροθιά
  }
}
