# Canada goose (passing flocks, all maps)

`Goose-v05`, built fresh by Claude Code (2026-12-25) with the shared bird method in [robin-studio](../robin-studio/README.md), from seven free Google Gemini references (side, quarter, front, rear, from above, wing from the side, from below). Cole approved it on 2026-12-25.

The goose is one of `PASSAGE_SPECIES` (`js/data/bird-passage.js`): it only flies over, on `pnw`, `atlanta` and `weald`, and is not one of any map's roster. Its flocks, speed, height and `size: 25` are unchanged. The field guide shows it standing, so its rest pose is a proper one.

The packet is `tools/release-output/wildlife/pnw/canada_goose` in the main checkout (not in git). `./all.sh PACKET Goose-vNN` builds it, `./look.sh PACKET quick 2.5` is a quick look. Review tools are the robin's (`pnw:canada_goose`). `flock.mjs` pictures and films a flock of nine crossing a live map.

`form.py` holds every number, in side.png pixels. `face.py` shapes the bill and eye, `coat.py` the soft colours. Marks are drawn per pixel in `js/render3d/animals/canada_goose.js`.

## Rules

- The folder and data file carry the species' own key, `canada_goose`, so every shared tool finds them.
- The neck is a chain (`rig.sneck`, as the heron's). Its middle line is in two places that must agree: `NECK_LINE` in `form.py` and `sneck.line` in `canada_goose.js`. `fold`, `strike` and `alert` need one angle for every length, or the shader fails.
- `NECK_FROM` keeps the shoulders with the body. Without it the outstretched neck pulled up a hump behind it.
- `flap: 2`, so the wings are right up at phase π/4 and right down at 3π/4: the `strokes` set in `views.mjs` shows both at all three distances. `FAR_SINK` keeps the far wing's root below the back on the downbeat.
- The wings are drawn longer than the reference's, to a span of about 1.65 times the length (real: 127–185 cm across, 75–110 cm long). The belly is shallower than the reference's on purpose.
- Field marks: black head and neck, white chinstrap, pale breast, brown barred flanks and back, dark flight feathers, white belly end and a white U over the rump before a black tail. Wing tops stay plain: Cole's choice.
- `K` is in both `form.py` and `canada_goose.js`: change both.
- Triangles 1,696 far, 3,196 usual, 7,596 close (the old model: 3,448, 6,232, 9,296). `node tools/perf-guard-check.mjs --wildlife=canada_goose` counts a flock of ten over the view.
