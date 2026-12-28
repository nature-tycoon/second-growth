# Performance review, 2026-12-27: the visual work against the live game

Cole felt the game slowing down with the visual work. Compared `eeabc921` (546 commits ahead) with live `082a81fb`.
M5, 1440×900 at 2x, High, Northwest map, the same saved farm loaded in both.

## Verdict

The steady frame is about the same. What got worse is freezes when an animal is first drawn, and the download.

| | Live | Visual work |
| --- | ---: | ---: |
| JavaScript fetched, first 25 s, gzipped | 2.1 MB | 11.7 MB |
| Files at boot | 294 | 447 |
| Shader programs / textures after 25 s | 41 / 12 | 75 / 16 |
| Time lost to late frames, first 25 s | 460 ms | 637 ms |
| First sight of nine large species, time lost | 266 ms | ~375–445 ms (1,263 ms with a cold shader cache) |
| Worst frame, cougar's first sight | 73 ms | 70–94 ms (243 ms cold) |
| Close-up pond, synced frame | 16–17 ms | 19.5–21 ms |
| Play, wide, eye level, synced frame | 17–28 ms | within about 1.6 ms |

First 25 s and the live first-sight figures are one run each. The live run's cache state is unknown.
A new-vs-new control differed by 0.2–0.3 ms at play zoom and 1.9 ms on the close-up pond, so the pond's rise is
roughly 2–5 ms and anything under 2 ms isn't a finding.

## Causes

- **Freezes.** Coats are decoded and uploaded in the frame that first draws them (`TextureLoader`; ~210 ms over nine
  species), and shaders link then too (~70 ms). `Actors.warmAnimals` compiles a model before its coat arrives; the
  coat then sets `map` / `vertexColors` and forces a second program mid-frame. On localhost three.js also reads
  every shader's log (`CHECK_SHADERS`); players don't pay that.
- **Download.** 8.3 of 10.2 MB (gzipped) reached by static imports from `main.js` is Northwest model data, so it is
  fetched on every map.
- **Close-up water.** Two layers, about 3.7 of 8.3 ms with a pond filling the view (surface 2.8, bed 1.1). The
  existing `WATER_FAST` switch saves only 0.3.

## Ranked fixes

**Fix 1 is done** (same day, [0079](decisions/0079-animals-ready-before-drawn.md)): time lost 482 → about 242 ms, no animal's worst frame over 30 ms.

**Fix 2 is done** (same day, [0080](decisions/0080-models-as-needed.md)): code and models before a farm opens 10.6 → 5.4 MB on the Northwest and 10.6 → 2.3 MB on the Amazon; at 20 Mbps, 7.5 → 4.9 s and 7.5 → 4.0 s. The Northwest's other models still download during play.

1. **Prepare animals before they appear.** In `warmAnimals`: wait for the coat, upload it (`initTexture`), then compile
   with it on, for the distant, usual and close models, one step per idle moment. Decode with `createImageBitmap`.
   Prototype, two runs each: time lost 366–384 → 162–166 ms; elk 58 → 19 ms, bobcat 55 → 19 ms; the cougar still
   took 52–61 ms. Watch texture memory on phones: warm the close level there only when followed.
2. **Load models by map, after the start.** Dynamic imports for sculpted model data. Not prototyped; other maps should
   return to about 2–3.5 MB.
3. **Cheaper steady frame** (older costs, the way to go below live): leaves are 3.5–4 ms and the ground 2.5 ms of a
   10–12 ms frame; the pond's surface 2.8 ms close up. Not prototyped.

Accept: first-sight time lost under 200 ms for the nine species, JavaScript off the Northwest map under 3.5 MB gzipped,
`perf-guard-check` unchanged.

## Not measured

Real players' machines, phones, other maps' frame cost, Safari, long sessions. `play-profile` was too noisy for this
(the same build read 13.7 then 10.7 ms); alternating both builds on one farm with a control was needed.
On battery with frame rate on Auto the game holds itself to 30 fps, which also feels like a slowdown.

## Later the same day: lighter eye level, spaced warm-up

Cole still found it slow on his phone and computer. Eye level now draws distant plants with lighter models, and the
other animals are no longer built in the first seconds of play. Numbers, rules and what is left: [0081](decisions/0081-eye-level-detail-and-warm-up.md).
