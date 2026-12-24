"""Snow-laden Lapland conifers. Branches carry smooth-blended snow pillows (an implicit surface, polygonised at several voxel sizes = the levels of detail);
needle sprays hang underneath as flat strips. usage: trees.py outdir  -> tree_<name>_<lod>.bin + trees.json
vertex: pos3 nor3 (float32), kind (0 snow, 1 needles, 2 bark), ao;  units metres, base at y=0"""
import sys, json, numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
out = sys.argv[1]
KIND = {  # height, base radius, whorl step, droop, snow thickness, crown start, lean, seed
    'tykky': dict(H=15.5, R=1.95, step=.66, droop=1.0, snow=.265, start=.6, lean=.35, seed=3, cap=.62, needle=1.5),
    'spruce': dict(H=13.0, R=2.25, step=.52, droop=.66, snow=.185, start=1.0, lean=.10, seed=8, cap=.45, needle=1.6),
    'young': dict(H=6.2, R=1.45, step=.40, droop=.62, snow=.19, start=.25, lean=.12, seed=21, cap=.42, needle=1.3),
    'bent': dict(H=10.5, R=1.55, step=.60, droop=1.15, snow=.29, start=.4, lean=1.5, seed=33, cap=.75, needle=1.4),
    'slim': dict(H=17.5, R=1.45, step=.60, droop=.85, snow=.19, start=1.6, lean=.25, seed=57, cap=.45, needle=1.7),
}
def branches(p):
    r = np.random.default_rng(p['seed']); H = p['H']; B = []
    axis = lambda y: np.array([p['lean'] * (y / H) ** 2.6, 0, .25 * p['lean'] * np.sin(y / H * 2.2)])
    y = p['start']
    while y < H - .35:
        k = y / H; R = p['R'] * (1 - k) ** .72 * (.62 + .38 * min(1, y / (p['start'] + 1.2))); n = int(np.clip(round(5.5 + 3 * R), 4, 9)); ph = r.uniform(0, 6.28)
        for i in range(n):
            a = ph + 6.283 * i / n + r.normal(0, .16); L = R * r.uniform(.72, 1.12); d = p['droop'] * r.uniform(.75, 1.25)
            B.append((y + r.normal(0, .07), a, max(.16, L), d, r.uniform(.7, 1.25)))
        y += p['step'] * r.uniform(.8, 1.2) * (.75 + .45 * (1 - k))
    return axis, B
def curve(p, axis, b, s):
    y, a, L, d, _ = b; x = L * s; drop = d * (.10 * s + .62 * s * s) * L * .9 - .08 * L * s
    return axis(y) + np.array([np.cos(a) * x, y - drop, np.sin(a) * x])
def noise3(X, seed, f):
    r = np.random.default_rng(seed); v = 0
    for _ in range(7):
        k = r.normal(0, 1, 3); k *= f * r.uniform(.6, 1.6) / np.linalg.norm(k); v += np.sin(k[0] * X[0] + k[1] * X[1] + k[2] * X[2] + r.uniform(0, 6.28))
    return v / 7 ** .5
def snow_mesh(p, axis, B, h):
    H = p['H']; m = p['R'] + p['snow'] * 1.6 + .3; lo = np.array([-m, -.3, -m]); hi = np.array([m + p['lean'], H + p['cap'] + .6, m + .3]); n = np.ceil((hi - lo) / h).astype(int) + 1
    F = np.zeros(n, np.float32); r = np.random.default_rng(p['seed'] + 1)
    def blob(c, rad, up):  # squashed gaussian pillow, flat below
        i0 = np.maximum(((c - rad * 2.0 - lo) / h).astype(int), 0); i1 = np.minimum(((c + rad * 2.0 - lo) / h).astype(int) + 2, n)
        if (i1 <= i0).any(): return
        g = [lo[k] + h * np.arange(i0[k], i1[k]) - c[k] for k in range(3)]; Y = g[1][None, :, None]; Y = np.where(Y < 0, Y * 1.75, Y * up)
        q = (g[0][:, None, None] ** 2 + Y ** 2 + g[2][None, None, :] ** 2) / (rad * rad); F[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]] += np.exp(-q * 1.9)
    for b in B:
        L = b[2]; ns = max(2, int(L / .22)); th = p['snow'] * b[4]
        for i in range(ns):
            s = (i + .7) / ns; q = curve(p, axis, b, s); w = th * (.62 + .75 * np.sin(min(1, s * 1.05) * 2.5)) * r.uniform(.8, 1.2) * (.75 + .25 * min(1, L)); w = max(w, h * 1.15)
            blob(q + np.array([0, w * .35, 0]), np.array(w * 1.12), 1.0)
            if L > .7 and s > .35:  # side twigs
                for sd in (-1, 1): a = b[1] + sd * 1.25; blob(q + np.array([np.cos(a), 0, np.sin(a)]) * w * 1.05 + np.array([0, w * .1, 0]), np.array(w * .85), 1.1)
    for y in np.arange(H - 1.5, H + .1, .15): blob(axis(min(y, H)) + np.array([0, y, 0]), np.array(max(h * 1.35, p['cap'] * (.24 + .20 * (H - y) / 1.5 + .07 * np.sin(y * 4.1)))), .9)
    G = np.meshgrid(*[lo[k] + h * np.arange(n[k]) for k in range(3)], indexing='ij', sparse=True); F *= 1 + .20 * noise3(G, 5, 5.) + (.10 * noise3(G, 6, 13.) if h < .1 else 0)
    if h > .15: F = gaussian_filter(F, .5)
    F[:, 0] = 0; v, f, nn, _ = marching_cubes(F, .42, spacing=(h,) * 3); v = v + lo; f = f[:, ::-1] if False else f
    nn = -nn if (nn * (v - np.array([0, 0, 0]))).sum() < 0 else nn; return v, nn, f
def needles(p, axis, B, dens, wid):
    V, N, K, I = [], [], [], []; r = np.random.default_rng(p['seed'] + 2)
    for b in B:
        L = b[2]; ns = max(2, int(L / .10 * dens * p['needle']))
        for i in range(ns):
            s = r.uniform(.12, 1.10); q = curve(p, axis, b, s); a = b[1] + r.normal(0, .9); l = r.uniform(.30, .62) * (.55 + .5 * min(1, L)) * wid ** .3; d = np.array([np.cos(a) * .75, -r.uniform(.45, 1.3), np.sin(a) * .75]); d /= np.linalg.norm(d); sd = np.cross(d, r.normal(0, 1, 3)); sd *= .042 * wid / np.linalg.norm(sd); q = q + np.array([0, .05, 0]); k = len(V)
            n = np.cross(sd, d); n /= np.linalg.norm(n); V += [q - sd, q + sd, q + d * l]; N += [n] * 3; K += [1] * 3; I.append([k, k + 1, k + 2])
    seg = 6; rings = 10; k0 = len(V)
    for j in range(rings + 1):
        y = p['H'] * .97 * j / rings; rad = .017 * p['H'] * (1 - .93 * j / rings)
        for i in range(seg): a = 6.283 * i / seg; V.append(axis(y) + np.array([np.cos(a) * rad, y, np.sin(a) * rad])); N.append(np.array([np.cos(a), 0, np.sin(a)])); K.append(2)
    for j in range(rings):
        for i in range(seg): a = k0 + j * seg + i; b_ = k0 + j * seg + (i + 1) % seg; I += [[a, a + seg, b_], [b_, a + seg, b_ + seg]]
    return np.array(V), np.array(N), np.array(K, float), np.array(I)
info = {}
for name, p in KIND.items():
    axis, B = branches(p); info[name] = dict(H=p['H'] + p['cap'] * .6, R=p['R'] + p['snow'], lods=[])
    for lod, (h, dens, wid) in enumerate(((.07, 1.5, 1.), (.135, .6, 1.9), (.24, .16, 4.))):
        v, n, f = snow_mesh(p, axis, B, h * (p['H'] / 14) ** .35); V2, N2, K2, I2 = needles(p, axis, B, dens, wid)
        P = np.concatenate([v, V2]); NN = np.concatenate([n, N2]); K = np.concatenate([np.zeros(len(v)), K2]); I = np.concatenate([f, I2 + len(v)]).astype(np.uint32)
        # cheap occlusion: deeper inside the crown and lower down = darker
        ax = np.stack([axis(y) for y in np.clip(P[:, 1], 0, p['H'])]); rr = np.hypot(P[:, 0] - ax[:, 0], P[:, 2] - ax[:, 2]); Rl = p['R'] * (1 - np.clip(P[:, 1] / p['H'], 0, .98)) ** .72 + p['snow'] * .5; ao = np.clip(.30 + .75 * rr / Rl, .25, 1) * np.clip(.80 + .20 * NN[:, 1], .5, 1)
        M = np.concatenate([P, NN, K[:, None], ao[:, None]], 1).astype(np.float32)
        with open(f'{out}/tree_{name}_{lod}.bin', 'wb') as g: np.array([len(M), len(I)], np.uint32).tofile(g); M.tofile(g); I.tofile(g)
        info[name]['lods'].append([len(M), len(I)]); print(name, lod, 'verts', len(M), 'tris', len(I), 'height', P[:, 1].max().round(2), flush=True)
json.dump(info, open(f'{out}/trees.json', 'w'))
