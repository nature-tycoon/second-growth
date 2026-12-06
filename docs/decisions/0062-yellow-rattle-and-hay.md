# 0062 Yellow rattle and the hay cut

## Rules

- All in `js/sim/hay.js`, called from `updatePlants`/`trySeed` (`js/sim/plants.js`), the `hay` tool (`js/tools.js`) and the drawing. No species names: rattle is any plant with `weakensGrass` (the share of a grass's vigour it takes; Weald `rattle` 0.5).
- Rattle: `markRattle` stamps grown rattle (g > `RATTLE_G` 0.4) onto its tile and the eight round it in `w.rattled` once a day (derived, never saved; null on maps with no such plant, so they pay nothing). Grass there (look `grass`/`tallgrass`, not sedge or rush) grows and seeds at 1 − drain (`rattleDrain`; a sown `exotic` ley ×1.4, so ryegrass at 30%, bent at 50%), thins into a gap at drain/(life × a year) a day, gives wildflower seed the grazed-sward pass in `trySeed` (`swardOpened`) and loses its `outlives` edge over wildflowers (`grassHeldBack`).
- Hay cut (tool `hay`, Remove, $4 a tile, all maps but the reef): grass to 0.42 and wildflowers to 0.45, never lower (above `meadowsHold`'s 0.35 and the goals' 0.4); shrub seedlings under 0.35 and tree seedlings under 0.2 go (trees through `removeTree`; guarded or planted trees stay); grown bushes and trees are mowed round (the tile is refused). `w.hayDay` (saved, in `EXTRA_ARRAYS`) is the cut's day + 1, negative for a spring cut.
- Timing only on temperate maps (`climate.seasons[0] === 'Spring'`: Hollis, Atlanta, the Weald): a cut in Apr–Jun costs that tile's wildflowers the year's seed (`seedCut`, multiplied into the seeding roll, never a test before it, so rng order holds where nobody cuts) and kills annuals (`life` ≤ 2, the rattle); Jul–Aug is the right time (one-time hints). Elsewhere a cut is only a cut.
- A cut opens the sward to wildflower seed for `HAY_OPEN` (6 months).
- Drawing: stubble is by calendar month (`stubble`: 1 the month of the cut, 0.5 the next, then gone), so it fades for every tile at the month's redraw, never tile by tile (0051). Flora draws cut tufts shorter and straw-coloured with no flowers or heads (no new pool); the turf is tinted straw. `hayDay` is in flora-changes' FIELDS.
- Undo zeroes any `EXTRA_ARRAYS` array a stroke created after its snapshot (mulch, hay).
- Checks: `tools/hay-rattle-check.mjs` (headless), `tools/hay-browser-check.mjs` (real game, screenshot `tools/release-output/hay-stubble.png`); seeded `balance-sim rewild 15 --map=weald`.

## History

2026-12-05 (weald-next s2). Yellow rattle was in the Weald meadow mix but only its description said it weakened grass. Real rattle cuts grass vigour by roughly half; Low Weald hay meadows are cut once in July, when the rattle's ripe pods rattle.

First version only slowed rattled grass's growth and seeding and gave wildflower seed a way in: over 8 years a sown 16×16 block came out the same with or without rattle (the sward hardly moves: forb seed lands on grass rarely). Real rattle opens gaps in the grass, so rattled grass now also thins into gaps; then the rattle block kept 148 wildflower tiles to 135 without, ryegrass 44 to 51, bent 20 to 29 at year 8.

The plan review (regression-reviewer) moved the cut from 0.3 to 0.42 (0.3 would have let trees through `meadowsHold` and un-met plant goals), sent seedlings through `removeTree`, made stubble by the month, and limited the spring penalty to temperate maps. Using `w.grazed` for the opening instead of `HAY_OPEN` was considered: it would also make grazers avoid the cut and change the herbivory numbers, so the cut keeps its own field.
