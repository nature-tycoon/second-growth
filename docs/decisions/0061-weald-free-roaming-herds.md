# 0061 Sussex Weald: free-roaming herds, rooting and the autumn cull

## Rules

- The Sussex Weald map (id `weald`: `js/maps/weald.js`, `weald-world.js`, `data/plants-weald.js`, `data/animals-weald.js`) works through the game's own herbivory model (0011, 0033): no map branch decides where scrub or trees grow. Herds press seedlings in the open sward; `thorny` shrubs shelter the young trees in them. That is the whole thorn-nursery story.
- The herds (longhorn, Exmoor pony, Tamworth, Tauros) are `domestic` (not wildlife, not counted in species goals), `fixedMax`, `sources: []`, released by `intro` from the Wildlife tab. Fallow, red deer and bison are wild but released the same way, also `fixedMax`.
- `browseShare` on a species' definition sets its browse share directly (`herbivoreFor`, animal-behavior.js), ahead of `BROWSE_SHARE`. Use it rather than adding species keys to the table.
- `roots: true` marks a pig or boar that turns the turf over (`js/sim/rooting.js`): T.SOIL, ground layer cleared, shrubs and trees kept, most in the soft months. It runs only where a map's `daily` calls `rootGround(game)` (Sussex Weald only; Sumatra's boar don't, so its balance is unchanged).
- The autumn cull (`estateDaily`, November) takes a herd back to `KEEP` (0.8) of its K only when it has reached K, never below 4, oldest adults first, and pays by `CULL` per head into the `meat` income row. Ponies are sold on, not eaten.
- Scrub goals and the scrub birds' `req` count `thicket` (scrub with scrub on at least 5 of 8 sides), never all SHRUB tiles: the starting hedgerows are a thousand tiles of shrub and would hand out nightingales in year 2.
- The Weald's boundary fence stays (it holds the herds in): only the herds and big deer are `fenced`, so the opening never prompts tearing it out; it goes straight to the culvert.
- The map is a tribute to a real Sussex rewilding that is never named, anywhere: not the estate, its people or its brands (the name may be trademarked, and the estate hasn't been asked). Texts say "Sussex rewilding" or similar.
- Facts in species and goal texts are that rewilding's published results, up to its 2026 twenty-year review (nightingales 62 singing males in 2025, turtle doves 23 in 2020, purple emperors 283 in a day in 2025, storks' first chicks 2020, beavers 2020, Adur weirs out 2012). Tauros and bison are labelled in-game as not part of the Sussex rewilding.
- Checks: `node tools/balance-sim.mjs rewild 15 --map=weald` (the scripted plan, `tools/weald-rewild-plan.mjs`); over 15 years grassland should fall from about 85% to about 50% and scrub rise to 35-40%, with turtle doves around year 4, nightingales and purple emperors around 5-9.

## History

2026-12-05. Cole asked for a map honouring a well-known Sussex rewilding estate, accurate but exciting, with room for animals it doesn't have (Tauros). The same day, before it shipped, he had the map renamed Sussex Weald and every use of the estate's name removed, over trademark worry; there were no saves to keep. First runs: hedges counted as scrub gave nightingales and turtle doves in year 2 and the scrub goal on day one (fixed with `thicket`); purple emperors in year 3 from the pond-side sallow (now they need about 80 tiles of grown sallow before any come); red deer culled to nothing (the cull now waits for a full herd). Sea trout are an ordinary migratory fish, not `special: 'salmon'`: that run kills spawners and its texts say coho.
