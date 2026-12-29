# 0082 The black bear rubs its back on a tree

## Rules

- **The trait is `backRub`** (`js/data/animal-kinds.js`). An animal given it also needs the standing pose, which is fitted to the bear's sculpt. Animals without it must draw no random numbers for this.
- **No ecology effect:** the rub changes no food, tree, birth or carrying capacity, only where the bear spends its time.
- `js/sim/tree-rub.js` owns the errand: `a.rub.phase` goes `go`, `turn`, `rub`, `down`, and from `turn` on the state is `rub`. `a.rub` is never saved. Anything that sends the bear elsewhere clears it (`chooseTarget`, `bolt`, `clearActivities`).
- On all fours it stops with its rump just short of the bark and rises over its hind paws, so wood and steering need no exception. The stand-off is the trunk's radius plus `RUB_BACK` of its length: change `RUB_BACK` with the pose, never alone.
- **Rising is drawing only** (`rubPose`, `actors-ground.js`): it waits until the bear is drawn square to the tree, and an upright bear can't turn. Startled, it comes down before it runs (`bolt` delays the flight). Standing, it gives up the slope's pitch and rests on its hind paws. `st.h` and `st.center` rise with it, for the label, camera and picking.
- How far up goes to the shader in the fly slot below `-REAR` (8000), clear of lying, dozing and crouching. New poses in that slot need a band of their own.
- **The pose** (`bear-rub.js`): arms hang at its sides, elbows a little bent, paws by the belly, never reaching forward. The chest stays full. A quick fade between the breast and the arms (`arm *=`) folds the skin into a hollow.
- Judge the shape on `tools/bear-studio/rub.html` with the Chest views, and `&flat=1` for the bare surface: a black coat hides faults.
- How often is `EVERY` and how long is `RUB`, in days. A month is only 10 days, so check the share of its time too.
- **Checks:** `tree-rub-check`, `bear-rub-browser-check`, `animal-shader-check`, `motion-sweep-check`; `calibrate pnw` if the timing changes.

## History

2026-12-28. Cole asked for more animal behaviours "like a bear scratching its back on a tree". Design, edge cases and alternatives: [the design](../ideas/2026-12-28-bear-rub/design.md).

A shader pose rather than a baked Blender clip: the bear has no bone rig in the game, and a clip would have needed a second animation path. The clip was the fallback if the hips creased; they didn't.

The design asked for 4-10 rubs a year of 8-14 days each. With 10-day months that would have been most of the summer, so it became about 18 days between rubs in May-July, 45 otherwise, none while denning, for 5-8 days. Measured over 19 grown bear-years: 1.8 a year, and 21% of its time counting the walk there. `calibrate pnw 15 8`: score 76 before, 75 after.

Same day, Cole: its "chest caves in in a weird way". Skin stretched between the arms and the breastbone left a groove with a ridge each side. The fade is now slow and the breastbone is drawn out to a rounded breast. Then: the arms should hang at its side, from photos. They reached forward before; now the shoulder turns back 1.35 radians (was 0.70). That made dark belly patches, normals facing inward where the skin folds by the armpit, which now take the trunk's facing.

The full suite was run at 40caef79. `optional-timelapse-browser-check` and `field-audio-browser-check` fail, and fail the same way at a16eb64e, before this work. Five others ran out of time on a loaded Mac and passed when run alone.

Still open: a second trunk close in front can brush its arm.
