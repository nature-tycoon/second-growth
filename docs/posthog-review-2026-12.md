# PostHog review, 2026-12: did the retention fixes work?

Read 2026-12-03 from PostHog project 630638, internal cohort 595715 left out, counted per player.
Follows [posthog-review-2026-11.md](posthog-review-2026-11.md). Groups are 30–70 new players a week,
so a few points either way is noise.

## Summary for Cole

- **The first-goal fix worked.** Among new players, finishing a first goal went from about a third
  (week of Nov 2) to about two thirds in every week since the Nov 11 release.
- **Nothing after it moved.** Reaching 10 active minutes stays at 15–19% and coming back within a
  week at 8–12%, the same as just before the fixes. October looked better (a third to a half
  reached 10 minutes), but those were mostly early fans, so the week of Nov 2 is the fair baseline.
- **The opening isn't the wall any more.** First visits that end early are spread across the
  fence, pull, trees and meadow prompts, with no single step that loses people.
- **Frame rate is the clearest signal.** New players under 25 fps reached 3 minutes 31% of the
  time; at 25 or more, 62%. Most of the slow ones were already on Fast: Chromebooks (Mali-G52,
  Intel UHD 600, Jasper Lake), old Android phones and weak Windows laptops at 12–16 fps.
  **Fixed in this commit:** the automatic resolution never actually lowered the resolution on
  them (below).

## New players by week

First week a person started a game. "Active" minutes count only time with input in the last two
minutes, so watching the intro film or time-lapse doesn't count.

| Week of | Players | Used a tool | Finished a goal | 3+ active min | 10+ active min | Back within 7 days |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Oct 12 | 16 | 15 | 14 | 12 | 10 | 6 |
| Oct 19 | 19 | 18 | 17 | 14 | 10 | 1 |
| Oct 26 | 38 | 32 | 23 | 23 | 13 | 5 |
| Nov 2 (before) | 56 | 35 | 19 | 20 | 7 | 6 |
| Nov 9 (first goal, Nov 11) | 52 | 45 | 38 | 28 | 17 | 6 |
| Nov 16 | 61 | 43 | 40 | 23 | 9 | 5 |
| Nov 23 (intro film, opening, time-lapse) | 52 | 37 | 33 | 19 | 10 | 4 |
| Nov 30 (to Dec 3) | 31 | 23 | 23 | 13 | 6 | — |

Traffic mix barely changed (secondgrowth.earth about two thirds, itch about a third). Phone
returns are a floor (iPhone Safari loses PostHog's id: 91 "new" iOS people since Nov 11, 14 of
whom loaded a game).

## What else the data says (since Nov 23 unless noted)

- **Intro film:** 64 started, 40 skipped at a median 5 s, 23 finished. Of 14 who finished it and
  didn't reach the time-lapse, none played 10 minutes. Worth an A/B (film for half of first visits)
  before more work on it.
- **Time-lapse:** watchers did far better (11 of 21 reached 10 minutes), but that's partly
  self-selection: they had stayed long enough to reach it.
- **Opening prompts:** pull was skipped by 15 of about 43, trees 13, meadow 10.
- **Loading:** since Nov 11, 14 people left during "Catching the light" (shader compile), the most
  common loading step to leave on: Windows 6, Chromebook 3, Android 2, Mac 2, iOS 1.
- **Chromebooks:** 23 new players since Nov 11. 4 never got in ("Error creating WebGL context"; one
  sat in a reload loop sending 270 `load_failed`), 6 lost the graphics while playing, and "Graphics
  were interrupted" showed for 10.
- **Warnings in early play** (people since Nov 11): invasives spreading 32, "build a Trailhead
  parking lot" 28, not enough money 20, deer stopped by the old fence 19, not enough habitat 17.
- **Newsletter offer** shown to only 5 people since Nov 23.

## The frame-rate fix: automatic resolution (`Renderer.autoResolution`)

What the data showed (`perf_sample`, Fast, under 22 fps, since Nov 11): on slow computers and
Chromebooks `res_scale` stayed at 1.0 in about 80% of samples, but `shadows_dropped` was set in
most of them. Shadows only drop after a resolution step is judged "no faster" and undone, so the
step was being tried and thrown away. Chromebooks on PNW Fast spend about 30 ms a frame on the
graphics chip at only 0.3–0.4M triangles (Reef 46 ms): pixel cost, which fewer pixels does cut.

Why: frames arrive in whole screen refreshes, so held to 30 the measured rate jumps 30 → 20 → 15.
One 15% step often crosses no refresh and shows no gain, and the window right after a change also
caught the long frame of reallocating buffers. One "no gain" stopped resolution changes for the
session. Seen in the real game under SwiftShader: the old code stepped 1.0 → 0.85, ran faster
(8.6 → 11.4 fps), still called it no gain, went back to 1.0 and dropped shadows.

Now:
- A descent is judged as a whole: still slow and no faster steps on down; only at the floor (0.7 of
  a point on a computer) and still no faster is it undone for good, and only then do shadows drop.
- The second after a change isn't measured.
- A step up that proves too slow goes straight back to the scale that kept up, with a two-minute
  ceiling. Before, the ceiling shaved a hair at a time (it cycled between a slow and a smooth scale)
  and lasted the session.
- Phones are unchanged (never below one pixel a point).

Measured: `tools/auto-resolution-check.mjs` (fails on the old code). SwiftShader A/B, PNW Fast,
1366×768, held to 30, 75 s each: old 1.0 throughout, shadows off, 5–6 fps; new settles at 0.70,
16–17 fps at 15–25 s and 7–8 fps once the game is running (shadows then off too). SwiftShader is
not a weak laptop (0004); the real test is `res_scale` and fps in `perf_sample` from this release.

**What to read after release:** slow Fast players' `res_scale` should sit below 1 and their fps
should rise. If fps doesn't rise for Chromebooks, the processor side (draw 15–26 ms, submit 7–11)
is next.

## Next, ranked

1. **Read this fix's effect** in a week: `perf_sample` `res_scale`, fps, and the 3-minute rate for
   players under 25 fps.
2. **Chromebook WebGL failures** (S–M): retry context creation with lighter options (no antialias,
   `powerPreference: 'low-power'`, WebGL1 fallback) before showing the error; stop the reload loop.
3. **Loading at "Catching the light"** (S): see how long the slow machines sit there
   (`game_loaded.steps`), and keep the bar moving or start sooner.
4. **Intro film A/B** (S): film for half of first visits, compare 3- and 10-minute rates.
5. **Fewer warnings in the first session** (S): hold the trailhead and invasive warnings back.
6. **Reasons to come back** (M): the newsletter offer sooner; "your farm grew while you were away".
