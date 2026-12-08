---
name: Cartoon-2D5
description: Remake (or make new) shot-for-shot 2D cartoon shorts in the "bean-head hero in a painted ink-outline world" style — white round-head character with a shaggy bowl cut, hand-inked props, painted sepia/teal scenes in one-point perspective, a black-and-white CCTV shot with REC/timecode HUD, Thai subtitles in Kanit, Thai voice-over. Everything is drawn in code (SVG/HTML scene with a render(t) function), rendered frame by frame with Playwright and encoded with ffmpeg, then colour-matched to a reference. Use this whenever the user wants to copy/match/remake a reference cartoon video like this ("ทำให้เหมือนต้นฉบับ", "refine ยังไม่เหมือน", "ทำต่อจนถึง 20 วินาที", left-ref/right-mine comparisons), extend such a remake, fix props in it (banknotes, shrine, sofa, plants, chandelier, marble, Thai carvings), or says Cartoon-2D5 / 2D5 — even if they don't name the skill.
---

# Cartoon-2D5

A code-drawn 2D cartoon pipeline proven on a Thai hotel-story remake (Panu, Dec 2026).
The whole film is one HTML file holding an SVG scene; `render(t)` poses it for time `t`.
Python drives headless Chrome to screenshot every frame; ffmpeg muxes frames + audio.

Reply to the user in their language (this user writes Thai). No paid generation (AI image/video, paid TTS) without the user's explicit OK.

## Files in this skill

| Path | What it is |
|---|---|
| `assets/scene_template.html` | The finished 20 s scene (6 shots). Start every project from a copy of it — its defs, filters, generators and props are the style. Structure: `references/scene_anatomy.md` |
| `assets/fonts/Kanit-*.ttf` | Kanit 400/500/700 (OFL). Copy to `<project>/fonts/`. All on-screen text uses Kanit |
| `scripts/render.py` | `python render.py <out_dir> [t1 t2 …]` — no times = 300 frames @30 fps; pass 600 explicit times for 20 s. Preloads Kanit before rendering |
| `scripts/grade.py` | Per-shot colour match to the reference (mean/std transfer per channel), writes the `GRADE` line in scene.html. Edit `TIMES` (one sample time per `grN` filter) and the reference file name. Run 2–3× until converged |
| `scripts/marble.py` | Numpy procedural marble textures (counter front/top + perspective floor with baked reflections) → `tex/*.png` |
| `scripts/audio.py` | Edge TTS (th-TH-NiwatNeural) lines placed at measured times + numpy SFX/ambience/drone → `audio_mix.wav` |
| `scripts/stylize_photo.py` | Restyles a free photo to sit in the painting: softens it, pulls its colour to the scene palette, optional posterize, ink edges and an outline around cut-outs, keeps alpha. Flags are in the file header |
| `scripts/crops.sh` | Renders compare frames and builds ref\|mine crops of each prop. Paths inside are project-specific — edit them |

Put scripts, `scene.html`, `fonts/`, `tex/` and `ref/` together in one project folder: the scripts find `scene.html` next to themselves. Playwright needs a Python venv with `playwright` + numpy and a Chromium (render.py falls back to Playwright's bundled one).

## Workflow

1. **Break down the reference first.** Use the `rea-video` skill if not done. Then for the span you are remaking:
   - contact sheet: `ffmpeg -ss A -t D -i ref.mp4 -vf "fps=2,scale=320:-1,tile=4x6" sheet.jpg`
   - subtitle timing: tile only the subtitle band at 4 fps (`crop=1280:80:0:620`) and read where text changes
   - voice timing: `silencedetect=n=-35dB:d=0.18` on the reference vocal stem (`stems/vocals.wav`). ASR on these videos is garbage — read subtitles off frames instead
   - full-res frames at a few times per shot for prop study
2. **Build / extend shots** in scene.html (see anatomy). One `<g id="scN">` per shot, wrapped in `<g filter="url(#grN)">`; reuse a shot's group when the framing matches (shot 5 reuses shot 2 with a dryer overlay). Add SUBS lines and the time ranges in `render()`.
3. **Audit loop — compare, don't guess.** Every round: render the compare times, crop the same region from ref and mine side by side (`ffmpeg … hstack`), look, fix the worst difference, repeat. Zoomed crops catch what full frames hide. The user judges from left-ref/right-mine screenshots, so do the same before they have to.
4. **Grade** with grade.py, then **render all frames in the background** (600 frames ≈ several minutes) and encode:
   - `ffmpeg -framerate 30 -i frames/f_%04d.png -i audio_mix.wav -t 20 -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -b:a 192k remake.mp4`
   - side-by-side: `[0:v]scale=1280:720,setsar=1,fps=30[a];[1:v]setsar=1[b];[a][b]hstack`
   - check durations with ffprobe; send a 2-frame sheet of the new shots
5. Back up scene.html before each big pass (`scene_vN_backup.html`) and say which backup exists.

## What the user cared about (carry these forward)

- **One-point perspective, not front view.** The reference camera sits at a centre vanishing point: side walls, window walls and floor seams converge on it. Furniture left of the VP shows its right side face; back parts scale toward the VP (`translate(VP) scale(0.93) translate(-VP)`), seat tops are visible from a high camera. Flat skew looks fake — the user rejected it.
- **Thai-correct props.** Banknote layout = Thai 1000-baht note (Garuda + รัฐบาลไทย + big Thai numerals left, portrait with glasses right, flowers bottom-left), muddy brown, top note bent like an open book. Shrine = Thai style: gold lai-thai skirt with red inlay, bronze seated Buddha, red candle lamps, marigold vases, incense, jasmine garlands. Carved wall panels = phudtan rosettes + kranok leaves + scrolling vines (generator in the template). When the user sends a photo, match that object's shape, material and proportions.
- **Grounded objects.** Pots need a visible rim ring + soil from a high camera, a rounded base and a contact shadow; don't let one prop hide another (move it).
- **Realism comes from shading, not outlines.** The reference backgrounds are most likely AI-generated paintings; flat fills + uniform-width lines read as "cracks", not marble. Get closer for free with: procedural textures rendered in numpy and placed as `<image>` (marble.py: warped-sine veins that thicken, fork-like wander and fade; floor in true perspective with baked reflections), gradients, highlights, soft glow (`soft8`), sparkles, translucency. Offer AI-generated backgrounds only as a paid option and wait for consent.
- **When a drawn prop or surface still doesn't look real, use a free real photo** (the user's standing instruction) — see "Free photos" below.
- **Kanit everywhere** (subtitles, HUD, signs, label pop-ups, banknote text).
- When you list remaining differences, fix them in the same turn if you can — the user asked "you know the differences, why haven't you fixed them?"

## Free photos (when code-drawn doesn't look real)

Sources the user approved: Wikimedia Commons (commons.wikimedia.org), Pexels (pexels.com), Magnific. Search them in the browser (or the Commons API: `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=<terms>&format=json`).

1. **Pick by licence, not just looks.** Commons: read each file's licence. Public domain, CC0, CC BY and CC BY-SA are usable (BY/BY-SA need credit; BY-SA means the edited image carries the same licence). Skip NC (non-commercial) and ND (no derivatives — we always restyle). Pexels: the Pexels licence allows free use and editing, no credit required. Magnific/Freepik: free files usually require attribution and some are premium-only — check the page. Never take watermarked or stock-preview images (e.g. the "JTHA-2"/"IPS" pattern the user once sent as a look reference).
2. **Ask before downloading.** Tell the user the filename, source page and size, wait for a yes, then save into `<project>/photos/` and add a line to `photos/CREDITS.txt` (title, author, licence, URL).
3. **Use photos where realism matters most**: surfaces and materials (marble, wood grain, carved Thai panels, terrazzo, fabric) and glittery/complex objects (chandeliers, crystal, flowers). Keep characters and simple props hand-drawn so the cartoon style holds.
4. **Make the photo belong to the painting.** Run `scripts/stylize_photo.py` (grade toward the scene palette, soften detail, optional posterize and ink outline from the alpha or edges). Then place it as an `<image>` inside the shot's `paint`/`paintLite` group so it gets the same wobble, mottle and grade. For planes in perspective, place it with a `matrix()` (see `onWall()`), or pre-warp it in Python like marble.py's floor. Cut-out objects need a transparent PNG; use one from the source if offered, otherwise mask it yourself.
5. Compare against the reference the same way as any other prop, and list the credits in your report.

## Pitfalls already hit

- Large light areas under the `paint` filter go cloudy — use `paintLite` for bright/CCTV/marble scenes.
- New random props shift the shared seeded `rnd()` sequence and reshuffle every later generator; give added props their own hash RNG (see the fig and CCTV floor blocks).
- JS: `(c ? a : b) += x` is a syntax error; `const` used before definition is a TDZ error. If `render is not defined`, extract the `<script>` and run `node --check` on it.
- Shared `<use>`d defs (hero `#mouth`, `#eyes`, `#cash`) change in every shot at once — reset them per shot in `render()`.
- `grade.py` composes with the existing grade; a new shot needs its own `grN` filter and GRADE entry, and shots that reuse a group must not get a second sample.
- Windows Git Bash: write paths inside Python code as relative or `C:/…`, never `/c/…`.
- Audio is never verified by ear unless you use the `earshot` skill — say so in the report.
