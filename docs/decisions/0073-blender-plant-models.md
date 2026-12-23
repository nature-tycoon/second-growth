# 0073 Blender plant models

## Rules

- A species asks for a Blender-built model with `look.model` (`js/data/plants-*.js`); `G.sculpted` (`js/render3d/geometry/sculpted.js`) builds it from generated data. Everything else about the plant (tint, wind, snow, seasons, placement) is the ordinary groundcover path. A map whose fern has a model also uses it for the forest-floor ferns (`floorfern`).
- Triangles come first. A model never costs more than the one it replaces, at either level: limits per model in `tools/sculpted-plants-check.mjs`. The light level is the one players see (groundcover shows it under zoom 1.1, 1.8 on Light graphics), by the thousand, so design that one first and judge it at play zoom, not enlarged.
- Spend triangles on the outline: leaflets take their feet from the midrib's own points, so the rib costs nothing and is a paler vertex colour. A foot runs on under the next leaflet, or the blade pinches into beads.
- Before modelling a plant, get a ChatGPT mock Cole approves (prompt and picture kept in its studio folder, as `tools/douglasfir-studio/mock-*`), with the approved cougar attached for style. Side view first.
- A conifer's crown is `model` on its shape in `tree-shapes.js`, built by `G.sculptedCrown` at three levels (close, play zoom, distant); the distant one casts every tree's shadow, so it needs undersides. The trunk stays the game's (`furrowed` keeps `trunk`'s `canopyTrunks` and its flat top, the only wood a squirrel can hold on a conifer), so climbers, woodpeckers and storms see no change.
- Crown colours are stored 0..1 as shares of `userData.gain`, because the zoomed-out tree pictures clip above 1. Anything that tints a crown goes through `G.crownTint`. Judge the green in the game: its sun is far stronger than Blender's or the review page's.
- No textures, alpha or new materials: light and colour are baked from the dense master into the vertices, as multipliers of the leaf colour. The model sets `userData.ao`, so `bakeAO` doesn't darken it twice.
- Build from the studio script (`tools/swordfern-studio/build.py`, command at its top), never by editing the data file. Masters (.blend, .ply) go in the studio's untracked `master/` and rebuild from the script.
- Checks: `node tools/sculpted-plants-check.mjs`, `node tools/vegetation-check.mjs`, `node tools/perf-guard-check.mjs`; look at `http://localhost:8347/tools/swordfern-review.html` (today's model beside the new one) and a real PNW forest.

## History

2026-12-22: Cole asked for the plants to follow the animals' Blender style, starting with a test on one Pacific Northwest plant, triangles mattering even more than for animals. Sword fern was chosen: the region's signature forest-floor plant, evergreen, and nothing climbs or perches on it. The coded fern had 8 fronds of loose leaflets (192 triangles close, 60 light) and broke into dashes at play zoom. The new one has 13 fronds in two whorls, one browning, in 182 and 52, from a 27,040-triangle master. Two variants, as before. Cole approved the look the same day; the coded `fern` still draws every other fern.

2026-12-22, Douglas-fir: Cole turned down a first draft (sharp, flat boughs) and asked for a ChatGPT mock first, as for the animals; he approved the mock's side view (ChatGPT would not turn the camera for a game view). The crown is 37 drooping boughs with blunt fingers and upturned tips: 1,340 triangles close, 378 at play zoom, 144 distant, against 2,252, 568 and 176. Its green is deeper than the mock's so firs stand apart from alders. The game model awaits Cole's approval.
