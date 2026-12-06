# Idea batch 2026-12-05 weald-next

Follow-ups Cole picked from [weald-fixes/open.md](../2026-12-05-weald-fixes/open.md). Branch: stays on `claude/ideas-weald-fixes` (it builds on that batch and gets squashed with it before pushing). Sessions run one at a time in the main checkout; Cole tests live on port 8373.

## Ideas

| # | Change | Subsystem |
|---|---|---|
| 1 | A brush that plants nothing says why ("already planted", "too wet" …), every map | UI |
| 2 | Yellow rattle weakens grass near it (hemiparasite on grass roots), so sown meadows stay flowery | plants sim, balance |
| 3 | "Cut hay" tool: a July cut keeps meadows flowery (sets back grass and scrub seedlings, lets rattle and wildflowers seed first) | plants sim, UI |
| 4 | Turtle doves (~year 4) and nightingales (years 5–9) arrive when 0061 says; they come later now | balance |
| 5 | Seasonal antlers for every antlered deer: cast in spring, regrown in velvet through summer, clean by the rut; species on their own calendars | animal drawing |
| 6 | Fallow winter coat: greyer, spots mostly gone | animal drawing |
| 7 | Check fallow palms meet when bucks spar (`SPAR_FIT` has no `palmate` entry) | animal drawing |
| 8 | Exmoor horse head built from photos: flat cheek and deep jaw under the eye | animal drawing |

Dropped: Tamworth body, already done with Cole in weald-fixes session 5 (c436a7f).

## Nature check

All real. Hay cutting: Low Weald meadows are cut after the flowers seed, usually July; the rattle's rattling pods were the traditional sign. Rattle cuts grass vigour by roughly half in real meadows; keep the effect local and modest. Antler cycle: fallow cast April–May, velvet to late August; red deer cast March–April; roe cast Nov–Dec and grow over winter.

## Assumptions

- Hay cutting costs money like other tools and works on any map's meadow, not only the Weald; it's a player action on habitat, fine under 0001.
- Rattle and hay go before the dove tuning, so the tuning sees the final meadow.

## Sessions

| | Session | Ideas | Model | Size |
|---|---|---|---|---|
| [x] 1 | Brush says why it planted nothing | 1 | sonnet | S |
| [x] 2 | Yellow rattle and hay cutting | 2, 3 | opus | M-L |
| [x] 3 | Turtle doves and nightingales on time | 4 | sonnet | M |
| [x] 4 | Seasonal antlers, fallow winter coat, sparring palms | 5, 6, 7 | opus | M |
| [x] 5 | Exmoor horse head | 8 | opus | M |
| [x] 6 | Grazing muzzles reach the ground (added after the batch) | s5 open q3 | opus | M |
