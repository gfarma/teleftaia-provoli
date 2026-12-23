# Εκπαιδεύει το δίκτυο που ξεχωρίζει ευθεία, κροσέ, άπερκατ και «τίποτα». Μόνο numpy.
# python tools/train_kind.py <δεδομένα από το dump_kind> <έξοδος .js> [--hold κλιπ%5,αρχείο,αρχείο]   Με --hold αφήνει έξω γροθιές και κάμερες που δεν θα δει ποτέ, για τίμια μέτρηση.
import os, sys, base64, time
os.environ.setdefault('OPENBLAS_NUM_THREADS', '4')  # αφήνει τον υπολογιστή να αναπνέει
import numpy as np
src, out = sys.argv[1:3]; hold = sys.argv[sys.argv.index('--hold') + 1] if '--hold' in sys.argv else ''; rng = np.random.default_rng(3); S, W = 10, 15
X = np.fromfile(src + '.x', '<f4').reshape(-1, S * W); M = np.fromfile(src + '.m', '<i2').reshape(-1, 6); fi, kind, dt, span, clip = M[:, 0], M[:, 1], M[:, 2], np.maximum(M[:, 3], 120), M[:, 4]
pos = (kind < 3) & (dt >= -.80 * span) & (dt <= 45); skip = (kind < 3) & ~pos & (((dt < -.80 * span) & (dt > -1.7 * span)) | ((dt > 45) & (dt < 110))); y = np.where(pos, kind, 3); use = ~skip & np.isfinite(X).all(1)
if hold: g, *fs = [int(v) for v in hold.split(',')]; use &= ~np.isin(fi, fs) & ~((clip > 0) & (clip % 5 == g) & (np.abs(dt) < 900))
X, y = X[use], y[use]; mean = X.mean(0); std = X.std(0) + .05; ids = [np.flatnonzero(y == k) for k in range(4)]; print('δείγματα ανά είδος', [len(i) for i in ids], flush=True)
sizes = [S * W, 64, 32, 4]; P = [(rng.normal(0, np.sqrt(2 / a), (b, a)).astype('f4'), np.zeros(b, 'f4')) for a, b in zip(sizes, sizes[1:])]; mo = [[np.zeros_like(q) for q in p] for p in P]; ve = [[np.zeros_like(q) for q in p] for p in P]; N = 512; share = [.22, .17, .17, .44]; IT = 3600; t0 = time.time(); el = 0
for it in range(1, IT + 1):
    i = np.concatenate([rng.choice(ids[k], int(N * share[k])) for k in range(4)]); x = X[i].reshape(-1, S, W).astype('f4'); t = y[i]; n = len(i)
    sp = rng.uniform(.80, 1.25, (n, 1)).astype('f4'); pp = np.clip(np.arange(S)[None] * sp, 0, S - 1.001); q = pp.astype(int); u = (pp - q)[..., None]; r = np.arange(n)[:, None]; x = x[r, q] * (1 - u) + x[r, np.minimum(q + 1, S - 1)] * u   # πιο γρήγορες και πιο αργές γροθιές
    c = [0, 1, 2, 3, 10, 11]; x[..., c] *= rng.uniform(.84, 1.18, (n, 1, 1)); x[..., [1, 3, 11]] += rng.normal(0, .12, (n, 1, 1)); x[..., [0, 2, 10]] += rng.normal(0, .07, (n, 1, 1)); x[..., 4:10] *= rng.uniform(.88, 1.12, (n, 1, 1)); x[..., 12:14] += rng.normal(0, .08, (n, 1, 2)); x += rng.standard_normal(x.shape, 'f4') * .02; x[..., 14] *= (rng.random((n, 1)) > .15)
    a = [np.clip((x.reshape(n, -1) - mean) / std, -5, 5).astype('f4')]; masks = []
    for l, (w, b) in enumerate(P):
        z = a[-1] @ w.T + b
        if l < 2: z = np.maximum(z, 0); m = (rng.random(z.shape) > .12) / .88; masks.append(m); z = (z * m).astype('f4')
        a.append(z)
    e = np.exp(a[-1] - a[-1].max(1, keepdims=True)); p = e / e.sum(1, keepdims=True); tg = np.full((n, 4), .02, 'f4'); tg[np.arange(n), t] = .94; g = (p - tg) / n; el = .98 * el + .02 * (p.argmax(1) != t).mean() if it > 1 else .5; lr = 2.4e-3 * min(1, it / 200) * (.5 + .5 * np.cos(np.pi * it / IT)) + 1e-5
    for l in (2, 1, 0):
        w, b = P[l]; G = [g.T @ a[l] + 3e-5 * w, g.sum(0)]; g = (g @ w)
        if l: g = g * (a[l] > 0) * masks[l - 1]
        for k in (0, 1): mo[l][k] = .9 * mo[l][k] + .1 * G[k]; ve[l][k] = .999 * ve[l][k] + .001 * G[k] ** 2; P[l][k][...] -= lr * (mo[l][k] / (1 - .9 ** it)) / (np.sqrt(ve[l][k] / (1 - .999 ** it)) + 1e-8)
    if it % 900 == 0: print(it, 'λάθος στην εκπαίδευση %.3f' % el, round(time.time() - t0), 's', flush=True)
def pack(v): k = float(np.abs(v).max()) / 32000 or 1; return f"q('{base64.b64encode(np.round(v / k).astype('<i2').tobytes()).decode()}',{k:.9g})"
open(out, 'w', newline='\n').write("// Παράγεται από το tools/train_kind.py. Μην το πειράζεις με το χέρι.\nconst q = (s, k) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Float32Array.from(new Int16Array(u.buffer), (v) => v * k); };\nexport default { mean: " + pack(mean) + ", std: " + pack(std) + ", layers: [" + ', '.join('{ w: ' + pack(w.ravel()) + ', b: ' + pack(b) + ' }' for w, b in P) + "] };\n"); print('TRAIN=OK')
