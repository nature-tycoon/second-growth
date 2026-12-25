# Great horned owl (PNW), adult, dark coastal form

`Owl-v22`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-25. The first bird whose eyes face forward.

The packet is `tools/release-output/wildlife/pnw/owl` in the main checkout (not in git). References are six free pictures from Google Gemini: side, quarter, front, rear, flight (from above) and below. There is no folded top view, so `look.sh` stops with "Cannot read 'top.png'" after everything is built. `./all.sh PACKET Owl-vNN` builds it.

This folder holds only what is the owl's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: a big upright barrel of a body, wide-set ear tufts, two shallow tawny dishes with dark rims, big yellow eyes facing forward, a short dark hooked bill half hidden in bristles, a white bib, dark blotches on the breast turning to fine bars on the belly, legs feathered to the claws, broad rounded barred wings, a short barred tail. Coastal birds are dark and grey, not tawny: keep the browns grey, the sun warms them.
- The face is not a flat plate. It slopes back about 42 degrees either side of a narrow keel (`HEAD`), so each eye shows from the side too.
- Each eye is a real ball (`HEAD`, `BALL` in `owl.js`, the same numbers in `face.py`: change all three). The iris is drawn as rings round the way it looks (`LOOK`), so it stays round from every side.
- The eye sits in a flat socket, square to the way the eyeball faces (`L` in `face.py`, `LOOK` in `owl.js`: the same direction). Without it the skin cut the ball into a tall angular shape and it stared (Cole: "the eyes look crazy"). A dark lid hoods the top, and the pupil looks further ahead than the ball (`ahead3`), or the two stare apart.
- The head is as wide as the dishes (half-width about 100) and its crown is low (h 615). The crown peaks over the eyes (x about 790) and falls away behind. Big balls stacked on the midline swell where they blend: the back of the head stood 25 to 40 too high and showed from the front as a bump behind the forehead, so keep the rear balls' half-heights near 70 to 80. Too narrow and tall, the discs wrapped out of sight and the face looked wrong.
- The folded wing tips lie down onto the tail and the rump runs on under it as a wedge (`CENTRE`, `FLOOR`, `TAIL_ROOT`, the first rows of `TRUNK`). Before, the tail hung below as a separate stick.
- `thighFlat` in `owl.js` is the belly's own lower outline. Refit it when `TRUNK` changes, or a step shows under the belly in flight.
- The dish's shape (`rim`) is written three times, in `face.py`, `coat.py` and `owl.js`. Change all three.
- From the side the tawny must stay behind and below the eye, grey bristles in front of it, and the dark rim must fade before the bill. Running forward they made a laughing mouth.
- The tufts are mostly dark. With a broad buff inner side they read as cow horns from the game's camera. They lie back in flight (`rig.crest`).
- Bars on the flight feathers are slanted (`owlBars`). Square across each feather, neighbours sat half a step apart and the wing looked like a checkerboard.
- The shared `feathers()` text returns early, so it sits in its own function (`owlVane`): anything after it in the same function never shows.
- The belly feathers hang low over short legs (`TRUNK`, `THIGH`): thighs that stood out in front read as trousers and made it leggy and hawk-like.
- The feet stand close (z 38), or they hang either side of a snag's top.
- The body lies down 48 degrees to fly, more than any other bird, so the neck (`NECK`) turns near the nape and `legTuck` is small: with the hawk's the feet came up through the tail.
- `animal-lod-check` "part 0: outline moves": a far vertex fell on the other side of the line where the neck begins. Start `NECK_EASE` a little earlier (30 to 42 cured it).
- Judge the underwing's lift on the live map (record in `owl.js`): the eagle's numbers went purple here.
- `K` is in both `form.py` and `owl.js`: change both. `sprite.size` stays 20: the simulation reads it. It stands a little taller than the hawk and well under the eagle, with a span just short of the hawk's.
- Young owls are the adult at a smaller size, as before; downy chicks in the nest are drawn by `render3d/bird-nests.js`.

## Checking it

- `views.mjs pnw:owl OUT.jpg faces` is the face at all three distances in one browser. Lay it beside the reference.
- `pose.mjs pnw:owl vole OUTDIR` also stages three moments of a gulp (any bird with the trait `gulps`); `hunt.mjs pnw:owl vole OUTDIR` films a real hunt.
- `views.mjs pnw:owl OUT.jpg beats,legs`, with `MODEL=far` too.
