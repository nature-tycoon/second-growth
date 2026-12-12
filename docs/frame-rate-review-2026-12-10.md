# Frame-rate review and draw-pacing A/B, 2026-12-10

The review planned for about 2026-12-07 (creeks-fps-2 open question 8; fps-plan sections 6–8) and the
`draw_pacing` A/B due about 2026-12-11 (0059). PostHog project 630638, release builds only, no
localhost, players with 2+ `perf_sample`s unless noted. Small numbers throughout: tens of players per
group, so read directions, not decimals.

## Summary for Cole

1. **Draw pacing: taken out (turned off for everyone).** The rule agreed beforehand was keep it only if
   desktop INP p75 drops 15% or more and fps drops under 3%. INP didn't improve (per player p75 864 ms
   with pacing vs 822 without), and weak laptops drew about 15–20% fewer frames with it. `?pacing=1` still
   turns it on for testing; the code stays.
2. **Players holding ~30 fps on Sharp (the goal): 25%, was 29%.** This doesn't mean the game got
   slower. Who's playing changed: players with gaming graphics cards dropped from 19 to 4, and more
   weak laptops ran on battery (held to 30: 63% of them, was 40%). Half of those weak-laptop sessions
   also had pacing on. On Apple and Intel Iris chips the goal held about level.
3. **Step-down at 26: don't build it.** Every player who stayed on Sharp for 4+ samples ran at 26+.
   The players at 20–26 (9) and under 20 (11) are already on Fast, so stepping down sooner helps
   nobody. The lever for them is Fast itself: resolution (fixed 2026-12-03) and processor time.
4. **Sharp at 1.75 pixels a point on 2x screens: don't do it yet.** Sharp players on 2x screens hold
   30: 83% of those held to 30, median 40 fps for the others. Trading sharpness here buys little.
5. **Step-ups judged by the work (session 7): working, but rare.** 3 machines in two weeks. One
   (Windows, AMD Renoir, held to 30) stayed on Sharp at 26–29 fps, then the player chose Fast
   themselves. Two bounced back on the trial. **Possible bug:** one player was stepped up again 78
   minutes after an undo, though the rule waits a day. Most likely a second open tab saving its older
   settings over the new ones (two `game_loaded` a minute apart just before). Small; see below.
6. **Software-drawing notice: nobody came back on a real chip.** 4 players (3 on Windows' basic
   driver, 1 on SwiftShader), 1–2 fps. None came back later with the graphics chip on; only one came
   back at all (an hour, same day, still software). Starting them paused on Fast (the s4 idea) is still
   not worth it at 4 players in two weeks.
7. **Battery hint: 9 players in 16 days** (about 4 a week), at 2–14 fps: Intel HD/UHD, AMD
   integrated, a Mali (Chromebook), one SwiftShader. As intended. Fine to keep.
8. **Automatic resolution fix (2026-12-03): it now lowers resolution, too early to see fps.** Slow
   desktop Fast players (under 22 fps) with resolution lowered: 57% after, 21% before. Median fps 15.3
   after vs 14.5 before, from only 7 players. Read again around 2026-12-20.

## 1. Draw-pacing A/B

From the release of 2026-11-28 (PR #132) to 2026-12-10, desktop. Half of sessions, chosen at random.

INP (`$web_vitals_INP_value`, desktop):

| | Pacing off | Pacing on |
| --- | ---: | ---: |
| Pages (players) | 178 (42) | 117 (39) |
| p50 / p75 / p90 per page, ms | 176 / 522 / 2052 | 344 / 808 / 2122 |
| Each player's median: p50 / p75, ms | 272 / 822 | 396 / 864 |
| Players over 500 ms | 35% | 39% |

`slow_interaction` (300 ms or more), desktop: p75 1128 ms off vs 1040 on. Pacing does what it was
built to do on the paint itself (p75 time from handlers to paint 558 → 372 ms), but the wait before
the handler grows by as much (input delay 408 → 649 ms). The press still waits for a frame, just a
different one.

Frame rate (`perf_sample.fps`, each player's median), desktop:

| Chip | Off: players, fps | On: players, fps | Draws held back with pacing on (median / p90) |
| --- | --- | --- | --- |
| All desktop | 36, 27.5 | 29, 19.8 | 1% / – |
| Weak integrated (Intel UHD/HD, AMD Radeon integrated) | 20, 25.0 | 21, 19.8 | 1.5% / 9% |
| … held to 30, on Fast | 9, 23.4 | 10, 19.8 | |
| Apple | 7, 29.5 | 5, 22.4 | 0% / 14% |

Processor work per frame is the same in both halves (weak chips 12.6 vs 14.5 ms), so the groups are
comparable, but they are small. The fps loss is bigger than the share of draws held back, which
suggests the fence itself costs these chips time. Either way it fails the 3% bar, and INP fails the
15% bar.

**Done:** `renderer.drawPacing` is false unless the address has `?pacing=1` (`js/main.js`).
`draw_pacing` still goes on every event (now false). `js/render3d/gpu-pacing.js` and its check stay,
because they are small and the INP work may want them again. What remains for INP is the frame itself
(the performance reviews' list), not the queue.

## 2. The goal: players holding ~30 on Sharp

Same measure as fps-plan section 1 (median fps 27+, last Detail seen Sharp).

| | Oct 23 – Nov 22 | Nov 26 – Dec 10 |
| --- | ---: | ---: |
| Players (desktop) | 154 (120) | 93 (80) |
| Holding ~30 on any setting | 57% | 42% |
| Last seen on Sharp | 32% | 36% |
| **Holding ~30 on Sharp** | **29%** | **25%** |
| Under 20 | 23% | 32% |
| Median / slowest tenth, fps | 27.8 / 13.1 | 25.3 / 8.0 |

By chip (holding ~30 on Sharp, before → after; players after):

| Chip | Goal | Holding ~30, any setting | Held to 30 | Players after |
| --- | --- | --- | --- | ---: |
| Gaming card (NVIDIA, Radeon RX) | 79% → 100% | 89% → 100% | 0% | 4 (was 19) |
| Apple | 59% → 43% | 81% → 67% | ~50% | 21 |
| Intel Iris / Xe / Arc | 71% → 80% | 86% → 80% | ~40% | 5 |
| Weak integrated | 12% → 15% | 52% → 34% | 40% → 63% | 41 |
| Phones and tablets | 3% → 0% | 32% → 23% | ~all | 13 |
| Other / software | 0% | 11% → 0% | | 9 |

The fall comes from who played: gaming cards almost gone, and weak laptops more often on battery
(Windows slows the processor there). The weak-laptop and Apple drops also overlap the pacing half
(46% of weak laptops and 24% of Apple players had pacing on). Re-measure in two weeks with pacing off.

## 3. Session 7 and 8 rules

**Step-ups (`auto_quality` `room` / `undo`, since 2026-11-26):** 8 step-ups, 5 undone, from 6 player
ids. Four of the ids are one Windows machine (AMD Renoir, 1.5x screen, on battery) within 15 minutes:
storage was probably cleared between visits. So 3 machines:

- AMD Renoir, held to 30: Fast → Sharp, stayed at 26.6–28.9 fps on Sharp, then the player changed
  Detail to Fast themselves. The step worked by the numbers, but the player didn't keep it.
- AMD integrated (0x15E7), 1.25x screen: stepped up three times and undone three times (work 11–12
  ms when judged, 48–50 ms when undone). Two of those were 78 minutes apart in the same session, though
  an undo should block step-ups for a day (`autoUpFailedAt`). The settings code looks right. Most
  likely a second tab (two loads a minute apart just before the retry) saved its older settings over
  the new ones. Small: one player, and the trial undoes it each time.
- Apple M2, Chrome: Fast → Balanced, undone after 6 minutes.

**Step-down at 26 (fps-plan item 5): don't build.** Desktop players with 4+ samples on one Detail
level since 2026-11-26:

| Detail | Players | Under 20 | 20–26 | 26+ |
| --- | ---: | ---: | ---: | ---: |
| Sharp | 12 | 0 | 0 | 12 |
| Fast | 25 | 11 | 9 | 5 |

The slow Sharp samples there are come from short sessions before the step down (all 5 slow Sharp
players were stepped to Fast by `slow`). A step-down at 26 would reach nobody.

**Sharp at 1.75 on 2x screens: not now.** Sharp desktop players since 2026-11-26: on 2x screens, held
to 30: 6 players, median 28.3, 83% hold ~30. At 60: 9 players, median 40.2. Worth looking at again only
if 2x players on Sharp start falling under 27.

**`quality_hint`** (chose Sharp, runs under 20): 1 player in two weeks. Fine.

## 4. Notices

- `software_render_notice`: 4 players (Windows basic render driver ×3, SwiftShader ×1), 0.9–2 fps.
  None came back with a real chip; one came back at all (4 samples an hour later, still software).
- `battery_hint`: 9 players, 2–14 fps, all weak chips or software. About 4 a week.

## 5. Automatic resolution (fixed 2026-12-03)

Slow desktop Fast players (median under 22 fps, 3+ samples): before the release 24 players,
resolution lowered for 21%, median 14.5 fps; after it 7 players, lowered for 57% (median scale 0.85),
15.3 fps. The fix is doing what it should. Whether it lifts their fps needs more players: read again
around 2026-12-20 with the retention question (posthog-review-2026-12 next step 1).

## Next

1. Around 2026-12-24: the goal measure again, with pacing off for two weeks. If weak laptops on
   battery are still the bulk of the under-20s, that's fps-plan item 7 (processor time on battery):
   `work_p75_ms` on weak chips with `on_battery` (weak integrated held to 30 on Fast work 17–18 ms now).
2. Around 2026-12-20: automatic resolution's effect on slow Fast players.
3. Optional, small: re-read settings before saving the step-up undo time, so a second tab can't reset
   it.
