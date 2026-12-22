// A minimal Chrome DevTools Protocol driver for the browser checks. Node 22+, no packages.
// CHROME sets the browser; SX_SCRATCH sets where the throwaway profile goes.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

export const scratch = process.env.SX_SCRATCH ?? join(tmpdir(), 'shepherd-x');

export async function launch() {
  mkdirSync(scratch, { recursive: true });
  const executable = CANDIDATES.find((path) => path && existsSync(path));
  if (!executable) throw new Error('Chrome not found: set CHROME to its path');
  const profile = mkdtempSync(join(scratch, 'profile-'));
  const chrome = spawn(
    executable,
    [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
      '--disable-component-update', '--disable-background-networking', '--disable-default-apps', '--disable-sync',
      '--disable-features=OptimizationGuideModelDownloading,OptimizationHints', '--disk-cache-size=1048576', 'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const stop = () => {
    // Only the Chrome started here, with its child processes.
    if (chrome.exitCode === null) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      else chrome.kill('SIGKILL');
    }
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 15, retryDelay: 300 });
    } catch {}
  };
  process.on('exit', stop);

  const portFile = join(profile, 'DevToolsActivePort');
  let target;
  for (let i = 0; i < 400 && !target; i++) {
    await sleep(150);
    if (!existsSync(portFile)) continue;
    const port = readFileSync(portFile, 'utf8').split('\n')[0];
    target = await fetch(`http://127.0.0.1:${port}/json`)
      .then((r) => r.json())
      .then((list) => list.find((t) => t.type === 'page'))
      .catch(() => null);
  }
  if (!target) throw new Error('Chrome did not open a page');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  let id = 0;
  const waiting = new Map();
  const problems = [];
  const loads = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
    if (message.method === 'Page.loadEventFired') loads.splice(0).forEach((done) => done());
    if (message.method === 'Runtime.exceptionThrown') {
      problems.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
    if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
      problems.push(message.params.args.map((a) => a.value ?? a.description).join(' '));
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') problems.push(message.params.entry.text);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const request = ++id;
      const timer = setTimeout(() => reject(new Error(`timeout: ${method}`)), 90000);
      waiting.set(request, (message) => {
        clearTimeout(timer);
        if (message.error) reject(new Error(`${method}: ${message.error.message}`));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({ id: request, method, params }));
    });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  const run = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };

  const CODES = { Tab: 9, Escape: 27, ArrowLeft: 37, ArrowRight: 39, Enter: 13 };

  return {
    problems,
    send,
    run,
    sleep,
    async go(url) {
      const loaded = new Promise((resolve) => loads.push(resolve));
      await send('Page.navigate', { url });
      await loaded;
    },
    async viewport(width, height, touch) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
      await send('Emulation.setTouchEmulationEnabled', { enabled: touch, ...(touch ? { maxTouchPoints: 5 } : {}) });
    },
    async click(x, y) {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
      await sleep(80);
    },
    async key(key, shift = false) {
      const base = { key, code: key, windowsVirtualKeyCode: CODES[key], modifiers: shift ? 8 : 0 };
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await sleep(80);
    },
    async shot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
    async close() {
      socket.close();
      stop();
    },
  };
}
