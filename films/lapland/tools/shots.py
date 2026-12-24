"""The film as data: eight cinema shots, 24 fps, 60 s, cut on the bars of the score (2.5 s each).  usage: shots.py datadir -> frames.bin [stills: shots.py datadir out.bin t1 t2 ...]
map coordinates: x east, y north, z height above datum"""
import sys, os, json, numpy as np
sys.argv[1] = sys.argv[1].rstrip('/'); import world as W
D = W.D; FPS, T = 24, 60.; A = lambda *a: np.array(a, float); G = json.load(open(D + 'props.json')); IX = json.load(open(D + 'actors.json')); IH = np.load(D + 'inner.npz'); H = IH['H']
_x, _y = np.arange(W.T2[0], W.T2[1] + .1, .3), np.arange(W.T2[2], W.T2[3] + .1, .3); H2 = W.ridge(*np.meshgrid(_x, _y))[0]; _fc = {}
def bil(h, u, v): i, j = int(u), int(v); a, b = u - i, v - j; i1, j1 = min(i + 1, h.shape[1] - 1), min(j + 1, h.shape[0] - 1); return float((h[j, i] * (1 - a) + h[j, i1] * a) * (1 - b) + (h[j1, i] * (1 - a) + h[j1, i1] * a) * b)
def gnd(x, y):
    x, y = float(x), float(y)
    if W.IN[0] < x < W.IN[1] and W.IN[2] < y < W.IN[3]: return bil(H, (x - W.IN[0]) / .5, (y - W.IN[2]) / .5)
    if W.T2[0] < x < W.T2[1] and W.T2[2] < y < W.T2[3]: return bil(H2, (x - W.T2[0]) / .3, (y - W.T2[2]) / .3)
    k = (round(x, 2), round(y, 2)); _fc.setdefault(k, None); _fc[k] = _fc[k] if _fc[k] is not None else float(np.atleast_1d(W.flat(A(x), A(y)))[0]); return _fc[k]
clamp = lambda x, a=0., b=1.: min(b, max(a, x)); lerp = lambda a, b, k: a + (b - a) * k
def ss(a, b, x): k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k)
def sm(a, b, x): k = clamp((x - a) / (b - a)); return k ** 3 * (k * (k * 6 - 15) + 10)
def glide(u, e=.18): # constant speed with soft ends that never quite stop
    f = lambda x: x * (1 - .35 * e) ; return u + .10 * np.sin(2 * np.pi * u) * -e / .18 * .55
def dirv(az, el): a, e = np.radians(az), np.radians(el); return A(np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e))
def spline(ks, u):
    """Catmull-Rom through equally spaced points"""
    P = [np.asarray(k, float) for k in ks]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; n = len(ks) - 1; x = clamp(u) * n; i = min(n - 1, int(x)); f = x - i; a, b, c, d = P[i:i + 4]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
END = (146., 47.)  # azimuth, elevation of the sky frame shared by the first and the last image
# ---------- people ----------
R = np.random.default_rng(24); WALK = [((-34, -14), (14, 4), 1.05), ((20, 2), (-24, -26), 1.0), ((14.5, -20), (-6, -9), 1.1), ((66, 14), (22, 8), 1.0), ((-30, -34), (6, -16), 1.05), ((30, 0), (62, 6), 1.1), ((-44, 0), (-12, -14), .95), ((12, -17), (-10, -44), 1.), ((-22, -7), (-30, -46), 1.), ((44, 4), (14, -14), 1.05), ((-8, -40), (12, -20), .9), ((2, 4), (34, 8), 1.)]
STAND = [(-11.2, -19.0, 210, 0), (-10.1, -19.6, 215, 2), (-12.6, -25.2, 20, 1), (9.4, -9.6, 130, 0), (10.6, -8.4, 150, 2), (0.2, -10.2, 40, 0), (-.9, -9.2, 45, 0), (3.0, -12.2, 10, 1), (-5.4, -31.2, 130, 2), (-6.3, -32.0, 110, 0), (-9.0, -29.6, 118, 1), (-21., -26.4, 70, 0), (-20.2, -27.6, 40, 0), (18., -15.2, 200, 0), (33, 3, 180, 0), (-33.6, -12, 30, 2), (-32.6, -11, 210, 0), (58, 2, 100, 0), (59, 1, 280, 2)]
def person(p0, az, mesh, tag, s, t0=None, p1=None, az1=None):
    m = lambda p, a: (lambda c, k: [c * s, 0, -k * s, 0, s, 0, k * s, 0, c * s, p[0], p[2], -p[1]])(np.sin(np.radians(a)), np.cos(np.radians(a))); return [mesh, tag, *m(p0, az), *m(p1 if p1 is not None else p0, az1 if az1 is not None else az)]
def crowd(t, dt):
    o = []
    for i, (a, b, v) in enumerate(WALK):
        a, b = A(*a), A(*b); L = np.linalg.norm(b - a); d = (b - a) / L; n = 2 if i % 3 else 1
        for k in range(n):
            off = A(-d[1], d[0]) * (.55 * k); S = [1., .92, .66][(i + k) % 3 if k else 0]; f = lambda t: (a + off + d * ((t * v + i * 7.3 + k * .25) % L)); p, q = f(t), f(t + dt)
            if np.linalg.norm(q - p) > 1: q = p
            ph = int(((t * v + i * .37 + k * .21) / (1.32 * S) % 1) * 8); az = np.degrees(np.arctan2(d[0], d[1])); o.append(person([*p, gnd(*p) - .02], az, IX['walk'] + ph, ((i * 5 + k * 3) % 8 + .5) / 8, S, p1=[*q, gnd(*q) - .02]))
    for i, (x, y, az, m) in enumerate(STAND): o.append(person([x, y, gnd(x, y) - .02], az + 4 * np.sin(t * .4 + i), IX['stand'] + m, ((i * 3 + 1) % 8 + .5) / 8, [1, .95, .7, 1][i % 4]))
    return o
def frame3(f, up=A(0, 0, 1)): f = f / np.linalg.norm(f); r = np.cross(f, up); r /= np.linalg.norm(r); return r, np.cross(r, f), f
def xf(p, f, up, s): r, u, f = frame3(f, up); c = lambda v: [v[0] * s, v[2] * s, -v[1] * s]; return [*c(f), *c(u), *c(r), p[0], p[2], -p[1]]
def team(path, t, dt, s, n, freq, gap=2.55, first=3.55, hover=0., phase0=0.):
    """sleigh at arc position path(t); deer ahead of it in pairs; path(t, ahead metres) -> point"""
    o = []; pose = lambda t, a, side, h: (lambda p, q: (p, q - p))(path(t, a), path(t, a + .4))
    def put(mesh, a, side, bob):
        m = []
        for tt in (t, t + dt): p, f = pose(tt, a, side, 0); r, u, f = frame3(f); m.append(xf(p + r * side * s + u * bob(tt), f, A(0, 0, 1), s))
        o.append([mesh, .3, *m[0], *m[1]])
    put(IX['sleigh'], 0, 0, lambda t: .02 * np.sin(t * 7) + hover)
    for i in range(n): row = i // 2; lead = n % 2 and i == n - 1; ph = (t * freq + phase0 + i * .37) % 1; put(IX['deer'] + int(ph * 16), (first + row * gap) * s, 0 if lead or n == 1 else (.62 if i % 2 else -.62), lambda t: hover)
    return o
# ---------- shots: each returns eye, target or direction, vertical fov, focus point/distance, lens radius, params ----------
C0 = A(26.6, -34.2); SP = G['spire']; TREE = A(5.0, -5.5); LY = G['line'][2]; MOON = dict(maz=232., mel=26., mi=.42)
def s1(t, u):  # over the snow-laden crowns of the ridge; comes down from the aurora
    x, y = -372 + 9 * u, 908 - 21 * u; k = ss(.03, .92, u); e = A(x, y, gnd(-366, 893) + 18.5 - 3.0 * u); az = END[0] + 11 * ss(.1, 1, u); el = lerp(END[1], .8, k)
    return dict(e=e, d=dirv(az, el), fov=50 - 4 * k, focus=lerp(200, 15, ss(.35, .75, u)), lens=.055, a=(1.15, 1, 1, .55), again=1.15, moon=(228, 17, .72 + .25 * k), haze=.0015, snow=.25, expo=1.15 + .20 * k)
def s2(t, u):  # crane: out of the trees, the village opens
    k = glide(u); e = spline([(150, -276, 14), (145, -266, 20), (138, -251, 33), (131, -236, 48), (126, -225, 61)], k); tg = spline([(60, -120, 24), (32, -76, 22), (14, -46, 21), (4, -30, 25), (-2, -22, 34)], k); return dict(e=e, p=tg, fov=46, focus=lerp(16, 240, ss(.05, .40, u)), lens=.05, a=(1.15, 1, 1, OF[1][1]), at=OF[1][0], again=3.3, moon=(66, 20, .42), haze=.0013, lamps=4.0, expo=1.25, bulbs=1.6)
def s3(t, u):  # straight down, turning
    k = glide(u); a = np.radians(lerp(24, -22, k)); z = lerp(112, 74, k); c = A(2.5, -19.5) + A(3, 2) * (k - .5); return dict(e=A(*c, 1.6 + z), f=A(0, 0, -1), up=A(np.sin(a), np.cos(a), 0), fov=44, focus=z - 6, lens=.10, a=(1, 1, 1, 0), again=2.6, moon=(118, 24, .36), haze=.0006, lamps=4.2, expo=1.22, snow=.8, spark=.6)
def s4(t, u):  # long lens round the spire, the great tree slides across
    k = glide(u); az = lerp(-45.5, -29, k); d = 66.; q = C0 + d * A(np.sin(np.radians(az)), np.cos(np.radians(az))); e = A(*q, 13.5 - 4.5 * k); return dict(e=e, p=A(C0[0] - 1.2, C0[1], 11.2), fov=27, focus=lerp(30, 61, ss(.18, .52, u)), lens=.075, a=(1.2, 1, 1, OF[3][1]), at=OF[3][0], again=2.4, moon=(20, 26, .34), haze=.0012, lamps=2.7, expo=1.0, snow=.6)
def s5(t, u):  # low along the Arctic Circle
    k = glide(u); e = A(lerp(-40.2, -18.5, k), lerp(-22.9, -22.35, k), 1.62 + lerp(.42, 1.15, sm(0, 1, u))); tg = A(lerp(-5, 16, k), lerp(-20.9, -20.4, k), lerp(5.6, 7.4, k)); return dict(e=e, p=tg, fov=46, focus=lerp(7.2, 38, sm(.28, .80, u)), lens=.034, a=(1.2, 1, 1, OF[4][1]), at=OF[4][0], again=2.3, moon=(200, 24, .32), haze=.0020, lamps=2.5, expo=1.0, snow=.9)
SX = lambda t: -455 + 6.2 * (t - 35)
TR = lambda x: 985 + 4.5 * np.sin((x + 400) / 38)
def s6path(t, ahead=0.): x = SX(t) + ahead; return A(x, TR(x), gnd(x, TR(x)) - .015)
def s6(t, u):  # sleigh in the ridge forest: from the side, round to three-quarter front
    k = ss(-.12, 1.08, u); x = SX(t); gz = gnd(x + 2, 985.); th = np.radians(lerp(92, 34, k)); rd = lerp(17.6, 13.6, k); e = A(x + 2.4 + rd * np.cos(th), 985 - rd * np.sin(th), gz + lerp(2.3, 1.3, k)); p = s6path(t, lerp(1.7, 2.6, k)); return dict(e=e, p=A(p[0], p[1], gz + lerp(3.7, 2.5, k)), fov=lerp(43, 35, k), focus=('p', s6path(t, lerp(1.6, 4.4, k)) + A(0, 0, 1)), lens=.042, a=(1.15, 1, 1, OF[5][1]), at=OF[5][0], again=2.4, moon=(318, 21, .75), haze=.0040, lamps=2., expo=1.25, snow=1.2, sleigh=1)
def s7(t, u):  # glass-roofed suite under the aurora
    g = next(q for q in G['glass'] if abs(q[0] - 175) < 1.5 and abs(q[1] + 315.7) < 1.5); c = A(*g[:2]); f = A(*g[3:5]); s = A(f[1], -f[0]); k = glide(u); q = c + f * lerp(15.5, 8.4, k) + s * lerp(-8.5, -3.0, k); z = g[2]; return dict(e=A(*q, max(z + lerp(1.1, 2.6, sm(0, 1, u)), gnd(*q) + lerp(.95, 1.5, u))), p=A(*(c + s * lerp(1.6, .2, k)), z + lerp(3.6, 3.0, k)), fov=46, focus=('p', A(*c, z + 1.2)), lens=.034, a=(1.25, 1, 1, OF[6][1]), at=OF[6][0], again=2.3, moon=(300, 26, .40), haze=.0016, lamps=5., expo=1.05, snow=.7, smoke=0.)
def s8santa(t, ahead=0.):  # across the aurora, right to left, climbing
    if ahead: e = .012; b, b2 = s8santa(t), s8santa(t + e); return s8santa(t + ahead * e / np.linalg.norm(b2 - b))
    q = (t - 53.9) / 5.0; az = np.radians(lerp(178, 104, q)); el = np.radians(lerp(16, 44, q) + 3.0 * np.sin(q * 6.0)); r = 105 + 45 * q; return A(-31 + r * np.sin(az) * np.cos(el), 27 + r * np.cos(az) * np.cos(el), 40 + r * np.sin(el))
def s8(t, u):  # grand crane: the square, the great tree, the office; then up into the crown of the aurora
    e = spline([(-16, 9, 13.5), (-18, 12, 17.5), (-22, 17, 26), (-27, 23, 36), (-31, 27, 42)], glide(u)); w = ss(.10, 1.0, u); return dict(e=e, d=dirv(lerp(134, END[0], ss(.05, 1., u)), lerp(-6, END[1], w)), fov=lerp(52, 50, w), focus=lerp(56, 200, ss(.10, .5, u)), lens=lerp(.04, .055, u), a=(1.15 + .15 * np.sin(np.pi * u) ** 2, 1, 1, .55), again=1.15 + .25 * (1 - w), moon=(228, 18, .40 + .32 * w), haze=.0013 + .0002 * w, lamps=3.1, expo=1.10 + .05 * w, snow=.5 - .25 * w, santa=1)
OF = [(0, .55), (20, 1.6), (0, 0), (0, -.75), (0, .2), (0, .4), (0, -.9), (0, .55)]  # aurora clock offset and north-south shift per shot
SHOTS = [(0, 7.5, s1), (7.5, 15, s2), (15, 20, s3), (20, 27.5, s4), (27.5, 35, s5), (35, 42.5, s6), (42.5, 50, s7), (50, 60, s8)]
def cam(q):
    f = q.get('f'); f = q['d'] if 'd' in q else q['p'] - q['e'] if f is None else f; r, u, f = frame3(f, q.get('up', A(0, 0, 1))); c = lambda v: [v[0], v[2], -v[1]]; return [*c(q['e']), *c(r), *c(u), *c(f)], f
def record(t):
    shot_ = max(k for k, s in enumerate(SHOTS) if t >= s[0] - 1e-6); a, b, fn = SHOTS[shot_]; dt = .5 / FPS; q = fn(t, (t - a) / (b - a)); q1 = fn(t + dt, (t + dt - a) / (b - a)); fl = lambda t: .0009 * A(np.sin(t * 1.7) + .5 * np.sin(t * 3.1 + 1), np.cos(t * 1.3 + 2) + .5 * np.sin(t * 2.7), np.sin(t * 1.1 + 4))
    for z, tt in ((q, t), (q1, t + dt)):
        if fn not in (s1, s8, s3): z['p' if 'p' in z else 'd'] = z['p' if 'p' in z else 'd'] + fl(tt) * np.linalg.norm(z['p'] - z['e'])
    c0, f = cam(q); c1, _ = cam(q1); fo = q['focus']; fo = float((fo[1] - q['e']) @ f) if isinstance(fo, tuple) else fo; m = q.get('moon', (232, 26, .4)); md = dirv(m[0], m[1]); mi = m[2]; act, dyn = [], []
    prt = []
    if fn in (s3, s4, s5, s8): act += crowd(t, dt)
    if q.get('sleigh'):
        act += team(s6path, t, dt, 1.0, 2, 1.62)
        for sd in (-.62, .62): z = [(lambda p, fw: p + frame3(fw)[2] * 1.26 + frame3(fw)[0] * sd + A(0, 0, 1.6))(s6path(x), s6path(x, .4) - s6path(x)) for x in (t, t + dt)]; dyn.append([z[0][0], z[0][2], -z[0][1], z[1][0], z[1][2], -z[1][1], 5.4, 2.7, .85, .16])
        z = [s6path(x, 10.5) + A(0, -7.5, 6.5) for x in (t, t + dt)]; dyn.append([z[0][0], z[0][2], -z[0][1], z[1][0], z[1][2], -z[1][1], 15., 20., 28., 1.6])  # the film crew's own soft key
        for i in range(int((t - 1.1 - 34) * 260), int((t - 34) * 260)):  # snow thrown up by hooves and runners
            t0 = 34 + i / 260; g_ = t - t0; rr = np.random.default_rng(i + 9999); off = rr.choice([3.1, 4.0, -.9, -1.2, 1.1]); b = s6path(t0, off); v = A(2.2, 0, 0) + rr.normal(0, 1, 3) * A(.9, .55, .5) + A(0, 0, 1.5); f_ = lambda a: b + A(0, rr.uniform(0, 0), .05) + A(0, (i % 7 - 3) * .16, 0) + v * a * np.exp(-a * .9) - A(0, 0, 2.6) * a * a
            if g_ > 0 and f_(g_)[2] > b[2] - .05: a0, a1 = f_(g_), f_(g_ + dt); sz = rr.uniform(.004, .013); prt.append([a0[0], a0[2], -a0[1], a1[0], a1[2], -a1[1], .9, .95, 1., sz, 1.])
    if q.get('santa') and t > 53.0:
        if t < 58.9: act += team(s8santa, t, dt, 1.75, 9, 2.0)
        for i in range(int((t - 2.1) * 300), int(t * 300)):  # stardust in the wake
            t0 = i / 300; g_ = t - t0; rr = np.random.default_rng(i)
            if t0 < 53.2 or t0 > 58.4: continue
            b = s8santa(t0, -2.); n_ = rr.normal(0, 1, 3) * A(.5, .5, .4); f_ = lambda a: b + n_ * (.5 + 1.5 * a) - A(0, 0, .8) * a * a; a0, a1 = f_(g_), f_(g_ + dt); k_ = max(0, 1 - g_ / 2.1) ** 1.6 * (1 - ss(57.6, 58.4, t0)) * (.5 + .5 * np.sin(i * 1.7 + t * 19)) ** 2; prt.append([a0[0], a0[2], -a0[1], a1[0], a1[2], -a1[1], 420 * k_, 270 * k_, 110 * k_, .03, 0.])
    g = q.get; rec = [*c0, *c1, np.tan(np.radians(q['fov']) / 2), fo, q['lens'], g('expo', 1.), t, *q['a'], g('again', 2.8), md[0], md[2], -md[1], .66 * mi, .82 * mi, 1.12 * mi, g('haze', .0015), g('spark', 1.), g('lamps', 2.4), g('bulbs', 1.), g('snow', 0.), .10, .42, 1., g('smoke', 1.), g('stars', 1.), 1.16, 60., shot_, len(act), len(dyn), (t + g('at', 0.)) % 60, len(prt)]
    return np.concatenate([np.array(rec, np.float32)] + [np.array(a, np.float32) for a in act + dyn + prt])
def cull(clear=False):
    """trees that would stand in the lens, one bit per shot.  clear: fell them for good, before the light bake, so that no shade stays behind"""
    T = np.concatenate([np.fromfile(D + 'forest.bin', np.float32).reshape(-1, 6), np.fromfile(D + 'proptrees.bin', np.float32).reshape(-1, 6)]); x, y = T[:, 0], -T[:, 2]; m = np.zeros(len(T), np.uint8); nf = len(T) - 78; rnd = np.random.default_rng(5).uniform(0, 1, len(T))
    for i, (a, b, fn) in enumerate(SHOTS):
        P = np.array([fn(t, (t - a) / (b - a))['e'] for t in np.linspace(a, b - .02, 40)]); near = np.abs(x - P[:, 0].mean()) + np.abs(y - P[:, 1].mean()) < 400; j = np.where(near)[0]; d = np.hypot(x[j, None] - P[None, :, 0], y[j, None] - P[None, :, 1]); top = T[j, 1] + 15 * T[j, 3]; R_ = {0: 3.4, 5: 0, 7: 9}.get(i, 5.); hit = ((d < R_) & (top[:, None] > P[None, :, 2] - 2.5)).any(1); m[j[hit]] |= 1 << i
        if fn is s6: k = (y > P[:, 1].min() - 3) & (y < W.trail(x) - 1) & (x > -500) & (x < -366); keep = np.zeros(len(T), bool); m[k & ~keep] |= 1 << i
        if fn is s2 and clear: k = (x > 5) & (x < 150) & (y > -235) & (y < -60) & (rnd < .72); k[nf:] = False; m[k] |= 1 << i
        if fn is s7: g = next(q for q in G['glass'] if abs(q[0] - 175) < 1.5 and abs(q[1] + 315.7) < 1.5); k = np.hypot(x - g[0] - 4, y - g[1] - 6) < 13; m[k] |= 1 << i
    if clear: k = m[:nf] == 0; T[:nf][k].astype(np.float32).tofile(D + 'forest.bin'); print('felled', int((~k).sum())); return cull()
    m.tofile(D + 'cull.bin'); print('culled per shot', [int((m >> i & 1).sum()) for i in range(8)])
if __name__ == '__main__':
    if '--clear' in sys.argv: cull(True); sys.exit()
    if len(sys.argv) < 4 or '--cull' in sys.argv: cull()
    sys.argv = [a for a in sys.argv if a != '--cull']
    if len(sys.argv) > 3: open(sys.argv[2], 'wb').write(b''.join(record(float(t)).tobytes() for t in sys.argv[3:]))
    else:
        n = int(T * FPS); rs = [record(i / FPS) for i in range(n)]; open(D + 'frames.tmp', 'wb').write(b''.join(r.tobytes() for r in rs)); os.replace(D + 'frames.tmp', D + 'frames.bin'); print(n, 'frames')
        e = np.array([r[[0, 1, 2, 9, 10, 11]] for r in rs]); c = [int(s[0] * FPS) for s in SHOTS] + [n]
        for i in range(8): p = e[c[i]:c[i + 1]]; v = np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1) * FPS; w = np.degrees(np.arccos(np.clip((p[1:, 3:] * p[:-1, 3:]).sum(1), -1, 1))) * FPS; print(i + 1, 'speed %.1f-%.1f m/s' % (v.min(), v.max()), 'turn %.1f-%.1f deg/s' % (w.min(), w.max()), 'height', np.round(p[[0, -1], 1], 1))
        print('loop', np.abs(e[0, 3:] - e[-1, 3:]).max())
