# Πλάθει το γάντι από μαθηματικά σχήματα (signed distance fields) και το γράφει ως GLB, σε λεπτομερές (δικό σου) και ελαφρύ (αντιπάλου).
# python tools/build_glove.py <φάκελος εξόδου>    Αρχή στον καρπό, γροθιά προς +Y, ράχη προς +Z, αντίχειρας προς +X. Μέτρα.
import sys, json, struct, numpy as np
from skimage.measure import marching_cubes
out = sys.argv[1]; VOX = .00165
ax = [np.arange(a, b, VOX, dtype=np.float32) for a, b in ((-.092, .112), (-.118, .232), (-.092, .082))]; X, Y, Z = np.meshgrid(*ax, indexing='ij')
smin = lambda a, b, k: (lambda h: b + (a - b) * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1)); smax = lambda a, b, k: -smin(-a, -b, k)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def box(x, y, z, c, h, r): q = [np.abs(v - k) - (e - r) for v, k, e in zip((x, y, z), c, h)]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def ell(x, y, z, c, r): p = [(v - k) / e for v, k, e in zip((x, y, z), c, r)]; k0 = np.sqrt(sum(v * v for v in p)); k1 = np.sqrt(sum((v / e) ** 2 for v, e in zip(p, r))); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(a, b, ra, rb): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1); return np.sqrt((X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2 + (Z - a[2] - t * d[2]) ** 2) - (ra + (rb - ra) * t)
# Ράχη: ένα χοντρό μαξιλάρι που διπλώνει πάνω από τις αρθρώσεις
bend = np.maximum(Y - .088, 0); zb = Z + 3.1 * bend ** 2 - .004; pad = smin(box(X, Y, zb, (-.003, .118, .012), (.0585, .082, .038), .034), ell(X, Y, zb, (-.003, .150, .012), (.061, .055, .044)), .020)
fingers = cap((-.036, .158, -.041), (.030, .160, -.041), .031, .030); palm = box(X, Y, Z, (-.002, .088, -.026), (.044, .055, .022), .018); hand = smin(smin(pad, palm, .014), fingers, .0075)
# Αντίχειρας: ακολουθεί το πλάι και γυρίζει μπροστά, με πτυχή στη ρίζα και λουράκι που τον κρατά
thumb = smin(cap((.044, .040, -.010), (.064, .086, -.024), .0235, .0250), cap((.064, .086, -.024), (.051, .142, -.040), .0250, .0205), .010); body = smin(hand, thumb, .0045); body = smin(body, box(X, Y, Z, (.040, .121, -.024), (.018, .011, .007), .005), .004)
# Μανσέτα με φαρδύ λουρί
rr = np.sqrt((X / 1.10) ** 2 + (Z / .96) ** 2); flare = .0375 + .0055 * step(.0, -.085, Y) + .004 * step(.0, .05, Y); cuff = smax(rr - flare, np.maximum(-.088 - Y, Y - .062), .006); body = smin(body, cuff, .017)
strap = smax(rr - flare - .0040, np.maximum(-.066 - Y, Y + .020), .0028); flap = smax(rr - flare - .0068, smax(smax(-.062 - Y, Y + .024, .004), np.abs(X + .006) - .020, .005), .003); flap = np.where(Z > 0, flap, 1); inner = rr - .0315
soft = np.sin(X * 95 + Y * 40) * np.sin(Y * 70 - Z * 60) * .0007 + np.sin(X * 33) * np.sin(Y * 41 + 1) * .0010; body = body + soft * step(.02, .07, Y)
# Ζάρες εκεί που λυγίζει: ρίζα αντίχειρα, παλάμη, πάνω από τον καρπό
crease = np.sin((Y + .35 * np.abs(X) + .004 * np.sin(X * 160)) * 520) * .0011 * np.exp(-((Y - .052) / .016) ** 2) + np.sin((X * .8 + Y) * 430) * .0009 * np.exp(-(((X - .040) / .016) ** 2 + ((Y - .062) / .020) ** 2 + ((Z + .012) / .03) ** 2)) + np.sin(X * 520) * .0007 * np.exp(-((Y - .128) / .012) ** 2) * step(-.02, -.045, Z); body += crease
# Ραφές: αυλάκι και κορδονάκι (ρέλι) όπου ενώνονται τα κομμάτια δέρματος
seamA = Z + 3.1 * bend ** 2 + .020 - .10 * np.maximum(.09 - Y, 0); onA = (X < .028) | (Y > .168); dA = np.sqrt(body ** 2 + seamA ** 2) - .0021 + np.where(onA & (Y > .046) & (Y < .212), 0, .03); seamB = Y - .047; dB = np.sqrt(body ** 2 + seamB ** 2) - .0019; seamD = X - .002 + .10 * (Y - .12); onD = (Z > .0) & (Y > .052) & (Y < .150)
groove = .0014 * np.exp(-(seamD / .0016) ** 2) * onD + .0012 * np.exp(-(seamA / .0045) ** 2) * onA * (Y > .046) + .0010 * np.exp(-(seamB / .0040) ** 2); shell = body + groove; pipe = np.minimum(dA, dB); shell = smin(shell, pipe, .0010); shell = smin(shell, strap, .0012); shell = np.minimum(shell, flap); wrap = smax(rr - .0335 - .0007 * np.sin(Y * 900 + X * 60), np.maximum(-.108 - Y, Y + .07), .003); full = np.minimum(np.where((Y < -.05), np.maximum(shell, -inner * 1.0 - .0), shell), wrap)
v, f, n, _ = marching_cubes(full, 0, spacing=(VOX,) * 3); v += [a[0] for a in ax]; f = f[:, ::-1] if np.dot(np.cross(v[f[0, 1]] - v[f[0, 0]], v[f[0, 2]] - v[f[0, 0]]), n[f[0, 0]]) < 0 else f; n = n / np.linalg.norm(n, axis=1, keepdims=True)
c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); vol = (v[f[:, 0]] * c).sum() / 6; f = f if vol > 0 else f[:, ::-1]; ctr = v.mean(0)
if ((v - ctr) * n).sum(1).mean() < 0: n = -n
def at(F): i = np.clip(np.round((v - [a[0] for a in ax]) / VOX).astype(int), 0, np.array(F.shape) - 1); return F[i[:, 0], i[:, 1], i[:, 2]]
# Χρώμα: R μανσέτα, G λουρί και επίδεσμος (.5 και 1), B σκιά στις ραφές, A ρέλι
isw = at(wrap) < .0009; iss = (np.minimum(at(strap), at(flap)) < .0011) & ~isw; isp = (at(pipe) < .0011) & ~iss & ~isw; cuffy = step(.050, .046, v[:, 1]); near = np.minimum(np.abs(at(body)) * 0 + np.where(at(onA.astype(np.float32)) > 0, np.abs(at(seamA)), 9), np.abs(at(seamB))); near = np.minimum(near, np.where(at(onD.astype(np.float32)) > 0, np.abs(at(seamD)), 9)); junction = np.clip((at(smin(hand, thumb, .0045)) - np.minimum(at(hand), at(thumb))) * -900, 0, 1)
col = np.stack([cuffy, np.where(isw, 1, np.where(iss, .5, 0)), 1 - .55 * np.exp(-(near / .0042) ** 2) - .35 * junction, isp.astype(float)], 1).clip(0, 1)
print('κορυφές', len(v), 'τρίγωνα', len(f), 'διαστάσεις', np.ptp(v, axis=0).round(3))
V = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype('<f4'); N = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1).astype('<f4'); C = (col * 255).round().astype('u1'); I = f.astype('<u4').ravel()  # άξονες glTF
parts = [V.tobytes(), N.tobytes(), C.tobytes(), I.tobytes()]; off = np.cumsum([0] + [len(p) for p in parts]); g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'Glove'}], 'materials': [{'name': 'Glove'}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2}, 'indices': 3, 'material': 0}]}], 'buffers': [{'byteLength': int(off[-1])}], 'bufferViews': [{'buffer': 0, 'byteOffset': int(off[i]), 'byteLength': len(p), 'target': 34963 if i == 3 else 34962} for i, p in enumerate(parts)],
    'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(V), 'type': 'VEC3', 'min': V.min(0).tolist(), 'max': V.max(0).tolist()}, {'bufferView': 1, 'componentType': 5126, 'count': len(V), 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5121, 'normalized': True, 'count': len(V), 'type': 'VEC4'}, {'bufferView': 3, 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'}]}
j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4); b = b''.join(parts); b += b'\0' * (-len(b) % 4); open(f'{out}/glove.raw.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(b)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(b), b'BIN\0') + b); print('GLOVE=OK')
