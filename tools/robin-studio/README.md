# American robin (PNW), and the method for sculpted birds

`Robin-v06`, built fresh by Claude Code at Cole's request (2026-12-22) from six Gemini references (side, quarter, front, rear, top, flight). Cole approved it on 2026-12-22. The game draws it through `js/render3d/animals/sculpted-bird.js` (shared by every sculpted bird), `robin.js` (its rig and coat) and the generated `robin-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. Other maps' birds keep their own models.

The packet is `tools/release-output/wildlife/pnw/robin` in the main checkout (not in git): references, packed masters, PLYs and review boards. Needs only Blender.

- `./all.sh PACKET Robin-vNN` builds a new master, its PLY, the three game levels (1,600 / 3,000 / 7,400 triangles) and `Board.png`, in about 10 seconds. Never reuse a revision name.
- `./look.sh PACKET quick` is a coarse build and board only.
- `node tools/robin-studio/views.mjs pnw:robin OUT.jpg rest|motion|flight|wingbeat|levels` is one sheet of in-game review pictures.
- `node tools/robin-studio/live.mjs pnw:robin PACKET` finds the bird standing, flying, landing and feeding on the live map and measures its drawn steps. `CLOSEUP_ROOT=<checkout>` runs it on another checkout's model.
- `node tools/robin-studio/film.mjs pnw:robin OUTDIR [seconds] [takes]` films birds on the live map, following one at a time; `frames.mjs CLIP OUT.jpg` is a contact sheet to check a clip by.
- `node tools/robin-studio/board.mjs pnw:robin PACKET` draws the review boards (needs `animal-shots` pictures tagged `original`, taken before the change, and live.mjs first).

## Files

`bird.py` shared helpers (lofts, the body frame, two-pose feather sheets). `form.py` this bird's numbers. `build.py` the continuous sculpt and face. `coat.py` soft colours. `parts.py` feathers, tail and legs, made per level. `reduce.py` the levels and joints.
Units are side.png pixels: x forward, h up from row 668, y the bird's left.

## The next bird

Copy this folder, keep `bird.py` here and import it, and change `form.py`, the face in `build.py`, and `coat.py`. Add `<bird>.js` beside `robin.js` (rig and coat) and list it in `SCULPTED`. Add its triangle limits to `caps` in `tools/pnw-models-check.mjs`. A bird that glides, swims or wades may need more in `sculpted-bird.js`: ask its trait there, never its name.

## Rules

- The skin is one mesh. Feathers are separate closed sheets with two poses, folded (`position`) and spread (`aExt`). The spread pose is stored in the level, flying frame.
- Give every flight feather the same hand (`cross(ax, up)`), or some turn over as the wing folds and show black.
- The wing must grow out of the flank: near the body it lies on the skin (`seat` in parts.py) and takes none of the wingbeat, easing to all of it by the arm (`beat` in reduce.py). A stiff sheet above the back looked like a separate piece (Cole, 2026-12-22).
- The body tips level in flight and the head stays level with it (`rig.tilt`); a bird raising its wings on its feet stays upright.
- The hood's edge and the throat are written twice, in `coat.py` (the Blender board) and `robin.js` (per pixel in the game). Change both. The levels carry the colours beneath the edge (`BASE`).
- Eye, white arcs, throat streaks, bill line and feather edges are drawn per pixel, so all three levels share one face.
- `billAt` puts a carried twig in the bill as the body tips.
