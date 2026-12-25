# American robin (PNW), and the method for sculpted birds

`Robin-v09`, built fresh by Claude Code at Cole's request (2026-12-22) from six Gemini references (side, quarter, front, rear, top, flight). Cole approved it on 2026-12-22. The game draws it through `js/render3d/animals/sculpted-bird.js` (shared by every sculpted bird), `robin.js` (its rig and coat) and the generated `robin-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. Other maps' birds keep their own models. The approved model was Robin-v06; Robin-v09 moves only the wing hinge (approved by Cole, 2026-12-24).

The packet is `tools/release-output/wildlife/pnw/robin` in the main checkout (not in git): references, packed masters, PLYs and review boards. Needs only Blender.

- `./all.sh PACKET Robin-vNN` builds a new master, its PLY, the three game levels (1,600 / 3,000 / 7,400 triangles) and `Board.png`, in about 10 seconds. Never reuse a revision name.
- `./look.sh PACKET quick` is a coarse build and board only.
- `node tools/robin-studio/views.mjs pnw:robin OUT.jpg rest|motion|flight|wingbeat|levels|walk|belly` is one sheet of in-game review pictures; `motion,levels` puts several sets on one sheet, in one browser. `walk` is six moments of a step, `belly` the tucked legs from four sides.
- `node tools/robin-studio/live.mjs pnw:robin PACKET` finds the bird standing, flying, landing and feeding on the live map and measures its drawn steps. `CLOSEUP_ROOT=<checkout>` runs it on another checkout's model.
- `node tools/robin-studio/film.mjs pnw:robin OUTDIR [seconds] [takes]` films birds on the live map, following one at a time; `frames.mjs CLIP OUT.jpg` is a contact sheet to check a clip by.
- For a bird of prey, `hunt.mjs map:key preyKey OUTDIR [seconds]` films one real hunt (soar, stoop, strike, mantle, carry, eat) with a still of each part, and `pose.mjs map:key preyKey OUTDIR [names]` stages it eating, standing, perched on a snag and on its nest. A prey that swims films a fishing trip over open water instead (`hunt.mjs pnw:eagle cutthroat OUTDIR`). For a bird that swallows prey whole (trait `gulps`) `pose.mjs` stages that too. `views.mjs` has `faces` (the face at all three distances, in one browser), `beats` (wing right up and right down) and `legs` (feet swinging forward) for the faults Cole has caught.
- For a bird that climbs trunks, `climb.mjs map:key OUT.jpg [trees]` holds it on real grown trees from three sides, and `CLING=1` makes `film.mjs` follow one at work. `live.mjs` and `film.mjs` grow a small stand of trees for it. In `views.mjs`, `cling` is a thin and a thick test trunk (`?cling=RADIUS&blow=0..1` on the review page), and `strokes` the top and bottom of the wingbeat at all three levels.
- `node tools/robin-studio/board.mjs pnw:robin PACKET` draws the review boards (needs `animal-shots` pictures tagged `original`, taken before the change, and live.mjs first).

## Files

Shared by every bird, run on the folder named by `BIRD` (default: this one): `bird.py` (lofts, the body frame, two-pose feather sheets), `build.py` (the continuous sculpt), `parts.py` (feathers, tail and legs, made per level), `reduce.py` (levels and joints), `clay.py`, `sheet.py`, `look.sh`, `all.sh` and the `.mjs` review tools.
Each bird's own: `form.py` (every number), `face.py` (smoothing and face), `coat.py` (soft colours).
Units are side.png pixels: x forward, h up from row 668, y the bird's left.

## The next bird

Make `tools/<bird>-studio` with its own `form.py`, `face.py`, `coat.py` and a README, then `BIRD=$PWD/tools/<bird>-studio tools/robin-studio/all.sh PACKET REV` writes `<bird>-data.js`. Add `<bird>.js` beside `robin.js` (rig and coat; `feathers()` is the shared feather shading) and list it in `SCULPTED`. Add its triangle limits to `caps` in `tools/pnw-models-check.mjs`. A bird that holds its tail up at rest sets `TAIL_COCK`, `TAIL_ROOF` and `TAIL_ROUND` in `form.py` and `cocked` in its rig (see the wren). A crested bird lists its lobes in `CREST` and may lay them back in flight with `rig.crest` (see the jay). A bird that glides, swims or wades may need more in `sculpted-bird.js`: ask its trait there, never its name.
After changing a shared script, rebuild the robin into a temporary folder and `cmp` it with `robin-data.js`: the build is deterministic, so it must come out byte-identical.
Never save a review board under a reference's name in other capitals: Mac file names ignore case (`Flight.png` replaced the robin's `flight.png`).

The film and live tools make the whole map suit the bird first: the starting map is bare, and a forest bird would only leave.

## Rules

- The skin is one mesh. Feathers are separate closed sheets with two poses, folded (`position`) and spread (`aExt`). The spread pose is stored in the level, flying frame.
- Give every flight feather the same hand (`cross(ax, up)`), or some turn over as the wing folds and show black.
- The wing must grow out of the flank: near the body it lies on the skin (`seat` in parts.py) and turns about a hinge close to the spine (`ARM_ROOT`, with `BEAT` easing the wingbeat in, `beat` in reduce.py). A stiff sheet above the back looked like a separate piece (Cole, 2026-12-22). With the hinge out by the arm, the strip inside it stayed up as a ledge over the back on the downbeat (Cole, 2026-12-24). Too close in, the wing leaves the body low on the flank. Look at the full downbeat, phase 1.5*PI / `rig.flap`, from side, rear and quarter.
- The body tips level in flight and the head stays level with it (`rig.tilt`); a bird raising its wings on its feet stays upright.
- Two optional rig fields, both off unless a bird sets them (the crow does): `rig.step` `{ lift, leg, swing }` for a bird that walks (`hops: false`), with flat feet and legs turned by the distance covered; `rig.thighFlat` to press the tucked thighs onto the belly in flight, where `thighUp` leaves lumps. `FACE_AT` in `form.py` moves the face picture for a bird whose head sits elsewhere.
- For birds of prey (the hawk sets them, all off otherwise): `FINGERS` in `form.py` slots the wingtips; `rig.footFold` trails big feet in line with the leg in the air; `rig.legIn` draws wide-set legs in under the rump; `rig.laden` hangs the legs part way down with a catch in them, and places the prey at the feet (`gripAt`, with `rig.leg` and `rig.toes`); `rig.skyward` gives the coat `birdUp`, how far each face looks up. `FAR_SINK` in `form.py` (the eagle) seats the far level's wings deeper in its back. A bird with `rig.laden` also carries fish that way, head forward, and brings its feet down to the water as it snatches one (`st.snatch`, `birdHeight` in `actors-fly.js`).
- Three optional `form.py` numbers (the kingfisher sets them): `FEATHER_ID` gives each flight feather its number (`(aBird kind - 2) / FEATHER_ID`), so a coat can mark some feathers and not others; `SOLE` is the ground's height when the feet are redrawn higher than row 668; `COVERT['far']` sets how far the folded wing's coverts stand off the skin in the far level: too much and `animal-lod-check` says the outline moves.
- For a water bird, all optional and off by default (the mallard sets them). In `form.py`: `WEB` (webs between the front toes), `CURL` (curled rump feathers, kind 6). In the rig: `sink` (the waterline, up from the soles), `omit` (a feather kind this look leaves out, for two sexes on one body), `stretch` (the neck reaches forward in flight), `footBack` (feet trail behind in the air).
- For a crest that hangs clear of the nape, all optional and off by default (the wood duck sets them): `CREST_AT` in `form.py` (keeps it with the head when the levels are reduced), `rig.stretch.hang` (keeps it with the head in flight), `rig.trim` (moves skin points for one look, for two sexes of different shape on one body).
- `live.mjs` and `film.mjs` put a bird that floats on a pond; `AFLOAT=1` films it there. `map:key:male` shows the male, in `views.mjs` too. `MODEL=far|detail` gives `views.mjs` another level. `pair-board.mjs` draws the boards for a bird with two looks.
- For a bird that clings to trunks (the woodpecker sets them, all off otherwise): `TAIL_POINT` in `form.py` is how wide a tail feather still is at its tip; `rig.cling` is the hanging pose (pitch, bark plane, feet, tail bend, neck at rest and at the blow). It travels in the gait slot below 0 (`clingSlot`: how far into the hold, and the trunk's radius, which the toes wrap), so it blends with landing. `barkHold` in `actors-fly.js` finds the drawn bark.
- The hood's edge and the throat are written twice, in `coat.py` (the Blender board) and `robin.js` (per pixel in the game). Change both. The levels carry the colours beneath the edge (`BASE`).
- Eye, white arcs, throat streaks, bill line and feather edges are drawn per pixel, so all three levels share one face.
- `billAt` puts a carried twig in the bill as the body tips.
