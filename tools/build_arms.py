# Τα χέρια του παίκτη, από το σώμα του MakeHuman (CC0): μπράτσο και πήχης με σωστή ανατομία και δύο κόκαλα στρέψης.
# blender -b --factory-startup --python-exit-code 1 --python tools/build_arms.py -- <φάκελος υλικών> <φάκελος εξόδου>
import bpy, sys, os, json
import numpy as np
from mathutils import Vector
M, out = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--') + 1:][:2]]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
V, UV, F, FT, G = [], [], [], [], []; grp = ''
for l in open(f'{M}/base.obj'):
    w = l.split()
    if not w: continue
    if w[0] == 'v': V.append([float(x) for x in w[1:4]])
    elif w[0] == 'vt': UV.append([float(x) for x in w[1:3]])
    elif w[0] == 'g': grp = w[1]
    elif w[0] == 'f': q = [x.split('/') for x in w[1:]]; F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q]); G.append(grp)
base = np.array(V)
def target(n):
    d = np.zeros_like(base); a = np.array([[float(x) for x in l.split()] for l in open(f'{M}/t/{n}.target') if l.strip() and l[0] not in '#"'])
    if not len(a): print('ΑΔΕΙΟ', n); return d   # μερικά σχήματα του MakeHuman δεν αλλάζουν τίποτα
    d[a[:, 0].astype(int)] = a[:, 1:4]; return d
P = base.copy(); OLD, MUSCLE = .12, .80
for age, wa in (('young', 1 - OLD), ('old', OLD)):
    P += wa * target(f'macrodetails__caucasian-male-{age}')
    for mu, wm in (('maxmuscle', MUSCLE), ('averagemuscle', 1 - MUSCLE)): P += wa * wm * target(f'macrodetails__universal-male-{age}-{mu}-averageweight')
rj = json.load(open(f'{M}/rig.json')); jt = {k: np.mean(P[v], 0) for k, v in rj['joints'].items()}; at = lambda b, e='head': jt[rj['bones'][b][e]]
S, E, W = at('upperarm01.L'), at('lowerarm01.L'), at('wrist.L'); K = .53 / (np.linalg.norm(E - S) + np.linalg.norm(W - E)); B = lambda p: np.stack([(p[..., 0] - S[0]) * K, -(p[..., 2] - S[2]) * K, (p[..., 1] - S[1]) * K], -1)
wt = json.load(open(f'{M}/weights.json'))['weights']; G4 = {'clavicle.L': 'upper1', 'shoulder01.L': 'upper1', 'upperarm01.L': 'upper1', 'upperarm02.L': 'upper2', 'lowerarm01.L': 'fore1', 'lowerarm02.L': 'fore2', 'wrist.L': 'fore2'}; Wt = {}
for b, l in wt.items():
    if b in G4:
        for v, w in l: Wt.setdefault(v, {}); Wt[v][G4[b]] = Wt[v].get(G4[b], 0) + w
BP = B(P); s, e, w = (Vector(B(x)) for x in (S, E, W)); u, f = (e - s).normalized(), (w - e).normalized()
def keep(q): c = Vector(BP[q].mean(0)); return all(sum(Wt.get(v, {}).values()) > .55 for v in q) and (c - s).dot(u) > -.045 and (c - w).dot(f) < .012
FF = [(q, t) for q, t, g in zip(F, FT, G) if g == 'body' and BP[q].mean(0)[0] > 0 and keep(q)]; ks = sorted({v for q, _ in FF for v in q}); ix = {v: i for i, v in enumerate(ks)}
me = bpy.data.meshes.new('Arm'); me.from_pydata([tuple(BP[v]) for v in ks], [], [[ix[v] for v in q] for q, _ in FF]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([UV[i] for _, t in FF for i in t]).ravel()); o = bpy.data.objects.new('Arm', me); sc.collection.objects.link(o); m = bpy.data.materials.new('Arm'); me.materials.append(m)
for v in ks:
    t = sum(Wt[v].values())
    for b, x in Wt[v].items(): (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([ix[v]], x / t, 'REPLACE')
d = o.modifiers.new('s', 'SUBSURF'); d.levels = 2; d.uv_smooth = 'PRESERVE_BOUNDARIES'; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); me = o.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); sc.collection.objects.link(rig); bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for n, a, b in (('upper1', s, s.lerp(e, .5)), ('upper2', s.lerp(e, .5), e), ('fore1', e, e.lerp(w, .5)), ('fore2', e.lerp(w, .5), w), ('end', w, w + f * .05)): x = arm.edit_bones.new(n); x.head, x.tail = a, b
bpy.ops.object.mode_set(mode='OBJECT'); o.parent = rig; o.modifiers.new('A', 'ARMATURE').object = rig; o.select_set(True)
print('ΧΕΡΙ', len(me.vertices), 'κορυφές, μπράτσο', round((e - s).length, 3), 'πήχης', round((w - e).length, 3)); bpy.ops.export_scene.gltf(filepath=f'{out}/arm.raw.glb', use_selection=True, export_format='GLB', export_animations=False, export_yup=True); print('ARMS=OK')
