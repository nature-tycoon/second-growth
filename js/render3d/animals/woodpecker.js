// Pileated woodpecker, a male: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/woodpecker-studio.
import levels from './woodpecker-data.js';

const K = 0.028, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [923.4, 593.5, 44.7];
export const woodpecker = {
  key: 'woodpecker', levels,
  rig: {
    tilt: 32 * Math.PI / 180, pivot: at(665, 300), hip: at(665, 165), neck: at(846, 470), mouth: [...at(1097, 577), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(719, 14), tip: 0.74, legTuck: 0.38, legLift: 62 * K, wingSpan: 836 * K, flap: 2,
    thighFlat: { from: at(585, 0)[0], to: at(765, 0)[0], x: at(615, 0)[0], y: 165 * K, along: 0.0028 / K, across: 0.0066 / K },
    crest: { root: at(905, 600), from: 606 * K, to: 660 * K, back: 0.3 },
    // On a trunk: 16 degrees off the bark, tail tip and feet on it, the bill reaching it at the strike
    cling: { pitch: 74 * Math.PI / 180, bark: -200 * K, foot: [100 * K, 88 * K], stagger: 14 * K, shank: [...at(649, 126), 65 * K], ankleZ: 75 * K,
      knee: [30 * K, 113 * K, 14 * K], tail: 0.14, tailLength: 340 * K, look: 0.62, strike: 1.0, clear: 560 * K, brace: 540 * K },
  },
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 peckerWing(vec3 base) {
  ${feathers('#40414a', '#484954')}
  return base;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return mix(peckerWing(base), base, 0.5 * step(0.0, birdF.z));
  return base;
}`,
};
