# Shaking off water (PNW)

A black bear, coyote, river otter or raccoon that has swum or waded deep steps out onto the bank, stops,
shakes from head to tail with a little spray, and carries on where it was going.

## What is there now

- `waterline.js` gives the drawn water level and the ground, so depth at any point is known. Nothing records that
  an animal has been in the water. `wet` in the code always means ground.
- `tree-rub.js` and `bear-rub.js` (0082) are the pattern: a state in `ANIMAL_STATES`, a pose laid over the finished
  animal in the shader, its amount in the fly slot.
- `footfall.js` already draws water drops in one batch.
- Measured (four of each animal, two restored farms, a year): a raccoon or otter comes out of water that covers most
  of its legs about 4 times a year, a coyote or bear less than once. Routes keep land animals out of the water.

## Design

**Behaviour: `js/sim/water-shake.js` (new).** Trait `shakesWater`: the height of its belly, in body lengths.

- *Wet enough:* water over 0.6 of its belly height for 0.2 days in all. Paddling at the edge doesn't count.
- *Where:* the first place within 2 days of leaving the water where its nose, middle and tail are all on dry ground,
  the slope along it is gentle and it is clear of trunks. On a steep bank it walks on up first. No such place in that
  time, and it has dried: no shake.
- *When:* only while walking calmly or standing idle. Never while hunting, fleeing, drinking, resting, leaving or alert.
- *How often:* at least 6 days apart, so an otter in and out all day, or a creek crossed and recrossed, gives one shake.
- *How long:* 1.45 days (2 s at normal speed): a moment to plant its paws, the shake, a moment after.
- *Then:* its path is kept, so it walks on to where it was going. It is a pause, not a new errand.
- *Interrupted:* a scare, a fire, a hunt or rising water ends it at once. The twist fades in a tenth of a second.
- *Young* shake too, and catch up with their mother afterwards.
- *Saving:* the shake isn't saved. Loaded mid shake, it walks on.
- No random numbers at all, so no other animal and no other map changes.

**Pose: `js/render3d/animals/water-shake.js` (new).** One twist for all four, applied after the walk.

- Each cross-section turns about the animal's long axis. The turn starts at the head and runs back to the tail, each
  part a little behind the one in front.
- It fades to nothing down the legs, so paws can't move. It depends only on where a point rests, smoothly, so seams
  can't open.
- One line of measurements per animal: axis height, neck, legs, tail, how far each part turns.
- The fly slot carries progress, the number of twists and a strength, in its own band below -9000. No new attribute.
- The number of twists follows the game speed, so it is never a blur at Fast.

**Spray:** drops thrown off the back to both sides, in the existing batch.

## Cost

The simulation looks up the water level for a handful of animals near water. The shader tests one number per vertex
in four programs, and drops share a batch capped at 400.

## Not taken

- Four separate poses, or Blender clips: more work, and four things to keep right.
- A wet, darker coat: a good follow-up, but it touches four coat shaders.
- Making bears and coyotes swim more, so it shows more often: a change to how they travel, for Cole to decide.

## Done means

- Every shake follows a real soaking, on dry ground, at least 6 days after the last. Under 5% of any animal's time.
- Paws move under 0.002 tiles in the shader, edges stretch under 35%, on every level of detail of all four.
- Scares, fire, hunting, flooding, saving and loading all covered by `tools/water-shake-check.mjs`.
- `motion-sweep-check` no worse. Looked at in the game, close up and at play zoom.
