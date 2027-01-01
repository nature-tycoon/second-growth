# 0087 Otters slide down the bank into the water

## Rules

- **The trait is `bankSlide`** (`js/data/animal-kinds.js`). Only the PNW river otter has it. The pose is fitted to its sculpt (`js/render3d/animals/otter-slide.js`), so another otter needs that model first. Animals without the trait draw no random numbers for it: keep it so.
- **`js/sim/otter-slide.js` owns it.** The errand is `a.slide` (go, turn, run, down); the next go, its own or a friend's, waits in `a.slideNext`. Neither is saved. Every step goes through `stepToward`.
- **It meets the water where the water is drawn**, not where the simulation has it: up to a tile of bare wet mud lies between. Use `drawnDepth` (`js/sim/drawn-water.js`). It reads the river's line (0075) and the creek's ribbon (0055), so a change to either follows by itself (the sheet's level: 0091). A lip steeper than `SHEER` is refused: the belly can't bend round it. `refreshDrawnWater` costs a few milliseconds when the water's tiles have changed: call it where a bank is chosen, never every step.
- Stones on the bank come from `js/render3d/bank-stones.js`, shared by `riverbanks.js` and the slide, so it goes clear of the ones really drawn. No Three.js in that file.
- `EVERY` is 90 days: a day is about 1.4 s, so a short sight takes a real share of an otter's time. Keep it under 4% sliding.
- The body is fitted to one curve, the drawn ground (`groundAt`, not `heightAt`) or a little under the water. Don't split bank and water into two cases: that is where a jump would come from.
- The fly slot carries the pose in a band at `-SLIDE` (6200), clear of 0082's and 0084's. A point's share depends only on where it rests, smoothly.
- `calm` in `water-shake.js` waits while a slide is on or another is coming, so it shakes once, after the last.
- Look at it on `tools/otter-slide.html`. `tools/otter-slide-game-shots.mjs` photographs it in the game and compares `drawnDepth` with the drawn sheet; `tools/otter-slide-shots.mjs` measures the skin.
- **Checks:** `otter-slide-check`, `water-shake-check`, `animal-shader-check`, `riverbank-check`, `river-edge-check`, `creek-ribbon-check`, `motion-sweep-check`.

## History

2026-12-31. Follows the bear's back rub, the beaver's slap, the shake and the antlers (0082 to 0085). Design, bank measurements and what was left out: [the design](../ideas/2026-12-30-otter-slide/design.md).

PNW banks are gentle, about 14° and one otter's length from lip to water, so the slide is a short run, the flop, the slope and a glide out. No land was reshaped.

Over a year on four restored farms: 1.6 slides per otter, 3.3% of its time (7.1% with the walks), every one ending in the water. `calibrate pnw 15 3` with and without the trait: score 76 both times, herbivores 80 kg/ha both times.

First tries: the simulated waterline left it lying on mud short of the river with no splash; every 40 days took 7% of its time; hind paws tore until the leg mask was tightened; a second otter waited for ever behind one floating at the end of the line.

Still open: the skin stretches about 1.4 times at the folded elbow, hidden under the body. (The simulation's drawn waterline was brought to the drawn sheet in 0091.) Atlanta's river otter should get the trait with the PNW sculpt.
