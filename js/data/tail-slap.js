// How long each part of the beaver's tail slap lasts, in days: the simulation times it (sim/tail-slap.js) and the pose
// is drawn from it (render3d/animals/tail-slap-pose.js), which may not import the simulation. Decision 0083.
export const RAISE = 0.6, STRIKE = 0.11, DIVE = 0.75, UP = 0.7; // days (0.72 a second at normal speed); STRIKE: the way down, the last of RAISE
