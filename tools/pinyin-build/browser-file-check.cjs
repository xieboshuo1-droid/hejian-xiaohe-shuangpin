/*
 * Real-browser file:// check: load assets/js/pinyin-engine.js as a classic
 * script from a local file with networking disabled, then run analyze().
 *
 *   node tools/pinyin-build/browser-file-check.cjs
 *
 * Uses the bundled Edge + Playwright-core already installed for e2e tests.
 */
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require(path.resolve(__dirname, '../../tests/e2e/node_modules/playwright-core'));

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const htmlPath = path.join(__dirname, 'browser-file-check.html');

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const context = await browser.newContext();
  await context.setOffline(true); // prove no network is needed
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') errors.push(msg.type().toUpperCase() + ': ' + msg.text()); });
  page.on('request', (req) => requests.push(req.url()));
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const el = document.getElementById('out');
    return el && el.textContent && el.textContent !== 'loading…';
  }, { timeout: 15000 });
  const text = await page.evaluate(() => document.getElementById('out').textContent);
  const result = JSON.parse(text);
  const externalRequests = requests.filter((u) => !u.startsWith('file:'));
  console.log('URL:', pathToFileURL(htmlPath).href);
  console.log('Edge:', EDGE);
  console.log('offline mode: true');
  console.log('requests:', requests.length, '| non-file requests:', externalRequests.length);
  console.log('console/page errors:', errors.length, errors.length ? errors : '');
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  if (result.hasEngine !== true || result.version !== '1.0.0' || result.codes !== 'xn he ul pb rh mw ge yb jp vi xu ll jm' || result.yu !== 'yu' || result.ju !== 'ju' || result.nv !== 'nv' || externalRequests.length || errors.length) {
    console.error('BROWSER FILE CHECK FAILED');
    process.exit(1);
  }
  console.log('BROWSER FILE:// CHECK PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
