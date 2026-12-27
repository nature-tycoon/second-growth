# Agent instructions

Act as a senior software architect and simulation engineer working on Second Growth, a 3D ecosystem simulation.

## Before implementing substantial features

Work out the design first. It covers the current architecture and where it falls short, the simplest design that meets the need (what each component owns, the interfaces between them, which existing components it reuses), its invariants, edge cases and failure modes, how its cost grows with the ecosystem, and measurable acceptance criteria with the regression tests that check them.

## Principles

- Cole is not an engineer. When he asks for something a specific way and there's a simpler, more robust or more realistic way to get what he's after, propose it (briefly, with the tradeoff) and go with the better option rather than following the wording literally. Say what you changed from his request and why.
- Prefer simple, modular solutions over elaborate frameworks.
- Do not introduce new abstractions unless they solve a demonstrated problem.
- Distinguish architectural problems from implementation bugs.
- For changes affecting multiple subsystems, present the proposed design and tradeoffs before modifying code.
- After implementation, explain what changed, how it was verified, and what remains uncertain.

## Project

Vanilla JS, no build step, three.js vendored in `vendor/three`. Serve with `python3 tools/serve.py` (port 8347). Tune balance in `js/data/*.js` and `js/sim/`, and check it headless with `node tools/balance-sim.mjs restore 15` before and after.
`node tools/calibrate.mjs <map|all> [years=15] [seeds=3]` is the before/after for balance: seeded runs, medians against each map's reference, only what's out of range and what moved since the last run (see /balance).

Read the record for an area before changing it. Each record in [docs/decisions/](docs/decisions/) opens with `## Rules` (what an edit must keep, the gotchas, the functions to go through, the checks to run); `## History` below it is background, read only when you need the why.

Search [the decision index](DECISIONS.md) by topic when needed. Always run `node tools/motion-sweep-check.mjs` before and after movement, facing or turning changes. For animal models follow 0069 and [the wildlife workflow](docs/wildlife-workflow.md). Claude Code and Codex may both edit animal models (Cole, 2026-12-21, replacing the Codex-only rule of 2026-12-14). Leave another agent's uncommitted model work alone, and tell Cole when you find it.

Ask a trait, never a species name: behaviour and drawing ask `trait(def, name)` (`js/data/animal-kinds.js`: defaults by `sprite.kind`, a species overrides with a field of the same name), so a fix reaches every animal with the trait. A name check stays only where a species is truly unique, with a one-line comment saying why. `node tools/species-name-count.mjs` (headless suite) fails if name checks rise; `--update` after they fall.

New decisions take the next unused number, start with `## Rules` (5–15 lines) then `## History`, and get one short line in DECISIONS.md.

Monthly newsletter notes: `node tools/monthly-notes.mjs [YYYY-MM]` drafts the month's player-facing changes from `git log main` into `docs/newsletter/<YYYY-MM>.md` (Cole writes and sends the email himself in Kit; how-to and tone in [docs/newsletter/README.md](docs/newsletter/README.md)); `tools/monthly-notes-check.mjs` covers the filtering.

Reference: [PostHog player performance lookups](docs/posthog-player-perf.md). Every event the game sends, the drop-off funnel and the "Player drop-off" dashboard: [docs/posthog-events.md](docs/posthog-events.md); a new event goes there and into `play-analytics-browser-check`.

Backend (`server/`, a Cloudflare Worker: feedback email via Resend, Kit newsletter signup, average rating): Cole's setup steps and the endpoint contract the game and website follow are in [docs/backend-setup.md](docs/backend-setup.md); `node tools/backend-check.mjs` runs it headless and fails if an error code or allowed origin drifts from that doc. Never log message bodies or addresses; keys are Wrangler secrets, never in the repo.

Website (secondgrowth.earth, `website/`), the loading screen's look, site video and stills, the field guide: read [docs/website-notes.md](docs/website-notes.md) before touching any of them. The plan is [docs/website-plan-2026-11.md](docs/website-plan-2026-11.md).

Intro film (first visit; game copy `assets/intro/`, website 1080p): staged from one plan, `tools/intro-film-plan.mjs`; `nice -n 15 node tools/film-intro.mjs` films it. Read [docs/intro-film.md](docs/intro-film.md) before filming, staging or touching playback.

Visual work vs the live game (first-sight freezes, download size, ranked fixes): [2026-12-27 review](docs/performance-review-2026-12-27.md). Real-player picture, three.js verdict and ranked next steps: [2026-11-26 review](docs/performance-review-2026-11-26.md). Frame-rate rules and the draw-pacing A/B, read from players: [2026-12-10 review](docs/frame-rate-review-2026-12-10.md). Performance budget: [2026-10-23 review](docs/performance-review-2026-10-23.md) has where a frame goes, the per-part ceilings for new graphics and simulation, and the open fixes (young climbing primates, daily plant redraw, daily environment update). Measure a new feature with `node tools/play-profile.mjs [maps] [quality] [years]` before and after: an organically grown game through the real frame loop, simulation vs drawing vs GPU.
Looks without frame cost: [aesthetics plan 2026-11-26](docs/aesthetics-plan-2026-11-26.md) ranks what to change (horizon, value pass, canopy variety, light instead of overlay washes) by impact for the GPU budget.
`tools/perf-guard-check.mjs` (headless CI) fails when draw calls, triangles, plant or animal instances, or plant regions rebuilt rise over 10% on a seeded fixture; if the rise is intended, check it against the budget, run it with `--update` and commit `tools/perf-guard-baseline.json` with the change. It counts geometry only, not shader or pixel cost.

## Tokens, models and branches

- For Second Growth wildlife work, Cole authorizes Codex to use subagents automatically without asking. Delegate a bounded task when it saves substantial context, allows independent work in parallel, or provides a useful second visual judgment. Keep quick lookups, small fixes and routine checks local. Outside wildlife work, use one agent unless Cole requests delegation. Claude Code keeps its model routing below.
- For delegated Codex wildlife work use the project profiles in `.codex/agents/`. Use fresh context with a bounded assignment and paths. If only `spawn_agent` is available, set `fork_turns="none"`, pass the profile instructions and explicitly set model and reasoning_effort. Route sculpting, anatomy and final visual judgment to `wildlife-art` (gpt-6.3-astra, medium), reference comparisons to `wildlife-reference` (gpt-6.1-terra, medium), log triage and routine lookups to `wildlife-triage` (gpt-6-luna, low). Run deterministic regression checks directly. Only the parent delegates, manages handoffs and commits. Assign one writer per file. Keep final visual approval with Cole.
- Read relevant sections only. Filter long output, save verbose logs locally and report failures and totals. Measure first, capture only needed screenshots and keep updates brief. Keep all required checks.

How to spend tokens (model routing, subagents, short outputs, measure before screenshots) and how branches stay safe: [docs/agent-workflow.md](docs/agent-workflow.md). In short:

- Before designing or editing an area, `node tools/impact.mjs <files>` names the decision records whose Rules apply and the checks that cover it; `--run` runs those checks.
- Subagents in `.claude/agents/`: `scout` (find code, Sonnet), `checker` (run checks, Haiku), `visual-qa` (measure first, screenshot to confirm, Sonnet), `regression-reviewer` (plan and diff against the records, Opus), `architect` (cross-subsystem design, Fable, sparingly).
- Start a branch with `node tools/branch-doctor.mjs start <topic>` (cut from origin/main, never local main); `node tools/branch-doctor.mjs` before a push or PR. A Claude Code hook runs it on `git push` and `gh pr create`, in the checkout the command runs in (a worktree's own, not the main one's).
- `node tools/agent-usage.mjs` reports Claude usage. Add `--codex` for local Codex sessions.

## Per-animal workflow and token budget

Start every wildlife rebuild from scratch. Existing animal meshes, rigs, coats and shape data are comparison material only. Generic code and checks can be shared. For Codex wildlife rebuilds in the approved cougar style, follow [the PNW wildlife workflow](docs/wildlife-workflow.md). Run `node tools/wildlife-workflow.mjs list` for the queue, `status <key>` to resume and `guide 1` through `guide 6` to read one workflow section at a time. Start with ChatGPT references, preserve existing behaviours and batch visual review under 0069.

Build every new animal and rebuild in Blender, across all maps and animal types. Keep the editable, packed .blend master and its same-name .ply export together at the packet root. Run `node tools/wildlife-workflow.mjs backup <key>` after each saved milestone and before handoff or cleanup. Guide 4 covers the local library, recovery and backup verification.

Use Blender Lab MCP for interactive sculpting and motion inspection, then replay saved revisions with offline Blender Python for export, baking and LOD work. Follow guide 4 for `tools/wildlife-blender.sh` and session safety. Use the cougar and bear sculpting process for new wildlife. Build a continuous high-resolution master, sculpt the face into it, reduce per LOD and bake the reference-derived coat. Preserve the close face. Simplify distant geometry and texture resolution first when measurements show pressure. Never substitute primitive eyes or a stuck-on nose to fit the budget. See guide 4 for the required sculpt.json evidence and review board.

Aim for **under 500,000 total tokens including cache reads** and **under 25,000 fresh input plus output tokens** per animal. If either target is at risk, trim context and optional captures, keep every required check and explain any overrun.

Mark work changes with `node tools/wildlife-workflow.mjs stage <key> <name>` from guide 1. For planted quadrupeds follow guide 4 to fit the shared drinking solver, validate clay and lock the motion before detailed sculpting and baking. Replay before export. After two failed adjustments to one fault, isolate the cause before tuning again. Keep the earlier stop in 0069 for repeated feedback.

Keep one primary chat through debugging and verification. Use budget warnings to trim optional work only. Prep, baseline, measure, studio, verify and check report usage. Check `node tools/wildlife-workflow.mjs budget <key>` after references and before optional work. Run each low-priority baseline and verify batch in one tool call. Wait for completion inside that call where supported. Do not poll logs or repeat status reads. Use the final summary and retrieve only failing details. Group related reads and edits by decision, since each round trip rereads context. Keep a compact experiment record in handoff.json. Only demonstrated context problems justify one automatic handoff per rebuild, after finishing the active fix and its checks. Follow guide 1 and reserve it first. If another is needed, stop and ask Cole. Never fork history, restart completed work or bypass a pending decision.

1. Always start each species in its own fresh Codex session, including close relatives. Never create a second species in that session. Shared regression checks and combined reviews are fine. In Codex, run `node tools/animal-cost.mjs start <unique-tag>` before research. Use `node tools/animal-cost.mjs read <same-tag>` in that thread after baseline, implementation and final verification. Report those milestones together with `node tools/wildlife-workflow.mjs usage <key>` for full sessions including startup and delegates. Fresh means uncached input plus output.
2. Check for concurrent edits and avoid working on the same animation files at once. Use `impact.mjs` to focus reading on applicable Rules and relevant functions. Batch related tool calls and filter output.
3. Capture a baseline. For walking quadrupeds use [animal-pilot](docs/animal-pilot.md). Reuse compatible movement algorithms on a newly fitted rig. Inspect the face against front, oblique and profile references and the neck join in clay and coat through motion before presenting one polished review.
4. Set per-LOD triangle limits before modeling from measured simultaneous visibility and remaining frame budget. Reduce per-animal cost for groups. Rare animals may spend more only with measured headroom. Block over-budget candidates. Measure first, then show one compact comparison covering required views, versions and affected species under 0069. Batch regression checks, save verbose logs locally and report failures and totals.

## Working alongside other agents

Several agents (Claude Code, Codex, Cursor) often edit this checkout at the same time, so uncommitted changes may belong to someone else.

- Run `git status` and `git diff` before branching or committing.
- Commit only your own hunks. If a file holds another agent's edits too, stage just your hunks (for example with `git add -p`, or by building the staged blob from HEAD plus your change).
- Tell Cole when you find another agent's work in progress.
- When you learn something durable (a decision, a gotcha, a workflow), record it in this file or `docs/` in the same commit, not in a tool's private memory.

## Shipping

- When you finish a task, commit your changes on the current branch without being asked (if that's `main`, branch first). Commit only your own hunks, as above, and run the relevant checks first.
- Don't push or open a PR on your own. Wait until Cole says to.
- When Cole says to push it or make it live, open a PR against main and set it to merge itself with a merge commit once its checks pass (`gh pr merge N --merge --auto`). If a tool's permission check blocks the merge, try once, then give Cole the command. Never work around the block.
- Always turn Auto-fix on for every PR you open, without asking (Cole, 2026-11-14): in the Claude desktop app, `mcp__ccd_pr__set_monitor` with `auto_fix: true`; in other tools, fix a failing check or conflict on the same branch yourself.
- Merging to main deploys GitHub Pages (nature-tycoon.github.io/second-growth) and runs the itch.io workflow.
- CI: PRs run only the headless suite, and main is protected: a PR merges only once its `headless` check passes (about 6 minutes), which `--auto` waits for on GitHub's side, so don't wait for or poll CI yourself. Before 2026-11-14 PRs merged seconds after opening, and failing checks landed on main and blocked most itch.io uploads. If the check fails, the PR stays open: tell Cole and fix it on the same branch. The browser suite (every `*-browser-check.mjs`, found by name, so a new one never lands in the PR suite) runs on main before the itch.io upload, as four parallel parts (`check-release.mjs --browser --shard=i/4`, split by `browserSeconds`; add a slow new check there), one run at a time (a newer merge cancels an older run). Browser-check time limits are set for a fast Mac and stretched 3x on CI (`slowness` in `tools/browser-session.mjs`). The headless suite runs on CI as four parallel parts too (`--headless --shard=i/4`, split by `headlessSeconds`), gathered into the one required `headless` check; locally it runs 4 checks at once (`--jobs=n`), and a new check that asserts its own milliseconds goes in `timed` there, to run alone. Run the relevant `tools/*-check.mjs` locally. `[skip ci]` in the commit message skips the checks and the itch.io upload; a PR whose checks are skipped never gets its required check, so merge it with `gh pr merge N --merge --admin` (only for docs-only changes or when Cole asks).

## Phones

The game is played on phones in **landscape**. Design and check phone layouts at a landscape size (for example 812×375 or 844×390), where the height is the tight side. Upright (portrait) phone layouts are a fallback, not the target.

No real phone is hooked up: `node tools/phone-review.mjs` screenshots the HUD and panels in Chrome emulating an iPhone, and Xcode's iOS Simulator runs real iPhone Safari (its address bar takes about 60 of 402 points in landscape). Neither measures a phone's graphics chip. Findings and how-to: [phone review 2026-11-14](docs/phone-review-2026-11-14.md).

## Testing on Cole's Mac

Cole works on the same machine while agents test, and the 3D game is heavy. Before opening a preview, running headless Chrome or writing a check, read [testing](.claude/skills/testing/SKILL.md): close preview tabs when done, `nice -n 15` headless Chrome, ask before reloading Cole's tab, and the browser-check and seeding gotchas.

## Checklists

Step-by-step checklists live in `.claude/skills/` (Claude Code runs them as `/balance`, `/perf`, `/ship`, `/testing`, `/ideas`, `/outside-ideas`):

- [balance](.claude/skills/balance/SKILL.md): seeded before/after `balance-sim` for ecology changes. `balance-sim` is unseeded, so seed `Math.random` through `node --import` to compare.
- [perf](.claude/skills/perf/SKILL.md): check the machine first (Low Power Mode, battery, load average), which profiler answers which question, and the per-part budget.
- [ship](.claude/skills/ship/SKILL.md): checks, committing only your own hunks, the preview for Cole, and the push/merge steps.
- [testing](.claude/skills/testing/SKILL.md): sharing Cole's Mac while testing, and the gotchas of browser and seeded checks.
- [ideas](.claude/skills/ideas/SKILL.md): turn a list of Cole's rough game ideas into a chain of right-sized sessions on one batch branch, then collect their open questions (`docs/ideas/`). It was once committed only on a side branch and vanished on a branch switch: skills must live on main.
- [outside-ideas](.claude/skills/outside-ideas/SKILL.md): vet other people's ideas and bug reports (playtesters, emails, the feedback form) against the code, the map region's real ecology and the budgets, then bring Cole a decision list; records in `docs/ideas/outside/`. Nothing is built until Cole decides.
