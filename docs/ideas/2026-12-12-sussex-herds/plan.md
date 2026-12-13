# Ideas batch: sussex-herds (2026-12-12)

Branch: `claude/ideas-sussex-herds`, cut from origin/main 4269be61. Sessions run one at a time in the main checkout.

## Cole's ideas

1. The cow snorting sound on Sussex is really loud
2. There's bald spots on the ponies' mane
3. The ponies and cattle get up and sit down a bunch of times in a row

## Sorted, with nature check

- **Sound**: cattle snort/low too loud on the Sussex map. Real cattle snorts are soft, close-range sounds; the fix is a level that sits with the other animal recordings, and a check that it isn't also repeating too often or heard too far away.
- **Animal drawing**: Exmoor ponies (Sussex released herd) show gaps in the mane. A real Exmoor's mane is thick, coarse and unbroken from poll to withers, falling to one side, with a heavy forelock. Fix the gaps without making the mane a stiff solid slab (the opposite fault).
- **Wildlife behaviour (lying rest, 0066)**: ponies and cattle lie down and get up again and again in quick succession. Real cattle lie in long bouts (roughly an hour each, 10-14 bouts a day) and stay down; they don't bob up and down. Changed from Cole's wording: horses and ponies mostly doze standing (the stay apparatus locks their legs) and lie down only for a few short naps, mostly at night and in sun on calm days, so the realistic fix for ponies is fewer, rarer lie-downs, not just longer ones.

## Questions

None blocking. Assumptions: the sound fix is volume (and rate/range if those are part of it), not a new recording; the lying fix covers every species with the `rests` trait, not just these two.

## Sessions

| # | Title | Ideas | Model | Size | Done |
|---|---|---|---|---|---|
| 1 | Cattle snort volume | Sound | sonnet | small | [x] aaa347dd |
| 2 | Lying-down bouts | Behaviour | opus | medium | [x] db4dc685 (AGENTS.md 0066 line not updated: edit refused) |
| 3 | Exmoor pony mane | Drawing | opus | small-medium | [x] f9aa8df3 |
