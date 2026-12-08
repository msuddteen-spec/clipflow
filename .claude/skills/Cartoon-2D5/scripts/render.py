"""Render scene.html frame by frame: python render.py <out_dir> [t1 t2 ...]  (no times = full 10 s @ 30 fps)."""
import os, sys, pathlib
from playwright.sync_api import sync_playwright

CHROME = os.path.expanduser(r"~\AppData\Local\ms-playwright\chromium_headless_shell-1243\chrome-headless-shell-win64\chrome-headless-shell.exe")
here = pathlib.Path(__file__).parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
times = [float(x) for x in sys.argv[2:]] or [i / 30 for i in range(300)]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None)
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto((here / "scene.html").as_uri())
    pg.evaluate("Promise.all(['400 20px Kanit','500 20px Kanit','700 20px Kanit'].map(f => document.fonts.load(f, 'ก')))")
    for i, t in enumerate(times):
        pg.evaluate(f"render({t})")
        pg.screenshot(path=str(out / f"f_{i:04d}.png"))
    b.close()
print(len(times), "frames ->", out)
