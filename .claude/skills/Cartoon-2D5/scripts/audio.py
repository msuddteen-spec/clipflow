"""Build the 10 s soundtrack: Thai TTS lines placed at the reference's voice timings + synthesized SFX/ambience."""
import asyncio, subprocess, wave, pathlib
import numpy as np
import edge_tts

SR = 48000
here = pathlib.Path(__file__).parent
tmp = here / "audio_tmp"; tmp.mkdir(exist_ok=True)

# (start, end) measured from the reference vocal stem (silencedetect), text read off its subtitles
LINES = [
    (0.18, 1.58, "โรงแรมผมเปิดคืนแรก"),
    (1.97, 4.31, "แขกคนแรกจ่ายค่าห้องด้วยแบงก์สิบสีน้ำตาล"),
    (4.76, 5.70, "เปียกโชกทุกใบ"),
    (6.13, 7.08, "กลิ่นโคลนแม่น้ำ"),
    (7.71, 9.42, "ส่วนกล้องวงจรปิดหน้าเคาน์เตอร์"),
    (9.63, 10.94, "ถ่ายได้แค่ผมยืนยิ้ม"),
    (11.15, 13.13, "คุยกับอากาศอยู่คนเดียวยี่สิบนาที"),
    (13.49, 14.55, "แล้วก็เอาไดร์เป่าผม"),
    (14.62, 15.76, "เป่าแบงก์ที่ไม่มีใครวาง"),
    (16.46, 17.19, "ผมชื่อภานุ"),
    (17.59, 18.95, "ยืนหน้าเคาน์เตอร์โรงแรมห้าดาว"),
    (19.0, 20.78, "กลางกรุงเทพมหานครมาหกปี"),  # runs past 20 s in the reference too; cut at the end
]
DUR = 20

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def trim(x, thr=0.01):
    idx = np.where(np.abs(x) > thr)[0]
    return x[idx[0]:idx[-1] + 1] if len(idx) else x

async def tts():
    for i, (_, _, text) in enumerate(LINES):
        await edge_tts.Communicate(text, "th-TH-NiwatNeural", rate="+8%").save(str(tmp / f"l{i}.mp3"))

def fit(x, dur):
    """time-stretch (pitch kept) so the line fills its slot, like the reference pacing"""
    have = len(x) / SR
    r = have / dur
    if 0.92 < r < 1.08: return x
    src = tmp / "s.wav"; dst = tmp / "d.wav"
    write(src, x)
    tempo = min(max(r, 0.6), 1.8)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", f"atempo={tempo:.4f}", str(dst)], check=True)
    return load(dst)

def write(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())

asyncio.run(tts())
N = SR * DUR
t = np.arange(N) / SR
rng = np.random.default_rng(7)
vo = np.zeros(N, np.float32)
for i, (a, b, _) in enumerate(LINES):
    x = trim(load(tmp / f"l{i}.mp3"))
    x = fit(x, b - a)
    s = int(a * SR); x = x[:N - s]
    vo[s:s + len(x)] += x
vo *= 0.9 / (np.abs(vo).max() + 1e-9)
vo[-int(0.12 * SR):] *= np.linspace(1, 0, int(0.12 * SR))

def env(a, b, fade=0.15):
    e = np.clip((t - a) / fade, 0, 1) * np.clip((b - t) / fade, 0, 1)
    return e

def lowpass(x, k):  # one-pole
    y = np.empty_like(x); acc = 0.0; a = k
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y

noise = rng.standard_normal(N).astype(np.float32)
brown = lowpass(noise, 0.02) * 6

# music bed: dark low drone (A1 + E2 + slow-beating detuned fifth), very quiet like the reference (-32 dB mean)
drone = (np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 82.4 * t) + 0.4 * np.sin(2 * np.pi * 110.6 * t)) \
        * (0.7 + 0.3 * np.sin(2 * np.pi * 0.25 * t))
music = 0.045 * drone * np.clip(t / 0.8, 0, 1)

sfx = np.zeros(N, np.float32)
# S1 exterior: night air + neon buzz (100 Hz mains hum with harmonics), flicker clicks matching the visual dropouts
buzz = sum(np.sin(2 * np.pi * 100 * k * t) / k for k in range(1, 7))
sfx += (0.05 * brown + 0.025 * buzz) * env(0, 1.767, 0.05)
for f in (5, 19, 33):
    s = int(f / 30 * SR); sfx[s:s + 600] += 0.25 * rng.standard_normal(600) * np.linspace(1, 0, 600)
# S2 lobby: room tone + clock tick
sfx += 0.04 * brown * env(1.767, 4.567, 0.03)
for k in np.arange(2.0, 4.567, 1.0):
    s = int(k * SR); sfx[s:s + 400] += 0.18 * rng.standard_normal(400) * np.linspace(1, 0, 400)
# S3 close-up: water drips (pitched-down sine chirps) on the drop cycle, wet ambience
def drip(at, f0=1400, amp=0.35):
    n = int(0.09 * SR); tt = np.arange(n) / SR
    sig = np.sin(2 * np.pi * (f0 * tt + 6000 * tt ** 2)) * np.exp(-tt * 45)
    s = int(at * SR); sfx[s:s + n] += amp * sig[:max(0, min(n, N - s))]
for i, at in enumerate([4.85, 5.25, 5.8, 6.15, 6.5, 6.95, 7.3]):
    drip(at, 1100 + 180 * (i % 3))
sfx += 0.035 * brown * env(4.567, 7.5, 0.03)
# S4 CCTV: 60 Hz electrical hum + fan whoosh modulated by blade passes + tape-ish hiss
fan = lowpass(noise, 0.08) * (0.6 + 0.4 * np.sin(2 * np.pi * 6.8 * t))
hum = np.sin(2 * np.pi * 60 * t) + 0.5 * np.sin(2 * np.pi * 120 * t)
sfx += (0.22 * fan + 0.03 * hum + 0.015 * noise) * env(7.5, 13.3, 0.02)
s = int(7.5 * SR); sfx[s:s + 900] += 0.3 * np.sin(2 * np.pi * 2000 * t[:900]) * np.linspace(1, 0, 900)  # REC beep

# S5 lobby: hair dryer whir (motor tone + airy noise), on/off with the shot
dry = (0.5 * np.sin(2 * np.pi * 180 * t) + 0.25 * np.sin(2 * np.pi * 360 * t)) * (0.85 + 0.15 * np.sin(2 * np.pi * 9 * t)) + 1.2 * lowpass(noise, 0.35)
sfx += 0.13 * dry * env(13.35, 16.25, 0.12) + 0.035 * brown * env(13.3, 16.3, 0.03)
# S6 five-star lobby: soft bright room tone + a gentle chime when the label pops
sfx += 0.03 * lowpass(noise, 0.05) * 5 * env(16.3, DUR + 1, 0.05)
for f0, a in ((1318.5, 0.16), (1975.5, 0.1)):
    tt = np.clip(t - 18.75, 0, None); sfx += a * np.sin(2 * np.pi * f0 * tt) * np.exp(-tt * 5) * (t >= 18.75)
mix = vo + 0.8 * sfx + music
mix[:int(0.5 * SR)] *= np.linspace(0, 1, int(0.5 * SR))
mix *= 0.89 / np.abs(mix).max()
write(here / "audio_mix.wav", mix)
print("audio_mix.wav written")
