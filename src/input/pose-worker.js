// Η αναγνώριση έξω από το κύριο νήμα, ώστε η εικόνα να μη κομπιάζει. Επιστρέφουν μόνο αριθμοί.
import { Pose } from './pose.js';
// Το MediaPipe σβήνει το ModuleFactory μετά από κάθε μοντέλο και το import δεν ξανατρέχει ήδη φορτωμένο αρχείο.
self.import = async (url) => { self.ModuleFactory = (await import(/* @vite-ignore */ url)).default; };
const pose = new Pose();
self.onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'load') self.postMessage({ t: 'loaded', on: await pose.load({ ...m, kind: 'module_internal' }) });
    else if (m.t === 'use') self.postMessage({ t: 'using', on: await pose.use(m.on) });
    else { const t0 = performance.now(), pts = pose.detect(m.img, m.ts); self.postMessage({ t: 'pose', pts, ts: m.ts, cap: m.cap, ms: performance.now() - t0 }, pts ? [pts.buffer] : []); }
  } catch (e) { self.postMessage({ t: 'error', message: String(e?.message ?? e) }); }
};
