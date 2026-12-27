# Watching closely: 22 notes from Cole, 26 December 2026

Sessions run one at a time in the main checkout, on `claude/final-combined`. No separate batch branch: that branch is 512 commits ahead of `main` and holds the new water and animals these notes are about, and another session ("Coyote/bobcat/cougar walk animation") was working on it when the batch started, so switching branches would have moved its work. `/ideas resume` starts the first unticked session, using its entry below as the brief and the common rules at the end.

## Cole's answers

- Watch pace: the calendar runs slower whenever you watch: first 3x, then settled at 2x, about 30 minutes a year. Animals' own movement speed stays as it is.
- Coyote: its own real hunting style, not the cat's stalk. The bobcat gets the cougar's.
- Deer front legs bend wrong when the head goes down to eat or drink.
- Skeletons: the bones left after death. Picture them beside the new animals and recommend; model nothing yet.
- Snow melt: by sun and forest cover, drawing only.
- Sky: fix the washed-out angles, then show pictures and one suggestion. Don't rebuild the sky yet.
- Lightning: the bolt and the flash only, not the ground strike.

## Nature check: what changed from the notes

- **Coyote stalk**: coyotes creep stiff-legged on voles and pounce in a high arc, and chase larger prey, so it doesn't copy the cougar.
- **Snow under trees**: evergreens catch snow, so the ground beneath gets less than the open. "Falls evenly" means even across open ground, thinner under dense conifers.
- **Snow melt**: in the mild Pacific Northwest, ground under dense evergreens often clears first, then sunny south slopes; shaded clearings and north slopes last.
- **Cougar range**: a real cougar's range is far bigger than the map, so it should use all the suitable ground on the map over a few weeks.
- **Beaver dams**: Cole is right, the pond belongs upstream of the dam.
- **Ducks**: hens hide their nests in cover near water, so the eggs should be hard to spot. The ducklings on the water are the part to make visible. Nesting is already built (0064).

## Assumptions

- Tall Oregon grape stays green through the snow. Cole likes it.
- Watch pace: today `SPEEDS[4]` is 0.13 days a second, so a year is about 15 minutes, eggs about 23 seconds and chicks about 27.
- Marshes should read as still, dark, plant-stained water.
- Animal model work may be done here: AGENTS.md (2026-12-21) replaced the Codex-only rule the ideas skill still states.

## Sessions

- [x] **S1 Watch pace and ducks** (small). Slow the watch-pace calendar 3x (`SPEEDS[4]`, 0.13 to about 0.043), leaving `ANIMAL_SPEEDS[4]` alone; follow everything that reads it, including the pace words, the sky's day and night, and how often hunts start. Then find out why Cole watched many ducks and saw no eggs or young: count hens, nests, broods and ducklings on the water per spring on PNW over several seeds, and check they are drawn at watch distance. Fix what stops them showing. Records 0021, 0064. Checks: farm-state-check, watch-lock-browser-check, bird-nest-check, brood-heronry-probe.
- [x] **S2 Creek, bank and marsh water** (medium). (a) The dark, hard-edged shape beside the creek at the start of PNW, see `bank-blemish.webp`; it seems tied to the water banks. (b) Creek water sometimes flows uphill: the drawn current must always run downhill along the course. (c) Marshes are "too shiny and beautiful in certain light, it looks like ocean water", see `marsh-too-shiny.webp`: still, dark, stained water with little glitter, without making it flat or muddy; ponds and creeks keep their look. Records 0075, 0055. Checks: living-water-check, creek-ribbon-check, water-shape-check. Run regression-reviewer.
- [x] **S3 Beaver dams** (small). Cole thinks the pond forms in front of the dam instead of behind it. Check on several creeks and flow directions: water must pool upstream, the creek below runs lower, and the drawn dam must face the right way. Fix the simulation or the drawing, whichever is wrong. Records 0034, 0048. Run regression-reviewer.
- [x] **S4 Too many animals on screen** (medium). First, from S1: one of 16 farms lost nearly all its voles over two years at watch pace, none of 16 at normal speed; check with more seeds whether that is chance. Cole sometimes sees "way too many animals" and can't tell whether there are too many or they clump. Measure first: animals per map, and the busiest screen-sized area by species over seeded years, against real densities and group sizes. Fix the actual cause; real herds stay herds. Records 0005, 0033. Checks: balance-sim and calibrate before and after.
- [x] **S5 Cougar range and stalk** (medium). The cougar wanders round a very small part of the map, and gets close to elk without stalking. It should travel its whole suitable range over weeks, and near prey go low and slow, use cover, freeze when the prey looks up, close to a short distance, then rush or give up. Cole wants to see more stalking, but kills must not rise. Records 0013, 0026. Checks: motion sweep, animal-state-check, balance-sim before and after. Run regression-reviewer.
- [x] **S6 Elk run** (small). Elk run in slow motion. Compare ground speed, stride length and stride rate with real elk at every game speed, and find why it looks slow. No sliding feet, and not a frantic scurry. Records 0025, 0076. Checks: motion sweep, footfall-order-browser-check, leg-length-browser-check.
- [x] **S7 Turning with the feet** (large). [Session notes and pictures](s7.md). When animals turn, their bodies rotate without the limbs moving. They should step round, front feet leading and hind feet following, with the body curving a little, for every walker by trait. Work out the design first. Records 0025, 0076. Checks: motion sweep, foot slide, perf-guard-check. Run regression-reviewer.
- [x] **S8 Deer front legs, head down** (small). Done by Codex at Cole's request, 2026-12-26; don't start a session for it. Committed in f7ccf5bd. Original brief: The front legs bend strangely when deer lower their heads to eat or drink. Real deer keep the wrist joint nearly straight, with one foreleg forward or the legs slightly spread. Avoid the opposite fault of stiff posts with a floating chest. Picture every species the shared pose reaches. Records 0043, 0069. Checks: muzzle-reach-check, leg-length-browser-check, animal-body-check.
- [ ] **S9 Bobcat and coyote hunting** (medium, after S5). Cole is giving this to Codex, now that S7's head lead is in (edfde5c4); don't start a session for it. Tick once its commit lands. Original brief: Bobcat: the cougar's stalk from S5, scaled to rabbits and birds. Coyote: pause and listen, creep stiff-legged, high arcing pounce on small prey; chase larger prey. By trait. Records 0026, 0077. Checks: motion sweep, animal-state-check, balance-sim before and after. Also from S1, S4 and S5: hunters kill 1.5 to 2 times as many voles at watch pace as at normal speed. Fix that here, starting from the "Hunters while watched" note in `s5.md`, and measure voles at watch pace over about 20 farms (not repeated since S4's later fix, 16a93f6b).
- [x] **S10 Hummingbirds at flowers** (small). Hover feeders seek nectar, sip at drawn blossoms and move between plants with breaks to perch. Covered by `bird-hover-check.mjs` across all four hummingbird maps. Records 0029, 0060.
- [x] **S11 Snow** (medium). [Session notes and pictures](s11.md). Snow builds evenly on open ground, thinner under dense evergreens, with no visible pattern. It melts by slope direction, shade and tree cover with soft ragged edges, in the order given in the nature check. Drawing only. Oregon grape stays green. Find the records with `impact.mjs`. Checks: perf-guard-check, play-profile before and after.
- [x] **S12 Game trails** (medium). [Session notes and pictures](s12.md). Make the trails match the new models: narrow, trodden earth with worn edges, bent grass and hoof marks close up, fading where unused. Not a painted stripe or a human path. Record 0010. Checks: perf-guard-check, play-profile.
- [x] **S13 Lightning** (small). Done by Codex at Cole's request, 2026-12-26, in aeb85a81. Original brief: A branching bolt, a quick flicker of repeat strokes, and light falling on clouds and land. Keep flashes gentle enough for light-sensitive players. Leave the ground strike alone. Record 0020.
- [x] **S14 Pale angles and sky pictures** (medium). [Measurements and pictures](s14.md). At eye level some view directions look washed out and pale, and it clears when you turn: find the cause and fix it, keeping the soft horizon. Then picture the current sky at dawn, noon, dusk and in a storm with the new animals and plants, and write one recommended change for Cole. Don't rebuild the sky. Records 0058, 0020.
- [ ] **S15 Bones beside the new animals** (small, pictures only). Cole is giving this to Codex (2026-12-27); don't start a session for it. Tick once its commit lands. Original brief: Picture the current skeletons beside the new Blender animals, say which no longer fit in size or shape, and recommend which to remake first. Change no models. Records 0016, 0069. Tool: `tools/skeleton-review.html`.

## Rules for every session

- Work in the main checkout on `claude/final-combined`. Don't switch or create branches, don't push. Other sessions may be editing: check `git status` first, leave files with someone else's uncommitted edits alone, and commit only your own hunks.
- Read AGENTS.md and the Rules of the records named, then run `node tools/impact.mjs <files>`.
- Hand long check runs to the `checker` subagent and run browser checks in the background. Use `scout` only for broad searches. Don't start other sessions.
- If something turns out unnatural or much bigger than expected, build the realistic or smaller version and log why. Don't stop to ask; log the question.
- For anything judged by eye, save small before and after pictures in this folder.
- Close previews and stop servers you started.
- Write `s<N>.md` here with three lists: Done, Open questions for Cole (each with a recommended answer), New ideas noticed. Commit it with the work.
- End with two lines: what landed, and how many open questions.
