# Black bear rubbing its back on a tree: design

Status: 2026-12-28, step 1 (the pose) built and awaiting Cole's look; no bear does it in the game yet. PNW black bear only. When built, it gets the next decision number.

## What the player sees

A bear walks up to a tree, turns its back to it, rises onto its hind legs and leans on the trunk. It
wriggles up and down and side to side with its forelegs hanging and its head tipped back, drops to all
fours, and wanders off. About 11-20 seconds at normal speed, most often May to July.

## What exists, and what is missing

- Walking to a spot, turning with planted steps and keeping out of trunks are shared (0023, 0025).
  `treeTrunk` gives each trunk's drawn position and radius.
- Acorn burying (`sim/acorn-caching.js`) is the pattern for an errand: walk, stop, act, leave.
- Missing: a state for it, and any upright pose. The bear can only walk, bend, lie and swim.
- The sculpted bear moves in the shader (`bear-gait.js`, 0077), with no animation clips in the game.

Measured on the map (seed 1987 start, and the restored fixture): the bear is 0.50 tiles long. All 13 thick
trees at the start and all 1,754 on the restored farm have a clear spot to back onto (radius 0.045 or
more, growth 0.6 or more). Finding a tree is not a problem. Low branches may be: 1,520 of the 1,754 are firs.

## Design

**1. Behaviour: `js/sim/tree-rub.js` (new).** Owns choosing, lining up and timing.

- `rubChoose(wl, a, def)`, called from `chooseTarget` after foraging and territory, before greeting. So
  danger, cubs, salmon, food, water and hunting all come first.
- Trait `backRub: true` on the PNW bear's definition, never a name check. Adults only.
- Odds: about one rub a month in May-July, one every two months otherwise, none in the denning months.
- Tree: within 8 tiles, thick enough, on dry ground, not in a wire guard, not burning, with a clear standing
  spot. Among those, a fixed per-tile score picks the winner, so a bear returns to the same tree (real
  bears keep rub trees) with nothing to save. Broadleaf trunks score higher: they are bare lower down.
- Phases in `a.rub`: `go` (an ordinary walk) → `turn` (back to the trunk) → `up` → `rub` → `down`.
  From `turn` on, the state is a new `rub`, listed in `ANIMAL_STATES` and `standsStill`.

**2. Where it stands.** On all fours with its rump just short of the trunk, facing away. It then rises over
its hind feet, so its back meets the bark. The body on the ground never enters the trunk, and the
collision code needs no exception. The stand-off comes from the sculpt's measured back.

**3. Pose: `bear-rub.js`, applied after the walk.** The trunk of the body turns up about the hips, the hind
legs straighten over planted paws, the forelegs hang, the head tips back.

- The amount (0 to 1) travels in the existing fly slot, in a new band below the lying ones (`lie-pose.js`). The
  wriggle uses the leg clock, which is idle while it stands. No new vertex attribute.
- At 0 the pose does nothing, so the approved walk stays exactly as it is. `rolling-walk.js`, shared
  with the coyote and cats, is not touched.
- `actors-ground.js` eases the rise and drop and raises the body centre the camera and picking use.

**4. Words and camera.** Status line "Rubbing its back on a tree". Watch mode scores it 5, above play (4)
and below sparring (6).

## Alternatives not taken

- **A baked Blender clip,** as the cougar has: more control of the skin, but the bear would need a bone
  rig in the game and a second animation path. It is the fallback if the hips crease badly.
- **A general "use a tree" system** for elk, deer and cats: only the bear needs it now. Tree choice and
  lining up are separate functions, so a second animal can reuse them.
- **Marks on the bark or effects on the tree:** left out. The rub changes no plant, food or population.

## What must stay true

- No ecology effect: no change to food, trees, breeding or carrying capacity.
- Position moves only through the shared steering, facing only through `a.heading`.
- Animals without the trait draw no random numbers for this.

## Edge cases

| Case | What happens |
| --- | --- |
| Fire, a scare or a person | Drops to all fours in under half a second, then runs |
| Tree cut, burnt or guarded mid-rub | Ends the rub, back to idle |
| Another animal on the spot, or blocked | Gives up after a time limit, waits before trying again |
| Saved mid-rub | Loads as idle: `a.rub` is not saved, and `rub` without it goes to idle |
| Steep ground | Spot refused if front and hind paws differ too much in height |
| Den season starts | Rub ends before denning |

## Cost

At most two resident adult bears. No new triangles, draw calls, textures or downloads. The tree search runs only when a
bear decides to rub (up to 289 tiles). The shader change is in the bear's own program.

## Done means

New `tools/tree-rub-check.mjs`, seeded, through the real frame loop:

1. A bear with a suitable tree completes a rub. Over 10 seeded years, adults average 4-10 a year, none while denning.
2. The drawn back is within 0.02 tiles of the bark through the rub, and no more than 0.02 inside it.
3. Hind paws slide under 0.02 tiles from rising to dropping.
4. No height or facing jump at the start, end or an interruption.
5. Each edge case above.

Also: the bear's walk is unchanged (`ground-stride-browser-check`, `leg-length-browser-check`),
`motion-sweep-check` before and after, `animal-state-check`, `animal-shader-check`, `animal-life-check`,
`ground-obstacles-check`, `species-name-count`, `perf-guard-check`, and calibrated balance medians on
the PNW map within their usual ranges.

## Order of work

1. **Pose only.** Film the rise, rub and drop beside a trunk, side and three-quarter, close and at play zoom. Cole approves the look.
2. **Behaviour.** Tree choice, lining up, state, interruptions, status line, Watch, and the check.
3. **Verify and record.** Full checks, decision record, commit.

## Uncertain

- **The hips are the main risk.** The sculpt was made on all fours and this bends it about 80 degrees. If two
  fixes to the same crease fail, stop and use the Blender clip.
- **Fir branches** may cover the bear's head. Step 1 films a fir and a maple; if the fir looks wrong, skip
  firs where a broadleaf is in reach.
- The rub rate is a guess at what feels special rather than routine. It is one number.

## Step 1 as built

- `js/render3d/animals/bear-rub.js`: `rearSlot(up)` for the fly slot, `RUB_BACK` for the stand-off (trunk radius
  plus this share of the drawn length, from the middle of the body), and the shader pose.
- Watch it at `/tools/bear-studio/rub.html` on the dev server. Stills: `tools/bear-rub-shots.mjs`.
- `tools/bear-rub-browser-check.mjs`, all three skins: back within 0.006 tiles of the bark, head and ears at most
  0.017 past the trunk's base radius (the trunk is thinner that high), hind paws move 0.001.
- The hips did not crease, so no Blender clip. The chest did cave in (Cole, 2026-12-28): the hold on the breast faded
  into the forelegs too quickly, which stretched the skin into folds with a groove down the breastbone. The hold now
  fades out slowly (`arm *=`) and the breastbone is drawn out to a rounded breast (`deep`).
- The arms hang at its sides (Cole, 2026-12-28), as in photos of black bears rubbing: upper arms down along the ribs,
  elbows a little bent, paws limp by the belly, never reaching forward. `v.z +=` keeps them clear of the ribs.
- Judge the shape with the page's Chest views, and `&flat=1` for the surface without its shading: on a black coat the
  usual views hide it. Dark patches on the belly are normals facing inward where the skin folds by the armpit; they
  take the trunk's own facing (`rubMap` with `limbs` 0).
- Fir branches clear the head of a grown fir, so firs need no lower score.
- Step 2 still has to raise the drawn centre (camera, picking) and check the contact on sloping ground.

## Step 2 as built

- `js/sim/tree-rub.js` (trait `backRub`): `rubChoose` in `chooseTarget` just before `forageChoose`, since it is only
  due now and then; `rubArrive` with the other arrive hooks; the state `rub` with `a.rub.phase` go, turn, rub, down.
  Rising is drawing only (`rubPose` in `actors-ground.js`), so there is no `up` phase.
- Rarer and shorter than designed: a month is only 10 days, so one rub a month at 8-14 days each would have been
  most of a bear's summer. It waits about 18 days between rubs in May-July and 45 otherwise, and stands 5-8 days
  (7-11 s at normal speed). Measured: about two a grown bear a year, a fifth of its time counting the walk there.
- Standing, it gives up the slope's pitch and rests on its hind paws. Slopes over 0.22 rad along its body are refused.
- A fire, scare or alarm brings it down four times faster (0.43 s) and it can't turn or run until it is nearly down.
- `st.h` and `st.center` rise with it, for the name label, camera and picking.
- `tools/tree-rub-check.mjs` (6 s): how often and when, the stance as drawn, interruptions, a save made mid rub.
- Balance, `calibrate pnw 15 8` before and after: score 76 and 75, nothing newly out of range.
- The rules to keep are in [decision 0082](../../decisions/0082-bear-back-rub.md). A second trunk close in front can brush its arm.
