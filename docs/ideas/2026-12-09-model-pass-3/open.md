# Model pass 3: open questions and new ideas

All 5 sessions landed on `claude/ideas-model-pass`: 2600195a and 133a0090 (hindquarters), 22d604ca (canid bodies), 4e079609 (rhinos, elephants, hippo), dd165cd9 (small snouts), edd7730a (cattle heads, sea trout). Pictures (before batch 2 / batch 2 / now): review page "Model Pass 3 Review". Details in `s1.md`–`s5.md`.

## Look at in the pictures (recommended answer first)
- Cat rumps from 3/4 behind: broader on top, the lion's still tapers to the tail. *If still pinched, widen felines only.* (s1)
- Coyote chest now reaches a little below the elbow, like a winter coyote. *Keep; slim the coyote only if heavy.* (s2)
- Rhino and elephant legs: heavy thigh to a slim ankle. *If the rhino's upper leg reads too heavy, thin just that.* (s3)
- Coati nose tip only slightly lifted. *Keep; real coatis lift the very tip.* (s4)
- Cattle face still hangs about 56° down; a shorter face read gentler but broke the grazing reach on the Tauros. *Keep the length for now.* (s5)

## Accepted as built unless Cole objects
- Tiger thigh slightly smaller to fit the smaller haunch; one shared hind-leg straightness for all. (s1)
- Canids judged against the old models on three views, not photos. (s2)
- Rhino head a little less deep below the eye; hippo close-up +10.4% (toenails); hippo tusks show only as tips with the mouth shut; faint seam on the Asian elephant's rump. (s3)
- Pangolin head plates the same size as the body's; badger nose pad still round. (s4)

## Small follow-ups (recommended yes)
- Equids (pony, zebra): the thigh top still shows as a lump on the flank side on; give them the deer's tapered thigh. (s1, also batch 2)
- Canid neck-to-head ring: the small head pass (heads about 0.9×, coyote muzzle longer and narrower, red fox ear backs, gray fox face stripe). (s2, batch 2)
- Painted brown cattle eyes on the close-up. (s5, batch 2)

## New ideas
- Headless checks so these can't come back: thigh width side on, rump end against the hock, brisket ahead of the forelegs, leg radius never growing between knee and ankle. Cole has flagged rumps twice. (s1, s2, s3)
- Hippo onto `quadruped()` with a broad boxy head; meanwhile a smoother neck and shoulders (flat facets now). (s3)
- `neckPath` neck rooted in the chest for the hyena, bears, coati and opossum (rings at the withers or neck). (s2, s4)
- Badger cheek slightly fuller under the eye. (s4)
- Review page: turn off head shadows (horn shadows look like creases). (s5, batch 2)

## Second round (sessions 6–8: 162f26a4, 4289892e, e63a17a6)

Pictures: the same review page, now showing round 2 (round 1 stays in `review.html`, round 2 in `review-2.html`).

### Look at in the pictures (recommended answer first)
- Pigs and cattle got their length back too; the lower buttock stays tucked so the rear slopes rather than overhangs. *Keep; shorten a species with `rumpTop` if its rear reads long.* (s6)
- Cougar croup rounds down a little sooner than before batch 2 (the full old length brought back some overhang). *Keep; it matches the tiger.* (s6)
- Rhino legs have their own thicker settings. *If still slim, widen them across (`pillar.side`), not at the top.* (s7)
- Bear legs are shaped but still come out from under the body; a fuller, lower bear rump would be its own session. *Keep for now.* (s7)
- Cattle necks are deep at the shoulder like a cow's. *Keep; thin the middle if they look bull-necked.* (s8)

### Accepted as built unless Cole objects
- Thighs just above the belly are still narrower than before batch 2 (cougar 0.199 vs 0.245 L). (s6)
- Hippo legs slightly slimmer at the top than in s3; rhino shoulder shows as a round top in 3/4. (s7)
- A sliver of the cattle back shows over the poll from straight in front at the camera's height. (s8)
- Buffalo boss is one smooth band (a bull's); buffalo close-up +10%. (s8)

### New ideas
- Headless checks: body's rearmost point and thigh against the hock; leg width never growing on the way down to the ankle (a ~20-line slicer). (s6, s7)
- Wildebeest thigh top shows as a lump on the flank, like the equids'. (s6)
- Asian elephant onto `quadruped()` to share the African's rump. (s7)
- Buffalo body: the cattle's thigh and leg work (legs still tubular). Bison onto the cattle head with a short, deep face, beard and low carriage. (s8)
