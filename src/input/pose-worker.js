// Βρίσκει τις αρθρώσεις του σώματος, έξω από το κύριο νήμα ώστε η εικόνα να μη κομπιάζει.
// Καμία εικόνα δεν φεύγει από εδώ: επιστρέφουν μόνο αριθμοί.

// Το MediaPipe σβήνει το ModuleFactory μετά από κάθε μοντέλο και το import δεν ξανατρέχει ήδη φορτωμένο αρχείο.
self.import = async (url) => { self.ModuleFactory = (await import(/* @vite-ignore */ url)).default; };

let pose = null, last = 0;

async function load({ base, wasm, model, poses = 1 }) {
  const { PoseLandmarker } = await import(/* @vite-ignore */ `${base}vendor/vision_bundle.mjs`);
  const fileset = {
    wasmLoaderPath: `${base}vendor/vision_wasm_module_internal.js`,
    wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })),
  };
  const make = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: new Uint8Array(model.slice(0)), delegate },
    runningMode: 'VIDEO',
    // Με 2 η βιβλιοθήκη δεν εξομαλύνει την κίνηση, αλλά ψάχνει δεύτερο άνθρωπο σε κάθε καρέ. Μετρημένο: το 1 καθυστερεί
    // 10 με 15 ms από την εξομάλυνση και γλιτώνει πάνω από 20 ms ανά καρέ, οπότε κερδίζει.
    numPoses: poses,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  const blank = new ImageData(new Uint8ClampedArray(320 * 240 * 4).fill(128), 320, 240);
  let on = 'GPU';
  try { pose = await make('GPU'); pose.detectForVideo(blank, 1); }
  catch (e) { console.warn('GPU tracking failed, using CPU', e); on = 'CPU'; pose = await make('CPU'); pose.detectForVideo(blank, 1); }
  last = 1;
  return on;
}

// Από όσους βλέπει, κρατά τον πιο μεγάλο στην εικόνα: τον παίκτη, όχι όποιον περνά από πίσω.
function biggest(list) {
  let best = 0, size = -1;
  list.forEach((l, i) => {
    const s = Math.hypot(l[11].x - l[12].x, l[11].y - l[12].y) + Math.hypot(l[11].x - l[23].x, l[11].y - l[23].y);
    if (s > size) { size = s; best = i; }
  });
  return best;
}

function detect(img, ts) {
  last = Math.max(last + 1, Math.round(ts));
  const r = pose.detectForVideo(img, last);
  if (!r.landmarks.length) { r.close?.(); return null; }
  const i = biggest(r.landmarks), out = new Float32Array(33 * 7);
  r.landmarks[i].forEach((p, k) => {
    const w = r.worldLandmarks[i][k];
    out.set([p.x, p.y, p.z, p.visibility, w.x, w.y, w.z], k * 7);
  });
  r.close?.();
  return out;
}

self.onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'load') self.postMessage({ t: 'loaded', on: await load(m) });
    else {
      const t0 = performance.now();
      const pts = detect(m.img, m.ts);
      m.img.close?.();
      self.postMessage({ t: 'pose', pts, ts: m.ts, cap: m.cap, ms: performance.now() - t0 }, pts ? [pts.buffer] : []);
    }
  } catch (e) { m.img?.close?.(); self.postMessage({ t: 'error', message: String(e?.message ?? e) }); }
};
