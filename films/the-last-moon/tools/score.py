"""Original score and sound design for THE LAST MOON. Everything is synthesised here; no samples.
60 BPM, D minor -> D major. usage: score.py outdir   (writes music.wav and fx.wav, 48 kHz stereo)"""
import sys, numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR, T = 48000, 114.0; N = int(SR * T); rng = np.random.default_rng(2026)
music, fx, send_m, send_f = (np.zeros((N, 2), np.float32) for _ in range(4))
f = lambda m: 440 * 2 ** ((m - 69) / 12)
NOTE = dict(C=0, Cs=1, D=2, Eb=3, E=4, F=5, Fs=6, G=7, Gs=8, A=9, Bb=10, B=11)
n = lambda s: NOTE[s[:-1]] + 12 * (int(s[-1]) + 1)
def lp(x, c, o=2): return sosfilt(butter(o, min(c, SR * .45), 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, c, o=2): return sosfilt(butter(o, c, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x, axis=0)
def tv(d): return np.arange(int(d * SR)) / SR
def env(t, a, d, r): return np.clip(t / a, 0, 1) ** 1.5 * np.clip((d - t) / r, 0, 1) ** 1.5
def put(x, at, g=1., pan=0., wet=.3, bus='m'):
    B, S = (music, send_m) if bus == 'm' else (fx, send_f)
    i = int(at * SR)
    if x.ndim == 1: th = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(th), x * np.sin(th)], 1) * 1.2
    if i < 0: x, i = x[-i:], 0
    e = min(N, i + len(x)); x = x[:e - i]
    B[i:e] += (x * g).astype(np.float32); S[i:e] += (x * g * wet).astype(np.float32)
def curve(pts, L): t = np.arange(L) / SR; return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])

# ---------- instruments ----------
def body(x):
    """violin-family body: the air and wood resonances every bowed note is heard through"""
    y = x * .35
    for c, q, g in ((270, 5, .9), (460, 6, 1.), (700, 5, .55), (1150, 4, .6), (2600, 2.2, 1.1), (4200, 2.5, .45)): y = y + g * bp(x, c * (1 - .5 / q), c * (1 + .5 / q), 1)
    return y
def strings(m, d, bright=.5, a=1.6, r=2.2, voices=9, trem=0):
    """bowed section: each player has drifting pitch, delayed vibrato, bow-pressure noise and their own seat"""
    t = tv(d); out = np.zeros((len(t), 2)); f0 = f(m); L = len(t); kn = max(4, int(d * 5)); cy = np.arange(4096) / 4096 * 2 * np.pi; tab = sum(np.sin(k * cy + .3 * k * k) / k ** (1.35 - .55 * bright) for k in range(1, 34) if f0 * k < 10500)
    for v in range(voices):
        drift = np.interp(t, np.linspace(0, d, kn), rng.normal(0, 4.5, kn)) + rng.normal(0, 7); vd = np.clip((t - .25) / .9, 0, 1) * rng.uniform(9, 17); vr = rng.uniform(5.0, 6.3)
        cents = drift + vd * np.sin(2 * np.pi * vr * t + rng.uniform(0, 6)) - 28 * np.exp(-t / .05); ph = 2 * np.pi * np.cumsum(f0 * 2 ** (cents / 1200)) / SR + rng.uniform(0, 6)
        press = 1 + .16 * np.interp(t, np.linspace(0, d, kn * 2), rng.normal(0, 1, kn * 2)); s = np.interp(ph % (2 * np.pi), cy, tab, period=2 * np.pi)
        nz = rng.normal(0, 1, L); s = s * press + bp(nz, max(300, f0 * 1.5), min(9000, f0 * 14)) * (.22 + .5 * np.exp(-t / .06)) * (.6 + .4 * np.abs(np.sin(ph / 2)))
        if trem: s *= .45 + .55 * np.abs(np.sin(np.pi * trem * t + rng.uniform(0, 3)))
        p = (v / (voices - 1) * 2 - 1) * .85; th = (p + 1) * np.pi / 4; dl = rng.integers(0, int(.022 * SR)); s = np.concatenate([np.zeros(dl), s])[:L]; out += np.stack([s * np.cos(th), s * np.sin(th)], 1)
    return body(out) / voices * 1.05 * env(t, a, d, r)[:, None]
def brass(m, d, a=.9, r=1.):
    """horn section: the spectrum opens as the player pushes"""
    t = tv(d); out = np.zeros((len(t), 2)); f0 = f(m); e = env(t, a, d, r)
    for v in range(4):
        ph = 2 * np.pi * np.cumsum(f0 * 2 ** ((rng.normal(0, 5) + 5 * np.sin(2 * np.pi * 4.6 * t + v) - 35 * np.exp(-t / .04)) / 1200)) / SR; s = 0
        for k in range(1, 16):
            if f0 * k > 6000: break
            s = s + np.sin(k * ph) * np.exp(-((k - 1) * f0 / (420 + 1500 * e ** 1.4))) 
        th = ((v / 3 * 2 - 1) * .5 + 1) * np.pi / 4; out += np.stack([s * np.cos(th), s * np.sin(th)], 1)
    return out / 4 * e[:, None]
def timp(m, vel=.8):
    t = tv(3.); f0 = f(m); return (sum(a * np.sin(2 * np.pi * f0 * q * (1 + .012 * np.exp(-t / .05)) * t) * np.exp(-t / k) for q, a, k in ((1, 1, .9), (1.5, .6, .6), (1.98, .4, .45), (2.44, .25, .3))) + lp(rng.normal(0, 1, len(t)) * np.exp(-t / .02), 1300) * .9) * np.clip(t / .002, 0, 1) * vel
def choir(m, d, a=2.5, r=3):
    t = tv(d); out = np.zeros((len(t), 2)); f0 = f(m)
    for v in range(6):
        ph = 2 * np.pi * np.cumsum(f0 * 2 ** (rng.normal(0, 7) / 1200) * (1 + .004 * np.sin(2 * np.pi * rng.uniform(4.8, 5.6) * t + v))) / SR; s = 0
        for k in range(1, 18):
            q = f0 * k
            if q > 5000: break
            fm = sum(g * np.exp(-((q - c) / w) ** 2) for c, w, g in ((600, 130, 1), (1040, 160, .55), (2400, 260, .16), (3200, 300, .07))) + .03
            s = s + np.sin(k * ph + v * k) * fm
        th = ((v / 5 * 2 - 1) * .7 + 1) * np.pi / 4; out += np.stack([s * np.cos(th), s * np.sin(th)], 1)
    return out / 6 * env(t, a, d, r)[:, None]
def piano(m, vel=.6, d=6.):
    """struck string: inharmonic partials with frequency-dependent decay, two strings, felt hammer noise"""
    t = tv(d); f0 = f(m); B = .00035 * 2 ** ((m - 60) / 14); s = np.zeros(len(t))
    for k in range(1, 22):
        q = f0 * k * np.sqrt(1 + B * k * k)
        if q > 11000: break
        a = np.sin(np.pi * k / 7.3) / k ** (1.45 - .5 * vel) if k > 1 else .75
        dk = (2.6 * 2 ** ((60 - m) / 20)) / (1 + .22 * k)
        s += a * (np.sin(2 * np.pi * q * t) + .8 * np.sin(2 * np.pi * q * 1.0006 * t + .4)) * (.75 * np.exp(-t / dk) + .25 * np.exp(-t / (dk * 3.2)))
    kn = lp(rng.normal(0, 1, len(t)) * np.exp(-t / .012), 900) * .7
    return lp((s + kn) * np.clip(t / .003, 0, 1) * np.clip((d - t) / .5, 0, 1), 1500 + 5500 * vel) * vel
def bell(m, d=7., soft=1.):
    t = tv(d); f0 = f(m); s = np.zeros(len(t))
    for r, a, k in ((1, 1, 1), (2.003, .45, .8), (2.76, .38 * soft, .55), (5.40, .20 * soft, .3), (8.93, .09 * soft, .16)): s += a * np.sin(2 * np.pi * f0 * r * t + r) * np.exp(-t / (d * .27 * k))
    return s * np.clip(t / .002, 0, 1) * np.clip((d - t) / .5, 0, 1)
def glass(m, d, a=1.2):
    t = tv(d); f0 = f(m); w = np.sin(2 * np.pi * 4.1 * t + rng.uniform(0, 6)) * .25 + .75
    s = (np.sin(2 * np.pi * f0 * t + .6 * np.sin(2 * np.pi * .7 * t)) + .25 * np.sin(2 * np.pi * f0 * 2.01 * t) + .08 * np.sin(2 * np.pi * f0 * 3.02 * t)) * w
    return (s + .05 * bp(rng.normal(0, 1, len(t)), f0 * .97, f0 * 1.03) * 6) * env(t, a, d, a * 1.4)
def sub(d, f1=58, f2=31, k=.5, drive=1.6):
    t = tv(d); q = f2 + (f1 - f2) * np.exp(-t / k * 3); return np.tanh(drive * np.sin(2 * np.pi * np.cumsum(q) / SR)) * np.exp(-t / d * 4.2) * np.clip(t / .004, 0, 1)
def whoosh(d, peak, lo=180, hi=3800, pan=(-.8, .8)):
    """air rushing past: noise through a moving band, doppler-shaped, travelling across the stereo field"""
    L = int(d * SR); t = np.arange(L) / SR; x = rng.normal(0, 1, L); u = t / peak; g = np.where(t < peak, np.clip(u, 0, 1) ** 3.2, np.exp(-(t - peak) / (d - peak) * 5)); out = np.zeros(L)
    edges = np.geomspace(lo, hi, 9); c = np.where(t < peak, u, 1 - .75 * (t - peak) / (d - peak)) * 7.5
    for i in range(8): out += bp(x, edges[i], edges[i + 1]) * np.exp(-((c - i) / 1.6) ** 2)
    th = (np.interp(t, [0, peak * .7, min(peak * 1.3, d), d], [pan[0], pan[0] * .4, pan[1] * .5, pan[1]]) + 1) * np.pi / 4
    return np.stack([out * np.cos(th), out * np.sin(th)], 1) * g[:, None] * 2.2
def riser(d, m0=38):
    t = tv(d); u = t / d; s = np.zeros((len(t), 2)); nz = rng.normal(0, 1, len(t))
    for i in range(6): s += (bp(nz, 200 * 2 ** i, 200 * 2 ** (i + 1)) * np.clip(u * 7 - i, 0, 1) * .3)[:, None]
    for k, p in ((0, -.5), (7, .5), (12, 0)): s += (np.sin(2 * np.pi * np.cumsum(f(m0 + k) * 2 ** (u ** 2 * 1.0)) / SR) * .20)[:, None] * np.array([1 - p, 1 + p])
    return s * (u ** 2.6)[:, None] * np.clip((d - t) / .015, 0, 1)[:, None]
def impact(big=1.):
    d = 5.; t = tv(d); s = sub(d, 95, 29, .4, 2.2) * 1.1; s += lp(rng.normal(0, 1, len(t)) * np.exp(-t / .11), 420, 3) * 1.6 * big; s += bp(rng.normal(0, 1, len(t)) * np.exp(-t / .5), 700, 5200) * .10 * big
    for q in (73.4, 110.3, 148.1, 221.7): s += np.sin(2 * np.pi * q * t) * np.exp(-t / 1.1) * .16
    return s
def shatter(d=2.6, cnt=170, lo=1700, hi=8200):
    L = int(d * SR); out = np.zeros((L, 2))
    for _ in range(cnt):
        at = rng.exponential(.28); q = np.exp(rng.uniform(np.log(lo), np.log(hi))); dl = rng.uniform(.05, .35); t = tv(dl); g = np.sin(2 * np.pi * q * t) * np.exp(-t / dl * 6) * rng.uniform(.1, 1) ** 2; i = int(at * SR)
        if i + len(t) < L: p = rng.uniform(0, 1.57); out[i:i + len(t), 0] += g * np.cos(p); out[i:i + len(t), 1] += g * np.sin(p)
    t = tv(d); out += (hp(rng.normal(0, 1, L), 3000) * np.exp(-t / .05) * .7)[:, None]
    return out * .22
def heart(at, g=1.):
    """two valve closures heard through the chest: rounded onsets, muffled, mostly body noise around a low tone"""
    for dt, a, q, ln in ((0, 1, 48, .07), (.31, .7, 64, .045)):
        t = tv(.35); nz = lp(rng.normal(0, 1, len(t)), 260, 2); e = (t / .018) * np.exp(1 - t / .018)
        x = sum(c * np.sin(2 * np.pi * q * m * t + m) for m, c in ((1, 1), (1.63, .7), (2.4, .5), (3.3, .35), (4.6, .2))) * e * np.exp(-t / ln / 2) * .3 + nz / nz.std() * e * np.exp(-t / ln) * 1.4
        put(lp(x, 260, 2), at + dt, .42 * g * a, 0, .06, 'f')

# ---------- deep space ambience and the low-frequency floor ----------
t = np.arange(N) / SR; amb = np.zeros((N, 2))
for ch in range(2):
    x = rng.normal(0, 1, N); amb[:, ch] = bp(x, 70, 420) * (.6 + .4 * np.sin(2 * np.pi * .043 * t + ch * 2)) + bp(x, 900, 2300) * .12 * (.5 + .5 * np.sin(2 * np.pi * .071 * t + ch))
music += (amb * curve([(0, 0), (4, .05), (9, .06), (10.5, .035), (36, .035), (38, .06), (48, .045), (78, .03), (86, .05), (102, .03), (110, .012), (113.5, 0)], N)[:, None]).astype(np.float32)
rum = np.zeros(N)
for q, d in ((36.7, .031), (36.71 * 1.498, .047), (73.4, .023)): rum += np.sin(2 * np.pi * q * t + 1.2 * np.sin(2 * np.pi * d * t))
rum = np.tanh(rum * .6) * curve([(0, 0), (.4, .02), (2, .10), (8, .22), (9.96, .30), (10.0, .02), (13, .10), (19, .12), (21, .13), (33, .13), (35.2, .20), (37.5, .06), (47, .05), (50, .07), (61, .08), (69, .13), (73, .06), (77, .10), (80, .04), (83.5, .16), (86, .12), (92, .08), (101, .03), (104, 0), (114, 0)], N)
music += (rum[:, None] * .8).astype(np.float32); send_m += (hp(rum, 60)[:, None] * .05).astype(np.float32)

# ---------- harmony: one chord line for the whole film ----------
CH = [(2, 8, 'D2 A2 D3', .10), (8, 2, 'Bb1 F2 Bb2 D3', .16), (10, 5, 'D2 A2 D3 F3 A3 D4', .34), (15, 5, 'Bb1 F2 D3 F3 Bb3 D4', .28), (20, 5, 'D2 A2 E3 F3 A3', .16), (25, 5, 'G2 D3 Bb3 D4', .19), (30, 5, 'Bb1 F2 D3 A3 C4 F4', .24),
      (35, 3, 'A1 E2 A2 Cs3 G3', .22), (38, 5, 'F2 C3 A3 C4 E4', .22), (43, 5, 'Bb1 F2 D3 A3 F4', .24), (48, 5, 'G2 D3 Bb3 A3', .16), (53, 4, 'Eb2 Bb2 G3 D4', .17), (57, 5, 'A1 E3 G3 Cs4', .20),
      (62, 5, 'D2 A2 F3', .13), (67, 4, 'G1 D3 Bb3', .16), (71, 3, 'Bb1 F3 D4 A3', .20), (74, 4, 'C2 G3 E4 C4', .26), (78, 6, 'D2 A3 E4', .10), (84, 4, 'Bb1 F2 D3 F3 A3 C4', .24), (88, 2, 'A1 E2 A2 D3 E3 A3', .24), (90, 4, 'D2 A2 D3 Fs3 A3 D4 Fs4', .40), (94, 4, 'G2 D3 B3 D4 Fs4', .22), (98, 4.5, 'D2 A2 Fs3 A3 E4', .20), (102.5, 9, 'D2 A2 Fs3 A3', .08)]
for at, d, notes, g in CH:
    ns = notes.split()
    for i, s in enumerate(ns): m = n(s); put(strings(m, d + 2.0, .30 + g * .9, a=min(1.6, d * .4) if at not in (10, 90) else .12, r=2.1), at - (.3 if at not in (10, 90) else 0), g * (.62 if m < 48 else .42), 0, .45)
for at, d, s, g in ((10, 9, 'D4 A4', .13), (30, 5, 'F4 C5', .07), (74, 4.5, 'E4 G4', .10), (84, 4, 'D4 F4', .09), (90, 5, 'Fs4 A4 D5', .15), (96, 6, 'D4 Fs4', .08)):
    for x in s.split(): put(choir(n(x), d + 1.5, a=.5 if at in (10, 90) else 1.6), at, g, 0, .6)
# orchestral build-ups: repeated strings climbing into the reveal and into 2027
for i in range(16): u = i / 15; put(strings(n('D3') + [0, 7, 12, 14][i % 4], .42, .35 + .5 * u, .03, .2, 5), 6.0 + i * .25, .05 + .22 * u ** 2, 0, .4)
for i in range(32): u = i / 31; put(strings(n('A2') + [0, 5, 7, 12, 14, 12, 7, 5][i % 8] + (2 if i > 23 else 0), .34, .30 + .5 * u, .02, .16, 5), 82.0 + i * .25, (.03 + .15 * u ** 1.6) * (1 if i < 16 or i > 22 else .4), 0, .4)

# horns and timpani: the weight under both reveals
for at, d, ns, g in ((7.6, 2.5, 'D3 A3', .16), (10, 4.5, 'D3 A3 D4', .24), (15, 4, 'Bb2 F3', .13), (30.2, 4, 'Bb2 F3', .11), (74, 4, 'C3 G3', .13), (87.9, 2.3, 'A2 E3 A3', .16), (90.02, 4.6, 'D3 A3 D4 Fs4', .26), (94, 4, 'G2 D3', .10)):
    for x in ns.split(): put(brass(n(x), d + .8, a=.10 if at in (10, 90.02) else d * .55), at, g, 0, .5)
for at, d, g in ((8.0, 2., .20), (88.0, 2., .24)):
    for i in range(int(d * 14)): put(timp(n('D2'), .5), at + i / 14 + rng.normal(0, .004), g * (.12 + .88 * (i / (d * 14)) ** 2), -.2, .4)
for at, x, g in ((10, 'D2', .5), (15, 'Bb1', .26), (74, 'C2', .28), (90.05, 'D2', .55), (94, 'G1', .22)): put(timp(n(x)), at, g, -.15, .5)

# ---------- emotional piano ----------
P = [(12.5, 'A4', .42), (13.5, 'F4', .36), (14.5, 'E4', .34), (15, 'D4', .42), (16.5, 'F4', .34), (17.5, 'A4', .38), (18.5, 'C5', .4),
     (38.5, 'C5', .42), (39.5, 'A4', .36), (40.5, 'E5', .44), (41.5, 'C5', .36), (43, 'D5', .46), (44, 'A4', .36), (45, 'F5', .46), (46, 'D5', .36), (47, 'A4', .3),
     (63.5, 'D4', .32), (65.5, 'F4', .32), (67.5, 'D4', .34), (69.2, 'Bb3', .34), (71, 'F4', .44), (71.75, 'A4', .44), (72.5, 'D5', .5), (73.5, 'C5', .44), (74, 'E5', .55), (75, 'G5', .52), (76, 'E5', .46), (77, 'D5', .4),
     (79.4, 'A4', .28), (80.6, 'E5', .30), (90.1, 'Fs5', .6), (91, 'A5', .5), (92, 'D5', .46), (93, 'E5', .42), (94, 'Fs5', .5), (95.5, 'D5', .4), (97, 'B4', .4), (98, 'A4', .44), (99.5, 'Fs4', .38), (101, 'E4', .34), (102.8, 'D4', .4),
     (103.7, 'A4', .34), (105.4, 'D5', .34), (107.1, 'Fs5', .36), (109.2, 'D5', .22), (109.9, 'D5', .12), (110.6, 'D5', .07), (111.3, 'D5', .035)]
for at, s, v in P: put(piano(n(s), v, 6.5), at + rng.normal(0, .006), .52, rng.uniform(-.25, .25), .5)
for at, s, v in ((15, 'D2', .4), (38.5, 'F2', .4), (43, 'Bb1', .42), (71, 'Bb1', .44), (74, 'C2', .5), (90.1, 'D2', .6), (94, 'G2', .44), (98, 'D2', .4), (102.8, 'D2', .34)): put(piano(n(s), v, 8), at, .55, -.2, .35)

# ---------- glass harmonics and celestial chimes ----------
for at, s, d in ((2.6, 'A5', 5), (4.5, 'E6', 4), (21, 'D6', 5), (24, 'A5', 5), (27, 'F6', 4), (49, 'D6', 5), (51.5, 'A6', 5), (54, 'Bb5', 5), (57, 'Cs6', 5), (78.4, 'E6', 5), (80.5, 'A6', 4), (82, 'B6', 3), (95, 'Fs6', 6), (99, 'A6', 5)): put(glass(n(s), d), at, .042, rng.uniform(-.7, .7), .8)
for k in range(12): put(bell(n('D5') + [0, 3, 7, 10, 12, 15, 17, 19, 22, 24, 27, 31][k], 4), 49.4 + k * .25, .05, (k / 11 * 2 - 1) * .8, .7)   # twelve signs
for at, s in ((22, 'A6'), (28.2, 'D6'), (29.9, 'F6'), (30.15, 'A6'), (41.4, 'C7'), (41.7, 'E7'), (56, 'E6'), (56.05, 'Cs7'), (86.05, 'D6'), (86.1, 'A6'), (90.05, 'D6'), (90.07, 'Fs6'), (90.1, 'A6'), (95.3, 'D7'), (103.6, 'D6'), (105.3, 'Fs6'), (107, 'A6')): put(bell(n(s), 7), at, .075 if at < 100 else .045, rng.uniform(-.6, .6), .8)

# ---------- effects locked to picture ----------
put(whoosh(6., 3.2, 60, 900, (-.9, .6)), 3.6, .16, 0, .4, 'f')                      # limb flyover
put(riser(4.0), 6.0, .42, 0, .3, 'f'); put(whoosh(2.6, 1.55, 150, 5200, (0, 0)), 8.42, .34, 0, .35, 'f')   # pull back
put(impact(1.2), 10.0, .92, 0, .35, 'f'); put(sub(3.5, 70, 27, .6), 10.0, .5, 0, .1, 'f')
put(whoosh(2.4, 1.2, 120, 2600, (.7, -.7)), 19.1, .20, 0, .4, 'f')
for i in range(40): put(bell(n('D7') + int(rng.integers(0, 3)) * 5, .10, .2) * .7, 22.2 + 4.8 * (i / 39) ** .8, .018, rng.uniform(-.3, .3), .2, 'f')   # counter ticks
put(whoosh(2.6, 1.5, 160, 3400, (-.8, .8)), 26.2, .22, 0, .4, 'f'); put(sub(1.6, 60, 40, .3), 30.0, .32, 0, .2, 'f')
put(whoosh(4.6, 2.5, 90, 6200, (.6, -.4)), 33.9, .42, 0, .3, 'f'); put(impact(.5), 37.0, .20, 0, .5, 'f')    # atmosphere entry
L = int(9.5 * SR); tt = np.arange(L) / SR; wat = np.stack([bp(rng.normal(0, 1, L), 260, 1500) * (.5 + .5 * np.sin(2 * np.pi * .23 * tt + c * 1.4)) ** 2 for c in range(2)], 1); put(wat * env(tt, 2.5, 9.5, 2.)[:, None], 38.6, .035, 0, .2, 'f')   # lake
for a, b in ((40.9, -.6), (41.2, .6)):
    for i in range(14): put(bell(n('A6'), .06, .1), a + 2.1 * (i / 13) ** .6, .020, b, .2, 'f')          # clock hands
put(whoosh(2.4, 1.6, 140, 3000, (0, 0)), 46.4, .24, 0, .4, 'f')
put(shatter(3.4, 260, 2500, 9500), 48.8, .10, 0, .7, 'f'); put(whoosh(3.4, 1.9, 300, 5200, (-.9, .9)), 49.2, .15, 0, .5, 'f')   # Moon becomes gold dust
put(sub(2.4, 55, 36, .5), 56.0, .40, 0, .2, 'f'); put(whoosh(2.2, 1.3, 200, 4200, (-.5, .5)), 60.6, .18, 0, .5, 'f')
for i, at in enumerate((62.8, 64.6, 66.4, 68.2)):
    put(whoosh(.75, .58, 120, 1600, (0, 0)), at, .20, 0, .1, 'f'); put(impact(.7 + .1 * i), at + .62, .50 + .06 * i, 0, .30, 'f'); t_ = tv(1.6); put(sum(np.sin(2 * np.pi * q * t_) * np.exp(-t_ / .28) for q in (196, 331, 523, 811)) * .10, at + .62, .55, 0, .4, 'f')  # heavy metal lands
for i, at in enumerate((71.0, 71.9, 72.8, 73.7)): put(shatter(2.8, 190), at + .05, .30 - .03 * i, 0, .6, 'f'); put(whoosh(2.6, 1.0, 400, 6000, (-.5 + i * .3, .3 - i * .2)), at + .1, .10, 0, .5, 'f')
b = 62.2
while b < 80.8: heart(b, .62 * np.interp(b, [62, 66, 70.5, 72, 78, 80], [.5, .9, 1, .5, .55, 1])); b += np.interp(b, [62, 70, 72, 81], [1, .88, 1.05, 1.0])
put(whoosh(2.2, 1.4, 120, 2600, (0, 0)), 76.6, .24, 0, .4, 'f')
put(riser(4.2, 45), 81.85, .46, 0, .3, 'f'); put(whoosh(3.6, 2.2, 90, 6500, (0, 0)), 81.6, .40, 0, .4, 'f')        # through the pupil
put(impact(.6), 86.05, .42, 0, .5, 'f'); put(shatter(3., 420, 1800, 9800), 87.85, .46, 0, .6, 'f'); put(impact(1.), 87.85, .62, 0, .4, 'f')
rv = whoosh(1.9, 1.85, 200, 6000, (0, 0)); put(rv, 88.2, .30, 0, .4, 'f'); put(impact(1.2), 90.05, .80, 0, .5, 'f')
put(whoosh(4., 1.8, 300, 3000, (-.6, .6)), 92.0, .09, 0, .6, 'f')
for i in range(6): put(bell(n('D6'), 5, .4), 109.2 + i * .62, .05 * .52 ** i, (-1) ** i * .6, .9, 'f')            # soft closing echo

# audible from the first second (mid register, so phones carry it), and an accent where gold turns into the silver Moon
keep = rng.bit_generator.state
put(sub(3., 62, 36, .5), .02, .08, 0, .25, 'f'); put(whoosh(3.2, .9, 180, 1500, (-.6, .5)), .0, .12, 0, .6, 'f')
for at, s, d, a, g in ((.05, 'D4', 4.2, .22, .046), (.05, 'A4', 4.2, .30, .044), (.40, 'E5', 3.6, .40, .026)): put(glass(n(s), d, a=a), at, g, -.3 if s == 'A4' else .3, .7, 'f')
put(bell(n('A5'), 4, .5), .12, .045, .2, .8, 'f')
put(sub(2.2, 70, 38, .4), 78.62, .26, 0, .25, 'f')
for i, s in enumerate(('A5', 'E6', 'A6')): put(bell(n(s), 4, .6), 78.63 + i * .055, .20 - .045 * i, (-.4, 0, .4)[i], .7, 'f')
put(shatter(2., 90, 3000, 9500), 78.62, .10, 0, .7, 'f')
rng.bit_generator.state = keep

# ---------- space: 4.8 s hall, decorrelated, darker as it decays ----------
Lr = int(5.5 * SR); tr = np.arange(Lr) / SR; ir = np.zeros((Lr, 2))
for ch in range(2):
    x = rng.normal(0, 1, Lr); ir[:, ch] = bp(x, 140, 900) * np.exp(-tr * 1.35) + bp(x, 900, 3200) * np.exp(-tr * 1.9) * .8 + bp(x, 3200, 9000) * np.exp(-tr * 3.4) * .5
    ir[:, ch] *= np.clip((tr - .018) / .03, 0, 1)
ir /= np.sqrt((ir ** 2).sum(0))
for B, S in ((music, send_m), (fx, send_f)):
    for ch in range(2): B[:, ch] += fftconvolve(S[:, ch], ir[:, ch])[:N].astype(np.float32) * .85
tail = np.clip((T - np.arange(N) / SR) / 1.2, 0, 1)[:, None]
out = sys.argv[1]
for name, B in (('music', music), ('fx', fx)):
    B = hp(B, 24) * tail; pk = np.abs(B).max(); print(name, 'peak %.2f' % pk, 'rms per 8 s dB', [round(20 * np.log10(np.sqrt((B[i * 8 * SR:(i + 1) * 8 * SR] ** 2).mean()) + 1e-9), 1) for i in range(14)]); sf.write(f'{out}/{name}.wav', B.astype(np.float32), SR, subtype='FLOAT')
