# 0039 Steady flight, level reef fish, ducks on the creek, an eased follow camera

## Rules

- Drawing only: the simulation is unchanged.
- A bird in level flight holds a cruise height (`holdCruise` in `render3d/flight-clearance.js`): it climbs when the way ahead needs it and glides down only after `HOLD` (1.5 s), at `GLIDE`. It climbs out of a crown it finds itself in by its climb rate (`CLIMB_ACCEL`), never a jump in height. The look-ahead is about 1.5 s of flight, 1.4 to 6 tiles.
- Leaving a snag or trunk, `anchorPose` takes back at most 70% of forward travel to close a perch offset, so the bird keeps moving forward. On the last leg only, ease down over the last 3.2 tiles toward the ground or perch. Stop looking for obstacles beyond the destination. Keep the cruise hold over crowns and during the first 1.6 seconds of launch until the last tile. Ignore residual simulation lift while settling in place. `flightPose` pitches with the eased vertical speed relative to travel, capped at 3 radians per second through the flare. Leave fishing dives, stoops and hovering to their own poses. `bird-flight-check` measures pitch and the median drop after arrival.
- How a bird flies is drawn by `flightPose` (`actors-fly.js`, after `dabblePose`; birds only, drawing only, 2026-11-27): its wings beat on their own clock (`st.wing`, which `bodyPhase` draws with), following the sim's phase, faster to land and climb away and held level in a glide; the offset returns to whole beats, so the sim's soar glide still holds the wings level. Landing, once the sim has it coming in (landed in the sim, its last 1.5 tiles, a vulture's last turn; not hovering to eat on the wing), it flares through the last `FLARE_H` down to `st.restY`: wings open and beating, nose up, legs forward in the last `REACH_H` (the fly slot over 1 on a bird, never while it holds prey, `a.prey`); never in a cruise or a plunge, and in a stoop only for its strike (below). A duck's flare wins over the afloat tuck until it is down. Bank from the smoothed turn rate, capped by style. Styles by trait `flightStyle` (`soar` glides between beats, `bound` folds and dips by `st.undul` drawn on top of the steady line, `swoop` banks steeply (the swallow passage's sideways weave, `WEAVE` in `sim/bird-passage.js`, is the one sim change: a flyover, no ecology), `steady` the default). Every cycle runs on the sim phase, so pause freezes it. Check: `node tools/bird-flight-check.mjs [--report]`.
- Birds of a passing flock each beat at their own steady rate, 95 to 105% of their kind's (`beatRate` in `sim/bird-passage.js`, from the bird's id, never a random draw), so none stay in step across the map. It drives the wings' `phase` only: never flight speed or the V. Walkers get no such rate: their steps follow the ground covered, and it would slide the feet. Check: `bird-flight-check`.
- For sculpted hunters (`rig.laden`), keep the flight clock and wings active while the drawn bird is still descending, even without prey. Reaching forward with the feet holds the wings fully open. Begin folding from that pose after touchdown. `bird-landing-check` checks the owl's actual drawn phase and opening. With prey, `SETTLE` (7 plus the remaining flight blend) keeps the wings at mantle width while the body and legs settle or lift off. Keep `birdLay`, `birdLevel`, `birdOpen` and `wingsOpen` in sync. `raptor-swoop-check` limits changes in both body tilt and wing opening.
- Legs stay tucked in the air whatever the wings do (2026-12-06, grazing-necks s3: a bounding jay or woodpigeon hung its legs straight down every time it folded, because one fly slot carried both). The fly slot on a bird: under 0 afloat (legs tucked under), 0–1 wings open, 1–2 reaching to land (`1 + reach`), from 2.5 `AIR + open` (in the air, wings part shut, legs tucked: a bound's fold, a stoop, a plunge), from 4.5 `STAND + open` (standing, wings part open: mantling). Read it back with `wingsOpen`, never `clamp(fly, 0, 1)`. A stoop (`a.stoop` in a hunt): wings swept part shut and held, nose down `STOOP_PITCH`; past `STRIKE` (0.85) the feet go forward and the wings open, the strike. Check: `bird-flight-check` (`legs`), `node tools/bird-legs-probe.mjs [map]` per species and state.
- On the ground a bird opens its wings only through the standing slot (`STAND` + opening): mantling (`mantlePose`), bathing and preening (`splashPose`, eased in `st.splash` by `gait`, 2026-12-25). Never ease `st.fly` to a part-open value for a standing bird: anything between 0 and 1 reads as partly airborne, so the body levels and the feet lift. Check: `node tools/bird-bathe-check.mjs`.
- `motion-smoothness-check` measures a bird's line without its bounding dip (`st.y - st.undul`).
- Reef fish swim over a smoothed seabed (`smoothSeabed`), and their lift over coral and rock eases like a body (`easeCoralLift`). Both reset when the animal comes back into view (`returning`).
- Floaters float at the drawn water (`Actors.floatLevel`), not `waterSurfaceY`; where the drawn water is too shallow they stand on the bank. No shadow afloat: that includes a seabird resting on the reef's sea (`c.fl = seaY`), whose bird-shaped shadow on the seabed read as a bird lying on the bottom.
- A bird afloat (`c.afloat`, set in `drawnHeight`) tucks its legs back under it, paddling (`dabblePose` in `actors-fly.js`). It is sent to the shader as a negative `fly` on a bird (no new instance slot); the shader clamps a bird's `fly` to 0 and reads the tuck from it. Below its waterline it is tinted into the creek's green-grey, deeper more (`vUnder` in `animal-material.js`): the waterline is where `uFloatAt` (the model's centre x at `sink` height) lands, which is the point `dabblePose` tips it about, so it stays on the surface. The water's own see-through depends on the bed's depth, so without the tint a dipped head looked dry.
- Dabblers (trait `dabbles`, duck kind) tip up for about 3 s every 11 to 17 s while afloat, still or drifting, and not alert, bathing or preening (`dabbleTip` in `eating-pose.js`): pitch 1.25 rad nose down about that waterline point, head down, feet untucked to paddle at the surface. Drawing only, on the render clock like nibbling.
- The follow camera's height rides a spring within 0.25 tiles of the animal (`followHeight`).
- Check: `node tools/motion-smoothness-check.mjs`, `node tools/bird-flight-check.mjs`; floating ducks at eye level on `pnw` (a mallard spawned on the pond, `renderer.setEyeLevel`, `eyeLook.yaw` to see it side on).

## History

Decided 2026-11-11 (idea batch wildlife-polish, session 2). Drawing only: the simulation is unchanged.

### Context

Cole: bird flight "bobs jerkily up and down"; a mallard sat submerged near a creek edge; reef fish
"rise and fall over coral" and the follow camera is bumpy.

- **Birds.** The drawn height of a flier was its flight height over the ground under it, or over the
  crowns about a second ahead (`clearCanopy`), worked out afresh every frame and eased toward
  (`easeBirdHeight`). Over a forest it climbed over each crown and sank between them; over rolling
  ground it followed each rise. A bird that found itself inside a crown was lifted out at 8 tiles a
  second (0.4 tiles in one frame), and a climb stopped dead at the top (climb rate 3 to 0 in one
  frame). The wing beat doesn't move the body (`uBob` is off in flight), so the bob was all height.
- **Reef fish.** A fish's height was a fraction of the water between the seabed right under it and
  the surface, so it rose and fell with every rock and hollow. Its lift over coral eased at a fixed
  rate, so a coral head coming into a big fish's 0.7-tile look-ahead lifted a grouper or a dugong
  0.3 tiles in one frame.
- **Ducks.** Floaters floated at `waterSurfaceY`, the tile's lowest corner plus its fill. The drawn
  creek sheet (`terrain.waterAt`) takes the highest level of the tiles round a corner, so on a creek
  stepping down from pool to pool it stands above that, and over the bank's edge there's drawn water
  where the tile isn't water at all. In a PNW soak 486 of 7064 afloat duck samples were under the
  drawn surface, by up to 0.09 tiles.
- **Camera.** Following an animal in the usual view centred on its drawn height exactly, every frame.

### Decision

- **A held cruise height** (`holdCruise` in `render3d/flight-clearance.js`). In level flight a bird
  climbs as soon as the way ahead needs it, but comes down only after the way has been lower for
  1.5 s (`HOLD`), and then as a shallow glide, 0.35 tiles a second (`GLIDE`). It looks about 1.5 s
  of its flight ahead (1.4 to 6 tiles) so it starts climbs early. Off level flight (take-off,
  landing, a stoop) it's the plain target as before.
- `easeBirdHeight` brakes in time: its climb rate is never more than it can stop from by the
  target, so a climb rounds off into level flight. A bird inside a crown climbs out by its climb
  rate (up to 4 tiles a second), not by a jump in height.
- **Reef fish over a smoothed seabed** (`smoothSeabed`): the height averaged over a ring 1.2 tiles
  round it, eased. The seabed right under it is a floor too, with the coral (`coralFloor`). The
  lift over both eases like a body (`easeCoralLift`): up at most 2 tiles a second, down a quarter of
  that, its rate building and fading. Big fish look 1.4 tiles ahead for coral, not 0.7.
- **Ducks and every other floater** (`FLOATERS` in `render3d/actors.js`) float at the drawn
  surface where there is one (`Actors.floatLevel`), and on drawn water off a water tile wherever
  it's deep enough to float; where it isn't, they stand on the bank. No ground shadow afloat.
- **The follow camera's height eases** (`followHeight` in `render3d/animal-camera.js`): a critically
  damped spring, never more than 0.25 tiles (`FOLLOW_LAG`) from the animal. Across and along the
  ground it still follows exactly, so a fast animal doesn't slide off-centre. A new animal, one
  that moved a tile or more since the last frame, or one whose own height jumped more than half a
  tile in a frame (the tree it was in is gone) is centred outright. The eye-level camera already
  eased its position; it gets the smoother animal heights for free.

### Measured (`tools/motion-smoothness-check.mjs`, frames 0.05 s apart)

| | before | after |
|---|---|---|
| PNW birds, level flight: jolt 99% (tiles a frame) | 0.213 | 0.0225 |
| PNW birds: quick up-and-downs a minute | 7.3 | 0.4 |
| Atlanta birds: jolt 99% / quick bobs a minute | 0.098 / 10.5 | 0.0225 / 0.7 |
| Reef fish swimming: jolt 99% / quick bobs a minute | 0.036 / 3.1 | 0.010 / 2.0 |
| Reef fish: biggest one-frame lift over coral | 0.3 | 0.02 |
| Camera following reef fish: jolt 99% | (= the fish) | 0.0035, at most 0.21 tiles behind |
| PNW ducks afloat under the drawn surface | 486 of 7064 | 0 |

0.0225 is `CLIMB_ACCEL` times a frame squared: the eased climb's own acceleration, the most any
smooth climb can show. `follow-height-probe` (robin): worst frame 0.59 → 0.22 tiles, jolt 0.077 →
0.023. `Actors.update` cost unchanged in node (0.05 ms reef, 0.08 ms PNW per frame).

### Consequences and gotchas

- `flight-canopy-check`: the take-off grace is now 1 s (was 0.6 s). Out of a tall crown, a climb
  with no jump in it takes about a second; after that, fliers are inside a crown less often than
  before (0–0.3% of samples against 0.1–0.3%). Its jolt limit is now 0.05 (was 0.4).
- `animal-locate-check` now asks for exact centring across the ground and the camera's height
  within `FOLLOW_LAG` of the body (it asked for the body pinned exactly every frame, the opposite of
  an eased camera), and checks a running salmon's leap on the fish, not the camera.
- A bird in level flight can be up to 1.5 s plus a glide higher than its plain flight height: over
  a clearing just past a forest it stays up at crown height for a moment. That's the point.
- Any new floater kind goes in `FLOATERS`; it floats by `floatLevel`, not `waterSurfaceY`.
- Checks: `tools/motion-smoothness-check.mjs` (birds, reef fish, ducks, camera), `flight-canopy-check`,
  `reef-coral-clearance-check`, `bird-landing-check`.

### 2026-11-13: tucked legs and dabbling

Cole: mallards should tip up to dabble now and then and tuck their legs afloat; a floating duck's
legs hung down in a standing pose, visible through the clear creek. Then, seeing the first tip-up:
"I'd love for it to look like their head is under water, currently you can't see it's under
water." The tint below the waterline is the answer to that: the water mesh's transparency comes
from the bed's depth, so it can't show how deep a head is. Wood ducks dabble too (kind default);
geese passing over share the duck kind but only fly.

