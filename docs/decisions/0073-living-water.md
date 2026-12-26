# 0073 Living water

## Rules

- Drawing only (`js/render3d/living-water.js`). Levels, depth, flow, shorelines and the ribbon (0034, 0048, 0054, 0055) are read, never changed. Floodwater keeps its own look (`floodLook`), as do waterfalls (`fallLook`) and the reef's sea.
- Two layers share the water's one mesh (`water-build.js`). `bedMat` multiplies the ground: light taken up by depth in the map's own water colour (`look.water`), and moving lines of sunlight. `waterMat` (`surfaceLook`) is the surface: own colour, silt, reflected sky, glints, rain rings.
- Draw order is ground (-2), bed layer (-1), everything solid (0), surface (2). The bed layer must stay out of the transparent queue: drawn later it stains lily pads, fish and wading legs by the whole depth beneath them.
- Ripples are worked out per pixel. Never go back to one wave normal per tile corner: a low sun turns it into white blocks.
- Carry a pattern on the current with `riding` (two copies, reset out of sight). Never multiply `vFlow` by the clock: the current differs from place to place, so the pattern shears further the longer the game runs.
- Lay ripples on the map (`vWXZ`). Only the drawn-out threads use the channel's coordinates (`vCurrent`), faded where those bunch up (pond mouths, stretch ends).
- Light comes from the lit material (`reflectedLight`), so night, weather, clouds, mist and golden hour need no code here. The bed layer isn't lit: it takes `uSunny` from scene.js and leaves mist and the far edge's melt alone.
- `waterQ` 0.56 and up is clear, 0.2 and down is silt (`murkOf`). A creek must visibly clear as its banks grow back, and brown water must stay brown under a blue sky (`stained`).
- No painted white: riffles are steeper ripples in thin fast water. `aWhite` still whitens cascades; a waterfall's white is its own (0050).
- Fast (`WATER_FAST`) drops the threads and the bed lines' wobble. Light (`LIGHT_DETAIL`) also drops fine ripples, glints and bed lines.
- Checks: `living-water-check`, `waterfall-check`, `water-check`, `terrain-patch-check`; look at `tools/water-review.html`, every map, noon, dusk, night, rain, snow and eye level.

## History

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

Next, not built: rings and wakes from animals, white water round stones, drifting leaves (proposal, phase 2).
