# 0060 Flight bouts by flight style

## Rules

- How long a bird stays up per flight is its flight style, a trait (`flightBout`, `sim/bird-flight.js`), never a species name: `perch` (default: songbirds, parrots, hummingbirds, woodpeckers), `still` (owls, perch hunters: harpy, laughing falcon, secretary bird), `soar` (`def.soar`, vultures, bald and serpent eagles), `waterfowl` (ducks), `aerial` (boobies, noddies), `wade` (a wader's default).
- A long flight is a few legs flown without landing (`a.bout = { legs, k }`, `longFlight`), started from `birdChoose` after nest visits, by `BOUTS[style].chance`: perch 0.08 (one curved leg to a perch 14–30 tiles off), waterfowl 0.25 (to water 10–35 tiles off, circling it 0.75–1.5 laps as it comes down), aerial 0.6 (1–2 laps). `still` and `wade` have none.
- A long flight lands only inside the bird's home range and territory when it has them, or `homeChoose` / `territorialChoose` calls it straight back.
- `flyLeg` (Wildlife.update `fly`, before the step) turns for the next leg a tile short of a point (circle points 45° apart), and on a step that reaches a point outright (big steps, time-lapse): a waypoint is never a landing. The landing flare (`flight-clearance.js`, within a tile of `a.tx`) only ever sees the last leg.
- A bird sent elsewhere mid-flight (a scare, a hunt: `a.tx` no longer its leg's point) has left its bout (`flyLeg` drops it).
- `a.bout` is replaced each leg, never changed in place: undo snapshots share the agent's fields (`Wildlife.serialize`). (`a.bird` for a soar is changed in place as before, its drifting centre too: an undo puts a soar back at a later centre, harmless.)
- A soar lasts 40–90 (animal-days; a hungry `def.soar` hunter cuts it to 8–14 once it starts hunting from it, was 4–7) and its circle drifts at `SOAR_DRIFT` of flight speed, back toward its start past `SOAR_RANGE` (12 tiles) and off the map edges (decision 0012); steering still looks `SOAR_LOOK` ahead.
- Hover feeders (`hoverFeeds`, off for the sunbird) use ordinary forage flights. Search within seven tiles for nectar, favour another plant after sipping, and recheck food on arrival and through the meal. The renderer alone chooses individual flowers from `Flora.blooms`, including tree blossoms. `bird-hover-check` follows the flight through bill contact on all four hummingbird maps.
- Checks: `tools/bird-behavior-check.mjs` (long flight through every leg at big steps, duck lands on water, stale bout dropped), `node tools/bird-flight-probe.mjs [maps]` (time aloft per flight by style, not pass/fail), the motion sweep (and `SPEED=4` for `tailFirst`).

## History

Decided 2026-11-27 (idea batch flight-acorns, session 1). Cole: "Most birds don't spend enough time in the air. They fly up then land back down quickly." He chose to fix it by flight style, as real birds behave, not every bird longer.

### Context

Every resident bird flight was one straight leg to a spot within reach: a perch 3–8 tiles away, a feeding spot, or `chooseTarget`'s fallback within 14 tiles. Measured with `bird-flight-probe` (restored maps, every species, 40 days, seeds 1987 and 91, seconds at watch pace): songbirds about 2.5 s and 3 tiles a flight, ducks about 3 s and 3 tiles, soaring raptors about 7 s, seabirds 7 s. Only the hawks' 20–40 soar stayed up, circling one spot.

### Decision

- Long flights by style, as above. Real songbirds do mostly hop perch to perch, so their median flight barely moves; the now-and-then long flight raises their average. Ducks fly fast and far between waters and circle before dropping in; seabirds sweep about on the wing; soaring birds ride the air longer and drift across the country while circling.
- Owls and perch hunters sit and wait: no long flights (they'd have broken 0030's roosting and the hunters' still-hunting).
- The bald eagle and the crested serpent eagle soar (both are classic soarers), but don't hunt from the soar: that stays a `def.soar` thing (hawks, vulture). A hungry eagle ends its soar and fishes or hunts as it did.
- A hungry eagle (soar style, no `def.soar`) never starts a soar, or it would drop it the next step and choose again every frame.
- Waterfowl's chance was cut from a planned 0.5 to 0.25 on review: real ducks are aloft a small share of the day, and a flier can't be caught by a ground hunter.

### Not done

- Flock mates don't join a long flight (a flock lift, `profile.social`, still moves them together on short flights).
- `destinationUse` and the prey-escape check read a flier's `a.tx`, which on a long flight is the current waypoint, not the landing spot.
- Resident swallows and swifts don't exist; passing swallows are flyovers (`bird-passage.js`), already crossing the map.
