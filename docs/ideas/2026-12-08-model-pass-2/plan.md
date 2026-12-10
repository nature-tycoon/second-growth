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

## Added from batch 1's open.md (Cole, 2026-12-08: "fix all the issues, not just what I flagged")

Every follow-up in `docs/ideas/2026-12-08-model-pass/open.md` is folded in below, grouped with similar animals (the badger now goes with the raccoon kin). Items there marked "keep as built" stay as built. Nature notes: warthogs carry the tail hanging at rest and raised as a flag only when running, and kneel on their front knees to graze; howlers roar mostly at dawn; anoles change between green and brown and display the dewlap in the breeding season; wild boar piglets and young tapirs are striped. The monitor tongue flick needs a change to an existing shader: build it only if it adds no new shader program and no measurable cost, else log it.

## Sessions

| # | Session | Builds | Model | Size | Status |
|---|---|---|---|---|---|
| 1 | Rump over hind legs | Buttocks end over the hind legs, all quadrupeds | Opus | M | [x] 08f1fa32, cf70df7d |
| 2 | Rhinos, elephant, hippo | Rhino head taller and deeper, head photo-fit; fix the failing rhino-toenail assertion in `animal-polish-check`; check elephant and hippo for the too-tall look | Opus | M | [x] 9d64fc00 |
| 3 | Pigs | Warthog muzzle slopes down; warthog tail hangs at rest, flags up at a run; warthog kneels to graze (drawing pose, muzzle-reach checks); Tamworth tail via `rumpTail`; collared peccary `crest`; striped boar piglets and young tapirs (juvenile coat look) | Opus | L | [x] 7d91feb9, 88e65790 |
| 4 | Cats | Spotted cats' body spots back (leopard, cheetah, leopard cat, bobcat); ocelot shape (narrow head, forward eyes, taller ears, slimmer legs), amber eyes, shorter tail; spotted cats' tails spots turning to rings (jaguar, ocelot) | Opus | M | [x] c8010ced |
| 5 | Canids and tails | Coyote and fox bodies onto the newer builder, photo-fitted; remaining tails onto `rumpTail` (small-mammal, canopy-mammal, tiger, elephant builders) | Opus | M | [x] a5b40b55 |
| 6 | Raccoon kin | Badger (white face, two black eye stripes, white-tipped ears, grey body, black legs), coati, opossum, palm civet onto the raccoon's `headLoft` face; pangolin with the armadillo's one-sculpt shell and scales | Opus | M | [x] 3f081f88 |
| 7 | Cattle heads | Cattle head photo-fit for longhorn, Tauros, Brahman (long face, Brahman's convex nose) | Opus | S | [x] 1c5ac21c |
| 8 | Reptiles | Caiman and crocodile onto the one-skin lizard loft; monitor and iguana head photo-fit with nostrils; monitor tongue flick riding the head nod (only if cheap); anole green/brown by temperature and spring dewlap display | Opus | L | [x] d0cb45dc |
| 9 | Primates | Thomas's langur onto the shared monkey head; monkey hands with a thumb; capuchin cream upper arms; howlers roar at dawn, head thrown back (sound exists) | Opus | M | [x] 3bb3534f |
| 10 | Birds | Birds told apart by shape (size, bill, crest, neck, legs, tail, wings, posture); tawny owl onto the barred owl's single disc and rings | Opus | L | [x] 000cec61 |
| 11 | Fish | Roach, sea trout and every fish in their right colours | Sonnet | S | [x] 45d03b2b |
| 12 | Small fixes | Translate male labels (`maleName`) in Spanish; a domestic herd per map in the perf-guard fixture; motion sweep seed that spawns the anole and green iguana | Sonnet | S | [x] b7641f1d |
| 13 | Sussex plants | Plants told apart by form, performance-checked with play-profile | Opus | L | [x] c0417364 |
