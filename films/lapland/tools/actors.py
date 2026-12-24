"""Reindeer (16 phases of a trot), sleigh with Santa, visitors (8 walking phases + standing poses), snowman.  Soft bodies are smooth-blended capsules polygonised with marching cubes.
usage: actors.py datadir -> actors.bin actors.json.  +x is forward, y up, feet at y=0"""
import sys, json, numpy as np
from skimage.measure import marching_cubes
sys.argv[1] = sys.argv[1].rstrip('/')
from kit import Mesh, MAT
A = np.array
def cone(a, b, r0, r1, m, tag=0., sq=(1, 1, 1)): return ('c', A(a, float), A(b, float), r0, r1, m, tag, A(sq, float))
def ball(c, r, m, tag=0., sq=(1, 1, 1)): return cone(c, A(c, float) + A([1e-3, 0, 0]), r, r, m, tag, sq)
def sdf(P, q):
    _, a, b, r0, r1, _, _, sq = q; c = (a + b) / 2; X = (P - c) / sq; a, b = (a - c) / sq, (b - c) / sq; d = b - a; h = np.clip(((X - a) @ d) / (d @ d), 0, 1); return (np.linalg.norm(X - a - h[..., None] * d, axis=-1) - (r0 + (r1 - r0) * h)) * sq.min()
def skin(M, prims, vox, k, bump=None):
    lo = np.min([np.minimum(q[1], q[2]) - max(q[3], q[4]) * q[7].max() * 1.15 for q in prims], 0) - 3 * vox; hi = np.max([np.maximum(q[1], q[2]) + max(q[3], q[4]) * q[7].max() * 1.15 for q in prims], 0) + 3 * vox; n = np.ceil((hi - lo) / vox).astype(int) + 1; ax = [lo[i] + vox * np.arange(n[i]) for i in range(3)]; F = np.full(n, 9., np.float32)
    for q in prims:
        r = max(q[3], q[4]) * q[7].max() + .16 + 2 * k; i0 = np.maximum(((np.minimum(q[1], q[2]) - r - lo) / vox).astype(int), 0); i1 = np.minimum(((np.maximum(q[1], q[2]) + r - lo) / vox).astype(int) + 2, n); s = tuple(slice(a, b) for a, b in zip(i0, i1)); P = np.stack(np.meshgrid(*[ax[i][s[i]] for i in range(3)], indexing='ij'), -1); d = sdf(P, q); f = F[s]; h = np.clip(k - np.abs(d - f), 0, None) / k; F[s] = np.minimum(d, f) - h * h * k * .25
    v, f, nn, _ = marching_cubes(F, 0, spacing=(vox,) * 3); v = v + lo; D = np.stack([sdf(v, q) for q in prims]); w = np.exp(-np.clip(D - D.min(0), 0, None) / (k * .16 + 1e-4)); i = D.argmin(0); m = A([MAT[q[5]] for q in prims], float)[i]; same = m[None] == A([MAT[q[5]] for q in prims], float)[:, None]; w = w * same; tag = (w * A([q[6] for q in prims])[:, None]).sum(0) / w.sum(0)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); f = f[:, ::-1] if (fn * nn[f[:, 0]]).sum() < 0 else f; c = v[f].mean(1); g = (nn[f[:, 0]] * 1).sum(1)
    out = np.stack([sdf_all(v + nn * vox, prims)]) if False else None; M.add(v, nn, v[:, :2], m, f, tag); return v
def tube(M, pts, r, m, tag=0., n=7):
    for i in range(len(pts) - 1): M.beam(pts[i], pts[i + 1], (r[i] + r[i + 1]), MAT[m], round_=n, tess=9, tag=tag)
def ik(h, f, l1, l2, sgn):
    d = f - h; L = np.hypot(d[0], d[1]); L = min(L, (l1 + l2) * .995); a = np.arctan2(d[1], d[0]); c = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); t = a + sgn * np.arccos(c); return h + A([np.cos(t) * l1, np.sin(t) * l1, (f[2] - h[2]) * .5])
def reindeer(ph, gallop=0.):
    M = Mesh(); bob = .045 * np.cos(4 * np.pi * ph + .6); P = []; pale, dk, mid = .78, .02, .22; B = lambda x, y, z=0.: A([x, y + bob * (1 + .25 * x), z])
    P += [ball(B(.40, 1.06), .29, 'fur', mid, (1.15, 1.12, .82)), ball(B(.0, 1.04), .285, 'fur', mid, (1.5, 1.0, .88)), ball(B(-.46, 1.08), .27, 'fur', mid + .05, (1.12, 1.05, .84)), ball(B(0, .92), .22, 'fur', .45, (1.9, .8, .85)), ball(B(.52, .92), .20, 'fur', pale, (1, 1.25, .75)), ball(B(-.73, 1.10), .11, 'fur', .95, (1, 1.2, 1)), cone(B(-.74, 1.18), B(-.83, 1.06), .05, .035, 'fur', .98)]
    nod = .03 * np.sin(4 * np.pi * ph); hd = B(1.10, 1.52 + nod); P += [cone(B(.52, 1.20), hd - A([.06, .04, 0]), .185, .115, 'fur', .62, (1, 1, .85)), cone(B(.60, 1.02), hd - A([.10, .20, 0]), .15, .085, 'fur', pale, (1, 1, .75)), ball(hd, .115, 'fur', .30, (1.2, 1, .85)), cone(hd + A([.05, -.02, 0]), hd + A([.29, -.17, 0]), .092, .062, 'fur', .20, (1, 1, .85)), ball(hd + A([.33, -.195, 0]), .058, 'fur', .02, (1, .95, 1))]
    for s in (-1, 1): P += [cone(hd + A([-.06, .06, s * .08]), hd + A([-.14, .10, s * .22]), .035, .018, 'fur', .35)]
    for front, s, off in ((1, 1, 0), (0, -1, 0), (1, -1, .5), (0, 1, .5)):
        q = (ph + off + (.0 if front else .06)) % 1; sw = .46; hip = B(.42 if front else -.50, 1.0, s * .135)
        if q < 1 - sw: x = .36 - .72 * q / (1 - sw); y = .045
        else: k = (q - 1 + sw) / sw; x = -.36 + .72 * (k * k * (3 - 2 * k)); y = .045 + (.30 if front else .22) * np.sin(np.pi * k) ** 1.2
        ft = A([(.42 if front else -.50) + x + (.0 if front else -.05), y, s * .115]); kn = ik(hip, ft, .50, .52, 1 if front else -1); an = ft + A([-.03, .09, 0]); P += [cone(hip, kn, .125 if front else .15, .052, 'fur', mid * .6, (1, 1, .8)), cone(kn, an, .046, .032, 'fur', .10), cone(an, ft, .034, .045, 'leather'), ball(ft + A([.0, .10, 0]), .040, 'fur', .85)]
    skin(M, P, .021, .10); 
    for s in (-1, 1):  # antlers
        b = hd + A([-.05, .10, s * .055]); m1 = b + A([-.20, .24, s * .13]); m2 = m1 + A([-.10, .30, s * .13]); m3 = m2 + A([.14, .27, s * .01]); m4 = m3 + A([.17, .14, -s * .06]); tube(M, [b, (b + m1) / 2 + A([-.04, 0, 0]), m1, m2, m3, m4], [.024, .022, .020, .018, .014, .006], 'soffit'); br = b + A([.02, .05, 0]); tube(M, [br, br + A([.17, .13, s * .02]), br + A([.27, .21, s * .015])], [.016, .013, .006], 'soffit'); tube(M, [m1, m1 + A([.12, .16, s * .06])], [.013, .005], 'soffit'); tube(M, [m2, m2 + A([-.12, .14, s * .03])], [.013, .005], 'soffit'); tube(M, [m3, m3 + A([-.03, .20, s * .02])], [.012, .005], 'soffit')
        M.box(hd + A([.075, .025, s * .083]), (A([1., 0, 0]), A([0, 1., 0]), A([0, 0, 1.])), (.016, .016, .012), MAT['iron'])
    th = np.linspace(0, 2 * np.pi, 19); c = B(.56, 1.08); R_ = np.stack([.05 * np.sin(th), .315 * np.sin(th) + .0, .245 * np.cos(th)], 1); tube(M, c + R_, [.028] * 19, 'red', 0, 6); M.lathe(c + A([.09, -.36, 0]), [(.001, 0), (.05, .02), (.055, .06), (.02, .10)], 8, MAT['gold']); R2 = np.stack([0 * th, .30 * np.sin(th), .262 * np.cos(th)], 1); tube(M, B(.02, 1.045) + R2, [.018] * 19, 'red', 0, 5)
    for s in (-1, 1): tube(M, [c + A([0, 0, s * .25]), B(-.1, 1.0, s * .275), A([-1.35, .74, s * .27])], [.012] * 3, 'leather', 0, 5)
    return M
def santa(M, o, S=1.):
    q = lambda x, y, z=0.: o + A([x, y, z]) * S; P = [ball(q(0, .42), .33, 'red', 0, (1, 1.12, 1.05)), ball(q(.02, .78), .27, 'red', 0, (.95, 1, 1.1)), cone(q(.05, .22, .15), q(.52, .30, .17), .15, .12, 'red'), cone(q(.05, .22, -.15), q(.52, .30, -.17), .15, .12, 'red'), cone(q(.52, .30, .17), q(.62, -.08, .17), .11, .10, 'leather'), cone(q(.52, .30, -.17), q(.62, -.08, -.17), .11, .10, 'leather')]
    for s in (-1, 1): P += [cone(q(0, .92, s * .24), q(.22, .70, s * .36), .11, .09, 'red'), cone(q(.22, .70, s * .36), q(.50, .74, s * .18), .09, .075, 'red'), ball(q(.50, .74, s * .18), .088, 'linen'), ball(q(.58, .75, s * .17), .070, 'leather')]
    P += [ball(q(.03, 1.18), .155, 'skin'), ball(q(.12, 1.06), .15, 'linen', 0, (.9, 1.15, 1)), ball(q(.20, .93), .11, 'linen', 0, (.8, 1.2, 1)), ball(q(.185, 1.18), .03, 'skin')]; skin(M, P, .022, .05); th = np.linspace(0, 2 * np.pi, 17); tube(M, [q(.02 + .165 * np.cos(a), 1.27 - .02 * np.cos(a), .165 * np.sin(a)) for a in th], [.042] * 17, 'linen'); skin(M, [cone(q(.0, 1.28), q(-.07, 1.47), .15, .09, 'red'), cone(q(-.07, 1.47), q(-.24, 1.50), .085, .04, 'red'), ball(q(-.29, 1.43), .055, 'linen')], .02, .04); M.lathe(q(0, .53), [(.335, 0), (.345, .035), (.335, .07)], 20, MAT['iron'])
def sleigh():
    M = Mesh(); X, Y, Z = A([1., 0, 0]), A([0, 1., 0]), A([0, 0, 1.]); prof = [(-1.05, .50), (-1.18, .95), (-1.30, 1.42), (-1.12, 1.52), (-.92, 1.18), (-.55, .98), (.0, .92), (.48, .95), (.86, 1.14), (1.06, 1.42), (1.20, 1.36), (1.12, 1.0), (.92, .62), (.62, .48)]
    import shapely.geometry as sg, shapely
    from scipy.spatial import Delaunay
    poly = sg.Polygon(prof).buffer(.06).buffer(-.03); e = np.array(poly.exterior.coords)[:-1]; g = A([(a, b) for a in np.arange(-1.3, 1.3, .09) for b in np.arange(.4, 1.6, .09) if poly.buffer(-.03).contains(sg.Point(a, b))]); V = np.concatenate([e, g]); T = Delaunay(V).simplices; c = V[T].mean(1); T = T[shapely.contains_xy(poly, c[:, 0], c[:, 1])]
    for z in (-.56, -.50, .50, .56): s = np.sign(z) * (1 if abs(z) > .53 else -1); P = np.stack([V[:, 0], V[:, 1], np.full(len(V), z)], 1); f = T if s * np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]])[2] > 0 else T[:, ::-1]; M.add(P, np.tile(Z * s, (len(P), 1)), V, MAT['red'], f)
    for z in (-.53, .53): L = np.concatenate([e, e[:1]]); tube(M, [A([a, b, z]) for a, b in L[::2]] + [A([*L[0], z])], [.028] * (len(L[::2]) + 1), 'gold', 0, 6)
    M.box((0, .56, 0), (X, Y, Z), (.86, .035, .52), MAT['plank'], .3); M.box((-1.05, 1.0, 0), (nr(A([.24, .97, 0])), nr(A([-.97, .24, 0])), Z), (.50, .04, .52), MAT['red'], .3); M.box((1.0, .98, 0), (nr(A([.42, .9, 0])), nr(A([-.9, .42, 0])), Z), (.42, .035, .52), MAT['red'], .3); M.box((-.62, .86, 0), (X, Y, Z), (.36, .07, .49), MAT['red'], .3, tag=.5)
    for z in (-.46, .46):
        r = [A([-1.35, .06, z]), A([-.6, .04, z]), A([.6, .04, z]), A([1.15, .08, z])] + [A([1.15 + .44 * np.sin(a), .52 - .44 * np.cos(a), z]) for a in np.linspace(.25, 3.9, 12)]; tube(M, r, [.032] * len(r), 'gold', 0, 7); [tube(M, [A([x, .05, z]), A([x * .92, .52, z * .98])], [.026, .026], 'gold') for x in (-.85, 0, .75)]
    skin(M, [ball((-1.0, 1.32, .05), .40, 'leather', 0, (.8, 1.0, 1.05)), ball((-1.0, 1.75, .05), .15, 'leather', 0, (1, .9, 1)), ball((-.95, 1.40, -.30), .22, 'leather')], .03, .08); M.box((-.95, 1.62, .36), (nr(A([1, .2, 0])), nr(A([-.2, 1, 0])), Z), (.14, .11, .13), MAT['tealog']); M.box((-1.12, 1.66, -.25), (nr(A([1, -.3, 0])), nr(A([.3, 1, 0])), Z), (.13, .15, .12), MAT['gold']); santa(M, A([-.42, .92, 0]), .92)
    for z in (-.62, .62): tube(M, [A([1.02, 1.2, z * .88]), A([1.10, 1.72, z]), A([1.24, 1.78, z])], [.016] * 3, 'iron'); M.lathe((1.26, 1.50, z), [(.05, 0), (.085, .03), (.09, .17), (.04, .22)], 8, MAT['lantern'], .9); M.lathe((1.26, 1.71, z), [(.10, 0), (.05, .06), (.001, .08)], 8, MAT['iron'])
    for z in (-.2, .2): tube(M, [A([.14, 1.62, z * .8]), A([1.3, 1.35, z]), A([2.6, 1.42, z * 1.4])], [.009] * 3, 'leather', 0, 4)
    return M
nr = lambda a: a / np.linalg.norm(a)
def person(ph=None, arms=0, S=1., hat=True):
    M = Mesh(); q = lambda x, y, z=0.: A([x, y, z]) * S; w = 0 if ph is None else 1; a = 2 * np.pi * (ph or 0); bob = .02 * np.cos(2 * a) * w; P = []; lean = .05 * w
    for s, o in ((1, 0), (-1, np.pi)):
        sw = np.sin(a + o) * .42 * w; lift = max(0, np.cos(a + o)) * .13 * w; hip = q(0, .88 + bob, s * .10); ft = q(sw * .75 + .0, .09 + lift, s * .11 + (0 if w else s * .03)); kn = ik(hip, ft, .42 * S, .42 * S, 1); P += [cone(hip, kn, .105 * S, .080 * S, 'iron'), cone(kn, ft, .080 * S, .065 * S, 'iron'), cone(ft + q(-.05, -.02), ft + q(.13, -.035), .062 * S, .052 * S, 'leather')]
    c0, c1 = q(.0, .86 + bob), q(lean, 1.36 + bob); P += [cone(c0, c1, .205 * S, .175 * S, 'coat', 0, (1, 1, 1.12)), ball(q(lean, 1.42 + bob), .15 * S, 'coat', 0, (1, .8, 1.35))]
    for s, o in ((1, np.pi), (-1, 0)):
        sh = q(lean, 1.40 + bob, s * .22)
        if arms: el = sh + q(.16, -.16, s * .05); ha = el + q(.18, .20, -s * .14)
        else: r = np.sin(a + o) * .45 * w; el = sh + q(np.sin(r) * .28, -np.cos(r) * .28, s * .06); ha = el + q(np.sin(r + .35) * .25, -np.cos(r + .35) * .25, -s * .01)
        P += [cone(sh, el, .082 * S, .072 * S, 'coat'), cone(el, ha, .070 * S, .058 * S, 'coat'), ball(ha, .058 * S, 'iron')]
    h = q(lean + .03, 1.62 + bob); P += [ball(h, .105 * S, 'skin', 0, (1, 1.12, .92)), ball(q(lean, 1.50 + bob), .115 * S, 'red' if hat else 'linen', 0, (1, .55, 1))]; skin(M, P, .024 * S, .035 * S); skin(M, [ball(h + q(-.015, .05), .118 * S, 'red' if hat else 'linen', 0, (1, .92, 1)), ball(h + q(-.02, .19), .045 * S, 'linen')], .02 * S, .02 * S)
    if arms: M.box(h + q(.30, .02, 0), (A([1., 0, 0]), A([0, 1., 0]), A([0, 0, 1.])), (.006, .045, .08), MAT['line'])
    return M
def snowman():
    M = Mesh(); skin(M, [ball((0, .85, 0), .98, 'snow', 0, (1, .92, 1)), ball((0, 2.18, 0), .72, 'snow', 0, (1, .95, 1)), ball((0, 3.22, 0), .50, 'snow')], .05, .12); M.lathe((0, 3.58, 0), [(.62, 0), (.62, .05), (.40, .07), (.38, .62), (.001, .64)], 22, MAT['iron']); M.lathe((0, 3.66, 0), [(.405, 0), (.41, .06), (.40, .12)], 22, MAT['red']); M.beam((.44, 3.20, 0), (.95, 3.12, 0), .14, MAT['carrot'], round_=9); [M.lathe((.43, 3.34, z), [(.001, -.05), (.05, 0), (.001, .05)], 8, MAT['iron']) for z in (-.17, .17)]; [M.lathe((.72, y, 0), [(.001, -.06), (.06, 0), (.001, .06)], 8, MAT['iron']) for y in (1.95, 2.25, 2.55)]
    th = np.linspace(0, 2 * np.pi, 25); tube(M, [A([.52 * np.cos(a), 2.80 + .03 * np.cos(a), .52 * np.sin(a)]) for a in th], [.085] * 25, 'red'); tube(M, [A([.50, 2.78, .22]), A([.72, 2.4, .30]), A([.76, 2.0, .33])], [.085, .08, .07], 'red'); [tube(M, [A([0, 2.3, s * .6]), A([.15, 2.75, s * 1.25]), A([.2, 3.0, s * 1.5])], [.04, .03, .015], 'soffit') for s in (-1, 1)]; return M
if __name__ == '__main__':
    D = sys.argv[1] + '/'; ms, ix = [], {}
    ix['deer'] = 0; ms += [reindeer(i / 16) for i in range(16)]; ix['walk'] = len(ms); ms += [person(i / 8) for i in range(8)]; ix['stand'] = len(ms); ms += [person(), person(arms=1), person(hat=False)]; ix['sleigh'] = len(ms); ms.append(sleigh()); ix['snowman'] = len(ms); ms.append(snowman())
    with open(D + 'actors.bin', 'wb') as f:
        np.array([len(ms)], np.uint32).tofile(f)
        for m in ms: V = np.concatenate(m.V); I = np.concatenate(m.I); np.array([len(V), len(I)], np.uint32).tofile(f); V.astype(np.float32).tofile(f); I.astype(np.uint32).tofile(f)
    json.dump(ix, open(D + 'actors.json', 'w')); print(ix, [sum(len(v) for v in m.V) for m in ms][::5])
