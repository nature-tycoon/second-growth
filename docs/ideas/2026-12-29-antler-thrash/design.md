# Antler thrashing (PNW elk bulls and black-tailed bucks), 2026-12-29

In the rut a bull elk or a buck in hard antler walks to a sapling or a tall shrub, lowers his head, rakes and twists his antlers against the stem while the plant shakes, then lifts his head and moves on.

## What was already there

The damage exists: `rubSapling` (`js/sim/herbivory.js`, decision 0033). Each day of the rut every antlered male has a 15% chance to pick one of the nine tiles at his feet; a sapling there (growth 0.08 to 0.5, conifers twice as often) loses 0.07 of growth, and a tiny one dies. Nothing is drawn, and the stag needn't even be facing it.

It almost never lands: 3, 0 and 0 saplings on the whole farm in 12 to 15 years (restored Hollis, seeds 7, 11 and 23, with 1,950 to 5,100 stag-days of rut). A thrash drawn only when damage lands would never be seen. A young tree is within 8 tiles on 34-48% of stag-days, a young tree or some shrub on 82-100%.

## Design

- **Trait** `antlerThrash` (`js/data/animal-kinds.js`), set on the PNW elk and deer only. Needs the pose, which is fitted to their two skinned models.
- **When:** only in the rut (September to November), adult male, antlers hard (`hardAntlers`), not thirsty, alarmed, sparring or leaving. His first falls at a random time in the rut, then about every 13 days if nothing comes first: measured 0.7 a bull each autumn, 14% of his rut with the walks, 3 to 5 seconds at normal speed. A month is ten days, so more would eat his rut.
- **Which plant:** the nearest young tree, slim ones first (the same 0.08 to 0.5 growth) within 5 tiles that he can stand square to, else a tall, unarmed shrub (plant flag `rubStem`: willow, elderberry, oceanspray, vine maple, dogwood), grown enough to reach his antlers. Never one in a wire guard, on fire or in water.
- **Damage follows the thrash.** For an animal with the trait, the daily roll is unchanged but doesn't bite: a hit sends him to that sapling, and the 0.07 comes off when his antlers have been at it a moment. Called off on the way: no damage. Every other thrash is harmless. So the sapling damaged is always the one thrashed, and total damage can only fall. Animals without the trait keep the old rule, with the same random draws.
- **Where he stands:** `THRASH_REACH` of his length from the stem, facing it, so the stem meets the rack in front of his forehead. His body and the rack's disc stay clear of the trunk there, so steering and wood need no exception (as with the bear).
- **State** `thrash`, errand `a.thrash { phase, i, shrub, x, y, h, t }`: `go` (an ordinary walk), `turn` (last step in, square up), `rake`. Head up again is drawing only, but he waits for it before walking.
- **Pose** (`js/render3d/animals/antler-thrash.js`): a swing of the neck and a tuck of the head (elk: the sparring nod alone; buck: less swing and a tuck, so his neck runs straight on from his back, as Cole asked on seeing the first version), the head's existing swing about the neck (`st.lead`), and a new twist of the skull about the face. It uses a head-slot band of its own below the bugle's. Legs are untouched, so hooves can't slide.
- **The plant** (`js/render3d/plant-shake.js`): the plant materials bend whatever stands at one given point, by a uniform. The bend is worked out from where the rack carries the stem, and springs back when he lets go. No instance, buffer or plant region changes. At most two plants shake at once, nearest the camera first. Its shadow stays still, as it does in the wind.

Not shared with the bear: `tree-rub.js` picks thick trees by lasting appeal and backs up to them. The errand has the same shape, but a common framework for two users would be longer than either.

## Edge cases

| Case | What happens |
|---|---|
| Velvet, cast antlers, cows, calves | Never starts. The calendar leaves every male hard all through the rut (0063), and it is checked anyway |
| No plant near, or no clear, level place to stand | Tries again in 3 days |
| Plant dies, is cut, burns or gets a guard mid-thrash | He stops and lifts his head |
| Predator, fire | `bolt` drops the errand and he runs; the head comes up as he goes |
| A rival calls him out on the way | The fight wins, the errand is dropped. In the thrash itself he can't be invited |
| Steep ground | Refused over about 10 degrees along his body |
| Rut ends mid-thrash | He finishes it (seconds) |
| Save and load | The errand isn't saved; he loads idle, the timer is kept |
| Many stags at one sapling | One at a time |
| Fast speeds | Timed in game days like everything else; the raking is capped so it never blurs |

## Cost

Simulation: one comparison per decision outside the rut; in it, a search of at most 121 tiles every 3 days a stag. Drawing: no draw calls, triangles or rebuilt regions; one test of a uniform per plant vertex, off when nothing is thrashed.

## Other maps

Red, fallow, white-tailed and sambar stags do this too, and roe bucks. The behaviour would carry over with the trait, but the twist lives in the elk and black-tail's own skin code, and each rack needs its stance measured. So: PNW now, the others when Cole likes it, starting with red deer in Sussex. Until then they keep the unseen damage.

## Done means

1. `tools/antler-thrash-check.mjs`, seeded: only stags with the trait, in the rut, in hard antler; 0.5 to 2.5 a stag each rut and under 25% of his rut; every trip ends; the damaged sapling is always the one thrashed; never more damage than the old rule would do; other animals draw no new random numbers.
2. Through the frame loop: antlers meet the stem (within 0.03 tile) and don't pass through it or the ground; hooves move under 0.005 tile; no jump in the pose; only the thrashed plant moves, and no plant region is rebuilt.
3. Interruptions and save/load as in the table.
4. `motion-sweep-check` and `calibrate pnw 15 8` no worse than before; `perf-guard-check` unchanged.
5. Both animals looked at close up from several sides and at play zoom, and a page Cole can open.
