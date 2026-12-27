# 0069 Animal model reviews: what went wrong and the guards

## Rules

- **Describe the look, never a number to hit.** A brief says what the real animal looks like ("rump ends over the hind legs, thighs full"), not a measure ("rump 0.03 L behind the hock"). A measure is a check that must agree with the look; if meeting it makes the animal look worse, the measure is wrong.
- **Fix the whole animal, not the one setting that matches Cole's words.** "Too short" doesn't mean "lengthen it". Ask what the real animal's proportion is, and check that the fix doesn't make the opposite fault (thin thighs then stubby bodies; a short neck then a stalk).
- **A change to a shared builder shows every animal it reaches.** `quadruped()`, `rumpEnd`, `pillarLeg` and `headLoft` each draw dozens of species. Take before and after pictures (side, 3/4 rear, 3/4 front) of all of them, not just the ones named.
- **Three versions in every review picture:** the look before the pass started, the last approved one and the new one. The new one must beat both on every view.
- **For something Cole has flagged twice, stop after the first change and show him** a side view and a 3/4 view before going on (the cattle neck went right first time this way, after three failed passes).
- **Open questions that change the look go to Cole as questions,** never as "accepted unless you object".
- **Checks:** `tools/animal-body-check.mjs` pins every walking quadruped's body length, rump overhang past the hock, thigh width and brisket against `tools/animal-body-baseline.json`. Pillar-legged animals and bears must also never widen on the way down the leg. `tools/cattle-neck-check.mjs` pins the cattle neck. After a change Cole has approved, run `animal-body-check --update` and commit the baseline with it. Never update it to make a failing change pass before Cole has seen the pictures.
- **Colour each animal as itself, never a shared brown:** its real fur colour, unlike its neighbours on the map, with its best-known markings pushed and soft shading (Cole, 2026-12-22). Directions and the baking tool: "Colour the coat" in the workflow, step 4.
- Use the [wildlife workflow](../wildlife-workflow.md) for all rebuilds. Step 4 covers anatomy and face review.

## History

Model passes 1–3 (2026-12-08 to 12-10, `docs/ideas/2026-12-08-model-pass*`, `2026-12-09-model-pass-3`) ran about 30 sessions on their own, each judging its own pictures. Cole's reviews found these mistakes, most made more than once:

1. **A rule turned into a number.** Cole asked that no butt protrude past the hind legs. The brief made it "rump 0.03 L behind the hock" for every animal. Sessions met it by shaving thighs and shortening bodies, and the cougar, canids, deer and wildebeest went stubby. It took two more rounds to undo (s1, s6).
2. **Overshoot into the opposite fault.** Thin thighs were fixed and the bodies went stubby. The neck went from "shoved into the chest" (s5) to a long stalk with the head on its tip (s8), because each pass moved the one setting matching the latest words.
3. **Photos fitted from one side.** One side photo fixes only the outline, so width and muscle were slimmed (pinched cat rumps, lost canid chests, long snouts).
4. **Shared changes broke animals nobody pictured.** Batch 2's rump change reached about 40 species, and the deer and wildebeest regressed without being shown.
5. **Legs made worse while "fixing" them.** `pillarLeg` first bulged mid-leg (chunky elephants), then the rhino's legs swept back. Bears kept tube legs through two passes.
6. **Proposed checks never built.** Sessions suggested rump, thigh, chest and leg-taper checks four times; only the neck check existed before this record.
7. **Buried questions.** Real faults sat in "accepted unless you object" lists.

`animal-body-check` was tested against the old commits. It fails on the stubby bodies before s6 (deer and coyote length, overhang, brisket), on s3's mid-leg bulge (elephant and rhino hind legs) and on the pre-batch-2 thighs, and passes on the approved state (b92c4c55).
