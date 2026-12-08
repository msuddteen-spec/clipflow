# scene_template.html anatomy

1280×720 SVG, 30 fps, 20 s. Shots: sc1 exterior 0–1.767 · sc2 lobby 1.767–4.567 · sc3 cash close-up 4.567–7.5 · sc4 CCTV 7.5–13.3 · sc2 again with hair dryer 13.3–16.3 · sc6 five-star lobby 16.3–20.

## defs (top of the SVG)
- `paint`: wobble (feTurbulence + feDisplacementMap) + low-frequency mottle multiplied in + Orton softening (blurred copy blended 0.28). The hand-painted look.
- `paintLite`: same with weak mottle. Use for bright scenes (CCTV, marble lobby).
- `streak`, `stain`, `speck`: grime overlays (fill black, low opacity).
- `grain`: per-frame film grain (`grainT` seed changes per frame).
- `gr1`–`gr5`: per-grade linear colour transfer; values come from the `GRADE` array that grade.py writes.
- `bw`: black and white with contrast, for CCTV.
- `soft`, `soft8`, `blurBg`, `glow`.
- Gradients: vig, shaft (light shafts), ao/aoUp (contact shadows), silver, wood, glass.
- Patterns: terrazzo, louver, quilt (diamond tufting), rattan.
- `#hero`: the bean-head hero, head centre at the origin, radius 50. Its `#eyes` and `#mouth` are animated from render(). Used through `<use>` at different scales (1.3 lobby, 1.15 CCTV, 0.66 five-star lobby).
- `#cash`: wet banknote stack (layers, white sticker outline, top note cut into lifted strips = crumple, drips).

## Shared art groups
`#lobbyArt` (= `#lobbyArtIn` + `#palmG`), `#lobbyFront` (counter and front props), `#lobbyLight` (sun shafts). Built once by IIFEs in lobby coordinates, reused by sc2, sc3 (blurred background) and sc4 (CCTV, `translate(255,171) scale(0.76)`; it uses `#lobbyArtIn` without the palm and adds `#cctvFloor`, `#cctvFront` = sofa + fig).
Vanishing point in lobby coordinates: (560, 200). The window wall and floor seams converge there.

## Script
- `rnd`/`R`: seeded mulberry32. Every generator draws from it in a fixed order, so frames are identical. Added props use their own hash RNG so they don't shift the sequence.
- Helpers: `f1` (1-decimal), `clamp`, `ease`, `bush`, `foliage`, `drips`, `crack`, `crackB`, `palm`.
- IIFEs build each area: exterior, lobby, CCTV extensions, cash stack, dryer (shot 5), five-star lobby (shot 6: `carve()` Thai floral panels, `onWall()` affine panels on perspective side walls, marble `<image>`s from `tex/`, orchid, chandelier).
- `GRADE` + forEach → sets the gr filters at load.
- `SUBS`: [start, end, text].
- `render(t)`: picks the shot, toggles groups, camera push-ins (`camN` transforms), shot-specific animation (neon flicker, hero bob/blink, drips, fan, REC dot, timecode x200, talking mouth, dryer wind + cash flutter, label pop with overshoot), then the subtitle.

## Overlays (after the scenes)
`#grade` (multiply tint), grain, vignette, `#hud` (CCTV only), `#label6` (pop-up title card), `#sub` (Kanit 700, white with black outline), `#fade`.
