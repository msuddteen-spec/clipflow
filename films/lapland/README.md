# Lapland, Santa Claus Village under the northern lights

EP.3 of the series "ระหว่างกลับบ้าน". 60 s, 1080×1920, 24 fps, eight cinema shots (crane, top shot, long-lens orbit, low dolly, tracking shot), no voice-over, no end credits, loops. Everything is computer graphics: it is not camera footage.

The pictures come from a small CPU ray tracer written for this film (`src/`): thin-lens depth of field, 180° shutter, baked lamp light with two bounces, sky light from the moving aurora, haze, lamps and snowflakes drawn through the lens, then Intel Open Image Denoise, bloom, a filmic curve and grain. It needs Embree 4 and Open Image Denoise 2 (conda-forge: `embree`, `openimagedenoise`, `tbb-devel`).

| Step | Command |
|---|---|
| open data | put `dem.npy`, roads, buildings and the plaza outline in `data/` (see the head of `tools/world.py`) |
| trees, ground and forest, village, actors | `python tools/trees.py data; python tools/world.py data; python tools/village.py data; python tools/actors.py data` |
| fell the trees that would stand in the lens, then bake the light | `python tools/shots.py data --clear; bake data` |
| camera, actors and light for every frame | `python tools/shots.py data` (stills: `python tools/shots.py data out.bin 25.2 38.5`) |
| captions (Kanit) | `node tools/caps.js caps.bin` |
| frames | `film data data/frames.bin 0 1440 1080 1920 8 caps.bin` writes raw rgb24 to stdout |
| sound | `python tools/score.py outdir`, then `python tools/ride.py mix.wav out.wav` (quiet suite up, finale down) |
| cover | `node tools/cover.js plate.png cover.png` |

Build: `g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -std=c++17 src/film.cpp -lembree4 -ltbb -lOpenImageDenoise -o film` (and `src/bake.cpp` without OpenImageDenoise). `data/` is generated and not committed. Kanit comes from `../the-last-moon/web/fonts`, the instruments from `../the-last-moon` and `../bethlehem`.

## What is real and what is not

- Terrain, roads and building footprints are open data: elevation from AWS Terrain Tiles, map data from Overture Maps and © OpenStreetMap contributors.
- The marked Arctic Circle line in the village stands at 66°32′35″ N (rovaniemi.com). Santa Claus Office opened in 1985.
- Building heights, facades, lights, trees, the glass suites' interiors and the people are approximations. The aurora is artistic, and so are Santa and his reindeer. The sleigh trail is on a real ridge north of the village, but the trail itself is invented.
- Music is synthesised here from a public-domain melody: In the Bleak Midwinter (Gustav Holst, 1906).
