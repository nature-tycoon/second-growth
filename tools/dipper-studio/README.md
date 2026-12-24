# American dipper (PNW)

`Dipper-v10`, built fresh by Claude Code (2026-12-23) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-23. Six references: side, quarter, front, rear and top came from ChatGPT (Gemini was at its limit), then ChatGPT ran out too and flight came from Gemini. The game draws it through `sculpted-bird.js`, `dipper.js` (rig and coat) and the generated `dipper-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. The approved model was Dipper-v08; Dipper-v10 moves only the wing hinge (2026-12-24, waiting for Cole's approval).

The packet is `tools/release-output/wildlife/pnw/dipper` in the main checkout (not in git). `./all.sh PACKET Dipper-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:dipper`; `views.mjs ... quick` shows the dozen views that go wrong most, and `CROP=.3 film.mjs` films a small bird closer.

This folder holds only what is the dipper's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: plain slate grey with no pattern, the head only slightly browner, a slim straight dark bill, long sturdy pale pinkish legs with strong toes, a short tail held just a little up, short rounded wings. The white eyelid shows only as a thin broken edge; the game has no blink.
- With no markings, the shape does the work: the back slopes straight from nape to tail, the head reads apart from the body, and the belly is a little shallower than in the pictures (Cole's change to the wren).
- Judge the grey on the creek, in sun and in rain: the sun turns a warm grey taupe, and rain turns a blue one bluer. The build colours are close to neutral, a touch cool, and lighter than the reference, because the first coat was too dark there.
- `dipperWing` mixes the shared feather shading back by about half: full strength drew busy scallops on a plain bird.
- `rig.thighUp` (sculpted-bird.js, off for other birds) draws the thigh skin up into the belly in flight. This bird's deep thighs crumpled when they turned back with the shank.
- The end of the rump (last two balls of `HEAD`) must stay low, under the tail. Higher, it shows as a lump above the tail once the body levels out in flight.
- `SEAT`'s third number must stay inside the narrow rump, or a dark feather corner folds at the wing root.
- It keeps to its creek (`fastWater`), so `spots.mjs` sets it down on creek tiles for `live.mjs` and `film.mjs`.
- It is drawn at about seven tenths of a robin's length (`K` in `form.py` and `dipper.js`, change both). `sprite.size` stays 11: the simulation reads it.
- It walks (`hops: false`), bobs, wades and dunks as the game already made it: those are drawn by `actors-fly.js` and were not changed.
