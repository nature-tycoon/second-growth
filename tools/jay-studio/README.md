# Steller's jay (PNW)

`Jay-v11`, built fresh by Claude Code (2026-12-23) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-23. Six references (side, quarter, front, rear, top, flight) came from Gemini in one chat. The game draws it through `sculpted-bird.js`, `jay.js` (rig and coat) and the generated `jay-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. Other maps' jays keep their own models. The approved model was Jay-v09; Jay-v11 moves only the wing hinge (2026-12-24, waiting for Cole's approval).

The packet is `tools/release-output/wildlife/pnw/jay` in the main checkout (not in git). `./all.sh PACKET Jay-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:jay`.

This folder holds only what is the jay's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks, the Pacific coast form: a tall pointed crest, sooty brown-black head, back and upper breast shading into deep blue, fine black bars on wings and tail, a strong dark bill, thin pale blue streaks on the forehead. No white on the face: that is the inland bird.
- The crest is three lobes (`CREST` in `form.py`), each starting deep in the crown so the one skin flows into it. Started at the surface, it made a ledge over the forehead. `KEEP` and the `tip` mask in `face.py` hold its points at every level.
- `rig.crest` (sculpted-bird.js, off for other birds) lays the crest back as the body levels out to fly, as the real bird does. It stands up again on landing.
- Keep the blue greyer and darker than the pictures: the game's light turned the first one neon. Keep the head a lifted brown-grey, or it goes flat black.
- The dark back runs out over the wing root (`shoulder`), and the outer flight feathers turn dusky (`outer`): two optional colours in `C`, read by `parts.py`, absent for other birds.
- Bars show only where the feather is blue, and fade to an even shade once too fine to draw.
- `THIGH_EASE` must not reach the belly behind the thigh, or the legs differ far away and `animal-lod-check` fails. With `thighUp` too large the tucked thigh pits the belly; too small, it pokes out.
- Its acorn (sim/acorn-caching.js) is held at the bill through `billAt`, which follows the body as it tips level.
- It is drawn a little larger than a robin (`K` in `form.py` and `jay.js`, change both). `sprite.size` stays 14: the simulation reads it.
