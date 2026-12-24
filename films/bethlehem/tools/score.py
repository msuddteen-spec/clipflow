"""Score and sound design for BETHLEHEM. All synthesised, 48 kHz, circular timeline (tails run over the end into the start, so the clip loops).
Melodies in the public domain: Shchedryk (Leontovych, 1916), Silent Night (Gruber, 1818), Joy to the World (Mason, 1839), Jingle Bells (Pierpont, 1857).
usage: score.py outdir flight.json  -> music.wav fx.wav mix.wav (-14 LUFS)"""
import sys, os, json, subprocess as sp, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TT = 62.0
exec(open(f'{HERE}/../../the-last-moon/tools/score.py').read().split('# ---------- deep space')[0].replace('T = 48000, 114.0', f'T = 48000, {TT}').replace('default_rng(2026)', 'default_rng(25)'))
out = sys.argv[1]; FL = json.load(open(sys.argv[2])); t = np.arange(N) / SR; _n = n
def n(k): return {'C': 0, 'Cs': 1, 'D': 2, 'Eb': 3, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'Bb': 10, 'B': 11}[k[:-1]] + 12 * (int(k[-1]) + 1)
def put(x, at, g=1., pan=0., wet=.3, bus='m'):
    B, S = (music, send_m) if bus == 'm' else (fx, send_f)
    if x.ndim == 1: th = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(th), x * np.sin(th)], 1) * 1.2
    ix = (int(at * SR) + np.arange(len(x))) % N; np.add.at(B, ix, (x * g).astype(np.float32)); np.add.at(S, ix, (x * g * wet).astype(np.float32))
F = lambda *a, **k: put(*a, bus='f', **k)
def chord(at, d, notes, g, bright=.45, a=.5, r=1.2, trem=0, wet=.4):
    ns = notes.split()
    for i, k in enumerate(ns): put(strings(n(k), d + .8, bright, a, r, 7, trem), at, g * (1.25 if i == 0 else .9) / len(ns) ** .5, 0, wet)
def pluck(m, d=1.2, v=.7):
    u = tv(d); q = f(m); s = sum(np.sin(2 * np.pi * q * k * u + k) * np.exp(-u * (3.2 + 2.0 * k)) / k ** 1.2 for k in range(1, 10) if q * k < 9000); return s * np.clip(u / .003, 0, 1) * np.clip((d - u) / .2, 0, 1) * v
def mbox(m, d=2.6, v=.6):                                       # comb of a music box: a pure tine, a short metallic tick, a wooden case
    u = tv(d); q = f(m); s = np.sin(2 * np.pi * q * u) * np.exp(-u * 2.1) + .28 * np.sin(2 * np.pi * q * 2.0 * u) * np.exp(-u * 3.6) + .22 * np.sin(2 * np.pi * min(q * 6.27, 15000) * u) * np.exp(-u * 17) + .10 * np.sin(2 * np.pi * min(q * 3.01, 14000) * u) * np.exp(-u * 8)
    return (s + bp(rng.normal(0, 1, len(u)), 700, 2200) * np.exp(-u / .008) * .25) * np.clip(u / .0015, 0, 1) * np.clip((d - u) / .3, 0, 1) * v
def cbell(m, d=6.):                                             # church bell: hum, prime, minor third, fifth, nominal
    u = tv(d); q = f(m); s = sum(a * np.sin(2 * np.pi * q * r * u + r * 3) * np.exp(-u / k) for r, a, k in ((.5, .55, 2.4), (1, .8, 1.5), (1.19, .55, 1.1), (1.5, .3, .8), (2., .85, .9), (2.52, .35, .45), (3.0, .25, .35), (4.1, .25, .22), (5.4, .15, .14)))
    return (s + hp(rng.normal(0, 1, len(u)), 2500) * np.exp(-u / .01) * .25) * np.clip(u / .002, 0, 1) * np.clip((d - u) / .8, 0, 1)
jr = np.random.default_rng(1); JB = [(q, jr.uniform(.3, 1.27), [(1, 1, jr.uniform(.05, .14))] + [(jr.uniform(1.15, 2.9), jr.uniform(.2, .9), jr.uniform(.05, .14) * .7) for _ in range(3)]) for q in jr.uniform(2500, 7000, 24)]
def jingle(v=1.):                                               # a strap of 24 small brass bells: every pellet strikes its shell one to three times per shake
    w = tv(.62); s = np.zeros((len(w), 2))
    for q, p, parts in JB:
        for h in range(jr.integers(1, 4)):
            u = np.maximum(w - abs(jr.normal(0, .022)) - h * jr.uniform(.015, .05), 0); a = sum(k * np.sin(2 * np.pi * q * r * u + jr.uniform(0, 6)) * np.exp(-u / d) for r, k, d in parts if q * r < 20000) + .3 * jr.normal(0, 1, len(w)) * np.exp(-u / .003)
            a *= (1 - np.exp(-u / .00025)) * jr.uniform(.15, 1) ** 1.5 * .65 ** h; s += np.stack([a * np.cos(p), a * np.sin(p)], 1)
    return s * .17 * v
def kick(at, g): put(sub(.8, 100, 44, .11, 1.4), at, 1.5 * g, 0, .08)
def line(at, beat, seq, ins, g, pan=0, wet=.4):
    for k, b in seq:
        if k != '-': ins(k, at, b * beat, g, pan, wet)
        at += b * beat
S_ = lambda br=.8, a=.12: lambda k, at, d, g, p, w: put(strings(n(k), d + .5, br, a, .5, 8), at, g, p, w)
B_ = lambda k, at, d, g, p, w: put(brass(n(k), d + .35, .07, .35), at, g, p, w)
M_ = lambda o=0: lambda k, at, d, g, p, w: put(mbox(n(k) + o, max(1.6, d + 1.2), .6), at, g, p + rng.uniform(-.12, .12), w)
C_ = lambda k, at, d, g, p, w: put(choir(n(k), d + .7, .16, .7), at, g, p, w)
P_ = lambda k, at, d, g, p, w: put(pluck(n(k), 1.2, .8), at, g, p, w)

# ================= 0-26.6 Shchedryk: one bar a second, bars at .6 + k =================
OST = [('Bb', 1), ('A', .5), ('Bb', .5), ('G', 1)]; q3 = 1 / 3
def ost(bar, ins, oc, g, pan=0, wet=.35): line(.6 + bar, q3, [(k + str(oc), b) for k, b in OST], ins, g, pan, wet)
CH = ['G2 D3 G3 Bb3', 'F2 D3 G3 Bb3', 'Eb2 Bb2 G3 Bb3', 'D2 D3 G3 Bb3']; LO = ['G1', 'F1', 'Eb1', 'D1']
ost(-1, M_(0), 5, .24, .15, .5); [ost(b, M_(12), 5, .12, -.3, .6) for b in (-1, 0, 1, 2, 3)]
for b in range(22): ost(b, M_(12 if b >= 12 else 0), 5, .30 if b < 4 else .26, .15, .5)
for b in range(0, 4): put(strings(n(CH[b].split()[1]), 1.8, .25, .5, .9, 7), .6 + b, .13, 0, .6); put(strings(n('G3'), 1.8, .25, .5, .9, 7), .6 + b, .10, 0, .6)
for b in range(4, 22): ost(b, P_, 4, .50 + .025 * min(b - 4, 8), -.35, .25); ost(b, S_(.85, .02), 4, .075 + .010 * min(b - 4, 8), -.2, .3)
for b in range(4, 16): i = b % 4; k = min(1, (b - 4) / 8); chord(.6 + b, 1.0, CH[i], .15 + .17 * k, .35 + .4 * k, .12, .6); put(pluck(n(LO[i]) + 12, 1.4, .9), .6 + b, .55, 0, .2)
for b in range(6, 22): [kick(.6 + b + j * q3, (.26 if j == 0 else .10) * min(1, (b - 4) / 6)) for j in range(3)]
for b in range(8, 12): put(choir(n(['D4', 'D4', 'Eb4', 'D4'][b % 4]), 1.6, .3, .6), .6 + b, .12, .2, .5)
put(riser(2.6, 43), 10.0, .26, 0, .3); put(impact(.7), 12.6, .32, 0, .35); put(timp(n('G2')), 12.6, .42, 0, .3)
for b, k in ((12, 'D5'), (13, 'C5'), (14, 'Bb4'), (15, 'A4')): S_(.9, .08)(k, .6 + b, 1., .20, .25, .45); B_(k[:-1] + str(int(k[-1]) - 1), .6 + b, 1., .16, -.25, .4); C_(k, .6 + b, 1., .11, 0, .6)
for b in range(12, 22): put(cbell(n(['G3', 'D4', 'Bb3', 'D4'][b % 4]), 5.), .6 + b, .13, .4 * (-1) ** b, .5)
HARK = [('G5', .5), ('G5', .5), ('G5', .5), ('F5', .5), ('Eb5', 1), ('D5', .5), ('D5', .5), ('D5', .5), ('C5', .5), ('Bb4', 1), ('C5', .5), ('C5', .5), ('C5', .5), ('D5', .5), ('C5', 1), ('Bb4', .5), ('Bb4', .5), ('A4', .5), ('A4', .5), ('G4', 1)]
line(16.6, q3, HARK, S_(.95, .03), .20, .2, .4); line(16.6, q3, [(k[:-1] + str(int(k[-1]) - 1), b) for k, b in HARK], B_, .15, -.2, .35); line(16.6, q3, HARK, M_(12), .16, .3, .5)
for i, c in enumerate(['C2 G2 Eb3 G3 C4', 'G2 D3 G3 Bb3', 'D2 A2 Fs3 C4', 'G2 D3 G3 Bb3']): chord(16.6 + i, 1.0, c, .34, .75, .06, .5); put(timp(n(c.split()[0]), .6), 16.6 + i, .24, 0, .3); put(choir(n(c.split()[-1]), 1.5, .2, .5), 16.6 + i, .13, 0, .6)
SC = ['D4', 'E4', 'Fs4', 'G4', 'A4', 'Bb4', 'C5', 'D5', 'E5', 'Fs5', 'G5', 'A5']; line(20.6, q3 / 2, [(k, 1) for k in SC], S_(.95, .02), .17, .1, .4); line(20.6, q3 / 2, [(k, 1) for k in SC], M_(12), .16, .2, .5); chord(20.6, 2.0, 'D2 A2 Fs3 C4 D4', .34, .8, .1, .3, 12)
put(cbell(n('G3'), 6.), 22.6, .22, 0, .6); put(cbell(n('D4'), 6.), 22.6, .15, .3, .6); chord(22.6, 2.0, 'G2 D3 G3 B3 D4 G4', .42, .85, .05, .8); put(choir(n('B4'), 2.4, .1, 1.), 22.6, .15, 0, .7); put(choir(n('G4'), 2.4, .1, 1.), 22.6, .13, 0, .7); [put(brass(n(k), 2., .06, .8), 22.6, .16, .1, .4) for k in ('G3', 'B3', 'D4')]; put(timp(n('G2')), 22.6, .42, 0, .3)
for k in range(12): put(mbox(n(['G6', 'D6', 'B5', 'G5'][k % 4]), 1.8, .5), 22.6 + k * q3 / 2, .16 * (1 - k / 14), .5 * np.sin(k), .6)
for b in (24, 25): ost(b, M_(0), 5, .20, .1, .5); ost(b, P_, 4, .42, -.2, .3); ost(b, S_(.8, .02), 4, .13, 0, .3); chord(.6 + b, 1.0, CH[0 if b == 24 else 3], .24, .5, .1, .3); [kick(.6 + b + j * q3, .20) for j in range(3)]
put(riser(2.2, 38), 24.4, .30, 0, .3); put(cbell(n('Bb2'), 7.), 26.65, .20, 0, 1.0); put(sub(2., 80, 34, .3, 1.5), 26.65, .34, 0, .6)

# ================= 27.8-49.4 Silent Night: choir under the roof, a music box in the grotto =================
sn = .6; T0 = 27.8
MEL = [('F4', 1.5), ('G4', .5), ('F4', 1), ('D4', 3), ('F4', 1.5), ('G4', .5), ('F4', 1), ('D4', 3), ('C5', 2), ('C5', 1), ('A4', 3), ('Bb4', 2), ('Bb4', 1), ('F4', 3)]; END = [('Bb4', 1), ('F4', 1), ('D4', 1), ('F4', 1.5), ('Eb4', .5), ('C4', 1), ('Bb3', 5)]
line(T0, sn, MEL, C_, .30, .1, 1.1); line(T0, sn, [(k[:-1] + str(int(k[-1]) + 1), b) for k, b in MEL], C_, .13, -.3, 1.2); line(T0, sn, MEL, S_(.4, .2), .085, .2, .9)
for i, (c, bars) in enumerate([('Bb2 F3 Bb3 D4', 2), ('Bb2 F3 Bb3 D4', 2), ('F2 F3 A3 Eb4', 2), ('Bb2 F3 Bb3 D4', 2)]):
    at = T0 + i * 3.6
    for j, k in enumerate(c.split()): put(choir(n(k), 3.6 + 1.0, .5, 1.1), at, .17, [-.5, .5, -.2, .3][j], 1.1)
    put(strings(n(c.split()[0]) - 12, 4.4, .3, .7, 1.1, 7), at, .13, 0, .8)
for i, k in enumerate(['Bb4', 'D5', 'F5', 'D5'] * 6): put(mbox(n(k), 2.4, .5), 31.4 + i * .45, .10, .5 * (-1) ** i, 1.)
line(T0 + 24 * sn, sn, END, M_(12), .46, 0, .9); line(T0 + 24 * sn, sn, END, C_, .10, 0, 1.2)
for i, (c, b) in enumerate([('Bb2 F3 D4', 3), ('F2 C3 A3 Eb4', 3), ('Bb2 F3 D4', 6)]): [put(strings(n(k), b * sn + 1.2, .25, .6, 1.2, 8), T0 + (24 + [0, 3, 6][i]) * sn, .10, 0, .9) for k in c.split()]
for i, k in enumerate(['Bb4', 'F4', 'D5', 'F4', 'Bb4', 'F4', 'C5', 'F4', 'Eb5', 'F4', 'C5', 'A4', 'Bb4', 'F4', 'D5', 'F4', 'Bb5', 'F5', 'D6', 'F5', 'Bb5', 'D6', 'F6', 'Bb6']): put(mbox(n(k), 2.2, .5), T0 + 24 * sn + i * .3, .12, .4 * (-1) ** i, .9)

# ================= 49.4-62 the star, the rise, home =================
put(riser(2.3, 46), 49.0, .40, 0, .5); [put(glass(n(k), 2.8, 1.6), 48.9 + .12 * i, .07, -.4 + .2 * i, .9) for i, k in enumerate(['F5', 'A5', 'C6', 'F6', 'A6'])]; [put(choir(n(k), 2.0, 1.5, .2), 49.4, .13, p, .9) for k, p in (('F3', -.4), ('A3', .4), ('C4', -.2), ('F4', .2))]
J, jb = 51.3, .42; put(impact(1.), J, .42, 0, .5); put(timp(n('Bb1')), J, .5, 0, .3); [put(cbell(n(k), 6.), J, g, p, .6) for k, g, p in (('Bb3', .22, 0), ('F4', .14, .4), ('D4', .14, -.4))]
JOY = [('Bb4', 1), ('A4', .75), ('G4', .25), ('F4', 1.5), ('Eb4', .5), ('D4', 1), ('C4', 1), ('Bb3', 1.5), ('F4', .5), ('G4', 1.5), ('G4', .5), ('A4', 1.5), ('A4', .5), ('Bb4', 3)]
up = lambda s, o: [(k[:-1] + str(int(k[-1]) + o), b) for k, b in s]
line(J, jb, up(JOY, 1), S_(.95, .04), .22, .2, .45); line(J, jb, JOY, B_, .24, -.15, .4); line(J, jb, up(JOY, 1), C_, .14, 0, .7); line(J, jb, up(JOY, 1), M_(0), .16, .3, .6)
for at, d, c in ((0, 3, 'Bb1 Bb2 F3 Bb3 D4'), (3, 2, 'Bb1 F3 Bb3 D4'), (5, 1, 'F2 C3 A3 Eb4'), (6, 2, 'Bb1 Bb2 F3 D4'), (8, 2, 'Eb2 Bb2 G3 Bb3'), (10, 2, 'F2 C3 A3 Eb4'), (12, 3.2, 'Bb1 Bb2 F3 Bb3 D4')): chord(J + at * jb, d * jb, c, .40, .8, .05, .6); put(timp(n(c.split()[0]) + (12 if c[:3] == 'Bb1' else 0), .6), J + at * jb, .26, 0, .3)
for k in range(14): kick(J + k * jb, .22)
for k in range(0, 14, 2): put(cbell(n(['Bb3', 'F4', 'D4', 'F4'][k // 2 % 4]), 4.), J + k * jb, .10, .4 * (-1) ** (k // 2), .5)
JI = [('D5', 1), ('D5', 1), ('D5', 2), ('D5', 1), ('D5', 1), ('D5', 2), ('D5', 1), ('F5', 1), ('Bb4', 1.5), ('C5', .5), ('D5', 4)]; j0 = 57.2
line(j0, .25, JI, M_(12), .34, .1, .5); line(j0, .25, JI, P_, .36, -.2, .3)
for at, c in ((0, 'Bb2 F3 Bb3 D4'), (1, 'Bb2 F3 Bb3 D4'), (2, 'Eb2 Bb2 G3 Bb3'), (3, 'Bb2 F3 Bb3 D4')): chord(j0 + at, 1., c, .17, .4, .15, .7); [put(pluck(n(c.split()[0]) + (0 if j % 2 == 0 else 7), 1., .8), j0 + at + j * .5, .40, 0, .2) for j in range(2)]
chord(61.0, 2.4, 'G2 D3 G3 Bb3 D4', .24, .4, .6, 1.4); chord(1.6, 3.0, 'Eb2 Bb2 G3 Bb3 D4', .22, .4, .8, 1.2) 
fl = np.tanh((np.sin(2 * np.pi * 49.0 * t) + .7 * np.sin(2 * np.pi * 98.0 * t)) * .7) * curve([(0, .05), (4.6, .08), (12, .20), (22, .20), (26.4, .14), (26.8, .02), (50, .02), (51.3, .03), (57, .03), (62, .05)], N); music += (fl[:, None] * .5).astype(np.float32)

# ================= effects =================
v = np.interp(t, np.arange(len(FL['v'])) / 20, FL['v']); inside = curve([(0, 0), (26.4, 0), (26.9, 1), (51.25, 1), (51.35, 0), (62, 0)], N); grot = curve([(0, 0), (40, 0), (42.5, 1), (51.2, 1), (51.35, 0), (62, 0)], N)
# the air: rushing outside, a stone room inside
for ch in range(2):
    x = rng.normal(0, 1, N); w = np.linspace(0, 1, SR); x[:SR] = x[:SR] * np.sqrt(w) + rng.normal(0, 1, SR) * np.sqrt(1 - w); k = np.clip(v / 60, 0, 1.2)
    a = bp(x, 160, 700) * (.10 + .9 * k ** 1.3) + bp(x, 700, 3200) * (.02 + .75 * k ** 1.8) + bp(x, 3200, 9000) * (.006 + .35 * k ** 2.2); gust = 1 + .35 * np.interp(t, np.linspace(0, TT, 160), np.append(g_ := rng.normal(0, 1, 159), g_[0]))
    a = a * curve([(0, .6), (3.6, .6), (4.6, 1), (52.5, 1), (54.5, .45), (59.5, .45), (62, .6)], N)     # the wind makes room for the sleigh
    fx[:, ch] += (a * gust * (1 - .85 * inside) * .62 + bp(x, 90, 500) * inside * .035).astype(np.float32)
# the drone: four rotors, beating against each other, working harder in climbs and turns
acc = np.gradient(v, 1 / SR); acc = lp(np.abs(acc), 2.) / 18; rp = 172 + .9 * v + 38 * np.clip(acc, 0, 1.4); mo = np.zeros((N, 2))
for i, (dt, p) in enumerate(((-.017, -.5), (.012, .5), (.004, -.3), (-.006, .3))):
    cyc = np.cumsum(rp * (1 + dt) + 2.2 * np.sin(2 * np.pi * (3.1 + i) * t)) / SR; cyc *= np.round(cyc[-1]) / cyc[-1]; ph = 2 * np.pi * cyc; s = sum(np.sin(ph * k + k * k * i) * a for k, a in ((1, .5), (2, 1), (3, .55), (4, .75), (6, .4), (8, .3), (12, .14))); th = (p + 1) * np.pi / 4; mo += np.stack([s * np.cos(th), s * np.sin(th)], 1)
mo = bp(mo, 220, 3400, 1) * ((.030 + .020 * np.clip(acc, 0, 1.2)) * (1 - .45 * inside) * (1 - .55 * grot))[:, None]; fx += mo.astype(np.float32); send_f += (mo * inside[:, None] * .5).astype(np.float32)
F(whoosh(5.4, 3.0, 70, 3000, (.5, -.5)), 3.1, .50, wet=.25); F(whoosh(3.0, 1.2, 200, 6000, (-.7, .7)), 7.3, .34, wet=.3); F(whoosh(2.2, 1.0, 120, 3500, (-.5, .5)), 11.7, .30, wet=.3); F(whoosh(3.4, 2.3, 90, 4200, (.4, 0)), 24.2, .44, wet=.3)
F(whoosh(1.1, .45, 200, 7000, (0, 0)), 26.2, .50, wet=.9); F(bp(rng.normal(0, 1, SR), 60, 260) * np.exp(-tv(1.) / .22), 26.55, .30, 0, .9)                                    # through the little door: the open air is cut off
for k, at, m, p in FL['pass']: F(whoosh(.5 if k == 'wire' else .9, .2 if k == 'wire' else .4, 500 if k == 'wire' else 140, 7000 if k == 'wire' else 2400, (p * .3, p)), at - (.2 if k == 'wire' else .4), (.16 if k == 'wire' else .22) * min(1, 1.2 / max(m, .5)), wet=.3 if k == 'wire' else .8)
# Santa: sleigh bells and air, left to right past the moon; right to left over the square, then away
def bells(a, b, pk, pan, g):
    k = a; i = 0
    while k < b: e = 1 / (1 + ((k - pk) / .85) ** 2) if k < pk else 1 / (1 + ((k - pk) / 1.25) ** 2); F(jingle(1. if i % 2 == 0 else .6) * np.array([1 - max(0, np.interp(k, *pan)), 1 + min(0, np.interp(k, *pan))]), k + jr.normal(0, .007), g * (.10 + .9 * e) * jr.uniform(.8, 1.1), wet=.35); k += .25; i += 1
bells(.27, 4.0, 1.75, ([.3, 1.75, 3.9], [-.85, -.1, .85]), 1.15); F(whoosh(3.4, 1.6, 300, 5000, (-.9, .9)), .2, .13, wet=.5)
bells(55.7, 61.2, 57.1, ([55.7, 57.1, 58.3, 61], [.9, .05, -.5, -.1]), 1.9); F(whoosh(3.2, 1.5, 200, 5000, (.9, -.8)), 55.6, .24, wet=.4)
for i in range(46): at = 57.0 + 3.6 * rng.uniform() ** 1.6; F(bell(rng.choice([98, 101, 103, 106, 110]), 1.0, .3), at, .035 * (1 - (at - 57) / 4.6), rng.uniform(-.7, .4), .7)
for i in range(16): F(bell(rng.choice([98, 101, 103, 106]), 1.0, .3), .8 + 2.6 * rng.uniform(), .022, rng.uniform(-.8, .5), .7)
for at in (14.0, 23.3, 28.4, 44.8, 55.2): F(bell(86, 1.8, .6), at + .10, .14, .1, .5); F(bell(93, 1.4, .4), at + .22, .08, .1, .5)                                                # labels
for i in range(60): u = tv(.05); at = rng.uniform(43, 50); F(bp(rng.normal(0, 1, len(u)), 1500, 6000) * np.exp(-u / .004), at, .05 * rng.uniform(.3, 1), rng.uniform(-.8, .8), .5)    # candle wicks
F(shatter(2.6, 150, 3000, 9800), 51.2, .15, wet=.8); F(sub(3.0, 82, 28, .5, 2.), 51.3, .42, wet=.1); F(whoosh(6.6, 3.6, 70, 3000, (-.5, .5)), 51.2, .44, wet=.25)

# ================= hall (circular), a long stone reverb for the church, and master =================
def room(L, dc, lpf, pre): u = np.arange(int(L * SR)) / SR; ir = rng.normal(0, 1, (len(u), 2)) * (np.exp(-u / dc) * np.clip((u - pre) / .03, 0, 1))[:, None]; ir = lp(hp(ir, 150), lpf); return ir / np.sqrt((ir ** 2).sum(0))
IR = [room(2.6, .55, 7000, .015), room(5.0, 1.25, 5200, .03)]
def hall(s, k): return np.stack([np.fft.irfft(np.fft.rfft(s[:, c]) * np.fft.rfft(IR[k][:, c], N), N) for c in range(2)], 1)
ins = curve([(0, 0), (26.5, 0), (26.6, 1), (49.3, 1), (51.25, .4), (51.3, 0), (62, 0)], N)[:, None]
M = music + .75 * hall(send_m * (1 - ins), 0) + 1.0 * hall(send_m * ins, 1); X = fx + .7 * hall(send_f * (1 - ins), 0) + .9 * hall(send_f * ins, 1)
M *= curve([(0, 2.5), (3.6, 2.4), (5, 1.6), (8, 1.45), (12.5, 1.3), (26.5, 1.4), (27.6, 1.6), (41, 1.6), (43, 1.75), (48, 1.8), (49.6, 2.6), (51.2, 2.6), (51.3, 1.0), (56.5, .95), (58, 1.2), (61, 2.1), (62, 2.5)], N)[:, None]
M = hp(np.concatenate([M[-SR:], M]), 28)[SR:]; X = hp(np.concatenate([X[-SR:], X]), 28)[SR:]
gate = curve([(0, 1), (51.10, 1), (51.16, .12), (51.285, .12), (51.295, 1), (62, 1)], N)[:, None]; M *= gate; X *= gate                            # a held breath before the sky opens
rms = lambda x: np.sqrt((x ** 2).mean()); M *= .10 / rms(M); X *= .052 / rms(X)
[sf.write(f'{out}/{k}.wav', x.astype(np.float32), SR, subtype='FLOAT') for k, x in (('music', M), ('fx', X), ('pre', M + X), ('wrap', np.concatenate([(M + X)[-SR:], M + X, (M + X)[:SR // 2]])))]
def loud(p): e = sp.run(['ffmpeg', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]; g = lambda k: float(e.split(k)[1].split()[0]); return g('I:'), g('Peak:'), g('LRA:')
g = -14 - loud(f'{out}/pre.wav')[0]
for _ in range(5):
    sp.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{out}/wrap.wav', '-af', f'volume={g}dB,equalizer=f=1900:t=o:w=1.6:g=-3.6,equalizer=f=120:t=o:w=1.4:g=1.5,aresample=192000,alimiter=limit=.80:attack=4:release=90:level=disabled,aresample=48000,atrim=start_sample={SR}:end_sample={SR + N},asetpts=N/SR/TB', f'{out}/mix.wav'], check=True); I, tp, lra = loud(f'{out}/mix.wav')
    if abs(I + 14) < .12: break
    g += -14 - I
print(f'LUFS {I} TP {tp} LRA {lra} gain {g:.1f}')
