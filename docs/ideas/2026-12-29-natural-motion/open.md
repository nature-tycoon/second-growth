# Natural motion · review

All nine sessions landed locally on `claude/ideas-natural-motion`. No push. Preview on port 8348 because 8347 was already in use.

## What to look at

- [Hollis Farm and the other maps](http://localhost:8348/). Does the gentler orbit feel comfortable through a chase? Try it before considering a fixed compass heading. Watch young deer in a clearing for repeated lines. Returning to a food patch or using a narrow trail is still possible.
- [Shoreline review](banks/index.html). Compare both angles of the main river, stock pond and beaver pond. Is the change strong enough? The shading softens the edge, but some straight stretches remain. I recommend a separate review of bank geometry if those still stand out.
- [Field guide](http://localhost:8348/dist/website/guide/), including the [bobcat](http://localhost:8348/dist/website/guide/bobcat/) and [cougar](http://localhost:8348/dist/website/guide/cougar/). All 489 entries were rendered with the batch's models. The separate pond-and-wildlife branch is outside this batch.
- Is 3× smoother on the farm where the leaves disappeared? If it still stalls, a copy of that farm would let us measure that exact mix of terrain and animals.

## Behavior decisions

- Cole chose to keep the existing escape when a walker loses half a tile of progress. It prevented trapping in the obstacle test, though two vole approaches out of 72 still touched the log.
- Cole approved the [woodland-edge recommendation](woodland-edge.md). Only real trees appear on playable land. Shrubs and grass soften the edge. Existing seed dispersal and growth rules remain in effect.

## Verification

The initial headless run passed 207 of 213 scripts. All six exceptions passed on rerun, including the unchanged performance limit, a standard 15-year succession run, primate movement, dam orientation, and two wildlife fixtures updated as described in S2. Browser checks covered watch controls, follow support, plant visibility and tool actions. In an 844×390 browser a real mouse click on a 12% Douglas-fir opened its growth panel instead of the ground one tile behind it.

The simulated 16 fps check originally stalled. The updated renderer reaches spring and matches a full rebuild after pausing. The same Serengeti flood required 53,829 tile redraws instead of 58,403 over 100 frames. This remains 7.2% above the repository reference of 50,208, inside the existing limit. The initial PNW Fast top-speed profile went from 57.6 to 58.8 fps and the longest frame gap from 100 to 66.6 ms. Machine load and animal counts differed. This does not establish a speedup or phone performance.

## Further ideas

- Animate a deliberate step over low, rotten wood where the animal's feet can clear it.
- Offer a fixed camera heading for players who prefer manual orbit.
- Briefly highlight a selected trunk in dense woods.
