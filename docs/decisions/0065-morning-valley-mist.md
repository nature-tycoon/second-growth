# 0065 Morning valley mist

## Rules

- Drawing only (`js/render3d/valley-mist.js`). Nothing in the simulation reads it: no effect on animals, plants, water or saves.
- It is radiation fog. It forms on calm, clear nights, lies thickest at sunrise, and burns off by mid-morning on the drawn clock (`MIST_FORM`, `MIST_BURN`, `mistEnvelope`). It never lies at midday or in the evening. It never forms in rain or snow, and rain coming in clears it. A cloudy night makes it rarer (`mistChance`).
- Which maps: `look.morningMist` gives the chance per season that a morning is misty. PNW and Sussex often, most in autumn; Atlanta's creek bottoms less, rarely in summer; the Serengeti rarely. A map without the field never gets it. Each dusk decides the coming morning (`ValleyMist.roll`).
- Where: one half-float texture over the land's corner grid holds the mist's floor (the lowest ground round about, smoothed) and its thickness (`MIST_BASE`, more beside water `MIST_WATER`, more in hollows `MIST_HOLLOW`). The trees and the high ground stand out of it. As it burns off, the top sinks (`uMistLift`), so the slopes clear first and the creek and ponds last.
- How: the shared `withClouds` patch (atmosphere.js) measures how far the view ray runs through the layer and mixes toward the lit mist colour. This works in the orthographic usual view and at eye level alike. It goes in **before** the haze and the far edge's melt, so the backdrop still matches the land's edge (0058). It is behind `if (uMistOn > 0.0)`, so it costs only that test on a morning without mist. It adds no shader programs, passes, particles or draw calls.
- Colour: the sky's light plus some of the low sun's (`MIST_LIGHT`), times `haze.uLightTint`, so it goes rosy at dawn and blue by moonlight. Never a 2D wash.
- Never fully opaque (`MAX` 0.72 from above): a deer in it still shows as a shape. Eye level has its own thinner density (`DENSITY_EYE`), because the rays there run flat along the layer.
- Optional `look.mistOpacity` scales density and the opacity cap in both views. PNW uses 0.85 to let more of the ground show through without changing the lit colour, layer height or timing. Other maps default to 1.
- The field is rebuilt only while mist shows, and only when the ground's heights change (`w.hv`), at most twice a second while the player reshapes land.
- The ground's unlit blob and contact shadows (actors.js, animal-shadows.js, plant-materials.js `contact`) fade with the mist through `withMistFade`. A new dark decal on the ground needs it too.
- The field also rebuilds when the farm's water tiles change without the ground moving (a filling beaver pond, a flood, a cut-off loop). A tally is taken once a second while mist shows.
- `play-profile` holds the mist off (`force = 0`) unless `PLAY_SETUP` sets it. The intro film is set inside the burn-off window (`TIME_OF_DAY` about 0.07–0.08) and is safe only because `intro-film.mjs` turns the weather off. A re-film with the weather on must set `force = 0`.
- Tune in valley-mist.js, chances in the map files. `R.valleyMist.force = 0..1` holds it on or off for checks, shots and filming (`null` lets the mornings decide).
- Checks: `node tools/valley-mist-check.mjs` (timing, chances, where it lies on the real PNW farm, the patch order); `horizon-browser-check` has a misty-dawn case for the backdrop match; `play-profile` with `PLAY_SETUP="R.valleyMist.force=1"` for the GPU cost.

## History

2026-12-07, ideas batch ears-watch-mist, session 4. Cole asked for fog or mist on some maps and chose morning valley mist over all-day fog.

A particle or sprite approach (like the 2D wisps over water in `ambience.js`, which stay as they are) was set aside. It would cost per sprite, would not sit in the hollows, and would not meet the trees. A uniform height fog was also set aside: on the mostly flat farms it would be a screen haze, not banks along the creeks.

The chosen approach, a floor and thickness field sampled in the existing lit-material patch, needs no new pass. It gives banks that hug the low ground, with the trees rising out of them.

First tuning against shots (`docs/ideas/2026-12-06-ears-watch-mist/shots/mist-pnw-*`):
- Eye-level density went from 0.3 to 0.12. At 0.3 a creek a few tiles off vanished.
- The cap from above went from 0.85 to 0.72, and the colour was brightened (`MIST_LIGHT` from 0.9 to 1.3).

A river under a thick bank still reads as a white ribbon of fog, as real river fog does.
