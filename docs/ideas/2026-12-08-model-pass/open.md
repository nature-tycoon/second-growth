# Model pass: open questions and new ideas

All 8 sessions landed on `claude/ideas-model-pass` (b329482b … 1d591c60). Before/after images: `shots/s1`–`s8`, gathered in `review.html` (also published as a private review page). Details per session in `s1.md`–`s8.md`.

## Cole's answers (2026-12-08)

- Brahman close-up cost: accepted.
- Spotted cats' body markings: restore them (next batch).
- Next: after Cole's keep/revert review, run his calls plus chosen follow-ups below as the next batch.

## Decisions for Cole (recommended answer first)

### Performance
- **Brahman close-up model 11.2k → 21.0k triangles** (over the batch's +10% rule; the far "usual" model is +11%). Moving onto the new cattle builder causes it; still lighter than the longhorn (36.5k). *Accept.* Alternative: `bodyFine: false` (~13k, slightly faceted up close). (s4)
- **Warthog close-up +10% (12.0k)**, right at the limit. *Accept.* (s5)
- perf-guard's fixtures have no player-placed domestic herds, so cattle, pony and pig cost isn't guarded. *Add one domestic herd per map to the fixture.* (s4)

### Review follow-ups
- Raccoons, armadillo, coyote and fox tail shape were shaped by eye, not photo-fitted. *Judge from the pictures; photo-fit only the ones that read wrong.* (s1, s2)
- Recapture field guide portraits for the lizards and monkeys (and others Cole keeps). *Yes, after review.* (s7, s8)

### Small visual choices (all recommended as built)
- Raccoon mask reads dark brown in shade. *Keep: a darker mask swallows the eyes.* (s2)
- Armadillo has no small scute pattern. *Leave: needs a new coat kind.* (s2)
- Raccoon legs still plain tubes. *Leave for now.* (s2)
- Owl facial-disc rings fairly crisp; bars make a bullseye on the crown from straight above. *Keep both.* (s3)
- Brahman bull variant ("(bull)" in the inspect panel). *Keep.* Bull dewlap deep. *Keep cow's; bull's to 1.0 if heavy.* (s4)
- Exmoor mane still long tufts (the 2026-12-05 approval). *Leave unless it looks long on the thicker neck.* (s4)
- Tusks on adult male boars only. *Keep.* (s5)
- Rhinos drawn 25% longer than their sim length; column legs; Sumatran hair as thin strands. *Keep all.* (s6)
- Lizards ~15–20% longer overall (real tail lengths); iguana dewlap large; no tongue flick on monitors. *Keep all.* (s7)
- Red-handed howler kept black with rusty hands, feet and tail tip (true to the species). Howler faces dark on dark (true to life). Mantled howler's golden fringe. Capuchin and spider monkey ears hidden in fur. *Keep all.* (s8)
- Bobcat tail shows a small crease from straight behind. *OK until a bobcat pass.* (s1)

## Next-batch candidates (nature-checked)

### Fixes found in passing
- **Spotted cats lost their body markings** in the 2026-11-27 revert: leopard rosettes, cheetah and leopard cat spots, bobcat dots are hidden in a comment. Real ones are spotted all over. *One-line fix; recommended yes.* (s3)
- Inspect panel's male labels ("bull", "adult buck") aren't translated in Spanish Chinandega (`maleName`). (s4)
- Motion sweep never draws the anole or green iguana; needs a seed or longer run that spawns them. (s7)

### Model passes (same process as this batch)
- Ocelot shape: narrower head, forward eyes, taller ears, slimmer legs, amber eyes, shorter tail (real ocelot tail is shorter than the body). (s3)
- Coyote and fox bodies and legs onto the newer builder (thighs, stifle), photo-fitted. (s1)
- Spotted cats' tails: spots that turn to rings toward the tip (jaguar, ocelot). (s1)
- Raccoon-builder animals with stuck-on snouts: coati, opossum, palm civet; the Sussex badger (white face, two black stripes, small pale-rimmed ears). (s2)
- Tawny owl onto the barred owl's single disc and rings. (s3)
- Cattle head photo-fit (longhorn, Tauros, Brahman read slightly dog-like). (s4)
- Tamworth gets a thin curled tail via `rumpTail`; collared peccary gets a `crest`. (s5)
- Rhino head photo-fit (eye and ear place); elephant and hippo checked for the same too-tall look. (s6)
- Caiman and crocodile onto the one-skin lizard loft; monitor and iguana head photo-fit with nostrils. (s7)
- Thomas's langur onto the shared monkey head (black face in a white ring, crest). Monkey hands with a thumb, capuchin's cream upper arms. (s8)
- Remaining tails onto `rumpTail` when each animal gets its pass (small-mammal, canopy-mammal, tiger, elephant builders). (s1)

### Behaviour and drawing poses
- Warthog tail hangs at rest and rises as a flag at a run (real). Drawing only. (s5)
- Warthog kneels on its front knees to graze (real), reusing the lying-down front fold. Own session with muzzle-reach checks. (s5)
- Monitor tongue flick that rides the head's nod (small shader change, ask first). (s7)
- Howlers throw the head back and roar at dawn (real; sound exists). (s8)
- Anole turns brown and green with temperature and flashes its dewlap in spring (real). (s7)
- Striped piglets for wild boar, and striped young tapirs (real): needs a juvenile coat look. (s5)
- Other armoured animals (pangolin) with the armadillo's one-sculpt shell. (s2)
