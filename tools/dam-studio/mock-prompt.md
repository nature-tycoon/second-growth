# Beaver dam mock prompt

Written for image generation with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only, as for the barn (`tools/barn-studio/mock-prompt.md`).

Form: Commons photos of real dams (search "beaver dam sticks downstream") show a long low bank; on the downstream side pale peeled and grey sticks slope down from the crest toward the water, mostly along the flow and crossing at angles; the top is ragged. [Mud is packed on the upstream side](https://en.wikipedia.org/wiki/Beaver_dam), and it is the pond side that is smooth.

It replaces `dam` in `js/render3d/geometry/features.js`, 248 triangles: a mound about 1.05 long and 0.55 across with the crest at 0.16, repeated side by side and stretched in height as the dam grows.

## Three-quarter view from downstream (Gemini, 2026-12-25, gives `mock-dam.jpg` after one correction)

Create one landscape image: a stylized 3D game model of a short straight piece of beaver dam, three-quarter view from slightly above, on a plain grey studio background. Match the soft, rounded, matte, simplified style of the cougar picture, but show only the dam. A long low bank, much wider than tall. Chunky peeled tan and weathered grey sticks slope down the front face, jammed together at angles. Smooth dark mud packed along the back. Slightly uneven top. Both ends cut off flat, so another piece could join on. Few, large, clear sticks. No water, no beaver, no grass, no text.

Correction, in the same chat (the first picture was a tall mud block with forked sticks leaning on it):

Same style and view, but make the bank half as tall with a gentle front slope. Lay more sticks at low, flat angles in a tangled overlapping pile that hides most of the mud on the front and pokes unevenly over the top. Straight peeled sticks, few forks. Mud shows only at the back.

Right: a low bank under a jammed, overlapping pile of tan and grey sticks lying flat, ends poking unevenly over the top, dark mud behind, flat ends that could join.

Wrong, to fix in the build: about 40 sticks, too many for 248 triangles (about 20 larger ones, no forks or grain); some tan sticks too orange (paler, greyer); many sticks lie along the dam (turn more to slope down with the flow); still a little tall and blocky (lower, rounder back); sticks end neatly at the cut ends (let some cross the joint, so a row of pieces doesn't show seams).

Status: approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`: before on the left, after on the right); Cole approved the finished dam the same day.
