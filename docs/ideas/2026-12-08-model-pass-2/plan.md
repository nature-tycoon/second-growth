# Idea batch 2026-12-08: model pass 2

Follows `docs/ideas/2026-12-08-model-pass/` and builds on its unmerged work (warthog, rhino, raccoon), so it runs on the same branch `claude/ideas-model-pass`, one session at a time.

## Cole's ideas, sorted

| Idea | Change | Nature / route note |
|---|---|---|
| Rump protrudes past the hind legs, fix consistently | Shared quadruped builder: buttocks end over the back of the hind leg in side view | Real: point of buttock sits roughly over the hock line; the thigh muscle fills down behind the stifle, not a shelf sticking out. Fix the body end, not the leg placement, so feet and gait don't move |
| Rhino head too short for its body | Taller, deeper, bigger head (or a slightly smaller body) | Real black rhino head is long and deep, about a third of body length with the horn; fix the head first |
| Warthog muzzle should slope down | Long concave face sloping down to a downward-angled disc snout | Correct: warthogs carry the face angled down toward the ground, not straight out like a pig |
| Badger from raccoon improvements | Sussex badger onto the raccoon's `headLoft` face | Real European badger: white face with two black stripes through the eyes, small white-tipped ears, grey body, black legs and belly |
| (from open.md, Cole: restore) Spotted cats' body spots | Bring back leopard, cheetah, leopard cat, bobcat body markings | One-line fix noted in s3 |
| Roach and sea trout colours, all fish | Correct colours for every fish | Roach: silver flanks, blue-green back, red fins and red eye. Sea trout: silver with scattered black x-shaped spots, darker back. Check every fish against photos |
| Many birds identical except colour | Differentiate by shape: size, bill, head crest, neck, leg length, tail length and shape, wing shape, posture | Real birds differ most in silhouette; shape cost is per species geometry, little frame cost |
| Many Sussex plants look identical | Differentiate by form: height, crown shape, leaf density and size, branching, flower placement, colour | Only if it doesn't hurt performance: no new materials, perf-guard within 10%, play-profile before/after |

## Assumptions

- Cole hasn't named any reverts from the first review page, so all first-batch changes stay.
- Same rules as batch 1: no new shader/material; far models cost no more; close-up at most ~10% more triangles; perf-guard passes. Before/after images in `shots/s<N>/`, gathered in the review page.
- Birds: shape and posture only, no new behaviour.

## Sessions

| # | Session | Model | Size | Status |
|---|---|---|---|---|
| 1 | Rump ends over the hind legs, all quadrupeds | Opus | M | [ ] |
| 2 | Rhino head, warthog muzzle, badger, spotted cats' spots | Opus | M | [ ] |
| 3 | Fish colours, all fish | Sonnet | S | [ ] |
| 4 | Birds differentiated by shape | Opus | L | [ ] |
| 5 | Sussex plants differentiated (performance-checked) | Opus | L | [ ] |
