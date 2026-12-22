# Townsend's vole (PNW)

The game uses `Townsend-v06` through `js/render3d/animals/townsend.js` and the generated `townsend-data.js`. Cole approved the look on 2026-12-21.

## Rebuild

The packet is `tools/release-output/wildlife/pnw/vole` (not in git). It holds the reference plates, the packed `.blend` masters and a private checkout at `lab/`. The master is also in the wildlife backup library (`node tools/wildlife-workflow.mjs backup vole`).

1. Copy the `.py` and `.sh` files here into the packet, beside the plates and `lab/`.
2. `./all.sh Townsend-vNN` with a new name builds the master (`build.py`, `face.py`, `coat.py`), exports it, reduces three levels into `lab/` (`reduce.py`) and runs the checks. Never overwrite an earlier master.
3. Copy `lab/js/render3d/animals/townsend-data.js` into the game only after Cole approves.

Gotcha: Blender's reduction never collapses a vertex whose weight is exactly 1, which left 25,000 triangles. Weights stop at 0.93.

## Checks

- `check.mjs`: joints through their full ranges at every level (skin stretch, planted soles, muzzle reach).
- `review.mjs`: the review pictures. `live.mjs`: voles on the live map, frame-by-frame turning, Watch, a hawk with its catch; `--old` runs the simple model. `near.mjs`: a close live picture; `--bench` times drawing against the simple vole.

When staging a catch by hand, `prey.sp` is the species' number, not its key, and the camera only moves after `renderer.updateCamera()`.

## Known limits

There was no rear reference, so the back view is inferred. The muzzle stops about 5% of the body length above the ground when feeding.
