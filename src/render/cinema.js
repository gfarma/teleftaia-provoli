// Το θερινό σινεμά: πανί, δέσμη, ρινγκ, λαμπιόνια, φώτα. Ο χώρος γύρω είναι στο place.js, η ταινία στο film.js.
// Ο αντίπαλος στέκεται στο (0,0,0) και κοιτά προς +Z, ο παίκτης απέναντι.
import * as THREE from 'three';
import { Film, setGate } from './film.js';
import { place, furnish, canvas } from './place.js';
export const SCREEN = { w: 8.7, h: 4.9, z: -8, y: 2.98 }, BEAM_ANGLE = .345; // μισή γωνία της δέσμης
export const FILES = ['cinema/plaster-color.webp', 'cinema/plaster-normal.webp', 'cinema/lime-color.webp', 'cinema/lime-normal.webp', 'cinema/gravel-color.webp', 'cinema/gravel-normal.webp', 'cinema/linen-normal.webp', ...['chair', 'cat', 'pot', 'plant', 'plant2', 'stool', 'bucket', 'lamp', 'ladder'].map((n) => `cinema/${n}.glb`)];

export function buildCinema(scene) {
  const S = SCREEN; setGate(2 * Math.tan(BEAM_ANGLE) * Math.hypot(2.1, S.y - 2, 7 - S.z), S.w, S.h); const film = new Film(), spot = place(scene), { add } = spot, std = (o) => new THREE.MeshStandardMaterial({ roughness: .9, ...o }); scene.background = null; scene.fog = new THREE.Fog(0x0d0f16, 12, 46);

  // Πανί: σοβατισμένος πίνακας με μαύρο περίγραμμα, βαμμένος άσπρος κάθε Μάιο.
  const sheet = std({ color: 0xa39c8e }), frame = std({ color: 0x0c0c0d }), back = std({ color: 0x9b917f }); add(new THREE.PlaneGeometry(S.w, S.h), sheet, [0, S.y, S.z]); add(new THREE.BoxGeometry(S.w + .5, S.h + .5, .25), frame, [0, S.y, S.z - .14]); add(new THREE.BoxGeometry(S.w + .9, S.h + 1.3, .3), back, [0, S.y - .25, S.z - .40]);

  // Ρινγκ: παλιός μουσαμάς, με σκόνη, ιδρώτα και το όνομα του σινεμά ξεθωριασμένο.
  const R = 2.75, top = canvas(1024, 1024, (g, w) => {
    g.fillStyle = '#6f756f'; g.fillRect(0, 0, w, w); const dab = (n, c, a0, a1, a) => { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * w, r = a0 + Math.random() * (a1 - a0), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c + Math.round(a * 255 * Math.random()).toString(16).padStart(2, '0')); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
    dab(70, '#3f443f', 60, 240, .34); dab(60, '#a9aca0', 40, 200, .26); dab(160, '#2f2c28', 4, 26, .5); dab(26, '#5a2b20', 5, 20, .34); g.globalAlpha = .62; g.strokeStyle = '#94402b'; g.lineWidth = 13; g.beginPath(); g.arc(512, 512, 262, 0, 7); g.stroke();
    g.save(); g.translate(512, 512); g.fillStyle = '#94402b'; g.font = '800 58px "Sofia Sans Extra Condensed", sans-serif'; g.textAlign = 'center'; const word = 'ΣΙΝΕ ΓΙΑΣΕΜΙ · ΑΠΟ ΤΟ 1958 · '; for (let i = 0; i < word.length; i++) { g.save(); g.rotate(i / word.length * Math.PI * 2); g.fillText(word[i], 0, -286); g.restore(); } g.restore();
    g.globalAlpha = .3; g.strokeStyle = '#232522'; g.lineWidth = 3; for (const k of [341, 683]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, w); g.stroke(); } g.globalAlpha = .4; for (let i = 0; i < 90; i++) { g.strokeStyle = Math.random() < .6 ? '#2a2826' : '#b5b5aa'; g.lineWidth = 1 + Math.random() * 2.5; const x = 200 + Math.random() * 620, y = 200 + Math.random() * 620, a = Math.random() * 7; g.beginPath(); g.arc(x, y, 14 + Math.random() * 46, a, a + .5 + Math.random()); g.stroke(); } // σημάδια από παπούτσια
  }), mat = std({ map: top, roughness: .82 }); add(new THREE.BoxGeometry(R * 2 + .9, .06, R * 2 + .9), mat, [0, -.03, .3]); const skirt = std({ color: 0x1b2b35 }); add(new THREE.BoxGeometry(R * 2 + .84, .44, R * 2 + .84), skirt, [0, -.28, .3]);
  const rope = [0x8f3420, 0xd9d0ba, 0x8f3420].map((c) => std({ color: c, roughness: .6 })), steel = std({ color: 0x35383c, roughness: .38, metalness: .75 }), pads = [0x7f2a1c, 0x24465a, 0x24465a, 0xcfc5ae], tape = std({ color: 0xcdc4ae, roughness: .8 }); let c = 0;
  for (const x of [-R, R]) for (const z of [-R, R]) { add(new THREE.CylinderGeometry(.045, .05, 1.95, 16), steel, [x * 1.05, .72, z * 1.05 + .3]).castShadow = true; add(new THREE.SphereGeometry(.055, 14, 10), steel, [x * 1.05, 1.70, z * 1.05 + .3]); const pad = std({ color: pads[c++], roughness: .5 }); for (const y of [.42, .80, 1.18]) { add(new THREE.CapsuleGeometry(.085, .17, 6, 14), pad, [x * .975, y, z * .975 + .3]).castShadow = true; add(new THREE.CylinderGeometry(.016, .016, .20, 8), steel, [x * 1.01, y, z * 1.01 + .3], [Math.PI / 2, 0, Math.sign(x * z) * .8]); } }
  [.42, .80, 1.18].forEach((y, i) => { for (const [a, b] of [[[-R, -R], [R, -R]], [[-R, -R], [-R, R]], [[R, -R], [R, R]]]) { const A = new THREE.Vector3(a[0] * .97, y, a[1] * .97 + .3), B = new THREE.Vector3(b[0] * .97, y, b[1] * .97 + .3), m = A.clone().lerp(B, .5); m.y -= .055; const q = new THREE.QuadraticBezierCurve3(A, m, B); add(new THREE.TubeGeometry(q, 24, .0175, 10), rope[i], [0, 0, 0]).castShadow = true; if (!i) for (const u of [.33, .67]) { const p = q.getPoint(u); add(new THREE.BoxGeometry(.03, .78, .012), tape, [p.x, p.y + .38, p.z], [0, a[0] === b[0] ? Math.PI / 2 : 0, 0]); } } });

  // Λαμπιόνια
  const wire = new THREE.MeshBasicMaterial({ color: 0x040404 }), pts = [], sock = [];
  for (const [a, b, sag, n] of [[[-7.2, 4.1, -7.6], [-3.0, 4.7, 4], .8, 12], [[7.2, 4.1, -7.6], [3.0, 4.7, 4], .8, 12], [[-7.2, 4.0, -2.8], [7.2, 4.0, -3.4], .75, 16], [[-7.2, 3.9, -6.2], [7.2, 4.1, -5.4], .55, 15]]) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = A.clone().lerp(B, .5); m.y -= sag * 2; const q = new THREE.QuadraticBezierCurve3(A, m, B); scene.add(new THREE.Mesh(new THREE.TubeGeometry(q, 30, .008, 5), wire)); for (let i = 1; i < n; i++) { const p = q.getPoint(i / n); pts.push(p.x, p.y - .10, p.z); sock.push(p); } }
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(.034, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.1, 1.5) }), sock.length), cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(.016, .02, .06, 8), wire, sock.length), o = new THREE.Matrix4(); sock.forEach((p, i) => { bulb.setMatrixAt(i, o.makeTranslation(p.x, p.y - .10, p.z)); cap.setMatrixAt(i, o.makeTranslation(p.x, p.y - .05, p.z)); }); bulb.frustumCulled = cap.frustumCulled = false; scene.add(bulb, cap);
  const bulbs = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ map: spot.glow, size: .42, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.5, 1.1, .75) })); bulbs.frustumCulled = false; scene.add(bulbs);

  // Φώτα. Η μηχανή προβολής είναι πίσω και πάνω από τον παίκτη, λίγο δεξιά.
  const beam = new THREE.SpotLight(0xfff2e2, 4.9, 0, BEAM_ANGLE, .10, 0); beam.position.set(2.1, 2.0, 7); beam.target.position.set(0, S.y, S.z); beam.map = film.texture; beam.castShadow = true;
  beam.shadow.mapSize.set(2048, 2048); beam.shadow.camera.near = 3; beam.shadow.camera.far = 20; beam.shadow.bias = -.0006; beam.shadow.normalBias = .012; beam.shadow.radius = 4; scene.add(beam, beam.target);
  const key = new THREE.SpotLight(0xfff0df, 1.45, 0, .5, .9, 0); key.position.set(2.0, 3.6, 4.2); key.target.position.set(0, .9, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1; key.shadow.camera.far = 9; key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 6; scene.add(key, key.target);
  const rimL = new THREE.SpotLight(0xffb77a, 5.5, 0, .5, .8, 0); rimL.position.set(-3.4, 3.4, -3.4); rimL.target.position.set(0, 1.2, 0);
  const rimR = new THREE.SpotLight(0x7fa6d8, 4.5, 0, .5, .8, 0); rimR.position.set(3.6, 3.0, -3.0); rimR.target.position.set(0, 1.2, 0); scene.add(rimL, rimL.target, rimR, rimR.target);
  const sky = new THREE.HemisphereLight(0x44587c, 0x4d3c2c, .85); scene.add(sky);

  // Σκόνη στη δέσμη
  const N = 900, d = new Float32Array(N * 3), at = (i) => { const u = Math.random(), z = 6 - u * 13, r = .12 + (7 - z) / 15 * 2.6; d.set([2.1 * (1 - (7 - z) / 15) + (Math.random() * 2 - 1) * r * 1.7, 2.0 + (7 - z) / 15 + (Math.random() * 2 - 1) * r, z], i * 3); }; for (let i = 0; i < N; i++) at(i);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(d, 3)), new THREE.PointsMaterial({ map: spot.glow, size: .022, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe2b0 })); dust.frustumCulled = false; scene.add(dust);

  // Η δέσμη: αραιός καπνός που φωτίζεται από την ταινία. Κοντά στα μάτια σου σβήνει.
  const cone = new THREE.BufferGeometry(), P0 = beam.position, q = []; for (const k of [1, .55]) { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * S.w / 2 * k, S.y + y * S.h / 2 * k, S.z + .05]); for (let i = 0; i < 4; i++) q.push(P0.x, P0.y, P0.z, ...e[i], ...e[(i + 1) % 4]); } cone.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  const haze = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 w; varying float z; void main(){ w = position; vec4 v = modelViewMatrix * vec4(position,1.); z = -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: `varying vec3 w; varying float z; uniform float t, k; float h(vec3 p){ p = fract(p*.1031); p += dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); } float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ float s = n(w*vec3(1.1,1.4,.5)+vec3(t*.10,-t*.05,t*.07))*.6 + n(w*vec3(3.,3.4,1.2)+vec3(-t*.16,t*.04,0.))*.4; float a = smoothstep(2.2,5.,z)*smoothstep(-7.4,-3.2,w.z); gl_FragColor = vec4(vec3(1.,.88,.68)*a*pow(s,1.7)*.075*k, 1.); }` })); haze.frustumCulled = false; haze.renderOrder = 5; scene.add(haze);

  let t = 0, dress = () => {}; const base = { beam: beam.intensity, key: key.intensity };
  return { film, beam, key, dust, bulbs, haze, flicker: 0,
    furnish(A) { dress = furnish(scene, spot, A); const wear = (m, n, color, sx, sy, k) => { const c = A[n + '-color']?.clone(), nn = A[n + '-normal'].clone(); for (const x of [c, nn]) if (x) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(sx, sy); x.needsUpdate = true; } if (c) m.map = c; m.normalMap = nn; m.normalScale.set(k, -k); m.color.set(color); m.needsUpdate = true; }; wear(sheet, 'plaster', 0xe2dac9, 4, 2.3, .55); wear(back, 'plaster', 0xa89d88, 4, 3, 1); wear(mat, 'linen', 0xffffff, 26, 26, .8); wear(skirt, 'linen', 0x1b2b35, 14, 1, 1); },
    // Αδύναμη συσκευή: φεύγουν πρώτα ο καπνός και τα πυκνά φυτά, μετά η δεύτερη σκιά.
    lighten(level) { haze.visible = level < 3; key.castShadow = level < 4; scene.traverse((o) => { if (o.userData.extra) o.visible = level < 3; }); },
    update(dt) {
      t += dt; film.update(dt); dress(dt); haze.material.uniforms.t.value = t; const f = (film.level ?? 1) * (1 - this.flicker * (Math.random() < .5 ? .7 : .1)); beam.intensity = base.beam * f; key.intensity = base.key * (.88 + .12 * f); haze.material.uniforms.k.value = f; bulb.material.color.setRGB(5 * (.97 + .03 * f), 3.1, 1.5);
      if (dust.geometry.drawRange.count) { for (let i = 0; i < N; i++) { d[i * 3] += Math.sin(t * .3 + i) * dt * .02; d[i * 3 + 1] += (Math.cos(t * .21 + i * 1.7) * .02 - .006) * dt; if (d[i * 3 + 1] < -.2) at(i); } dust.geometry.attributes.position.needsUpdate = true; }
    } };
}

// Οι αντανακλάσεις σε δέρμα, ιδρώτα και γάντια βγαίνουν από τον ίδιο τον χώρο.
export function envMap(renderer, scene, hide = []) {
  const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(scene, .02, .1, 60, { position: new THREE.Vector3(0, 1.5, .3) }).texture; p.dispose(); hide.forEach((o, i) => { o.visible = was[i]; }); return t;
}
