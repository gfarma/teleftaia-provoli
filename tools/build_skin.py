# Δέρμα κάθε αντιπάλου από υλικά του MakeHuman (CC0): χρώμα από φωτογραφικό δέρμα, ανάγλυφο από τις ίδιες του τις ρυτίδες και πόρους, λιπαρότητα από του Mindfront.
# Ό,τι κρύβουν τα ρούχα γίνεται σκέτο χρώμα (<ποιος>.covered.json από το build_foe.py).
# python tools/build_skin.py <φάκελος MakeHuman> <φάκελος covered.json> <φάκελος εξόδου> <ποιος>
import sys, json, numpy as np
from PIL import Image, ImageFilter, ImageDraw
mh, cov, out, who = sys.argv[1:5]; SRC = dict(stathis='x/skins/jartur69_old_slavic_male_with_genitals_and_beard/Jartur_old_Slavic_Male_with_Genitals_and_beard_lsdif.png', dani='sys/skins/young_african_male/young_darkskinned_male_diffuse.png', lina='sys/skins/middleage_asian_female/middleage_lightskinned_female_diffuse2.png')
a = np.asarray(Image.open(f'{mh}/{SRC[who]}').convert('RGB'), np.float32) / 255; N = a.shape[0]; blur = lambda x, r: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
yy, xx = np.mgrid[0:N, 0:N] / N; head = (xx > .635) & (yy > .17) & (yy < .86)
im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
for q in json.load(open(f'{cov}/{who}.covered.json')): d.polygon([(u * N, (1 - v) * N) for u, v in q], fill=255)
m = blur(np.asarray(im, np.float32) / 255, 10); solid = np.asarray(im) > 0; near = np.asarray(im.filter(ImageFilter.MaxFilter(61))) > 0; flat = np.median(a[near & ~solid & ~head], 0); a = a * (1 - m[..., None]) + flat * m[..., None]; a[solid] = flat
lum = a @ [.3, .59, .11]; g = lum[..., None]
def spot(x, y, rx, ry): return np.exp(-(((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2))
flush = .35 * spot(.873, .515, .018, .02) + .22 * spot(.862, .455, .03, .03) + .22 * spot(.862, .575, .03, .03) + .3 * spot(.845, .37, .02, .03) + .3 * spot(.845, .66, .02, .03) + .16 * spot(.38, .09, .16, .05)  # μύτη, μάγουλα, αυτιά, λαιμός
if who == 'stathis':  # λίγο ήλιος, μαλλιά και γένια αλατοπίπερο
    c = np.clip((g + (a - g) * 1.06) * np.array([1.0, .945, .89]), 0, 1) ** 1.10; c = c * (1 - flush[..., None] * np.array([-.02, .30, .32]))
    hair = np.clip((.60 - blur(lum, 4)) * 4.5, 0, 1) * head; tone = (lum ** 1.25 * .80)[..., None] * np.array([1.0, .97, .94]); c = c * (1 - hair[..., None] * .88) + tone * hair[..., None] * .88; amp = 1
elif who == 'dani':  # πιο ζωντανό καφέ, κοντοκουρεμένο κεφάλι με καθαρή γραμμή
    hair = np.clip((.20 - blur(lum, 3)) * 14, 0, 1) * head; c = np.clip((g + (a - g) * .84) * np.array([1.16, 1.22, 1.24]), 0, 1); c = c * (1 - flush[..., None] * np.array([-.10, .06, .08])); rng = np.random.default_rng(3); curl = blur(rng.random((N, N)), 1.1); curl = np.clip((curl - .5) * 5 + .5, 0, 1)
    c = c * (1 - hair[..., None]) + (np.array([.060, .050, .045]) + curl[..., None] * np.array([.075, .066, .06])) * hair[..., None]; amp = 1.5
else:  # μαύρα μαλλιά τραβηγμένα πίσω
    v = np.clip((yy - .17) / .69, 0, 1); u = (xx - .635) / .365; line = np.interp(np.abs(v - .5), [0, .08, .15, .21, .25, .30, .5], [.375, .392, .445, .495, .54, .67, .72]) + .012; rng = np.random.default_rng(5)
    streak = np.asarray(Image.fromarray((rng.random((N, N // 24)) * 255).astype('uint8')).resize((N, N), Image.BICUBIC), np.float32) / 255; hair = np.clip((line - u + (streak - .5) * .055) / .03, 0, 1) * head * (u > .0)
    c = np.clip((g + (a - g) * 1.02) * np.array([.985, .925, .87]), 0, 1) ** 1.12; c = c * (1 - flush[..., None] * np.array([-.02, .20, .20])); c = c * (1 - hair[..., None] * .96) + (np.array([.045, .036, .032]) + streak[..., None] * .05) * hair[..., None] * .96; amp = 1.15
Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')).save(f'{out}/{who}-skin.webp', quality=88, method=6)
h = np.zeros_like(lum)
for r, k in ((1.2, .55), (3, .8), (8, 1.0), (20, .7)): h += k * (lum - blur(lum, r))
h *= amp * (1 - (.45 if who == 'stathis' else .9) * hair)
if who == 'dani': h += (curl - .5) * .10 * hair
h = np.clip(h, -.12, .12)
gx = np.gradient(h, axis=1); gy = np.gradient(h, axis=0); k = np.where(head, 5.5, 4.0); nx, ny = -gx * k, gy * k; n = 1 / np.sqrt(1 + nx ** 2 + ny ** 2)
spec = np.asarray(Image.open(f'{mh}/x/skins/mindfront_aksel_skin/Aksel_Skin_SPEC.png').convert('L').resize((N, N)), np.float32) / 255; oil = np.clip(.5 + (spec - np.median(spec[head])) * 1.6, 0, 1) * (1 - hair)
Image.fromarray((np.stack([nx * n * .5 + .5, ny * n * .5 + .5, oil], -1).clip(0, 1) * 255).astype('uint8')).save(f'{out}/{who}-relief.webp', quality=86, method=6)
print('SKIN=OK', who, a.shape, 'hair', hair.mean().round(3), 'covered', solid.mean().round(3))
