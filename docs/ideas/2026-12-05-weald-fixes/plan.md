# Idea batch 2026-12-05 weald-fixes

Branch: `claude/ideas-weald-fixes`, cut from `claude/knepp-map` (1bda5c1), not main: every idea is about the Knepp map, which isn't on main yet. Sessions run one at a time in the main checkout.

## Ideas, sorted

| # | Idea (Cole) | Change | Subsystem |
|---|---|---|---|
| 1 | Don't use the name Knepp (trademark) | Rename the map "Sussex Weald" everywhere, internal ids, files and docs too (not shipped yet, no saves to keep) | UI/copy, maps, docs |
| 2 | Couldn't plant meadow on the Knepp map | Find why the meadow brush fails there and fix it | plants and terrain |
| 3 | Is it too much to have longhorns and Tauros? | Keep both (Cole) | none |
| 4 | Bison has a weird back | Shoulder hump high over the forelegs, back falling to low hindquarters, no dip or step | animal drawing |
| 5 | Tauros model more real | Aurochs build: tall, long-legged, lean; forward-curving lyre horns; bulls near-black with pale dorsal stripe and pale muzzle, cows reddish-brown | animal drawing |
| 6 | Fallow deer antlers thinner, fan-like | Palmate antlers: thin round beam, then a flat broad palm with points along its back edge, brow tine forward; bucks only, shed in spring | animal drawing |
| 7 | Exmoor more Exmoor than pony | Stocky, deep body, short legs, dark bay/brown with no white, mealy (oatmeal) muzzle and eye rings ("toad eye"), thick mane and forelock, heavy brow | animal drawing |
| 8 | Tamworth snout looks weird | Long straight snout, flat disc at the end, prick ears, long narrow body, ginger-red coat | animal drawing |
| 10 | Longhorn horns are weird (added mid-planning) | English Longhorn: long, thick-based horns that sweep out sideways then curve down and forward around the face, tips often level with or below the jaw, sometimes turning in toward the muzzle; pale cream with dark tips | animal drawing |
| 9 | Newt tail-body joint weird | Body tapers smoothly through the hips into a laterally flattened tail, no step or kink | animal drawing |

## Nature check

All match real animals; the model ideas just need the real shapes above. Nothing changed from Cole's wording except: #1 also rewrites species/goal texts that cite Knepp's results to say "Sussex rewilding" (facts kept, name dropped); #3 needs no work, since both herds are optional releases the player already chooses between.

## Cole's answers

- Name: "Sussex Weald", the estate left unnamed; texts keep real results but don't name Knepp.
- Cattle: keep both longhorns and Tauros.

## Assumptions

- Model sessions follow the animal-model skill's taste rules but can't wait for Cole per step: they build the realistic version against Wikimedia photos, take before/after shots with `tools/animal-shots.mjs`, and log what Cole should judge.
- Decision record 0061 is renamed and rewritten for the new name in session 1.

## Sessions

| | Session | Ideas | Model | Size |
|---|---|---|---|---|
| [x] 1 | Rename Knepp to Sussex Weald | 1 | sonnet | M |
| [x] 2 | Meadow planting on the Weald map | 2 | opus | S-M |
| [x] 3 | Cattle: bison back, Tauros model, longhorn horns | 4, 5, 10 | opus | M-L |
| [x] 4 | Fallow antlers and Exmoor pony | 6, 7 | opus | M |
| [x] 5 | Tamworth snout and newt tail | 8, 9 | opus | M |
