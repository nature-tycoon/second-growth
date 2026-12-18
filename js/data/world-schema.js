import { TRAIL_RESOLUTION } from './animal-trails.js';
// Tile-array names and storage types shared by save encoding and contract checks.
// Plant IDs are one-based (zero means empty); animal indices are zero-based.
// The height field covers vertices plus the decorative border, not just farm tiles.
export const WORLD_ARRAY_TYPES = Object.freeze({
  terrain: Uint8Array, baseMoist: Float32Array, moist: Float32Array, soil: Float32Array,
  ground: Uint8Array, groundG: Float32Array, shrub: Uint8Array, shrubG: Float32Array,
  tree: Uint8Array, treeG: Float32Array, treeAge: Float32Array,
  feature: Uint8Array, featureAge: Float32Array, struct: Int16Array, variant: Uint8Array,
  vh: Float32Array, flood: Uint8Array, fire: Uint8Array, scorch: Float32Array,
  rx: Uint8Array, marks: Uint8Array,
});
export const WORLD_ARRAYS = Object.freeze(Object.keys(WORLD_ARRAY_TYPES));
export const EXTRA_ARRAYS = Object.freeze({
  bleach: Float32Array, seedbank: Uint16Array, trod: Float32Array, trailE: Float32Array, trailS: Float32Array, trailDensity: Float32Array, bloomLast: Int32Array,
  mulchDays: Uint16Array, browseDamage: Float32Array, grazed: Float32Array, grazedHeld: Float32Array, // (sim/grazing.js; older saves start it from the next day's grazing)
  understory: Uint8Array, understoryG: Float32Array, // (0028 §3; saves from before it load with none waiting)
  rot: Uint8Array, // (0028 §4: root rot in the soil; saves from before it load with none)
  deadwoodId: Uint8Array, // (0028 §5: what each snag and log was; older saves' deadwood rots as a typical hardwood)
  meadow: Uint8Array, wallow: Uint8Array, wallowWet: Uint8Array, // (0034: beaver meadows and wallows; older saves have none)
  hayDay: Int32Array, // (sim/hay.js: the day of each tile's last hay cut, +1; older saves have none)
  guard: Uint8Array, // (wire tree guards, sim/tree-guard.js; older saves have none)
  stripped: Uint8Array, // (grey squirrels' bark stripping, sim/bark-stripping.js; older saves have none)
  lean: Uint8Array, fall: Uint8Array, // (leaning trees, snapped stubs: sim/tree-lean.js; older saves get growth leans on load, no storm ones)
});

export const extraArrayLimit = (key, tiles) => key === 'trailDensity' ? tiles * TRAIL_RESOLUTION ** 2 : tiles;
