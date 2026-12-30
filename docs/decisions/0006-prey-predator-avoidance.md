# 0006 Prey vigilance and escape choices

## Rules

- Prey vigilance reuses `watch`, `bolt`, bird alarms, diet relationships, `preyCover`, terrain policy and the existing aquatic and canopy escape paths. It runs every 0.2 game days in the ordinary wildlife update, offscreen too, interrupts idle, walking, feeding, social and play for real danger, and includes young animals. Fire evacuation keeps priority.
- Build the predator candidate list once per interval; no per-prey cached paths or world danger field. Lookout range 6 tiles; immediate danger is a hunter within 3 tiles or an active hunt in range. Feeding hunters are ignored.
- Flight choice weighs clearance from all hunters, cover and turn continuity (now through 0025's shared steering), sampled at 0.2-tile steps so it can't tunnel through barriers or fire. Smoothing uses elapsed time, not a per-frame constant.
- Birds launch at once and land only on legal, non-burning sites; with none sampled they stay airborne and retry.
- No population, habitat, hunger or catch-probability formula changes. Transient vigilance state resets on load; no renderer position edits.
- Small mammals on foot (body length up to 22 model units) give a ground hunter at least 1.5 times their length room inside two tiles, reduced by concealment. Outside the hunter's diet this is one ordinary step away at most every four animal days. Only the watch mask includes these encounters (flag 2). Real hunters take priority, and passing encounters leave no risk memory, group alarm or saved cooldown.
- A `patient` stalker (0026) also raises the head of the prey it is stalking (`alertT`, in `patience`), idle or feeding prey only.
- 0014 and 0026 later changed when prey bolt from a stalking hunter.
- Freezers (trait `freezes`: rabbit kind, so brush rabbits and cottontails): with a hunter in view but not yet urgent, one sat in thick cover (`preyCover` ≥ `FREEZE.cover`) freezes, still, for `FREEZE.t` at a time; out in the open it walks to the nearest thicket further from the hunter (`freeze` in `animal-life.js`), else the usual stare and move off. The urgent bolt is unchanged, but `fleeUpdate` weighs cover ahead `FREEZE.pull` (2) instead of 0.8, so it dashes for the brush. The freeze is `alertT` on an idle animal, drawn crouched with the head low (`headPose`): no new saved state. Kills per year are the 0026 anchor: measure with `hunt-check`, `predation-soak 12 pnw atlanta`, `challenging-ecology-check` and `calibrate pnw` before and after a change to it.
- Checks: `node tools/prey-avoidance-check.mjs` (all predator-prey pairs), `challenging-ecology-check`, `node tools/animal-clustering-soak.mjs`; seeded `balance-sim restore 15` (`node --import ./tools/avoidance-seed.mjs`).

## History

2026-10-17. Cole requested better predator avoidance after the cross-map clustering fixes.

### Findings

Shared lookout ran mostly when choosing a new destination. Resting/walking prey
could miss an approaching hunter; juveniles were excluded. A predator's own target
was explicitly held still until the rush. Fleeing took the first legal direction,
could run toward another hunter, and stopped when a short timer expired even if
pursuit continued. The rush also capped target speed at half the predator sprint.
Aquatic prey mainly reacted after a rush/missed catch, and reef walking ignored
the escape pace multiplier that those reactions set.

### Decision

- Reuse `watch`, `bolt`, bird alarms, diet relationships, `preyCover`, terrain
  policy and existing aquatic/canopy escape paths. Vigilance runs every 0.2 game
  days through the ordinary wildlife update, including offscreen animals. It
  interrupts idle, walking, feeding, social activities and play for real danger.
  Young animals participate. Fire evacuation retains priority.
- Build the actual-predator candidate list once per vigilance interval; cache no
  per-prey paths or all-world danger field. Lookout retains its six-tile range.
  Immediate danger is a hunter inside three tiles or an active hunt inside the
  lookout range. Targeted hunters receive priority over comparable nearby threats;
  feeding hunters are ignored. Existing bird recognition still handles incidental
  raptors/cats/snakes outside the modeled diet.
- Let targets flee during approach/stalking at their species' escape pace. Hunting
  phases, predator sprint speed/duration, contact catches and catch rolls remain.
- For ground escapes, evaluate nine steering directions using clearance from all
  nearby applicable hunters, a small cover preference and turn continuity. Sample
  the full movement/lookahead segment at intervals no larger than 0.2 tiles to
  prevent tunneling through obstacles or diagonal corners at long simulation steps.
  Prefer non-burning routes; preserve the existing fire fallback and play/retreat
  behavior. Steering smoothing uses elapsed time rather than a per-frame constant.
- Continue fleeing while a close threat or the active pursuit persists, then return
  to ordinary behavior. Clear interrupted trip/meal/social goals. Preserve useful
  aquatic/canopy escape paths instead of replacing them every vigilance interval.
  Aquatic evasion stays in passable water/terrain and rejects burning destinations;
  reef swimming now applies its existing escape pace.
- Birds launch immediately, select legal non-burning landing sites farther from
  danger and consider cover. If none is sampled, remain airborne and retry rather
  than choosing an invalid final sample.

No population, habitat, hunger or catch-probability formulas change. Different
movement and hunt outcomes can change ecosystem trajectories. Existing saves need
no migration: the existing threat/escape fields are reused, and transient vigilance
state resets when the agent list is replaced or loaded. Canopy escapes still issue
path intents using the existing locomotion system; no renderer position edits.

### Verification

- `node tools/prey-avoidance-check.mjs`: 17 seeded regressions, covering stalked and
  juvenile prey, activity interruptions, threat priority, birds and legal landings,
  aquatic awareness, effective reef speed, pursuit continuity/release, multiple
  predators, cover, frame-step consistency, connected canopy, swept barriers/fire,
  pause/fire priority and difficulty changes. It also exercises all 139 modeled
  predator-prey relationships across the seven maps.
- Existing animal life (11), Challenging ecology (26), cervid behavior (28), animal
  positioning (26), bird behavior (17), and wildlife behavior (15) checks pass.
  The ecology suite verifies contact catches for all 139 relationships, guarding
  against invulnerable prey.
- `node tools/animal-clustering-soak.mjs`: seven restored maps, two seeds each,
  20 simulation days, no prolonged walking stalls or invalid reef shore crossings.
- `node --import ./tools/avoidance-seed.mjs tools/balance-sim.mjs restore 15` was
  run before/after with `Math.random = mulberry32(73621)` in a scratch seed loader.
  Both completed the restoration goals and retained predator/prey populations.
  Changed trajectories prevent treating runtime/population differences as an
  output-preserving performance benchmark.

This is headless behavior validation, not an exhaustive visual or ecological
realism review. Refuge and escape opportunities improve prey survival without
making escape or a catch guaranteed.

### 2026-11-13: brush rabbits freeze, then dash for the brush

Cole agreed to it in the wildlife-polish batch (real brush rabbits freeze when a predator is near,
then bolt into dense brush). Built as the `freezes` trait in watch and fleeUpdate; Challenging's
cover rule for catch odds is unchanged. Measured before and after (0026 anchor):

- Hunts on rabbits with populations held and hunters hungry (hunt-check's setup, PNW, 8 run seeds x
  2 layouts, 100-150 days): caught on 79% of 71 hunts before, 75% of 79 after; Atlanta cottontail
  44% of 45 before, 67% of 36 after. No sign the dash makes them harder to catch, so the catch odds
  were not retuned.
- `predation-soak 12 pnw atlanta`: kills per hunter-year bobcat 3.7 to 3.1, coyote 2.5 to 3.1, hawk
  5.3 to 5.7, owl 6.6 to 6.6, cougar 1.4 to 1.7 (3 seeds; noisy both ways). Brush rabbits ended at
  11 rather than 19, but over 6 seeds x 8 years their mean numbers held (13.4 to 12.6), and runs
  with the dash weaker and stronger did not order by it: population swings, not the escape.
- `calibrate pnw 15 3`: score 66 to 67, vital signs about the same; Douglas squirrel absent at the
  median after (0/5.9), a prey-switch or noise to watch.
- `hunt-check`, `challenging-ecology-check`, `prey-avoidance-check`, `motion-sweep-check pnw atlanta` pass.

