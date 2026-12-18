import assert from 'node:assert/strict';
import { summarize } from './animal-contact.mjs';

// Planted, hovering, underground, and slipping half the forward distance.
const xy = [0, 1, 2].flatMap(t => [-t, 0, -t, 2, -t, -1, -t / 2, 0]);
xy.push(0, 5, 0, 2, 0, -1, 0, 3);
assert.deepEqual(summarize({ xy, distance: 1, length: 100 }), [
  { leg: 'FL', contacts: 2, slip: 0, low: 0, high: 5 },
  { leg: 'FR', contacts: 0, slip: null, low: 2, high: 2 },
  { leg: 'BL', contacts: 0, slip: null, low: -1, high: -1 },
  { leg: 'BR', contacts: 2, slip: 50, low: 0, high: 3 }
]);
console.log('PASS animal contact measurements');
