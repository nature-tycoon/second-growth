# The beaver's tail slap: design

Status: 2026-12-29. PNW beaver only. Decision record: [0083](../../decisions/0083-beaver-tail-slap.md).

## What the player sees

A cougar, coyote, bobcat or bear comes near a beaver pond. One beaver lifts its broad tail and smacks the
water: a burst of spray, a wide ring, a crack. It rolls under. The other beavers stop, make for the water and
dive too. Several seconds later they come up, further from the danger, and keep to the water until it has gone.

## What exists, and what is missing

- **No PNW animal hunts beavers** (diets: cougar deer and elk, coyote voles and rabbits, bobcat small prey,
  the bear none), so `watch` never sees danger for a beaver and it never flees a predator today.
- Beavers walk on land and paddle on the surface (`floats`). Nothing dives: they need a dive of their own.
- The bear rub is the pattern: one file for the behaviour, one for the pose, a band of the fly slot.
- `splash` and `WaterLife.ring` draw spray and rings. `rut-events.js` plays sounds the simulation raised.

Measured on three stocked PNW farms over a year: 1-3 meetings within 5 tiles of a dangerous animal per colony,
water deep enough to dive in within 2.5 tiles 96-100% of the time, and about half a beaver's time on land. So the
slap is rare without a dice roll. The cooldown only stops one visit from setting off several.

## Design

**Change from the request:** nobody eats beavers here, and this doesn't change that. The slap is a warning and
moves no population. Making coyotes or cougars take beavers is a separate balance decision.

**1. Behaviour, `js/sim/tail-slap.js`.** Trait `tailSlap`: the list of animals it warns of, as `prey` is a list.
- Trigger: every 0.2 days, a listed animal, awake, not eating, within 6 tiles, as other prey see (nearer if it is hiding).
- Only a grown beaver slaps, and only one of a colony at a time. A kit just gets away.
- In deep enough water it slaps at once. On land or in the shallows it first runs to deep water in reach.
- Who responds: every beaver within 8 tiles, at the slap itself, after a short beat, without slapping.
- `a.slap.phase`: `go` (an ordinary walk), then the state `slap`: `heed`, `raise`, `dive`, `under`, `up`.
- Cooldown: 15 days for slapper and responders. Until the danger is gone (8 days at most) they stay in the water.

**2. Pose, `js/render3d/animals/tail-slap-pose.js`.** The shader bends the tail up from its root and brings it down.
The dive is the whole body tipping and sinking. Its amount follows the phase clock and eases out if cut short.

**3. Telling the player.** Spray and rings at the tail, a synthesized slap (nothing downloaded), a status line, watch
mode interest, and one notice per farm explaining what a slap means, with its place on the map.

## Edge cases

| Case | What happens |
| --- | --- |
| On land | Runs to the water first, slaps there. Responders go straight under. |
| No deep water in reach | It runs from the danger (`bolt`), no slap. |
| Water drains or is filled mid-dive | It surfaces and goes on as usual. |
| Ice | The game has none: ponds stay open in winter. |
| Kits | Never slap. They answer one, or get away themselves. |
| Fire, or any other scare | `bolt` clears the errand and it comes up. |
| Danger resting by the pond | One slap, then quiet for the cooldown. |
| Saved mid-slap | `a.slap` isn't saved. It loads as an ordinary beaver. The cooldown is saved. |
| Sussex | Not covered: nothing there is big enough to alarm a beaver, and its older model lacks the pose. |

## Cost

One pass over the animals five times a day, only on a map with the trait. No new draw call, attribute or texture.

## Done means

- `tail-slap-check` (seeded): a slap is followed by the dive, neighbours answer, it is rare (a few a year, under 5%
  of their time), every case above, and other animals draw no new random numbers.
- The balance is unchanged within noise (`calibrate pnw 15 8` before and after).
- In the real game: no torn or folded skin at the tail from several sides, and the splash shows at default zoom.
