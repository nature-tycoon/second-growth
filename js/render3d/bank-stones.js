// Where a bank tile's stones lie (riverbanks.js draws them; an otter sliding down the bank goes clear of them, 0087).
// Plain numbers only: the simulation reads it too.
import { hash2, valueNoise } from '../rng.js';

export const STONE_TRIES = 10;
export const stonePatch = (x, z) => valueNoise(x + 47, z + 113, 3.8, 371);
export const stoneSpot = (x, z, k) => [x + .04 + hash2(x, z, 372 + k * 2) * .92, z + .04 + hash2(x, z, 373 + k * 2) * .92];
// Gravel collects in patches, with a few larger stones defining the bank (fewer stones, big enough to read at the usual
// zoom). rise: the ground there over the water. The stone's size, or 0.
export function stoneSize(x, z, k, patch, rise) {
  return rise >= -.055 && rise < .12 && hash2(x, z, 401 + k) < .03 + patch * .14 ? .05 + hash2(x, z, 441 + k) * .06 : 0;
}
// A stone standing in a creek, clear of the water by a little, for the current to break on (water-life.js)
export const midStone = (x, z) => hash2(x, z, 511) < .34 ? [x + .25 + hash2(x, z, 512) * .5, z + .25 + hash2(x, z, 513) * .5] : null;
export function midStoneSize(x, z, deep) {
  const size = (deep + .012 + hash2(x, z, 514) * .035) / .75; // (its top is .75 of its size over the bed)
  return deep > .055 && size < .21 ? size : 0;
}
