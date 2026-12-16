# 0027 Plant colonization and succession

## Rules

- Layered on 0028: 0028 owns how trees die, wait and regenerate; this record owns which species arrive and establish, the moisture they need, and the groundcover community. Shared engine rules in `sim/plants.js` and `sim/environment.js` plus data; no per-species code.
- Every seed goes through `trySeed`. Regional seed rain (`regionalRain`, map `regionalRain`, reef 0) picks a random native; `seedTravel(p)` (overridable `p.seedTravel`) sets its odds. Set `w.seedFrom` before any new `trySeed` caller.
- `forestDamp(w, i)` is shade and humus for what grows. Anything reading `w.moist` as soil water (windthrow, fire, flooding) subtracts it.
- Light only matters to young trees: from `CANOPY_G` (0.6) a tree gets its own best light in `updatePlants`.
- Natural recruitment × `patchOdds` (`plantAffinity`); invasives are exempt. Checks that pin exact `trySeed` odds divide it out, and checks of edge or forest seed set `def.regionalRain = 0`.
- Sward succession: a native living twice as long takes a tile at `OUTLIVE` × `compete`; groundcovers living 10+ years (`TUSSOCK_LIFE`) die back at 1/life. Shade plants scorch (`SCORCH`). `meadowsHold` holds only open meadow.
- A thick sward slows woody seedlings and suckers: grass, sedge ×0.3 (savanna ×0.1), forbs ×`FORB_SWARD` (0.5). Grown native shrubs (g > 0.9) age out at 1/`life` a year, as long groundcovers do (invasives exempt: their balance is the difficulty's; bank scrub within 2 tiles of water exempt: it resprouts, and dying it halved PNW's creek shade). Before 2026-12-15 forb meadows gave no hold and shrubs never died, so scrub only spread.
- Summer-dormant bulbs (`dormant: [months]`, camas): in those months `updatePlants` skips their growth, die-back, grazing loss and seeding, and `trySeed` can't take their tile (month from `w.canopyMonth`). Judged against summer moisture, camas died every July.
- Bird-carried bush seed (`disperse` with a radius boost) is mostly lost (`PERCHLESS_LOSS` 0.6) unless it lands within a tile of a perch: a tree over 0.4, a snag or a fence. Berry bushes gather at wood edges, round lone trees and along fences (nucleation) instead of speckling the meadow (2026-11-20, cinema-creeks s7).
- Clonal shrubs (`clonal`) put `CLONAL_SHARE` (0.75) of their spread into a sucker on one of the 8 tiles beside them (`sucker`, `seedFrom` 'sucker'); the rest goes as seed. Acorns (`cached` trees, `sim/acorns.js`) fall only in `ACORN_MONTHS` (Sep–Oct), sized by the map-wide `mastCrop` (from `runSeed` and the year: no saved state, no `game.rng` draw); animals with the `caches` trait (tiles carried: squirrels 4, Steller's jay 30) bury them, preferring open ground by a wood edge (`seedFrom` 'cache'), the rest drop under the parent and seldom take (`SURFACE_ODDS`). `cacheSpots(w)` is the drawing's hook (newest 64, not saved); jays and squirrels act those caches out (`sim/acorn-caching.js`, 0030), never adding one. Probe: `tools/acorn-clump-probe.mjs`. Mast years feed the acorn-eaters (backlog s10): the trait `eatsMast` (0-1; squirrels and deer by kind, jays, chipmunk, wood duck, woodpigeon by species; domestic herds never) scales an animal's capacity K by the crop that fed it (`feedingCrop`: this autumn's from September, else last autumn's) through `mastFeed`, applied before `def.max`: +`MAST_BOOM` (0.5) × eatsMast × oakiness after a mast, −`LEAN_CUT` (0.25) × after a lean year, unchanged after an ordinary one, so balance tuned on ordinary years stands; oakiness is the smaller of grown masting trees / (0.3 × grown trees) and / (0.03 × land), counted in `updateGlobals`. Births follow the room through the ordinary odds; nothing is spawned. Probe: `tools/mast-year-probe.mjs [map] [years] [--off]`. The agouti carries `caches` (3) but the Brazil nut still spreads by `disperser`.
- Herbivore effects stay in `trySeed` and the growth step (`grazedRecruitOdds`, `grazedGrowth`, now 0033); don't tune mesquite away in the plant engine.
- Regional rain uses the game rng, so any change shifts every later roll: compare runs by trend over several seeds. Hemlock and redcedar won't start in an open field; fixtures that sow in the open use another tree.
- Checks: `node tools/plant-establishment.mjs [maps] [years]` (why a species never shows up), `dispersal-check`, `plant-ecology-check`, `succession-check`.

## History

2026-10-31. Playtesters left farms untended for 100–850 years. On the PNW map almost every tree
ended up Douglas-fir, and camas, Oregon sunshine, skunk cabbage, cattail, bulrush, red huckleberry,
vine maple, oceanspray, Oregon ash, hemlock and redcedar never appeared, nor did a flower-rich
grassland. The Serengeti never grew a fireball lily, baobab or candelabra tree. Plants looked
"extremely uniformly distributed", ferns stayed green for years after a clearcut, and Cole asked
for birch. Cole agreed the design below on 2026-10-31 (paper birch on PNW, meadows about 30–40%
flowers), and then that it sits on top of the earlier tree-dynamics work, [0028](0028-succession-dynamics.md),
merged first: 0028 owns how trees die, wait and regenerate; this record owns which species can
arrive and establish, the moisture they need, and the groundcover community.

### Diagnosis

`tools/plant-establishment.mjs` runs an untended farm headless and reports, for every species on
a map: the share of land it could take, how many seeds arrived and from where (parent, edge rain,
birds, wind, floods, burns, regional rain), germinations, plants alive at years 15/50/100/200/400/800,
and why the other seeds failed (`w.seedLog`, a hook in `trySeed` that costs nothing when unset).
Before this change (seed 1987):

- **No seed source.** A species can only arrive from outside the farm if it is on one of the map's
  edge, wind, berry, flood or burn lists. Missing from all of them: PNW camas, sunshine, cattail,
  tule, skunk cabbage, huckleberry, oceanspray, ash, oak (only remnant trees); Serengeti fireball
  lily, aloe, baobab, candelabra; 12 Atlanta natives; 1–6 on each other map. That was most of the
  reports.
- **Ground too dry.** 79% of PNW land sat at moisture 0.2–0.4 for 800 years. Redcedar needed 0.5
  and soil 0.4, hemlock 0.4 and soil 0.45, so their seed from the north edge almost always fell on
  ground too dry or too sunny: 2 and 28 germinations in 800 years.
- **Fir refills its own gaps.** Douglas-fir established in tree light down to about 0.25, a closed
  stand, and trees died almost only of old age (400 years) or fire. Fir went 81% of trees at year
  100, 94% at 200, 99% at 400 and 800.
- Serengeti untended goes to invasive mesquite (88% of trees at 800); its baobab got 7 seeds in 800
  years and the candelabra tree died out (thickets crowd its seedlings).

### Decision

Shared engine rules in `sim/plants.js` and `sim/environment.js`, plus data calibrated to the real
habitats. No per-species code.

1. **Regional seed rain** (`regionalRain`, after the edge/wind/bird rain). Up to 4 tries a day at
   peak season (× the month's `spread`, × the map's `regionalRain`, default 1, reef 0), each a random
   native, non-exotic species. How its seed travels (`seedTravel(p)`, overridable with
   `p.seedTravel`) sets the odds: wind 1, water 1, birds 0.8, heavy nuts/bulbs 0.25. Water-carried
   seed (aquatic, mangrove, or wet-ground plants) lands within a tile of water. The seed then goes
   through `trySeed` like any other, so what comes up follows the habitat. The edge lists stay the
   bulk; this is the trickle that lets rare natives turn up at all.
2. **Old forest makes its own damp floor.** `forestDamp(w, i)` (`sim/environment.js`) adds
   `0.14 × canopy²` (up to +0.14 under a closed canopy, on top of the old 0.06 × canopy) and
   `(soil − 0.4) × 0.15` for humus. It is shade and humus, not waterlogged ground: windthrow's
   rooting term and fire's dryness read moisture without it, since 0028 gives both their own canopy
   terms. (Counted there too, it threw down 0.6%/yr of grown firs and nearly stopped forest fire.)
   Data: redcedar moist 0.42+, soil 0.3; hemlock moist 0.35+, soil 0.35.
3. **Who regenerates where** (PNW data, on 0028's mortality and waiting saplings). Real lifespans:
   Douglas-fir 750, redcedar 1000, hemlock 500 (were 400/600/400). Hemlock and redcedar need some
   shade to start (light up to 0.7 and 0.85: in an open field Douglas-fir and alder take the ground,
   as on real Cascade old fields), and back to their own seed crops (0028 had raised them 1.5–2× to
   get past the dry ground this record fixes). Douglas-fir is windfirm (0.6, deep-rooted; hemlock
   0.3, redcedar 0.35) and tolerates moist ground up to 0.85. Bigleaf maple needs light 0.42+ and
   snowberry 0.35+ (open woods, not under conifers). **Light only matters to young trees**: a tree at
   g ≥ 0.6 (`CANOPY_G`) has its crown in the canopy, so `updatePlants` gives it its own best light
   (`plantSuit(w, i, p, p.light[1])`); 0028's suppression term still weighs the saplings below.
   Without this, a grown fir in a closed stand, or a grown hemlock in the sun, counted as a poor site.
   The PNW mix then moves the way real stands do: Douglas-fir dominant for the first two centuries,
   hemlock and redcedar building underneath and sharing the canopy by year 400 (Franklin & Dyrness
   1973; Spies & Franklin 1991), with fir coming back where fire or big blowdowns open the ground.
4. **Patches, not carpets.** Natural recruitment odds × `clamp(sqrt(plantAffinity), 0.08, 1)`: the
   same stable noise seed mixes already use, so each species keeps to its own drifts and clumps and
   the ground reads as a mosaic. Invasives are exempt so the difficulty setting still sets how hard
   they press.
5. **Succession in the sward.** On equally good ground a native that lives at least twice as long
   as the resident native can take its tile, at half the push a better-suited plant gets
   (`OUTLIVE` 0.25 × `compete`). Pioneer legumes and weeds give way to bunchgrasses and perennials.
   To keep it from ending as one grass, groundcovers living 10+ years (`TUSSOCK_LIFE`, bunchgrass
   tussocks, sword fern) die back at 1 / life a year and leave a gap the quick-seeding wildflowers
   get into first. Sown Serengeti grassland turns to red oat grass (Themeda) over about 50 years;
   untended, its wildflower share runs 40–60% for the first centuries and settles near 17% by year
   800 (the real Themeda grassland's forb share is roughly 10–20%; before this change it was 65% and
   rising). PNW meadows stay 30–50% flowers. Tried and dropped: a die-off for every herb (bare patches,
   −20% meadow in the restore run) and the takeover at full push (Serengeti flowers fell to 4%).
6. **Shade plants scorch.** A groundcover in light more than 0.15 above its range dies back at least
   `SCORCH` (0.012) × 0.5 a day, however slowly it grows: sword fern is gone within one summer
   after a clearcut instead of three years.
7. **`meadowsHold` only holds meadows.** Gardens and paddocks keep open meadow (a groundcover needing
   light ≥ 0.3), but not ferns and woodland flowers under a fallen tree, which before blocked any
   tree from coming back once gap mortality started (Atlanta lost most of its canopy).
8. **Paper birch** (Betula papyrifera) on PNW: a wet-ground pioneer that wind-seeds into burns and
   bottomlands, beaver food, drawn with the alder model and white bark, in the pioneer mix. Atlanta
   already has river birch.

### Hook for herbivore pressure (workstream E2)

Where herbivores shape the forest mix, keep it in `trySeed` and the growth step, not a new pass:
`trySeed` multiplies `odds` by `grazedRecruitOdds(w, i, p)` (seedlings eaten as they come up) and
growth by `grazedGrowth` (saplings browsed back), both in `sim/grazing.js`. Make those read a
per-tile herbivore load (kg/ha) and a per-species palatability (`browse`, `graze`), and the gap
rules above decide who wins the opening.

#### Known gap for E2: mesquite on an untended Serengeti

An untended Serengeti farm turns to invasive mesquite thicket: 73% of trees at year 100 and 82–88% at
200–800 before this change, 60–75% at year 100 after (it varies with the run). This change didn't
cause it. Fire still runs (seed 1987, 100 years: 91 fires and 45k tiles burned before, 99 and 65k
after), and grazing pressure still builds. Mesquite escapes both by design. Grazing pressure skips
invasives entirely (`grazedRecruitOdds`, `grazedSeedlingLost` and `grazedGrowth` return early for
`p.invasive`, decision 0011), as does the savanna rule that a grown tree's roots keep other seedlings
out (`crowded` in `trySeed`). Fire only kills young mesquite, and grown trees survive 60% of burns.
In the real Serengeti, browsers (elephants, giraffe, goats) and hot dry-season fires keep woody
encroachment in check, and Prosopis takes over mainly on overgrazed, fire-suppressed communal land.
E2 should give herbivore pressure a say over invasive woody seedlings too, by palatability: goats and
camels eat Prosopis pods and seedlings, cattle spread the seed. Don't tune it away in the plant
engine. Until then, keeping grassland open on the Serengeti is the player's job (pulling, cool burns).

### Consequences

`node tools/plant-establishment.mjs`, seed 1987, untended: PNW 400 years with animals, Serengeti 800
with `--still`, the other maps 200 with animals. "Main" is before 0027 and 0028; "0028" is the tree
dynamics alone (commit 2366f1b); "now" is both.

- **PNW trees** (main → 0028 → now). Year 100: fir 81% → 89% → 74%. Year 200: fir 94%, no hemlock or
  cedar → fir 80%, hemlock 11%, cedar 6% → fir 64%, hemlock 14%, cedar 13%, maple 7%. Year 400: fir
  99% → (0028 not run) → fir 41%, hemlock 33%, cedar 25%. Fir leads for two centuries and then shares
  the canopy, as in real westside stands (Franklin & Dyrness 1973; Spies & Franklin 1991).
- **PNW natives present**: 20 (main) → 21 (0028) → 31. Cattail, tule, skunk cabbage, red huckleberry,
  vine maple, oceanspray, Oregon sunshine, Oregon ash, oak and paper birch all come up on their own
  and persist (cattail 318 tiles and tule 214 at year 400, huckleberry 297, vine maple 452). Sword fern
  covers the forest floor (8,285 tiles). Camas stays rare (1 plant at year 400): it needs open wet
  meadow, which an untended valley loses to forest. E2 grazing and burns are what keep it.
- **Serengeti at year 800**: meadow 775 tiles (0028) → 3,325, wildflowers 52% → 19% of it as red oat
  grass matures (40–90% in the first centuries; real Themeda grassland's forb share is roughly
  10–20%, Cole's target 30–40%). Mesquite 87% → 57% of trees (the known E2 gap above). Baobab, which
  never established on main, comes up from regional seed.
- **Year 200 elsewhere** (main → now): Amazon Brazil nut 78% → 21% of trees (fig 36%, mahogany 16%);
  Atlanta 1,495 → 2,931 trees and 15 → 24 natives; Chinandega neem 57% → 27% and 18 → 24 natives;
  Sumatra 22 → 26 natives.
- **To watch**: shade-tolerant understory trees can take a large share of the canopy slots, because
  every tile holds one tree and they wait in the understory for any gap: flowering dogwood is 24%
  of Atlanta's trees at year 200 (magnolia and red maple 17%), and mangosteen 30% of Sumatra's. Both
  are real understory species of those forests, but a quarter of the canopy is more than real
  woodland has. If it shows in play, the knob is their light range or 0028's `cndd`, per species.
- **Cost**: `node tools/daily-tick-ab.mjs` on one 60-year Hollis restore world, both load orders:
  against 0028 alone about +2% per `dailyTick` (+2.5% ± 2.1 and −1.7% ± 1.9, noise); against main
  +6% to +12% (about 0.5–1 ms on an ~8 ms tick; 0028's own share was about +3%). `dailyTick` runs
  once a game day: at top speed (8 days a second) about 0.1 ms per frame on average, up to 1 ms more
  on the frame that runs it, inside the 10 ms top-speed ceiling.
- **Seeded `balance-sim restore 15`** (seeds 7, 11, 23; main → 0028 → now): score 61/55/62 →
  61/64/60 → 58/58/69; plant species 24/21/23 → 24/25/24 → 27/29/28; invasive 25/31/27% → 26/24/28%
  → 33/31/21% (mean 27.5 → 28.4, within seed noise); elk, deer, beaver and meadowlark within noise.
- An untended PNW farm has almost no meadow after 50 years, before and after: blackberry and then
  forest take the old fields, as they would on a real abandoned farm west of the Cascades.
  Flower-rich grassland needs something holding trees back (fire, grazing, the player).

### Camas persistence (2026-11-14)

An ecologist playtester (Jacob) found no camas after 120–850 untended PNW years. Seeded probe (seed 1,
invasives off, 80 years): camas arrived by regional rain, took 31 times, lived a median 2.3 years and
was gone by year 40. Deaths fell in Jul–Sep: open-meadow moisture runs about 0.40 in spring and
0.14–0.17 in July–August, under camas's 0.35 floor, so every summer it scored 0 suitability, shrank
and fireweed took the tile. Real camas withers after seeding in June and rests as a bulb until the
rains. Fix, smallest that worked (each step measured over 400 years, seeds 1 and 2):

- `dormant: [3, 4, 5, 6]` (Jun–Sep) alone: median life 2.3 → 12–17 years, deaths only under
  encroaching shrubs and trees, but still 0–7 tiles (too few seeds: about one every two years per plant).
- Lowering the moisture floor to 0.25 or 0.30 did not help; nor spread 0.05.
- Seed that lands is mostly blocked by forbs holding the sward (`resident`, camas as suited as them);
  its long-life push was `compete` 0.15 × 0.4 × `OUTLIVE` ≈ 1.5% per seed.
- Kept: dormancy + `spread` 0.08 + `compete` 0.4. Camas tiles at years 50/100/200/300/400, invasives
  off: seed 1 196/216/226/154/102 (before 1/0/0/0/0), seed 2 141/112/230/280/303 (before 9/6/1/0/0),
  of about 10,800 tiles, so it persists without taking over. Most of it grows in the moist, shrubby
  ground by the creeks (light ~0.65), little in the drier open meadow.
- Invasives on: still dies out by year 200 (seed 2: 22/18/6/1/0), as reed canarygrass and the
  invasives take the moist ground; that matches real wet prairies.
- `calibrate pnw 15 8`: score 66 → 65 (in range), meadow 1953 → 1791, shrub 2535 → 2702, native
  .46 → .42, invasives 22% → 24%: a small shift, partly the rng moving; not chased.

### Gotchas

- `w.seedFrom` tags where a seed came from for the diagnostic; set it before any new `trySeed` caller.
- Regional rain uses the game rng, so any change to it shifts every later random roll: compare runs
  by trend over several seeds, not tile by tile.
- `patchOdds` (`plantAffinity`) costs two noise lookups per recruit that reaches the lottery.
- Anything that reads `w.moist` as soil water (windthrow, fire, flooding) should subtract
  `forestDamp(w, i)`; the damp forest floor is for what grows there.
- Checks that pin exact `trySeed` odds divide out `patchOdds(p, x, y)`, and checks of edge or forest
  seed set `def.regionalRain = 0` for the test (see `tools/dispersal-check.mjs`).
- Hemlock (and less so redcedar) won't start in an open field any more; fixtures that sow it in the
  open use another tree.

### 2026-12-15: more grassland on Sussex and PNW

Cole found the Sussex and PNW farms overrun by shrubs. Probing where shrub seedlings took (Sussex rewild, PNW restore, years 10-13): about 40% of Sussex's landed in thick wildflower sward, which had no hold on woody seedlings (they took 4x as often as in grass), and grown shrubs had no death but fire, drought and shade. Adding the forb hold and age die-back, seed 7 at year 19: Sussex rewild scrub 42% -> 37%, grassland (meadow + ley) 44% -> 50%; Sussex untended scrub 51% -> 45%; PNW restore shrub 17% -> 14%, meadow 37% -> 42%. calibrate all 15 3: the Weald's shrub-over-reference finding cleared, other maps within seed noise. Not solved: with the herds out, Sussex scrub still reaches about 55% by year 40 (grassland 18%), because grazers never push back grown scrub; the wood-pasture reference is 35/25/35.
