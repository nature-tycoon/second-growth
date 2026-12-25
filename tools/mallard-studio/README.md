# Mallard (PNW), hen and drake

`Mallard-v03`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md), from seven Adobe Firefly references Cole asked for (side, hen, quarter, front, rear, top, flight). Cole approved it on 2026-12-24. It is the first duck, and the pattern for the wood duck.

The packet is `tools/release-output/wildlife/pnw/mallard` in the main checkout (not in git). `./all.sh PACKET Mallard-vNN` builds it, `./look.sh PACKET quick` is a coarse look. Review tools are the robin's: `pnw:mallard` is the hen, `pnw:mallard:male` the drake; `pair-board.mjs` draws old and new of both.

`form.py` holds every number, `face.py` the bill and eye, `coat.py` the Blender colours (drake; `SEX=hen` for the hen). The game's colours are per pixel in `js/render3d/animals/mallard.js`.

## Rules

- One body and one `mallard-data.js` serve both sexes: `mallard` (hen) and `mallardDrake`, picked by `birdSculpt` in the sprite and in `sprite.male`. The hen leaves out the drake's curled rump feathers (`rig.omit`, kind 6). Ducklings stay the simple shapes in `render3d/bird-nests.js`.
- `rig.sink` is the waterline, measured up from the soles: afloat the body keeps its rest pose and the legs swing back under it. The tail-up dabble turns about that height, so changing it moves both.
- Flight: the neck reaches out (`rig.stretch`; `billAt` follows, for a carried twig), the webbed feet trail back (`rig.footBack`), the thighs press flat on the belly (`rig.thighFlat`; `thighUp` left pale lumps).
- The blue wing patch and its black and white edges are drawn by feather number: `FEATHER_ID` must stay under .5.
- Field marks. Drake: green head, narrow white ring, brown breast, pale grey flanks, black rump with curls, white tail, yellow bill. Hen: mottled buff and brown, dark crown and eye line, orange bill with a dark saddle. Keep the green dark and the breast brown: game light saturates both, and a purpler breast went maroon.
- The neck markings only apply ahead of x 800, or the ring appears on the back.
- `EYE` in `mallard.js` is `[x, h, side]`; the build prints `[x, side, h]`.
- `K` is in both `form.py` and `mallard.js`: change both. `sprite.size` stays 15: the simulation reads it.
- Triangles 1,496 far, 3,096 usual, 7,596 close (the old model: 5,352 to 20,168).

## Open

- The folded blue patch is a triangle; the reference shows more of a slanted bar.
