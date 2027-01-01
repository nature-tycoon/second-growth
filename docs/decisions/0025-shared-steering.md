# 0025 Shared steering: animals share space and face what they act on

## Rules

- Where the order lives (2026-11, fix 8): intent in `sim/wildlife-intent.js` (what next, hunts, routes: `chooseTarget`, `pathTo`; water trips in `wildlife-water.js`), steer and move in `sim/wildlife-move.js` (`walkStep`, and `stepToward`, which takes each mode's step from `reefToward`, `riverFishStep` or `groundStep`), spacing and settle at the end of `Wildlife.update` (`sim/animals.js`, the coordinator). Numbers, the salmon run and beavers are `wildlife-population.js`, `-salmon`, `-beavers`; shared bits `wildlife-shared.js`. Each part is a class copied onto `Wildlife.prototype`, so callers still say `wl.stepToward`: add a method to the part it belongs to, not a new part per behaviour.
- Drawing: `Actors.update` (`render3d/actors.js`) runs every animal through the same named steps in one fixed order; a step belongs to a mode (`actors-ground.js`, `-climb`, `-fly`, `-swim`, `-reef`) or to everyone (`actors-common.js`: set-up, `crownTile`, `turnBody`, `bodyPhase`, `finishAnimal`) and reads and writes the animal's record `c`. Put a new pose in its mode's step and keep the order: the drawn result depends on it to the bit. `drawnHeight` (actors.js) picks the height by mode, first match wins.
- One order for every ground animal, every step: intent → steer and move (`spacing.steer`, `steerAround`, then `resolveStep`) → spacing shoves (`AnimalSpacing.separate`) → settle (`sim/steering.js`: drinkers face water, standing bodies pushed out of wood, squeezes ended, walkers off water).
- Hunts, flight, bouts, play and approaches move only through `wl.stepToward(a, tx, ty, sp)` (or `smoothWalk`); never write `a.x`/`a.y` directly. A new paired action (pack kill, mother and young) needs a validated spot, a tolerance and a timeout, like bouts (`squareUp`, `sparAt`).
- One facing: `a.heading` (radians, x east, y south) is the only field for which way an animal faces; never add another. Behaviours set it through `facePoint` or turn it at `turnRate(def)` (`steering.js`: species `turn` in its data, else by size and move type); flight (`FLEE_TURN`), a chase (`hunt.line`) and a bout (`sparHeading`) keep intent lines that feed it. Old saves map `hd`, `orientation`, `facing`, `walkHeading` (and a patrol's vector `heading` → `patrolDir`) in `oldFacing`.
- Drawing turns every animal and visitor through `turnToward(st, target, TURN.x, k, max)` (`actors-common.js`), once a frame: kinds differ only by target (heading, cling bark, munch, branch) and `TURN` pace. A new special case is a target or a rate, never another `st.yaw =`. An about-face (over `ABOUT_FACE`, 2.8 rad) within about a second of the last goes back the way that one came (`st.about`, `aboutLast`, `aboutClock`); turned the same way twice it drew a full spin (a coho stopping to face upstream and setting off again, motion-sweep `spin`, 2026-11-14).
- Reef animals move only through `reefStep(w, a, dist)` (along `a.heading`, never out of their water): swimming, gliding, hovering and reef chases.
- Bodies are capsules along `a.heading` (`animalRadius / 0.65` long), plus a rack disc for antlered males, capped at `KEEP_MAX`. Antler clearance is body shape, never a wider round radius. `inWood` takes the heading.
- `settle` pushes a body out of wood only in standing states (`standsStill` in animal-positioning.js: `idle`, `feed`, `forage`, and a family lead stopped mid-walk to wait, `a.waitFam`): a new standing state must be added there, and spacing reads the same helper. Facing a trunk square on, its body line through the centre, `settleBody` pushes it sideways off its own line, the other side if that can't be stood on (a coati stood in a trunk for good, 2026-11-21).
- Water: `DRY_FOOTED` small animals (`animal-terrain.js`) never enter marsh or creek. Other land walkers may wade across, but no route, rest or drink spot ends on water (drinkers stand by the drawn waterline, 0091). A new target selector must exclude water tiles for move `ground`, or `settle` keeps walking animals off them (and `pathTo` there is only cheap because none do).
- Herds keep `HERD_ROOM` (0.85 of two lengths) when grazing or resting (`herdRoom`, `restSpot`); drinkers and a calf by its mother are exempt. Flight turns at `FLEE_TURN`, also when cornered.
- Grazers are the `idleEat: 'graze'` trait (`js/data/animal-kinds.js`, by kind, a species may override); the head-up rule lives in `steering.js`: an idle grazer with water behind it keeps `a.headUp`. `headUpKey` must be cleared whenever the animal isn't an idle non-drinking grazer. Drawing differences (floats, alwaysFlying, sitsInCrowns, crownHeight, hops, climb) are traits too: ask `trait(def, name)`, never `kind ===`.
- `spacing.steer` brakes behind one in the lane it actually walks (turned aside by up to `STEER_VEER`, which `smoothWalk` caps its veer at too), never for one on the straight line to its target that it is already stepping round, nor for one standing still on the ground (`idle`, `feed`, `forage`: it edges round at 0.65 pace; braking behind one held followers at a crawl, queued nose to tail, 2026-11-19); it steps round one coming at it on a chase or in flight (it won't give way: a hunting bass shoved another backwards up a creek).
- Hemmed in, a walker never presses on for seconds (2026-11-20). Touching one standing right in front of it (`spacing.standingAhead`, ground or water): a follower on the ground stops there and drops its slot (herd room then spreads them; not in water, where a pod stayed clumped); any other walker goes round after `a.pressT` 0.7 days (`recoverMovement`; not a herd swimming its river crossing). A smooth walker touching others with no progress for a day re-routes (`recoverMovement` at `stalled >= 1`, walks only, not crossing swimmers; else 3). A step clipping a blocked tile corner slides along the wall by its clear x or y part, turning toward it (`smoothWalk`). Settle walks a land walker off water to a dry tile with a free spot, chosen afresh, leaving a thirsty one's bank spot to `walkStep` (a stale `restSpot` made it flip walk and idle on the spot). This replaces edging at 0.65 for a follower already in contact; `steer` still edges round before contact. Measure crawl over many seeds: `node tools/herd-crawl-probe.mjs [maps]`.
- New `Animal` fields are declared on `Animal`: `drinkFrom`, `sparSince` (saved), `fleeHd`, `settleKey`, `headUp`, `headUpKey`, `detour`, `pressT` (not saved). `walkPath` runs `resolveStep` after a pivot too.
- Drawing: stride follows ground covered (`render3d/stride.js`, `groundPace`); `node tools/gait-pace-probe.mjs` (walking states only: idle, feed and forage stand still and aren't counted). Planted feet (2026-12-13): shared-builder quadrupeds that walk (`mo.stride` = model units per cycle, `quadrupedModel`) step in the shader instead of swinging: four beats at a walk, diagonal pairs at a trot, the paw level and still through stance, lifted only on the return (`uStride`, 0 for every other model); the leg clock follows actual travel over `mo.stride` (capped at 1.35x the clock's own tick, never above it at a sprint) and still times `dipQuick`. `nice -n 15 node tools/ground-stride-browser-check.mjs` reads the soles back from the real shader: each foot plants and lifts, under 4% slip, none sunk.
- Baked runs (elk, black-tailed deer: `animals/elk.js`, 2026-12-26): the hooves follow the ground, so slow ground with one long stride is slow motion. A rig with a `canter` keeps its beat (`rig.beat`, 1.8 strides a second for the elk) and shortens the stride instead: `runGait` picks how far it opens to the gallop, `rigStride` is the one stride length, and both must match `elkMove`'s blend (gait 1 walk, 1.35 canter, 1.7 gallop). A rig without one stays at 1.35. `tools/elk-studio/canter.mjs` adds the clip, after every `pack.py`. Measure any large runner with `node tools/run-cadence-probe.mjs [species]`; `tools/run-strip.mjs` pictures a stride.
- Turning with the feet (2026-12-26): everything on two or four feet (`mo.steps`, animal-model.js; not the `canopyFeet` climbers, whose programs have no attribute to spare, nor primates, whose body the climbing pose turns) steps round as it turns. `turnSteps` (stride.js) runs the leg clock by how far the feet travel round the body, and `st.turnQ` (−1..1) is the share of the step that is turning. It shares the fourth number of `aEar` with the head's lead: write it only through `packTurn`, read it only through `turnQ()`. In the shader `walkShare()` shortens the step's fore-aft part and `stepRound()` carries the planted leg back round the body by just what the body turned. A new kind of leg needs both, on the same `stepD` (0 at mid-stance, falling at one a cycle). `steppedTurn` (actors-common.js) caps the drawn turn to what steps can carry: never lift that cap for a mode without checking its legs, and nothing drawn may assume the body already faces `a.heading` (a meal waits for `aligned`). Shader text that differs by `motion.*` needs that field in `customProgramCacheKey`. Checks: `turn-step-check` (fails if a kind of walker swivels on still legs), `turn-step-browser-check` (the real soles stay put); `node tools/turn-strip.mjs out.jpg map:key` films a quarter turn.
- The turning functions (`walkShare`, `stepRound`, `turnQ`) are left out of a `canopyFeet` shader, so guard every use in animal-material.js. One unguarded line left the howlers, spider monkey, sloth, capuchin, langur and orangutans undrawn (2026-12-26). `node tools/animal-shader-check.mjs` reads every animal's shader on every map for a function it lacks.
- The head and neck lead the turn and the trunk bows (`animals/turn-bend.js`, 2026-12-26): `st.lead` (`leadTurn`, actors-common.js) eases toward where the animal is about to face. The bend is weighed from the resting pose and is zero at the hips and shoulders, so it never moves a planted foot: keep it so. The skull and all it carries turn as one piece; the elk's and deer's own bones say what is skull, since a bull's rack sweeps back over his shoulders. A new model needs only its leg pivots, neck pivot (part 8) and eye position. Traits `turnNeck` and `turnSpine` lessen it (a shell doesn't bow). Anything placed at the drawn head from the processor must allow for `st.lead`. `turn-step-browser-check` holds the feet, the antlers, and the head's direction both ways.
- Check: a pure move between these files must leave every seeded output identical (`sim-rng-check`, `motion-sweep-check --report`, `perf-guard-check`, seeded `balance-sim`). `node tools/motion-sweep-check.mjs [--report]` (snaps, wobbles, spins per species) and `node tools/animal-steering-check.mjs [--report] [maps]` (reliable only at its default seed); with ground-obstacles, animal-positioning, clustering, life, turning, home-range checks and seeded `balance-sim restore 15` on 8+ seeds.

## History

2026-10-31. Cole's reports: herds fleeing a predator move awkwardly; wildebeest and zebra stand
too tightly; animals shouldn't run into each other unless they mean to (play, a hunt, a fight, a
panicking herd); since trunk avoidance (0023) rutting elk clash antlers with a rump and deer no longer
meet head on; elk antlers clip trees; a deer stuck inside a tree; elephants that seldom leave the
riverbank and drink with their backs to the creek; brush rabbits gathered under water in a marsh;
crocodiles that never go up a creek the player dug.

### Findings

Measured with `tools/animal-steering-check.mjs` (below) before changing anything. There was no
single steering layer: ground animals move by three paths (`smoothWalk` for walks, `stepToward` for
hunts, bouts, play and approaches, `fleeUpdate` for flight). Each turned and placed the animal its
own way, and spacing shoves came after all of them.

- **Fleeing skipped trunk avoidance** and jumped each step to the best of nine fixed headings,
  facing it at once: 2–17% of flee steps turned more than 35°. Herd mates ahead didn't count, so
  only the spacing shoves sorted out the bumping.
- **Bodies were dots.** The trunk keep-out was a circle the body's width round its centre, but a
  walker is about 2.6 times as long as it is wide. Turning on the spot (to drink, to face a
  rival, to look at a neighbour) swung a head, rump or rack into a trunk.
- **Bouts never started near trees.** A stance by a trunk was nudged off by `clearSpot` and
  `resolveStep`, so the rival never "arrived" (0.01 tiles). The bout never began, the timer never
  ran, and it stood stepping toward the spot with its rump to its rival: up to 1,148 stuck steps
  in a PNW run.
- **A squeeze never ended standing still.** `a.squeeze` (0023's pass through a cramped stand) runs
  down only as the animal walks, so a deer that stopped mid-squeeze stood inside the trunk for good.
- **Drinkers did face water.** They face the bank tile's edge, and once the check used the drawn
  waterline (a carved creek's water reaches up its bank tiles) there was water ahead of every
  drinker. A tile-grid check had suggested otherwise. What reads as "drinking with its back to the
  creek" is an elephant standing idle at the water's edge facing away, in the head-down grazing
  pose the drawing gives every idle grazer (`actors.js GRAZERS`): 50–63% of idle elephant time
  (120 days, 4 seeds). That follows from them spending so much time at the bank.
- **Land walkers could stop in water.** `passable` only kept them off ponds and rivers, so marsh and
  creek tiles were destinations, rest spots and drinking spots. Marsh sedges also counted as cover
  for fleeing small prey.
- **Elephants weren't stuck.** Over 2,000 steps there were no stalls and no squeezes. Their habitat
  rated riverside woodland above everything else, and both feeding and resting spots sat in it:
  63–81% of their time within two tiles of water.
- **Crocodiles rated a creek half a river.** A home's core was scored as a patch, which a one-tile
  channel can never fill. With a dug creek joined to the Serengeti river: 0 visits in 120 days.

### Decision

One order, for every ground animal, every step:

1. **Intent.** Behaviour code decides where to go, what to face and why (walk, hunt, flee, bout,
   drink, play).
2. **Steer and move.** Each movement path goes round neighbours (`spacing.steer`) and wood
   (`steerAround`), then `resolveStep` slides it off any wood. Fleeing now goes through `stepToward`
   like hunts and play, so all of them share the same trunk and terrain handling.
3. **Spacing shoves** (`AnimalSpacing.separate`), as before.
4. **Settle** (`sim/steering.js`, after spacing). Drinkers face their water. Anything standing,
   feeding or foraging has its body pushed back out of wood and its squeeze ended. A land walker
   stopped on water walks off to dry ground.

In detail:

- **Body shape** (`ground-obstacles.js`). Trunks are tested against a capsule from rump to chest
  along the animal's heading (`animalRadius / 0.65` long, half-width `animalRadius × 0.38` as
  before), plus a disc of `animalRadius × 0.3` at the head for an antlered male's rack. **Antler
  clearance belongs in the 0023 keep-out, but as part of the body's shape, not a wider round
  radius**, which would keep elk out of dense stands. The rack's keep-out is capped like a trunk's
  (`KEEP_MAX`), so the way between two trunks is unchanged. `clearSpot` leaves room for the body's
  length, short of that gap. `inWood` takes the heading.
- **Flight** turns toward its chosen line at `FLEE_TURN` (14 rad/day) rather than in one step,
  slowing while it swings round so it doesn't run on toward the danger. The choice of line holds
  the last one unless another is clearly better, and is marked down for herd mates in the way
  and for water. It then moves through `stepToward`.
- **Bouts.** `squareUp` chooses a stance where both bodies (with racks, facing each other) are clear
  of wood and of other animals. When the straight line between the rivals has none, the pair
  turns about its midpoint (±0.5, ±1, ±1.6 rad). With no stance anywhere, they only greet. A
  rival within 0.1 of its stance steps into it. Stepping in has 1.5 days for the walk over and
  0.6 for the last steps, then the bout is called off.
- **Drinking** (`aimDrink`). The head goes to the drawn water nearest where the animal actually
  stands (`nearestWater`, using `underWater`), square on to the bank unless water to one side is
  clearly nearer. It is re-aimed if neighbours shove it more than 0.1 along the bank (before, it
  kept facing the old point).
- **Idle grazers at the bank** (Cole: "elephants often get water with their back turned to the
  creek"). `actors.js` lowers every idle grazer's head now and then (`GRAZERS`, now in
  `steering.js`). With drawn water behind it, within its body length and about 30° of straight
  back, that reads as drinking backwards. `settle` sets `a.headUp` for such an animal and the
  drawing skips the head-down pose; it is looked at again only when the animal moves 0.05 or turns
  0.1 rad (`headUpKey`). Keeping the head up was chosen over turning it to face the water or moving
  it inland: it changes nothing in the simulation (where animals stand and face is the same, so
  every other count is unchanged), and a grazer standing head up near a creek looks natural.
- **Water** (Cole: wade across only). Small land animals (drawn kinds `DRY_FOOTED` in
  `animal-terrain.js`: rodents, rabbits, squirrels, agoutis and mouse-deer, armadillos, land
  turtles, beetles, pangolins, lizards) never enter marsh or creek tiles. Raccoons, coatis and civets
  forage in the shallows and are left out. Other land walkers (move `ground`) may wade across,
  but no route ends on water (`pathTo`, `roam`, `chooseTarget`), they drink from the bank
  (`shoreSpot`), flight scores water as worse than open ground, and `settle` walks off any that
  stop there anyway. Semi-aquatic animals, swimmers and fliers are unchanged.
- **Herd room** (Cole: about a body length). For `herd` species, grazing or resting herd mates
  keep their centres `HERD_ROOM` (0.85) of their two lengths apart, about a body length of ground
  between them. They pick standing spots with that room in mind (`herdRoom`, `restSpot`), and drift
  apart a little at a time when closer (`separate`). Drinkers at the bank and a calf by its mother
  are exempt. A walker nearly touching the one in front brakes (`steer`, down to 0.15 of its pace)
  instead of walking into it, so a file or a herd walking through a resting one stops bumping.
- **Exceptions by intent.** A hunter may reach its prey and rivals hold their stance (spacing
  already skipped those pairs). Play keeps its chase. Flight from a predator has a larger shove
  budget, and its own choice of line weighs herd mates rather than braking for them, so a
  panicking herd closes up but doesn't run into itself.
- **Habitat** (Cole: include). Crocodiles (Nile, American) rate creeks 0.9 of a river. An
  amphibious animal's home core (`settle` in `home-range.js`, move `semi`) counts the best water
  along each arm, so a channel can hold a home. Serengeti elephants rate bush 1 and grassland 0.9
  (were 0.8 and 0.6), and good habitat runs 11 tiles from water (was 8).

### Hook for the hunting rework

Hunting's pacing (approach, creep, rush, circling) stays in `huntStep`. It moves only through
`wl.stepToward(a, tx, ty, sp)`, which already steers round wood, keeps to standable ground and
faces its step. Spacing skips a hunter and its target, and `settle` doesn't move hunters. A
pursuit or stalk rework should keep calling `stepToward` (or `smoothWalk` for a curved approach)
rather than writing `a.x`/`a.y` itself, and give any new paired action (a pack's kill, a mother
and young) the same treatment as bouts: a validated spot, a tolerance and a timeout.

### Verification

`node tools/animal-steering-check.mjs [--report] [maps]` (fails on the limits below unless `--report`): restored landscapes on all seven maps.
Animals are spread over their habitat (herds of 14, `HERD=60` for a migration-sized herd), hunters
start hungry and it is the October rut. 12 simulated days at 0.02 a step. Per 1000 animal-steps,
seeds 1987 and 91 (range over maps):

| | before | after |
| --- | --- | --- |
| deep overlaps (centres closer than half their spacing radii) | 0–1.9 | 0–0.9 |
| deep overlaps, herd of 60 | 11.7 | 0.7 |
| overlaps among fleeing animals | 0–15 | 0–1.2 |
| overlaps among fleeing animals, herd of 60 | 12.8 | 2.2 |
| flee steps turning > 35° in one step | 5–173 | 0–12 (mostly rabbits and chipmunks darting) |
| walker bodies (capsule) inside a trunk | 0–31 | 0–0.9 |
| walker centres inside a trunk | 0–10.9 | 0–0.06 |
| antlered racks inside a trunk (per 1000 antlered-steps) | 0–305 | 0–3.5 |
| land walkers stopped on a water tile | 0–19.6 | 0 |
| small animals on a water tile at all | 0–6.1 | 0 |
| rival-steps stuck short of the stance (both there, half a day on) | 0–1,148 | 0 |
| settled rivals not facing within 30° (per 1000 bout-steps) | 0–3.6 | 0–0.8 |
| drinkers with no water within 30° of their heading | 0 | 0 |
| idle grazers head down with water behind them (per 1000 idle grazer-steps) | 0–137 | 0 |
| settled herd mates within a body length, herd of 60 (per 1000) | 11.9 | 4.4 |
| median gap to the nearest settled herd mate (body lengths) | 1.5–3.5 | 2.1–4.2 |

Land walkers wading across creeks and marshes on the way somewhere (allowed) stay about the same:
1–22 before, 1–18 after. Bouts still happen as often (88–3,784 settled bout-steps per run, against
116–4,254 before).

Elephants (Serengeti, 120 days, 4 seeds): within two tiles of water 63–81% of the time before,
5–43% after, and they still come back to drink. Idle at the water's edge with their backs to it:
50–63% of idle time before, 1–51% after. Idle grazers drawn head down with water behind them (`backGraze`, per 1000 idle grazer-steps): Serengeti 57 (seed 1987) and 52 (seed 91) before, 0 after, and 0 on every map for both seeds.
The probe costs about 0.01 ms a step on Serengeti (684 re-probes in 22,203 idle-grazer steps), within noise of `wildlife.update`.
Crocodiles (dug creek joined to the river, six crocodiles at its
mouth, 120 days): 0 steps in it before, 793 after, one settling its home there.

Balance, Hollis `restore 15`, 8 seeds (7, 11, 23, 5, 31, 41, 53, 67), means:

| | year 5 before / after | year 10 | year 15 |
| --- | --- | --- | --- |
| score | 59.5 / 58.1 | 63.2 / 63.5 | 58.8 / 59.6 |
| natural % | 28.2 / 27.9 | 45.6 / 45.2 | 53.9 / 53.6 |
| forest | 47 / 47 | 113 / 111 | 189 / 186 |
| meadow | 1843 / 1839 | 2002 / 2028 | 1119 / 1088 |
| brush rabbits | 7.1 / 1.6 | 5.8 / 4.1 | 3.9 / 11.4 |
| voles | 26.8 / 24.8 | 19.8 / 25.1 | 26.9 / 19.2 |

Everything but the small animals is within seed noise. Brush rabbits and voles can no longer cross
the creek, so rabbits take longer to colonise the farm, then end up commoner. Voles end a little
lower, with two seeds near 0. On four seeds, natural % at year 15 looked 3.7 points lower; on
eight it is 0.3. (0023's lesson again: use 8+ seeds before calling a shift real.) The Serengeti
campaign (`campaign-sim-serengeti`, unseeded) completes on day 531.

Cost: `wildlife.update` at a normal-speed frame (0.012 days), restored maps with the check's
populations, two seeds each: Serengeti 0.46–0.59 → 0.52–0.67 ms, Sumatra 0.28–0.29 → 0.32–0.34 ms,
PNW 0.33–0.34 → 0.36 ms. That is +10–17%, against the 3 ms simulation ceiling (2026-10-23 review).
`balance-sim` ms/day 13.0 → 13.2 (8 seeds). Flight now collects its neighbours once a step, and
`settleBody` skips animals that haven't moved or turned since it last ran.

Checks that pass: ground-obstacles, animal-positioning (the stand-still test now uses rhinos, and a
herd-room test was added), animal-clustering, animal-clustering-soak, animal-life (the flee-corner
test starts the deer already facing its line), animal-behavior, animal-turning, animal-course,
animal-trails, animal-territory, home-range, migration-crossing, activity, bird-behavior,
animal-dormancy, animal-density, moments, and map-catalog, which failed before this change
(0023's body width read `activeCatalog`, not the world's). `cervid-behavior-check` ("calf keeps up
on the overland trip") and `primate-stall-check` (orangutan hold) fail before and after.

### Gotchas

- `inWood` and the keep-out test the body along `a.heading`. A new behaviour that turns
  an animal (a `facePoint`) gets its body pushed out of wood by `settle` only if it is standing
  (`idle`, `feed`, `forage`). A new standing state must be added there.
- Rivals stand exactly on `sparAt` once within 0.1. The drawing (`actors.js bout`) and moments
  (`moments.js`) treat 0.02 and 0.05 as "in the stance", which the snap satisfies.
- `settle` runs `pathTo` for a land walker standing on water. That is cheap only because no
  selector chooses water any more. A new selector must exclude water tiles for move `ground`, or
  `settle` will keep walking animals off them.
- New per-animal fields `drinkFrom`, `fleeHd`, `sparSince` and `settleKey` are declared on `Animal`.
  `drinkFrom` and `sparSince` are saved with the drink and the bout. `fleeHd` and `settleKey` are not.
  `settleKey` (position and heading when last settled) lets `settleBody` skip animals that haven't
  moved or turned. `headUp` and `headUpKey` (back to the water, idle grazers) are not saved either;
  `headUpKey` is cleared whenever the animal isn't an idle non-drinking grazer, or one that stops
  drinking where it stood would keep its old answer.

### Stride follows the ground (2026-11-02)

The leg clock `a.phase` ticks at the walking rate whether the animal gets anywhere or not, so a
walker braking behind a herd mate or edging round a trunk strode on the spot. The drawing now
measures the ground each walker (`move` ground or semi, not swimming or climbing) actually covers
per tick of its clock against its unhindered pace (`render3d/stride.js`, `groundPace`), eases it,
and slows the leg cycle and shortens the stride with it; under about a third of its pace it
stands with a slight shuffle. The simulation is unchanged, so headless results are too. Walkers
drawn striding at under a fifth of their pace: 11% of walking frames before, about 1% after (pnw,
serengeti). `node tools/gait-pace-probe.mjs [maps]` (`STATE=1` by state) shows how often each
species is held up. Elk were held up most: half their walking steps are braking behind a herd
mate in `spacing.steer`, which is real single-file following. A herd follower that stalls near the
end of its walk now stops there instead of pressing on for up to 3 s (`a.follow` rule in the
waypoint skip, `animals.js`).

### Herds braking for animals they were already passing (2026-11-13)

The open-ideas list had Serengeti herds "held up" on 55–70% of their steps (`gait-pace-probe`).
Two things made that number. First, the probe counted grazing (`forage`) steps, where the clock
ticks but the animal stands still and is drawn standing: 100% "held up" by definition. It now
counts walking states only. Second, a real rule: `spacing.steer` chose a side to pass a standing
or grazing herd mate, but braked (down to 0.15 of its pace) whenever that animal sat on the
straight line to the waypoint, though the walker was already turning past it. An instrumented run
(real frame loop, 60 fps, seeds 1987/91/5) put braking behind a standing or grazing animal at most
of the herds' slow steps, mid-route (path median 4 tiles, last leg only 7%), with the walker
already veering 0.5–0.9 rad aside; the rest were pivots and turns, which are real turning. The
brake now looks along the lane the walker actually takes, turned as far as it veers; and the veer
cap `smoothWalk` used (0.75 rad, too little to clear a packed grazing herd) is now `STEER_VEER`
1.0, shared by both.

Walking steps under a third of pace (`gait-pace-probe`, walking states), before → after:
wildebeest 34 → 23%, zebra 20 → 12%, buffalo 29 → 20%, elephant 47 → 23%, impala 48 → 30%,
giraffe 18 → 13%, PNW deer 21 → 13%. All walkers in the frame-loop probe: 26/19/30% → 19/17/17%.
Motion sweep (all maps): half-day stalls summed over species 1013 → 766 per 1000 frames (elephant
61 → 27, leopard 95 → 43, hippo 75 → 43), trunk 4.8 → 1.1, sideways 3.8 → 0.8, all within limits;
`animal-steering-check` overlaps fell on every map. `steer` costs about 1% more of
`wildlife.update` (a second pass over the same neighbours). Still slow: turning on the spot
(`smoothWalk` slows in a tight turn) and genuinely full lanes; PNW elk stay high in the probe's
day-70 snapshot from other causes (a leader slowing for a lagging calf, turning).
Balance (`calibrate`, 9 seeds): Serengeti score 71 → 71, herbivores 776 → 930 kg/ha median
(per seed 7 up, 2 down, mean +13%, seed spread ±300; elephant 7 → 9, buffalo 17 → 21, warthog
10 → 16, rhino 0 → 1, all under carrying capacity; the map was already 4× over the 100–200
reference before). PNW restore score 66 → 65, herbivores 79 → 67. Likely a small real gain from
herds spending less time braking; the herbivore overshoot itself is older and not from this.

### Racks, pivots and cornered flights (2026-11-02, itch.io release blockers)

`animal-steering-check` failed CI on Atlanta seed 1987 (6.67 racks in a trunk per 1000, limit 5),
and behind that assertion on two more: rival-steps stuck (2) and flee turns (18–20 per 1000, limit 15).

- **Walking into the stance.** A rival's route to its stance (`sparPath`) walked to each tile's
  middle, the stance's own tile too. A tree's trunk stands near its tile's middle, so the buck pressed
  on it until the squeeze rule let him through, rack and all. The last waypoint on the stance's tile
  is now `sparAt` itself, which `squareUp` found clear (`sparUpdate`).
- **Pivoting on the spot.** `walkPath` slid a walker out of wood only after a step. Turning without
  moving (a tight turn, a blocked arc) swung a stag's rack into a trunk and left it there. It now runs
  `resolveStep` after a pivot too (`animal-walking.js`).
- **Cornered flights.** When the line a fleeing animal could turn to this step was blocked, it snapped
  to the open way in one step (chipmunks against houses turned 100°+ at once). Now it turns on the
  spot at `FLEE_TURN` and runs once the line is open (`animal-life.js`).
- **The check.** Wood slides a rack out to exactly its keep-out edge, and rounding read that touch as
  inside: racks are counted only 0.003 tiles in. `sparStuck` counts a pair that hasn't got any nearer
  for half a day. A stance across its own tile is over half a day's walk at the sparring pace, and
  walking steadily in isn't stuck.

Racks inside a trunk per 1000, all maps, seeds 1987 / 91 / 7 / 3 / 42 / 100 / 2024 / 555 / 11 / 23:
at most 0.06 (base: up to 20.8 on Sumatra seed 42, 19.3 on PNW seed 555, 6.85 on PNW seed 11). Seed
1987 passes on every map. Other seeds still trip other limits, before and after: Amazon / Sumatra
flee turns (17–26), Serengeti seed 3 `backGraze` 3.37, PNW seed 11 `stand` 3.4, and Serengeti seed 11
`trunkCentre` 0.94, a hippo that squeezed past a bank tree and then drank standing in its trunk:
`clearSpot` leaves a squeezing animal's goal where it is. The check is only reliable at its default seed.

### One facing (2026-11-09, refactor audit fix 2)

Facing lived in four fields: `a.orientation` (walkers, set by `facePoint`), `a.hd` (a reef fish's
swim heading, read first by the drawing and steering whenever set), `a.facing` (±1, left or right,
from the 2D drawing; read only as a fallback) and `a.walkHeading` (a copy of `orientation` while
walking). `a.heading` was a patrolling otter's or dolphin's direction vector. Two real glitches came
of it: a woodpecker kept the `hd` it was given clinging to a trunk for good, so it was drawn along
that heading after it left the trunk, whichever way it went (most of the sweep's woodpecker snaps); and a reef fish
starting a swim snapped `hd` straight at its first point. The drawing turned animals at eight sites
with their own paces; a woodpecker on a trunk and a wrasse at a starfish were turned twice a frame
(toward the heading, then toward the bark or the meal), and an orangutan on the ground twice (eased, then clamped).

Now `a.heading` is the only field, `turnRate(def)` is the one body turn pace (the old walk and reef
formulas, unchanged), and the drawing turns through `turnToward` once a frame, with a target and a
pace per kind. A climber on a branch, and an orangutan on the ground, re-take that frame's turn from
where it started with their own target and pace instead of adding to it. Reef moves share `reefStep`.
A reef fish starting from rest now turns from where it faces, up to three times its swimming pace
when barely moving (as when hovering), and a fish whose next stretch would beach it stops and turns
on the spot rather than snapping round. The spawn keeps the random draw the 2D `facing` used, so
seeded runs keep their animals.

Motion sweep, seeds 1987/91, per 1000 frames: woodpecker snaps PNW 1.3 → 0.3, Atlanta 1.0 → 0.3;
seeds 7/42: PNW woodpecker 1.0 → 0.8, Atlanta 0.5 → 0, squirrel / vole / langur wobbles 0.5 / 0.9 /
0.3 → 0. No species' snaps, wobbles or spins rose on seeds 7/42; on 1987/91 Atlanta's run diverges
(bass 3 wobble frames, a bluebird 1). `animal-steering-check` and `perf-guard-check` counts unchanged.

Not done: river swimmers (`move: 'swim'`) still face their next step at once through `facePoint`;
turning them at a rate would need them to swim along their heading, as the reef does, which in narrow
creeks and over shallow bars (stepToward's channel following) risks new stalls. The dolphin's
"heading shivers" in the sweep are a dolphin pinned on its own waypoint by spacing (the known frozen
river swimmers), not a facing bug. Reef animals got no new settle rule: every reef move is checked
by `reefMoveSafe` and spacing by `canStand`, and `recoverReef` at the start of a step covers terrain
edits, so a settle pass would never fire. Bout snapping (`sparAt`) and the canopy's quaternion pose
(`canopy-pose.js`, pitch and roll on a branch) were left alone.

**Herd squeeze crawl, 2026-11-20 (cinema-creeks s9).** The sweep's crawl count, over ten seed pairs on every map (`herd-crawl-probe.mjs`), failed 10 pairs at 414b9b5, though the default seeds passed. Four causes, none a matter of pace: a Serengeti buffalo idle on a marsh tile, sent off it toward a spot kept from an earlier walk and since taken, stopped short at once and flipped walk and idle every two frames (buffalo 6.1 per 1000 over all seeds, the largest); followers pressed head on into a standing herd mate, edging at 0.65 and shoved back by `separate`, creeping just fast enough to keep resetting the stall timer (elephant, cattle, deer); hippo and crocodile nose to nose in a river channel, and an elk queue behind its stuck leader, pressing until the 3-day stall timer; a deer whose line clipped a building's corner, facing its waypoint already, so its pivot turned nothing and it stood with a zero step. After (20 seeds, every map): failing crawl pairs 10 to 2, both PNW family leads slowed by `rangePaces` while their family lags (the deer unchanged from 414b9b5, elk 17.3 to 6.3 per 1000); all failing pairs 14 to 8; crawl per 1000 down on every species except hippo (0.27 to 0.51), short tails that swung 0.3 to 1.4 between variants that never touched water animals: stream noise. A regression review then caught a follower re-pressing the same slot, re-routing in packed river crossings and drinkers' approaches, the wall slide moving sideways, and settle skipping a thirsty animal's bank spot; all fixed before commit. Tried and dropped: re-routing at 0.7 days (shuffled noise, hippo clump 26.6 on one pair); the follower stop in water too (a hippo pod stopped touching, and herd room spreads only on the ground).
