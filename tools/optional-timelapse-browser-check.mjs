// The full opening is covered by first-minutes-browser-check.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

const b = await openBrowser({ label: 'optional-lapse', width: 812, height: 375 });
try {
  await b.send('Page.enable');
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('second-growth-settings',JSON.stringify({autosave:false,music:false,nature:false,quality:'fast',qualityChosen:true,v:2}));
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => raf(() => setTimeout(() => f(performance.now()), 80));
  ` });
  await b.navigate('/');
  await b.waitFor('window.secondGrowth && !document.querySelector("#loading-screen:not(.done)")', 'boot');
  const run = code => b.evaluate(`(() => {
    const {game:g,ui}=window.secondGrowth, t=ui.timelapse;
    ${code}
  })()`);
  // The game moves its clock at most 0.1 s a drawn frame, and with software graphics the first few frames
  // take seconds each. So the clock is read to a fraction of a day (one frame moves it), and the offer,
  // which leaves after 15 real seconds, is made only once frames are being drawn.
  const clock = 'window.secondGrowth.game.day + window.secondGrowth.game.acc';
  const drawn = await b.evaluate(clock);
  await b.waitFor(`${clock} > ${drawn}`, 'the farm is being drawn');
  // Advance just the opening and the three-second delay. Use real notifications and touch input.
  const day = await run(`
    ui.opening.prompt?.remove();
    ui.opening.stage='done';
    window.plant = () => t.onTool({tool:{cat:'plants'},count:1,changed:[1]});
    plant();
    if (!t.autoAt) throw Error('First planting did not schedule');
    t.autoAt=1; t.held=true; t.frame();
    if (t.invite || t.on) throw Error('Interrupted a stroke');
    t.held=false; t.frame();
    ui.toast({ kind:'info', text:'Routine update' });
    if (t.invite !== document.querySelector('#toasts .toast')) throw Error('Routine news hid the choice');
    return g.day + g.acc;
  `);
  await b.waitFor(`${clock} > ${day}`, 'normal clock advances', 12000);
  async function tap(label) {
    const point = await run(`
      const el=[...t.invite.querySelectorAll('button')].find(x=>x.textContent===${JSON.stringify(label)});
      const {left,top,width,height}=el.getBoundingClientRect(), x=left+width/2,y=top+height/2;
      if (height<44 || left<0 || top<0 || left+width>innerWidth || top+height>innerHeight ||
          document.elementFromPoint(x,y)!==el) throw Error(document.querySelector('#toasts').innerText+' '+el.outerHTML+' '+JSON.stringify(el.getBoundingClientRect()));
      return {x,y};
    `);
    await b.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[point] });
    await b.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await b.waitFor('!window.secondGrowth.ui.timelapse.invite?.isConnected', label, 5000);
  }
  assert.ok(await run('return !t.on && !g.lapse && !ui.watch.on && !ui.modalOpen && g.speed===1 && g.flags.lapseOffered'));
  await tap('Keep playing');
  assert.ok(await run('plant(); return !t.busy && !g.lapse && g.speed===1'), 'no repeat');
  // Replay the first planting without reloading the farm. Shorten only the toast lifetime.
  const replay = 'g.flags.lapseOffered=false; plant(); t.autoAt=1; t.frame()';
  await run(`
    const toast = ui.toast;
    ui.toast = n => toast.call(ui, {...n, life:100});
    ${replay};
    ui.toast = toast;
    if (!t.invite?.isConnected) throw Error('Expected an invitation');
  `);
  await b.waitFor('!window.secondGrowth.ui.timelapse.busy', 'ignored offer goes away', 5000);
  assert.ok(await run('plant(); return !t.busy && !g.lapse && g.speed===1'), 'ignoring never advances time');
  await run(replay);
  await tap('Watch 10 years');
  assert.ok(await run('return t.on && ui.watch.on && !!g.lapse && ui.renderer.actors.hidden'));
  assert.ok(await run(`
    t.armedAt=0;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'x'}));
    return !t.busy && !ui.watch.on && !g.lapse && !ui.renderer.actors.hidden;
  `), 'input returns control');
  assert.ok(await run(`
    ${replay};
    t.start('menu');
    if (t.invite?.isConnected || !t.on || t.from!=='menu') return false;
    g.money=500; t.frame();
    return !t.busy && !g.lapse && g.speed===0;
  `), 'manual playback clears the invitation and low money still pauses it');
  b.assertHealthy();
  console.log('PASS Optional first time-lapse at 812×375, both touch choices and input stop');
} finally { await b.close(); }
