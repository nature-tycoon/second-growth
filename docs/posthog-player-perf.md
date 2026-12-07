# Looking up a player's performance in PostHog

Analytics go to PostHog project 630638 ("Default project", UTC).

Player ids that Cole pastes from feedback are **distinct_id** values, not person ids or session ids.

## Lag reports

Query that distinct_id's `perf_sample` events over its play window. Each one carries `fps`, `slow_frames_pct`, `quality`, `res_scale`, `pixel_ratio`, `shadows`, `triangles`, `draw_calls`, `zoom`, `gpu` (for example "Intel HD Graphics 620"), `batched_plant_instances`, `renderer_revision`, `target_fps` and `on_battery`.

Read `fps` against `target_fps`, the frame cap the game allowed itself (30 on touch screens, on battery, or by setting; 60 otherwise): 29 fps under a 30 cap is keeping up. `on_battery` is null where the browser won't say (Safari, Firefox). Both arrived with the first stamped release after 2026-10-24.

From then on `renderer_revision`, and the `release` property on every event, is the release: the commit date and short hash (`2026-10-25-abc1234`), written into `js/release.js` by `tools/stamp-release.sh` in the deploy workflows. Local copies read `dev`. Earlier samples carry hand-set labels (`low-end-1`, then `plant-view-cache-1` from 2026-10-14 until this change).

From 2026-11-22 (creeks-fps, session 8) `perf_sample` also carries `work_p75_ms` (the slower frames' processor work, the 16 ms test `autoQuality` makes for a frame rate held to 30), and `sample_s` (seconds of drawing the sample covers: `shadow_redraws / sample_s` is redraws a second). `gpu_frame_ms` comes from the browser's GPU timer: on Apple chips under Chrome it read 3–9 ms with nothing drawn, so it is not the chip's work there (Safari gives none). From 2026-11-23 the game ignores it on Apple chips when deciding a step up (`auto_quality` then carries `gpu_ignored: true`). `software_render_notice` (`gpu`, `browser`) is the one notice ever telling a player whose browser draws without the graphics chip how to turn hardware acceleration on; `battery_hint` (`fps`, `gpu`) the one notice ever that plugging in would help, after two minutes under 20 FPS on Fast on battery. `quality_hint` (with `quality`, `fps`, `work_ms`, `gpu_ms`) is the one notice ever suggesting Fast to a player whose chosen Sharp or Balanced ran under 20 for a minute.

From the release after 2026-11-26 (performance review 2026-11-26, items 1–3):
- `draw_<part>_ms` and `draw_<part>_p95_ms` split `cpu_render_ms` into its parts (`DRAW_PARTS` in `js/performance.js`): `camera`, `ground` (ground repaint and water patches), `plants` (plant region rebuilds), `overlay`, `impostors` (tree-card bakes), `animals`, `plant_view` (choosing and batching plants in view), `shadows` (choosing casters), `effects` (rain, snow, fireflies, leaves) and `other` (light, sky, follow camera, lens, sea surface); with `cpu_submit_ms` they add up to `cpu_render_ms`. The p95s show which part makes the spikes. Firefox and Safari time to the millisecond, so their part means are rough.
- `refresh_hz`: the screen's refresh as the frame loop measured it; null until it has seen ~10 refreshes, when every frame takes over 60 ms, or when frames overrun every refresh so the estimate is only the drawn interval (it is sent only when at least as fast as the cap). The loop now draws on every k-th refresh, the fewest that keep within 1.3× the cap (`createFrameLoop`): a 75 Hz screen runs at 75 for a cap of 60 (was 37.5) and 37.5 for 30 (was 25); 100 Hz at 30 runs 33 (was 25); 144 Hz at 30 runs 36 (was 28.8); 90 and 100 Hz at 60 stay at 45 and 50, as before.
- `slow_frames_pct` counts a frame as slow when it is over 34 ms *and* over 1.5× the loop's frame interval, never past the cap's own interval (`slowFrameMs`). At 60 that is unchanged; held to 30 it is 50 ms. Before, a frame rate held to 30 read about 15% slow on strong chips from timing jitter alone (1.5% at 60), so capped players' `slow_frames_pct` before this release overstates their stutter; don't compare it across the change.

`triangles` and `draw_calls` before the 2026-11-22 frame-rate change (idea batch creeks-fps, session 7) are unreliable: three.js reset its counters in each render call, so the lens and tree-card passes after the main view left many samples at 0 triangles and 1–10 draws. From then on they count the whole frame.

Also look at `auto_quality` (its `reason`: `graphics_chip` or `slow` for a step down to Fast, `room` for a step back up, `undo` when a step up proved too much; from 2026-11-22 also `work_ms` and `gpu_ms`, the slower frames' processor and GPU time that decided it, and on a step up `capped`, true when the frame rate was held to 30 and the step was judged by that work, plus `base_dpr`; see `Renderer.autoQuality` and [fps-plan](ideas/2026-11-22-creeks-fps/fps-plan.md)), `setting_changed` and `tool_used` (tool, tiles). Device details come from `$os`, `$browser` and `$screen_width`.

## Interaction to Next Paint (INP)

`$web_vitals` (PostHog's own, on since before 2026-11) carries `$web_vitals_INP_value` once per page, when the page is hidden: the slowest click or key of the visit (one in 50 ignored), from the input to the next paint. It says nothing about which interaction it was. Take a percentile (p75, as Google does), never a mean. On 2026-11-27, 30 days: desktop p75 606 ms (p50 256) on secondgrowth.earth, 644 on itch; phones 560; by map Sumatra 1632, reef 706, PNW 494. Google calls under 200 good and over 500 poor.

From the release after 2026-11-27 (idea batch flight-cats, session 4; `js/interaction-latency.js`, [0059](decisions/0059-interaction-to-next-paint.md)):
- `slow_interaction` (up to 6 a session, at 300 ms or more): `interaction` (what was touched, a markup name: `btn-goals`, `stat-species`, `toolbar:cat=plant`, `modal-root:a=lapse`, `map:plant` for the map with the Plant tools open, `key:space`; never text, a typed key is `key:text`), `ms`, `input_delay_ms` (waiting for the frame in progress), `processing_ms` (the game's handlers), `presentation_ms` (handlers to the paint: the next frame), `event_type`, `speed`, `open_panel`, `fps`, `slow_frames_pct`.
- `perf_sample` adds `draws_waited_pct` (share of frames whose 3D draw waited for the graphics chip to catch up; those frames are left out of `cpu_*` and `work_p75_ms`), `inp_ms` (INP so far this session, null while every interaction was under 40 ms), `interactions`, and the slowest since the last sample: `slowest_interaction`, `slowest_interaction_ms` and its three parts.

`draw_pacing` (every event, `$web_vitals` included, from the same release): true for the half of sessions whose 3D draw waits for the graphics chip so a click paints sooner (0059). Compare p75 `$web_vitals_INP_value` and `perf_sample.fps` between the halves, desktop and phones apart.

Which interaction hurts most: `slow_interaction` grouped by `interaction`, p75 of `ms`. A large `input_delay_ms` or `presentation_ms` is the frame (`cpu_*` in the same session's `perf_sample`), a large `processing_ms` is that control's own handler.

## Why players stop

The full event list, the drop-off funnel and dashboard: [posthog-events.md](posthog-events.md) (from 2026-11-27 also `play_milestone`, `opening_prompt`, `page_crashed`, and `game_left`'s `opening_stage`, `last_tool`, `last_panel`, `fps_band`).

`game_left` (and `went_idle`) carry the session's story: tools used, refusals for money and
unsuitable ground, rewards (goals, objectives, new species) and the seconds since the last tool,
refusal, reward, fire and flood, time paused and at speed 3+, last month's net money, zoom, and
the campaign's next objective (or Free Play's open goal count). Alongside: `objective_done` (each
campaign objective), `quest_help`, `panel_closed` (seconds a panel was open), `warning_shown` (each
warning wording once a session, numbers as #), `species_lost`, and `game_loaded` (`load_ms` and
each loading step's start), `loading_left` and `load_failed`. `webgl_context_lost` (from 2026-11-14: `stage` is the loading step or `playing`, with `seconds`, `quality`, `gpu`) counts the view being dropped, which the iOS simulator did once while loading. `species_discovered.species` is the
species key from 2026-11-09; before that it held the species count. `perf_sample` also fires at
10 s from then.
The intro film (from 2026-11-23, `ui/intro.js`): `intro_started`, `intro_skipped` (`second`; from 2026-11-24 `how` and `taps`, stray taps that only pulse Skip, since a tap on the film no longer skips), `intro_finished`; from 2026-11-24 `intro_failed` (`reason`: `not_ready` is a film too slow to start by the time the game was ready, `stalled` one that froze 6 s, `error`, `no_source`, `play_blocked`, `play_error`) and `intro_not_offered` (`reason`: a first visit with no save that never got it: `map`, `seen`, `save_data`, `no_storage`, `off`). Before 2026-11-24 a film that didn't play left no event. Most players now arrive at secondgrowth.earth/play. Check:
`node tools/play-analytics-browser-check.mjs`. First findings: [posthog-review-2026-11.md](posthog-review-2026-11.md).

## Replays

From 2026-11-28 (`js/analytics.js`, `maybeReplay`): a small sample of session replays, to see what new players do before they leave. Only a first visit (no save) on a computer (not a touch screen, not a chip `weakGpu` flags) can be picked, one tab in five (`REPLAY_SHARE`). Recording starts once the farm is drawn and stops after 3 minutes or at the first sign of strain: a `perf_sample` under 90% of `target_fps` or over 10% slow frames, an `auto_quality` step down, or a `software_render_notice`, `battery_hint`, `quality_hint` or `webgl_context_lost`. Events: `replay_started`, `replay_stopped` (`reason`: `time`, `slow`, `quality` or the notice's name; `seconds`). The 3D view is never filmed (the October cost: its drawing buffer kept and read back from the chip, desktop 15 fps against 22), so a replay shows panels, toasts, the intro film and the pointer over a blank view; read it alongside the events in the replay's timeline. Every eligible session carries `replay_group` (`recorded` or `control`): compare `perf_sample` `fps` and `work_p75_ms` between the two to confirm recording costs nothing. Measured locally (M-series Mac, 30 fps cap): work p75 1.5 ms without, 1.7 ms with. Phones are left out until that comparison holds on computers. `tools/replay-sample-check.mjs` covers the gating.

## History

- 2026-10-11: a Windows laptop with HD 620 graphics fell from 30 to 2 fps as the farm grew and the player zoomed out to 0.16 (13M triangles). The game had moved it to Fast and the player switched back to High. That led to the far-model, partial ground repaint and desktop auto-resolution fixes (`renderer_revision: low-end-1`, PR #24). They went live on GitHub Pages on 2026-10-11 and on itch.io on 2026-10-12.
- Traffic, same day: about 75% of itch.io visitors start a game, but only about 17% of phone visitors on the GitHub Pages link do, and most of those leave within seconds.
- 2026-10-17: over the previous 60 days, 15 desktop players were moved to Fast automatically (14 for running slowly, at a median 16 fps on Sharp; 1 for the graphics chip). On Fast, those with samples ran at a median of 7 to 38 fps and none held 50. That is why the step back up (`Renderer.autoQuality`) needs 50 fps: it is for a computer that recovered (plugged in, low power mode off), not a slow one.
- 2026-10-24: 53 players, Oct 9–24. The typical player (each player's median `fps`) ran about 22 fps; a third were under 20. Read fps against the frame cap: touch devices and laptops on battery are held to 30 (`js/main.js`), and `perf_sample` doesn't record the cap. Game trails (live 2026-10-17 19:08 UTC) made plants redraw a region nearly every frame until the fix went live 2026-10-24 18:15 UTC: desktop median 31 → 22 fps, slow frames 22% → 46%, phone drawing 6.3 → 11.4 ms. Every iPad sample (11 players, median 19 fps, 23 ms of drawing) falls in that window. Players under 20 fps were limited by processor drawing (25–70 ms) far more than by the simulation (2–3 ms, except weak laptops at 6–24 ms). Weak Intel/AMD laptops were also limited by the GPU (40–58 ms at Fast). `renderer_revision` has read `plant-view-cache-1` since 2026-10-14, so later releases can't be told apart by it; split by deploy time instead.
- 2026-12-03: on slow Fast computers and Chromebooks `res_scale` sat at 1.0 in about 80% of samples while shadows had been dropped: `autoResolution` undid its first step as "no gain" (frame rates come in whole refreshes) and never tried again. Fixed (descent judged as a whole, down to the floor): from that release, slow players' `res_scale` should read below 1. Details in [posthog-review-2026-12.md](posthog-review-2026-12.md).
