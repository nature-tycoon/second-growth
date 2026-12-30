# 0083 The beaver slaps its tail at a predator and dives

## Rules

- **The trait is `tailSlap`** (`js/data/animal-kinds.js`): the list of animals it warns of. An animal given it needs water to dive in and the pose, which is fitted to the PNW beaver's sculpt. Animals without it draw no random numbers for this.
- **A warning, not a hunt:** no PNW animal eats beavers, and this doesn't change that. No food, birth, death or risk memory (0015) moves. Giving a predator beavers as prey is a balance change of its own.
- `js/sim/tail-slap.js` owns it: `a.slap.phase` goes `go` (a walk to deep water), then in the state `slap` `heed` or `raise`, `dive`, `under`, `up`. `a.slap` is never saved, `slapAfter` (the cooldown) is. Anything that sends the beaver elsewhere clears it (`chooseTarget`, `bolt`, `clearActivities`).
- **One of a colony slaps, the rest answer** (`quiet`), at the moment the tail lands. Kits never slap.
- How often is set by who comes near, not by a dice roll. `AGAIN` stops one visit setting off several. A month is only 10 days, so keep the share of its time under 5%.
- The timings both sides use are in `js/data/tail-slap.js`: drawing code may not import the simulation (`render-boundaries-check`).
- **The dive is drawing only** (`slapPose`): position moves through `stepToward`, and only toward water it can reach without surfacing (`dive`). The body sinks past the pond's bed, which hides it.
- The tail's bend goes to the shader in the fly slot below `-SLAP` (8200), clear of the bear's band (0082).
- The splash is thrown wider the further out the view is (`slapSplash`), or at the opening zoom it is a few pixels. Many small drops, not a few big ones.
- The sound is made in code (`audio/water-slap.js`) from `slaps`, which the simulation fills and the interface drains.
- **Checks:** `tail-slap-check`, `animal-state-check`, `animal-shader-check`, `render-boundaries-check`, `motion-sweep-check`; `calibrate pnw` if the timing changes. Look: `tools/beaver-studio/slap.html` (live) and `tools/tail-slap-shots.mjs` (stills).

## History

2026-12-29. Cole asked for more behaviours like the bear's back rub (0082). Design, edge cases and cost: [the design](../ideas/2026-12-29-beaver-slap/design.md).

Beavers had no answer to danger at all, because nothing on the map hunts them: `watch` reads diets. So the slap has its own list and its own look round, rather than adding beavers to a diet to get one.

First tries: seeing 5 tiles off, a colony put in a random pool met a predator about once in three years. At 6 tiles, as other prey see, in the habitat beavers pick and with all four predators on the farm, it is about two alarms a colony a year. Under water 3-5 days took 5.9% of their time, so it became 2-3.5. Measured over 34.7 beaver-years: 9 slaps, 16 answering dives, 3.4% of their time.

`calibrate pnw 15 8`: score 75 (74-78) before, 76 (74-79) after. Only the red-legged frog's count was flagged as moved (9.5 to 15), which nothing here touches.

Sussex's beaver is left out: nothing there is big enough to alarm it, and its older model lacks the pose.

Still open: ponds in the game don't freeze, so there is no winter case. At the fastest speeds the slap is over in a few frames.
