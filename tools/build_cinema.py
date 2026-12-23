# Κατεβάζει υλικά και αντικείμενα του σινεμά από το Poly Haven (CC0) και τα μικραίνει για τον browser.
# python tools/build_cinema.py <φάκελος εργασίας>
import json, os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W = os.path.abspath(sys.argv[1]); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'cinema'); os.makedirs(OUT, exist_ok=True)
TEX = {'plaster': ('painted_plaster_wall', 1024), 'lime': ('white_rough_plaster', 1024), 'gravel': ('gravel_floor_02', 512), 'linen': ('rough_linen', 512)}
MODELS = {'chair': ('plastic_monobloc_chair_01', .45, 256), 'cat': ('concrete_cat_statue', .25, 256), 'pot': ('planter_pot_clay', .5, 256), 'plant': ('potted_plant_01', .14, 512), 'plant2': ('potted_plant_02', .16, 512), 'stool': ('metal_stool_02', .35, 256), 'bucket': ('wooden_bucket_01', .5, 256), 'lamp': ('industrial_wall_lamp', .5, 256), 'ladder': ('wooden_ladder', .35, 256)}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'static-scene-builder/1.0'}), timeout=60).read()
def files(a): return json.loads(get(f'https://api.polyhaven.com/files/{a}'))
def tex(kv):
    n, (a, size) = kv; f = files(a)
    for key, tag in (('Diffuse', 'color'), ('nor_gl', 'normal')):
        if n == 'linen' and tag == 'color': continue  # μονόχρωμο
        p = f'{W}/{a}_{tag}.jpg'; open(p, 'wb').write(get(f[key]['1k']['jpg']['url'])) if not os.path.exists(p) else None
        Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS).save(f'{OUT}/{n}-{tag}.webp', quality=78 if tag == 'color' else 82, method=6)
    return n
def model(kv):
    n, (a, ratio, size) = kv; d = f'{W}/{a}'; os.makedirs(d, exist_ok=True); g = files(a)['gltf']['1k']['gltf']; src = f'{d}/{a}.gltf'
    if not os.path.exists(src):
        for p, i in g['include'].items(): q = f'{d}/{p}'; os.makedirs(os.path.dirname(q), exist_ok=True); open(q, 'wb').write(get(i['url']))
        open(src, 'wb').write(get(g['url']))
    r = subprocess.run(f'npx gltf-transform optimize "{src}" "{OUT}/{n}.glb" --compress meshopt --texture-compress webp --texture-size {size} --simplify true --simplify-ratio {ratio} --simplify-error 0.02 --instance false', shell=True, capture_output=True, text=True, cwd=os.path.dirname(OUT) + '/..')
    return n + (' ΣΦΑΛΜΑ ' + (r.stderr or r.stdout)[-300:] if r.returncode else '')
with ThreadPoolExecutor(8) as e: print(list(e.map(tex, TEX.items())), list(e.map(model, MODELS.items())))
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))}, 'KB, σύνολο', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024)
