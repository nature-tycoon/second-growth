# Creek, pond and waterfall mock prompts

Written for image generation, as for the rocks (`tools/rocks-studio/mock-prompt.md`). Attach two pictures: the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) for style only, and `tools/rocks-studio/mock-rocks.jpg` for the stones.

The mocks settle the look only: colour bands, how soft the ripples are, how much foam, the shape of the falling water. The surface stays a shader (`waterLook`, `js/render3d/terrain-materials.js`), because it follows digging, flow, silt and rain. Only the waterfall's ledge (`ledge`, `js/render3d/terrain.js`) becomes a Blender model.

What the game sets, whatever the picture shows:

- A creek is about one tile wide. Clear water means healthy banks and murky water bare ones, so both need to read at a glance.
- A waterfall is one tile wide and drops about 0.4 to 0.6 of a tile: a low, wide ledge, roughly twice as wide as tall, never a tall cliff. Its pool is small.
- Falls are only on the Northwest map, so moss is fine on the ledge. The water surface is shared by every map.

## 1. Creek

Create one landscape image: a stylized 3D game model of a short piece of a small creek, seen from above at about 45 degrees, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, and use the stones from the rock picture, but show no animal. A rectangular block of ground with the creek flowing through it in one gentle curve. Low grassy banks with smooth, rounded edges and a narrow strip of damp brown earth at the waterline. Clear water in three soft colour bands: pale green-gold shallows where the bed shows through, blue-green, then deeper teal in the middle. A few broad, smooth ripples follow the current. Five or six rounded stones at the edges, with a little soft white foam only on their upstream sides. Large clear shapes, gentle highlights. No white outline along the banks, no thin lines or scratches on the water, no sparkles, no tall plants, no text.

## 2. The same creek, murky (same chat, after the creek is right)

Same creek, same view, same stones and same style. Change only the water and the banks: the banks are bare brown earth with no grass, and the water is cloudy olive-brown with silt, so the bed is hidden except at the very edge. Keep the same broad, smooth ripples and soft foam. It should look muddy but still natural, not polluted.

## 3. Pond

Create one landscape image: a stylized 3D game model of a small still pond, seen from above at about 45 degrees, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, and use the stones from the rock picture, but show no animal. A square block of grassy ground with one irregular, rounded pond in it. Smooth, soft edges with a narrow strip of damp brown earth. Clear water in three soft colour bands that follow the shore: pale green-gold shallows where the bed shows through, blue-green, then deep teal in the middle. The surface is almost flat, with a soft, broad reflection of pale sky and two or three very faint, wide ripples. A few rounded stones at the edge, some half under water. No foam, no white outline along the shore, no sparkles, no lily pads, no tall plants, no text.

## 4. Waterfall

Create one landscape image: a stylized 3D game model of a small, low creek waterfall, three-quarter view from slightly above, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, and use the same kind of stones as the rock picture, but show no animal. The fall is about twice as wide as it is tall: a creek slides over a low ledge of large, smooth, rounded, wet dark grey stones and drops into a small round pool. The ledge stones continue into the grassy bank on both sides, with a few soft patches of moss on top. The water is one smooth, glassy blue-green sheet at the lip, then parts into four or five thick, soft white ribbons with dark rock showing between them. Chunky, rounded white foam where it lands, fading quickly into clear teal water, and one light, soft puff of mist. Large clear shapes. No tall cliff, no thin streaks, no spray droplets, no sharp or chipped rock, no trees, no text.

## Likely corrections (one per message, in the same chat)

- Too realistic: "Same view, but simpler and softer: fewer, larger shapes, no fine texture on the water or the rock."
- Fall too tall: "Same style, but make the fall half as tall. It should be a low, wide step in a creek."
- Too much white: "Same picture, but halve the foam, and remove any white line along the banks."
- Water too bright or tropical: "Same picture, but make the water a quieter, greener teal, like a shaded forest creek."

Save the chosen pictures here as `mock-creek.jpg`, `mock-creek-murky.jpg`, `mock-pond.jpg` and `mock-waterfall.jpg`.

Status: prompts written 2026-12-25; no pictures yet.
