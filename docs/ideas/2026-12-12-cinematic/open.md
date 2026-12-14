# Cinematic review · December 13

The [shortlist](plan.md) is complete. No open implementation questions. The branch is local. Publishing and testing on a second graphics chip remain separate decisions.

## Try it

Open the [local game](http://127.0.0.1:8379/) and choose Settings → Graphics → Detail → Cinematic. The Soft shadows and ground detail switch within Cinematic also controls the low sunlight and moonlight. Wetland plants and Scenic views in Watch can be switched separately. For landscapes, turn on Shuffle, use the overhead view and leave the species filter and lock off. Every fourth scheduled shot is wide.

- [Lighting](s5.md) · [Compare seven scenes](http://127.0.0.1:8379/tools/release-output/cinematic/lighting.html)
- [Watch](s22.md) · [Compare camera positions across eight maps](http://127.0.0.1:8379/tools/release-output/cinematic/tour.html)
- [Wetland plants](s6a.md) · [Compare the pond bank](http://127.0.0.1:8379/tools/release-output/cinematic/s6a.html)
- [Map and settings checks](s25.md) · [Performance and limits](s26.md)

These comparison pages use files in this worktree’s ignored release output. To restart a stopped preview here, use `python3 -m http.server 8379 --bind 127.0.0.1`. The original art backlog is parked. Revisit it only if a specific view warrants the cost.
