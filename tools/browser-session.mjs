// Shared isolated browser for release checks. Never uses a player's browser profile.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg' };
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Every time limit here is set for a fast Mac. CI's runners draw with software graphics and run
// checks 2-3x slower, and a check that fit with a little to spare locally kept timing out there
// (the impostor check's triangle count blocked four itch.io uploads), so on CI each limit is
// stretched by this much. CHECK_SLOWNESS overrides it. check-release.mjs's per-script caps are not.
export const slowness = Number(process.env.CHECK_SLOWNESS) || (process.env.CI ? 3 : 1);

export async function openBrowser({ label = 'release', root = projectRoot, software = true, width = 960, height = 600, pixelRatio = 1, everyModel = true, speakers = true } = {}) {
  if (typeof WebSocket !== 'function') throw new Error('Browser checks require Node 22 or newer.');
  // (CI's runners have no graphics chip, and Chrome no longer falls back to software graphics unasked: a check
  // that wanted the real chip got no WebGL there at all, and blocked every itch.io upload from 2026-12-18)
  if (process.env.CI) software = true;
  // (speakers: false plays into Chrome's own stand-in sound device. With the Mac's lid shut its sound hardware is
  // off, so the audio clock most likely stands still: field-audio timed out on its bugle every time that night)
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      // (the first page each tab opens: it exists whatever the root, unlike /assets/logo.svg, which the
      // built website lacks, so its tab sat on Chrome's 404 error page and "the first page loads" timed out)
      if (pathname === '/__check-blank') { res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }); res.end('<!doctype html><title>check</title>'); return; }
      const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      const rel = relative(root, path);
      if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Invalid path');
      const data = await readFile(path);
      res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(data);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  let profile, chrome, socket, closing, sequence = 0;
  const pending = new Map(), errors = [], listeners = [];
  const signals = { SIGINT: () => { void close().finally(() => process.exit(130)); }, SIGTERM: () => { void close().finally(() => process.exit(143)); } };
  function close() { return closing ||= cleanup(); }
  async function cleanup() {
    for (const [signal, listener] of Object.entries(signals)) process.removeListener(signal, listener);
    for (const request of pending.values()) clearTimeout(request.timeout);
    pending.clear(); socket?.close();
    if (chrome?.pid && chrome.exitCode === null && chrome.signalCode === null) {
      const stopped = new Promise(resolve => chrome.once('exit', resolve));
      chrome.kill('SIGTERM');
      const timeout = setTimeout(() => chrome.kill('SIGKILL'), 3000);
      await stopped; clearTimeout(timeout);
    }
    // A Chrome helper can retain the inherited stderr pipe after the browser exits.
    // Release our read end so a completed check does not keep Node alive.
    chrome?.stderr?.destroy();
    await new Promise(resolve => server.close(resolve));
    if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  for (const [signal, listener] of Object.entries(signals)) process.once(signal, listener);
  try {
    profile = await mkdtemp(join(tmpdir(), `second-growth-${label}-`));
    const executable = process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
    chrome = spawn(executable, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--force-device-scale-factor=1', ...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), ...(speakers ? [] : ['--disable-audio-output']), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const debug = await new Promise((resolve, reject) => {
      let log = '';
      const timeout = setTimeout(() => reject(new Error(`Chrome did not start within ${15 * slowness} seconds. Set CHROME_PATH to a Chromium executable.`)), 15000 * slowness);
      const fail = error => { clearTimeout(timeout); reject(error); };
      chrome.once('error', fail); chrome.once('exit', code => fail(new Error(`Chrome exited ${code}: ${log.slice(-500)}`)));
      chrome.stderr.on('data', data => { log += data; const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) { clearTimeout(timeout); resolve(match[1]); } });
    });
    socket = new WebSocket(debug);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data), request = pending.get(message.id);
      if (message.method) for (const l of listeners) l(message);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map(a => a.value || a.description || '').join(' '));
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
      if (!request) return;
      pending.delete(message.id); clearTimeout(request.timeout);
      if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result);
    };
    const request = (method, params = {}, sessionId, timeoutMs = 120000) => new Promise((resolve, reject) => {
      // (the error names what was evaluated, so a CI log says which step ran out of time)
      const what = method === 'Runtime.evaluate' ? `: ${String(params.expression).replace(/\s+/g, ' ').slice(0, 120)}` : '';
      const id = ++sequence, timeout = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out after ${Math.round(timeoutMs * slowness / 1000)} s${what}`)); }, timeoutMs * slowness);
      pending.set(id, { resolve, reject, timeout }); socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await request('Target.createTarget', { url: origin + '/__check-blank' });
    const { sessionId } = await request('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params = {}, session = sessionId, timeoutMs) => request(method, params, session, timeoutMs);
    await send('Runtime.enable'); await send('Log.enable'); await send('Page.bringToFront');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: pixelRatio, mobile: false });
    // (a check switches maps within one page, or asks for any animal at once: it has every model up front,
    // unless what it measures or checks is the loading, everyModel: false. render3d/models.js)
    if (everyModel) { await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.sgEveryModel = true' }); }
    // (timeoutMs: for a long measurement, longer than the page's own stall guard)
    const evaluate = async (expression, timeoutMs) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId, timeoutMs);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const waitFor = async (expression, message = expression, timeoutMs = 120000) => {
      const deadline = Date.now() + timeoutMs * slowness;
      while (Date.now() < deadline) { if (await evaluate(expression)) return; await pause(100); }
      throw new Error(`Timed out: ${message}`);
    };
    // (Target.createTarget returns before the first page has loaded: on CI a check's first evaluate,
    // setting localStorage, twice ran in the blank page still there and was denied. So it waits for it)
    await waitFor(`location.origin === ${JSON.stringify(origin)}`, 'the first page loads', 15000);
    return { origin, sessionId, send, evaluate, waitFor, errors, close,
      on: fn => listeners.push(fn), // (every protocol event, e.g. Network.* once enabled)
      // (Page.navigate returns once loading starts: on a slow machine the next evaluate still ran in
      // the old document, the logo, and a page's getElementById came back null. So it waits until a
      // new document has replaced the one it marked)
      async navigate(path) {
        errors.length = 0;
        await evaluate('window.__sgLeaving = true').catch(() => {});
        await send('Page.navigate', { url: origin + path });
        const deadline = Date.now() + 120000 * slowness;
        while (Date.now() < deadline) {
          if (await evaluate('!window.__sgLeaving && document.readyState !== "loading"').catch(() => false)) return;
          await pause(50);
        }
        throw new Error(`Timed out loading ${path}`);
      },
      assertHealthy() { if (errors.length) throw new Error('Browser errors:\n' + errors.join('\n')); },
    };
  } catch (error) { await close(); throw error; }
}
