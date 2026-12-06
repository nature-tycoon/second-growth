# weald-next: open questions and new ideas

All five sessions landed on `claude/ideas-weald-fixes` (64a31c4, 07b5f28, f3df2b3, 4ca6d38, 08db63d); nothing pushed. Session 3 changed no sim code: turtle doves (yr 4.2), nightingales (yr 8.1) and purple emperors (yr 6.3) already land on time. Review live on port 8373.

## Judge by eye (Cole)

- Exmoor head (s5): `shots/pony-close-headside-after.jpg`, `pony-close-head-after.jpg`; jaw depth, stubbier muzzle, neck join. The plains zebra got the same head (recommended: keep).
- Antlers (s4): velvet in summer, cast in spring; fallow and roe winter coats.
- Brush message (s1): one look at phone size (812×375).

## Decisions

### Meadow and hay
- Scripted Weald plan cuts its meadows each July? Recommended: yes (the bird tuning is settled now).
- Spring cut kills Himalayan balsam at $4/tile vs $8 for Pull invasives. Recommended: keep (real practice), say so in the tool text.
- Rattle strength: grass loses ~10% in four years (real: up to half in 2–3). Recommended: keep modest; raise the gap rate if meadows should look more flowery.
- Hide Cut hay on Amazon and Sumatra (no hay meadows). Recommended: yes.

### Animals
- Grazing heads never reach the ground for any hoofed animal (neck pivot too high). Recommended: its own session, shared motion work.
- Roe cast in December, not Oct–Nov, because every deer shares a Sep–Nov rut; real roe rut in July–August. Recommended: later, give roe their own summer rut.
- Whitetail/mule spar fit 0.8 → 0.9 so racks touch. Recommended: yes, small.
- Velvet deer killed lie with hard antlers. Recommended: leave.

### Shipping
- Release check's day-20 animal pictures now show velvet: refresh references on main after merging (`release-browser-check --update-visuals`). Recommended: yes.
- perf-guard baseline shows Serengeti plant regions down >10% (583 → 502), not from this batch. Recommended: check whose it is, then `--update`.

### Small, recommended no
- Message when the seed roll alone left a tiny stroke empty: no (would nag).
- Name the removal tool in the "already planted" message: no (differs by map).
- Nightingale goal can reach year 11 on a slow seed: leave (realistic spread).

## New ideas (nature-checked, all real)

- Grazing reach fix (above) is the biggest visible win.
- Aftermath grazing: herds prefer freshly cut meadow in late summer.
- Green-hay strewing: spread cut hay from a rich meadow onto a bare field as seed.
- Hay sales from a July cut, small income.
- Hay windrows or bales drawn on a cut field for a few days; rattle-pod sound in July as a cue.
- "First singing nightingale" notice at arrival, before the goal.
- Weald arrival medians into `calibrate.mjs`; `weald` into `animal-eyes-check.mjs`.
- Red deer winter coat and rut mane (one data entry); stags fray saplings when shedding velvet in late August.
- Pony body pass (looks tall for its length); softer neck-to-chest join for every animal on that builder.
- A tint under the brush on already-planted tiles.

## Session 6: grazing reach (07ef28f, plus 690e3fe fixing a session-4 bug that dropped rabbit/rodent/peccary/agouti traits)

- Judge `shots/s6/*-crop-side-after.jpg`, bison and wildebeest first (heads close in front of the forelegs).
- Short necks stretch to reach (gazelle, bison ~45%, roe 42%, buffalo 40%, fallow 28%, pony 22%). Recommended: leave; lengthen a neck by model pass only if a stretch reads wrong.
- Throat crease on deer when the head turns back. Recommended: accept; small `SPLIT` tweak if it bothers you.
- Cats, dogs, bears drinking still don't reach water. Recommended: later session, a crouch to drink.
- Intro film probe copies the old nod. Recommended: update at the next re-staging only.
