# Open ideas backlog, 2026-12-10

One deduped list of everything still open across `docs/ideas/*/open.md`, the flight-acorns and flight-cats session notes, and Jacob's two outside-ideas files (`outside/`). Items checked against `origin/main` (git log and code) on 2026-12-10. This replaces reading the 25 batch files: an older batch's open list is history; this is the live one.

## A. Cole already chose these, never built

- Pine marten fixes from review: draw the climb when it leaves the crown for a ground hunt; a grey caught on the ground is eaten there; drink before hunting when thirsty; paws dipping in hollows (cud-and-squirrels, Cole 2026-12-07).
- Marten nest raids in spring: eggs and chicks from the drawn nests (same).
- Feather and fur rings last 15–20 days (now `LIFE = [3, 5]`) (same).
- Duck broods drawn up to 8 ducklings, ducks only, breeding unchanged (same).
- Storks may nest on big snags in Sussex (same).
- Field-guide portrait recapture before the next website deploy (same; also model-pass 1–2).

## B. Bugs and real gaps (confirmed)

- Sumatra's river and swamp species never fill their room: water monitor, reticulated python, arowana, smooth-coated otter, crested serpent eagle, leopard cat (Jacob 2026-11-21, confirmed by seeded runs). Diagnose arrival vs breeding vs predation.
- Pioneers fade on forest maps: storm gaps are taken at once by waiting saplings, so mahang, senduduk, banana, giant bamboo dwindle. Big gaps and ground elephants keep open should stay pioneer ground (Jacob, confirmed).
- Animals walk into farm structures (an elk half inside the tractor). Extend 0023's trunk-and-log avoidance (ears-watch-mist).
- Elephant trumpet every 35–65 s on Sumatra and Serengeti, one clip; space to minutes, add a low rumble, better recording needs Cole's OK (Jacob).
- Primates crossing the ground walk through logs and trunks (`groundWalker` skips primates; sweep skips them too) (flight-acorns s2).

## C. Wildlife behaviour (nature-checked, real)

- Ears by mood: up and turning when alert, back when grazing or running, flat when freezing (hares, rabbits, deer, horses by trait).
- Rabbits get the grazers' neck dip so muzzles reach the grass.
- Cats, dogs and bears crouch to drink so they reach the water.
- Flocks lift together on long flights (ducks, geese circle in together).
- Troops cross the ground single file behind a leader.
- Owls quarter and hover briefly over meadow before dropping on a vole.
- Crows mob the hawk; ravens in the PNW foothill forest apart from field crows.
- Red kites take carcass scraps on the wing; cormorants and anhingas dry spread wings.
- Resident barn swallows or swifts over PNW meadow and pond (only passing flyovers now).
- White-tail flags its tail when it flees; head goes down slowly, comes up fast when alarmed; staggered grazing stance.
- Roe deer get their own July–August rut (now share Sep–Nov); stags fray saplings when shedding velvet; rut necks swell in autumn.
- Waiting deer browse slowly along the fence; the owl moment waits for a dusk hunt.
- Squirrel tail flick and chatter at a predator; dreys; chickaree middens (dreys and middens Cole set aside 2026-12-07).
- Purple emperor males to puddles and dung; topi sentinels on termite mounds.
- Air-breathing fish bury in mud and wait for the rains.
- Garter snakes also eat slugs, worms and newts; anacondas take caiman, birds, fish; snakes digest under cover.

## D. Ecology and balance

- Mast years feed animals (squirrel and jay booms after a mast; `mastCrop` already exists) plus a "mast year" Report line.
- Blue jay for Atlanta (the real long-distance acorn carrier; data-only with `caches`); agouti onto the `caches` trait.
- Wallows hold water through winter on clay (calibrate PNW, Atlanta).
- Serengeti: resident grazers follow green grass; herbivore biomass reads ~4× the reference (maybe migrants away on the last day).
- Ghost forests (bleached snags in beaver ponds); gopher and mole mounds opening ground for seedlings.
- Hay extras: aftermath grazing, green-hay strewing, hay sales, windrows; ground nests cut by spring hay (set aside by Cole).
- Safer up a tree from non-climbing hunters (set aside by Cole 2026-12-07).

## E. Water and terrain

- 0048 phase 3: creeks drop a hand's depth in a dry summer; salmon leap cascades by species. Phase 4: seasonal ponds on Serengeti and Chinandega. (Cole approved 2026-11-14, never built.)
- Flood reach follows land height above the creek (wider on flats, narrow in cuts).
- Logjams that make pools and side channels (Jacob's "streams never change", small first step).
- Find and break old field drains (Jacob; real first step at a drained dairy farm).
- Fill & grade priced by earth moved; thin edge ice on still ponds; snow on the fall's ledge; dry ditch goes silent; young flood-tolerant shrubs (willow, dogwood) get trees' flood odds.
- River fog at dawn on the Amazon and Sumatra; mist hushes far sound.

## F. Animal models (each a review pass with Cole)

- Small follow-ups recommended yes: equid and wildebeest thigh lump; canid heads (0.9×, longer coyote muzzle, red fox ear backs, gray fox face stripe); painted brown cattle eyes; Brahman dark muzzle; cheetah tail spots into rings with white tip; ocelot pale ear fronts; crocodilian heads a fifth shorter; bull elk mane.
- Bigger: hippo onto `quadruped()` with a boxy head; Asian elephant onto `quadruped()`; bison onto the cattle head; buffalo legs; bear rump; ocelot shape; monkey limbs as one tube, ape hands; otter and chipmunk/vole onto the newer builders; waders' necks; spotted fawns.
- Headless anatomy checks so rumps can't come back: rear point vs hock, thigh width side on, leg never widening toward the ankle (Cole flagged rumps twice).
- Bird undersides lit wrong from below (`under` sheet in each bird's colours); neck-to-shoulder rim on neck-path animals.

## G. Sound (downloads need Cole's OK, 0002)

- Real waterfall recording (falls play the stream bed now); dipper song (dipper is silent); better Asian elephant.

## H. Players, UI, first minutes

- Returning players: "while you were away" summary and a clear next goal at exit; returning players land in their last farm (about 8% return within a week).
- Brush shows the green preview before the first stroke ("unsuitable ground" is the top mid-session failure).
- HUD species count says "(+3 away for winter)" when migrants leave; refusals point at a place that works; visitor center footprint greys out where it won't fit.
- "About this place" block in the Ecosystem Report; Wikipedia link and IUCN status in the field guide (Jacob).
- Skip ahead 10–100 years in free play (Jacob; the time-lapse covers ten).
- Journal rows jump the camera; sandbox badge; "needs shade" note on unshaded dug creeks.

## I. Not a batch: reviews owed in PostHog (needs PostHog sign-in)

- Frame-rate rules review planned for 2026-12-07 (step-up rules, step-down at 26, Sharp at 1.75 px/pt, software-drawing returners, battery hint).
- `draw_pacing` A/B: keep if INP p75 drops ≥15% and fps under 3% (due about 2026-12-11).
- `intro_skipped.second`, `slow_interaction` top labels, `page_crashed` baseline, Sumatra INP 1.6 s.

## Dropped (done on main or settled)

Done: Jacob's 11-14 bug list (top bar, pause freezes the world, overlay toggle, invasive badge, birch, bugles), birdwing count (insects per map), spotted cats' coats, Spanish male labels, domestic herds in perf-guard, crow and raven calls, Douglas squirrel climbs, grey squirrels and martens, nests, ducklings to water, heronries, feather rings, owls gulp, lying and cud, grazing reach, antler year and winter coats, hay and rattle, leaning trees, acorn caching and clonal shrubs, creek ribbon, tree guards, fish wriggle, waterfall ice, mist, dipper, jinks, snakes swallow, primate rest and ground crossing, mallard dabbling and tucked legs, rabbits' freeze-and-dash, raven model, morpho sheen, first-minutes map count, shared_farm_opened rename, Sussex map (Jacob's European rewilding map).
Settled or stale: every "keep as built" recommendation; branch-cleanup and push notes from old batches; checks noted failing in November that have since been fixed or rewritten; one-off "judge in the pictures" items from batches Cole has reviewed; Yellowstone species and geology (declined or far later); funding page (Cole: no).
