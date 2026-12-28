# 0081 Lighter plants with distance at eye level, and shaders ready before they're needed

## Rules

- At eye level a plant's distance picks its model (`Flora.eyeCuts`, `pickLevels` in `plant-view.js`), at the sizes on screen where the usual view changes model (`setZoom`). Change one, change the other.
- Each plant is in exactly one batch: `batch.mesh` (close) or `batch.farther`. Anything that walks the drawn plants uses `PlantView.meshes(pool)`, or it misses the farther ones.
- Pools of blossom and fruit pass `bloom: true` and keep their real shape: their distant models are dots made for the view from above, and look like blobs from the side.
- Anything that draws an animal in the game asks `Fauna.shown(def)`. False means leave it out this frame; asking starts the build. An animal that changes look keeps its last one (`st.look`) until the new one is ready. Only the game's own page waits (`Fauna.waits`, as 0080): browser checks draw a new animal at once.
- `Actors.readyResidents` finishes the looks on the farm behind the loading screen, at most 8 seconds. `Actors.warmAnimals` then builds the residents' other looks 0.4 s apart, and on a computer the map's other kinds 1.5 s apart. A phone only downloads those. Don't build them back to back again, and don't warm guide portraits on a phone.
- Something drawn only at eye level goes in `Renderer.warmHidden`. The see-through view's faint coat compiles in the background too (`faintReady`, `look-through.js`).
- The costly part of `focus.js`'s fade runs only for pixels that can be inside the opening. Widen its test if the opening's formula grows.
- The six common plant materials use a second program without the lens discard or snow only while both effects are inactive. Match the thresholds in focus.js and snow.js, including fade-out. Keep both sets of uniforms on both programs because three.js reuses the last uniform table on a material. Warm both for visible plants in `Renderer.warmShaders`. Check `snow-cover-check`, `canopy-reveal-browser-check`, `lens-depth-browser-check` and `first-frame-profile`.
- Measuring: on localhost and 127.0.0.1 three.js reads every shader's log, which players don't pay. Serve on `[::1]` to see what they get. The iPhone simulator runs on the Mac's own graphics chip, so it shows how many stalls there are, not how long a phone's last.
- Checks: `plant-view-check`, `animal-idle-build-check`, `performance-diagnostics-check`; in a browser `eye-angle-browser-check`, `plant-view-browser-check`.

## History

2026-12-27. Cole found the game slow on his phone and computer after the visual work. Synced frames on an M5, the same saved Northwest farm, live release of 2026-12-17 (`082a81fb`) against this:

| Eye level, following | Phone size, High | Phone size, Fast | 1440x900 at 2x, High |
| --- | ---: | ---: | ---: |
| Elk | 11.5 to 7.4 ms | 6.8 to 6.5 | 16.2-17.3 to 11.0-11.4 |
| Deer | 14.1 to 8.9 | 9.3 to 8.1 | 22.7-23.4 to 13.4-13.6 |
| Cougar | 16.1 to 8.5 | 7.5 to 6.9 | 20.8-21.8 to 12.5-14.8 |
| Robin | 15.7 to 6.7 | 10.1 to 6.1 | 23.8-24.3 to 11.4-11.8 |

The view from above was level with that release (within about 0.9 ms either way). Plants were some 78% of an eye-level frame, all drawn with the close model out to the haze.

The other cause: each sculpted species has its own shader. The game built all of them, some 35, in the first six seconds of play, plus eye level's own when first used. Three visits by iPhones and a Mac in PostHog are too few to size it, but one iPhone's first ten seconds ran at 5 fps with nearly all of it waiting on the graphics chip. In the iPhone simulator's Safari, two runs before and three after: programs after 35 s 74 to 50-51, textures 45 to 18, animal shaders built during play about 36 to 3-4, frames over 50 ms in the first 5 s 3-4 to 0-2. Entering eye level can still have one long frame there (66-256 ms, 75-266 before).

2026-12-27. Ordinary play can skip the lens and snow code. A uniform branch alone still
leaves discard in the program, which can make hidden foliage expensive. The plain programs
share short and tall grass (wind strength is a uniform), and bark and small objects.
Four extra programs warmed on Northwest. Last loading step on two first visits took
439/432 ms before and 521/461 ms after. This includes scene building and varies with load.

High, M5, same paused Northwest save, fixed resolution, alternating synced draws. Desktop
2880×1800, two runs with varying machine load. Each column is milliseconds for the two runs.
The middle column forces the full plant shader on the new build to isolate the change.

| View | 082a81fb | Full plant shader | Automatic |
| --- | --- | --- | --- |
| Wide | 14.4 / 12.5 | 13.8 / 14.4 | 13.2 / 12.6 |
| Play | 17.7 / 17.8 | 20.4 / 19.1 | 18.5 / 15.8 |
| Near | 10.8 / 11.4 | 10.2 / 11.7 | 12.0 / 10.5 |
| Eye, deer | 27.6 / 25.6 | 16.2 / 17.1 | 17.4 / 17.5 |
| Pond (93,37), zoom 4.5 | 13.1 / 13.3 | 17.4 / 16.9 | 16.2 / 16.1 |

At 1624×750 on this Mac, play was 6.8 / 5.8 / 5.1 ms across those three builds or settings.
The reliable gain here is normal play. Eye level already benefited from distance levels.
Close views vary and the desktop pond still costs about 3 ms more than the December 17 release.
These are synced draws, not a phone GPU measurement or a guarantee of frame rate with simulation.
