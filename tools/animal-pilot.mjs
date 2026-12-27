// nice -n 15 node tools/animal-pilot.mjs pnw:cougar tag [original approved]
// Immutable local captures. See docs/animal-pilot.md.
import { summarize } from './animal-contact.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { openBrowser } from './browser-session.mjs';

const [id, tag, ...refs] = process.argv.slice(2);
if (!/^\w+:\w+$/.test(id ?? '') || ![0, 2].includes(refs.length) ||
    ![tag, ...refs].every(t => t && /^[\w-]+$/.test(t)))
  throw Error('Use map:key tag [original approved]');
const dir = 'tools/release-output/animals/' + id.replace(':', '-');
await mkdir(dir, { recursive: true });
const prior = await Promise.all(refs.map(async t => JSON.parse(await readFile(`${dir}/${t}.json`))));
const revision = execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], { encoding: 'utf8' }).trim();

// Run inside the review page. Transform feedback reads model coordinates before
// projection. One persistent marker per sole avoids switching vertices mid-step.
async function track(map, key, close) {
  const { buildSpecies, faunaMaterial } = await import('/js/render3d/fauna.js');
  const { createAnimals } = await import('/js/data/animals.js');
  const { adultAnimalScale } = await import('/js/render3d/animal-scale.js');
  const { gait } = await import('/js/render3d/actors-ground.js');
  const { travelSpeed } = await import('/js/sim/climb-pace.js');
  const def = createAnimals((await import('/js/data/animals-' + map + '.js')).default, map).animals.find(d => d.key === key);
  const { geo, motion } = buildSpecies(def, { close });
  const mo = close ? buildSpecies(def).motion : motion;
  const shader = { uniforms: {}, fragmentShader: '', vertexShader: `void main(){
#include <beginnormal_vertex>
#include <begin_vertex>
marker = transformed.xy;
gl_Position = vec4(transformed, 1.);
}` };
  faunaMaterial(motion).onBeforeCompile(shader);
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, '#define varying out\n#define attribute in\n#define texture2D texture\nin vec3 position,normal; in vec2 uv; out vec2 marker;\n' + shader.vertexShader],
    [gl.FRAGMENT_SHADER, 'out vec4 frag;void main(){frag=vec4(1.);}']
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.transformFeedbackVaryings(program, ['marker'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for (const [name, { value }] of Object.entries(shader.uniforms)) {
    const loc = gl.getUniformLocation(program, name);
    if (loc === null) continue;
    if (typeof value === 'number') gl.uniform1f(loc, value);
    else if (value?.isDataTexture) {
      const { width, height, data } = value.image;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const half = data instanceof Uint16Array; // (the cougar's bones)
      gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA32F, width, height, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.FLOAT, data);
      gl.uniform1i(loc, 0);
    }
    else if (value?.isVector4) gl.uniform4fv(loc, value.toArray());
  }
  const { position, aPart } = geo.attributes;
  const feet = [1, 2, 3, 4].map(part => {
    let lowest;
    for (let i = 0; i < position.count; i++)
      if (aPart.getX(i) === part && (lowest == null || position.getY(i) < position.getY(lowest))) lowest = i;
    if (lowest == null) throw Error('Missing leg ' + part);
    return lowest;
  });
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const slot = gl.getAttribLocation(program, name);
    if (slot < 0) continue;
    const data = feet.flatMap(i => Array.from(attr.array.slice(i * attr.itemSize, (i + 1) * attr.itemSize)));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, attr.itemSize, gl.FLOAT, false, 0, 0);
  }
  const frames = 240, dt = .45 / 60, sc = adultAnimalScale(def.sprite), dx = travelSpeed(def) * dt;
  const a = { run: 1, phase: 0, x: 0, y: 0 }, st = { gait: 1, fly: 0, legClock: 0, legPhase: 0 };
  const c = { a, st, game: { speed: 1 }, def, mo, sc, dx, dz: 0, moving: true, k: .1 };
  const slot = gl.getAttribLocation(program, 'aAnim'), xy = new Float32Array(frames * 8);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, xy.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  for (let f = 0; f < frames; f++) {
    a.x += dx;
    a.phase += dt * 6 * (def.sprite.beat ?? 1);
    gait(c);
    gl.vertexAttrib4f(slot, st.legPhase, st.gait, 0, 0);
    gl.drawArrays(gl.POINTS, 0, 4);
  }
  gl.endTransformFeedback();
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, xy);
  if (gl.getError() || !c.walker || !xy.every(Number.isFinite) || !(dx > 0 && mo.len > 0)) throw Error('Invalid walking samples');
  return { xy: [...xy], distance: dx / sc, length: mo.len };
}

for (const r of prior) {
  if (r.id !== id || !refs.includes(r.tag) || !/^[\w.-]+$/.test(r.revision) ||
      !['close', 'detail'].every(m => r.models[m].images.length === 11 &&
        r.models[m].images.every(src => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src)) &&
        r.models[m].feet.every(f => /^[FB][LR]$/.test(f.leg) && [f.contacts, f.low, f.high, f.slip ?? 0].every(Number.isFinite)))) throw Error('Wrong reference capture');
}
const run = { id, tag, revision, models: {} };
let preview;
const browser = await openBrowser({ label: 'animal-pilot', software: false, width: 800, height: 600 });
try {
  for (const model of ['close', 'detail']) {
    const images = [];
    for (let i = -3; i < 8; i++) {
      const view = ['side', 'quarter', 'rear'][i + 3] ?? 'side';
      const pose = i < 0 ? 'rest' : 'walk&phase=' + i * Math.PI / 4;
      await browser.navigate(`/tools/animal-closeup-review.html?species=${id}&model=${model}&framing=fit&view=${view}&pose=${pose}`);
      await browser.waitFor('document.body.dataset.ready === "1"', 'No review frame');
      images.push(await browser.evaluate("document.querySelector('article canvas').toDataURL('image/jpeg',.88)"));
      if (i === -3) {
        const args = [...id.split(':'), model === 'close'].map(v => JSON.stringify(v));
        const feet = summarize(await browser.evaluate('(' + track + ')(' + args.join(',') + ')'));
        run.models[model] = { feet, images };
        console.log(model, feet);
      }
    }
    if (new Set(images.slice(3)).size !== 8) throw Error('Duplicate walk frames');
  }
  browser.assertHealthy?.();
  preview = await browser.evaluate(`(async images => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#15231f';
    ctx.fillRect(0, 0, 960, 600);
    ctx.fillStyle = '#edf2df';
    ctx.font = '16px system-ui';
    ctx.fillText('${id}   /   ${tag}     •     Close-up     /     Level walk', 12, 24);
    for (const [i, src] of images.entries()) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const w = i < 3 ? 320 : 240, x = i < 3 ? i * w : (i - 3) % 4 * w;
      const y = i < 3 ? 36 : i < 7 ? 278 : 460;
      ctx.drawImage(img, x, y, w - 2, w * .75 - 2);
    }
    return canvas.toDataURL('image/jpeg', .9);
  })(${JSON.stringify(run.models.close.images)})`);
} finally { await browser.close(); }
await writeFile(`${dir}/${tag}.json`, JSON.stringify(run), { flag: 'wx' });

await writeFile(`${dir}/${tag}.jpg`, Buffer.from(preview.split(',')[1], 'base64'));
const runs = [...prior, run];
const labels = refs.length ? ['Original', 'Approved', 'Candidate'] : ['Baseline'];
const report = [`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width">
<title>${id} · Walk review</title>
<style>
body{background:#15231f;color:#edf2df;font:16px/1.5 system-ui;margin:3vw auto;width:94%;max-width:1300px}
h1,h2{font-family:Georgia;font-weight:400}h2{border-top:1px solid #68806f;padding-top:1em}
section{display:grid;gap:8px;margin:12px 0}img{display:block;width:100%;border-radius:5px}
small,p{color:#bed0bf}table{border-collapse:collapse;font-variant-numeric:tabular-nums;width:100%}
td,th{text-align:right;padding:.35em;border-bottom:1px solid #354842}td:first-child,th:first-child{text-align:left}
strong{color:#ffd793}
</style><h1>${id} · Level walk</h1>
<p>240 frames at 60 fps · One sole marker per paw · F front / B back / L left / R right</p>
<p>Contact counts consecutive frame pairs within ±0.1% of body length from ground.
Slip is mean horizontal drift during contact as a percentage of forward travel.
Low and high give marker height as a percentage of body length.</p>`];
for (const model of ['close', 'detail']) {
  report.push('<h2>' + (model === 'close' ? 'Close-up' : 'Usual model') + '</h2>');
  for (const [i, r] of runs.entries()) {
    const { images, feet } = r.models[model];
    const changed = i && images.filter((src, j) => src !== runs[i-1].models[model].images[j]).length;
    const title = `${labels[i]} · ${r.tag} <small>${r.revision}</small>`;
    report.push(`<h3>${title}</h3>`);
    if (i) report.push(`<p>${changed} of 11 JPEGs differ from the preceding capture.</p>`);
    report.push('<table><tr><th>Paw<th>Contact<th>Slip %<th>Low %<th>High %<th>Review');
    for (const f of feet) {
      const flags = [];
      if (!f.contacts) flags.push('No sustained contact');
      if (f.low < -.1) flags.push('Below ground');
      if (f.high <= .1) flags.push('No lift');
      if (f.slip > 4) flags.push('Slip');
      const before = i && runs[i-1].models[model].feet.find(p => p.leg === f.leg);
      if (before && f.slip != null && before.slip != null && f.slip > before.slip)
        flags.push('+' + (f.slip - before.slip).toFixed(3) + ' pp');
      report.push(`<tr><td>${f.leg}<td>${f.contacts}<td>${f.slip ?? '—'}<td>${f.low}<td>${f.high}<td><strong>${flags.join(' · ') || '—'}</strong>`);
    }
    report.push('</table>');
  }
  report.push(`<div><button type="button">Play slow walk</button> <input type="range" min="0" max="7" value="0" aria-label="Walk phase">
    <section style="grid-template-columns:repeat(${runs.length},minmax(0,480px))">`);
  for (const [i, r] of runs.entries())
    report.push(`<div>${labels[i]} · ${r.tag}<img alt="Walk" src="${r.models[model].images[3]}"></div>`);
  report.push('</section></div>');
  for (const [start, end, name] of [[0,3,'Standing · side, front quarter, rear quarter'],[3,7,'Walk · phases 1–4'],[7,11,'Walk · phases 5–8']]) {
    report.push('<h3>' + name + '</h3>');
    runs.forEach((r, i) => {
      report.push(`<small>${labels[i]} · ${r.tag}</small><section style="grid-template-columns:repeat(${end-start},1fr)">`);
      for (const image of r.models[model].images.slice(start,end)) report.push(`<img src="${image}" alt="${name}">`);
      report.push('</section>');
    });
  }
}
report.push(`<script>
for (const button of document.querySelectorAll('button')) {
  const slider = button.nextElementSibling, players = [...slider.nextElementSibling.querySelectorAll('img')];
  const frames = [];
  for (let el = button.parentElement.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling)
    if (el.tagName === 'SECTION') frames.push([...el.children]);
  let timer;
  function show() {
    const n = +slider.value;
    players.forEach((img,i) => img.src = frames[i + (n >= 4 ? players.length : 0)][n % 4].src);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    button.textContent = 'Play slow walk';
  }
  slider.oninput = () => { stop(); show(); };
  button.onclick = () => {
    if (timer) return stop();
    button.textContent = 'Pause';
    timer = setInterval(() => { slider.value = (+slider.value + 1) % 8; show(); }, 180);
  };
}
</script>`);
await writeFile(`${dir}/${tag}.html`, report.join('\n'));
console.log(`${dir}/${tag}.html`);
