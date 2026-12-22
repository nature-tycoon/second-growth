# Roosevelt elk · mature bull

Approved source for the production bull. The female study was approved at 127b6131. The bull uses
its own profile, depth, limbs, head, mane, coat, antlers, jaw and joint fit.
The female studio exports both via the same two-link gait solver, texture
baker and GLB writer. No game source imports the studies.

Use the female studio Python environment and run from the repository root.

```sh
for stage in bare v1 v2 v3 hard; do
  nice -n 15 python3 -B tools/elk-bull-studio/bull.py "$stage" || break
done
node tools/elk-bull-studio/check.mjs
nice -n 15 node tools/elk-bull-studio/review.mjs
nice -n 15 node tools/release-output/elk-bull-studio/game-review.mjs
python3 tools/serve.py 8386
```

Use a fresh localhost port for game.html. The pages live in
tools/release-output/elk-bull-studio. Elk.html uses a stage picker that links
the five standalone exports. Bugle is on the hard rack page. Use --cached
only for unchanged sculpt fields. Build bare, v1, v2 and v3 without it: the saved
master rounds its vertices, which reorders the reduction and shifts their coats. The script checks for a single watertight
surface without tunnels after reduction. A connected mesh alone can hide
an antler touching an ear, particularly in velvet. Check each stage separately.
The JS check tests ground contact, step error and skull-relative antler
motion on all 15 exports. Neck compression still needs visual inspection.

The study substitutes one close bull in the autumn Watch fixture. Production
still owns the herd, calendar, movement, selection, and unsupported states.
See ../elk-studio/README.md for the game export and checks.
The generic wildlife checker reads the existing production looks and the cow
packet. Bull review material is under tools/release-output/wildlife/pnw/elk/bull.

Cole approved the mature bull and requested integration of both sexes.
Keep all five seasonal builds and the approved cow as export sources.
