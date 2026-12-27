# 0078 Snowfall and thaw

## Rules

- Drawing only. The game owns weather and pack. Leave its random streams, save format and ecology alone.
- `updateSnow` in `render3d/snow.js` starts a new world at the saved depth and weather. Ease depth and thaw separately. Waterfall ice still reads depth alone.
- While snow falls, give open level land uniform cover. Elevation adds a little. Winter canopy intercepts fresh snow. Keep water bare and blend across the bank.
- During thaw, high thresholds clear first. Dense evergreen cover usually clears before an open south face, then level ground. Shaded gaps and north faces hold the last patches. Map rows grow south.
- `Terrain.updateSurface` writes two bytes per tile for accumulation and thaw midpoint. Refresh the same patches as tint and publish daily bands together. Use the existing corner heights, canopy and neighbouring cover.
- Keep edge variation fixed in world space and out of fresh snow. Ground and vegetation use `snowSiteAt`. Near crowns and far cards share `crownSnow` (0042). Keep upward-facing surfaces and the green visible on tall Oregon grape.
- No snow draw pass or per-frame tile scan. Check `snow-cover-check`, `ground-patch-check`, `terrain-patch-check`, `vegetation-check`, `impostor-check`, `impostor-browser-check`, `waterfall-check`, `perf-guard-check` and `play-profile`.

## History

[Watching closely, session 11](../ideas/2026-12-26-watching-closely/s11.md). A repeating texture used to move the ground across a single whitening threshold in both directions. At a pack of 0.22 the noise alone could add or subtract 0.225. The first day showed the same bars and islands as the last. Saved weather already identifies a fresh fall, so no snow history needs saving. The overlap of two scales of existing filtered noise breaks up the retreating edges. Exposure approximates winter sun from slope and nearby crowns without sampling moving shadows.
