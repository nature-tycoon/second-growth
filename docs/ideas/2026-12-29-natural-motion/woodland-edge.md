# When should an edge sapling become a real tree?

Cole asked to explore making woodland-edge saplings grow and spread. This was a read-only experiment. It did not change a farm, save, or planting rule.

## Accepted and implemented

Cole chose to reserve the tree silhouette for simulated trees on playable land. Existing saves now draw their own trees without the decorative saplings. The background forest beyond the playable boundary is unchanged. The simulation still handles seed dispersal, growth, browsing, fire and death.

[Before](woodland-before.jpg) · [After](woodland-after.jpg) on the same restored Hollis edge. The shrubs and taller grass remain. The all-map woodland check compares the trunks submitted for each tile to its actual tree record. A separate two-year Hollis succession run found 346 trees from parent seed on previously treeless tiles that grew beyond initial seedling size. Each had a matching selectable site.

## Original recommendation

Use the existing tree population. Keep tall grasses and low scrub to soften woodland edges, and reserve the sapling silhouette for actual seedlings. As soon as a seed takes root, the tree has a species, age, growth, condition and a place to click. It can be eaten or die, and can eventually produce seed. This leaves fewer little trees visible at first. Compare the change on Hollis and verify the tree records on every map.

## Why a conversion changes the game

On a tile without a tree, the renderer can borrow a nearby species and draw it at 14–34% growth. This depends on the current neighbors and a fixed pattern on the map. It has no memory. A real forest recruit starts at 4% growth after passing the game's establishment test. Promoting a drawing on each redraw could resurrect cleared trees, ignore seed supply and make the outcome depend on when someone looks at the farm.

| Restored Hollis run | Real tree tiles at start | Extra decorative trees | Places with any real tree after 5 years | Same species as the original decoration |
|---|---:|---:|---:|---:|
| 1 | 1,879 | 1,149 | 190 | 159 |
| 2 | 1,861 | 1,164 | 192 | 142 |
| 3 | 1,856 | 1,195 | 187 | 153 |

Immediate conversion would add 3,508 trees to 5,596 across the three landscapes. Without conversion, 569 of the 3,508 original sites held trees after five years. Of those, 115 held a different species. These are site comparisons, not survival rates. The fresh farm had just 22 real trees and 13 decorative ones in the first run.

A separate test gave each decorative location one independent attempt to establish the pictured species. Of the first Hollis run's 1,149 sites, 256 took seed. A single attempt is not a yearly rate. In Atlanta, 220 of 229 attempts ran into the meadow rule. On the Serengeti, 132 of 251 failed the spacing rule. A fixed conversion percentage would miss these map differences.

## Reproduction and next checks

For the original drawing at commit 97876d80, use the layout seed 1987 and run seeds 1, 2, 3 in tools/map-audit-fixtures.mjs restoredGame. Record empty tree tiles where Flora.forestEdge returns an edge and hash2(x,y,611) is below 0.32 times edge.e. Count the same tile indices after 600 dailyTick calls without player actions. For the separate establishment probe, call trySeed with seedFrom set to parent, a separate mulberry32 stream seeded by run, and isolated copies of the tree arrays restored after each attempt. No extra seeds enter the running world. The other seven maps were screened with run seed 1. The restored fixture is a planted scenario, not a typical player save.

A visual trial should keep the woodland silhouette soft, confirm each visible young tree can be inspected and leave the seeded tree arrays identical through clearing, regrowth and save/load. If more seedlings are desired, test redirecting a share of existing parent seed dispersal toward suitable edge sites through trySeed. Run seeded 15-year balance and calibration comparisons before accepting a spread change.
