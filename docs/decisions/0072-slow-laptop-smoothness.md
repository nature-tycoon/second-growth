# 0072 Slow-laptop smoothness

## Rules

- Measure smoothness on a slow machine with `nice -n 15 node tools/slow-laptop-bench.mjs [maps] [farms] [runs] [cpu]` (CPU ×6, Fast, 30 fps cap, 1366×768 at DPR 1, `RUN_SEED` 424242, the same camera path and clicks every run; mature farms are the cached 8-year saves in `tools/release-output/bench-farms/`). Compare checkouts with `BENCH_ROOTS=a,b`, which alternates them run by run.
- Noise on gap p95: mature Sumatra ±5 ms; mature PNW is noisy (one run in three often lands near 100–130). Wait for a 1-minute load average ≤ 4.5 before timing, never time while checks run, and keep a gain only if it is beyond noise on a repeat run.
- Every speed-up here draws, simulates and saves the same: seeded `calibrate` output identical, plant and ground buffers bit-identical (plant-view, plant-replay, terrain-patch checks), animal pool geometry byte-identical to `buildSpecies` (`animal-idle-build-check`). Keep it so: a cheaper path proves itself against the old one, not by eye.
- Distant animal models are built in idle time (`requestIdleCallback`); until one is built the animal draws with its usual model. Portraits reuse the game's built models. `animal-idle-build-check` covers both.
- Caches keyed on "the last world" hold it weakly (`WeakRef` in `ground-obstacles.js`), so a finished game is freed.
- Autosaves: only the newest stored snapshot is trusted by its label; older backups are re-hashed (`writeRecord` in `js/saves.js`).
- A save worker is blocked by the page's CSP (`worker-src 'none'`, pinned by website-security-check); a simulation worker is 0045 and needs Cole's yes.
- CPU slowdown is not a weak graphics chip. GPU-bound costs (fill rate, shader cost) need a real laptop or player data (`perf_sample` in PostHog).

## History

2026-12-15, branch `claude/slow-laptop-smoothness`. Goal: halve frame-gap p95 (under 50 ms where possible), no repeated freezes over 100 ms, clicks under 200 ms at p75, on PNW and Sumatra, new and mature farms.

Kept (each timed against the stack before it and repeated):
- Autosaves cheaper on the main thread (`saves.js`), and the backup trust fix.
- Daily ground repaint cheaper, same output to the bit (`terrain.js`, `riverbanks.js`).
- Plant view and shadow casters cheaper per frame (`plant-view.js`, `plant-shadows.js`, `plant-pools.js`).
- Lighter per-step wildlife spacing and wood checks, then cheaper danger scans and radius reuse (`animal-positioning.js`, `ground-obstacles.js`, `bird-behavior.js`, `animal-life.js`).
- Distant animal models built in idle time; portraits share the game's models (`animal-pools.js`, `portraits.js`).
- Per-frame animal drawing allocates less (`actors.js`).
- Static plant matrices and faster plant bounds (`scene.js`, `plant-pools.js`).

Tried and dropped (no gain beyond noise, or not repeated):
- Ground repaint in day bands, a bigger plant rebuild budget, incremental simulation bookkeeping (round one: within noise).
- Save hashing in a worker: blocked by CSP; sliced save hashing over frames: no gain.
- Fewer plant tiles redrawn a day (30% fewer tiles, but the gain did not repeat; it also held a corpse-flower bloom fix, a visible change awaiting Cole).
- Plants through three.js `BatchedMesh` (r186): it issues one sub-draw per visible instance (10k–50k on mature farms), not per model, so the counted draw calls fall (~80) while the driver's draws rise a hundredfold; a spike measured the frame including the GPU process slower on every view (PNW play 5.5 → 7 ms, Sumatra wide 7.5 → 18 ms on the M5). Its fallback without `WEBGL_multi_draw` is worse. Every plant shader hook reads `instanceMatrix` only under `USE_INSTANCING`, and the tree-card shader unguarded, so they would draw wrong under batching. What would fit is `multiDrawElementsInstancedWEBGL` (one draw per model with its instance count) through a custom path; not built, needs a design.
- Incremental and leaner plant culling, leaner actors, leaner and patch-only water rebuilds, leaner plant rebuild buffers: within noise.

Result, the original code (ba141810) against the branch, timed alternately in one session (CPU ×6, 3 runs, medians; rows in `tools/release-output/ab/stack2.json`):

| Map, farm | Gap p95 ms | Freezes >100 ms /min | Click p75 ms | Load s |
|---|---|---|---|---|
| PNW new | 43.1 → 42.3 | 1.3 → 1.3 | 48 → 48 | 3.5 → 3.5 |
| PNW mature | 82.6 → 58.7 | 35.9 → 17.3 | 120 → 88 | 3.5 → 3.5 |
| Sumatra new | 42.7 → 41.8 | 1.3 → 0 | 48 → 40 | 4.5 → 4.4 |
| Sumatra mature | 102.6 → 93.3 | 54.5 → 39.9 | 176 → 168 | 4.4 → 4.4 |

The same code measured higher earlier in the day with the machine busier (Sumatra mature base 146–160, branch-so-far 112): absolute numbers move with the host, compare only within one alternating session. With no slowdown (`... mature 2 1`) both hold the 30 fps cap with the same load time, and the branch does slightly less work a frame (Sumatra work p50 8.9 → 8.3 ms).

Not reached: halving mature-farm p95 and removing repeated freezes there. A mature Sumatra farm is busy all the time at ×6 (work p50 about 37–47 ms against a 33 ms frame in this session), not a few spikes; what is left is spread over simulation and drawing with no single cause over ~10%. Next options, each needing Cole: the simulation worker (0045), or a lower drawing resolution on slow machines (a visible change).

### Two weeks after release: did players' frames get smoother?

PostHog SQL (HogQL). Set `RELEASE` to the first release date carrying this work. It compares the same kind of player (desktop, weak or unknown integrated graphics, release builds, no headless or software renderers) in the two weeks before and after, every player counted once by their median, so a release that lifts players out of the slow group cannot hide the change:

```sql
WITH '2026-12-XX' AS RELEASE
SELECT after, count() AS players,
  round(median(fps),1) AS fps, round(avg(fps < 20),2) AS share_under_20fps,
  round(median(gap50),1) AS gap_p50, round(median(gap95),1) AS gap_p95,
  round(quantile(0.75)(gap95),1) AS gap_p95_p75,
  round(median(loaf),1) AS loaf_ms_per_s, round(median(sim),2) AS cpu_sim, round(median(sub),2) AS cpu_submit,
  round(median(gpu),1) AS gpu_frame, round(median(w75),1) AS work_p75
FROM (
  SELECT person_id, toString(properties.release) >= RELEASE AS after,
    median(toFloat(properties.fps)) AS fps,
    median(toFloat(properties.gap_p50_ms)) AS gap50, median(toFloat(properties.gap_p95_ms)) AS gap95,
    median(toFloat(properties.loaf_ms_per_s)) AS loaf, median(toFloat(properties.cpu_simulation_ms)) AS sim,
    median(toFloat(properties.cpu_submit_ms)) AS sub, median(toFloat(properties.gpu_frame_ms)) AS gpu,
    median(toFloat(properties.work_p75_ms)) AS w75
  FROM events
  WHERE event = 'perf_sample'
    AND timestamp >= toDateTime(RELEASE) - INTERVAL 14 DAY AND timestamp < toDateTime(RELEASE) + INTERVAL 14 DAY
    AND properties.release != 'dev' AND properties.$host NOT IN ('localhost', '127.0.0.1')
    AND properties.$device_type = 'Desktop'
    AND position(lower(properties.$raw_user_agent), 'headless') = 0
    AND NOT (properties.gpu ILIKE '%apple%' OR properties.gpu ILIKE '%nvidia%' OR properties.gpu ILIKE '%geforce%'
      OR properties.gpu ILIKE '%iris%' OR properties.gpu ILIKE '%0x00007D67%' OR properties.gpu ILIKE '%780M%'
      OR properties.gpu ILIKE '%860M%' OR properties.gpu ILIKE '%vangogh%' OR properties.gpu ILIKE '%swiftshader%'
      OR properties.gpu ILIKE '%Basic Render%' OR properties.gpu ILIKE '%llvmpipe%'
      OR (properties.gpu ILIKE '% RX %' AND properties.gpu NOT ILIKE '%vega%'))
  GROUP BY person_id, after
)
GROUP BY after ORDER BY after
```

For clicks, the same windows on `$web_vitals` (`quantile(0.75)(toFloat(properties.$web_vitals_INP_value))`, desktop) and `slow_interaction` counts per player. The full slow-player breakdown by drawing part, used for the 2026-12-15 diagnosis, filters the same players with `HAVING fps < 20` (`docs/posthog-player-perf.md` names every field).
