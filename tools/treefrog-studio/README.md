# Pacific chorus frog (PNW), and the way to build the next frog

`Frog-v05`, built fresh by Claude Code at Cole's request (2026-12-22) from five Gemini (Nano Banana) references. Approved by Cole on 2026-12-23. The game draws it through `js/render3d/animals/treefrog.js` (`chorusSculpt` in `js/data/animals-pnw.js`), the generated `treefrog-data.js`, and `sculpted-frog.js`, which any sculpted frog can share. Every other frog keeps the shared `frog()` model.

The packet is `tools/release-output/wildlife/pnw/treefrog` in the main checkout (not in git): references (side, top, front, rear, quarter), packed masters, PLYs, boards. Needs only Blender.

- `./all.sh PACKET Frog-vNN` builds a new master, its PLY, the three game levels (600 / 1,400 / 4,200 triangles) and `Board.png`. About 11 seconds. Never reuse a revision name. `./look.sh PACKET quick 4` is a quick look.
- `../cutthroat-studio/shots.sh PACKET vNN treefrog` draws the game model into `Look.jpg`; `node board.mjs PACKET vNN` makes Comparison, FaceReview, Levels and InGame.
- `node motion.mjs PACKET [key] [strip]` films old and new (`Motion.mp4`); `strip` draws only the leap and the kick, twelve moments each.
- `node live.mjs PACKET [key]` puts frogs on the live map: sitting, hopping, swimming, a garter snake's meal, Watch, and how fast they hop and how far their feet slip. For the before pictures add `old` and run it with `CLOSEUP_ROOT=<a checkout from before>`.

`form.py` holds everything traced from the references (body, limbs, joints, toes, caps); `build.py` the sculpt; `face.py` its face; `coat.py` the soft colours; `reduce.py` the levels. Units are side.png pixels: x toward the nose, h up, y to the side.

## Rules

- The hind legs are sculpted half open (`OPEN`) and folded to the sitting pose afterwards. Sculpted folded, thigh, shin and foot would fuse into one lump. The levels are also thinned open.
- Each point carries its share of the hip, knee and ankle (or the shoulder, below 0) in `aExt`. The joints turn about upright axes, by the share, so a bend never pinches. The same three joints give the leap and the kick (`frogMotion`).
- On land the body holds its place while it sits and covers the whole stride in the leap, so `mo.stride` is the length of a hop. A longer one means fewer hops a second at the same pace: 14 gives about 2 at Normal speed, with no foot slip.
- Afloat it kicks by `mo.kicks` and `c.afloat` (`sprawlSwim` in `actors-ground.js`). `mo.sink` and the swim pitch keep its eyes above the water. Tip it further nose down and the head goes under.
- Eye, eardrum and lip positions are written twice: `form.py` and `treefrog.js`. Change both together. Mask, bars and back patches are only in `treefrog.js`.
- The dark stripe thins and softens from the eye to the nostril. Drawn full strength it looks like a shut eye from the front.
- Leg shading comes from the open pose, turned with the skin.
- The front view from Gemini is wider than its top view. The top view is right: a chorus frog is slim.

## For another frog

Make `tools/<key>-studio` with its own `form.py` and `coat.py` (and `face.py` if the face differs) and run these scripts with `FROG=<key>`. In the game, copy `treefrog.js`: `sculptedFrog` and `frogMotion` with its own data and coat, a coat function named `<frogSkin>Coat`, and a line under `case 'frog'` in `animal-model.js`. For plain toe tips and webbed feet set `KNOB`, `PAD` and `WEB` in `form.py`, as [redlegged-studio](../redlegged-studio/README.md) does.
