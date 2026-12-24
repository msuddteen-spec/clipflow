"""Santa Claus Village: every building stands on its real footprint; the landmark ones are modelled by hand, looks are an interpretation.
usage: village.py datadir -> village.bin lights.bin bulbs.bin props.json (extra trees, chimneys, spots used by the shots)"""
import sys, json, numpy as np, shapely, shapely.geometry as sg
from shapely import affinity
sys.argv[1] = sys.argv[1].rstrip('/'); import world as W; from kit import *
D = W.D; R = np.random.default_rng(1985); inner = np.load(D + 'inner.npz'); H = inner['H']
def gz(x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); r = W.map_coordinates(H, [((y - inner['y0']) / .5).ravel(), ((x - inner['x0']) / .5).ravel()], order=1, mode='nearest').reshape(x.shape); return float(r) if x.ndim == 0 else r
M = Mesh(); LI, BU, TREES, SMOKE, INFO = [], [], [], [], {}; WARM = np.array([1., .56, .22]); AMB = np.array([1., .42, .10]); COOL = np.array([.55, .78, 1.]); up = np.array([0, 1., 0])
def light(p, I, c=WARM, rad=.12, rng=38): LI.append([*p, *(np.asarray(c) * I), rad, rng])
def bulb(P, c, size=.022, tw=0.): P = np.atleast_2d(P); c = np.broadcast_to(np.asarray(c, float), (len(P), 3)); BU.append(np.concatenate([P, c, np.full((len(P), 1), size), np.broadcast_to(np.asarray(tw, float).reshape(-1, 1), (len(P), 1))], 1))
v3 = lambda x, y, z: np.array([x, z, -y], float)  # map x, map y, height
def string(a, b, sag, every, c, I=.0, size=.022, wire=True):
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); n = max(2, int(L / every)); k = (np.arange(n) + .5) / n; P = a + (b - a) * k[:, None]; P[:, 1] -= sag * 4 * k * (1 - k); bulb(P, c, size)
    if I: m = max(1, int(L / 2.2)); k = (np.arange(m) + .5) / m; [light(a + (b - a) * q - up * (sag * 4 * q * (1 - q) + .06), I * L / m, c, .25, 24) for q in k]
def windows(a, b, z0, n_out, w=1.15, h=1.25, sill=1.05, every=2.9, I=.55, mat='window', frame='white', margin=1.0, skip=(), tint=None):
    """row of windows on the wall a->b (map coordinates)"""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); n = int((L - 2 * margin + every - w) / every)
    if n < 1: return
    d = (b - a) / L; s0 = (L - (n - 1) * every) / 2
    for i in range(n):
        if i in skip: continue
        c = a + d * (s0 + i * every); u = np.array([d[0], 0, -d[1]]); o = np.array([n_out[0], 0, -n_out[1]]); p = v3(*c, z0 + sill) + o * .05; M.quad(p - u * w / 2, u * w, up * h, MAT[mat], 5, tag=R.uniform(0, 1), out=o); f = .055
        for x0, y0, dx, dy in ((-w / 2 - f, -f, w + 2 * f, f), (-w / 2 - f, h, w + 2 * f, f), (-w / 2 - f, 0, f, h), (w / 2, 0, f, h)): M.box(p + u * (x0 + dx / 2) + up * (y0 + dy / 2), (u, up, o), (dx / 2, dy / 2, .05), MAT[frame], 3)
        M.quad(p - u * (w / 2 + .06) - up * f + o * .0, u * (w + .12), o * .16 + up * .0, MAT['snow'], 5, out=up)
        if I: light(p + up * h * .5 + o * .35, I * w * h, (1., .60, .27) if tint is None else tint, .45, 20)
def poly_of(i): return sg.Polygon([W.P(c) for c in W.rings(BLD[i]['geom'])[0][0]])
def orient_ccw(p): return sg.polygon.orient(p, 1.)
def edges(p): c = np.array(orient_ccw(p).exterior.coords); return [(c[i], c[i + 1], np.array([c[i + 1][1] - c[i][1], -(c[i + 1][0] - c[i][0])]) / max(1e-6, np.linalg.norm(c[i + 1] - c[i]))) for i in range(len(c) - 1)]
def walls(p, z0, z1, m, base='stone', bh=.55, tess=.7):
    for a, b, n in edges(p):
        u = np.array([b[0] - a[0], 0, -(b[1] - a[1])]); o = np.array([n[0], 0, -n[1]])
        if base and bh: M.quad(v3(*a, z0 - .6) + o * .07, u, up * (bh + .6), MAT[base], tess, out=o); M.quad(v3(*a, z0 + bh), u, o * .07, MAT[base], 2, out=up)
        M.quad(v3(*a, z0 + bh), u, up * (z1 - z0 - bh), MAT[m], tess, (0, bh), out=o)
def hip(p, eave, pitch, cap, snow=.42, ov=.75, fascia='plank', strings=True, col=WARM, every=.36, I=.05, step=.8):
    """hip roof with a thick snow pillow over any polygon; the ridge rises to cap"""
    q = p.buffer(ov, join_style='mitre', mitre_limit=2.); s = R.uniform(0, 99)
    def zf(x, y, d): r = pitch * d; r = cap * (1 - np.exp(-(r / cap) - .35 * (r / cap) ** 2)) if cap < 50 else r; return eave + .02 + r + snowprof(d, snow) * (1 + .22 * fbm(x + s, y, 2.3, 21) + .12 * fbm(x + s, y, .8, 22, 2))
    M.field(q, zf, MAT['snow'], step); M.field(q, lambda x, y, d: np.full(len(x), eave - .2), MAT['soffit'], 1.4, (), True, nb=1.2)
    for a, b, n in edges(q):
        u = np.array([b[0] - a[0], 0, -(b[1] - a[1])]); o = np.array([n[0], 0, -n[1]]); M.quad(v3(*a, eave - .2), u, up * .24, MAT[fascia], .9, out=o)
        if strings and np.linalg.norm(u) > .8: string(v3(*a, eave - .23) + o * .04, v3(*b, eave - .23) + o * .04, .0, every, col, I)
    return q
def rect(p): r = p.minimum_rotated_rectangle; c = np.array(r.exterior.coords)[:4]; e = [c[1] - c[0], c[2] - c[1]]; l = [np.linalg.norm(q) for q in e]; k = int(l[1] > l[0]); return c.mean(0), e[k] / l[k], e[1 - k] / l[1 - k], l[k] / 2, l[1 - k] / 2
def gable(c, u, v, hl, hw, z0, eave, pitch, wall='logdark', snow=.46, ov=.55, ove=.8, col=WARM, every=.5, I=.04, win=True, wI=.5, ends=(1, 1), strings=True, step=.45, frame='white', tess=.8):
    """gabled building: ridge along u. c,u,v in map coordinates; z heights absolute"""
    pt = lambda a, b, z: v3(*(c + u * a + v * b), z); U3 = np.array([u[0], 0, -u[1]]); V3 = np.array([v[0], 0, -v[1]]); rise = pitch * hw; p = sg.Polygon([c + u * hl + v * hw, c - u * hl + v * hw, c - u * hl - v * hw, c + u * hl - v * hw])
    walls(p, z0, eave, wall, tess=tess)
    for sg_ in (-1, 1):  # gable triangles
        n = 6; b = np.linspace(-hw, hw, 2 * n + 1); P = np.concatenate([[pt(sg_ * hl, q, eave) for q in b], [pt(sg_ * hl, q, eave + pitch * (hw - abs(q))) for q in b]]); k = len(b); F = [t for i in range(k - 1) for t in ((i, i + 1, k + i), (i + 1, k + i + 1, k + i))]; F = np.array(F); N = np.tile(U3 * sg_, (len(P), 1)); f = np.cross(P[F[n, 1]] - P[F[n, 0]], P[F[n, 2]] - P[F[n, 0]]); F = F if np.dot(f, U3 * sg_) > 0 else F[:, ::-1]; M.add(P, N, np.stack([np.tile(b, 2), P[:, 1] - z0], 1), MAT[wall], F)
    A = hl + ove; B = hw + ov; t0 = R.uniform(0, 99); clus = lambda k: np.sign(k - .5) * (1 - (1 - np.abs(2 * k - 1)) ** 1.0)
    nu = max(6, int(2 * A / step)); nv = max(8, int(2 * B / step)) // 2 * 2 + 4
    def f(a, b):
        x = np.interp(a, [0, .03, .09, .91, .97, 1], [-A, -A + .10, -A + .40, A - .40, A - .10, A]); y = np.interp(b, [0, .05, .13, .87, .95, 1], [-B, -B + .10, -B + .42, B - .42, B - .10, B]); d = np.minimum(A - np.abs(x), B - np.abs(y)); q = c + x[:, None] * u + y[:, None] * v
        z = eave + pitch * (hw - np.sqrt(y * y + .09)) + .06 + snowprof(np.minimum(A - np.abs(x), 9), snow) * snowprof(np.minimum(B - np.abs(y), 9), 1.) * (1 + .25 * fbm(q[:, 0] + t0, q[:, 1], 2.1, 21) + .1 * fbm(q[:, 0], q[:, 1] + t0, .7, 22, 2)); P = np.stack([q[:, 0], z, -q[:, 1]], 1); P = P.reshape(nv + 1, nu + 1, 3); gu = np.gradient(P, axis=1); gv = np.gradient(P, axis=0); N = np.cross(gv, gu); N *= np.sign(N[..., 1:2] + 1e-9); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9; return P.reshape(-1, 3), N.reshape(-1, 3), q
    M.patch(f, nu, nv, MAT['snow'])
    for sg_ in (-1, 1):
        e0, e1 = pt(-A, sg_ * B, eave - pitch * ov), pt(A, sg_ * B, eave - pitch * ov); r0, r1 = pt(-A, 0, eave + rise), pt(A, 0, eave + rise); M.quad(e0 - up * .02, e1 - e0, r0 - e0, MAT['soffit'], 1.2, out=-up); M.beam(e0, e1, .06, MAT['plank'], .2); 
        for g in (-1, 1): M.beam(pt(g * A, sg_ * B, eave - pitch * ov), pt(g * A, 0, eave + rise), .07, MAT['plank'], .24)
        if strings:
            string(e0 - up * .12 + V3 * sg_ * .05, e1 - up * .12 + V3 * sg_ * .05, 0, every, col, I)
            for g, k in ((-1, ends[0]), (1, ends[1])):
                if k: string(pt(g * (A + .05), sg_ * B, eave - pitch * ov - .1), pt(g * (A + .05), 0, eave + rise - .1), 0, every, col, I)
    if win:
        for a, b, n in edges(p): windows(a, b, z0, n, I=wI, frame=frame)
    return dict(p=p, ridge=eave + rise)
def chimney(x, y, z, smoke=1.): M.box(v3(x, y, z + .2), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.32, .85, .32), MAT['brick'], 1); M.field(sg.box(x - .38, y - .38, x + .38, y + .38), lambda a, b, d: z + 1.05 + snowprof(d, .22, .3), MAT['snow'], .3, (.08, .2)); smoke and SMOKE.append([x, z + 1.35, -y, smoke])
def chamfer(c, u, v, h, k): return sg.Polygon([c + u * a * h + v * b * h for a, b in ((1, k), (k, 1), (-k, 1), (-1, k), (-1, -k), (-k, -1), (k, -1), (1, -k))])
def spire(c, u, v, r0, z0, r1, z1, zt, col, I=26., strings_to=None, k=.55, apexI=1.2):
    """broad snow skirt (r0,z0)->(r1,z1), then the steep sheet-metal tent up to zt, flood-lit from its foot"""
    q = chamfer(c, u, v, r0, k); s = R.uniform(0, 99); M.field(q, lambda x, y, d: z0 + .05 + (z1 - z0) * np.clip(d / (r0 - r1), 0, 1) ** 1.15 + snowprof(d, .5) * (1 + .2 * fbm(x + s, y, 2.2, 21)) * np.clip((r0 - r1 - d) / .8, .1, 1) ** .5, MAT['snow'], .55); M.field(q, lambda x, y, d: np.full(len(x), z0 - .2), MAT['soffit'], 1.4, (), True, nb=1.2)
    for a, b, n in edges(q): e = np.array([b[0] - a[0], 0, -(b[1] - a[1])]); o = np.array([n[0], 0, -n[1]]); M.quad(v3(*a, z0 - .2), e, up * .26, MAT['plank'], .9, out=o); string(v3(*a, z0 - .24) + o * .05, v3(*b, z0 - .24) + o * .05, 0, .28, WARM, .07)
    t = chamfer(np.zeros(2), u, v, 1., k); cs = np.array(orient_ccw(t).exterior.coords); prof = lambda w: r1 * (1 - w) ** 1.10 + .07  # slightly concave
    for i in range(8):
        a, b = cs[i], cs[i + 1]; n = np.array([b[1] - a[1], -(b[0] - a[0])]); n /= np.linalg.norm(n); sl = (zt - z1) / r1; N = np.array([n[0] * sl, 1., -n[1] * sl]); N /= np.linalg.norm(N); L = np.linalg.norm(b - a)
        def f(p_, w): r = prof(w); q_ = c + (a + (b - a) * p_[:, None]) * r[:, None]; return np.stack([q_[:, 0], z1 - .3 + (zt - z1 + .3) * w, -q_[:, 1]], 1), np.tile(N, (len(w), 1)), np.stack([(p_ - .5) * L * r, w * (zt - z1)], 1)
        M.patch(f, 5, 26, MAT['metal'], tag=i / 8.); mid = (a + b) / 2; m3 = np.array([mid[0], 0, -mid[1]]); light(v3(*c, z1 + .35) + m3 * (r1 + .75), I / 8, col, .2, 30)
        if strings_to:
            e = c + a * strings_to[0]; string(v3(*c, zt - .1), v3(*e, strings_to[1]), .55, .32, WARM, .02)
    M.beam(v3(*c, zt - .4), v3(*c, zt + 2.0), .05, MAT['iron'], round_=5); bulb(v3(*c, zt + 2.05), np.array([1., .18, .08]) * 2.5, .03); light(v3(*c, zt + .3), apexI, WARM, .2, 14)
def lamp_post(x, y, h=2.9, I=5.5, kind=0):
    z = float(gz(x, y)); M.beam(v3(x, y, z - .3), v3(x, y, z + h - .55), .11, MAT['iron'], round_=7); M.lathe(v3(x, y, z + h - .55), [(.09, 0), (.17, .03), (.21, .42)], 6, MAT['lantern'], .5); M.lathe(v3(x, y, z + h - .13), [(.30, 0), (.17, .14), (.05, .22), (.001, .24)], 6, MAT['iron']); M.lathe(v3(x, y, z + h - .10), [(.31, 0), (.30, .08), (.2, .2), (.001, .27)], 10, MAT['snow']); light(v3(x, y, z + h - .36), I, WARM, .16, 36)
def street(x, y, h=8., I=60., c=(1., .72, .42), d=(1, 0)):
    z = float(gz(x, y)); a = v3(x, y, z - .3); t = v3(x, y, z + h); arm = t + np.array([d[0], 0, -d[1]]) * 1.6 + up * .25; M.beam(a, t, .13, MAT['iron'], round_=6); M.beam(t, arm, .08, MAT['iron'], round_=5); M.box(arm, (np.array([d[0], 0, -d[1]]), up, np.array([d[1], 0, d[0]])), (.38, .05, .14), MAT['iron'], 2); bulb(arm - up * .08, np.array(c) * 7, .10); light(arm - up * .25, I, c, .3, 60)
def fir(x, y, s, lights=0, kind=2, cols=None, I=.6):
    z = float(gz(x, y)); TREES.append([x, z - .12, -y, s, R.uniform(0, 6.28), kind]); 
    if lights: INFO.setdefault('lit', []).append([len(TREES) - 1, lights, *(cols if cols is not None else WARM), I])
BLD = W.load('build.json'); used = set()
def P_(i): used.add(i); return poly_of(i)
nrm = lambda a: np.asarray(a, float) / np.linalg.norm(a)
# ================= Santa Claus Office =================
c = np.array([26.6, -34.2]); u = nrm([-.80, .60]); v = np.array([-u[1], u[0]]); zg = float(gz(8, -22)) + .05; INFO['office'] = [*c.tolist(), zg, *u.tolist()]
for i, e in ((3440, 3.3), (3438, 3.5), (3442, 3.4)):
    p = P_(i); walls(p, zg, zg + e, 'logdark'); hip(p, zg + e, .42, 2.6); [windows(a, b, zg, n, I=.5) for a, b, n in edges(p) if np.linalg.norm(b - a) > 3.2]
low = chamfer(c, u, v, 6.9, .62); walls(low, zg, zg + 3.6, 'stone', None, 0); upq = chamfer(c, u, v, 7.4, .62); z2 = zg + 3.6; walls(upq, z2, z2 + 3.1, 'logwarm', None, 0, tess=.45); M.field(upq, lambda x, y, d: np.full(len(x), z2), MAT['soffit'], 1.2, (), True, nb=1.)
for a, b, n in edges(upq): windows(a, b, z2, n, 1.0, 1.35, .95, 1.22, .85, margin=.35)
for a, b, n in edges(upq):  # corner logs, crossing ends
    for k in range(13): o = np.array([n[0], 0, -n[1]]); e = nrm(np.array([b[0] - a[0], 0, -(b[1] - a[1])])); M.beam(v3(*a, z2 + .12 + k * .24) - e * .28, v3(*a, z2 + .12 + k * .24) + e * .1, .21, MAT['logwarm'], round_=7, tess=3)
spire(c, u, v, 9.6, z2 + 3.1, 3.5, z2 + 5.5, z2 + 18.2, AMB, 62., (13.5, zg + 3.9), .5)
INFO['spire'] = [float(c[0]), z2 + 5.5, float(-c[1]), z2 + 18.2]
# porch: log frame with an open gable, facing the square
P_(3439); pc = c + u * 13.4; fw, fd, eh = 4.6, 3.9, 3.5
def pp(a, b, z): return v3(*(pc + u * a + v * b), zg + z)
for a in (-fd, 0, fd):
    for b in (-fw, fw): M.beam(pp(a, b, -.2), pp(a, b, eh), .34, MAT['logwarm'], round_=10); M.beam(pp(a, b, eh - 1.0), pp(a, b * .74, eh - .1), .18, MAT['logwarm'], round_=7)
    M.beam(pp(a, -fw - .5, eh), pp(a, fw + .5, eh), .32, MAT['logwarm'], round_=9); M.beam(pp(a, 0, eh), pp(a, 0, eh + 2.0), .24, MAT['logwarm'], round_=8)
    for s_ in (-1, 1): M.beam(pp(a, s_ * (fw + .9), eh - .25), pp(a, 0, eh + 2.25), .28, MAT['logwarm'], round_=8); M.beam(pp(a, 0, eh + .15), pp(a, s_ * 2.4, eh + 1.15), .18, MAT['logwarm'], round_=7)
for b in (-fw, fw): M.beam(pp(-fd - .6, b, eh - .05), pp(fd + .8, b, eh - .05), .32, MAT['logwarm'], round_=9)
gc = pc; A = fd + .9
def roofp(sg_):
    e0, e1, r0 = pp(-A, sg_ * (fw + 1.1), eh - .28), pp(A, sg_ * (fw + 1.1), eh - .28), pp(-A, 0, eh + 2.38); M.quad(e0, e1 - e0, r0 - e0, MAT['plank'], .6, out=-up); string(e0 - up * .1, e1 - up * .1, 0, .2, WARM, .06); f0, f1 = pp(A + .05, sg_ * (fw + 1.1), eh - .34), pp(A + .05, 0, eh + 2.30); string(f0, f1, 0, .16, WARM, .10); M.beam(pp(A, sg_ * (fw + 1.1), eh - .22), pp(A, 0, eh + 2.44), .10, MAT['logwarm'], .3)
    def f(a, b): x = np.interp(a, [0, .05, .14, .86, .95, 1], [-A, -A + .1, -A + .4, A - .4, A - .1, A]); y = b * (fw + 1.1); z = zg + eh + 2.45 - np.sqrt(y * y + .12) * .485 + .05 + snowprof(A - np.abs(x), .5) * snowprof(fw + 1.1 - y, 1.) * (1 + .2 * fbm(x * 1. + 7, y + sg_ * 9, 1.9, 21)); q = pc + x[:, None] * u + (y * sg_)[:, None] * v; P = np.stack([q[:, 0], z, -q[:, 1]], 1).reshape(25, 31, 3); N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N *= np.sign(N[..., 1:2]); N /= np.linalg.norm(N, axis=2, keepdims=True); return P.reshape(-1, 3), N.reshape(-1, 3), q
    M.patch(f, 30, 24, MAT['snow'])
roofp(-1); roofp(1); o3 = np.array([u[0], 0, -u[1]]); s3 = np.array([v[0], 0, -v[1]])
M.box(pp(-fd - .3, 0, 1.25), (o3, up, s3), (.09, 1.25, 1.25), MAT['door'], .5); [M.quad(pp(-fd - .19, b - .42, 1.15), s3 * .84, up * 1.1, MAT['window'], 3, tag=.4 + b * .1, out=o3) for b in (-.62, .62)]; [M.quad(pp(-fd - .25, b - .7, .75), s3 * 1.4, up * 1.6, MAT['window'], 3, tag=.7, out=o3) for b in (-2.9, 2.9)]; M.quad(pp(-fd - .4, -fw - .6, -.4), s3 * (2 * fw + 1.2), up * 4.2, MAT['logdark'], .6, out=o3)
M.box(pp(A + .14, 0, eh + .72), (s3, up, o3), (2.15, .34, .05), MAT['sign'], .5, tag=0.); [light(pp(a, b, eh - .5), 5., WARM, .15, 22) for a in (-2.2, 2.0) for b in (-2.2, 2.2)]; light(pp(A + .9, 0, eh + 1.1), 1.6, WARM, .3, 9); [M.lathe(pp(a, b, eh - .62), [(.05, 0), (.15, .05), (.17, .3), (.04, .4)], 8, MAT['lantern'], .8) for a in (-2.2, 2.0) for b in (-2.2, 2.2)]
for b in (-1, 1): fir(*(pc + u * (fd + 1.6) + v * b * 3.6), .62, 170, I=1.0); fir(*(pc + u * (fd + .6) + v * b * 6.6), .5, 110, I=.8)
INFO['porch'] = [*pc.tolist(), zg]
# ================= Gift house, post office, Elf's tower, small old cabins =================
p = P_(3462); z = float(gz(-5, 4)) + .05; walls(p, z, z + 3.5, 'logdark'); hip(p, z + 3.5, .42, 3.3); [windows(a, b, z, n, I=.55) for a, b, n in edges(p) if np.linalg.norm(b - a) > 3.2]
gs = np.array([15.5, 27.5]); gu = nrm([.25, -.97]); gv = np.array([-gu[1], gu[0]]); q = chamfer(gs, gu, gv, 5.2, .6); walls(q, z + 3., z + 7.0, 'logdark', None, 0); [windows(a, b, z + 3.9, n, 1.0, 1.1, .9, 1.3, .8, margin=.3) for a, b, n in edges(q)]; spire(gs, gu, gv, 7.0, z + 7.0, 2.7, z + 8.9, z + 18.0, (1., .16, .30), 44., None, .5)
for i in (3461, 3464): p = P_(i); walls(p, z, z + 3., 'logdark'); hip(p, z + 3., .45, 2.2)
z = float(gz(-60, 3)) + .05
for i, e in ((3435, 3.2), (3436, 3.8), (3437, 4.2)): p = P_(i); walls(p, z, z + e, 'red' if i == 3436 else 'logdark'); hip(p, z + e, .42, 2.8); [windows(a, b, z, n, I=.6) for a, b, n in edges(p) if np.linalg.norm(b - a) > 3.2]
p = P_(3434); cc, eu, ev, hl, hw = rect(p); q = chamfer(cc, eu, ev, 4.3, .72); walls(q, z, z + 6.6, 'logwarm'); [windows(a, b, z + 3.2, n, .95, 1.3, 1.0, 1.3, .7, margin=.3) for a, b, n in edges(q)]; [windows(a, b, z, n, 1.0, 1.3, .9, 1.5, .5, margin=.4) for a, b, n in edges(q)]; spire(cc, eu, ev, 6.0, z + 6.6, 2.5, z + 8.4, z + 16.4, (.30, 1., .42), 30., None, .55); INFO['elf'] = [float(cc[0]), z + 8.4, float(-cc[1])]
cc, ru, rv, hl, hw = rect(P_(3463)); z = float(gz(*cc)) + .1; gable(cc, ru, rv, hl, hw, z, z + 2.5, .62, 'logdark', every=.3); chimney(*(cc + ru * 1.5), z + 2.5 + .62 * hw)
for i in (3465, 3466, 3443, 3441, 3451):
    p = P_(i); z = float(gz(p.centroid.x, p.centroid.y)) + .08; walls(p, z, z + 2.3, 'logdark'); hip(p, z + 2.3, .78, 60, ov=.6, every=.25); [windows(a, b, z, n, .8, .8, 1.0, 1.6, .5, margin=.5) for a, b, n in edges(p)]; SMOKE.append([p.centroid.x, z + 2.6 + .78 * p.minimum_clearance, -p.centroid.y, .8]) if i in (3466, 3443) else 0
# ================= everything else, by size =================
GLASS = {2922, 2923, 2924, 2925, 2930, 2952, 2953, 3413, 3414, 3415, 3416, 3417}
def glass_suite(i):
    p = P_(i); cc, _, _, _, _ = rect(p); f = nrm([.35, .94]); s = np.array([f[1], -f[0]]); z = float(gz(*cc)) + .25; hw, hd = 3.3, 3.9; pt = lambda a, b, h: v3(*(cc + f * a + s * b), z + h); F3 = np.array([f[0], 0, -f[1]]); S3 = np.array([s[0], 0, -s[1]]); T = 4.3; Lw = .75
    # floor, back and side walls, a big raked window that is also the roof, facing the northern sky
    M.box(pt(0, 0, -.15), (F3, up, S3), (hd, .15, hw), MAT['plank'], .8); M.quad(pt(-hd, -hw, .01), S3 * 2 * hw, F3 * 2 * hd, MAT['floor'], .4, out=up)
    top = -1.2; nrmg = np.cross(S3, pt(top, 0, T) - pt(hd, 0, Lw)); nrmg /= np.linalg.norm(nrmg); nrmg *= np.sign(nrmg[1])
    for sg_ in (-1, 1):
        X = [(-hd, -.6), (hd, -.6), (hd, Lw), (top, T), (-hd, T)]
        for off, out in ((.10, 1), (-.02, -1)):
            q = sg.Polygon(X); xs = np.concatenate([np.linspace(X[k], X[(k + 1) % 5], 9)[:-1] for k in range(5)]); g = np.array([(a, b) for a in np.arange(-hd, hd, .5) for b in np.arange(-.5, T, .5) if q.buffer(-.15).contains(sg.Point(a, b))]); A_ = np.concatenate([xs, g]); T_ = Delaunay(A_).simplices; k_ = A_[T_].mean(1); T_ = T_[shapely.contains_xy(q, k_[:, 0], k_[:, 1])]; P = np.array([pt(a, sg_ * (hw + off), b) for a, b in A_]); n = S3 * sg_ * out; fl = np.einsum('ij,j->i', np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]]), n) < 0; T_[fl] = T_[fl][:, ::-1]; M.add(P, np.tile(n, (len(P), 1)), A_, MAT['plank' if out > 0 else 'soffit'], T_)
    M.quad(pt(-hd - .1, -hw - .1, -.6), S3 * (2 * hw + .2), up * (T + .6), MAT['plank'], .6, out=-F3); M.quad(pt(-hd, -hw, 0), S3 * 2 * hw, up * T, MAT['soffit'], .4, out=F3); M.quad(pt(-hd, -hw, T), S3 * 2 * hw, F3 * (hd + top), MAT['soffit'], .5, out=-up)
    r = sg.Polygon([cc + f * a + s * b for a, b in ((-hd - .5, -hw - .5), (top + .05, -hw - .5), (top + .05, hw + .5), (-hd - .5, hw + .5))]); M.field(r, lambda x, y, d: z + T + .05 + snowprof(d, .5) * (1 + .2 * fbm(x, y, 1.7, 23)), MAT['snow'], .4)
    a0, b0 = pt(hd, -hw, Lw), pt(top, -hw, T); M.quad(a0 + nrmg * .03, S3 * 2 * hw, b0 - a0, MAT['glass'], 1.2, out=nrmg); M.quad(pt(hd, -hw, -.1), S3 * 2 * hw, up * (Lw + .1), MAT['plank'], .5, out=F3)
    for k in range(5): b = -hw + 2 * hw * k / 4; M.beam(pt(hd, b, Lw), pt(top, b, T), .07, MAT['iron'], .10, tess=2)
    for k in (0, .5, 1): M.beam(pt(hd + (top - hd) * k, -hw, Lw + (T - Lw) * k), pt(hd + (top - hd) * k, hw, Lw + (T - Lw) * k), .07, MAT['iron'], .10, tess=2)
    M.box(pt(-1.7, .2, .32), (F3, up, S3), (1.05, .25, 1.0), MAT['linen'], .3); M.box(pt(-2.6, .2, .72), (F3, up, S3), (.2, .16, .85), MAT['linen'], .25); M.box(pt(-2.95, .2, .75), (F3, up, S3), (.06, .75, 1.15), MAT['door'], .4); M.box(pt(-1.2, .2, .60), (F3, up, S3), (.55, .035, 1.03), MAT['red'], .3)
    for b in (-1.35, 1.75): M.box(pt(-2.6, b, .28), (F3, up, S3), (.22, .28, .22), MAT['plank'], .4); M.lathe(pt(-2.6, b, .62), [(.11, 0), (.15, .02), (.10, .26)], 10, MAT['lantern'], .6); light(pt(-2.45, b, .92), 1.15, (1., .52, .20), .12, 14)
    light(pt(-1.6, 0, 3.7), 2.6, (1., .58, .26), .35, 16); string(pt(top, -hw - .2, T - .05), pt(hd, -hw - .2, Lw), 0, .3, WARM, .03); string(pt(top, hw + .2, T - .05), pt(hd, hw + .2, Lw), 0, .3, WARM, .03)
    INFO.setdefault('glass', []).append([float(cc[0]), float(cc[1]), z, *f.tolist()])
for i in GLASS: glass_suite(i)
near = lambda p: -440 < p.centroid.x < 290 and -400 < p.centroid.y < 170; ncab = 0
for i, b in enumerate(BLD):
    if i in used: continue
    r = W.rings(b['geom'])
    if not r: continue
    p = poly_of(i)
    if not near(p) or p.area < 5: continue
    zs = float(gz(p.centroid.x, p.centroid.y)) + .1; cc, ru, rv, hl, hw = rect(p); ar = p.area; fill = ar / (4 * hl * hw + 1e-6)
    if ar < 260 and fill > .72 and hw > 1.2:
        e = 2.4 if ar > 40 else 2.1; far = max(abs(cc[0]), abs(cc[1])) > 260; g = gable(cc, ru, rv, max(1.2, hl - .3), max(1., hw - .3), zs, zs + e, .55 if hw < 6 else .42, 'logdark' if ncab % 5 else 'red', every=.42 if not far else .7, win=ar > 18, wI=.45, step=.6, tess=1.); ncab += 1
        if ar > 45 and ncab % 2: chimney(*(cc + ru * hl * .4 + rv * hw * .3), zs + e + .55 * hw * .55, R.uniform(.6, 1.1))
        if ar > 30: light(v3(*(cc + ru * (hl + .8)), zs + 2.0), 2.2, WARM, .15, 18)
    else:
        e = 3.3 if ar < 500 else 4.6; walls(p, zs, zs + e, 'logdark' if i % 3 else 'tealog', tess=1.); hip(p, zs + e, .34 if ar > 500 else .5, 3.4, every=.5, I=.04, step=1.1); [windows(a, c_, zs, n, I=.5, every=3.4) for a, c_, n in edges(p) if np.linalg.norm(c_ - a) > 3.4]
# ================= square: Arctic Circle line, pillars, tree, lanterns =================
LY = -21.5; zp = float(gz(-14, LY)); xs = np.arange(-37, 6.1, 7.); INFO['line'] = [float(xs[0] - 3), float(xs[-1] + 3), LY, zp]
def gpatch(x0, x1, y, w, m, lift): n = int((x1 - x0) / .4); M.patch(lambda a, b: ((lambda X, Y: (np.stack([X, gz(X, Y) + lift, -Y], 1), np.tile(up, (len(X), 1)), np.stack([X, (b - .5) * w], 1)))(x0 + (x1 - x0) * a, y + (b - .5) * w)), n, 2, m)
gpatch(xs[0] - 4, xs[-1] + 4, LY, .42, MAT['line'], .035)
for x in np.arange(xs[0] - 3.5, xs[-1] + 4, .85): light(v3(x, LY, zp + .35), .30, (.60, .80, 1.), .25, 7)
for k, x in enumerate(xs):
    y = LY + 1.35; z = float(gz(x, y)); M.box(v3(x, y, z + .55), ((1, 0, 0), up, (0, 0, 1)), (.52, .75, .52), MAT['stone'], .25); M.field(sg.box(x - .6, y - .6, x + .6, y + .6), lambda a, b, d: z + 1.30 + snowprof(d, .20, .25), MAT['snow'], .2, (.06, .15)); M.box(v3(x, y, z + 2.45), ((1, 0, 0), up, (0, 0, 1)), (.21, 1.25, .21), MAT['pillar'], .25)
    M.box(v3(x, y, z + 3.75), ((1, 0, 0), up, (0, 0, 1)), (.36, .06, .36), MAT['iron'], .3); [M.quad(v3(x, y, z + 3.82) + np.array([a, 0, b]) * .27 - np.array([-b, 0, a]) * .27, np.array([-b, 0, a]) * .54, up * .62, MAT['lantern'], .3, tag=.9, out=np.array([a, 0, b])) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]; [M.beam(v3(x + a * .28, y + b * .28, z + 3.8), v3(x + a * .28, y + b * .28, z + 4.46), .05, MAT['iron']) for a in (-1, 1) for b in (-1, 1)]
    M.lathe(v3(x, y, z + 4.44), [(.62, 0), (.60, .08), (.10, .52), (.001, .56)], 4, MAT['iron'], tess=.2); M.lathe(v3(x, y, z + 4.50), [(.64, 0), (.62, .16), (.40, .40), (.12, .62), (.001, .66)], 14, MAT['snow'], tess=.12)
    for a, b in ((.75, 0), (-.75, 0), (0, .75), (0, -.75)): light(v3(x + a, y + b, z + 4.0), 2.6, AMB * .5 + WARM * .5, .18, 26)
    if k: string(v3(xs[k - 1], y, z + 4.2), v3(x, y, z + 4.2), .35, .22, np.array([.18, .42, 1.]) * 1.3, .05)
x0t, y0t = 5.0, -5.5; zt = float(gz(x0t, y0t)); TREES.append([x0t, zt - .2, -y0t, 1.22, .8, 1]); INFO['xmas'] = [x0t, zt, -y0t, 1.22, .8, len(TREES) - 1]
for k in range(9): a = k * 2.399; light(v3(x0t + 2.6 * np.cos(a) * (1 - k / 11), y0t + 2.6 * np.sin(a) * (1 - k / 11), zt + 1.4 + k * 1.55), 3.6, (1., .60, .26), .5, 30)
light(v3(x0t, y0t, zt + 17.2), 5., (1., .8, .45), .2, 30)
for x, y in ((-26, -8), (-14, -34), (-30, -40), (-6, -48), (24, 6), (40, 9), (56, 12), (70, 16), (-46, 4), (-38, -52), (66, -10), (88, 0), (12, 8), (-52, -58)): lamp_post(x, y)
import actors
SN = np.array([-3., -33.]); INFO['snowman'] = [float(SN[0]), float(SN[1]), float(gz(*SN))]; sm = actors.snowman(); yw = np.radians(48)
for V_, I_ in zip(sm.V, sm.I): V_ = V_.copy(); cw, sw = np.cos(yw), np.sin(yw); Q = V_.copy(); Q[:, 0] = V_[:, 0] * cw + V_[:, 2] * sw + SN[0]; Q[:, 2] = -V_[:, 0] * sw + V_[:, 2] * cw - SN[1]; Q[:, 1] += gz(*SN) - .12; Q[:, 3] = V_[:, 3] * cw + V_[:, 5] * sw; Q[:, 5] = -V_[:, 3] * sw + V_[:, 5] * cw; M.V.append(Q); M.I.append(I_ - I_.min() + M.n); M.n += len(Q)
g = orient_ccw(poly_of(3462)).buffer(2.6, join_style='mitre').exterior
for k in np.arange(0, g.length, 6.5):
    q = g.interpolate(k)
    if q.y < 16 + .1 * q.x and W.Grid and -40 < q.x < 78: fir(q.x, q.y, R.uniform(.38, .56), 100, cols=WARM if int(k / 6.5) % 4 else np.array([.35, .6, 1.]))
for i in (3442, 3438, 3437):
    g = orient_ccw(poly_of(i)).buffer(2.3).exterior; 
    for k in np.arange(3, g.length, 9.): q = g.interpolate(k); (min(poly_of(j).distance(q) for j in (3437, 3436, 3435, 3438, 3440, 3442, 3439)) > 1.9 and np.hypot(q.x - pc[0], q.y - pc[1]) > 8) and fir(q.x, q.y, R.uniform(.36, .55), 90)
# street lights along the real roads
occ = []
for r in W.load('roads.json'):
    cl = r.get('class'); sp = dict(trunk=38, secondary=34, tertiary=32, residential=30, unclassified=32, service=34).get(cl)
    if not sp or r.get('subtype') == 'rail': continue
    for l in W.lines(r['geom']):
        g = sg.LineString([W.P(q) for q in l])
        for k in np.arange(sp / 2, g.length, sp):
            a, b = g.interpolate(k), g.interpolate(min(g.length, k + 1)); d = np.array([b.x - a.x, b.y - a.y]); d = d / (np.linalg.norm(d) + 1e-9); q = np.array([a.x, a.y]) + np.array([-d[1], d[0]]) * (W.WIDTH[cl] / 2 + 1.4)
            if not (-425 < q[0] < 275 and -385 < q[1] < 155) or any(np.hypot(*(q - o)) < sp * .72 for o in occ) or (-60 < q[0] < 95 and -55 < q[1] < 20): continue
            if any(shapely.contains_xy(sg.box(-1, -1, 1, 1), 9, 9) for _ in ()): continue
            occ.append(q); street(q[0], q[1], 9. if cl == 'trunk' else 6., 90. if cl == 'trunk' else 26., (1., .70, .38) if cl != 'trunk' else (1., .62, .28), (d[1], -d[0]))
# coloured flood lights under trees at the rim of the square
for x, y, cl in ((-36, 26, (.15, 1., .35)), (-20, 36, (.25, .4, 1.)), (92, -22, (.6, .2, 1.)), (100, 22, (.15, 1., .4)), (-94, 6, (.25, .45, 1.)), (-20, -72, (.7, .2, 1.)), (30, -72, (.15, .9, .5)), (-88, -40, (.2, .5, 1.)), (60, -62, (.2, .5, 1.))):
    for k in range(4): a = R.uniform(0, 6.28); q = np.array([x, y]) + R.uniform(1.5, 6) * np.array([np.cos(a), np.sin(a)]); TREES.append([q[0], float(gz(*q)) - .2, -q[1], R.uniform(.8, 1.15), R.uniform(0, 6), [1, 4, 0, 1][k]])
    light(v3(x, y, float(gz(x, y)) + .5), 9., cl, .2, 24)
# ---- fairy lights sit on the outer twigs of the real tree meshes
KN = ['tykky', 'spruce', 'young', 'bent', 'slim']
def crown(kind):
    f = open(D + f'tree_{KN[kind]}_1.bin', 'rb'); n = np.fromfile(f, np.uint32, 2); q = np.fromfile(f, np.float32, n[0] * 8).reshape(-1, 8); q = q[q[:, 6] < .5]; r = np.hypot(q[:, 0], q[:, 2]); h = (q[:, 1] / .5).astype(int); mx = np.zeros(h.max() + 1); np.maximum.at(mx, h, r); return q[(r > .72 * mx[h]) & (q[:, 1] > .5), :6]
def dress(ti, n, col, I, size=.018, spiral=0):
    x, y, z, s, yaw, k = TREES[ti]; q = crown(int(k))
    if spiral: a = np.arctan2(q[:, 2], q[:, 0]) / 6.2832 % 1; ph = (q[:, 1] / spiral - a) % 1; q = q[(ph < .22)]
    q = q[R.choice(len(q), min(n, len(q)), replace=False)]; p = (q[:, :3] + q[:, 3:] * .05) * s; c, sn = np.cos(yaw), np.sin(yaw); P = np.stack([x + p[:, 0] * c + p[:, 2] * sn, y + p[:, 1], z - p[:, 0] * sn + p[:, 2] * c], 1); C = np.tile(np.asarray(col, float), (len(P), 1)) * R.uniform(.6, 1.35, (len(P), 1)); bulb(P, C, size, R.uniform(0, 1, len(P))); Hh = q[:, 1].max() * s
    if I: [light((x + np.cos(j * 2.1) * Hh * .26, y + Hh * (.25 + .16 * j), z + np.sin(j * 2.1) * Hh * .26), I / 3, col, .3, 16) for j in range(3)]
for ti, n, r_, g_, b_, I in INFO.get('lit', []): dress(int(ti), int(n), (r_, g_, b_), I)
X = INFO['xmas']; dress(X[5], 2300, np.array([1., .60, .24]) * 1.25, 0, .026, 1.25); dress(X[5], 240, (1., .10, .05), 0, .045); th = float(crown(1)[:, 1].max()) * X[3]; ax = 0.10 * X[3]; top = np.array([X[0] + ax * np.cos(X[4]), X[1] + th + .75, X[2] - ax * np.sin(X[4])]); INFO['star'] = top.tolist()
for k in range(5):  # a five-pointed star, seen from all sides
    for j in range(4):
        a = j * np.pi / 4; e = lambda r, w: top + np.array([np.cos(a) * np.sin(w), 0, np.sin(a) * np.sin(w)]) * r + up * np.cos(w) * r; w0 = k * 1.25664; string(e(.72, w0), e(.27, w0 + .62832), 0, .06, np.array([1., .82, .45]) * 1.6, 0, .03); string(e(.72, w0), e(.27, w0 - .62832), 0, .06, np.array([1., .82, .45]) * 1.6, 0, .03)
np.array(TREES, np.float32).tofile(D + 'proptrees.bin')
nv, ni = M.save(D + 'village.bin'); L = np.array(LI, np.float32); L.tofile(D + 'lights.bin'); B = np.concatenate(BU).astype(np.float32); B.tofile(D + 'bulbs.bin'); json.dump(dict(trees=np.round(np.array(TREES, float), 3).tolist(), smoke=np.round(np.array(SMOKE, float), 2).tolist(), **INFO), open(D + 'props.json', 'w')); print('village', nv, 'verts', ni, 'tris', len(L), 'lights', len(B), 'bulbs', len(TREES), 'props trees', len(SMOKE), 'smoke; street lamps', len(occ))
