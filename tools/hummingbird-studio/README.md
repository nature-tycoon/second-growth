# Rufous hummingbird (PNW)

`Hummingbird-v07`, built fresh by Claude Code from Gemini references (side, hover, top, quarter, front, rear, female), approved by Cole on 2026-12-25. Female and male share one body (`hummingbird-data.js`) and wear two coats (`js/render3d/animals/hummingbird.js`). The method, the shared scripts and the build commands are in [the robin's README](../robin-studio/README.md); the packet is `tools/release-output/wildlife/pnw/hummingbird` in the main checkout.

- `./all.sh PACKET Hummingbird-vNN` builds the master, its PLY, the three levels (1,200 / 2,400 / 6,400 triangles) and `Board.png` (the male; `SEX=hen` for the female). `K` is in `form.py` and `hummingbird.js`: change both, then rebuild. About 9.6 units long against the old model's 13.3, so its body is smaller than a wren's; the bill is drawn thicker than life to show from the play camera.
- `views.mjs pnw:hummingbird[:male] OUT.jpg hover` is the wing sweep at four moments, from three sides. `HOVER=1 [SPEED=1..4] film.mjs` follows birds at flowers on the live map, at any game speed; `REST=1` films it perched (it never hops).
- `node tools/bird-hover-check.mjs` holds the hover: bill level and in the bloom, wings sweeping level and turning over, the wing clock at every frame rate and game speed.

## Rules

- `rig.hover` is the whole pose: how upright the body hangs, the sweep, the turnover, the small rise and fall, the wing clock and the blur. It travels in the gait slot from 0 down to -1 (`hoverSlot`), as a climber's hold does, so no other bird has it and no draw call is added.
- The wings beat on real time (`whir` in `actors-hover.js`), never more than `most` of a beat in one frame. On the simulation's clock a beat this fast stood still or ran backwards at some game speeds.
- The blur is pixels left out of the outer wing, more toward the tip, in a grain that moves with the beat. No transparency, no second pass.
- The bill goes to a flower the game drew: `Flora.blooms` keeps up to six per tile. From a tile with none it goes to the nearest on the tiles around, or, where none is kept (a tree in blossom), hangs low over the ground.
- It hovers too when it brakes to land or stays put in the air.
- The throat uses `rig.facing` (`birdFace`, how squarely the face meets the eye): orange-red turned to you, dark red turned away.
