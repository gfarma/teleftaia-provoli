// Το θερινό σινεμά: πανί, δέσμη, ρινγκ, λαμπιόνια. Ο αντίπαλος στέκεται στο (0,0,0) και κοιτά προς +Z, ο παίκτης απέναντι.
import * as THREE from 'three';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, repeat) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
function speckle(w, h, base, spots) {
  const c = canvas(w, h), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (const [n, color, r0, r1, a] of spots) for (let i = 0; i < n; i++) { g.globalAlpha = a * Math.random(); g.fillStyle = color; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, r0 + Math.random() * (r1 - r0), r0 + Math.random() * (r1 - r0), Math.random() * 3, 0, 7); g.fill(); }
  return c;
}

export const SCREEN = { w: 10.4, h: 5.85, z: -8, y: 3.05 };

// Η ταινία που προβάλλεται. Ζωγραφίζεται σε μικρό καμβά και πέφτει πάνω στον αντίπαλο και στο πανί.
export class Film {
  constructor() { this.c = canvas(512, 288); this.g = this.c.getContext('2d'); this.t = 0; this.next = 0; this.mode = 'blank'; this.texture = tex(this.c); this.texture.minFilter = THREE.LinearFilter; this.texture.generateMipmaps = false; }
  show(mode, text = '') { this.mode = mode; this.text = text; this.since = this.t; this.next = 0; }
  update(dt) {
    this.t += dt; if (this.t < this.next) return false; this.next = this.t + 1 / 12; // τόσα καρέ αρκούν και φαίνεται παλιό
    const { g } = this, w = 512, h = 288, u = this.t - (this.since ?? 0), v = 0.90 + Math.random() * 0.10;
    g.globalAlpha = 1; g.fillStyle = `rgb(${255 * v | 0},${238 * v | 0},${205 * v | 0})`; g.fillRect(0, 0, w, h);
    const edge = g.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, w * .62); edge.addColorStop(0, 'rgba(60,35,10,0)'); edge.addColorStop(1, 'rgba(60,35,10,.55)'); g.fillStyle = edge; g.fillRect(0, 0, w, h);
    const jx = (Math.random() - .5) * 2, jy = (Math.random() - .5) * 2.4; g.save(); g.translate(jx, jy);
    if (this.mode === 'leader') {
      const f = u % 1; g.fillStyle = 'rgba(30,22,16,.55)'; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, 400, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(25,18,12,.9)'; g.lineWidth = 3; for (const r of [92, 108]) { g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.lineWidth = 1.5; g.stroke();
    }
    if (this.text) { g.fillStyle = 'rgba(22,15,10,.94)'; g.textAlign = 'center'; g.textBaseline = 'middle'; const size = this.mode === 'leader' ? 170 : Math.min(120, 900 / this.text.length); g.font = `800 ${size}px "Sofia Sans Extra Condensed", sans-serif`; g.fillText(this.text, w / 2, h / 2 + size * .05, w * .9); }
    g.restore();
    g.strokeStyle = 'rgba(20,12,8,.5)'; g.lineWidth = 1; if (Math.random() < .5) { const x = (Math.sin(this.t * .7) * .4 + .5) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, h); g.stroke(); }
    g.fillStyle = 'rgba(20,12,8,.7)'; for (let i = Math.random() * 4 | 0; i > 0; i--) g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
    this.texture.needsUpdate = true; this.level = v; return true;
  }
}

export function buildCinema(scene) {
  const film = new Film(), S = SCREEN, add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
  scene.background = new THREE.Color(0x070a11); scene.fog = new THREE.Fog(0x0a0d14, 9, 30);

  // Πανί: ασβεστωμένος τοίχος με μαύρο περίγραμμα, όπως στα θερινά.
  const lime = tex(speckle(512, 512, '#e9e4d6', [[900, '#cfc6b0', 2, 26, .16], [260, '#a89f8a', 1, 5, .28], [90, '#fffdf4', 4, 30, .3]]), [3, 2]);
  const wall = new THREE.MeshStandardMaterial({ map: lime, roughness: .95 }), sheet = new THREE.MeshStandardMaterial({ map: lime, roughness: .95, color: 0xa9a294 }); // σκουρότερο, για να μη σβήνει τον αντίπαλο
  add(new THREE.PlaneGeometry(S.w, S.h), sheet, 0, S.y, S.z);
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .9 }), house = new THREE.MeshStandardMaterial({ map: tex(speckle(512, 512, '#b9a48b', [[700, '#8d7558', 3, 40, .15], [200, '#6f5a44', 1, 8, .3]]), [6, 2]), roughness: 1 });
  add(new THREE.PlaneGeometry(S.w + .9, S.h + .5), black, 0, S.y + .1, S.z - .03);
  add(new THREE.PlaneGeometry(34, 8.4), house, 0, 3.6, S.z - .3);
  for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(26, 3.2), wall, s * 9.5, 1.6, 2); w.rotation.y = -s * Math.PI / 2; }

  // Ρινγκ: μουσαμάς πάνω σε χαλίκι.
  const mat = canvas(1024, 1024), g = mat.getContext('2d'); g.drawImage(speckle(1024, 1024, '#7d8079', [[1500, '#5c5f59', 2, 30, .10], [500, '#a7a99f', 2, 22, .10], [160, '#4b3a30', 2, 13, .20]]), 0, 0);
  g.globalAlpha = .55; g.strokeStyle = '#a8452c'; g.lineWidth = 10; g.beginPath(); g.arc(512, 512, 250, 0, 7); g.stroke(); g.globalAlpha = .22; g.strokeStyle = '#2b2b28'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, 1024); g.stroke(); }
  const R = 2.75, floor = add(new THREE.BoxGeometry(R * 2 + .9, .5, R * 2 + .9), new THREE.MeshStandardMaterial({ map: tex(mat), roughness: .88 }), 0, -.25, .3);
  const ground = add(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex(speckle(512, 512, '#4a443b', [[5000, '#8c8272', 1, 4, .5], [4000, '#26221d', 1, 4, .5]]), [16, 16]), roughness: 1 }), 0, -.5, 0); ground.rotation.x = -Math.PI / 2;
  const rope = [0x9c3d27, 0xe6dfcd, 0x9c3d27].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: .55 })), steel = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .4, metalness: .6 }), pad = new THREE.MeshStandardMaterial({ color: 0x1e3a4a, roughness: .5 });
  for (const x of [-R, R]) { for (const z of [-R, R]) { const p = add(new THREE.CylinderGeometry(.05, .05, 1.75, 16), steel, x, .8, z + .3); p.castShadow = true; add(new THREE.CapsuleGeometry(.10, 1.0, 6, 14), pad, x * .965, .82, (z * .965) + .3).castShadow = true; } }
  [.5, .85, 1.2].forEach((y, i) => { for (const [a, b] of [[[-R, -R], [R, -R]], [[-R, -R], [-R, R]], [[R, -R], [R, R]]]) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], y, a[1] + .3), new THREE.Vector3((a[0] + b[0]) / 2, y - .05, (a[1] + b[1]) / 2 + .3), new THREE.Vector3(b[0], y, b[1] + .3)); add(new THREE.TubeGeometry(c, 20, .019, 10), rope[i]).castShadow = true; } });

  // Στοιβαγμένες καρέκλες σκηνοθέτη στις άκρες, σαν σκιές.
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6b2f20, roughness: .8 }), 6 * 7 * 6), o = new THREE.Object3D(); let n = 0;
  for (let c = 0; c < 6; c++) for (let k = 0; k < 7; k++) {
    const bx = (c % 2 ? 1 : -1) * (5.2 + (c >> 1) * .85 + Math.random() * .1), bz = -5.6 + (c >> 1) * .7, by = -.5 + k * .13, a = (Math.random() - .5) * .25;
    for (const [x, y, z, w, h, d] of [[0, .45, 0, .46, .03, .42], [0, .85, -.2, .46, .20, .025], [-.22, .22, -.18, .03, .5, .03], [.22, .22, -.18, .03, .5, .03], [-.22, .22, .18, .03, .5, .03], [.22, .22, .18, .03, .5, .03]]) { o.position.set(bx + x * Math.cos(a) + z * Math.sin(a), by + y, bz - x * Math.sin(a) + z * Math.cos(a)); o.rotation.y = a; o.scale.set(w, h, d); o.updateMatrix(); slat.setMatrixAt(n++, o.matrix); }
  }
  scene.add(slat);

  // Λαμπιόνια
  const glow = canvas(64, 64), gg = glow.getContext('2d'), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,214,150,1)'); rg.addColorStop(.18, 'rgba(255,180,95,.55)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
  const wire = new THREE.MeshBasicMaterial({ color: 0x050505 }), pts = [];
  for (const [a, b, sag, count] of [[[-9, 4.6, -7.4], [-2.6, 4.9, 4], .8, 13], [[9, 4.6, -7.4], [2.6, 4.9, 4], .8, 13], [[-9, 4.4, -3], [9, 4.4, -3.4], 1.1, 19]]) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), M = A.clone().lerp(B, .5); M.y -= sag * 2; const c = new THREE.QuadraticBezierCurve3(A, M, B); scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, .008, 5), wire));
    for (let i = 1; i < count; i++) { const p = c.getPoint(i / count); pts.push(p.x, p.y - .06, p.z); }
  }
  const bulbs = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ map: tex(glow), size: .55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.9, 1.5, 1.1) })); scene.add(bulbs);

  // Φώτα. Η μηχανή προβολής είναι πίσω και πάνω από τον παίκτη, λίγο δεξιά.
  const beam = new THREE.SpotLight(0xfff2e2, 3.3, 0, .41, .12, 0); beam.position.set(2.1, 2.0, 7); beam.target.position.set(0, S.y, S.z); beam.map = film.texture; beam.castShadow = true;
  beam.shadow.mapSize.set(2048, 2048); beam.shadow.camera.near = 3; beam.shadow.camera.far = 20; beam.shadow.bias = -.0006; beam.shadow.normalBias = .012; beam.shadow.radius = 4; scene.add(beam, beam.target);
  const key = new THREE.SpotLight(0xfff0df, 1.45, 0, .5, .9, 0); key.position.set(2.0, 3.6, 4.2); key.target.position.set(0, .9, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1; key.shadow.camera.far = 9; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 6; scene.add(key, key.target);
  const rimL = new THREE.SpotLight(0xffb77a, 5.5, 0, .5, .8, 0); rimL.position.set(-3.4, 3.4, -3.4); rimL.target.position.set(0, 1.2, 0);
  const rimR = new THREE.SpotLight(0x7fa6d8, 4.5, 0, .5, .8, 0); rimR.position.set(3.6, 3.0, -3.0); rimR.target.position.set(0, 1.2, 0); scene.add(rimL, rimL.target, rimR, rimR.target);
  const sky = new THREE.HemisphereLight(0x44587c, 0x4d3c2c, .85); scene.add(sky);

  // Σκόνη στη δέσμη
  const N = 900, d = new Float32Array(N * 3), at = (i) => { const u = Math.random(), z = 6 - u * 13, r = .12 + (7 - z) / 15 * 2.6; d.set([2.1 * (1 - (7 - z) / 15) + (Math.random() * 2 - 1) * r * 1.7, 2.0 + (7 - z) / 15 + (Math.random() * 2 - 1) * r, z], i * 3); }; for (let i = 0; i < N; i++) at(i);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(d, 3)), new THREE.PointsMaterial({ map: tex(glow), size: .022, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe2b0 })); dust.frustumCulled = false; scene.add(dust);

  let t = 0; const base = { beam: beam.intensity, key: key.intensity };
  return { film, beam, key, dust, bulbs, flicker: 0, update(dt) {
    t += dt; film.update(dt); const f = (film.level ?? 1) * (1 - this.flicker * (Math.random() < .5 ? .7 : .1)); beam.intensity = base.beam * f; key.intensity = base.key * (.86 + .14 * f);
    for (let i = 0; i < N; i++) { d[i * 3] += Math.sin(t * .3 + i) * dt * .02; d[i * 3 + 1] += (Math.cos(t * .21 + i * 1.7) * .02 - .006) * dt; if (d[i * 3 + 1] < -.2) at(i); } dust.geometry.attributes.position.needsUpdate = true;
  } };
}

// Μικρό περιβάλλον για τις αντανακλάσεις σε δέρμα και ιδρώτα: σκοτάδι, ένα ζεστό φως, το πανί πίσω.
export function envMap(renderer) {
  const s = new THREE.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
  s.background = new THREE.Color(0x0b0f18); box(0xffdca8, 9, 2, 3.5, 7, 1.4, 1.4, .1); box(0xd9d2c0, 1.1, 0, 2, -8, 10, 6, .1); box(0x4a4038, .5, 0, -3, 0, 20, .1, 20); for (let i = -4; i <= 4; i++) { box(0xffb060, 10, i * 1.6, 4.5, -3, .16, .16, .16); box(0xffb060, 10, -6, 4.5, i * 1.6, .16, .16, .16); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
