# weald-fixes: open questions and new ideas

All five sessions landed on `claude/ideas-weald-fixes` (801b204, 3621a3e, 4a022bd + 9c5c657, 361a645 + b77f6a1, f231803); nothing pushed. Session 4 was stopped once by the usage limit and resumed. Live review: the server on port 8373 serves this checkout (the review URLs in s3–s4 say 8347, which serves another worktree).

## Judge by eye (Cole)

- Cattle (s3): bison back line first, then longhorn horns side on and three-quarter. Tauros and longhorns are drawn smaller than before: keep (recommended), scale up only if small beside ponies.
- Fallow (s4): antler size first; if too big, shrink in one number. Spots at play zoom.
- Exmoor (s4): head side on (brow, mealy eye ring, muzzle), then tail from behind.
- Tamworth / newt (s5): snout straight to a flat disc; disc maybe a touch bigger.

## Decisions

### Shipping
- Squash the branch into one clean commit before the PR, since the first commit message names the old estate? Recommended: yes.
- Another worktree (`.claude/worktrees/old-forest-lag-4ec449`, branch `claude/knepp-website-3db63b`) has uncommitted website work on the old name; it must move to `weald` / "Sussex Weald" before it merges. Recommended: yes, before shipping.
- The feedback worker lists `weald`: redeploy when the map ships.
- Start menu says "Continue at Sussex Weald" (other maps name a farm). Recommended: keep.

### Balance
- Turtle doves and nightingales arrive later than 0061 says. Recommended: tune them earlier in their own session.
- Yellow rattle weakening grass in the sim (now only in its text). Recommended: yes, later, small, its own session with a balance run.
- Extra cost for sowing over the ley? Recommended: no.

### Animal models (next passes)
- Seasonal antlers for every antlered deer (cast in spring, velvet through summer), with the fallow's winter coat. Recommended: yes, one shared session.
- Exmoor horse head built from photos (flat cheek and jaw). Recommended: yes, with Cole judging each step.
- Tamworth body: long, narrow, level-backed (now the shared egg-shaped peccary body). Recommended: yes, small session.
- Cattle faces: photo-fitted head (Tauros bull first). Recommended: later.
- Longhorn grey face, stronger brindle, bison leg "chaps", mealy pony belly, newt crest and feet. Recommended: leave all for now.

## New ideas (nature-checked)

- A brush that plants nothing should say why ("this ground is already planted"). Every map. Sound, cheap.
- Hay cutting in July ("Cut hay") keeps Low Weald meadows flowery; real practice, pairs with yellow rattle.
- Exmoor winter coat as a seasonal tint. Real (thick dull winter coat), cheap.
- Check fallow bucks' palms meet when sparring (`SPAR_FIT` has no `palmate` entry).
- Newt warty/speckled skin as a soft `spots` coat.
- Add `weald:` photos to `tools/animal-photo-overlay.html` for future model passes.

## Cole's answers (2026-12-05)

- Squash the branch into one commit before pushing: yes (do it at push time).
- Next batch: seasonal antlers (+ fallow winter coat); Exmoor horse head + Tamworth body; turtle doves and nightingales earlier; meadow extras (rattle weakens grass, July "Cut hay", brush says why it planted nothing).
