# Tiling material textures, all generated: python textures.py outdir -> alb.png, nrm.png (12 layers of 1024^2 stacked vertically; nrm = normal xy + roughness)
import sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from PIL import Image
S = 1024; Y, X = np.mgrid[0:S, 0:S] / S
def fbm(seed, b=2.0, lo=1, hi=400):
    g = np.random.default_rng(seed); f = np.fft.fft2(g.standard_normal((S, S))); k = np.hypot(np.fft.fftfreq(S)[:, None], np.fft.fftfreq(S)[None]) * S; a = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** b, 0); n = np.fft.ifft2(f * a).real; return n / n.std()
blur = lambda a, s: gaussian_filter(a, s, mode='wrap')
def warp(a, dx, dy): return map_coordinates(a, [(Y * S + dy) % S, (X * S + dx) % S], order=1, mode='wrap')
def ssm(a, b, x): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
def courses(seed, hs, wmin, wmax, gap, jit=0.):
    """block pattern: returns height profile (0 in the joints), id map"""
    g = np.random.default_rng(seed); ys = [0]
    while ys[-1] < S: ys.append(ys[-1] + g.integers(*hs))
    ys = np.round(np.array(ys) * S / ys[-1]).astype(int); H = np.zeros((S, S)); ID = np.zeros((S, S), int); k = 0
    for a, b in zip(ys[:-1], ys[1:]):
        xs = [0]
        while xs[-1] < S: xs.append(xs[-1] + g.integers(wmin, wmax))
        xs = np.round(np.array(xs) * S / xs[-1]).astype(int); off = g.integers(0, S)
        for c, d in zip(xs[:-1], xs[1:]):
            yy, xx = np.arange(a, b), np.arange(c, d); dy = np.minimum(yy - a, b - 1 - yy)[:, None]; dx = np.minimum(xx - c, d - 1 - xx)[None]
            H[np.ix_(yy, (xx + off) % S)] = np.minimum(dx, dy); ID[np.ix_(yy, (xx + off) % S)] = k; k += 1
    return H, ID, k
def col(*c): return np.array(c, float)[None, None]
def tone(ID, n, seed, s): return np.random.default_rng(seed).normal(0, s, n)[ID]
def layer(i):
    m = 1.0
    if i in (0, 1):  # ashlar / rubble limestone
        H, ID, n = courses(3 + i, (74, 118) if i == 0 else (60, 110), 90 if i == 0 else 60, 260 if i == 0 else 170, 3); w = 3.5 if i == 0 else 9
        w = w * (.30 if i == 0 else 1); a, b = fbm(11 + i, 1.4), fbm(12 + i, 1.4); H = warp(H, a * w, b * w); ID = map_coordinates(ID, [(Y * S + b * w) % S, (X * S + a * w) % S], order=0, mode='wrap')
        e = ssm(1.5, 11 if i == 0 else 20, H); r = fbm(20 + i, .9, 8); big = fbm(21 + i, 1.8, 1, 20); pit = np.clip(fbm(22 + i, .5, 30) - 1.6, 0, 2)
        h = e * (1 if i == 0 else 1.7) + .10 * r * e + tone(ID, n, 5, .10) * e - .35 * pit * e; c = col(.72, .60, .44) * (1 + tone(ID, n, 6, .10)[..., None] + .05 * r[..., None] + .07 * big[..., None]); c = c * (1 + tone(ID, n, 7, .05)[..., None] * col(1, .2, -1)); c *= (.50 + .50 * e)[..., None] * (1 - .25 * pit)[..., None]; c = c * (1 - .20 * ssm(.4, 2, fbm(23 + i, 1.7, 2, 60)))[..., None]; ro = .82 + .06 * r; k = 7
    elif i == 2:  # worn, polished paving
        H, ID, n = courses(9, (120, 200), 130, 330, 3); a, b = fbm(31, 1.5), fbm(32, 1.5); H = warp(H, a * 2.5, b * 2.5); e = ssm(1.0, 9, H); r = fbm(33, 1.0, 6); big = fbm(34, 1.8, 1, 24)
        h = e * .9 + .05 * r + tone(ID, n, 3, .10) * e + .10 * big; c = col(.66, .56, .46) * (1 + tone(ID, n, 4, .12)[..., None] + .05 * r[..., None] + .08 * big[..., None]); c *= 1 + tone(ID, n, 8, .06)[..., None] * col(1, 0, -.8); c *= (.42 + .58 * e)[..., None]; ro = np.clip(.30 + .10 * big + .06 * r + (1 - e) * .5, .1, 1); k = 5
    elif i == 3:  # honey-red limestone of the columns
        v = fbm(41, 1.7, 1, 80); w = warp(fbm(42, 1.6, 2, 200), v * 40, v * 25); vein = np.exp(-np.abs(w) * 9); r = fbm(43, .8, 12); h = .12 * r - .25 * vein + .1 * v
        c = col(.70, .46, .27) * (1 + .13 * v[..., None] + .06 * r[..., None]) * (1 - .30 * vein[..., None]) + .10 * ssm(.6, 2, w)[..., None] * col(1, .8, .6); ro = .34 + .08 * r + .1 * vein; k = 3
    elif i == 4:  # old lime plaster
        a = fbm(51, 1.8, 1, 60); r = fbm(52, 1.1, 6); cr = np.exp(-np.abs(warp(fbm(53, 1.9, 2, 90), a * 18, r * 6)) * 60); h = .18 * a + .08 * r - .3 * cr; c = col(.78, .73, .64) * (1 + .05 * a[..., None] + .03 * r[..., None]) * (1 - .18 * cr[..., None]) * (1 - .16 * ssm(.5, 2.4, fbm(54, 1.8, 1, 30))[..., None] * col(.6, .9, 1.3)); ro = .85 + .04 * r; k = 3
    elif i == 5:  # cedar planks: grain runs along u
        n = 6; p = Y * n; q = np.floor(p).astype(int) % n; e = ssm(0, .035, np.minimum(p % 1, 1 - p % 1)); g = np.random.default_rng(6); t = g.normal(0, .14, n)[q]; f = fbm(61, 1.3, 2); gr = map_coordinates(fbm(62, 1.0, 2), [(Y * S * 1.0 + 30 * f * .15) % S, (X * S * .06 + q * 97) % S], order=1, mode='wrap'); h = e + .16 * gr + t * .4; c = col(.36, .215, .12) * (1 + t[..., None] + .16 * gr[..., None] + .05 * f[..., None]) * (.35 + .65 * e)[..., None]; ro = .62 + .08 * gr; k = 4
    elif i == 6:  # gold mosaic: vine scrolls, rosettes and bands in glass cubes
        n = 128; qx, qy = np.floor(X * n) + .5, np.floor(Y * n) + .5; g = np.random.default_rng(7); J = g.uniform(-1, 1, (4, n, n)); I, K = (np.floor(Y * n)).astype(int), (np.floor(X * n)).astype(int); fx, fy = X * n % 1, Y * n % 1; e = ssm(.02, .16, np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)))
        u, v = qx / n, qy / n; cu, cv = (u * 2) % 1 - .5, (v * 2) % 1 - .5; R = np.hypot(cu, cv); A = np.arctan2(cv, cu); scroll = np.abs(np.sin(A * 1 + R * 34)) < .30; scroll &= (R > .12) & (R < .44); ros = R < .10 + .025 * np.cos(A * 8); leaf = (np.abs(np.sin(A * 6 + R * 20)) < .35) & (R > .30) & (R < .47); band = np.abs(((v * 2) % 1) - .02) < .022
        c = np.where(ros[..., None], col(.55, .10, .08), np.where(scroll[..., None], col(.08, .28, .20), np.where(leaf[..., None], col(.10, .18, .36), np.where(band[..., None], col(.62, .60, .52), col(.86, .60, .20))))); c = c * (1 + .22 * J[0][I, K][..., None]) * (.30 + .70 * e)[..., None]; h = e + .35 * (J[1][I, K] * fx + J[2][I, K] * fy); ro = .30 + .10 * J[3][I, K] + .4 * (1 - e); k = 5
    elif i == 7:  # white marble, grey and rust veins
        v = fbm(71, 1.9, 1, 60); w = warp(fbm(72, 1.8, 1, 120), v * 60, v * 30); w2 = warp(fbm(73, 1.7, 2, 140), v * 40, -v * 50); a, b = np.exp(-np.abs(w) * 8), np.exp(-np.abs(w2) * 16); r = fbm(74, 1, 10); H, ID, n = courses(12, (240, 260), 300, 560, 2); j = ssm(0, 3, H)
        c = col(.76, .70, .62) * (1 + .05 * v[..., None] + .02 * r[..., None] + tone(ID, n, 9, .05)[..., None]); c = c * (1 - .45 * a[..., None] * col(.7, .85, 1)) * (1 - .55 * b[..., None] * col(.35, .8, 1.1)); c *= (.45 + .55 * j)[..., None]; h = j * .8 + .03 * r - .1 * b; ro = .24 + .05 * r + .3 * (1 - j); k = 3
    elif i == 8:  # crimson damask with gold thread
        n = 2; fx, fy = (X * n) % 1 - .5, (Y * n) % 1 - .5; fy2 = (Y * n + .5) % 1 - .5; fx2 = (X * n + .5) % 1 - .5
        def mot(a, b): R = np.hypot(a, b * .72); A = np.arctan2(b * .72, a); return np.maximum((np.abs(R - .30 - .07 * np.cos(A * 6)) < .028), np.maximum(R < .085 + .035 * np.cos(A * 8), np.abs(R - .185 - .035 * np.cos(A * 6 + np.pi)) < .02)).astype(float)
        p = blur(np.maximum(mot(fx, fy), mot(fx2, fy2)), 1.2); th = np.sin(X * S * np.pi / 2) * np.sin(Y * S * np.pi / 2); fo = fbm(81, 2.2, 1, 12); c = col(.40, .035, .045) * (1 - p[..., None]) + col(.78, .50, .17) * p[..., None]; c = c * (1 + .10 * th[..., None] + .10 * fo[..., None]); h = .5 * p + .06 * th + .5 * fo; ro = .72 - .30 * p; k = 3
    elif i == 9:  # carved gilt wood
        n = 4; fx, fy = (X * n) % 1 - .5, (Y * n) % 1 - .5; R = np.hypot(fx, fy); A = np.arctan2(fy, fx); h = .5 * np.cos(np.clip(R / (.36 + .08 * np.cos(A * 8)), 0, 1) * np.pi) + .35 * np.cos(R * 46) * (R < .46) + .5 * np.exp(-((np.abs(fx) - .5) / .03) ** 2) + .5 * np.exp(-((np.abs(fy) - .5) / .03) ** 2); h = blur(h, 2.5); d = ssm(-.9, .7, h); r = fbm(91, 1.1, 5); c = col(.86, .56, .19) * (.30 + .70 * d)[..., None] * (1 + .07 * r[..., None]); ro = .36 + .08 * r + .2 * (1 - d); k = 12
    elif i == 10:  # roof: sheets with standing seams
        n = 6; p = X * n % 1; e = np.exp(-((np.minimum(p, 1 - p)) / .035) ** 2); a = fbm(101, 1.8, 1, 60); r = fbm(102, 1, 8); h = e * 1.6 + .10 * a + .03 * r; c = col(.40, .42, .44) * (1 + .10 * a[..., None] + .05 * r[..., None]); ro = .55 + .08 * a; k = 4
    else:  # rock, smoked by centuries of candles
        a = fbm(111, 2.0, 2, 90); r = fbm(112, 1.4, 6); cr = np.exp(-np.abs(warp(a, r * 14, a * 14)) * 10); h = .9 * a + .35 * r - .8 * cr; c = col(.44, .33, .22) * (1 + .14 * a[..., None] + .10 * r[..., None]) * (1 - .35 * cr[..., None]); ro = .8 + .05 * r; k = 5
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k / 2; z = 1 / np.sqrt(1 + gx * gx + gy * gy)
    nm = np.stack([-gx * z * .5 + .5, -gy * z * .5 + .5, np.clip(ro, .05, 1)], -1); return (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8), (nm * 255 + .5).astype(np.uint8)
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p: r = list(p.map(layer, range(12)))
    Image.fromarray(np.concatenate([a for a, _ in r])).save(sys.argv[1] + '/alb.webp', quality=92, method=2); Image.fromarray(np.concatenate([b for _, b in r])).save(sys.argv[1] + '/nrm.png', compress_level=3)
    sh = [np.asarray(Image.fromarray(a).resize((400, 400))) for a, _ in r]; Image.fromarray(np.concatenate([np.concatenate(sh[i:i + 6], 1) for i in (0, 6)])).save(sys.argv[1] + '/sheet.png')
