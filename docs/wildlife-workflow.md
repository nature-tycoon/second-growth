# Second Growth wildlife rebuild • Codex runbook

**Start a fresh thread with** “Run the PNW wildlife workflow for bobcat through local review. Use the approved cougar. No push.” Substitute any key from `node tools/wildlife-workflow.mjs list`. **One species per dedicated session, always.** This includes family derivatives, even a recolour or a rig reuse. Finish the handoff and start a fresh session before preparing the next species. Resume only the same species in that thread. Carry forward approved files and short handoffs. Testing shared effects or presenting completed comparisons together is fine. The local CLI binds prep to one species per Codex thread when CODEX_THREAD_ID is available. Follow the same rule manually elsewhere. Stop at review unless Cole has approved that version. Never infer approval from silence.

## 1. Prepare once

From the repository root, set a unique tag for this thread. Check Git status and concurrent work. Run the cost counter before research.

```sh
key=bobcat
tag=pnw-bobcat-01
dir=tools/release-output/wildlife/pnw/$key
node tools/animal-cost.mjs start "$tag"
node tools/wildlife-workflow.mjs prep "$key"
```

The packet stays local. Prep saves four ready-to-send prompts, the current game definition, effective traits, behaviour, look samples, motion channels, parts and far/usual/close triangle counts in before.json, and a review.json checklist. Rerunning fills absent files only. Check the baseline commit and working diff before reuse. Keep an immutable capture of dirty work. Archive an old packet before starting a different baseline. Update handoff.json at each boundary. List shows the current stage in brackets (references, baseline, shape, motion, game, review, approved). Mark approved only with Cole’s explicit approval and record the revision. On resume read the handoff first, then only the relevant step.

Use the existing Codex animal-model and testing checklists, 0018, 0069 and `node tools/impact.mjs <affected files>`. Read only relevant rules and functions. Report `node tools/animal-cost.mjs read "$tag"` after baseline, implementation and verification. Target under 25k fresh and 500k total per animal. At 75% cut optional views and save a short handoff. Retain mandatory checks and report overruns. Save logs to the packet. Read failures and totals, never paste complete rosters, meshes, base64 or old conversations.

## 2. First creative step • generate in ChatGPT

Use ChatGPT image generation for each species, including derivatives. The approved cougar already has its design. Reuse its original references and final mesh without redesigning it. Read [the shared art prompt](wildlife-art.md) through the generated side.md once. Use the approved local tools/release-output/cougar-studio/style-source.png as style input. Also compare a neutral render of [the approved rig](../tools/cougar-studio/Cougar.glb). If the local sheet is missing, render that GLB using the studio loader as the style input. Keep the same anchor for every batch. Never use the latest derivative as the sole benchmark.

1. Check the scientific name against the definition, identify sex, stage and season, and add the same short identity note to all four requests. Use reliable field photos for anatomy, marking boundaries and pose. Record sources and credits. Preserve sex and seasonal alternatives in the game. Choose a neutral pose showing anchor joints.
2. Send side.md with the style anchor. Check proportions and silhouette once. Lock this individual. For each of rear.md, quarter.md and front.md attach the accepted side and original style anchor. Use the same design, lens scale, light, side and pose, one image per request. Ask for camera rotation only. Save actual outputs as side.png, rear.png, quarter.png, front.png. No four-up substitute. Cache them. If generation is unavailable, preserve the packet and report the missing dependency.
3. Align by ground, scale and corresponding landmarks. Compare eye line, shoulders, hips, joints and markings. If inconsistent, correct only the conflicting view once. Let profile own length and height, front own width and symmetry, obliques own volume and occlusion. Resolve impossible anatomy from photos. Escalate a material ambiguity together with the choice it affects. Never average different poses.

## 3. Record what already works

Before touching live builders or animation, capture the original and identify the last approved version. Use [animal-pilot](animal-pilot.md) for walking quadrupeds and animal-shots for all families. Reuse identical captures when original equals approved. Run motion-sweep before movement, facing or turning changes.

```sh
node tools/motion-sweep-check.mjs > "$dir/motion-before.log" 2>&1
nice -n 15 node tools/animal-shots.mjs "pnw:$key" "$dir" original
# Applicable walking quadrupeds only
nice -n 15 node tools/animal-pilot.mjs "pnw:$key" original
```

Trace reachable states from js/sim through actors-common, actors-ground, actors-fly and the applicable pose helpers to animal-model, animal-material and the pools. For each, record trigger, variant, transition in/out, timing, contact or attachment and current visual result in states.md. Include rare and interrupted actions. Add discoveries to review.json extra. The inventory is a starting point. A data default, an attribute or a part name alone cannot establish reachability. Document inapplicable leads with code evidence. Look for juvenile scaling, plumage, racks, seasonal coats, resting, carrying, kills, spawning, entry/exit, picking, shadows and camera targets. Separate optional additions from required parity.

### Set the performance budget before modeling

Fill the packet’s budget.json from baseline measurements. All arrays use **far, usual, close** order. Record evidence in the packet and link it under performance in review.json.

1. Measure the busiest representative frames for normal play, a dense encounter and Watch. Hold seed, quality, viewport, camera and simulation speed fixed. Sum the species’ visible instances across all looks in the renderer pools (far.count, count, close.count). Use counts from the same frame. Map population and the play-profile animals field are not visible counts. For a solitary animal test its realistic peak. Add rows for mixed groups or other costly views.
2. Set each row’s visible counts and total species triangle allowance (limit) from the existing drawn cost and remaining scene budget after other wildlife, plants, terrain and effects. Default to no increase. Reserve headroom for other species and avoid allocating the same spare capacity twice. Use the tightest affected map for shared assets.
3. Set caps per model at each detail level. Start from the recorded baseline, lower for dense groups and small silhouettes, and spend extra only for rare, large-on-screen animals with proven headroom. The approved cougar mesh stays below 20,000 triangles. This is specific to that asset. For example, a hypothetical 60,000-triangle allowance for 20 usual instances leaves 3,000 each. For mixed levels subtract the other levels’ costs first. Keep these limits fixed through review.
4. The checker multiplies each visible count by the most expensive sampled look at that level, sums the three costs and checks each row and model cap. Verify actual runtime geometry separately for external rigs and any change in LOD selection. Profile dense scenes and the cumulative rebuilt roster against the same original baseline. Require the project’s frame-time, draw-call, shader, memory and geometry budgets too. The perf guard’s 10% tolerance is not spare budget. Missing evidence or a failed budget blocks approval and integration. Simplify and retest. Never raise a cap or refresh a baseline just to pass.

## 4. Build by anatomy

First prove the approved cougar can keep its look, six actions and all existing game states in the production path. Its studio preview swaps one instance, bypasses pooling and LODs and falls back for resting and swimming. Use that as visual guidance only. Never copy those overrides into gameplay. Keep current game movement as the source of position, facing, speed and behaviour. Prefer the existing instanced builders, shared materials, pivots and GPU motion. If they cannot express the rig, design and benchmark one shared solution first. Preserve baked normal lengths, coat tags, eye placement, attachments, bounds, close-up and far variants. Avoid per-animal mixers, materials and shader variants at population scale.

| Start with | Reuse if compatible | Refit or rebuild |
|---|---|---|
| Cougar then bobcat, later Serengeti lion | Feline torso, joint hierarchy, stride phases, stalking and spring | Skull, build, tail length, ears, markings, mane and sex variants |
| Deer then elk | Hoof contacts, gait, head dip, rack attachment | Neck mass, legs, antler cycle, sparring reach |
| Robin then thrush and other perched birds | Folded wing, perch grip, hop and flight transitions | Bill, posture, wing aspect, tail, species flight style |
| Hawk then eagle, mallard then wood duck | Within each pair, compatible wings and feet | Talons versus paddling, stoops, sex and seasonal plumage |
| Cutthroat then coho, treefrog then redlegged | Within each pair, body wave or hind-leg chain | Fins, migration poses, markings, jump and water contact |
| Other queue entries | Only verified matching parts or phases | Check individually, especially bat membranes, hovering, diving, climbing, shell and serpentine motion |

Queue groups organize work. They do not imply one mesh. Compare silhouettes, joint axes, ranges and contacts before sharing. Reject reuse if it weakens identity or motion. Keep unrelated species unchanged. Use traits for runtime decisions.

Follow the [cougar studio](../tools/cougar-studio/README.md) sequence. Treat its pixel stations, masks, mesh reduction and bone weights as feline examples. Fit a neutral clay silhouette first. Overlay projected contours at equal scale and use landmark and outline errors to locate misses. Fit the front and both obliques before adding detail. Inspect brow to nose, eye set, underside of jaw, ear angle, neck continuity, limb thickness and paw volume where applicable. Add broad coat regions and muted accents after shape. Compare clay and coat under the same light. Preserve volume, UVs, normals and joint loops through simplification. Inspect gameplay-size silhouettes. Spend a single focused correction on the largest visible miss before widening scope.

## 5. Transfer and test motion

Reuse the working state controller and motion curves first. Map homologous pivots in rest space, scale translations by segment length, preserve phase offsets and retime by distance travelled per stride. Keep root translation in the game once. Align the head with travel unless an existing action aims elsewhere. For the cougar use Walk, Run, Stalk, Drink, Eat and Leap as approved references. Audit any uncovered state before adding new behaviour.

Sample full cycles and transitions at identical speeds, terrain, scale and camera before and after. Check both sides, stops, turns, pause/resume and interrupted actions. Measure relative to the baseline and inspect worst frames in a short loop.

- Walkers • planted-foot drift, penetration, timely hind release, gallop footfall order, suspension, spinal flex, stable tail segment lengths, head/neck seams and mouth-to-target contact. Test slopes separately from the level pilot.
- Birds and bats • launch, flap/glide, wing folding, landing, feet and bill or prey contact. Check species-specific perching, hovering, climbing, diving and water poses.
- Water and other forms • waterline, dive depth, continuous wave or paddle, bank crossings, landings and grip. Test spawning, dormancy or other special states where reachable.

Run the candidate on a restored PNW map, both normal gameplay and Watch. Exercise close, usual and distant transitions and a dense group. Use the same seed and camera before/after. Check cold startup, draw calls, frame time, memory, shadows and selection. Repeat the budget measurements above and record the worst case.

## 6. Verify once and hand off

Repeat the original commands with candidate tags. For the pilot use `candidate original approved` or `candidate original original` when identical. Run applicable impact checks, the animal-model checklist and headless suite. Include motion-sweep after motion edits, animal-model, variant, LOD, culling, eyes, body, behaviour, species-specific checks and perf-guard. Run first-frame-profile and matched play-profile for production changes. Keep the 10% perf guard and existing baselines. Never update to hide a regression.

In review.json assign each check a relative evidence filename in the packet. Several checks can cite one indexed report with timings, observations and links. Include durable paths to before/approved/candidate captures. Run `node tools/wildlife-workflow.mjs check "$key"`. Read gaps.json only on flags. Fix missing evidence and regressions. Investigate changed fields, removed channels and triangle increases. Document intentional replacements with equivalent behaviour and measured cost. Keep unresolved flags visible. The tool checks evidence presence and structural drift. Codex must inspect actual images, motion and game results.

Show Cole one compact comparison with the three versions per 0069, all affected species, side, both obliques and front, plus one short in-game motion review. Lead with exceptions. Batch compatible species for review. Pause earlier for a genuine open visual decision or a twice-flagged feature per 0069. Record explicit approval, commit only the approved scope and keep deployment separate. Save a small handoff with key, revision, stage, reusable assets, evidence, open flags, next command and cost. Never require rereading this thread.
