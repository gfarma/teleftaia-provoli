// Χτυπήματα από αληθινές ηχογραφήσεις. Η μηχανή προβολής, τα τριζόνια και το καμπανάκι φτιάχνονται εδώ.
import { fetchBytes } from './render/load.js';
const FILES = ['head1', 'head2', 'head3', 'head4', 'body1', 'body2', 'body3', 'block1', 'block2', 'block3'];
export class Sound {
  constructor() { this.raw = {}; this.buf = {}; this.last = {}; }
  async load(onBytes) { await Promise.all(FILES.map(async (n) => { this.raw[n] = await fetchBytes(`snd/${n}.wav`, onBytes); })); }
  async start() { // μόνο μετά από πάτημα, αλλιώς το κινητό τον κρατά κλειστό
    if (this.c) { this.c.resume(); return; }
    const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; const c = this.c = new C({ latencyHint: 'interactive' });
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.attack.value = .002; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 19000; this.out.connect(this.tone).connect(c.destination);
    c.resume(); this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.#room(); await Promise.all(FILES.map(async (n) => { if (this.raw[n]) this.buf[n] = await c.decodeAudioData(this.raw[n]); }));
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()));
  }
  #room() {
    const c = this.c, loop = (n, len, fill, gain) => { const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0); fill(d, c.sampleRate); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = gain; s.connect(g).connect(this.out); s.start(); this[n] = { s, g }; };
    loop('motor', 2, (d, r) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / r, p = (t * 24) % 1, k = Math.exp(-p * 26) + .5 * Math.exp(-((p + .55) % 1) * 34); lp += ((Math.random() * 2 - 1) - lp) * .25; d[i] = lp * (k * .8 + .10) + Math.sin(t * 2 * Math.PI * 100) * .03; } }, .16);
    loop('crickets', 4, (d, r) => { for (const [f, rate, ph, a] of [[4300, 2.5, 0, .5], [4720, 2.25, .3, .3], [3950, 2, .7, .22]]) for (let i = 0; i < d.length; i++) { const t = i / r, p = (t * rate + ph) % 1; if (p < .38) d[i] += a * Math.sin(2 * Math.PI * f * t) * Math.max(0, Math.sin(p / .38 * Math.PI * 3)) ** 2 * Math.sin(p / .38 * Math.PI); } }, .022);
  }
  play(kind, vol = 1, pan = 0, rate = 1) {
    if (!this.c) return; const set = FILES.filter((f) => f.startsWith(kind) && this.buf[f]); if (!set.length) return; let n; do n = set[Math.random() * set.length | 0]; while (n === this.last[kind] && set.length > 1); this.last[kind] = n;
    const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = vol; s.connect(g); this.#pan(g, pan); s.start();
  }
  #pan(node, pan) { if (this.c.createStereoPanner) { const p = this.c.createStereoPanner(); p.pan.value = pan; node.connect(p).connect(this.out); } else node.connect(this.out); }
  whoosh(vol = .3, pan = 0, len = .16) { if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(1500, t + len * .6); f.frequency.exponentialRampToValueAtTime(500, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .5); g.gain.linearRampToValueAtTime(0, t + len); s.connect(f).connect(g); this.#pan(g, pan); s.start(t, Math.random()); s.stop(t + len); }
  bell(times = 1) { if (!this.c) return; for (let k = 0; k < times; k++) for (const [r, a, d] of [[1, .5, 2.4], [2.01, .28, 1.6], [2.74, .30, 1.1], [3.76, .18, .7], [5.4, .13, .35], [8.1, .08, .12]]) { const c = this.c, t = c.currentTime + k * .32, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 640 * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * .28, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); } }
  tick() { this.whoosh(.12, 0, .05); }
  daze(x) { if (!this.c) return; const t = this.c.currentTime; this.tone.frequency.setTargetAtTime(19000 * (1 - x) ** 3 + 600, t, .08); this.motor.s.playbackRate.setTargetAtTime(1 - x * .35, t, .15); }
}
