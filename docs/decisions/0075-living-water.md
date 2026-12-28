# 0075 Living water

## Rules

- Drawing only (`js/render3d/living-water.js`). Levels, depth, flow, shorelines and the ribbon (0034, 0048, 0054, 0055) are read, never changed. Floodwater keeps its own look (`floodLook`), as do waterfalls (`fallLook`) and the reef's sea.
- Two layers share the water's one mesh (`water-build.js`). `bedMat` multiplies the ground: light taken up by depth in the map's own water colour (`look.water`), and moving lines of sunlight. `waterMat` (`surfaceLook`) is the surface: own colour, silt, reflected sky, glints, rain rings.
- Draw order is ground (-2), bed layer (-1), everything solid (0), surface (2). The bed layer must stay out of the transparent queue: drawn later it stains lily pads, fish and wading legs by the whole depth beneath them.
- Ripples are worked out per pixel. Never go back to one wave normal per tile corner: a low sun turns it into white blocks.
- Carry a pattern on the current with `riding` (two copies, reset out of sight). Never multiply `vFlow` by the clock: the current differs from place to place, so the pattern shears further the longer the game runs.
- Lay ripples on the map (`vWXZ`). Only the drawn-out threads use the channel's coordinates (`vCurrent`), faded where those bunch up (pond mouths, stretch ends).
- Light comes from the lit material (`reflectedLight`), so night, weather, clouds, mist and golden hour need no code here. The bed layer isn't lit: it takes `uSunny` from scene.js and leaves mist and the far edge's melt alone.
- `waterQ` 0.56 and up is clear, 0.2 and down is silt (`murkOf`). A creek must visibly clear as its banks grow back, and brown water must stay brown under a blue sky (`stained`).
- The drawn current drains to an outlet and never climbs (`channelFlow`, `runs`): the river, else standing water, else the lowest way off the map, never the creek's own source because a pond or dam cut it below. Where the drawn sheet still climbs, the water stands. Never pick an outlet by position alone: read the level. Stretches part at divides, so a patch must also walk again any stretch the changed one now runs into (`dissolve`).
- Marsh water (`aMarsh`, real `T.MARSH` tiles only) is still, dark and plant-stained: no bed sunlight, almost no glints, a dull uneven sky. Floods, ponds, creeks and rivers have `aMarsh` 0 and must look the same with the marsh code gone.
- `setWorld` takes away everything the last land drew, the bed layer too: left behind, it stains the next land with the old shores.
- No painted white: riffles are steeper ripples in thin fast water. `aWhite` still whitens cascades; a waterfall's white is its own (0050).
- Fast (`WATER_FAST`) drops the threads and the bed lines' wobble. Light (`LIGHT_DETAIL`) also drops fine ripples, glints and bed lines.
- What moves on the water is `js/render3d/water-life.js`: rings and wakes, white water at stones, floating leaves, each a small patch laid on the surface. Never add a search for nearby ripples to the water's own shader: every pixel of water would pay for it.
- A wake is rings dropped along the animal's path (`wade`), strong at the flanks. At most `RINGS` 96 and `LEAVES` 40; when full, the ring farthest from the middle of the view goes. Fish leave none, only a rare rise.
- No ring is a perfect circle: noise of its own (`own`) bends it and sinks stretches of it, and wakes drop them at uneven gaps. Keep them faint, never near-white. A wake's patch is turned to its heading, so turn its slope back before comparing it with the eye.
- White water follows the stones drawn (`Riverbanks.drawnStones`; Fast draws half), so none is left without its stone. Stones standing in a creek are `mid` in `riverbanks.js`: scenery only, creek tiles, top just clear of the water.
- The river's banks are one smooth, wandering line each (`river-edge.js`), passed through `aRibbon` like a creek's (0055): only corners beside the river are cut, mouths stay open, and at most about a tile of river is left bare where its tiles jump. `Terrain.depthAt` is the depth as drawn; `waterAt` (levels, animals) ignores both cuts. Reef impacts use an explicit sea level and draw after the sea. Never put freshwater drift or submerged fish wakes there.
- Checks: `living-water-check`, `creek-flow-check` (drawn current against drawn level, every map, after digging, dams and dry gaps), `water-life-check`, `river-edge-check`, `riverbank-check`, `waterfall-check`, `water-check`, `terrain-patch-check`; look at `tools/water-review.html`, every map, noon, dusk, night, rain, snow and eye level.
- Rain bends the lit normal on both fresh water and floods (`rain-ripples.js`). Keep the impacts small and faint, with new centres each cycle. Dust and spray share one depth-tested batch (`footfall.js`, 400 particles including the feather allowance). Queue contacts after posing, before WaterLife updates. Never project a fallback circle on dry land.

## History

2026-12-26, uphill water, bank shape, marshes (batch 2026-12-26-watching-closely, session 2):
- Uphill water: `channelFlow` always took a view edge as the way out, even a creek's source. Any pond, dam or dry gap cut PNW's creek from the river, and 34 to 73 tiles above it were drawn running backwards; Amazon's north creek did so as generated. On the old code 60 of 64 cases of `creek-flow-check` failed. Chinandega's creek bed has a real hump of about 0.9 level near (37,39); the water is now drawn standing behind it.
- Dark hard-edged shape by the creek: the last land's bed layer, left in the scene by `setWorld` on a new game, map change or load. It stained the new ground wherever the old land had water and the new one has none.
- Marshes shared the pond's clear water, so shallow ones showed bright bed sunlight and glints on blue-green. A first try, stain alone, came out flat and muddy; the uneven sheen (the existing gust noise, no new texture read) is what keeps it alive.

2026-12-26 — Replaced the overlay ellipses with stride-driven dust, ballistic spray and surface ripples. Dust uses the drawn stride and subsides on wet ground. Only some falling droplets leave an echo, so one splash cannot fill the ring pool. Cole wanted the rain more subtle, so the returning wave is weaker and the leading wave smaller.


Cole, 2026-12-26: the last redo "looks flat and fake" and no longer matches the new models. Findings, research, options turned down (mirror reflections, bending the bed through a copy of the frame) and the first test are in [the proposal](../proposals/water-2026-12.md).

Cost of the water, median of synced draws, M5, 2400x1500, two alternating runs each side (readings taken while the chip was throttled left out):

| View (river) | Before | After |
| --- | --- | --- |
| PNW, High, zoom 0.7 | 0.6 ms | 1.0 ms |
| PNW, High, zoom 2.4 | 1.1 | 1.5 |
| Sussex, High, zoom 0.7 | 0.55 | 0.9 |
| Sussex, High, zoom 2.4 | 1.35 | 1.5 |
| PNW, Fast, zoom 2.4 | 1.45 | 1.6 |
| PNW, Light, zoom 2.4 | 0.75 | 0.7 to 1.3 (noisy) |

The proposal asked for Fast and Light no dearer than before. Fast is about 0.15 ms over; Light is within the noise. Real weak laptops and phones are not measured: watch `perf_sample` after release.

The drawn pattern moved downstream at 70 of 72 creek and river spots (PNW, Sussex, Sumatra), by matching pictures 0.12 s apart. The ripple texture takes about 47 ms to make, once, while the game loads. One more draw call and one more shader program.

Cole approved the look in motion, 2026-12-26.

Phase 2, built the same day at Cole's word: rings, wakes, white water, leaves, clearer gusts on still water. Its cost, median of synced draws, PNW river, zoom 2.4, M5, 2400x1500: three animals in the water 0.1 ms on High; a herd of 21 at the ring cap 0.3 to 0.4 on High, 0.2 on Fast, 0.1 on Light (0.7 on High before the cap came down from 160 and the faintest parts were left unlit). Up to two draw calls and one shader program. The light on the bed now goes in morning mist, where it used to glow through.

Cole approved phase 2 in motion, 2026-12-26.

Not built: bending the bed through ripples on High (phase 3). 

River edges, the same day (Cole: "Fix river edges first"): the river's tiles ran its waterline straight along a row, then a whole tile sideways. Smoothing the land itself would have changed maps and saves, so only the drawn edge moves. A slow curve (`BAR`) leaves a low muddy bar here and there; at twice the size the mud read too heavy. Sunlight on the bed now fades in brown water: it was an orange net over Atlanta's river. No extra draw call or program, and timed no dearer than before (on a throttled machine, so only as a comparison).

Softer ripples, 2026-12-26 (Cole: "a little too strong and perfectly circular. They look old school and fake"): rings were exact circles, equally bright all round, dropped every 0.17 tiles. Now bent, broken and fainter, with uneven spacing, size and life. The light side of a wake's rings also ignored the way the animal was heading; fixed. One more texture read per ring pixel, not timed.

2026-12-27. Close-up cost, keeping the same water. At full night only, skip the moving
sunlight on the bed. The uniform branch leaves depth absorption and mist intact. For the
ground beneath it, tintAt skips the nearest tile lookup when the filtered tint alpha is
exactly one (0019). The original blend gives that tile zero weight. Keep the contrast
test at every partial edge.

Alternating the previous and current shader in the same frozen PNW scene, High,
2880×1800 on M5, pond (93,37) at zoom 4.5, median synced draw over 32 bursts each:
day 7.2 to 7.0 ms, night 7.0 to 6.6 ms. Creek and river were level. This isolates
drawing and uses a different fixture from 0081. Full-frame pixel comparisons at
the pond differed by one 8-bit step in three channels by day and two at night.
No change to the lit surface, filtering, resolution, draw order or water simulation.
