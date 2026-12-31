#!/usr/bin/env node
/**
 * 生成记忆卡功能截图（docs/screenshots/10–15、19）。
 * 真实等待 3 秒预览（只对新卡 K 强制 3 秒）；约 1 分钟。
 */
const { chromium } = require('playwright-core');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const URL = pathToFileURL(path.join(ROOT, 'xiaohe-trainer.html')).href;
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitState(p, pred, arg, timeout = 9000) {
  await p.waitForFunction(pred, arg, { timeout });
  await sleep(70);
}
async function state(p) {
  return p.evaluate(() => window.__HEJIAN__.getState());
}
function spelling(card) {
  const finals = Array.isArray(card.finals) && card.finals.length ? card.finals : [card.final];
  return finals.map((f) => String(f).replace(/ü/g, 'v')).join('');
}
/** 答对当前记忆卡：藏韵母时输入全部韵母；藏键位时按键。 */
async function answerCard(p) {
  const st = await state(p);
  if (!st.session || st.session.memory.phase !== 'recall') return false;
  const card = st.session.memory.card;
  if (card.hiddenRole === 'final') {
    await p.keyboard.type(spelling(card));
    await sleep(120);
    return true;
  }
  await p.keyboard.press(card.key);
  await sleep(100);
  return true;
}
async function shot(p, name, fullPage = true) {
  await p.screenshot({ path: path.join(OUT, name), fullPage });
  console.log('captured', name);
}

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
  await p.locator('[data-action="set-mode"][data-mode="memory"]').click();
  await sleep(260);
  await p.locator('[data-action="set-time-mode"][data-value="count"]').click();
  await sleep(100);
  await p.locator('[data-action="set-train-value"][data-kind="count"][data-value="20"]').click();
  await sleep(100);
  await shot(p, '10-memory-setup.png');

  // 只留 K 未练，保证首张是 K（ing / uai），并强制藏韵母，展示双韵母输入框。
  await p.evaluate(() => {
    const s = window.__HEJIAN__.getState();
    const d = window.__HEJIAN__.getMemoryData();
    const cards = {};
    d.deck.forEach((c) => {
      if (c.id === 'k') return;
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
    window.__oldRandom = Math.random;
    Math.random = () => 0.9;
  });
  await p.locator('[data-action="start-session"]').click();
  await p.waitForSelector('.memory-card--preview');
  await sleep(450);
  await shot(p, '11-memory-preview.png');
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
  await sleep(350);
  await shot(p, '12-memory-recall.png');
  await answerCard(p);
  await waitState(p, () => window.__HEJIAN__.getState().session?.completed === 1);
  await p.evaluate(() => { Math.random = window.__oldRandom; });

  // 下一张答错：截错题本反馈（不原地重来），再继续到句子。
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
  await sleep(300);
  let st = await state(p);
  if (st.session.memory.card.hiddenRole === 'final') {
    await p.keyboard.type('X');
  } else {
    const wrong = st.session.memory.card.key === 'q' ? 'w' : 'q';
    await p.keyboard.press('Shift+' + wrong.toUpperCase());
  }
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'feedback');
  await sleep(280);
  await shot(p, '19-memory-feedback.png', false);
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');

  // 继续练到句子出现（此时全是复习卡，直接作答；每 6 张一句）
  let guard = 0;
  while (guard < 24) {
    st = await state(p);
    if (!st.session) break;
    if (st.session.memory.phase === 'sentence') break;
    if (st.session.memory.phase === 'recall') {
      await answerCard(p);
      await waitState(p, () => {
        const s = window.__HEJIAN__.getState();
        return s.session && s.session.memory && ['recall', 'sentence'].includes(s.session.memory.phase);
      });
    } else {
      await sleep(80);
    }
    guard += 1;
  }
  st = await state(p);
  if (!st.session || st.session.memory.phase !== 'sentence') throw new Error('没有进入句子阶段');
  await sleep(2800); // 等入场 toast 消失
  await shot(p, '13-memory-sentence.png');

  // 逐字敲完句子
  let g2 = 0;
  while (g2 < 120) {
    st = await state(p);
    if (!st.session || st.session.memory.phase !== 'sentence') break;
    await p.keyboard.press(st.session.expectedKeys[st.session.stepIndex]);
    await sleep(75);
    g2 += 1;
  }
  await waitState(p, () => {
    const s = window.__HEJIAN__.getState();
    return s.session && s.session.memory && s.session.memory.phase !== 'sentence';
  });
  await sleep(2800); // 等句子完成 toast 消失
  await p.keyboard.press('Space');
  await p.waitForSelector('.modal--result');
  await sleep(600);
  await shot(p, '14-memory-result.png', false);

  await p.locator('.modal--result .btn--ghost').first().click();
  await sleep(350);
  await p.locator('.nav__item[data-view="report"]').click();
  await sleep(600);
  await shot(p, '15-memory-report.png', true);

  console.log('errors:', errors);
  await browser.close();
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
