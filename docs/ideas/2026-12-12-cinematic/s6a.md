# S6a · Wetland stems

[Plan](plan.md) · [Brief](briefs/s6a.md) · [Pond reference](s1.md)

## Done

Full Cinematic uses the two tuft variations for leaves and flowering stems. A stalk with its head grows from the same origin as the leaves. One instanced transform gives the whole plant the same growth, rotation, wind and fade. The seasonal check still excludes spring. Sussex uses the existing flowerHead field for three yellow petals. No species-name checks. Aquatic plants are exempt from hay stubble in the existing game. Removing a plant removes the stalk too.

The Wetland plants switch, automatic reduction and leaving Cinematic mark cached wetland tiles for replay through the normal region queue. Only the affected tiles need new placement. A large change can take several frames to finish. There is no camera-driven rebuild, extra shader or shadow caster.

## Evidence

- The held PNW pond at eye level went from 85 draws to 84. Dawn triangles went from 3,514,957 to 3,515,661, up 0.02%. At 0.7 zoom it went from 91 draws to 90 and 2,565,495 triangles to 2,565,583. Counts depend on the mix of plants in each visible region. Day, dawn, a second wind position and wind disabled were checked. Wind off holds the current pose.
- Three-year PNW close play at full Cinematic, fixed 2880×1800 on Apple M5, stayed at 60 fps, 16.7 ms p95 frame interval, 2.1 ms CPU drawing and 8.9 ms synchronized drawing. The four Sharp reference PNGs matched the originals exactly. The hardware timer is unreliable here. No claim about a phone or an older GPU.
- Run `node tools/wet-stems-check.mjs` for both maps. It checks geometry overlap, two detail levels, dot replacement, a small plant, growth, seasonal replay, zoom, disabling, re-enabling and removal. The first Sussex run rejected a new field, fixed by using the existing flowerHead field. Plant replay, plant view and performance guard passed without a baseline change.

## Open questions for Cole

None blocking. Compare the left bank in the [local pond views](http://127.0.0.1:8379/tools/release-output/cinematic/s6a.html).

## New ideas noticed

None added. Other blossom sprays remain parked.
