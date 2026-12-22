"""Packs simulated flipbooks and photographed liquid into the sheets the game loads (public/tex/fx).
uv run --with numpy,scipy,pillow python pack.py <sim dir> <photo dir> <out dir> [flip|photo]
Every sheet is grey; sheets with several channels stack them downward and atlas.js combines them again.
"""
import sys, os, json, subprocess, numpy as np, scipy.ndimage as nd
from PIL import Image
sim, img, out = sys.argv[1:4]; what = sys.argv[4] if len(sys.argv) > 4 else 'all'; os.makedirs(out, exist_ok=True)
def save(a, name, q):
    p = f'/tmp/_fx_{os.getpid()}.png'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(p); subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(q), p, '-o', f'{out}/{name}.webp'], check=True); os.remove(p); print(name, a.shape, os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB')
def sheet(tiles, cols): return np.concatenate([np.concatenate(tiles[i:i + cols], 1) for i in range(0, len(tiles), cols)], 0)

if what in ('all', 'flip'):
    meta = {}; V = {}
    for k in ('puff', 'boom'):
        z = np.load(f'{sim}/{k}.npz'); f = z['frames'][:, :, ::-1]; n, _, h, w = f.shape; y, x = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([x, w - 1 - x, y, h - 1 - y]) / w; f = f.copy(); f[:, 6:] *= np.clip(e / .03, 0, 1); V[k] = f
        meta[k] = {'scale': [round(float(s) * 2, 3) for s in z['scale']], 'x': [round(float(c[0]), 3) for c in z['centre']], 'y': [round(float(c[1]), 3) for c in z['centre']]}
    fr = np.concatenate([V['puff'], V['boom']]); L = fr[:, :6]; lo = L.min(); hi = np.percentile(L[fr[:, 6][:, None].repeat(6, 1) > .1], 99.7); L = np.clip((L - lo) / (hi - lo), 0, 1); print('light', lo, hi)
    ch = [L[:, i] for i in range(6)] + [fr[:, 6], fr[:, 7]] # right left up down | front back density heat
    for name, c in (('vol0', (0, 1, 2, 3)), ('vol1', (4, 5, 6, 7))): save(np.concatenate([sheet(list(ch[i]), 8) for i in c], 0), name, 74)
    f = np.load(f'{sim}/flame.npz')['frames'][:, 7, ::-1].copy(); h, w = f.shape[1:]; x = np.abs(np.arange(w) + .5 - w / 2) / (w / 2); f *= np.clip((1 - x) / .16, 0, 1) * np.clip(np.arange(h) / 16, 0, 1)[:, None] * np.clip((h - 1 - np.arange(h)) / 5, 0, 1)[:, None]; save(sheet(list(f), 8), 'flame', 80)
    open(f'{sim}/meta.json', 'w').write(json.dumps(meta)); print(json.dumps(meta))

if what in ('all', 'photo'):
    def thick(name, close=0):
        a = np.asarray(Image.open(f'{img}/{name}.png').convert('RGB')).astype('f4') / 255; g = a[..., 1]; bg = nd.gaussian_filter(nd.maximum_filter(a.min(-1), 61), 40); t = -np.log(np.clip(g / np.minimum(bg, .985), .02, 1)) / 3.3
        r = np.clip((a[..., 0] - g) * 6, 0, 1); dark = np.clip((.5 - a.max(-1)) * 4, 0, 1); t *= np.maximum(r, dark) # only red or black pixels are liquid
        if close: t = np.maximum(t, nd.grey_closing(t, size=close) * (nd.gaussian_filter(t, 6) > .3))
        return np.clip(t, 0, 1)
    def quad(a, i, size, m=0): h, w = a.shape[0] // 2, a.shape[1] // 2; q = a[(i // 2) * h + m:(i // 2 + 1) * h - m, (i % 2) * w + m:(i % 2 + 1) * w - m]; return np.asarray(Image.fromarray(q.astype('f4')).resize((size, size), Image.LANCZOS)).clip(0, 1)
    def crop(a, i, asp, size=512, full=False): # tight cut around the content of one quadrant; asp = width / height, stretched to a square tile
        h, w = a.shape[0] // 2, a.shape[1] // 2; q = a[(i // 2) * h:(i // 2 + 1) * h, (i % 2) * w:(i % 2 + 1) * w].copy(); q[:4] = q[-4:] = 0; q[:, :4] = q[:, -4:] = 0; ys, xs = np.where(q > .12); x0, x1, y0, y1 = np.percentile(xs, .2), np.percentile(xs, 99.8), np.percentile(ys, .2), np.percentile(ys, 99.8)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; hw = max((x1 - x0) / 2, (y1 - y0) / 2 * asp) * 1.06; gx = cx + (np.arange(size) + .5 - size / 2) / (size / 2) * hw; gy = cy + (np.arange(size) + .5 - size / 2) / (size / 2) * hw / asp; Y, X = np.meshgrid(gy, gx, indexing='ij'); return np.clip(nd.map_coordinates(q, [Y, X], order=3, cval=0), 0, 1)
    def pool(t): # a puddle is deep inside and thins out over its rim
        m = nd.binary_fill_holes(nd.binary_closing(np.pad(t, 40) > .1, iterations=14))[40:-40, 40:-40]; d = nd.distance_transform_edt(m); return nd.gaussian_filter(np.where(m, .12 + .88 * (1 - np.exp(-d / 26)), 0), 1.2)
    def rim(t, k=.03): h, w = t.shape; y, x = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([x, w - 1 - x, y, h - 1 - y]) / w; return t * np.clip((e - .008) / k, 0, 1)
    R, C, D, M, S = thick('round'), thick('cast'), thick('drip'), thick('mist'), thick('soak'); T = [rim(crop(R, i, 1)) for i in range(4)] + [rim(crop(C, i, 2)) for i in range(4)] + [rim(crop(D, i, .77)) for i in (0, 1)] + [rim(crop(D, i, 2)) for i in (2, 3)] + [rim(pool(crop(S, i, 1))) for i in range(4)] + [rim(quad(M, i, 512)) for i in (0, 2)]
    tone = [np.full((512, 512), .5, 'f4') for _ in T]
    g = np.asarray(Image.open(f'{img}/scorch.png').convert('L').resize((512, 512), Image.LANCZOS)).astype('f4') / 255; ed = np.median(np.concatenate([g[:20].ravel(), g[-20:].ravel()])); q = g / ed; y, x = np.mgrid[0:512, 0:512]; rr = np.hypot(x - 255.5, y - 255.5) / 256; m = np.clip((1 - rr) / .2, 0, 1); T.append(np.clip((1 - q) * 1.25, 0, 1) * m); tone.append(np.clip(.5 * q, 0, 1))
    h4, m4 = [], []; H = np.asarray(Image.open(f'{img}/holes.png').convert('L')).astype('f4') / 255; y, x = np.mgrid[0:256, 0:256]; rr = np.hypot(x - 127.5, y - 127.5) / 128
    for i in range(4):
        q = quad(H, i, 512, 4); r2 = np.hypot(*(np.mgrid[0:512, 0:512] - 255.5)) / 256; far = np.median(q[(r2 > .6) & (r2 < .9)]); crop = {0: 150, 1: 140, 2: 140, 3: 130}[i]; q = np.asarray(Image.fromarray(q[256 - crop:256 + crop, 256 - crop:256 + crop]).resize((256, 256), Image.LANCZOS)); q = q / far; dev = nd.gaussian_filter(np.abs(q - 1), 5); m = np.clip((1.0 - rr) / .22, 0, 1) * np.clip(dev * 3.2 + np.clip((.62 - rr) / .2, 0, 1), 0, 1); h4.append(np.clip(q * .4, 0, 1)); m4.append(m)
    pk = lambda a: np.concatenate([np.concatenate(a[:2], 1), np.concatenate(a[2:], 1)], 0); T.append(pk(m4)); tone.append(pk(h4)); save(np.concatenate([sheet(T, 4), sheet(tone, 4)], 0), 'marks', 84)
    A = [thick(f'air{i}') for i in (1, 2, 3)]; save(sheet([rim(quad(a, i, 384)) for a in A for i in range(4)], 4), 'air', 86)
