# 0084 Animals shake off water when they come ashore

## Rules

- **The trait is `shakesWater`** (`js/data/animal-kinds.js`): the height of the animal's belly in body lengths. An animal given it also needs a fit in `js/render3d/animals/water-shake.js`, measured from its sculpt. PNW bear, coyote, otter and raccoon have both.
- **`js/sim/water-shake.js` owns it.** Water over `DEEP` of the belly for `SOAK` days makes it wet (`a.soak`, `a.wetAt`); it shakes at the first dry, gentle, clear spot within `DRIP` days, at least `EVERY` days apart. It draws no random numbers: keep it so, and no other animal or map changes.
- **It is a pause, not an errand.** `a.path` is kept and it walks on. Only a calm walk or an idle animal starts one. `waterShake` runs before the state's own step and clears `a.shake` when anything has changed the state, so a scare needs no hook in `bolt`.
- An idle animal at the lip, its tail still in the water, steps up first (`a.shake.to`). Without this otters never shake.
- Its timings live in `js/data/water-shake.js`, since drawing code may not import the simulation (`render-boundaries-check`).
- `a.shake` is never saved. A save made mid shake loads as an animal walking or standing.
- **The twist** is one function for all four, after every other pose. A point's share depends only on where it rests, smoothly, and is nothing at the paws. Keep both or seams open and paws slide.
- The fly slot carries it below `-SHAKE_SLOT` (9000): progress, twists and strength. The bear's rise (`-REAR`, 8000) now ends at `-(REAR + 2)`; a new pose needs a band clear of both.
- The number of twists goes by the game's speed, or it blurs at Fast. It waits for the legs to stop.
- Look at it on `tools/water-shake.html` (`&flat=1` for the bare surface). `tools/water-shake-game-shots.mjs` photographs it in the game.
- **Checks:** `water-shake-check`, `water-shake-browser-check`, `animal-shader-check`, `tree-rub-check`, `motion-sweep-check`.

## History

2026-12-29. The second of the animal behaviours Cole asked for after the bear's back rub (0082). Design and what was left out: [the design](../ideas/2026-12-29-water-shake/design.md).

Measured over a year on two restored farms: an otter shakes about 3 times a year (3.5% of its time), a raccoon 2 (2.4%), a coyote under 1; none of the bears did in 6 bear-years. `calibrate pnw 15 3`: score 75 before, 76 after; herbivores 58 and 68 kg/ha, both over the reference, on three runs that diverge once any animal pauses.

First tries stretched the skin by up to 70%, at the neck where the twist grew too quickly and down the tails where it was let go by height. The neck now takes the twist up over a longer stretch and a tail turns whole. Worst now is 34%, at the raccoon's shoulder.

Still open: a bear hardly ever swims or wades deep, because routes keep land animals out of the water, so its shake is rare. A wet, darker coat would suit it but touches four coat shaders.
