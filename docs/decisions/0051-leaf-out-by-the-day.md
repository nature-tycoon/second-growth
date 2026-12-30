# 0051 Leaf-out by the day (drawing only)

## Rules

- Seasonal looks of temperate deciduous plants, temperate groundcover and dry-forest deciduous trees (`DAY_PHASED`) come from `plantPhaseOn(p, day, x, y, cool)` (`js/data/plants.js`), not the month: each plant has its own leaf-out, summer-dry, autumn-colour and leaf-drop day (`leafDays`): bushes first, then groundcover, then trees, `leafOut` days later still (oaks, Oregon ash), 0–5 days between individuals, up to 3 days later on the map's highest ground (`phenoCool`). Bloom and fruit keep their months, shifted ±3 days per plant; a species with `look.winterBerries` (the snowberry) turns and drops its leaves on these days while its fruit months run on.
- Drawing only. Food (`isBlooming`, `isFruiting`), shade (`plantLeafCover`), the terrain's turf tint and the 2D sprites still go by the month; don't feed `plantPhaseOn` into the sim without a balance run.
- `flora.js` asks `phaseOn(game)` for every plant it draws, except decorative edge shrubs, which keep `plantPhase` by the month. Every living tree on playable land comes from that tile's `world.tree` record. Keep the woodland fringe to shrubs and grass until a real seedling establishes. Check with `node tools/woodland-edge-check.mjs`.
- `FloraChanges.find` compares each tile's phase on the last drawn day with today's and redraws only the tiles that turned (a few hundred a day in spring and autumn, none in midsummer); a new month still redraws everything. Anything new that reads `plantPhaseOn` must be on a tile this diff covers, or it shows a stale phase until the month ends.
- Same answer for the same plant, day of year and tile every year (hash of x, y; no rng).
- Climbers on a crown that changes scaffold are carried by `regripCanopy` (0049), now tree by tree.
- Check: `node tools/leaf-out-check.mjs` (spread, order, determinism, redraw counts).

## History

2026-11-20 (idea batch cinema-creeks, session 7). Cole: every bush leafed out on the same spring day. Before, `plantPhase(p, month)` flipped every plant at a month boundary (10 game days). Now 10–90% of Hollis's deciduous plants leaf out over about 12 game days (four weeks of the calendar), oaks last; autumn colour and leaf fall spread over a similar window. The day's diff costs about 1–2 ms per game day on a 120×90 map.

2026-11-21 (waterfall-polish session 7b). The release check's scenes are on day 20, the first day of the month the Chinandega dry forest leafs out in. By the month every deciduous tree there was drawn leafing out; by the day all 1,331 are still bare (they leaf out on days 21–28). So the Chinandega forest references now show the bare dry forest, and its work budget was refreshed: draw calls 75 → 89 (one bare-tree model per species and variant, in the view and the shadow pass), triangles about the same (Fast 0.49M → 0.48M, High 0.94M → 0.97M), geometries +14. Accepted as the real, intended cost: a dozen draw calls is small next to the triangle and pixel costs in the [performance review](../performance-review-2026-10-23.md).
