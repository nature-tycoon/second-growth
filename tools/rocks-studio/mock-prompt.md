# Rock pile mock prompt

Written for image generation with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only, as for the barn (`tools/barn-studio/mock-prompt.md`).

Form: the stone the ice sheet and the creeks left in the Puget lowland, granite and other rock carried in by ice ([erratics of the Puget Sound region](https://en.wikipedia.org/wiki/Glacial_erratic_boulders_of_the_Puget_Sound_region)), tumbled round, in mid greys.

It replaces `rocks` in `js/render3d/geometry/features.js`: five squashed 12-sided stones (180 triangles), each 0.16 to 0.32 of a tile across, in a pile about half a tile wide.

One model serves every map. Rock piles are placed by players anywhere, stand beside waterfall ledges, and make the Serengeti's granite kopjes; the small loose heap turns up when soil is loosened on the Northwest, Serengeti, Chinandega, Atlanta, Weald, Sumatra and Amazon maps. The reef map uses the same feature for its limestone boulders. So no moss in the shared model, and a grey that suits granite as well as basalt.

## Three-quarter view (Gemini, 2026-12-25)

Create one landscape image: a stylized 3D game model of a low pile of five rounded river rocks, with a smaller, flatter heap of loose stones beside it, three-quarter view from slightly above, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, but show only the rocks. Smooth, worn, slightly flattened shapes of clearly different sizes, resting on each other. Two or three soft warm and cool greys. Large clear shapes, softened edges. No moss, no cracks, no grass, no text.

The first picture came back as a balanced tower, like a trail cairn. One correction in the same chat gives `mock-rocks.jpg`:

Same stones and style, but not a balanced stack. Make the big pile low and wide, about three times as wide as it is tall: four rocks half sunk on the ground, touching each other, and one leaning on top in the middle. Smoother, simpler surfaces. Keep the small heap beside it.

Right: smooth, worn, flattened stones of clearly different sizes; a low pile; warm grey, blue grey and pale grey.

Wrong, to fix in the build: chipped faces, small cracks and pitting (smooth them out); the four bottom stones stand in a row and rest on the ground (group them round the middle and sink them in); the top stone barely touches (settle it into the gap); the warm grey is slightly brown (greyer).

The small heap has about 14 stones. The game draws the loose heap from the same model as the pile, shrunk and flattened, and a model of its own would add draw calls, so the build keeps one shape for both.

Status: approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`: before on the left, after on the right); Cole approved the finished rocks the same day.
