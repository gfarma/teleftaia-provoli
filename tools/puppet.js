// Το σώμα του πυγμάχου: σκελετός που κινείται με στόχους χεριών και ποδιών, όχι με έτοιμα animation.
// Χώρος: κοιτά προς +Z, το αριστερό του χέρι είναι στο +X, τα πόδια στο y = 0.
import * as THREE from 'three';
import { STRIKES } from '../src/tuning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const out3 = (t) => 1 - (1 - clamp(t)) ** 3;

export class Spring { // μία τιμή που γυρίζει στο μηδέν ή ακολουθεί στόχο, με βάρος
  constructor(freq = 3, damp = 0.5) { this.k = (freq * 2 * Math.PI) ** 2; this.c = 2 * damp * freq * 2 * Math.PI; this.x = 0; this.v = 0; this.to = 0; }
  step(dt) {
    for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

const GUARD = { L: V(0.165, 1.255, 0.38), R: V(-0.15, 1.285, 0.25) };
const YAW = -0.48; // αριστερός ώμος μπροστά
const FEET = { L: V(0.13, 0.085, 0.20), R: V(-0.17, 0.085, -0.20) };

// Κάθε γροθιά: τράβηγμα (w), στόχος (t), σημείο καμπής (m), και τι κάνει ο κορμός.
export const SHAPES = {
  jab:   { w: V(0.02, -0.03, -0.09), t: V(0.0, 1.53, 1.05), m: V(0.06, 1.47, 0.7), yaw: -0.32, windYaw: 0.10, pitch: 0.05, step: 0.10, elbow: V(0.6, -1, 0), pron: 1 },
  cross: { w: V(-0.06, -0.05, -0.14), t: V(0.0, 1.52, 1.0), m: V(-0.10, 1.46, 0.6), yaw: 1.0, windYaw: -0.22, pitch: 0.12, step: 0.10, elbow: V(0.7, -1, 0), pron: 1 },
  hook:  { w: V(0.20, -0.08, -0.12), t: V(-0.03, 1.52, 0.66), m: V(0.52, 1.50, 0.60), yaw: 0.55, windYaw: -0.38, pitch: 0.04, step: 0.05, elbow: V(1, 0.15, -0.2), pron: 0.6 },
  upper: { w: V(0.05, -0.36, -0.10), t: V(0.0, 1.56, 0.66), m: V(0.03, 1.05, 0.62), yaw: 0.6, windYaw: -0.25, pitch: -0.08, step: 0.05, elbow: V(0.35, -1, 0), pron: -0.7 },
};

const _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V();
function basis(dir, pole, out) { // πλαίσιο με y = dir και z όσο γίνεται προς pole
  _a.copy(dir).normalize(); _b.crossVectors(_a, pole);
  if (_b.lengthSq() < 1e-6) _b.crossVectors(_a, V(0.3, 0.1, 1));
  _b.normalize(); _c.crossVectors(_b, _a);
  return out.setFromRotationMatrix(_m.makeBasis(_b, _a, _c));
}

export class Boxer {
  constructor(gltf, gloveMesh) {
    this.root = new THREE.Group();
    this.model = gltf; this.root.add(gltf);
    this.bones = {}; this.rest = {};
    gltf.traverse((o) => { if (o.isBone) this.bones[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    gltf.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    for (const [n, b] of Object.entries(this.bones)) {
      const m = inv.clone().multiply(b.matrixWorld), p = V(), q = Q(), s = V(); m.decompose(p, q, s);
      this.rest[n] = { p, q, local: b.position.clone() };
    }
    this.base = Q().copy(this.bones.hips.parent.getWorldQuaternion(Q())).invert();
    const R = this.rest, len = (a, b) => R[a].p.distanceTo(R[b].p);
    this.arm = [len('upperarmL', 'forearmL'), len('forearmL', 'handL')];
    this.leg = [len('thighL', 'shinL'), len('shinL', 'footL')];
    this.restBasis = {};
    const rb = (n, child, pole) => { this.restBasis[n] = basis(V().subVectors(R[child].p, R[n].p), pole, Q()).invert(); };
    for (const s of 'LR') {
      rb('upperarm' + s, 'forearm' + s, V(0, 0, -1)); rb('forearm' + s, 'hand' + s, V(0, 0, -1));
      rb('thigh' + s, 'shin' + s, V(0, 0, 1)); rb('shin' + s, 'foot' + s, V(0, 0, 1));
    }
    this.gloves = {};
    for (const s of 'LR') {
      const g = new THREE.Group(), mesh = gloveMesh.clone(); g.add(mesh); if (s === 'R') g.scale.x = -1;
      mesh.castShadow = true; mesh.frustumCulled = false; this.root.add(g); this.gloves[s] = g;
    }
    this.world = {}; this.t = Math.random() * 9;
    this.hand = { L: GUARD.L.clone(), R: GUARD.R.clone() };
    this.strike = null; this.fatigue = 0; this.guardUp = 0; this.low = 0; this.sway = 1;
    const sp = (f, d) => new Spring(f, d);
    // Χτυπήματα που δέχεται: κεφάλι (yaw, pitch, roll), κορμός, και θέση ολόκληρου του σώματος.
    this.s = { hy: sp(2.6, .38), hp: sp(2.8, .38), hr: sp(2.6, .38), ty: sp(2.0, .5), tp: sp(2.2, .5), px: sp(1.4, .8), pz: sp(1.2, .85), lean: sp(2.4, .85), duck: sp(2.4, .85), down: sp(.75, 1), cover: sp(3, .9), knee: sp(2.2, .6), gape: sp(3, .7) };
    this.head = V(0, 1.55, 0.05); this.update(0);
  }

  // kind: jab, cross, hook, upper. side: 'L' ή 'R'. zone: 'head' ή 'body'
  throw(kind, side, zone = 'head', speed = 1, T = STRIKES[kind]) {
    this.strike = { kind, side, zone, t: 0, speed, shape: SHAPES[kind], T, from: this.hand[side].clone(), landed: false };
    return this.strike;
  }
  get busy() { return !!this.strike; }

  // Δέχεται χτύπημα. x: από πού (−1 έως 1, +1 = η αριστερή του πλευρά), power 0..1.
  hit({ kind, zone, x, power, blocked }) {
    const s = this.s, k = (blocked ? 0.25 : 1) * (0.35 + power);
    if (zone === 'body') { s.tp.v += 5.5 * k; s.pz.v -= 1.0 * k; s.knee.v += 2.5 * k; s.hp.v += 3 * k; if (!blocked) s.gape.v += 9 * k; return; }
    if (kind === 'hook') { s.hy.v -= x * 17 * k; s.hr.v -= x * -6 * k; s.ty.v -= x * 4 * k; s.px.v -= x * 0.8 * k; }
    else if (kind === 'upper') { s.hp.v -= 17 * k; s.tp.v -= 3 * k; s.pz.v -= 0.7 * k; }
    else { s.hp.v -= 12 * k; s.hy.v -= x * 6 * k; s.tp.v -= 2.6 * k; s.pz.v -= 1.1 * k; s.hr.v += x * 3 * k; }
    if (!blocked) s.gape.v += 6 * k;
  }

  // Πού βρίσκεται η γροθιά του σε κάθε στιγμή, και πόσο στρίβει το σώμα.
  #attack(dt) {
    const a = this.strike; if (!a) return null;
    a.t += dt * a.speed;
    const { wind, hit, back } = a.T, sh = a.shape, m = a.side === 'L' ? 1 : -1;
    const flip = (a.kind === 'hook' || a.kind === 'upper') ? m : 1; // τα σχήματα τους γράφτηκαν για αριστερό χέρι
    const lead = a.kind === 'jab' ? 1 : a.kind === 'cross' ? 1 : flip;
    const low = a.zone === 'body' ? 1 : 0;
    const g = GUARD[a.side], drawn = V(g.x + sh.w.x * flip, g.y + sh.w.y - low * .1, g.z + sh.w.z);
    const target = V(sh.t.x * flip + (a.aim?.x ?? 0), sh.t.y - low * .36 + (a.aim?.y ?? 0), sh.t.z + (a.aim?.z ?? 0)), mid = V(sh.m.x * flip, sh.m.y - low * .3, sh.m.z);
    const yawHit = a.kind === 'hook' || a.kind === 'upper' ? -sh.yaw * m : sh.yaw, yawWind = a.kind === 'hook' || a.kind === 'upper' ? -sh.windYaw * m : sh.windYaw;
    let p, w = 0, h = 0;
    if (a.t < wind) { w = ease(a.t / wind); p = a.from.clone().lerp(drawn, w); }
    else if (a.t < wind + hit) {
      const u = out3((a.t - wind) / hit); h = u; w = 1 - u;
      p = drawn.clone().multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(target, u * u);
    } else {
      const u = ease((a.t - wind - hit) / back); h = 1 - u;
      p = target.clone().lerp(g, u); p.y -= Math.sin(u * Math.PI) * .05;
      if (u >= 1) { this.strike = null; }
    }
    a.phase = a.t < wind ? 'wind' : a.t < wind + hit ? 'hit' : 'back';
    return { side: a.side, p, yaw: yawWind * w + yawHit * h, pitch: sh.pitch * h, step: sh.step * h - .03 * w, elbow: sh.elbow, pron: sh.pron, amt: Math.max(w * .5, h), drop: low * .16 * Math.max(w, h), lead };
  }

  update(dt) {
    this.t += dt;
    const s = this.s, t = this.t, f = this.fatigue; for (const k in s) s[k].step(dt);
    const A = this.#attack(dt), B = this.bones, R = this.rest, W = this.world;
    const br = Math.sin(t * (2.1 + f * 1.6)), live = this.sway * (1 - s.down.x);
    const bob = Math.sin(t * 4.6) * .011 * live * (1 - f * .4), swayX = Math.sin(t * 1.25) * .035 * live + Math.sin(t * .53 + 1) * .02 * live, swayZ = Math.sin(t * .9 + 2) * .03 * live;
    const down = s.down.x, lean = s.lean.x, duck = s.duck.x;
    const pel = V(swayX + lean * .16 + s.px.x, .94 - .075 - f * .02 + bob - duck * .22 - Math.max(0, s.knee.x) * .1 - (A?.drop ?? 0) - down * .50, .0 + swayZ + s.pz.x + (A?.step ?? 0) - duck * .04 - down * .05);
    const e = new THREE.Euler();
    const yaw = YAW + (A?.yaw ?? 0) + s.ty.x, pitch = .10 + f * .10 + (A?.pitch ?? 0) + s.tp.x + duck * .42 + down * .75, roll = -lean * .40 + Math.sin(t * 1.25) * -.02;
    const qH = Q().setFromEuler(e.set(pitch * .25, YAW * .8 + (A?.yaw ?? 0) * .55 + s.ty.x * .4, roll * .3, 'YXZ'));
    const qS = Q().setFromEuler(e.set(pitch * .6 + br * .006, YAW * .9 + (A?.yaw ?? 0) * .8 + s.ty.x * .7, roll * .65, 'YXZ'));
    const qC = Q().setFromEuler(e.set(pitch + br * (.014 + f * .02), yaw, roll, 'YXZ'));
    const look = -.02 + swayX * -.4;
    const qHead = Q().setFromEuler(e.set(.13 + s.hp.x + f * .10 + down * .5 - duck * .12, look + s.hy.x + (A?.yaw ?? 0) * .08, s.hr.x + roll * .5, 'YXZ'));
    const qN = Q().slerpQuaternions(qC, qHead, .5);

    const P = {}; // θέσεις αρθρώσεων
    const place = (n, q, parent) => {
      const r = R[n]; W[n] = q.clone().multiply(r.q);
      if (!parent) P[n] = pel.clone();
      else P[n] = P[parent].clone().add(V().subVectors(r.p, R[parent].p).applyQuaternion(W[parent].clone().multiply(Q().copy(R[parent].q).invert())));
    };
    place('hips', qH); place('spine', qS, 'hips'); place('chest', qC, 'spine'); place('neck', qN, 'chest'); place('head', qHead, 'neck');
    this.head.copy(P.head).add(V(0, .07, .06).applyQuaternion(qHead));
    const hx = this.head.x, hy = this.head.y - 1.50, hz = this.head.z - .10;

    for (const side of 'LR') {
      const m = side === 'L' ? 1 : -1, g = GUARD[side], c = Math.max(this.guardUp, s.cover.x);
      const tgt = V(g.x + hx * .85, g.y + hy * .8 - f * .13 - this.low * .2 + Math.sin(t * 2.3 + m) * .010 + Math.sin(t * 4.6) * .008, g.z + hz * .8 + Math.sin(t * 1.7 + m) * .014);
      tgt.lerp(V(m * .068 + hx, 1.44 + hy, .235 + hz), clamp(c)); tgt.y -= down * .5;
      let el = V(m * .55, -1, -.25), pron = .15, amt = 0;
      if (A && A.side === side) { tgt.lerp(A.p, 1); el.lerp(V(A.elbow.x * m, A.elbow.y, A.elbow.z), A.amt); pron = pron + (A.pron - pron) * A.amt; amt = A.amt; }
      if (this.free?.[side]) { tgt.lerp(this.free[side], this.free.w); }
      this.hand[side].copy(tgt);
      // Ώμος: η κλείδα πάει λίγο προς τα εκεί που απλώνεται το χέρι.
      const cl = 'clavicle' + side; place(cl, qC, 'chest');
      const sh0 = P[cl].clone().add(V().subVectors(R['upperarm' + side].p, R[cl].p).applyQuaternion(qC));
      const reach = clamp((sh0.distanceTo(tgt) - .34) / .2);
      const fwd = V().subVectors(tgt, sh0).normalize();
      const from = V().subVectors(sh0, P[cl]).normalize(), qc = Q().setFromUnitVectors(from, from.clone().lerp(fwd, reach * .42).normalize());
      place(cl, qc.multiply(qC), 'chest');
      const S = P[cl].clone().add(V().subVectors(R['upperarm' + side].p, R[cl].p).applyQuaternion(W[cl].clone().multiply(Q().copy(R[cl].q).invert())));
      // Το χέρι φτάνει στο κέντρο του γαντιού, άρα ο καρπός μένει πίσω.
      const dirG = V().subVectors(tgt, S).normalize(), wrist = tgt.clone().addScaledVector(dirG, -.10 * amt);
      const [E, Wr] = twoBone(S, wrist, this.arm[0], this.arm[1], el);
      const bend = V().addVectors(S, Wr).multiplyScalar(-.5).add(E);
      if (bend.lengthSq() < 1e-6) bend.copy(el);
      this.#aim('upperarm' + side, V().subVectors(E, S), bend); this.#aim('forearm' + side, V().subVectors(Wr, E), bend);
      W['hand' + side] = W['forearm' + side].clone().multiply(Q().copy(R['forearm' + side].q).invert()).multiply(R['hand' + side].q);
      const G = this.gloves[side], dir = V().subVectors(Wr, E).normalize();
      const back = V(m, 0, .15).multiplyScalar(1 - Math.abs(pron)).add(V(0, 1, 0).multiplyScalar(pron)); // ράχη του χεριού
      const x = V().crossVectors(back, dir.clone().negate()).normalize(), y = V().crossVectors(dir.clone().negate(), x);
      G.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, dir.clone().negate())); G.position.copy(Wr).addScaledVector(dir, .012);
      P['hand' + side] = Wr;

      const th = 'thigh' + side, hip = P.hips.clone().add(V().subVectors(R[th].p, R.hips.p).applyQuaternion(qH));
      const fo = FEET[side].clone(); fo.x += s.px.x * .8; fo.z += s.pz.x * .85 + (side === 'L' ? (A?.step ?? 0) * 1.1 : 0); fo.z -= down * (side === 'R' ? .22 : 0);
      const heel = side === 'R' ? .045 + Math.max(0, A?.yaw ?? 0) * .05 : .012 + Math.max(0, bob); fo.y += heel;
      const kneeOut = V(m * .28 + (side === 'R' ? -.25 : 0), 0, 1), [K, F] = twoBone(hip, fo, this.leg[0], this.leg[1], kneeOut);
      const kb = V().addVectors(hip, F).multiplyScalar(-.5).add(K);
      this.#aim(th, V().subVectors(K, hip), kb); this.#aim('shin' + side, V().subVectors(F, K), kb);
      const fy = Q().setFromEuler(e.set(heel * 3.4, side === 'R' ? -.75 : -.25, 0, 'YXZ'));
      W['foot' + side] = fy.multiply(R['foot' + side].q);
    }
    B.hips.position.copy(pel).applyQuaternion(this.base);
    for (const n in B) {
      if (!W[n]) continue;
      const par = B[n].parent, pw = par.isBone ? W[par.name] : Q().copy(this.base).invert();
      B[n].quaternion.copy(pw).invert().multiply(W[n]);
    }
  }
  #aim(n, dir, pole) { this.world[n] = basis(dir, pole, Q()).multiply(this.restBasis[n]).multiply(this.rest[n].q); }
}

export function twoBone(a, t, l1, l2, pole) {
  const d = V().subVectors(t, a), D = clamp(d.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .995); d.normalize();
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return [a.clone().addScaledVector(d, x).addScaledVector(p, h), a.clone().addScaledVector(d, D)];
}
