# Barn mock prompt

Written for image generation with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only, as for the plants (`tools/snowberry-studio/mock-prompt.md`).

Form: western Washington dairy barns, for example the [Roth Dairy](https://clark.wa.gov/community-planning/roth-dairy) (1917: gambrel, metal roof, board-and-batten siding, cupola, hay hood) and [Bottlemillers Barn](https://clark.wa.gov/community-planning/bottlemillers-barn) (1926: Dutch gambrel, metal roof, cupola, board-and-batten siding).

It replaces `case 'barn'` in `js/render3d/geometry/buildings.js`, 120 triangles on a 4x3 footprint: body 3.68 x 2.55, walls 1.3, roof rise 1.1, ridge along the long side, doors in the middle of the +z long side.

## Three-quarter view (Gemini, 2026-12-25, gives `mock-barn.jpg`)

A longer prompt (proportions, cross braces, windows) came back as an error; this shorter one worked in the same chat.

Create one landscape image: a stylized 3D game model of an old Pacific Northwest dairy barn, three-quarter view from slightly above, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, but show only the barn. Low walls, big gambrel roof with its ridge along the long side. Faded red vertical board siding in wide boards. Dull grey metal roof with a few rust patches and a little moss. Wide double doors with chunky off-white trim in the middle of the long side. A hay loft door under a small pointed hood on the gable end. One small cupola. Large clear shapes, softened edges, slightly worn. No silo, no grass, no text.

Right: low walls under a big gambrel roof that flares at the eaves, sagging ridge, faded red boards with a few grey ones, dull metal roof with rust and moss, chunky pale trim and cross-braced doors, hay hood, small cupola.

Wrong, to fix in the build: more fine detail than the animals and plants (wood grain, thin roof seams, streaky rust: use fewer, wider boards and seams, and soft patches of colour); edges a little hard (round them); doors small for a hay barn (wider and taller); window panes and door handles too small to show at play zoom (leave out or simplify).

Status: approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`: before on the left, after on the right); the finished barn is waiting for Cole's review.
