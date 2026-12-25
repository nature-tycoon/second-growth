# Little brown bat (PNW, key `bat`, Myotis lucifugus)

`Bat-v12`, built fresh by Claude Code (2026-12-25), **waiting for Cole's review**. Six references (side, above, below, front, face front, face quarter) came free from Gemini. The game draws it through `little-brown-bat.js` (motion and coat) and the generated `little-brown-bat-data.js`, chosen by `sprite.myotisSculpt` in `js/data/animals-pnw.js`. Other maps' bats keep the old model.

The packet is `tools/release-output/wildlife/pnw/bat` in the main checkout (not in git). `./all.sh PACKET Bat-vNN` builds everything in about 10 seconds; `./look.sh PACKET Bat-vNN` lays clay and coat beside the references. Never reuse a revision name.

`form.py` holds every number. `build.py` fuses body, head and ears into one skin, `face.py` sculpts it, `coat.py` colours it, `parts.py` makes the wings afresh for each level, `reduce.py` writes the game's data.

## Rules

- It is always drawn flying (`alwaysFlying`). The folded pose is only what the fly slot opens from and what the resting shadow uses.
- It uses the sculpted frogs' material slots (`frogSkin`, `frogMotion`, `frogCoat`), so `animal-material.js` is unchanged. The foot test in `pnw-models-check` asks `motion.kicks`, because a flying bat plants no feet.
- The game's light warms browns to orange. Judge colour on the live map (`live.mjs`), not on the close-up page, whose green ground also tints the underside.
- The fur colours stand in `form.py` and again as hex in `little-brown-bat.js` (the fur thinning out over the wing). Change both.
- The wing's skin and the tail's share the leg. At the two farther levels they must use the leg's own joints (`LEGSIDE`, `TAILSIDE`), and in motion the skin beside the leg stays with it (`held`, `tail`), or a gap opens and the feet float.
- Mouth, nostrils and eyes are drawn per pixel, since the farther levels have too few triangles for them. If the muzzle moves in `form.py` or `face.py`, move `line` and `nostril` in the coat too.
- Keep the back and crown one smooth line: the built skin's midline climbs from rump to crown and falls to the nose, with no step at the ears.
- Limits are 600, 1,500 and 4,400 triangles. `sprite.size` stays 12: the simulation reads it. Drawn size is `K`.

## Looking at it

- `node tools/robin-studio/views.mjs pnw:bat OUT.jpg faces,bat`: the face at all three distances and the whole wingbeat (`MODEL=far|detail|close`).
- `[CLIPS=dusk,day,flock] node tools/bat-studio/live.mjs OUTDIR NAME stills,film 7`: day, dusk and night on the live map. It prints BAT GONE if the bat it follows dies or leaves; film again.
