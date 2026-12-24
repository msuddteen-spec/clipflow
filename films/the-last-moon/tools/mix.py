"""Place the narration, duck the score under it, master to -14 LUFS. No time-stretching: phrases are cut only at their own pauses.
usage: mix.py voicedir scoredir place.json outdir
place.json: {"1": [[from, to, at], ...], ...}  seconds inside sceneN.wav -> film time"""
import sys, json, subprocess as sp, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from scipy.ndimage import gaussian_filter1d
vd, sd, pl, od = sys.argv[1:5]; SR, T = 48000, 114; N = SR * T
CH = 'highpass=f=80,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=2'
def ff(src, dst, af): sp.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', af, '-ar', '48000', dst], check=True)
def loud(p):
    e = sp.run(['ffmpeg', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]; g = lambda k: float(e.split(k)[1].split()[0]); return g('I:'), g('Peak:'), g('LRA:')
dry = np.zeros(N, np.float32); act = np.zeros(N, np.float32)
for k, ps in json.load(open(pl)).items():
    x, sr = sf.read(f'{vd}/scene{k}.wav', dtype='float32'); x = resample_poly(x, 2, 1); lv = np.sqrt((x[np.abs(x) > .01] ** 2).mean()); x = x * (.09 / lv)
    for a, b, at in ps:
        y = x[int(a * SR):int(b * SR)].copy(); n = int(.012 * SR); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n); i = int(at * SR); assert not act[i:i + len(y)].any(), (k, a, 'overlap'); dry[i:i + len(y)] += y; act[i:i + len(y)] = 1
sf.write(f'{od}/voice_dry.wav', dry, SR, subtype='FLOAT'); ff(f'{od}/voice_dry.wav', f'{od}/voice_fx.wav', CH); v, _ = sf.read(f'{od}/voice_fx.wav', dtype='float32')
rms = lambda x, m: 20 * np.log10(np.sqrt((x[m] ** 2).mean()) + 1e-9); on = act > 0; loudv = on & (np.abs(gaussian_filter1d(np.abs(v), 1200)) > .01)
mu, _ = sf.read(f'{sd}/music.wav', dtype='float32'); fx, _ = sf.read(f'{sd}/fx.wav', dtype='float32')
# a short hall on the voice, from the same space as the score, very low
rng = np.random.default_rng(4); L = int(1.8 * SR); t = np.arange(L) / SR; from scipy.signal import fftconvolve, butter, sosfilt
ir = rng.normal(0, 1, (L, 2)) * np.exp(-t / .32)[:, None] * np.clip((t - .022) / .02, 0, 1)[:, None]; ir = sosfilt(butter(2, [300, 4200], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
vs = np.stack([v + .085 * fftconvolve(v, ir[:, c])[:N] for c in range(2)], 1)
def ramp(m, pre, post): # 1 while the voice speaks, easing in before it and out after it
    h = SR // 100; e = m[::h].astype(float); o = e.copy(); 
    for i in range(1, len(o)): o[i] = max(e[i], o[i - 1] - .01 / post)
    for i in range(len(o) - 2, -1, -1): o[i] = max(o[i], o[i + 1] - .01 / pre)
    o = o * o * (3 - 2 * o); return np.interp(np.arange(N), np.arange(len(o)) * h, o)
env, envf = ramp(on, .55, 1.4), ramp(on, .26, .7); out = {}
V = rms(v, loudv)
def level(b, tgt):  # local 1.2 s level of the bed, so that the duck lands on the same distance everywhere
    p = gaussian_filter1d((b ** 2).mean(1)[::480].astype(float), 60); return np.interp(np.arange(N), np.arange(len(p)) * 480, 10 * np.log10(p + 1e-9)) 
def duck(b, under, env): l = level(b, 0); need = np.minimum(0, (V - under) - l); return b * (10 ** (need * env / 20))[:, None]
mu *= 10 ** ((-23.0) / 20) / np.sqrt((mu ** 2).mean()); fx *= .55
M, F = duck(mu, 18.5, env), duck(fx, 18., envf)
mix = vs * 1.0 + M + F
for _ in range(3): pass
sf.write(f'{od}/pre.wav', mix.astype(np.float32), SR, subtype='FLOAT'); g = -14 - loud(f'{od}/pre.wav')[0]
for _ in range(5):
    ff(f'{od}/pre.wav', f'{od}/mix.wav', f'volume={g}dB,aresample=192000,alimiter=limit={10 ** (-1.9 / 20):.4f}:attack=4:release=90:level=disabled,aresample=48000'); I, tp, lra = loud(f'{od}/mix.wav')
    if abs(I + 14) < .15: break
    g += -14 - I
print(json.dumps(dict(LUFS=I, TP=tp, LRA=lra, gain=round(g, 2), voice_rms=round(float(V), 1), music_under_voice=round(float(rms(M, on) - V), 1), fx_under_voice=round(float(rms(F, on) - V), 1), music_free=round(float(rms(M, env < .05) - V), 1))))
