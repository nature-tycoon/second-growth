# Swainson's thrush (PNW)

`Thrush-v10`, built fresh by Claude Code (2026-12-22) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-23. Six references (side, quarter, front, rear, top, flight) came from ChatGPT, because Gemini had reached its limit and Cole said to use ChatGPT. The game draws it through `sculpted-bird.js`, `thrush.js` (rig and coat) and the generated `thrush-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. The approved model was Thrush-v08; Thrush-v10 moves only the wing hinge (2026-12-24, waiting for Cole's approval).

The packet is `tools/release-output/wildlife/pnw/thrush` in the main checkout (not in git). `./all.sh PACKET Thrush-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:thrush`.

This folder holds only what is the thrush's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: russet olive-brown above, all one tone; thin buff eye ring joined to buff lores (the Pacific form's ring is thin, so keep it subtle); soft brown spots on a buff breast, gone by the whitish belly, with the middle of the throat plain; pinkish legs; dark bill, pale at the base below.
- The game's sunlight warms browns. Judge the back colour on the live map, not only on the review page.
- It is drawn at four fifths of a robin's length (`K` in `form.py` and `thrush.js`, change both). `sprite.size` stays 12: the simulation's walking and spacing read it.
- The throat's edge is written twice, in `coat.py` and `thrush.js`. The levels carry the brown behind it (`BASE`).
- The rump is narrow. Keep the innermost spread feathers narrow and `SEAT`'s third number small, or a feather corner drapes down the flank as a dark spike.
- `THIGH_EASE` must not reach the belly behind the thigh, or the near and far legs differ and `animal-lod-check` fails.
