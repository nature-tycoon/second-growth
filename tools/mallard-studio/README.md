# Mallard (PNW), hen and drake: WORK IN PROGRESS, not in the game, not approved

A first blockout made from field-guide proportions before the references existed. `form.py` still has to be refitted to them.
Packet: `tools/release-output/wildlife/pnw/mallard` in the main checkout (baseline done; originals in `source/`; fitted `side hen quarter front rear top flight.png`, 1344x756, soles at row 668).

## Settled
- The game draws hens (the base sprite) and drakes (`sprite.male`) separately, plus simple ducklings in `render3d/bird-nests.js`. Keep all three. Plan: one body and one data file, two entries in `SCULPTED` (`mallard`, `mallardDrake`, chosen by `birdSculpt` in the sprite and in `sprite.male`), each with its own per-pixel coat; the hen leaves out the curled feathers (kind 6).
- Old model: 21.7 long, 13.6 high, sink 3.6, triangles 5352 / 13808 / 20168. New caps: 1500 / 3100 / 7600.
- Still needed in `sculpted-bird.js`, optional: `rig.stretch` (neck forward in flight, `billAt` following), `rig.omit` (drop a feather kind), `rig.sink` (`mo.sink` in animal-model.js, the waterline). Afloat the body keeps its rest pose and the legs swing back by the shader's `tuck`.
- `CURL` and `WEB` in robin-studio's `parts.py` are new and off by default. The approved birds have NOT yet been rebuilt and compared after that edit.

## Read off side.png (x, h = 668 - row)
- Back: (340,275) (435,300) (510,324) (585,349) (660,367) (735,372) (810,360), neck foot (826,378). Belly: about (420,160) (650,106) (720,106) (855,152). Breast front x 961 at h 300.
- Neck, back to front: h400 825-915, h440 819-898, h480 814, h540 826-978, crown h 589 at x 895. Eye (928,556). Bill from x 957-972 to 1065, h 541 to 480. Neck ring h 380-405.
- Legs: x 670, h 106 to 0, toes to x 795. Tail tip (290,208). Wing tips (337,268). Speculum about x 535-655, h 235-280.
- Half widths: body 142 at h 180 (front.png), neck 37, head 50 at h 520, body about 145 at x 590 (top.png, shadow included).
- flight.png: scale 0.65, midline row 380, bill tip x 885, tail x 473, wing tip 370 out at x 780-805, blue patch 100-200 out. Its wings sweep forward more than a real mallard's.
- quarter.png hardly turned from the side view: use front.png and top.png for the bill.
