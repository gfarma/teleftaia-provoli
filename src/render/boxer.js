// Το σώμα του πυγμάχου. Η βάση είναι κινήσεις αληθινού ανθρώπου (motion.js). Από πάνω μπαίνει μόνο ό,τι είναι ζωντανό: στόχος, χτυπήματα, κούραση.
// Χώρος: κοιτά προς +Z, το αριστερό του χέρι είναι στο +X, τα πόδια στο y = 0.
import * as THREE from 'three';
import { STRIKES } from '../tuning.js';
import { Motion, AT } from './motion.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

export class Spring { // μία τιμή που γυρίζει στο μηδέν ή ακολουθεί στόχο, με βάρος
  constructor(freq = 3, damp = 0.5) { this.k = (freq * 2 * Math.PI) ** 2; this.c = 2 * damp * freq * 2 * Math.PI; this.x = 0; this.v = 0; this.to = 0; }
  step(dt) {
    for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

const _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V();
function basis(dir, pole, out) { // πλαίσιο με y = dir και z όσο γίνεται προς pole
  _a.copy(dir).normalize(); _b.crossVectors(_a, pole);
  if (_b.lengthSq() < 1e-6) _b.crossVectors(_a, V(0.3, 0.1, 1));
  _b.normalize(); _c.crossVectors(_b, _a);
  return out.setFromRotationMatrix(_m.makeBasis(_b, _a, _c));
}

export class Boxer {
  constructor(gltf, gloveMesh, library) {
    this.lib = library;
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
    this.world = {}; this.t = 0; this.motion = new Motion(library); this.strike = null; this.fatigue = 0; this.low = 0; this.sway = 1; this.shift = 0; this.feet = { L: V(), R: V() }; this.step = { L: null, R: null };
    this.footRest = {}; for (const s of 'LR') this.footRest[s] = V(0, -.065, .148).normalize();
    this.clavRest = { L: V(1, .1, 0).normalize(), R: V(-1, .1, 0).normalize() };
    const sp = (f, d) => new Spring(f, d);
    // Χτυπήματα που δέχεται. Το κεφάλι φεύγει πρώτο και γρήγορα, ο κορμός ακολουθεί, τα πόδια τελευταία. Χωρίς κούνημα σαν ελατήριο.
    this.s = { hy: sp(2.3, .72), hp: sp(2.4, .72), hr: sp(2.2, .70), ty: sp(1.6, .80), tp: sp(1.7, .80), tr: sp(1.5, .8), px: sp(1.1, .95), pz: sp(1.0, .95), lean: sp(1.9, .85), duck: sp(2.2, .9), down: sp(.8, 1), cover: sp(3.2, .9), knee: sp(1.7, .75), gape: sp(3, .8), drop: sp(1.8, .9) };
    this.ankle = this.rest.footL.p.y - .085; this.headTurn = Q(); this.head = V(0, 1.55, .15); this.hand = { L: V(), R: V() }; this.update(0);
  }

  // kind: jab, cross, hook, upper. T: πόσο κρατά η προειδοποίηση, το χτύπημα και η επιστροφή μέσα στο παιχνίδι.
  throw(kind, side, zone = 'head', speed = 1, T = STRIKES[kind]) {
    const own = this.lib.find({ type: 'strike', kind, side, zone }).length, clip = this.motion.pick({ type: 'strike', kind, side, zone: own ? zone : 'head' }), launch = .20;
    const lead = Math.min(clip.contact, launch + T.wind * 1.15);
    this.motion.play(clip, clip.contact - lead, .20);
    return this.strike = { kind, side, zone, t: 0, speed, T, clip, lead, launch, lowered: !own && zone === 'body', end: T.wind + T.hit + Math.min(clip.len - clip.contact, T.back) };
  }
  get busy() { return !!this.strike; }
  // Αποφεύγει: σκύβει όπως ο άνθρωπος στην καταγραφή.
  evade(x) { this.strike = null; this.motion.play(this.motion.pick({ type: 'evade' }), .30, .16); this.s.lean.v += x * 7; }
  // Πέφτει ανάσκελα και σηκώνεται, με αληθινές κινήσεις. Όσο είναι κάτω, δεν του διορθώνει τίποτα η στάση μάχης.
  fall() { this.strike = null; this.grounded = true; this.motion.play(this.motion.pick({ type: 'fall' }), 0, .20); }
  rise() { this.motion.play(this.motion.pick({ type: 'rise' }), 0, .8); }
  stagger() { this.strike = null; this.motion.play(this.motion.pick({ type: 'daze' }), 0, .28); }
  relax(span = .3) { this.strike = null; this.motion.idle(span); }

  // Δέχεται χτύπημα. x: από πού (−1 έως 1, +1 = η αριστερή του πλευρά), power 0..1.
  hit({ kind, zone, x, power, blocked }) {
    const s = this.s, k = (blocked ? 0.25 : 1) * (0.35 + power);
    if (zone === 'body') { s.tp.v += 6.5 * k; s.drop.v += 2.6 * k; s.pz.v -= 1.0 * k; s.knee.v += 3.4 * k; s.hp.v += 3 * k; if (!blocked) s.gape.v += 9 * k; return; }
    if (kind === 'hook') { s.hy.v -= x * 21 * k; s.hr.v -= x * -6 * k; s.ty.v -= x * 6 * k; s.tr.v += x * 2.2 * k; s.px.v -= x * 0.8 * k; }
    else if (kind === 'upper') { s.hp.v -= 19 * k; s.tp.v -= 4.5 * k; s.pz.v -= 0.7 * k; }
    else { s.hp.v -= 15 * k; s.hy.v -= x * 6 * k; s.tp.v -= 3.6 * k; s.pz.v -= 1.1 * k; s.hr.v += x * 3 * k; }
    if (!blocked) { s.gape.v += 6 * k; s.knee.v += 1.8 * k * power; }
  }

  // Από τον χρόνο του παιχνιδιού στον χρόνο της καταγραφής: το φόρτωμα απλώνεται για να προλαβαίνεις να το δεις, το χτύπημα τρέχει κανονικά.
  #strikeTime(a) {
    const { wind, hit } = a.T, c = a.clip.contact, from = c - a.lead, go = c - a.launch;
    return a.t < wind ? from + (go - from) * (a.t / wind) : a.t < wind + hit ? go + a.launch * ((a.t - wind) / hit) : c + (a.t - wind - hit);
  }

  update(dt) {
    this.t += dt; const s = this.s, t = this.t, f = this.fatigue; for (const k in s) s[k].step(dt); const M = this.motion, B = this.bones, R = this.rest, W = this.world;
    const down = 0, a = this.strike; const g0 = this.floor ?? 0; this.floor = g0 + ((M.low ? 1 : 0) - g0) * (1 - Math.exp(-dt * (M.low ? 14 : 3))); const lie = this.floor, stand = 1 - lie; if (!M.low && lie < .05) this.grounded = false; let aim = 0, step = 0;
    if (a) {
      a.t += dt * a.speed; const { wind, hit, back } = a.T, c = wind + hit; a.phase = a.t < wind ? 'wind' : a.t < c ? 'hit' : 'back'; if (M.clip === a.clip) M.t = this.#strikeTime(a) - dt;
      aim = a.t < c ? ease((a.t - c + .17) / .17) : 1 - ease((a.t - c - .03) / .2); step = a.t < c ? ease(a.t / c * 1.1) : 1 - ease((a.t - c) / (back + .15));
      if (a.t >= a.end && M.clip === a.clip) M.idle(.36); if (a.t >= c + back) this.strike = null;
    }
    const p = M.update(dt, a ? 1 : (1 - f * .22) * (1 - down * .9)), v = (i) => V(p[i], p[i + 1], p[i + 2]), q4 = (i) => Q().set(p[i], p[i + 1], p[i + 2], p[i + 3]), e = new THREE.Euler();
    // Πόσο πρέπει να πατήσει μπροστά ώστε η γροθιά να φτάνει: το μετρά στην ίδια την καταγραφή.
    const want = a?.aim ? a.aim.z - .29 : 0; if (a && a.reachZ === undefined) { const z = new Float64Array(this.lib.w); this.lib.sample(a.clip, a.clip.contact, z); const o = AT[a.side], b = this.lib.sample(a.clip, a.clip.contact - a.lead, new Float64Array(this.lib.w)); a.reachZ = p[2] + z[2] - b[2] + z[AT.head + 2] + z[o.sh + 2] + z[o.up + 2] * this.arm[0] + z[o.fore + 2] * this.arm[1]; }
    const lunge = a?.aim ? clamp(want - a.reachZ, -.15, .42) * step : 0, tired = f * .05, wob = this.low > 0 ? this.low : 0;
    const lean = s.lean.x, duck = s.duck.x, br = Math.sin(t * (2.0 + f * 2.2)) * (.012 + f * .02);
    // Τα πολύ βαθιά σκυψίματα της καταγραφής τον έκρυβαν πίσω από τα γάντια του παίκτη.
    const pel = v(AT.hip); if (pel.y < .74) pel.y += (.74 - pel.y) * .6 * stand; pel.y += .055 * (.4 + .6 * stand) + lie * .045 - f * .015 - Math.max(0, s.knee.x) * .13 - Math.max(0, s.drop.x) * .05 - duck * .24 - (a?.lowered ? .17 * step : 0) - down * .44 - wob * (.05 + .03 * Math.sin(t * 7)); pel.x += s.px.x + lean * .17 + wob * .06 * Math.sin(t * 3.1); pel.z += s.pz.x + lunge - down * .06 - duck * .03;
    const add = (q, x, y, z) => Q().setFromEuler(e.set(x, y, z, 'YXZ')).multiply(q);
    const px = s.tp.x + duck * .40 + down * .62 + tired + (a?.lowered ? .20 * step : 0), rz = -lean * .42 + s.tr.x + wob * .10 * Math.sin(t * 3.1 + .6);
    const qH = add(q4(AT.qHip), px * .30, s.ty.x * .35, rz * .35), qC = add(q4(AT.qChest), px + br, s.ty.x, rz), qS = Q().slerpQuaternions(qH, qC, .5);
    // Το βλέμμα μένει πάνω σου όσο κουνιέται το σώμα.
    const h0 = q4(AT.qHead), look = Q().setFromEuler(e.set(.10, (a?.aim?.x ?? 0) * .3 - pel.x * .4, 0, 'YXZ')), qHead = add(h0.slerp(look, .62 * stand), s.hp.x + tired + down * .55 + px * .25, s.hy.x, s.hr.x + rz * .45), qN = Q().slerpQuaternions(qC, qHead, .5);

    const P = {}, inv = (n) => Q().copy(R[n].q).invert(), place = (n, q, parent) => { W[n] = q.clone().multiply(R[n].q); P[n] = parent ? P[parent].clone().add(V().subVectors(R[n].p, R[parent].p).applyQuaternion(W[parent].clone().multiply(inv(parent)))) : pel.clone(); };
    place('hips', qH); place('spine', qS, 'hips'); place('chest', qC, 'spine'); place('neck', qN, 'chest'); place('head', qHead, 'neck'); this.headTurn.copy(qHead); this.head.copy(P.head).add(V(0, .05, .07).applyQuaternion(qHead));
    const extra = qC.clone().multiply(q4(AT.qChest).invert()); // ό,τι προστέθηκε στον κορμό το ακολουθούν και τα χέρια

    for (const side of 'LR') {
      const m = side === 'L' ? 1 : -1, I = AT[side], cl = 'clavicle' + side, ua = 'upperarm' + side, fa = 'forearm' + side, cover = clamp(s.cover.x), mine = a?.side === side;
      place(cl, qC, 'chest'); const flat = this.clavRest[side].clone().applyQuaternion(q4(AT.qChest)), real = v(I.clav), qc = Q().slerp(Q().setFromUnitVectors(flat, real), .7);
      place(cl, extra.clone().multiply(qc).multiply(extra.clone().invert()).multiply(qC), 'chest');
      const S = P[cl].clone().add(V().subVectors(R[ua].p, R[cl].p).applyQuaternion(W[cl].clone().multiply(inv(cl)))), up = v(I.up).applyQuaternion(extra), fo = v(I.fore).applyQuaternion(extra);
      const elbow = S.clone().addScaledVector(up, this.arm[0]), wr = elbow.clone().addScaledVector(fo, this.arm[1]), pole = elbow.clone().sub(S.clone().add(wr).multiplyScalar(.5)); if (pole.lengthSq() < 1e-4) pole.set(m * .4, -1, -.2);
      const hold = 1 - down; wr.y -= (f * .10 + Math.max(0, s.drop.x) * .06 + wob * .22) * hold * (mine ? 1 - aim : 1);
      // Μαζεμένος: γάντια στο πρόσωπο, αγκώνες κλειστοί.
      if (cover > .01) { wr.lerp(V(m * .075, -.075, .165).applyQuaternion(qHead).add(this.head), cover * (mine ? 0 : 1)); pole.lerp(V(m * .25, -.5, .1), cover); }
      if (down > .01) wr.lerp(side === 'L' ? V(.17, .52, .30).add(V(pel.x, 0, pel.z)) : V(-.24, .16, .36).add(V(pel.x, 0, pel.z)), down);
      if (mine && a.aim && aim > 0) wr.lerp(V(a.aim.x + m * (a.kind === 'hook' ? .07 : .02), a.aim.y - (a.zone === 'body' ? .40 : .02) - (a.kind === 'upper' ? .07 : 0), want), aim);
      else if (lie < .5) { const o = wr.clone().addScaledVector(fo, .10).sub(this.head), d = o.length(); if (d < .185) wr.addScaledVector(o.divideScalar(Math.max(d, .01)), .185 - d); } // το γάντι δεν μπαίνει στο πρόσωπο
      wr.y = Math.max(.10, wr.y); this.hand[side].copy(wr);
      const [E, Wr] = twoBone(S, wr, this.arm[0], this.arm[1], pole), bend = V().addVectors(S, Wr).multiplyScalar(-.5).add(E); if (bend.lengthSq() < 1e-5) bend.copy(pole);
      this.#aim(ua, V().subVectors(E, S), bend); this.#aim(fa, V().subVectors(Wr, E), bend); W['hand' + side] = W[fa].clone().multiply(inv(fa)).multiply(R['hand' + side].q); P['hand' + side] = Wr;
      // Η παλάμη γυρίζει προς τα κάτω όσο τεντώνεται το χέρι στην ευθεία, κοιτά εσένα στο άπερκατ, μένει κάθετη στη στάση.
      const G = this.gloves[side], dir = V().subVectors(Wr, E).normalize(), open = clamp((S.distanceTo(Wr) / (this.arm[0] + this.arm[1]) - .55) / .4), turn = mine && a.kind === 'upper' ? -.75 : mine && a.kind === 'hook' ? .35 + .4 * open : .12 + .88 * open * clamp(dir.z * 1.5), z = dir.clone().negate();
      const back = V(m, 0, .15).multiplyScalar(1 - Math.abs(turn)).add(V(0, 1, 0).multiplyScalar(turn)), x = V().crossVectors(back, z).normalize(), y = V().crossVectors(z, x); G.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); G.position.copy(Wr).addScaledVector(dir, .012);

      const th = 'thigh' + side, sn = 'shin' + side, hip = P.hips.clone().add(V().subVectors(R[th].p, R.hips.p).applyQuaternion(qH)), foot = v(I.foot);
      // Το μπροστινό πόδι πατά πρώτο, το πίσω ακολουθεί, και στην επιστροφή αντίστροφα. Με λίγο σήκωμα, όχι σύρσιμο.
      const lead = side === 'L', k = !a?.aim ? 0 : a.phase === 'back' ? 1 - ease((a.t - a.T.wind - a.T.hit - (lead ? .06 : 0)) / .3) : lead ? ease(a.t / (a.T.wind + a.T.hit) * 1.25) : .55 * ease((a.t - a.T.wind) / a.T.hit), go = a?.aim ? clamp(want - a.reachZ, -.15, .42) : 0;
      foot.z += go * k + s.pz.x * .9; foot.x += s.px.x * .9; foot.y += Math.abs(go) * .22 * Math.sin(Math.PI * (lead ? k : k / .55)); if (!lead) foot.z -= down * .20; foot.y = Math.max(.085, foot.y); if (lie > .3) this.step[side] = null; else this.#plant(side, foot, dt); foot.y += this.ankle;
      const toe = v(I.toe), dirK = V(toe.x, 0, toe.z).normalize().multiplyScalar(1).add(V(m * .12, 0, .35)).multiplyScalar(stand).add(V(0, 0, 1).applyQuaternion(qH).multiplyScalar(lie)), [K, F] = twoBone(hip, foot, this.leg[0], this.leg[1], dirK), kb = V().addVectors(hip, F).multiplyScalar(-.5).add(K); if (kb.lengthSq() < 1e-6) kb.copy(dirK);
      this.#aim(th, V().subVectors(K, hip), kb); this.#aim(sn, V().subVectors(F, K), kb); this.feet[side].copy(F); this.feet[side].y -= this.ankle; F.y -= this.ankle; const flatFoot = lie > .02 ? Q().setFromUnitVectors(this.footRest[side], toe.clone().normalize()) : null;
      const yaw = Math.atan2(toe.x, toe.z), len = Math.hypot(toe.x, toe.z), pitch = clamp(Math.atan2(-toe.y, len) - .30, -.10, .95), hold2 = clamp((F.y - .085) / .12 + .02, 0, 1); W['foot' + side] = Q().setFromEuler(e.set(Math.min(pitch, hold2 * 1.1), yaw - m * .30, 0, 'YXZ')).slerp(flatFoot ?? Q(), flatFoot ? lie : 0).multiply(R['foot' + side].q);
    }
    B.hips.position.copy(pel).applyQuaternion(this.base);
    for (const n in B) { if (!W[n]) continue; const par = B[n].parent, pw = par.isBone ? W[par.name] : Q().copy(this.base).invert(); B[n].quaternion.copy(pw).invert().multiply(W[n]); }
  }
  // Πόδι που πατά δεν γλιστρά: μένει καρφωμένο, και αν το σώμα απομακρυνθεί κάνει ένα μικρό βήμα.
  #plant(side, want, dt) {
    const o = this.step[side] ??= { at: want.clone(), from: want.clone(), t: 9, dur: .17 }, other = this.step[side === 'L' ? 'R' : 'L'], far = Math.hypot(want.x - o.at.x, want.z - o.at.z), free = !other || other.t >= other.dur;
    if (o.t < o.dur) { o.t += dt; const u = ease(o.t / o.dur), y = want.y + Math.sin(Math.min(1, o.t / o.dur) * Math.PI) * Math.min(.055, .015 + far * .15); want.x = o.from.x + (want.x - o.from.x) * u; want.z = o.from.z + (want.z - o.from.z) * u; want.y = Math.max(want.y, y); o.at.copy(want); return; }
    if (far > .9) { o.at.copy(want); return; } // άλλη θέση, όχι βήμα
    if (this.motion.still[side] && far < (free ? .13 : .30)) { want.x = o.at.x; want.z = o.at.z; return; }
    if (far > .035) { o.from.copy(o.at); o.t = 0; o.dur = clamp(.11 + far * .35, .11, .24); want.x = o.at.x; want.z = o.at.z; return; }
    o.at.copy(want);
  }
  #aim(n, dir, pole) { this.world[n] = basis(dir, pole, Q()).multiply(this.restBasis[n]).multiply(this.rest[n].q); }
}

export function twoBone(a, t, l1, l2, pole) {
  const d = V().subVectors(t, a), D = clamp(d.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .995); d.normalize();
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return [a.clone().addScaledVector(d, x).addScaledVector(p, h), a.clone().addScaledVector(d, D)];
}
