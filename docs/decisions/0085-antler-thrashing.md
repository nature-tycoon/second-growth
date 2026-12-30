# 0085 Rutting stags thrash saplings and shrubs with their antlers

## Rules

- **The trait is `antlerThrash`** (`js/data/animal-kinds.js`), on the PNW elk and black-tailed deer. Animals without it draw no random numbers for it, and `rubSapling` harms saplings for them exactly as before.
- **Harm only comes from the daily roll** (`herbivory.js` `rubSapling`, 0033), whose draws are unchanged. For a stag with the trait it sets `a.fray` instead, and `fraySapling` runs when his antlers have been on that sapling a day. If he can't get there within 8 days nothing is harmed, so damage is never above the old rule. Every other thrash harms nothing.
- `js/sim/antler-thrash.js` owns the errand: `a.thrash.phase` goes `go`, `turn`, `rake`, `up`, and from `turn` on the state is `thrash`. Neither field is saved. Whatever sends him elsewhere clears it (choosing a target, `bolt`, dormancy, leaving).
- Young trees come first (slim ones preferred), then a tall unarmed shrub (`rubStem` in the plant data). In most farms' first years nearly all are shrubs.
- He stands `THRASH_REACH` of his length from the stem, which leaves his body clear: wood and steering need no exception. **Change the pose (`rakeAt`, `rakeTurns`) and `THRASH_REACH` and `THRASH_UP` must be fitted again**; the check fails when the antlers leave the bark.
- **The pose is head and neck only**, in the head slot at or below -4 (`rakeSlot`; the bugle has -2 to -3). `rakePoint` is the shader's turns in JavaScript: keep the two the same. `thrashPose` must run after `reachPose`, which sets the slot. `animals/antler-thrash.js` must not import three.js, since the simulation reads it.
- **The buck's neck runs straight on from his back, head tucked** (Cole, 2026-12-29). Neither the sparring nod nor his grazing fold does that.
- **Shaking a plant** (`plant-shake.js`): `shakePlant` each frame, `settleShaken` after the animals. It is a uniform on every plant material; never write an instance or rebuild a region for it. Two plants at most at once.
- How often is `EVERY` and how long is `TIME`, in days: check the share of the rut it takes.
- **Checks:** `antler-thrash-check`, `antler-thrash-browser-check`, `herbivore-pressure-check`, `motion-sweep-check`, `perf-guard-check`; `calibrate pnw 15 8` if timing or harm changes. Look on `tools/elk-studio/thrash.html`; stills with `tools/antler-thrash-shots.mjs`.

## History

2026-12-29. Asked for alongside other animal behaviours. [The design](../ideas/2026-12-29-antler-thrash/design.md) has the alternatives and edge cases.

The rut already harmed saplings, unseen, but almost never landed on one: 3, 0 and 0 saplings in 12 to 15 years on three seeds. Tying every thrash to real harm would have meant one a decade, so most are for show.

Measured: 0.74 thrashes a stag each rut on restored land, 14% of his rut including the walks. Among thick young firs the roll picked 14 saplings and 5 were harmed, so damage there falls somewhat. `calibrate pnw 15 8` kept its score of 75; deer and elk weight read 79 kg/ha against 70, and the untouched code with other random seeds gave 75 and 79. The motion sweep and the performance guard did not move.

The buck first used the elk's nod (a hump at the shoulder, a kink behind the ears), then his grazing fold (an arch). Cole rejected both; the third has less swing and a tuck at the poll.

Other maps: red, fallow, white-tailed, sambar and roe stags all do this and should share the trait, but each needs its rack's stance measured, and the pose lives in the elk and blacktail shader. Start with the Sussex red deer.
