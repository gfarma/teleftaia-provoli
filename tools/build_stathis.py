# Πλάθει τον Στάθη από το σώμα, τα σχήματα και τα δέρματα του MakeHuman (CC0).
# blender -b --factory-startup --python-exit-code 1 --python tools/build_stathis.py -- <φάκελος υλικών> <φάκελος εξόδου>
# Υλικά: base.obj, rig.json, weights.json, t/<ομάδα>__<σχήμα>.target, x/eyebrows, x/eyelashes
import bpy, bmesh, sys, os, math, json, glob
import numpy as np
from mathutils import Vector, noise
M, out = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--') + 1:][:2]]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

# ---- Ποιος είναι: πενηντάρης, παλιός πυγμάχος. Δυνατός ακόμα, με λίγη κοιλιά, βαρύ λαιμό και σπασμένη μύτη.
OLD, MUSCLE, FAT = .42, .92, .62
SHAPE = {'nose__nose-hump-incr': .45, 'nose__nose-width1-incr': .55, 'nose__nose-width2-incr': .55, 'nose__nose-point-width-incr': .25, 'nose__nose-trans-in': .20, 'nose__nose-flaring-incr': .3, 'asym__asym-nose-2-l': .55, 'asym__asym-nose-1-r': .35, 'asym__asym-jaw-1-l': .30, 'asym__asym-brown-1-r': .40, 'asym__asym-eye-2-l': .25, 'asym__asym-mouth-1-l': .30, 'asym__asym-cheek-1-r': .3,
    'head__head-square': .35, 'head__head-scale-vert-decr': .10, 'head__head-age-incr': .15, 'chin__chin-width-incr': .40, 'chin__chin-prominent-incr': .25, 'chin__chin-height-decr': .12, 'forehead__forehead-temple-incr': .2, 'eyebrows__eyebrows-trans-down': .45, 'eyebrows__eyebrows-trans-forward': .55, 'eyebrows__eyebrows-angle-down': .25,
    'neck__neck-scale-horiz-incr': .42, 'neck__neck-scale-depth-incr': .22, 'neck__neck-back-scale-depth-incr': .30, 'neck__neck-scale-vert-decr': .30, 'torso__torso-muscle-pectoral-incr': .35, 'torso__torso-muscle-dorsi-incr': .55, 'torso__torso-vshape-incr': .25, 'stomach__stomach-tone-incr': .15, 'mouth__mouth-angles-down': .30, 'mouth__mouth-scale-horiz-incr': .15, 'mouth__mouth-laugh-lines-in': .35}
for s in 'lr': SHAPE |= {f'cheek__{s}-cheek-bones-incr': .45, f'cheek__{s}-cheek-inner-decr': .25, f'eyes__{s}-eye-bag-incr': .35, f'eyes__{s}-eye-eyefold-down': .25, f'eyes__{s}-eye-scale-decr': .06, f'ears__{s}-ear-flap-incr': .25, f'ears__{s}-ear-shape-round': .3}
E = 'expression__units__caucasian__'
FACE = dict(blink={'eye-left-closure': 1, 'eye-right-closure': 1}, squint={'eye-left-slit': 1, 'eye-right-slit': 1}, wide={'eye-left-opened-up': 1, 'eye-right-opened-up': 1}, brow={'eyebrows-left-down': 1, 'eyebrows-right-down': 1}, worry={'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1},
    open={'mouth-open': 1}, part={'mouth-parling': 1}, snarl={'nose-left-elevation': 1, 'nose-right-elevation': 1, 'mouth-upward-retraction': .7}, grimace={'mouth-retraction': 1, 'mouth-depression-retraction': .5, 'neck-platysma': .6}, clench={'mouth-compression': .9, 'mouth-depression': .35}, puff={'mouth-protusion': .6, 'mouth-pursing': .5, 'nose-left-dilatation': .8, 'nose-right-dilatation': .8})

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
P = base.copy(); used = 0
for age, wa in (('young', 1 - OLD), ('old', OLD)):
    P += wa * target(f'macrodetails__caucasian-male-{age}')
    for mu, wm in (('maxmuscle', MUSCLE), ('averagemuscle', 1 - MUSCLE)):
        for fat, wf in (('averageweight', 1 - (FAT - .5) * 2), ('maxweight', (FAT - .5) * 2)):
            k = wa * wm * wf; P += k * target(f'macrodetails__universal-male-{age}-{mu}-{fat}') + k * .25 * target(f'macrodetails__proportions__male-{age}-{mu}-{fat}-idealproportions') + k * .22 * target(f'macrodetails__height__male-{age}-{mu}-{fat}-maxheight')
for n, k in SHAPE.items(): P += k * target(n)

rj = json.load(open(f'{M}/rig.json')); jt = {k: np.mean(P[v], 0) for k, v in rj['joints'].items()}; at = lambda b, e='head': jt[rj['bones'][b][e]]
leg = np.linalg.norm(at('upperleg01.L') - at('lowerleg01.L')) + np.linalg.norm(at('lowerleg01.L') - at('foot.L')); K = .80 / leg   # ίδιο πόδι με τις καταγραφές κίνησης
body_v = sorted({v for f, g in zip(F, G) if g == 'body' for v in f}); ground = P[body_v][:, 1].min()
mid = (at('upperleg01.L') + at('upperleg01.R')) / 2
B = lambda p: np.stack([(p[..., 0] - mid[0]) * K, -(p[..., 2] - mid[2]) * K, (p[..., 1] - ground) * K], -1)   # άξονες του Blender, σε μέτρα
print('ΥΨΟΣ', round(B(P[body_v])[:, 2].max(), 3), 'κλίμακα', round(K, 4))

# ---- Σκελετός με τα ονόματα που ξέρει το παιχνίδι
j = {n: Vector(B(at(b, e))) for n, b, e in (('spine', 'spine04', 'head'), ('chest', 'spine02', 'head'), ('neck', 'neck01', 'head'), ('head', 'head', 'head'), ('top', 'head', 'tail'))}
for n, b in (('clav', 'clavicle.L'), ('shoulder', 'upperarm01.L'), ('elbow', 'lowerarm01.L'), ('wrist', 'wrist.L'), ('hip', 'upperleg01.L'), ('knee', 'lowerleg01.L'), ('ankle', 'foot.L')): j[n] = Vector(B(at(b)))
j['hand'] = Vector(B(at('finger3-1.L'))); j['toe'] = Vector(B(at('foot.L', 'tail'))); j['hips'] = Vector((0, j['hip'].y, j['hip'].z + .055))
for n in ('spine', 'chest', 'neck', 'head', 'top'): j[n].x = 0
print('ΑΡΘΡΩΣΕΙΣ', {k: tuple(round(x, 3) for x in v) for k, v in j.items()})
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); sc.collection.objects.link(rig)
def only(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o: x.select_set(True)
    bpy.context.view_layer.objects.active = o[0]
only(rig); bpy.ops.object.mode_set(mode='EDIT')
def bone(n, a, b, parent=None, s=1):
    e = arm.edit_bones.new(n); k = Vector((s, 1, 1)); e.head, e.tail = j[a] * k, j[b] * k
    if parent: e.parent = arm.edit_bones[parent]
bone('hips', 'hips', 'spine'); bone('spine', 'spine', 'chest', 'hips'); bone('chest', 'chest', 'neck', 'spine'); bone('neck', 'neck', 'head', 'chest'); bone('head', 'head', 'top', 'neck')
for s, k in ((1, 'L'), (-1, 'R')):
    bone('clavicle' + k, 'clav', 'shoulder', 'chest', s); bone('upperarm' + k, 'shoulder', 'elbow', 'clavicle' + k, s); bone('forearm' + k, 'elbow', 'wrist', 'upperarm' + k, s); bone('hand' + k, 'wrist', 'hand', 'forearm' + k, s)
    bone('thigh' + k, 'hip', 'knee', 'hips', s); bone('shin' + k, 'knee', 'ankle', 'thigh' + k, s); bone('foot' + k, 'ankle', 'toe', 'shin' + k, s)
bpy.ops.object.mode_set(mode='OBJECT')
par = {k: v['parent'] for k, v in rj['bones'].items()}
OWN = {'root': 'hips', 'spine05': 'hips', 'pelvis': 'hips', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest', 'breast': 'chest', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck', 'head': 'head', 'clavicle': 'clavicle', 'shoulder01': 'clavicle', 'upperarm01': 'upperarm', 'upperarm02': 'upperarm', 'lowerarm01': 'forearm', 'lowerarm02': 'forearm', 'wrist': 'hand', 'upperleg01': 'thigh', 'upperleg02': 'thigh', 'lowerleg01': 'shin', 'lowerleg02': 'shin', 'foot': 'foot'}
def mine(b):
    while b:
        n, _, s = b.partition('.')
        if n in OWN: o = OWN[n]; return o + s if o in ('clavicle', 'upperarm', 'forearm', 'hand', 'thigh', 'shin', 'foot') else o
        b = par[b]
W = {}
for b, l in json.load(open(f'{M}/weights.json'))['weights'].items():
    m = mine(b)
    if m:
        for v, w in l: W.setdefault(v, {}); W[v][m] = W[v].get(m, 0) + w

# ---- Πλέγματα
mats = {}
def mat(n):
    if n not in mats: m = bpy.data.materials.new(n); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (ord(n[1]) / 128, ord(n[0]) / 128, len(n) / 12, 1); mats[n] = m
    return mats[n]
def make(name, coords, faces, uvs=None, weights=None):
    keep = sorted({v for f in faces for v in f}); ix = {v: i for i, v in enumerate(keep)}; me = bpy.data.meshes.new(name); me.from_pydata([tuple(coords[v]) for v in keep], [], [[ix[v] for v in f] for f in faces]); me.update()
    if uvs: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([UVS for f in uvs for UVS in f]).ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat(name))
    if weights:
        for v in keep:
            for b, w in weights(v).items():
                if w > .004: (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([ix[v]], w, 'REPLACE')
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return o, keep
def bake_level(o, lv):
    if lv: m = o.modifiers.new('s', 'SUBSURF'); m.levels = lv; m.uv_smooth = 'PRESERVE_BOUNDARIES'
    only(o); bpy.ops.object.convert(target='MESH'); return o
def coords(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def shapes(o, build):  # κάθε έκφραση υπολογίζεται στο βασικό πλέγμα και περνά από την ίδια λείανση
    o.shape_key_add(name='Basis', from_mix=False); b = coords(o)
    for n, parts in FACE.items():
        d = sum(k * target(E + t) for t, k in parts.items()); q = build(P + d); c = coords(q); assert len(c) == len(b)
        kb = o.shape_key_add(name=n, from_mix=False); kb.data.foreach_set('co', c.ravel()); bpy.data.objects.remove(q)
bf = [(f, t) for f, t, g in zip(F, FT, G) if g == 'body']; bw = lambda v: W.get(v, {'head': 1})
neck_z = (j['neck'].z * .45 + j['head'].z * .55); cz = B(P)[:, 2]
is_head = lambda f: all(W.get(v, {}).get('head', 0) + W.get(v, {}).get('neck', 0) > .5 for v in f)
hf = [x for x in bf if is_head(x[0])]; wrist = j['wrist']; along = (j['hand'] - j['elbow']).normalized(); BP = B(P)
def hidden(f):  # παλάμες μέσα στα γάντια, πέλματα μέσα στα παπούτσια, γοφοί κάτω από το σορτσάκι
    c = Vector(BP[f].mean(0)); a = Vector((abs(c.x), c.y, c.z)); return (a - wrist).dot(along) > .03 and a.x > .3 or c.z < .16
tf = [x for x in bf if not is_head(x[0])]
full, _ = make('Skin', BP, [f for f, _ in bf], [[UV[i] for i in t] for _, t in bf], bw); bake_level(full, 1); full.name = 'Full'
def head(p): o, _ = make('Head', B(p), [f for f, _ in hf], [[UV[i] for i in t] for _, t in hf], bw); return bake_level(o, 1)
H = head(P); shapes(H, head)
T, _ = make('Skin', BP, [f for f, _ in tf], [[UV[i] for i in t] for _, t in tf], bw); bake_level(T, 1)

def cut(bm, z, above): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=above, clear_inner=not above)
def paint(o, fn):
    a = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices: a.data[v.index].color = fn(v.co)
def dup(n): o = full.copy(); o.data = full.data.copy(); sc.collection.objects.link(o); o.name = n; o.data.materials.clear(); o.data.materials.append(mat(n)); return o
# Σορτσάκι από σατέν: φαρδύ, με πιέτες που κρέμονται από το λάστιχο
sh = dup('Shorts'); top = j['hips'].z + .115; hem = j['knee'].z + .075; bm = bmesh.new(); bm.from_mesh(sh.data); cut(bm, top, True); cut(bm, hem, False)
hx = j['hip'].x * 1.25; bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .33], context='VERTS')
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).z) > .008], cuts=1, use_grid_fill=True)
for _ in range(26): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=False)
bm.normal_update(); add = {}; crotch = j['hip'].z - .075
for v in bm.verts:
    d = (top - v.co.z) / (top - hem); s = math.copysign(1, v.co.x); L = Vector((v.co.x - s * hx, v.co.y - j['hip'].y, 0)); a = math.atan2(L.y, L.x)
    n = Vector((v.normal.x, v.normal.y, 0)).lerp(L.normalized() if L.length > .01 else L, ss(crotch + .05, crotch - .04, v.co.z)); q = v.co.copy()
    pleat = (math.sin(a * 11 + 3 * noise.noise(q * 5)) * .009 + noise.noise(Vector((q.x * 14, q.y * 14, q.z * 5))) * .016) * ss(.06, .75, d) + math.sin(a * 34) * .0016 * ss(.10, .16, d) * ss(.5, .2, d)
    add[v] = n * (.009 + .010 * ss(.09, .16, d) + .040 * ss(.2, 1, d) + pleat)
for v, d in add.items():
    x = v.co.x; v.co += d
    if abs(x) > 1e-4 and v.co.z < crotch + .02: v.co.x = math.copysign(max(.004, abs(v.co.x) if v.co.x * x > 0 else 0), x)
    if v.co.z < hem + .001: v.co.z += .010 * math.sin(v.co.x * 40 + v.co.y * 30)
for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(sh.data); bm.free(); paint(sh, lambda c: (max(ss(.028, .02, abs(c.y - j['hip'].y)) * (1 if abs(c.x) > .16 else 0), ss(top - .052, top - .048, c.z), ss(hem + .022, hem + .018, c.z)), ss(top - .052, top - .048, c.z), 1, 1))
# Μποτάκια
bo = dup('Boots'); bm = bmesh.new(); bm.from_mesh(bo.data); cut(bm, .225, True)
for _ in range(34): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary and v.co.z < .085], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update(); mv = {v: v.normal * (.007 if v.co.z > .05 else .011) for v in bm.verts}
for v, d in mv.items(): v.co += d; v.co.z = max(0, v.co.z)
bm.to_mesh(bo.data); bm.free(); toe = j['toe'] - j['ankle']
def boot(c):
    a = Vector((abs(c.x), c.y, c.z)) - j['ankle']; f = a.dot(toe.normalized()); return (max(ss(.026, .020, c.z), ss(.205, .211, c.z)), 0, 1, 1)
paint(bo, boot)
bm = bmesh.new(); bm.from_mesh(T.data); gone = [f for f in bm.faces if (lambda c: ((Vector((abs(c.x), c.y, c.z)) - wrist).dot(along) > .035 and abs(c.x) > .3) or c.z < .19 or (hem + .10 < c.z < top - .05 and abs(c.x) < .30))(f.calc_center_median())]; bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(T.data); bm.free()

# ---- Μάτια: το χρώμα κουβαλά την κατεύθυνση, η ίριδα ζωγραφίζεται στο shader
ef = [(f, t) for f, t, g in zip(F, FT, G) if g in ('helper-l-eye', 'helper-r-eye')]; ey, keep = make('Eyes', BP, [f for f, _ in ef], None, lambda v: {'head': 1}); bake_level(ey, 1); co = coords(ey); L = co[:, 0] > 0
c = np.where(L[:, None], co[L].mean(0), co[~L].mean(0)); r = np.linalg.norm(co - c, axis=1).max(); d = (co - c) / r; a = ey.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
for i in range(len(co)): a.data[i].color = (d[i, 0] * .5 + .5, d[i, 2] * .5 + .5, -d[i, 1] * .5 + .5, 1)
print('ΜΑΤΙ ακτίνα', round(float(r), 4))
# ---- Δόντια και γλώσσα
TE = ('helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue'); tef = [(f, g) for f, g in zip(F, G) if g in TE]
def teeth(p): o, k = make('Teeth', B(p), [f for f, _ in tef], None, lambda v: {'head': 1}); return bake_level(o, 1)
te = teeth(P); ton = {v for f, g in tef if g == 'helper-tongue' for v in f}; tz = BP[sorted(ton)].mean(0); shapes(te, teeth)
# ---- Φρύδια και βλεφαρίδες: ακολουθούν το δέρμα όπως στο MakeHuman (τρεις κορυφές με βάρη και μια μετατόπιση)
def fitted(kind, name, every):
    f = glob.glob(f'{M}/x/{kind}/{name}/*.mhclo')[0]; ob = glob.glob(f'{M}/x/{kind}/{name}/*.obj')[0]; sca = {}; rows = []; on = False
    for l in open(f):
        w = l.split()
        if not w: continue
        if w[0] in ('x_scale', 'y_scale', 'z_scale'): sca[w[0][0]] = (int(w[1]), int(w[2]), float(w[3]))
        elif w[0] == 'verts': on = True
        elif on:
            if len(w) >= 9 and w[0].isdigit(): rows.append([float(x) for x in w[:9]])
            elif len(w) == 1 and w[0].isdigit(): rows.append([float(w[0])] * 3 + [1, 0, 0, 0, 0, 0])
            else: on = False
    A = np.array(rows); I = A[:, :3].astype(int); fs = [[int(x.split('/')[0]) - 1 for x in l.split()[1:]] for l in open(ob) if l.startswith('f ')]
    root = list(range(len(A)))
    def find(x):
        while root[x] != x: root[x] = root[root[x]]; x = root[x]
        return x
    for q in fs:
        for x in q[1:]: root[find(x)] = find(q[0])
    order = {}; fs = [q for q in fs if order.setdefault(find(q[0]), len(order)) % every == 0]
    def place(p):
        s = np.array([abs(p[sca[a][0], i] - p[sca[a][1], i]) / sca[a][2] if a in sca else 1 for i, a in enumerate('xyz')]); return (p[I] * A[:, 3:6, None]).sum(1) + A[:, 6:9] * s
    return fs, place
hairs = [fitted('eyebrows', 'mindfront_eyebrows_03', 1), fitted('eyelashes', 'mindfront_eyelashes_01', 3)]
def lash(p):
    X = [pl(p) for _, pl in hairs]; n0 = len(X[0]); return make('Lashes', B(np.concatenate(X)), hairs[0][0] + [[v + n0 for v in f] for f in hairs[1][0]], None, lambda v: {'head': 1})[0]
la = lash(P); shapes(la, lash)

# Κοινές κάθετες στη ραφή λαιμού, για να μη φαίνεται
for o in (H, T):
    if o is H: continue
    m = o.modifiers.new('n', 'DATA_TRANSFER'); m.object = full; m.use_loop_data = True; m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'NEAREST_POLYNOR'; only(o); bpy.ops.object.modifier_apply(modifier=m.name)
fk = {tuple(np.round(v.co, 4)): v.normal.copy() for v in full.data.vertices}; H.data.normals_split_custom_set_from_vertices([fk.get(tuple(np.round(v.co, 4)), v.normal) for v in H.data.vertices])
bpy.data.objects.remove(full); objs = [H, T, sh, bo, ey, te, la]
for o in objs:
    o.parent = rig; o.modifiers.new('A', 'ARMATURE').object = rig; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); empty = sum(not v.groups for v in o.data.vertices); print('MESH', o.data.materials[0].name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons), 'χωρίς βάρος', empty); assert empty == 0
only(rig, *objs)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'stathis.raw.glb'), use_selection=True, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_all_influences=False, export_yup=True, export_morph=True, export_morph_normal=False, export_morph_tangent=False)
print('STATHIS=OK')
