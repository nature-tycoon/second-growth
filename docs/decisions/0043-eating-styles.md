# 0043 Eating styles

## Rules

- Eating is drawn through shared styles chosen by what the meal is, not by species (`render3d/eating-pose.js`, used by `headPose` in `actors-ground.js`): crop, browse, tear, hand to mouth, snap; birds keep peck; fruit birds in a crown eat by `eatsFruit` (`fruitHead`: toss, chew, peck).
- Drawing only: it reads `a.state`, `a.forage.food`, `a.fruitMeal` and the browsed tile and never writes to the animal, so simulation and balance are unchanged.
- Drawing-only idle nibbling is `idleEat: 'nibble'`, never `'graze'` (`js/data/animal-kinds.js`; a grazer is also turned from the water in `sim/steering.js`).
- Fish eat through position and pitch (the snap), not the head: swimming forces the head level and fish use the head slot for body bend (`mo.bend`).
- Hanging and gripping animals pass -1 in the head slot for their grips (a sloth's leaf meal shows nothing). Benthic animals are skipped.
- Ducks afloat also tip up to dabble (`dabbleTip`, trait `dabbles`): a body pose, recorded in 0039.
- Cropping and browsing keep the head down and chew with a slow, small nod (about 0.4 Hz, `chew` in `mealHead`), not a bob every second (Cole, 2026-11-22: deer and elk heads down). Tearing at a kill keeps the quick bite.
- Grazers lower the whole neck (2026-12-05, `render3d/animals/neck-dip.js`): every `idleEat: 'graze'` model with an eye gets a dip measured from its own shape when built (`neckDip`: neck base low in the chest, poll behind the eye; the neck bends down along an arc over its lower `BEND` of its length, a bend and not a hinge, so a mane stays on the outside of the curve; never steeper than 1 rad below level; the head turns back at the poll, blended in up the neck (`HEAD_IN`) so the whole jaw turns with it; the body's front-top ahead of the withers bends with the neck; the neck stretches only where it must, more for a short neck whose muzzle would land among the forehooves, `AHEAD`), so the lowest head point meets the ground in front of the feet. A hinge with pivots blended by height sheared manes into a tent or a semicircle, and a blend through the jaw bulged horses' jowls (Cole, 2026-12-05). Per frame `reachPose` (after `slopePose`) aims it at the ground or water surface under the muzzle with the body's pitch (`reachFor`); the head slot carries `DIP_SLOT + r` (over 1.5), anything else is the old nod. Fights keep the old nod (`st.dipMode`, so `headReach`/SPAR_FIT hold); switching, the head comes up first. `dipPoint` mirrors the shader branch: change both together. Elephants opt out (`neckDip: false`: trunk). Checks: `node tools/muzzle-reach-check.mjs` (headless), `node tools/muzzle-reach-probe.mjs [maps]` (in-game gap).
- Check: `tools/animal-closeup-review.html?pose=crop|browse|hand|snap`; cost `node tools/play-profile.mjs serengeti high 1`.

## History

Status: accepted, 2026-11-08 (wave 2, session 5)

### Decision

Every animal that has a meal in the simulation is drawn eating it, through a few shared styles
chosen by **what the meal is**, not by species (`render3d/eating-pose.js`, used by `actors.js`):

| Style | When | Pose |
|---|---|---|
| crop | `forage` on grass, seeds, insects, fruit or dung | head down, nodding with each bite |
| browse | `forage` on `browse` or `leaves` | a shrub: head about level; a tree: head reaching up; a tug as it strips |
| tear | `feed` (a catch or a carcass, 0030) | head down, pulling back hard every so often |
| hand to mouth | a monkey or ape at a fruit meal (`primate` state) or a leaf meal (`forage` on `leaves`) | the existing `feedingPose` arm with the morsel |
| snap | a fish or reef animal at a `forage` meal or a catch (`feed`) | a short dart forward; nose-down at algae, coral, sponge, seagrass |
| peck | ground birds (`a.bird.kind === 'forage'`, 0030) | unchanged |

Drawing only: it reads `a.state`, `a.forage.food`, `a.fruitMeal` and the browsed tile, and never
writes to the animal, so the simulation and balance are unchanged.

Two cosmetic additions have no meal in the simulation behind them:
- **Nibblers** (`NIBBLERS`: turtles, ostriches, ground hornbills, beavers, ducks) dip their heads
  now and then while standing, the same idle rule grazers already had (`GRAZERS`).
- **River fish** (not reef) pick at drift now and then while idle.

### Gotchas

- `GRAZERS` lives in `sim/steering.js` and also sends grazers back to water, so drawing-only
  additions go in `NIBBLERS`, never `GRAZERS`.
- Swimming forces the head level (`swimming ? 0`), and fish models use the head slot for body
  bend (`mo.bend`), so fish eat through position and pitch (the snap), not the head.
- Hanging and gripping animals (sloths, canopy walkers) pass -1 in the head slot for their grips,
  so a sloth's leaf meal shows nothing (see s5.md).
- Benthic animals (urchin, sea cucumber) have no head to show and are skipped.

### Check

`tools/animal-closeup-review.html?pose=crop|browse|hand|snap` shows each style on any species.
`node tools/play-profile.mjs serengeti high 1` before and after (2026-11-08, on battery):
animals drawing 0.25 / 0.21 ms before, 0.28 ms after, in the noise.
