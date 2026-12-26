# Dead wood mock prompt

Written for image generation with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only, as for the barn (`tools/barn-studio/mock-prompt.md`). Kept short: Gemini errors on long prompts.

Form, from photos on Wikimedia Commons ([snags](https://commons.wikimedia.org/wiki/Category:Snag_(ecology)), [nurse logs](https://commons.wikimedia.org/wiki/Category:Nurse_logs), [stumps](https://commons.wikimedia.org/wiki/Category:Tree_stumps_in_the_United_States)): a barkless snag is pale silver-grey with long shallow cracks and a splintered top; a log keeps plates of brown bark, with moss along its upper side only and a pale round end; a stump flares into its roots.

It replaces `snag`, `log`, `stump`, `brushPile` and `floorLitter` in `js/render3d/geometry/features.js`. Game sizes: snag 1.68 tall, 0.18 across at the foot; log 0.95 long, 0.24 across; stump 0.17 tall, 0.27 across. Every map shares them, so moss stays light in the model (the game adds it as a log rots) and nothing grows on them.

## Four side by side

Create one landscape image: four separate stylized 3D game models in a row on a plain grey studio background, seen from slightly above. Match the soft, rounded, matte, simplified style of the cougar picture, but show no animal. 1: a tall slender dead conifer trunk, bare silver-grey wood, broken jagged top, two short broken branch stubs, one dark woodpecker hole. 2: a fallen log, brown bark, pale cut ends, a little moss on top. 3: a low cut stump, pale top with a few wide growth rings, roots flaring out. 4: a low heap of crossed dead branches. Large clear shapes, few details, softened edges. No grass, no leaves, no text.

Gemini, 2026-12-25, first try, gives `mock-deadwood.jpg`.

Right: bare silver-grey snag with a splintered hollow top, broken stubs and a woodpecker hole; barky log with pale ringed ends and moss only on top; stump with a pale ringed face and flaring roots; a brush pile of a few thick branches. All four read as one set in the approved style.

Wrong, to fix in the build:
- Snag too short and thick: keep the game's tall thin trunk (birds and woodpeckers land on it), so only a slight flare at the foot.
- Log and stump too orange, a little like clay: browner and greyer, so the game's rot tints (grey, then mossy) still work.
- Fine bark cracks and small twigs won't show at play zoom: a few broad planes and soft patches of colour.
- Log's branch stub and side splits: only if they fit the 56 triangles.
- Moss a stuck-on blob: a soft patch of colour on the upper side, kept faint, since dry maps share the log.
- Brush pile too sparse: more, thinner branches within the 192 triangles, as brush-pile animals hide in it.

`floorLitter` is not in the picture; it takes the same colours and soft shapes.

Status: approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`, `game-views-2.jpg`: before on the left, after on the right). Cole approved the finished set the same day.
