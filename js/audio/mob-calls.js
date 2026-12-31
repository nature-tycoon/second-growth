// The racket of crows or jays mobbing a hawk or owl (sim/mobbing.js, decision 0089): short pieces of each species' own
// field recording, close together and overlapping a little, for as long as the mob goes on. Called every frame by the
// interface, in real time, so game speed can't cram the calls together.
import { MAP_RECORDINGS } from './recordings.js';

const RANGE = 40, GAP = [0.25, 0.9], PIECE = [0.7, 1.6], AT_ONCE = 2; // tiles they carry; seconds between calls, and of each; calls at a time
const IDS = { crow: 'american-crow' }; // (kept out of the map's own soundscape; the jay's is in it)
const rand = ([lo, hi]) => lo + Math.random() * (hi - lo);
let due = 0, ends = [];

export function mobCalls(game, renderer, music) {
  const wl = game.wildlife, ctx = music.ctx;
  if (!wl.mobs?.size || !ctx || ctx.state !== 'running' || music.natureOn === false || music.muted || !(game.speed > 0)) return;
  const now = ctx.currentTime;
  if (now < due) return;
  ends = ends.filter(t => t > now);
  if (ends.length >= AT_ONCE) return;
  const cx = renderer.target.x, cy = renderer.target.z, near = [];
  for (const m of wl.mobs.values()) for (const a of m.crew || []) if (a.mob && Math.hypot(a.x - cx, a.y - cy) < RANGE) near.push(a);
  if (!near.length) return;
  const a = near[Math.floor(Math.random() * near.length)], key = game.catalog.animals[a.sp].key, id = IDS[key] || MAP_RECORDINGS[music.land?.map]?.birds[key];
  const right = renderer.right(), half = Math.max(8, renderer.vw / 2 / renderer.ppu), dx = a.x - cx, dy = a.y - cy;
  const played = id ? music.playField(id, { far: Math.min(0.85, 0.15 + Math.hypot(dx, dy) / RANGE), pan: Math.max(-0.85, Math.min(0.85, (dx * right.x + dy * right.z) / half)), length: rand(PIECE), anywhere: true }) : 0;
  due = now + rand(GAP);
  if (played) ends.push(now + played);
}
