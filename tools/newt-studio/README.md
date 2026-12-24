# Rough-skinned newt (PNW)

`Newt-v07`, sculpted fresh by Claude Code at Cole's request (2026-12-22) from five Gemini (Nano Banana) references. Approved by Cole on 2026-12-23. The game draws it through `js/render3d/animals/rough-newt.js` (`roughSculpt` in `js/data/animals-pnw.js`), the generated `rough-newt-data.js` and the frogs' `sculptedFrog` builder. The Weald's great crested newt shares the key `newt` but keeps the old `newt()` model.

The packet is `tools/release-output/wildlife/pnw/newt` in the main checkout (not in git): references, packed masters, PLYs, boards.

- `./all.sh PACKET Newt-vNN` builds master, PLY, the three levels (600 / 1,400 / 4,200) and `Board.png`. Never reuse a revision name. `./look.sh PACKET quick 4` is a quick look.
- `../cutthroat-studio/shots.sh PACKET vNN newt`, then in treefrog-studio `WALK=1 node motion.mjs PACKET newt` and `WALK=1 node live.mjs PACKET newt [old]`, then `node board.mjs PACKET vNN` here.

`form.py` is traced from side.png and top.png, `build.py` the sculpt and face, `coat.py` the soft browns, `reduce.py` the levels. Units are side.png pixels: x toward the nose, h up, y to the side.

## Rules

- Truer to life than the pictures: tail a quarter longer, body and head level and lower, trunk slimmer. Don't "correct" it back to side.png.
- `aExt` holds the leg's share of its swing (below 0 for a foreleg) and the foot's share of its own turn. A foot must be whole (1) up to its ankle or the toes shear.
- The legs move by sliding, not turning: a planted foot goes back exactly as fast as the body goes forward. `stride` is worked out from `REACH` and `STANCE`; change those, never `stride`.
- `mo.cadence` (`gait` in `actors-ground.js`) lets it take up to half as many steps again as the shared limit. Without it the feet slip by about half the way.
- The body bends about its shoulders and hips, which stay still, so the bend never drags a planted foot. The tail's bend starts at the slope the trunk leaves the hips with.
- Eye, nostril and lip positions are written in both `form.py` and `rough-newt.js`: change them together. A nostril off the skin disappears.
- The orange's edge, eye, lip and nostril are per pixel; only the browns and the legs' undersides are vertex colour. Map light turns brown orange: judge colour in `live.mjs` pictures.
