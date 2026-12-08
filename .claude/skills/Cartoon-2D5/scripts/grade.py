"""Match each shot's colour to the reference: per-channel mean/std transfer, written into scene.html's GRADE line.
Run with the playwright venv python; repeat 2x to converge (each pass composes with the current grade)."""
import json, pathlib, re, subprocess, sys
import numpy as np

here = pathlib.Path(__file__).parent
TIMES = [1.2, 3.0, 6.0, 9.0, 18.0]  # one sample per grade filter (shot 5 reuses shot 2's)
W, H = 1280, 720

def frame(src, t=None):
    cmd = ["ffmpeg", "-v", "error"] + (["-ss", str(t)] if t is not None else []) + ["-i", str(src), "-frames:v", "1",
           "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    x = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.uint8).reshape(H, W, 3)
    return x[60:620].reshape(-1, 3).astype(np.float64) / 255  # skip subtitle band and HUD rows

html = (here / "scene.html").read_text(encoding="utf-8")
m = re.search(r"const GRADE = (\[.*?\]);\n", html)
grade = json.loads(m.group(1))
subprocess.run([sys.executable, str(here / "render.py"), str(here / "grade_tmp")] + [str(t) for t in TIMES], check=True)
for i, t in enumerate(TIMES):
    mine = frame(here / "grade_tmp" / f"f_{i:04d}.png")
    ref = frame(here / "ref" / "ref20.mp4", t)
    g = grade[i]
    for c in range(3):
        s = ref[:, c].std() / max(mine[:, c].std(), 1e-3)
        b = ref[:, c].mean() - s * mine[:, c].mean()
        g[c * 2], g[c * 2 + 1] = round(g[c * 2] * s, 4), round(g[c * 2 + 1] * s + b, 4)
    print(f"shot {i + 1}: mine mean {np.round(mine.mean(0), 3)} ref {np.round(ref.mean(0), 3)} -> {g}")
html = html.replace(m.group(0), f"const GRADE = {json.dumps(grade)};\n")
(here / "scene.html").write_text(html, encoding="utf-8")
