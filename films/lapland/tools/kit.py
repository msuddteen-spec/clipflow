"""Small mesh kit: everything is numpy, metres, x east, y up, z south."""
import numpy as np, shapely, shapely.geometry as sg
from scipy.spatial import Delaunay
from world import fbm
MAT = dict(snow=0, logdark=1, logwarm=2, stone=3, plank=4, red=5, window=6, metal=7, lantern=8, iron=9, pillar=10, line=11, glass=12, floor=13, door=14, garland=15, sign=16, linen=17, brick=18, gold=19, soffit=20, white=21, skin=22, coat=23, fur=24, leather=25, carrot=26, tealog=27)
class Mesh:
    def __init__(s): s.V, s.I, s.n = [], [], 0
    def add(s, P, N, UV, m, F, tag=0.):
        P = np.asarray(P, np.float32); k = len(P); m = np.broadcast_to(np.asarray(m, np.float32), (k,)); t = np.broadcast_to(np.asarray(tag, np.float32), (k,)); s.V.append(np.concatenate([P, np.asarray(N, np.float32), np.asarray(UV, np.float32), m[:, None], t[:, None]], 1)); s.I.append(np.asarray(F, np.uint32) + s.n); s.n += k
    def patch(s, f, nu, nv, m, flip=False, tag=0.):
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); P, N, UV = f(u.ravel(), v.ravel()); q = np.arange((nu + 1) * (nv + 1)).reshape(nv + 1, nu + 1); a, b, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(); F = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]); s.add(P, N, UV, m, F[:, ::-1] if flip else F, tag)
    def quad(s, o, u, v, m, tess=.6, uv0=(0, 0), tag=0., out=None):
        o, u, v = (np.asarray(k, float) for k in (o, u, v)); lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-4 or lv < 1e-4: return
        n = np.cross(u, v); n /= np.linalg.norm(n); fl = out is not None and np.dot(n, out) < 0; n = -n if fl else n
        s.patch(lambda a, b: (o + a[:, None] * u + b[:, None] * v, np.tile(n, (len(a), 1)), np.stack([uv0[0] + a * lu, uv0[1] + b * lv], 1)), max(1, int(np.ceil(lu / tess))), max(1, int(np.ceil(lv / tess))), m, fl, tag)
    def box(s, c, ax, h, m, tess=.6, tag=0.):
        """c centre, ax 3 unit axes, h half sizes"""
        c = np.asarray(c, float); ax = [np.asarray(a, float) for a in ax]
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for sg_ in (-1, 1): n = ax[i] * sg_; s.quad(c + n * h[i] - ax[j] * h[j] - ax[k] * h[k], ax[j] * 2 * h[j], ax[k] * 2 * h[k], m, tess, tag=tag, out=n)
    def beam(s, a, b, w, m, h=None, tess=.8, tag=0., round_=0):
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); d /= L; up = np.array([1., 0, 0]) if abs(d[1]) > .95 else np.array([0, 1., 0]); q = np.cross(d, up); q /= np.linalg.norm(q); r = np.cross(q, d)
        if round_:
            s.patch(lambda u, v: ((lambda c, k: (a + d * (v * L)[:, None] + (q * c[:, None] + r * k[:, None]) * w / 2, q * c[:, None] + r * k[:, None], np.stack([v * L, u * w * 3.14], 1)))(np.cos(u * 6.28318), np.sin(u * 6.28318))), round_, max(1, int(L / tess)), m, tag=tag)
            for e, n in ((a, -d), (b, d)): k = np.arange(round_) * 6.28318 / round_; P = np.concatenate([[e], e + (np.cos(k)[:, None] * q + np.sin(k)[:, None] * r) * w / 2]); s.add(P, np.tile(n, (len(P), 1)), np.zeros((len(P), 2)), m, [[0, 1 + i, 1 + (i + 1) % round_] for i in range(round_)], tag)
        else: s.box((a + b) / 2, (d, r, q), (L / 2, (h or w) / 2, w / 2), m, tess, tag)
    def lathe(s, c, prof, seg, m, tag=0., tess=None):
        c = np.asarray(c, float); p = np.asarray(prof, float)
        if tess: q = [p[0]]; [q.extend(p[i] + (p[i + 1] - p[i]) * k / n for n in [max(1, int(np.ceil(np.linalg.norm(p[i + 1] - p[i]) / tess)))] for k in range(1, n + 1)) for i in range(len(p) - 1)]; p = np.array(q)
        g = np.gradient(p, axis=0); nn = np.stack([g[:, 1], -g[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); rm = p[:, 0].max()
        def f(u, v): i = np.round(v * (len(p) - 1)).astype(int); a = u * 6.28318; C, S = np.cos(a), np.sin(a); return c + np.stack([p[i, 0] * C, p[i, 1], p[i, 0] * S], 1), np.stack([nn[i, 0] * C, nn[i, 1], nn[i, 0] * S], 1), np.stack([a * rm, L[i]], 1)
        s.patch(f, seg, len(p) - 1, m, True, tag)
    def raw(s, P, N, F, m, tag=0., uv=None): s.add(P, N, np.zeros((len(P), 2)) if uv is None else uv, m, F, tag)
    def field(s, poly, zf, m, step, edge=(.06, .16, .34, .6), under=None, tag=0., nb=.4):
        """triangulated height surface over a polygon (x, y north); zf(x,y,d) -> height"""
        pts = []
        for r in (0,) + tuple(edge):
            g = poly.buffer(-r) if r else poly
            for q in ([g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])):
                if q.is_empty: continue
                for ring in [q.exterior, *q.interiors]: L = ring.length; n = max(8, int(L / nb)); pts.append(np.array([ring.interpolate(k * L / n).coords[0] for k in range(n)])); 
                if r == 0: pts.append(np.array(q.exterior.coords)[:-1])
        x0, y0, x1, y1 = poly.bounds; X, Y = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step)); X = X + (np.arange(X.shape[0]) % 2)[:, None] * step / 2; G = np.stack([X.ravel(), Y.ravel()], 1); inn = poly.buffer(-(edge[-1] if edge else 0) - step * .4)
        if not inn.is_empty: pts.append(G[shapely.contains_xy(inn, G[:, 0], G[:, 1])])
        A = np.unique(np.round(np.concatenate(pts), 4), axis=0); T = Delaunay(A).simplices; c = A[T].mean(1); T = T[shapely.contains_xy(poly.buffer(1e-3), c[:, 0], c[:, 1])]
        d = shapely.distance(shapely.points(A), poly.boundary); z = zf(A[:, 0], A[:, 1], d); P = np.stack([A[:, 0], z, -A[:, 1]], 1); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fl = fn[:, 1] < 0; T[fl] = T[fl][:, ::-1]; fn[fl] *= -1; n = np.zeros_like(P); [np.add.at(n, T[:, k], fn) for k in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        if under: n = -n; T = T[:, ::-1]
        s.add(P, n, A, m, T, tag)
    def save(s, f): V = np.concatenate(s.V); I = np.concatenate(s.I); open(f, 'wb').write(np.array([len(V), len(I)], np.uint32).tobytes() + V.astype(np.float32).tobytes() + I.astype(np.uint32).tobytes()); return len(V), len(I)
def snowprof(d, t, r=.42): k = np.clip(d / r, 0, 1); return t * np.sqrt(np.clip(1 - (1 - k) ** 2, 0, 1))
