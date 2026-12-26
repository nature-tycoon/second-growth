# Flower visitors (PNW): western tiger swallowtail, mourning cloak, yellow-faced bumblebee

`Insects-v05`, built by Claude Code from `mock.jpg` (one Gemini picture, `mock-prompt.md`), whose picture Cole approved on 2026-12-25. The finished models are waiting for Cole's approval.

`./all.sh PACKET Insects-vNN` builds everything in a few seconds: the master `.blend` and `.ply` in the packet (`tools/release-output/wildlife/pnw/insects` in the main checkout, not in git) and `js/render3d/animals/sculpted-insects-data.js`. `form.py` holds the wing outlines, markings and colours, traced from the picture; `build.py` makes the bodies and cuts each wing along its own markings, so the pattern is crisp with no texture and no new shader. `sculpted-insects.js` mirrors the wings and folds them. A map asks for one with `insectSculpt` in its pollinator sprite.

| Triangles (far / usual / close) | New | Old |
|---|---|---|
| Swallowtail | 1,094 / 2,934 / 6,360 | 5,151 / 6,040 / 6,936 |
| Mourning cloak | 684 / 1,942 / 4,536 | 4,587 / 5,420 / 6,316 |
| Bumblebee | 596 / 1,222 / 3,844 | 1,348 / 1,480 / 3,872 |

`CAPS` in `build.py` stops the build if a level passes what the old model drew.

- `node tools/insects-studio/live.mjs OUTDIR`, then `tools/insects-studio/sheet.sh OUTDIR`: old and new on the same blooms of the live map, at play zoom, close up and at eye level, flying and resting.
- `node tools/animal-closeup-capture.mjs OUTDIR "species=pnw:pollinator0,pnw:pollinator1,pnw:pollinator2&pose=fly&model=close"` (`model=far`, `pose=rest`, `fly=0.35` half open).

## Rules

- Folded, a butterfly's wings are pressed nearly flat: with their full arch each came through the other.
- The forewing lies just above the hindwing when spread, so that closed, seen from outside, the hindwing covers it.
- A bee's wings take the light from above on both faces (they are thin and clear); lit from below they went black.
- At the far level the swallowtail's border dashes are one thin line of the same area, so its border keeps its brightness.

Markings checked against photographs on Wikimedia Commons. Where the picture differs, follow the real insect:

- **Swallowtail, above:** yellow, four black stripes in from the forewing's front edge (the inner one runs on down the hindwing), black border with yellow dashes, blue patches along the hindwing's end, one orange spot beside the inner edge, one thin tail. The picture adds an orange spot at the hindwing's upper outer edge: leave it out. **Closed:** the same stripes, paler yellow, with a yellow band broken by black veins inside the border and blue near the tail.
- **Mourning cloak, above:** maroon, ragged cream border, blue spots on a black band inside it, two cream marks on the forewing's front edge. **Closed:** near-black brown with fine dark lines and a dirty white border, no blue.
- **Bumblebee:** black; pale yellow face, crown and front of the thorax; one yellow band near the tip of the abdomen; smoky brown wings, folded back over the body at rest. The picture adds a yellow band at the front of the abdomen: leave it out.
