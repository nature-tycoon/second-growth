# 0073 Blender plant models

## Rules

- A species asks for a Blender-built model with `look.model` (`js/data/plants-*.js`); `G.sculpted` (`js/render3d/geometry/sculpted.js`) builds it from generated data. Everything else about the plant (tint, wind, snow, seasons, placement) is the ordinary groundcover path. A map whose fern has a model also uses it for the forest-floor ferns (`floorfern`).
- Triangles come first. A model never costs more than the one it replaces, at either level: limits per model in `tools/sculpted-plants-check.mjs`. The light level is the one players see (groundcover shows it under zoom 1.1, 1.8 on Light graphics), by the thousand, so design that one first and judge it at play zoom, not enlarged.
- Spend triangles on the outline: leaflets take their feet from the midrib's own points, so the rib costs nothing and is a paler vertex colour. A foot runs on under the next leaflet, or the blade pinches into beads.
- No textures, alpha or new materials: light and colour are baked from the dense master into the vertices, as multipliers of the leaf colour. The model sets `userData.ao`, so `bakeAO` doesn't darken it twice.
- Build from the studio script (`tools/swordfern-studio/build.py`, command at its top), never by editing the data file. Masters (.blend, .ply) go in the studio's untracked `master/` and rebuild from the script.
- Checks: `node tools/sculpted-plants-check.mjs`, `node tools/vegetation-check.mjs`, `node tools/perf-guard-check.mjs`; look at `http://localhost:8347/tools/swordfern-review.html` (today's model beside the new one) and a real PNW forest.

## History

2026-12-22: Cole asked for the plants to follow the animals' Blender style, starting with a test on one Pacific Northwest plant, triangles mattering even more than for animals. Sword fern was chosen: the region's signature forest-floor plant, evergreen, and nothing climbs or perches on it. The coded fern had 8 fronds of loose leaflets (192 triangles close, 60 light) and broke into dashes at play zoom. The new one has 13 fronds in two whorls, one browning, in 182 and 52, from a 27,040-triangle master. Two variants, as before. Awaiting Cole's approval of the look; the coded `fern` still draws every other fern.
