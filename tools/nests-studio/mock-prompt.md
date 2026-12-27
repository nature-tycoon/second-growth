# Birds' nests mock prompt

Written for Gemini with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only, as for the barn (`tools/barn-studio/mock-prompt.md`).

Forms:
- Songbird cup: dead grass and twigs pressed into a deep round cup ([American robin](https://www.allaboutbirds.org/guide/American_Robin/lifehistory)).
- Heron platform: a wide stick platform with a shallow saucer, about 1 m across, the hollow about 30 cm wide and 10 cm deep ([Michigan heronries](https://mnfi.anr.msu.edu/abstracts/zoology/great_blue_heron_rookery.pdf)).
- Ground scrape: a shallow bowl of grass lined with down ([mallard](https://www.fws.gov/species/mallard-anas-platyrhynchos)). Not in the picture; the same bowl, tinted like dry grass.
- Chicks: sparse pale down; yellow, orange or red mouths with paler edges ([songbird mouths](https://pmc.ncbi.nlm.nih.gov/articles/PMC2865545)).
- Duckling: honey-yellow face, dark stripe through the eye, cheek spot, dark bill, pale patches on a dark back ([BTO duckling guide](https://ociweb.bto.org/sites/default/files/field_craft_how_to_identify_ducklings.pdf)).

They replace `bowlGeometry`, `chickGeometry` and `ducklingGeometry` in `js/render3d/bird-nests.js`. Triangles today, never to be exceeded:

| Piece | Triangles | Size (x, y, z) |
| --- | --- | --- |
| Bowl | 168 (24 of them zero-area) | 1.02 x 0.38 x 1.02, hollow floor at 0.13, rim about 0.33 |
| Chick (head and bill only) | 68 | 0.90 x 1.30 x 0.93, bill up |
| Duckling | 146 | 0.80 x 0.94 x 1.27, faces +z, stands at 0 |

## Picture (Gemini, gives `mock-nests.jpg`)

Create one landscape image: three stylized 3D game models side by side on a plain grey studio background, seen from slightly above. Match the soft, rounded, matte, simplified style of the cougar picture, but do not show the cougar. Left: a round songbird nest cup of chunky woven twigs and dry grass, with three downy chicks stretching up, bright orange mouths wide open. Middle: a wide, flat heron nest, a platform of thick loose sticks with a shallow hollow, empty. Right: a mallard duckling standing, dark brown above, yellow face and belly, dark stripe through the eye, small dark bill. Few large clear shapes, no fine detail, no text.

First try, no correction needed.

Right: the cup is round and woven, the platform wide, flat and made of thick loose sticks; chicks stretch up with orange mouths and yellow edges; the duckling has the mallard's eye stripe, dark cap and back, yellow face and pale wing patch.

Wrong, to fix in the build:
- Far more sticks than the triangles allow (168 a nest): a solid bowl with the weave in its colours and a few real stick ends at the rim.
- The platform's hollow is too deep and open: keep today's bowl height and hollow, so sitting birds still fit.
- Chicks look feathered and nearly grown, with bodies and wings: only the head, neck and mouth show in the game (68 triangles), paler and downier.
- The duckling's head and feet are large, and feather edges too fine: smaller head, soft patches of colour, and no feet unless they fit in 146 triangles (hidden on water).

One shape or two: built as two. The platform's own shape costs one more draw call when a platform and another nest are both in view, and no more triangles (`one-or-two-shapes.jpg`).

Status: picture approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`: before and after in the game); Cole approved the finished models and the two nest shapes the same day. Built: cup 166 triangles, platform 166, chick 62, duckling 144.
