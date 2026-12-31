# 0080 Models download as a farm needs them

## Rules

- A Blender-built model's data never sits in a static `import` on the way from `js/main.js`. Name its file in `js/render3d/models.js` and read it with `model(name)` inside the function that builds the shape, not at the top of the file. `tools/model-loading-check.mjs` fails on a static import. Only the models every map uses load with the code (rocks, dead wood, nests, beaver dam, small built things, waterfall stones).
- A new sculpted animal: a bird or a small animal with a module of its own goes in `ANIMALS` by that module, which can import its data itself; an animal whose module the shared shader also imports lists only its data. Then name its sprite flag in `SCULPTS` (a bird needs only `birdSculpt`, its file's name; `Drake` or `Male` on the end is a second look in the same file).
- A new sculpted plant or building goes in its list in `models.js`: `TUFTS`, `SHRUBS`, `CROWNS`, `TREES` or `BUILDINGS`.
- Order: the map's land and the animals already on the farm before it opens (`js/main.js`), then the map's other animals during play (`Actors.warmAnimals`, one kind at a time), and never another map's.
- Anything that draws an animal in the game asks `Fauna.shown(def)` first (0081; it includes `arrived(def)`, which the interface uses), and leaves it out if not. Asking also sends for it, and again after a per-file delay if that failed. The guide's picture falls back to the drawn one, not kept.
- Only the game's own page works this way (`data-models` in `index.html`). In node, on the review pages and in browser checks (`openBrowser` sets `sgEveryModel`) everything loads up front, since those switch maps in one page. Something that measures or checks loading passes `everyModel: false`.
- After a release the game asks whether each file changed (`cache: 'no-cache'`) and asks about model data only if this browser holds it (`js/fresh-version.js`). Never go back to `reload`: it downloaded every map's models again at each release.
- Checks: `node tools/model-loading-check.mjs` (every look on every map names exactly the models it uses) and `node tools/model-loading-browser-check.mjs` (a late or failed model, and a map that needs none).

- Share a pending model request across startup, warming, portraits and drawing. Retry fetch failures twice at fresh URLs after 250 ms and 1 s. After that, a required startup model goes to Try Again. During play, skip just that file for 5 s, doubling up to 60 s after further failures.
- A lost WebGL context makes drawing return early. During startup wait up to 10 s for restoration before offering Try Again, and never mark the farm ready on a skipped draw. Check both cases with `tools/boot-recovery-browser-check.mjs`.

## History

2026-12-31. A failed ground import used to end startup immediately. The animal retry delay applied to all other species too, and the idle queue kept returning to the same failed look. Fresh URLs retry the named module. A browser that caches a failed static dependency may still need a page reload.

2026-12-27. The visual work took the code and models from about 2 to over 10 MB compressed, nearly all of it Northwest models, and every map downloaded all of it before opening. A new Northwest farm has 7 of the map's sculpted kinds on it, and the next new kind arrives some 40 seconds in.

Not done: packing the number lists more tightly. Delta-coded they would be roughly a third smaller (6.0 to 3.9 MB, estimated), but every model file and studio exporter would change. It is the next step if the Northwest's own download needs to shrink further.
