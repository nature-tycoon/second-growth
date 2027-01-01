// Eye level, for watch mode (ui/watch.js): a perspective camera that rides low behind a followed
// animal, a little above its head, looking the way it is going. It isn't inside the head: a true
// head camera dips into the grass whenever the animal grazes, swings with every glance, and never
// shows the animal itself. The game's own view stays orthographic; this camera only draws.
//
// Fog (see Renderer) hides the edge of the map a few dozen tiles out, and the far plane stops
// there too, so plants and the ground past it are culled rather than drawn into the haze.
//
// While it follows, a drag or Q / E swings it round the animal (orbit): the angle is kept relative
// to the way the animal faces, so a side-on view becomes side-on again after a sustained turn. A new animal starts
// behind again, or, when another animal stands in the way there, at the nearest clear angle round it
// (clearStart: worked out once, as the view starts, never while it follows).
//
// It can also walk about on its own (WASD at eye level, see walk()): from wherever it was, at about
// a person's eye height until the player climbs. Once aloft it holds altitude over dips.

import * as THREE from 'three';

export const EYE_FAR = 34;      // scene units (tiles) the eye sees before the haze closes in
export const EYE_FOG_NEAR = 15;
export const WATER_FAR = 14;    // under the sea the water closes in much sooner (see Renderer.updateEye)
const LOWEST = 0.3; // the eye stays this far above the ground: a tortoise's own eye height is down among the grass blades
const WALK_UP = 0.6;    // walking: the eye's height above the ground
const FLIGHT_HEIGHT = 12; // keep the ground inside the clear part of the eye fog
const WALK = 3, RUN = 9; // walking and running (Shift) speeds, tiles a second
const SETTLE = 0.55; // seconds on one course before the eye starts to follow a turn
const COURSE = Math.cos(Math.PI / 15); // tolerate 12 degrees of body sway
const FOLLOW_TURN = 0.45; // radians a second, automatic orbit only
const START_STEP = Math.PI / 12; // a blocked start tries angles this far apart, either way round
const START_ROOM = 0.14; // the room a start keeps round the lens, as a share of the distance to the animal (it narrows to nothing there)
const TURN = 1.7;        // radians a second with Q / E

export class EyeCamera {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.03, EYE_FAR);
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.track = new THREE.Vector3(); // subject position with the same lag as the eye
    this.goal = new THREE.Vector3(); this.aim = new THREE.Vector3();
    this.right = new THREE.Vector3(1, 0, 0);
    this.forward = new THREE.Vector3(1, 0, 0); // the way the eye looks, level (the sky and the shadow box use it)
    this.heading = new THREE.Vector3(1, 0, 0); // the followed animal's heading, smoothed
    this.agentId = null;
  }

  // pose: the animal's drawn pose (Actors.pose). groundAt(x, z): the terrain's height there.
  // seaY: the sea surface on an underwater map. The eye stays on the animal's side of it, so a
  // manta near the top or a booby on the water isn't seen half through air, half through water.
  // orbit: { yaw, pitch } radians to swing round the animal since last frame (a drag, or Q / E).
  // bodiesNear(x, z, r): the other animals drawn within r of there (Actors.bodiesNear), asked only as a
  // view starts.
  // Returns false when there's nothing to look at (the animal is gone or not drawn).
  update(pose, id, aspect, dt, groundAt, seaY = null, orbit = null, bodiesNear = null) {
    if (!pose?.visible) return false;
    const fresh = this.agentId !== id;
    this.agentId = id;
    if (fresh) { this.orbit = 0; this.rise = 0; }
    if (orbit) {
      this.orbit = (this.orbit + orbit.yaw) % (Math.PI * 2);
      // (dragging down lifts the eye to look down on it; up, down to its level and no lower)
      this.rise = Math.max(-0.15, Math.min(1.1, this.rise - orbit.pitch));
    }
    const c = pose.center;
    this.size = Math.max(pose.h || 0, pose.foot || 0, 0.12);
    // Hold the view through short turns. Measure against the start of the course,
    // so even a smooth circle resets the timer and sway across ±π doesn't.
    if (fresh || Math.cos(pose.yaw - this.course) < COURSE) {
      this.course = pose.yaw;
      this.steady = 0;
    } else this.steady += dt;
    if (fresh) this.heading.set(Math.cos(pose.yaw), 0, -Math.sin(pose.yaw));
    else if (this.steady >= SETTLE) {
      // A capped angular step also handles exact U-turns, where interpolating
      // opposite unit vectors would leave the camera facing the wrong way.
      const current = Math.atan2(this.heading.z, this.heading.x);
      const delta = -this.course - current;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 1.6));
      const limit = FOLLOW_TURN * dt;
      const next = current + Math.max(-limit, Math.min(limit, turn));
      this.heading.set(Math.cos(next), 0, Math.sin(next));
    }
    // swung round by the orbit: the direction the eye looks along, through the animal
    const facing = Math.atan2(this.heading.z, this.heading.x);
    if (fresh && bodiesNear) this.orbit += this.clearStart(pose, facing + this.orbit, groundAt, seaY, bodiesNear);
    const back = this.place(pose, facing + this.orbit, groundAt, seaY);
    if (fresh) { this.pos.copy(this.goal); this.look.copy(this.aim); this.track.copy(c); }
    else {
      const ease = 1 - Math.exp(-dt * 3);
      this.pos.lerp(this.goal, ease);
      this.look.lerp(this.aim, 1 - Math.exp(-dt * 4));
      // A quick animal can run back through a slowly turning camera. Carry
      // the whole shot with it once horizontal lag reaches a fifth of the
      // framing distance. Limit catch-up for a discontinuity in the pose.
      this.track.lerp(c, ease);
      const dx = c.x - this.track.x, dz = c.z - this.track.z, lag = Math.hypot(dx, dz);
      if (lag > back * 0.2) {
        const catchUp = Math.min(lag - back * 0.2, RUN * dt) / lag;
        this.track.x += dx * catchUp; this.track.z += dz * catchUp;
        this.pos.x += dx * catchUp; this.pos.z += dz * catchUp;
        this.look.x += dx * catchUp; this.look.z += dz * catchUp;
      }
      const g = groundAt(this.pos.x, this.pos.z);
      this.pos.y = this.side(Math.max(this.pos.y, g + LOWEST), g, seaY);
    }
    this.apply(aspect);
    return true;
  }

  // Where the eye wants to be (goal) and look (aim) to see the animal along heading h, and how far
  // back that is.
  place(pose, h, groundAt, seaY) {
    const f = this.forward.set(Math.cos(h), 0, Math.sin(h));
    const c = pose.center, size = this.size, flying = (pose.fly || 0) > 0.5;
    // big animals get more room: past a deer's height (0.6 tiles) the eye steps back three times as
    // far again as the animal is taller, so an elephant or a giraffe is seen whole, in its
    // surroundings, rather than filling the view; and never nearer than 2.6 times the animal's
    // height, so an ostrich's head and neck stay in the frame
    const tall = pose.tall || size;
    const reach = Math.max(0.55 + size * (flying ? 3.2 : 2.4) + 3 * Math.max(0, tall - 0.6), tall * 2.6), back = reach * Math.cos(this.rise);
    const up = Math.max(size * (flying ? 1.4 : 0.9), tall * 0.6) + 0.06 + reach * Math.sin(this.rise);
    this.goal.set(c.x - f.x * back, c.y + up, c.z - f.z * back);
    // never under the ground (behind an animal on a slope, or a fish's tail-end over a reef), and
    // never right down in the grass
    this.under = seaY != null && c.y < seaY;
    const g0 = groundAt(this.goal.x, this.goal.z);
    this.goal.y = this.side(Math.max(this.goal.y, g0 + LOWEST), g0, seaY);
    this.aim.set(c.x + f.x * size * 4, c.y + size * 0.25, c.z + f.z * size * 4);
    return back;
  }

  // (under the water, just below the surface but still clear of the seabed in the shallows)
  side(y, ground, seaY) {
    return !this.under ? (seaY != null ? Math.max(y, seaY + 0.15) : y) : Math.max(ground + 0.05, Math.min(y, seaY - 0.1));
  }

  // A view starting behind an animal in a herd could open inside its neighbour, or with antlers across
  // the lens. How far round from h to start instead: 0 if that view is clear, else the nearest clear
  // angle, else the least blocked.
  clearStart(pose, h, groundAt, seaY, bodiesNear) {
    const reach = this.place(pose, h, groundAt, seaY), bodies = bodiesNear(pose.center.x, pose.center.z, reach * (1 + START_ROOM));
    if (!bodies.length) return 0;
    let best = 0, least = Infinity;
    for (let k = 0; k < 24; k++) {
      const turn = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * START_STEP;
      this.place(pose, h + turn, groundAt, seaY);
      const b = blocked(this.goal, pose.center, this.size, bodies);
      if (b < least) { least = b; best = turn; }
      if (!b) break;
    }
    return best;
  }

  // Walking about on foot, from wherever the eye is now. move: { fwd, side, turn, lift } each -1..1 and
  // run, from the keys; look: { yaw, pitch } radians dragged since last frame. bounds(x, z) keeps
  // it on the map.
  walk(move, look, aspect, dt, groundAt, seaY, bounds) {
    if (this.agentId !== 'walk') {
      // set off the way the view was already looking, so nothing jumps
      this.agentId = 'walk';
      this.flying = false;
      this.yaw = Math.atan2(this.forward.z, this.forward.x);
      const dx = this.look.x - this.pos.x, dz = this.look.z - this.pos.z;
      this.pitch = Math.max(-0.5, Math.min(0.3, Math.atan2(this.look.y - this.pos.y, Math.hypot(dx, dz))));
      this.size = 0.3;
    }
    this.yaw += (move.turn * TURN * dt) + look.yaw;

    const f = this.forward.set(Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const sp = (move.run ? RUN : WALK) * dt;
    // (right of the way it faces is (-f.z, f.x))
    const p = bounds(this.pos.x + (f.x * move.fwd - f.z * move.side) * sp, this.pos.z + (f.z * move.fwd + f.x * move.side) * sp);
    this.pos.x = p.x; this.pos.z = p.z;
    // the eye rides over the ground's bumps rather than jolting with every one; on the reef it stays
    // on the side of the surface it was on, swimming just above the seabed
    const g = groundAt(this.pos.x, this.pos.z);
    const under = this.under = seaY != null && this.pos.y < seaY;
    const y = under ? Math.max(g + 0.15, Math.min(g + WALK_UP, seaY - 0.1)) : Math.max(g + WALK_UP, seaY != null ? seaY + WALK_UP : -Infinity);
    // Integrate height directly so releasing lift stops the climb immediately. Descending
    // to walking height restores terrain following. Swimming stays below the surface.
    const lift = move.lift || 0;
    if (lift || this.flying) {
      const top = under ? Math.max(y, seaY - 0.1) : y + FLIGHT_HEIGHT;
      const before = Math.max(y, this.pos.y);
      if (!this.flying) this.launchPitch = this.pitch;
      this.pos.y = Math.max(y, Math.min(top, before + lift * sp));
      this.flying = this.pos.y > y;
      // Tilt down on takeoff and unwind on landing. A vertical drag takes over until touchdown.
      if (look.pitch) this.launchPitch = null;
      if (!under && this.launchPitch != null && lift)
        this.pitch = Math.min(this.launchPitch, Math.max(-0.85, this.launchPitch - (this.pos.y - y) * 0.08));
    } else {
      this.pos.y += (y - this.pos.y) * (1 - Math.exp(-dt * 6));
    }
    this.pitch = Math.max(-1.55, Math.min(1.1, this.pitch + look.pitch));
    this.pos.y = Math.max(this.pos.y, g + LOWEST * 0.6);
    const cp = Math.cos(this.pitch);
    this.look.set(this.pos.x + f.x * cp, this.pos.y + Math.sin(this.pitch), this.pos.z + f.z * cp);
    this.apply(aspect);
  }

  apply(aspect) {
    const cam = this.camera, far = this.under ? WATER_FAR : EYE_FAR;
    if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); } // (and what's past the murk is culled)
    // (a phone held upright keeps about the landscape view's width: a taller, wider-angle view)
    if (cam.aspect !== aspect) { cam.aspect = aspect; cam.fov = aspect < 1 ? 50 + 25 * Math.min(1, (1 - aspect) / 0.5) : 50; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
    cam.updateMatrixWorld();
    this.right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  }

  reset() { this.agentId = null; }
}

// How much bodies get in the way of the view from eye to an animal's middle (0: clear). Each is the
// box round an animal as drawn, antlers and all: { x, y, z } its feet, yaw, and x0..x1 along it,
// y0..y1 up and half its width. The line stops short of the animal itself, so one standing against its
// far side doesn't count, and nearer the lens a body hides more.
function blocked(eye, at, size, bodies) {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, far = Math.hypot(dx, dy, dz);
  const end = Math.max(0.3, 1 - size * 0.5 / far), n = Math.min(80, Math.ceil(far * end / 0.06));
  let sum = 0;
  for (const b of bodies) {
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    for (let k = 0; k <= n; k++) {
      const t = end * k / n, x = eye.x + dx * t - b.x, y = eye.y + dy * t - b.y, z = eye.z + dz * t - b.z;
      const along = x * c - z * s, across = Math.abs(x * s + z * c);
      const ox = Math.max(b.x0 - along, along - b.x1), oy = Math.max(b.y0 - y, y - b.y1), oz = across - b.half;
      const gap = Math.hypot(Math.max(0, ox), Math.max(0, oy), Math.max(0, oz)) + Math.min(0, Math.max(ox, oy, oz)); // (below 0 inside it)
      const room = START_ROOM * far * (1 - t / end);
      if (gap < room) sum += (room - gap) / (0.2 + t) / n;
    }
  }
  return sum;
}
