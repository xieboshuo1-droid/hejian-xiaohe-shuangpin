#!/usr/bin/env node
/** 生成记忆卡功能截图（docs/screenshots/10–15）。真实 3 秒预览，不加速；约 1 分钟。 */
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
  await sleep(60);
}
async function state(p) {
  return p.evaluate(() => window.__HEJIAN__.getState());
}
/** 藏韵母：在输入框打韵母；藏键位：按下对应的键。 */
async function answerCard(p) {
  const st = await state(p);
  if (!st.session || st.session.memory.phase !== 'recall') return false;
  const card = st.session.memory.card;
  if (card.hiddenRole === 'final') {
    const form = (await p.evaluate((t) => window.XHMemory.spellingForms(t), card.final)).find((f) => /^[a-z]+$/.test(f)) || card.final;
    for (const ch of form) {
      await p.keyboard.type(ch);
      await sleep(95);
    }
    return true;
  }
  await p.keyboard.press(card.key);
  await sleep(90);
  return true;
}
async function shot(p, name) {
  await p.screenshot({ path: path.join(OUT, name), fullPage: true });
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

  await p.locator('[data-action="start-session"]').click();
  await p.waitForSelector('.memory-card--preview');
  await sleep(350);
  await shot(p, '11-memory-preview.png');
  // 12-memory-recall 要截到“留下键位、出现输入框”的画面；随机到藏键位时先答掉再换下一张。
  let st = null;
  let shotInput = false;
  for (let i = 0; i < 6 && !shotInput; i += 1) {
    await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
    await sleep(250);
    st = await state(p);
    if (st.session.memory.card.hiddenRole === 'final') {
      await shot(p, '12-memory-recall.png');
      shotInput = true;
      break;
    }
    await answerCard(p);
    await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase !== 'recall');
  }
  if (!shotInput) throw new Error('没有遇到藏韵母的输入框画面');
  await sleep(300);
  const beforeFirst = (await state(p)).session.completed;
  await answerCard(p);
  const afterFirst = beforeFirst + 1;
  await waitState(p, (n) => window.__HEJIAN__.getState().session?.completed === n, afterFirst);

  // 下一张：故意答错一次，让卡片重现；再答对，展示错题重现与错误计时
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
  await sleep(350);
  st = await state(p);
  if (st.session.memory.card.hiddenRole === 'final') {
    await p.keyboard.type('X');
  } else {
    const wrong = st.session.memory.card.key === 'q' ? 'w' : 'q';
    await p.keyboard.press('Shift+' + wrong.toUpperCase());
  }
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'preview');
  await sleep(500);
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
  await sleep(450);
  await answerCard(p);
  await waitState(p, (n) => window.__HEJIAN__.getState().session?.completed === n, afterFirst + 1);

  // 继续练到句子出现（每张都真实等 3 秒预览）
  let guard = 0;
  while (guard < 20) {
    st = await state(p);
    if (st.session.memory.phase === 'sentence') break;
    if (st.session.memory.phase === 'preview') {
      await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'recall');
      await sleep(320);
    }
    st = await state(p);
    if (st.session.memory.phase === 'sentence') break;
    if (st.session.memory.phase === 'recall') {
      await answerCard(p);
      await waitState(p, () => {
        const s = window.__HEJIAN__.getState();
        return s.session && s.session.memory && s.session.memory.phase !== 'recall';
      });
    }
    guard += 1;
  }
  st = await state(p);
  if (st.session.memory.phase !== 'sentence') throw new Error('没有进入句子阶段');
  // 等入场 toast 消失
  await sleep(2800);
  await shot(p, '13-memory-sentence.png');

  // 敲完句子
  let g2 = 0;
  while (g2 < 80) {
    st = await state(p);
    if (!st.session || st.session.memory.phase !== 'sentence') break;
    await p.keyboard.press(st.session.expectedKeys[st.session.stepIndex]);
    await sleep(90);
    g2 += 1;
  }
  await waitState(p, () => window.__HEJIAN__.getState().session?.memory?.phase === 'preview');
  // 等句子完成 toast 消失，再按空格结束
  await sleep(2800);
  await p.keyboard.press('Space');
  await p.waitForSelector('.modal--result');
  await sleep(500);
  await shot(p, '14-memory-result.png');

  await p.locator('.modal--result .btn--ghost').first().click();
  await sleep(300);
  await p.locator('.nav__item[data-view="report"]').click();
  await sleep(500);
  await shot(p, '15-memory-report.png');

  console.log('errors:', errors);
  await browser.close();
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
