# 0020 Watch mode and eye level

## Rules

- Watch mode is `js/ui/watch.js` (`C`); the director picks by `interest()` and `pick()`. The caption reuses `UI.agentStatus`. Clicks, drags and wheel in watch mode never reach the map. Shuffle (`Watch.shuffle`) is off at eye level, on in the usual view.
- Keystone moments leave the eye camera (`Cinematics.play` calls `setEyeLevel(null)`) and the next shot returns to eye level; a click during a moment does nothing. Check `tools/moment-camera-browser-check.mjs`.
- Eye level is a ride-along camera (`js/render3d/eye-camera.js`), never closer than 0.3 tiles to the ground. Framing comes from the drawn model (`Fauna.height`/`st.tall`, `Fauna.extent`), not sprite numbers. `EyeCamera.forward` is where the eye looks; `heading` follows the animal’s settled course. Keep automatic turns delayed and rate-limited, independent of manual orbit. Bound horizontal tracking lag so a reversing animal stays in frame (see `watch-check`).
- An eye-level view starts straight behind the animal, or, when another animal is round the lens or across the line of sight, at the nearest clear angle round it in 15° steps, else the least blocked (`EyeCamera.clearStart`, kept as the ordinary `orbit`). Only on a fresh start, never per frame. Bodies are boxes round the drawn models, antlers included (`Actors.bodiesNear`, `Fauna.box`); `Actors.gather` poses the neighbours for that one frame even where the last view culled them.
- The usual view's zoom is `FILL / drawn length`, between 2.3 and `CLOSEST` (13.5: a vole about 100 pixels long, a deer 150). Small animals never switch to eye level by themselves (Cole, 2027-01-01). Leaving puts back the zoom from before, also when watching starts again during the glide out (`glideOut`).
- In free eye view, hold + or − (or the on-screen arrows) to leave the animal and change altitude. Hold world height over dips within 12 tiles of walking height so the land stays inside daytime haze. Landing resumes terrain following. Vertical drag overrides the automatic downward tilt. Keep swimming below the reef surface. N returns to animals.
- Apply only one distance haze per camera. Eye level uses perspective fog (clear daytime 15–34 tiles, cloud 10–31). Keep the overhead gradient easing separately and switch it off after selecting the eye camera, or turning above the land reveals a second veil tied to the map azimuth. Check `tools/horizon-browser-check.mjs` and `tools/eye-angle-browser-check.mjs`. The latter isolates the close coat and plants within two tiles, since whole-frame averages can hide a pale foreground.
- Fog stays in every shader permanently (pushed to ~1e5 in the usual view) so switching to eye level never recompiles materials. Keep it that way.
- three's fog is applied after tone mapping in sRGB (`fogColor`): a ShaderMaterial that fogs must mix in after `colorspace_fragment` (as `sea.js` does with `uFogOut`), or the horizon shows a band.
- Eye level only: far plane 34 tiles (14 under water, `WATER_FAR`), perspective culling in `ActorView`, distant models by distance (`begin(ppu, eye)`), plant detail `Renderer.eyeDetail` close by and lighter models with distance (`Flora.eyeCuts`, 0081), 2D effects layer skipped.
- Lightning bolt: segment ends use `aOther = 2B − A`, and the material must stay double-sided or strips running the "wrong" way are culled. The flash is exposure, not a light. Lightning is drawing only; it never starts a fire.
- Thunder (`js/audio/thunder.js`) uses real recordings (0002), credited; `node tools/thunder-check.mjs`. Graphics → Weather off and the reef turn rain, snow and lightning off.
- On the reef the eye stays on the animal's side of the surface (`EyeCamera.update(…, seaY)`). Perched birds on conifer boughs get a `PerchBough`; birds on snags sit on the top (`Actors.snagSite`).
- A click or tap in watch mode (not a drag) locks the camera onto the animal under it (`Watch.tap`, `Watch.lock`: the shot never ends while locked, at eye level too); empty ground, Esc (before it leaves watch mode), the chip's ✕, Next, walking and a keystone moment let go. `pickAgent` projects through the eye's camera at eye level. The date sits in the top letterbox bar (`showDate`, the map's own season names). Two fingers twisted on the map turn it (`Renderer.twistAt`) once past `TWIST_START`, so a pinch's wobble never does. Check `tools/watch-lock-browser-check.mjs`.
- The animal inspect panel's first button, **Watch** (`data-watch`, `Watch.watchAnimal`), starts watching locked onto that animal in the view used last. The camera button, menu and C also lock onto the animal if Inspect is still following it. Panning away cancels that follow even if the panel stays open. Entering switches to watch pace and leaving puts the speed back (rules in 0021).
- Phones: check the watch bar in landscape (812×375). Check `node tools/watch-check.mjs`. Eye level is unmeasured on the low-end target: run `tools/play-profile.mjs` with watch mode before promoting it.
- The time-lapse (`ui/timelapse.js`) runs inside watch mode with `start({ lapse })`: no bar (`#watch.lapse`), one slow eased drift by `lapseShot` round the densest part of the planting (`densest`, `ui/opening-plan.js`), never an animal, ended by any input through a capture listener (`Watch.key` stands aside). Its days come from the game's own lapse clock, not a speed (`Game.startLapse`/`lapseDay`/`stopLapse`: each day exactly as `balance-sim` steps it, in parts between frames by a frame-rate budget, at most 60 days a second; monthly autosaves wait for its end). Animals, carcasses and visitors aren't drawn meanwhile (`Actors.hidden`). At the end, one newcomer at normal speed, then the line. Keystone moments wait (`isBusy`), and fire and flood banners and the event pause stay off while it runs. Checks: `first-minutes-browser-check`, `opening-lapse-check`; numbers: `tools/timelapse-probe.mjs`.

## History

The storm effect uses a tapered white channel and finer offshoots. Two depth-tested quads share the bolt mesh for cloud and contact glow. Keep the lower glow above the ground so terrain cannot cut a hard line across it. The weaker return stroke reuses the channel and never queues a second thunder sound. Check both views and cloud-only flashes with `tools/watch-check.mjs` and `tools/thunder-check.mjs`.


2026-10-23. Cole asked for a cinematic mode just for watching, and to explore watching in first person.

### Decision

**Watch mode** (`js/ui/watch.js`, key `C`, the camera button beside the rotate buttons, or Menu →
Watch). The panels go, thin letterbox bars come in, and the camera directs itself:

- It picks an animal by what it's doing (`interest()`: a rush or hunt counts most, then carrying or
  eating a catch, sparring, fleeing, play, drinking, bugling, feeding; a young one at its mother's
  side counts extra). Recently shown species are less likely, so shots vary.
- It glides over (closer for small animals), follows for about 16 s with a slow drift round, and stays
  through a hunt or chase for up to 40 s. Every fourth shot is a wide view of the land.
- A caption names the animal and gives the inspector's status line (`UI.agentStatus`, taken out of
  `agentHTML` so both share it).
- Keystone moments still play, and the director starts a new shot once one ends.
  At eye level the moment leaves the eye camera (`Cinematics.play` calls `setEyeLevel(null)`; the eye
  view used to stay on while the overhead camera flew unseen) and the new shot goes back to eye level
  (2026-11-02). During any moment a click on the map does nothing: clicking an animal used to follow it
  and stop the glide in (`glideToAnimal` clears `fly`). Continue or Esc ends a moment. Settings →
  Gameplay → Keystone moments off turns each into a notification. Check: `tools/moment-camera-browser-check.mjs`.
- The game runs at whatever speed it was (until 2026-12-07: now watch pace, 0021). The bar has the top bar's speed buttons (pause, watch pace, 1–3;
  added 2026-10-24 at Cole's request), and Space, 0 and 1–3 work too. Clicks, drags and the scroll
  wheel never reach the map; they only bring up the bar (speed, Next, Eye level, Done). The − on the
  bar's end (or `H`) tucks it into one small, faint button, and then moving the mouse leaves it
  away until that button is pressed. Esc or C leaves and flies back to where the
  view was.
- **One species** (2026-10-24, Cole: "track a specific animal species"). The chip at the start of
  the bar (or `S`) lists the species out right now (awake, not leaving), most numerous first, with
  their portraits and counts. Choosing one narrows `pick()` to it: Next and each new shot move
  between its animals, wide land shots are skipped, and when it's the only one out the shot just
  carries on with it. If none are left (all gone, or asleep for winter) the director goes back to
  all animals and the chip says so. Works the same at eye level. To keep the bar tidy, the line of
  key hints it used to carry went into the buttons' tooltips. Phones are played in landscape, where
  the bar fits on one row (checked at 812×375); below 960 px wide the caption hides while the bar is
  up, since a long name would run under it. Narrower than 620 px (an upright phone, not the target)
  the chip takes its own row above the other controls.

**Eye level** (`F` in watch mode; `js/render3d/eye-camera.js`). This is a ride-along view rather than
literal first person: a perspective camera low behind the animal, a little above its head, looking
the way it faces. I chose that over a head camera because a head camera dips into the grass
whenever the animal grazes, swings with every glance, and never shows the animal you're watching.
The eye is never closer than 0.3 tiles to the ground, since a tortoise's real eye height is a wall
of grass blades. On upright phones the view widens so the animal isn't cropped.

**Big animals** (2026-10-24, Cole: "too zoomed in on large animals like elephants and giraffes").
The eye's distance came from the sprite's numbers, which leave out a giraffe's neck (0.73 tiles
against 1.42 drawn) and an ostrich's (0.30 against 0.76). The pose now carries the model's real
height (`st.tall`, from `Fauna.height`, measured once per model), and past 0.6 tiles (a deer) the
eye steps back three times the extra height, never nearer than 2.6 heights; the eye also rises to
at least 0.6 of it. A deer and anything smaller frame as before. An elephant now sits about 3.6
tiles off (was 2.5), a giraffe about 5 (was 2.3). `watch-check.mjs` holds those proportions.

**Small animals** (2026-10-24, Cole: "too far zoomed out on some animals especially small ones and
capybaras"). The usual view's zoom came from the sprite's height, and species without one (capybara,
squirrels, otters, most birds and fish) counted as 40, as tall as a bear, so they got the widest
shot (2.3). It now comes from the model as drawn (`Fauna.extent`: its longer side, length or
height, times the animal's scale): the zoom makes that about 150 pixels (`FILL`), between 2.3 and 8
(`CLOSEST`). Watch mode may go past the wheel's 4.5 (`flyTo`'s `maxZoom`); the ground and grass
still hold up at 8. A capybara is now at about 7.9 (was 2.3), a deer 5.6 (4.2), a cougar 3.8 (4.2),
a giraffe 2.3 (3.5). The smallest (frogs, songbirds, butterflies) stop at 8, under 150 pixels.

**Swinging round** (2026-10-24, Cole: "if you haven't hit wasd in eye-level mode you can rotate
around the animal while still following it by dragging or using q/e"). While the eye follows an
animal, a drag over the view or Q / E swing it round the animal (`EyeCamera.update`'s `orbit`),
and dragging down lifts it to look down on it (up to about 60°, and no lower than its usual height).
The angle is kept relative to the animal's heading, so a side-on view stays side-on as it turns; a
new animal starts behind again. The eye looks along the line through the animal, so from in front
it looks back past it. `EyeCamera.forward` is now the way the eye looks (the sky and the shadow box
use it, and walking sets off along it); the animal's smoothed heading is `heading`. The director
holds the shot until 4 s after the last swing, so it doesn't cut away mid-drag. WASD still lets go
and walks, after which a drag and Q / E look and turn as before.

**On foot** (2026-10-24, Cole: "disengage animal follow mode and move around the map in eye level
mode when you press wasd"). At eye level, WASD or the arrows let go of the animal and walk from
where the eye is (`Watch.walk`, `Renderer.walkEye`, `EyeCamera.walk`): W / S forward and back, A / D
step sideways, Q / E turn, Shift runs (3 and 9 tiles a second), and a drag over the view looks
round. Q / E turn, as they rotate the usual view (Cole's call: an earlier
try had A / D turn), so it works without a mouse too. The eye rides 0.6 tiles over the
ground, eased over bumps, inside the map; on the reef it stays on the side of the surface it was on
and swims above the seabed. There's no collision with trees or rocks. The director stops while
walking; Next (N), the species chip or Eye level off go back to the animals, and a keystone moment
ends the walk. At eye level, S walks back instead of opening the species list (the chip still
does). On a touch screen the map's thumbstick shows at eye level (bottom left, with the caption
beside it on its right: above it, it sat mid-screen) and walks: up goes forward, sideways turns, so one thumb steers; a drag over the view
looks round. Checked at 740×375 with touch emulation.

What eye level changes in the renderer (only while it's on):

- The haze. `scene.fog` is always present but pushed out of reach (near 1e5) in the usual view. At
  eye level it closes in from 9 to 34 tiles and takes the sky light's colour, and the background is
  the same colour, so the map's edge melts into it. Keeping fog in the shaders permanently means
  switching to eye level doesn't recompile every material (a multi-second stall on weak GPUs).
- The far plane stops at 34 tiles, so the plant view (already frustum-generic) culls everything past
  the haze. `ActorView` now culls for a perspective camera too (a fixed 1.5-tile margin), and the
  animal pools choose distant models by each animal's distance (`begin(ppu, eye)`).
- Plants draw at the detail for zoom 1.6 (`Renderer.eyeDetail`): the finest models on Balanced and
  High, the in-between ones on Fast.
- The "look through" focus (focus.js) works along the line from the animal back to the eye, with a
  narrower gap, so grass and leaves right in front of the lens part.
- The shadow box covers 13 tiles around a point 7 tiles ahead of the eye.
- The 2D effects layer (water sparkles, rain streaks, particles) is skipped, because it's placed
  for the orthographic view. Only the light wash over everything stays.

**The sky at eye level** (`js/render3d/eye-sky.js`, added the same day at Cole's request: "make the
sky visible with clouds, fog, blue sky, storm, etc from the ground"). A dome round the eye shades
from the haze at the horizon to blue overhead, tinted by the time of day (gold round a low sun,
deep blue with stars and the moon at night) and greyed by cloud.

- The clouds are the same noise field whose shadows drift over the ground (`CLOUD_NOISE` in
  `atmosphere.js`), seen from below on a layer 10 tiles up, so a cloud overhead is the one shading
  the grass. At eye level those ground shadows are always on (they fade out close up in the usual
  view). Coverage follows the weather as before: mostly clear, now and then fair-weather clouds,
  broken cloud on cloudy days, and a grey veil with heavier, darker cloud in rain and snow.
- Fog follows the weather: 9–34 tiles when clear, closer when cloudy, 3–22 in rain, 2–18 in snow,
  and a dawn mist. Its colour is the dome's horizon, so the land melts into the sky.
- The clouds light up from inside with each lightning flash (below).
- Rain and snow fall round the eye: a fixed set of streaks and flakes wrapping round a box that
  travels with it, moved entirely in the vertex shader (2,400 streaks, 2,000 flakes, one draw each).
- Not under the sea (the reef keeps its water haze), and Graphics → Weather off turns the rain,
  snow and lightning off.
- Cost: the dome is drawn after the land with the depth test on, so only the visible sky's pixels
  run its shader (four noise octaves plus a lighter second sample for the sunlit side).

**Lightning strikes** (`js/render3d/lightning.js`, `Renderer.updateLightning`; Cole asked for
strikes visible from the ground and in the usual view). Some rain days, the same ones all day
(`hash2(day, 7, 3) < 0.45`), are thunderstorms. Every 3–16 s there's a flash, and 70% of flashes
have a bolt: a jagged channel (midpoint displacement) with a few forks, flickering on, dim and on
again over 0.4 s. In the usual view it lands at a random spot on screen and starts above the top of
the screen. At eye level it lands 7–26 tiles out ahead, from the cloud layer 11 tiles up, and
shows through the rain haze. The flash is the renderer's exposure (×1.45 in the usual view, ×1.7 at
eye level), so nothing recompiles and no light is added.

The bolt is one mesh of segments widened to a few pixels in the vertex shader, so it reads the
same in both cameras. Two things to know about it: each segment's far end looks on past itself
(`aOther` = 2B − A) so both ends widen the same way, and the material is double-sided, since a
strip's winding on screen depends on which way the segment runs (single-sided, every strip that
ran the "wrong" way was culled and nothing showed). Not under the sea, and Graphics → Weather off
turns it off.

**Thunder** (`js/audio/thunder.js`, `Music.thunder`; added 2026-10-23). Each strike pushes where it
landed onto `lightning.strikes` (`{}` for a flash in the clouds), and the UI's per-frame audio pass
drains it. The listener is the middle of the view, or the eye at eye level. Thunder comes
`0.25 + d / 16` s after the flash (d in tiles: a stylized speed of sound, so it rolls in a second or
two later, not ten), softer and through a lower low-pass the farther it is, panned to its side.
Bolts nearer than about 32 tiles crack or clap; farther ones and cloud flashes (2.5–6.5 s later)
rumble. At most two rolls play at once, each at a slightly different speed. They're real recordings
per 0002: Jud McCranie's "Thunder crack 2B", Jonathan Hunt's "Thunder Claps" (both CC BY-SA 4.0) and
Bidgee's Darwin "Thunder" (CC BY 3.0), all Wikimedia Commons, four clips (385 KB) that download on
the first storm day. They were cut in Chrome and encoded with macOS `afconvert`, as this Mac had no
ffmpeg; `tools/prepare-field-audio.py` would re-encode them with its own filters.
`node tools/thunder-check.mjs`.

**The reef at eye level** (2026-10-24, Cole: the water looked too clear, so far fish read as near
ones; a clipped line where water meets air; a grey sky; too shallow). Under the sea is its own case
in `updateEye`:

- The water closes in from 0.5 to 13 tiles (air: 9 to 34), and the eye's far plane drops to 14
  (`WATER_FAR`), which also culls more. Its colour is what the seabed's own veil scatters
  (atmosphere.js's `sea` uniforms at the eye's depth, dimmed with the daylight, browner in a flood
  plume) instead of the old grey-green haze.
- The surface is drawn from below (sea.js, double-sided): the sky through Snell's window overhead
  with the sun in it, and a silvery mirror of the water past it. The surface goes on past the map's
  edge at eye level, and it fogs like the land.
- Gotcha: three's fog goes on *after* tone mapping, in screen colours (`fogColor` is the fog colour
  converted to sRGB). A ShaderMaterial that fogs to the linear colour before tone mapping ends
  slightly off the background and leaves a visible band at the horizon. sea.js mixes in
  `uFogOut` after `colorspace_fragment` for that reason.
- The eye stays on the animal's side of the surface (`EyeCamera.update(…, seaY)`): under it for a
  manta near the top, above it for a booby on the water. It used to straddle it, half air, half water.
  Above the water the usual sky and haze apply.
- Depth was left alone. The lagoon is 1 to 3 tiles deep (median 1.25), a few metres at the reef
  animals' drawn scale, which is right for a lagoon and reef flat. It read as shallower because the
  34-tile view made the water a thin, wide sheet and the eye sat just under the surface.
- **What a perched bird stands on (2026-10-31).** Cole saw a bird floating at eye level. A tracked
  bird in a broadleaf tree already sits on a real limb (`bird-perch.js`), but a conifer has no
  separate limbs: the bird stood on top of a bough of foliage, which the focus window then opened in
  front of it, leaving it on nothing. A spot like that (`bough: true`) now gets the wood drawn under
  it: one tapering bough from the trunk out past its feet (`PerchBough`, one mesh, shown only while
  a tracked bird needs it). A bird on a snag was drawn 0.9 up wherever it stood in the tile, beside
  the trunk in the middle; any bird on a snag now sits on its broken top, and for the tracked one
  the snag is kept solid against the focus window like a tree's wood (`Actors.snagSite`).
  Not covered: palms and other trees without limbs keep their foliage spots, without a bough.

### Evidence

Measured on Enkare Conservancy (year 9, 402 animals, Fast). Triangles are a fair comparison here;
the preview tab's frame rate wasn't, since it read 1–2 fps in both views.

| view | triangles |
|---|---|
| usual view, zoom 0.62 | 1.44M |
| eye level, first try (nothing culled, every animal in detail, finest plants) | 5.5M |
| eye level, animals culled and distant models, finest plants | 1.29M |
| eye level, as shipped (plant detail 1.6) | 0.38–1.17M across five animals |

`node tools/watch-check.mjs` checks where the eye sits (behind, above, never under the ground or
in the grass), swinging round the animal, that it snaps to a new animal and eases after the same one, the wider phone view,
perspective culling, and distant models by distance.

### Open

- Eye level hasn't been measured on the low-end target (Intel HD 520). Run `tools/play-profile.mjs`
  with watch mode on before promoting it beyond the watch bar.
- Lightning never starts a fire. It's drawing only; PNW's "dry lightning strike" fires are still
  the fire events' own.
- The sky's cost on the low-end GPU is unmeasured, like the rest of eye level.
- Canopy climbers (monkeys, orangutans) at eye level are untested by eye. On the reef, a seabird
  followed above the water is checked only in `watch-check.mjs`, not by eye.

**Shuffle** (2026-10-24, Cole: "don't switch between individual animals when in eye-level mode
because if you're trying to watch it, you miss things. It seems to jump to another lion when a lion
makes a kill"). The cut away came from the shot clock: a shot lasts 16–18 s, and a hunt holds it only
up to 40 s, so a long stalk ran out of time around the kill and the director moved on (to another
lion when watching lions, since `pick()` passes over the animal just shown). A shuffle button
(crossed arrows, between the speed buttons and Next) now says whether the director moves on by
itself. Off, a shot with an animal never times out: it ends only on Next, or when the animal is gone
(killed at eye level, left the map) or out of sight for good; wide land shots are skipped too. Each
view keeps its own setting for the session (`Watch.shuffle`): **off at eye level, on for the usual
view**, as Cole's complaint was about eye level. The button shows the setting of the view you're in.

### Lock on, date, twist (2026-11-19)

Cole asked for three things in cinema (watch) mode: the time of year, click an animal to lock the
camera on it, and two-finger rotate on phones. The date goes in the top letterbox bar, small and
faint, as the top bar writes it (short form under 960 px), with the map's own season name (wet/dry
where the map has them). A click or tap on an animal locks the director onto it: it reuses the shot
and follow camera the director already has, just with no end, so eye level, the drift round and the
carcass shot all work as before; a chip at the top left ("Locked on Roosevelt elk ✕") says so. Letting
go doesn't cut away: the director carries on from that shot and moves on about 5 s later. Esc now lets
go first and leaves watch mode on a second press. A keystone moment drops the lock (the next shot
starts afresh, as before). Picking used to project only through the overhead camera, so at eye level
it now goes through the eye's camera, with reach scaled by distance.
On the usual map, two fingers twisted turn the view round the ground between them, alongside pan and
pinch. A twist only counts past about 11°, so a pinch's wobble never turns the map; the view is
tilted, so a turned point doesn't stay exactly under the finger (it's foreshortened), but it goes the
fingers' way.

### Closer on small animals, a clear start at eye level (2027-01-01)

A playtester's notes (`docs/ideas/outside/2027-01-01-playtester.md`): a vole was a dot in the usual
view, and the first eye-level view of some bucks was antlers across the lens.

- `CLOSEST` was 8, which held back anything under 0.41 tiles long. Compared at 8, 11, 13.5 and 15 in
  the real game on a vole, a robin and a mallard: at 13.5 the vole goes from 62 to 104 pixels, and the
  painted ground is soft, but hardly softer than at 8. Animals of 0.41 tiles and up are framed as before.
- Seeded restore (Northwest, 2 years, 2 seeds, every 5 days): 9 to 14% of elk starts and 0 to 2% of deer
  starts move, most by 15 or 30 degrees, none by more than 75. That is more than the 4% first estimated,
  which left out the antlers and the room kept round the lens. It takes about 0.25 ms, once per start.
