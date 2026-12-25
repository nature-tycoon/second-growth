# Red-tailed hawk (PNW), adult

`Hawk-v06`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-24. The first bird of prey, so the eagle and owl can start from it.

The packet is `tools/release-output/wildlife/pnw/hawk` in the main checkout (not in git). References are from Adobe Firefly: side, front, rear, flight and below. There is no true quarter or top view, so the board in `look.sh` stops with "Cannot read 'quarter.png'" after everything is built. `./all.sh PACKET Hawk-vNN` builds it.

This folder holds only what is the hawk's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: a stocky body, broad wings with open fingertips, a short brick-red tail with one thin dark band, a pale chest over a band of dark drops, a dark bar along the front of the inner wing from below, yellow cere and feet, a dark eye under a soft brow (not a scowl).
- The tops of the wings are plain brown: Cole asked for the pale shoulder flecks a real one (and the reference) has to come off (2026-12-24).
- It must not read as an eagle (all dark or white-headed, huge bill) or an owl (upright, flat face).
- The wings span about 2.07 body lengths: a fifth wider than the reference picture, nearer a real hawk's.
- The markings are written twice, in `coat.py` (the Blender board) and `hawk.js` (per pixel in the game). Change both.
- The underwing hangs in its own shade over green ground and draws nearly black, so `hawk.js` lifts it, by how far each face looks up (`rig.skyward`). One fixed lift blew out white when a raised wing turned to the sun.
- The feet stand closer (z 55) than the front picture draws them, or they straddle the top of a snag, where it perches most.
- With a catch its legs hang part way down (`rig.laden`) and the prey is placed at its feet (`gripAt`). `rig.leg` and `rig.toes` must follow `form.py` if the legs move.
- A tucked thigh takes the belly's colour in flight, or it shows as a disc.
- `K` is in both `form.py` and `hawk.js`: change both. `sprite.size` stays 22: the simulation reads it.

## Checking it

- `hunt.mjs pnw:hawk vole OUTDIR` films a real hunt; `pose.mjs pnw:hawk vole OUTDIR` stages it eating, standing, perched and on its nest.
- `views.mjs pnw:hawk OUT.jpg walk,wingbeat,levels`, then look at `fly=1.42` (carrying) and `fly=2` (striking) in the close-up page: the shank must stay joined to the thigh.
