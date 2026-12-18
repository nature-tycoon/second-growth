# Level walk review

Use a short Codex thread for one walking quadruped. From the repository root run

```sh
node tools/animal-cost.mjs start pass1
nice -n 15 node tools/animal-pilot.mjs pnw:cougar original
node tools/animal-cost.mjs read pass1
```

Open the self-contained HTML in `tools/release-output/animals/pnw-cougar/`. The JPEG is a compact first look. Keep the JSON locally to reuse the capture. Tags are immutable. After an edit use

```sh
nice -n 15 node tools/animal-pilot.mjs pnw:cougar candidate1 original original
```

Supply the original and last approved tags in that order. Repeat the original tag only until Cole approves a later version. The three rows share camera settings, but each body is fitted to its own bounds. JPEG differences can include hardware or lighting changes. Capture every affected species for shared edits and keep the checks in 0069. A dirty revision includes local changes, so keep the pictures even if the commit is known.

The eight slowed phases use the review camera. Separately, the tool runs the real gait clock at full walking pace and reads four fixed sole markers from the shader for 240 frames. It measures forward slip and vertical clearance on flat ground. It cannot rule out toe clipping elsewhere on the paw, turning issues, or trouble on slopes. The 4% slip warning is a review prompt. Never treat missing contacts as zero slip. Run `node tools/animal-contact-check.mjs` to test the arithmetic.

Cost tags are independent of capture tags. Read the same tag in the same Codex thread within 30 days. Counts cover completed calls since the saved counter, including any intervening discussion. Input excludes cache reads. Totals include cache reads and are not a bill. For the full project use `node tools/agent-usage.mjs --codex`.

For standalone sculpts, start with the [photographic reference workflow](animal-reference-workflow.md).
