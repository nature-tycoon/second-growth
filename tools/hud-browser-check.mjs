// Exercise the real tool palette and first prompt, including a landscape browser with its bars up.
import assert from 'node:assert/strict';
import { openBrowser } from './browser-session.mjs';

for (const touch of [true, false]) {
  const b = await openBrowser({ label: 'hud', width: 1366, height: 768 });
  try {
    const resize = (width, height) => b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    if (touch) {
      await resize(844, 390);
      await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    }
    await b.evaluate(`localStorage.setItem('second-growth-settings', JSON.stringify({analytics:false, autosave:false, music:false, nature:false, quality:'fast', v:2}))`);
    await b.navigate('/');
    await b.waitFor('window.secondGrowth && !document.querySelector("#loading-screen:not(.done)") && !!document.querySelector(".toast.sticky")', 'first prompt');
    for (const [width, height] of touch ? [[844, 390], [667, 330], [750, 340]] : [[1366, 768], [1024, 700]]) {
      await resize(width, height);
      const result = await b.evaluate(`(() => {
        const {ui} = window.secondGrowth, get = s => document.querySelector(s);
        const box = s => get(s).getBoundingClientRect();
        const errors = [];
        ui.fitTopbar();
        if (get('#topbar').scrollWidth > get('#topbar').clientWidth + 1 || !box('#btn-goals .gl').width) errors.push('top bar');
        if (get('#toolbar').scrollHeight > get('#toolbar').clientHeight + 1) errors.push('toolbar');
        const plant = get('[data-cat=plants]');
        plant.click();
        get('.tool-card:not(.locked)').click();
        const key = ui.state.tool;
        if (!key) errors.push('select');
        if (matchMedia('(pointer: coarse)').matches) {
          const fold = get('[data-v=fold]');
          if (fold.getAttribute('aria-expanded') !== 'false') errors.push('initial View');
          fold.click();
          const camera = box('#view-ctrls');
          if (camera.left < box('.toast.sticky').right || camera.top < box('#topbar').bottom || camera.bottom > box('#mini-toggle').top) errors.push('camera');
          fold.click();
          ui.tuckToolPanel();
        } else get('.tp-collapse').click();
        if (!ui.state.toolCollapsed || ui.state.tool !== key || !box('.tp-done').width) errors.push('fold');
        get('.tp-done').click();
        if (ui.state.cat !== 'inspect' || ui.state.tool) errors.push('Done');
        plant.click();
        plant.click();
        if (ui.state.cat !== 'inspect' || ui.state.tool) errors.push('close group');
        return errors;
      })()`);
      assert.deepEqual(result, [], width + '×' + height);
      console.log('PASS HUD', width, height);
    }
    b.assertHealthy();
  } finally { await b.close(); }
}
