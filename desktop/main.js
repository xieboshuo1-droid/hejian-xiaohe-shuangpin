'use strict';

/**
 * 鹤键 · 小鹤双拼练习 — Electron 桌面壳
 *
 * 只做一件事：用一个独立窗口打开已经打包好的单文件应用 app/index.html。
 * 不注入 Node、不联网、不加载远程内容；数据仍保存在浏览器 localStorage 中，
 * 位置固定在 %APPDATA%\HejianXiaohe（由 Electron 的 userData 提供）。
 *
 * 开发/测试：
 *   electron .                     正常打开窗口
 *   electron . --smoke-test        隐藏窗口自检，写 JSON 报告后退出
 *   HEJIAN_SMOKE_OUTPUT=...        自检报告路径
 *   HEJIAN_SMOKE_SHOT=...          自检截图路径（可选）
 */
const { app, BrowserWindow, Menu, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const APP_ID = 'com.hejian.xiaohe';
const APP_TITLE = '鹤键 · 小鹤双拼练习';
const APP_HTML = path.join(__dirname, 'app', 'index.html');
const IS_SMOKE = process.argv.includes('--smoke-test') || process.env.HEJIAN_SMOKE === '1';
const SMOKE_OUTPUT = process.env.HEJIAN_SMOKE_OUTPUT || '';
const SMOKE_SHOT = process.env.HEJIAN_SMOKE_SHOT || '';
const USER_DATA_OVERRIDE = process.env.HEJIAN_USER_DATA || '';
const DEV_ICON = path.join(__dirname, 'build', 'icon.ico');
const PKG_ICON = path.join(process.resourcesPath || '', 'icon.ico');

// 固定一个 ASCII 数据目录，避免 productName 中的中文/符号影响不同批次 EXE 的存储路径。
// 测试运行使用临时 userData，既不影响真实记录，也能验证 localStorage 持久化。
let smokeUserData = null;
if (IS_SMOKE) {
  smokeUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'hejian-smoke-'));
  app.setPath('userData', smokeUserData);
} else if (USER_DATA_OVERRIDE) {
  // QA 专用：允许隔离一份测试用户数据，避免影响正在使用的真实存档。
  app.setPath('userData', path.resolve(USER_DATA_OVERRIDE));
} else {
  app.setPath('userData', path.join(app.getPath('appData'), 'HejianXiaohe'));
}

app.setName('Hejian');
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

let mainWindow = null;

function iconPath() {
  if (app.isPackaged) {
    if (fs.existsSync(PKG_ICON)) return PKG_ICON;
  }
  if (fs.existsSync(DEV_ICON)) return DEV_ICON;
  return undefined;
}

function createWindow() {
  const work = screen.getPrimaryDisplay().workAreaSize;
  // 1366×768 等小屏也能完整显示；1366 宽时取 1286×700，触发短屏布局。
  const width = IS_SMOKE ? 1440 : Math.min(1380, Math.max(1024, work.width - 80));
  const height = IS_SMOKE ? 1000 : Math.min(920, Math.max(700, work.height - 80));

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 1024,
    minHeight: 700,
    center: true,
    show: false,
    title: APP_TITLE,
    icon: iconPath(),
    backgroundColor: '#f2ede2',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged || IS_SMOKE
    }
  });

  mainWindow.setMenuBarVisibility(false);

  // 仅允许本地 file:// 资源；应用本身无外部资源，这里再兜底阻断网络请求。
  mainWindow.webContents.session.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (details, callback) => callback({ cancel: true })
  );

  // 不允许打开新窗口或跳转到外部页面。
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:')) event.preventDefault();
  });

  // F11 全屏（不设置菜单，保持练习界面干净）。
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!IS_SMOKE && mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

async function captureShot(win, file) {
  try {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const image = await win.webContents.capturePage();
    fs.writeFileSync(file, image.toPNG());
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 在渲染进程里走一遍真实操作：开始定数练习、按正确键、完成 1 题；
 * 再进入文章模式解析并完成第 1 个字。返回可写入报告的 JSON。
 */
async function runSmoke(win) {
  const script = `
    (async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitFor = async (fn, timeout = 12000) => {
        const t0 = Date.now();
        while (Date.now() - t0 < timeout) {
          try { if (fn()) return true; } catch (e) {}
          await sleep(40);
        }
        throw new Error('waitFor timeout');
      };
      await waitFor(() => window.__HEJIAN__ && document.querySelector('.hero-title'));
      const out = {
        engine: window.XHPinyin && window.XHPinyin.version,
        title: document.title,
        h1: document.querySelector('.hero-title') && document.querySelector('.hero-title').innerText,
        keys: document.querySelectorAll('.key').length,
        tabs: Array.from(document.querySelectorAll('.mode-tab')).map((e) => e.innerText.split('\\n')[0]),
        app: window.__HEJIAN__.version
      };

      // 韵母定数：开始一次只做 1 题即结算的会话
      document.querySelector('[data-action="set-time-mode"][data-value="count"]').click();
      await sleep(90);
      const countBtn = document.querySelector('[data-action="set-train-value"][data-kind="count"][data-value="20"]');
      if (countBtn) countBtn.click();
      await sleep(90);
      document.querySelector('[data-action="start-session"]').click();
      await waitFor(() => window.__HEJIAN__.getState().session);
      await sleep(160);
      const st0 = window.__HEJIAN__.getState();
      const expectedKey = st0.session.expectedKeys[0];
      st0.session.countTarget = 1;
      window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code: 'Key' + expectedKey.toUpperCase(), key: expectedKey }));
      await waitFor(() => document.querySelector('.modal--result'), 10000);
      await sleep(200);
      const st1 = window.__HEJIAN__.getState();
      out.drill = {
        target: st1.session && st1.session.current ? st1.session.current.target : null,
        expectedKey,
        completed: st1.result && st1.result.completed,
        accuracy: st1.result && st1.result.accuracy,
        saved: st1.result && st1.result.saved,
        history: st1.history.length,
        storedHistory: JSON.parse(localStorage.getItem('hejian.history.v1') || '[]').length
      };
      document.querySelector('.modal--result .btn--ghost').click();
      await sleep(160);

      // 文章：解析第一篇并完成第一个字
      document.querySelector('.nav__item[data-view="articles"]').click();
      await waitFor(() => window.__HEJIAN__.getState().analysisStatus === 'ready', 15000);
      await sleep(160);
      const st2 = window.__HEJIAN__.getState();
      const analysis = st2.selectedAnalysis && st2.selectedAnalysis.analysis;
      out.article = {
        title: analysis && analysis.units && analysis.units.length ? document.querySelector('.detail-title').innerText : null,
        units: analysis ? analysis.units.length : 0,
        paragraphs: analysis ? analysis.paragraphs.length : 0
      };
      document.querySelector('[data-action="start-article"]').click();
      await waitFor(() => window.__HEJIAN__.getState().session && window.__HEJIAN__.getState().session.mode === 'article');
      await sleep(160);
      const st3 = window.__HEJIAN__.getState();
      out.articleSession = {
        char: st3.session.current.char,
        pinyin: st3.session.current.pinyin,
        code: st3.session.current.code,
        total: st3.session.article.totalUnits,
        zeroInitial: st3.session.current.zeroInitial
      };
      for (const ch of st3.session.current.code) {
        window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code: 'Key' + ch.toUpperCase(), key: ch }));
        await sleep(90);
      }
      await sleep(220);
      const st4 = window.__HEJIAN__.getState();
      out.articleProgress = {
        completed: st4.session.completed,
        index: st4.session.article.currentIndex,
        storedProgress: JSON.parse(localStorage.getItem('hejian.progress.v1') || '{}')
      };
      out.canonical = {
        yu: window.XHPinyin.charToCode('鱼').code,
        qu: window.XHPinyin.charToCode('去').code,
        nv: window.XHPinyin.charToCode('女').code
      };
      out.ok = out.engine === '1.0.0' && out.keys === 26 && out.drill.completed === 1 && out.drill.accuracy === 100 && out.drill.saved === true && out.article.units === 204 && out.articleSession.code === 'iu' && out.articleProgress.completed === 1 && out.canonical.yu === 'yu' && out.canonical.nv === 'nv';
      return out;
    })();
  `;
  return win.webContents.executeJavaScript(script, true);
}

async function finishSmoke(win) {
  let report = null;
  let error = null;
  try {
    await new Promise((resolve) => setTimeout(resolve, 350));
    if (SMOKE_SHOT) await captureShot(win, SMOKE_SHOT);
    report = await runSmoke(win);
  } catch (err) {
    error = { message: (err && err.message) || String(err), stack: (err && err.stack) || '' };
  }
  const payload = error ? { ok: false, error, at: new Date().toISOString() } : Object.assign({ at: new Date().toISOString(), shell: { electron: process.versions.electron, chrome: process.versions.chrome, packaged: app.isPackaged } }, report);
  if (SMOKE_OUTPUT) {
    try {
      fs.mkdirSync(path.dirname(SMOKE_OUTPUT), { recursive: true });
      fs.writeFileSync(SMOKE_OUTPUT, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      // 写报告失败时仍然把结果打到标准输出；退出码保持失败。
      error = error || { message: 'failed to write smoke output: ' + err.message };
    }
  }
  try { console.log(JSON.stringify(payload, null, 2)); } catch (err) { /* stdout 不可用时忽略 */ }
  app.exit(payload.ok ? 0 : 1);
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  const win = createWindow();
  try {
    await win.loadFile(APP_HTML);
  } catch (err) {
    if (IS_SMOKE) {
      const payload = { ok: false, error: { message: 'load failed: ' + err.message } };
      if (SMOKE_OUTPUT) {
        try { fs.writeFileSync(SMOKE_OUTPUT, JSON.stringify(payload, null, 2)); } catch (e) { /* ignore */ }
      }
      console.error(payload.error.message);
      app.exit(1);
      return;
    }
  }
  if (IS_SMOKE) {
    await finishSmoke(win);
    return;
  }
  // 正常模式下，窗口由 ready-to-show 显示。
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    const win = createWindow();
    win.loadFile(APP_HTML);
  }
});
