# American black bear study

The PNW bear uses the rounded-ear studio geometry and coat. After building,
run `python tools/bear-studio/pack.py` to refresh assets/bear. The game uses its
instanced gait, ear, rest, swimming and neck poses on all three skins. The
standalone preview below plays the original studio clips. Run from
the repository root using Python 3.9 with tools/cougar-studio/requirements.txt.

```sh
python tools/bear-studio/build.py
nice -n 15 node tools/wildlife-workflow.mjs studio bear
nice -n 15 node tools/release-output/bear-studio/game-review.mjs
python3 tools/serve.py 8367
```

Open /tools/release-output/bear-studio/Bear.html or game.html on localhost
at that fresh port. The game study uses the cougar studio's preview template.
Keep the preview on its own origin for save isolation. Review uses the earlier
local wildlife packet for stills if available. Use --cached only for coat or
motion edits that leave master.ply unchanged.

The four cached ChatGPT views in tools/release-output/wildlife/pnw/bear/
define one summer adult. See that packet's states.md for field credits and
budget.json for simultaneous visibility. Coordinates come from the 480 by 320
profile with width from the front and obliques. The sculpt joins mirrored
limbs, trunk, ears, tail and head before reduction. Eyes, nose markings and
claws use the coat atlas. The studio loader ignores inverse bind matrices
and calculates its own from the rest pose. Keep both in sync.

The command above writes FaceReview.png, NeckReview.png and neck.json. It checks closed neck edges and agreement of split vertices and renders the most distorted close-up pose in clay and coat. Inspect apparent compression visually. The level check samples 80 poses per action on each export. It checks vertical
extrema, not planted-foot slip or terrain. The preview substitutes one tracked
animal with the close rig, and falls back to the game model for swimming and
rest. The separate lower-detail exports are not selected by that preview.
Production needs a pooled animation path, full state and terrain checks and
matched performance profiles before integration. Do not ship the preview hook.

The face bake requires the original 1536 × 1024 front.png in
tools/release-output/wildlife/pnw/bear/. The portrait supplies pigment on
forward surfaces. The crease on the side follows the sculpt. The face board also uses quarter.png and side.png and adds a previous column when pre-ears captures exist.
