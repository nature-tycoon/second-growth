# 0021 Watch pace: a speed for sitting and watching

## Rules

- For `mousePrey`, compare the whole food web at both speeds. A `mouser` can hear a rodent without a paced start, then gates its single spring by `lifePace`. Hunters on the wing can pass up the approach to a rodent before diving (0026). Repeat `hunt-pace-probe.mjs` at both speeds and compare calendar kills and kills per adult-day.
- Watch pace is `WATCH_PACE`, speed index 4 (after fastest, so saved speeds 1–3 keep their meaning; key `0`): the calendar runs at 0.065 days a second (a month in about 2½ minutes, a year in about 31) while animals and visitors run at `ANIMAL_SPEEDS[4]` 0.45, so animals live about 7 days to one of the calendar. Sky (its own clock, about 18 minutes a day): `DAY_PACE`, `NIGHT_PACE`.
- Compare speeds by value, never by index: `SPEEDS` for anything that follows the days (ground repaint, plant rebuild throttles in `scene.js`), `ANIMAL_SPEEDS` for anything that follows the animals (`canopy-motion.js`, `canopy-grips.js`). The save contract allows `0` to `SPEEDS.length - 1`.
- Life stages (grown, old, independent, size) read `lifeAge(a)` (`a.age - a.lag`), never `a.age`; `a.age` stays the animals' clock for behaviour timers.
- Anything that can start a hunt at any moment goes through `Wildlife.paced()` (`lifePace`), so tries per calendar day don't grow with animal pace. A hunt also uses up its length on the calendar before the next (`huntSpent`, `a.huntFree` in `lifeAge` days, set by `endHunt`), and only the calendar's share of fishing strikes take a drawn fish (`fishStrike`, the bear's swipe outside the salmon run). A `stalker` (0026) starts its stalks without `paced()`, so they are seen while watching: only the calendar's share of them may end in a rush. A new way to kill or catch needs one of these.
- Population-changing rules run on the calendar (births, arrivals, departures, mortality, hunger, the daily hunt roll); keep new ones there.
- Watch mode switches to watch pace on entry (every way in but the time-lapse) and puts back the speed from before on leaving (`Watch.speedBefore`), unless the speed was changed meanwhile (the player, or a fire's pause). The top letterbox bar says the speed in plain words (`paceWords`, `Watch.showPace`; `UI.setSpeed` refreshes it). Check `watch-lock-browser-check`.
- Pause freezes the drawn world: `Renderer.draw` advances `this.time` (animation, wind, water, clouds, fire, boats), `todClock` (sky and light), the pollinators, lightning and the 2D effects (rain, snow, fireflies, leaves) by `wdt`, which is 0 at speed 0. Camera moves, eases and the interface keep real `dt`. A new drawn clock reads `this.time` or `wdt`, never `performance.now()` (Jacob, 2026-11-14: the sky, rain, insects and rutting elk ran on while paused).
- Check: `tools/farm-state-check.mjs`.

## History

2026-10-24. Cole asked for "real time game speed where you can just observe the animals throughout
a day more realistically. I want this game to be something you can sit and watch."

### How time works

`SPEEDS` in `config.js` is game days per real second. The calendar (plants, weather, months,
births, arrivals, hunger) ticks once per game day (`Game.dailyTick`, `Wildlife.daily`/`monthly`).
Animals move and decide in between, on the same days (`Wildlife.update(dt)`), and are timed for
normal speed: there an elk walks about a tile (8 m) a second and a "3-day" rest lasts about 4
seconds. The sun and moon run on their own loop (`DAY_CYCLE` in `render3d/scene.js`), not on game
days.

Literal real time (a day in 24 hours) would freeze the animals.

### Decision

A fifth speed, **watch pace** (`WATCH_PACE`, index 4): the calendar slows to 0.13 days a second
(a month in about 75 seconds, a year in about 15 minutes) while the animals and visitors live at
0.45 (`ANIMAL_SPEEDS[4]`), about 60% of the normal pace. The sky cycle runs a third as fast (`DAY_PACE`, about 18
minutes a day) and the night isn't hurried (`NIGHT_PACE` 1), so dusk, night and dawn play out.

The first version slowed everything together (animals at 0.13 too). Cole: "the animals are moving
way too slow in the watch mode. It looks like they're in slow mo," and asked to break with the
simulation so animals move at their regular speed while days and seasons slow down. With the
animals at the normal 0.72, Cole then found them "a little too quickly" for reality, so they went
down to 0.45. (A true-to-life walk is nearer 0.13, but on screen animals are drawn larger than life
against the land, so it reads as slow motion.)

- The button (an eye) sits between pause and normal in the top bar and on the watch bar. The key
  is `0`, also in watch mode. Watch mode didn't switch to it on its own until 2026-12-07 (see below).
- It's index 4, after fastest, so saved speeds 1–3 keep their meaning. Code that compares speeds
  must compare values, not the index: `SPEEDS` for anything that follows the days (the ground
  repaint and plant rebuild throttles in `scene.js`), `ANIMAL_SPEEDS` for anything that follows
  the animals (`canopy-motion.js`, `canopy-grips.js`). The save contract allows `0` to
  `SPEEDS.length - 1`.

#### Keeping the ecology honest

At watch pace each calendar day holds about 3½ days of animal life (5½ when the animals ran at 0.72). Most of what changes
populations already runs on the calendar (births, arrivals, departures, mortality, hunger, the
daily hunt roll). Two things didn't, and a seeded 6-year restore run (`balance-sim`'s plan with
the animals stepped 5.54 times a day, seeds 7, 11, 23) showed them:

- **Aging.** `a.age` advances on the animals' clock and is also the base of their behaviour timers
  (`a.age + 4` and so on), so it keeps doing that. At watch pace `a.lag` collects how far it has
  run ahead of the calendar, and life stages (grown, old, independent, size) read
  `lifeAge(a) = a.age - a.lag`. Without this, short-lived species (voles, robins, treefrogs) hit
  old age several times sooner and crashed.
- **Hunts started at any moment** (a prowling hunter, a soaring hawk scanning, a crocodile at the
  crossing) go through `Wildlife.paced()`, which passes only the calendar's share of the time
  (`lifePace`, calendar days per animal day, 1 at the other speeds). Otherwise a hungry hunter
  that missed got several times as many tries a day.

With both, averaged over years 4–7 (spring and autumn counts, three seeds):

| | health | elk | hawk | owl | hummingbird | rabbit | vole |
|---|---|---|---|---|---|---|---|
| normal speed | 60.7 | 6.0 | 2.2 | 2.9 | 3.3 | 6.1 | 32 |
| watch, animals at 0.45 (3.46×) | 57.5 | 4.5 | 1.2 | 1.3 | 2.5 | 1.0 | 21 |
| watch, animals at 0.72 (5.54×) | 59.5 | 2.2 | 1.2 | 1.5 | 0.6 | 2.9 | 24 |

(Before the fixes, health at 5.54× was about 4 points lower.) Three seeds swing a couple of points
of health, so the two watch rows are about the same; both run some species lower than normal
after hours of watching. Births and arrivals are calendar-bound, so this is the general churn of a
faster animal life, not one rule; I didn't trace it further. Ninety minutes of watching is six
game years, so a normal session moves these very little.

Other things that run on the animals' clock and so go faster per calendar day: carcasses
disappear, game trails wear in, visitors come and go (visitor money ran about 15% higher over the
six years at 5.54×), drinking and resting.

`tools/farm-state-check.mjs` checks that a farm saved at watch pace comes back at it, that the
calendar runs at 0.13 while the animals run at their own pace and age by the calendar, and that the two
clocks agree at the other speeds.

### Not done

Animals don't yet act by time of day (grazers at dawn and dusk, owls at night, bedding down): the
sky clock isn't part of the simulation.

### Watching switches to watch pace (2026-12-07)

Cole: watch mode isn't obvious enough, and players don't know what the watch speed is. Now every
way into watch mode (the watch tool, C, Menu → Watch, the inspect panel's new **Watch** button,
"Follow a deer") switches to watch pace, and the top letterbox bar says the speed at its left
("Watch pace · a month every 77 s", just "Watch pace" under 960 px wide), across from the date.
Leaving puts back the speed from before, but only if the game is still at watch pace: a speed the
player picks while watching (or a fire or flood's pause) is kept. The time-lapse runs its own clock
and is left alone. A keystone moment during watching drops to normal speed and comes back to watch
pace as before (it restores the speed it found). Nothing about the speed is saved beyond
`game.speed` itself, which already allows index 4.

### The calendar slower: three times, then settled at twice (2026-12-26)

Cole wants to watch seasonal behaviour (eggs, raising young), and at 0.13 days a second eggs lasted
about 23 seconds. The calendar went to 0.13 / 3; the animals stayed at 0.45. The sky already ran on
its own clock, so a year of watching now holds about 2½ days and nights instead of under one. The
top bar says minutes once a month passes 100 seconds ("a month every 4 min").

The animals now live 10.4 days to one of the calendar (was 3.5), which showed two more things tied to
the wrong clock: a hunt fills about five animal days, hardly any calendar at watch pace, so a hunter
was soon free for the next day's roll, and fishers were hungry again within hours. Restored Hollis,
three years at normal speed then two at each ratio (four run seeds, mean of the last year):

| animal days per calendar day | hunts | voles | garter snakes | cutthroat | health |
|---|---|---|---|---|---|
| 1 | 72 | 36.7 | 3.7 | 6.6 | 0.37 |
| 3.46 (before) | 99 | 33.0 | 4.5 | 6.6 | 0.40 |
| 10.4, nothing else changed | 113 | 19.5 | 1.4 | 3.4 | 0.37 |
| 10.4, with `huntFree` and paced catches | 111 | 29.0 | 3.6 | 7.0 | 0.38 |

Voles still end a little lower than at normal speed after 90 minutes of watching; one farm's seeds
range as widely. Hunts come about as often per season as before, so about three times less often per
minute watched.

The same day Cole wondered whether 45 minutes a year was too slow for the average player and chose
30: `SPEEDS[4]` is 0.065, twice as slow as it was, not three times. Eggs last about 46 seconds,
ducklings are on the water about 5 minutes of a spring, a year holds about 1.7 days and nights, and the
bar says "a month every 3 min". The table above is for the slower 0.13 / 3; the fixes stay. At 0.065
(6.9 animal days per calendar day), 12 more run seeds ended at 35.0 voles against 33.7 at normal speed.
Of the first four seeds one lost nearly all its voles (0.8) and the others held 31 to 33: one farm in 16
at watch pace, none of 16 at normal speed.

Traced 2026-12-26 (watching-closely S4), not chance: 4 of 19 farms ended with 5 voles or fewer at watch pace, 0 of 20
at normal speed, 55 kills against 35 in two years. Vole kills per 100 hunter-days, normal and watch (four farms that
crashed): coyote 3.7 and 5.5, owl 2.0 and 4.0, hawk 1.3 and 2.7, bobcat 0.8 and 1.6. `paced()` and `huntSpent` hold back
hunts started at any moment, but a hungry hunter's search walk (`prowl`) covers about 7 times the ground per calendar
day, so it is near prey when the daily roll comes and spends fewer days hungry. Spreading the voles out (0005) ended
the crashes (0 of 20), not the extra kills. A hunting change should compare kills per hunter-day at both paces.
