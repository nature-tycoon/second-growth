# Pileated woodpecker (PNW), male

`Woodpecker-v09`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md), from six Gemini references. It is waiting for Cole's approval. The game draws it through `sculpted-bird.js`, `woodpecker.js` (rig and coat) and the generated `woodpecker-data.js`. Atlanta's woodpecker keeps its old model.

The packet is `tools/release-output/wildlife/pnw/woodpecker` in the main checkout (not in git). `./all.sh PACKET Woodpecker-vNN` builds it and `./look.sh PACKET quick` is a coarse look. The `.jpeg` references are as downloaded; `fit.py` scales and places them on the drawing canvas. `top.png` shows the bird from below (its underwing) and `flight.png` from above.

This folder holds only what is the woodpecker's own: `form.py` (every number), `face.py`, `coat.py`, `fit.py`.

## Rules

- It is a male: red forehead and a red stripe on the cheek, like the full red crown of the game's old model. A female has a dark forehead and a black cheek stripe. The game has no sexes for this species.
- It must not read as a crow with a red hat, an ivory-billed woodpecker (a big white patch on the folded wing) or a small spotted woodpecker. The folded wing and back are plain dark. White shows only on the face, down the neck, on the wing linings and as a small crescent on the open outer wing.
- The markings are written twice, in `coat.py` (the Blender board) and `woodpecker.js` (per pixel in the game). Change both.
- Black needs the slight warm tint in `woodpecker.js` (`warm`): the sky turns a neutral black navy, and a stronger tint turns brown in the sun. The red is a dull crimson because the game's light brightens it.
- On a trunk (`rig.cling`, robin-studio's README) it hangs 16 degrees off the bark with both feet and its tail tip on it, and its bill meets the bark at each blow. `node tools/robin-studio/climb.mjs` shows it on real trunks, `views.mjs … cling` on thin and thick test trunks, and `woodpecker-trunk-check` measures feet and tail against the drawn bark.
- `TAIL_POINT` narrows the tail feathers to stiff points.
- The innermost wing feather is narrow at its root (`form.py`), or its corner stands on the back on the downbeat at the far level.
- The crest lies back as the body levels out to fly (`rig.crest`).
- `K` is in both `form.py` and `woodpecker.js`: change both. `sprite.size` stays 16: the simulation reads it.
