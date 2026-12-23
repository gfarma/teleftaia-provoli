# Φτιάχνει τον αντίπαλο και το γάντι από το Human Base Meshes του Blender Studio (CC0).
# blender -b <human_base_meshes_bundle.blend> --python-exit-code 1 --python tools/build_models.py -- <φάκελος εξόδου>
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix, noise
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
body = bpy.data.objects['GEO-body_male_realistic']
eyes = [bpy.data.objects['GEO-body_male_realistic.eye.L'], bpy.data.objects['GEO-body_male_realistic.eye.R']]
sc = bpy.data.scenes.new('Build'); bpy.context.window.scene = sc
for o in [body, *eyes]:
    m = o.matrix_world.copy(); o.parent = None
    sc.collection.objects.link(o); o.hide_set(False); o.hide_viewport = False
    m.translation.x += 2.2643; o.matrix_world = m
bpy.context.view_layer.update()

def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    only(o); bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mr = body.modifiers[0]; mr.levels = 1
for o in [body, *eyes]: apply_all(o)

# ---- Σκελετός. Οι αρθρώσεις διαβάστηκαν από μπροστινή και πλάγια λήψη.
J = dict(hips=(0, .02, .94), spine=(0, .025, 1.05), chest=(0, .03, 1.19), neck=(0, .012, 1.415), head=(0, -.012, 1.49), top=(0, -.012, 1.68),
         clav=(.02, -.005, 1.355), shoulder=(.183, .012, 1.325), elbow=(.303, .012, 1.115), wrist=(.381, -.062, .874), hand=(.415, -.095, .79),
         hip=(.092, .005, .885), knee=(.155, .0, .48), ankle=(.18, .058, .085), toe=(.225, -.09, .02))
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); sc.collection.objects.link(rig)
only(rig); bpy.ops.object.mode_set(mode='EDIT')
def bone(n, a, b, parent=None, side=1):
    e = arm.edit_bones.new(n); s = Vector((side, 1, 1))
    e.head, e.tail = Vector(J[a]) * s, Vector(J[b]) * s
    if parent: e.parent = arm.edit_bones[parent]
bone('hips', 'hips', 'spine'); bone('spine', 'spine', 'chest', 'hips'); bone('chest', 'chest', 'neck', 'spine')
bone('neck', 'neck', 'head', 'chest'); bone('head', 'head', 'top', 'neck')
for s, k in ((1, 'L'), (-1, 'R')):
    bone('clavicle' + k, 'clav', 'shoulder', 'chest', s); bone('upperarm' + k, 'shoulder', 'elbow', 'clavicle' + k, s)
    bone('forearm' + k, 'elbow', 'wrist', 'upperarm' + k, s); bone('hand' + k, 'wrist', 'hand', 'forearm' + k, s)
    bone('thigh' + k, 'hip', 'knee', 'hips', s); bone('shin' + k, 'knee', 'ankle', 'thigh' + k, s); bone('foot' + k, 'ankle', 'toe', 'shin' + k, s)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
empty = sum(1 for v in body.data.vertices if not v.groups)
print('UNWEIGHTED', empty, 'of', len(body.data.vertices)); assert empty == 0

# ---- Παλάμες έξω: τις καλύπτουν τα γάντια. Μένει λίγος καρπός μέσα στη μανσέτα.
bm = bmesh.new(); bm.from_mesh(body.data)
W, H = Vector(J['wrist']), (Vector(J['hand']) - Vector(J['elbow'])).normalized()
gone = [v for v in bm.verts if (Vector((abs(v.co.x), v.co.y, v.co.z)) - W).dot(H) > .035 and abs(v.co.x) > .3]
bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(body.data); bm.free()

# ---- Χρώμα ανά κορυφή: R = τρίχες (κούρεμα, γένια, φρύδια), G = κοκκίνισμα, B = φυσική σκιά.
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
col = body.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
for v in body.data.vertices:
    x, y, z = v.co; ax = abs(x); hair = 0; red = 0
    if z > 1.44:
        n = noise.noise(v.co * 60) * .006
        # Το μέτωπο αρχίζει στο 1.63, στους κροτάφους και πίσω κατεβαίνει.
        line = 1.622 + n - ss(-.09, -.01, y) * .085 - ss(.02, .09, y) * .03 + ss(.028, .05, ax) * .012 * (1 - ss(-.09, -.03, y))
        hair = ss(line - .004, line + .008, z) * (1 if not (.068 < ax and z < 1.60 and -.03 < y < .035) else 0)
        jaw = ss(1.532, 1.512, z + n) * ss(-.02, -.055, y) * ss(1.44, 1.462, z)
        lip = ss(.034, .024, ax) * ss(.007, .004, abs(z - 1.500)) * ss(-.11, -.125, y)
        hair = max(hair, jaw * .62 * (1 - lip))
        brow = ss(.010, .016, ax) * ss(.052, .044, ax) * ss(.0052, .002, abs(z - (1.594 + .10 * ax - 1.6 * max(0, ax - .036) ** 1.0 * .25))) * ss(-.09, -.105, y)
        hair = max(hair, brow * .85); red = max(lip, ss(.012, .004, ax) * ss(.02, .006, abs(z - 1.54)) * ss(-.13, -.14, y) * .6)
    k = Vector((ax, y, z))
    for p, r in ((J['elbow'], .05), (J['knee'], .06)): red = max(red, .5 * ss(r, r * .4, (k - Vector(p)).length - .03))
    col.data[v.index].color = (hair, red, 1, 1)

# ---- Σορτσάκι: φέτα από το σώμα, φουσκωμένη προς τα έξω και πιο φαρδιά στο τελείωμα.
only(body); bpy.ops.object.duplicate(); shorts = bpy.context.object; shorts.name = 'Shorts'
bm = bmesh.new(); bm.from_mesh(shorts.data)
top, hem = 1.005, .585
def cut(bm, z, above):  # ίσιο κόψιμο, όχι σβήσιμο κορυφών που αφήνει δόντια
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=above, clear_inner=not above)
cut(bm, top, True); cut(bm, hem, False)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .30], context='VERTS')
loose = [f for f in bm.faces if abs(f.calc_center_median().x) > .27 and f.calc_center_median().z > .7]; bmesh.ops.delete(bm, geom=loose, context='FACES')
bm.normal_update()
for _ in range(14): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=False)
bm.normal_update(); add = {}
for v in bm.verts:
    d = (top - v.co.z) / (top - hem); side = math.copysign(1, v.co.x)
    leg = Vector((v.co.x - side * .125, v.co.y - .005, 0)); a = math.atan2(leg.y, leg.x)
    n = Vector((v.normal.x, v.normal.y, 0)).lerp(leg.normalized() if leg.length > .01 else leg, ss(.86, .78, v.co.z))
    fold = math.sin(a * 7 + v.co.z * 9) * .007 * ss(.25, .9, d)
    add[v] = n * (.012 + .034 * ss(.05, 1, d) + fold)
for v, d in add.items():
    x = v.co.x; v.co += d
    if abs(x) > 1e-4 and v.co.z < .80: v.co.x = math.copysign(max(.004, abs(v.co.x) if v.co.x * x > 0 else 0), x)
for _ in range(3): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(shorts.data); bm.free()
a = shorts.data.color_attributes['Color']
for v in shorts.data.vertices:
    side = ss(.03, .018, abs(v.co.y - .01)) * (1 if abs(v.co.x) > .15 else 0)
    band = ss(.955, .96, v.co.z)
    a.data[v.index].color = (max(side, band), 0, 1, 1)

# ---- Μάτια: το χρώμα κουβαλά την κατεύθυνση, ώστε η ίριδα να ζωγραφίζεται στο shader.
for e in eyes:
    xs = [v.co for v in e.data.vertices]; c = sum(xs, Vector()) / len(xs); r = max((p - c).length for p in xs)
    k = e.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in e.data.vertices: d = (v.co - c) / r; k.data[v.index].color = (d.x * .5 + .5, d.z * .5 + .5, -d.y * .5 + .5, 1)
only(eyes[0]); eyes[1].select_set(True); bpy.ops.object.join(); eye = eyes[0]; eye.name = 'Eyes'
eye.vertex_groups.clear(); eye.vertex_groups.new(name='head').add(range(len(eye.data.vertices)), 1, 'REPLACE')
eye.parent = rig; eye.modifiers.new('A', 'ARMATURE').object = rig

# ---- Παπούτσια: τα πόδια λίγο πιο χοντρά και λεία, ως μποτάκι.
only(body); bpy.ops.object.duplicate(); boots = bpy.context.object; boots.name = 'Boots'
bm = bmesh.new(); bm.from_mesh(boots.data)
cut(bm, .235, True)
for _ in range(40): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary and v.co.z < .09], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update()
mv = {v: v.normal * (.008 if v.co.z > .04 else .010) for v in bm.verts}
for v, d in mv.items(): v.co += d; v.co.z = max(v.co.z, 0)
bm.to_mesh(boots.data); bm.free()
a = boots.data.color_attributes['Color']
for v in boots.data.vertices: a.data[v.index].color = (ss(.03, .022, v.co.z) + ss(.215, .222, v.co.z), 0, 1, 1)
bm = bmesh.new(); bm.from_mesh(body.data)  # ό,τι κρύβεται δεν χρειάζεται
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .20 or (.64 < v.co.z < .93 and abs(v.co.x) < .27)], context='VERTS'); bm.to_mesh(body.data); bm.free()

for o, n in ((body, 'Skin'), (shorts, 'Shorts'), (eye, 'Eyes'), (boots, 'Boots')):
    o.data.materials.clear(); m = bpy.data.materials.new(n); o.data.materials.append(m); o.name = n
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (ord(n[1]) / 128, .5, .5, 1)  # διαφορετικά, αλλιώς η συμπίεση τα ενώνει
    for p in o.data.polygons: p.use_smooth = True

def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_all_influences=False, export_materials='EXPORT', export_yup=True)
export([rig, body, shorts, eye, boots], os.path.join(out, 'stathis.raw.glb'))

# ---- Γάντι: αρχή στον καρπό, γροθιά προς +Y, ράχη προς +Z, αντίχειρας προς +X (αριστερό χέρι με την παλάμη κάτω).
def blob(loc, r, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=loc, rotation=rot); o = bpy.context.object; o.scale = r; return o
parts = [blob((0, .105, .008), (.066, .062, .056)), blob((0, .150, .004), (.064, .050, .058)), blob((0, .168, -.020), (.060, .036, .046)),
         blob((0, .125, -.036), (.054, .046, .030)), blob((0, .055, .0), (.047, .05, .044)),
         blob((.060, .085, -.016), (.025, .046, .028), (0, 0, .10)), blob((.050, .128, -.030), (.024, .034, .025), (0, 0, .5))]
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.041, depth=.10, location=(0, .0, 0), rotation=(math.pi / 2, 0, 0)); parts.append(bpy.context.object)
bpy.ops.object.select_all(action='DESELECT')
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); g = bpy.context.object; g.name = 'Glove'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
m = g.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0028
m = g.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 9
bpy.ops.object.convert(target='MESH')
m = g.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 9000 / (2 * len(g.data.polygons))); bpy.ops.object.convert(target='MESH')
for a in list(g.data.color_attributes): g.data.color_attributes.remove(a)
k = g.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
for v in g.data.vertices:
    x, y, z = v.co
    if y < .030: v.co.x *= 1.05; v.co.z *= 1.05
    cuff = ss(.034, .031, y); tape = ss(.021, .018, y) * ss(-.030, -.027, y); seam = ss(.0035, .0012, abs(x - .036 - .1 * (y - .1))) * ss(.05, .06, y) * ss(-.02, -.01, z)
    k.data[v.index].color = (cuff, tape, 1 - .55 * seam, 1)
g.data.materials.clear(); g.data.materials.append(bpy.data.materials.new('Glove'))
for p in g.data.polygons: p.use_smooth = True
export([g], os.path.join(out, 'glove.raw.glb'))
for o in (body, shorts, eye, boots, g): print('MESH', o.name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons))
print('MODELS=OK')
