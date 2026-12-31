# 0088 Turtles bask on logs

## Rules

- **The trait is `basks`** (`js/data/animal-kinds.js`), only the PNW western pond turtle so far. Another animal given it needs its own pose fit in `js/render3d/actors-bask.js` and `animals/bask-pose.js`, which are measured from this turtle's sculpt.
- **`js/sim/turtle-bask.js` owns it**: `a.bask` through go, line, climb, rest, slip, dash, under. It changes no food, birth or death. An animal without the trait draws no random numbers for it: keep that, or every map's seeded runs shift.
- **`a.bask` is never saved and never outlives its state.** Anything that takes the turtle away (`chooseTarget`, `bolt`, `leave`, dormancy) clears it.
- **Where a log lies comes from `logPose`** (`js/sim/ground-obstacles.js`), used by the drawing and the simulation alike. Move or tilt logs only there. It goes by the pond's full level (`w.waterFull`), never today's: placed by today's water, a bank log hopped sideways as the pond fell and left its turtles in the air. Its top is a small table in `js/data/bask.js`; the check measures it against the drawn log.
- **Height comes from what is under the turtle, never from a clock** (`baskHeight`), so a climb is smooth at any game speed.
- A turtle on a log isn't shoved by others, doesn't nibble, and the grown shape is untouched: the pose is laid over it in the shader.
- The fly slot carries the pose in a band below `-BASK` (8400), clear of the tail slap (8200) and the shake (9000).
- Weather flips every 1 to 4 days: a turtle climbs out only in clear weather but stays through cloud and a short shower. Tie it to clear sky alone and logs stay empty.
- A log counts only while its top stands clear of the water and nothing grows over it, so one rotted low stops being used.
- **It may walk up to 2.5 tiles between a log and the water, in any direction on that side.** Fallen logs point downhill, so on a bank they lie end on to the water, and a pond drops about 0.4 of a level by late summer. Looking only straight out from the log's side left most of a bank log unusable.
- Look at it on `tools/turtle-studio/bask.html`; `tools/turtle-bask-shots.mjs` photographs it.
- **Checks:** `turtle-bask-check`, `motion-sweep-check`, `ground-obstacles-check`, `tail-slap-check`, `water-shake-check`, `animal-shader-check`, `render-boundaries-check`.

## History

2026-12-30. Another of the animal behaviours Cole asked for after the bear's back rub (0082). Before this, turtles never got onto a log: they swam straight through any in the water. Now they go round one. Design, edge cases and what was left out: [the design](../ideas/2026-12-30-turtle-bask/design.md).

Measured over a year on farms with logs in the pond: out for 28% of sunny days, 79% of that beside another turtle, the longest bout 22 days. First try was 6%: they decide where to go only once a stroll ends, and a stroll across the pond lasts most of a month. A stroll now turns for a log part way, swum at twice the pace.

No `calibrate` run: nothing on the PNW map eats turtles and they don't forage, so basking can't move feeding, breeding or predation.

2026-12-31. Cole saw that turtles never got onto the review page's bank log: that rule, and a staged pond that dried up under endless sun. The check now tries twelve bank logs with two turtles each, pond full and drawn down.

Still open: a new farm has no logs, so basking waits for the player to put one in or beside the water, or for old trees to fall there (year 4 to 6 on one restored farm, not within 10 on another). At the default zoom a turtle is only a few pixels. Other maps: the Amazon river turtle suits it best next. Caimans and crocodiles bask on banks, a different behaviour; iguanas could share only the sun rules; box turtles don't bask on logs.
