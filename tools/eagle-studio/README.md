# Bald eagle (PNW), adult

`Eagle-v09`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md), starting from the hawk's numbers. Cole approved it on 2026-12-24.

The packet is `tools/release-output/wildlife/pnw/eagle` in the main checkout (not in git). References are from Adobe Firefly (7 images, 70 credits): side, front, rear, quarter, flight and below. `look.sh` stops with "Cannot read 'top.png'" after everything is built. `./all.sh PACKET Eagle-vNN` builds it.

This folder holds only what is the eagle's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: a clean white head and neck ending in uneven points on a dark brown body, a white tail, a huge deep hooked yellow bill with a yellow cere, a pale eye under a heavy brow, bare yellow lower legs with big feet and black claws, long flat plank wings with open fingertips.
- The wings are plain brown above, as Cole chose for the hawk. They span about 2.3 body lengths, a real eagle's; the reference drew them a tenth short.
- The white edge is written twice: `HOOD` in `form.py` and `eagleLine` in `eagle.js` (per pixel in the game). Change both.
- The face must not read as a gull (Cole said the first one did, 2026-12-24). A heavy brow ridge slants down to the bill, cuts the top of the eye and shades it; the eye is set deep, pale, with only a thin dark ring; the crown is low and flat, and the brow never stands above it from the side (Cole, 2026-12-24), the chin slopes back to the throat with no notch, and the yellow mouth line is thin and turns down. A few soft feather tips keep the white neck from being a smooth ball; a full row of them looked knitted.
- The underwing is lifted by how far each face looks up (`rig.skyward`), as the hawk's is. Judge its colour on the live map: the close-up page's green ground tints it, and correcting for that page turned it purple in the game.
- The feet stand close (z 47), or they hang either side of a snag's top.
- `FAR_SINK` seats the far level's wings deeper: its simpler back lies lower than the master's, and a ledge of wing stood above it on the downbeat.
- `K` is in both `form.py` and `eagle.js`: change both. `sprite.size` stays 30: the simulation reads it.
- Young eagles are the adult at half size, white head and all, as before. Real ones are brown all over for about five years.

## Checking it

- `hunt.mjs pnw:eagle cutthroat OUTDIR` films a real fishing trip (watch, swoop, snatch, carry, eat); `pose.mjs pnw:eagle cutthroat OUTDIR` stages it eating, standing, perched and on its nest.
- `views.mjs pnw:eagle OUT.jpg beats,legs`, with `MODEL=far` and `MODEL=detail` too: no wing above the back at the bottom of the beat, and the shank joined to the thigh.
