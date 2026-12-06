# model-touchups: open questions and new ideas

All three sessions landed on `claude/ideas-weald-fixes` (2e5da67f, 67e6aab1, 39e9ceb); nothing pushed. Live on port 8373.

## Judge by eye (Cole)

- Morpho flash: too violet? (shares the emperor's flash colour; per-species would need a shader change). Recommended: keep.
- Raven throat ruff and tumbling (once every 10–30 s while soaring). Recommended: keep both.
- Red kite's wing windows read olive in the review light. Recommended: judge in the game's sky first.
- Hartebeest horn base height; topi blaze darkness. Recommended: keep both.
- Hartebeest colour: shift toward sand (`#b98a58`) after a look in game. Recommended: yes, if it reads orange.

## Shared fixes worth a session

- Neck-to-shoulder rim on every animal with a neck path (topi, hartebeest, wildebeest; s5 of weald-polish saw it on the pony too).
- Underside lighting: a spread wing seen from below is lit as if facing away; an `under` sheet in each bird's own colours fixes all birds (~+0.6k triangles each on the close-up model; check perf-guard).

## New ideas (nature-checked, all real)

- Red kite wings bent at the wrist ("M" from below); per-species butterfly wing outlines (broad morpho, scalloped cloak).
- American crow longer-winged via the raven's new `span`/`chord`/`flap`; magpie or starling gloss via `glossy`.
- Topi sentinels standing on termite mounds (a new idle behaviour; mounds needed).
- 2D sprite reads `blaze` instead of `s.hartebeest`; thinner bee abdomen band.
