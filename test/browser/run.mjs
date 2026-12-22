// Browser checks against the built dist/. Run `pnpm build` first, then `pnpm test:browser`.
// Screenshots go to SX_SCRATCH/shots.
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, scratch } from './chrome.mjs';
import { helpers } from './helpers.mjs';
import { behaviour } from './behaviour.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const shots = join(scratch, 'shots');
mkdirSync(shots, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((request, response) => {
  const path = resolve(root, `.${new URL(request.url, 'http://x').pathname}`);
  if (!path.startsWith(resolve(root) + sep) || !existsSync(path) || !statSync(path).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
  createReadStream(path).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await launch();
let passed = 0;
const failed = [];
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else failed.push(`${name} ${detail}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
};

async function fresh(width, height, touch) {
  await browser.viewport(width, height, touch);
  await browser.go(`${base}/test/browser/page.html`);
  await browser.run(`(${helpers})()`);
}

const SCREENS = [
  [390, 844, true],
  [360, 780, true],
  [844, 390, true],
  [915, 412, true],
  [1920, 1080, false],
];

try {
  for (const [width, height, touch] of SCREENS) {
    const screen = `${width}x${height}`;
    await fresh(width, height, touch);

    const sweep = await browser.run(`h.sweep(${touch})`);
    check(`${screen} every placement at nine spots (${sweep.count})`, sweep.bad.length === 0, sweep.bad.slice(0, 6).join(' | '));

    const long = await browser.run(`h.longText()`);
    check(`${screen} long text scrolls inside, buttons stay reachable`, long.ok, JSON.stringify(long));
    await browser.sleep(350);
    await browser.shot(join(shots, `${screen}-long.png`));

    const huge = await browser.run(`h.hugeTarget()`);
    check(`${screen} huge target`, huge.ok, JSON.stringify(huge));
    await browser.sleep(350);
    await browser.shot(join(shots, `${screen}-huge.png`));

    for (const [spot, placement] of [['centre', 'bottom'], ['corner', 'left-start']]) {
      await browser.run(`h.turning('${spot}', '${placement}')`);
      await browser.sleep(400);
      await browser.shot(join(shots, `${screen}-${spot}.png`));
      await browser.viewport(height, width, touch);
      await browser.sleep(600);
      const turned = await browser.run(`h.measure(${touch})`);
      check(`${screen} turned mid-step to ${height}x${width} (${spot})`, turned.length === 0, turned.join(' | '));
      await browser.shot(join(shots, `${screen}-${spot}-turned.png`));
      await browser.viewport(width, height, touch);
      await browser.sleep(600);
      const back = await browser.run(`h.measure(${touch})`);
      check(`${screen} turned back (${spot})`, back.length === 0, back.join(' | '));
    }
  }

  await behaviour({ browser, check, fresh, shots, base });

  check('no console errors or warnings', browser.problems.length === 0, browser.problems.join(' | '));
} catch (error) {
  check('run', false, error.stack);
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed.length} failed. Screenshots: ${shots}`);
process.exitCode = failed.length ? 1 : 0;
