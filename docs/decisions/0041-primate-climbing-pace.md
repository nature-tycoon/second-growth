# 0041 Primate movement: fix today's climbing piece by piece, not the canopy rewrite

## Rules

- Today's climbing is fixed piece by piece; Cole's canopy rewrite (`monkey/canopy-rewrite-wip`, on origin only) is not merged.
- A primate's simulated `climbSpeed` is its drawn pace along the wood (`drawnClimbPace` in `sim/climb-pace.js`: the walker stride cap, the siamang swing) over `CANOPY_ROUTE`, so the body never trails the simulation. Every primate keeps real-time limbs at fast game speeds: the walkers' strides and leaps quickened with the game for a day (wildlife polish 4) and broke the howler jump checks (a readable crouch and landing, no skipped placements), so `fast` in `canopyStep` is 1. At speed 2 and up the body trails more; nobody follows one monkey in fast-forward.
- Siamangs and orangutans cross only between crowns that join (`crownsJoin` in `sim/canopy-links.js`, used by `pathTo` in `sim/wildlife-intent.js`). Orangutans climb down and walk a gap (`crossGap`, `a.gapTo`, called from `walkStep`); siamangs leap a gap in an arc, arm reaching ahead (`render3d/canopy-motion.js`: `leaps` is the `leaps` trait or `sprite.ape`).
- A check that forces a crossing must ask `crownsJoin` first: between crowns that don't join, a siamang now stays in its tree (`siamang-swing-check`).
- Over the ground between sparse trees: a primate with the `crossesGround` trait (kind defaults monkey and orangutan; the siamang sets it false) whose canopy patch is a lone tree or a few (under `SMALL_PATCH` = 5 tiles, from chooseTarget's wander search; always when there is nowhere else up there, else at 15% of decisions) climbs down and walks to the best tree within 8 steps of ground (`groundCrossing` in `sim/canopy-links.js`: habitat × `w.canopy`² so it heads for forest, × home range, × `safety` from 0015, ÷ distance; recent trees count less), then rests at least `CROSS_REST` days before crossing again (`a.crossAfter`, saved). Down there it is `a.move 'ground'` with `a.gapTo`; `crossGap` climbs it up at the far trunk; one left on the ground by a scare goes on to it (`finishCrossing`, before `climberChoose`). Never in continuous canopy: keep it gated on the small patch. A walker monkey walks there at `groundPace` (its drawn stride cap, quicker than it climbs).
- Drawn on the ground (`actors-climb.js`, `walkerDown`): a walker monkey lets go of the wood at once, climbs down and up at most 3 body lengths a second (the shift and canopy-height eases), steps with a distance-driven leg clock at 1.8× its branch stride (`gaitScale`), turns at most 3 rad/s, and turns onto the far trunk at `TURN.body`, not a snap. All of it is gated on `walkerDown` or `st.crossing` (the letting go, the climbing pace and `st.crossing` on `climbsDown`: any non-primate climber with `crossesGround` too, the pine marten and squirrels, 0068; the ground gait stays the walker's) (set while it is down, cleared once it holds the wood again): monkeys dropping a hold up in the canopy keep the old eases. In fast-forward its legs keep real time as on the wood, so its feet slide there. Check: `primate-crossing-check`; on the ground with `a.gapTo` it is a ground walker for trunks, logs and structures (0023), skipping the trunk it came down (`a.downAt`) and the one it climbs, and the motion sweep counts it. Probe: `node tools/primate-gap-probe.mjs`.
- Tree squirrels use the same code through traits, never a name: `crownLeap` (metres; 3 by kind `squirrel`; over 16, a glider such as the flying squirrel at 45, means no limits at all, as before, and it never walks a crossing: `crossesGround` false) makes `crossingLimits` a gap of that many metres measured at the full crown edge (`edge`: squirrels run out to the fine twigs, not only the limb tips), rise 3 body lengths, `ground` true, so `pathTo` keeps them to crowns they can leap and `crossGap`, `groundCrossing` and `finishCrossing` run a wider gap over the ground. Kind `leaps` gives them canopy-motion's arc, low (at most 0.4 body lengths: `crownLeap` in `canopyLeap`) and quick; `leapPose` (`actors-climb.js`) draws it with the pounce's fly-slot stretch and the tail streaming (`leapTail`, animal-material.js), eased in and out. Mature Atlanta forest is about nine in ten leaps between neighbours, young stands mostly runs (idea batch grazing-necks s4). Unlike `groundCrossing` (never in continuous canopy), a squirrel's `crossGap` does fire inside forest wherever two neighbouring crowns are over 3 m apart. Check: `canopy-links-check` (squirrel and flying-squirrel cases). The PNW Douglas squirrel is a tree squirrel too (move 'tree' since idea batch cud-and-squirrels s5, its K only on tree tiles, conifers first); the Sussex dormouse stays move 'ground', untouched.
- Measure with `node tools/monkey-movement-measure.mjs`; checks `canopy-links-check`, `monkey-pace-check`, `siamang-swing-check`, `howler-jump-check`, `howler-prototype-check`, `howler-game-tree-jump-check`.

## History

Decided 2026-11-11 (wildlife-polish batch, session 4). Cole asked for a choice between his own movement model and fixing today's code, then for the winner to be built.

### What was on the branches

- `monkey/canopy-walker`, `canopy-primates`, `smooth-primate-hitches`, `codex/primate-canopy-recovery`, `codex/primate-movement-fixes`, `codex/primate-tree-transfers`, `codex/canopy-climbing-fixes`: nothing that isn't already in `main` (`git log main..<branch>` is empty). The walker rig (alternating limbs, trunk climbs, leaps) is live.
- `monkey/canopy-rewrite-wip` (one WIP commit, 2026-10-17): the unmerged model. 107 files, about 29,000 lines (most of them baselines), on a base 307 commits behind today's `main`. It adds a canonical tree skeleton (`js/trees/`), a navigation graph and router (`js/navigation/`, with a worker), and a simulation-owned locomotion state machine (`sim/canopy-locomotion.js`) behind an off-by-default species flag. Its own record (`docs/decisions/0003-canopy-locomotion.md` on that branch) ends with "Forest-scale audit: rollout blocked", a guanacaste transfer clearance check still failing, growth re-preparation, save/load, troop spacing and other maps untested, and no proof yet that it is cheaper than the live code (Cole's requirement). It rewrites `render3d/geometry/trees.js`, which `main` has changed a lot since (tree heights 0024, trunks 0023, far models 0022).

### Decision

Fix today's code piece by piece. Don't port the rewrite.

- **Completeness.** The rewrite's own audit blocked rollout; it never ran for a monkey in the real game. Porting it is weeks of merge and validation, not one session, and it would arrive unfinished.
- **Risk.** It replaces how every tree is built and who moves climbers, across code that has moved on for a month. Today's code passes every primate check.
- **Cost.** Its main-thread navigation measured 0.3–0.5 ms per update for 24 monkeys plus a worker; the live simulation side is about 0.04 ms, and the render side is the cost the perf review already cut (young climbers, 2026-10-23). There is no evidence it would be cheaper.
- **What the measurements say.** The worst problem today is not missing navigation but a mismatch of speeds: the simulation moved climbers faster than their drawn bodies can go along the wood.

The rewrite's idea that the simulation should know which crowns really connect is still right; the follow-up below builds a small version of it. The branch was deleted locally once that was done (`origin/monkey/canopy-rewrite-wip` still has it).

### The problems, measured

`tools/monkey-movement-measure.mjs` runs eight of a species in a seeded patchy forest (about one tile in three open, plus an open strip) through the real `game.update` and `Actors.update`, headless, and reports how far the drawn body trails the simulation (lag), snaps (a jump of over half a tile in one frame), stuck time (still for a second while over a tile behind), blocked crossings, dashes, ground time, how much longer the drawn route is than the straight line (route stretch), and how fast the body actually goes while catching up, relative to the simulation (chase/sim pace).

Before, at normal speed: the body trailed by 1–2.4 tiles on average and was over a tile behind 36–74% of the time (p95 up to 7 tiles); capuchins and Congo monkeys snapped forward several times a minute; orangutans were blocked 35–43% of the time and stuck 15–24%. While catching up, bodies managed only 0.4–0.6 of the simulation's speed.

Why:

1. `climbSpeed` assumed the drawn route is a third longer than the straight line. Measured, it is 1.5–2.2× (2.7 for howlers, which zigzag through forks).
2. The walker monkeys (howler, spider, capuchin, colobus, langur) are drawn at most 1.5 body lengths a second, so each stride stays visible; siamangs at one arm's stride per swing. Capuchins' simulated speed was already above that before the longer route.
3. At faster game speeds the strides, swings and leaps stayed at real-time pace while the simulation ran 4× faster.
4. Orangutans could only cross between crowns whose limb tips came within 0.85 body lengths. In a real Sumatran stand the nearest tips are a median 1.9 body lengths apart, so 3 crossings succeeded and 166 were blocked in a minute.

### What changed

- `sim/climb-pace.js`: `drawnClimbPace` is the drawn body's real top speed along the wood (the walker stride cap, the siamang swing, or `climbPace`), in tiles per game day. A primate's `climbSpeed` is that over `CANOPY_ROUTE` (1.7). Squirrels and sloths keep the old `climbPace * .75` (not measured here). `WALKER_STRIDES` and `SWING_CADENCE` are shared with `canopyStep`, so the two can't drift apart again.
- `render3d/canopy-motion.js`: at faster game speeds the stride, swing and leap timings quicken with the simulation (up to 4×). An orangutan reaches 1.6 body lengths across a gap (its arm span), still only where the crossing clears the wood. That is nearer life but made no measurable difference: the clearance check, not the reach, rejects most crossings.

Primates now travel about a third (capuchin, siamang) to two thirds (howler, langur) as fast as before in the simulation. Real howlers, siamangs and orangutans travel well under a kilometre a day and rest most of it, so slower is also nearer life.

### Results

`monkey-movement-measure`, eight of each for 40 s, old code (a worktree at the previous commit) vs new:

| Normal speed, patchy stand | lag mean (tiles) | p95 | time over a tile behind | chase/sim pace |
| --- | --- | --- | --- | --- |
| howler | 1.13 → 0.59 | 3.2 → 1.8 | 43% → 20% | 0.56 → 0.79 |
| spider | 1.45 → 0.71 | 5.3 → 1.8 | 39% → 23% | 0.39 → 0.84 |
| capuchin | 2.69 → 0.84 | 6.6 → 1.8 | 77% → 36% | 0.39 → 0.85 |
| congo | 0.94 → 0.81 | 2.4 → 1.6 | 38% → 29% | 0.69 → 0.81 |
| langur | 1.18 → 0.66 | 4.1 → 2.3 | 39% → 23% | 0.39 → 0.82 |
| siamang | 1.35 → 0.47 | 4.3 → 1.7 | 46% → 15% | 0.30 → 0.73 |
| orangutan | 1.53 → 1.42 | 5.0 → 4.5 | 44% → 47% | 0.43 → 0.56 |

The dense stand moved the same way (spider 2.36 → 0.79, capuchin 2.72 → 0.83, siamang 1.96 → 0.67 tiles). Orangutans are no better: blocked 31% → 33%, stuck 12% → 14% (noise). At speed 2 the walker monkeys trail about half as far as before (capuchin 5.7 → 2.1, langur 5.1 → 2.6 tiles), but still too far. Actors time is unchanged within noise. Balance: `balance-sim restore 15` (Hollis, seeded) is identical. On the three primate maps over three seeds, year-9 primate counts move both ways within seed noise. `play-profile amazon high 1`: simulation and drawing time unchanged (0.4 ms and 2.3 ms in the play view). In a real browser on a grown Amazon game, 23 howlers and spider monkeys trailed by 0.32 tiles on average, with no snaps.

### Follow-up the same day: which crowns connect, siamang leaps, orangutans on the ground

Cole asked for the recommendations below to be built, and pointed out that siamangs floated between trees instead of swinging.

- **Siamangs leap.** A siamang used to cross any gap between crowns in a straight line at its climbing pace, hanging from nothing, with its arms still swinging hand over hand. Now (`canopy-motion.js`) it crosses in a ricochetal leap, as gibbons do: it lets go, flies a short arc (`canopyLeap`) in a third of a second to one second (`flightTime`, its own time, not the swing's budget), and holds its free arm reaching ahead (`swingPhase` holds the swing at `REACH`) until it catches the far limb. Clearance doesn't shorten a leap once it has let go (`canopy-pose.js`): that stretched flights to two seconds. It only leaps gaps it could: up to four body lengths across, up to 1.6 higher (an outstretched arm), four lower.
- **The simulation knows which crowns connect** (`sim/canopy-links.js`). `crownOf` estimates each tree's crown from the plain data flora.js draws it from (trunk spot, shape radius and height, growth, size variation, grove form). `crownsJoin` says whether a species can cross between two neighbouring crowns. The limits were fitted to what `crownRoute` actually manages, from 200 recorded crossings: walker monkeys always find a way (a leap to the far trunk at worst), so they are unchanged; a siamang can't leap up to a crown topping its own by more than 1.5 body lengths; an orangutan only crosses where the crowns interlace by a body length. `pathTo` keeps these species to joined crowns.
- **Orangutans climb down at a gap.** If no path through joined crowns reaches the goal, an orangutan's path may cross gaps (`pathTo(..., overGround)`). Walking it, `crossGap` sets `a.move = 'ground'` at the gap and back to `'tree'` at the far tree (`a.gapTo`). The ground walk reuses the climbers' ground mode, so threats and recovery already work (`climberChoose` sends a stranded one up the nearest tree). Siamangs don't do this; they almost never come down.

Measured with `monkey-movement-measure` against the first commit of this decision (patchy / dense stand, normal speed):

| | blocked | lag mean (tiles) | ground |
| --- | --- | --- | --- |
| orangutan | 33% → 19% / 36% → 21% | 1.42 → 0.73 / 1.89 → 0.96 | 0 → 35% / 38% |
| siamang | 0 → 6% / 0 → 17% (it floated across instead) | 0.47 → 0.42 / 0.55 → 0.56 | 0 |

Howlers and capuchins measure identically. In a grown Sumatra forest (the release fixture, one year) an orangutan spends 11% of its time on the ground and siamangs none; the test stands, with every growth from half to full, have far more gaps. Balance: Hollis, Amazon and Chinandega identical; Sumatra within seed noise over three seeds (orangutans 1/6/6 → 8/6/5, siamangs 7/14/12 → 6/11/11). A browser check on a grown Sumatra game: siamangs and langurs drawn 0.19 tiles from their simulated spot, no snaps, no errors.

### Still open

- **Some crossings are still blocked** (siamangs 6–17%, orangutans about 20% in the test stands): `crownsJoin` is an estimate from the crown's outline, and the drawing then also checks the body's clearance limb by limb. Tightening it strands more animals in one tree; loosening it brings back the waits.
- **The ground crossing is drawn as an ease** from the limb down to the ground and back up (the climbers' `shiftOffset`), not a climb down the trunk hand over hand.
- **At speed 2 and above the body still trails** (about 1.5–2 tiles). The simulated point wanders inside a crown faster than the drawn body can reroute limb to limb. Left alone on purpose: nothing snaps, and nobody follows one monkey in fast-forward.
- Capuchins and colobus still snap forward a few times a minute in the patchy stand.
- How much of the day each species spends travelling isn't tuned. Capuchins are on the move about 90% of the time.

### Checks

`node tools/monkey-movement-measure.mjs [species] [patchy|dense] [speed] [seconds] [count]` (`MEASURE_ROOT=<checkout>` for an A/B), and the existing primate checks: `canopy-grips-check`, `canopy-route-check`, `canopy-support-check`, `canopy-walker-profile-check`, `monkey-pace-check`, `monkey-transfer-check`, `orangutan-motion-check`, `primate-behavior-check`, `primate-stall-check`, `climber-cap-check`, and `canopy-links-check` (crown joins, an orangutan's ground crossing, a siamang's leap).

### Over the ground between sparse trees (2026-11-28, idea batch flight-acorns s2)

Cole: "When there aren't many trees, monkeys at the edge of the map stay stuck in a single tree." His answer: they walk to the next tree, not leave the map.

**Cause.** Every route a climber had (chooseTarget's wander search, `roam`, `pathTo`, the fruit search) passed only through tree tiles (`passable` for `move 'tree'`), and the orangutan's `overGround` fallback still searched tree tiles. A lone tree was a one-tile world. Home ranges, edge clamping and the canopy links were not the cause: the start tree simply had no tree neighbours. The edge mattered only because arrivals come in through the edge trees, so that is where a troop ends up in a lone tree.

**Built.** A crossing over the ground when the canopy patch is small (Rules above), drawn for walker monkeys, who had no ground walk: before, the body stayed up in the crown walking on the spot for 2–13 s after the simulation came down, then dropped in 0.3 s, its feet paddled about 3× the ground covered (the leg clock ran on time, not distance), and it snapped 30–69° in a frame at each trunk. Siamangs are left out: they leap what they can and keep to joined crowns. Real gibbons come down only rarely.

**Measured** (`tools/primate-gap-probe.mjs`, troop of four at the west edge, 60 days, seed 1; median of the troop):

| | before (all species) | after: lone trees | after: continuous canopy |
| --- | --- | --- | --- |
| trees used | 1 | 4–5 (siamang 1) | 9–19, as before |
| time in the start tree | 100% | 3–20% | as before |
| furthest from start | 0.5 tiles | 6–9 tiles | as before |
| time on the ground | 0 | 22–34% monkeys, 54% orangutan | 0 (orangutan 29%, as before) |

In grown game fixtures (`performanceFixture(map, 'high')`, 60 days, all primates), the share of time on the ground went from 0 to: howler 8.6%, spider 4.8%, capuchin 10.8%, Congo (mantled howler) 3.9%, langur 7.2%, siamang 0. A first version (patch under 8 tiles, 40% of decisions) gave 12–29%, too much for howlers, so it was tightened.

With lone trees along the edge and forest from x 9, monkeys spend 15–36% of the 60 days in the forest block (before: 0, and 0 with suitability alone, which doesn't tell a lone tree from forest; hence the `w.canopy`² weight). The ground share among lone trees is high because a walker monkey covers about 0.5 tiles a game day at its stride cap (about 8 s at watch pace for a three-tile gap). Drawing (`primate-crossing-check`, howlers; capuchins and 3× speed are in the check too): never held on the wood on the ground, turn ≤ 15°/frame (capuchin 28°), step ≤ 0.04 tiles/frame, lag ≤ 0.24 tiles, 0.13 tiles a leg cycle (the walk carries 0.13).

**Left.** The climb down and up is an eased move at the monkey's spot in the tile, not along the trunk. Orangutans keep their own ground drawing, which still holds on the wood for a while after coming down (seen 3–18 s in this layout), unchanged here.
