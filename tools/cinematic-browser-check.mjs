// Actual settings, controls, and renderer, including Spanish landscape phone.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';
const browser=await openBrowser({label:'cinematic-settings',width:1120,height:700});
try {
  for (const es of [false,true]) {
    if (es) await browser.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
    await browser.evaluate(`localStorage.setItem('second-growth-settings',JSON.stringify({v:2,quality:'high',qualityChosen:true,music:false,nature:false,autosave:false,analytics:false,fps:'30'}));
      localStorage.setItem('second-growth-lang','${es?'es':'en'}');
      sessionStorage.setItem('second-growth-pending',JSON.stringify({map:'${es?'chinandega':'pnw'}',mode:'free',runSeed:287}));`);
    await browser.navigate('/');
    await browser.waitFor('window.secondGrowth && !document.querySelector("#loading-screen:not(.done)")');
    const result=await browser.evaluate(`(async()=>{
      const {ui,renderer:r,game}=window.secondGrowth;
      const {settings}=await import('/js/settings.js');
      const $=s=>document.querySelector(s);
      game.speed=0;
      if(ui.modalOpen)ui.closeModal();
      ui.openSettings('graphics');
      const q=$('[data-s=quality]'),panel=$('[data-cinematic]');
      const check=(on,why)=>{if(!on)throw Error(why)};
      const set=async x=>{q.value=x;q.dispatchEvent(new Event('change'));await r.cinematicReady;};
      check(panel.hidden && !r.cinematic,'ordinary path');
      check(!performance.getEntriesByType('resource').some(e=>e.name.endsWith('/cinematic.js')),'unrequested module');
      await set('cinematic');
      check(r.cinematic?.full && !panel.hidden && r.frameCap().target_fps===30,'manual choice');
      check(JSON.parse(localStorage.getItem('second-growth-settings')).qualityChosen,'saved');
      const plants=$('[data-s=cinematicPlants]');
      check(r.flora.wetStems,'wet stems enabled');
      plants.click();check(!r.flora.wetStems,'wet stems off');
      plants.click();check(r.flora.wetStems,'wet stems on');
      const scenic=$("[data-s=cinematicCamera]");
      scenic.click();check(!r.cinematic.groups.camera,"landscapes off");
      scenic.click();check(r.cinematic.groups.camera,"landscapes on");
      const atmosphere=$('[data-s=cinematicAtmosphere]');
      atmosphere.click();check(!r.cinematic.groups.atmosphere,'atmosphere off');
      r.draw(game,ui.state,0);
      r.configureCinematic(false); const retry=panel.querySelector('button');
      check(!retry.hidden && !r.cinematic.groups.plants && !r.flora.wetStems,'reduced');
      retry.click();await r.cinematicReady;
      check(retry.hidden && r.cinematic?.full && !r.cinematic.groups.atmosphere,'retry');
      check(panel.scrollWidth<=panel.clientWidth+1 && q.getBoundingClientRect().right<=innerWidth,'layout');
      const label=q.selectedOptions[0].textContent;
      await set('light');check(!r.cinematic && panel.hidden && !r.windOn && !r.sun.castShadow,'light');
      await set('cinematic');check(!r.cinematic.groups.atmosphere,'remember group');
      if(!${es}) {
        const canvas=r.gl.domElement, ext=r.gl.getContext().getExtension('WEBGL_lose_context');
        const once=event=>new Promise((resolve,reject)=>{
          const t=setTimeout(()=>reject(Error('Missing '+event)),30000);
          canvas.addEventListener(event,()=>{clearTimeout(t);resolve();},{once:true});
        });
        let ready=once('webglcontextlost'); ext.loseContext(); await ready;
        check(!r.cinematic && r.cinematicStatus==='lost','lost');
        // Let the browser finish dispatching loss before requesting restoration.
        await new Promise(done=>setTimeout(done,250));
        ready=once('webglcontextrestored'); ext.restoreContext(); await ready;
        check(!r.contextLost && !retry.hidden,'restored');
        retry.click();await r.cinematicReady;
        r.draw(game,ui.state,0);
        check(r.cinematic?.full,'retry after loss');
      }
      await set('high');check(!r.cinematic && !r.flora.wetStems && r.windOn && r.sun.castShadow,'sharp');
      $('.settings-modal [data-a=reset]').click();
      check(!r.cinematic && !settings.qualityChosen && settings.cinematicAtmosphere,'reset');
      return label;
    })()`);
    assert.equal(result,es?'Cinematográfica':'Cinematic');
    browser.assertHealthy();
  }
  console.log('PASS Cinematic in Graphics, toggle, retry, reset, English and Spanish landscape');
} finally { await browser.close(); }
