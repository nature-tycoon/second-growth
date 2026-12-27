# 0076 Walk order: each hind foot, then the fore foot on its own side

## Rules

- **A walking mammal lands a hind foot, then the fore foot on the same side** (left hind, left fore, right hind, right fore). At a trot diagonal pairs land together. The shared walk's hind-leg timing lives in one place, `hindLag(gait)` in `js/render3d/animals/animal-material.js`. Anything that follows the hind beat (`felineWalk`'s pelvis sway and joint bends, `COYOTE_STEP`, `prowl.js`) calls it or uses the shared `lag`, never its own number.
- **The fore foot lands 0.18 of a cycle after the hind.** From 0.2 up, the hind hoof of a long-legged grazer (gazelle, impala, giraffe, roe deer) swings into the fore hoof that is still lifting out of its way.
- The lead holds at every walking pace (gait up to 1) and eases to the trot's half cycle by gait 1.3.
- `COYOTE_STEP` blends landing times into its gallop. If the walk's timing changes, take the short way round the cycle again for each leg.
- Animals with a movement of their own set their own timing: elk and black-tailed deer, bear (`bear-gait.js`), river otter, rabbit, vole, frogs, newt, turtle, sprawling reptiles.
- **Checks:** `node tools/footfall-order-browser-check.mjs --print` reads the landings of every planted walker from the real shader (order, lead, trot, smooth change of pace, clearance between the feet on one side). `ground-stride-browser-check` covers slip. Both read soles through `tools/read-feet.mjs`.

## History

Approved by Cole, 2026-12-26, from the before/after film of all 58 species.

2026-12-26. Fixing the black bear's stiff walk showed that the shared walk had the order backwards: a hind foot was followed by the fore foot diagonally opposite. Measured on all 58 species that use it: left hind, right fore, right hind, left fore, the same-side fore foot landing 0.67 of a cycle after the hind at a walk and 0.72 at a creep. After: 0.18 for all 58, and a trot at gait 1.35 as before. The coyote's full gallop is unchanged.

A lead of 0.23 was tried first. Clearance between the feet on one side, in body lengths, for the gazelle: 0.05 before the change, -0.10 at 0.23, about 0.01 at 0.18.

Cost: the legs have further to shift between walk and trot (0.32 of a cycle, was 0.16 from a normal walk). In a sudden walk-to-run change the largest single-frame paw step rises 27 to 47% for the shared animals (gazelle 0.26 to 0.37 of a body length); the 95th percentile rises 3 to 5%. The coyote's is unchanged.

Still on the old rigid leg swing, with no planted feet and no walk order: sun bear, both tapirs, capybara, hippo, armadillo, pangolin and the older small animals. Their paws slide during the backward stroke by this share of the ground covered: sun bear 36%, Sumatran tapir 82%, Amazon tapir 71%, hippo 46%. Giving them `mo.stride` by the shared formula, tried without keeping it, took the sun bear, tapirs and hippo to 7%, but the capybara (30%), armadillo (52%) and pangolin (33%) need more than that.
