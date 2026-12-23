// Το χέρι του παίκτη: μπράτσο και πήχης με αληθινό πλέγμα. Ο πήχης στρίβει μαζί με το γάντι, λίγο στον αγκώνα και πολύ στον καρπό, όπως στο σώμα.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), _m = new THREE.Matrix4();
const frame = (dir, pole) => { const y = dir.clone().normalize(), x = V().crossVectors(y, pole); if (x.lengthSq() < 1e-7) x.crossVectors(y, V(.3, .2, 1)); x.normalize(); return Q().setFromRotationMatrix(_m.makeBasis(x, y, V().crossVectors(x, y))); };

export class Arm {
  constructor(source, material, side) { // το πρωτότυπο είναι αριστερό χέρι ανθρώπου που κοιτά προς εμάς. Από τα δικά σου μάτια το αριστερό είναι ο καθρέφτης του
    this.group = new THREE.Group(); this.m = side === 'L' ? -1 : 1; const root = clone(source); this.group.add(root); if (side === 'L') this.group.scale.x = -1; this.b = {}; root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.isBone) this.b[o.name] = o; if (o.isMesh) { o.material = material; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    const at = (n) => this.b[n].getWorldPosition(V()); this.rest = {}; const S = at('upper1'), E = at('fore1'), W = at('end'); this.len = [S.distanceTo(E), E.distanceTo(W)]; this.parent = this.b.upper1.parent.getWorldQuaternion(Q()).invert(); this.origin = this.b.upper1.parent.getWorldPosition(V());
    const bend = E.clone().sub(S.clone().add(W).multiplyScalar(.5)), U = frame(E.clone().sub(S), bend).invert(), F = frame(W.clone().sub(E), bend).invert(); for (const [n, B] of [['upper1', U], ['upper2', U], ['fore1', F], ['fore2', F], ['end', F]]) this.rest[n] = B.clone().multiply(this.b[n].getWorldQuaternion(Q()));
    this.back = V(0, 1, 0).addScaledVector(W.clone().sub(E).normalize(), -W.clone().sub(E).normalize().y).normalize().applyQuaternion(F); // πού κοιτά η ράχη του χεριού όταν ο πήχης δεν στρίβει
    for (const n of ['upper2', 'fore1', 'fore2', 'end']) if (this.b[n].parent !== this.b.upper1.parent) this.b.upper1.parent.add(this.b[n]);
  }
  // S ώμος, E αγκώνας, W καρπός, back: ράχη του γαντιού. Όλα στον χώρο της κάμερας, όπου το αριστερό χέρι είναι στο −x και το πρωτότυπο στο +x.
  update(S, E, W, back) {
    const k = this.m, s = S.clone(), e = E.clone(), w = W.clone(), b = back.clone(); for (const v of [s, e, w, b]) if (k < 0) v.x *= -1; // στον καθρέφτη δουλεύει σαν το πρωτότυπο
    const u = e.clone().sub(s), d = w.clone().sub(e), bend = e.clone().sub(s.clone().add(w).multiplyScalar(.5)); if (bend.lengthSq() < 1e-6) bend.set(-.4, -1, .1); const qu = frame(u, bend), qf = frame(d, bend), dir = d.clone().normalize();
    const nb = this.back.clone().applyQuaternion(qf), flat = b.addScaledVector(dir, -b.dot(dir)).normalize(); let a = Math.atan2(V().crossVectors(nb, flat).dot(dir), nb.dot(flat)); if (this.a !== undefined) { while (a - this.a > Math.PI) a -= 2 * Math.PI; while (a - this.a < -Math.PI) a += 2 * Math.PI; } this.a = a; a = Math.max(-2.4, Math.min(2.4, a));
    const put = (n, p, q, twist, stretch) => { const B = this.b[n]; B.position.copy(p).sub(this.origin).applyQuaternion(this.parent); B.quaternion.copy(this.parent).multiply(Q().setFromAxisAngle(dir, twist)).multiply(q).multiply(this.rest[n]); B.scale.set(1, stretch, 1); };
    const su = u.length() / this.len[0], sf = d.length() / this.len[1]; const none = (n, p) => { const B = this.b[n]; B.position.copy(p).sub(this.origin).applyQuaternion(this.parent); B.quaternion.copy(this.parent).multiply(qu).multiply(this.rest[n]); B.scale.set(1, su, 1); };
    none('upper1', s); none('upper2', s.clone().addScaledVector(u, .5)); put('fore1', e, qf, a * .28, sf); put('fore2', e.clone().addScaledVector(d, .5), qf, a * .80, sf); put('end', w, qf, a, 1);
  }
}
