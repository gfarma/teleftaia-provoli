// Κάμερα → αναγνώριση → αριθμοί. Η εικόνα μένει στη συσκευή: πάει μόνο σε έναν worker της ίδιας σελίδας.
const TRACK_W = 320;

export class Tracker {
  constructor() { this.worker = null; this.stats = { ms: 0, fps: 0, delay: null, on: '', path: '' }; this.onPose = () => {}; this.aspect = 16 / 9; }

  async load(base, wasm, model, first) {
    try { this.stats.on = await this.#inWorker(base, wasm, model, first); }
    catch (e) { // κάποιοι browsers δεν το επιτρέπουν σε worker. Εδώ κατεβαίνει άλλη έκδοση της βιβλιοθήκης.
      console.warn('worker tracking unavailable', e); this.worker?.terminate();
      const { Pose } = await import('./pose.js'), pose = new Pose(); this.stats.on = await pose.load({ base, wasm: await (await fetch(`${base}vendor/vision_wasm_internal.wasm`)).arrayBuffer(), model, kind: 'internal', first }) + ', σελίδα';
      this.worker = { postMessage: (m) => setTimeout(() => { if (m.t !== 'frame') return; try { const t0 = performance.now(); this.#answer({ t: 'pose', pts: pose.detect(m.img, m.ts), ts: m.ts, cap: m.cap, ms: performance.now() - t0 }); } catch (x) { this.#answer({ t: 'error', message: String(x?.message ?? x) }); } }) };
    }
  }
  async #inWorker(base, wasm, model, first) {
    this.worker = new Worker(new URL('./pose-worker.js', import.meta.url), { type: 'module' });
    const on = await new Promise((ok, no) => {
      this.worker.onerror = (e) => { e.preventDefault(); no(new Error(e.message || 'worker')); };
      this.worker.onmessage = ({ data }) => (data.t === 'loaded' ? ok(data.on) : data.t === 'error' && no(new Error(data.message)));
      this.worker.postMessage({ t: 'load', base, wasm, model, first }, [wasm]);
    });
    this.worker.onmessage = ({ data }) => this.#answer(data); return on;
  }

  // Καλείται μόνο από πάτημα του χρήστη.
  async open(video) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NoCamera' });
    this.video = video;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 } } });
    video.srcObject = this.stream; await video.play();
    this.track = this.stream.getVideoTracks()[0]; this.busy = false; this.running = true; this.sent = 0; this.seen = -1;
    this.ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    this.stats.path = video.requestVideoFrameCallback ? 'καρέ' : 'οθόνη'; this.#next();
    document.addEventListener('visibilitychange', this.#wake);
  }
  #wake = async () => { // το iPhone παγώνει την κάμερα όταν αλλάζεις εφαρμογή
    if (document.visibilityState !== 'visible' || !this.running) return;
    try { await this.video.play(); } catch { /* θα φανεί ως χαμένο σώμα */ }
    this.busy = false; if (this.track.readyState === 'ended') { try { document.removeEventListener('visibilitychange', this.#wake); await this.open(this.video); } catch (e) { console.warn(e); } }
  };
  async use(on) { if (this.worker instanceof Worker) { this.worker.postMessage({ t: 'use', on }); this.stats.pure = undefined; } }
  close() { this.running = false; this.stream?.getTracks().forEach((t) => t.stop()); this.video.srcObject = null; document.removeEventListener('visibilitychange', this.#wake); }

  #next() {
    if (!this.running) return; const v = this.video;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((now, meta) => { this.#grab(meta.captureTime ?? null); this.#next(); });
    else requestAnimationFrame(() => { if (v.currentTime !== this.seen) { this.seen = v.currentTime; this.#grab(null); } this.#next(); });
  }
  // Κρατά πάντα το πιο φρέσκο καρέ. Αν η αναγνώριση δουλεύει ακόμα, το σημειώνει και το παίρνει μόλις τελειώσει.
  #grab(captured) {
    const v = this.video; if (!v.videoWidth) return; this.captured = captured; this.fresh = true; if (this.busy) { if (performance.now() - this.sent < 3000) return; }
    this.#send();
  }
  #send() {
    const v = this.video, k = TRACK_W / Math.max(v.videoWidth, v.videoHeight), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k), c = this.ctx;
    if (c.canvas.width !== w || c.canvas.height !== h) { c.canvas.width = w; c.canvas.height = h; } this.aspect = w / h; this.fresh = false; this.busy = true; this.sent = performance.now();
    c.drawImage(v, 0, 0, w, h); const img = c.getImageData(0, 0, w, h);
    if (this.sent - (this.lit ?? 0) > 1000) { this.lit = this.sent; let sum = 0; for (let i = 0; i < img.data.length; i += 404) sum += img.data[i + 1]; this.stats.light = sum / (img.data.length / 404) / 255; }
    this.worker.postMessage({ t: 'frame', img, ts: this.sent, cap: this.captured }, [img.data.buffer]);
  }
  #answer(m) {
    if (m.ms) this.stats.pure = (this.stats.pure ?? m.ms) + (m.ms - (this.stats.pure ?? m.ms)) * .1;
    if (m.t === 'using') { this.stats.on = m.on; return; }
    this.busy = false; if (m.t === 'error') { console.warn('tracking', m.message); this.stats.error = m.message; return; }
    const now = performance.now(), s = this.stats; s.ms += (now - m.ts - s.ms) * .1; if (this.lastAt) s.fps += (1000 / (now - this.lastAt) - s.fps) * .05; this.lastAt = now;
    if (m.cap) s.delay = s.delay === null ? now - m.cap : s.delay + (now - m.cap - s.delay) * .1;
    this.onPose(m.pts, m.ts / 1000, now);
    if (this.fresh && this.running) this.#send();
  }
}
