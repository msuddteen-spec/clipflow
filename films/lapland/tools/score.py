"""Score and sound design for LAPLAND. All synthesised, 48 kHz, 60 s, circular (tails run over the end into the start, so the clip loops).
Melody in the public domain: In the Bleak Midwinter (Gustav Holst, 1906). 96 BPM, 4/4, one bar = 2.5 s; every cut of the film falls on a bar line.
usage: score.py outdir  -> music.wav fx.wav mix.wav (-14 LUFS)"""
import sys, os, subprocess as sp, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TT = 60.0; BT = os.path.join(HERE, '..', '..', 'bethlehem', 'tools')
_s = open(f'{BT}/score.py').read().split('# ================= 0-26.6 Shchedryk')[0]
for _a, _b in (("HERE = os.path.dirname(os.path.abspath(__file__)); TT = 62.0", "HERE = BT"), ("FL = json.load(open(sys.argv[2])); ", ""), ("default_rng(25)", "default_rng(66)")): assert _a in _s; _s = _s.replace(_a, _b)
exec(_s)
b_, B0 = .625, 2.5; bar = lambda k: k * B0
up = lambda s, o: [(k if k == '-' else k[:-1] + str(int(k[-1]) + o), b) for k, b in s]
A1 = [('A4', 1.5), ('Bb4', .5), ('C5', 1), ('A4', 1), ('G4', 2), ('F4', 2)]; A2 = [('G4', 1.5), ('A4', .5), ('G4', 1), ('D4', 1), ('G4', 4)]; A3 = [('G4', 1), ('A4', 1), ('G4', 1.5), ('F4', .5), ('F4', 4)]
B1 = [('Bb4', 1.5), ('A4', .5), ('Bb4', 1), ('C5', 1), ('D5', 1), ('D5', 1), ('A4', 2)]; B2 = [('C5', 2), ('A4', 2), ('G4', 4)]
C2_ = lambda at, d, c, g, br=.45, a=.5, r=1.2, trem=0, wet=.45: chord(at, d, c, g, br, a, r, trem, wet)
T_ = lambda br=.6, a=.18: lambda k, at, d, g, p, w: put(strings(n(k), d + .7, br, a, .7, 9), at, g, p, w)
H_ = lambda k, at, d, g, p, w: put(brass(n(k), d + .5, .14, .5), at, g, p, w)
CH_ = lambda k, at, d, g, p, w: put(choir(n(k), d + .9, .25, .9), at, g, p, w)

# ---- bars 0-2: nothing but sky.  glass, high strings, the first three notes far away
for i, (k, g) in enumerate((('F5', .10), ('C6', .085), ('G5', .06), ('A5', .055), ('F6', .04))): put(glass(n(k), 7.2, 2.0), .0 + .35 * i, g, -.6 + .3 * i, .9)
put(strings(n('F2'), 8.2, .25, 1.2, 1.6, 9), 0, .17, 0, .6); put(strings(n('C3'), 8.2, .25, 1.5, 1.6, 8), 0, .12, 0, .6); put(strings(n('C6'), 7.6, .3, 2.0, 1.4, 9, 9), 0, .045, .3, .8); put(strings(n('F6'), 7.0, .3, 2.4, 1.2, 9, 11), .5, .028, -.3, .8)
line(1.25, b_, [('A5', 1.5), ('Bb5', .5), ('C6', 1), ('A5', 1), ('G5', 2), ('F5', 3)], M_(0), .26, .2, .9); put(choir(n('A4'), 4.2, 1.6, 1.4), 3.4, .085, -.2, 1.); put(choir(n('F4'), 4.2, 1.6, 1.4), 3.4, .085, .3, 1.)
put(riser(2.5, 41), 5.0, .22, 0, .4); C2_(5.0, 2.5, 'C2 G2 E3 Bb3', .15, .35, 1.6, .5)
# ---- bars 3-5: the crane.  horns over a slow tutti
put(impact(.55), 7.5, .24, 0, .4); put(timp(n('F2')), 7.5, .42, 0, .35)
line(7.5, b_, A1 + A2, H_, .22, -.2, .5); line(7.5, b_, A1 + A2, T_(.7), .16, .2, .5); line(7.5, b_, up(A1 + A2, 1), T_(.6), .10, .3, .6)
V1 = [('F2 C3 A3 C4 F4', 1), ('D2 A2 F3 A3 D4', 1), ('G2 D3 Bb3 D4', 1), ('C2 G2 C4 E4', 1), ('F2 C3 A3 C4', 1), ('D2 A2 F3 A3', 1), ('G2 D3 Bb3 F4', .5), ('C2 G2 E3 Bb3', .5), ('F2 C3 A3 C4', 1)]; at = 7.5; W1 = [.30, .32, .34, .28, .20, .20, .20, .22, .20]
for (c, b), g in zip(V1, W1): C2_(at, b * B0, c, g, .55, .35, .9); at += b * B0
for k in range(3, 7):
    for j in range(8): put(pluck(n(['F3', 'D3', 'G3', 'C3'][k - 3]) + [0, 7, 12, 7, 16 if k in (3, 6) else 15, 12, 7, 12][j], 1.4, .8), bar(k) + j * b_ / 2, .24, .4 * np.sin(j), .4)
    put(timp(n(['F2', 'D2', 'G2', 'C2'][k - 3]), .6), bar(k), .20, 0, .3)
for k in range(12): put(cbell(n(['F5', 'C5', 'A5', 'C5'][k % 4]), 2.5), 7.5 + k * b_, .030, .5 * (-1) ** k, .7)
put(whoosh(5.5, 4.6, 90, 2600, (-.2, .2)), 8.2, .10, 0, .3)
# ---- bars 6-7: straight down.  the floor drops out, a music box turns
[put(glass(n(k), 5.4, .9), 15.0, .06, p, .8) for k, p in (('G5', -.4), ('E6', .4), ('C6', 0))]
for k in range(32): i = k % 8; c = ['G5', 'C6', 'E6', 'G6', 'E6', 'C6', 'G5', 'E5'] if k < 16 else ['F5', 'A5', 'C6', 'F6', 'C6', 'A5', 'F5', 'C5']; put(mbox(n(c[i]), 1.7, .5), 15 + k * b_ / 4, .12, .6 * np.sin(k * .8), .6)
# ---- bars 7-10: Santa's office.  celesta and warm strings carry the second phrase
line(17.5, b_, A1 + A3, M_(12), .30, .15, .6); line(17.5, b_, A1 + A3, T_(.45, .25), .15, -.1, .5); line(20, b_, up(A1 + A3, 0)[4:], CH_, .11, 0, .8)
for k in range(8, 11):
    for j in range(4): put(pluck(n(['D3', 'G3', 'F3'][k - 8]) + [0, 7, 12, 7][j] - (2 if k == 9 and j > 1 else 0) * 0, 1.4, .8), bar(k) + j * b_, .34, -.3, .3)
put(cbell(n('F4'), 5.), 20.0, .10, .3, .7); put(riser(2.2, 41), 25.3, .16, 0, .4)
# ---- bars 11-14: along the Arctic Circle.  the middle phrase opens up
line(27.5, b_, B1 + B2, T_(.8), .21, .2, .5); line(27.5, b_, up(B1 + B2, -1), H_, .20, -.25, .45); line(27.5, b_, B1 + B2, CH_, .13, 0, .8); put(timp(n('Bb1') + 12), 27.5, .34, 0, .3)
for k, c in enumerate(['Bb1 Bb2 F3 D4', 'D2 A2 F3 A3 D4', 'A1 F2 C3 F3 C4', 'C2 G2 E3 G3 C4']): C2_(bar(11 + k), B0, c, [.26, .30, .33, .30][k], .6, .3, .9); [put(pluck(n(c.split()[1]) + [0, 7, 12, 7, 12, 7, 12, 7][j], 1.3, .8), bar(11 + k) + j * b_ / 2, .26, .35, .35) for j in range(8)]
for k in range(8): put(mbox(n(['Bb5', 'D6', 'F6', 'D6', 'A5', 'D6', 'F6', 'A6'][k]), 2., .5), 27.5 + k * b_, .10, .5 * (-1) ** k, .7)
# ---- bars 14-16: the sleigh.  sleigh bells, pizzicato, hooves
for k in range(24): kick(35 + k * b_ / 2, (.24 if k % 4 == 0 else .13 if k % 2 == 0 else .07))
for k in range(12): r_ = ['C3', 'F3', 'D3'][k // 4]; put(pluck(n(r_) + [0, 7, 12, 7][k % 4], 1., .9), 35 + k * b_, .46, -.3, .25); put(pluck(n(r_) + [12, 16 if r_ != 'D3' else 15, 19, 16 if r_ != 'D3' else 15][k % 4], .9, .8), 35 + (k + .5) * b_, .32, .35, .25)
line(37.5, b_, A1, S_(.9, .04), .19, .25, .4); line(37.5, b_, up(A1, 1), M_(0), .28, -.1, .5); line(37.5, b_, up(A1, -1), H_, .15, -.25, .4); C2_(35, 2.5, 'C2 G2 E3 Bb3', .20, .6, .1, .5); C2_(37.5, 2.5, 'F2 C3 A3 C4', .22, .6, .1, .5); C2_(40, 2.5, 'D2 A2 F3 A3', .22, .6, .1, .6)
for k in range(8): put(mbox(n(['C5', 'E5', 'G5', 'Bb5', 'C6', 'Bb5', 'G5', 'E5'][k]) + 12, 1.4, .5), 35 + k * b_ / 2, .13, .4 * np.sin(k), .5)
# ---- bars 17-19: the glass room.  one voice, very close
line(42.5, b_ , [('G5', 1), ('A5', 1), ('G5', 1.5), ('F5', .5), ('F5', 4)], M_(0), .44, 0, .7); line(42.5, b_, A3, CH_, .15, .1, 1.0)
for c, a_, d in (('G2 D3 Bb3 F4', 42.5, 1.25), ('C2 G2 E3 Bb3', 43.75, 1.25), ('F2 C3 A3 C4', 45, 2.5), ('Bb1 F2 D3 A3', 47.5, 1.25), ('C2 G2 E3 Bb3', 48.75, 1.25)): C2_(a_, d, c, .155, .3, .5, 1.2, 0, .7)
for k in range(8): put(mbox(n(['A5', 'C6', 'F6', 'A6', 'D6', 'F6', 'E6', 'G6'][k]), 2.4, .5), 46.25 + k * b_ / 2, .12, .4 * (-1) ** k, .8)
put(riser(2.5, 48), 47.5, .40, 0, .5); put(strings(n('C5'), 2.8, .9, 2.2, .2, 9, 12), 47.4, .12, .2, .5)
for k in range(8): put(timp(n('C2'), .25 + .09 * k), 48.75 + k * b_ / 4, .20, 0, .35)
# ---- bars 20-23: up, into the light.  everyone
G = 50.0; put(impact(.9), G, .36, 0, .5); put(timp(n('F2')), G, .5, 0, .35); [put(cbell(n(k), 6.), G, g, p, .7) for k, g, p in (('F3', .18, 0), ('C4', .12, .4), ('A3', .12, -.4))]
FI = A1 + [('G4', 1), ('A4', 1), ('G4', 1.5), ('F4', .5), ('F4', 5)]
line(G, b_, up(FI, 1), S_(.95, .06), .24, .2, .5); line(G, b_, FI, H_, .27, -.15, .45); line(G, b_, up(FI, 1), CH_, .19, 0, .8); line(G, b_, FI, CH_, .15, .3, .8); line(G, b_, up(FI, 1), M_(0), .15, .3, .7)
for a_, d, c in ((0, 4, 'F1 F2 C3 A3 C4 F4'), (4, 4, 'Bb1 Bb2 F3 Bb3 D4'), (8, 2, 'G2 D3 Bb3 D4'), (10, 2, 'C2 C3 G3 E4'), (12, 3.2, 'F1 F2 C3 A3 F4')): C2_(G + a_ * b_, d * b_, c, .40 if a_ < 12 else .30, .8, .06, .9 if a_ < 12 else 2.2, 0, .55); put(timp(n(c.split()[0]) + (12 if c[:2] in ('F1', 'Bb') else 0), .6), G + a_ * b_, .28, 0, .35)
for k in range(24): put(mbox(n(['F5', 'A5', 'C6', 'F6', 'D6', 'F6', 'Bb5', 'D6', 'G5', 'Bb5', 'E6', 'G6'][k // 2 % 12]) + (12 if k % 2 else 0), 1.6, .5), G + k * b_ / 2, .075, .6 * np.sin(k), .7)
for k in range(8): put(cbell(n(['F4', 'C5', 'A4', 'C5'][k % 4]), 4.), G + k * b_ * 2 * .5, .07, .4 * (-1) ** k, .6)
[put(glass(n(k), 5.2, 1.8), 56.6, g, p, .9) for k, g, p in (('F5', .09, -.4), ('C6', .08, .4), ('A5', .06, 0), ('G5', .04, .2))]; put(strings(n('F2'), 4.6, .3, 1.0, 1.5, 9), 56.8, .16, 0, .6); put(strings(n('C3'), 4.6, .3, 1.0, 1.5, 8), 56.8, .11, 0, .6)

# ================= effects =================
cy = lambda k, n_=160: np.interp(t, np.linspace(0, TT, n_), np.append(g_ := np.random.default_rng(k).normal(0, 1, n_ - 1), g_[0]))
wind = curve([(0, .55), (7.4, .60), (7.6, .9), (14.9, 1.1), (15.05, .8), (19.9, .7), (20.05, .35), (27.5, .35), (35, .35), (35.05, .6), (42.45, .6), (42.55, .22), (49.9, .18), (50.05, .7), (53, .9), (57, .6), (60, .55)], N)
for ch in range(2):
    x = rng.normal(0, 1, N); w = np.linspace(0, 1, SR); x[:SR] = x[:SR] * np.sqrt(w) + rng.normal(0, 1, SR) * np.sqrt(1 - w); g1, g2 = 1 + .4 * cy(5 + ch), 1 + .5 * cy(9 + ch, 90); fx[:, ch] += ((bp(x, 120, 520) * .20 * np.clip(g1, .2, 2) + bp(x, 520, 1500) * .055 * np.clip(g2, .1, 2.2) + bp(x, 2400, 7500) * .008) * wind).astype(np.float32)
F(whoosh(3.4, 1.0, 90, 2600, (-.5, .5)), 6.7, .20, wet=.4); F(whoosh(3.0, .7, 80, 2400, (.4, -.4)), 14.4, .20, wet=.4); F(whoosh(2.6, .6, 160, 4200, (-.6, .6)), 34.5, .20, wet=.35); F(whoosh(6.5, 3.4, 70, 2800, (-.3, .3)), 49.6, .26, wet=.3)
def step(v=1., lo=700, hi=5200, d=.20):                          # dry snow at minus twenty: many small crystals breaking, not one thud
    u = tv(d); e = np.exp(-((u - d * .36) / (d * .22)) ** 2); return (bp(rng.normal(0, 1, len(u)), lo, hi) * (rng.random(len(u)) < .16) * e * 2.2 + bp(rng.normal(0, 1, len(u)), 1500, 3200) * e * .25) * v
for a_, b, g, r_ in ((20.2, 27.3, .05, 5), (27.6, 34.9, .13, 6)):    # visitors on the square
    for _ in range(int((b - a_) * r_)): F(step(rng.uniform(.4, 1)), rng.uniform(a_, b), g, rng.uniform(-.8, .8), .25)
for i in range(int(7.4 * 1.62 * 4)):                              # two reindeer at a trot
    at = 35.05 + i / (1.62 * 4) + rng.normal(0, .012); k = np.clip((at - 35) / 7.4, 0, 1); p = .5 - .3 * k; F(step(1, 300, 3200, .13), at, .20 + .14 * k, p + rng.uniform(-.1, .1), .2); F(sub(.16, 95, 50, .05, 1.3), at + .02, .10 + .07 * k, p, .1)
u = tv(7.7); rn = np.stack([bp(rng.normal(0, 1, len(u)), 900, 5200) * (1 + .35 * np.sin(2 * np.pi * 1.62 * u)) for _ in range(2)], 1); F(rn * (np.clip(u / .05, 0, 1) * np.clip((7.65 - u) / .2, 0, 1) * (.6 + .4 * u / 7.7))[:, None], 34.95, .040, wet=.2)     # runners
def bells(a, b, vol, pan, w=.35, st=1 / 3.24):
    k = a; i = 0
    while k < b: p = pan(k); F(jingle(1. if i % 2 == 0 else .6) * np.array([1 - max(0, p), 1 + min(0, p)]), k + jr.normal(0, .007), vol(k) * jr.uniform(.8, 1.1), wet=w); k += st; i += 1
bells(35.0, 42.45, lambda k: 1.0 + .5 * (k - 35) / 7.5, lambda k: -.35 + .3 * (k - 35) / 7.5)
SA = lambda k: 1 / (1 + ((k - 56.0) / 1.5) ** 2); bells(53.5, 59.7, lambda k: 1.5 * (.05 + .95 * SA(k)), lambda k: float(np.interp(k, [53.5, 55, 57, 59.6], [.85, .5, -.3, -.8])), .6, .25); F(whoosh(4.6, 2.3, 250, 5200, (.8, -.8)), 53.7, .16, wet=.6)
for i in range(60): at = 54.4 + 4.6 * rng.uniform() ** 1.3; F(bell(rng.choice([89, 93, 96, 101, 105, 108]), 1.1, .3), at, .030 * (1 - (at - 54.4) / 5.4), float(np.interp(at, [54, 59], [.5, -.7])) + rng.uniform(-.2, .2), .8)
u = tv(7.4)                                                      # the glass room: a stove ticking behind the pane
for _ in range(70): w = tv(.03); F(bp(rng.normal(0, 1, len(w)), 900, 5200) * np.exp(-w / rng.uniform(.0015, .006)), rng.uniform(42.6, 49.6), .10 * rng.uniform(.1, 1) ** 2, rng.uniform(-.1, .4), .3)
for at in (.5, 9.4, 21.2, 28.9, 44.0, 55.4): F(bell(89, 1.8, .6), at + .10, .10, .1, .5); F(bell(96, 1.4, .4), at + .22, .06, .1, .5)      # labels

# ================= hall (circular) and master =================
def room(L, dc, lpf, pre): u = np.arange(int(L * SR)) / SR; ir = rng.normal(0, 1, (len(u), 2)) * (np.exp(-u / dc) * np.clip((u - pre) / .03, 0, 1))[:, None]; ir = lp(hp(ir, 150), lpf); return ir / np.sqrt((ir ** 2).sum(0))
IR = room(5.0, 1.15, 6200, .025); hall = lambda s: np.stack([np.fft.irfft(np.fft.rfft(s[:, c]) * np.fft.rfft(IR[:, c], N), N) for c in range(2)], 1)
M = music + .85 * hall(send_m); X = fx + .6 * hall(send_f)
M *= curve([(0, 1.25), (3, 1.15), (5, 1.3), (7.4, 1.35), (7.6, 1.2), (14.8, 1.2), (15.2, 1.25), (17.4, 1.25), (20, 1.25), (27.2, 1.3), (27.6, 1.3), (35, 1.2), (42.3, 1.2), (42.7, 1.35), (47.5, 1.4), (49.9, 1.2), (50.1, 1.4), (55.5, 1.4), (58, 1.25), (60, 1.25)], N)[:, None]
M = hp(np.concatenate([M[-SR:], M]), 32)[SR:]; X = hp(np.concatenate([X[-SR:], X]), 40)[SR:]
rms = lambda x: np.sqrt((x ** 2).mean()); M *= .10 / rms(M); X *= .040 / rms(X)
[sf.write(f'{out}/{k}.wav', x.astype(np.float32), SR, subtype='FLOAT') for k, x in (('music', M), ('fx', X), ('pre', M + X), ('wrap', np.concatenate([(M + X)[-SR:], M + X, (M + X)[:SR // 2]])))]
def loud(p): e = sp.run(['ffmpeg', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]; g = lambda k: float(e.split(k)[1].split()[0]); return g('I:'), g('Peak:'), g('LRA:')
g = -14 - loud(f'{out}/pre.wav')[0]
for _ in range(5):
    sp.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{out}/wrap.wav', '-af', f'volume={g}dB,equalizer=f=1900:t=o:w=1.6:g=-2.5,equalizer=f=120:t=o:w=1.4:g=1,aresample=192000,alimiter=limit=.80:attack=4:release=90:level=disabled,aresample=48000,atrim=start_sample={SR}:end_sample={SR + N},asetpts=N/SR/TB', f'{out}/mix.wav'], check=True); I, tp, lra = loud(f'{out}/mix.wav')
    if abs(I + 14) < .12: break
    g += -14 - I
print(f'LUFS {I} TP {tp} LRA {lra} gain {g:.1f}')
