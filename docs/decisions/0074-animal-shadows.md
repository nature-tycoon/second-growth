# 0074 Animal shadows shaped like the animal

## Rules

- Animals never cast into the sun's shadow map: it is reused between frames, and a moving caster would redraw it every frame (`scene.js`). Their shadows are flat quads and discs on the ground.
- Walkers, birds and reef animals get their own silhouette from above (`js/render3d/animal-shadows.js`), chosen in `finishAnimal` (`actors-common.js`). All of them are one draw call.
- Snakes (`motion.slither`) and primates (`motion.primate`) keep the round disc: no single silhouette fits a body that bends along its length or reaches every way. So do remains, and any animal whose silhouette isn't built yet.
- A walker's shadow lies at its drawn spot (`ax`, `az`), tilted with the ground along the body (`st.slope`) and across it (`st.cross`, both from `slopePose`). Without the cross tilt a hillside cuts the shadow off in a straight line.
- Sculpted frogs shift and turn the whole body inside the shader. Keep the silhouette and fallback disc in step with `frogMove` on the ground, excluding the vertical leap.
- Never pass a walker's fly slot to `silhouettes.add`: it holds lying, crouching and leaping, not open wings.
- The atlas holds 128 silhouettes, two for a model with wings. One map needs up to about 51. One is built per frame, about 1–5 ms each; past the limit an animal falls back to the disc.
- The silhouette is the standing pose. The legs don't move in it.
- A new dark decal on the ground needs `withMistFade` (0065).
- Check: `node tools/walker-shadow-check.mjs`, then `motion-sweep-check` and `perf-guard-check`.

## History

2026-12-26. Cole asked whether the new animal models had shadows, then for walking animals to have the body-shaped ones birds and reef animals already had. Before this every walker had a round disc 0.645 of its body length across, mostly hidden under the body.

Pictures on the PNW farm (cougar, bear, elk, deer, coyote, bobcat, raccoon, on the flat, lying down and on a bank) showed the first version, tilted only nose to tail, cut off along a bank. The cross tilt fixed it: every sampled point of the quads then sat at least 0.012 above the drawn ground.
