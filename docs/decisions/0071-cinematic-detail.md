# 0071 Cinematic detail

## Rules

- Cinematic is a manual choice (`qualityChosen`) in Graphics. Keep every existing default and auto-upgrade ceiling. Sharp remains available with no new pass, shader, instance or static import of the effects.
- Keep all optional resources local to `Renderer.cinematic` in `js/render3d/cinematic.js`. Selection requests a dynamic import. Wait for `cinematicReady` and verify `cinematicStatus` before recording a Cinematic picture. A late load after exit or context loss must have no effect.
- Reuse the two-second p75 frame-gap windows of `autoResolution`. After warmup, two consecutive windows below 28 fps drop plant, water and atmosphere extras. A second pair stops the extension. After that the usual resolution and shadow protections apply. Hidden time breaks the sequence. Do not change the saved level or the frame cap.
- Retry in Graphics or leave and select Cinematic again to reinstate full detail. Never restore it on a volume or other ordinary setting change. The player's group choices apply again on retry.
- Update effects in `prepare(game, camera, wdt)` using the final camera, light and drawn poses. The world clock stops on pause. Never consume a simulation random number or change ecological state. Keep normal fog, tracking, depth, controls and seasonal visibility.
- Clean up every owned resource and undo every changed material or light property in `resetWorld()`. It runs before a world or group change, on exit, failure and context loss. Dispose only what Cinematic owns. World changes include Then & Now. Failures must allow the existing Sharp renderer to continue.
- Checks include `cinematic-check`, `cinematic-browser-check`, `auto-quality-check`, `auto-resolution-check` and `light-detail-browser-check`. Use `cinematic-reference.mjs` for held photographs and `play-profile.mjs` with fixed resolution and separately with adaptation. See the [batch plan](../ideas/2026-12-12-cinematic/plan.md) for shots, real frame budgets and limits.

## History

December 2026. Cole wants a beautiful view on machines with spare capacity and smooth play for everyone. Sharp and Balanced share most of the same rendering work. Optional local detail allows more variety at eye level without requiring a more powerful chip to play. The first session froze a real pond in PNW with an elk posed on the bank. The second introduced an optional renderer with no effect on the image yet, so later work can be judged against an identical frame.
