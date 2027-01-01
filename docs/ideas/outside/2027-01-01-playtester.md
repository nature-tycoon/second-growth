# Playtester notes, vetted 2027-01-01

Source: notes pasted by Cole, no name given. Setup not stated; the black-tailed deer and the opening line mean the Northwest map on a first visit.

| # | Item | Tag | Verdict | Size | What |
|---|---|---|---|---|---|
| 1 | "The forest stops at the fence. Bring it back." lies across the Plant panel | bug | Adopt | S | `introLine` (`js/ui/ui.js`) shows for 3.2 s plus a 1.1 s fade at z-index 60, and nothing clears it. Fade it as soon as a panel opens |
| 2 | "Follow a black-tailed deer" gone before it was clicked | bug | Adapt | S | `FOLLOW_LIFE_MS` is 12 s (`js/ui/opening.js`). The culvert prompt waits for the offer to go, so leaving it up alone would stall the opening. It stays until clicked or closed, and the culvert prompt comes after 12 s beside it |
| 3 | Vole a dot in the usual Watch view; set the distance by body length, or open at eye level | bug | Adapt | S | Distance already goes by the drawn length (`FILL / size`, `js/ui/watch.js`), but stops at zoom `CLOSEST` = 8. Raise the limit for small animals |
| 4 | Eye level starts inside a neighbour | bug | Adapt | S to M | `EyeCamera` never looks at other animals. Start at a clear angle round the animal; a sideways step can lose the framing |
| 5 | Geese beat their wings together | bug | Adapt | S | Start points are already random (`phase`, `js/sim/bird-passage.js`), but the rate is the same for all, so a chance match lasts. Give each bird its own rate, 95 to 105% |
| 6 | The same for the walk of animals in groups | idea | Decline | | Start points are already random and steps follow the ground covered, so a separate speed would slide the feet |

Also said: eye level suits the vole very well; the usual distance is right for a deer; the Follow button is the best in the game.

## Measured

- Drawn length against the zoom limit (`Fauna.extent` × `adultAnimalScale`): the Northwest vole is 0.168 tiles and wants zoom 19.6, so it is drawn about 61 pixels long where a deer gets 150. Held back by the limit: 16 of 36 species in the Northwest, 25 of 42 in Sussex, 25 of 33 in Atlanta.
- Neighbours at eye level: seeded restore, 8 years, 2 seeds, every 5 days, straight behind the animal. The eye was inside another animal in 1.7% of deer and 1.6% of elk starts; inside or blocked in 4.4% and 4.2%. Rough: it used simulation positions and sprite lengths, not the drawn models or antlers.
- Geese: with random starts and one rate, three in a row along an arm of the V are within 15% of a beat in 29% of flocks, within 25% in 62% (random trials, not filmed).

## Cole's decisions (2027-01-01)

- Build 1 to 5 now.
- Small animals: zoom in closer, no automatic switch to eye level.
- Follow button: stays beside the culvert prompt. Phones show one notice at a time, so there it needs a place inside the culvert prompt.

## Later

Nothing parked.

## Reply notes

- Coming: the opening line clears when a panel opens, the Follow button stays, small animals are framed closer, eye level starts with a clear view, and each bird in a passing flock keeps its own beat.
- Walking herds already start at random points in the stride, and their steps follow the ground they cover so the feet don't slide.
