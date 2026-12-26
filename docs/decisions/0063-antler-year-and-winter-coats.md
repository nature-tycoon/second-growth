# 0063 Antler year and winter coats

## Rules

- An antlered male's rack follows his species' `antlerYear` trait (`[cast, clean, spread]` in days of the game year, 0 = 1 March; kind default in `animal-kinds.js`, species override on the def): bare pedicles for `BARE_DAYS`, velvet in three sizes, then hard. Each animal's days are fixed by his id (up to `spread` days late) and a young male (under mature + 2 years) is `YOUNG_LATE` days later still (`js/data/antler-year.js`, `antlerStage`). Ask the trait, never the species.
- Every calendar must leave every male hard through `RUT` (Sep–Nov) and cast after it: `clean + spread + YOUNG_LATE ≤ 60`. `tools/antler-year-check.mjs` fails otherwise.
- Drawing only, with one exception: a stag in velvet doesn't spar (`sparring` in `sim/animal-life.js` asks `hardAntlers`). Sex, food, `rubs`, the obstacle disc and the rut all still read `sprite.male.antlers`.
- Looks come from `drawDef(def, a, month, day)`: pass `game.day` where an animal is drawn. Without a day (field guide, the sim's measures, `headReach`, a kill's remains) it's the hard rack and summer coat. Each stage is its own cached look and model (`key:bare`, `:v1`…, `:moult`, `:winter`), so a day never rebuilds geometry; only animals whose stage changed switch pool.
- Velvet is `velvetRack` in `quadrupeds.js`: the hard rack's parts scaled about each side's root, pushed out along their normals and recoloured; `matte` parts get no shine (`Model.build`). A new antler shape goes through the same builder and gets velvet for free.
- Winter coat: `sprite.winterCoat = { on, off, spread, ...colour overrides }` (fallow, roe), with a half-way `moult` look for `MOULT_DAYS` each way (`coatStage`). Only string colours are blended.
- `Actors.warmAnimals` re-queues the looks of the coming days (`drawLooks(def, day)`) every 4 game days, so a first cast or moult is built in idle time, not mid-frame.
- `SPAR_FIT` (actors.js) per antler type: racks touch, faces apart; measured in `antler-year-check`. The sculpted bull nods around `motion.dip.base` during a bout. Check that pivot at lock and at peak impact, when both bulls lean in and close the gap.

- Black-tailed deer use the elk decoder with a separate `bt` stage prefix. Doe03 and Buck03 have one gait palette each. Buck stages share the same body vertex order and six drinking offsets per vertex. Append rack vertices after the body so the shader moves them with the skull. Keep the shorter grazing reach in sync with the terrain table. Run `node tools/elk-integration-check.mjs` for both herds.

## History

2026-12-05 (idea batch weald-next, session 4). Every deer carried hard antlers all year. Calendars from the real ones: fallow cast late April–May, clean by late August; red deer late March–April, clean by early September; roe cast in December, grow in velvet over winter, clean in April (real roe cast from late October, held back to after the game's November rut); elk and the kind default early March; white-tailed deer January–February; black-tailed deer February–March; sambar March–May with a wide spread (no fixed season in the tropics). August sparring now waits for clean antlers, so it happens in the last third of August. No moose or caribou in the game yet, so no antlered females.

Velvet was chosen as discrete looks rather than a per-instance shader value: deer use the same material as canopy climbers, which already use every vertex attribute some GPUs allow (0018), and a look per stage reuses the winter-plumage path. Cost: up to five extra models per antlered species, built in idle time; at most two or three in use at once.

SPAR_FIT: measured lowered-head geometry at 0.8 (the default) had fallow, red and roe faces touching. Fallow 0.9 (palms about half within reach of each other, faces ~3 units apart), red 0.85, roe 0.95. White-tailed and black-tailed racks at 0.8 stop a little short of touching; left as they were.
