// Loaded only for a manual selection. Keep every effect's resources on this
// instance, and build against the current world in prepare, never on import.
export class Cinematic {
  constructor(renderer) {
    this.renderer = renderer;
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

  // After the camera, light, water and animal poses have settled. World time stops on pause.
  prepare(game, camera, wdt) {}

  // Also called before a farm swap (including both sides of Then & Now).
  resetWorld() {}

  dispose() {
    const { debug } = this.renderer.gl;
    debug.checkShaderErrors = this.check;
    debug.onShaderError = this.report;
    this.resetWorld();
  }
}
