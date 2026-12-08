# Grazing-necks batch: open questions and new ideas

All five sessions landed on `claude/ideas-grazing-necks`. Sessions 1–3 went live in PR 137 (with the Sussex map and its homepage entry); sessions 4–5 (squirrels, nests) are committed but not pushed. Session notes: s1.md–s5.md; before/after shots and `shots/compare.html` in `shots/`.

## Open questions, by subsystem

### Grazing herds and necks (s1, s2)
1. **Graze-walk pace** (s1): half walking pace, not yet watched in the game. *Recommended:* keep; raise to 0.6 if it reads as a crawl.
2. **Turning on the spot** (s1): a cow more than 90° off its way swings round before it walks. *Recommended:* leave it (real cattle do).
3. **Serengeti buffalo after graze-walk** (s1): 3-seed calibrate showed buffalo 20 → 14. *Recommended:* run `calibrate serengeti 15 6`; if it stays down by a quarter, raise `GRAZE_PACE` to 0.65.
4. **Deer necks still stretch 10–25%** (s2): their drawn necks are shorter than real ones. *Recommended:* keep; a longer neck changes their head-up look.
5. **Foreleg flex when grazing** (s2): up to 0.12 rad for bison, wildebeest, roe. *Recommended:* keep; lower `PITCH_EASY` to 0.05 if knees read as kneeling.
6. **Longhorn's boxy shoulder when dipped** (s2): body shape, not the neck. *Recommended:* a later cattle model touch-up (rounder withers).

### Raptors and flight (s3)
7. **Meal length**: 4–6 sim days (about 10 s at watch pace); real is 15–30 min. *Recommended:* keep (balance stays put).
8. **Feathers left at a kill**: the plucked bird vanishes when the meal ends. *Recommended:* a faint feather ring fading over 3–5 days, drawing only.
9. **Legs down for half a second after take-off** (1–2% of frames). *Recommended:* leave it.
10. **Duck hidden under the mantling falcon from above.** *Recommended:* keep (true to life).
11. **Owls tear voles like hawks.** *Recommended:* owls gulp light prey whole, tear only bigger prey.

### Squirrels (s4)
12. **PNW Douglas squirrel never climbs** (set up as ground). *Recommended:* make it a tree climber; it's a PNW balance change, so its own session with calibrate before/after.
13. **Flying squirrel leaps rather than glides** (it already crosses anywhere). *Recommended:* a glide pose later; low priority (night only).
14. **Sussex has no tree squirrel.** Grey squirrels are everywhere in real Sussex woods and strip bark from young trees. *Recommended:* your design call; a pest that threatens the young oaks could be good tension.
15. **More time on the ground → more predation.** *Recommended:* keep (Atlanta over 8 seeds moved only by noise).

### Nests (s5)
16. **Nests in leafy crowns hidden from above** (true to life). *Recommended:* keep; let the tracking lens show the followed bird's nest through the leaves.
17. **Nesting squeezed into one 10-day month** (real raptors take about three). *Recommended:* keep one month for all.
18. **Chick heads use litter size, not actual births.** *Recommended:* keep (breeding unchanged, as you chose); tying fledglings to nests is a balance session.
19. **Ducklings stay in the nest.** Real ducklings follow the mother to water within a day. *Recommended:* a small later step: the duck walks to water with the young behind.

## New ideas noticed (nature-checked)

- **Rut necks** (s2): a stag's neck swells only in autumn, eased in by the day like the winter coat. Real. Drawing only.
- **Staggered stance** (s2): some grazers put one foreleg forward while grazing. Real; small variety change.
- **Head goes down slower than it comes up when alarmed** (s1, s2). Real; easy now in `reachPose`.
- **Lie and chew the cud** (s1): cattle and other herd grazers lie down for long rests, legs folded and jaw working. Real, and it would make rests read as rests rather than stalls. Worth doing.
- **Red kites take scraps from carcasses on the wing** (s3). Real kite behaviour; fits Sussex.
- **Cormorants and anhingas drying spread wings on a perch** (s3). Real; reuses the wings-open pose.
- **Squirrels**: a branch bobbing under a landing (costs a little), a tail flick and chatter when a predator is in view (real), longer leaps downward into lower crowns (real) (s4).
- **Nests**: a male singing near the nest (real), wood chips thrown from a woodpecker's hole (real), a heronry of several platforms in one tall stand (real; striking on Sussex, where storks are a goal), ground nests trampled by herds or cut by the hay tool in spring, making late hay cutting matter (real: why hay is cut late for ground-nesting birds), old nests left in bare winter trees (real) (s5).
- Tooling (s2): `tools/intro-film-probe.mjs`'s head box ignores the grazing dip; route it through `dipPoint` if a film shot features a grazing head.

## Cole's answers (2026-12-07)

- Grey squirrels in Sussex: **add as a pest** (they arrive once there's woodland and strip bark from young oaks).
- PNW Douglas squirrel: **make it a tree climber**, its own session with PNW calibrate before and after.
- Next batch also takes: **cattle lie and chew cud**, **feather ring at kills (and owls gulp small prey)**, **ducklings follow the mother to water and heronries**.
- Every other question: **as recommended**. Work from that: Serengeti buffalo `calibrate serengeti 15 6` (raise `GRAZE_PACE` to 0.65 if still down by a quarter); the tracking lens shows the followed bird's nest.
- Not chosen for now: ground nests trampled or cut by hay.
