# 0091 Drinkers reach the water as drawn

## Rules

- **Whatever has to meet the water goes by the drawn waterline** (`drawnDepth`, `drawnWet` in `js/sim/drawn-water.js`), not the simulated one (`waterline.js`). The simulated line runs further up a bank, so an animal stood by it is left on bare mud. Resting spots, routes and anything that must stay dry still use the simulated line.
- `drawn-water.js` lays its sheet by the same steps as `js/render3d/water-build.js`: joined ponds and marshes, the bank ring, corner levels, the cut at a beaver dam. Change one and change the other. Its cache key must hold everything it reads.
- `refreshDrawnWater(w)` runs in `Wildlife.update` and in `bankSpot`. A few milliseconds when the map has changed, nothing otherwise.
- **One distance suits every animal:** a drinker's middle stands `DRINK_STAND` (0.33) of its body length back from the drawn water (`shoreSpot`, `js/sim/animal-positioning.js`). Forefeet are about 0.30 ahead of the middle and the lowered muzzle is beyond them. Never a distance per species. A larger value leaves muzzles dry, a smaller one puts feet in.
- A bank is worth walking to only if `drinkable(bank)` (the water is in reach and there is room). `short` is how much the reach misses by. Don't test `crowd` alone: some river tiles have their drawn edge out of reach, and the animal must take another tile.
- Flying birds keep the older path by the simulated line (they bathe and wade).
- An animal soaks, and so shakes itself dry, only where the drawn water covers it (`water-shake.js`). Otherwise every drinker on the mud would shake.
- **Checks:** `drink-reach-check` (every map, about 6 s), `animal-positioning-check`, `animal-steering-check`, `water-shake-check`, `otter-slide-check`, `home-range-check`, `motion-sweep-check`. To look closer: `node tools/drink-reach-probe.mjs [maps] [--live] [--detail]` for the gaps, `tools/drink-reach-shots.mjs <out> <map:species[:x,y]>` for pictures.

## History

2026-12-31. Cole noticed that some large animals drank from the sand. Measured, it was nearly every walking animal on all seven maps, and the small ones were furthest off. Everything stood 0.12 tiles back from the simulated line, whatever its size, with the drawn water another 0.1 to 0.4 tiles on.

Muzzle short of the water, share of stands, before and after: pnw 61% and 0%, weald 71% and 0%, serengeti 54% and 1%, chinandega 76% and 1%, atlanta 80% and 0%, amazon 70% and 0%, sumatra 65% and 0%. Median gaps before were up to 0.42 tiles (opossum, raccoon).

Found on the way: `drawnDepth` itself was off the drawn sheet on creek banks, below dams and round joined marshes, and was rewritten to the mesh's rule. With a truer waterline the otter slide met corners its belly can't bend round, so `slideLine` refuses a lip steeper than `SHEER` (28°). `animal-steering-check` now judges "back to the water" by the drawn line.

Effects elsewhere: animals drink as often as before (474 and 507 drinks over 21 seeded runs of 90 days on seven maps) and a simulation step costs about 5% more. Two checks that play out random scenes went over their limits and were given fairer samples, limits unchanged. `tail-slap-check` watches 12 farms, not 6 (slaps on farms 7 to 18: 15 before, 16 after). `turn-step-check` counts a turn on the spot whole, by where the head was as it began; a startled grazer's first still frame had counted as grazing and its steps as standing (grazing turns on still legs: 2.6% before, 3.1% after, over 8 seeds).

Still open: the elephant's trunk curls back between its forefeet when the head is down, so its tip ends about 0.06 tiles short at any dry distance. That is its pose, not where it stands. The check allows trunk drinkers (trait `neckDip` false) 0.12. Flying birds were not measured. Along the map's outermost row the picture also draws water from beyond the fence, and a hoof can be wet there.
