# Bethlehem, Christmas night

One continuous FPV-drone flight, 62 s, 1080×1920, 60 fps, no voice-over, no end credits, loops. Everything is computer graphics (three.js, headless Chromium): it is not drone footage.

Route: night sky and a big moon (Santa crosses it) → town → Star Street → the tree in Manger Square → Door of Humility → nave → iconostasis → side altar → stairs → grotto and the 14-point silver star → back up over the roofs (Santa passes) → first frame.

| Step | Command |
|---|---|
| geometry, lights, layout | `node tools/geo.mjs data` |
| light bake (per vertex, 3 bounces) | `g++ -O3 -march=native -ffast-math -fopenmp tools/bake.cpp -o bake && ./bake data/scene.bin data/baked.bin 3 256` |
| stone, wood, mosaic, fabric textures | `python tools/textures.py data` |
| test frames | `node tools/shot.js outdir 0.5 1.6 16 47` |
| all frames | `tools/render_all.sh segdir 3` |
| sound | `node tools/flight.mjs data/layout.json data/flight.json && python tools/score.py outdir data/flight.json` |

`data/` is generated and not committed. Fonts (Kanit), the renderer helpers, the lunar map and the instruments come from `../the-last-moon`.

## What is real and what is not

- Plan and sizes of the church follow published figures (Wikipedia: Church of the Nativity): four rows of eleven columns about 5.5 m high, a door about 1.2 m high, a grotto of about 12.3 × 3.5 m, a silver star with fourteen points. Photographs on Wikimedia Commons were only looked at for reference; none is used in the film.
- Town, facades, altar panels, mosaics and the tree are approximations. Snow, the size of the moon, the bright star and Santa are artistic choices.
- Music is synthesised here from public-domain melodies: Shchedryk (1916), Silent Night (1818), Joy to the World (1839), Jingle Bells (1857).
