# Raccoon (PNW)

`Raccoon-v04`, built by Claude Code at Cole's request (2026-12-21; v04 is v03's shape with the gray coat, 2026-12-22). The game draws it on the Pacific Northwest map through `js/render3d/animals/raccoon-sculpt.js` (`raccoonSculpt` in `js/data/animals-pnw.js`). Atlanta and Chinandega keep their own raccoons.

The packet is `tools/release-output/wildlife/pnw/raccoon` in the main checkout (not in git): references, packed master, matching PLY, drink lock and `levels/` (Far, Usual, Close as .blend, .glb, .npz and coat PNG). Needs only Blender 5.2, no other Python.

- `./all.sh PACKET Raccoon-vNN` builds a new master and, side by side, locks drinking, exports the PLY and makes the three levels. About 40 seconds. Never reuse a revision name.
- `./export.sh PACKET` writes `levels/` into `assets/raccoon` with the joints and drinking pose baked in (`game.py`). Run `node tools/pnw-models-check.mjs` and `node tools/ground-stride-browser-check.mjs` after it.
- `./review.sh PACKET` redraws Comparison, FaceReview and Levels. The game "before" pictures come from `tools/animal-shots.mjs pnw:raccoon PACKET before --no-bench --models=close --views=side,quarter,front,head,rear`.
- `./b.sh outline.py PACKET MASK.npy OUT.png` checks the side outline against the reference in seconds. For quick shaping, `STEP=5 ./b.sh build.py DIR name`.

`form.py` is the shape, `marks.py` and `face.py` the face, `coat.py` the colour of any resting point, `pose.py` the drinking fit, `lod.py` the levels and their checks. Units are side.png pixels: x forward, h up from row 873, y to the side.

## Rules

- `coat.py` colours by resting position, so markings follow any mesh. Moving the head sections in `form.py` moves the surface under the mask: redraw the face board.
- The neck must not carry the chest below it (`pose.py`, `neck`), and the belly must stay with the trunk (`limb`). Getting either wrong leaves nubs under the chest and thigh that the numeric checks pass.
- The fur is gray, not brown (Cole, 2026-12-22): brown read like the deer and beaver, and gray with bright mask and tail rings is easier to spot. `natural()` in `coat.py` is that last pass over the painted colours. Cole passed over a flat, hard-edged poster version (dark saddle, black socks).
- The coat is smooth, with no fur grain (Cole, 2026-12-21), to match the other animals. Only the marking edges waver slightly.
- Ears are thin: the nearest master point can lie on the other side and bring its normal, which showed as dark specks. `lod.py` keeps the reduced skin's own normal there.
- Whiskers (180 triangles) are a second object, close level only, and must ride with the skull.

## In the game

- Every point rides one joint, held by a weight that fades into the trunk (`aPivot.z`, in units of the hip width). Where two joints would share a point, both must have faded to nothing, or the skin tears. Paws must be held whole, or they slide (`pnw-models-check`).
- The heels sit beside the tail: keep the tail's weight off them (`game.py`, `tail`).
- `aExt` and `aExtN` carry the drinking pose, as on the otter. It is used standing still. On the move only the head dips, so the paws stay planted.
- The tail follows its root when it drinks, so it hangs as at rest with straight rings.
- `beat: 1.65` lets the legs keep up with the ground. At 1.4 the paws slid 13% at a run.
- A thin dark line by the ear when it drinks is the ear's own shadow. It moves with the sun.

Not covered: the stalking crouch works but the raccoon hunts nothing, so the game does not use it.
