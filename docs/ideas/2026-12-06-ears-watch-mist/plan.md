# Ideas batch: ears, pigs, watch mode, mist (2026-12-06)

Branch `claude/ideas-ears-watch-mist`, cut from origin/main f9be27d5. Sessions run one at a time in this checkout.

## Ideas, sorted

1. **Rabbit ears stuck when they bend down** (animal drawing). Same kind of bug the deer antlers had: the ears don't follow the head when the neck dips (0043 neck dip). Fix so ears ride the head for every animal with tall ears (ask a trait, not "rabbit").
2. **Tamworth pigs: ponds or wallows?** (wildlife behaviour, Sussex). Nature check: real Tamworths (Knepp) root up turf and wallow in mud. Wallows are shallow scrapes in ground that's already wet, holding rain water seasonally; pigs never dig ponds. Worker checks what the game does and makes it match: rooting churns soil, wallows only in damp ground, shallow, never a new pond or water body.
3. **Watch mode not obvious; speed unclear** (UI). Cole chose: a big **Watch** button on the inspect panel when an animal is inspected; watching switches to watch pace, shows the speed on screen, and restores the player's old speed on leaving. The separate watch tool stays.
4. **Fog or mist on some maps** (weather/drawing). Cole chose: **morning valley mist**. On calm, clear, cool mornings mist pools in low ground and along creeks and burns off by mid-morning. PNW, Sussex, Atlanta creek bottoms; rare on the Serengeti. Must stay cheap on the GPU (0004 budget).

## Cole's answers

- Watch mode: Watch button on inspect, watch pace on entry, speed shown, old speed back on exit.
- Fog: morning valley mist only (no all-day fog days).

## Assumptions

- Pigs: if the game already does wallows right, the session reports that and only tidies anything off.
- Mist: drawing only, no effect on animals or plants.
- Watch label wording is the worker's call; phones are landscape (812×375).

## Sessions

| Session | Ideas | Model | Size |
|---|---|---|---|
| [ ] 1 Ears follow the head | 1 | opus | S |
| [ ] 2 Pigs root and wallow, never dig ponds | 2 | opus | S |
| [ ] 3 Watch from inspect, watch pace shown | 3 | opus | M |
| [ ] 4 Morning valley mist | 4 | opus | M |

All sequential in this checkout on the batch branch.
