# Κόβει τις κινήσεις του παιχνιδιού από καταγραφές αληθινών πυγμάχων (CMU Graphics Lab Motion Capture Database, BVH του B. Hahne).
# python tools/build_moves.py <φάκελος με τα 14_01.bvh κλπ.>
import sys, json, base64, os
import numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from bvh import load
D = sys.argv[1]; LEG = .80; ANKLE = .085; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# (όνομα, αρχείο, επαφή, πριν, μετά, κατεύθυνση σε μοίρες). Διαλέχτηκαν με το μάτι και με την ταχύτητα του χεριού.
STRIKES = [('jab', 'L', 'head', '14_01', 5.08, .62, .18, -47), ('jab', 'L', 'head', '14_01', 15.32, .62, .16, -46), ('jab', 'L', 'head', '14_03', 6.95, .62, .12, -15), ('jab', 'L', 'head', '14_02', 23.27, .62, .12, -22),
    ('cross', 'R', 'head', '14_02', 41.27, .62, .5, -14), ('cross', 'R', 'head', '14_03', 17.20, .62, .5, -40), ('cross', 'R', 'head', '14_03', 36.45, .62, .5, -32), ('cross', 'R', 'head', '14_01', 21.73, .62, .5, -21),
    ('hook', 'L', 'head', '14_01', 24.23, .48, .5, 2), ('hook', 'L', 'head', '15_13', 64.60, .62, .5, 18), ('hook', 'L', 'head', '15_13', 68.25, .62, .5, 18),
    ('hook', 'R', 'head', '15_13', 13.35, .62, .5, -20), ('hook', 'R', 'head', '15_13', 43.50, .62, .5, -20), ('hook', 'R', 'head', '14_02', 37.15, .62, .5, -17),
    ('upper', 'R', 'head', '14_02', 8.43, .62, .5, -20), ('upper', 'R', 'head', '14_03', 25.28, .62, .5, -24), ('upper', 'R', 'head', '14_01', 35.28, .62, .5, 0),
    ('upper', 'L', 'head', '14_01', 19.78, .40, .5, -36), ('upper', 'L', 'head', '15_13', 58.42, .62, .5, 12),
    ('cross', 'R', 'body', '14_03', 27.03, .62, .10, -26), ('jab', 'L', 'body', '14_03', 27.20, .34, .10, -26), ('cross', 'R', 'body', '14_03', 29.13, .62, .12, -26)]
IDLE = [('14_02', 9.1, 12.4, -12), ('14_03', 30.4, 33.2, -29), ('14_02', 2.6, 5.1, -11), ('14_03', 18.0, 20.0, -33), ('14_01', 9.1, 10.9, -40), ('14_03', 12.4, 14.1, -35), ('14_02', 19.1, 20.5, -8), ('14_03', 37.1, 38.7, -29), ('14_03', 34.6, 35.9, -32), ('14_01', 3.3, 4.6, -46), ('14_01', 16.3, 17.5, -46)]
EVADE = [('13_17', 3.55, 5.0, -29), ('13_17', 11.6, 12.9, 0)]
# Παραπάτημα: μεθυσμένο περπάτημα παιγμένο ανάποδα, άρα προς τα πίσω. Πτώση: του τραβούν το χαλί. Σήκωμα: από ανάσκελα ως τη στάση μάχης.
DAZE = [('91_09', 29.0, 30.7, -3), ('91_09', 20.0, 21.7, 9), ('91_09', 15.5, 17.0, -172)]
FALL = [('90_18', .62, 2.1, 0)]; RISE = [('77_18', 1.0, 5.3, 149)]
# Με --train γράφει μια δεύτερη, μεγαλύτερη συλλογή μόνο για την εκπαίδευση της αναγνώρισης (tools/sim-real.mjs). Δεν ανεβαίνει στο παιχνίδι.
TRAIN = '--train' in sys.argv
if TRAIN:
    more = {('cross', 'R'): '14_02 1.42 -3,14_02 13.05 -4,14_02 21.0 -2,14_02 28.2 -30,14_02 31.17 -23,14_02 43.15 -5,14_03 1.58 3,14_03 5.73 -9,14_03 14.68 -39,14_03 43.32 -29,14_01 18.07 -47,14_01 27.7 -8,14_01 31.52 3,15_13 19.1 6,15_13 21.03 6,15_13 22.83 5,13_17 2.0 -9,13_17 8.93 15,13_17 14.62 -3,13_17 37.27 -1,13_18 8.13 0,13_18 12.03 7,13_18 24.22 1',
        ('jab', 'L'): '14_02 2.23 -3,14_02 6.28 -19,14_02 13.27 -3,14_02 16.55 -21,14_02 25.47 -23,14_02 31.45 -23,14_02 43.43 -5,14_03 3.87 0,14_03 41.88 -23,14_03 44.95 -31,14_01 8.3 -52,14_01 32.63 4,14_01 41.22 -17,15_13 51.88 12,15_13 61.75 10,15_13 70.47 7,15_13 72.32 5,15_13 74.42 8',
        ('hook', 'R'): '15_13 15.03 -20,15_13 16.98 -20,15_13 33.9 -20,15_13 45.18 -20,15_13 46.88 -14', ('hook', 'L'): '14_01 37.03 -4,15_13 66.2 18',
        ('upper', 'R'): '14_01 6.68 -48,14_01 19.3 -44,14_01 37.35 -7,14_02 14.95 -7,14_02 18.57 -15,14_03 11.92 -30,14_03 20.67 -26,14_03 29.75 -25,14_03 39.22 -26,14_03 33.92 -32,15_13 39.73 -27,15_13 41.73 -32', ('upper', 'L'): '14_01 13.87 -39,15_13 56.42 16,15_13 60.08 12'}
    STRIKES += [(k, s, 'head', f, float(t), .55, .30, float(h)) for (k, s), l in more.items() for f, t, h in (x.split() for x in l.split(','))]
C = {}
def body(f):
    if f in C: return C[f]
    m = load(f'{D}/{f}.bvh', 2); J, k = m['J'], LEG / m['leg']; P = m['pos'] * k; g = lambda n: P[:, J[n]]
    P[:, :, 1] -= np.percentile(np.minimum(g('LeftFoot')[:, 1], g('RightFoot')[:, 1]), 8) - ANKLE
    C[f] = (m, J, P); return C[f]
def quat(R):  # πίνακας σε x, y, z, w
    w = np.sqrt(np.maximum(1e-9, 1 + R[:, 0, 0] + R[:, 1, 1] + R[:, 2, 2])) / 2
    q = np.stack([(R[:, 2, 1] - R[:, 1, 2]) / (4 * w), (R[:, 0, 2] - R[:, 2, 0]) / (4 * w), (R[:, 1, 0] - R[:, 0, 1]) / (4 * w), w], 1); return q / np.linalg.norm(q, axis=1, keepdims=True)
def cut(f, t0, t1, hd):
    m, J, P = body(f); a, b = int(round(t0 * 60)), int(round(t1 * 60)) + 1; h = np.radians(hd); c, s = np.cos(h), np.sin(h); H = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])  # φέρνει την κατεύθυνση στο +Z
    g = lambda n: P[a:b, J[n]] @ H.T; r = lambda n: quat(H @ m['rot'][a:b, J[n]] @ H.T); un = lambda v: v / np.linalg.norm(v, axis=1, keepdims=True)
    hip = (g('LeftUpLeg') + g('RightUpLeg')) / 2; o = hip[0] * [1, 0, 1]; head = (g('Head') + g('Neck1')) / 2 + np.array([0, .10, .08]); F = [hip - o, r('Hips'), r('Spine1'), r('Head')]
    # Η στροφή γύρω από τον κατακόρυφο: το σώμα κοιτά το +Z όταν H @ R = 1
    F[1:] = [quat(H @ m['rot'][a:b, J[n]]) for n in ('Hips', 'Spine1', 'Head')]
    for x in ('Left', 'Right'):
        S, E, W = g(x + 'Arm'), g(x + 'ForeArm'), g(x + 'Hand'); la = np.linalg.norm(E - S, axis=1, keepdims=True); lb = np.linalg.norm(W - E, axis=1, keepdims=True)
        F += [un(S - g(x + 'Shoulder')), (E - S) / la, (W - E) / lb, S - head]
    for x in ('Left', 'Right'): F += [g(x + 'Foot') - o, un(g(x + 'ToeBase') - g(x + 'Foot'))]
    F.append(head - hip); return np.concatenate(F, 1)
clips = []; data = []
def put(meta, A): meta['at'] = sum(len(x) for x in data); meta['n'] = len(A); clips.append(meta); data.append(A)
for k, s, z, f, t, pre, post, hd in STRIKES: put(dict(type='strike', kind=k, side=s, zone=z, contact=round(pre, 3)), cut(f, t - pre, t + post, hd))
for f, a, b, hd in IDLE: put(dict(type='idle'), cut(f, a, b, hd))
for f, a, b, hd in EVADE: put(dict(type='evade'), cut(f, a, b, hd))
for f, a, b, hd in DAZE:
    X = cut(f, a, b, hd)[::-1].copy()
    o = X[0, [0, 2]].copy()
    for i in (0, 39, 45): X[:, [i, i + 2]] -= o
    put(dict(type='daze'), X)
for f, a, b, hd in FALL: put(dict(type='fall'), cut(f, a, b, hd))
for f, a, b, hd in RISE: put(dict(type='rise'), cut(f, a, b, hd))
A = np.concatenate(data); q = np.round(A * 8000).astype(np.int32); assert np.abs(q).max() < 32767, np.abs(A).max()
raw = q.astype('<i2').tobytes(); os.makedirs(f'{ROOT}/public/moves', exist_ok=True)
json.dump(dict(fps=60, width=A.shape[1], scale=8000, clips=clips, data=base64.b64encode(raw).decode()), open(f'{ROOT}/public/moves/{"train" if TRAIN else "boxing"}.json', 'w'), separators=(',', ':'))
print('κλιπ', len(clips), 'δευτερόλεπτα', round(len(A) / 60, 1), 'πλάτος', A.shape[1], 'KB', len(raw) // 1024)
