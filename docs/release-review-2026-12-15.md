# Release review, 2026-12-15 (before the re-release)

PostHog project 630638, last 30 days unless said (first-visit funnel from 2026-11-28, when
`play_milestone` began). Real players only; no code changed by this review.

## Loading: mostly not real

- 297 people opened the game; **279 (94%) got in**. 18 never did: 8 left while loading, 10 left
  no trace (closed before analytics started).
- 342 `loading_left` events came from 49 people, but **207 were one Chromebook and 52 another**
  (2026-11-30/12-01, pressing Try again on the error screen, counted as leaving until 2026-12-10).
  Without them it is about 45 people over a month, most at "Catching the light" (shader warm-up,
  4.5 s median on Chromebooks, 1.5 s elsewhere), leaving after a median 8 s.
- First visits reach a built world in 5.7 s (Windows), 10 s (Chromebook), 4.5 s (Mac) median;
  90th percentile 14–21 s. `load_ms` on a first visit includes the intro film, so it reads long.

## Where players really go (152 first visits since 2026-11-28)

| Reached | People | Share |
| --- | --- | --- |
| Game loaded | 152 | 100% |
| Saw an animal | 140 | 92% |
| 1 minute | 115 | 76% |
| 3 minutes | 80 | 53% |
| 10 minutes | 59 | 39% |
| 30 minutes | 28 | 18% |
| Came back another day | 14 | 9% |

- **Frame rate predicts staying**: 76% of first visitors at 40+ fps reach 10 minutes, 40–45% at
  15–40, 29% under 15. On Fast, 28 of 45 first visitors still run under 25 fps (Chromebooks,
  Intel HD/UHD).
- Of first visitors who leave inside 2 minutes, the largest group is still at the **fence** prompt.
- Intro film: 102 saw it, 68 skipped, 20 failed (17 `not_ready`).

## Recording and feedback: three gaps

1. **Session replays almost never start.** Since 2026-12-10, 32 first visits were picked
   (`replay_group: recorded`) but `replay_started` fired once and PostHog holds one recording.
   Likely cause: `startReplay()` runs inside PostHog's `loaded` callback, where `window.posthog`
   is still the loader stub (posthog-js assigns the real instance after `loaded` returns); the stub
   has no `startSessionRecording`, the call throws, and the `catch` returns silently. Fix: keep the
   instance `loaded` passes in and use it. Verify in a browser before trusting this.
2. **The privacy page says "no session recordings"** (website/privacy/), while the game is meant to
   record 4 in 5 first desktop visits. Update the page before replays work, or turn replays off.
3. **Newsletter**: the Worker is live (rejects bad addresses, refuses other origins; checked
   without subscribing anyone). Kit itself was not tested: that needs a real address (Cole: sign up
   on the website with your own and look in Kit). The game's card is shown only after 20 active
   minutes, in year 2, on a first play: 28 showings in 30 days, 1 signup. The website has no
   analytics, so its signups show only in Kit. **Ratings: 1 ever** (the website shows the average
   from 20).

## Already fixed on main (merged 2026-12-16 02:20 UTC, after the data above)

- PR 158 fixes the replay start (the `loaded` stub, exactly as in gap 1 above).
- PR 157 (decision 0072) makes autosaves cheaper (only the newest snapshot trusted by its label),
  plus the daily ground repaint, plant view and shadows, per-step wildlife checks and drawing
  garbage; distant animal models are built in idle time. Slow-laptop bench: mature PNW freezes
  over 100 ms 35.9 → 17.3 a minute, mature Sumatra 54.5 → 39.9. The frame data above is all from
  before it; 0072 has the before/after query for two weeks after release.
- Still open: the privacy wording (main still says "no session recordings"), the newsletter and
  rating timing, a Kit test with a real address.

## Suggested before release (smallest first)

1. Fix the replay start and the privacy wording together.
2. Offer the newsletter card sooner (for example after the opening is done, about 5–8 minutes)
   and once more on a second visit; add a one-tap rating to that moment.
3. Test the newsletter end to end with a real address.
4. Launch-day watch: Player drop-off dashboard, `page_crashed`, `load_failed`, `webgl_context_lost`
   by hour; replays of players who leave at the fence.

Bigger, after release: frame rate on weak laptops (the 40-fps line above is the largest retention
lever measured), and the fence step of the opening.
