# Πλάθει έναν αντίπαλο (stathis, dani, lina) από το σώμα, τα σχήματα και τα δέρματα του MakeHuman (CC0).
# blender -b --factory-startup --python-exit-code 1 --python tools/build_foe.py -- <φάκελος υλικών> <φάκελος εξόδου> <ποιος>
# Υλικά: base.obj, rig.json, weights.json, t/<ομάδα>__<σχήμα>.target, x/eyebrows, x/eyelashes
import bpy, bmesh, sys, os, math, json, glob
import numpy as np
from mathutils import Vector, noise
A_ = sys.argv[sys.argv.index('--') + 1:]; M, out = [os.path.abspath(p) for p in A_[:2]]; WHO = A_[2]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

# ---- Ποιος είναι. Στάθης: πενηντάρης, λίγη κοιλιά, σπασμένη μύτη. Ντάνι: εικοσάρης, ψηλός και στεγνός. Λίνα: τριαντάρα, δεμένη.
# race, sex, OLD (0 νέος, 1 γέρος), MUSCLE, FAT (.5 λεπτός), height, σχήμα, σχήμα ανά πλευρά, φρύδια, βλεφαρίδες (κάθε πόσες), μαλλιά, φανελάκι
def stathis(): return dict(race='caucasian', sex='male', old=.42, muscle=.92, fat=.62, height=.22, brows='mindfront_eyebrows_03', lash=3, hair=None, top=False, shape={'nose__nose-hump-incr': .45, 'nose__nose-width1-incr': .55, 'nose__nose-width2-incr': .55, 'nose__nose-point-width-incr': .25, 'nose__nose-trans-in': .20, 'nose__nose-flaring-incr': .3, 'asym__asym-nose-2-l': .55, 'asym__asym-nose-1-r': .35, 'asym__asym-jaw-1-l': .30, 'asym__asym-brown-1-r': .40, 'asym__asym-eye-2-l': .25, 'asym__asym-mouth-1-l': .30, 'asym__asym-cheek-1-r': .3,
    'head__head-square': .35, 'head__head-scale-vert-decr': .10, 'head__head-age-incr': .15, 'chin__chin-width-incr': .40, 'chin__chin-prominent-incr': .25, 'chin__chin-height-decr': .12, 'forehead__forehead-temple-incr': .2, 'eyebrows__eyebrows-trans-down': .45, 'eyebrows__eyebrows-trans-forward': .55, 'eyebrows__eyebrows-angle-down': .25,
    'neck__neck-scale-horiz-incr': .42, 'neck__neck-scale-depth-incr': .22, 'neck__neck-back-scale-depth-incr': .30, 'neck__neck-scale-vert-decr': .30, 'torso__torso-muscle-pectoral-incr': .35, 'torso__torso-muscle-dorsi-incr': .55, 'torso__torso-vshape-incr': .25, 'stomach__stomach-tone-incr': .15, 'mouth__mouth-angles-down': .30, 'mouth__mouth-scale-horiz-incr': .15, 'mouth__mouth-laugh-lines-in': .35},
    side=lambda s: {f'cheek__{s}-cheek-bones-incr': .45, f'cheek__{s}-cheek-inner-decr': .25, f'eyes__{s}-eye-bag-incr': .35, f'eyes__{s}-eye-eyefold-down': .25, f'eyes__{s}-eye-scale-decr': .06, f'ears__{s}-ear-flap-incr': .25, f'ears__{s}-ear-shape-round': .3})
def dani(): return dict(race='african', sex='male', old=0, muscle=1, fat=.60, height=.55, brows='mindfront_eyebrows_03', lash=2, hair=None, top=False, shape={'torso__torso-vshape-incr': .45, 'torso__torso-muscle-dorsi-incr': .35, 'torso__torso-muscle-pectoral-incr': .25, 'stomach__stomach-tone-incr': .7, 'neck__neck-scale-horiz-incr': .22, 'neck__neck-scale-depth-incr': .12,
    'head__head-scale-vert-decr': .55, 'torso__torso-scale-horiz-incr': .12, 'chin__chin-width-incr': .20, 'chin__chin-prominent-incr': .20, 'nose__nose-width2-incr': .15, 'asym__asym-nose-1-r': .20, 'asym__asym-brown-1-r': .30, 'asym__asym-mouth-1-l': .20, 'eyebrows__eyebrows-trans-down': .15, 'eyebrows__eyebrows-trans-forward': .20}, side=lambda s: {f'cheek__{s}-cheek-bones-incr': .55, f'cheek__{s}-cheek-inner-decr': .30})
def lina(): return dict(race='asian', sex='female', old=.16, muscle=.80, fat=.50, height=.35, brows='mindfront_eyebrows_06', lash=1, hair=True, top=True, shape={'torso__torso-muscle-dorsi-incr': .35, 'stomach__stomach-tone-incr': .5, 'neck__neck-scale-horiz-incr': .12, 'chin__chin-prominent-incr': .10, 'nose__nose-hump-incr': .12, 'nose__nose-width1-incr': .15, 'asym__asym-nose-1-r': .20, 'asym__asym-brown-1-r': .25, 'asym__asym-jaw-1-l': .15, 'eyebrows__eyebrows-trans-down': .15}, side=lambda s: {f'cheek__{s}-cheek-bones-incr': .40, f'cheek__{s}-cheek-inner-decr': .15})
W0 = dict(stathis=stathis, dani=dani, lina=lina)[WHO](); OLD, MUSCLE, FAT, RACE, SEX = (W0[k] for k in ('old', 'muscle', 'fat', 'race', 'sex')); SHAPE = dict(W0['shape'])
for s in 'lr': SHAPE |= W0['side'](s)
E = f'expression__units__{RACE}__'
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
    P += wa * target(f'macrodetails__{RACE}-{SEX}-{age}')
    for mu, wm in (('maxmuscle', MUSCLE), ('averagemuscle', 1 - MUSCLE)):
        for fat, wf in (('averageweight', 1 - (FAT - .5) * 2), ('maxweight', (FAT - .5) * 2)):
            k = wa * wm * wf; P += k * target(f'macrodetails__universal-{SEX}-{age}-{mu}-{fat}') + k * .25 * target(f'macrodetails__proportions__{SEX}-{age}-{mu}-{fat}-idealproportions') + k * W0['height'] * target(f'macrodetails__height__{SEX}-{age}-{mu}-{fat}-maxheight')
if SEX == 'female': P += target('breast__female-young-maxmuscle-averageweight-mincup-maxfirmness') * .8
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
    if v.co.z < hem + .001: v.co.z += .003 * math.sin(v.co.x * 40 + v.co.y * 30)
for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(sh.data); bm.free(); paint(sh, lambda c: (max(ss(.028, .02, abs(c.y - j['hip'].y)) * (1 if abs(c.x) > .16 else 0), ss(top - .052, top - .048, c.z), ss(hem + .022, hem + .018, c.z)), ss(top - .052, top - .048, c.z), 1, 1))
# Φανελάκι: κλειστό ως το λάστιχο, με φαρδιούς ώμους. Τεντώνεται πάνω στο σώμα αντί να το ακολουθεί.
objs2 = []; sx = j['shoulder'].x; inner = 0
if W0['top']:
    to = dup('Top'); bm = bmesh.new(); bm.from_mesh(to.data); cut(bm, top - .03, False); nz = j['neck'].z
    arm_hole = lambda c: abs(c.x) < sx - .012 - .030 * ss(nz - .20, nz - .06, c.z)
    neck_line = lambda c: c.z < (nz - .075 + 5.5 * c.x ** 2 * 1.6 if c.y < j['neck'].y else nz - .045 + 4 * c.x ** 2) or abs(c.x) > .085
    on_top = lambda c: arm_hole(c) and neck_line(c) and c.z < nz + .06
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .009], cuts=1, use_grid_fill=True)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not on_top(f.calc_center_median())], context='FACES')
    left = set(bm.faces); groups = []
    while left:
        st = [left.pop()]; g = [st[0]]
        while st:
            for e in st.pop().edges:
                for q in e.link_faces:
                    if q in left: left.remove(q); st.append(q); g.append(q)
        groups.append(g)
    groups.sort(key=len); bmesh.ops.delete(bm, geom=[f for g in groups[:-1] for f in g], context='FACES')
    for _ in range(45): # λείες άκρες
        E_ = [v for v in bm.verts if v.is_boundary]; new_ = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), Vector()) / max(1, sum(e.is_boundary for e in v.link_edges)) for v in E_}
        for v, c in new_.items(): v.co = v.co.lerp(c, .5)
    for _ in range(14): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=False)
    bm.normal_update(); body = full.closest_point_on_mesh; mv = {}
    for v in bm.verts:
        ok, p, n, _ = body(v.co); out_ = (v.co - p).dot(n); fold = noise.noise(Vector((v.co.x * 9, v.co.y * 9, v.co.z * 26))) * .5 + noise.noise(v.co * 30) * .3; loose = ss(nz - .16, top + .06, v.co.z)
        mv[v] = v.co + n * max(0, .0045 - out_) + n * (.003 + .009 * loose) * (.6 + fold)
    for v, c in mv.items(): v.co = c
    bm.to_mesh(to.data); bm.free()
    only(to); m = to.modifiers.new('w', 'DATA_TRANSFER'); m.object = full; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}; m.vert_mapping = 'POLYINTERP_NEAREST'; m.mix_mode = 'REPLACE'; bpy.ops.object.modifier_apply(modifier='w')   # τα βάρη από εκεί που ακουμπά τώρα
    paint(to, lambda c: (ss(.030, .026, abs(abs(c.x) - .115)) * ss(nz - .10, nz - .14, c.z) * 0, 0, 1, 1)); objs2 = [to]
# Μποτάκια
bo = dup('Boots'); bm = bmesh.new(); bm.from_mesh(bo.data); cut(bm, .225, True)
from mathutils.bvhtree import BVHTree
for s_ in (1, -1):  # η μύτη του παπουτσιού κλείνει πάνω από τα δάχτυλα
    ft = [v for v in bm.verts if v.co.x * s_ > 0 and v.co.z < .078]; hb = bmesh.new()
    for v in ft: hb.verts.new(v.co)
    bmesh.ops.convex_hull(hb, input=hb.verts[:]); hb.normal_update(); tree = BVHTree.FromBMesh(hb)
    for v in ft: v.co = v.co.lerp(tree.find_nearest(v.co)[0], ss(.078, .055, v.co.z))
    hb.free()
for _ in range(16): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary and v.co.z < .085], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update(); mv = {v: v.normal * (.007 if v.co.z > .05 else .011) for v in bm.verts}
for v, d in mv.items(): v.co += d; v.co.z = max(0, v.co.z)
bm.to_mesh(bo.data); bm.free(); toe = j['toe'] - j['ankle']
def boot(c):
    a = Vector((abs(c.x), c.y, c.z)) - j['ankle']; f = a.dot(toe.normalized()); return (max(ss(.026, .020, c.z), ss(.205, .211, c.z)), 0, 1, 1)
paint(bo, boot)
under_top = (lambda c: c.z > top - .06 and abs(c.x) < sx - .05 and c.z < nz - .13) if W0['top'] else (lambda c: False)
json.dump([[UV[i] for i in t] for f, t in tf if (lambda c: (hem + .06 < c.z < top - .04 and abs(c.x) < .30) or under_top(c))(Vector(BP[f].mean(0)))], open(os.path.join(out, WHO + '.covered.json'), 'w'))
bm = bmesh.new(); bm.from_mesh(T.data); gone = [f for f in bm.faces if (lambda c: ((Vector((abs(c.x), c.y, c.z)) - wrist).dot(along) > .035 and abs(c.x) > .3) or c.z < .19 or (hem + .10 < c.z < top - .05 and abs(c.x) < .30) or under_top(c))(f.calc_center_median())]; bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(T.data); bm.free()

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
            elif rows: on = False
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
hairs = [fitted('eyebrows', W0['brows'], 1), fitted('eyelashes', 'mindfront_eyelashes_01', W0['lash'])]
def lash(p):
    X = [pl(p) for _, pl in hairs]; n0 = len(X[0]); return make('Lashes', B(np.concatenate(X)), hairs[0][0] + [[v + n0 for v in f] for f in hairs[1][0]], None, lambda v: {'head': 1})[0]
la = lash(P); shapes(la, lash)
if W0['hair']:  # Κοτσιδάκια κολλητά στο κεφάλι, από το μέτωπο ως έναν κότσο πίσω. Χρώμα: R χωρίστρα, G σκιά στις εσοχές.
    LINE = ([0, .08, .15, .21, .25, .30, .5], [.375, .392, .445, .495, .54, .67, .72])   # ίδια γραμμή μαλλιών με το build_skin.py
    hr = dup('Hair'); bm = bmesh.new(); bm.from_mesh(hr.data); ul = bm.loops.layers.uv.active
    def mask(uv): u, v = (uv.x - .635) / .365, ((1 - uv.y) - .17) / .69; return ss(.0, .045, np.interp(abs(v - .5), *LINE) - u) if u > 0 and 0 <= v <= 1 else 0
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(mask(l[ul].uv) for l in f.loops) <= 0 or f.calc_center_median().z < j['neck'].z], context='FACES')
    while max(e.calc_length() for e in bm.edges) > .0034: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .0030], cuts=1, use_grid_fill=True, smooth=.6)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if min(mask(l[ul].uv) for l in f.loops) <= 0], context='FACES'); bm.normal_update(); mk = {v: min(mask(l[ul].uv) for l in v.link_loops) for v in bm.verts}; ys = [v.co.y for v in bm.verts]; zt = max(v.co.z for v in bm.verts)
    bun = Vector((0, max(ys), zt - .085)); fr = Vector((0, min(ys), zt - .075)); ax = (bun - fr).normalized(); sd = Vector((1, 0, 0)); upv = sd.cross(ax); cc = (bun + fr) / 2; ROWS = 30; put = {}; tint = {}
    for v in bm.verts:
        q = v.co - cc; ang = math.atan2(q.dot(sd), abs(q.dot(upv)) * math.copysign(1, q.dot(upv))) / (2 * math.pi) * ROWS; f = (ang + .5) % 1 * 2 - 1; al = q.dot(ax); e = max(0, 1 - f * f) ** .6; ch = .5 + .5 * math.sin(al * 2 * math.pi / .0105 + abs(f) * 2.6 + (math.pi if f > 0 else 0))
        near = ss(.026, .010, (v.co - bun).length); put[v] = v.normal * (mk[v] * (.0008 + e * (.0042 + .0016 * ch))); tint[v.index] = (ss(.80, .97, abs(f)) * (1 - near), (.45 + .55 * ch) * (.4 + .6 * e), 1 - mk[v], 1)
    for v, d in put.items(): v.co += d
    n0 = len(bm.verts)
    # Κότσος: τρεις τούφες πλεγμένες σε σπείρα
    out_ = Vector((0, 1, .10)).normalized(); e1 = Vector((1, 0, 0)); e2 = out_.cross(e1); TURN = 2.35; N_ = 170; made = []
    def rope(t, k):
        a = t * TURN * 2 * math.pi; R = .0275 * (1 - .70 * t); c = bun + out_ * (.004 + .022 * t ** .8) + (e1 * math.cos(a) + e2 * math.sin(a)) * R; rad = (e1 * math.cos(a) + e2 * math.sin(a)); w = t * 62 + k * 2 * math.pi / 3; return c + rad * .0052 * math.sin(w) + out_ * .0034 * math.sin(2 * w)
    for k in range(3):
        rings = []
        for i in range(N_):
            t = i / (N_ - 1); c = rope(t, k); tg = (rope(min(1, t + .004), k) - rope(max(0, t - .004), k)).normalized(); a = tg.cross(out_).normalized(); b = tg.cross(a); r_ = .0066 * (1 - .25 * t) * (ss(0, .03, t) * .5 + .5) * ss(1.02, .96, t); rings.append([bm.verts.new(c + a * math.cos(x) * r_ + b * math.sin(x) * r_ * .8) for x in [m_ * math.pi / 4 for m_ in range(8)]])
        for p_, q_ in zip(rings, rings[1:]):
            for m_ in range(8): made.append(bm.faces.new((p_[m_], p_[(m_ + 1) % 8], q_[(m_ + 1) % 8], q_[m_])))
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    for v in bm.verts[n0:]: tint[v.index] = (0, .75, 0, 1)
    bmesh.ops.recalc_face_normals(bm, faces=made); bm.to_mesh(hr.data); bm.free(); at_ = hr.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    only(hr); (hr.vertex_groups.get('head') or hr.vertex_groups.new(name='head')).add([v.index for v in hr.data.vertices if not v.groups], 1.0, 'REPLACE')
    for i_, c in tint.items(): at_.data[i_].color = c
    objs2.append(hr)

# Κοινές κάθετες στη ραφή λαιμού, για να μη φαίνεται
for o in (H, T):
    if o is H: continue
    m = o.modifiers.new('n', 'DATA_TRANSFER'); m.object = full; m.use_loop_data = True; m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'NEAREST_POLYNOR'; only(o); bpy.ops.object.modifier_apply(modifier=m.name)
fk = {tuple(np.round(v.co, 4)): v.normal.copy() for v in full.data.vertices}; H.data.normals_split_custom_set_from_vertices([fk.get(tuple(np.round(v.co, 4)), v.normal) for v in H.data.vertices])
bpy.data.objects.remove(full); objs = [H, T, sh, bo, ey, te, la, *objs2]
for o in objs:
    o.parent = rig; o.modifiers.new('A', 'ARMATURE').object = rig; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); empty = sum(not v.groups for v in o.data.vertices); print('MESH', o.data.materials[0].name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons), 'χωρίς βάρος', empty); assert empty == 0
only(rig, *objs)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, WHO + '.raw.glb'), use_selection=True, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_all_influences=False, export_yup=True, export_morph=True, export_morph_normal=False, export_morph_tangent=False)
print('FOE=OK', WHO)
