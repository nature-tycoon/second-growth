# Northern red-legged frog (PNW)

`RedFrog-v05`, sculpted fresh by Claude Code at Cole's request (2026-12-22) from five Gemini (Nano Banana) references. Approved by Cole on 2026-12-23. The game draws it through `js/render3d/animals/redlegged.js` (`redLegSculpt` in `js/data/animals-pnw.js`), the generated `redlegged-data.js` and the shared `sculpted-frog.js`.

The packet is `tools/release-output/wildlife/pnw/redlegged` in the main checkout (not in git). Only this frog's own numbers live here; the scripts are the chorus frog's ([treefrog-studio](../treefrog-studio/README.md), whose Rules apply):

- `FROG=redlegged ../treefrog-studio/all.sh PACKET RedFrog-vNN` builds master, PLY, the three levels (600 / 1,400 / 4,200) and the board. Never reuse a revision name.
- `../cutthroat-studio/shots.sh PACKET vNN redlegged`, then `motion.mjs`, `live.mjs` and `board.mjs` in treefrog-studio with the key `redlegged`.

`form.py` is traced from side.png and top.png, `face.py` adds the face and the ridges, `coat.py` the soft colours.

## Rules

- No toe pads: `KNOB` and `PAD` taper the digits, `WEB` stretches skin between the hind toes. `build.py` leaves all three off for other frogs, and the chorus frog's data rebuilds byte for byte.
- The near leg stands lower than the body in side.png, so its heights are read from row 672, the body's from 660.
- Eye, eardrum, nostril and lip positions are written in `form.py` and `redlegged.js`; the ridge's path (`RIDGE`) too. Change both together.
- The red is only on the undersides: a thin line when it sits, plain to see when the legs open in a leap.
- `inkFleck` keeps each dot inside its cell. Raise a size and check it still fits, or dots get cut square.
- Map light turns the brown orange. Judge the colour in `live.mjs` pictures, not on the board.
