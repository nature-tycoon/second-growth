# Wood duck (PNW), hen and drake

`Woodduck-v05`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md), on the [mallard's](../mallard-studio/README.md) pattern, from seven free Google Gemini references (side, hen, quarter, front, rear, top, flight). Cole approved it on 2026-12-24. Atlanta's wood duck keeps its older model.

The packet is `tools/release-output/wildlife/pnw/woodduck` in the main checkout (not in git). `./all.sh PACKET Woodduck-vNN` builds it, `./look.sh PACKET quick` is a coarse look. Review tools are the robin's: `pnw:woodduck` is the hen, `pnw:woodduck:male` the drake; `pair-board.mjs` draws old and new of both.

`form.py` holds every number, `face.py` the bill and eye, `coat.py` the Blender colours (drake; `SEX=hen` for the hen). The game's colours are per pixel in `js/render3d/animals/woodduck.js`.

## Rules

- One body and one `woodduck-data.js` serve both sexes: `woodduck` (hen) and `woodduckDrake`, picked by `birdSculpt` in the sprite and in `sprite.male`. The body has the drake's long crest; `rig.trim` draws it in to the hen's short one. Ducklings stay the simple shapes in `render3d/bird-nests.js`.
- The crest hangs clear of the nape and must go with the head. The line that tells it from the nape and back is in three places, and they must agree: `CREST_AT` in `form.py` (how the levels are reduced), `rig.stretch.hang` (flight) and `henCrest` (the hen). Each has a floor as well as a slope: without it the back is caught and spikes in flight.
- The rest of the rig (waterline, neck, feet, thighs) is the mallard's, refitted: see its rules. `FEATHER_ID` must stay under .5.
- Face stripes and flank bars are drawn as lines of changing width (`stripe`), so they stay crisp at every level. They need no triangles.
- Field marks. Drake: green and purple crest with two white lines, white chin with two prongs, red eye, red, white and black bill, chestnut breast with white flecks, white then black bar, buff flank edged black and white, wine-red patch beside the tail. Hen: grey-brown with a white teardrop round the eye, white throat, buff spots on breast and flank. Both: blue wing patch with a white back edge. `tools/animal-variant-check.mjs` tests these.
- Keep the crest and wing patch dark and the shine slight: game light turns them neon.
- The silver on the wing tips goes along each feather's edge only. Laid on flat it is a grey block when she or he preens with the wings half open.
- `K` is in both `form.py` and `woodduck.js`: change both. `sprite.size` stays 15: the simulation reads it.
- Triangles 1,496 far, 3,096 usual, 7,596 close (the old model: 6,156 to 32,504).
