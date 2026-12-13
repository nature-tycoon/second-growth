# S6a · Floating wetland heads

Read [the plan](../plan.md), the S1 reference and S4 result (S6 is deferred). Use codex/cinematic. This assignment was added during S1 when the eye-level camera showed brown heads hanging mid-air behind the elk.

## Purpose

At the restored pond, individual heads should visibly grow at the ends of stems and sway with the stalk instead of hovering separately from it. The stock tuft in `geometry/groundcover.js` is leaves alone. `flora.js` places unrelated `dots` at an offset and a different scale on some seasonal tufts. The Sussex yellow flag iris shares that look type and should keep its own colour and flower-like shape. Do not hard-code a species name or give a yellow iris a sausage-shaped seed head.

## Approach

Use a joined stem and head under one transform at the tuft's exact root, aligned in growth, season, cut, inclination, fade and wind. Prefer reusing existing plant batches. Preserve ordinary modes if any additional work is needed. Never add a whole-map pass or a forced rebuild per camera move. Avoid stale or doubled heads on quality switches. Use a small independent plant detail flag only if needed.

## Acceptance

Inspect the same low-angle day and dawn captures before/after, a crosswind, small and mature plants, cut and spring, a seasonal change, the Sussex marsh and a zoom transition. Include a geometry test that the stem reaches into the head, no hidden original spike, verify reset. Run vegetation, plant-replay, plant-view, perf-guard and close profile. Mark status and record s6a.md with evidence, limitations, questions and ideas. Commit locally without pushing.
