// What makes one grown animal a little different from the next of its kind (decision 0092): a size and a
// coat shade of its own, for a species with `varies` on its definition: { size, coat }. Drawing only. Both
// come from the animal's id, so they last its whole life, survive a save and need nothing stored.
//   size   how far its drawn size strays either way, as a share (0.05: 95% to 105%)
//   coat   true: its coat is a little lighter or darker, and a little warmer or greyer
import { hash2 } from '../../rng.js';

export const individualScale = (def, id) => def.varies?.size && id != null ? 1 + (hash2(id, 17, 92) * 2 - 1) * def.varies.size : 1;

// The shade is two steps of -STEPS..STEPS (light, warmth) in one whole number. It rides in fours on the
// instance's aEar.x, as the head's lead does on aEar.w (turn-bend.js): an ear never turns as far as 2
// radians, and the elk's shader has one vertex attribute left of the 16 every graphics chip allows.
const STEPS = 3, SPAN = STEPS * 2 + 1;
const step = (id, salt) => Math.min(SPAN - 1, Math.floor(hash2(id, salt, 92) * SPAN)) - STEPS;
export const coatShade = (def, id) => def.varies?.coat && id != null ? step(id, 31) + SPAN * step(id, 53) : 0;
export const packEar = (back, shade) => back + 4 * shade;

// (LIGHT and WARM: the most a coat strays, as a share of its linear light)
const LIGHT = 0.26, WARM = 0.1;
// (the half: a graphics chip may round an exact division to just under a whole number)
export const SHADE_VERTEX = `
  varying vec2 coatShade;
  vec2 shadeOf(float packed) { float n = floor(packed * 0.25 + 0.5), warm = floor((n + ${STEPS}.5) / ${SPAN}.0); return vec2(n - ${SPAN}.0 * warm, warm) / ${STEPS}.0; }
`;
export const SHADE_COAT = `diffuseColor.rgb *= (1.0 + ${LIGHT} * coatShade.x) * (1.0 + ${WARM} * coatShade.y * vec3(1.0, 0.0, -1.0));`;
