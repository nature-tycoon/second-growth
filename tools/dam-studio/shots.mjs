// A real beaver dam in the game (Hollis Farm's creek): young, full grown and spilling, at play zoom, close and eye level.
//   nice -n 15 node tools/dam-studio/shots.mjs <outDir>
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser } from '../browser-session.mjs';

const out = process.argv[2]; await mkdir(out, { recursive: true });
const b = await openBrowser({ label: 'dam-shots', width: 900, height: 560, software: false });
const shot = async name => { const { data } = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64')); };
try {
  await b.send('Page.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false,autosave:false,music:false,nature:false,quality:'high',qualityChosen:true,shadows:true,fps:'30',v:2}));
    sessionStorage.setItem('second-growth-pending', JSON.stringify({map:'pnw',mode:'free',difficulty:'standard'}));` });
  await b.navigate('/');
  await b.waitFor('!!window.secondGrowth && document.getElementById("loading-screen").classList.contains("done")', 'Game boot');
  await b.evaluate(`(async () => {
    const S = window.secondGrowth, g = S.game, R = S.renderer, { LEVEL } = await import('/js/config.js');
    if (S.ui.modalOpen) S.ui.closeModal(); g.speed = 0; g.autosave = false; g.wildlife.agents = [];
    document.head.insertAdjacentHTML('beforeend', '<style>body > *:not(canvas):not(:has(canvas)), .toast, .notice, #hud, #ui { visibility: hidden !important }</style>');
    window.stage = {
      build(x, y, rise, wet) {
        const w = g.world, site = w.idx(x, y); if (this.site != null) g.wildlife.breakDam(this.site);
        g.water.basins = g.water.basins.filter(b => b.kind !== 'receding'); this.site = site;
        g.wildlife.buildDam(site, rise); g.weather = 'rain'; for (let k = 0; k < wet; k++) g.water.step(g); g.weather = 'clear'; g.water.sync();
        const b = this.b = g.water.basins.find(b => b.kind === 'dam' && b.site === site); if (!wet) { b.full = false; g.water.publish?.(); }
        R.flora.rebuild(g, true); this.top = b.crest * LEVEL; return { axis: b.axis, edges: b.dam.length, full: !!b.full };
      },
      async frames(n) { for (let k = 0; k < n; k++) { g.speed = 1; R.draw(g, S.ui.state, 0.05); g.speed = 0; await new Promise(r => setTimeout(r, 30)); } },
      at() { const w = g.world, [ax, ay] = this.b.axis, mid = this.b.dam.map(e => [(e[0] % w.w + e[1] % w.w) / 2, ((e[0] / w.w | 0) + (e[1] / w.w | 0)) / 2]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), e = mid[mid.length >> 1]; return [e[0] + .5, e[1] + .5, Math.atan2(ax, ay)]; },
      async look(zoom, turn) { const [x, z, down] = this.at(); R.fly = R.zoomGoal = R.followGlide = null; R.setEyeLevel(null); R.target.set(x, this.top, z); R.zoom = zoom; R.az = R.azTarget = down + turn; R.updateCamera(); await this.frames(12); },
      async eye(turn, far, up) {
        const [x, z, down] = this.at(), E = R.eye, c = E.camera, top = this.top; R.eyeAgent = null; R.eyeWalk = true;
        E.walk = (m, L, aspect) => { E.pos.set(x + Math.sin(down + turn) * far, top + up, z + Math.cos(down + turn) * far); E.look.set(x, top, z); E.under = false; c.aspect = aspect; c.fov = 40; c.position.copy(E.pos); c.lookAt(E.look); c.updateProjectionMatrix(); c.updateMatrixWorld(); E.forward.copy(E.look).sub(E.pos).setY(0).normalize(); E.right.set(-E.forward.z, 0, E.forward.x); };
        await this.frames(12);
      },
    };
  })()`);
  for (const [name, x, y, rise, wet] of [['young', 60, 45, 0, 0], ['grown', 60, 45, 1, 0], ['spilling', 60, 45, 1, 30], ['south', 54, 71, 1, 30], ['tall', 50, 60, 0, 30]]) {
    console.log(name, JSON.stringify(await b.evaluate(`window.stage.build(${x}, ${y}, ${rise}, ${wet})`)));
    await b.evaluate('window.stage.look(1.6, .5)'); await shot(name + '-play');
    await b.evaluate('window.stage.look(4.5, .5)'); await shot(name + '-close');
    await b.evaluate('window.stage.eye(.45, 2.4, .5)'); await shot(name + '-eye');
  }
} finally { await b.close(); }
