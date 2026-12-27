# 0019 Bare soil up close

## Rules

- Bare earth is painted per pixel in the ground shader (`bareEarth`, `render3d/terrain-materials.js`) only where a tile is bare and close enough that its texture is stretched (`soilNear`); elsewhere it costs nothing. Every layer fades to its average below a pixel so nothing shimmers.
- `Terrain.updateSurface` says how bare each tile is: amount and a mud bit in the low 6 bits of the tile texture's green channel (rotation keeps the top 2); blue 0 marks crisp tiles, else the bare kind (255 earth, 200 stones, 150 sand). Keep these encodings in step.
- Gravel reads as crusted earth on `hardpan` maps, sand on `look.sand` maps, stones elsewhere. Worn game trails get the same soil, plus their own marks (`trailFloor`, 0010). Pass damp in as `wet`, never as `mud`: `mud` sets clod size, so a smooth change in it would stretch the pattern.
- The clod pattern is scaled from the map's corner: never let clod size change over time (it slides the whole pattern).
- Fast (`GROUND_FAST`) keeps only the flattened texture and grit. Budget: about +2 ms on Balanced/High at eye level over bare ground.
- The 3D atlas uses neutral litter, stream stones and seabed rubble. Keep their base in step with turf. `Terrain.updateSurface` puts their colours into the tint relative to that base in linear RGB. The field and tool icons retain their own colours.
- Tint alpha is 255 for natural ground sharing that base, including freshwater beds and the reef. Keep it 0 for roads, trails, fields and land gravel. Write it on patch repaints too. Keep the three packed ground noise reads before trails.
- `aDugBank` (0055) is a normalized byte per ground vertex, 63 per touching creek tile with a finite `dugBed`. Repaint with the corner colours. Fields take this silt blend but stay excluded from `aShore` and bank objects. Roads and trails stay crisp.
- Check with `bare-soil-check`, `ground-patch-check`, `terrain-patch-check` and `animal-trails-browser-check`.

## History

### Mineral surfaces and fields, 2026-12-26

Road and trail tiles rotate independently, so long wheel ruts made right angles at random boundaries. `paintMineral` uses short washes and grouped stones instead. Field rows keep matching endpoints across variants. At close zoom the ground shader keeps 28% of the underlying painted texture on fully bare, soft-edged ground and uses larger, lower-contrast clods and fewer bright pebbles. The same packed samples and distance fades still apply.

### Grass and woodland litter, 2026-12-26

`paintGround` in `js/render/sprites.js` groups tapered marks over small washes in the cached 64px turf and litter sprites. Adjacent atlas variants rotate independently. Clip the radius of each wash to its distance from the edge, since a broad stroke cut off at the boundary reveals the square grid at close zoom. This keeps the existing texture size, sampling and shader work.

### Submerged ground, 2026-12-11

The first blend excluded freshwater tiles and the whole reef. That left sharp patches beneath
the water, particularly between reef sand, algae and rubble. The same filtered tint now covers
those beds. Only underwater gravel uses the neutral rubble sprite. Shore shape, wet fringe,
water, fish and simulation are unchanged. No extra texture reads or geometry. The bare-soil
check covers both masks and local repaints after converting a road back to a bed.

All 178 headless checks and the Fast/High trail browser check passed. At 1440×900 DPR 2
with Fast fixed at 2160×1350, PNW and reef play/close (one year) held 59.7–60 fps before
and 59.9–60 after. Live PNW close synced time rose from 7.3 to 11.1 ms under load.
Alternating frozen views gave 9.8 → 9.4 ms at the creek and 9.4 → 9.5 ms at the reef.
Matching draw counts and triangles. No consistent slowdown observed. HD 520 untested.

### Ground transitions, 2026-12-11

The old tint snapped back to the nearest tile at high contrast. Litter also carried its brown
in the atlas, so interpolating tint alone left a hard edge. With both colours in the tint, the
same wandering sample blends grass, earth and woodland. The original contrast rule still applies
where protected surfaces contribute a quarter or more of the sample, including their own side
of an edge. Worn trails reuse the original tile's eligibility after blending.

Compared with 6339390f in hardware Chrome at 1440×900, DPR 2, automatic resolution off.
Two three-year PNW Fast runs at 2160×1350 held 59.7–60 fps before and 59.3–60 after at
normal speed across play, wide and close. Synced play draws were 7.8/7.7 ms before and
8.1/6.6 after. Frozen scenes alternating both orders showed a small recurring High cost
with a conditional lookup, so the final blend uses a minimum instead. Sussex High at
2880×1800 then took 0.1–0.6 ms less. Fast was mixed, including 0.2–0.7 ms more in the
frozen PNW close view, which did not repeat consistently in live close views. No general
speedup established. Intel HD 520 untested.

Seed 1987 comparisons covered Serengeti soil, road and river, PNW woodland and Sussex fields.
Fast and High trail checks passed with 1,143 and 1,183 changed pixels respectively.
All 178 headless checks passed, including patch parity, terrain editing and the performance guard.

October 2026.

### Problem

At eye level (watch mode, `F`) the ground near the camera is drawn from the 64-pixel tile textures stretched over hundreds of screen pixels. Bare soil and mud were worst: they are drawn with the grass texture tinted brown, so up close they showed blurry brown grass blades. Serengeti's hardpan (gravel there) showed blurry pale blobs.

### Decision

The ground shader paints bare earth per pixel, the way animal coats are painted (0018), only where the ground is bare **and** close enough that a tile's texture is stretched (`soilNear`: a pixel narrower than about one texel, 1/64 of a tile). There the tile's texture gives way to its average colour (`tileMean`, a coarse mip read at the cell's middle) and `bareEarth` in `render3d/terrain-materials.js` draws:

- small rounded clods (a jittered cell pattern, warped by noise so it doesn't look like paving), each its own shade and height;
- the odd pebble: one cell in 20 on soil, most cells on gravel, none in sand or mud;
- fine grit and pale specks from the noise texture;
- a bump from the painted height, so clods and stones catch the sun.

Each layer fades to its average once it's finer than a pixel, so nothing shimmers and the usual top-down view never pays for it.

Each tile says how bare it is (`Terrain.updateSurface`): soil, mud, plowed fields and gravel are bare; groundcover growing on them, a closing canopy and burning change that. The amount and a mud bit sit in the low 6 bits of the tile texture's green channel (the rotation keeps the top 2). Blue still marks crisp-edged tiles with 0, and for soft tiles says the kind of bare ground: 255 earth, 200 stones, 150 sand. Gravel is crusted earth on `hardpan` maps (Serengeti), sand on `look.sand` maps and stones elsewhere, including the reef's rubble. Worn game trails get the same soil. After rain, soil softens toward mud: flatter clods and no pale specks, but never bigger ones. The clod pattern is scaled from the map's corner, so any clod size that changes over time (it once followed the wetness) slides the whole pattern across the ground while rain starts and dries.

### Cost

Measured on Cole's Mac at 3840×2160, at eye level looking over ground that is mostly bare (the worst case), timing the terrain with the painting on and off in one session:

- Balanced and High: about +1.5–2 ms a frame (about 12 → 14 ms).
- Fast: about +0.4 ms, within noise. Fast keeps only the flattened texture and grit, with no clods, stones or bump (`GROUND_FAST`).
- Top-down view at ordinary zoom: nothing. No pixel is close enough to qualify, and the extra code costs nothing when it doesn't run (checked with the painting compiled in but switched off at run time).

Cost-saving choices: a sine-free hash giving three values per cell, the four nearest cells instead of nine, and three noise patterns packed into one texture (red as before, green a second field, blue one four times finer), so one lookup gives the warp and one the grit.

### Not done

- Grass with sparse cover still shows the stretched grass texture up close.
- Roads and trails tiles (crisp) keep their texture. Only the worn-trail overlay gets soil.
- No measurement on the Intel HD 520 target. Fast is what it runs, and Fast's cost is within noise here.

Check: `node tools/bare-soil-check.mjs`.
