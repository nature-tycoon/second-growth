# 0005 Animal travel and crowding across maps

## Rules

- Non-reef ground movers may cross passable, non-burning dry ground when roaming or dispersing to another suitable patch (supersedes 0003's elk-only scope). That ground supplies no suitability or capacity. Buildings, deep water and species fences still block. Water and canopy specialists keep their corridor rules.
- Roaming and flight destinations are weighted by available room through a sparse occupancy field that counts animals already en route (stencil radius at most 3 tiles); crowding lowers weight, never blocks.
- Non-cervid herds keep stable membership through the saved `herdOf` field (living nearby leaders, max size, distance limit); formation slots grow with population and body size. Cervid families, bachelors, harems and mother/young keep their own rules.
- Animals that live alone (`livesAlone`: walkers that arrive by ones and twos, or the trait `loner`), and only those: young that leave home (`disperse`) count their kind by where each is heading, like roaming, and go on to `roam` when every spot within reach is poor or taken (and take the best near spot if `roam` finds none).
- Among those same loners each mother has a litter before any has a second, and the one with the fewest neighbours breeds first, as in real voles, whose crowded females breed less. This moves births, it doesn't add or remove any.
- No population, feeding, habitat-capacity or predator formula changes. Natural gathering at scarce food, water and nests is legitimate.
- Checks: `node tools/animal-clustering-check.mjs` (`--audit` for before/after), `node tools/crowding-probe.mjs [maps] [seeds] [years] [--watch]` (animals on the busiest screen, and how many the habitat alone would give), `node tools/animal-clustering-soak.mjs`, cervid, positioning, animal-life and wildlife-behavior checks.

## History

2026-10-17. Cole requested an audit of unnatural clustering on every map, extending
previous fixes for elk.

### Findings

The seeded shared-selector audit covers all 200 regional roster entries across
seven maps. Before the fix, 63 ground-species entries could not leave a small
habitat patch across otherwise passable dry ground. Elk already could. Long-range
roaming ignored occupied destinations and incoming animals. Fixed-size herds were
partitioned by population rank, joining geographically distant arrivals and
reshuffling when a neighbor left. Unlimited herds/schools shared a fixed formation
radius regardless of population and model size.

These are simulation decisions, separate from model overlap or canopy animation.

### Decision

Extend the elk travel policy to non-reef ground movers for roaming and natal
dispersal. Passable, non-burning dry ground may connect suitable patches; it
supplies no suitability or carrying capacity. Shared terrain rules still enforce
buildings, deep water and species-specific fences. Water and canopy specialists
retain their existing corridor requirements. This supersedes the elk-only scope
in 0003-elk-overland-travel.md. Canopy locomotion ownership is unchanged.

Use a sparse destination occupancy field per roaming/flight-sampling decision,
including conspecifics already en route. Weight suitable destinations by available
room rather than making crowding an impassable barrier. The existing local walking
selector and physical spacing remain in place. Each animal contributes a bounded
stencil (radius at most three tiles); the roaming BFS retains its world-size bound.

Keep non-cervid herd membership stable using the existing saved `herdOf` field,
with living nearby leaders, the existing maximum membership and a distance limit.
Followers abandon stale independent trips. Expand formation slots with population
and body radius so a large herd/school can occupy more area. Existing cervid
families, bachelor groups, harems and mother/young links keep their own rules.
No population, feeding, habitat-capacity or predator formulas change. Existing
saves acquire the corrected behavior on subsequent movement decisions.

### Verification

- `node tools/animal-clustering-check.mjs`: all 200 regional entries; dry-gap travel,
  burning barriers, occupied and reserved destinations, local herd membership and
  size limits, stable membership after removal, stale follower trips, expansion of
  old school slots, local/long flights and specialist corridors. `--audit` reports
  selector failures without asserting the new behavior for before/after comparison.
- `node tools/animal-clustering-soak.mjs`: real restored landscapes on all seven
  maps, seeds 1987 and 91, 20 simulation days each. Represents every species with
  suitable habitat (PNW 32/34, all others full rosters); checks finite/in-bounds
  positions, reef shore boundaries and prolonged stalled walking. Seasonal/population
  dynamics are checked separately; this is a movement soak, not an ecological census.
- Existing cervid behavior (28), animal positioning (26), animal life (11) and
  wildlife behavior (15) checks pass.
- `node tools/balance-sim.mjs restore 15` completed before and after. These runs
  are unseeded and their populations/timings should not be treated as an A/B result.

The audit does not claim visual review of every species or eliminate natural
aggregation at scarce food, water, nesting sites and connected treetops. Meals,
canopy structure and social behavior still legitimately gather animals.

### 2026-12-26: litters in knots (watching-closely S4)

Cole: "way too many animals in screen". `crowding-probe` counts the busiest screen against the same groups dealt
out over their habitat. PNW at zoom 1 matched (10.8 against 10.1: the number of elk and deer, 0033); at zoom 2.3 it
didn't (19.8 against 13.1), mostly voles: mothers were drawn with replacement, littermates dispersed by where their
kin stood, and dispersal reached about 15 steps, so a small patch kept every litter born in it. After: 18.0, worst
tenth 30 to 24, close vole pairs 25.7 to 16.3. Tried and dropped: grown loners leaving a crowd (no gain over 12
farms, and close to 0013's rule against movement made to spread animals out). Sussex dormice are `loner: false`:
they don't cross open ground. Births stay as many; 42 PNW farms each way kept every species.

The same day: both rules first applied to every species, and `fish-marsh-pile-check` failed for want of snakeheads.
Over 77 Sumatra farms to year 3, snakeheads fell from 32.7 to 30.4 (a paired drop of 2.3, standard error 1.1) and farms
ending with 8 or fewer rose from 1 to 6: water monitors took 16.3 a farm against 11.7. Exempting only fish changed
nothing (30.6). Keeping both rules to loners gives 32.1, 3 such farms and 13.2 taken.
