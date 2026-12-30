# 0086 Trails, views and viewing blinds

## Rules

- Laying a trail clears a fallen log or a stump on its tile. Standing snags still stop it: owls and woodpeckers live in them. Demolish still leaves natural deadwood alone.
- Scenery is read in two parts (`visitors.js`): everything within 3 tiles of the path, then `farSights` out to 12 tiles along 16 lines for water, old forest and waterfalls only. Each line ends at the first closed canopy, so forest hides what is behind it.
- Weeds count only within the 3 tiles. The scenery score still tops out at 1 a tile, so the rating's ceiling is unchanged.
- `scenery()` runs once a month on at most 120 trail tiles. Keep it that cheap.
- A wildfire never burns a viewing blind (`burnFeaturesAndWildlife`). Fences, nest boxes and brush piles still burn.
- Check: `node tools/visitor-trail-check.mjs`.

## History

2026-12-29, from a player's report (GitHub 165). They asked for trails that demolish anything in the way, a 10 to 15 tile view for everything, and indestructible blinds or fire trenches. Cole approved the narrower versions: only logs and stumps are cleared, only the big sights carry, and trails are already firebreaks.
