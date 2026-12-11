# Model pass 3: Cole's review of model-pass-2

Branch: `claude/ideas-model-pass` (builds on batches 1 and 2, unmerged). Cole's notes, 2026-12-09:

- Lion and cougar rumps narrow and pinched at the top in the 3/4 rear view; tiger rump too big and overhanging.
- Hind thighs slender from the side on all animals compared with before; they should be muscular and make up the rump.
- Zebra body too short and compact, thighs too thin; pony rump slanted.
- Rhino head too tall: it juts below the neck line (better than before otherwise).
- Hippo tusks float; hippo, elephants, rhinos still have tube legs and overhanging rumps.
- Coyotes and foxes lost their chest and look all neck; coyote hips too tucked, torso too skinny at the hips.
- Opossum snout too long; coati snout too long, upturned and thin; civet muzzle a little long; badger snout too narrow and long; pangolin head ridged, should be scaled on top.
- Cattle heads too narrow and angular ("a droid", scary not cute); should be more triangular.
- Sea trout has X's all over it. Cole, 2026-12-10: no X's at all; real sea trout have dots.
- "You make things worse when you try to mirror a photo." Causes and rules now in `.claude/skills/animal-model/SKILL.md`, "Photo fitting traps"; every brief points to it.

Rule for every session: side, 3/4 rear and 3/4 front before/after for every species the change reaches; the after must beat the before on every view; keep mass unless Cole asked for less. Same budgets as batch 2.

| # | Session | Builds | Model | Size | Status |
|---|---|---|---|---|---|
| 1 | Hindquarters | Muscular thighs that make up the rump on the shared builder; cat rumps full in 3/4; tiger rump smaller; zebra length and thighs; pony rump level; bears' rump | Opus | L | [x] |
| 2 | Canid bodies | Chest back, neck shorter-looking, hips and waist not tucked | Opus | M | [x] |
| 3 | Big three | Rhino jaw/head under the neck line; hippo tusks seated; pillar legs with wrist and feet; rumps not overhanging | Opus | L | [x] |
| 4 | Small snouts | Opossum, coati, civet, badger snouts; pangolin head scales | Opus | M | [x] |
| 5 | Cattle heads and sea trout | Broader, softer triangular cattle heads; sea trout: no X spots at all, round black dots instead (Cole, 2026-12-10) | Opus | M | [x] |

## Second review (Cole, 2026-12-10)

- Bear legs are just tubes and stick out oddly at the back.
- African buffalo: give it the new cattle head (Claude recommended yes, adapted: heavier, horn boss, ears drooping under the horns).
- Rhino head still not fully fixed; its legs now sweep back oddly. Tiger looks good.
- Wildebeest also looks stubby, without a butt.
- Elephant legs are worse and chunky; they should slim to the ankle. Same for hippo and rhino legs.
- Cattle: a full head sitting on a neck, not shoved into it; the neck is too short; the back stands above the head and neck like a hump (right for the Brahman only).
- Cougar, canids and deer look stubby since batch 2: the body ends sharply instead of swooping down to the rear. The butt itself is better. If it can't be fixed properly, revert those animals' rumps to before batch 2.

| # | Session | Builds | Model | Size | Status |
|---|---|---|---|---|---|
| 6 | Body line | Cougar, canids, deer, wildebeest (and others the shared rump made stubby): back to the pre-batch-2 length and the swoop from back to tail, keeping the better butt; else revert their rumps. Tiger stays as it is | Opus | M | [x] |
| 7 | Big legs and rhino head | Elephants, hippo, rhinos: legs slim down to the ankle (s3 made them chunky), rhino legs not sweeping back; finish the rhino head so the jaw doesn't jut below the neck line; bear legs shaped, not tubes sticking out at the back | Opus | L | [x] |
| 8 | Cattle head, neck and back | Full head sitting on a longer neck, not shoved into it; level back, no hump (hump only on the Brahman); African buffalo on the same head, adapted | Opus | M | [x] |

## Third review (Cole, 2026-12-10)

- Longhorn and Tauros necks are now far too long, with the head just placed on the end. "I don't know why you can't get necks right."
- Cause (Claude): s8 moved the poll to 0.67 L and thinned the neck to the back of the skull. A real cow's neck is short and deep, as deep as the skull where they meet, with the jowl and throat flowing into the dewlap and brisket.
- Cole chose: the session stops after its first change and shows him a side view before going on.

| # | Session | Builds | Model | Size | Status |
|---|---|---|---|---|---|
| 9 | Cattle neck, with Cole | Short, deep neck the head flows into; head back near s5's reach; s8's whole head and level back kept; checked with Cole step by step | Opus | M | [ ] |
