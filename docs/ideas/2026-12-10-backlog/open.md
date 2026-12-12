# Backlog batch: open questions and new ideas (2026-12-12)

All ten sessions landed on `claude/ideas-backlog`. Sessions 1–7 merged to main through PR #148 on 2026-12-12. Sessions 8–10 and the check fix d8a0be12 are on the branch, not pushed, alongside 12 commits from other agents (website and graphics). Each question has the session's recommended answer. Most recommend "keep as is". The ones that need a decision come first.

## Decisions that change what gets built

1. **Nests last longer** (s5 q1, your question). Real jays sit 17 days and keep chicks 3 more weeks; the game squeezes the nest into one 10-day month. *Rec: stretch it over two game months, starting a month earlier, in its own session (moves 0064's timing and the nest checks).*
2. **A lone adult waits years for a mate** (s8 q3), plus **over-room deaths should fall mostly on the young** (s8 q4). Together they're why Sumatra can sit on one python for 8 years. Both move every map. *Rec: one session for both, with `calibrate all 15 5`.*
3. **Brazil nuts onto acorn caching** by agoutis (s10 q1). *Rec: yes, a small session with `calibrate amazon` and a re-cache step so some nuts still travel far.*
4. **Chinandega's laughing falcon kills boas and iguanas** 2–3× its length (s8 q2). *Rec: give the three their weights so the "young only" rule reaches them, in a Chinandega balance pass.*
5. **Macaques go round trunks too** (s6 q2). Last October you said "don't mess with monkeys". *Rec: yes for macaques: one line plus a sweep.*
6. **Bobcat looks lumpy drinking** (s7 q1). *Rec: refit its head in an `/animal-model` pass.*
7. **Drinkers' face angle** (s7 q2). Real cats and dogs lap with the face 45–60° down. *Rec: one number per trait, after you've looked in the game.*
8. **Lean years shouldn't bite species already at their maximum** (s10 q6). *Rec: yes, a small follow-up.*

## Need your ears or eyes

- **Recordings** (s2): the elephant clips have camp noise; does the waterfall sound like a fall and not rain; is the dipper clear over the creek? Listen at `http://localhost:8347/tools/nature-audit.html`. *Rec: keep all three.*
- **Brush preview** (s4): two greens (good, and "takes but only just") instead of green and yellow; on a phone the tip sits beside the tint; the preview shows as soon as a mix is picked. *Rec: keep all three.*
- **IUCN statuses** (s3 q1): 14 are from memory and least certain (little brown bat EN, rufous hummingbird NT, western pond turtle VU, coho LC, red-handed howler VU, green anaconda LC, white-faced capuchin VU, orange-fronted parakeet VU, Nile monitor LC, blue-green chromis LC, large flying fox EN, barbastelle NT, Malayan mahseer DD, *Boa imperator* LC). *Rec: spot-check them on iucnredlist.org; each is a one-word change.*

## Keep as is (recommended; say if you disagree)

- Ducklings drawn at 5–8 (real broods 8–12, some lost before you see them) (s1 q1). No stork nest on short storm stubs (s1 q2).
- Monarch shows the species' Least concern, not the migratory population's VU (s3 q2). Black caiman shows LC (s3 q3). Hollis as "Puget lowland forests", the Amazon farm as "eastern Amazon" (s3 q4). Spanish players get English Wikipedia for now (s3 q5).
- Marten raids stay rare, about one per marten every few springs: Sussex has few of the small hole-nesters martens raid most (s5 q2). Raids end the nest but don't decide births (s5 q3). Squirrels climb down the trunk too (s5 q4).
- An animal under a new building jumps out in one frame (s6 q1). Buildings keep animals back by footprint, not drawn shape (s6 q3).
- No wolves in the game, so coyote and fox stood in as canids (s7 q3). Hare's run and freeze ears look alike; the freeze still crouches (s7 q4). Atlanta draw calls fell 161→143: update the perf baseline after merge (s7 q5).
- Python and monitor now count as "larger animals" for `first_animal_seen` (s8 q1).
- **Most bushes left in untended clearings are invasives** (privet, Koster's curse, blackberry, castor), which clearing is the player's job (s9 q1). *Rec: keep the ecology; a tip naming the invasive would help more.* Sussex grazed ground keeps about a fifth thorny scrub, as wood pasture does (s9 q2). Planted bushes grow slower in thick grass, as planted trees do (s9 q3). Amazon pioneers stay rare in old forest (s9 q6).
- Fix `bird-nest-check`'s heron step with its own fixture instead of a lucky seed (s9 q4: a small yes). Watch Sumatra siamang and Chinandega ocelot, absent in one calibrate (s9 q5).
- Jays stay capped by territory after a mast (s10 q2). Mast booms reach +50% at most (s10 q5). No feral hogs for Atlanta (s10 q4). Blue jay call next time recordings are done (s10 q3).

## New ideas noticed (nature-checked)

**Wildlife behaviour**
- A raided hen re-lays if the season has time (real) (s5). Watch-panel lines for "raiding a nest" and "going to drink"; an egg in the marten's jaws (s5).
- Blue jays mob hawks and owls (s10). Elephants chirp when a family is together (s2). Dippers sing in late winter, even in snow; birds are silent on snowy days now (s2).
- Bears lie at the water to drink (s7). Ears turn toward a sound to one side (s7). Elephants flap their ears when hot (s7).
- Rabbits and bears have no `eyeAt`, so no eye-shine and no wading (s7: through the motion sweep).
- Many-young-most-die breeding for pythons, monitors, fish and frogs (s8; links to decision 2). `sharePrey` counts only the young of too-big prey (s8).

**Ecology**
- Dipterocarp mast on Sumatra, followed by bearded pigs and hornbills, on the same machinery (s10). The Acorns row says how many oaks bear (s10). Mice, ticks and Lyme as an Atlanta field note (s10).
- Elephants never reach Sumatra in 15 idle years, so the elephant half of the pioneer fix is unmeasured (s9). A third of Hollis's open ground stays bare old pasture (s9).

**Bugs and checks**
- Weald red deer bodies in trunks at 11.3/1000 on one seed pair (limit 10), unchanged by s6 (s6). Animals can overlap fence rails (s6).
- Feather rings keep their height if the ground is dug or flooded (s1). `tools/nest-shots.mjs` crops at the wrong height (s1). Storks' nest label says "heronry" (s1: "stork colony").
- Add `tools/clearing-probe.mjs` to the /balance list (s9).

**UI and players**
- Hatching on the red brush tint for colour-blind players (s4). Mark the 0.2 refusal line on the Suitability overlay so it matches the preview (s4). Watch `tool_failed` `unsuitable` in PostHog a month after release (s4).
- Wikipedia links for plants; es.wikipedia for Spanish players (s3). Tap a species in About this place to open its guide page (s3). A "Threatened" filter on the website guide; a quiet threatened-species count in the top bar, display only (s3).
- Nest boxes with a marten baffle as a player tool (s5).
