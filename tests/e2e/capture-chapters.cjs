#!/usr/bin/env node
/** 生成章节识别/整章阅读截图（docs/screenshots/16–17）。需要先构建单文件离线版。 */
const { chromium } = require('playwright-core');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const URL = pathToFileURL(path.join(ROOT, 'xiaohe-trainer.html')).href;
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('.hero-title');
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('.hero-title');
  await p.locator('.nav__item[data-view="articles"]').click();
  await sleep(300);
  await p.locator('[data-action="open-import"]').first().click();
  await p.waitForSelector('.modal--import');
  await p.setInputFiles('#importFile', path.join(ROOT, 'tests', 'fixtures', 'import-chapters.txt'));
  await p.waitForFunction(() => document.querySelector('#importText')?.value.length > 40, null, { timeout: 6000 });
  await sleep(450);
  await p.locator('#importForm button[type="submit"]').click();
  await p.waitForFunction(() => {
    const s = window.__HEJIAN__.getState();
    return s.userArticles.length === 1 && s.analysisStatus === 'ready';
  }, null, { timeout: 9000 });
  // 等导入 toast 消失后再截图
  await sleep(3000);
  await p.screenshot({ path: path.join(OUT, '16-article-chapters.png'), fullPage: true });
  console.log('captured 16-article-chapters.png');

  await p.locator('.chapter-row').nth(2).click();
  await p.waitForSelector('.reader-card');
  await sleep(1200);
  await p.screenshot({ path: path.join(OUT, '17-chapter-reader.png'), fullPage: false });
  console.log('captured 17-chapter-reader.png');

  console.log('errors:', errors);
  await browser.close();
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
