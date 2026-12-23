# Coastal cutthroat trout (PNW), and the way to build the next fish

`Trout-v04`, built fresh by Claude Code at Cole's request (2026-12-22) from five Gemini (Nano Banana) references. Cole approved the look and movement on 2026-12-22. The game draws it through `js/render3d/animals/cutthroat.js` (`troutSculpt` in `js/data/animals-pnw.js`) and the generated `cutthroat-data.js`. Every other fish keeps the shared `fish()` model.

The packet is `tools/release-output/wildlife/pnw/cutthroat` in the main checkout (not in git): references (side, quarter, front, rear, top), packed masters, PLYs, boards. Needs only Blender.

- `./all.sh PACKET Trout-vNN` builds a new master, its PLY, the three game levels (700 / 1,500 / 4,500 triangles) and `Board.png`. About 10 seconds. Never reuse a revision name. `./look.sh PACKET quick 3` is a coarse build and board only.
- `./shots.sh PACKET TAG [key]` draws the game model from every side into `Look.jpg`. `node board.mjs PACKET TAG` makes Comparison, FaceReview and Levels.
- `node motion.mjs PACKET [key]` films old and new holding, swimming and turning in clear water (`Motion.mp4`, about 20 seconds). `motion.html` drives them with its own copy of the tail beat and turn bend from `actors-swim.js`.
- `node live.mjs PACKET [key] [old]` puts sixteen on the live map: swimming, turning, holding, caught by an eagle, Watch, and drawn steps frame by frame. `old` takes the same pictures of the shared fish.

`form.py` holds everything traced from the side view (body sections, fin outlines, face lines, triangle caps); `build.py` the sculpt; `face.py` its face; `coat.py` the soft colours; `reduce.py` the levels. Units are side.png pixels: x toward the nose, h up, y to the side.

## Rules

- The gill, mouth and eye positions are written twice: `form.py` (sculpt) and `cutthroat.js` (drawn per pixel). Change both together.
- Spots are drawn per pixel, one to a cell at most. Whether a cell has a spot goes by the cell's middle, or spots get cut in half where the density changes.
- Fins are plates 11 pixels thick while the skin is remeshed, then thinned. Each face keeps its own vertices at the edge (`reduce.py`), or the rim goes dark and saw-toothed.
- The body wave only shifts the skin sideways, so `FISH_FINS` turns the light with it. It also folds the paired fins back with speed and sculls them at rest.
- `mo.bend` curves the fish into its turns. The same slot carries 0.6 for a fish in an eagle's feet, so a caught one hangs slightly curved.
- Fish only show through the game's water when selected, followed or watched. Judge the model on the review page, and select the fish for live pictures.

## For another fish

Make `tools/<key>-studio` with its own `form.py`, `face.py` and `coat.py` (the coho's is the example) and run these scripts with `FISH=<key>`. Keep the old fish's length, nose and midline through `K`, `OX` and `OH`. In the game, build it with `sculptedFish` and `FISH_FINS` from `cutthroat.js`, give it its own coat module, and return its motion fields from its builder as `coho()` does (the material calls `<troutSkin>Coat` from `troutCoat`). Check how tall it stands against the river's water (the coho README).
