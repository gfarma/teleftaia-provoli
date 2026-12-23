# Διαβάζει καταγραφές κίνησης BVH και βρίσκει θέσεις και στροφές όλων των αρθρώσεων. Άξονες: y πάνω, z μπροστά, x αριστερά.
import numpy as np
def load(path, step=2):
    L = open(path).read().split('\n'); names, par, off, ch, stack = [], [], [], [], []; i = 0; end = False
    while 'MOTION' not in L[i]:
        w = L[i].split(); i += 1
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(stack[-1] if stack else -1); cur = len(names) - 1
        elif w[0] == 'End': end = True
        elif w[0] == '{': stack.append(-9 if end else cur)
        elif w[0] == '}': end = False if stack.pop() == -9 else end
        elif w[0] == 'OFFSET' and not end: off.append([float(x) for x in w[1:4]])
        elif w[0] == 'CHANNELS': ch.append(int(w[1]))
    dt = float(L[i + 2].split()[-1]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:] if l.strip()])[1::step]  # το πρώτο καρέ είναι στάση T
    off = np.array(off); n = len(D); pos = np.zeros((n, len(names), 3)); rot = np.zeros((n, len(names), 3, 3)); c = 0
    def ax(a, k):
        s, q = np.sin(np.radians(a)), np.cos(np.radians(a)); o, z = np.ones(n), np.zeros(n)
        return np.stack({'x': [o, z, z, z, q, -s, z, s, q], 'y': [q, z, s, z, o, z, -s, z, q], 'z': [q, -s, z, s, q, z, z, z, o]}[k], 1).reshape(n, 3, 3)
    for j in range(len(names)):
        if ch[j] == 6: t = D[:, c:c + 3]; c += 3
        R = ax(D[:, c], 'z') @ ax(D[:, c + 1], 'y') @ ax(D[:, c + 2], 'x'); c += 3; p = par[j]
        if p < 0: pos[:, j], rot[:, j] = t, R
        else: rot[:, j] = rot[:, p] @ R; pos[:, j] = pos[:, p] + rot[:, p] @ off[j]
    J = {k: i for i, k in enumerate(names)}
    leg = np.linalg.norm(off[J['LeftLeg']]) + np.linalg.norm(off[J['LeftFoot']])
    return dict(J=J, pos=pos, rot=rot, off=off, fps=1 / (dt * step), leg=leg)
