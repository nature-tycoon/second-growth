# PostHog events: what the game sends and what it answers

PostHog project 630638. Everything goes through `track` / `trackExit` / `trackOnce` in `js/analytics.js`
(nothing on localhost without `?ph`, nothing when the player opts out or the browser asks not to be
tracked; `tools/analytics-privacy-check.mjs`). No names, emails or typed text, ever: properties are
game state, settings and device class. Testers carry `tester` (`?tester=dev|tester`) and the
project's test-account filter leaves them out. Performance fields: [posthog-player-perf.md](posthog-player-perf.md).

Dashboard: **Player drop-off**, https://us.posthog.com/project/630638/dashboard/2423211 (2026-11-27).

## The funnel, step by step

| Step | Event | Since |
| --- | --- | --- |
| Opens the page | `$pageview` (PostHog's own) | start |
| Loading | `game_loaded { load_ms, steps, map, quality, gpu, first_visit }`; left: `loading_left { stage, seconds }` (not sent from the error screen: Try again's reloads were counted as leaving until 2026-12-10); broken: `load_failed { stage, reason: no_webgl|error, message }` (`no_webgl`: 3D graphics off or blocked, caught before the landscape is built), `webgl_context_lost`; **died**: `page_crashed { stage, map, seconds, minutes_ago }` | `first_visit` and `page_crashed` 2026-11-27 |
| Intro film (first visit) | `intro_started`, `intro_skipped`, `intro_finished`, `intro_failed`, `intro_not_offered` | 2026-11-23/24 |
| Game starts | `game_start { mode, map, first_visit? }` (`mode: 'continue'` for a return) | start |
| First animal | `first_animal_seen { seconds, species, beyond_fence? }` (first visit) | 2026-11-21 |
| Opening (0053) | `opening_prompt { step, map, seconds }` as each prompt shows (fence, culvert, pull, trees, meadow); `farm_opened { how: fence\|culvert, prompted }`; `opening_step { step, how }` (`skipped` for × on any prompt, fence and culvert included from 2026-11-27) | `opening_prompt` 2026-11-27 |
| Time-lapse | `timelapse_started`, `timelapse_watched` with `from` set to `menu` or `invitation` (previously `auto` for automatic playback). Both intro groups get the choice. | 2026-11-22 |
| Watch mode | `watch_mode { map, from? }`: no `from` for the watch tool, C or Menu; `inspect` for the inspect panel's Watch button, `follow_deer`, `timelapse` | `inspect` 2026-12-07 |
| First tool / each tool | `first_tool`, `tool_used { tool, category, tiles, cost }`, `tool_failed { reason }`, `undo` | start |
| Play time | **`play_milestone { minutes: 1\|3\|10\|30, map, first_visit, opening_stage, last_tool, last_panel, fps_band, quality, tools_session, rewards_session, game_year, ... }`**, once each per page load; `play_heartbeat` every 5 active minutes | `play_milestone` 2026-11-27 |
| Rating and signup card | `newsletter_shown { first_play, shown }` after 8 active minutes on any visit, at most twice a device; `rating_card { rating }` for a face (also sent as a `feedback` rating, emailed and counted in the average); `rating_card_more` (Tell us more); `newsletter_dismissed { rated }`; `newsletter_subscribed { source }`. Website signups show only in Kit | rating 2026-12-15 |
| Rewards | `goal_completed`, `species_discovered`, `objective_done`, `chapter_complete`, `moment` | start / 2026-11-09 |
| Years | `year_reached` (each new game year, `game_year`) | start |
| Panels | `panel_opened { panel }`, `panel_closed { panel, seconds }` | start / 2026-11-09 |
| Leaving | `went_idle` (4 min untouched), `game_left { reason, active_minutes, session_minutes, ..., open_panel, last_panel, opening_stage, last_tool, first_visit, fps_band, quality, fps }` | where-fields 2026-11-27 |
| Coming back | a later `game_start` from the same person (Retention tile) | start |
| Session replay (sample) | `replay_started` and `replay_stopped { reason: time\|strain\|..., seconds }` for the four in five first visits on a computer picked to record, from the loading screen (`replay_group: recorded\|control` registered on every such visit); recording stops at 4 minutes or any sign of strain (`maybeReplay`, js/analytics.js; `replay-sample-check`) | 2026-12-06 |

"Active" time counts seconds with the tab visible and an input in the last two minutes.
`fps_band`: `under_15`, `15_25`, `25_40`, `40_up` (the last sample's frame rate; read against the
30 cap on phones and battery). `opening_stage`: `fence`, `culvert`, `pull`, `trees`, `meadow`, `done`, or null (not a first visit's farm).

## What it can and can't answer

Can: where a first visit stops in the opening, and whether the prompt was ever seen; how long
people play by device, map and frame rate; what was open or last touched when they left; who
leaves while loading; whose page died (from the next visit: a page that never comes back is never
counted); who comes back.

Can't, or only roughly:
- **What a player looked at** (no replays, on purpose: they cost frame rate). `last_panel` and
  `category` are the nearest.
- **Returns on iPhone Safari** when PostHog's id is lost: one player in Nov 2026 showed as ~25
  people, each a lone `panel_opened` "Welcome back" with no `$pageview` (see s5 notes). Count
  returns on desktop; read phone retention as a floor.
- **Why** someone left: the fields are circumstances, not reasons. The feedback form is the
  only "why".
- A crash with no next visit, and a crash in a private window (no storage).

## First-visit intro test

`intro_assigned { experiment: 'intro_v1', group: 'film' | 'direct', map: 'pnw' }` fires before
film requests, landscape creation and `game_start`, after saves, eligibility and WebGL checks.
One random byte splits eligible browsers evenly. Both groups consume the automatic showing
(`second-growth-intro-seen` stores `1` or `direct`). Saved farms, shared visits, map switches,
other maps, prior showings, Save-Data, unavailable storage, automation and forced previews
(`?intro=0` or `?intro=1`) stay outside the test. Menu replay never assigns.
The direct group gets the usual late-afternoon opening. This compares both complete openings.

1. Exclude testers. Take each person's earliest `intro_v1` assignment and group them by that
   event's `group`. Keep **everyone assigned** in each denominator, including people with no
   further events, skips, failures and people who never start. Use a left join on person ID
   with time and outcome filters inside the join or conditional counts. Check the split and
   report counts alongside percentages. Opt-outs and events lost before delivery are invisible.
2. For each of 3 and 10 minutes, count distinct assigned people reaching `play_milestone`
   with the matching `minutes` and `intro_group` on the assignment page (same `$window_id`,
   after assignment, within 24 hours). Only that page tags milestones. Active time excludes
   initial loading and automatic playback. `game_start` can fire underneath the film.
3. For a return within seven days, count distinct assigned people with a later `game_start`
   on any map in a different `$session_id` within 168 hours of assignment. Include returns
   after an abandoned first load. Use cohorts aged at least seven days for all three rates.
   Compare direct minus film in percentage points. Lost browser identity can hide returns.

## Adding an event

Name it `noun_verb` or `thing_reached`, add its properties here, never send free text a player
typed, extend `tools/play-analytics-browser-check.mjs` (fires in the real game) and, if it reads
or stores anything new, `tools/analytics-privacy-check.mjs`.
