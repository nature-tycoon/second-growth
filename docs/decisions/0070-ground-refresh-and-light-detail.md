# 0070 Complete ground refreshes and Light detail

## Rules

- A daily ground repaint still costs one band of rows per frame. Keep the last complete ground on the graphics chip while writing the next one into the existing CPU arrays. Publish all four attributes and all three textures together on the last band. Only a standalone patch limits the uploaded rows.
- Finish a pass even if another day arrives. Restart on a new month to avoid mixing palettes. An intervening brush edit publishes a complete surface immediately. A world swap or full reshape discards the queue.
- Light is a drawing setting only. Reuse Fast's plant generation and ground shader. At a wide zoom (below 0.75) show far crowns, keep the cover colour and omit individual grass blades. Keep animal poses, close models and simulation rates unchanged.
- Light caps resolution at one pixel per CSS pixel, disables cast shadows and plant wind without overwriting preferences, and simplifies weather, water and soil. Auto targets 30 fps. A manual frame cap still wins.
- Automatic desktop detail can drop from Fast to Light after twenty consecutive three-second windows below 20 fps during play. Follow the existing trial and recovery rules to return to Fast. Never override manually selected Detail.
- Check with ground-patch, brush-render, animal-trails-browser, auto-quality, light-detail-browser, plant-view and plant-view-browser. Run the hardware comparison with `LIGHT_DPR=1 LIGHT_BENCH=1 nice -n 15 node tools/light-detail-browser-check.mjs`.

## History

2026-12-12. Cole saw the ground refresh in strips at top speed. Three.js already stores the displayed version separately from the JavaScript arrays. Holding the upload removes the sweep without allocating a second terrain. A browser pixel comparison across a season change showed no change on the first three draws and the complete change on the fourth. Daily ecology can still progress during those draws. Plants have their own regional rebuild budget.

For a stationary PNW forest at zoom 0.7 on the Mac, alternating Fast and Light at the same 1120×700 viewport and buffer (1×) gave median synchronized draw times of 5.3 and 2.8 ms across the bursts. Geometry fell from 589,250 to 317,230 triangles. Switching only to earlier far crowns had left most of the cost in grass, hence the grass cutoff. This isolated draw test excludes simulation and does not predict Intel HD 520 frame rates. The Mac was under load. Higher-DPI screens also trade resolution for speed.

Top speed on a three-year PNW farm, 1440×900 viewport at device pixel ratio 2, 60 fps requested. Fast starts at 2160×1350 and Light at 1440×900, with automatic resolution enabled. The synchronized draw includes the GPU wait. The GPU timer alone is unreliable here.

| Metric | Fast before | Fast after | Light |
| --- | ---: | ---: | ---: |
| Average fps | 59.8 | 60.0 | 59.8 |
| Simulation ms | 2.2 | 2.1 | 2.1 |
| Drawing CPU ms | 2.7 | 2.4 | 2.8 |
| Synchronized draw ms | 8.5 | 7.5 | 6.4 |
| Frame interval p95 ms | 16.8 | 16.7 | 16.8 |
| Longest gap ms | 33.4 | 66.7 | 50.1 |

One gap exceeded 50 ms in each final run. The farms and machine load varied across runs. The results show no sustained slowdown here, but occasional hitches remain.
