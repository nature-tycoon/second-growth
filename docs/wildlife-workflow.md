# Second Growth wildlife rebuild • Codex runbook

Use this runbook for new work. Species studio READMEs describe how to reproduce individual builds. For the integrated bobcat use [Spring-v03](../tools/bobcat-spring/README.md) and its Blender replay. The earlier bobcat studio and its drinking patch are retired. For coyote use [v04](../tools/coyote-studio/README.md) and the current game motion.

**Fresh session prompt** “Build bobcat from scratch with the PNW workflow through local review. No push.” Substitute any key from `node tools/wildlife-workflow.mjs list`. One species per thread even for close relatives. A fresh thread can resume that same work from its handoff. On resume run `node tools/wildlife-workflow.mjs status <key>` first. It reads packet metadata only. Verify the revision and candidate path before trusting any evidence.

**Start each rebuild from a blank sculpt.** Never import, copy, rescale, recolour, retopologize or adapt an existing animal, even the same species or a family member. Derive geometry, silhouette stations, facial landmarks, UVs, coat, joint positions and weights from the new individual's references. Old assets are for baseline renders, behaviour, style and cost comparisons only. Share general math, loaders, shading, animation algorithms and checks. Refining the current candidate within this build is fine. No production changes until review. Never infer approval.

**Aim for one finished presentation.** Run the face, adjacent-feature and neck checks internally. Show Cole the best verified result together. Keep the genuine design questions and twice-flagged exception from 0069. A passing script cannot approve a look.

Read just the active section with `node tools/wildlife-workflow.mjs guide N`. Steps 1–6 cover setup, references, baseline and budgets, sculpt and face, motion, then verification and handoff. Keep the overview above in force throughout.

## 1. Prepare once

From the repository root, set one tag for the thread. Keep it through all variants, revisions and game integration. Check Git status and concurrent work. Run the cost counter before research.

```sh
key=bobcat
tag=pnw-bobcat-01
dir=tools/release-output/wildlife/pnw/$key
node tools/animal-cost.mjs start "$tag"
node tools/wildlife-workflow.mjs prep "$key"
```

After prep run `node tools/wildlife-workflow.mjs stage "$key" references`. Mark every change of work with the same command and one of references, baseline, sculpt, motion, coat, debug, export or verify. Batch it with the first command of the stage. Switch back after debugging. The next recorded counters belong to the new stage until another marker. `usage` sums repeated intervals and the open tail, showing startup and unmarked history as unclassified and delegates separately. Boundaries are approximate to the logged call. Compare fresh and total by stage before claiming savings.

If the first counter has not arrived, start saves a pending tag. Continue with prep in the same call. The next read includes startup. To separate later questions from the rebuild in one thread, run `node tools/animal-cost.mjs turns "$tag"`. The breakdown uses recorded task starts and includes only counters logged so far. Older logs without those boundaries appear as one request. The full thread still counts toward the animal.

The packet stays local. Prep saves four ready-to-send prompts, the current game definition, effective traits, behaviour, look samples, motion channels, parts and far/usual/close triangle counts in before.json, and a review.json checklist. Rerunning fills absent files only. Check the baseline commit and working diff before reuse. Keep an immutable capture of dirty work. Move an old packet to a sibling named `<key>-legacy-<unique suffix>` before starting a different baseline. Leave its cost history there and start the new packet empty. Update handoff.json at each boundary. List shows the current stage in brackets (references, baseline, shape, motion, game, review, approved). Mark approved only with Cole’s explicit approval and record the revision. On resume read the handoff first, then only the relevant step.

Use the [testing checklist](../.claude/skills/testing/SKILL.md), 0018, 0069 and `node tools/impact.mjs <affected files>`. Limit long Rules sections to the relevant paragraphs. In particular, 0018 contains many unrelated species notes. Use line ranges and cap tool output. Keep full logs and full-resolution references on disk. Inspect the required views and use small boards for follow-up comparisons.

### Keep the session small

- Minimize model calls as well as output. At 75k cached input per call, even seven short calls exceed 500k total. In the bobcat finish, the first call already used 23,969 fresh tokens. These are full-context targets and startup can consume one immediately. Batch setup and focused reads together. Run local sweeps and filter results before they enter chat. Wait for each batch inside a single tool invocation where supported, with a long timeout. Do not read partial logs while it runs. If the tool yields, resume the same process with a long wait. Group failures by cause and retrieve the relevant lines together.
- Keep one primary chat per rebuild. Use the current checkout’s tools even for older labs. Target under 25k fresh and 500k total. Run `node tools/wildlife-workflow.mjs budget "$key"` after references and before optional work. Exit 2 warns of missing counters or low budget (75% of either target or at most three similar calls left). Trim optional captures. Keep all required checks and finish debugging in this chat. Budget never triggers a transfer.
- In handoff.json keep the revision, candidate path, reusable evidence, pending decisions and next command. For each open issue keep a compact experiment list with hypothesis, tested change, measured result, retained or reverted, and next test. Replace outdated notes. Use local scripts to sweep poses and print only failures and totals. After a fix rerun affected checks before moving on.
- Only when context is exhausted or repeatedly losing necessary state, finish the current fix and verification, save the record and run `node tools/wildlife-workflow.mjs reserve "$key" "observed context problem"`. Skip this if only reporting remains or a decision is pending. On success the primary may use Codex desktop create_thread once in the same project. Send a short prompt with scope, limits, status, packet path, next step and pending approvals. The successor starts its own tag and runs prep. Confirm creation, link the new chat and stop editing here. Never retry an uncertain launch. The exclusive reservation survives a failed launch. If blocked or a second transfer is needed, pause and ask Cole. The script cannot control the desktop app itself.
- Automatically use the Codex profiles in AGENTS.md when useful. For example, send a multi-view comparison to wildlife-reference, a large failure log to wildlife-triage, or a difficult anatomy review to wildlife-art. Skip delegation when startup would outweigh the work. Use fresh context, send only the relevant paths and task, and request concise findings. Never duplicate a full review, start another species or delegate recursively.
- Start and prep in the original checkout. Lab and sculpt commands use the original ledger. Read `node tools/animal-cost.mjs read "$tag"` after baseline, implementation and verification. A tag identifies the thread and never resets spending.
- Run `node tools/wildlife-workflow.mjs usage "$key"` from any chat for current, archived, shared and combined raw token counts. It rereads local project logs through the latest recorded response, including startup and direct delegates, counting each thread once. Rerun after closing messages for final totals. Fresh includes uncached input plus output. Missing or shortened logs give an incomplete warning and saved counts where available. Historical phase snapshots taken before full accounting can undercount. Keep the packet and logs. No dollar estimate is implied.
- If a delegate lacks parent metadata, the primary runs `node tools/wildlife-workflow.mjs include "$key" delegated <thread-uuid>`. For reusable animation engineering done in a dedicated chat, use `include "$key" shared <thread-uuid>` once on the originating animal. Shared work has a separate subtotal outside the rebuild target. Keep mixed work charged to the animal. Never open a new chat just to split costs.

## 2. First creative step • generate in ChatGPT

Use ChatGPT image generation for every new design. Cache the four matching views and keep their original resolution. Read [the shared art prompt](wildlife-art.md) through the generated side.md once. Use the approved local tools/release-output/cougar-studio/style-source.png as style input. If unavailable use a neutral still of the approved cougar for style only. Never pass a previous animal mesh into the builder.

1. Check the scientific name against the definition, identify sex, stage and season, and add the same short identity note to all four requests. Use reliable field photos for anatomy, marking boundaries and pose. Record sources and credits. Preserve sex and seasonal alternatives in the game. Choose a neutral pose showing anchor joints.
2. Send side.md with the style anchor. Check proportions and silhouette once. Lock this individual. For each of rear.md, quarter.md and front.md attach the accepted side and original style anchor. Use the same design, lens scale, light, side and pose, one image per request. Ask for camera rotation only. Save actual outputs as side.png, rear.png, quarter.png, front.png. No four-up substitute. Cache them. If generation is unavailable, preserve the packet and report the missing dependency.
3. Inspect the actual pixels around the eyes, mouth or bill and ears before modeling. If the native crop cannot resolve them, request one matched close portrait with the locked views attached. Keep the same animal and expression. Do not spend another generation when the crop suffices.
4. Align by ground, scale and corresponding landmarks. Compare eye line, shoulders, hips, joints and markings. If inconsistent, correct only the conflicting view once. Let profile own length and height, front own width and symmetry, obliques own volume and occlusion. Resolve impossible anatomy from photos. Escalate a material ambiguity together with the choice it affects. Never average different poses.

### When a pose looks wrong

For a difficult action or a pose Cole flags, attach the accepted standing profile to a ChatGPT image request. Keep the same individual, camera, scale and ground line. Ask for a clear profile at the troublesome intermediate frame and at contact, separating actions such as drinking and cropping grass. Add a matching three-quarter view if the joint is hidden. Save the prompt, sheet and field photo sources with the packet. Check weight, joint direction and contacts against real animals. Where the generated pose disagrees, follow the photos and preserve the model’s proportions. Skip extra generations for routine motion.

## 3. Record what already works

Before touching live builders or animation, capture the original and identify the last approved version. Use [animal-pilot](animal-pilot.md) for walking quadrupeds and animal-shots for all families. Reuse identical captures when original equals approved. Run motion-sweep before movement, facing or turning changes.

```sh
# Walking quadrupeds. Omit --pilot=original for other families.
nice -n 15 node tools/wildlife-workflow.mjs baseline "$key" --pilot=original
```

This runs the PNW wildlife perf guard, motion sweep, animal shots and optional walking pilot sequentially. The packet contains pools-before.log, motion-before.log, shots-before.log and, for walkers, pilot-before.log. The pilot keeps immutable captures under tools/release-output/animals/pnw-<key>. Reuse compatible captures. Run only a missing or failed component when resuming.

Trace reachable states from js/sim through actors-common, actors-ground, actors-fly and the applicable pose helpers to animal-model, animal-material and the pools. For each, record trigger, variant, transition in/out, timing, contact or attachment and current visual result in states.md. Include rare and interrupted actions. Add discoveries to review.json extra. The inventory is a starting point. A data default, an attribute or a part name alone cannot establish reachability. Document inapplicable leads with code evidence. Look for juvenile scaling, plumage, racks, seasonal coats, resting, carrying, kills, spawning, entry/exit, picking, shadows and camera targets. Separate optional additions from required parity.

### Set the performance budget before modeling

Fill the packet’s budget.json from baseline measurements. All arrays use **far, usual, close** order. Record evidence in the packet and link it under performance in review.json.

1. Measure the busiest representative frames for normal play, a dense encounter and Watch. Hold seed, quality, viewport, camera and simulation speed fixed. Sum the species’ visible instances across all looks in the renderer pools (far.count, count, close.count). Use counts from the same frame. Map population and the play-profile animals field are not visible counts. For a solitary animal test its realistic peak. Add rows for mixed groups or other costly views.
2. Set each row’s visible counts and total species triangle allowance (limit) from the existing drawn cost and remaining scene budget after other wildlife, plants, terrain and effects. Default to no increase. Reserve headroom for other species and avoid allocating the same spare capacity twice. Use the tightest affected map for shared assets.
3. Set caps per model at each detail level. Start from the recorded baseline, lower for dense groups and small silhouettes, and spend extra only for rare, large-on-screen animals with proven headroom. The approved cougar mesh stays below 20,000 triangles. This is specific to that asset. For example, a hypothetical 60,000-triangle allowance for 20 usual instances leaves 3,000 each. For mixed levels subtract the other levels’ costs first. Keep these limits fixed through review.
4. Use `node tools/wildlife-workflow.mjs measure "$key"` before expensive captures. It measures the production pools, writes measurement.json and fails on budget flags. Use `grep '^wildlife ' "$dir/pools-before.log"` for seeded wide, play and close counts. Capture actual Watch and dense peaks separately. Copy a frame's visible and mix together. Optional lookCaps overrides caps by exact look key. A measured mix prices each known look separately. Unassigned animals still cost the most expensive look at that level. See the [elk example](wildlife-elk-audit.md). Verify actual runtime geometry separately for external rigs and any change in LOD selection. Profile dense scenes and the cumulative rebuilt roster against the same original baseline. Require the project’s frame-time, draw-call, shader, memory and geometry budgets too. The perf guard’s 10% tolerance is not spare budget. Missing evidence or a failed budget blocks approval and integration. Simplify and retest. Never raise a cap or refresh a baseline just to pass.

## 4. Build by anatomy

### Blender for every new animal and rebuild

Use Blender for every species, including birds, fish, invertebrates and new models outside the PNW queue. Keep the editable sculpt and any rig in versioned scenes at the packet root. Pack external resources before saving and check for missing files. Keep the neutral master and export together as e.g. v01.blend and v01.ply. Three.js still owns runtime animation and rendering.

When retiring a superseded build, verify its replacement and check for references from active tools and review pages. After backup, move obsolete previews and complete retired packets into the local library under a separate retired directory, preserving their relative paths for recovery. Leave a copy of each cost-history.json in its original packet directory so usage still counts every attempt. Keep active build inputs, approved comparisons and current review evidence available.

Birds that only fly over (`PASSAGE_SPECIES` in `js/data/bird-passage.js`: the Canada goose, the barn swallow) can use the same packet commands by key. They stay out of the queue and its 36 species.

**Back up each saved milestone** and repeat before handoff or cleanup. From the checkout run `node tools/wildlife-workflow.mjs backup "$key"`. For a species outside the queue use `node tools/wildlife-workflow.mjs backup "$dir"` with a species-named packet. Record the returned snapshot path and active revision in handoff.json.

The local library lives in `~/Library/Application Support/Second Growth Wildlife/<key>/`. This protects against packet cleanup on this Mac. For a separate disk, set WILDLIFE_LIBRARY to an existing backup directory outside the checkout for all commands. The library copies top-level .blend files, *-drink.npy motion locks and checksum manifests. Preserve external reference images and build inputs separately. Keep generated binaries out of Git.

Studio and verify automatically save and read back a snapshot before running. Check independently verifies it without writing. All three require a .blend matching the master PLY filename in sculpt.json. A missing or damaged copy blocks review. For a missing copy rerun backup. For damage retain the damaged copy for diagnosis and use a fresh library location. Never overwrite previous revisions.

To recover, find the filename in the recorded snapshot JSON. Copy `<key>/<listed SHA-256>/<filename>` into a fresh packet. Compare `shasum -a 256` with the listed value, open the restored scene offline and replay the export below. Check the active revision and dependencies in Blender. A checksum verifies the copy only.

After references and caps, use Blender Lab MCP for shape, facial detail and joint corrections. From the repo root run `tools/wildlife-blender.sh live` in a separate process for a fresh scene, or append the absolute path of this candidate’s saved .blend to resume. Clear startup props only in a verified fresh session. The Codex server is named `blender`. If missing, check `codex mcp get blender` and reload Codex if needed. The [Blender Lab extension and server](https://projects.blender.org/lab/blender_mcp/wiki/Setup) require a compatible Blender (tested with 5.2.6 LTS). Set BLENDER_PATH for a different executable.

Use one live session at a time. The extension accepts Python from local clients on localhost:9876. Keep autostart off. Check bpy.data.filepath and the scene before edits, stop on a different project or busy port, and close only your own window after saving. Batch related edits with execute_blender_code. Return small measurements and one targeted view per question. Save versioned .blend files in the ignored packet and record revision, axes, units, pose and replay command in handoff.json. Keep the source editable.

Before replay, check whether the live scene holds any unsaved fixes. If so, save a new numbered master, export its matching PLY and verify the backup before rebuilding. Replay into a separate output and compare the edited landmark before replacing any candidate. Reuse a verified snapshot for unchanged inputs. For a live capture, fix the camera, update the view layer and confirm the frame and changed landmark are visible. Avoid global orphan purges in editable scenes.

For a neutral, visible mesh named Master, replay the saved revision offline:

```sh
tools/wildlife-blender.sh batch "$dir/v01.blend" tools/wildlife-master.py Master "$dir/v01.ply"
```

This exports the evaluated mesh in Blender world coordinates (Z up). Check scale, orientation and face count before reduction. Point sculpt.json at the matching PLY. Use the same batch command with a species Python script for repeatable reduction, UVs, baking and boards, reusing existing external Python tools where appropriate. Pass script arguments after the script name. Preserve the game coordinate conversion, rig data and shaded normals in the game exporter. Check the actual game views and budgets under steps 5–6. Blender previews alone cannot approve a model.

### Required sculpting method

**Match the game, not the plate's rendering.** Painterly references give shape, proportion and where markings sit. Paint the coat as the approved animals have it: a few smooth colour areas with soft edges, no projected brushwork, hair strokes or baked creases (Cole on the brush rabbit, 2026-12-21: "too realistic"). [Colour the coat](#colour-the-coat) says which colours. Capture the candidate beside approved animals ([style.mjs](../tools/rabbit-studio/style.mjs)) before showing it.

Use the [cougar](../tools/cougar-studio/build.py) and [bear](../tools/bear-studio/build.py) process. Fit an original high-resolution surface to the locked references. Fuse anatomical volumes and cut recesses before extracting the master. Sculpt the sockets and wrapping lids, muzzle pads, nose leather and nostril openings where anatomically present. Check the clay silhouette and depth before baking. A generic gloss pass or separate oval eyes, nose and nostril dots cannot stand in for this work. Preserve species-specific anatomy for bills, scales and other faces.

Reduce the master separately for each measured cap. Protect eyes, nose and ear rims during reduction. Transfer normals, unwrap the reduced skin, and bake the coat including the aperture, iris, pupil, markings and lip crease. Share generic tools and compatible motion logic. For performance pressure simplify small silhouettes, atlas sizes and distant details first. If the close face still cannot fit, flag the tradeoff for review. Never silently switch methods.

Keep the master as a local PLY and the close atlas as PNG or JPEG in the packet. Fill sculpt.json with relative master and atlas paths, eyes and muzzle observations, reduction tradeoffs and the measured peak triangles array (far, usual, close). In review.json point faceViews at a distinct PNG or JPEG board showing reference, clay and baked game faces from front, oblique and profile. Compare against previous versions as well. The check verifies artifact headers, written findings and LOD counts. It cannot certify visual likeness. Inspect the board before presenting. Do not commit the generated master or local review packet.


Use the [cougar studio](../tools/cougar-studio/README.md) as a process example. Block out a fresh continuous clay silhouette at reference scale. Check the eye line, shoulder, hips, underside and ground contacts before detail. Run the drinking check below now for planted quadrupeds. Use the side for length, front for width and both obliques to test volume. Avoid an overlapping head shell wherever one continuous surface will work. Fit species-specific pivots and limb and neck loops before reduction. Preserve UV boundaries, normals and those loops at all three budgets.

Check muscle volume from both obliques. A side outline can hide pinched thighs, a missing chest or a shelf above the rump. Follow the back into the tail and the thigh into the hock. Check that ears narrow at the root and horns stay attached to the skull through motion. Fit these features to the individual species.

At game distance, look for highlights under the lids, natural gaze and markings that follow the face. Check muzzle pads, brows and nostrils in clay for parts that look stuck on. Recheck neighbouring features after each correction. When Cole rejects a revision, return to the last approved state of this candidate before trying another correction.

### Colour the coat

Cole chose this look on the raccoon and squirrel (2026-12-22) after trying a flat, hard-edged poster version (too harsh) and a barely changed one (no visible gain).

1. **Start from the real animal's own fur colour, not a house brown.** Painted on their own, most of the first Pacific Northwest animals came out the same warm orange-brown and blurred together in the game. A raccoon is gray, a coyote grizzled gray over rusty legs, an elk buff with a dark mane, a black bear black.
2. **Give it a colour no neighbour has.** Line it up beside every animal on its map, above all those of its size. If two could be confused with their markings covered, move one, staying within the real animal's range.
3. **Push the one or two markings people know it by.** Raccoon: mask and tail rings. Bobcat: spots. Elk: mane and cream rump. Otter: pale throat. Make them lighter or darker than life if need be and keep the rest quiet.
4. **Shade by body, softly.** A darker back, and a paler belly where the species has one. Always a wide fade: no hard-edged shapes, saddles, socks or patches that look stuck on.
5. **Keep it smooth, and keep the face.** No fur grain, except the beaver's soft clumps, which Cole chose. Eyes, nose and mouth lines stay as sculpted and painted.
6. **Judge it in the game.** Compare before and after in the studio (side, three-quarter, head, males, the usual level) and in one game scene with its neighbours. A coat that only looks better close up isn't finished.

**Bake it, don't calculate it.** Colour belongs in the coat image and the point colours, where it costs nothing to draw. For the bear, beaver, bobcat, cougar, coyote, deer, elk, otter, rabbit and vole, each animal's colours are one short recipe in [wildlife-coats.js](../tools/wildlife-coats.js), and `node tools/wildlife-coat.mjs <animal>` bakes it into every level in seconds. It starts from the committed studio coat, never its own output. **A studio export puts the old colours back:** commit the export, set that animal's `BASE` in the tool to the commit, and run it again. The raccoon has the same pass in its own `coat.py` (`natural()`), and the squirrel in `douglas-coat.js`. A new animal can do either.

### Face first, before any final bake

1. Save front, front three-quarter and profile crops once in source pixels. Record scale, eye line, head width, jaw or beak tip and ear or crest roots. Match camera angles and projection. Align with a uniform scale and translation. Do not warp each feature to hide a mismatch. If a reference disagrees with the others, resolve pose and anatomy before changing shape.
2. Match the skull, cheek and muzzle or bill in clay. Check jaw depth, chin, eye sockets and the silhouette behind the head. At the same scale compare the exported coat to the actual reference. Use the new individual's portrait colour where useful. Mask projections by visible surface, remove strong source lighting, paint the side independently where projection stretches and check transitions across UV seams.
3. Use this table as a list of likely misses. Apply only anatomically relevant rows. The repeated bear corrections are evidence for **what to inspect**, never universal dimensions, colours or expressions.

| Inspect | What to correct together |
| --- | --- |
| Beady, staring, angry or sleepy gaze | Check spacing, socket depth, lid overlap, brow angle, under-eye shadow, iris contrast and catchlight. Verify the eye still reads in profile and at game size. Match the actual species' pupil and natural lid coverage. |
| Thin cheeks or narrow snout | Check cheek-to-jaw volume, chin, muzzle width and nostril silhouette from both directions. After changing volume, recheck adjacent markings and the mouth in profile. |
| Smile, frown or broken lip | Trace a relaxed resting line from the image. Use a shared curve for the crease and pigment, fade its ends, then recheck head-on and oblique. Preserve a genuinely curved bill or species-specific mouth. |
| Sharp ear, fin or crest | Compare rim arc, thickness, angle, cup and root. Inspect the reduced asset. Allocate more of the fixed budget locally if reduction clipped a curve. |
| Neck ridge, split or dark collar | Inspect clay and coat at rest and maximum bend. Fix silhouette and weighting in clay first. If only the coat shows a seam, check normal direction, baked shading, atlas padding and pigment across the join. Recheck head dip and attachment points. |

4. Correct the largest mismatch first, then check its neighbours and the opposite angle. Keep the same cameras. Only widen capture when a specific defect needs diagnosis. Do the full visual check on the reduced export. A flattering front view alone cannot pass.

### Validate drinking in clay before detail or coat

For a difficult pose, use the pose references from guide 2 before tuning or locking. Compare matched profile and oblique clay views at rest, midway, contact and the first visibly wrong frame. Align by feet and body size. Trace the outline from shoulder through nape and throat to jaw, and check stance and reach for each action separately. Record discrepancies and the correction in handoff.json. Repeat on the coated game model through lowering, hold, interruption and recovery. Include the reference alongside the before and revised poses in review. Contact and edge tests alone cannot approve the silhouette.

For a planted quadruped, fit [the shared Blender solver](../tools/wildlife_drink.py) to fresh landmarks on the continuous blockout. Use the [Spring fit](../tools/bobcat-spring/pose.py) and [replay](../tools/bobcat-spring/replay.py) for the API only. Never copy measurements, weights or shape keys. For other stances or actions document the different contacts and use an equivalent check.

1. Work in local metres with +X forward and Z up. Choose a reference-supported skull pitch. Use `reach((pivotX,pivotZ),(lipX,lipZ),pitchDegrees,waterZ)` to solve head travel. Distribute that reach through the shoulder drop, neck and folded legs. Each arc gives pivot X/Z, travel X/Z and pitch in degrees. Fit rest-space weights between zero and one, keeping the soles planted and the skull rigid. Supply connected edges and lateral spread per vertex. Compile `crouch` once. Inspect depths 0, 0.5 and 1 first. Smoothing cost scales with edges times iterations. Use `animate` on a fresh neutral basis to add the six keys.
2. Call `review(obj, scene, masks, packetPath, None, water=..., tolerance=..., edge_limit=8)` in offline Blender. Fit four distinct sole regions, skull, lower lip, chest, both elbows, nape and throat in rest space. Use a tolerance justified by scale. Check all 61 frames including hold and recovery. Only for an implicit master with microscopic slivers, set resolution to the actual grid spacing capped at the median edge. Always check reduced meshes at native edge lengths.
3. Inspect DrinkDiagnostic.png at rest, halfway and contact in profile and three-quarter. Check neck depth, joint direction and clearance. Once sound, replace None with a revision name and pass create=True once. Save the packed master, matching PLY and backup. Keep the resulting revision-drink.npy with the packet. Keep that revision fixed and omit create on every later replay. Wire replay before baking and export so any failed comparison stops the batch. Compare corresponding regions even after remeshing. Inspect an intentional change before creating a new lock. Record paths and findings in neckMotion. Landmark tracks cannot rule out local folds.
4. After two unsuccessful adjustments to one fault, stop tuning. Record both results in handoff.json. Isolate the first failing frame and compare clay, reduced mesh, CPU contact and shader output as applicable. Test the suspected cause in the cheapest failing representation before another change. Keep the 0069 earlier stop for repeated feedback from Cole.
5. Only then finish face detail and coat, recheck the lock, reduce and run the usual game checks. Check that the controller and baked motion never both lower the chest. Keep final clay and coat, feeding, slope, interruption and all LOD checks.

### Check the whole pose before refining the neck

Use the approved cougar as the quality reference for how the shoulders, neck and skull move together. Fit the anatomy to the new animal’s references. The coyote study is an example of how to diagnose a bend. Keep its rig, weights and angles specific to that sculpt.

1. Compare rest, halfway down and contact in a fixed side view. Trace the back through the nape to the skull behind the ears, then the throat to the chest. Check apparent shoulder-to-skull length and neck depth against the animal’s resting proportions. A muzzle on target and a rigid face can still leave a long, flat neck.
2. If reaching pulls the head away from the shoulders, check the stance first. For a grounded quadruped, lower the chest and let the elbows flex in their natural direction with paws planted. Use only as much bend as the references support. Check the shoulder seam and paw slide before adding neck length.
3. If the nape narrows to a strip, carry its volume into the back of the skull. Blend the movement through the shoulder and keep the jaw and ear roots rigid. Check the three-quarter view for hidden flattening or a bulge. Vary neck fullness and leg bend independently. On the coyote, the fuller nape worked best with the straighter forelegs.
4. When the silhouette is still in question, save the exact pose and show one inexpensive comparison before more tuning or a full render batch. Follow 0069 for repeated feedback. Reuse the chosen camera, change one thing at a time and check the combined pose. Stop sweeping values if a better edge measurement makes the silhouette worse.

### Catch transfer faults on the first reduced mesh

Reuse the existing rest, halfway and contact samples before a full bake. Compare the same landmarks in clay and the first reduced pose. If paws slide or converge, check each sole’s forward and lateral travel and the extent of the shoulder and skull weights. If a seam opens, compare the motion of coincident UV copies before smoothing. Check winding and nonmanifold edges after reduction. After a chin or jaw edit, recheck lip clearance even when the skull motion is unchanged. For racks, inspect both opponents together at lock and peak impact. Record the first stage where the fault appears in the existing experiment entry. Keep all final checks.

For suspected folds, try the [optional Blender crossing diagnostic](wildlife-astra-proposal-2026-12.md#offline-trial) on the affected surface. Inspect new pairs against rest at fixed topology. Never tune to a count.

### Reusable local review

Use the species' own `tools/<key>-studio/check.mjs` and `review.mjs`. The [bear check](../tools/bear-studio/check.mjs) and [review](../tools/bear-studio/review.mjs) show the interfaces. For a new species supply its own paths, crop rectangles, rest-space band, poses and cameras. Never copy bear proportions, masks or limits.

- [board](../tools/wildlife-board.mjs) takes columns of `{label,images:[{src,crop}]}`, one row per angle. A crop is optional `[left,top,width,height]` in source pixels. Use the returned expression with the studio capture helper. Save FaceReview.png with reference, candidate and any previous attempt. This supplements the version comparison in 0069.
- For a closed, indexed skin in metres, create [neckProbe](../tools/wildlife-neck.mjs) once per detail level with the mesh and a rest-space predicate spanning the shoulder and head join. Include the whole junction. After updating the pose and bone matrices, call `sample(clip,frame)` in the existing contact loop. It tests edge closure and winding, UV copies separating by more than 0.1 mm and invalid lengths. Work scales with the band vertices and edges per sample. Save neck.json keyed by level with `{...probe.worst,phase}` where phase is normalized time. Inspect the greatest relative extension or compression in a rest/bend NeckReview.png with clay and coat. Include turns and interrupted poses where possible. A compressed edge can be a fold. This check cannot detect every intersection, texture seam or shading error.
- Exercise the actual in-game head control for drinking and feeding separately. A preview can force the same full reach for both while a hunter uses a different nod at a kill. Check the approach, contact, release and interruption at each detail level. Include side and three-quarter clay and coat views at contact and mid-bend. Look for a hooked throat, a pinched silhouette, folded ears and a stretched face. Keep the muzzle on target and feet planted.
- The studio stops before rendering if the worst edge falls below 1/8 or above 8 times its resting length. Diagnose the offending frame and adjacent triangles. This catches severe distortion only. Set a tighter regression limit from the inspected motion in each fitted rig and test the pose selection too.
- For separate pieces, open geometry or animals without a distinct neck, inspect the equivalent moving junction through its range. Measure attachment separation and inspect the same views. Document the alternative in neckMotion. Use direct checks for non-studio paths.
- Once those scripts exist, run `nice -n 15 node tools/wildlife-workflow.mjs studio "$key"` after building. This runs checks before Chrome, saves full logs under `tools/release-output/<key>-studio/` and prints only evidence paths and worst frames. It does not generate anatomy, replace production checks or grant approval.

## 5. Transfer and test motion

**Drinking and eating.** Carry the chosen posture into both actions where anatomy and target height allow. Preserve each action’s timing, bite rhythm and reach target. See guide 4 for the side-view check. Keep the CPU contact calculation and shader deformation in sync, including elbow direction and where the upper leg blends into the shoulder.

Show a short, labelled side-by-side loop at game speed with a fixed camera and scale. Drive each action through its own game state. Include lowering, contact, repeated bites or a sustained drink, and recovery. Watch for a sudden fold on the way down or back up. Record the selected still, loop, revision and worst frame per detail level in the neckMotion evidence. If a check fails, label the loop as a study, keep the failure open and reproduce that frame before integration. Visual approval of the pose does not clear a failed check.

Inspect extreme poses and adjust weights in the live Blender session, then replay the saved revision offline and verify the exported motion in game. Keep the game state controller and movement semantics. Apply compatible timing and contact algorithms to the new joint chains. Derive ranges, phase offsets and stride lengths from this species. Retime by distance travelled per stride. Keep root translation in the game once. Align the head with travel unless an existing action aims elsewhere. For the cougar use Walk, Run, Stalk, Drink, Eat and Leap as approved references. Audit any uncovered state before adding new behaviour.

Sample full cycles and transitions at identical speeds, terrain, scale and camera before and after. Check both sides, stops, turns, pause/resume and interrupted actions. Measure relative to the baseline and inspect worst frames in a short loop.

- Walkers • planted-foot drift, penetration, timely hind release, gallop footfall order, suspension, spinal flex, stable tail segment lengths, head/neck seams and mouth-to-target contact. Test slopes separately from the level pilot.
- Birds and bats • launch, flap/glide, wing folding, landing, feet and bill or prey contact. Check species-specific perching, hovering, climbing, diving and water poses.
- Water and other forms • waterline, dive depth, continuous wave or paddle, bank crossings, landings and grip. Test spawning, dormancy or other special states where reachable.

**Catch integration errors early.** Once the production builder is wired, check all variants together. Adapt poses to reachable states. For a grazing pair run

```sh
nice -n 15 node tools/animal-shots.mjs "pnw:$key" "$dir" smoke "pnw:$key:male" --sheet=walk,run,crop,lie --views=side,quarter,head
nice -n 15 node tools/ground-stride-browser-check.mjs > "$dir/stride.log" 2>&1
```

Omit the comparison argument for a single look. Use headfront and headside for facial checks. Sheets skip benchmarks. Inspect individual full frames only where needed during iteration. Retain full final evidence. Add new walkers to the stride fixture before verification. The pilot verify batch runs that fixture once, so omit a separate invocation unless debugging a focused fix. Check stops and crowding with motion-sweep. Exercise cold loading, rapid zoom, selection and seasonal preloading in the live renderer. Fail on console or WebGL errors even if the animals appear.

Studio previews may replace a single instance or fall back for unsupported actions. Keep production position, facing and behaviour authoritative. Preserve pooling, LODs, picking, attachments, baked normal lengths and shader budgets. Avoid a mixer per animal at population scale. Run the candidate on a restored PNW map, both normal gameplay and Watch. Exercise close, usual and distant transitions and a dense group. Use the same seed and camera before/after. Check cold startup, draw calls, frame time, memory, shadows and selection. Repeat the budget measurements above and record the worst case.

## 6. Verify once and hand off

After measure, studio and focused fixes, run `nice -n 15 node tools/wildlife-workflow.mjs verify "$key" --pilot=original` once on the candidate. Omit the pilot for non-walkers. Substitute the last approved pilot tag if different. In a lab, first copy before.json and the measured budget.json into its packet and the pilot reference JSON files into its corresponding pilot directory.

This batch saves the PNW guard, candidate shots, stride fixture and pilot when requested, and full headless suite in *-after.log. It reports the minimum paw contacts and maximum pilot slip for each model plus failed suite names. Inspect zero contacts even when capture succeeded. For an older lab, bring the workflow tool and matching animal-cost and codex-usage scripts up to date in the lab before running, preserving its game files. The suite includes the motion sweep. Read failures and totals once. Count unchanged impact checks once. Rerun affected checks after fixes and record the exact revision tested. Confirm animal-contact for walkers, species-name-count for production edits, cattle-neck for cattle and carcass-decay for horn or antler attachments. Include animal-model, variant, LOD, culling, eyes, body, browser behaviour, species-specific motion and game captures, first-frame-profile and matched play-profile. Keep the 10% perf guard and existing baselines. Never update to hide a regression.

**Keep the evidence small.** One cost tag per animal per thread, including fixes. Keep baseline, build and final totals in the handoff and report them together. Use the usage report for combined spend. Never sum overlapping checkpoints. Cache immutable inputs and baseline captures, and invalidate downstream evidence after changing geometry, coat, rig or camera. Read the compact boards before individual frames. Keep full logs on disk.

In review.json assign each check a relative evidence filename in the packet. Use newSculpt for the new source path, revision and reference provenance, faceViews for the aligned sheet, expression for the actual comparison findings, and neckMotion for seam observations and worst frames. Add these keys manually to older packets without overwriting their evidence. Copy evidence into the packet. Several checks can cite one indexed report with timings, observations and links. Never submit an older studio or the original game as the current build. Include durable paths to before/approved/candidate captures. Run `node tools/wildlife-workflow.mjs check "$key"`. Read gaps.json only on flags. Fix missing evidence and regressions. Investigate changed fields, removed channels and triangle increases. Document intentional replacements with equivalent behaviour and measured cost. Keep unresolved flags visible. The tool checks evidence presence and structural drift. Codex must inspect actual images, motion and game results.

Show Cole one compact comparison with the three versions per 0069, all affected species, side, both obliques and front, plus one short in-game motion review. Lead with exceptions. Batch compatible species for review. Pause earlier for a genuine open visual decision or a twice-flagged feature per 0069. Record explicit approval, commit only the approved scope and keep deployment separate. Save a small handoff with key, revision, stage, reusable assets, evidence, open flags, next command and cost. Never require rereading this thread.

After a model ships to main, follow [website notes](website-notes.md). Recapture the full field guide with `nice -n 15 node tools/capture-field-guide.mjs` and run `node tools/website-check.mjs`. A partial capture stamps the entire set with the new revision.
