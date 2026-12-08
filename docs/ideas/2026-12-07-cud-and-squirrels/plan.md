# Idea batch: cud and squirrels (2026-12-07)

Branch `claude/ideas-cud-and-squirrels`, cut from the tip of `claude/ideas-grazing-necks` (its squirrel and nest sessions are not on main yet and this batch builds on them).

Source: Cole's answers in [../2026-12-06-grazing-necks/open.md](../2026-12-06-grazing-necks/open.md).

## Changes

| # | Change | Subsystem |
|---|---|---|
| 1 | Serengeti buffalo after graze-walk: `calibrate serengeti 15 6`; raise `GRAZE_PACE` to 0.65 if still down by a quarter | ecology balance |
| 2 | Herd grazers lie down to chew the cud on long rests (legs folded, head up, jaw working) | wildlife behaviour + drawing |
| 3 | A faint ring of feathers (or fur) where a raptor ate, fading over 3–5 days, drawing only | raptor drawing |
| 4 | Owls swallow light prey whole (two or three head tosses, no puffs); tear only bigger prey | raptor behaviour + drawing |
| 5 | Ducklings leave the nest within a day and follow their mother to water | bird behaviour + drawing |
| 6 | Herons and storks nest together: several platforms in one tall stand (heronry) | bird behaviour + drawing |
| 7 | The tracking lens shows the followed bird's nest through the leaves | drawing (0040) |
| 8 | PNW Douglas squirrel becomes a tree climber (leaps crowns, comes down to cache cones) | wildlife + PNW balance |
| 9 | Grey squirrels arrive in Sussex once there's woodland, and strip bark from young oaks | wildlife + Sussex ecology |
| 10 | Pine martens arrive with mature woodland and hunt grey squirrels; wire tree guards protect single oaks | new species + Sussex ecology |

## Nature check

- 2: Cattle, deer and other ruminants spend 8–10 h a day lying down chewing the cud. Correct.
- 3, 4: Raptor plucking posts leave feather rings (birders use them to tell what was killed). Owls swallow voles and mice whole and cough up pellets later. Correct.
- 5: Ducklings are precocial and walk to water behind the hen within about a day. Correct.
- 6: Grey herons nest in colonies (heronries) high in tall trees; white storks in Sussex rewilding nest in loose groups in oaks. Correct.
- 9: Grey squirrels are widespread in Sussex woods and strip bark from young oaks and beech in May–July, killing or deforming them. Correct; it's the same species as Atlanta's eastern gray squirrel (reuse that model and data).
- 10 (Cole picked this over a cull): recovering pine martens are linked to grey squirrel declines in Ireland and Scotland (greys stay on the ground more and are easier prey). In Sussex, martens are still rare, so they should arrive slowly and only with large mature woodland. It needs a new model, built with the /animal-model approach against photos.

## Cole's answers

- Grey squirrels: add as a pest. The player deals with them through pine martens arriving with woodland, plus wire tree guards (0057). No cull.
- PNW squirrel: make it a climber, in its own session with calibrate before and after.
- Every other grazing-necks question: as recommended.

## Sessions

| Session | Changes | Model | Size |
|---|---|---|---|
| [x] 1 Serengeti buffalo check | 1 | sonnet | S |
| [x] 2 Lie and chew the cud | 2 | opus | M |
| [x] 3 Raptor meals: feather rings and owl gulps | 3, 4 | opus | M |
| [x] 4 Nests: ducklings, heronries, lens | 5, 6, 7 | opus | M |
| [x] 5 PNW Douglas squirrel climbs | 8 | opus | M |
| [x] 6 Grey squirrels in Sussex | 9 | opus | M |
| [x] 7 Pine martens | 10 | opus | L |

All sequential in this checkout on the batch branch.

## Status (2026-12-07 evening)

Sessions 1–4 done. Session 5 (Douglas squirrel) stopped partway on the weekly usage limit (resets 2026-12-10, 10am Mountain). Its unfinished edits are left uncommitted in the checkout (`js/data/animals-pnw.js`, `animal-kinds.js`, `animal-behavior.js`, `animals-atlanta.js`, `contracts.js`, `tools/climber-cap-check.mjs`, decisions 0030 and 0041). Resume by messaging session 5 (`cud-s5-douglas`) to finish, then sessions 6 and 7.
