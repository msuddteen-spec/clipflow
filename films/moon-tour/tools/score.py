"""Score and sound design for MOON TOUR. All synthesised, 48 kHz. The timeline is circular: tails run over the end into the start, so the clip loops.
The radio is heard only where the Moon does not block the Earth: it drops out behind the limb and comes back at Earthrise.
usage: score.py outdir  -> music.wav fx.wav mix.wav (-14 LUFS)"""
import sys, os, subprocess as sp, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TT = 70.0
exec(open(f'{HERE}/../../the-last-moon/tools/score.py').read().split('# ---------- deep space')[0].replace('T = 48000, 114.0', f'T = 48000, {TT}').replace('default_rng(2026)', 'default_rng(77)'))
out = sys.argv[1]
def put(x, at, g=1., pan=0., wet=.3, bus='m'):
    B, S = (music, send_m) if bus == 'm' else (fx, send_f)
    if x.ndim == 1: th = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(th), x * np.sin(th)], 1) * 1.2
    ix = (int(at * SR) + np.arange(len(x))) % N; B[ix] += (x * g).astype(np.float32); S[ix] += (x * g * wet).astype(np.float32)
t = np.arange(N) / SR
def chord(at, d, notes, g, bright=.45, a=1.2, r=2.0, trem=0, wet=.45):
    ns = notes.split()
    for i, k in enumerate(ns): put(strings(n(k), d + 1.2, bright, a, r, 8, trem), at, g * (1.25 if i == 0 else .9) / len(ns) ** .5, 0, wet)
def pluck(m, d=1.6, v=.7):
    u = tv(d); q = f(m); s = sum(np.sin(2 * np.pi * q * k * u + k) * np.exp(-u * (2.2 + 1.5 * k)) / k ** 1.25 for k in range(1, 10) if q * k < 9000); return s * np.clip(u / .003, 0, 1) * np.clip((d - u) / .2, 0, 1) * v
def arp(at, d, notes, step, g0, g1, oct2=True):
    ns = [n(k) for k in notes.split()]; k = 0; order = [0, 2, 1, 3, 2, 4, 3, 1]
    while k * step < d - 1e-6:
        u = k * step / d; m = ns[order[k % 8] % len(ns)] + (12 if oct2 and k % 8 in (5, 6) else 0); put(pluck(m, 1.4, .55 + .3 * (k % 4 == 0)), at + k * step, 1.7 * (g0 + (g1 - g0) * u), .55 * np.sin(k * 1.7), .35); k += 1
def kick(at, g): put(sub(.9, 104, 46, .12, 1.4), at, 1.5 * g, 0, .08)

# ---- bed: room tone of the ship and a low floor that thins out behind the Moon ----
for ch in range(2):
    x = rng.normal(0, 1, N); L = SR; w = np.linspace(0, 1, L); x[:L] = x[:L] * np.sqrt(w) + rng.normal(0, 1, L) * np.sqrt(1 - w)
    music[:, ch] += (bp(x, 70, 420) * curve([(0, .035), (5, .04), (9, .07), (14, .04), (33, .035), (37, .012), (41, .014), (42, .04), (57, .03), (66, .07), (70, .035)], N)).astype(np.float32)
fl = np.tanh((np.sin(2 * np.pi * 36.7 * t) + np.sin(2 * np.pi * 55.0 * t + np.sin(2 * np.pi * .043 * t)) + .8 * np.sin(2 * np.pi * 73.4 * t)) * .6) * curve([(0, .07), (4, .10), (8.5, .20), (13.3, .24), (13.6, .06), (18, .08), (33, .10), (34.5, .20), (38, .05), (41.4, .16), (41.8, .06), (55, .07), (62, .09), (66, .18), (70, .07)], N); music += (fl[:, None] * .8).astype(np.float32)

# ---- 0-13.4 leaving home ----
chord(69.4, 5.2, 'D2 A2 D3 Fs3 A3 E4', .30, .5, .5, 2.2)
for k, (m, at) in enumerate([('A4', .25), ('D5', .95), ('E5', 1.65), ('Fs5', 2.35), ('A5', 3.4)]): put(piano(n(m), .62, 5.), at, .30, -.2 + .1 * k, .5)
chord(4.4, 3.0, 'B1 Fs2 D3 A3 Cs4', .26, .5, .8, 1.2); chord(7.2, 3.0, 'G1 D3 G3 B3 Fs4', .30, .6, .6, 1.2); chord(10.0, 3.4, 'A1 E3 A3 D4 E4', .36, .75, .8, .25)
arp(5.0, 8.4, 'B3 D4 Fs4 A4 B4', .175, .05, .16)
for k in range(12): kick(5.0 + k * .7, .10 + .018 * k)
put(riser(4.6, 38), 8.8, .34, 0, .3)
# ---- 13.4-33.4 near side: pulse and a rising line ----
put(impact(.8), 13.4, .34, 0, .35); chord(13.4, 4.8, 'D2 A2 D3 Fs3 A3 D4', .40, .7, .25, 1.6); put(choir(n('A3'), 5, .6, 2.5), 13.4, .10, 0, .6); put(choir(n('D4'), 5, .6, 2.5), 13.4, .08, .3, .6)
B = 3.8
for i, (c, ar) in enumerate([('D2 A2 Fs3 A3', 'D4 Fs4 A4 B4 D5'), ('Cs2 A2 E3 A3', 'Cs4 E4 A4 B4 E5'), ('B1 Fs2 D3 A3', 'D4 Fs4 A4 B4 D5'), ('G1 D3 B3 D4', 'D4 G4 A4 B4 Fs5')]):
    at = 18.2 + i * B; chord(at, B, c, .22 + .05 * i, .45 + .08 * i, .7, 1.4); arp(at, B, ar, B / 16, .11 + .015 * i, .125 + .015 * i)
    for k in range(4): kick(at + k * B / 4, .20 + .03 * i)
for m, at, d in [('A4', 20.0, 2.2), ('Fs4', 22.0, 2.8), ('E4', 24.6, 1.4), ('D5', 25.8, 3.4), ('Cs5', 28.8, 1.0), ('B4', 29.6, 3.8)]: put(strings(n(m), d + .8, .75, .45, .9, 7), at, .15, .2, .5)
for m in ('G2', 'D3', 'B3'): put(brass(n(m), 4.2, 1.8, 1.2), 29.4, .13, -.2, .4)
# ---- 33.4-41.6 behind the Moon: almost nothing ----
put(sub(4., 70, 26, 1.1, 1.4), 33.3, .42, 0, .3)
for m, at, p in [('Fs5', 34.4, -.5), ('E5', 36.4, .5), ('B4', 38.2, -.2), ('Cs5', 39.8, .3)]: put(strings(n(m), 3.2, .25, 1.1, 1.6, 9), at, .11, p * .4, .9)
put(strings(n('B1'), 6.5, .3, 2., 2., 9), 34.0, .16, 0, .5); put(strings(n('Fs2'), 5.5, .3, 2., 1.6, 9), 35.2, .13, 0, .5); put(piano(n('Fs4'), .4, 5.), 35.4, .22, -.2, .8); put(piano(n('B4'), .36, 5.), 37.4, .20, .2, .8); put(piano(n('A4'), .36, 5.), 39.2, .20, 0, .8)
put(choir(n('B2'), 6, 3, 1.), 36.0, .09, -.2, .7); put(choir(n('Fs3'), 5, 3, .8), 37.0, .09, .2, .7)
put(riser(3.6, 38), 38.5, .30, 0, .35); chord(39.7, 2.4, 'A1 E3 A3 Cs4 E4', .26, .8, 1.9, .2, 13)
# ---- 41.6-54.4 sunrise, far side ----
put(impact(1.), 42.35, .42, 0, .4); put(timp(n('D2')), 42.35, .5, 0, .3); put(timp(n('A1'), .7), 45.35, .32, .1, .3); put(timp(n('D2'), .7), 48.35, .34, 0, .3); put(timp(n('E2'), .7), 51.35, .32, 0, .3)
for i, (c, br, ar) in enumerate([('D2 A2 D3 Fs3 A3 D4 Fs4', 'D3 A3 Fs4', 'D4 Fs4 A4 D5 E5'), ('B1 Fs2 B2 D3 Fs3 A3 D4', 'B2 Fs3 D4', 'D4 Fs4 A4 B4 D5'), ('G1 D3 G3 B3 D4 Fs4', 'G2 D3 B3', 'D4 G4 B4 D5 Fs5'), ('A1 E3 A3 Cs4 E4', 'A2 E3 Cs4', 'Cs4 E4 A4 B4 E5')]):
    at = 42.35 + i * 3.0; chord(at, 3.0, c, .46 - .04 * i, .8, .15 if i == 0 else .5, 1.3)
    for m in br.split(): put(brass(n(m), 3.4, .25 if i == 0 else .6, .9), at, .17 - .012 * i, .15, .4)
    arp(at, 3.0, ar, .1875, .10, .10); [kick(at + k * .75, .26) for k in range(4)]
    put(choir(n(br.split()[2]) , 3.8, .4, 1.2), at, .10, 0, .6)
for m, at, d in [('A4', 42.7, 2.0), ('B4', 44.8, .5), ('Fs4', 45.4, 2.3), ('G4', 47.8, .5), ('D5', 48.4, 2.7), ('Cs5', 51.4, 1.4), ('E5', 52.9, 1.6)]: put(strings(n(m), d + .7, .85, .3, .8, 8), at, .17, -.15, .5)
# ---- 54.4-70 Earthrise, and home ----
chord(54.4, 4.0, 'E2 B2 G3 B3 D4', .22, .35, 1.2, 1.8); chord(58.2, 3.6, 'G2 D3 B3 D4 Fs4', .34, .55, .9, 1.4); chord(61.6, 2.8, 'Fs2 D3 A3 D4', .30, .55, .7, 1.2); chord(64.2, 2.6, 'G2 D3 G3 B3 E4', .34, .65, .7, 1.0); chord(66.6, 2.9, 'A1 E3 A3 D4 E4', .34, .6, .6, 1.4)
for m, at, v in [('B4', 55.0, .45), ('G4', 56.2, .4), ('D5', 57.2, .5), ('Fs5', 58.4, .7), ('E5', 59.4, .55), ('D5', 60.0, .55), ('A4', 60.8, .5), ('D5', 61.8, .6), ('Fs5', 62.6, .6), ('G5', 64.2, .65), ('Fs5', 65.4, .6), ('E5', 66.6, .6), ('D5', 67.8, .5), ('A4', 68.8, .42)]: put(piano(n(m), v, 5.), at, .34, .1, .5)
put(bell(n('Fs6'), 6., .5), 58.4, .05, .2, .8); put(choir(n('D4'), 5, 1.5, 2.), 58.2, .10, .2, .6); arp(62.0, 6.4, 'D4 Fs4 A4 B4 D5', .2, .05, .10)

# ================= effects =================
F = lambda *a, **k: put(*a, bus='f', **k)
F(whoosh(2.2, .7, 200, 5000, (-.6, .6)), 69.6, .20, wet=.4)                                   # title
for at in (.4, .9, 1.5, 2.0, 2.7, 3.2): F(bell(rng.choice([98, 101, 105, 110]), 1.6, .4), at + rng.uniform(-.1, .1), .05, rng.uniform(-.8, .8), .7)
F(whoosh(3.4, 1.9, 90, 1600, (-.3, .5)), 3.6, .34, wet=.3); F(whoosh(9.4, 5.0, 60, 2600, (.7, -.7)), 3.4, .46, wet=.25); F(whoosh(6.0, 3.0, 400, 9000, (-.9, .9)), 5.6, .26, wet=.3)
F(whoosh(5.2, 1.3, 70, 1500, (.8, -.6)), 13.0, .46, wet=.35)
def beep(at, g=.14, q=2525., d=.25): u = tv(d); F(np.sin(2 * np.pi * q * u) * np.clip(u / .004, 0, 1) * np.clip((d - u) / .004, 0, 1), at, g, .25, .25)
# counter: ticks whose rate follows the ship
k = 6.3; 
while k < 12.4: u = tv(.03); F(hp(rng.normal(0, 1, len(u)), 2500) * np.exp(-u / .004), k, .13, rng.uniform(-.3, .3), .15); k += .055 + .15 * abs(k - 8.5) / 5
# radio: band-limited hiss with slow fading, present only in line of sight of the Earth
h = bp(rng.normal(0, 1, N), 500, 2700) * (.55 + .45 * np.abs(np.interp(t, np.linspace(0, TT, 500), rng.normal(0, 1, 500)))); gate = curve([(0, .3), (4, .3), (6, .15), (13, .1), (17, 1), (33, 1), (36.4, 1.4), (37.6, 1.7), (37.9, 0), (57.7, 0), (57.9, 1.9), (59, .9), (62, .7), (65, .3), (70, .3)], N); fx += (h * gate * .040)[:, None].astype(np.float32)
for at in (36.6, 36.95, 37.2, 37.4, 37.6): u = tv(.10); F(bp(rng.normal(0, 1, len(u)), 800, 3400) * np.clip((.1 - u) / .02, 0, 1), at, .22, .2, .1)     # signal breaking up
beep(17.3); beep(33.2, .10, 2475.); beep(57.7, .15); beep(58.05, .15, 2475.)
for at, p in ((14.7, .1), (17.6, 0), (28.2, 0), (44.9, -.4), (49.2, -.2)):                       # labels: a soft glass touch and a thin zip along the stem
    F(bell(86, 1.8, .6), at + .12, .26, p, .5); F(bell(93, 1.4, .4), at + .24, .15, p, .5); u = tv(.28); F(np.sin(2 * np.pi * np.cumsum(500 + 1500 * (u / .28) ** 1.5) / SR) * np.sin(np.pi * u / .28) ** 2, at - .04, .11, p, .3)
for at, p, g in ((30.0, (-.2, .9), .85), (45.8, (-.2, -.9), .75), (50.6, (.1, -.9), .85), (18.6, (.3, -.7), .60), (21.8, (-.5, .8), .65), (25.6, (.7, -.7), .55), (53.6, (.6, -.6), .55)): F(whoosh(3.2, 1.7, 70, 1100, p), at, g, wet=.35)   # relief sliding underneath
# attitude jets: cold gas in short puffs whenever the ship turns
for at, d, p in ((3.3, .5, -.6), (3.95, .22, -.6), (5.9, .4, .6), (14.2, .5, .7), (14.9, .2, .7), (17.6, .35, -.6), (27.3, .3, .6), (33.6, .5, -.5), (34.3, .2, -.5), (43.0, .4, .6), (54.2, .45, -.6), (54.85, .2, -.6), (56.9, .3, .6), (62.6, .5, .6), (67.0, .45, -.6), (69.0, .3, .5)):
    u = tv(d + .25); nz = rng.normal(0, 1, len(u)); F((bp(nz, 900, 7000) * .8 + bp(nz, 140, 420) * .7) * np.clip(u / .015, 0, 1) * np.where(u < d, .75 + .25 * np.exp(-u / .05), .75 * np.exp(-(u - d) / .05)), at, .17, p, .3)
F(whoosh(3.0, 2.7, 300, 9000, (0, 0)), 39.5, .30, wet=.5); F(shatter(2.6, 120, 2600, 9500), 42.35, .16, wet=.8); F(sub(3.2, 80, 28, .5, 2.), 42.35, .5, wet=.1)
F(whoosh(8.6, 4.2, 60, 2600, (-.7, .7)), 61.4, .44, wet=.25); F(whoosh(5.0, 2.6, 400, 9000, (.9, -.9)), 63.2, .24, wet=.3); F(whoosh(2.6, 1.0, 120, 2400, (.5, -.3)), 67.2, .20, wet=.35)

# ================= hall (circular) and master =================
L = int(3.6 * SR); u = np.arange(L) / SR; ir = rng.normal(0, 1, (L, 2)) * (np.exp(-u / .75) * np.clip((u - .018) / .03, 0, 1))[:, None]; ir = lp(hp(ir, 140), 6500); ir /= np.sqrt((ir ** 2).sum(0))
def hall(s): return np.stack([np.fft.irfft(np.fft.rfft(s[:, c]) * np.fft.rfft(ir[:, c], N), N) for c in range(2)], 1)
M, X = music + .9 * hall(send_m), fx + .8 * hall(send_f)
M *= curve([(0, 1), (12, 1), (14, 1.25), (17, 1.5), (27, 1.4), (31, 1), (33, 1), (36, 1.15), (39.5, 1.1), (41, 1), (53, 1), (55, 1.2), (58, 1), (70, 1)], N)[:, None]; M = hp(np.concatenate([M[-SR:], M]), 28)[SR:]; X = hp(np.concatenate([X[-SR:], X]), 28)[SR:]
stop = curve([(0, 1), (42.02, 1), (42.10, .10), (42.33, .10), (42.345, 1), (70, 1)], N)[:, None]; M *= stop; X *= stop   # one held breath before the sun
rms = lambda x: np.sqrt((x ** 2).mean()); M *= .10 / rms(M); X *= .064 / rms(X)
sf.write(f'{out}/music.wav', M.astype(np.float32), SR, subtype='FLOAT'); sf.write(f'{out}/fx.wav', X.astype(np.float32), SR, subtype='FLOAT'); sf.write(f'{out}/pre.wav', (M + X).astype(np.float32), SR, subtype='FLOAT')
def loud(p): e = sp.run(['ffmpeg', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]; g = lambda k: float(e.split(k)[1].split()[0]); return g('I:'), g('Peak:'), g('LRA:')
g = -14 - loud(f'{out}/pre.wav')[0]
for _ in range(5):
    sp.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{out}/pre.wav', '-af', f'volume={g}dB,equalizer=f=1900:t=o:w=1.7:g=-4,equalizer=f=120:t=o:w=1.4:g=2.5,aresample=192000,alimiter=limit=.80:attack=4:release=90:level=disabled,aresample=48000', f'{out}/mix.wav'], check=True); I, tp, lra = loud(f'{out}/mix.wav')
    if abs(I + 14) < .12: break
    g += -14 - I
print(f'LUFS {I} TP {tp} LRA {lra} gain {g:.1f}')
