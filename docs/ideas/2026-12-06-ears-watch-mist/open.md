# Ears-watch-mist batch: open questions and new ideas

All four sessions landed on `claude/ideas-ears-watch-mist` (not pushed): ears ride the head (12fa43ec), pigs wallow not ponds (a1cc63af), Watch from inspect with watch pace shown (dd11ebde), morning valley mist (e864b86b, decision 0065). Session notes: s1.md–s4.md; shots in `shots/`.

## Open questions, by subsystem

### Animal drawing (s1)
1. **Ears lie back when grazing, running or freezing**: hare ears now point up/forward with the head down; real hares lay them flat. *Recommended:* yes, a small drawing-only ear pose by mood (up and turning when alert, back when grazing or running, flat when freezing), reaching rabbits, deer and horses by trait.
2. **Rabbits' muzzles stop short of the grass**: they lower only the head. *Recommended:* yes, give them the grazers' neck dip (needs an `eyeAt` marker), then muzzle-reach-check covers them.

### Wetlands (s2)
3. **Wallows wet all winter**: on Weald clay real wallows hold water Nov–Apr; the game dries them by rainfall only. *Recommended:* yes, dry slower in cold months on every map; calibrate PNW and Atlanta (more frog pools).
4. **Pigs wallow mostly in summer**: *Recommended:* leave it (hardly shows).

### Watch mode (s3)
5. **Changing speed while watching**: the new choice is kept on leaving. *Recommended:* keep.
6. **Phone label just "Watch pace"**: *Recommended:* keep short on phones.
7. **Follow bird vs Watch**: *Recommended:* keep both; look at `watch_mode` with `from: inspect` later.

### Mist (s4)
8. **River white under thick mist for ~30 s after dawn**: *Recommended:* keep (true to life).
9. **How often**: about one autumn morning in two in PNW/Sussex. *Recommended:* try as is; halve `morningMist` if samey.
10. **Amazon and Sumatra river fog at dawn**: real rainforest rivers steam most dawns. *Recommended:* yes, later, high chance and a thin layer.

## New ideas (nature-checked)

- **Two broken checks, unrelated to this batch** (s3): `first-minutes-browser-check` still expects six other maps (Sussex makes seven; read the count from the map list), and `phone-review.mjs` times out after tapping the intro away. Worth a small fix session soon, since the browser suite runs before every itch.io upload.
- **Animals walk into farm structures** (s3: an elk half inside the tractor). Real animals walk round machinery; extend the trunk-and-log avoidance (0023) to farm structures.
- **Space after leaving watch while paused resumes at watch pace** (s3): minor, fold into the next watch tweak.
- **Mist hushes distant sound, dawn chorus louder** (s4): true to life (fog damps far sound; birds sing at dawn regardless). Small ambience change.
- **Inspect line on misty ground** explaining cold air pooling (s4): cheap teaching; fits.
- **Waterfall mist shares the valley mist colour** (s4): drawing consistency, tiny.
- **Filming gotcha** (s4): any film or screenshot run through a dawn on PNW/Sussex/Atlanta with weather on must set `renderer.valleyMist.force = 0`. Record in the film notes, not a feature.
- **Rooted damp ground favoured for new wallows** (s2): true to Knepp (rooting and wallowing share wet hollows); small.
- **Ear poses by mood** (s1): merged into question 1.
- **Bears, bats, tiger, elephant head pieces outside the skull** (s1): mark them skull so every nod is rigid; small drawing tidy.
- **Wallow note names who wore it** (s2): low value; drop unless asked.
