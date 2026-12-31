const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(ROOT, 'docs', 'screenshots');
const STANDALONE = path.join(ROOT, 'xiaohe-trainer.html');

async function runFinalSession(page) {
  await page.locator('[data-action="set-mode"][data-mode="final"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-action="set-time-mode"][data-value="count"]').click();
  await page.locator('[data-action="set-train-value"][data-kind="count"][data-value="20"]').first().click();
  await page.locator('[data-action="start-session"]').click();
  await page.waitForTimeout(300);
  for (let i = 0; i < 20; i++) {
    const cur = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return s.session ? { key: s.session.expectedKeys?.[0], target: s.session.current?.target, stage: s.session.stage } : null;
    });
    if (!cur || !cur.key) break;
    const wrongKey = cur.key === 'q' ? 'w' : 'q';
    if (i === 2 || i === 7) {
      await page.keyboard.press(wrongKey);
      await page.waitForTimeout(90);
      if (i === 7) {
        await page.screenshot({ path: path.join(OUT, '02-drill.png'), fullPage: true });
      }
      await page.keyboard.press(cur.key);
    } else {
      await page.keyboard.press(cur.key);
    }
    await page.waitForTimeout(650);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '07-result.png'), fullPage: true });
  await page.locator('.modal--result .btn--ghost').click();
  await page.waitForTimeout(300);
}

async function runInitialSession(page) {
  await page.locator('[data-action="set-mode"][data-mode="initial"]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-action="start-session"]').click();
  await page.waitForTimeout(300);
  for (let i = 0; i < 20; i++) {
    const cur = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return s.session ? { key: s.session.expectedKeys?.[0], stage: s.session.stage } : null;
    });
    if (!cur || !cur.key) break;
    const wrongKey = cur.key === 'q' ? 'w' : 'q';
    if (i === 4) {
      await page.keyboard.press(wrongKey);
      await page.waitForTimeout(70);
      await page.keyboard.press(cur.key);
    } else {
      await page.keyboard.press(cur.key);
    }
    await page.waitForTimeout(450);
  }
  await page.waitForTimeout(450);
  if (await page.locator('.modal--result').count()) await page.locator('.modal--result .btn--ghost').click();
  await page.waitForTimeout(300);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (!fs.existsSync(STANDALONE)) {
    throw new Error('找不到 xiaohe-trainer.html，请先运行 node tools/build-single.mjs');
  }
  await page.goto(pathToFileURL(STANDALONE).href, { waitUntil: 'load' });
  await page.waitForSelector('.hero-title');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.hero-title');
  await page.waitForTimeout(500);

  // 01 idle practice
  await page.screenshot({ path: path.join(OUT, '01-practice.png'), fullPage: true });

  // final session (also captures drill error state)
  await runFinalSession(page);

  // initial session
  await runInitialSession(page);

  // articles library
  await page.locator('.nav__item[data-view="articles"]').click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, '03-articles.png'), fullPage: true });

  // article session
  await page.locator('[data-action="start-article"]').first().click();
  await page.waitForTimeout(500);
  for (let i = 0; i < 20; i++) {
    const cur = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      if (!s.session || s.session.stage === 'ended') return null;
      return { keys: s.session.expectedKeys, code: s.session.current.code, stage: s.session.stage };
    });
    if (!cur || !cur.keys) break;
    if (i === 4) {
      const wrongKey = cur.keys[0] === 'q' ? 'w' : 'q';
      await page.keyboard.press(wrongKey);
      await page.waitForTimeout(70);
    }
    await page.keyboard.press(cur.keys[0]);
    await page.waitForTimeout(90);
    await page.keyboard.press(cur.keys[1]);
    await page.waitForTimeout(420);
    if (i === 11) {
      await page.screenshot({ path: path.join(OUT, '04-article.png'), fullPage: true });
    }
  }
  await page.waitForTimeout(250);
  await page.locator('[data-action="end-session"]').click();
  await page.waitForTimeout(400);
  if (await page.locator('.modal--result').count()) {
    await page.locator('.modal--result .btn--ghost').click();
    await page.waitForTimeout(350);
  }

  // report
  await page.locator('.nav__item[data-view="report"]').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '05-report.png'), fullPage: true });
  console.log('REPORT DATA', await page.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    const r = window.XHStore.computeReport(s.history);
    return { sessions: r.sessionCount, weakFinal: r.weakFinal, weakInitial: r.weakInitial, best: r.bestSpeeds, totalSec: r.totalSec };
  }));

  // keymap
  await page.locator('.nav__item[data-view="keymap"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '06-keymap.png'), fullPage: true });

  console.log('ERRORS', errors);
  await browser.close();
})();
