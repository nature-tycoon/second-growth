# Roosevelt elk · adult cow study

The local preview and game share the approved source. Use Python 3.9 with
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

The preview replaces a single moving cow with the close model. The studio
check measures three real exports separately.
Never use the production workflow snapshot to claim results for the studio GLB.

When a previous version is archived as cow-v1/Elk.html in the output directory,
run `nice -n 15 node tools/elk-studio/gait-review.mjs` to compare eight phases
per gait. Keep clip stride distances in sync with the Watch adapter. The contact
check independently pins the support windows and step length of each hoof.

Cole approved the female cow-v2-gait study after the walk and gallop revision.

Cole found both elk too wide from the rear (2026-12-21). slim() narrows the
finished mesh 12% from rump to ribs after baking and weighting, easing out by
the neck, hocks and knees. Tune narrower() in build.py and bull.py. The sculpt,
coat and motion stay as approved, and pack.py's tail cutoff assumes the 12%.

## Production export

After building the cow and the five stages in ../elk-bull-studio, run
```sh
python3 -B tools/elk-studio/pack.py
node tools/elk-studio/canter.mjs
node tools/elk-integration-check.mjs
nice -n 15 node tools/ground-stride-browser-check.mjs
```

The packer prefers the frozen cow-approved directory when present. A clean
rebuild uses the cow exports at the studio root. Commit the generated modules
and WebP coats together under assets/elk. Their UVs are specific to each
stage and level. The game needs no Python, local GLBs or studio harness.

The usual meshes and two rigs are synchronous. The herd keeps drawing at
usual detail until the requested close or far mesh arrives. Each level has
one instanced material per look and falls back to vertex colour until its
coat loads. Walk, gallop and the bull's call use 81 samples per clip, planar
joint transforms and four weights per vertex. Keep the order in pack.py
and the shader offsets in elk.js together. The game measures stride against
actual distance travelled and blends the fitted neck into its terrain-aware
muzzle target. The ground stride check reads the heels back from the GPU.

pack.py writes the pose data without the canter, so always run canter.mjs after
it. It re-solves the gallop's legs for a 1.6 m stride and appends 81 frames.
