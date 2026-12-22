"""Contact sheet of a simulated flipbook. uv run --with numpy,pillow python peek.py x.npz out.png"""
import sys, numpy as np
from PIL import Image
z = np.load(sys.argv[1]); f = z['frames']; n, _, h, w = f.shape; pick = list(range(0, n, max(1, n // 16)))[:16]; rows = []
for i in pick:
    R, L, U, D, Fr, B, a, H = f[i][:, ::-1]; lit = .15 + (1.1 * L + .5 * U + .3 * Fr)[..., None] * np.array([.5, .52, .55]); hot = np.stack([np.clip(H * 2.4, 0, 1), np.clip(H * 1.9 - .45, 0, 1), np.clip(H * 1.7 - 1.0, 0, 1)], -1); c = np.array([.22, .24, .28]) * (1 - a[..., None]) + lit * .55 * a[..., None] * (1 if H.max() < .05 else .25) + hot; rows.append(np.clip(c, 0, 1))
g = 8 if w == h else 16; im = np.concatenate([np.concatenate(rows[i:i + g], 1) for i in range(0, len(rows), g)], 0); Image.fromarray((im ** (1 / 1.6) * 255).astype('uint8')).save(sys.argv[2])
