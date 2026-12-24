# American crow (PNW)

`Crow-v08`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-24. Six references (side, quarter, front, rear, top, flight) came from Gemini 3.1 inside Adobe Firefly. The game draws it through `sculpted-bird.js`, `crow.js` (rig and coat) and the generated `crow-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. Other maps' crows and ravens keep their own models.

The packet is `tools/release-output/wildlife/pnw/crow` in the main checkout (not in git). `./all.sh PACKET Crow-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:crow`.

This folder holds only what is the crow's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: big, sturdy and all black, a heavy nearly straight bill with bristles over its base, black legs, a dark brown eye, spread wingtip "fingers", a short tail, square to gently rounded. No shaggy throat, wedge tail or deep hooked bill: those make a raven.
- The colours in `C` are charcoal, not black. The game's light takes true black to a flat blob. Lift the breast and belly (in shade) more than the back and wings: lifting them all turned the bird slate grey (v06). Keep the blue faint, or the wings go navy (v01).
- The tail's underside is darkened in `crow.js`. Facing the ground, it shone pale.
- `rig.step` gives it a walk: flat feet, one planted while the other lifts, legs turned by the distance covered (`birdStep` in `actors-ground.js`). `tools/bird-step-check.mjs` guards it.
- Its feet still slide at a brisk pace. Above about 0.6 tiles a second the cadence cap wins, and at 2 tiles a second, usual on open ground, the feet cover about a third of it. A full match would need legs moving about three times faster, or a slower walk in the simulation, which is a balance change.
- `rig.thighFlat` presses the tucked thighs onto the belly in the air. `thighUp`, the smaller birds' way, left lumps or turned the skin inside out on this one.
- The wing hinges close to the spine (`ARM_ROOT`, `BEAT` in `form.py`). With the hinge further out, as on the smaller birds, the strip inside it stayed behind on the downbeat and stood up over the back (Cole, 2026-12-24).
- `K` is in both `form.py` and `crow.js`: change both. `sprite.size` stays 17: the simulation reads it.
