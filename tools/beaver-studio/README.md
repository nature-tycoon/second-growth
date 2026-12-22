# North American beaver studio

The game uses this beaver at all three distances, through `js/render3d/animals/beaver-sculpt.js` (rig and weights) and `assets/beaver/`. `build.py` and `coat.py` wrote those assets: `Far`, `Usual` and `Close`, each a `.js` and a `.png`.

The packet is `tools/release-output/wildlife/pnw/beaver` (not in git). It holds the four reference views, the triangle budget (`budget.json`), earlier captures and a private checkout at `sculpt/`. `build.py` needs its `front.png` and `budget.json`. That checkout predates the toe fix in `8e00a5f8`, so bring its `beaver-sculpt.js` up to date before using it for a new review.

Use the Python environment from tools/cougar-studio/requirements.txt. From the repository root run

```sh
python tools/beaver-studio/build.py
python tools/beaver-studio/coat.py
out=tools/release-output/beaver-studio
packet=tools/release-output/wildlife/pnw/beaver
cp "$out"/{Far,Usual,Close}.{png,js} "$packet/sculpt/assets/beaver/"
(cd "$packet/sculpt" && node tools/wildlife-workflow.mjs measure beaver)
SCULPT_PYTHON=python nice -n 15 node tools/wildlife-workflow.mjs studio beaver
```

The studio emits static GLBs for inspection and packed game assets. The PLY contains the original 645,916-triangle surface before reduction. The normal pass and atlas seam checks use coincident rest coordinates. The neck probe reproduces the game nod only. Use the contact pilot, staged bank and Watch fixtures for dynamic evidence. Regenerate motion captures, the patch and the review evidence after changing any build. Never point the review at the procedural lab from the first attempt.

`coat.py --fur` writes a trial coat with soft painted fur clumps to `tools/release-output/beaver-studio/fur/`. Without the flag the output is the shipped smooth coat. The trial awaits Cole's decision (2026-12-21).

Copy new assets into `assets/beaver/` only after Cole approves. `node tools/beaver-studio/check.mjs` then checks the shipped model's neck seams, stretch and triangle budget at every level.
