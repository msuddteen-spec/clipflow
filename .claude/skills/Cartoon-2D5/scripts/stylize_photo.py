"""Make a real photo sit inside the painted cartoon: soften, pull colours toward the scene palette, optional posterize,
optional ink lines (edges + outline around a transparent cut-out). Keeps alpha.

python stylize_photo.py in.jpg out.png [--tint #b8a487] [--sat 0.45] [--blur 1.2] [--poster 0] [--ink 0.35] [--outline 3] [--width 0]
  --tint    scene colour the photo's mean is pulled toward (pick from a reference frame)
  --sat     saturation kept (0 = grey, 1 = original)
  --blur    gaussian sigma in px, removes photo micro-detail
  --poster  colour levels per channel (0 = off; 6-10 gives a painted look)
  --ink     strength of dark ink lines on strong edges (0 = off)
  --outline px of dark outline around the alpha edge of a cut-out (0 = off)
  --width   resize to this width first (0 = keep)
"""
import argparse, json, subprocess
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("dst")
ap.add_argument("--tint", default="#b8a487"); ap.add_argument("--sat", type=float, default=0.45)
ap.add_argument("--blur", type=float, default=1.2); ap.add_argument("--poster", type=int, default=0)
ap.add_argument("--ink", type=float, default=0.35); ap.add_argument("--outline", type=int, default=0)
ap.add_argument("--width", type=int, default=0)
a = ap.parse_args()

vf = (f"scale={a.width}:-2," if a.width else "") + (f"gblur=sigma={a.blur}," if a.blur > 0 else "") + "format=rgba"
info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                                  "-of", "json", a.src], capture_output=True, check=True).stdout)["streams"][0]
w, h = info["width"], info["height"]
if a.width: h = round(h * a.width / w / 2) * 2; w = a.width
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.src, "-vf", vf, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                     capture_output=True, check=True).stdout
img = np.frombuffer(raw, np.uint8).reshape(h, w, 4).astype(np.float64) / 255
rgb, alpha = img[..., :3], img[..., 3]

lum = rgb @ np.array([0.299, 0.587, 0.114])
rgb = lum[..., None] + (rgb - lum[..., None]) * a.sat                       # desaturate
tint = np.array([int(a.tint[i:i + 2], 16) for i in (1, 3, 5)]) / 255
m = alpha > 0.5
mean = rgb[m].mean(0) if m.any() else rgb.reshape(-1, 3).mean(0)
rgb = np.clip(rgb * (tint / np.maximum(mean, 1e-3)) ** 0.7, 0, 1)              # pull the average toward the scene colour
if a.poster > 1: rgb = np.round(rgb * (a.poster - 1)) / (a.poster - 1)

ink = np.array([29, 26, 24]) / 255                                               # the scene's ink colour #1d1a18
if a.ink > 0:
    L = rgb @ np.array([0.299, 0.587, 0.114])
    gx = np.zeros_like(L); gy = np.zeros_like(L)
    gx[:, 1:-1] = L[:, 2:] - L[:, :-2]; gy[1:-1] = L[2:] - L[:-2]
    e = np.hypot(gx, gy)
    e = np.clip((e - np.percentile(e, 90)) / (np.percentile(e, 99.5) - np.percentile(e, 90) + 1e-6), 0, 1) * a.ink
    rgb = rgb * (1 - e[..., None]) + ink * e[..., None]
if a.outline > 0:                                                                # dark rim around a cut-out
    grown = alpha.copy()
    for _ in range(a.outline):
        g = grown.copy()
        g[1:] = np.maximum(g[1:], grown[:-1]); g[:-1] = np.maximum(g[:-1], grown[1:])
        g[:, 1:] = np.maximum(g[:, 1:], grown[:, :-1]); g[:, :-1] = np.maximum(g[:, :-1], grown[:, 1:])
        grown = g
    rim = np.clip(grown - alpha, 0, 1)
    rgb = rgb * (1 - rim[..., None]) + ink * rim[..., None]
    alpha = np.maximum(alpha, grown)

out = np.dstack([rgb, alpha])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-i", "-", a.dst],
               input=(np.clip(out, 0, 1) * 255).astype(np.uint8).tobytes(), check=True)
assert subprocess.run(["ffprobe", "-v", "error", a.dst], capture_output=True).returncode == 0, "output not written"
print(f"{a.dst}: {w}x{h}")
