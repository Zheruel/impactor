"""Offline smoke, explosion and flame simulation for the flipbooks in public/tex/fx.
uv run --with numpy,scipy,numba,pillow python sim.py puff|boom|flame <outdir> [grid]
Writes <outdir>/<name>.npz with frames of (right, left, up, down, front, back) light, density and heat, plus the frame scale and centre curves.
"""
import sys, time
import numpy as np, scipy.fft as sf, scipy.ndimage as nd
from numba import njit, prange

kind, out = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 160
NZ, NY, NX = (N, N, N) if kind != 'flame' else (int(N * .6), N, int(N * .7))
F = np.float32
rng = np.random.default_rng({'puff': 5, 'boom': 11, 'flame': 23}[kind])

@njit(parallel=True, fastmath=True)
def sample(f, X, Y, Z, o):
    nz, ny, nx = f.shape
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                x = min(max(X[k, j, i], 0.0), nx - 1.001); y = min(max(Y[k, j, i], 0.0), ny - 1.001); z = min(max(Z[k, j, i], 0.0), nz - 1.001)
                a = int(x); b = int(y); c = int(z); u = x - a; v = y - b; w = z - c
                o[k, j, i] = (((f[c, b, a] * (1 - u) + f[c, b, a + 1] * u) * (1 - v) + (f[c, b + 1, a] * (1 - u) + f[c, b + 1, a + 1] * u) * v) * (1 - w)
                              + ((f[c + 1, b, a] * (1 - u) + f[c + 1, b, a + 1] * u) * (1 - v) + (f[c + 1, b + 1, a] * (1 - u) + f[c + 1, b + 1, a + 1] * u) * v) * w)
    return o

@njit(parallel=True, fastmath=True)
def limit(f, X, Y, Z, n, o):
    nz, ny, nx = f.shape
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                a = int(min(max(X[k, j, i], 0.0), nx - 1.001)); b = int(min(max(Y[k, j, i], 0.0), ny - 1.001)); c = int(min(max(Z[k, j, i], 0.0), nz - 1.001))
                lo = 1e9; hi = -1e9
                for r in range(2):
                    for s in range(2):
                        for t in range(2):
                            q = f[c + r, b + s, a + t]
                            if q < lo: lo = q
                            if q > hi: hi = q
                o[k, j, i] = min(max(n[k, j, i], lo), hi)
    return o

zz, yy, xx = np.meshgrid(np.arange(NZ, dtype=F), np.arange(NY, dtype=F), np.arange(NX, dtype=F), indexing='ij')
kz = sf.fftfreq(NZ)[:, None, None] * 2 * np.pi; ky = sf.fftfreq(NY)[None, :, None] * 2 * np.pi; kx = sf.rfftfreq(NX)[None, None, :] * 2 * np.pi
k2 = (kx ** 2 + ky ** 2 + kz ** 2).astype(F); k2[0, 0, 0] = 1
W = dict(workers=int(__import__('os').environ.get('FFT', 4)))
soft = np.exp(-6 * (k2 / np.pi ** 2) ** 2).astype(F) # removes grid-scale noise

def advect(f, vel, dt):
    """MacCormack with limiter: keeps detail that plain advection smears away."""
    X = xx - dt * vel[0]; Y = yy - dt * vel[1]; Z = zz - dt * vel[2]; a = sample(f, X, Y, Z, np.empty_like(f))
    b = sample(a, xx + dt * vel[0], yy + dt * vel[1], zz + dt * vel[2], np.empty_like(f))
    return limit(f, X, Y, Z, a + 0.5 * (f - b), np.empty_like(f))

def project(vel, div=None):
    h = [sf.rfftn(v, **W) for v in vel]; d = 1j * (kx * h[0] + ky * h[1] + kz * h[2])
    if div is not None: d = d - sf.rfftn(div, **W)
    p = d / k2
    return [sf.irfftn((q + 1j * k * p) * soft, s=vel[0].shape, **W).astype(F) for q, k in zip(h, (kx, ky, kz))]

def noise(scale, seed):
    r = np.random.default_rng(seed).standard_normal((NZ, NY, NX)).astype(F); n = nd.gaussian_filter(r, scale, mode='wrap'); return n / n.std()
def curl(scale, seed):
    A = [noise(scale, seed + i) for i in range(3)]; g = lambda f, a: np.gradient(f, axis=a)
    v = [g(A[2], 1) - g(A[1], 0), g(A[0], 0) - g(A[2], 2), g(A[1], 2) - g(A[0], 1)]; s = np.sqrt(sum(q ** 2 for q in v).mean()); return [(q / s).astype(F) for q in v]

def confine(vel, eps, dt):
    g = lambda f, a: np.gradient(f, axis=a); u, v, w = vel
    ox, oy, oz = g(w, 1) - g(v, 0), g(u, 0) - g(w, 2), g(v, 2) - g(u, 1); m = np.sqrt(ox ** 2 + oy ** 2 + oz ** 2)
    nx, ny, nz = g(m, 2), g(m, 1), g(m, 0); l = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2) + 1e-4; nx /= l; ny /= l; nz /= l
    u += dt * eps * (ny * oz - nz * oy); v += dt * eps * (nz * ox - nx * oz); w += dt * eps * (nx * oy - ny * ox)

def view(dens, heat, sig, cx, cy, half, res, resy=None, halfy=None):
    """Orthographic render of the volume seen from +z, cropped to the box, with light arriving from six sides."""
    d = dens * sig; e = 1 - np.exp(-d); cum = lambda a, ax, rev: np.flip(np.cumsum(np.flip(a, ax), ax), ax) - a * .5 if rev else np.cumsum(a, ax) - a * .5
    tv = np.exp(-cum(d, 0, True)); w = tv * e; alpha = 1 - np.exp(-d.sum(0)); s = nd.gaussian_filter(d, 1.2) * .30; L = []
    for ax, rev in ((2, True), (2, False), (1, True), (1, False), (0, True), (0, False)):
        t = cum(s, ax, rev); t = .72 * np.exp(-t) + .28 * np.exp(-t * .22); L.append((w * t).sum(0) / np.maximum(w.sum(0), 1e-4))
    H = 1 - np.exp(-(tv * heat).sum(0)); ims = L + [alpha, H]; r = []
    ry = resy or res; hy = halfy or half; gx = cx + (np.arange(res) + .5 - res / 2) / (res / 2) * half; gy = cy + (np.arange(ry) + .5 - ry / 2) / (ry / 2) * hy; Y, X = np.meshgrid(gy, gx, indexing='ij')
    a = nd.map_coordinates(alpha, [Y, X], order=1, cval=0)
    for q in ims[:6]: # light where nothing is there must not bleed dark into the edges
        m = nd.gaussian_filter(q * alpha, 2) / np.maximum(nd.gaussian_filter(alpha, 2), 1e-3); q = np.where(alpha > .02, q, m); r.append(nd.map_coordinates(q, [Y, X], order=1, mode='nearest'))
    r += [np.clip(nd.map_coordinates(alpha, [Y, X], order=3, cval=0), 0, 1), np.clip(nd.map_coordinates(ims[7], [Y, X], order=3, cval=0), 0, 1)]
    return np.stack(r).astype(F), a

c = N / 2; frames, scale, centre = [], [], []; t0 = time.time()
edge = np.minimum.reduce([xx, NX - 1 - xx, yy, NY - 1 - yy, zz, NZ - 1 - zz]); sponge = np.clip(edge / (N * .06), 0, 1).astype(F)
if kind in ('puff', 'boom'):
    boom = kind == 'boom'; cy0 = N * (.36 if boom else .42); r = np.sqrt((xx - c) ** 2 + (yy - cy0) ** 2 + (zz - c) ** 2) / N; n1, n2 = noise(N * .035, 1), noise(N * .012, 2)
    dirn = noise(N * .05, 9); R0 = .070 if boom else .072
    lobes = np.full_like(r, 9.); L = 16 if boom else 11
    for q in range(L):
        a = q * 2.39996; h = 1 - (q + .5) / L * (1.25 if boom else 1.6); s = np.sqrt(max(0, 1 - h * h)); o = R0 * rng.uniform(.55, 1.0); lobes = np.minimum(lobes, np.sqrt(((xx - c) / N - np.cos(a) * s * o) ** 2 + ((yy - cy0) / N - h * o) ** 2 + ((zz - c) / N - np.sin(a) * s * o) ** 2) / rng.uniform(.6, 1.1))
    blob = np.clip((R0 * .72 * (1 + .22 * n1 + .12 * n2) - np.minimum(lobes, r)) / .016, 0, 1).astype(F); dens = blob * (1 + .35 * n2).clip(.1).astype(F); temp = (blob * (1 + .25 * n1)).clip(0, 1.4).astype(F) if boom else np.zeros_like(dens)
    vel = [q * N * .10 for q in curl(N * .03, 40)]; T = 3.0 if boom else 2.8; nf = 32; times = T * (np.linspace(0.012, 1, nf)) ** 1.75; t = 0.; i = 0; f0 = curl(N * .026, 70); f1 = curl(N * .021, 80); f2 = curl(N * .011, 90); f3 = curl(N * .012, 95)
    while i < nf:
        dt = min(.018 if t < .3 else .03, times[i] - t + 1e-6); vm = max(np.abs(v).max() for v in vel); dt = min(dt, 3.5 / max(vm, 1e-3))
        amp = (17. if boom else 13.) * np.exp(-t / (.06 if boom else .06)); body = (dens > .02) if t < .02 else np.clip(dens * 3, 0, 1); div = (body * amp * (1 + .55 * dirn + .4 * n2)).astype(F)
        vel = [advect(v, vel, dt) for v in vel]; new = advect(dens, vel, dt); temp = advect(temp, vel, dt); dens = new
        dens *= np.exp(-div * dt * .55); vel[1] += dt * N * ((1.15 * temp + .05 * dens) if boom else .035 * dens)
        drive = N * (2.6 if boom else 3.4) * np.exp(-t / (.5 if boom else .8)); 
        ta = t * 4.; push = np.clip(dens * (1 if boom else 2.2), 0, 1); vel = [q + dt * drive * push * ((a * np.cos(ta) + b * np.sin(ta)) * .75 + (d * np.cos(ta * 2.1) + e * np.sin(ta * 2.1)) * .6) for q, a, b, d, e in zip(vel, f0, f1, f2, f3)]
        confine(vel, 4.5 if boom else 4.0, dt); dr = np.exp(-dt * (1.6 + 5 * np.exp(-t / .12))); vel = [v * dr for v in vel]; vel = project(vel, div); vel = [v * sponge for v in vel]
        if boom: temp = temp - dt * (.75 * temp + .75 * temp ** 4); temp = temp.clip(0, 2) + 0; dens = dens + dt * 1.1 * np.clip(temp, 0, 1) * (temp > .12)
        dens *= sponge * np.exp(-dt * (.12 if boom else .4)); t += dt
        if not boom: dens = dens + dt * 1.6 * (nd.gaussian_filter(dens, 1.4 * N / 112) - dens)
        if t >= times[i] - 1e-5:
            sil = dens.sum(0); m = sil.sum(); X, Y = xx[0], yy[0]; cx, cy = (sil * X).sum() / m, (sil * Y).sum() / m; ext = np.maximum(np.abs(X - cx), np.abs(Y - cy))[sil > .25 if t < .5 else sil > .12]; half = min(np.percentile(ext, 99.7) * 1.10 + 1.5, N * .5)
            sg = (26. if boom else 9. * (1 + .6 * np.exp(-t / .2))) / N * 4; fr, _ = view(dens, 60 / N * 4 * np.clip(temp - .12, 0, 2) ** 2, sg, cx, cy, half, 256); frames.append(fr); scale.append(half / N); centre.append((cx / N - .5, cy / N - cy0 / N)); print(kind, i, round(t, 3), 'half', round(half / N, 3), 'v', round(float(vm), 1), 'T', round(float(temp.max()), 2), round(time.time() - t0), flush=True); i += 1
else:
    nf = 32; ext = 16; fps = 26.; src = np.sqrt((xx - NX / 2) ** 2 + (zz - NZ / 2) ** 2) / N; y = yy / N; dens = np.zeros((NZ, NY, NX), F); temp = dens.copy(); vel = [dens.copy() for _ in range(3)]; vel[1] += N * .25; warm = 60; t = 0.; ph = [noise(N * .03, 200 + i) for i in range(4)]; got = []
    for f in range(warm + nf + ext):
        for sub in range(2):
            dt = 1 / fps / 2; a = t * 2.3; wob = ph[0] * np.cos(a) + ph[1] * np.sin(a) + ph[2] * np.cos(a * 1.7 + 1) + ph[3] * np.sin(a * 2.3); base = np.clip((.062 * (1 + .35 * wob) - src) / .02, 0, 1) * np.clip((.075 - np.abs(y - .085)) / .03, 0, 1)
            vel = [advect(v, vel, dt) for v in vel]; temp = advect(temp, vel, dt); dens = advect(dens, vel, dt); temp = np.maximum(temp, base * (1 + .25 * wob).clip(.4, 1.5)).astype(F); dens = np.maximum(dens, base * .5).astype(F)
            temp = (temp - dt * (.42 * temp + 1.35 * temp ** 4 + .16)).clip(0, 2).astype(F); vel[1] += dt * N * 3.3 * temp; lick = dt * N * 1.5 * np.clip(temp, 0, 1); vel[0] += lick * (ph[1] * np.cos(t * 5.1) + ph[2] * np.sin(t * 3.7)) - dt * .5 * vel[0]; vel[2] += lick * (ph[2] * np.cos(t * 4.3) + ph[3] * np.sin(t * 5.9)) - dt * .5 * vel[2]; confine(vel, 4.5, dt); vel = [v * np.exp(-dt * .9) for v in vel]; vel = project(vel, (base * 2.2).astype(F)); vel = [v * sponge for v in vel]; dens = (dens * sponge * np.exp(-dt * .6)).astype(F); temp *= np.clip((1 - y) / .08, 0, 1); t += dt
        if f >= warm: got.append(view(dens, 8.5 / N * 4 * np.clip(temp - .05, 0, 2) ** 1.6, 5. / N * 4, NX / 2, N * .47, N * .27, 128, 256, N * .47)[0])
        if f % 10 == 0: print('flame', f, round(float(temp.max()), 2), round(time.time() - t0), flush=True)
    for i in range(nf): # loop: the tail beyond the end fades into the start
        k = min(1., i / ext) if i < ext else 1.; frames.append(got[i] * k + got[(i + nf) % len(got)] * (1 - k) if i < ext else got[i]); scale.append(1); centre.append((0, 0))
np.savez_compressed(f'{out}/{kind}.npz', frames=np.stack(frames), scale=np.array(scale), centre=np.array(centre)); print('done', kind, round(time.time() - t0))
