# ทัวร์รอบดวงจันทร์ (moon-tour)

70 s, 1080×1920, 60 fps, one unbroken shot: Earth at night → the Moon → once around it → Earthrise → home. The last frame meets the first, so it loops. No narration, no credits. Type: Kanit.

- `web/tour.js` flight plan, scene, labels. `frame(t)` is a pure function of time. Uses `core.js`, `bodies.js`, fonts and Earth textures of `../the-last-moon`.
- `tools/score.py` music and effects, circular over 70 s, mastered to −14 LUFS.
- `tools/render_all.sh segdir [workers]` offline render in 20 segments.
- `data/` (≈ 650 MB, not in git) is rebuilt in a work folder with: `grab.py sldem|rest|glob`, `viirs.py`, `albedo.py`, `bake_global.py k 12`, `bake_strip.py near|far k 16`, `pack.py global|near|far`, `pack_earth.py`; then link its `data` here.

## Sources
- Lunar heights: LRO LOLA + Kaguya merged DEM (512 px/deg) and LOLA LDEM 118 m. Albedo: Clementine UVVIS 750 nm. All from USGS Astrogeology.
- City lights: VIIRS day/night band, January 2024 composite (Light Every Night, AWS open data).
- Feature positions and sizes: IAU/USGS Gazetteer of Planetary Nomenclature.

## What is real and what is not
- Sizes, distances (mean 384,400 km), sun direction (sub-solar longitude 62° E), cast shadows, the phase of the Earth and radio loss behind the Moon are consistent with each other.
- It is not the lighting of a particular date, and the speed is not that of a real spacecraft. Star field, Milky Way, streaks and lens glare are artistic.
