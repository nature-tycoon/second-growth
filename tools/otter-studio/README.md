# Ripple • PNW river otter study

The PNW game uses Ripple v02 from assets/otter via js/render3d/animals/ripple.js. Other maps keep their original otters. The game uses aExt for the lowered skin and aExtN for its normals or the ear flag. Keep the ear roots in the shader aligned with the master when changing the head. The generated packet lives under `tools/release-output/wildlife/pnw/otter`. Use the verified Ripple-v02 Blender master to continue. It contains the welded skin, named River coat colour attribute, separate tapered whiskers and animated drinking keys. Its same-name PLY is the evaluated neutral Master skin in metres. The whiskers are exported separately by the reduction script for the close mesh only.

## Replay of the isolated review

Use checkout 20cd87d0 for steps 4 and 5. The historical stage.py patches the pre-integration renderer. For production checks use pnw-models-check.mjs and the [close view](http://localhost:8347/tools/animal-closeup-review.html?species=pnw:otter&model=close).

Run the workflow prep and baseline from the checkout first. Keep the four reference PNGs and the reviewed v02 motion lock (lock.npy) in the packet. Use new filenames for new milestones, never overwrite an earlier master. The offline environment uses NumPy, SciPy, scikit-image, trimesh, fast-simplification, xatlas and Pillow. For Blender use the project's Blender Lab and batch launcher.

1. Run field.py for the clay field, then pose.py. Inspect the projected poses and use pose.py lock once on a fresh accepted study. Run field.py final, pose.py and coat.py. The shared solver handles the trunk and hind joints. The very short front legs flex and compress while staying planted. A rigid muzzle reaches the waterline. Surface coordinates use the side plate in pixels, forward X and up Z.
2. Run lab.py via runpy.run_path in a dedicated, clean Blender Lab session. Inspect frames 1, 13 and 25 before saving the initial master. Run finish.py against v01 for whiskers and final colour. Run replay.py against the saved v02 master to verify all 16 samples. Export Master at frame 1 with wildlife-master.py and back up every matching pair with the wildlife workflow.
3. reduce.py starts with the welded v02 skin and builds the three atlases and meshes. The plate colours and motion weights use the original anatomical coordinates.
4. Prepare a private copy of the checkout under the packet's lab directory, excluding Git metadata and release-output. Link only the lab's tools/release-output/wildlife/pnw/otter to the packet. Keep lab/assets/ripple from the reduction. stage.py installs the preview adapter only in this copy. Run measure, verify and check in the lab. Run capture.mjs at low priority from the main checkout and board.py to compose the boards. Keep the alternate comparison views in rev3/frames.
5. The preview renders fixed phases through the game's close-up renderer. The water study varies depth using wadeOrSwim on a flat plane. The feeding study is a separate partial nod. The shader interpolates two endpoint positions, so the in-between poses approximate the six Blender keys. The preview has no live hunting, catch or social-play sequence. Verify those states, normals through motion, slope contact and interrupted transitions before integration. The sprite flag in the lab intentionally differs from the baseline. Keep production sources unchanged until Cole approves.

## Design sources

Original four ChatGPT plates for one dry adult female Lontra canadensis, using the approved cougar image for style only. Photo search references include the Beardsley Zoo otter on Wikimedia Commons and the Buffalo Zoo portrait of Cedrick carried by WKBW. No photo or existing animal mesh is included in the model.


## Why v02

Cole selected the earlier sculpt with the arched back and descending tail. Stance.py and long.py belong only to the archived v03 experiment. Running long.py would replace the selected geometry in the lab.

The old polish check measured the entire height of a posed tail as its thickness. It also treated an animation part as a fixed anatomical length. Check the trunk away from the joints and compare widths along the tail instead. See the [Missouri Department of Conservation field guide](https://mdc.mo.gov/discover-nature/field-guide/north-american-river-otter) for the taper. When a check contradicts the animal, inspect the measurement and correct the check before changing a reference-matched sculpt.
