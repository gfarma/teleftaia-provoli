// Η αναγνώριση σώματος. Τρέχει σε worker, ή στην κύρια σελίδα όπου ο browser δεν το επιτρέπει.
export class Pose {
  #lib; #fileset; #model; #last = 0; #on; #lm = {};
  async load({ base, wasm, model, kind, first = 'GPU' }) {
    this.#lib = (await import(/* @vite-ignore */ `${base}vendor/vision_bundle.mjs`)).PoseLandmarker; this.#model = model;
    this.#fileset = { wasmLoaderPath: `${base}vendor/vision_wasm_${kind}.js`, wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
    // Μετρημένο: σε RTX 14 ms, σε ενσωματωμένη Intel πάνω από 100 ms, γιατί ζωγραφίζει και το παιχνίδι. Τότε ελαφραίνει η εικόνα (main.js, relieve).
    for (const d of [first, first === 'CPU' ? 'GPU' : 'CPU']) try { await this.use(d); return this.#on; } catch (e) { console.warn(`tracking on ${d}`, e); }
    throw new Error('no tracking');
  }
  async use(d) {
    if (!this.#lm[d]) {
      // numPoses 2 θα έκοβε την εσωτερική εξομάλυνση (10 με 15 ms) αλλά ψάχνει δεύτερο άνθρωπο σε κάθε καρέ (πάνω από 20 ms). Μετρημένο.
      const lm = await this.#lib.createFromOptions(this.#fileset, { baseOptions: { modelAssetBuffer: new Uint8Array(this.#model.slice(0)), delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
      lm.detectForVideo(new ImageData(new Uint8ClampedArray(320 * 240 * 4).fill(128), 320, 240), 1); this.#lm[d] = lm;
    }
    this.#on = d; this.#last = Math.max(1, this.#last); return d;
  }
  detect(img, ts) {
    this.#last = Math.max(this.#last + 1, Math.round(ts)); const r = this.#lm[this.#on].detectForVideo(img, this.#last), l = r.landmarks[0], w = r.worldLandmarks[0]; let out = null;
    if (l) { out = new Float32Array(33 * 7); for (let k = 0; k < 33; k++) out.set([l[k].x, l[k].y, l[k].z, l[k].visibility, w[k].x, w[k].y, w[k].z], k * 7); }
    r.close?.(); return out;
  }
}
