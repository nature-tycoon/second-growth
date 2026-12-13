# Cinematic graphics for Second Growth

Cole, 12 December 2026 — “I want the game to be truly beautiful to watch” and “the best graphics within the game as possible without making it so that people have slow gameplay.”

## Revised scope · 13 December

**Cole accepted the lighting pass and requested the two remaining shortlist sessions.** Cole wants the best visible return within both the frame budget and the time available for development. This section supersedes the original automatic sequence and speculative controls below. Keep the original briefs for reference. Do not start another long batch.

| Rank | Next candidate | Smallest useful change | Cost and reason to stop |
| --- | --- | --- | --- |
| 1 | [S5 lighting](briefs/s5.md) | Use existing sun and hemisphere colour and strength to lift shaded faces, protect bright water and separate near and distant woods. Compare dawn, noon and night. | Broadest reach. Require zero new passes, programs, draws or geometry. Reject washed-out light, a horizon seam or lost night contrast. |
| 2 | [S22 Watch composition](briefs/s22.md) | Score existing wide-shot candidates for water and woodland edges only at shot selection. Let quiet views settle. Preserve lock, Next and free camera. | No added rendering pass. Compare a minute of Watch with the same seed, including dense views. Reject extra camera churn, obstructed views or slow frames. |
| 3 | [S6a wetland stems](briefs/s6a.md) | Fix floating heads in the close pond study by joining stalk and head in one existing batch. Independent of S6. | Local visual defect, smaller reach. No extra draw or per-frame plant scan. Compare wind on and off, PNW and Sussex. |

S5 was compared with S4 in isolation. [S22](s22.md) and [S6a](s6a.md) are complete. See the [combined review](open.md). The other art experiments are parked, including meadow and canopy density, effects in the air, reflections, animal shader variants and portrait blur. New controls should appear only for working effects. S25 and S26 are one shared verification checkpoint for the selected changes before shipping.

Use one focused session per selected fix. Reuse S1 captures, one isolated browser, and a focused regression test. Run the relevant fixed profile before and after. Reserve broad map sweeps, repeated hardware comparisons and full release checks for the combined result or a specific regression. Keep a change only if a matched picture or moving shot clearly improves, existing modes are unaffected and timing holds. Treat repeatable regressions above 5% median or 10% p95 as a stop for investigation. A 60 fps cap can conceal cost, so compare synced draws too. The M5 results below cannot predict weaker graphics chips.

## Original design and backlog

### What we are trying to make

A weather front clears the valley. The last drops hit the pond. A cow elk steps through grass, the stems spring back and the first light reaches the tips of her coat. Distant firs are blue in the mist. You can tell the still water from the stream by how the trees break up on the surface. When the camera stops, the place keeps moving. At midday it should still look beautiful. On the reef the water does the work the air does here.

Keep the hand-shaped silhouettes, recognizable animals and quiet colours. Detail should tell the viewer something about season, shelter, light, moisture or the animal's activity. Compare against the same farm and camera with the effect off. Reject flickering, halos, noisy edges, grazing feet that disappear, grey fog over everything, puppet-like animation, white burn-out, permanent golden hour, equally busy bare and restored land, or a camera that fights the player. Check a moving scene as well as a frame.

## Scope and common decisions

- One batch on `codex/cinematic`, based on `origin/main` 6e7a6a30. Other agents have work in the primary checkout. All sessions work in the attached Cinematic worktree in sequence, commit locally, never publish. Each numbered brief is a standalone assignment. Read this plan and the relevant brief first. Record the result in sN.md and tick the row only when verified. A measured rejection counts as a decision, never as a shipped effect. If blocked, record why, continue independent sessions, revisit dependencies at integration.
- A fifth, explicitly chosen **Cinematic** level under Settings → Graphics → Detail. Automatic upgrades still finish at Sharp. No new account, download requirement, analytics event, saved-farm fields, new dependency, engine change, default quality change or automatic enrollment. Respect manual cap, battery, pointer type, wind, weather, shadows, time of day, reduced motion and saved choices. Give the player controls for expensive groups and explain reduced effects. Do not infer spare capacity from a GPU brand.
- Preserve Light, Fast, Balanced and Sharp. Aim for identical pictures, geometry, shader programs and draw counts there. No active added pass, whole-map scan, texture upload, geometry generation, camera behavior or new shader cost in these modes. Load expensive modules on demand. If optional code cannot load, keep the existing working picture. A graphics switch, a fresh save and switching farms must leave no stale meshes, timers or material patches.
- The simulation is authoritative. Never change a population, tick, diet, behavior, movement, habitat, light clock, random stream, save or hit area for performance or decoration. Use existing traits and real drawn anchors. No invented wildlife to fill a shot. Weather effects use the weather actually present. No paid assets or copies of other games. No changes to the website, field guide, film, live builds or shared release baselines.
- Highest priority is watching at close range. Overhead management must stay legible. Spend on a small neighborhood and visible subjects, then fade to existing far representations. The same viewpoint must look stable at rest, in motion, across a season and after rebuilding the world. No bright seams at map edges or features drawn through the ground, lens, water or animal.
- Preserve all eight places. Use Pacific Northwest as the initial art study. Check Sussex grazers and seasons, Atlanta wetlands, Chinandega coast, Serengeti open herds, Sumatra and Amazon forest pressure, and reef water/fish. Treatments depend on local conditions and plant or animal traits. A reef does not get a terrestrial meadow.

## What is already built

Audit of the code at the base, after the November aesthetics and December landscape work. The older [aesthetics plan](../../aesthetics-plan-2026-11-26.md) describes a number of issues subsequently fixed in [its sessions](../2026-11-26-aesthetics/plan.md). Do not implement its list again.

| Area | Evidence and constraints | Remaining opportunity |
| --- | --- | --- |
| Settings | `js/settings.js` stores preferences separately. `js/ui/ui.js` sets qualityChosen. `scene.js` applySettings uses 2×/1.5× caps on Sharp/Balanced and both have 2048 shadows. Light disables cast shadows and wind while preserving preferences ([0070](../../decisions/0070-ground-refresh-and-light-detail.md)). | A real visual difference above Sharp even on a 1× screen. |
| Frame cost | [0004](../../decisions/0004-ecosystem-performance.md), [October budget](../../performance-review-2026-10-23.md), [November player review](../../performance-review-2026-11-26.md), [December frame review](../../frame-rate-review-2026-12-10.md). Weak laptops have little room. Apple GPU timestamps can be misleading. The last review had only four gaming cards. [0059](../../decisions/0059-interaction-to-next-paint.md) keeps pacing off. | Measure the work and actual gaps, keep the existing 30 FPS Fast goal. Avoid lowering Sharp's cap or changing automatic promotion or input scheduling. |
| Light | `lighting.js`, `scene.js`, `atmosphere.js`, `backdrop.js` and `eye-sky.js` already have key/fill, per-map grade, moving clouds, moon texture, dusk, late start, snow, real light tints and a matched horizon ([0032](../../decisions/0032-real-moon-and-clear-sky.md), [0058](../../decisions/0058-horizon-backdrop.md)). [0065](../../decisions/0065-morning-valley-mist.md) pools mist in hollows. | Stronger separation of lit planes, soft penumbrae, grounding, directional light through actual gaps in cover. Never tint the whole canvas or change the film match. |
| Shadows | `fitShadow`, `shadowsStale`, `plant-shadows.js` cache PCF and cull casters separately. Vendored Three uses radius with a small sample count. Plant contacts stand in when cast shadows are off. Animal blobs, baked AO, rim and leaf wrap already exist. | Close contact and indirect light with tight footprints. Start with existing PCF. Avoid doubling full blobs, a second cascade or a global AO pass. |
| Vegetation | `flora.js`, `plant-materials.js`, `plant-view.js`, `tree-impostors.js` already have tuft pools, forest floor, edges, wind, crown tints, bare branches, leaf-out, shadow proxies and card fallback. [0022](../../decisions/0022-far-vegetation-by-screen-size.md), [0042](../../decisions/0042-tree-impostors.md), [0046](../../decisions/0046-plant-growth-on-the-gpu.md), [0051](../../decisions/0051-leaf-out-by-the-day.md). | Small repeatable patches of fine detail locked to the land. Keep existing tree scaffold, branch supports, far models and edit replay. |
| Water | `terrain-materials.js`, `water-build.js`, `creek-ribbon.js` already draw sky on waves, visible beds, silt, foam, directional flow, caustics, rings, shoals, waterfalls, mist and ice. Separate reef shading and sea surface. [0034](../../decisions/0034-water-and-wetlands.md), [0048](../../decisions/0048-water-and-elevation-model.md), [0050](../../decisions/0050-waterfalls.md), [0055](../../decisions/0055-creek-ribbon.md). | Reflected local trees, disturbed surface around real bodies, more depth in shallow beds and moving water. Keep water quality informative, no change to depth, fish, shadows, shore or the player's tools. |
| Wildlife | [0018](../../decisions/0018-animal-close-up-shading.md) encodes occlusion and shine in normal length. `animal-lod.js` uses close models above 64 CSS pixels. Coats, eyes, markings, ear moods, chewing, slope pose, seasonal coats and many movement beats exist. [0069](../../decisions/0069-animal-model-reviews.md) covers shape changes. | Surface, light and subtle draw-only motion. No new vertex attribute, no shape refit, body baseline or palette change. Do not change collision, motion or pose authority. |
| Weather | `scene.js` drawFX and `ambience.js` already draw dust, leaf fall, petals, pollen, splashes, wakes and fireflies overhead. The eye camera skips the 2D layer. `eye-sky.js` has rain and snow, `pollinators.js` has bees and butterflies. | Fill eye-level gaps with small depth-tested effects, avoid duplication and arbitrary density. Place glints near actual plants. |
| Watching | [0020](../../decisions/0020-watch-mode-and-eye-level.md), [0021](../../decisions/0021-watch-pace.md), [0040](../../decisions/0040-depth-based-lens-hole.md). `ui/watch.js` already chooses interesting behavior, drifts, follows and pulls wide. `eye-camera.js` already rides behind the animal. | Better choice of scenery, shot duration, stillness and angle. Keep manual orbit, walk, locks, species, Shuffle, keystone moments, time-lapse and speed restoration authoritative. |

## Architecture and failure policy

1. Keep renderer settings as the owner of the requested level. Reuse the two-second p75 real draw windows in autoResolution. A cheap optional path distinguishes requested, active and reduced detail. Consecutive slow windows shed expensive effects first, then return to Sharp-equivalent work if needed. Do this before ongoing dynamic pixel reductions. Continue existing automatic resolution and emergency shadow protections after shedding. A pause in measurements or a tab stalling cannot count as consecutive windows. Clear on deliberate re-selection, never silently change the chosen setting, never cycle shaders every few seconds. No change to automatic quality for any other level.
2. Keep opt-in work out of ordinary startup and shader programs. Use a small renderer-owned entry point for optional resources. Prefer one lazy import on selection, with a stale-request guard. Hook only existing settings, pre-draw, world reset and context lifecycle where needed. A failed load, context loss or unsupported capability must leave ordinary rendering usable. No import from simulation into a new simulation loop. Work with ordinary Three materials and explicit ownership. Use a dedicated material variant or scoped patch only where the simpler constant adjustment fails. Restore the previous cache key, uniforms and material when off. Test switches with prewarmed and newly-created models. Avoid variants that force recompiling the whole scene.
3. Bound optional effects by nearby tiles, distance, projected size, relevance and explicit maxima. For local meshes, batch per material, no per-blade draw call, no added casters, no stream of allocations or synchronous GPU readbacks per frame. Reuse scene time, real terrain height and water surface, mist, cloud, focus, shade and snow. Fades at the edge of a patch must be spatially stable. Refresh in small slices after changes, never resurrect removed plants or stale water. Invalidate on world changes and clean up on quality change. Preserve occlusion and transparency ordering. Keep the camera independent from culling and shadow proxies.
4. No blanket postprocessing pipeline. Three's offscreen path may bypass the game's custom tone map and sRGB fog. Start with surface lighting, atmospheric scattering and physical silhouettes. For distant focus, test a depth-aware method restricted to eye-level portraits, preserve the near subject, tracking depth pass, captures and UI. If an experiment cannot preserve the image and timing, remove it and document the measured alternative. No fake vignette blur. No full second scene render per pond. No shipped dead toggles.
5. Editing protocol for each fresh session — run `node tools/impact.mjs <files>`, read AGENTS, Rules of the affected records and testing/perf checklists, inspect the current tree including earlier sessions. Write the smallest change and a regression test that would have caught a broken version. Cross-cutting, water, movement and terrain work gets a regression review before and after. Respect [animal review](../../decisions/0069-animal-model-reviews.md) for any change to a builder, all affected species in three views and three versions, pause repeated faults for Cole. No animation change to movement without before/after motion sweep. Use the existing naming conventions for browser vs headless checks.
6. Each assignment is independently revertible. Shell in the isolated worktree. No shared checkout changes. Run one heavy job at a time, Chrome at nice 15 in a disposable profile, no player tab reload. Before commit check status, diff and staged diff. Include focused test(s), rationale and sN.md with done, measurements, limitations, open questions, ideas and next dependency. Follow with an integrated headless suite and browser checks. Do not hide a failed test, update an art baseline without review or publish this branch.

## Evidence and acceptance

- **Reference** — pin both landscape and run seeds, actual animal positions, camera, day, time, weather, wind, animation time, viewport, pixel ratio, shadows and resolved buffer dimensions. Use a staged restored PNW pond, woodland edge and elk at dawn, the same place in full daylight and a true eye-level view. Additional stress views include wide Amazon or Sumatra, meadow, underwater, snow, night, rain, close herd and a pan/zoom. Label staged images. Keep repeatable tooling and small results in the repo, generated pictures and large logs under ignored tools/release-output. Present the final comparison locally.
- **Measure before judging** — save a Sharp and Fast baseline before feature code. `node tools/perf-guard-check.mjs` covers counts only. Use `PLAY_SETUP='R.autoRes=false;R.setRes(1)' nice -n 15 node tools/play-profile.mjs pnw high 3` and the same with cinematic and fast. Use PLAY_VIEWS for focused probes, PLAY_ROOT for the base, PLAY_SETUP for forced mist. Separate direct fixed runs from an adaptive soak. On Apple, synced is CPU draw + GPU, never call it GPU. Include the effect-heavy views, where an average play scene may miss the change. Check load and power. Alternate repeated pairs when noise is significant. Do not treat a slow shared-Mac run as a lower-end GPU test.
- **Performance targets** — preserve the reference budget on existing modes (simulation 3 ms normal, 10 ms top, CPU draw 8 ms, GPU 11 ms, slowest normal frame 33 ms on reference hardware). As a diagnostic aim for under 5% steady median and 10% p95 unrelated regression, investigate any repeatable difference. No new programs or calls on the ordinary path. Aim for 60 when available, sustained 30 with p95 intervals ≤50 ms on capable hardware. Cost the whole combination, not each effect in isolation. Prefer a bounded additional ~2 ms CPU and ~4 ms GPU for all extras combined at 1440×900 DPR 2, subject to real headroom. These are design targets, not a hardware guarantee. Lose extras before smoothness. No silent cap or lower-than-reported resolution.
- **Visual tests** — compare equal-sized images and a moving sequence. Check dawn/day/night, shallow vs deep, bright and shaded faces, sun behind and in front, storm, bare ground vs restored, pause/resume, no shimmer on pans, motion near borders, no detached blades or clipped reflections. Verify the normal horizon, eye fog, silhouette through foliage, tracking fish, rain and snow switches, shadows off, capture and time-lapse. Tune by what the image shows rather than chasing pixel differences.
- **Robustness** — cold boot, saved preference, setting off and back on repeatedly, reset, stale module resolution, disabled features, a new farm, context restoration, switching during a slow window, hidden tab and interrupted frame gaps, unsupported or software rendering. Compare headless deterministic state, same RNG and no increased species-name checks. Check menus at desktop and 844×390 landscape in English and Spanish. Never infer a phone GPU result from emulation.
- **Integration** — run existing coverage named by impact, the full headless suite for hubs, affected browser suites, first-frame and input probes, paired fixed and adaptive profiling, visual boards. List raw comparisons, remaining uncertainty, measured rejections and outstanding taste decisions in open.md. Leave a worktree preview on a separate port. No push or PR.

## Session queue

Use the revised shortlist above. Remaining unchecked rows are reference briefs only. Each link is a self-contained work order read with this plan. Size includes experiment and verification. Execution uses the current Codex model in fresh sessions.

| Status | Brief | Depends on | Size |
| --- | --- | --- | --- |
| [x] | [S1 · Reference scenes and baseline](briefs/s1.md) | — | L |
| [x] | [S2 · Cinematic preference and safety fallback](briefs/s2.md) | 1 | L |
| [x] | [S3 · Shadow softness](briefs/s3.md) | 2 | M |
| [x] | [S4 · Local ambient occlusion](briefs/s4.md) | 3 | M |
| [x] | [S5 · Bounced light and moonlit contrast](briefs/s5.md) | 3 | M |
| [ ] | [S6 · Meadow density](briefs/s6.md) | 2 | L |
| [x] | [S6a · Floating wetland heads](briefs/s6a.md) | 1, 4 | M |
| [ ] | [S6b · Shrub leaves and flower attachment](briefs/s6b.md) | 1, 6 | M |
| [ ] | [S7 · Forest floor](briefs/s7.md) | 6 | M |
| [ ] | [S8 · Canopy shape](briefs/s8.md) | 6 | L |
| [ ] | [S9 · Wind and animal passage](briefs/s9.md) | 6, 8 | M |
| [ ] | [S10 · Sunlight in mist](briefs/s10.md) | 5, 8 | L |
| [ ] | [S11 · Highlight glow](briefs/s11.md) | 5, 10 | M |
| [ ] | [S12 · Pond reflections](briefs/s12.md) | 2, 5 | L |
| [ ] | [S13 · Shallows and running water](briefs/s13.md) | 12 | M |
| [ ] | [S14 · Wakes and rain impacts](briefs/s14.md) | 12 | M |
| [ ] | [S15 · Animal coat texture](briefs/s15.md) | 2, 5 | M |
| [ ] | [S16 · Plumage](briefs/s16.md) | 15 | M |
| [ ] | [S17 · Eye highlights and resting motion](briefs/s17.md) | 15 | M |
| [ ] | [S18 · Wet coats and cold breath](briefs/s18.md) | 15, 17 | M |
| [ ] | [S19 · Eye-level seasonal air](briefs/s19.md) | 2, 10 | M |
| [ ] | [S20 · Rain, dew and winter detail](briefs/s20.md) | 19 | M |
| [ ] | [S21 · Dust and waterside life](briefs/s21.md) | 19 | M |
| [x] | [S22 · Landscape direction](briefs/s22.md) | 2 | M |
| [ ] | [S23 · Wildlife cinematography](briefs/s23.md) | 22 | L |
| [ ] | [S24 · Portrait focus](briefs/s24.md) | 23 | L |
| [x] | [S25 · Map and lifecycle polish](s25.md) | Shortlist | L |
| [x] | [S26 · Performance acceptance and review](s26.md) | 25 | L |

## Extra checks from the pre-implementation review

- S2, S25, S26 — prove Cinematic is actually active. `play-profile` starts measuring after boot and growth, possibly after an automatic fallback. Fixed comparisons must wait for a successful module load and record the effective level, groups and drawing buffer at both ends. Some existing browser checks explicitly use Fast. Run a real integrated Cinematic scene as well. Keep shader compile errors visible in checks even when runtime recovers.
- S2, S25 — trigger Then & Now, switch to Light during a load, lose and restore the context, switch farms and revisit a species. Check material cache keys, world-dependent textures, mesh counts, shared uniforms, shadow radius and all pending jobs. Exercise import rejection and shader failure.
- S6–14 — cover a felling and a water-only edit where `w.hv` stays constant. Invalidate after the renderer publishes a changed patch. Verify Undo and compare with a full rebuild. Respect flood and shoreD ribbon clipping. Fish are readable beneath the surface.
- S9, S14–21 — stop world time while an effect is active and keep moving the camera. No new emission, settling, drying or blink until unpaused. For the same frame times keep identical simulation RNG and `game.todU`.
- S23–25 — explicitly inspect the real lens (some lens tests use stand-alone meshes). Include a held meal, brood, trunk, swimming subject and grass. Camera stays at least 0.3 tiles off the land and on the correct side of the sea surface.

S1 exposed floating heads and detached blossom sprays on the unmodified pond. These get separate S6a and S6b sessions, bringing the original 26 assignments to 28.
