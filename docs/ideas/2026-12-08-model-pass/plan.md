# Idea batch 2026-12-08: model pass

Branch `claude/ideas-model-pass` (cut from origin/main ff514d47). Sessions run one at a time in this checkout.

## Cole's ideas, sorted

All are animal drawing (`render3d/animals/`, records 0018, 0043), done with the animal-model skill.

| Idea | Change | Nature / route note |
|---|---|---|
| Don't greatly risk performance; images of each new model | Rule for every session | See assumptions |
| Coyote tail blends into body, all related animals | Smooth tail root in the shared builder | Cole chose: every tailed mammal, not only canids |
| Raccoon cuter | Raccoon and crab-eating raccoon faces | Real but appealing: big dark eyes, round cheek ruffs, crisp mask |
| Armadillo like modern models | Photo-fit nine-banded armadillo | |
| Ocelot markings complete | Rosettes/streaks over body, legs, face, tail rings | Real ocelots are marked everywhere: chain rosettes on flanks, spots on legs, stripes on cheeks and neck |
| Rhino body and face | Black rhino and Sumatran rhino | Two different animals: black has a hooked lip and two horns, smooth skin; Sumatran is small, hairy, folded skin |
| Warthog face and body | Photo-fit | Facial warts, tusks, mane, thin tufted tail |
| Barred owl patterning | Barred upper breast, streaked belly, barred wings/tail, ringed facial disc, dark eyes | |
| Brahman to new cattle | Bring onto the new cattle model | Keep the hump, dewlap, long drooping ears |
| Lizards to modern models | Green anole, green and spiny-tailed iguana, Nile and Asian water monitor | |
| Monkey faces | Both howlers, spider monkey, capuchin, pig-tailed macaque | Real but appealing |
| Banded wild boar from Tamworth work | Reuse the Tamworth pig improvements | "Banded" (Sus scrofa vittatus) is the pale band along the cheek and snout; adults are not striped, only piglets are |
| Exmoor pony neck slightly thicker | Thicker neck, grazing pose stays natural | Grazing neck goes through `reachPose` (0043) |

## Cole's answers (2026-12-08)

- Review: batch, review after. Each session commits with before/after images; anything Cole rejects is reverted to before.
- Faces: real, but appealing (not the cougar's simplified head, not full-detail realism).
- Tail: every tailed mammal through the shared code.

## Assumptions

- Performance: no new shader or material; usual (far) model costs no more; close-up model at most ~10% more triangles per species; `tools/perf-guard-check.mjs` passes. Anything needing more is logged as an open question, not built.
- Images: before/after from `tools/animal-shots.mjs` (side, three-quarter, face) saved small (JPEG/WebP) to `docs/ideas/2026-12-08-model-pass/shots/s<N>/`. One review page gathers them at the end.

## Sessions

| # | Session | Model | Size | Status |
|---|---|---|---|---|
| 1 | Tail root blend, every tailed mammal | Opus | M | [x] b329482b |
| 2 | Raccoons cuter, armadillo | Opus | M | [x] aa6bc1d3 |
| 3 | Ocelot markings, barred owl patterning | Opus | M | [x] e0132f2f |
| 4 | Brahman to new cattle, Exmoor neck | Opus | M | [x] 410052dd |
| 5 | Banded wild boar from Tamworth, warthog | Opus | M | [x] 6dbbd968 |
| 6 | Black and Sumatran rhino | Opus | M | [x] a7420565, eef20de1 |
| 7 | Lizards (anole, iguanas, monitors) | Opus | L | [x] 3fa3dbd8 |
| 8 | Monkey faces (5 species) | Opus | L | [x] 1d591c60 |
