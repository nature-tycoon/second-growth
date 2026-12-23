# Western pond turtle (PNW)

`Turtle-v04`, built fresh by Claude Code at Cole's request (2026-12-22) from five Gemini (Nano Banana) references. Cole approved the look on 2026-12-22. The game draws it through `js/render3d/animals/pond-turtle.js` (`pondSculpt` in `js/data/animals-pnw.js`) and the generated `pond-turtle-data.js`. Other maps' turtles keep their own models.

The packet is `tools/release-output/wildlife/pnw/turtle` in the main checkout (not in git): references (side, quarter, front, rear, top), packed masters, PLYs and review boards. Needs only Blender.

- `./all.sh PACKET Turtle-vNN` builds a new master, its PLY, the three game levels (1,250 / 1,800 / 5,000 triangles) and `Board.png`. About 10 seconds. Never reuse a revision name.
- `./look.sh PACKET quick` is a coarse build and board only.
- `node tools/animal-shots.mjs pnw:turtle PACKET TAG --no-bench`, then `node tools/turtle-studio/board.mjs PACKET TAG` redraws Comparison, FaceReview and Levels.
- `node tools/turtle-studio/live.mjs PACKET` shows turtles on the live map: rowing, walking, Watch, and drawn steps frame by frame.

`form.py` holds the plate layout, eye and mouth line; `build.py` the shape and relief; `coat.py` the soft colours; `reduce.py` the levels and joints. Units are side.png pixels: x forward, h up from row 607, y to the side.

## Rules

- The plate layout, eye centre and mouth line are written twice: `form.py` (sculpt) and `POND_TURTLE_COAT` (drawn per pixel in the game). Change both together.
- The levels leave out the plate relief on purpose; the seams are drawn per pixel. Relief would spend the triangles that keep the dome round.
- The shell never bends: only labelled neck, tail and leg skin carries joint weight. Keep the leg roots below the rim, or a sliver of shoulder shows through it.
- Dome 5% lower than the Gemini side view: real western pond turtles are flatter.
- The pale chin and throat are this turtle's marking. The light under the chin is dim, so it is painted paler than life.
- On land it uses the sprawling stride (`mo.sprawl`); afloat it rows (`mo.paddles`), which goes by `c.afloat`, since a floater is never `c.swimming`.
