# Raccoon (PNW)

Candidate `Raccoon-v03`, built by Claude Code at Cole's request (2026-12-21). Awaiting Cole's review. **Not in the game yet.**

The packet is `tools/release-output/wildlife/pnw/raccoon` in the main checkout (not in git): references, packed master, matching PLY, drink lock and `levels/` (Far, Usual, Close as .blend, .glb, .npz and coat PNG). Needs only Blender 5.2, no other Python.

- `./all.sh PACKET Raccoon-vNN` builds a new master and, side by side, locks drinking, exports the PLY and makes the three levels. About 40 seconds. Never reuse a revision name.
- `./review.sh PACKET` redraws Comparison, FaceReview and Levels. The game "before" pictures come from `tools/animal-shots.mjs pnw:raccoon PACKET before --no-bench --models=close --views=side,quarter,front,head,rear`.
- `./b.sh outline.py PACKET MASK.npy OUT.png` checks the side outline against the reference in seconds. For quick shaping, `STEP=5 ./b.sh build.py DIR name`.

`form.py` is the shape, `marks.py` and `face.py` the face, `coat.py` the colour of any resting point, `pose.py` the drinking fit, `lod.py` the levels and their checks. Units are side.png pixels: x forward, h up from row 873, y to the side.

## Rules

- `coat.py` colours by resting position, so markings follow any mesh. Moving the head sections in `form.py` moves the surface under the mask: redraw the face board.
- The neck must not carry the chest below it (`pose.py`, `neck`), and the belly must stay with the trunk (`limb`). Getting either wrong leaves nubs under the chest and thigh that the numeric checks pass.
- The coat is smooth, with no fur grain (Cole, 2026-12-21), to match the other animals. Only the marking edges waver slightly.
- Ears are thin: the nearest master point can lie on the other side and bring its normal, which showed as dark specks. `lod.py` keeps the reduced skin's own normal there.
- Whiskers (180 triangles) are a second object, close level only, and must ride with the skull.

## Left to do

Joints for walking, running and the ears, the game exporter, in-game checks and the frame budget. Known flaws: the tail lifts with the rump when drinking (the game's tail joint should hold it down).
