# 0023 Trunks and logs: walkers go round wood on the ground

## Rules

- `sim/ground-obstacles.js` treats wood on the ground as solid for ground walkers (move `ground`/`semi`, not reef fish, leaving or airborne animals, no primate except one crossing the ground, `a.gapTo`, 0041). Fliers and climbers pass through leaves. Macaques foraging on the ground stay exempt.
- Structures are solid too: each footprint near a walker (`w.struct`, the whole rect from `w.structures[k]`) and a viewing blind (`BLIND_HALF`) are boxes (obstacle `kind` 2) the body capsule and rack keep out of, keep = half the body + `BOX_SLACK`. No cache: `w.struct` is already the per-tile flag. Boxes stay solid while an animal squeezes (only wood lets go); a push-out that can't be stood on is refused, so it passes rather than sticks. Blinds are impassable in routes (`passable`). Building or a blind calls `unsettle` (tools.js) so still animals are settled out of the new footprint.
- A crossing climber's own trunks, the one it came down (`a.downAt`, saved with `a.gapTo` so a crossing loaded mid-way doesn't slide off its trunk) and the one it climbs (`a.gapTo`), are not in its way.
- Trunk positions are shared with drawing: `trunkSpot` and `dryPoint` live in `ground-obstacles.js` and `flora.js` calls them. Change the trunk jitter in `trunkSpot` only, never in `flora.js`. Radii come from `render3d/geometry/tree-shapes.js` (or `KIND_TRUNK`).
- `tree-shapes.js` must stay free of three.js imports (the sim and balance-sim import it).
- Every walker path goes through the three hooks: `clearSpot` (targets within 1.5 tiles off trunks), `steerAround` (sweep both ways, keep the side, `a.dodge`), `resolveStep` (slide out; never into fence, building, water or fire). Spacing shoves can't push into wood.
- Keep-out = trunk radius + half body width, capped at `KEEP_MAX` 0.26 so there is always a way between trunks (0037 widened it beside thick trunks; 0025 made the body a capsule).
- Never stuck: after 0.5 tiles lost (`a.woodLost`) an animal squeezes through (`a.squeeze`).
- Elephants (`tramples: true`) trample saplings under 0.4 growth through `removeTree(…, 'browse')` (0028) when they die. Dry logs block all ground walkers. Check the whole body line against the log axis, leave head and rump room at destinations and ignore high antlers for low wood.
- `checkMovementProgress` measures progress to the cleared target. Walks start from `a.heading`.
- Per-animal fields `woodLost`, `squeeze`, `trampled`, `dodge`, `dodgeOff` are declared on `Animal` and not saved. Trunks are cached per tile (`cachedTrunk`).
- Balance: use 16+ seeds of `restore` before calling a shift real (8 can't tell a 3-elk difference from noise).
- Hot loops (2026-12-15, slow laptops): no arrays, closures or destructuring per obstacle (`closest` leaves its point in `CP`, a Float64Array, as a double in a plain module variable is boxed on every write); test `past`/`within` (squared distance with a 1e-9 margin, the same answer as `Math.hypot`, which costs about fifty square roots) before calling `Math.hypot`. The last world's trunk and deadwood caches are kept to hand (`trunksFor`, `woodFor`) and a log's axis is cached with its spot (`axis`); `clearSpot` needs only the body's half width and reach, not `shape`. Seeded results must stay byte-identical.
- Check: `node tools/ground-obstacles-check.mjs`; the motion sweep's `struct` count (limit 0) and `trunk` count, which includes crossing climbers.

## History

2026-12-29. Larger walkers used to step straight through logs with no corresponding lift of their
feet. All ground walkers now use the same dry log obstacle. The nearest points of the two line
segments give the clearance, including on oblique approaches. Water, climbers and the escape from
a jam keep their existing rules. The isolated deer crossing in `ground-obstacles-check` must clear
the log without squeezing.

2026-10-24. Cole asked: "Make it so that animals walk around trees instead of through. For large
animals they can't get stuck. Maybe for animals like African elephants they trample small trees in
their way and are not affected by hitting branches higher up. For small animals they should also
have to move around fallen logs. Birds need to be able to go through leaves. Don't mess with monkeys."

### Context

Routes are found tile by tile (`pathTo`), and a tree's tile is open ground, so nothing knew where a
trunk stood inside its tile. Walkers, hunters and fleeing prey all passed straight through trunks
and logs. Nothing has ever collided with crowns, so fliers and climbers already moved through the
leaves.

### Decision

`sim/ground-obstacles.js` treats the wood on the ground as solid for **ground walkers** (move
`ground` or `semi`, not reef fish, not leaving, not in the air, and no primate: macaques walk on the
ground and are still left alone).

- **Same spot as drawn.** `trunkSpot` and `dryPoint` moved there from `flora.js`, which now calls
  them, and the trunk radius comes from `render3d/geometry/tree-shapes.js` (`TREE_SHAPES` and
  `CONIFER_HABITS` as plain data, re-exported by `trees.js`) × the tree's drawn scale. Kinds whose
  shape gives no `trunkR` (palms, baobab, banana...) use `KIND_TRUNK`. Corals and anything on a
  water tile don't count. Snags count as trunks.
- **Keep-out distance** is trunk radius + half the body's width (`animalRadius × 0.38`), capped at
  `KEEP_MAX` 0.26 (or the trunk radius + 0.02, if that's bigger). Trunks in neighbouring tiles are at least
  0.55 apart, so the cap always leaves a way between two of them, however dense the stand. The catch:
  in thick forest a big animal (elk, bear, rhino) can let its body overlap a trunk's edge a little.
- **Three hooks**, each on every walker path:
  - `clearSpot` moves a target that falls on a trunk (a rest spot, a waypoint, a hunt target) to
    the trunk's edge, so the animal can arrive instead of pressing on it (walk state and `stepToward`).
  - `steerAround` swings a heading that points into the cone a trunk fills to the cone's nearer
    edge, so walkers curve round early (`smoothWalk` and `stepToward`).
  - `resolveStep` pushes the walker out of any wood it stepped into, so it slides round. A push into
    a fence, building, water or fire is refused. Spacing shoves (`AnimalSpacing.separate`) can't
    push an animal into wood either.
- **Never stuck.** An animal that loses more than 0.5 tiles of walking against wood
  (`a.woodLost`) squeezes through for the next tile it walks (`a.squeeze`).
- **Elephants** (`tramples: true`: the African elephant and the Sumatran gajah) walk through trees
  younger than 0.4 growth. Each sapling they walk into takes the savanna's trampling knock (−0.08
  growth, and one at 0 dies), once per tree they walk into (`a.trampled`). Mature trunks still
  turn them.
- **Logs** (`F.LOG`, the drawn 0.95-tile log as a capsule ±0.42 along its axis, radius 0.11) block
  animals with `animalRadius` under 0.2: voles, rabbits, squirrels, chipmunks, frogs, snakes,
  tortoises. Deer-sized and up step over them. Floating logs don't count.

### Steering round trunks smoothly (2026-10-25)

Cole saw animals sidestep oddly round trees and the follow camera shake. Measured headless on
Sumatra as it starts (walkers within 0.5 tiles of a trunk), facings that jumped more than 20° in one
step were 41 per 100 tiles walked; in the open, about 20. Three causes:

- **Setting off snapped.** `smoothWalk` started each walk from its first heading, not from the
  way the animal faced. Animals rest and feed beside trunks, so that first heading was often swung
  round a trunk, and the body (eased round by the renderer) slid sideways. Now a walk starts from
  `a.orientation` and turns at the usual rate, slowing while it turns. A startled dash (`a.run`)
  still spins at once.
- **Side flips.** With a trunk nearly dead ahead, the nearer cone edge swapped sides step by step,
  and dodging one trunk could point into a second, which swung it back. `steerAround` now sweeps
  both ways round every trunk in the way, takes the smaller turn, and keeps the side it chose
  (`a.dodge`) unless the other side saves 0.35 rad. Leaving a dodge eases back 0.1 rad a step
  (`a.dodgeOff`) while that heading is clear. This matters most for `stepToward` (hunts, flight),
  which faces each step's heading at once.
- **Seen late.** Mid-route walkers look 1.6 tiles ahead (more for big animals), and `stepToward`
  too, so the turn starts early and stays slight. On the last leg the reach still stops just past
  the spot, which may stand beside a trunk, or the walker would be steered off its own spot.

After: 0.1 snaps and about 6 short wobbles per 100 tiles near trunks (before: about 10; with no
trunk avoidance at all: 1.5). Hunters in a 45% cedar wood: 0.6 snaps per 100 tiles (before: 7.1).
`wildlife.update` time on Sumatra is within run-to-run noise.

A fan of candidate headings scored by clearance was tried first and turned walkers 2–3× more per
tile in every wood, because in a stand the straight lane is almost never clear. Planning round the
cones is better.

### Structures and crossing primates (2026-12-11, idea batch backlog s6)

Cole saw an elk half inside the abandoned tractor. Route finding kept a walker's centre off a
structure's tiles (`passable`), but the 0025 body capsule and antlers reached over the edge. Elk and
deer milling round the PNW farm buildings had their body inside a footprint on 2.4% of frames, up to
0.135 tiles deep; with the boxes, 2 frames in 185,000 at 0.006. The footprint is the box (buildings
are drawn inside it, roofs to its edge), not the drawn model: simpler, and the tractor (0.6 × 0.5
drawn) keeps walkers a little wider than it needs. Primates crossing the ground between trees (0041)
used to walk through trunks and logs because `groundWalker` skipped every primate; now one with
`a.gapTo` set counts, as martens and squirrels crossing already did.

### Gotchas

- Tree positions are now shared code: change the trunk jitter in `trunkSpot` only, never in `flora.js`.
- The sim imports `tree-shapes.js`, so that file must stay free of three.js imports (balance-sim
  runs without the three loader).
- `clearSpot` only moves targets within 1.5 tiles (it only matters on arrival), and
  `checkMovementProgress` measures progress to the cleared target, or a rest spot on a trunk would
  read as stalled and be re-routed.
- The new per-animal fields (`woodLost`, `squeeze`, `trampled`, `dodge`, `dodgeOff`) are declared on `Animal` and not saved.
- Idle animals standing in a trunk (from an old save) aren't moved until they next walk.

### Consequences

- Cost: about 7% of simulation time on dense Sumatra (0.1 ms per `wildlife.update` with ~300
  animals; CPU profile, callees included), within the 1–2 ms the 2026-10-23 performance review leaves.
  Each tile's trunk is cached (`cachedTrunk`) because the bank check (`visibleLevel`) and grove
  scale are too slow to redo every step.
- In the real frame loop, a deer and an elk crossed a 16-tile mature fir grove with no step inside a
  trunk and no squeeze (1,616 samples).
- Balance, Hollis `restore 15`, 8 seeds: year-16 score, meadow, forest and mature trees are within
  seed noise (5-seed means: meadow 1051 → 1060, forest 204 → 210, score 58.7 → 61.8).
- Elk looked lower in the first 8 seeds (year 11: 15 → 11.5), but that was noise. Elk births,
  arrivals and natural deaths depend only on headcount and K (`Wildlife.monthly`), not on where elk
  walk. K was identical, and predation was unchanged (25 → 23 adults over 8 seeds × 9 years).
  Movement only reshuffles the random sequence. On 16 fresh seeds (101–116) elk means were
  6.1/9.9/13.4 before and 6.1/10.8/14.8 after at years 6/8/10. Lesson: 8 seeds of `restore` can't
  tell a 3-elk difference from noise (seed-to-seed spread is ±4). Use 16+ before calling a shift real.
- Serengeti campaign completes on the same day (522). No elephants arrived in 10-year idle Serengeti
  or Sumatra runs, so the sapling trampling didn't show up in those numbers.

### Check

`node tools/ground-obstacles-check.mjs`: five species cross a dense fir stand without entering a
trunk; the detour costs a deer less than 60% extra time; 24 random trips through a mixed wood all arrive;
a hunter's `stepToward` path stays out of trunks; elephants push through a sapling thicket,
knocking at least 10 back, and stay out of mature trunks; a vole goes round a field of logs while a
deer steps over; fliers, orangutans and macaques are exempt; a hunter heading at trunks doesn't
flick from side to side, and Sumatra's walkers near trunks neither snap round nor wobble much.
