# Turtles bask on logs (PNW western pond turtle)

On a sunny day a turtle swims to a log in or beside the water, climbs on, lies along it with its neck out and hind legs
stretched back, and slips off with a small splash when something big comes close. Decision 0088.

## What happens today

Nothing. In seeded runs a turtle walks, idles, leaves or winters; with five logs placed in the pond it spent 1–5% of its
time *inside* one, swimming through at the waterline. No code sends it to a log. Logs only raise its habitat score
(`distLog` in `animals-pnw.js`), shelter it in winter, and block walkers on land (logs in water block nobody).

A log placed in a pond lies on the bed (0.12 of a tile's width deep) and stands about 0.12 clear of the water: enough to
climb on. A new farm has **no logs at all**. On two restored farms run ten years, one had 4–7 pond-edge logs from year 4
and logs in new wetland from year 6; the other had only creekside ones.

## Rules of the behaviour

- **Which logs:** a sound log on a water tile, or on land touching water, whose top is clear of the water and the ground
  round it, with no tree or grown shrub on its tile, not under dense canopy, and with water to float in within a tile.
  A rotten log in a pond has slumped to the surface and no longer counts.
- **When:** it climbs out under a clear sky, no snow lying, outside the winter dormancy months, sun up (the drawn sun,
  `game.todU`; with the day cycle off, always). The game's weather turns every 1–4 days, a few seconds, so once up it
  stays through cloud and a passing shower. More than about a day of rain, or dusk, sends it in, unhurried.
- **How long:** bouts of 10–22 days (14–31 s at normal speed), 4–8 days between. A month is ten days, so this is a
  "sunny spell". Aim: 25–50% of the time basking weather lasts, where there is a log.
- **Sharing:** four places along a log, a body length apart. A turtle takes the one furthest from the others.
- **What scares them:** a land mammal from a raccoon's size up (raccoon, coyote, bobcat, deer, bear, cougar, elk) within
  3.5 tiles; a visitor within 3. Not a frog, duck, heron, beaver or otter, nor a visitor in a blind.
  The nearest turtle goes first, the rest of the log a beat apart. They swim off low in the water and stay away 6–14 days,
  and don't come back while the danger is still there.
- **No log:** it carries on in the water as today. Real ones also use rocks and mats of plants, but the log tool already
  promises a basking spot, so a log is what brings it. Common on a new farm, and a reason to place one.

## Pieces

| File | Owns |
|---|---|
| `js/sim/turtle-bask.js` | `a.bask`: `go` (an ordinary swim to the log's foot), then state `bask`: `climb`, `rest`, `slip`, `dash` (a bank log: the last steps to the water), `under`. Choosing a log and place, the watch, the ending |
| `js/sim/ground-obstacles.js` | `logPose`: where a log is drawn (moved out of `flora.js`, so the turtle rests on the log you see); a basker swims round logs in water |
| `js/data/bask.js` | shared timings and the log's top profile, measured from the sculpt |
| `js/render3d/actors-bask.js` | height and tilt from the log under its front and hind feet; splash |
| `js/render3d/animals/bask-pose.js` | neck and hind legs, in the vertex shader (fly slot below -8400) |

The trait is `basks` (a boolean) in `animal-kinds.js`. The body's height is worked out from where it is on the log, not
from a clock, so climb, rest and slip are one continuous surface at any speed.

## Edge cases

- Log removed, burned or rotted under them: they drop into the water with a splash, eased, not jumped.
- Water rises over the log: they slip off. Water dries up: they finish and walk.
- Winter: dormancy waits until it is off the log (it ends the bout itself).
- Fire: `bolt` on a basking turtle becomes a slip.
- Saved while basking: `a.bask` is not saved. It loads idle where it was, afloat, and is moved clear of the log.
- Leaving the farm, picked for a hunt: nothing on this map hunts turtles.

## Cost

A turtle that is due looks at 17×17 tiles once a decision. The watch runs five times a day and only for turtles on a log.
At most 8 turtles. No new meshes; one branch in this turtle's own shader.

## Balance

No PNW animal eats turtles, and they don't forage, so feeding, breeding and predation can't move. No 15-year calibration.

## Other maps, later

- **Amazon river turtle:** yes, the same behaviour, needs the pose fitted to its model. Best next one.
- **Black caiman, American crocodile:** they bask on banks, not logs, and don't flee: a different, simpler errand.
- **Black iguana (garrobo):** rocks, logs and fences, on dry land, dashing to a burrow: shares the sun rules only.
- **Atlanta box turtle:** a land animal that doesn't bask on logs over water. No.

## Done means

1. With a log in the pond, turtles bask 25–50% of basking weather; never at night, in rain or in winter.
2. Two or more share a log without overlapping.
3. Resting, the belly and feet are within 0.01 of the log's drawn surface, no part of the shell inside it.
4. No drawn step over a set limit through climb, rest, slip, log removal.
5. A predator, a deer or a visitor clears the log one at a time; all are back in water; they return later.
6. An animal without the trait never basks and draws no random numbers for it. Motion sweep still passes.
