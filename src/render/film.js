// Η ταινία που παίζει στο πανί. Πέφτει πάνω στον αντίπαλο με αληθινή προβολή. Παλιό ασπρόμαυρο: θάλασσα τη νύχτα, αρίθμηση, κάρτες, και η επανάληψη.
import * as THREE from 'three';
const W = 512, H = 288;
// Το φως της μηχανής είναι τετράγωνο. Η ταινία πιάνει μόνο το μέρος που πέφτει στο πανί, γύρω της ξεφεύγει λίγο φως.
export const GATE = { side: 640, x: 0, y: 0, w: 0, h: 0 };
export function setGate(spread, screenW, screenH) { GATE.w = GATE.side * screenW / spread; GATE.h = GATE.side * screenH / spread; GATE.x = (GATE.side - GATE.w) / 2; GATE.y = (GATE.side - GATE.h) / 2; }
export class Film {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.g = this.c.getContext('2d'); this.t = 0; this.next = 0; this.mode = 'sea'; this.text = ''; this.level = 1; this.glints = Array.from({ length: 110 }, () => [Math.random(), Math.random() ** 1.7, Math.random() * 6.3, .4 + Math.random()]);
    this.full = document.createElement('canvas'); this.full.width = this.full.height = GATE.side; this.f = this.full.getContext('2d'); this.texture = new THREE.CanvasTexture(this.full); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.minFilter = THREE.LinearFilter; this.texture.generateMipmaps = false;
  }
  show(mode, text = '') { this.mode = mode === 'blank' ? 'sea' : mode; this.text = text; this.since = this.t; this.next = 0; }
  #sea() {
    const { g, t } = this, hz = H * .50, grd = g.createLinearGradient(0, 0, 0, hz); grd.addColorStop(0, '#5d5a50'); grd.addColorStop(1, '#d9cfb4'); g.fillStyle = grd; g.fillRect(0, 0, W, hz);
    const mx = W * .70, my = H * .22, m = g.createRadialGradient(mx, my, 4, mx, my, 120); m.addColorStop(0, 'rgba(255,252,238,1)'); m.addColorStop(.12, 'rgba(255,250,232,.95)'); m.addColorStop(.16, 'rgba(255,248,226,.35)'); m.addColorStop(1, 'rgba(255,248,226,0)'); g.fillStyle = m; g.fillRect(0, 0, W, hz);
    g.fillStyle = 'rgba(52,48,41,.80)'; g.beginPath(); g.moveTo(0, hz); for (let x = 0; x <= W; x += 16) g.lineTo(x, hz - 9 - 13 * Math.sin(x * .013 + 1) ** 2 - 5 * Math.sin(x * .05)); g.lineTo(W, hz); g.fill(); // βουνά απέναντι
    const s = g.createLinearGradient(0, hz, 0, H); s.addColorStop(0, '#b5ab92'); s.addColorStop(1, '#4c483e'); g.fillStyle = s; g.fillRect(0, hz, W, H - hz);
    for (const [x, y, p, k] of this.glints) { const d = y * (H - hz), sh = .5 + .5 * Math.sin(t * (1.4 + k) + p), near = Math.exp(-(((x * W - mx) / (26 + d * .7)) ** 2)); g.fillStyle = `rgba(255,251,236,${sh * (.10 + .8 * near)})`; g.fillRect(((x * W + t * 5 * k) % W) - 10, hz + d, 8 + d * .22, 1 + d * .018); g.fillStyle = `rgba(50,46,38,${.16 * (1 - sh)})`; g.fillRect((x * 977 % 1) * W, hz + d + 2, 14 + d * .3, 1 + d * .02); }
    const bx = ((t * 4.5) % (W + 120)) - 60, by = hz + 26 + Math.sin(t * 1.1) * 1.6; g.save(); g.translate(bx, by); g.rotate(Math.sin(t * .9) * .025); g.fillStyle = 'rgba(38,33,27,.92)'; g.beginPath(); g.moveTo(-24, -5); g.quadraticCurveTo(-20, 5, 0, 5); g.quadraticCurveTo(20, 5, 28, -8); g.lineTo(-24, -5); g.fill(); g.fillRect(-2, -28, 1.6, 24); g.fillRect(-14, -12, 10, 7); g.beginPath(); g.arc(9, -11, 3, 0, 7); g.fill(); g.fillRect(6.5, -8, 5, 6); g.restore(); // ψαράς που γυρίζει
  }
  update(dt) {
    this.t += dt; if (this.t < this.next) return; this.next = this.t + 1 / 14; const { g } = this, u = this.t - (this.since ?? 0), v = .91 + Math.random() * .09; g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mode === 'sea') { g.translate((Math.random() - .5) * 1.2, (Math.random() - .5) * 1.6); this.#sea(); g.setTransform(1, 0, 0, 1, 0, 0); } else { g.fillStyle = '#fff0d2'; g.fillRect(0, 0, W, H); }
    g.save(); g.translate((Math.random() - .5) * 2, (Math.random() - .5) * 2.4);
    if (this.mode === 'leader') {
      const f = u % 1; g.fillStyle = 'rgba(30,22,16,.55)'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 400, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(25,18,12,.9)'; g.lineWidth = 3; for (const r of [92, 108]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.lineWidth = 1.5; g.stroke();
    }
    if (this.text) { g.fillStyle = 'rgba(22,15,10,.94)'; g.textAlign = 'center'; g.textBaseline = 'middle'; const size = this.mode === 'leader' ? 170 : Math.min(150, 900 / this.text.length); g.font = `800 ${size}px "Sofia Sans Extra Condensed", sans-serif`; g.fillText(this.text, W / 2, H / 2 + size * .05, W * .9); }
    g.restore(); const e = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .62); e.addColorStop(0, 'rgba(50,30,10,0)'); e.addColorStop(1, 'rgba(50,30,10,.55)'); g.fillStyle = e; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(20,12,8,.45)'; g.lineWidth = 1; if (Math.random() < .5) { const x = (Math.sin(this.t * .7) * .4 + .5) * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, H); g.stroke(); }
    g.fillStyle = 'rgba(20,12,8,.7)'; for (let i = Math.random() * 4 | 0; i > 0; i--) g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 2);
    const { f } = this, q = GATE; f.fillStyle = '#574d3f'; f.fillRect(0, 0, q.side, q.side); f.fillStyle = '#17130f'; f.fillRect(q.x - 5, q.y - 5, q.w + 10, q.h + 10); f.drawImage(this.c, q.x, q.y, q.w, q.h); this.texture.needsUpdate = true; this.level = v;
  }
}
