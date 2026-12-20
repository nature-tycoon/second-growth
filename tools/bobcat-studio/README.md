# Bobcat studio

This is the offline studio for the PNW bobcat. The local workflow packet in
`tools/release-output/wildlife/pnw/bobcat` holds the four reference PNGs,
the isolated game in `sculpt/`, the proposed game patch and review evidence.
The approved game stays unchanged until visual approval.

Run from the project root. Use Python with numpy, scipy, scikit-image,
fast-simplification, trimesh, Pillow and xatlas. Build the master and three
reductions with `build.py`, then bake them with `coat.py`. The eye projection
uses the same centre and yaw as the sculpted cornea. If those change, check
both canthi against the portrait and profile. Frontal projection alone wraps
pale cheek markings into the outside corners. The optional clay.py and
proof.py scripts render offline studies.

Copy all three JS and PNG pairs into the isolated game's assets/bobcat
directory together. Measure in the lab, then run
`SCULPT_PYTHON=/path/to/python nice -n 15 node tools/wildlife-workflow.mjs studio bobcat`
from the original checkout. Save the incoming FaceReview.png as Previous.png
in the packet before revising the eyes to produce Eyes.png. The board layout
uses the macOS Arial fonts. Original and last approved are the same model.

For the walking pilot, compare against original twice. Check both ground
contact and the production shader stride fixture. Raising the feet by even
half a design unit loses contact samples. A slow phase cap can still slide
planted feet with correct sole height. The candidate fits the existing sprite
beat to the new stride and keeps travel speed unchanged. Inspect the stress
frames reported by check.mjs separately from the normal drinking pose.

## Drinking and face revision

The local bobcat.patch already includes this revision. For a studio still
on the initial portrait candidate (before the face revisions), apply drink.patch from the isolated game's root
once, then rebuild and copy the assets as above. This patch depends on the
bobcat skin in the lab. The old forward offset stretched a strip of skin between
shoulder and skull. Use the shared bendAt and neckBend arc with matching
rest-space shoulder and jaw weights. Keep the skull rigid. The edge probe
must move the foreleg roots with the chest. It measures a dip without the
extra crouch. A separate test checks muzzle height at the actual crouch
on every LOD. Inspect the rendered crouch for paw clearance and pinching.

Project the pupil in the forward gaze plane, fading into the angled socket
frame at the lid. Using the socket normal for both made the gaze diverge.

For Revision.jpg, retain the incoming NeckReview.png under pre-rig/ in
the packet, and capture the approved bobcat in the original checkout with
`node tools/animal-shots.mjs pnw:bobcat tools/release-output/bobcat-studio approved --models=close --sheet=rest,drink --views=side,quarter --no-bench`
at low priority before running the studio.

### Editable Blender study

Run portrait.py in the coat environment against the original master.ply
and locked references. In a fresh Blender Lab window set the Python variable
`packet` to the absolute packet directory and execute blender.py. This imports
the portrait, original shape, two embedded color attributes and the animated
Reach and Drink shape keys. Leave Original sculpt at zero for export. At
frame 1 it can be set to one with the previous color attribute for comparison.
Use solid shading with vertex color. The ground is Z=0, forward is +X and
one sheet unit is 3 mm. Frame 13 is the reach, 25–37 the hold and 61 rest.

Save a new packed revision at frame 1, back it up and export Master with
wildlife-master.py per guide 4. Check the PLY against portrait.npz face
coordinates before accepting a revision. Run views.py with the batch wrapper
on the saved file for the three portraits and dip sequence. These are Blender
shape keys only. The original game reductions and motion remain separate.
