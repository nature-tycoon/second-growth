# 0050 Waterfalls: a steep creek reach gathered at one ledge, a plunge pool, a drawn curtain

2026-11-20, ideas batch cinema-creeks, session 6. Cole picked natural spring-fed falls on creeks over
steep steps, no player tool.

## Rules

- Falls are made with the map (`creekFalls`, `js/maps/landform.js`), only on maps whose landform opts in
  (`land.falls`: PNW's `pnwLand` only), after `creekDownhill`. Along each creek from its spring it finds a
  straight, one-tile-wide reach whose bed falls `FALL_STEEP` (0.45) or more a tile and gathers it at one
  ledge: the bed below the lip drops `FALL_DROP` (1.5) more, a plunge pool's far end stands `POOL_RISE`
  (0.12) over its near end, and the gorge eases back to the old bed at least `FALL_MIN_DROP` (0.18) a
  tile. Only lowers. Rocks (`F.ROCKS`) either side. A map without such a reach gets none; don't force one.
- Nothing is saved: the heights are (`vh`), and everything else is read from them (`isFall`: a creek tile
  whose bed drops `FALL_MIN` 1.2 from edge to edge). Old saves keep their land, so no fall.
- No new water solver or basin. The pool is creek water at its own level (lowest corner + 0.32), which by
  its shape stands 0.2 over its tail-out (its lowest way out), far under its banks, and over the creek
  below (`FALL_MIN_DROP` > `POOL_RISE`). Edits can't change it: Raise, Lower and Fill never move a creek's
  corners (0048). A pond dug beside the pool joins it and takes it down 0.08.
- Fish: the fall's upper part stands far over its own water, so `swimRoute`'s depth test refuses the lip
  both ways (no species leaps; don't add one here). A fall keeps its own flat sheet in `runDepth` and lends
  its level to no tile, while the steep reach below the pool is passable riffle both ways (0034), so the
  pool holds a few fish, not all: `fish-falls-marsh-check`. Beavers: `damCrest` passes over a head whose pond
  would stand more than 0.12 over a fall's foot (it would stand flat up the face).
- Drawing (`js/render3d/waterfall.js`; `buildFalls` in `terrain.js` finds the falls and hands over a strip each), after
  Cole's chosen picture (`tools/waterfall-studio/mock-waterfall.jpg`). One mesh of stones (`fallRocks`), one of water
  (`fallingWater`) for all falls; a full dam's spill (`spills`) is the same water, thinner, no stones or mist. Built when
  the water rebuilds: nothing per frame but the shader.
- The bank ring takes the water beside it before the water at its corner (it took the highest of all eight, so beside any
  steep creek the drawn water stood up to 0.6 over the creek's own, and a fall's lip level spread over its pool).
- Stones (`STONES`) are five smooth shapes from Blender (`tools/waterfall-studio/build.py`), never faceted. Each `bank`
  stone is seated on the ground under it: don't bake the pile into one model, or raising a bank buries it and lowering
  one leaves it in the air. They draw before the water's bed layer (`renderOrder` -1.5), so that layer tints what stands
  under water; drawn later they show through as pale blocks.
- The curtain is the creek's own colour and silt (`aQual`, `fallQuality`). It leaves the creek at the creek's surface,
  UPSTREAM of the lip, so no line shows. Its pattern is laid out in time since the brow (`aFall.y`) and moves by
  `FALL_SPEED`: real falling speed. Clear water falls as one solid sheet, silty water as separate
  streams (Cole's choice), the gaps closing as the creek clears (`vClean`). The four gaps have fixed places and a
  limited width; torn by noise alone, the curtain lost half its width at times.
- `aWhite` leaves out a fall's tile (`fallen`, `water-build.js`): white on the sheet under the curtain ran up the banks. It
  still whitens a sheet dropping more than 0.9 a tile, as beyond the north fence.
- Winter ice (drawing only, no state): `FALL_ICE` (smoothstep 0.3-0.75 of the eased snowpack `snow.uSnow`, so
  after two or more snowy days, thawing as the snowpack melts) freezes the sheet's sides into a rim with
  icicle columns (at most 0.3 of the width each side: the middle always runs), puts ragged shelf ice on the pool,
  and glazes the stones where `aRock.x` says spray wets them (`rockLook`); their dry tops take snow
  (`withSnowTops`). There is no temperature in the game: the snowpack is the cold signal.
- Look at it with `nice -n 15 node tools/waterfall-studio/capture.mjs <outDir>`: all four sides, muddy, dusk, night, ice, Fast,
  Light, moments apart, and a dam's spill. Set `r.time`, not `terrain.time`, which each draw overwrites.
- Water round a fall reads as running downhill (all creeks, drawing only, `terrain-materials.js`): the
  ripple noise (`r1`, `r2`, `broken`) is read at `p - vFlow t`, which moves it downstream (`+` ran it
  upstream), and on moving water `waves()` is laid out along `aCurrent` and turned so the waves' mean travel
  (`WAVE_DOWNSTREAM`) points downstream; each of `WAVES` travels within 25 degrees of it. Still water keeps
  its one-way drift. `waterfall-check` measures the current and every wave against the bed's downhill at
  each corner within 8 tiles of the fall, on the fresh map and with creeks and a pond dug beside it.
- Sound: `sampleSoundLand` (`js/audio/land.js`) gives `falls`: full within a tile or two of the camera's focus,
  none `FALL_EARSHOT` (8) tiles off, scaled by zoom (`FALL_ZOOM`: none from the default overhead view) or full
  at eye level; `natureMix.falls` plays a recorded bed (`RECORDED_BEDS.falls`). Real recordings only (0002).
  Check: `node tools/nature-audit-check.mjs`.
- Check: `node tools/waterfall-check.mjs` (which maps get falls, pool level against tail-out and banks,
  a year, save/load, edits and a dug pond beside it, fish, beaver crest, the drawn stones and how they sit, curtain, foam, mist).

## History

PNW's ditch runs down the foothills at a steady 0.6 levels a tile from its spring at (69,1) to y=12.
`creekFalls` puts the fall at (69,6): 11.39 -> 9.29, 2.1 levels (5 m) in one 8 m tile, pool at (69,7)
standing at 9.61. Other maps' creeks (measured on the 1987 map): Atlanta and Chinandega at most 0.36-0.39
a tile, Serengeti 0.25, Amazon one 0.7 step at the bluff, Sumatra one 1.08 step into the peat; none has a
steep reach, so none gets a fall even if it opted in.

The tile grid can't hold a vertical face: the ground under a fall is a steep 8 m ramp. The curtain arcs
out over it; from the side the gorge bank mostly hides the ramp. A taller, sheer fall would need a drawn
rock face (a ledge mesh) or a finer height grid.

2026-11-20, batch waterfall-polish session 5 (Cole: "a good start, but looks fake and cheap"; he picked rock
ledge + water + mist). The flat curtain read as a tilted pale slab. The ledge answers the old note above: the
ramp stays, the rock stands on it, and the water's arc lands at 0.95 of the tile, just above the ramp. Rock
wings sink toward their ends so they meet a bank at any height without an open side.

2026-12-26: rebuilt on the new water (0075) from the picture Cole chose on 2026-12-25 over a four-stream and a
two-boulder version: one curtain that tears into strands with dark rock behind, stones of mixed sizes up both banks,
moss and a few tufts, foam in soft rings. Changed from the picture, as its brief asked: smooth stones to match the
sculpted rock piles, no white line at the pool's edge, and the creek's own colour. The brief had the ledge as one
Blender model; loose stones seated by the game were used instead, so the pile follows an edited bank.
Cost, median of synced draws on an M5 on battery, 2400x1500: at most 0.1 ms a frame with it shown against hidden, on High
and Light, at zoom 1.1 and 4.5 (3,900 triangles, two draw calls, as before). Weak laptops and phones are not measured.
Cole approved the look in motion, 2026-12-26.
The curtain was first torn into four streams, as in the picture; Cole then chose a solid sheet for clear water
and kept the streams for murky water, the same day.
