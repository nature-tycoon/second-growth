# 0043 Eating styles

## Rules

- Eating is drawn through shared styles chosen by what the meal is, not by species (`render3d/eating-pose.js`, used by `headPose` in `actors-ground.js`): crop, browse, tear, hand to mouth, snap; birds keep peck; fruit birds in a crown eat by `eatsFruit` (`fruitHead`: toss, chew, peck).
- Drawing only: it reads `a.state`, `a.forage.food`, `a.fruitMeal` and the browsed tile and never writes to the animal, so simulation and balance are unchanged.
- Drawing-only idle nibbling is `idleEat: 'nibble'`, never `'graze'` (`js/data/animal-kinds.js`; a grazer is also turned from the water in `sim/steering.js`).
- Fish eat through position and pitch (the snap), not the head: swimming forces the head level and fish use the head slot for body bend (`mo.bend`).
- Hanging and gripping animals pass -1 in the head slot for their grips (a sloth's leaf meal shows nothing). Benthic animals are skipped.
- Ducks afloat also tip up to dabble (`dabbleTip`, trait `dabbles`): a body pose, recorded in 0039.
- Cropping and browsing keep the head down and chew with a slow, small nod (about 0.4 Hz, `chew` in `mealHead`), not a bob every second (Cole, 2026-11-22: deer and elk heads down). Tearing at a kill keeps the quick bite.
- One neck for every grazer (2026-12-06, grazing-necks s2; `render3d/animals/neck-dip.js`): every `idleEat: 'graze'` model with an eye gets a dip measured from its own shape when built (`neckDip`), in three pieces, the same in `dipPoint` and the shader (`dipBend`, the forehand in `animatePart`, the forelegs' `hipTo` fold): the **neck** bends down along an arc over its lower `BEND` from a base low in the chest (a bend, not a hinge: a mane stays outside the curve), and only its last `HEAD_IN` behind the poll turns with the head; the **skull** (every head-part piece built on it, tagged `SKULL_Z` by `Model.add`/`m.skull`; antlers, horns and tusks always) is carried by the poll and turned with the head as one rigid piece, so a rack never stretches; the **forehand** turns nose down about the hind hips (`pitch`) while the forelegs fold by exactly what their hip drops and splay a touch (`SPLAY`), hooves staying put. The solver takes the least that puts the muzzle on the ground ahead of the forefeet, in order: neck swing (to `NECK_DOWN`), forehand (to `PITCH_EASY`), neck stretch (to `MAX_STRETCH`), forehand (to `PITCH_MAX`). Never a per-species branch: a builder's mane, crest, beard or nape hair laid along the neck passes `neck: true`, a builder with its own head sets `m.skull` round it. Before, the head's turn faded out over the upper neck: antlers behind the poll were dragged back into blades and necks stretched up to 70% (Cole, 2026-12-06). Per frame `reachPose` (after `slopePose`) aims it at the ground or water surface under the muzzle with the body's pitch (`reachFor`); the head slot carries `DIP_SLOT + r` (over 1.5), anything else is the old nod. Fights keep the old nod (`st.dipMode`, so `headReach`/SPAR_FIT hold); switching, the head comes up first. An antlered male keeps his doe's `neckWidth` (no thicker neck in `male`): a stag's thicker neck bent down bunched into a stubby lump under the head (checked). While dipped the drawn stride shortens (`DIP_STRIDE`, 45% at r 1), so a graze-walking foreleg never swings into the face, and the steps quicken by the same factor (`dipQuick` in actors-ground.js), so hooves never skate: change both together. `dipPoint` mirrors the shader: change both together. Elephants opt out (`neckDip: false`: trunk). Checks: `node tools/muzzle-reach-check.mjs` (headless: muzzle on the ground, skull and racks rigid on males too, no mane on the skull, limits), `node tools/muzzle-reach-probe.mjs [maps]` (in-game gap); shots `node tools/animal-shots.mjs <map:key> <dir> <tag> --pose=crop`.
- Ears ride the head (2026-12-06, ears-watch-mist s1; Cole: rabbit ears stuck when they bent down, as the antlers were). Every ear on the head part is a skull piece: `pinna`/`pinnaAt` always pass `skull` (and tag `ear` for the check), and a builder with its own head sets `m.skull` round it (rabbit, hare, vole, squirrel, capybara, tapir, Sumatran elephant), leaving neck tubes and manes outside. The old nod (no dip: rabbits, rodents, fights, alert, bugling) turns skull pieces fully about the head's pivot and fades only the neck behind it (`aPivot.z > 0.5` in `animatePart`), the rigid turn `headReach` and the sparring check already assumed. Check: `node tools/ear-ride-check.mjs` (ears on the skull, rigid through the dip, none in the ground with the head down; shots in docs/ideas/2026-12-06-ears-watch-mist/shots).
- Ears by mood (2026-12-11, backlog s7; `render3d/animals/ear-mood.js`): every pinna ear on the head turns about its own root (model-core `pinna` stores the root in `aExt` and the axis in `aExtN`, `EAR_FLAG` long: a head piece never uses its second placement) by the instance's `aEar` [back, turn, swivel], in the shader's `earTurn`, run first in the head branch so the nod or dip then carries it (ears still ride the skull). Moods by state, not species (`earMood`): flat (a freezer, trait `freezes`), run, fight, hunt, alert (`alertT`), graze, rest, calm, with a flick of one ear now and then when calm; the tip held between `EAR_FWD` ahead of upright and `EAR_BACK` behind. Trait `earMood` scales it (bears, rodents less). `earPoint` mirrors `earTurn`: change both together. Not on canopy climbers' grips rig (attribute budget); the far model loses the mark (ears still). Check: `ear-ride-check` (marks, every pose out of the neck and the ground, shader order); review `animal-closeup-review.html?ears=alert|run|flat|graze|fight|hunt|rest|calm&swivel=0.9`.
- Rabbits and hares graze with the dip (they lacked an eye point: `m.eyeSpot`, which `neckDip` takes when there's no `eyeAt`). Hunters bend to drink (trait `drinkPose`: felines 'crouch', canids, hyena, bears 'bend'): they get a dip used only while drinking at the water (`headPose` puts `dipMode` to nod otherwise, so stalks, kills and fights are unchanged); a cat also folds all four legs (`st.crouch` 0.75). Checks: `muzzle-reach-check` (drinkers and a cat's crouched reach), review `pose=drink`.
- Check: `tools/animal-closeup-review.html?pose=crop|browse|hand|snap`; cost `node tools/play-profile.mjs serengeti high 1`.

- A grazer on its knees (trait `kneelsToGraze`, 0066) is pitched so far nose down that its muzzle is under the grass with the head as it is: `reachFor(d, target, pitch, true)` lifts the head instead (r below 0, the old nod up, from `d.nods`, measured in `neckDip` as the shader's nod about the head's pivot). Only kneeling asks for it, so a high bank still never lifts a standing grazer's head (`muzzle-reach-check` checks both).

- For the PNW coyote, keep the height-dependent shoulder slide and crest weights together in `dipPoint` and `dipBend`. Check the side and three-quarter views halfway down and at full reach. A constant slide introduced a kink behind the ears even with the muzzle on target. The nape's `lift` peaks halfway down and is zero at both ends: it carries the crest over the back of the skull instead of through it, which squashed edges to under a hundredth of their length. After any change to these weights run `bobcat-drink-browser-check` (no edge past 5 times) and compare the outline behind the ears with the last approved one; passing the check alone once left a dent there.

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
