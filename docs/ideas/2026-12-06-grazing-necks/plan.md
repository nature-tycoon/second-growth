# Idea batch: grazing necks (2026-12-06)

Branch `claude/ideas-grazing-necks`, cut from the tip of `claude/ideas-weald-fixes` (39 commits not yet on main, including the Sussex herds these ideas are about), not from main.

## Ideas, split and grouped

| # | Change | Subsystem |
|---|---|---|
| 1 | English longhorns barely move | wildlife behaviour (`sim/`) |
| 2 | A longhorn's neck bobs rapidly up and down | grazing pose (diagnose: state flicker or drawing) |
| 3 | Fallow and red deer heads glitch when grazing; antlers stretch far backwards | animal drawing (neck) |
| 4 | Deer necks look wrong bending to graze; a real fix, not another patch like the pony neck | animal drawing (neck) |
| 5 | Birds stooping with wings tucked hold their legs straight out | bird drawing |
| 6 | Peregrine took a duck but was never seen eating it | raptor behaviour + drawing |
| 7 | Birds build nests | bird behaviour + drawing |
| 8 | Squirrels leap from tree to tree | climber behaviour |

## Nature check

- 1: Cattle do stand and lie a lot (8–10 h a day lying to chew cud), so stillness alone isn't wrong; but grazing cattle walk slowly while they eat and cover a few km a day. Free-roaming longhorns (Knepp) wander widely. Fix stalls, keep long rests.
- 2, 3: plain bugs. Antlers must ride the skull rigidly, never be stretched by the neck.
- 4: Real grazers swing the whole neck down from the shoulders and splay or bend the forelegs slightly; the head stays rigid. One shared neck for all hoofed grazers, not a per-species patch (Cole's ask).
- 5: Real birds fly with legs tucked (forward under the body or trailed back); a stooping falcon keeps feet tucked and throws them forward only in the last moment of a strike or landing.
- 6 (changed): a duck is often too heavy for a peregrine to carry far. Realistic: strike, the duck falls, the falcon eats on the ground where it fell or after a short drag; mantles over it, plucks (feather puffs), tears with head dips for many minutes. Light prey carried to a perch.
- 7 (Cole: seen in spring only): birds carry material, build a nest of their kind's type in its real spot, sit on it, chicks fledge, nest fades after summer. Breeding numbers unchanged.
- 8: Red and grey squirrels leap gaps of about 1–3 m between crowns and come down to the ground for wider gaps. Reuse the primate crown-gap code (0041) through a trait.

## Cole's answers

- Nests: seen in spring, breeding unchanged.
- Tucked legs (Cole, later): two cases. Falcons stooping, and ravens (and birds like them) swooping with wings tucked: both stick their legs straight out. Both should tuck them.
- Necks: one shared neck for every hoofed grazer, built all the way; Cole reviews before/after pictures at the end.

## Sessions

| Session | Ideas | Model | Size |
|---|---|---|---|
| [x] 1 Longhorn stalls and neck bob | 1, 2 | opus | M |
| [x] 2 One neck for every grazer | 3, 4 | opus | L |
| [x] 3 Raptors: tucked legs, eating a kill | 5, 6 | opus | M |
| [x] 4 Squirrels leap between crowns | 8 | opus | M |
| [x] 5 Bird nests in spring | 7 | opus | L |

All sequential in this checkout on the batch branch.
