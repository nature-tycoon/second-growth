# Barn swallow (passing flocks, five maps)

`Swallow-v03`, built fresh by Claude Code (2026-12-25) with the shared bird method in [robin-studio](../robin-studio/README.md). Approved by Cole on 2026-12-25. The body and face follow a Google Gemini side view. Its above, below, front and rear views came later and were used to check the finished model; Gemini drew the wings too short (1.3 times the body), so the wings and tail follow a real bird's published measurements (17 to 19 cm long with the streamers, 32 to 34.5 cm across).

The swallow is one of `PASSAGE_SPECIES` (`js/data/bird-passage.js`): it only flies over, on `pnw`, `atlanta`, `chinandega`, `sumatra` and `weald`. Its flocks, speed, weave and `size: 11` are unchanged. The field guide shows it standing, so its rest pose is a proper one.

The packet is `tools/release-output/wildlife/pnw/barn_swallow` in the main checkout (not in git). `./all.sh PACKET Swallow-vNN` builds the master, its PLY and the three levels (1,500 / 3,000 / 7,200 triangles). The board at its end stops with "Cannot read 'quarter.png'" while those references are missing; everything else is built by then. `form.py` holds every number, `face.py` the bill and eye, `coat.py` the soft colours; the crisp marks are drawn per pixel in `js/render3d/animals/barn_swallow.js`. `../canada_goose-studio/flock.mjs map:barn_swallow OUTDIR` films a flock on a live map.

## Rules

- It is the North American bird (`erythrogaster`) on every map: warm buff below, a narrow breast band thinner in the middle. Weald's and Sumatra's own races are whiter below, and Weald's has a broad full band; one model serves all five.
- It must not read as a swift (all dark, stiff sickle wings), a martin (short tail, white rump or all blue) or a cliff swallow (square tail, pale rump).
- The thighs start deep in the flank and flare into it. Set shallow, they hung under the belly like separate cones (Cole, 2026-12-25).
- `TAIL_FORK` in `form.py` gives the fork and the streamers, `TAIL_ID` numbers the tail feathers so the coat can put a white spot on each inner web, `WING_EDGE` cuts the feather ends to one clean trailing edge. All three are in `parts.py`, off for every other bird.
- The fork's lengths (`TAIL_FORK`) are written again in `barn_swallow.js` for the spots; the back's edge, breast band and throat are in both `coat.py` and `barn_swallow.js`. `K` and `SOLE` are in both `form.py` and `barn_swallow.js`. Change both.
- The blue was judged on the live map: any greyer and the bird flew as a black cut-out. The sheen on faces that look up at the sky (`rig.skyward`) gives the gloss.
