# Common garter snake (PNW)

Sculpted from scratch from six Gemini pictures (side, head, top, front, quarter, rear) as one closed skin, straight; the game lays it along the shared resting S and the shared crawl bends it.

- `form.py`: the traced outline and landmarks, in head.png's pixels. `build.py`: the skin of rings and the face's relief. `coat.py`: a soft copy of the markings for Blender. `clay.py`, `look.sh PACKET REV`: a quick board beside the references. `all.sh PACKET REV`: master, same-name PLY and the three levels (a new REV each time).
- `reduce.py`: 600 / 1,400 / 4,200 triangles as rings again, not decimated, so bends stay smooth; writes `js/render3d/animals/garter-snake-data.js`.
- The game's side is `js/render3d/animals/garter-snake.js`. Markings are drawn per pixel in straight-body coordinates (`aExt`: its place on the straight snake, in model units, since shadows, portraits and the culling check read that slot too), so they stay put through bends and the swallowed bulge.
- `motion.mjs PACKET` films old and new. `board.mjs PACKET TAG` makes Review, InGame and Levels. Stills: `tools/cutthroat-studio/shots.sh PACKET TAG gartersnake`. Live map: `WALK=1 FLOATS=1 FRAME=640 PREY=treefrog FEED=6.2,2.2 node tools/treefrog-studio/live.mjs PACKET gartersnake`.
- Length is the old snake's exactly (2.7 sizes); a real garter snake is about 29 times as long as thick, side.png only 16, so the breadth is not side.png's.

State: Garter-v01, approved by Cole on 2026-12-24.
