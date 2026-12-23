# Φτιάχνει το γάντι. blender -b --factory-startup --python-exit-code 1 --python tools/build_glove.py -- <φάκελος εξόδου>
import bpy, sys, os, math
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); bpy.ops.wm.read_factory_settings(use_empty=True)
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True)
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
for o in (g,): print('MESH', o.name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons))
print('MODELS=OK')
