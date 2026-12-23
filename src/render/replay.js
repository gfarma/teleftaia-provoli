// Κρατά το καλύτερο χτύπημα και το δείχνει αργά στο πανί, από κάμερα στην άκρη του ρινγκ, όπως στις μεταδόσεις.
import * as THREE from 'three';
import { GATE } from './film.js';
const SHOW = 1, LEN = 80, AFTER = 34;
export class Replay {
  constructor(renderer, scene, boxer, hands, film) {
    Object.assign(this, { r: renderer, scene, boxer, film }); this.bones = Object.values(boxer.bones); this.mine = ['L', 'R'].map((s) => hands.h[s].g); this.size = this.bones.length * 4 + 3 + 2 * 7 + 32; this.ring = Array.from({ length: LEN }, () => new Float32Array(this.size)); this.i = 0; this.best = null; this.score = 0; this.wait = 0; this.on = false;
    this.ghosts = this.mine.map((g) => { const c = g.clone(true); c.matrixAutoUpdate = false; c.visible = false; scene.add(c); return c; });
    this.cam = new THREE.PerspectiveCamera(24, 16 / 9, .1, 40); this.cam.layers.set(SHOW); boxer.root.traverse((o) => o.layers.enable(SHOW)); for (const c of this.ghosts) c.traverse((o) => o.layers.set(SHOW)); scene.traverse((o) => { if (o.isLight) o.layers.enable(SHOW); });
    this.gate = GATE; this.raw = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, samples: 2 }); this.out = new THREE.WebGLRenderTarget(GATE.side, GATE.side); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: this.raw.texture }, t: { value: 0 }, gate: { value: new THREE.Vector4(GATE.x, GATE.y, GATE.w, GATE.h).divideScalar(GATE.side) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D a; uniform float t; uniform vec4 gate; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 v2 = (v - gate.xy)/gate.zw; if (v2.x < 0. || v2.x > 1. || v2.y < 0. || v2.y > 1.) { gl_FragColor = vec4(.156,.122,.080,1.); return; } vec2 u = v2 + vec2(h(vec2(t,1.))-.5, h(vec2(t,2.))-.5)*.004; vec4 c = texture2D(a,u); float l = dot(c.rgb, vec3(.35,.5,.15)); l = pow(l*2.3/(1.+l*1.5), 1.25); vec3 bg = vec3(.62,.56,.45)*(.75+.35*v2.y); vec3 o = mix(bg, vec3(1.,.92,.78)*(.035 + l*1.15), c.a); vec2 d = v2-.5; o *= 1.-dot(d,d)*1.3; o *= .93+.10*h(vec2(floor(t*14.),3.)); o -= .30*step(.9985, h(vec2(floor(v2.x*340.), floor(t*9.)))); o += (h(v*611.+t)-.5)*.10; gl_FragColor = vec4(clamp(o,0.,1.),1.); }` })); this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  use(boxer) { this.stop(); this.boxer = boxer; this.bones = Object.values(boxer.bones); boxer.root.traverse((o) => o.layers.enable(SHOW)); this.reset(); }
  reset() { this.best = null; this.score = 0; this.wait = 0; this.stop(); }
  #save(f) { let k = 0; for (const b of this.bones) { b.quaternion.toArray(f, k); k += 4; } this.boxer.bones.hips.position.toArray(f, k); k += 3; for (const s of 'LR') { const g = this.boxer.gloves[s]; g.position.toArray(f, k); g.quaternion.toArray(f, k + 3); k += 7; } for (const g of this.mine) { g.updateWorldMatrix(true, false); g.matrixWorld.toArray(f, k); k += 16; } }
  #load(f) { let k = 0; for (const b of this.bones) { b.quaternion.fromArray(f, k); k += 4; } this.boxer.bones.hips.position.fromArray(f, k); k += 3; for (const s of 'LR') { const g = this.boxer.gloves[s]; g.position.fromArray(f, k); g.quaternion.fromArray(f, k + 3); k += 7; } this.ghosts.forEach((g) => { g.matrix.fromArray(f, k); k += 16; }); }
  mark(score, side) { if (score > this.score) { this.score = score; this.side = side; this.wait = AFTER; } }
  record() { this.#save(this.ring[this.i % LEN]); this.i++; if (this.wait && --this.wait === 0) this.best = Array.from({ length: LEN }, (_, k) => this.ring[(this.i + k) % LEN].slice()); }
  play() { if (!this.best) return false; this.on = true; this.t = 0; this.tick = 0; this.film.beamMap(this.out.texture); return true; }
  stop() { if (this.on) { this.on = false; this.film.beamMap(null); } }
  // Στήνει για μια στιγμή το σώμα όπως τότε, το φωτογραφίζει για το πανί, και το γυρίζει στη θέση του.
  draw(dt) {
    if (!this.on) return; this.t += dt; if (this.tick++ % 2) return; const u = (this.t * .34) % 1.75, x = Math.min(LEN - 1.01, u * 60), f = this.best[Math.floor(x)], n = this.best[Math.floor(x) + 1], k = x % 1, m = new Float32Array(this.size), now = new Float32Array(this.size), W = this.r.shadowMap; for (let i = 0; i < m.length; i++) m[i] = f[i] + (n[i] - f[i]) * k;
    this.#save(now); this.#load(m); for (const b of this.bones) b.quaternion.normalize(); this.boxer.root.updateMatrixWorld(true); for (const g of this.ghosts) { g.visible = true; g.updateMatrixWorld(true); } const s = this.side === 'L' ? -1 : 1; this.cam.position.set(s * 2.5, 1.62, 1.35 - u * .12); this.cam.lookAt(.05 * s, 1.47, .40);
    const au = W.autoUpdate, bg = this.scene.background; W.autoUpdate = false; this.scene.background = null; this.r.setClearColor(0, 0); this.r.setRenderTarget(this.raw); this.r.clear(); this.r.render(this.scene, this.cam); this.quad.material.uniforms.t.value = this.t; this.r.setRenderTarget(this.out); this.r.render(this.qs, this.qc); this.r.setRenderTarget(null); W.autoUpdate = au; this.scene.background = bg;
    for (const g of this.ghosts) g.visible = false; this.#load(now); this.boxer.root.updateMatrixWorld(true);
  }
}
