# 0030 Everyday animal behaviours: fishing, trunks, climbers, rhythm

## Rules

- Files (2026-11, fix 8): what an animal does next is `sim/wildlife-intent.js` (`chooseTarget`, which hands birds, climbers, fishers, primates and foragers to their own modules; `pathTo`), trips to water and fishing from the bank `sim/wildlife-water.js`, the salmon run `wildlife-salmon.js`. Drawing: birds (perches, trunks, snags, flight height, plunges, the tracked bird's limb) `render3d/actors-fly.js`, climbers (crowns, branches, grips, sloth bridges) `actors-climb.js`, river fish `actors-swim.js`, reef `actors-reef.js`, walkers' gait and head `actors-ground.js`.
- Everyday behaviours are species traits in `behaviorFor` (`js/data/animal-behavior.js`), one place for every map: `plays`, `nocturnal`, `fishing` (`data/animal-fishing.js`, `sim/fishing.js`), `climb: { cap: 2, ground }` (`sim/climbers.js`; `ground` is the `groundForage` trait: tree squirrels 0.2 by kind, the flying squirrel 0). Add a trait there, not per species.
- Bird habits are traits in `js/data/animal-kinds.js` (kind defaults, overridden by a field on the species): `groundFeed`, `perches`, `nestHole`, `flocks`, `bathes`, `trunkFeed` (`birdProfile`), `restless`, `fearsHunters`/`scaresSmallBirds`, `carrionSoar`. A nuthatch on trunks is `trunkFeed: true` on its species.
- Canopy climbing asks `climbStyle(def)` (`walk`, `clamber`, `swing` for `sprite.ape`, `hang`) and `leaps` on the species, never the sprite kind or key; bare test fixtures must carry the trait (`leaps: true`).
- Fishing (`sim/fishing.js`): fishers never seek out drawn fish; a strike takes a drawn fish in reach only in proportion to pop/K, else an undrawn one that removes nothing. Fishing feeds no population (fishers still arrive by `fishIndex`).
- Seabirds fish by the `fishes` trait (`dive`: boobies plunge from `alt` 1.6, a moment `under`, surface; `dip`: noddies snatch on the wing). They fish the open sea (`seaTile`: off `dryLand` on the reef) and come up only with `surfaceFish` species, never a drawn agent; most strikes miss (0.3, 0.22). Drawing: `seaPlunge` (eating-pose.js); the plunge's drawn height follows the fall directly, not `easeBirdHeight`.
- A river bird that fishes with its bill is the `billFisher` trait (the PNW belted kingfisher only, 2026-12-24; other maps' kingfishers keep the old drawing until they get new models): it hangs on beating wings through `watch`, goes in head first (`seaPlunge`, `plungePose`), stops just under the surface and springs out (`birdHeight`: without that floor the fall carried it through the bed), splashes as it meets the water, and holds its fish crosswise in its bill (`drawCatch`, `billAt`). Drawing only; the simulation is unchanged.
- An eagle's *snatch* is drawn at the water only for a sculpted bird of prey (`rig.laden`, `actors-fly.js`, 2026-12-24): it drops to half its height through `watch`, and through the dive `birdHeight` follows `a.stoop` down so the feet meet the surface as the strike lands (the usual eased descent left them 1.3 tiles up). `st.snatch` swings the feet forward and marks the ring on the water (`scene.js`). The fish is then held in the feet, head forward (`drawCatch`). Drawing only: `fishing.js` is unchanged, and so are the kingfisher and the hawk.
- Fruit birds (`eatsFruit`: toucans, parrots, hornbills, bulbuls) take a 2.5–4.5-day meal in a crown where `fruitAt` (primate-behavior.js) holds, then `fruitFed` for 2–6 days. Drawing and motion only: no hunger, plant or seed change (seed spread is `seedTravel`, 0027).
- Woodpeckers sit on the drawn trunk (`treeTrunk`, shared with flora) at `treeLevel` heights (0024).
- A sculpted woodpecker (`rig.cling`, PNW, 2026-12-24) holds the bark as drawn, not `treeTrunk`'s radius: `barkHold` (actors-fly.js) casts to it at feet and tail, keeps the tail off the ground, stays below a fork, and eases each hitch up. It rests clinging too (`restCling`), where other birds stand in the crown, and keeps its wings out until it reaches its hold (`st.sinking`). Its model's origin lies inside the trunk, so measure `st.center`, never `st.x`/`st.z`. Woodpeckers without `rig.cling` are placed as before.
- Climbers: `pathTo` never ends a walk in a tree holding `cap` of its kind. A climber on the ground has `a.move` `'ground'` while the species stays `'tree'`; `passable` reads `a.move`, and drawing checks `a.move !== 'ground'` before lifting it into a crown (`drawnHeight`, actors.js).
- `a.passing` is for bird flyovers only (`wl.flyovers`); never set it on a resident. Loading clears it.
- Nocturnal animals follow the drawn sun (`game.nightOut`, `roostingNow`). A bat with `behavior.dayRoost` flies visibly to a safe cavity or canopy at dawn, then rests hidden there until its dusk threshold. `dayRoostStep` rechecks shelter and yields to winter dormancy, departures and fire. Without cover, the nearest safe map edge stands for shelter off-site. Flying squirrels still follow the clock alone. Check with `animal-rhythm-check`.
- Flight clearance (`render3d/flight-clearance.js`) keeps fliers over crowns, easing climb and descent; drawn bird height moves like a body (`easeBirdHeight`). Stoops, landings, vulture spirals and pollinators are exempt. `flight-canopy-check` limits `jolt`.
- Scavenging birds eat carcass meals on the ground (`birdGround`).
- Waders are the `wades` trait (heron and crane kinds, the dipper), never a kind list: `wader(def)` and `shallowsFor(w, i, def)` (animal-terrain.js) decide where one lands and stands; `sitsInCrowns: false` keeps a bird out of crowns in positioning. A `fastWater` wader (American dipper, PNW) stands only in creek tiles, walks only in the creek and along its edge, and flies low (`flitsLow`, under the crowns: `descending`) and straight to another creek tile 2–8 tiles off whose line stays over water or bank (`alongCreek`, `overWater`); off the creek it heads for the nearest good stretch. Escaping a hawk (`bolt`), it lands only where the flight stays over water (`overWater`, now in animal-terrain.js); with no such landing it stays on its creek, never hovering (2026-11-24: a straight escape crossed land). That holds only by a creek (`byCreek`, animal-life.js): one caught elsewhere, say just arrived on the river bank, flees as any bird (2026-12-16: held to the water there with a hawk in view, it ducked every 0.2 s and sat 160 days on one tile). In its nesting months it keeps near the nearest fall (`creekNest`, read from the land, nothing saved). It feeds on undrawn larvae: no fishing profile, nothing taken from the fish. Its habitat is clean creek water (`waterQ`) weighted by how fast it runs (`bedDrop`, landform.js). Drawing: legs in the water (`wadeDepth`), a bob every second standing (`bobs`) and under the water while it pecks (actors-fly.js birdHeight).
- Tests: seed `Math.random` (a fixed value breaks the water/ground samplers). A soak with more climbers than `wl.state[sp].K` shows crowding the cap can't fix.
- Acorn caching (`sim/acorn-caching.js`, idea batch flight-acorns s4): in `ACORN_MONTHS` an animal with the `caches` trait takes up a fresh cache of its own species from `cacheSpots` (sim/acorns.js) and acts it out: `a.acorn` { phase fetch, pick, carry, bury }. The legs are ordinary 'fly' and 'walk' (a squirrel comes down: `a.move` 'ground'); the stops are the state `stash` (a standing state in `standsStill`); a jay picks in the crown and buries on the ground (`birdGround`). Odds per decision `ODDS` × `mastCrop`, at most `MAX_RUNS` (6) under way; the log is the source of truth, acting it out plants nothing. `acornArrive` runs last among the arrive hooks and only while idle; `setOff` clears every other goal first; chooseTarget, flee and `clearActivities` drop an unfinished errand; save and load copy `a.acorn`. Drawing: `render3d/held-acorns.js` (one instanced mesh, hidden when empty) at `mo.mouth` (`m.mouthAt`: birds' bill, squirrel's teeth) while carried, in the scrape while buried; head `stashHead` (eating-pose.js). Not drawn through cover by the lens. Check: `acorn-caching-check`.
- Checks: `acorn-caching-check`, `dipper-check` (keeps to its creek), `fishing-check`, `woodpecker-trunk-check`, `climber-cap-check`, `animal-rhythm-check`, `flight-canopy-check`, `bird-behavior-check`, `moments-check`, `tools/follow-height-probe.mjs`; keystone sweep `tools/moments-sweep-browser-check.mjs`.

## History

2026-11-20 (ideas batch waterfall-polish, session 7): American dipper; the `WADERS` kind set became the `wades` trait, the same for herons and cranes.

2026-10-31. Workstream G of Cole's idea list, built on 0025 (shared steering) and 0026 (hunts).
Eight reports, each diagnosed before it was fixed. Cole's answers to the design questions:
fishing takes a drawn fish when one is in reach, else one the water holds that isn't drawn; bats
are in their roost by day and come out at dusk; at most 2 climbers of a kind per tree on every map,
and gray squirrels forage below (flying squirrels stay up).

### Findings

- **Fishing.** On Standard, herons, kingfishers, eagles and the PNW otter never caught a fish:
  fish were only their habitat score (`fishIndex`), and only Challenging gave them fish to hunt
  (`challengePrey`). Bears swiped salmon in runs only, with nothing drawn in their mouths.
- **Woodpeckers** had no trunk behaviour at all: they perched, preened and nested like songbirds.
- **Squirrels.** Climbers (`move: 'tree'`) can only move tree to tree, so gray squirrels never
  came down. They never crowded either (at most 2 per tree), but flying squirrels, drawn as
  squirrels too, sat up to 7 in one tree, 1-1.8 trees over two at any moment (Atlanta, 3 seeds).
- **Vultures feeding from a tree.** `scavenge` fed any animal within 1.4 tiles of a carcass where
  it stood, so a vulture perched beside a kill ate from the branch, and one that landed beside the
  body on a tile with a tree was drawn in the crown.
- **The frog playing.** `play` was open to the young of any land species.
- **Bats by day.** The sim has no clock: the day and night are drawn on top (one drawn day lasts
  months of game time; the night is ~10 s at normal speed). Bats were drawn flying at all times.
- **Keystone moments.** Atlanta's monarch stopover marked its wave of butterflies `passing`, the
  flag the drawing reserves for bird flyovers (which carry a `passage`), so every frame threw and
  the game stopped drawing. The other 20 moments play cleanly.
- **Birds in the trees.** Since 0024 trees are 2.5-3.6 tiles tall, above ordinary flight (~1.9).
  Only a bird flying to a goal was lifted, and only over its own tile: 69-95% of samples of fliers
  over trees were inside a crown.

### Decision

Species traits live in `behaviorFor` (`js/data/animal-behavior.js`), one place for every map:

| Trait | Who | Where it acts |
| --- | --- | --- |
| `plays` | mammals, not sloths, armadillos, anteaters, pangolins, bats | `play` in `sim/animal-life.js` |
| `nocturnal` | bats, flying squirrels | `roostingNow` (`data/animal-activity.js`): drawing, panel, watch mode |
| `fishing` | `data/animal-fishing.js` by species | `sim/fishing.js`, `wade`, `fishSalmon` |
| `climb` | every `move: 'tree'` species: `{ cap: 2, ground }` | `sim/climbers.js`, `pathTo` |
| `birdProfile.trunk` | every woodpecker (`trunkKeys` for others) | `sim/bird-behavior.js` `'trunk'` |

- **Fishing** (`fishing(def, game)` is null where the species already hunts fish in this mode).
  Styles: *wade* (herons, egrets, storks: a hungry one flies to the shallows and strikes every day
  or so), *plunge* (kingfishers: hover, dive, up to a perch), *snatch* (eagles: swoop and carry,
  0012's `carryCatch`), *swim* (otters: eat afloat), *swipe* (bears: a trout they can see in a
  creek, between salmon runs). A strike takes a drawn fish within 0.6 tiles (bill or feet) and
  calls `onPredation`, though only in proportion to how full that fish's population is (pop/K:
  a scarce stock is mostly missed, so fishers don't hold a small one down); else, for all but
  bears, one of the water's undrawn fish (a species living in that water, one an eagle can lift
  first), which removes nothing. Fishers never seek out the
  drawn fish: each stands for many, and seeking emptied them (20 -> 1 in 100 days). Fed for
  `every` days after a catch. Fishing feeds no population: fishers still arrive by `fishIndex`.
  Every caught fish, and a fish an otter catches on a hunt, is `a.prey` and drawn in front of the eater.
- **Woodpeckers** cling to a big tree's drawn trunk (`treeTrunk`, shared with flora) for 4-9
  days, from a tenth to two fifths up the tree as built before the lift (`treeLevel`, 0024), so on
  the bark under the crown; upright (`st.pitch` 1.2), facing it, head hammering. The drum
  recording (0002) is heard from a woodpecker on a trunk.
- **Climbers.** `pathTo` never ends a climber's walk in a tree already holding `cap` of its kind
  (a mother's young aside). At a decision a climber in a tree with `cap` earlier arrivals moves to
  one with room, along the branches or else over the ground (a flying squirrel would glide; drawn
  as a run); monkeys keep to their troops' canopy routes. Gray squirrels (`ground: 0.2`) go down
  the trunk to forage and bury nuts (more in the fall), moving as ground animals (`a.move`
  'ground', drawn on the ground), and run up the nearest tree with room when a predator (a hunter
  of theirs, or any cat, dog, fox, hawk, owl or snake) is within 6 tiles.
- **Scavenging birds** come down beside a carcass before eating and eat on the ground
  (`birdGround` while the meal lasts).
- **Night animals** are drawn only from sunset to before dawn (`renderer.nightOut`), each coming
  out at its own point in the dusk; by day the panel says "Roosting until dusk". With the day
  cycle off they fly as before. Owls still hunt by day: the sim can't keep them to the drawn night.
- **Flight clearance** (`render3d/flight-clearance.js`): every flier keeps over the crowns under
  it and ahead along the way it's moving, plus 0.2 (0.8 for flyovers), and climbs out of a crown
  fast (12 tiles/s) if its eased height finds it there. Exempt: a stoop, the last tile before
  landing, the end of a vulture's spiral, pollinators. It looks about a second of its own flight
  ahead (1.4 to 4 tiles, sampled every 0.7), and while clearing crowns its height eases up at
  `k * 1` and down at `k * 0.3`, so a run of trees is one swell, not a pop and a drop per crown
  (2026-11-02; a followed bird looked glitchy). `flight-canopy-check` measures the `jolt` (change
  of climb rate per frame, limit 0.4 at the 99th percentile; it was 0.37 to 0.82 before).
  The drawn height of every bird then moves like a body (`easeBirdHeight`): a climb rate that
  builds and fades (acceleration 9 tiles/s²) and is capped at 1.4 + 1.1 × its ground speed tiles/s,
  so take-off, the climb over the crowns and the drop to a perch are slants, not pops (a followed
  robin rose and fell up to 1.6 tiles in one frame). A bird taking off flies out through its own
  crown for about half a second; `flight-canopy-check` allows 0.6 s (`TAKEOFF`). A bird leaving or
  reaching a trunk or snag top glides between the bark and its flight position over about half a
  second (`st.offX`/`offZ`). `node tools/follow-height-probe.mjs [map] [species]` measures height
  change and jolt per frame for followed animals. Salmon leap only while running (`st.leapOk`, by
  their drawn swimming pace); one holding still stays under, and the splash reads `st.jp`.

### Gotchas

- `a.passing` means a bird flyover (`wl.flyovers`, with `a.passage`); never set it on a resident.
  Loading clears it.
- `passable` reads the animal's own `a.move`, so a climber on the ground is `'ground'` while
  the species stays `'tree'`. Drawing checks `a.move !== 'ground'` before lifting it into a crown.
- Fixed `Math.random` in tests breaks the samplers that pick water or ground spots: seed it.
- A soak that stocks more climbers than the map holds (`wl.state[sp].K`) will show crowding the
  cap can't fix: there are no free trees.

### Balance and cost

Seeded `balance-sim restore 15`, seven seeds (7, 11, 23, 1, 2, 3, 4), the branch base vs this,
years 8-16. Every run completes every goal. Fishing is the change that reaches PNW populations.

| | before | after |
| --- | --- | --- |
| Cutthroat trout | 11.4 (9.7-13.8) | 10.8 (9.4-12.1) |
| Herons, otters, bears (year 15) | 3.6, 2.6, 2.6 | 3.6, 2.4, 2.0 |
| Score | 65.6 (59.6-72.7) | 61.9 (58.5-71.0) |
| Invasive cover | 14.6% (7.0-21.2) | 18.6% (8.6-22.2) |

The first version, where fishers sought out drawn fish and always took one in reach, cut trout to
9.3, with one seed held at a single trout for six years; hence the pop/K rule. The score gap
follows invasive cover: some runs keep invasives very low by luck (3 of 7 before, 1 of 7 after,
and seed 3 the other way round), and plant spread reads only whether dispersers exist, nothing this
changes. Treated as noise; worth a look if it shows up again.

Cost: new code is 1.3% of a PNW community run's CPU in node (`--cpu-prof`), almost all of it
`canopyTop`, about 0.04 ms a frame. `ms/day` in balance-sim unchanged (17.2-17.8 both).

### Checks

- `tools/fishing-check.mjs`: profiles per map and mode, each style end to end, a PNW soak.
- `tools/woodpecker-trunk-check.mjs`: PNW fir and Atlanta oak: time on trunks, drawn on the bark.
- `tools/climber-cap-check.mjs`: data, a crowded grove spreading out, squirrels on the ground and
  up a tree from a fox, an Atlanta soak (squirrels per tree).
- `tools/animal-rhythm-check.mjs`: play and nocturnal data, frogs never play, bats by day.
- `tools/flight-canopy-check.mjs`: fliers inside a crown, four forested maps (limit 1%).
- `tools/bird-behavior-check.mjs` (vulture on the ground), `tools/moments-check.mjs` (stopover).
- `tools/moments-sweep-browser-check.mjs`: all 21 keystone moments on 7 maps in a browser.

### The tracking lens keeps the support (2026-11-02)

The tracking lens (`render3d/focus.js`) used to open a window about 0.85 tiles wide, starting at the back of the animal. That cut the woodpecker's trunk, the coral under reef fish and palm fronds under monkeys. One rule now covers every species: near the animal, only what lies between the camera and the animal's model box (`revealBounds`, now set for every pose) opens. The trunk an animal clings to (`st.trunk`, from `trunkCling`) stays unless it is wholly in front of the animal. Whatever lies below its feet near it, and shows below it on screen, stays. The wider gap opens gradually, over two window radii toward the camera. A new kind of support (a climber on a trunk or a rock face) sets `st.trunk` or a similar uniform; it needs no per-species shader patch. Check: `tools/follow-support-browser-check.mjs` (pictures in `tools/release-output/follow-support-*.png`), and `tools/canopy-reveal-browser-check.mjs` for covering leaves.

### The tracking lens sized to the animal, no box (2026-11-09)

Cole: on small animals the lens cut a cube out of the plants round them. Two causes: the "covers the body" test was the model's box, so its hole in grass was box-shaped, and the gap was a fixed 0.85 to 1.45 tiles whatever the animal, so a vole cleared a patch many times its size. Now what covers the body is an ellipsoid fitted inside the box (1.2 times the inscribed one: round on screen, tighter than the box, so palm fronds round a langur keep more, 90 to 94% against 87 to 93%), and the ragged canopy gap starts from the animal's outline on screen (`uFocusR`: 0.8 of the projected box corners' reach, centred on them, `uFocusC`) and flares 0.12 per tile toward the camera (`uFocusFlare`; none at eye level). The gap's look (ragged edge, shaded walls) stays: Cole preferred it to a smooth ellipse. Tried and dropped: a dithered soft edge and alpha to coverage (both a stipple, the latter by the Mac's graphics driver; Cole: "old school"); a true see-through fade would draw the plants twice. Check `node tools/tracker-lens-browser-check.mjs [dir] --shots [--gpu]`: vole, frog, wren, elk (PNW), weaver, dung beetle, elephant (Serengeti) from above, close and at eye level; it asserts the lens never shows less of the animal than no lens. `canopy-reveal-browser-check` already failed on oilpalm (13.6% of the langur hidden) before this change.

Ground-crossing squirrels (leapTail and crossesGround) follow the tapered trunk in trunk-run.js before resuming branch travel. Use the visible radius, since geometry/trees.js pads the collision cylinder by 25%. Drive the legs from drawn travel even when the simulation has stopped. canopy-support-check covers both directions and pausing on fir and oak.
