# Pacific wren (PNW)

`Wren-v20`, built fresh by Claude Code (2026-12-23) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved v11 on 2026-12-23, then the wing hinge (v19) and the smooth chin (v16) on 2026-12-24; v20 is those two together. Six references (side, quarter, front, rear, top, flight) came from ChatGPT: Gemini failed once, and its second try looked like the longer European wren. The game draws it through `sculpted-bird.js`, `wren.js` (rig and coat) and the generated `wren-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`.

The packet is `tools/release-output/wildlife/pnw/wren` in the main checkout (not in git). `./all.sh PACKET Wren-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:wren`.

This folder holds only what is the wren's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: tiny and round-headed with almost no neck, a back that slopes straight down to the tail and a light belly (Cole, 2026-12-23: v07 was too hunched and too big in the belly, though it followed the references), a stubby cocked tail, dark warm brown all over, soft dark bars on wings, tail, flanks and belly, and only a faint pale eyebrow. A strong or slanting brow makes it look cross from the front.
- The game's sunlight warms browns to orange. Judge colour on the live map: the build colours look dull and olive on the board on purpose.
- `TAIL_COCK` holds the tail up at rest and `rig.cocked` brings it down with the body levelling out, not with the wings opening, so it stays level when the bird bounds with its wings shut and stays up when it lifts its wings standing. Both are off for other birds.
- The tail grows out of two small balls at the end of `HEAD` (the tail coverts). Without them it looks stuck on in flight.
- The body tips only 15 degrees to fly. With no neck, a bigger tip pinches the nape, because the head stays level.
- Keep the last `TRUNK` sections at nearly the same height. If they climb, the breast bulges and the dent under the chin shades like a frown.
- `SEAT` must stay inside the body's half width (`TRUNK`, last number), or gaps open between the spread wing and the flank. Slimming the body also needs `THIGH` to reach up into it.
- The throat runs straight from bill to breast: keep the two lower `HEAD` balls level with it, or a jowl shows. `NECK` (and `rig.neck`, change both) sits well forward: turning the head from further back drives the chin into the breast and leaves a step when it pecks. Check the pecking pose after any change here.
- It is drawn at a little under half a robin's length (`K` in `form.py` and `wren.js`, change both). `sprite.size` stays 8: the simulation reads it.
