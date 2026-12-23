# Δέρμα του Στάθη από τα MakeHuman Skins 02 (CC0): χρώμα από του jartur69 (παλιός Σλάβος), ανάγλυφο από τις ίδιες του τις ρυτίδες και πόρους, λιπαρότητα από του Mindfront.
# python tools/build_skin.py <φάκελος skins> <φάκελος εξόδου>
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1:3]; A = Image.open(f'{src}/jartur69_old_slavic_male_with_genitals_and_beard/Jartur_old_Slavic_Male_with_Genitals_and_beard_lsdif.png').convert('RGB')
a = np.asarray(A, np.float32) / 255; N = a.shape[0]; blur = lambda x, r: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
yy, xx = np.mgrid[0:N, 0:N] / N; lum = a @ [.3, .59, .11]; head = (xx > .635) & (yy > .17) & (yy < .86)
# Λίγο ήλιος: πιο ζεστό, πιο ζωντανό. Τα γένια σκουραίνουν ελάχιστα, μένουν γκρίζα.
sat = 1.06; g = lum[..., None]; c = g + (a - g) * sat; c *= np.array([1.0, .945, .89]); c = np.clip(c, 0, 1) ** 1.10
def spot(x, y, rx, ry): return np.exp(-(((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2))
flush = .35 * spot(.873, .515, .018, .02) + .22 * spot(.862, .455, .03, .03) + .22 * spot(.862, .575, .03, .03) + .3 * spot(.845, .37, .02, .03) + .3 * spot(.845, .66, .02, .03) + .16 * spot(.38, .09, .16, .05)  # μύτη, μάγουλα, αυτιά, λαιμός
c = c * (1 - flush[..., None] * np.array([-.02, .30, .32])); # Κουρεμένα μαλλιά και γένια: αλατοπίπερο, όχι καστανά.
hair = np.clip((.60 - blur(lum, 4)) * 4.5, 0, 1) * head; tone = (lum ** 1.25 * .80)[..., None] * np.array([1.0, .97, .94]); c = c * (1 - hair[..., None] * .88) + tone * hair[..., None] * .88
Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')).save(f'{out}/stathis-skin.webp', quality=88, method=6)
h = np.zeros_like(lum)
for r, k in ((1.2, .55), (3, .8), (8, 1.0), (20, .7)): h += k * (lum - blur(lum, r))
h *= 1 - .45 * hair; h = np.clip(h, -.12, .12)
gx = np.gradient(h, axis=1); gy = np.gradient(h, axis=0); k = np.where(head, 5.5, 4.0); nx, ny = -gx * k, gy * k; n = 1 / np.sqrt(1 + nx ** 2 + ny ** 2)
spec = np.asarray(Image.open(f'{src}/mindfront_aksel_skin/Aksel_Skin_SPEC.png').convert('L').resize((N, N)), np.float32) / 255; oil = np.clip(.5 + (spec - np.median(spec[head])) * 1.6, 0, 1) * (1 - hair)
Image.fromarray((np.stack([nx * n * .5 + .5, ny * n * .5 + .5, oil], -1).clip(0, 1) * 255).astype('uint8')).save(f'{out}/stathis-relief.webp', quality=86, method=6)
print('SKIN=OK', a.shape, 'hair', hair.mean().round(3))
