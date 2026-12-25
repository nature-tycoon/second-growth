# Great blue heron (PNW)

`Heron-v02`, built fresh by Claude Code (2026-12-25) with the shared bird method in [robin-studio](../robin-studio/README.md), from seven free Google Gemini references (side, quarter, front, rear, wings from above, flight side). Cole approved it on 2026-12-25. Atlanta's great blue heron and the Weald's grey heron keep their older models.

The packet is `tools/release-output/wildlife/pnw/heron` in the main checkout (not in git). `./all.sh PACKET Heron-vNN` builds it, `./look.sh PACKET quick 2.5` is a quick look. Review tools are the robin's (`pnw:heron`), and two of its own: `wade.mjs` films it fishing on the live map, `nests.mjs` pictures a colony.

`form.py` holds every number, in side.png pixels drawn `U` = 1.6 times larger so the shared feather offsets suit so slim a bird. `face.py` shapes the bill and eye, `coat.py` the soft colours. Marks are drawn per pixel in `js/render3d/animals/heron.js`.

## Rules

- The neck is a chain of eight straight lengths (`rig.sneck`): poses are the angle of each length, so it can never stretch or pinch. Its middle line is in two places that must agree: `NECK_LINE` in `form.py` and `sneck.line` in `heron.js`. `SKULL` in `form.py` keeps the head and bill in one piece: without it the bill's tip bent with the neck.
- `billAt` and `reachTo` follow the same chain: the bill stops where its tip meets the water or ground it stands by (`neckReach` in actors-ground.js), so a strike lands at any depth.
- The strike and swallow are drawing only (`swallowHead` in eating-pose.js, `drawSwallow` in actors-common.js). The simulation's meal lasts about a second, so the drawing keeps its own clock of 2.6 seconds and stops at once if the bird walks or flies. It takes the head slot down to -2 (bill thrown up).
- The legs fold at the hock (`rig.step.hock`), knee forward, and the planted foot keeps pace with the ground. In flight they trail straight behind.
- Head and breast plumes are thin sheets that ride the neck (`PLUMES`, part 8), each from one place along it.
- Field marks: white face, wide black stripe over the eye into the plumes, white crown centre, yellow eye, blue-grey lores with a yellow patch, dusky and orange-yellow bill, streaked line down the front of a grey-lilac neck, chestnut thighs and wrists (these tell it from the grey heron). Wing tops stay plain: Cole's choice.
- `K` and `U` are in both `form.py` and `heron.js`: change both. `sprite.size` stays 26: the simulation reads it.
- Triangles 1,696 far, 3,196 usual, 7,594 close (the old model: 3,152, 5,252, 7,596).
