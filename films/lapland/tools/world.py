"""Terrain, snow, roads and forest around Santa Claus Village, from real data: AWS terrain tiles (elevation) and Overture/OSM footprints and roads.
usage: world.py datadir  (needs dem.npy build.json roads.json landuse.json there).  x east, y north in metres from 66.5437N 25.8470E, heights relative to 183 m."""
import sys, json, math, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, zoom
from PIL import Image, ImageDraw
D = sys.argv[1] + '/'; LAT, LON = 66.5437, 25.8470; KX = 111320 * math.cos(math.radians(LAT)); KY = 111540; Z0 = 183.
P = lambda c: ((c[0] - LON) * KX, (c[1] - LAT) * KY); load = lambda f: json.load(open(D + f))
DEM = np.load(D + 'dem.npy'); _s = gaussian_filter(np.minimum(DEM, 260), 45); DEM = gaussian_filter(np.where(DEM > _s + 95, _s, DEM), 1.6); PX = 15.2089; CX, CY = 788.844, 801.396  # pixel of the origin
def base(x, y): x, y = np.broadcast_arrays(x, y); return map_coordinates(DEM, [CY - y / PX, CX + x / PX], order=3, mode='nearest') - Z0
def rings(g): return [r for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else [])]
def lines(g): return [g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []
_t = {}
def fbm(x, y, wl, seed=1, octs=4):
    """value noise, -1..1, wavelength in metres"""
    if seed not in _t: _t[seed] = np.random.default_rng(seed).uniform(-1, 1, (256, 256)).astype(np.float32)
    T = _t[seed]; out = 0; a = 1; s = 0; x = np.asarray(x, np.float32) / wl; y = np.asarray(y, np.float32) / wl
    for o in range(octs):
        i = np.floor(x).astype(int); j = np.floor(y).astype(int); u = x - i; v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); f = lambda a_, b_: T[(j + b_) & 255, (i + a_) & 255]
        out = out + a * ((f(0, 0) * (1 - u) + f(1, 0) * u) * (1 - v) + (f(0, 1) * (1 - u) + f(1, 1) * u) * v); s += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7
    return out / s
ss = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
WIDTH = {'trunk': 11, 'primary': 9, 'secondary': 7, 'tertiary': 6, 'residential': 5, 'unclassified': 5, 'service': 4.6, 'living_street': 4.5, 'track': 3, 'cycleway': 3, 'footway': 2.4, 'path': 1.6, 'pedestrian': 3, 'steps': 2, 'unknown': 3}
class Grid:
    """raster of distances to the things people built"""
    def __init__(s, x0, x1, y0, y1, h):
        s.x0, s.y0, s.h = x0, y0, h; s.nx = int(round((x1 - x0) / h)) + 1; s.ny = int(round((y1 - y0) / h)) + 1; T = lambda q: ((q[0] - x0) / h, (q[1] - y0) / h)
        im = lambda: Image.new('L', (s.nx, s.ny), 0); b = im(); d = ImageDraw.Draw(b)
        for f in load('build.json'):
            for r in rings(f['geom']): d.polygon([T(P(c)) for c in r[0]], fill=1)
        s.build = distance_transform_edt(np.asarray(b) == 0).astype(np.float32) * h; s.road = np.full((s.ny, s.nx), 99., np.float32); s.foot = np.full((s.ny, s.nx), 99., np.float32)
        by = {}
        for r in load('roads.json'):
            if r.get('subtype') == 'rail': continue
            by.setdefault(WIDTH.get(r.get('class'), 3), []).extend(lines(r['geom']))
        for w, ls in by.items():
            m = im(); d = ImageDraw.Draw(m); [d.line([T(P(c)) for c in l], fill=1, width=1) for l in ls]; e = distance_transform_edt(np.asarray(m) == 0).astype(np.float32) * h - w / 2; t = s.road if w > 3.5 else s.foot; np.minimum(t, e, out=t)
        m = im(); d = ImageDraw.Draw(m); wat = im(); dw = ImageDraw.Draw(wat)
        for l in load('landuse.json'):
            if l.get('class') == 'plaza': [d.polygon([T(P(c)) for c in r[0]], fill=1) for r in rings(l['geom'])]
        for l in load('water.json'): [dw.polygon([T(P(c)) for c in r[0]], fill=1) for r in rings(l['geom'])]
        s.plaza = distance_transform_edt(np.asarray(m) == 0).astype(np.float32) * h; s.water = np.asarray(wat) > 0
    def at(s, f, x, y): return map_coordinates(f, [(np.asarray(y) - s.y0) / s.h, (np.asarray(x) - s.x0) / s.h], order=1, mode='nearest')
IN = (-430., 280., -390., 160.)
def village_blend(x, y): return np.exp(-(np.maximum(0, np.hypot((x - 0) / 150, (y + 30) / 110) - .55) ** 2) * 5)
PAD = None
def smooth_base(x, y):
    global PAD
    if PAD is None: PAD = float(base(np.linspace(-70, 80, 40)[:, None], np.linspace(-60, 30, 30)[None]).mean())
    k = village_blend(x, y); b = base(x, y); return b * (1 - k * .85) + PAD * k * .85
def height(x, y, G, micro=1.):
    """G: Grid used for road and building distances. returns height, trodden 0..1"""
    b = smooth_base(x, y); f = 1. if micro is None else micro; e = G.at(G.build, x, y); r = G.at(G.road, x, y); ft = G.at(G.foot, x, y); pz = G.at(G.plaza, x, y)
    drift = .20 * fbm(x + .35 * y, y * .8, 21, 2) + .085 * fbm(x, y * 1.7, 6.5, 3) + .022 * fbm(x, y, 1.7, 4, 3)
    tr = np.maximum(np.maximum(1 - ss(-.2, .9, r), (1 - ss(-.2, .6, ft)) * .9), 1 - ss(-1.5, 3.0, pz)); tr = np.maximum(tr, 1 - ss(.5, 2.2, e))
    bank = .55 * np.exp(-((r - 1.3) / .75) ** 2) * (1 + .5 * fbm(x, y, 3.1, 6)) + .22 * np.exp(-((ft - .8) / .45) ** 2) * (1 + .5 * fbm(x, y, 2.1, 7)); bank = bank * ss(0, 2.5, pz) * ss(1, 3.5, e)
    packed = .018 * fbm(x, y, 1.1, 8, 3) + .030 * fbm(x, y, 5, 9, 2); pile = .28 * np.exp(-((e - 1.0) / 1.0) ** 2) * (1 - tr * .7)
    return b + f * ((.42 + drift) * (1 - tr) + packed * tr + bank * (1 - tr * .6) + pile), tr
def flat(x, y): return smooth_base(x, y) + .42 + .20 * fbm(x + .35 * y, y * .8, 21, 2)
# the sleigh trail on the wooded ridge north of the village
T2 = (-498., -282., 954., 1020.)
def trail(x): return 985 + 4.5 * np.sin((np.asarray(x) + 400) / 38)
def ridge(x, y):
    e = np.abs(y - trail(x)); g = np.minimum.reduce([x - T2[0], T2[1] - x, y - T2[2], T2[3] - y]); k = ss(1, 14, g); m = .10 * fbm(x, y * 1.3, 7, 3) + .03 * fbm(x, y, 1.8, 4, 3); tr = (1 - ss(.9, 1.5, e)) * k
    rut = -.05 * (np.exp(-((np.abs(e - .47)) / .07) ** 2)) + .02 * fbm(x, y, .5, 8, 3); bank = .16 * np.exp(-((e - 1.7) / .45) ** 2) * (1 + .6 * fbm(x, y, 1.6, 7)); return flat(x, y) + k * (m * (1 - tr) - .20 * tr + rut * tr + bank), tr
if __name__ == '__main__':
    G = Grid(*IN, .5); x = G.x0 + np.arange(G.nx) * .5; y = G.y0 + np.arange(G.ny) * .5; X, Y = np.meshgrid(x, y); edge = np.minimum.reduce([X - IN[0], IN[1] - X, Y - IN[2], IN[3] - Y]); H, TR = height(X, Y, G); k = ss(2, 30, edge)
    H = H * k + flat(X, Y) * (1 - k); np.savez_compressed(D + 'inner.npz', H=H.astype(np.float32), TR=TR.astype(np.float32), x0=G.x0, y0=G.y0, h=.5)
    V, I, K = [], [], []; n0 = 0
    def add(X, Y, H, T, hole=None):
        global n0; ny, nx = X.shape; q = np.arange(nx * ny).reshape(ny, nx); a, b, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(); f = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])
        for hx in hole or (): x0, x1, y0, y1 = hx; ins = ((X > x0) & (X < x1) & (Y > y0) & (Y < y1)).ravel(); f = f[~ins[f].all(1)]
        V.append(np.stack([X.ravel(), H.ravel(), -Y.ravel(), T.ravel()], 1).astype(np.float32)); I.append((f + n0).astype(np.uint32)); n0 += nx * ny
    add(X, Y, H, TR); GM = Grid(-3000, 3000, -3000, 3000, 3.); x = np.arange(-3000, 3001, 6.); XM, YM = np.meshgrid(x, x); rd = GM.at(GM.road, XM, YM); HM = flat(XM, YM) - .3 * (1 - ss(0, 3, rd)); WM = GM.at(GM.water.astype(np.float32), XM, YM); add(XM, YM, HM, np.maximum(1 - ss(0, 2, rd), 0), hole=[(IN[0] + .1, IN[1] - .1, IN[2] + .1, IN[3] - .1), (T2[0] - .1, T2[1] + .1, T2[2] - .1, T2[3] + .1)]); x = np.arange(T2[0], T2[1] + .1, .3); y = np.arange(T2[2], T2[3] + .1, .3); X2, Y2 = np.meshgrid(x, y); H2, TR2 = ridge(X2, Y2); add(X2, Y2, H2, TR2)
    x = np.arange(-11700, 11701, 30.); XO, YO = np.meshgrid(x, x); add(XO, YO, smooth_base(XO, YO) + .4, XO * 0, hole=[(-2990, 2990, -2990, 2990)]); V = np.concatenate(V); I = np.concatenate(I)
    n = np.zeros((len(V), 3)); p = V[:, :3].astype(float); c = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]]); c *= np.sign(c[:, 1:2]); [np.add.at(n, I[:, k], c) for k in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    flip = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])[:, 1] < 0; I[flip] = I[flip][:, ::-1]
    with open(D + 'ground.bin', 'wb') as f: np.array([len(V), len(I)], np.uint32).tofile(f); np.concatenate([V[:, :3], n.astype(np.float32), V[:, 3:]], 1).astype(np.float32).tofile(f); I.tofile(f)
    print('ground', len(V), 'verts', len(I), 'tris; pad', PAD)
    # ---- forest: jittered cells, thinner near people; kinds 0 tykky 1 spruce 2 young 3 bent 4 slim
    r = np.random.default_rng(66); out = []
    def grow(x0, x1, y0, y1, s, G, keep):
        x = np.arange(x0, x1, s); y = np.arange(y0, y1, s); X, Y = np.meshgrid(x, y); X = (X + r.uniform(0, s, X.shape)).ravel(); Y = (Y + r.uniform(0, s, Y.shape)).ravel(); m = keep(X, Y); X, Y = X[m], Y[m]
        big = G.at(G.road, X, Y); e = G.at(G.build, X, Y); ft = G.at(G.foot, X, Y); pz = G.at(G.plaza, X, Y); w = G.at(G.water.astype(np.float32), X, Y)
        dens = .5 + .5 * fbm(X, Y, 46, 11, 3) * 1.6 + .25; core = np.exp(-(np.hypot(X - 5, (Y + 45) * 1.15) / 170) ** 4); cab = np.maximum(np.exp(-(np.hypot((X + 200) / 115, (Y + 210) / 75)) ** 4), np.exp(-(np.hypot((X - 150) / 95, (Y + 260) / 95)) ** 4)); core = np.maximum(core * .90, cab * .74); dens = dens * (1 - core); m = (big > 3.2) & (e > 3.6) & (ft > 1.6) & (pz > 3) & (w < .3) & (r.uniform(0, 1, len(X)) < np.clip(dens, .06, 1))
        m &= ~((X > T2[0]) & (X < T2[1]) & (np.abs(Y - trail(X)) < 2.9))
        return X[m], Y[m]
    a = grow(IN[0], IN[1], IN[2], IN[3], 4.3, G, lambda x, y: x < 1e9); inside = lambda x, y: (x > IN[0]) & (x < IN[1]) & (y > IN[2]) & (y < IN[3]); b = grow(-2990, 2990, -2990, 2990, 5.0, GM, lambda x, y: ~inside(x, y) & (np.hypot(x, y) < 2900))
    T = []
    for (x, y), near in ((a, 1), (b, 0)):
        h = smooth_base(x, y); n = len(x); up = ss(18, 34, h) * .75 + .12; q = r.uniform(0, 1, n); kind = np.where(q < up * .72, 0, np.where(q < up * .86, 3, np.where(q < up + (1 - up) * .52, 1, np.where(q < up + (1 - up) * .80, 4, 2)))); sc = r.normal(1.0, .20, n).clip(.55, 1.5) * np.where(kind == 2, 1.0, 1.0) * (1 - .22 * ss(18, 34, h))
        H_ = map_coordinates(H, [(y - IN[2]) / .5, (x - IN[0]) / .5], order=1) if near else flat(x, y); T.append(np.stack([x, H_ - .25, -y, sc, r.uniform(0, 6.2832, n), kind.astype(float)], 1))
    T = np.concatenate(T).astype(np.float32); T.tofile(D + 'forest.bin'); print('trees', len(T), np.bincount(T[:, 5].astype(int)))
    im = lambda a, lo, hi: Image.fromarray((np.clip((a - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8)[::-1]); L = np.gradient(H, .5); im(.5 - L[1] * 1.2 + L[0] * .8, 0, 1.2).save(D + 'inner.png')
    xx = np.arange(-1500, 1501, 25.); A, B = np.meshgrid(xx, xx); h = smooth_base(A, B); i = np.argsort(-h.ravel())[:4000:400]; print('high spots', [(int(A.ravel()[j]), int(B.ravel()[j]), round(float(h.ravel()[j]), 1)) for j in i])
