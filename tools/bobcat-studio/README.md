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
