"""Make white-marble textures for the five-star lobby (shot 6): counter front, counter top, and the floor in perspective.
Marble = warped sine veins (fractal value noise pushes the sine around, so veins wander, fork-like, thicken and fade)."""
import pathlib, subprocess
import numpy as np

here = pathlib.Path(__file__).parent
out = here / "tex"; out.mkdir(exist_ok=True)
rng = np.random.default_rng(11)
PERM = rng.permutation(4096)
VAL = rng.random(4096)

def vnoise(x, y):
    """smooth value noise on an integer lattice"""
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    h = lambda i, j: VAL[PERM[(PERM[i & 4095] + j) & 4095]]
    a, b, c, d = h(xi, yi), h(xi + 1, yi), h(xi, yi + 1), h(xi + 1, yi + 1)
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy

def fbm(x, y, oct=6):
    s, amp, f = 0, 0.5, 1
    for o in range(oct):
        s = s + amp * vnoise(x * f + o * 17.3, y * f - o * 9.1); amp *= 0.5; f *= 2.03
    return s

def marble(u, v):
    """u, v in 'stone units'; returns 0..1 brightness"""
    w = fbm(u * 0.9, v * 0.9)
    t1 = u * 0.55 + v * 0.95 + 3.2 * w + 0.7 * fbm(u * 2.4 + 5, v * 2.4)
    d1 = np.abs(np.sin(np.pi * t1))
    t2 = u * -0.8 + v * 0.4 + 4.0 * fbm(u * 1.3 + 40, v * 1.3 - 7)
    d2 = np.abs(np.sin(np.pi * t2 * 0.7))
    fade = np.clip(fbm(u * 0.5 + 90, v * 0.5) * 2.2 - 0.55, 0, 1)        # veins come and go
    thin = np.exp(-d1 / 0.06) * (0.35 + 0.65 * fade) + 0.55 * np.exp(-d2 / 0.02) * fade
    wash = 0.5 * np.exp(-d1 / 0.3) * fade
    mottle = fbm(u * 6, v * 6, 4) - 0.5
    return np.clip(0.93 - 0.42 * thin - 0.09 * wash + 0.05 * mottle, 0, 1)

def tint(b):
    """grey veins on warm white, as RGB uint8"""
    rgb = np.stack([b * 238 + 4, b * 234 + 4, b * 226 + 6], -1)
    return np.clip(rgb, 0, 255).astype(np.uint8)

def save(img, name):
    h, w, _ = img.shape
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-i", "-",
                    str(out / name)], input=img.tobytes(), check=True)

S = 2  # supersample: textures are drawn at 2x and shown at 1x
# counter front 576x98 and top 592x16 (same slab, so the top continues the front's veins)
y, x = np.mgrid[0:98 * S, 0:576 * S] / (S * 90.0)
save(tint(marble(x + 0.3, y + 2.0)), "counter.png")
y, x = np.mgrid[0:16 * S, 0:592 * S] / (S * 90.0)
save(tint(marble(x + 0.2, y * 4 + 0.8)), "top.png")

# floor: screen-space 1300 x 260 (y 472..732), true perspective toward the horizon at y=372, x=640
y, x = np.mgrid[0:260 * S, 0:1300 * S] / S
sy, sx = y + 472, x - 10
dz = np.maximum(sy - 372, 1)
v = 260 / dz * 3.2          # depth
u = (sx - 640) / dz * 3.2   # across
b = 0.93 - 0.5 * (0.93 - marble(u * 0.55, v * 0.55))  # softer, sparser-looking veins on the polished floor
# polished floor: highlights under the downlights and the chandelier, dark reflection under the counter
glow = np.zeros_like(b)
for lx, w in ((180, 26), (282, 18), (490, 18), (790, 18), (998, 18), (1100, 26), (640, 70)):
    glow += np.exp(-((sx - lx) / w) ** 2) * np.exp(-((sy - 470) / 160)) * (0.12 if lx != 640 else 0.18)
refl = np.exp(-(((sx - 640) / 300) ** 8)) * np.exp(-((sy - 496) / 40) ** 2) * 0.28
b = np.clip(b + glow - refl, 0, 1)
save(tint(b), "floor.png")
print("textures ->", out)
