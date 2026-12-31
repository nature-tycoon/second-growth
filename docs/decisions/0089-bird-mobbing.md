# 0089 Crows and jays mob hawks and owls

## Rules

- **The trait is `mobs`** (`js/data/animal-kinds.js`): the keys of the raptors a bird mobs. `mobsOnWing`: it also trails one in the air. PNW crow (hawk, owl, eagle; on the wing) and Steller's jay (hawk, owl). A map without the trait runs nothing and draws no random numbers.
- **`js/sim/mobbing.js` owns it.** The mob is a record in `wl.mobs`; each bird is in the state `mob` with `a.mob`. The raptor keeps its own state, so its hunger and hunting go on. Neither record is saved. The cooldown `mobAfter`, on both sides, is.
- **It never stops a hunt.** A raptor hunting, fishing, carrying, eating, nesting or leaving is not a target, and starting any of those ends the mob. A famished one (`FAMISHED`) is never picked.
- `LEFT_ALONE` (25 days) caps how often one raptor is mobbed. Before shortening it or lengthening `SIT`, run `bird-mobbing-check` (time shares) and compare raptor meals over 8 seeds.
- **Both sides sit on the tops** of trees and snags: `a.treetop`, the tile, read by `perchShare` and `treetopPoint` in `js/render3d/mobbing-flight.js`. Anywhere else birds still perch part way up the crown.
- **All their flight is `flightStep`** (0012, 0026). One bird dives at a time, on a line to one side of the raptor and clear of the perched birds. The dip's shape is `diveDepth` in `js/data/mobbing.js`, shared with the drawing, and its lowest point is fixed as the dive begins.
- **Jays:** two or more mob, one alone still flees. A mobbing bird ignores only the raptors it mobs (`braves` in `bird-behavior.js`); anything else that scares it takes it out of the mob.
- Calls are excerpts of the crow and jay recordings the game already had (`js/audio/mob-calls.js`).
- Watch it on `tools/mobbing-review/index.html`; `tools/mobbing-shots.mjs` photographs it at a steady 30 frames a second. A browser tab that isn't in front draws about one frame a second, and the birds then seem to hover over their perches.
- **Checks:** `bird-mobbing-check`, `bird-behavior-check`, `bird-flight-check`, `bird-landing-check`, `raptor-swoop-check`, `motion-sweep-check`.

## History

2026-12-31. Design and edge cases: [design note](../ideas/2026-12-30-bird-mobbing/design.md).

The bald eagle counts, for crows only: crows harrying eagles are an everyday sight in the Northwest. Jays keep to the hawk and the owl, which hunt in their woods.

What changed from the first design:

- A hungry raptor was going to be let go at once. Hawks here are hungry most of the time, so mobs almost never settled. A hungry one now sits for 5 to 7 days instead of 8 to 11.
- Birds perched half way down crowns, where nothing could be seen and dives passed two tiles overhead. Hence the treetops.
- Crows shut their wings between beats like finches. They now row steadily (`flightStyle: 'steady'`), wherever they fly.

Measured, before and after:

- `bird-mobbing-check`, 8 farm-years: 11 mobs round a perch and 7 that only trailed; 2.9% of the mobbers' time and 6.3% of the raptors', the longest 19.2 days. In 36 staged dives the nearest pass was 0.51 tiles, no two birds were nearer than 0.40, and the sharpest turn was 0.23 radians a frame.
- `calibrate pnw 15 8`: score 75 to 76, with the same three flags. Medians: hawk 2 to 2, owl 1 to 1.5, crow 11 to 11, jay 4.5 to 5, vole 32 to 32.
- Raptor meals per 30 days over 8 seeds: 0.83 to 0.91. Seeds range from 0 to 1.3, so this shows no large loss and nothing finer.
- 16 paired seeds of `balance-sim restore 15` (8 of them the ones above), means at year 15: hawk 2.1 to 1.9, owl 1.5 to 1.6, jay 4.3 to 4.4, vole 30.4 to 29.3, crow 12.5 to 11.1, red-legged frog 11.6 to 7.8.

Still open: the crow's drop of about one bird is borderline (p 0.04, one species of 36 tested, so chance could do it). The frog's (p 0.11) is within its spread of 0 to 22 between seeds. If either shows up again, look first at `LEFT_ALONE` and `REST`.

Later maps, each needing its own raptor keys, a call and a balance run: blue jay (Atlanta), Eurasian jay and raven (Sussex), white-throated magpie-jay (Chinandega).
