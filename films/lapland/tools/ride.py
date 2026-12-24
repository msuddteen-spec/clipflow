"""level ride for the finished score: lifts the quiet suite (44-49 s), eases the finale; same gain at both ends so the loop holds.
usage: ride.py mix.wav out.wav   then EQ -2 dB at 1.9 kHz, gain and limiter to -14 LUFS, filtered inside a loop of three"""
import sys
import numpy as np, soundfile as sf
x, r = sf.read(sys.argv[1]); t = np.arange(len(x)) / r; k = int(.4 * r); w = np.hanning(2 * k + 1)
g = np.interp(t, [0, 41.5, 44, 49, 51, 53.5, 55, 58, 60], [0, 0, 2.8, 2.8, .6, -.6, -1.6, -1.2, 0])
g = np.convolve(np.pad(g, k, 'edge'), w / w.sum(), 'valid')[:len(x)]
sf.write(sys.argv[2], x * 10 ** (g / 20)[:, None], r, subtype='FLOAT')
