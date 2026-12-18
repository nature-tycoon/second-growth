# Building an animal from photographs

Use this for a **standalone static study**. Keep it separate from live builders and preserve the last approved version. Read the animal-model checklist and decisions 0018 and 0069. Start a fresh thread and animal-cost tag per animal. Record usage after baseline, modeling and review.

## 1. Decide what must read at a glance

Write one sentence describing age, pose and expression. List three features that distinguish this species from its nearest lookalikes and one feature to soften for appeal. Decide how large it will appear on screen. Reserve an empty folder under `tools/release-output/` per iteration. Keep a copy of the generator, pinned dependencies, random seed, export, camera settings, review manifest and renders together. Never overwrite approved files.

## 2. Choose the references before sculpting

Collect two or three adult profiles, two head profiles, one straight face and a three-quarter portrait. Look for a rear view if changing hip width. Prefer neutral posture, level ground, visible feet and closed mouths. Use one additional photo as a final independent check. Record the Commons filename, photographer, licence and what each view can establish. Keep photos remote. Flag foreshortening, seasonal coat, motion and obscured landmarks. If two photos disagree, get another angle before changing the mesh.

Measure the original pixels. For a side view, register tail root, front of chest and ground using uniform scale and translation. For a head profile use nose tip and front ear root. For frontal faces level the eyes and scale by eye separation. Use the project's animal-photo-overlay page for integrated animals. For independent sculpts use a level orthographic render and the same landmarks. Never stretch one axis to fit.

| View | Compare | Guard against |
| --- | --- | --- |
| Side | Back to belly divided by back to ground halfway between chest and tail root, leg clearance, head carriage, tail curve | Fitting a crouch or including a leg in the belly measurement |
| Front | Eye line to nose versus eye separation, cheek width, chin below mouth, ear placement | Bead eyes, crossed pupils, permanent grin |
| Head profile | Forehead break, nose projection, throat and jaw line | Long dog muzzle or chin disappearing under the neck |
| Front and rear quarters | Chest width, hip mass, taper to ankles, paw contact | Thin thighs, shoulders pinched by a side-only fit |

Write down the largest mismatch and the feature that must survive fixing it. Numbers flag where to look. The subject and pose decide what to keep.

## 3. Build in passes

1. **Silhouette.** Set a ground plane and fixed cameras. Block in rib cage, pelvis, shoulder blades and skull. Place joints and paws before blending the limbs. Render neutral clay from the side and both quarters. Check negative space under the abdomen and between legs.
2. **Volume.** Blend the chest into the neck, thighs into the rump and tail into the spine. For an independent sculpt, locally sample smooth unions of muscle volumes, subtract ear cups and sockets, then extract one surface with marching cubes. Keep the grid fine around the face. Check both sides for lumps and accidental bridges.
3. **Face.** Shape the eye sockets, lids, bridge, cheek, muzzle and chin before painting. Check front, side and three-quarter at identical scale. Get a judgment on the expression before adding decoration.
4. **Coat.** Paint broad fields first, then restrained feature markings. Compare under the same light at portrait and intended game size. If removing the paint loses the species, revisit the shape.
5. **Export.** Preserve more vertices around lids and mouth during simplification. Reopen the exported asset. Check scale, winding, connected components, sealed surface for a unified sculpt, material colours, planted feet and triangle count. Compare renders before and after simplification. Keep the original generator so the next edit is reproducible.

Change one issue per review. Show Cole the first change when feedback repeats. Record what was accepted, rejected or uncertain. Keep the baseline, last approved and candidate under identical cameras, scale, pose, lighting and background. Add the live model as a separate control if its renderer differs.

## 4. Make the review board

Save a local `review.json` beside the renders. Each row needs one local image per version in order. Add rows for each view. Omit the approved column only when it duplicates the original. Use the exact Commons filename and set `original` for photos smaller than 960 pixels. Check the author and licence on the file page.

```json
{
  "title": "Cougar study",
  "versions": ["First sculpt", "Candidate"],
  "rows": [{
    "view": "Face",
    "note": "Compare bridge length, eyelids and chin. The photo crops the ears.",
    "photos": [{"file":"Cougar closeup.jpg","author":"Art G.","license":"CC BY 2.0"}],
    "renders": ["first.jpg","candidate.jpg"]
  }]
}
```

Run `node tools/animal-reference-board.mjs tools/release-output/study/review.json` with the actual manifest path. It writes board.html alongside the manifest. Serve with `python3 tools/serve.py` and open the board on localhost port 8347. Check every photo loads and every model label matches its file. Internet access is required for photos. Click a photo for licensing or a render for full size. This is a visual review, not automated landmark alignment.

## 5. Separate approval from integration

Ask whether the change fixed the named issue without making another view worse. A static pass does not establish animation quality, shader compatibility or frame cost. After visual approval, follow 0018 and 0069, the animal-model checklist, the [walk pilot](animal-pilot.md) and the project checks before replacing a game asset. Verify the usual and close-up variants and every affected species. Do not promote a study on triangle count alone.

## Cougar trial

Cole found the first standalone cougar chunky and disliked the face. Against the two Saguaro National Park camera traps, the first trunk filled too much of the space above the ground. At the central transverse slice the depth fraction went from 0.531 to 0.452 with nearly unchanged back height. The test used X forward, Y up and ground at zero, taking (maximum Y minus minimum Y) divided by maximum Y at X zero. Confirm the slice misses limbs and tail before reuse. The next sculpt kept the thighs full and gave the eyelids, nose bridge and chin more definition. The face remains a judgment call. Do not transfer the cougar ratios to another species.
