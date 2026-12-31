# Crows and jays mob a hawk or owl (PNW)

Decision record: [0089](../../decisions/0089-bird-mobbing.md). Updated to what was built.

## Today

- A crow (`fearsHunters: false`) ignores hawks, owls and eagles. A Steller's jay flees one within 4 tiles and takes the jays near it along (`birdAlarm`). Nothing mobs.
- None of the three raptors hunts crows or jays (`prey`), so mobbing puts no bird at risk and needs no new deaths.
- Measured over 4 farm-years: a hawk soars 44% of its time, flies 19% and sits still about 14%, a few days at a go. Two or more crows are within 8 tiles for about a quarter of its soaring. So a mob that needed a hawk already on a perch would hardly ever be seen.

## Design

Trait `mobs` (`animal-kinds.js`): the keys of the raptors a bird mobs. Trait `mobsOnWing`: it also chases one in the air. Both on the crow; the jay has only `mobs`. All logic is in `js/sim/mobbing.js`, shared timings in `js/data/mobbing.js`, height and calls in new files. One new state, `mob`, and one unsaved record per mob in `wl.mobs`.

1. **What sets it off.** Twice a day the game looks at each raptor a bird here mobs. It must be grown, and sitting or soaring or flying, not hunting, carrying, eating, on its nest, leaving, or badly in need of a meal. A mobber sees it within 9 tiles; others within 12 hear and come. It takes two birds to mob a sitting raptor; the most is 6.
2. **In the air.** Up to 3 crows go up after a passing hawk and trail it, taking turns to swoop at it. The hawk then comes down to a treetop close by and the mob gathers round it. A lone crow, with no other near, turns back.
3. **On a perch.** Everyone sits on the very tops of trees and snags, where they can be seen and dived past (birds usually perch half way down a crown). A raptor found lower moves to a treetop close by first. The mob takes separate perches round it, facing it and calling. One bird at a time dives past, beside or over it, never through it, and lands on another perch or its own. Birds with no perch free circle instead, spaced out.
4. **How it ends.** After 8 to 11 days (about 12 seconds of play; 5 to 7 days if it is hungry) the raptor flies off to a perch well away. Crows see it off for a couple of days; jays don't. Then all go to a perch and back to feeding.
5. **How often.** A raptor is left alone for 25 days after a mob begins (12 after a lone crow), and a bird that mobbed for 15. Both are saved.

**The bald eagle counts, for crows only.** Crows harassing eagles are an everyday sight in the Northwest. It costs nothing extra, since a fishing eagle is left alone like a hunting hawk. Jays keep to hawks and owls, which hunt in their woods.

**Jays still flee.** Two or more mob; one alone, or one that has just finished mobbing, flees as today. A mobbing jay doesn't take fright at the raptor it is mobbing, nor get swept up when another jay does. Any other danger still scatters it.

## Going hungry

Mobbing never stops a hunt. The raptor keeps its own state and hunger throughout, and a hunt or a fishing trip it starts ends the mob. The first design let a hungry hawk go at once, but hawks here are hungry most of the time, so mobs almost never settled. Now a hungry one sits it out for a shorter time, and one badly in need of a meal (2.2 times the hunger it hunts at) is never picked. Meals before and after are in the record.

## Edge cases

| Case | What happens |
|---|---|
| Raptor hunting, carrying, eating or fishing | not a target; if it starts, the mob breaks up |
| Raptor at its nest | not a target (the nest's drawing and timing stay as they are, 0064) |
| By day or night | mobs start by daylight and break up at dark (the drawn sun, `game.todU`). The owl is found sitting by day |
| Only one bird near | no mob. A lone crow may trail a flying hawk for 2 to 3½ days, then turns back |
| Raptor leaves, dies or dozes off the map | the birds go to a perch and on with their day |
| A fire or another predator | the bird bolts and is out of the mob |
| Fewer than two left | the mob ends |
| Tree or snag gone | the bird finds another perch, or circles |
| Save and load, undo | mobs aren't saved; the birds carry on with ordinary life, the cooldowns are kept |
| Fast speeds | steps are cut small enough for the turns to hold |

## Movement and drawing

Every flight of a mobbing bird uses `flightStep` (0012, 0026), which keeps a speed and a line, so it can't snap round. Dives go one at a time, on a line that passes to one side. The drawn height dips from cruising height to just over the raptor by how close the bird is, and never below the crowns on its line, worked out once as the dive begins. Trailing birds keep separate places and heights behind the hawk.

## Cost

Nothing for a map with no `mobs` trait. In the PNW: 2-5 raptors against the birds near them twice a day, at most 6 birds a mob. No new meshes. Calls use the crow and jay recordings the game already has.

## Done means

- Seeded farms with crows and a hawk see a mob a few times a year, each over within about 20 days, with mobbing under 10% of a crow's time and under 15% of a raptor's.
- As drawn: no turn or jump over the motion sweep's limits, no two birds closer than a body, none in a trunk or a crown.
- A lone jay still flees; two mob. Hunting, nesting, carrying and famished raptors are left alone.
- No random number drawn unless a mob starts.
- `calibrate pnw 15 8` holds for hawks, owls, crows, jays and voles.

## Other maps, later

Blue jay (Atlanta), Eurasian jay and raven (Sussex) and white-throated magpie-jay (Chinandega) all mob in life. Each needs its map's raptor keys, a recorded call and its own balance run. Drongos would fit the Serengeti if it gets one.
