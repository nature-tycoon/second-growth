# Western meadowlark (PNW)

`Meadowlark-v08`, built fresh by Claude Code (2026-12-23) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-23. Six references (side, quarter, front, rear, top, flight) came from Gemini, all in one chat: the master side view was corrected once (shorter tail, stouter body, flatter crown) before the other views. The game draws it through `sculpted-bird.js`, `meadowlark.js` (rig and coat) and the generated `meadowlark-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. The approved model was Meadowlark-v06; Meadowlark-v08 moves only the wing hinge (2026-12-24, waiting for Cole's approval).

The packet is `tools/release-output/wildlife/pnw/meadowlark` in the main checkout (not in git). `./all.sh PACKET Meadowlark-vNN` builds it, `./look.sh PACKET quick` is a coarse look. The review tools are the robin's, given `pnw:meadowlark`.

This folder holds only what is the meadowlark's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: stocky, with a low crown running into a long, straight, pointed bill; bright yellow from throat to belly with a black V on the chest; dark crown with a pale middle stripe, pale eyebrow turning yellow before the eye; streaked buffy-brown back; dark dashes on whitish flanks; a short tail with white outer feathers; long legs and a long hind claw.
- The V, head stripes, yellow face, back streaks, flank dashes, eye and bill line are drawn per pixel in `meadowlark.js`; `coat.py` repeats the V and head stripes for the Blender board only. The levels carry `BASE`, the plain colours beneath. Change both files when a mark moves.
- The V's two edges depend only on how far out from the middle a point is. Keep its edge smooth: a fast ripple there looked like saw teeth.
- `larkDash` draws separate streaks. Letting neighbouring dashes touch turned the flank into a honeycomb, and shortening them turned it into polka dots.
- `TAIL_WHITE` (parts.py, off for other birds) makes the tail feathers from that far out white. They show as thin edges on the folded tail and as white corners when it fans.
- The back slopes straight from head to tail and the belly is a little shallower than in the references, as Cole asked on the wren.
- The game's sunlight warms browns: the build colours are greyer than the reference on purpose.
- It is drawn a little shorter than a robin (`K` in `form.py` and `meadowlark.js`, change both). `sprite.size` stays 13: the simulation reads it.
- Real meadowlarks walk. The game hops every songbird (`hops` in `animal-kinds.js`), and this model keeps that.
