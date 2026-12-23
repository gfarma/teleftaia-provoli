// Τα δικά σου χέρια. Ακολουθούν συνεχώς το σώμα σου, και όταν ρίχνεις πάνε να βρουν τον αντίπαλο.
import * as THREE from 'three';
import { twoBone } from './boxer.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), _m = new THREE.Matrix4();
const GUARD = { L: V(-.165, -.215, -.43), R: V(.175, -.235, -.37) }; // στον χώρο της κάμερας

export class Hands {
  constructor(camera, gloveMesh, gloveMat, skinMat) {
    this.cam = camera; this.h = {};
    const arm = new THREE.CylinderGeometry(.036, .050, 1, 20, 6); arm.translate(0, .5, 0); arm.setAttribute('color', new THREE.BufferAttribute(new Float32Array(arm.attributes.position.count * 4).fill(0).map((_, i) => (i % 4 > 1 ? 1 : 0)), 4));
    const ball = new THREE.SphereGeometry(.050, 20, 14); ball.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ball.attributes.position.count * 4).map((_, i) => (i % 4 > 1 ? 1 : 0)), 4));
    for (const s of 'LR') {
      const g = new THREE.Group(), mesh = gloveMesh.clone(); mesh.material = gloveMat; mesh.frustumCulled = false; g.add(mesh); if (s === 'R') g.scale.x = -1;
      const a = new THREE.Mesh(arm, skinMat), b = new THREE.Mesh(arm, skinMat), j = new THREE.Mesh(ball, skinMat); for (const o of [a, b, j]) o.frustumCulled = false; camera.add(g, a, b, j);
      this.h[s] = { g, a, b, j, p: GUARD[s].clone(), v: V(), base: null, punch: null, shake: 0 };
    }
    this.t = 0;
  }
  // target: σημείο στον κόσμο όπου θα βρει. T: χρόνος ως την επαφή.
  punch(u, target, T) { const h = this.h[u.side]; h.punch = { u, target: target.clone(), T, t: T * 0.3, from: h.p.clone(), hit: false, bounce: 0 }; }
  impact(side, blocked) { const q = this.h[side].punch; if (q) { q.hit = true; q.bounce = blocked ? 1 : .35; } }
  knock(k) { for (const s of 'LR') this.h[s].shake = k; }

  // track: { L: {x, y, f, ok}, R } από την κάμερα, ή null. guard 0..1 και breath 0..1
  update(dt, track, guard, breath) {
    this.t += dt; const t = this.t;
    for (const s of 'LR') {
      const h = this.h[s], m = s === 'L' ? -1 : 1, k = track?.[s], want = GUARD[s].clone();
      want.y += Math.sin(t * 2.2 + m) * .006 + Math.sin(t * 4.6) * .003 - (1 - breath) * .035; want.x += Math.cos(t * 1.6 + m) * .004;
      if (k?.ok) { // η «φυσική» θέση του χεριού σου μαθαίνεται, ώστε να μη μετρά η κάμερα
        if (!h.base) h.base = { x: k.x, y: k.y, f: k.f };
        const near = Math.hypot(k.x - h.base.x, k.y - h.base.y) < .5, q = 1 - Math.exp(-dt / (near ? 2 : 7)); for (const a of ['x', 'y', 'f']) h.base[a] += (k[a] - h.base[a]) * q;
        want.x += m * clamp((k.x - h.base.x) * .17, -.22, .30); want.y += clamp((k.y - h.base.y) * .15, -.32, .20); want.z -= clamp((k.f - h.base.f) * .22, -.10, .25);
      } else if (!track) want.lerp(V(m * .085, -.085, -.30), guard);
      if (h.shake > .01) { want.x += (Math.random() - .5) * .03 * h.shake; want.z += .10 * h.shake; h.shake *= Math.exp(-dt * 9); }
      let fist = 0, elbow = V(m * .75, -1, .1); const q = h.punch;
      if (q) {
        q.t += dt; const local = this.cam.worldToLocal(q.target.clone()), kind = q.u.kind, back = kind === 'hook' ? .30 : .26;
        const reach = local.clone().addScaledVector(local.clone().normalize(), -.15), u = clamp(q.t / q.T, 0, 1), e = 1 - (1 - u) ** 2;
        const mid = kind === 'hook' ? V(m * .52, local.y * .7 - .02, local.z * .62) : kind === 'upper' ? V(m * .10, -.55, local.z * .62) : V(m * .12, -.10, local.z * .55);
        const p = q.from.clone().multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(reach, e * e);
        if (q.t > q.T) { const r = clamp((q.t - q.T - .035) / back, 0, 1), w = r * r * (3 - 2 * r); p.z += q.bounce * .10 * Math.sin(Math.min(1, r * 3) * Math.PI); p.lerp(want, w); fist = 1 - w; if (r >= 1) h.punch = null; } else fist = e;
        if (kind === 'hook') elbow.lerp(V(m, .12, .15), fist); if (kind === 'upper') elbow.set(m * .3, -1, .2);
        h.p.copy(p);
      } else { h.p.lerp(want, 1 - Math.exp(-dt * (track ? 38 : 16))); }
      const S = V(m * .20, -.29, .10 - fist * .22), D = h.p.clone().sub(S), L = Math.max(1, D.length() / .60), [E, W] = twoBone(S, h.p, .31 * L, .30 * L, elbow), dir = W.clone().sub(E).normalize();
      const pron = q ? (q.u.kind === 'upper' ? -.8 : .2 + fist * .8) : .25, up = V(m, .1, .35).multiplyScalar(1 - Math.abs(pron)).add(V(0, pron, .15)), z = dir.clone().negate(), x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x);
      h.g.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); h.g.position.copy(W);
      h.a.position.copy(E); h.a.quaternion.setFromUnitVectors(V(0, 1, 0), dir); h.a.scale.set(1, W.distanceTo(E), 1); h.j.position.copy(E);
      const up2 = E.clone().sub(S); h.b.position.copy(S); h.b.quaternion.setFromUnitVectors(V(0, 1, 0), up2.clone().normalize()); h.b.scale.set(1.3, up2.length(), 1.3);
    }
  }
}
