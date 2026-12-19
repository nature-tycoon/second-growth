# Roosevelt elk · adult cow study

Local approval preview only. The production herd is unchanged. Use Python 3.9 with
the dependencies from tools/cougar-studio/requirements.txt and run from the root.

```sh
python3 tools/elk-studio/build.py
nice -n 15 node tools/wildlife-workflow.mjs studio elk
nice -n 15 node tools/release-output/elk-studio/game-review.mjs
python3 tools/serve.py 8386
```

Open /tools/release-output/elk-studio/Elk.html for static views and clips
or game.html in that directory for the Watch comparison on a fresh loopback
origin. Keep this off the main game port to isolate saves. The review boards
use the four local plates and production stills under
tools/release-output/wildlife/pnw/elk. Use --cached only if master.ply
matches the field. The coordinates follow the side plate at 2 mm per pixel.
The signed distance field, palette, anatomical pivots and skin weights are new.
The exporter, two-link solver and review harness reuse the bear studio's generic
machinery. The GLB loader, viewing page and game shell come from cougar studio.

The preview replaces a single moving cow with the close model. A production
conversion still needs instancing and LOD selection, the full behaviour set and
mixed-herd profiling. The studio check measures three real exports separately.
Never use the production workflow snapshot to claim results for the studio GLB.

When a previous version is archived as cow-v1/Elk.html in the output directory,
run `nice -n 15 node tools/elk-studio/gait-review.mjs` to compare eight phases
per gait. Keep clip stride distances in sync with the Watch adapter. The contact
check independently pins the support windows and step length of each hoof.

Cole approved the female cow-v2-gait study after the walk and gallop revision.
Preserve this version for the bull comparison. Approval covers the visual
study only. The production herd has not been converted.
