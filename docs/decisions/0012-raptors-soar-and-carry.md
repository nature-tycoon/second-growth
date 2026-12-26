# 0012 Raptors soar, and carry off what they can lift

## Rules

- Soaring is flight style `soar` (`flightBout` in `sim/bird-flight.js`: `def.soar` implies it, plus the vulture kind and the bald and serpent eagles): an idle, fed bird circles open ground, the circle drifting slowly (`SOAR_DRIFT`, within `SOAR_RANGE` of where it began, decision 0059); a hungry `def.soar` bird hunts or searches from the soar, a hungry soarer without `def.soar` (the eagles) ends it and hunts or fishes as before. Ease altitude, never clamp it.
- A soaring bird steers for a point `SOAR_LOOK` (0.35 rad) round its circle ahead of where it is (`soarStep`; a seabird's `watch` circle in `fishing.js` does the same), never for a point one step ahead: `stepToward` turns the heading only for a target over 0.02 tiles away, and at watch pace a step is less, so a hawk circled tail first. `bird-behavior-check` tests heading against flight at 0.002 days a step; `SPEED=4 node tools/motion-sweep-check.mjs` runs the sweep at watch pace (`tailFirst`, limit 0, any flier).
- A soarer on its circle leans `SOAR_BANK` (0.35) into it, its circle's way round (`flightPose` in `render3d/actors-fly.js`); other fliers bank by their turn rate. Travelling, a `flightStyle: 'soar'` bird (raptors, vultures, secretary bird, owls, hornbills) beats a few times and glides on level wings, on the wing clock (drawing only, 2026-11-27). The sim's `soarStep` still owns the wings while it circles.
- After a catch, `carryCatch` (`sim/bird-behavior.js`) decides: prey listed in `def.carries` (or any juvenile) is mantled and carried to a perch within 10 tiles; heavier prey is eaten where it fell; a heavy fish is dragged to the bank. The data contract checks that `carries` names only prey the species hunts. A bird with trait `talons` (raptor and owl kinds) and no `carries` list goes by weight (2026-12-06): it lifts prey up to `LIFT` (0.6) of its weight (`preyWeight`: `def.kg` when both have it, else the cube of their lengths), else eats it where it fell, or drags it low from the water to the bank (a peregrine with a mallard). Its hunger runs on through the longer meal, less a day (`a.prey.hungerRuns`), so kills per year stay what the balance assumed (0014). While it eats a held catch it mantles over it (`mantlePose`, wings out on standing legs), tears with a pluck every `PLUCK` seconds and looks round (`pluckHead` in `eating-pose.js`), and each pluck throws up a few feather or fur flecks in the prey's colours (`pluckTug`, fx `down` in `scene.js` drawTrails); drawing only.
- Owls (trait `gulps`) swallow light prey whole (2026-12-07): up to `GULP` (0.25) of their weight by `preyWeight` (a vole, dormouse, chipmunk, toad, woodrat; not a squirrel or rabbit), in a short meal (1.5–3 days). An owl's meal of anything 14 long or less stays that short even when it tears it (a squirrel), so its kills per year don't change (0014). `a.prey.gulp` and `a.prey.T` (the meal's length) are set in `eatHere`; the drawing goes by how far through the meal it is (`gulpU` in `eating-pose.js`): grip, two or three head tosses, a gulp, the catch hanging head first from the bill and going in (`drawCatch`, `GULP_BACK`, `GULP_RISE`). No pluck, no puffs, no feather ring. Bigger prey is torn as hawks do.
- Where a plucked meal ends (`state` `feed` with `a.prey` gone), `render3d/feather-rings.js` leaves a ring of feathers (bird prey) or a tuft of fur (mammal) in the prey's colours, thinning out fleck by fleck over `LIFE` (15–20; real plucking posts last a week or more) game days; a meal on a perch (`a.perchedAt` here and drawn above the ground) drops a few below it. Fish and gulps leave none. Drawing only, never saved: one instanced mesh, `RINGS` (24) × `PER` (14) at most, oldest first out, no draw call with none or when zoomed out (`NEAR_PPU`; always at eye level), matrices rewritten only when a fleck comes or goes. It watches every agent every `SCAN` frames, so a meal off screen still leaves its ring.
- `a.prey` is drawn in the talons and under the feet, never longer than 0.85× the bird.
- A hunt on the wing is `sim/raptor-swoop.js` (`onTheWing`; 2026-12-25): approach, `circle`, dive (`rush`), `climb` out of a miss, `leave` for a perch once it lets go. Every phase flies by `flightStep`, with a speed and line of its own (`H.v`, `H.line`, or `a.carry.v`/`.line` laden) that change at limited rates. Never set a hunting bird's pace, heading or place directly, and never end its hunt in the air: `breakOff` flies it to a perch.
- `a.stoop` is how far down the dive is: it only rises in the dive, at most `FALL` a day, and eases back as the bird climbs away. The drawing lays the dive's height on it, from where it broke off to the prey as drawn (`swoopHeight` in `actors-fly.js`), so it is down when it strikes at any speed of play. Birds that fish (`fishing.js`) run their own `a.stoop` and don't use this.
- After a strike it mantles or eats on the ground where the prey was (`birdGround`), not up in the crown over it, and its last speed runs out along the ground.
- A flier catches only once `a.stoop` reaches 1 (the dive reaches the ground over its prey). A raptor hunting from a perch (`hunt.perch`) drops on once it faces its prey. Prey already running when the dive's warning comes runs on (`alarm`): restarting its look back at the hunter spun it half round and back. `carryCatch` mantles by where the prey was.
- Vultures find carrion through `scavenge` (fliers, 40 tiles, checked every half sim-day), then `circleDown` spirals them over it; circling claims no meal, landing feeds through `feedAt`. `circleDown` is only for soaring birds with no prey; hawks and eagles never circle down.
- Catch odds, hunger and population ecology are unchanged by carrying.
- A bird of prey hunts only the young of prey more than `BIG_KILL` (3) times its own weight, both by adult `kg` (`tooBigToKill` in `canHuntPrey`, `sim/animal-life.js`; 2026-12-12). Prey without a `kg` is never too big, so give both sides a `kg` where a raptor's diet names big prey (Sumatra's serpent eagle 1.5 kg on pythons 50 kg and monitors 20 kg). Before, serpent eagles killed 8-15 grown pythons and 13-27 grown monitors in 15 years. Being off the list also means the grown prey doesn't flee that hunter.
- Trait `hovers` (the buzzard, 2026-12-06): for the last `HOVER_T` of the hunt's `circle` phase it stops wheeling and hangs where it is, turned to the prey (`H.hover`), then stoops from the same distance as before, so catch odds don't change; drawn beating hard, body raised (`HOVER_PITCH` in `flightPose`). Species without it are unchanged.
- Checks: `tools/raptor-swoop-check.mjs` (whole hunts frame by frame: no jump in place, height, heading or pitch; `TRACE=owl,1,5` prints one), `tools/bird-behavior-check.mjs`, `tools/bird-flight-check.mjs`, `challenging-ecology-check`, `scavenger-arrival-check`.

## History

2026-12-25. Cole: "The owl and hawk swooping is really glitchy, birds shouldn't change position so rapidly." Each phase of a hunt on the wing had set its own pace and faced its new goal at once. In a frame an owl changed speed by 3.9 times its pace and faced 2.5 radians off its way; a dive took a third of a second, too short for the drawn height to follow, so prey was taken from 3–4 tiles overhead and the bird then sank straight down onto the spot; its nose nodded as it climbed out of a miss. Now a dive takes about 0.7 s at normal speed. Catches per hunt (250 hunts for each raptor and prey) moved by 0–5 points (a harpy on a sloth 8), and a hunt takes about 0.6 days longer.

Decided 2026-10-18 by Cole.

### Context

Hawks only perched, hopped between trees and wheeled for about a second before a stoop, though the field guide says the red-tailed hawk "circles over open country". After a catch, the prey vanished and the bird "ate" for about a second with nothing in its feet. A fish taken over water vanished in mid-air.

### Decision

- **Soaring** (`def.soar`, the two hawks). An idle, fed hawk sometimes picks open ground near it with suitable habitat, and circles over it for 20–40 s on a 2.5–4 tile radius. It flies higher than ordinary flight (alt up to 1.6), holds its wings out with a short flapping bout now and then, and leans into the turn (`SOAR_BANK` in `render3d/actors.js`). A hungry hawk breaks off and the hunt starts from up there. Flight and hunting now ease alt down from above 1 instead of clamping, so it doesn't jump.
- **Carrying** (`def.carries`, every raptor and owl that hunts). After a catch, `carryCatch` in `sim/bird-behavior.js` decides what happens:
  - Prey it can lift: listed in `carries`, or a juvenile of any species. On open ground it mantles over the prey for about a second, then flies low and slow with it to the nearest perch within 10 tiles and eats it there. With no perch in reach it eats on the ground. A fish, or a monkey taken in a crown, is lifted in one movement.
  - Prey too heavy to lift is eaten where it fell. A fish too heavy to lift is dragged low across the water to the nearest bank.
  - Owls swallow small prey (length ≤ 14) whole in 1.5–3 s. Hawks, eagles and falcons pluck and tear for 4–8 s plus a little more for bigger prey.
  - `a.prey` is drawn in the talons in flight (a fish level, back up) and under the feet while it eats. It is never drawn longer than 0.85× the bird, because the display boost on small animals would otherwise hand a hawk a vole its own size.
- What each species can lift as an adult (roughly half its own mass or less, from field accounts):

| Predator | Carries | Eats on the ground / drags |
|---|---|---|
| Red-tailed hawk (1.1 kg) | vole, garter snake | brush rabbit |
| Great horned owl | vole, squirrel, rabbit | |
| Bald eagle | cutthroat trout | coho (dragged to the bank) |
| Barred owl | chipmunk, toad, peeper | |
| Red-shouldered hawk (0.6 kg) | chipmunk, toad, anole | rat snake |
| Harpy eagle | sloth, howler, spider monkey | |
| Laughing falcon (0.6 kg) | young boas and iguanas only | adult boa, iguana |
| Barn owl | woodrat | |
| Crested serpent eagle | flying frog, young pythons and monitors | adult python, monitor |

- The data contract checks that `carries` only names prey the species hunts.

### Consequences

- Catch odds, hunger and population ecology are unchanged. On the Hollis restore run over 3 seeds, hawks, owls and their prey stay within seed noise.
- Herons, kingfishers and otters still eat on the spot. Adding them would be a separate change (in reality they carry fish in the bill).
- `tools/bird-behavior-check.mjs` covers the carry table, the mantle → carry → perch → eat sequence (including a save made mid-carry), eating on the ground, owls swallowing whole, and the eagle with trout and coho.

### Amendment 2026-10-20: the catch comes at the bottom of the dive

Cole saw hawks "picking a vole out of the top of a tree" and flying to another tree to eat it.
A flier caught its prey as soon as it was within half a tile horizontally, whatever its height,
and the drawn drop (`a.stoop`) came from distance alone. A hawk perched beside a vole, or right
above one, took it at crown height. The mantle check also looked at the hawk's tile (a tree) instead
of the prey's, so it lifted straight off to another tree. In a PNW community every raptor and owl
catch (9 of 9 hawk, 12 of 12 owl) happened before the dive was finished.

Now, in `huntStep` (`sim/animal-life.js`):

- A flier catches only once `a.stoop` reaches 1. The dive reaches the ground as the bird comes over
  its prey and falls at most 8 per sim-day (about a quarter-second on screen).
- A raptor that starts a hunt from a perch (`hunt.perch`, set in `startHunt`) drops straight on
  instead of circling first.
- `carryCatch` mantles by where the prey was: on the ground, not a fish, not a tree animal. The lift
  starts from low altitude.

Catch counts held (hawk 9 → 9, owl 12 → 14). `bird-behavior-check` covers a hawk and an owl perched
beside a vole and a hawk directly above one. `challenging-ecology-check` gives fliers up to four
steps to finish the dive on contact.

### Amendment 2026-10-22: vultures soar, and circle down to carrion

Cole asked for vultures to circle carrion using the soar. The white-backed vulture (Serengeti) now
has `soar: true`, and the soar gained one variant for scavengers rather than a separate system:

- A fed vulture soars at the same 35% as the hawks in `birdChoose`. A hungry one with no carcass in
  reach goes up and searches from the soar. A hungry vulture checks for a carcass every half
  sim-day whether it is soaring or perched (`scavenge`, unchanged: fliers find carcasses within
  40 tiles), so a rest in a tree no longer holds it back for 5–12 days.
- Its speed went from 1.4 (slower than a walking wildebeest) to 3, the same as the hawks and
  eagles: a Gyps glides at 50–60 km/h.
- It flies straight to the carcass as before, then `circleDown` (`sim/bird-behavior.js`) spirals
  it down over it: radius 1.4–1.8 tightening to 0.8, altitude from flight height to near the
  ground, at 1.5× the soaring pace: about one turn in 1.8–2.2 sim-days (about 3 s on screen). It then lands and takes a meal through `feedAt`, as any scavenger does on arrival.
- It breaks off if the carcass is eaten out or decays while it circles, and circling claims no
  meal. The info panel says "Circling down to a carcass".
- Hawks and eagles (which hunt) never circle down; `circleDown` is for soaring birds with no prey.

In `scavenger-arrival-check` the vulture 38 tiles out now feeds on day 14.65 of a 33.49-day
carcass (26.80 before any of this). Cole asked for arrival as soon as possible, or more vultures
if that's realistic. Density was left alone: the game already allows one vulture per 8 grazers
(`needsPer`), far denser than the real Serengeti, and the slow arrivals came from flight speed
and perching. In two-year Serengeti runs with herds, lions and hyenas placed by hand, vultures
held at 2–4 and spent about 2–3% of their time feeding (0–0.2% before). The passing black-vulture flocks (Chinandega)
already glide in `bird-passage.js` and are unchanged. `bird-behavior-check` covers the search
soar, at least a full turn over the carcass, the descent, the single meal on landing, and a
perched vulture leaving at once for a carcass.

2026-11-14 (ideas batch water-fixes, session 5). Cole: the red-tailed hawk sometimes soars
backwards. The soar chased a point on its circle one step ahead of the bird. At watch pace a step
is about 0.018 tiles, under the 0.02 `stepToward` needs before it turns the heading, so the
heading froze while the bird went on round its circle: 369 of 2108 soaring frames tail first on
PNW (seed 1987, watch pace), none at normal speed, which is why the motion sweep never saw it. It
now aims 0.35 rad ahead round the circle from its own angle; the circle it flies is about 6%
tighter (r cos 0.35). After: 4 single drawn frames in 4393 off by over 110°, none in the simulation.
The new `tailFirst` count then found the reef's noddies (23 frames in 1000) and boobies tail first
at normal speed while circling over a fishing spot (`seaFishing` 'watch', a point moving round at
its own rate that the bird caught up with); that circle now steers the same way, and both read 0.
