# 0092 Grown animals of a kind differ a little: size, coat shade and antlers (elk first)

2027-01-01. Cole asked whether plants and animals should be procedural. Species stay real and handmade; individuals vary.

## Rules

- A species opts in with `varies: { size, coat, rack }` on its definition. `size` is how far either way its drawn size strays (0.05: 95% to 105%); `coat: true` gives it one of 49 shades (7 light, 7 warmth). Only the elk has it so far.
- **Drawing only.** The simulation never reads it: food, speed, hunting, positions and spacing go by the species' usual size. So it can't move the balance, and a sim module must not import `render3d/animals/individual.js`.
- Both come from the animal's id (`individualScale`, `coatShade`): the same for life, through calf, antlers and its carcass, and after a save. Nothing is stored.
- Keep `size` to about 0.05. A drinker stands by its species' usual length (0091), so a 5% elk's muzzle is about 0.008 tiles (6 cm) off. The gait takes the drawn size, so hooves still plant.
- The shade rides in fours on the instance's `aEar.x` (`packEar`), as the head's lead does on `aEar.w`. Don't give it an attribute: the elk has one left of 16. An ear's `back` must stay under 2 radians.
- The shade multiplies the whole coat texture, antlers, hooves and eyes too. It is drawn only by models on the elk's shader (elk, black-tailed deer); another model needs `SHADE_VERTEX` and `SHADE_COAT` in its own branch first. The check fails otherwise.
- **Racks** (`rack: true`, `render3d/animals/rack-shape.js`): the one sculpted rack, up to 10% larger or smaller, 7 degrees wider or narrower, 6 swept up or back, and a little uneven. Four steps from the bull's id ride in fours on `aEar.y`, so it is his every year, velvet included. Its vertices are tagged `aPart` 8.25 (`RACK_PART`); anything reading parts must take that as the head.
- `rackPoint` is the shader's `rackShape` in JavaScript: change both together. The base never moves (`FIRM`). A carcass eases to the sculpted rack before its skull shows.
- Sparring bulls stand off by `rackStandoff`, each for his own rack. **Change `RACK` and its three numbers must be fitted again.** The black-tailed deer's rack roots elsewhere: fit `ROOT` and the standoff for it before giving it `rack`.
- In GLSL, add a half before dividing a packed number and taking `floor`: a graphics chip may round an exact division to just under a whole number (the first version drew the wrong racks and warmths).
- **Checks:** `animal-variety-check`, `rack-shape-check`, `rack-shape-browser-check`, `antler-thrash-check`, `antler-year-check`, `ear-ride-check`, `elk-integration-check`, `animal-shader-check`, `perf-guard-check`. Pictures, alike and then varied: `nice -n 15 node tools/animal-variety-shots.mjs <out> [map:species] [zoom] [males]`.

## History

Plants already varied (size, turn, colour, leaf morphs); two adult animals of one sex and age were identical. Generated species were turned down: an invented animal has no real diet or habitat for the simulation to rest on, and generated bodies would break the fitted walking and drinking.

Light first strayed 16% (linear) and warmth 7%. In the game's own view the herd still looked alike, so they are 26% and 10%. The ranges were set by eye, not measured from photographs.

Racks came the same day. Without a standoff for each rack, the largest came within 0.55 units of the rival's face (limit 0.72) and the smallest stood 4 apart; with it, 1.55 and 2.7. Fully generated racks were turned down: each is its own model and draw call, and worse up close than the sculpted one.

Ideas left for later: racks by age (spikes, small racks, full, past prime), real colour forms (cinnamon black bears), temperament (which would touch balance), more tree shapes.
