# Coho salmon (PNW), a male in spawning colour

`Coho-v04`, built fresh by Claude Code at Cole's request (2026-12-22) from Gemini (Nano Banana) references (side, top, front and rear; Gemini failed the front three-quarter three times). Cole approved the look and movement on 2026-12-23. The game draws it through `js/render3d/animals/coho.js` (`cohoSculpt` in `js/data/animals-pnw.js`) and the generated `coho-data.js`.

This folder holds only what makes the fish a coho: `form.py` (outline, fins, face lines, triangle caps, traced from `side.png`), `face.py` (the sculpted face, with the hooked jaw) and `coat.py` (soft colours). The steps are the trout's, run with `FISH=coho`:

- `FISH=coho ../cutthroat-studio/all.sh PACKET Coho-vNN` builds a master, its PLY, the three game levels (700 / 1,500 / 4,500 triangles) and `Board.png`. `FISH=coho ../cutthroat-studio/look.sh PACKET quick 3` is a quick look.
- `../cutthroat-studio/shots.sh PACKET vNN coho`, `node ../cutthroat-studio/board.mjs PACKET vNN coho`, `node ../cutthroat-studio/motion.mjs PACKET coho` (ends with leaps) and `node ../cutthroat-studio/live.mjs PACKET coho [old]` (a real run up from the river, a leap, a bear's meal on the bank).

The packet is `tools/release-output/wildlife/pnw/coho` in the main checkout (not in git).

## Rules

- `top.png` lines up with `side.png` pixel for pixel, so the breadths in `form.py` are measured from it. `face.py` first makes the body egg shaped (narrow back, full low down) to match `front.png`.
- Everything in the trout studio's Rules holds here. The gill, mouth and eye are written twice: `form.py` and `coho.js`. The hook draws the snout tip down after the mouth is cut, so the front of the mouth line in `coho.js` sits lower than in `form.py`.
- Spots go on the back, the dorsal fin and the upper half of the tail only. A bare lower tail lobe is what tells a coho from a Chinook.
- From its belly line (`mo.belly`) to the tip of its dorsal fin the fish may stand at most 8.1 units tall. The game gives river fish 0.105 tiles of water. A taller one is held up until its fin breaks the surface, and then the lens that shows a selected fish through the water switches off (`uLookUnder` in `scene.js`).
- Young coho (`juvenile`) are drawn as this same fish, half size, as they were before.
