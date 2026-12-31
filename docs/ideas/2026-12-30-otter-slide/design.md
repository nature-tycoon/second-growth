# The river otter's bank slide (PNW)

Now and then an otter on a sloping bank takes a short run, flops onto its belly with its legs tucked back and slides
head first into the water. It may climb out and go again, and an otter nearby may join in.

## What is there now

- Nothing in `js/` slides an animal. Otters walk into and out of the water, fish in it and shake off when they come out (0084).
- `waterline.js` gives the simulated water level and the ground at any point (the river and creeks are drawn ending up to a
  tile further out, with wet mud between: `sim/drawn-water.js`, new); `ground-obstacles.js` the trunks, logs and buildings.
- There is no ice in the game, so no frozen water to handle. Water does dry up, rise, and get dug or filled.
- **The banks, measured** (PNW, two seeds, 666 land tiles within two tiles of water; the tree test was confirmed against
  every grown tree on the map):

  | | clear line to water | at least 10° | at least 12° | at least 15° | at least 20° |
  |---|---|---|---|---|---|
  | starting map | 481 | 376 | 341 | 46 | 8 |
  | restored map | 475-477 | 357 | 322 | 42-44 | 8 |

  By the finished rule (straight, falling all the way, clear of trees, bushes and stones, deep enough water beyond, reaching the
  water as drawn), an otter finds a slide from every one of 137 places tried near water: 60 different banks on the starting
  map and 53 on the restored one, about half on creeks and most of the rest on the river.

  So there are plenty of banks, and trees hardly thin them out, but they are gentle: 14° is typical, only about one
  otter's length from lip to water, with level ground above. A long steep chute exists almost nowhere.

**So it slides the gentler way real otters do on such banks:** a short run on the level top, the flop, the slope, and a
glide out over the water. The run and the glide make it long enough to see. No bank is reshaped for it.

## Design

**Behaviour: `js/sim/otter-slide.js` (new)**, trait `bankSlide`. Timings and speeds both sides need: `js/data/otter-slide.js`.

- *Which banks:* a straight line within 6 tiles: level or falling all the way, at least 8° over the last half tile, no
  trunk, log, building, fire, shrub or bank stone on it, then clear water deep enough to glide in. Steeper and longer is better.
- *How often:* about every 90 days for each otter, and only when nothing more pressing is on. One to three slides.
- *Moving it:* the errand is `a.slide`, stepped by one state, `slide`: line up, run, flop, slide, glide. Each step goes
  through `stepToward`, like everything else, so wood, buildings and neighbours are handled where they always are. Its
  speed rises with the slope and dies away in the water.
- *Again, and company:* the next go is kept as `a.slideNext`, taken at the next decision. The first otter to slide may set
  the same for others within 6 tiles. Those who join don't invite more, so it always ends. They take turns: nobody
  starts while the line is occupied.
- *Shaking (0084):* no shake while another go is coming. After the last one it comes ashore wet and shakes once.
- *Interrupted:* a scare, a hunt or a fire takes the state away, and the pose lets go in a moment. The errand is dropped.
- *Bank edited, water gone, a tree planted on it:* the line is checked again as it sets off. If the ground changes
  under it after that, it stops where it is and gets up.
- *Young:* they don't start it, but may join in.
- *Saving:* neither field is saved. Loaded mid slide, it stands up where it is.
- *Random numbers:* only an otter that has the trait draws any.

**Pose: `js/render3d/animals/otter-slide.js` (new).**

- The surface it lies on is one curve: the ground, or a little under the waterline where the water is higher. Position and
  pitch are fitted to that curve under its whole length, so bank and water need no separate cases and nothing can jump.
- The body bends a little to the curve, so the belly follows the lip instead of bridging it.
- In the shader the trunk comes down onto its belly, the tail straightens behind, the neck stretches forward and the legs
  fold back. A point's share depends only on where it rests, smoothly, so seams can't open.
- The fly slot carries it in its own band. No new attribute, no new draw call.
- A splash where its chest meets the water, a few drops as it glides, from the existing batch.

## Cost

A search of a few banks every few days for an otter that is due. One number tested per vertex in the otter's own shader.

## Which otters

- **Atlanta's river otter** is the same species and should share it, but it still wears the old simple model, which has no such
  pose. It gets the trait the day it gets the PNW sculpt.
- **Amazon's giant otter: no.** It clears and tramples flat camps on the bank; sliding isn't typical of it.
- Sumatra's smooth-coated otter: no, for the same reasons (old model, not a known habit).

## Not taken

- Carving steep chutes into the banks: changes the land and the water for a two-second sight.
- Moving it by the drawing alone: a hunter, a click or a save would find it somewhere else.

## Done means

- Every slide on a real bank, ending in water, never through wood. Under 4% of an otter's time sliding, about 10% with the walks.
- Belly within 0.02 tiles of the surface on every frame, no step in height or facing at the waterline.
- Interruptions, edits, drying, young, queues, shaking, save and load covered by `tools/otter-slide-check.mjs`.
- `motion-sweep-check` no worse. Looked at in the game, close up and at play zoom.
