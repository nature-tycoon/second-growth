// A basking turtle (decision 0088): how long each move lasts, in days, and the shape of the log it lies on. The
// simulation times the errand (sim/turtle-bask.js) and the pose is drawn from it (render3d/actors-bask.js,
// render3d/animals/bask-pose.js), which may not import the simulation.
export const CLIMB = 1.7, SLIP = 0.6, SLIP_CALM = 1.2; // days: up onto the log; off it in a fright; and in its own time

// The top of the sculpted log (geometry/deadwood-data.js), measured: its height over its underside at `v` across it
// (metres of the model: tiles), the same along its length to within 0.02. turtle-bask-check measures it again.
export const LOG_ACROSS = [-0.11, -0.1, -0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.11];
export const LOG_TOP = [
  [0.145, 0.186, 0.197, 0.207, 0.217, 0.225, 0.219, 0.213, 0.208, 0.200, 0.182, 0.163, 0.13], // u = -0.4
  [0.14, 0.169, 0.193, 0.203, 0.214, 0.223, 0.217, 0.211, 0.205, 0.198, 0.179, 0.160, 0.13],  // u = 0
  [0.1, 0.126, 0.182, 0.193, 0.205, 0.215, 0.210, 0.204, 0.198, 0.188, 0.167, 0.147, 0.12],   // u = 0.4
];
export const LOG_WIDE = 0.11, LOG_LONG = 0.46; // half its width and length

// Its top at (u along it, v across it), clamped to its edges.
export function logTop(u, v) {
  const s = Math.max(0, Math.min(1.9999, u / 0.4 + 1)), r = s | 0, x = Math.max(-LOG_WIDE, Math.min(LOG_WIDE, v));
  let k = 0;
  while (k < LOG_ACROSS.length - 2 && x > LOG_ACROSS[k + 1]) k++;
  const f = (x - LOG_ACROSS[k]) / (LOG_ACROSS[k + 1] - LOG_ACROSS[k]), at = row => row[k] + (row[k + 1] - row[k]) * f;
  return at(LOG_TOP[r]) + (at(LOG_TOP[r + 1]) - at(LOG_TOP[r])) * (s - r);
}
// A point's place on a log lying at `at` ({ x, z, yaw }): [along it, across it].
export function onLog(at, x, y, out = []) {
  const dx = x - at.x, dy = y - at.z, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  out[0] = dx * c - dy * s; out[1] = dx * s + dy * c;
  return out;
}
// And back: the point `u` along it and `v` across.
export function offLog(at, u, v) {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  return [at.x + u * c + v * s, at.z - u * s + v * c];
}
