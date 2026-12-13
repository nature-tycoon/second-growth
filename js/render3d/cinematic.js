// Loaded only for a manual selection. Keep every effect's resources on this
// instance, and build against the current world in prepare, never on import.
import { clamp, isWater } from '../config.js';
import { sky } from './atmosphere.js';
import { GroundContacts } from './cinematic-contact.js';

export class Cinematic {
  constructor(renderer) {
    this.renderer = renderer;
    this.baseRadius = renderer.sun.shadow.radius;
    // Three checks links only on first use. Surface an error even on a release build,
    // but defer disposal until the draw (including the tracking lens) has unwound.
    const { debug } = renderer.gl;
    this.check = debug.checkShaderErrors;
    this.report = debug.onShaderError;
    debug.checkShaderErrors = true;
    debug.onShaderError = (gl, program, vs, fs) => {
      this.shaderError = new Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].join('\n'));
      try { this.report?.(gl, program, vs, fs); } catch (error) { this.shaderError = error; }
    };
  }

  configure(s, full) {
    const groups = {
      plants: full && s.cinematicPlants !== false,
      water: full && s.cinematicWater !== false,
      atmosphere: full && s.cinematicAtmosphere !== false,
      camera: s.cinematicCamera !== false,
    };
    if (full === this.full && Object.keys(groups).every(key => groups[key] === this.groups[key])) return false;
    if (this.groups) this.resetWorld();
    this.full = full;
    this.groups = groups;
    return true;
  }

  // Once per candidate, sample a 16-tile square. Prefer a bank or clearing
  // over solid canopy, especially if there's room to see into the centre.
  landscapeScore(w, x, y) {
    let woods = 0, water = 0, count = 0;
    for (let v = y - 8; v <= y + 8; v += 4) for (let u = x - 8; u <= x + 8; u += 4) {
      if (u < 0 || v < 0 || u >= w.w || v >= w.h) continue;
      const i = v * w.w + u;
      if (isWater(w.terrain[i])) water++;
      if (w.tree[i] || w.shrub[i]) woods++;
      count++;
    }
    const edge = Math.min(woods, count - woods);
    const bank = Math.min(water, count - water, 5);
    return edge + bank * 2 + (woods && !w.tree[y * w.w + x] ? 2 : 0);
  }

  // Adjust only this frame's fresh targets, before the usual weather easing.
  // More sky reaches downward-facing surfaces while the seasonal ground tint remains.
  balanceLight(target, balance, elevation, night, gloom) {
    const strength = gloom < 1 ? .25 : 1;
    const gold = clamp((48 - elevation) / 30, 0, 1) * clamp((elevation - 7) / 5, 0, 1) * strength;
    const moon = night * strength;
    target.ground.lerp(target.sky, .26 * strength - .16 * moon);
    target.sun.r *= 1 + .14 * gold - .12 * moon;
    target.sun.g *= 1 - .09 * gold;
    target.sun.b *= 1 - .27 * gold + .14 * moon;
    balance.key *= 1 + .06 * strength + .18 * gold + .32 * moon;
    balance.fill *= 1 + .12 * strength - .05 * gold - .26 * moon;
    balance.haze += .035 * gold + .12 * moon;
  }

  // After the camera, light, water and animal poses have settled. World time stops on pause.
  prepare(game, camera, wdt) {
    this.softenShadows();
    const r = this.renderer;
    if (this.groups.atmosphere && !game.catalog.definition.look.underwater) {
      const fade = r.eyeOn ? 1 : clamp((r.zoom - 1) / .8, 0, 1);
      if (fade) {
        this.contacts ||= new GroundContacts(r);
        this.contacts.update(r.eyeOn ? camera.position : r.target, fade);
      } else if (this.contacts) this.contacts.mesh.visible = false;
    }
  }

  softenShadows() {
    const { sun, tod, cloudsOn } = this.renderer;
    const { shadow } = sun;
    let radius = this.baseRadius;
    if (sun.castShadow && this.groups.atmosphere) {
      // The eye camera covers 26 tiles. Fade the extra softness to zero by twice
      // that width, where each shadow texel already covers more ground.
      const span = shadow.camera.right - shadow.camera.left;
      const near = clamp(2 - span / 26, 0, 1);
      const low = clamp((52 - tod.el) / 40, 0, 1);
      const cover = cloudsOn ? sky.uCloudCover.value : 0;
      // Five rotating PCF samples. A larger disk breaks into speckles on a pan.
      radius += near * Math.min(0.75, 0.35 + 0.2 * low + 0.3 * cover);
    }
    shadow.radius = radius;
  }

  // Also called before a farm swap (including both sides of Then & Now).
  resetWorld() {
    this.renderer.sun.shadow.radius = this.baseRadius;
    this.contacts?.dispose();
    this.contacts = null;
  }

  dispose() {
    const { debug } = this.renderer.gl;
    debug.checkShaderErrors = this.check;
    debug.onShaderError = this.report;
    this.resetWorld();
  }
}
