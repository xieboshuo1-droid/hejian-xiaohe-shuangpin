#!/usr/bin/env node
/**
 * 鹤键 · 浏览器端到端回归测试
 *
 * 运行：
 *   cd tests/e2e
 *   pnpm install
 *   node run.cjs
 *
 * 需要 Microsoft Edge（默认路径如下，可用 EDGE_PATH 覆盖）。
 * 测试自带本地静态服务器，不依赖外部服务；会在末尾检查单文件离线版与移动端。
 */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..', '..');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FIX = path.join(ROOT, 'tests', 'fixtures');

const results = [];
let browser;
let server;
let baseUrl;
const allErrors = [];

function record(name, detail) {
  results.push({ name, detail });
  console.log('  ok  ' + name + (detail ? ' — ' + detail : ''));
}

async function test(name, fn) {
  try {
    const detail = await fn();
    record(name, detail || '');
  } catch (err) {
    results.push({ name, error: err });
    console.error('  FAIL ' + name + '\n       ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n       ') : err));
    throw err;
  }
}

function startServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === '/') pathname = '/index.html';
        const filePath = path.resolve(ROOT, '.' + pathname);
        if (!filePath.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const data = await fs.promises.readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const types = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'application/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.txt': 'text/plain; charset=utf-8',
          '.png': 'image/png',
          '.svg': 'image/svg+xml'
        };
        res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
        res.end(data);
      } catch (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
      }
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      server = srv;
      baseUrl = 'http://127.0.0.1:' + srv.address().port;
      resolve();
    });
  });
}

async function newPage(context, options) {
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (err) => allErrors.push('PAGEERROR: ' + err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') allErrors.push('CONSOLE: ' + msg.text());
  });
  if (options && options.url) await page.goto(options.url, { waitUntil: 'load' });
  return page;
}

function state(page) {
  return page.evaluate(() => window.__HEJIAN__.getState());
}

async function waitForState(page, predicate, arg) {
  await page.waitForFunction(
    ([fn, a]) => {
      const s = window.__HEJIAN__.getState();
      // eslint-disable-next-line no-new-func
      return new Function('s', 'a', 'return (' + fn + ')(s, a)')(s, a);
    },
    [predicate.toString(), arg === undefined ? null : arg],
    { timeout: 12000 }
  );
}

async function waitForResult(page) {
  await page.waitForSelector('.modal--result', { timeout: 8000 });
  await page.waitForTimeout(120);
}

function wrongKeyFor(key) {
  return key === 'q' ? 'w' : 'q';
}

async function answerCurrent(page, wrongFirst) {
  const cur = await page.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    if (!s.session || s.session.stage === 'ended') return null;
    return { keys: s.session.expectedKeys || [], key: s.session.expectedKeys && s.session.expectedKeys[0], stage: s.session.stage };
  });
  if (!cur || !cur.key) return false;
  if (wrongFirst) {
    await page.keyboard.press(wrongKeyFor(cur.key));
    await page.waitForTimeout(60);
  }
  for (const k of cur.keys) {
    await page.keyboard.press(k);
    await page.waitForTimeout(28);
  }
  return true;
}

async function finishDrill(page, total, alreadyDone) {
  let done = alreadyDone || 0;
  while (done < total) {
    const cur = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      if (!s.session || s.session.stage === 'ended') return null;
      return { key: s.session.expectedKeys && s.session.expectedKeys[0] };
    });
    if (!cur || !cur.key) break;
    await page.keyboard.press(cur.key);
    await page.waitForTimeout(24);
    done += 1;
  }
  await waitForResult(page);
}

async function closeResultToSetup(page) {
  await page.locator('.modal--result .btn--ghost').first().click();
  await page.waitForTimeout(250);
}

/** 记忆卡测试加速：把当前预览剩余时间压到 50ms，并等待进入回忆/句子。 */
async function accelerateMemoryPreview(page) {
  await page.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    const m = s.session && s.session.memory;
    if (m && m.phase === 'preview') {
      m.previewRemainingMs = 50;
      m.previewStartedAt = performance.now();
    }
  });
  await page.waitForFunction(() => {
    const s = window.__HEJIAN__.getState();
    return !s.session || !s.session.memory || s.session.memory.phase !== 'preview';
  }, null, { timeout: 6000 });
  await page.waitForTimeout(90);
}

/** 双韵母卡输入：连写；ü 用 v（等价写法，不依赖中文输入法）。 */
function memorySpelling(card) {
  const finals = Array.isArray(card.finals) && card.finals.length ? card.finals : [card.final];
  return finals.map((f) => String(f).replace(/ü/g, 'v')).join('');
}

/** 答对当前记忆卡：藏韵母时在输入框依次输入全部韵母，藏键位时按键。 */
async function answerMemoryCard(page) {
  const st = await state(page);
  const mem = st.session && st.session.memory;
  if (!mem || mem.phase !== 'recall') return;
  if (mem.hiddenRole === 'final') {
    await page.keyboard.type(memorySpelling(mem.card));
  } else {
    await page.keyboard.press(mem.card.key);
  }
  await page.waitForTimeout(180);
}

/** 答错反馈加速：把 3 秒正确答案等待压到 50ms，并等待回到同一张卡重打。 */
async function accelerateMemoryFeedback(page) {
  await page.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    const m = s.session && s.session.memory;
    if (m && m.phase === 'feedback') {
      m.feedbackRemainingMs = 50;
      m.feedbackStartedAt = performance.now();
    }
  });
  await page.waitForFunction(() => {
    const s = window.__HEJIAN__.getState();
    return !s.session || !s.session.memory || s.session.memory.phase !== 'feedback';
  }, null, { timeout: 6000 });
  await page.waitForTimeout(110);
}

/** 把已练卡写进当前会话的存档（只影响本页内存，用于精确控制复习/双韵母/句子测试）。 */
async function seedMemoryCards(page, except = []) {
  await page.evaluate((skip) => {
    const s = window.__HEJIAN__.getState();
    const d = window.__HEJIAN__.getMemoryData();
    const cards = {};
    d.deck.forEach((c) => {
      if (skip.indexOf(c.id) >= 0) return;
      cards[c.id] = {
        id: c.id, key: c.key, done: 1, firstTry: 1, errors: 0, attempts: 1,
        totalMs: 1000, bestMs: 1000, lastMs: 1000, lastAt: Date.now(),
        lastHidden: 'final', lastAccuracy: 100
      };
    });
    s.memoryArchive = {
      version: 2, cards, sentences: {}, wrongBook: {},
      totals: {
        sessions: 0, cards: 0, reviews: 0, newCards: 0, firstTry: 0, errors: 0, attempts: 0, totalMs: 0,
        sentences: 0, sentenceUnits: 0, sentenceFirstTry: 0, sentenceErrors: 0, sentenceAttempts: 0, sentenceTotalMs: 0
      },
      updatedAt: Date.now()
    };
  }, except);
}

/** 清空当前记忆卡会话与结果，回到待机（不刷新页面）。 */
async function resetMemorySession(page) {
  await page.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    s.session = null;
    s.result = null;
    s.modal = null;
    s.view = 'practice';
    s.ui.feedback = null;
  });
  await page.waitForTimeout(120);
}

/** 进入记忆卡模式，设为定数 20。 */
async function openMemorySetup(page) {
  await page.locator('[data-action="set-mode"][data-mode="memory"]').click();
  await page.waitForTimeout(220);
  await page.locator('[data-action="set-time-mode"][data-value="count"]').click();
  await page.waitForTimeout(70);
  await page.locator('[data-action="set-train-value"][data-kind="count"][data-value="20"]').click();
  await page.waitForTimeout(70);
}

/** 逐键完成当前句子（只按正确键）。 */
async function finishMemorySentence(page) {
  let guard = 0;
  while (guard < 160) {
    const st = await state(page);
    if (!st.session || st.session.memory.phase !== 'sentence') break;
    const key = st.session.expectedKeys[st.session.stepIndex];
    await page.keyboard.press('Shift+' + String(key).toUpperCase());
    await page.waitForTimeout(45);
    guard += 1;
  }
}

async function openSettings(page) {
  await page.locator('[data-action="open-settings"]').click();
  await page.waitForSelector('.modal--settings');
}

async function closeSettings(page) {
  await page.locator('.modal--settings [data-action="close-modal"]').click();
  await page.waitForTimeout(200);
}

(async () => {
  if (!fs.existsSync(EDGE)) {
    console.error('找不到 Microsoft Edge：' + EDGE + '\n可用 EDGE_PATH 指定浏览器可执行文件。');
    process.exit(2);
  }
  await startServer();
  browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await newPage(context, { url: baseUrl + '/' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title');
  await page.waitForTimeout(300);

  console.log('\n[1] 加载与首屏');
  await test('首屏渲染：标题、26 键键盘、引擎与内容', async () => {
    const info = await page.evaluate(() => ({
      title: document.title,
      h1: document.querySelector('.hero-title')?.innerText,
      keys: document.querySelectorAll('.key').length,
      engine: window.XHPinyin?.version,
      activeScope: document.querySelector('.scope-badge')?.innerText,
      tabs: Array.from(document.querySelectorAll('.mode-tab')).map((e) => e.innerText.split('\n')[0])
    }));
    assert.equal(info.engine, '1.0.0');
    assert.equal(info.keys, 26);
    assert.match(info.h1, /把双拼/);
    assert.match(info.activeScope, /全部 34 个韵母/);
    assert.deepEqual(info.tabs, ['韵母键位', '声母键位', '单字全码', '记忆卡']);
    return 'engine v' + info.engine + ' · 26 keys';
  });

  console.log('\n[2] 韵母键位：计时起点、纠错、暂停、定数结算');
  await page.locator('[data-action="set-time-mode"][data-value="count"]').click();
  await page.locator('[data-action="set-train-value"][data-kind="count"][data-value="20"]').first().click();
  await page.locator('[data-action="start-session"]').click();
  await page.waitForSelector('.prompt-card');

  await test('第一键前不计时；按错高亮正确键；纠错后继续', async () => {
    let st = await state(page);
    assert.equal(st.session.stage, 'ready');
    assert.equal(st.session.started, false);
    const target = st.session.current.target;
    const key = st.session.expectedKeys[0];
    await page.keyboard.press(wrongKeyFor(key));
    await page.waitForTimeout(90);
    st = await state(page);
    assert.equal(st.session.started, true);
    assert.equal(st.session.errors, 1);
    assert.equal(st.session.completed, 0);
    assert.equal(st.ui.feedback.kind, 'drill');
    assert.equal(st.ui.feedback.expectedKey, key);
    assert.equal(st.ui.targetKey, key);
    await page.keyboard.press(key);
    await page.waitForTimeout(120);
    st = await state(page);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.correctUnits, 0);
    return 'target ' + target + ' → ' + key;
  });

  await test('Esc 暂停停止计时，再按恢复；正确率按一次敲对计算', async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    let st = await state(page);
    assert.equal(st.session.stage, 'paused');
    assert.ok(await page.locator('.pause-card').count());
    const overlay = await page.locator('.pause-layer').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    assert.deepEqual(overlay, { x: 0, y: 0, w: 1440, h: 1000 });
    const frozen = st.session.elapsedMs;
    await page.waitForTimeout(300);
    st = await state(page);
    assert.equal(st.session.elapsedMs, frozen);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    st = await state(page);
    assert.equal(st.session.stage, 'running');
    return 'elapsed frozen at ' + Math.round(frozen) + 'ms';
  });

  await finishDrill(page, 20, 1);
  await test('定数 20 题自动结算：20 题、5% 错误率、记录保存', async () => {
    const st = await state(page);
    assert.equal(st.result.completed, 20);
    assert.equal(st.result.correctUnits, 19);
    assert.equal(st.result.accuracy, 95);
    assert.equal(st.result.saved, true);
    assert.equal(st.history.length, 1);
    assert.equal(st.result.mistakes.length, 1);
    assert.equal(st.result.reason, 'count');
    return 'accuracy 95% · speed ' + st.result.speed + ' 题/分';
  });
  await closeResultToSetup(page);

  console.log('\n[3] 自动跳过模式与计时到点');
  await openSettings(page);
  await page.locator('[data-action="set-error-mode"][data-value="skip"]').click();
  await page.waitForTimeout(120);
  await closeSettings(page);
  await page.locator('[data-action="start-session"]').click();
  await page.waitForSelector('.prompt-card');
  await test('自动跳过：错键立即计错并跳到下一题', async () => {
    let st = await state(page);
    const key = st.session.expectedKeys[0];
    const oldTarget = st.session.current.target;
    await page.keyboard.press(wrongKeyFor(key));
    await page.waitForTimeout(70);
    st = await state(page);
    assert.equal(st.session.errors, 1);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.correctUnits, 0);
    assert.equal(st.session.locked, true);
    assert.equal(st.ui.feedback.action, 'skip');
    await page.waitForTimeout(470);
    st = await state(page);
    assert.equal(st.session.locked, false);
    assert.notEqual(st.session.current.target, oldTarget);
    return oldTarget + ' skipped → ' + st.session.current.target;
  });
  await finishDrill(page, 20, 1);
  await test('自动跳过结算：19/20 一次正确', async () => {
    const st = await state(page);
    assert.equal(st.result.completed, 20);
    assert.equal(st.result.accuracy, 95);
    assert.equal(st.result.errors, 1);
    assert.equal(st.result.saved, true);
    return 'accuracy 95%';
  });
  await closeResultToSetup(page);
  await openSettings(page);
  await page.locator('[data-action="set-error-mode"][data-value="correct"]').click();
  await page.waitForTimeout(100);
  await closeSettings(page);
  await page.locator('[data-action="set-time-mode"][data-value="timed"]').click();
  await page.locator('[data-action="set-train-value"][data-kind="timed"][data-value="30"]').first().click();
  await page.locator('[data-action="start-session"]').click();
  await page.waitForSelector('.prompt-card');
  await test('计时到点自动结算（缩短限时验证）', async () => {
    await page.evaluate(() => { window.__HEJIAN__.getState().session.limitSec = 1; });
    const key = (await state(page)).session.expectedKeys[0];
    await page.keyboard.press(key);
    await page.waitForTimeout(1400);
    await waitForResult(page);
    const st = await state(page);
    assert.equal(st.result.reason, 'time');
    assert.equal(st.result.timed, true);
    assert.equal(st.result.durationSec, 1);
    assert.equal(st.result.completed, 1);
    return 'duration 1s · saved=' + st.result.saved;
  });
  await closeResultToSetup(page);

  console.log('\n[4] 声母 / 单字全码');
  await test('声母 23 键：特殊声母映射与首键判定', async () => {
    await page.locator('[data-action="set-mode"][data-mode="initial"]').click();
    await page.waitForTimeout(150);
    assert.match(await page.locator('.scope-badge').innerText(), /全部 23 个声母/);
    await page.locator('[data-action="start-session"]').click();
    await page.waitForSelector('.prompt-card');
    const st = await state(page);
    const map = await page.evaluate(() => window.XHScheme.INITIAL_TO_KEY);
    assert.equal(st.session.expectedKeys[0], map[st.session.current.target]);
    await answerCurrent(page);
    await page.locator('[data-action="end-session"]').click();
    await waitForResult(page);
    const r = await state(page);
    assert.equal(r.result.completed, 1);
    assert.equal(r.result.accuracy, 100);
    await closeResultToSetup(page);
    return 'target ' + st.session.current.target + ' → ' + st.session.expectedKeys[0];
  });

  await test('单字全码：两键槽位、拼音与 400 字题库', async () => {
    await page.locator('[data-action="set-mode"][data-mode="char"]').click();
    await page.waitForTimeout(150);
    await page.locator('[data-action="start-session"]').click();
    await page.waitForSelector('.prompt-card--char');
    const st = await state(page);
    assert.equal(st.session.pool.length, 400);
    assert.equal(st.session.expectedKeys.length, 2);
    assert.equal(st.session.current.code, st.session.expectedKeys.join(''));
    assert.ok(st.session.current.pinyin);
    await page.keyboard.press(st.session.expectedKeys[0]);
    await page.waitForTimeout(80);
    const mid = await state(page);
    assert.equal(mid.session.stepIndex, 1);
    await page.keyboard.press(st.session.expectedKeys[1]);
    await page.waitForTimeout(180);
    const after = await state(page);
    assert.equal(after.session.completed, 1);
    assert.equal(after.session.correctUnits, 1);
    await page.locator('[data-action="end-session"]').click();
    await waitForResult(page);
    await closeResultToSetup(page);
    return st.session.current.char + ' ' + st.session.current.pinyin + ' → ' + st.session.current.code;
  });

  console.log('\n[5] 训练报告、热力图与弱键专练');
  await test('训练报告：统计卡、热力图、最近记录', async () => {
    await page.locator('.nav__item[data-view="report"]').click();
    await page.waitForTimeout(450);
    const info = await page.evaluate(() => ({
      cards: Array.from(document.querySelectorAll('.stat-card')).map((e) => e.innerText.replace(/\n+/g, ' | ')),
      heatKeys: document.querySelectorAll('.keyboard--report .key').length,
      rows: document.querySelectorAll('.session-table tbody tr').length,
      h1: document.querySelector('.hero-title')?.innerText
    }));
    assert.equal(info.cards.length, 4);
    assert.equal(info.heatKeys, 26);
    assert.ok(info.rows >= 5);
    assert.match(info.h1, /每一次敲击/);
    return info.rows + ' recent sessions · 26 heat keys';
  });

  await test('弱键推荐与一键弱键专练（使用种子历史验证阈值与筛选）', async () => {
    await page.evaluate(() => {
      const now = Date.now();
      const keyStats = { k: { attempts: 6, errors: 4 }, l: { attempts: 5, errors: 3 }, q: { attempts: 8, errors: 1 } };
      const entry = {
        id: 'seed-weak', ts: now, mode: 'final', modeLabel: '韵母键位', title: '', scopeLabel: '全部 34 个韵母',
        durationSec: 45, completed: 24, correctUnits: 17, accuracy: 70.8, speed: 32, speedUnit: '题/分', errors: 7, keystrokes: 31,
        kps: 0.7, bestCombo: 5, errorMode: 'correct', timed: true, limitSec: 45, countTarget: null, articleId: null, articleTitle: '',
        articleCompleted: false, articleTotal: 0, wrongKeys: { g: 4, h: 3 }, keyStats,
        roleStats: { initial: {}, final: keyStats, zero: {} }, mistakes: []
      };
      const h = JSON.parse(localStorage.getItem('hejian.history.v1') || '[]');
      h.unshift(entry);
      localStorage.setItem('hejian.history.v1', JSON.stringify(h));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    await page.locator('.nav__item[data-view="report"]').click();
    await page.waitForTimeout(450);
    const weak = await page.evaluate(() => Array.from(document.querySelectorAll('.weak-item')).map((e) => e.innerText.replace(/\n+/g, ' | ')));
    assert.ok(weak.length >= 2);
    assert.ok(weak.some((w) => /K/.test(w)), 'K 应进入弱键推荐');
    assert.ok(await page.locator('[data-action="practice-weak"][data-role="final"]').count());
    await page.locator('[data-action="practice-weak"][data-role="final"]').click();
    await page.waitForSelector('.prompt-card');
    const st = await state(page);
    assert.equal(st.view, 'practice');
    assert.equal(st.session.mode, 'final');
    assert.ok(['k', 'l', 'q'].every((k) => st.practice.focusKeys.includes(k)));
    assert.match(st.session.scopeLabel, /弱键专练/);
    assert.ok(st.session.pool.every((p) => st.practice.focusKeys.includes(p.expectedKey)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(220);
    await page.locator('[data-action="clear-focus"]').click();
    await page.waitForTimeout(200);
    await page.locator('.nav__item[data-view="practice"]').click();
    await page.waitForTimeout(150);
    await page.locator('[data-action="set-mode"][data-mode="final"]').click();
    await page.waitForTimeout(150);
    return weak.slice(0, 3).map((w) => w.split(' | ')[0] + ' ' + w.split(' | ')[2]).join(', ');
  });

  console.log('\n[6] 文章跟打、进度保存与 TXT 导入');
  await page.locator('.nav__item[data-view="articles"]').click();
  await page.waitForFunction(() => window.__HEJIAN__.getState().analysisStatus === 'ready', null, { timeout: 12000 });
  await page.waitForTimeout(150);
  await test('文章库：内置文章解析、段落与进度', async () => {
    const info = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return {
        units: s.selectedAnalysis.analysis.units.length,
        paragraphs: s.selectedAnalysis.analysis.paragraphs.length,
        articles: document.querySelectorAll('.article-item').length,
        title: document.querySelector('.detail-title')?.innerText
      };
    });
    assert.equal(info.articles, 4);
    assert.equal(info.units, 204);
    assert.equal(info.paragraphs, 3);
    assert.equal(info.title, '两键之间的节奏');
    return info.title + ' · ' + info.units + ' 字 / ' + info.paragraphs + ' 段';
  });

  await test('文章跟打：错键提示、进度落盘、中途结束与继续', async () => {
    await page.locator('[data-action="start-article"]').first().click();
    await page.waitForSelector('.reader-card');
    let st = await state(page);
    assert.equal(st.session.stage, 'ready');
    assert.equal(st.session.current.char, '初');
    assert.equal(st.session.current.code, 'iu');
    const firstKey = st.session.expectedKeys[0];
    await page.keyboard.press(wrongKeyFor(firstKey));
    await page.waitForTimeout(100);
    st = await state(page);
    assert.equal(st.ui.feedback.kind, 'mapping');
    assert.equal(st.ui.feedback.roleLabel, '声母');
    assert.equal(st.ui.feedback.label, 'ch');
    await page.keyboard.press(firstKey);
    await page.waitForTimeout(70);
    await page.keyboard.press(st.session.expectedKeys[1]);
    await page.waitForTimeout(180);
    await answerCurrent(page);
    await page.waitForTimeout(180);
    st = await state(page);
    assert.equal(st.session.completed, 2);
    assert.equal(st.session.article.currentIndex, 2);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('hejian.progress.v1'))['sample-xiaohe-rhythm'].index), 2);
    await page.locator('[data-action="end-session"]').click();
    await waitForResult(page);
    st = await state(page);
    assert.equal(st.result.mode, 'article');
    assert.equal(st.result.articleCompleted, false);
    assert.equal(st.result.articleCurrentIndex, 2);
    assert.equal(st.result.saved, true);
    await page.locator('.modal--result .btn--ghost').first().click();
    await page.waitForTimeout(300);
    assert.match(await page.locator('.detail-progress').innerText(), /已练 2 \/ 204 字/);
    await page.locator('[data-action="start-article"]').first().click();
    await page.waitForSelector('.reader-card');
    const resumed = await state(page);
    assert.equal(resumed.session.article.currentIndex, 2);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    assert.equal((await state(page)).session, null);
    return 'saved index 2/204; resumed at 2';
  });

  await test('TXT 导入（UTF-8）：编码、标题、首字、置顶与删除', async () => {
    await page.locator('[data-action="open-import"]').first().click();
    await page.waitForSelector('.modal--import');
    await page.setInputFiles('#importFile', path.join(FIX, 'import-utf8.txt'));
    await page.waitForFunction(() => document.querySelector('#importText')?.value.length > 300, null, { timeout: 6000 });
    const loaded = await page.evaluate(() => ({
      title: document.querySelector('#importTitleInput')?.value,
      meta: document.querySelector('#importFileMeta')?.innerText,
      count: document.querySelector('#importCount')?.innerText
    }));
    assert.match(loaded.meta, /UTF-8/);
    assert.equal(loaded.title, 'import-utf8');
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.length === 1 && s.analysisStatus === 'ready';
    }, null, { timeout: 8000 });
    await page.waitForTimeout(150);
    const info = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return {
        user: s.userArticles.length,
        list: Array.from(document.querySelectorAll('.article-item h3')).map((e) => e.innerText),
        detail: document.querySelector('.detail-title')?.innerText,
        first: s.selectedAnalysis.analysis.units[0],
        selected: s.selectedArticleId
      };
    });
    assert.equal(info.detail, 'import-utf8');
    assert.equal(info.list[0], 'import-utf8');
    assert.equal(info.first.char, '键');
    assert.equal(info.first.code, 'jm');
    await page.locator('[data-action="delete-article"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({ user: window.__HEJIAN__.getState().userArticles.length, detail: document.querySelector('.detail-title')?.innerText }));
    assert.equal(after.user, 0);
    assert.notEqual(after.detail, 'import-utf8');
    return info.first.char + ' ' + info.first.pinyin + ' → ' + info.first.code + '; imported then deleted';
  });

  await test('TXT 导入（GBK / UTF-16）与多音字上下文', async () => {
    for (const [file, encoding] of [['import-gbk.txt', 'GB18030'], ['import-utf16le.txt', 'UTF-16 LE']]) {
      await page.locator('[data-action="open-import"]').first().click();
      await page.waitForSelector('.modal--import');
      await page.setInputFiles('#importFile', path.join(FIX, file));
      await page.waitForFunction(() => document.querySelector('#importText')?.value.length > 300, null, { timeout: 6000 });
      const info = await page.evaluate(() => ({
        start: document.querySelector('#importText')?.value.slice(0, 20),
        meta: document.querySelector('#importFileMeta')?.innerText
      }));
      assert.equal(info.start, '键盘上的早晨\n\n清晨六点，城市还没有完全');
      assert.match(info.meta, new RegExp(encoding));
      await page.locator('.modal--import [data-action="close-modal"]').first().click();
      await page.waitForTimeout(180);
    }
    return 'GB18030 & UTF-16 LE decode ok';
  });

  await test('导入校验：空内容、纯英文（不再限制字数）', async () => {
    await page.locator('[data-action="open-import"]').first().click();
    await page.waitForSelector('.modal--import');
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForTimeout(120);
    assert.match(await page.locator('#importError').innerText(), /请先选择 TXT 文件/);
    await page.fill('#importText', 'Hello world, this is English only.');
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForTimeout(120);
    assert.match(await page.locator('#importError').innerText(), /没有可练习的汉字/);
    await page.locator('.modal--import [data-action="close-modal"]').first().click();
    await page.waitForTimeout(180);
    return 'empty / English-only blocked; large novels handled in the 1.3M test';
  });

  await test('拖拽 TXT 打开导入窗并预填；零声母与规范 ü 全篇完成', async () => {
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['爱安全昂。鱼去居需，月元云。女绿略。'], '零声母与 ü.txt', { type: 'text/plain' }));
      document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await page.waitForSelector('.modal--import');
    const draft = await page.evaluate(() => ({
      title: document.querySelector('#importTitleInput')?.value,
      text: document.querySelector('#importText')?.value
    }));
    assert.equal(draft.title, '零声母与 ü');
    assert.match(draft.text, /^爱安全昂/);
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === '零声母与 ü') && s.analysisStatus === 'ready';
    }, null, { timeout: 8000 });
    await page.waitForTimeout(150);
    const units = await page.evaluate(() => window.__HEJIAN__.getState().selectedAnalysis.analysis.units.map((u) => [u.char, u.code, u.zeroInitial]));
    assert.deepEqual(units.map((u) => u[1]), ['ai', 'an', 'qr', 'ah', 'yu', 'qu', 'ju', 'xu', 'yt', 'yr', 'yy', 'nv', 'lv', 'lt']);
    await page.locator('[data-action="start-article"]').first().click();
    await page.waitForSelector('.reader-card');
    let st = await state(page);
    assert.equal(st.session.current.char, '爱');
    assert.equal(st.session.current.code, 'ai');
    assert.equal(st.session.current.zeroInitial, true);
    assert.deepEqual(st.session.stepRoles, ['zero', 'final']);
    assert.deepEqual(await page.locator('.dock-slots .slot-group__label').allInnerTexts(), ['零声母', '韵母']);
    await page.keyboard.press('q');
    await page.waitForTimeout(100);
    st = await state(page);
    assert.equal(st.ui.feedback.kind, 'literal');
    assert.equal(st.ui.feedback.roleLabel, '零声母');
    await page.keyboard.press('a');
    await page.waitForTimeout(60);
    await page.keyboard.press('i');
    await page.waitForTimeout(180);
    st = await state(page);
    assert.equal(st.session.completed, 1);
    const rest = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return s.session.article.units.slice(s.session.article.currentIndex).map((u) => u.code);
    });
    for (const code of rest) {
      for (const ch of code) await page.keyboard.press(ch);
    }
    await waitForResult(page);
    st = await state(page);
    assert.equal(st.result.articleCompleted, true);
    assert.equal(st.result.articleTotal, 14);
    assert.equal(st.result.completed, 14);
    assert.equal(await page.locator('.result-head h2').innerText(), '这一篇，练完了。');
    assert.equal(await page.locator('.result-seal').innerText(), '成篇');
    await page.locator('.modal--result .btn--ghost').first().click();
    await page.waitForTimeout(350);
    await page.locator('[data-action="delete-article"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(500);
    return '14 chars completed; 爱 ai → 鱼 yu / 去 qu / 居 ju / 需 xu / 女 nv / 绿 lv / 略 lt';
  });

  await test('60,000 字符长文导入、解析、展示与“清空导入文章”', async () => {
    await page.locator('[data-action="open-import"]').first().click();
    await page.waitForSelector('.modal--import');
    const t0 = Date.now();
    await page.setInputFiles('#importFile', path.join(FIX, 'import-long.txt'));
    await page.waitForFunction(() => document.querySelector('#importText')?.value.length === 60000, null, { timeout: 12000 });
    assert.equal(await page.locator('#importCount').innerText(), '60,000 字符');
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === 'import-long') && s.analysisStatus === 'ready';
    }, null, { timeout: 20000 });
    const readyMs = Date.now() - t0;
    await page.waitForTimeout(200);
    const info = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      const a = s.selectedAnalysis.analysis;
      return { units: a.units.length, paragraphs: a.paragraphs.length, title: document.querySelector('.detail-title')?.innerText, len: s.userArticles[0].text.length };
    });
    assert.equal(info.len, 60000);
    assert.equal(info.title, 'import-long');
    assert.ok(info.units > 40000, '长文应有足够多练习单元');
    assert.ok(info.paragraphs > 100);
    await page.locator('[data-action="open-settings"]').click();
    await page.waitForSelector('.modal--settings');
    await page.locator('[data-action="ask-clear-articles"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      return { user: s.userArticles.length, list: document.querySelectorAll('.article-item').length, modal: s.modal?.type, progressKeys: Object.keys(s.progress) };
    });
    assert.equal(after.user, 0);
    assert.equal(after.list, 4);
    assert.equal(after.modal, 'settings');
    assert.ok(after.progressKeys.every((k) => !k.startsWith('user-')), '导入文章的进度应一并清除');
    await closeSettings(page);
    return info.units.toLocaleString('zh-CN') + ' units / ' + info.paragraphs + ' paragraphs; ready in ' + readyMs + 'ms; cleared all imports';
  });

  await test('TXT 章节识别：导入小说、按章阅读跟打、整章阅读窗与下一章', async () => {
    await page.locator('.nav__item[data-view="articles"]').click();
    await page.waitForTimeout(250);
    await page.locator('[data-action="open-import"]').first().click();
    await page.waitForSelector('.modal--import');
    await page.setInputFiles('#importFile', path.join(FIX, 'import-chapters.txt'));
    await page.waitForFunction(() => document.querySelector('#importText')?.value.length > 40, null, { timeout: 6000 });
    await page.waitForTimeout(450);
    assert.match(await page.locator('#importChapterHint').innerText(), /识别到 5 章/);
    assert.match(await page.locator('#importChapterHint').innerText(), /按章节阅读跟打/);
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === 'import-chapters') && s.analysisStatus === 'ready';
    }, null, { timeout: 9000 });
    await page.waitForTimeout(350);
    const imported = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      const a = s.userArticles.find((x) => x.title === 'import-chapters');
      return {
        id: a.id,
        chapters: a.chapters.map((c) => ({ id: c.id, title: c.title, start: c.start, end: c.end })),
        rows: Array.from(document.querySelectorAll('.chapter-row__main strong')).map((e) => e.innerText),
        primary: document.querySelector('.article-detail .btn--primary')?.innerText,
        hasList: !!document.querySelector('.chapter-list')
      };
    });
    assert.equal(imported.chapters.length, 5);
    assert.equal(imported.chapters.map((c) => c.title).join('|'), ['开篇', '第一章 出发', '第2章 灯塔', '第三章 归航', '番外 清晨'].join('|'));
    assert.equal(imported.rows.join('|'), imported.chapters.map((c) => c.title).join('|'));
    assert.equal(imported.hasList, true);
    assert.match(imported.primary, /开始阅读/);
    assert.ok(imported.chapters.every((c) => c.end > c.start));

    // 点“第一章 出发”开始；整章正文在阅读窗中，章节标题不参与跟打。
    await page.locator('.chapter-row').nth(1).click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(280);
    let st = await state(page);
    assert.equal(st.session.mode, 'article');
    assert.equal(st.session.article.chapterTitle, '第一章 出发');
    assert.equal(st.session.article.chapterIndex, 1);
    assert.equal(st.session.article.chapterCount, 5);
    assert.equal(st.session.article.totalUnits, 11);
    assert.equal(st.session.article.currentIndex, 0);
    assert.equal(st.session.current.char, '船');
    assert.equal(await page.locator('.reader-title').innerText(), '第一章 出发');
    assert.match(await page.locator('.reader-kicker').innerText(), /第 2 \/ 5 章/);
    assert.match(await page.locator('.reader-kicker').innerText(), /《import-chapters》/i);
    assert.equal(await page.locator('.reader-body.reader-body--chapter').count(), 1);
    assert.equal(await page.locator('.reader-p').count(), 1);
    const chapter1Body = await page.locator('.reader-body').innerText();
    assert.match(chapter1Body, /船慢慢离开岸边，海风很轻。/);
    assert.doesNotMatch(chapter1Body, /第一章 出发/);
    assert.equal(await page.locator('.reader-char.is-current').innerText(), '船');

    // 读一个字：章节进度立即落盘（按章记录）
    await answerCurrent(page);
    await page.waitForTimeout(150);
    st = await state(page);
    const articleId = st.session.article.id;
    assert.equal(st.session.article.currentIndex, 1);
    assert.equal(st.session.completed, 1);
    assert.equal(st.progress[articleId].chapters['ch-2'].index, 1);
    assert.equal(st.progress[articleId].chapters['ch-2'].totalUnits, 11);
    assert.equal(st.progress[articleId].chapterId, 'ch-2');
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('hejian.progress.v1')))[articleId].chapters['ch-2'].index, 1);

    // 读完本章
    let guard = 0;
    while (guard < 80) {
      st = await state(page);
      if (!st.session || st.result) break;
      await answerCurrent(page);
      await page.waitForTimeout(40);
      guard += 1;
    }
    await waitForResult(page);
    await page.waitForTimeout(300);
    st = await state(page);
    assert.equal(st.result.mode, 'article');
    assert.equal(st.result.articleCompleted, true);
    assert.equal(st.result.chapterId, 'ch-2');
    assert.equal(st.result.chapterTitle, '第一章 出发');
    assert.equal(st.result.chapterIndex, 1);
    assert.equal(st.result.chapterCount, 5);
    assert.equal(st.result.bookCompleted, false);
    assert.equal(st.result.nextChapterId, 'ch-3');
    assert.equal(st.result.nextChapterTitle, '第2章 灯塔');
    assert.equal(await page.locator('.result-head h2').innerText(), '这一章，练完了。');
    assert.equal(await page.locator('.result-seal').innerText(), '成章');
    assert.match(await page.locator('.modal--result').innerText(), /第 2 \/ 5 章「第一章 出发」/);
    assert.match(await page.locator('.modal--result').innerText(), /本章完成/);
    const actions = await page.locator('.result-actions .btn').allInnerTexts();
    assert.ok(actions.some((t) => /下一章/.test(t)));
    assert.ok(actions.some((t) => /重练本章/.test(t)));
    assert.ok(actions.some((t) => /章节列表/.test(t)));

    // 下一章：整章正文（两段）都在阅读窗里
    await page.locator('[data-action="next-chapter"]').click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(280);
    st = await state(page);
    assert.equal(st.session.article.chapterTitle, '第2章 灯塔');
    assert.equal(st.session.article.chapterIndex, 2);
    assert.equal(st.session.article.totalUnits, 24);
    assert.equal(st.session.article.currentIndex, 0);
    assert.equal(st.session.current.char, '远');
    assert.equal(await page.locator('.reader-title').innerText(), '第2章 灯塔');
    assert.equal(await page.locator('.reader-body.reader-body--chapter').count(), 1);
    assert.equal(await page.locator('.reader-p').count(), 2, '整章阅读窗应显示本章两段正文');
    const chapter2Body = await page.locator('.reader-body').innerText();
    assert.match(chapter2Body, /远处的灯塔亮了起来/);
    assert.match(chapter2Body, /海面很黑，只有灯塔的光/);
    assert.doesNotMatch(chapter2Body, /第2章 灯塔/);
    assert.equal(await page.locator('.reader-char.is-current').innerText(), '远');
    return '5 chapters · 第一章 11 字读完 → 下一章 2 段 / 24 字';
  });

  await test('章节进度：读完章、进行中章、继续阅读、重读与章节列表', async () => {
    // 当前在第 2 章开头；读 1 个字后结束，检查“章节列表 / 继续本章”
    let st = await state(page);
    assert.equal(st.session.article.chapterTitle, '第2章 灯塔');
    await answerCurrent(page);
    await page.waitForTimeout(140);
    await page.locator('[data-action="end-session"]').click();
    await waitForResult(page);
    await page.waitForTimeout(280);
    st = await state(page);
    assert.equal(st.result.mode, 'article');
    assert.equal(st.result.articleCompleted, false);
    assert.equal(st.result.chapterId, 'ch-3');
    assert.equal(st.result.chapterIndex, 2);
    assert.equal(st.result.articleCurrentIndex, 1);
    const actions = await page.locator('.result-actions .btn').allInnerTexts();
    assert.ok(actions.some((t) => /继续本章/.test(t)));
    assert.ok(actions.some((t) => /章节列表/.test(t)));
    await page.locator('.result-actions [data-action="close-result"]').click();
    await page.waitForTimeout(400);
    st = await state(page);
    const articleId = Object.keys(st.progress).find((id) => id.startsWith('user-') && st.progress[id].chapters && st.progress[id].chapters['ch-3']);
    assert.ok(articleId);
    const detail = await page.evaluate(() => ({
      title: document.querySelector('.detail-title')?.innerText,
      progress: document.querySelector('.detail-progress')?.innerText,
      primary: document.querySelector('.article-detail .btn--primary')?.innerText,
      rows: Array.from(document.querySelectorAll('.chapter-row')).map((row) => ({ text: row.innerText, cls: row.className }))
    }));
    assert.equal(detail.title, 'import-chapters');
    assert.match(detail.progress, /已读 1 \/ 5 章 · 12 \/ 62 字/);
    assert.match(detail.primary, /继续读 · 第 3 章/);
    assert.equal(detail.rows.length, 5);
    assert.match(detail.rows[1].text, /第一章 出发[\s\S]*已读完/);
    assert.match(detail.rows[2].text, /第2章 灯塔[\s\S]*已练 1 \/ 24 字/);
    assert.match(detail.rows[2].cls, /is-active/);

    // 刷新后：章节列表、逐章进度与“继续阅读”都应保留
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    await page.locator('.nav__item[data-view="articles"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === 'import-chapters' && a.chapters && a.chapters.length === 5) &&
        s.analysisStatus === 'ready';
    }, null, { timeout: 9000 });
    await page.waitForTimeout(350);
    const afterReload = await page.evaluate(() => ({
      title: document.querySelector('.detail-title')?.innerText,
      progress: document.querySelector('.detail-progress')?.innerText,
      primary: document.querySelector('.article-detail .btn--primary')?.innerText,
      rows: Array.from(document.querySelectorAll('.chapter-row')).map((row) => row.innerText.replace(/\n+/g, ' | '))
    }));
    assert.equal(afterReload.title, 'import-chapters');
    assert.match(afterReload.progress, /已读 1 \/ 5 章 · 12 \/ 62 字/);
    assert.match(afterReload.primary, /继续读 · 第 3 章/);
    assert.equal(afterReload.rows.length, 5);
    assert.match(afterReload.rows[1], /已读完/);
    assert.match(afterReload.rows[2], /已练 1 \/ 24 字/);
    const persisted = await page.evaluate((id) => {
      const p = JSON.parse(localStorage.getItem('hejian.progress.v1') || '{}')[id];
      const a = JSON.parse(localStorage.getItem('hejian.articles.v1') || '[]').find((x) => x.title === 'import-chapters');
      return { chapterIndex: p.chapters['ch-3'].index, completed: p.chapters['ch-2'].completed, savedChapters: a.chapters.length };
    }, articleId);
    assert.equal(persisted.chapterIndex, 1);
    assert.equal(persisted.completed, true);
    assert.equal(persisted.savedChapters, 5);

    // 点进行中的第 3 章 → 从第 2 个字继续
    await page.locator('.chapter-row').nth(2).click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(260);
    st = await state(page);
    assert.equal(st.session.article.chapterTitle, '第2章 灯塔');
    assert.equal(st.session.article.currentIndex, 1);
    assert.equal(st.session.current.char, '处');
    assert.equal(await page.locator('.reader-char.is-current').innerText(), '处');

    // 刚进入章节尚未输入时“退出”= 返回章节列表（不产生结算）
    await page.locator('[data-action="end-session"]').click();
    await page.waitForTimeout(350);
    assert.equal((await state(page)).session, null);
    assert.equal(await page.locator('.chapter-row').count(), 5);

    // 点已读完的第 1 章“开篇” → 从本章开头重读（不会重置其他章节进度）
    await page.locator('.chapter-row').nth(0).click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(240);
    st = await state(page);
    assert.equal(st.session.article.chapterTitle, '开篇');
    assert.equal(st.session.article.chapterIndex, 0);
    assert.equal(st.session.article.currentIndex, 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(240);
    assert.equal((await state(page)).session, null);
    const after = await state(page);
    assert.equal(after.progress[articleId].chapters['ch-2'].completed, true);
    assert.equal(after.progress[articleId].chapters['ch-3'].index, 1);

    // 清理测试文章
    await page.locator('[data-action="delete-article"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(450);
    assert.ok(!(await state(page)).userArticles.some((a) => a.title === 'import-chapters'));
    return 'completed chapter 1 · partial chapter 2 resumes at 处 · re-read completed chapter';
  });

  await test('1.3M 字整本小说：无字数上限、按章懒解析、自动存档与重载恢复', async () => {
    await page.locator('.nav__item[data-view="articles"]').click();
    await page.waitForTimeout(250);
    const para = '海风吹过码头，船灯慢慢亮起来。\n';
    let novel = '';
    let n = 1;
    while (novel.length < 1300000) {
      novel += '第' + n + '章 远航' + n + '\n' + para.repeat(660) + '\n';
      n += 1;
    }
    const chapterCount = n - 1;
    assert.ok(novel.length > 1300000, '生成的小说应超过 130 万字符');
    await page.locator('[data-action="open-import"]').first().click();
    await page.waitForSelector('.modal--import');
    await page.setInputFiles('#importFile', { name: '长篇小说.txt', mimeType: 'text/plain', buffer: Buffer.from(novel, 'utf8') });
    await page.waitForFunction(() => (document.querySelector('#importText')?.value.length || 0) > 1000000, null, { timeout: 20000 });
    await page.waitForTimeout(450);
    assert.match(await page.locator('#importChapterHint').innerText(), new RegExp('识别到 ' + chapterCount + ' 章'));
    const t0 = Date.now();
    await page.locator('#importForm button[type="submit"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === '长篇小说') && s.analysisStatus === 'ready';
    }, null, { timeout: 20000 });
    const importMs = Date.now() - t0;
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      const a = s.userArticles.find((x) => x.title === '长篇小说');
      let stored = null;
      try {
        const raw = JSON.parse(localStorage.getItem('hejian.articles.v1') || '[]');
        const hit = raw.find((x) => x.id === a.id);
        stored = hit ? { textLength: hit.text.length, chapters: hit.chapters && hit.chapters.length } : null;
      } catch (e) { stored = { error: String(e) }; }
      return {
        id: a.id,
        textLength: a.text.length,
        chapters: a.chapters.length,
        stored,
        rows: document.querySelectorAll('.chapter-row').length,
        selectedAnalysis: !!s.selectedAnalysis,
        analysisStatus: s.analysisStatus,
        detail: document.querySelector('.detail-title')?.innerText,
        progress: document.querySelector('.detail-progress')?.innerText
      };
    });
    assert.ok(info.textLength > 1300000, '导入文本应超过 130 万字符，实际 ' + info.textLength);
    assert.equal(info.chapters, chapterCount);
    assert.equal(info.rows, chapterCount);
    assert.equal(info.selectedAnalysis, false, '章节小说不应在导入时做整篇分析');
    assert.equal(info.analysisStatus, 'ready');
    assert.equal(info.detail, '长篇小说');
    assert.ok(info.stored && info.stored.textLength === info.textLength, '整本小说应自动写入本地存档');
    assert.equal(info.stored.chapters, chapterCount);
    assert.match(info.progress, new RegExp('共 ' + chapterCount + ' 章'));
    assert.ok(importMs < 15000, '130 万字导入与存档应远快于整篇分析，实际 ' + importMs + 'ms');

    // 自动存档：刷新后整本小说、章节列表都回来，仍不做整篇分析
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    await page.locator('.nav__item[data-view="articles"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === '长篇小说' && a.text.length > 1300000) &&
        document.querySelector('.detail-title')?.innerText === '长篇小说' && s.analysisStatus === 'ready';
    }, null, { timeout: 20000 });
    await page.waitForTimeout(350);
    const reloaded = await page.evaluate(() => {
      const s = window.__HEJIAN__.getState();
      const a = s.userArticles.find((x) => x.title === '长篇小说');
      return { textLength: a.text.length, chapters: a.chapters.length, rows: document.querySelectorAll('.chapter-row').length, selectedAnalysis: !!s.selectedAnalysis };
    });
    assert.equal(reloaded.textLength, info.textLength);
    assert.equal(reloaded.chapters, chapterCount);
    assert.equal(reloaded.rows, chapterCount);
    assert.equal(reloaded.selectedAnalysis, false);

    // 打开第 2 章：只解析这一章；读 1 个字后逐章进度自动落盘
    await page.locator('.chapter-row').nth(1).click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(350);
    let st = await state(page);
    assert.equal(st.session.article.chapterTitle, '第2章 远航2');
    assert.equal(st.session.article.chapterIndex, 1);
    assert.ok(st.session.article.totalUnits > 8500 && st.session.article.totalUnits < 9000, '第 2 章约 8580 个跟打单位，实际 ' + st.session.article.totalUnits);
    assert.equal(st.session.current.char, '海');
    assert.equal(await page.locator('.reader-body.reader-body--chapter').count(), 1);
    assert.ok((await page.locator('.reader-p').count()) >= 660, '整章 660 段都应在阅读窗');
    assert.equal(st.selectedAnalysis, null, '开始章节后仍不应保留整篇分析');
    await answerCurrent(page);
    await page.waitForTimeout(180);
    st = await state(page);
    assert.equal(st.session.article.currentIndex, 1);
    assert.equal(st.progress[info.id].chapters['ch-2'].index, 1);
    assert.equal(st.progress[info.id].chapters['ch-2'].totalUnits, st.session.article.totalUnits);
    const savedProgress = await page.evaluate((id) => JSON.parse(localStorage.getItem('hejian.progress.v1') || '{}')[id], info.id);
    assert.equal(savedProgress.chapters['ch-2'].index, 1);

    // 刷新后：自动存档恢复章节与上次读到第 2 个字
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    await page.locator('.nav__item[data-view="articles"]').click();
    await page.waitForFunction(() => {
      const s = window.__HEJIAN__.getState();
      return s.userArticles.some((a) => a.title === '长篇小说' && a.text.length > 1300000) &&
        document.querySelector('.detail-title')?.innerText === '长篇小说' && s.analysisStatus === 'ready';
    }, null, { timeout: 20000 });
    await page.waitForTimeout(350);
    const restored = await page.evaluate(() => ({
      progress: document.querySelector('.detail-progress')?.innerText,
      primary: document.querySelector('.article-detail .btn--primary')?.innerText,
      row: document.querySelectorAll('.chapter-row')[1]?.innerText,
      storedText: (JSON.parse(localStorage.getItem('hejian.articles.v1') || '[]').find((a) => a.title === '长篇小说') || {}).text?.length
    }));
    assert.match(restored.progress, /已读 0 \/ \d+ 章/);
    assert.match(restored.primary, /继续读 · 第 2 章/);
    assert.match(restored.row, /已练 1 \//);
    assert.equal(restored.storedText, info.textLength);
    await page.locator('.chapter-row').nth(1).click();
    await page.waitForSelector('.reader-card');
    await page.waitForTimeout(300);
    st = await state(page);
    assert.equal(st.session.article.chapterTitle, '第2章 远航2');
    assert.equal(st.session.article.currentIndex, 1, '继续阅读应回到上次的第 2 个字');

    // 清理这部 130 万字测试小说，释放 localStorage
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    await page.locator('[data-action="delete-article"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(500);
    const cleaned = await page.evaluate(() => ({
      user: window.__HEJIAN__.getState().userArticles.length,
      stored: (localStorage.getItem('hejian.articles.v1') || '').length
    }));
    assert.ok(!(await state(page)).userArticles.some((a) => a.title === '长篇小说'));
    assert.ok(cleaned.stored < 100000, '删除大存档后本地文章数据应显著缩小，实际 ' + cleaned.stored);
    return '1.3M chars · ' + chapterCount + ' chapters · lazy parse · ' + importMs + 'ms import/save · reload + resume';
  });

  console.log('\n[7] 主题、设置与数据清理');
  await test('主题、键位提示持久化', async () => {
    await page.locator('.nav__item[data-view="practice"]').click();
    await page.waitForTimeout(200);
    const before = (await state(page)).settings.hints;
    await page.locator('.setup-card [data-action="toggle-setting"][data-setting="hints"]').click();
    await page.waitForTimeout(150);
    await page.locator('[data-action="toggle-theme"]').click();
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-title');
    const after = await state(page);
    assert.equal(after.settings.theme, 'dark');
    assert.equal(after.settings.hints, !before);
    await page.locator('[data-action="toggle-theme"]').click();
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    return 'theme + hints persisted across reload';
  });

  await test('清空训练记录（含确认与返回设置）', async () => {
    await openSettings(page);
    await page.locator('[data-action="ask-clear-history"]').click();
    await page.waitForSelector('.modal--confirm');
    await page.locator('[data-action="confirm-action"]').click();
    await page.waitForTimeout(250);
    const st = await state(page);
    assert.equal(st.history.length, 0);
    assert.equal(st.modal.type, 'settings');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('hejian.history.v1')).length), 0);
    await closeSettings(page);
    await page.locator('.nav__item[data-view="report"]').click();
    await page.waitForTimeout(300);
    assert.match(await page.locator('.empty-state h2').innerText(), /空白的一页/);
    return 'history cleared; report empty state';
  });

  await test('恢复默认设置', async () => {
    await openSettings(page);
    await page.locator('[data-action="reset-settings"]').click();
    await page.waitForTimeout(200);
    assert.deepEqual((await state(page)).settings, {
      theme: 'light',
      sound: true,
      hints: true,
      fingerHint: true,
      errorMode: 'correct'
    });
    await closeSettings(page);
    return 'defaults restored';
  });

  console.log('\n[8] 屏幕键盘、响应式与单文件离线版');
  await test('屏幕键盘：键位图点击查看、待机试键与点击作答', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await p.locator('.nav__item[data-view="keymap"]').click();
    await p.waitForTimeout(350);
    await p.locator('.key[data-key="v"]').click();
    await p.waitForTimeout(200);
    const detail = await p.locator('.key-detail').innerText();
    assert.match(detail, /V 键身兼三职/);
    assert.match(detail, /zh · ui \/ ü/);
    await p.locator('.nav__item[data-view="practice"]').click();
    await p.waitForTimeout(200);
    await p.locator('.key[data-key="l"]').click();
    await p.waitForTimeout(150);
    assert.equal((await state(p)).ui.previewKey, 'l');
    assert.match(await p.locator('.keyboard-preview').innerText(), /iang/);
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.prompt-card');
    const key = (await state(p)).session.expectedKeys[0];
    await p.locator('.key[data-key="' + key + '"]').click();
    await p.waitForTimeout(200);
    const st = await state(p);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.correctUnits, 1);
    assert.equal(st.session.started, true);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    if (await p.locator('.pause-card').count()) {
      await p.locator('.pause-card [data-action="end-session"]').click();
      await p.waitForTimeout(200);
    }
    await ctx.close();
    return 'keymap V detail; preview L; clicked ' + key.toUpperCase() + ' to answer';
  });

  await test('桌面 1366×768：练习 / 文章布局不产生纵向滚动', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.prompt-card');
    await p.waitForTimeout(200);
    const drill = await p.evaluate(() => ({ scrollH: document.documentElement.scrollHeight, innerH: innerHeight }));
    assert.equal(drill.scrollH, drill.innerH);
    await p.locator('[data-action="end-session"]').click();
    await p.waitForTimeout(200);
    await p.locator('.nav__item[data-view="articles"]').click();
    await p.waitForFunction(() => window.__HEJIAN__.getState().analysisStatus === 'ready', null, { timeout: 12000 });
    await p.locator('[data-action="start-article"]').first().click();
    await p.waitForSelector('.reader-card');
    await p.waitForTimeout(200);
    const article = await p.evaluate(() => ({ scrollH: document.documentElement.scrollHeight, innerH: innerHeight }));
    assert.equal(article.scrollH, article.innerH);
    await ctx.close();
    return '1366×768 drill & article fit viewport';
  });

  await test('移动端 390×844：无横向溢出，文章模式可用', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    let m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    assert.equal(m.w, m.c);
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.prompt-card');
    m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    assert.equal(m.w, m.c);
    await p.locator('[data-action="end-session"]').click();
    await p.waitForTimeout(200);
    await p.locator('.nav__item[data-view="articles"]').click();
    await p.waitForFunction(() => window.__HEJIAN__.getState().analysisStatus === 'ready', null, { timeout: 12000 });
    await p.locator('[data-action="start-article"]').first().click();
    await p.waitForSelector('.reader-card');
    m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    assert.equal(m.w, m.c);
    await ctx.close();
    return 'no horizontal overflow on practice / article';
  });

  await test('单文件离线版（file://）：无外部请求、可练习、历史持久化', async () => {
    const standalone = path.join(ROOT, 'xiaohe-trainer.html');
    assert.ok(fs.existsSync(standalone), 'xiaohe-trainer.html 未生成，请先运行 node tools/build-single.mjs');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx);
    const requests = [];
    p.on('request', (r) => requests.push(r.url()));
    await p.goto(pathToFileURL(standalone).href, { waitUntil: 'load' });
    await p.waitForSelector('.hero-title');
    await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => window.XHPinyin?.version), '1.0.0');
    assert.equal(await p.locator('script[src]').count(), 0);
    assert.equal(await p.locator('link[rel="stylesheet"]').count(), 0);
    await p.locator('[data-action="set-time-mode"][data-value="count"]').click();
    await p.locator('[data-action="set-train-value"][data-kind="count"][data-value="20"]').first().click();
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.prompt-card');
    const key = (await p.evaluate(() => window.__HEJIAN__.getState().session.expectedKeys[0]));
    await p.keyboard.press(key);
    await p.waitForTimeout(100);
    await p.evaluate(() => window.__HEJIAN__.getState().session.countTarget = 1);
    // 通过结束按钮保存一次记录，重载检查持久化
    await p.locator('[data-action="end-session"]').click();
    await p.waitForSelector('.modal--result');
    await p.locator('.modal--result .btn--ghost').first().click();
    await p.waitForTimeout(250);
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('.hero-title');
    await p.waitForTimeout(400);
    const hist = await p.evaluate(() => JSON.parse(localStorage.getItem('hejian.history.v1') || '[]').length);
    assert.equal(hist, 1);
    assert.ok(requests.every((u) => u.startsWith('file:')));
    await ctx.close();
    return '0 external requests · history persisted on file://';
  });

  console.log('\n[9] 记忆卡：26 键位卡 / 34 韵母、复习直答、双韵母全对、错题权重与句子轮换');

  await test('记忆卡 setup：旧 v1 清理；26 键位卡 / 34 韵母；53 句轮换与错题权重说明', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('hejian.memory.v1', JSON.stringify({
        version: 1,
        cards: { feng: { id: 'feng', syllable: 'feng', initial: 'f', final: 'eng', done: 4 } },
        sentences: {},
        totals: { sessions: 1, cards: 4 }
      }));
      localStorage.setItem('hejian.history.v1', JSON.stringify([
        { id: 'old-memory', ts: Date.now(), mode: 'memory', modeLabel: '记忆卡', title: '记忆卡', completed: 4, memory: { cardCount: 4 } }
      ]));
    });
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    const tabs = await p.locator('.mode-tab').allInnerTexts();
    assert.equal(tabs.length, 4);
    assert.match(tabs[3], /记忆卡/);
    assert.match(tabs[3], /26卡/);
    const setup = await p.locator('.setup-card').innerText();
    assert.match(setup, /新卡看 3 秒，复习直接打/);
    assert.match(setup, /复习卡不再 3 秒预看/);
    assert.match(setup, /K ↔ ing \/ uai/);
    assert.match(setup, /作答时键帽小字和答案提示都会隐藏/);
    assert.match(setup, /打完整第一个会自动锁定，不用打 \//);
    assert.match(setup, /答错先看 3 秒，再重打这张/);
    assert.match(setup, /错题本/);
    assert.match(setup, /权重/);
    assert.match(setup, /最近 3 张不重复/);
    assert.match(setup, /53 句轮换/);
    assert.match(setup, /最近 4 句不重复/);
    assert.match(setup, /已练 0 \/ 26 张键位卡 · 34 韵母/);
    assert.match(await p.locator('.scope-badge').innerText(), /已练 0 \/ 26 张键位卡 · 34 韵母/);
    const st = await state(p);
    assert.equal(Object.keys(st.memoryArchive.cards).length, 0, '旧 v1 记忆卡存档应被丢弃');
    assert.equal(st.history.length, 0, '旧 v1 记忆卡历史应被清理');
    const info = await p.evaluate(() => {
      const d = window.__HEJIAN__.getMemoryData();
      const k = d.byId.k;
      return {
        size: d.deck.length,
        finals: d.deck.reduce((n, c) => n + c.finals.length, 0),
        sentences: d.sentences.length,
        bank: window.XHMemory.SENTENCE_BANK.length,
        k: { id: k.id, key: k.key, keyLabel: k.keyLabel, finals: k.finals, finalLabel: k.finalLabel, isMulti: k.isMulti },
        ing: d.byId.ing.id,
        iao: d.byId.iao.keyLabel
      };
    });
    assert.equal(info.size, 26);
    assert.equal(info.finals, 34);
    assert.equal(info.sentences, 53);
    assert.equal(info.bank, 53);
    assert.equal(info.ing, 'k');
    assert.equal(info.iao, 'N');
    assert.equal(info.k.finals.join('|'), 'ing|uai');
    assert.equal(info.k.finalLabel, 'ing / uai');
    assert.equal(info.k.isMulti, true);
    await ctx.close();
    return '26 key cards / 34 finals · 53 sentences · v1 cleared · new rules shown';
  });

  await test('记忆卡：新卡 3 秒预览显示全部韵母；作答隐藏答案；K 自动锁定并两个都打对', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await seedMemoryCards(p, ['k']); // 只留 K 未练，保证抽到 K
    await p.evaluate(() => { window.__oldRandom = Math.random; Math.random = () => 0.9; }); // 藏韵母
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.waitForTimeout(180);
    let st = await state(p);
    assert.equal(st.session.mode, 'memory');
    assert.equal(st.session.stage, 'ready');
    assert.equal(st.session.memory.phase, 'preview');
    assert.equal(st.session.memory.previewRemainingMs, 3000);
    assert.equal(st.session.memory.card.id, 'k');
    assert.equal(st.session.memory.card.hiddenRole, 'final');
    assert.deepEqual(st.session.memory.card.finals, ['ing', 'uai']);
    assert.equal(await p.locator('.memory-card--preview [id="memoryCountdown"]').count(), 1);
    const previewText = await p.locator('.memory-card--preview').innerText();
    assert.match(previewText, /K/);
    assert.match(previewText, /ing \/ uai/);
    assert.match(previewText, /韵母（2 个）/);
    assert.match(previewText, /两个都打对/);
    assert.doesNotMatch(previewText, /声母/);
    const cd = Number(await p.locator('#memoryCountdown').innerText());
    assert.ok(cd > 2 && cd <= 3.1, '预览倒计时应从 3 秒开始，实际 ' + cd);
    // 预览期间按键被忽略
    await p.keyboard.press('Shift+K');
    await p.waitForTimeout(120);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'preview');
    assert.equal(st.session.errors, 0);
    assert.equal(st.session.started, false);
    const t0 = Date.now();
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'recall', null, { timeout: 8000 });
    const waited = Date.now() - t0;
    assert.ok(waited > 1500 && waited < 5000, '从预览到作答应约 3 秒，实际 ' + waited + 'ms');
    await p.waitForTimeout(140); // 等 renderAll 的输入框自动聚焦
    st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    assert.equal(st.session.memory.card.hiddenRole, 'final');
    assert.equal(await p.locator('#memoryCountdown').count(), 0);
    assert.equal(await p.locator('#memoryInput').count(), 1, '藏韵母时必须出现输入框');
    assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.id), 'memoryInput');
    assert.equal(await p.locator('.memory-card--recall .memory-part strong').innerText(), 'K');
    const recallText = await p.locator('.memory-card--recall').innerText();
    assert.match(recallText, /这个键有 2 个韵母，都要打对/);
    assert.match(recallText, /留下键位 K；把该键的全部韵母依次打进输入框/);
    // 作答时不能泄露藏起来的那一半（提示/placeholder/键盘小字）
    assert.doesNotMatch(recallText, /ing \/ uai|inguai|uaiing/, '作答提示不能直接写出答案');
    const placeholder = await p.locator('#memoryInput').getAttribute('placeholder');
    assert.match(placeholder, /依次输入两个韵母，自动识别/);
    assert.doesNotMatch(placeholder, /ing|uai/, 'placeholder 不能包含答案');
    assert.equal(await p.locator('.keyboard--nolabels').count(), 1, '作答时键盘应切换为无提示模式');
    assert.equal(await p.locator('.keyboard .key__mapping span').count(), 0, '作答时键帽下不能显示韵母答案');
    assert.equal(await p.locator('.keyboard .key__badge').count(), 0, '作答时键帽上不能显示声母提示');
    assert.equal(await p.locator('.memory-lock-note').isHidden(), true);
    // 只打第一个韵母：自动识别并锁定，但还不算完成
    await p.keyboard.type('ing');
    await p.waitForTimeout(160);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    assert.equal(st.session.completed, 0);
    assert.equal(st.session.errors, 0);
    assert.equal(st.session.memory.lockedCount, 1, '打完整第一个韵母后应自动锁定');
    assert.equal(await p.locator('#memoryInput').inputValue(), 'ing');
    assert.equal(await p.locator('#memoryLockNote').isHidden(), false);
    assert.match(await p.locator('#memoryLockNote').innerText(), /已自动锁定 1 个韵母/);
    // 接着打第二个韵母，不需要 /：两个都打对才完成
    await p.keyboard.type('uai');
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.completed === 1, null, { timeout: 5000 });
    await p.waitForTimeout(200);
    st = await state(p);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.correctUnits, 1);
    assert.equal(st.session.errors, 0);
    const rec = st.session.memory.cardRecords[0];
    assert.equal(rec.id, 'k');
    assert.equal(rec.firstTry, true);
    assert.equal(rec.typed, 'inguai');
    assert.equal(rec.finalLabel, 'ing / uai');
    assert.equal(st.memoryArchive.cards.k.done, 1);
    assert.equal(st.memoryArchive.cards.k.firstTry, 1);
    assert.equal(Object.keys(st.memoryArchive.wrongBook).length, 0);
    await p.evaluate(() => { Math.random = window.__oldRandom; });
    await ctx.close();
    return 'K ↔ ing / uai · preview 3s · answer hidden · ing auto-locked · inguai→done';
  });

  await test('记忆卡：复习卡不再 3 秒预看，直接作答', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await seedMemoryCards(p, []); // 26 张全部已练 → 只会出复习卡
    const t0 = Date.now();
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.waitForTimeout(160);
    let st = await state(p);
    assert.equal(st.session.memory.phase, 'recall', '复习卡应直接进入作答，不能进入 preview');
    assert.equal(st.session.memory.card.isReview, true);
    assert.ok(Date.now() - t0 < 2000, '复习卡不应等待 3 秒预览');
    assert.equal(await p.locator('#memoryCountdown').count(), 0);
    assert.equal(await p.locator('.memory-card--preview').count(), 0);
    assert.match(await p.locator('.prompt-kicker').innerText(), /复习 · 直接作答/);
    assert.match(await p.locator('.prompt-index').innerText(), /复习不预看/);
    // 复习直答同样不能泄露答案：键盘小字、指法提示都要隐藏
    assert.equal(await p.locator('.keyboard--nolabels').count(), 1);
    assert.equal(await p.locator('.keyboard .key__mapping span').count(), 0);
    assert.equal(await p.locator('.finger-hint').count(), 0);
    await answerMemoryCard(p);
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.completed === 1, null, { timeout: 5000 });
    await p.waitForTimeout(160);
    st = await state(p);
    const rec = st.session.memory.cardRecords[0];
    assert.equal(rec.firstTry, true);
    assert.equal(rec.isReview, true);
    assert.ok(rec.elapsedMs < 2000, '复习卡用时不应包含 3 秒预览，实际 ' + rec.elapsedMs);
    await ctx.close();
    return 'review direct · no countdown · first-try in ' + rec.elapsedMs + 'ms';
  });

  await test('记忆卡：答错先看 3 秒正确答案，再重打同一张卡；最近 3 张不重复；空格结算', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await seedMemoryCards(p, []);
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.waitForTimeout(160);
    let st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    const first = st.session.memory.card;
    const wrongId = first.id;
    const hidden = first.hiddenRole;
    if (hidden === 'final') {
      await p.keyboard.type('X');
    } else {
      const wrongKey = first.key === 'q' ? 'w' : 'q';
      await p.keyboard.press('Shift+' + wrongKey.toUpperCase());
    }
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'feedback', null, { timeout: 5000 });
    await p.waitForTimeout(180);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'feedback');
    assert.equal(st.session.memory.card.id, wrongId);
    assert.equal(st.session.completed, 0, '答错不直接算完成，要重打正确才计一张');
    assert.equal(st.session.correctUnits, 0);
    assert.equal(st.session.memory.cardRecords.length, 0);
    assert.equal(st.session.memory.cardAttempts >= 1, true);
    assert.equal(st.memoryArchive.wrongBook[wrongId].count, 1);
    assert.equal(st.memoryArchive.wrongBook[wrongId].cardCount, 1);
    assert.equal(st.session.memory.wrongBookKeys.includes(wrongId), true);
    assert.ok(st.session.memory.recentCardIds.includes(wrongId));
    assert.equal(st.session.memory.isRetry, true);
    assert.equal(st.session.locked, true, '3 秒答案展示期间锁定输入');
    const feedbackText = await p.locator('.memory-card--feedback').innerText();
    assert.match(feedbackText, /已记入错题本/);
    assert.match(feedbackText, /正确答案/);
    assert.match(feedbackText, /3 秒后回到这张卡重打/);
    assert.match(feedbackText, /答对才进下一张/);
    assert.equal(await p.locator('#memoryFeedbackCountdown').count(), 1);
    assert.equal(await p.locator('#memoryInput').count(), 0, '反馈阶段不应出现输入框/下一张');
    assert.equal(await p.locator('.keyboard--nolabels').count(), 1, '重看答案时键盘提示仍应隐藏');
    // 真实等待约 3 秒：期间不能换下一张
    const tFeedback = Date.now();
    await p.waitForFunction(() => {
      const m = window.__HEJIAN__.getState().session?.memory;
      return m && m.phase === 'recall' && m.isRetry === true;
    }, null, { timeout: 8000 });
    const waited = Date.now() - tFeedback;
    assert.ok(waited > 2200 && waited < 6000, '答错后应看约 3 秒正确答案再重打，实际 ' + waited + 'ms');
    await p.waitForTimeout(160);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    assert.equal(st.session.memory.isRetry, true);
    assert.equal(st.session.memory.card.id, wrongId, '重打必须是同一张卡');
    assert.equal(st.session.memory.card.hiddenRole, hidden, '重打保持同一隐藏方向');
    assert.equal(st.session.completed, 0);
    assert.equal(st.session.memory.cardRecords.length, 0);
    assert.equal(await p.locator('#memoryFeedbackCountdown').count(), 0);
    assert.equal(await p.locator('.memory-card--recall .prompt-kicker').innerText(), '重打 · 刚才答错过');
    assert.equal(await p.locator('.keyboard--nolabels').count(), 1, '重打时仍不显示键盘答案');
    // 重打正确才记录这张卡；首答仍是错
    await answerMemoryCard(p);
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.completed === 1, null, { timeout: 5000 });
    await p.waitForTimeout(180);
    st = await state(p);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.correctUnits, 0, '重打正确不能算首答正确');
    assert.equal(st.session.memory.cardRecords.length, 1);
    assert.equal(st.session.memory.cardRecords[0].id, wrongId);
    assert.equal(st.session.memory.cardRecords[0].firstTry, false);
    assert.equal(st.session.memory.cardRecords[0].wrong, true);
    assert.ok(st.session.memory.cardRecords[0].errors >= 1);
    assert.equal(st.memoryArchive.cards[wrongId].done, 2, '种子 1 次 + 本次重打完成 1 次');
    // 之后连续 5 张：最近 3 张不重复；错题卡可以按权重再回来
    const ids = [wrongId];
    const recentWindow = [wrongId];
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'recall', null, { timeout: 5000 });
    for (let i = 0; i < 5; i += 1) {
      st = await state(p);
      assert.equal(st.session.memory.phase, 'recall');
      const currentId = st.session.memory.card.id;
      assert.ok(!recentWindow.includes(currentId), '最近 3 张内重复：' + currentId + '（历史 ' + recentWindow.join(',') + '）');
      ids.push(currentId);
      recentWindow.push(currentId);
      while (recentWindow.length > 3) recentWindow.shift();
      await answerMemoryCard(p);
      await p.waitForFunction((n) => {
        const s = window.__HEJIAN__.getState();
        return s.session && s.session.completed === n && ['recall', 'sentence'].includes(s.session.memory.phase);
      }, i + 2, { timeout: 6000 });
      await p.waitForTimeout(80);
    }
    for (let i = 1; i < ids.length; i += 1) {
      for (let k = Math.max(0, i - 3); k < i; k += 1) assert.notEqual(ids[i], ids[k], '3 张窗口内重复：' + ids.join(','));
    }
    st = await state(p);
    assert.equal(ids.length, 6);
    assert.equal(st.session.completed, 6);
    assert.equal(st.session.memory.phase, 'sentence', '6 张后应进入句子阶段');
    await p.keyboard.press('Space');
    await waitForResult(p);
    await p.waitForTimeout(280);
    st = await state(p);
    assert.equal(st.result.mode, 'memory');
    assert.equal(st.result.reason, 'manual');
    assert.equal(st.result.completed, 6);
    assert.equal(st.result.memory.cardRecords.length, 6);
    assert.ok(st.result.memory.wrongBookKeys.includes(wrongId));
    assert.equal(st.result.memory.cardRecords[0].firstTry, false);
    assert.equal(st.result.memory.cardRecords[0].wrong, true);
    assert.ok(st.result.memory.cardRecords.some((r) => r.id === wrongId && r.firstTry === false && r.wrong === true));
    assert.equal(st.history.length, 1);
    assert.equal(st.history[0].memory.ruleVersion, 2);
    assert.equal(st.history[0].memory.cardCount, 6);
    const resultText = await p.locator('.modal--result').innerText();
    assert.match(resultText, /错题本/);
    assert.match(resultText, /先看正确答案 3 秒/);
    assert.match(resultText, /再回到同一张卡重打/);
    assert.match(resultText, /最近 3 张不重复/);
    assert.equal(await p.locator('.memory-result-grid .memory-result-chip').count(), 6);
    const chipTexts = await p.locator('.memory-result-chip').allInnerTexts();
    assert.ok(chipTexts.some((t) => /已入错题本/.test(t)));
    await ctx.close();
    return 'wrong→3s answer→same-card retry→done · 6 cards no 3-window repeats · saved';
  });

  await test('记忆卡：双韵母输错/漏一个也进错题本；看完 3 秒重打同一张 K 并自动锁定', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await seedMemoryCards(p, ['k']);
    await p.evaluate(() => { window.__oldRandom = Math.random; Math.random = () => 0.9; });
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await accelerateMemoryPreview(p);
    let st = await state(p);
    assert.equal(st.session.memory.card.id, 'k');
    assert.equal(st.session.memory.phase, 'recall');
    assert.equal(st.session.memory.card.hiddenRole, 'final');
    await p.keyboard.type('ing');
    await p.waitForTimeout(120);
    assert.equal((await state(p)).session.memory.lockedCount, 1);
    await p.keyboard.type('x'); // 两个韵母没打全，还混入错误字母
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'feedback', null, { timeout: 5000 });
    await p.waitForTimeout(140);
    st = await state(p);
    assert.equal(st.session.completed, 0, '答错后先重打，不直接完成');
    assert.equal(st.session.memory.cardRecords.length, 0);
    assert.equal(st.memoryArchive.wrongBook.k.count, 1);
    assert.equal(st.memoryArchive.wrongBook.k.cardCount, 1);
    assert.equal(st.session.memory.recentCardIds.includes('k'), true);
    const feedback = await p.locator('.memory-card--feedback').innerText();
    assert.match(feedback, /K ↔ ing \/ uai/);
    assert.match(feedback, /3 秒后回到这张卡重打/);
    await accelerateMemoryFeedback(p);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    assert.equal(st.session.memory.card.id, 'k', '重打必须仍是 K');
    assert.equal(st.session.memory.isRetry, true);
    assert.equal(st.session.memory.hiddenRole, 'final');
    assert.equal(st.session.memory.lockedCount, 0);
    assert.equal(await p.locator('#memoryInput').count(), 1);
    assert.equal(await p.locator('.keyboard--nolabels').count(), 1);
    const recallText = await p.locator('.memory-card--recall').innerText();
    assert.doesNotMatch(recallText, /ing \/ uai|inguai/, '重打时不能显示答案');
    // 重打 K：连续输入 ing + uai，自动锁定，无需 /；答对才完成
    await p.keyboard.type('ing');
    await p.waitForTimeout(140);
    st = await state(p);
    assert.equal(st.session.memory.lockedCount, 1);
    assert.equal(await p.locator('#memoryLockNote').isHidden(), false);
    await p.keyboard.type('uai');
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.completed === 1, null, { timeout: 5000 });
    await p.waitForTimeout(180);
    st = await state(p);
    assert.equal(st.session.completed, 1);
    assert.equal(st.session.memory.cardRecords[0].id, 'k');
    assert.equal(st.session.memory.cardRecords[0].firstTry, false);
    assert.equal(st.session.memory.cardRecords[0].errors, 1);
    assert.equal(st.memoryArchive.cards.k.done, 1);
    assert.equal(st.memoryArchive.cards.k.firstTry, 0);
    assert.equal(st.memoryArchive.wrongBook.k.count, 1, '重打正确不应再增加错题');
    // 下一张必须是别的卡；错题卡留待之后按权重再出
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'recall', null, { timeout: 5000 });
    await p.waitForTimeout(140);
    st = await state(p);
    assert.notEqual(st.session.memory.card.id, 'k');
    assert.equal(st.session.memory.card.isReview, true);
    assert.equal(st.session.memory.phase, 'recall');
    await p.evaluate(() => { Math.random = window.__oldRandom; });
    await ctx.close();
    return 'K ing+x → 3s answer → same K retry ing+uai → done; next card not K';
  });

  await test('记忆卡：句子库会轮换，最近 4 句不重复；句子中打错也增加对应键位权重', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await seedMemoryCards(p, []);
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.waitForTimeout(140);
    // 把句子提前到本张之后
    await p.evaluate(() => { window.__HEJIAN__.getState().session.memory.nextSentenceAt = 0; });
    await answerMemoryCard(p);
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'sentence', null, { timeout: 6000 });
    await p.waitForTimeout(120);
    let st = await state(p);
    const s1 = st.session.memory.sentence;
    assert.ok(s1 && s1.units.length >= 5);
    assert.equal(st.session.memory.sentenceRecords.length, 0);
    const bank = await p.evaluate(() => window.XHMemory.SENTENCE_BANK.length);
    assert.ok(bank >= 30, '句子库应足够多，实际 ' + bank);
    assert.equal(st.session.memory.targetId, s1.id);
    assert.equal((await p.locator('.memory-sentence').innerText()).trim(), s1.text);
    // 句子里打错：计入当前字韵母所在键位的错题本与权重
    const unit = st.session.current;
    const unitCard = await p.evaluate((final) => {
      const d = window.__HEJIAN__.getMemoryData();
      const c = d.byId[final];
      return c ? { id: c.id, key: c.key, finalLabel: c.finalLabel } : null;
    }, unit.final);
    assert.ok(unitCard);
    const expected = st.session.expectedKeys[0];
    const wrongKey = expected === 'q' ? 'w' : 'q';
    await p.keyboard.press('Shift+' + wrongKey.toUpperCase());
    await p.waitForTimeout(120);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'sentence');
    assert.ok(st.session.memory.sentence.errors >= 1);
    assert.equal(st.memoryArchive.wrongBook[unitCard.id].count, 1);
    assert.equal(st.memoryArchive.wrongBook[unitCard.id].sentenceCount, 1);
    assert.equal(st.memoryArchive.wrongBook[unitCard.id].cardCount, 0);
    await finishMemorySentence(p);
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase !== 'sentence', null, { timeout: 6000 });
    await p.waitForTimeout(160);
    st = await state(p);
    assert.equal(st.session.memory.sentenceRecords.length, 1);
    assert.equal(st.session.memory.sentenceRecords[0].id, s1.id);
    assert.ok(st.session.memory.sentenceRecords[0].errors >= 1);
    assert.ok(st.session.memory.recentSentenceIds.includes(s1.id));
    assert.ok(st.memoryArchive.sentences[s1.id].errors >= 1);
    assert.equal(st.session.memory.phase, 'recall');
    // 再提前一句：下一句不应是刚刚那句
    await p.evaluate(() => { window.__HEJIAN__.getState().session.memory.nextSentenceAt = 0; });
    await answerMemoryCard(p);
    await p.waitForFunction(() => window.__HEJIAN__.getState().session?.memory?.phase === 'sentence', null, { timeout: 6000 });
    await p.waitForTimeout(120);
    st = await state(p);
    const s2 = st.session.memory.sentence;
    assert.notEqual(s2.id, s1.id, '下一句不应重复刚用过的句子');
    assert.ok(st.session.memory.recentSentenceIds.includes(s1.id));
    assert.ok(s2.units.length >= 5);
    await ctx.close();
    return 'sentence 1 → 2 differ · bank ' + bank + ' · sentence wrong → wrongBook ' + unitCard.id + ' +1';
  });

  await test('记忆卡存档：旧 v2 韵母卡合并为键位卡；报告显示错题/权重；刷新保留；清空互相独立', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await p.evaluate(() => {
      localStorage.clear();
      const now = Date.now();
      localStorage.setItem('hejian.memory.v1', JSON.stringify({
        version: 2,
        cards: {
          ing: { id: 'ing', final: 'ing', key: 'k', done: 2, firstTry: 1, errors: 1, attempts: 4, totalMs: 2000, bestMs: 900, lastMs: 1100, lastAt: now, lastHidden: 'final', lastAccuracy: 50 },
          uai: { id: 'uai', final: 'uai', key: 'k', done: 1, firstTry: 1, errors: 0, attempts: 3, totalMs: 1500, bestMs: 1500, lastMs: 1500, lastAt: now - 1000, lastHidden: 'key', lastAccuracy: 100 },
          iao: { id: 'iao', final: 'iao', key: 'n', done: 1, firstTry: 1, errors: 0, attempts: 3, totalMs: 1400, bestMs: 1400, lastMs: 1400, lastAt: now - 2000, lastHidden: 'final', lastAccuracy: 100 }
        },
        sentences: { 'm-mom-horse': { id: 'm-mom-horse', text: '妈妈骑马，马慢，妈妈骂马。', done: 1, units: 10, firstTryUnits: 8, errors: 2, attempts: 13, totalMs: 20000, bestMs: 20000, lastMs: 20000, lastAt: now - 3000, lastAccuracy: 80 } },
        totals: { sessions: 3, cards: 4, newCards: 2, reviews: 2, firstTry: 3, errors: 1, attempts: 10, totalMs: 4900, sentences: 1, sentenceUnits: 10, sentenceFirstTry: 8, sentenceErrors: 2, sentenceAttempts: 13, sentenceTotalMs: 20000 }
      }));
      localStorage.setItem('hejian.history.v1', JSON.stringify([
        { id: 'seed-history', ts: now - 5000, mode: 'memory', modeLabel: '记忆卡', title: '记忆卡', scopeLabel: '记忆卡', completed: 5, accuracy: 80, speed: 20, speedUnit: '卡/分', memory: { ruleVersion: 2, cardCount: 5, sentencesDone: 1 } }
      ]));
    });
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForSelector('.hero-title');
    await p.locator('.nav__item[data-view="report"]').click();
    await p.waitForTimeout(420);
    let st = await state(p);
    assert.equal(Object.keys(st.memoryArchive.cards).length, 2, '旧 v2 的 ing/uai 应合并成 K 卡，加 N 卡');
    assert.equal(st.memoryArchive.wrongBook.k.count, 1);
    assert.equal(st.memoryArchive.wrongBook.k.cardCount, 1);
    assert.equal(st.memoryArchive.wrongBook.k.sentenceCount, 0);
    assert.equal(await p.locator('.memory-archive-card').count(), 1);
    assert.equal(await p.locator('.memory-archive-table tbody tr').count(), 2);
    const meta = await p.locator('.memory-archive-meta').innerText();
    assert.match(meta, /已练 2 \/ 26 张键位卡（34 韵母）/);
    assert.match(meta, /错题本 1 张 \/ 1 次/);
    assert.match(meta, /句子 1 句/);
    const thead = await p.locator('.memory-archive-table thead').innerText();
    assert.match(thead, /错题 \/ 权重/);
    const rows = await p.locator('.memory-archive-table tbody tr').allInnerTexts();
    const kRow = rows.find((r) => /ing \/ uai/.test(r));
    assert.ok(kRow, '报告应显示 K 卡的 ing / uai');
    assert.match(kRow, /3 次/);
    assert.match(kRow, /1 次 \/ 2/);
    assert.match(await p.locator('.memory-archive-card').innerText(), /记住的每一个键位/);
    assert.match(await p.locator('.memory-archive-card').innerText(), /错题.*权重/);
    const archivedText = st.memoryArchive.sentences['m-mom-horse'].text;
    assert.ok((await p.locator('.memory-archive-sentences').innerText()).includes(archivedText));
    // 刷新后保留
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForSelector('.hero-title');
    await p.locator('.nav__item[data-view="report"]').click();
    await p.waitForTimeout(380);
    st = await state(p);
    assert.equal(Object.keys(st.memoryArchive.cards).length, 2);
    assert.equal(st.memoryArchive.wrongBook.k.count, 1);
    assert.equal(await p.locator('.memory-archive-table tbody tr').count(), 2);
    // 清空训练历史：存档/错题本仍在
    await openSettings(p);
    await p.locator('[data-action="ask-clear-history"]').click();
    await p.waitForSelector('.modal--confirm');
    await p.locator('[data-action="confirm-action"]').click();
    await p.waitForTimeout(260);
    st = await state(p);
    assert.equal(st.history.length, 0);
    assert.equal(Object.keys(st.memoryArchive.cards).length, 2);
    assert.equal(st.memoryArchive.wrongBook.k.count, 1);
    await closeSettings(p);
    await p.locator('.nav__item[data-view="report"]').click();
    await p.waitForTimeout(350);
    assert.equal(await p.locator('.empty-state').count(), 0);
    assert.equal(await p.locator('.memory-archive-card').count(), 1);
    // 清空记忆卡存档：错题本/权重一起清空，报告回到空状态
    await openSettings(p);
    await p.locator('[data-action="ask-clear-memory"]').click();
    await p.waitForSelector('.modal--confirm');
    await p.locator('[data-action="confirm-action"]').click();
    await p.waitForTimeout(300);
    st = await state(p);
    assert.equal(Object.keys(st.memoryArchive.cards).length, 0);
    assert.equal(Object.keys(st.memoryArchive.sentences).length, 0);
    assert.equal(Object.keys(st.memoryArchive.wrongBook).length, 0);
    await closeSettings(p);
    await p.locator('.nav__item[data-view="report"]').click();
    await p.waitForTimeout(320);
    assert.equal(await p.locator('.memory-archive-card').count(), 0);
    assert.match(await p.locator('.empty-state h2').innerText(), /空白的一页/);
    await ctx.close();
    return 'legacy v2 merged · wrongBook/weight shown · reload persists · clear controls independent';
  });

  await test('记忆卡：1366×768 预览/复习不滚动，390×844 无横向溢出', async () => {
    const ctx1366 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const q = await newPage(ctx1366, { url: baseUrl + '/' });
    await q.waitForSelector('.hero-title');
    await openMemorySetup(q);
    await q.locator('[data-action="start-session"]').click();
    await q.waitForSelector('.memory-card');
    await q.waitForTimeout(180);
    let m = await q.evaluate(() => ({ phase: window.__HEJIAN__.getState().session.memory.phase, scrollH: document.documentElement.scrollHeight, innerH: innerHeight }));
    assert.equal(m.phase, 'preview');
    assert.equal(m.scrollH, m.innerH, '1366×768 记忆卡预览不应纵向滚动');
    await accelerateMemoryPreview(q);
    m = await q.evaluate(() => ({ phase: window.__HEJIAN__.getState().session.memory.phase, hidden: window.__HEJIAN__.getState().session.memory.hiddenRole, input: !!document.getElementById('memoryInput'), scrollH: document.documentElement.scrollHeight, innerH: innerHeight }));
    assert.equal(m.phase, 'recall');
    assert.equal(m.input, m.hidden === 'final', '藏韵母时才显示输入框');
    assert.equal(m.scrollH, m.innerH, '1366×768 记忆卡作答（含输入框）不应纵向滚动');
    await ctx1366.close();
    const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const r = await newPage(ctxMobile, { url: baseUrl + '/' });
    await r.waitForSelector('.hero-title');
    await openMemorySetup(r);
    await r.locator('[data-action="start-session"]').click();
    await r.waitForSelector('.memory-card');
    await r.waitForTimeout(180);
    m = await r.evaluate(() => ({ w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth, phase: window.__HEJIAN__.getState().session.memory.phase }));
    assert.equal(m.phase, 'preview');
    assert.equal(m.w, m.c, '移动端记忆卡预览不应横向溢出');
    await accelerateMemoryPreview(r);
    m = await r.evaluate(() => ({ w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth, phase: window.__HEJIAN__.getState().session.memory.phase }));
    assert.equal(m.phase, 'recall');
    assert.equal(m.w, m.c, '移动端记忆卡作答不应横向溢出');
    await ctxMobile.close();
    return '1366×768 fits preview/recall; 390×844 no horizontal overflow';
  });

  await test('记忆卡：定数到量与计时到点都会自动结算', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await newPage(ctx, { url: baseUrl + '/' });
    await p.waitForSelector('.hero-title');
    await openMemorySetup(p);
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.evaluate(() => { window.__HEJIAN__.getState().session.countTarget = 2; });
    for (let i = 0; i < 2; i += 1) {
      await accelerateMemoryPreview(p);
      const st = await state(p);
      assert.equal(st.session.memory.phase, 'recall');
      await answerMemoryCard(p);
      await p.waitForTimeout(180);
    }
    await waitForResult(p);
    let st = await state(p);
    assert.equal(st.result.reason, 'count');
    assert.equal(st.result.completed, 2);
    assert.equal(st.result.memory.cardRecords.length, 2);
    assert.equal(st.result.saved, true);
    await closeResultToSetup(p);
    // 计时到点
    await p.locator('[data-action="set-time-mode"][data-value="timed"]').click();
    await p.waitForTimeout(80);
    await p.locator('[data-action="set-train-value"][data-kind="timed"][data-value="30"]').click();
    await p.locator('[data-action="start-session"]').click();
    await p.waitForSelector('.memory-card');
    await p.evaluate(() => { window.__HEJIAN__.getState().session.limitSec = 1; });
    await accelerateMemoryPreview(p);
    st = await state(p);
    assert.equal(st.session.memory.phase, 'recall');
    await answerMemoryCard(p);
    await p.waitForTimeout(1600);
    await waitForResult(p);
    st = await state(p);
    assert.equal(st.result.reason, 'time');
    assert.equal(st.result.timed, true);
    assert.equal(st.result.completed, 1);
    assert.ok(st.result.durationSec <= 1.6);
    assert.equal(st.result.saved, true);
    await closeResultToSetup(p);
    await ctx.close();
    return 'count auto-end at 2; timed auto-end at 1s';
  });

  await test('全程无浏览器控制台错误 / 未捕获异常', async () => {
    assert.deepEqual(allErrors, []);
    return '0 console errors';
  });

  console.log('\n========================================');
  console.log('E2E RESULT: ' + results.filter((r) => !r.error).length + ' passed, ' + results.filter((r) => r.error).length + ' failed');
  await browser.close();
  server.close();
  process.exit(0);
})().catch(async (err) => {
  console.error('\nE2E FAILED: ' + (err && err.message));
  try { if (browser) await browser.close(); } catch (e) {}
  try { if (server) server.close(); } catch (e) {}
  process.exit(1);
});
