// Exercise the real gait clock and read the soles back from the production vertex shader.
// A level, straight track isolates the stride from turns and terrain (motion-sweep covers those).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { openBrowser } from './browser-session.mjs';
register('./three-loader.mjs', import.meta.url);
const { buildSpecies, faunaMaterial } = await import('../js/render3d/fauna.js');
const { gait } = await import('../js/render3d/actors-ground.js');
const { adultAnimalScale } = await import('../js/render3d/animal-scale.js');
const { Game } = await import('../js/game.js');

function readFeet({ source, uniforms, samples }) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), program = gl.createProgram();
  function attach(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(gl.VERTEX_SHADER, '#define attribute in\n#define varying out\nin vec3 position, normal; out vec2 foot;\n' + source);
  attach(gl.FRAGMENT_SHADER, 'out vec4 color; void main(){color=vec4(0.0);}');
  gl.transformFeedbackVaryings(program, ['foot'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for (const [key, value] of Object.entries(uniforms)) gl.uniform1f(gl.getUniformLocation(program, key), value);
  const input = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, input);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(samples.flat()), gl.STATIC_DRAW);
  for (const [name, size, offset] of [['aPart', 1, 0], ['aPivot', 3, 1], ['position', 3, 4], ['aAnim', 4, 7]]) {
    const i = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 44, offset * 4);
  }
  const dst = gl.createBuffer(), result = new Float32Array(samples.length * 2);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, dst);
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, result.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArrays(gl.POINTS, 0, samples.length);
  gl.endTransformFeedback();
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
  return Array.from(result);
}

const browser = await openBrowser({ label: 'ground-stride' });
try {
  for (const [map, key, run, fps] of [['serengeti', 'lion', .6, 30], ['pnw', 'elk', 1, 60], ['serengeti', 'zebra', 2, 60]]) {
    const game = new Game();
    game.newGame(1987, 'free', 'standard', map);
    game.speed = 1;
    const def = game.catalog.animal[key], { geo, motion: mo } = buildSpecies(def);
    const mat = faunaMaterial(mo), shader = { uniforms: {}, fragmentShader: '', vertexShader:
      'void main(){\n#include <beginnormal_vertex>\n#include <begin_vertex>\nfoot=transformed.xy; gl_Position=vec4(transformed,1.0);}' };
    mat.onBeforeCompile(shader);
    const uniforms = Object.fromEntries(Object.entries(shader.uniforms).filter(([, u]) => typeof u.value === 'number').map(([k, u]) => [k, u.value]));
    const { aPart, aPivot, position } = geo.attributes;
    const feet = [1, 2, 3, 4].map(part => {
      let j = -1;
      for (let i = 0; i < position.count; i++) if (aPart.getX(i) === part && (j < 0 || position.getY(i) < position.getY(j))) j = i;
      return [part, aPivot.getX(j), aPivot.getY(j), aPivot.getZ(j), position.getX(j), position.getY(j), position.getZ(j)];
    });
    const sc = adultAnimalScale(def.sprite), dt = .45 / fps, dx = def.speed * run * dt;
    const drop = run < 1 ? def.sprite.leg * .3 : 0;
    const a = { run, phase: 0, x: 0, y: 0 }, st = { gait: 0, fly: 0, legClock: 0, legPhase: 0 };
    const samples = [];
    for (let frame = 0; frame < fps * 5; frame++) {
      a.phase += dt * 6 * run * (def.sprite.beat ?? 1); a.x += dx;
      gait({ a, st, game, def, mo, sc, dx, dz: 0, moving: true, k: 6 / fps });
      if (frame >= fps * 2) for (const foot of feet) samples.push([...foot, st.legPhase, st.gait, drop ? -2 - drop : 0, 0]);
    }
    const xy = await browser.evaluate('(' + readFeet + ')(' + JSON.stringify({ source: shader.vertexShader, uniforms, samples }) + ')');
    const planted = [0, 0, 0, 0], lifts = [0, 0, 0, 0];
    let slip = 0, sunk = 0, contacts = 0;
    for (let i = 0; i < samples.length; i++) {
      const leg = i % 4, base = feet[leg][5] + drop, h = (xy[2*i+1] - base) / mo.len;
      sunk = Math.max(sunk, -h);
      if (h > .02) lifts[leg]++;
      if (i < 4 || h > .001 || xy[2*i-7] - base > .001 * mo.len) continue;
      planted[leg]++; contacts++;
      slip += Math.abs(dx + (xy[2*i] - xy[2*i-8]) * sc) / dx;
    }
    console.log(key, { planted, lifts, slip: slip / contacts, sunk });
    assert.ok(planted.every(n => n > fps * .8) && lifts.every(n => n > fps * .4), 'each foot plants and lifts');
    assert.ok(sunk < .005 && slip / contacts < .04, 'level stance with less than 4% mean slip');
    geo.dispose(); mat.dispose();
  }
} finally { await browser.close(); }
