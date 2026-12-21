# Proposal • getting more out of GPT-6.3 Astra for wildlife (2026-12-20)

For Codex to review and adopt into [the wildlife workflow](wildlife-workflow.md) if it agrees. The original suggestions below are proposals. See the [trial](#offline-trial) for the current disposition. Claude Code wrote it from launch-week research (sources below) compared against the runbook and the studio tools. Astra shipped 2026-12-12, so every claim is an early report from one or two runs: trial each change on one animal before making it a rule. Only Codex edits animal models and their studio code (AGENTS.md).

## Rules

- Adopt one item at a time, trial it on the next rebuild, and record the before/after in that animal's handoff.json before writing it into the runbook.
- Keep every existing required check. Nothing here replaces Cole's visual approval, the face board or 0069.
- Hold the per-animal targets (25k fresh, 500k total). An item that costs tokens must show it saves a revision round or catch a defect the current checks miss.
- Keep "blank sculpt from references": no image-to-3D meshes (see Rejected).

## Proposals, highest value first

### 1. Higher effort only for the sculpt and face pass

**Now** `.codex/agents/wildlife-art.toml` runs `model_reasoning_effort = "medium"` for everything.
**Evidence** Reviewers report the top effort levels gave "clearly better 3D" (VibeGamer, roughly 20 minutes per job), and lower effort stopped after 3–7 minutes calling unfinished work done (note.com).
**Change** Run the guide 4 blockout and face fit at `high` or `xhigh`. Keep `medium` for review delegates and everything else.
**Accept** On one rebuild, compare clay revisions needed to reach a passing face board and fresh tokens for the sculpt stage (`wildlife-workflow.mjs usage`) against the bobcat and deer. Keep the change if revisions drop and the total stays under target.

### 2. Measured silhouette fit against the locked references

**Now** Face boards and `wildlife-board.mjs` put the reference next to the clay, but the proportion match is judged by eye. No studio tool measures outline overlap (checked bear, bobcat, cougar, deer studios).
**Evidence** Vision models compare well but make up exact numbers (dev.to pipeline). A number gives the critic in #3 a target.
**Change** A shared tool, e.g. `tools/wildlife-silhouette.py` run through `wildlife-blender.sh batch`:
1. Render the clay as a flat mask from orthographic cameras matched to side.png, front.png and quarter.png, using the uniform scale and translation already recorded in guide 4 step 1.
2. Extract the reference mask (the neutral grey background makes a threshold enough; allow a manual mask override).
3. Report overlap per view (intersection over union), and the worst-mismatched regions by station (head, neck, chest, hips, legs, tail). Save an overlay PNG: red where only the reference is, blue where only the clay is.
**Cost** Three small renders and image math per call, constant in mesh size. Offline only, nothing in the game.
**Accept** On an existing approved animal (cougar or bobcat), the tool scores the approved clay above a threshold that Codex sets from that run, and flags a deliberately stretched neck or narrowed chest. Then use it on each blockout revision before detail work.
**Limits** An outline can't see depth (the obliques and front partly cover it) or the face's character. Generated references can be anatomically wrong, and photos still win there (guide 2 step 4).

### 3. Scored critic rounds during blockout

**Now** `wildlife-art` reviews on request. There is no repeated scored loop.
**Evidence** In one review, a second instance scoring fidelity against the reference took an organic model from unusable to good in three rounds (about 30 minutes). It missed rigging and topology problems (KongchangAI). A planner–actor–critic paper reports the same gain (arXiv 2601.05016).
**Change** During blockout only: after each revision, send the critic the #2 scores, the overlay and the matched clay views with a fixed rubric (silhouette by station, joint directions, muscle volume from both obliques, the guide 4 face table rows). It returns the single largest mismatch. Stop at the #2 threshold, after three rounds, or at the existing two-failed-fixes rule, whichever comes first.
**Accept** Fewer of Cole's rejection rounds per animal than the bobcat and deer needed, at a total within budget.

### 4. Real field video for motion

**Now** Motion is checked against photos and generated pose sheets (guide 2 "When a pose looks wrong", guide 4 drinking).
**Evidence** Video input is new in 6.3. Neural4D suggests giving a reference clip and a preview and asking where a planted foot starts to slide. This is untested.
**Change** For drinking, walking and the pose Cole flags, save a short licensed or credited field clip of the species with the packet, beside the clay preview at matching camera and speed. Ask for the first frame where weight, joint direction or contacts depart from the clip, then verify that frame with the existing solver and neck checks.
**Accept** On one planted quadruped, the video comparison finds the frame the drinking review already found, or an earlier one.

### 5. Self-intersection check

**Now** `wildlife-neck.mjs` checks edge stretch and winding and says it "cannot detect every intersection".
**Evidence** The clearest gain over 6.2 was Astra writing its own script to find parts poking into each other, which renders hid (note.com).
**Change** In the studio replay, test each reduced mesh against itself with Blender's `mathutils.bvhtree.BVHTree.overlap` at rest, mid-bend and contact for each action, excluding neighbouring faces. Report face pairs grouped by region (ear into skull, foreleg into chest, antler into the neck, jaw through the lip).
**Cost** Grows with triangles times sampled frames. Fine offline at the per-LOD caps.
**Accept** Clean on the approved cougar at rest. Catches a deliberately buried ear.

### 6. Reliable captures

- Force a redraw (`bpy.ops.wm.redraw_timer(type='DRAW_WIN_SWAP', iterations=1)` or the Lab equivalent) and fix the camera before every live screenshot. Without it, captures can show a stale frame (dev.to).
- Purge orphan data (`bpy.ops.outliner.orphans_purge(do_recursive=True)`) between revisions in a live session, so old actions and shape keys don't leak into the next export.
- If a sandboxed Codex render crashes on EEVEE, use Cycles or Workbench for review renders (note.com reported this on macOS).

### 7. Protect live fixes from rebuild scripts

A rebuild script can silently overwrite fixes made by hand in the live session (Neural4D). Before any replay that rebuilds a mesh, save a numbered .blend and run `wildlife-workflow.mjs backup`, not only at milestones.

## Rejected

- **Image-to-3D meshes (Tripo, Meshy and similar) as the base.** Several sources recommend it. It breaks the blank-sculpt rule, gives no control over the sculpted face and neck loops, and its organic output is rougher than the cougar and bear process.
- **One turnaround sheet with four views.** Guides recommend it for consistency, but the runbook's one view per request anchored on the accepted side is the stronger version for building a model.

## Sources

- [note.com: Astra in Blender, checking for itself](https://note.com/tank_ai/n/n1ab57be0fd5b?hl=en)
- [KongchangAI: GPT-6.3 Astra in-depth review](https://kongchang.com/en/articles/gpt-6-3-astra-in-depth-review-god-tier-multimodal-capabilities-but-3d-and-hallucinations-remain-weak-spots)
- [Neural4D: two-view check](https://blog.neural4d.com/neural4d/gpt-6-astra-3d-modeling/)
- [VibeGamer: launch-day builds](https://vibegamer.io/blog/gpt-astra-6-3-blender-3d-modeling)
- [blenderai.org: 6.3 vs 6](https://blenderai.org/blog/gpt-6-3-astra-season-3)
- [dev.to: AI-run asset pipeline](https://dev.to/aleksandr_kossarev_e23623/ai-orchestrated-3d-asset-pipeline-from-jpeg-to-game-ready-glb-without-touching-blender-1akf)
- [arXiv 2601.05016: planner–actor–critic 3D modeling](https://arxiv.org/html/2601.05016v1)

## Offline trial

Run from the repository root with Blender 5.2.6 using
`nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 -P tools/wildlife_overlap_test.py`.

The cougar studio GLB returned zero body pairs and one head pair (5031, 5206) at rest. Moving one ear tip down 85 mm in memory produced 250 new pairs, all involving the moved region. The split UV seam fixture passed. The clean-rest criterion failed. Inspect the resting pair before drawing conclusions about the art. This trial measures detection only. No savings have been measured.

In an offline replay with tools on the Python path, import `crossings` from `wildlife_overlap`. Pass local XYZ points and indexed triangles for one reduced surface. Compute `rest = crossings(neutral, faces)` once and inspect `crossings(posed, faces) - rest` at halfway, contact and the suspect frame. Use identical face order and connectivity. Map the two face indices back to the mesh. Restart the baseline after reduction or topology edits. The BVH returns candidate intersections. Exact shared corners are excluded, so adjacent folds and coincident contacts can be missed. Completely enclosed parts and separate objects need other checks. Avoid dense masters because overlapping pairs can grow quadratically.

Keep camera and unsaved-edit safeguards in guide 4. Skip automatic orphan deletion. Reserve field footage with suitable usage rights for timing questions the existing references cannot answer. Defer outline scoring until cameras and poses match (the archived bobcat ClayBody view is oblique to side.png). Keep current effort and targeted second opinions until a controlled trial shows fewer revisions within budget. Avoid adding a critic call to every revision.
