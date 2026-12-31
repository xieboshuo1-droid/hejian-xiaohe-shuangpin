/* 鹤键 · 小鹤双拼练习 — 应用状态、训练引擎与交互 */
(function () {
  'use strict';

  const S = window.XHScheme;
  const ST = window.XHStore;
  const MEM = window.XHMemory;
  const UI = window.XHUI;
  const esc = S.escapeHtml;

  const AudioCtor = window.AudioContext || window.webkitAudioContext;

  const storedSettings = ST.loadSettings();
  const storedPrefs = ST.loadPrefs();
  const noop = function () {};

  const state = {
    view: 'practice',
    settings: storedSettings,
    practice: {
      mode: storedPrefs.mode || 'final',
      timeMode: storedPrefs.timeMode || 'timed',
      timedSec: storedPrefs.timedSec || 60,
      countTarget: storedPrefs.countTarget || 50,
      finalGroups: storedPrefs.finalGroups || S.FINAL_GROUPS.map((g) => g.id),
      initialGroups: storedPrefs.initialGroups || S.INITIAL_GROUPS.map((g) => g.id),
      focusKeys: null,
      focusRole: null
    },
    session: null,
    result: null,
    modal: null,
    history: ST.loadHistory(),
    userArticles: ST.loadArticles(),
    progress: ST.loadProgress(),
    memoryArchive: MEM ? MEM.normalizeArchive(ST.loadMemory()) : { cards: {}, sentences: {}, totals: {}, updatedAt: 0 },
    memoryDeckSize: 0,
    selectedArticleId: storedPrefs.lastArticleId || null,
    selectedAnalysis: null,
    analysisStatus: 'idle',
    analysisError: null,
    storageOK: ST.testStorage(),
    ui: {
      previewKey: null,
      flashKey: null,
      flashType: null,
      targetKey: null,
      feedback: null,
      reportHeat: 'error',
      reportRole: 'all'
    }
  };

  const timers = {
    tick: null,
    flash: null,
    advance: null,
    memoryPreview: null,
    memoryFeedback: null
  };

  let audioCtx = null;
  const analysisCache = new Map();
  const pendingAnalysis = new Map();
  const chapterAnalysisCache = new Map();
  let charPoolCache = null;
  let memoryData = null;
  let importToken = 0;
  let importFileInfo = null;
  let importChapterTimer = null;

  /* ======================================================================
     基础工具
     ====================================================================== */
  function qs(id) {
    return document.getElementById(id);
  }

  function findArticle(id) {
    return UI.allArticles(state).find((a) => a.id === id) || null;
  }

  function activeSession() {
    return state.session;
  }

  function isLocked() {
    return !!state.session || !!state.result;
  }

  function blurActive() {
    const el = document.activeElement;
    if (el && el !== document.body && typeof el.blur === 'function') el.blur();
  }

  function setText(id, text) {
    const el = qs(id);
    if (el) el.textContent = text;
  }

  function scrollMainTop() {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      window.scrollTo(0, 0);
    }
  }

  function toast(message, type) {
    const root = qs('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' is-' + type : '');
    const iconName = type === 'error' ? 'info' : (type === 'success' ? 'check' : 'info');
    el.innerHTML = S.icon(iconName, { size: 14 }) + '<span>' + esc(message) + '</span>';
    root.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity .2s ease, transform .2s ease';
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 240);
    }, 2500);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light';
  }

  function persistPrefs() {
    const p = state.practice;
    ST.savePrefs({
      mode: p.mode,
      timeMode: p.timeMode,
      timedSec: p.timedSec,
      countTarget: p.countTarget,
      finalGroups: p.finalGroups,
      initialGroups: p.initialGroups,
      lastArticleId: state.selectedArticleId
    });
  }

  function persistSettings() {
    const ok = ST.saveSettings(state.settings);
    if (!ok) state.storageOK = false;
    return ok;
  }

  /* ======================================================================
     声音
     ====================================================================== */
  function audio() {
    if (!state.settings.sound || !AudioCtor) return null;
    try {
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(noop);
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function tone(ctx, freq, start, duration, type, volume) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.03, ctx.currentTime + start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration + 0.02);
    } catch (err) {
      /* 音频失败不影响练习 */
    }
  }

  function playSound(kind) {
    const ctx = audio();
    if (!ctx) return;
    if (kind === 'correct') {
      tone(ctx, 820, 0, 0.055, 'sine', 0.028);
    } else if (kind === 'wrong') {
      tone(ctx, 190, 0, 0.12, 'triangle', 0.045);
      tone(ctx, 142, 0.04, 0.14, 'sine', 0.032);
    } else if (kind === 'finish') {
      tone(ctx, 523.25, 0, 0.16, 'sine', 0.035);
      tone(ctx, 659.25, 0.11, 0.18, 'sine', 0.032);
      tone(ctx, 783.99, 0.22, 0.3, 'sine', 0.028);
    }
  }

  /* ======================================================================
     分析：文章与单字
     ====================================================================== */
  function ensureSelectedArticle() {
    const list = UI.allArticles(state);
    let selected = list.find((a) => a.id === state.selectedArticleId);
    if (!selected) {
      selected = list[0] || null;
      state.selectedArticleId = selected ? selected.id : null;
    }
    return selected;
  }

  function buildAnalysis(article) {
    const raw = window.XHPinyin.analyze(article.text);
    const units = [];
    (raw.units || []).forEach((u) => {
      const code = String((u && u.code) || '').toLowerCase();
      if (!/^[a-z]{2}$/.test(code) || !u || typeof u.char !== 'string' || !Number.isFinite(Number(u.charIndex))) return;
      units.push({
        char: u.char,
        charIndex: Number(u.charIndex),
        pinyin: u.pinyin || u.pinyinPlain || '',
        pinyinPlain: u.pinyinPlain || '',
        initial: u.initial || '',
        final: u.final || '',
        initialKey: u.initialKey || '',
        finalKey: u.finalKey || '',
        code,
        zeroInitial: !!u.zeroInitial
      });
    });
    let paragraphs = UI.buildParagraphsFallback(article.text);
    if (!paragraphs.length) paragraphs = [{ start: 0, end: article.text.length, text: article.text }];
    let p = 0;
    units.forEach((u) => {
      while (p < paragraphs.length - 1 && u.charIndex >= paragraphs[p].end) p += 1;
      u.paraIndex = p;
    });
    const analysis = {
      articleId: article.id,
      text: article.text,
      units,
      paragraphs,
      unitCharSet: new Set(units.map((u) => u.charIndex)),
      hanziCount: raw.hanziCount || units.length,
      skipped: raw.skipped || []
    };
    if (Array.isArray(article.chapters) && article.chapters.length) {
      // 章节标题不参与跟打：每章只取 [start, end) 的正文单位。
      const ranges = {};
      let ptr = 0;
      article.chapters.forEach((chapter) => {
        while (ptr < units.length && units[ptr].charIndex < chapter.start) ptr += 1;
        const startUnit = ptr;
        while (ptr < units.length && units[ptr].charIndex < chapter.end) ptr += 1;
        ranges[chapter.id] = { startUnit, endUnit: ptr, count: ptr - startUnit };
      });
      analysis.chapterRanges = ranges;
    }
    return analysis;
  }

  /**
   * 章节懒解析：只分析当前这一章的正文，不分析整本小说。
   * 1.3M 字整本小说导入/选章时不做整篇拼音分析；点开某章才解析该章。
   */
  function getChapterAnalysis(article, chapter) {
    if (!article || !chapter) return null;
    const key = article.id + '#' + chapter.id;
    if (chapterAnalysisCache.has(key)) return chapterAnalysisCache.get(key);
    const text = article.text.slice(chapter.start, chapter.end);
    const analysis = buildAnalysis({ id: article.id + '#' + chapter.id, text });
    analysis.articleId = article.id;
    analysis.chapterId = chapter.id;
    chapterAnalysisCache.set(key, analysis);
    return analysis;
  }

  function chapterEstimate(article, chapter) {
    if (!article || !chapter) return 0;
    const declared = Number(chapter.chars);
    if (Number.isFinite(declared) && declared > 0) return declared;
    return window.XHChapters ? window.XHChapters.countHanzi(article.text.slice(chapter.start, chapter.end)) : 0;
  }

  function chapterTotalFor(article, chapter, cached) {
    if (cached) return cached.units.length;
    const key = article.id + '#' + chapter.id;
    if (chapterAnalysisCache.has(key)) return chapterAnalysisCache.get(key).units.length;
    return chapterEstimate(article, chapter);
  }

  function updateProgressTotal(id, totalUnits) {
    const p = state.progress[id];
    if (!p) return;
    p.totalUnits = totalUnits;
    if (p.index > totalUnits) p.index = totalUnits;
    p.completed = totalUnits > 0 && p.index >= totalUnits;
    if (p.completed) p.index = totalUnits;
    p.updatedAt = Date.now();
    if (!ST.saveProgress(state.progress)) state.storageOK = false;
  }

  /**
   * 章节文章的进度：每个章节单独记录 index/totalUnits/completed；
   * 文章级 index = 各章已完成单位之和，completed = 所有章节都完成。
   */
  function persistChapterProgress(session, ts) {
    const art = session && session.article;
    if (!art || !art.chapterId) return;
    const prog = state.progress[art.id] || {};
    const chapters = Object.assign({}, prog.chapters || {});
    chapters[art.chapterId] = {
      index: Math.max(0, Math.min(art.currentIndex, art.totalUnits)),
      totalUnits: art.totalUnits,
      completed: art.currentIndex >= art.totalUnits,
      updatedAt: ts
    };
    const totals = art.chapterTotals || {};
    let overallTotal = 0;
    let overallDone = 0;
    let allDone = true;
    (art.chapters || []).forEach((ch) => {
      const count = totals[ch.id] != null ? Number(totals[ch.id]) : 0;
      overallTotal += count;
      const cp = chapters[ch.id];
      const done = cp ? Math.max(0, Math.min(Number(cp.index) || 0, count)) : 0;
      overallDone += done;
      if (!(count > 0 && cp && (cp.completed || done >= count))) allDone = false;
    });
    state.progress[art.id] = {
      index: overallDone,
      totalUnits: overallTotal,
      completed: allDone && overallTotal > 0,
      chapterId: art.chapterId,
      chapters,
      updatedAt: ts
    };
    if (!ST.saveProgress(state.progress)) state.storageOK = false;
  }

  function ensureAnalysis(article) {
    const id = article.id;
    if (analysisCache.has(id)) {
      const analysis = analysisCache.get(id);
      if (state.selectedArticleId === id) {
        state.selectedAnalysis = { articleId: id, analysis };
        state.analysisStatus = 'ready';
        state.analysisError = null;
      }
      return Promise.resolve(analysis);
    }
    if (pendingAnalysis.has(id)) {
      if (state.selectedArticleId === id) {
        state.analysisStatus = 'loading';
        state.analysisError = null;
      }
      return pendingAnalysis.get(id);
    }
    if (state.selectedArticleId === id) {
      state.analysisStatus = 'loading';
      state.analysisError = null;
      state.selectedAnalysis = null;
      renderAll();
    }
    const promise = new Promise((resolve, reject) => {
      window.setTimeout(function () {
        try {
          const analysis = buildAnalysis(article);
          analysisCache.set(id, analysis);
          // 章节文章的总量/进度按章节保存，不能被整篇单位数覆盖。
          if (!article.chapters || !article.chapters.length) updateProgressTotal(id, analysis.units.length);
          pendingAnalysis.delete(id);
          if (state.selectedArticleId === id) {
            state.selectedAnalysis = { articleId: id, analysis };
            state.analysisStatus = 'ready';
            state.analysisError = null;
            renderAll();
          }
          resolve(analysis);
        } catch (err) {
          pendingAnalysis.delete(id);
          if (state.selectedArticleId === id) {
            state.analysisStatus = 'error';
            state.analysisError = (err && err.message) || String(err);
            state.selectedAnalysis = null;
            renderAll();
          }
          reject(err);
        }
      }, 25);
    });
    pendingAnalysis.set(id, promise);
    return promise;
  }

  function selectedArticleForRender() {
    return UI.selectedArticle(state);
  }

  function isChaptered(article) {
    return !!(article && Array.isArray(article.chapters) && article.chapters.length);
  }

  function selectArticle(id) {
    if (state.session || state.modal || state.result) return;
    const article = findArticle(id);
    if (!article) return;
    if (isChaptered(article)) {
      // 章节小说按章懒解析：选书时不分析整本。
      if (state.selectedArticleId === id) return;
      state.selectedArticleId = id;
      persistPrefs();
      state.selectedAnalysis = null;
      state.analysisStatus = 'ready';
      state.analysisError = null;
      renderAll();
      return;
    }
    if (state.selectedArticleId === id) {
      if (!analysisCache.has(id) && !pendingAnalysis.has(id)) ensureAnalysis(article).catch(noop);
      return;
    }
    state.selectedArticleId = id;
    persistPrefs();
    const cached = analysisCache.get(id);
    state.selectedAnalysis = cached ? { articleId: id, analysis: cached } : null;
    state.analysisStatus = cached ? 'ready' : 'loading';
    state.analysisError = null;
    renderAll();
    if (!cached) ensureAnalysis(article).catch(noop);
  }

  function prepareArticlesOnEnter() {
    const selected = ensureSelectedArticle();
    state.analysisError = null;
    if (!selected) {
      state.selectedAnalysis = null;
      state.analysisStatus = 'idle';
      return;
    }
    if (isChaptered(selected)) {
      state.selectedAnalysis = null;
      state.analysisStatus = 'ready';
      return;
    }
    const cached = analysisCache.get(selected.id);
    state.selectedAnalysis = cached ? { articleId: selected.id, analysis: cached } : null;
    state.analysisStatus = cached ? 'ready' : (pendingAnalysis.has(selected.id) ? 'loading' : 'loading');
    if (!cached && !pendingAnalysis.has(selected.id)) {
      ensureAnalysis(selected).catch(noop);
    } else if (!cached && pendingAnalysis.has(selected.id)) {
      ensureAnalysis(selected).catch(noop);
    }
  }

  function getCharPool() {
    if (charPoolCache) return charPoolCache;
    let chars = S.getSingleChars();
    if (!chars.length) {
      const text = S.getSamples().map((a) => a.text).join('');
      chars = Array.from(new Set(Array.from(text).filter((ch) => /[\u3400-\u4dbf\u4e00-\u9fff]/.test(ch))));
    }
    const out = [];
    const seen = new Set();
    chars.forEach((raw) => {
      if (typeof raw !== 'string') return;
      const ch = Array.from(raw)[0];
      if (!ch || seen.has(ch)) return;
      let info = null;
      try {
        info = window.XHPinyin.charToCode(ch);
      } catch (err) {
        info = null;
      }
      if (!info || !info.code || !/^[a-z]{2}$/i.test(info.code)) return;
      seen.add(ch);
      out.push({
        char: ch,
        pinyin: info.pinyin || info.pinyinPlain || '',
        code: String(info.code).toLowerCase(),
        initial: info.initial || '',
        final: info.final || '',
        initialKey: info.initialKey || '',
        finalKey: info.finalKey || '',
        zeroInitial: !!info.zeroInitial
      });
    });
    charPoolCache = out;
    return out;
  }

  /* ======================================================================
     记忆卡：卡组、句子与存档
     ====================================================================== */
  function ensureMemoryData() {
    if (memoryData) return memoryData;
    if (!MEM) throw new Error('缺少记忆卡模块。');
    memoryData = MEM.buildData(window.XHPinyin);
    state.memoryDeckSize = memoryData.deck.length;
    return memoryData;
  }

  function memoryPracticedSet() {
    return new Set(Object.keys(state.memoryArchive.cards || {}));
  }

  /** 已练过的韵母 = 已练键位卡包含的全部韵母（双韵母键一次覆盖两个）。 */
  function memoryPracticedFinals() {
    const data = ensureMemoryData();
    const keys = memoryPracticedSet();
    const finals = new Set();
    data.deck.forEach((card) => {
      if (keys.has(card.id)) card.finals.forEach((f) => finals.add(f));
    });
    return finals;
  }

  function memoryWrongBook() {
    return (state.memoryArchive && state.memoryArchive.wrongBook) || {};
  }

  /** 每张键位卡的权重：基础 1 + 错题本中的错误次数。 */
  function memoryWeights() {
    const data = ensureMemoryData();
    const book = memoryWrongBook();
    const out = {};
    data.deck.forEach((card) => { out[card.id] = MEM.cardWeight(book, card.id); });
    return out;
  }

  function memorySentenceUsage() {
    const out = {};
    const sentences = (state.memoryArchive && state.memoryArchive.sentences) || {};
    Object.keys(sentences).forEach((id) => { out[id] = Number(sentences[id].done) || 0; });
    return out;
  }

  function stopMemoryFeedbackTimer() {
    if (timers.memoryFeedback) {
      window.clearInterval(timers.memoryFeedback);
      timers.memoryFeedback = null;
    }
  }

  function clearSessionState() {
    stopTick();
    clearAdvanceTimer();
    clearFlashTimer();
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    state.session = null;
    state.result = null;
    state.ui.feedback = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    state.ui.targetKey = null;
    state.ui.previewKey = null;
  }

  function memoryTarget(session) {
    if (!session || !session.memory) return null;
    const data = ensureMemoryData();
    return data.sentences.find((s) => s.id === session.memory.targetId) || null;
  }

  function saveMemoryArchive() {
    const ok = ST.saveMemory(state.memoryArchive);
    if (!ok) state.storageOK = false;
    return ok;
  }

  /* ======================================================================
     渲染与滚动
     ====================================================================== */
  function scrollReaderCurrent() {
    const body = qs('readerBody');
    if (!body) return;
    const current = body.querySelector('.reader-char.is-current');
    if (!current) return;
    const target = current.offsetTop - body.clientHeight / 2 + current.clientHeight / 2;
    body.scrollTop = Math.max(0, target);
  }

  function renderAll() {
    const app = qs('app');
    if (!app) return;
    applyTheme();
    const wasResult = !!state.result;
    app.innerHTML = UI.renderApp(state);
    const modalRoot = qs('modal-root');
    if (modalRoot) modalRoot.innerHTML = UI.renderModal(state);
    document.body.classList.toggle('modal-open', !!(state.modal || state.result));
    if (state.session && state.session.mode === 'article' && state.session.stage !== 'paused') {
      scrollReaderCurrent();
    }
    // 结果弹窗出现时，自动聚焦主按钮（只做一次聚焦，避免 timer 干扰）
    if (wasResult && state.result) {
      window.setTimeout(function () {
        if (!state.result) return;
        focusModalSelector('.modal--result .btn--primary');
      }, 30);
    }
    // 记忆卡藏起韵母时，把光标放进输入框，直接打字即可。
    if (!state.modal && !state.result && state.session && state.session.mode === 'memory' &&
        state.session.stage !== 'paused' && state.session.memory &&
        state.session.memory.phase === 'recall' && state.session.memory.hiddenRole === 'final') {
      window.setTimeout(function () {
        const current = state.session;
        if (!current || current.mode !== 'memory' || !current.memory || current.memory.phase !== 'recall' || current.memory.hiddenRole !== 'final') return;
        const input = qs('memoryInput');
        if (input && document.activeElement !== input) input.focus();
      }, 20);
    }
  }

  function focusModalSelector(selector) {
    const root = qs('modal-root');
    if (!root) return;
    const el = root.querySelector(selector);
    if (el && typeof el.focus === 'function') {
      try {
        el.focus({ preventScroll: true });
      } catch (err) {
        el.focus();
      }
    }
  }

  function focusFirstModal() {
    const root = qs('modal-root');
    if (!root) return;
    const preferred = root.querySelector('.modal--confirm .btn--ghost, .modal--result .btn--primary');
    if (preferred) {
      preferred.focus({ preventScroll: true });
      return;
    }
    const focusable = root.querySelector('button:not([disabled]), input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]');
    if (focusable) focusable.focus({ preventScroll: true });
  }

  function trapFocus(event) {
    const root = qs('modal-root');
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !root.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !root.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ======================================================================
     会话：通用
     ====================================================================== */
  function baseSession(mode, opts) {
    const meta = S.MODE_META[mode];
    const timed = !!(opts && opts.timed);
    return {
      id: S.uid('s'),
      mode,
      modeLabel: meta.label,
      config: JSON.parse(JSON.stringify(state.practice)),
      scopeLabel: (opts && opts.scopeLabel) || '',
      title: (opts && opts.title) || '',
      pool: [],
      queue: [],
      lastTarget: null,
      current: null,
      currentRef: null,
      expectedKeys: [],
      stepRoles: [],
      stepIndex: 0,
      stepErrors: [],
      unitHadError: false,
      completed: 0,
      correctUnits: 0,
      errors: 0,
      keystrokes: 0,
      combo: 0,
      bestCombo: 0,
      keyStats: {},
      wrongKeys: {},
      roleStats: { initial: {}, final: {}, zero: {} },
      mistakes: [],
      started: false,
      startTime: null,
      elapsedMs: 0,
      elapsedSec: 0,
      stage: 'ready',
      timed,
      limitSec: timed ? state.practice.timedSec : null,
      countTarget: timed ? null : state.practice.countTarget,
      locked: false,
      errorMode: state.settings.errorMode,
      article: (opts && opts.article) || null,
      articleId: (opts && opts.articleId) || null,
      articleTitle: (opts && opts.articleTitle) || ''
    };
  }

  function currentElapsedMs(session) {
    if (!session) return 0;
    if (!session.started) return 0;
    if (session.stage === 'running') {
      return (session.elapsedMs || 0) + Math.max(0, performance.now() - (session.startTime || performance.now()));
    }
    return session.elapsedMs || 0;
  }

  function stopTick() {
    if (timers.tick) {
      window.clearInterval(timers.tick);
      timers.tick = null;
    }
  }

  function startTick() {
    stopTick();
    timers.tick = window.setInterval(tick, 100);
  }

  function tick() {
    const session = state.session;
    if (!session || session.stage !== 'running' || !session.started) return;
    const elapsedSec = currentElapsedMs(session) / 1000;
    session.elapsedSec = elapsedSec;
    const hud = UI.sessionHud(session, elapsedSec);
    setText('hudTime', hud.time);
    setText('hudTimeLabel', hud.timeLabel);
    setText('hudSub', hud.sub);
    setText('hudSpeedValue', hud.speedText);
    const fill = qs('sessionProgressFill');
    if (fill) fill.style.width = Math.max(0, Math.min(100, hud.progress)).toFixed(2) + '%';
    if (session.timed && elapsedSec >= session.limitSec) {
      finishSession('time');
    }
  }

  function clearFlashTimer() {
    if (timers.flash) {
      window.clearTimeout(timers.flash);
      timers.flash = null;
    }
  }

  function clearAdvanceTimer() {
    if (timers.advance) {
      window.clearTimeout(timers.advance);
      timers.advance = null;
    }
  }

  function stopMemoryPreviewTimer() {
    if (timers.memoryPreview) {
      window.clearInterval(timers.memoryPreview);
      timers.memoryPreview = null;
    }
  }

  function setFlash(key, type) {
    clearFlashTimer();
    state.ui.flashKey = key;
    state.ui.flashType = type;
    timers.flash = window.setTimeout(function () {
      state.ui.flashKey = null;
      state.ui.flashType = null;
      timers.flash = null;
      const keys = document.querySelectorAll('.key.is-correct, .key.is-wrong');
      keys.forEach(function (el) {
        el.classList.remove('is-correct', 'is-wrong');
      });
    }, 230);
  }

  /* ======================================================================
     会话：出题与开始
     ====================================================================== */
  function practiceScopeLabel(mode) {
    const p = state.practice;
    if (mode === 'memory') {
      return '新卡预看 3 秒 · 复习直接作答 · ' + (state.memoryDeckSize || 0) + ' 张键位卡 / 34 韵母';
    }
    if (mode === 'final') {
      if (p.focusKeys && p.focusKeys.length) return '弱键专练 · ' + p.focusKeys.map((k) => k.toUpperCase()).join(' / ');
      const groups = S.FINAL_GROUPS.filter((g) => p.finalGroups.includes(g.id));
      if (groups.length === S.FINAL_GROUPS.length) return '全部 34 个韵母';
      return groups.map((g) => g.label).join(' + ');
    }
    if (mode === 'initial') {
      if (p.focusKeys && p.focusKeys.length) return '弱键专练 · ' + p.focusKeys.map((k) => k.toUpperCase()).join(' / ');
      const groups = S.INITIAL_GROUPS.filter((g) => p.initialGroups.includes(g.id));
      if (groups.length === S.INITIAL_GROUPS.length) return '全部 23 个声母';
      return groups.map((g) => g.label).join(' + ');
    }
    return '常用字库 · ' + Math.max(1, getCharPool().length) + ' 字';
  }

  function buildDrillPool(mode) {
    const p = state.practice;
    if (mode === 'final') {
      let finals = S.FINAL_GROUPS.filter((g) => p.finalGroups.includes(g.id)).flatMap((g) => g.finals);
      if (p.focusKeys && p.focusRole === 'final') {
        finals = S.ALL_FINALS.filter((f) => p.focusKeys.includes(S.FINAL_TO_KEY[f]));
      }
      if (!finals.length) finals = S.ALL_FINALS.slice();
      return finals.map((f) => ({
        kind: 'final',
        target: f,
        expectedKey: S.FINAL_TO_KEY[f],
        example: S.getFinalExample(f)
      }));
    }
    if (mode === 'initial') {
      let initials = S.INITIAL_GROUPS.filter((g) => p.initialGroups.includes(g.id)).flatMap((g) => g.initials);
      if (p.focusKeys && p.focusRole === 'initial') {
        initials = S.ALL_INITIALS.filter((i) => p.focusKeys.includes(S.INITIAL_TO_KEY[i]));
      }
      if (!initials.length) initials = S.ALL_INITIALS.slice();
      return initials.map((i) => ({
        kind: 'initial',
        target: i,
        expectedKey: S.INITIAL_TO_KEY[i],
        example: S.getInitialExample(i)
      }));
    }
    return getCharPool().map((c) => Object.assign({ kind: 'char' }, c));
  }

  function promptKey(prompt) {
    return prompt.kind === 'char' ? prompt.char : prompt.target;
  }

  function refillQueue(session) {
    let q = S.shuffle(session.pool);
    if (q.length > 1 && session.lastTarget != null && promptKey(q[0]) === session.lastTarget) {
      const tmp = q[0];
      q[0] = q[1];
      q[1] = tmp;
    }
    session.queue = q;
  }

  function nextDrillPrompt(session) {
    if (!session.queue.length) refillQueue(session);
    const prompt = session.queue.shift();
    session.lastTarget = promptKey(prompt);
    session.currentRef = prompt;
    return prompt;
  }

  function assignDrillPrompt(session) {
    const prompt = nextDrillPrompt(session);
    if (prompt.kind === 'char') {
      session.current = {
        char: prompt.char,
        pinyin: prompt.pinyin,
        code: prompt.code,
        initial: prompt.initial,
        final: prompt.final,
        initialKey: prompt.initialKey,
        finalKey: prompt.finalKey,
        zeroInitial: !!prompt.zeroInitial
      };
      session.expectedKeys = prompt.code.split('');
      session.stepRoles = [prompt.zeroInitial ? 'zero' : 'initial', 'final'];
    } else {
      session.current = { target: prompt.target, example: prompt.example || null };
      session.expectedKeys = [prompt.expectedKey];
      session.stepRoles = [prompt.kind === 'initial' ? 'initial' : 'final'];
    }
    session.stepIndex = 0;
    session.stepErrors = new Array(session.expectedKeys.length).fill(false);
    session.unitHadError = false;
    state.ui.feedback = null;
    state.ui.targetKey = null;
  }

  function assignArticleUnit(session, index) {
    const unit = session.article.units[index];
    if (!unit) return;
    session.current = {
      char: unit.char,
      charIndex: unit.charIndex,
      pinyin: unit.pinyin,
      code: unit.code,
      initial: unit.initial,
      final: unit.final,
      initialKey: unit.initialKey,
      finalKey: unit.finalKey,
      zeroInitial: !!unit.zeroInitial,
      paraIndex: unit.paraIndex
    };
    session.expectedKeys = unit.code.split('');
    session.stepRoles = [unit.zeroInitial ? 'zero' : 'initial', 'final'];
    session.stepIndex = 0;
    session.stepErrors = new Array(session.expectedKeys.length).fill(false);
    session.unitHadError = false;
    state.ui.feedback = null;
    state.ui.targetKey = null;
  }

  function startDrill() {
    if (state.modal || state.result || state.session) return;
    const mode = state.practice.mode;
    if (mode === 'memory') {
      startMemorySession();
      return;
    }
    const pool = buildDrillPool(mode);
    if (!pool.length) {
      toast('题库为空，请检查内容文件是否完整。', 'error');
      return;
    }
    const timed = state.practice.timeMode === 'timed';
    const session = baseSession(mode, {
      timed,
      scopeLabel: practiceScopeLabel(mode),
      title: ''
    });
    session.pool = pool;
    session.queue = S.shuffle(pool);
    session.lastTarget = null;
    assignDrillPrompt(session);
    state.session = session;
    state.result = null;
    state.modal = null;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    state.ui.previewKey = null;
    state.view = 'practice';
    stopTick();
    clearAdvanceTimer();
    clearFlashTimer();
    renderAll();
    blurActive();
    scrollMainTop();
  }

  function startArticleRequest(articleId, restart, chapterId) {
    if (state.modal || state.result || state.session) return;
    const article = findArticle(articleId);
    if (!article) return;
    state.selectedArticleId = articleId;
    persistPrefs();
    // 章节小说：只懒解析当前章，不在导入/选书时分析整本 1.3M 字。
    if (Array.isArray(article.chapters) && article.chapters.length) {
      startChapterArticle(article, !!restart, chapterId || null);
      return;
    }
    ensureAnalysis(article).then(function (analysis) {
      if (state.view !== 'articles' || state.session || state.modal || state.result) return;
      if (state.selectedArticleId !== articleId) return;
      if (!analysis || !analysis.units || !analysis.units.length) {
        toast('这篇文章里没有可练习的汉字。', 'error');
        return;
      }
      const total = analysis.units.length;
      let prog = state.progress[articleId];
      let startIndex = 0;
      if (restart || !prog || prog.completed || prog.index >= total) {
        startIndex = 0;
        state.progress[articleId] = { index: 0, totalUnits: total, completed: false, updatedAt: Date.now() };
        if (!ST.saveProgress(state.progress)) state.storageOK = false;
      } else {
        startIndex = Math.max(0, Math.min(total - 1, Number(prog.index) || 0));
      }
      const session = baseSession('article', {
        timed: false,
        scopeLabel: '《' + article.title + '》',
        title: article.title,
        articleId: article.id,
        articleTitle: article.title,
        article: {
          id: article.id,
          title: article.title,
          analysis,
          units: analysis.units,
          totalUnits: total,
          startIndex,
          currentIndex: startIndex
        }
      });
      session.pool = [];
      session.queue = [];
      session.currentRef = null;
      session.countTarget = null;
      session.expectedKeys = [];
      session.stepRoles = [];
      assignArticleUnit(session, startIndex);
      state.session = session;
      state.result = null;
      state.modal = null;
      state.selectedAnalysis = { articleId: article.id, analysis };
      state.analysisStatus = 'ready';
      state.ui.feedback = null;
      state.ui.targetKey = null;
      state.ui.flashKey = null;
      state.ui.flashType = null;
      state.ui.previewKey = null;
      state.view = 'articles';
      stopTick();
      clearAdvanceTimer();
      clearFlashTimer();
      renderAll();
      blurActive();
      scrollMainTop();
    }).catch(function () {
      toast('文章解析失败，请检查文本内容。', 'error');
    });
  }

  /** 按章节开始/继续：一次只练一章；只懒解析当前章，进度按章保存。 */
  function startChapterArticle(article, restart, chapterId) {
    const chapters = article.chapters.slice();
    if (!chapters.length) return;
    let chaptersMap = state.progress[article.id] && state.progress[article.id].chapters
      ? Object.assign({}, state.progress[article.id].chapters)
      : {};
    let targetId = null;
    if (chapterId && chapters.some((c) => c.id === chapterId)) targetId = chapterId;
    if (restart && !chapterId) {
      chaptersMap = {};
      targetId = chapters[0].id;
    }
    if (restart && targetId) delete chaptersMap[targetId];
    if (!targetId) {
      const prog = state.progress[article.id] || {};
      const active = prog.chapterId ? chapters.find((c) => c.id === prog.chapterId) : null;
      const activeRec = active ? chaptersMap[active.id] : null;
      if (active && activeRec && !activeRec.completed) targetId = active.id;
      if (!targetId) {
        const next = chapters.find((ch) => {
          const rec = chaptersMap[ch.id];
          const total = chapterTotalFor(article, ch);
          return total > 0 && !(rec && (rec.completed || (Number(rec.index) || 0) >= total));
        });
        targetId = (next || chapters[0]).id;
      }
    }
    let chapterIndex = chapters.findIndex((c) => c.id === targetId);
    if (chapterIndex < 0) {
      chapterIndex = 0;
      targetId = chapters[0].id;
    }
    const chapter = chapters[chapterIndex];
    const chapterAnalysis = getChapterAnalysis(article, chapter);
    if (!chapterAnalysis || !chapterAnalysis.units.length) {
      toast('这一章没有可练习的汉字。', 'error');
      return;
    }
    const chapterTotal = chapterAnalysis.units.length;
    // 当前章用解析后的真实单位数；未打开的章用章节估算字数（不触发整篇解析）。
    const chapterTotals = {};
    chapters.forEach((ch) => {
      chapterTotals[ch.id] = ch.id === chapter.id ? chapterTotal : chapterTotalFor(article, ch);
    });
    let charsChanged = false;
    chapters.forEach((ch) => {
      const total = chapterTotals[ch.id];
      if (Number(ch.chars) !== total) {
        ch.chars = total;
        charsChanged = true;
      }
    });
    if (charsChanged) {
      if (!ST.saveArticles(state.userArticles)) state.storageOK = false;
    }
    const savedChapter = chaptersMap[targetId];
    let startIndex = 0;
    if (!restart && savedChapter) {
      startIndex = Math.max(0, Math.min(chapterTotal - 1, Number(savedChapter.index) || 0));
      if (savedChapter.completed || startIndex >= chapterTotal) startIndex = 0;
    }
    let overallTotal = 0;
    let overallDone = 0;
    let allDone = true;
    chapters.forEach((ch) => {
      const count = chapterTotals[ch.id] || 0;
      overallTotal += count;
      const rec = chaptersMap[ch.id];
      const done = rec ? Math.max(0, Math.min(Number(rec.index) || 0, count)) : 0;
      overallDone += done;
      if (!(count > 0 && rec && (rec.completed || done >= count))) allDone = false;
    });
    state.progress[article.id] = {
      index: overallDone,
      totalUnits: overallTotal,
      completed: allDone && overallTotal > 0,
      chapterId: targetId,
      chapters: chaptersMap,
      updatedAt: Date.now()
    };
    if (!ST.saveProgress(state.progress)) state.storageOK = false;

    const session = baseSession('article', {
      timed: false,
      scopeLabel: '《' + article.title + '》· ' + chapter.title,
      title: article.title,
      articleId: article.id,
      articleTitle: article.title,
      article: {
        id: article.id,
        title: article.title,
        analysis: chapterAnalysis,
        units: chapterAnalysis.units,
        totalUnits: chapterTotal,
        startIndex,
        currentIndex: startIndex,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        chapterIndex,
        chapterCount: chapters.length,
        articleTotal: overallTotal,
        chapterTotals,
        chapters: chapters.map((c) => ({ id: c.id, title: c.title, start: c.start, end: c.end, chars: c.chars }))
      }
    });
    session.pool = [];
    session.queue = [];
    session.currentRef = null;
    session.countTarget = null;
    session.expectedKeys = [];
    session.stepRoles = [];
    assignArticleUnit(session, startIndex);
    state.session = session;
    state.result = null;
    state.modal = null;
    // 章节小说不需要整篇分析；选书页/章节列表用章节估算字数即可。
    state.selectedAnalysis = null;
    state.analysisStatus = 'ready';
    state.analysisError = null;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    state.ui.previewKey = null;
    state.view = 'articles';
    stopTick();
    clearAdvanceTimer();
    clearFlashTimer();
    renderAll();
    blurActive();
    scrollMainTop();
  }

  /* ======================================================================
     记忆卡：3 秒预览 → 隐藏一半 → 答对才进下一张
     ====================================================================== */
  function memoryPreviewRemaining(session) {
    const mem = session && session.memory;
    if (!mem) return 0;
    if (mem.phase === 'preview' && mem.previewStartedAt && session.stage !== 'paused') {
      return Math.max(0, mem.previewRemainingMs - (performance.now() - mem.previewStartedAt));
    }
    return Math.max(0, mem.previewRemainingMs || 0);
  }

  function updateMemoryPreviewDom(remaining) {
    const countdown = qs('memoryCountdown');
    const fill = qs('memoryPreviewFill');
    if (countdown) countdown.textContent = (Math.max(0, remaining) / 1000).toFixed(1);
    if (fill) fill.style.width = Math.max(0, Math.min(100, (remaining / MEM.PREVIEW_MS) * 100)).toFixed(1) + '%';
  }

  function startMemoryPreviewTimer(session) {
    stopMemoryPreviewTimer();
    if (!session || !session.memory || session.memory.phase !== 'preview') return;
    if (!session.memory.previewStartedAt) session.memory.previewStartedAt = performance.now();
    timers.memoryPreview = window.setInterval(function () {
      const current = state.session;
      if (!current || current !== session || !current.memory || current.memory.phase !== 'preview' || current.stage === 'paused' || current.stage === 'ended') {
        stopMemoryPreviewTimer();
        return;
      }
      const mem = current.memory;
      const remaining = Math.max(0, mem.previewRemainingMs - (performance.now() - mem.previewStartedAt));
      updateMemoryPreviewDom(remaining);
      if (remaining <= 0) {
        stopMemoryPreviewTimer();
        mem.previewRemainingMs = 0;
        mem.previewStartedAt = null;
        mem.phase = 'recall';
        mem.retryNote = false;
        state.ui.feedback = null;
        state.ui.targetKey = null;
        renderAll();
      }
    }, 50);
  }

  function memoryFeedbackRemaining(session) {
    const mem = session && session.memory;
    if (!mem) return 0;
    if (mem.phase === 'feedback' && mem.feedbackStartedAt && session.stage !== 'paused') {
      return Math.max(0, mem.feedbackRemainingMs - (performance.now() - mem.feedbackStartedAt));
    }
    return Math.max(0, mem.feedbackRemainingMs || 0);
  }

  function updateMemoryFeedbackDom(remaining) {
    const countdown = qs('memoryFeedbackCountdown');
    const fill = qs('memoryFeedbackFill');
    if (countdown) countdown.textContent = (Math.max(0, remaining) / 1000).toFixed(1);
    if (fill) fill.style.width = Math.max(0, Math.min(100, (remaining / MEM.RETRY_FEEDBACK_MS) * 100)).toFixed(1) + '%';
  }

  /** 双韵母输入时，第一个韵母打完整后自动锁定，并在输入框下方显示进度提示。 */
  function updateMemoryLockDom(mem) {
    const el = qs('memoryLockNote');
    if (!el || !mem || !mem.card) return;
    const total = Array.isArray(mem.card.finals) ? mem.card.finals.length : 1;
    const locked = Math.min(Math.max(0, Number(mem.lockedCount) || 0), Math.max(0, total - 1));
    if (total > 1 && mem.phase === 'recall' && locked > 0) {
      el.hidden = false;
      el.textContent = '已自动锁定 ' + locked + ' 个韵母 · 继续输入下一个';
    } else {
      el.hidden = true;
    }
  }

  /**
   * 答错后：正确答案停留 3 秒 → 自动回到同一张卡、同一隐藏方向重打。
   * 重打期间再次答错会再次记错题本并重新看 3 秒；答对才记录本张并进入下一张。
   */
  function startMemoryFeedbackTimer(session) {
    stopMemoryFeedbackTimer();
    if (!session || !session.memory || session.memory.phase !== 'feedback') return;
    if (!session.memory.feedbackStartedAt) session.memory.feedbackStartedAt = performance.now();
    timers.memoryFeedback = window.setInterval(function () {
      const current = state.session;
      if (!current || current !== session || !current.memory || current.memory.phase !== 'feedback' || current.stage === 'paused' || current.stage === 'ended') {
        stopMemoryFeedbackTimer();
        return;
      }
      const mem = current.memory;
      const remaining = Math.max(0, mem.feedbackRemainingMs - (performance.now() - mem.feedbackStartedAt));
      updateMemoryFeedbackDom(remaining);
      if (remaining <= 0) {
        stopMemoryFeedbackTimer();
        mem.feedbackRemainingMs = 0;
        mem.feedbackStartedAt = null;
        if (current.stage === 'ended') return;
        if (current.timed && currentElapsedMs(current) / 1000 >= current.limitSec) {
          finishSession('time');
          return;
        }
        retryMemoryCard(current);
      }
    }, 50);
  }

  /** 3 秒正确答案结束：回到同一张卡重打（不换题、不重新抽藏半）。 */
  function retryMemoryCard(session) {
    if (state.session !== session || session.stage === 'ended' || !session.memory) return;
    const mem = session.memory;
    const card = mem.card;
    if (!card || mem.phase !== 'feedback') return;
    stopMemoryFeedbackTimer();
    stopMemoryPreviewTimer();
    mem.feedbackRemainingMs = 0;
    mem.feedbackStartedAt = null;
    mem.feedbackAnswer = null;
    mem.phase = 'recall';
    mem.isRetry = true;
    mem.retryNote = true;
    mem.spellingBuffer = '';
    mem.lockedCount = 0;
    mem.inputMode = mem.hiddenRole === 'final' ? 'text' : 'key';
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    clearFlashTimer();
    session.locked = false;
    renderAll();
  }

  function beginMemoryCard(session, card, isReview) {
    const mem = session.memory;
    // 新卡：先看键位与全部韵母 3 秒；复习卡：不预看，直接作答。
    // 随机藏键位（留下全部韵母，按对应键）或藏韵母（留下键位，输入该键的全部韵母）。
    const hiddenRole = MEM.pickHiddenRole();
    const question = MEM.cardQuestion(card, hiddenRole);
    const finals = card.finals.slice();
    const review = !!isReview;
    mem.card = {
      id: card.id,
      key: card.key,
      keyLabel: card.keyLabel,
      finals,
      finalLabel: card.finalLabel,
      final: card.finalLabel,
      hiddenRole,
      shownRole: question.shownRole,
      askRole: question.askRole,
      targetKey: card.key,
      targetFinals: finals,
      isReview: review
    };
    mem.hiddenRole = hiddenRole;
    mem.shownRole = question.shownRole;
    mem.askRole = question.askRole;
    mem.targetKey = card.key;
    mem.phase = review ? 'recall' : 'preview';
    mem.previewRemainingMs = review ? 0 : MEM.PREVIEW_MS;
    mem.previewStartedAt = review ? null : performance.now();
    mem.retryNote = false;
    mem.isRetry = false;
    mem.feedbackAnswer = null;
    mem.feedbackRemainingMs = 0;
    mem.feedbackStartedAt = null;
    mem.lockedCount = 0;
    mem.cardFirstKeyElapsed = null;
    mem.cardErrors = 0;
    mem.cardAttempts = 0;
    mem.spellingBuffer = '';
    mem.inputMode = hiddenRole === 'final' ? 'text' : 'key';
    if (!Array.isArray(mem.recentCardIds)) mem.recentCardIds = [];
    mem.recentCardIds.push(card.id);
    while (mem.recentCardIds.length > MEM.RECENT_CARD_WINDOW) mem.recentCardIds.shift();
    session.current = {
      id: card.id,
      key: card.key,
      keyLabel: card.keyLabel,
      finals,
      finalLabel: card.finalLabel,
      final: card.finalLabel,
      hiddenRole,
      shownRole: question.shownRole,
      askRole: question.askRole,
      targetKey: card.key,
      targetFinals: finals,
      isReview: review
    };
    session.expectedKeys = [card.key];
    session.stepRoles = ['final'];
    session.stepIndex = 0;
    session.stepErrors = [false];
    session.unitHadError = false;
    session.lastTarget = card.id;
    session.locked = false;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    renderAll();
    if (!review) startMemoryPreviewTimer(session);
  }

  function selectNextMemoryCard(session) {
    if (state.session !== session || !session.memory) return;
    const data = ensureMemoryData();
    const mem = session.memory;
    const practiced = memoryPracticedSet();
    const practicedFinals = memoryPracticedFinals();
    let target = memoryTarget(session);
    if (!target) {
      target = MEM.chooseTargetSentence(data.sentences, practicedFinals, mem.recentSentenceIds || [], Math.random, memorySentenceUsage()) || data.sentences[0];
      mem.targetId = target.id;
    }
    const due = session.completed >= mem.nextSentenceAt;
    if (due && target && MEM.sentenceReady(target, practicedFinals)) {
      enterMemorySentence(session, target);
      return;
    }
    const choice = MEM.pickNextCard({
      deck: data.deck,
      target,
      cardById: data.byId,
      practiced,
      wrongBook: memoryWrongBook(),
      weights: memoryWeights(),
      recentIds: mem.recentCardIds || [],
      lastId: mem.card ? mem.card.id : null,
      completed: session.completed,
      due,
      cardsSinceReview: mem.cardsSinceReview
    });
    if (!choice || !choice.card) {
      finishSession('manual');
      return;
    }
    if (choice.isReview) {
      mem.reviewCount += 1;
      mem.cardsSinceReview = 0;
    } else {
      mem.newCount += 1;
      mem.cardsSinceReview = (mem.cardsSinceReview || 0) + 1;
    }
    beginMemoryCard(session, choice.card, !!choice.isReview);
  }

  function startMemorySession() {
    let data;
    try {
      data = ensureMemoryData();
    } catch (err) {
      toast('记忆卡数据未能加载：' + (err && err.message ? err.message : '未知错误'), 'error');
      return;
    }
    const timed = state.practice.timeMode === 'timed';
    const session = baseSession('memory', {
      timed,
      scopeLabel: '新卡预看 3 秒 · 复习直接作答 · 答错看 3 秒再重打 · ' + data.deck.length + ' 张键位卡 / 34 韵母',
      title: '记忆卡'
    });
    const target = MEM.chooseTargetSentence(data.sentences, memoryPracticedFinals(), [], Math.random, memorySentenceUsage()) || data.sentences[0];
    session.pool = [];
    session.queue = [];
    session.memory = {
      phase: 'preview',
      card: null,
      hiddenRole: '',
      shownRole: '',
      askRole: '',
      targetKey: '',
      previewRemainingMs: MEM.PREVIEW_MS,
      previewStartedAt: null,
      retryNote: false,
      isRetry: false,
      feedbackAnswer: null,
      feedbackRemainingMs: 0,
      feedbackStartedAt: null,
      lockedCount: 0,
      cardFirstKeyElapsed: null,
      cardErrors: 0,
      cardAttempts: 0,
      spellingBuffer: '',
      inputMode: 'key',
      cardRecords: [],
      sentenceRecords: [],
      sentence: null,
      sentencePartial: null,
      targetId: target.id,
      nextSentenceAt: MEM.SENTENCE_EVERY,
      cardsSinceReview: 0,
      reviewCount: 0,
      newCount: 0,
      sentencesShown: 0,
      lastSentenceId: null,
      recentCardIds: [],
      recentSentenceIds: [],
      wrongBookKeys: []
    };
    state.session = session;
    state.result = null;
    state.modal = null;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    state.ui.previewKey = null;
    state.view = 'practice';
    stopTick();
    clearAdvanceTimer();
    clearFlashTimer();
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    const choice = MEM.pickNextCard({
      deck: data.deck,
      target,
      cardById: data.byId,
      practiced: memoryPracticedSet(),
      wrongBook: memoryWrongBook(),
      weights: memoryWeights(),
      recentIds: [],
      lastId: null,
      completed: 0,
      due: false,
      cardsSinceReview: 0
    });
    if (!choice || !choice.card) {
      state.session = null;
      toast('记忆卡题库为空。', 'error');
      renderAll();
      return;
    }
    if (choice.isReview) {
      session.memory.reviewCount += 1;
      session.memory.cardsSinceReview = 0;
    } else {
      session.memory.newCount += 1;
      session.memory.cardsSinceReview = 1;
    }
    beginMemoryCard(session, choice.card, !!choice.isReview);
  }

  /** 记录一张完成的卡片（答错后重打正确也只记一次），写入存档并返回记录。 */
  function recordMemoryCardOutcome(session, firstTry) {
    const mem = session.memory;
    const card = mem && mem.card;
    if (!card) return null;
    const first = !!firstTry;
    const elapsed = Math.max(0, currentElapsedMs(session) - (mem.cardFirstKeyElapsed || 0));
    // 记忆卡只考“键位 ↔ 韵母”；逐键统计记在该键上（韵母侧）。
    bumpStat(session.keyStats, card.key, !first);
    if (!session.roleStats.final) session.roleStats.final = {};
    bumpStat(session.roleStats.final, card.key, !first);
    session.completed += 1;
    if (first) {
      session.correctUnits += 1;
      session.combo = (session.combo || 0) + 1;
      if (session.combo > session.bestCombo) session.bestCombo = session.combo;
    } else {
      session.combo = 0;
    }
    const rec = {
      id: card.id,
      final: card.finalLabel,
      finals: card.finals.slice(),
      finalLabel: card.finalLabel,
      key: card.key,
      keyLabel: card.keyLabel,
      hiddenRole: card.hiddenRole,
      askRole: card.hiddenRole === 'final' ? 'final' : 'key',
      hiddenText: card.hiddenRole === 'final' ? card.finalLabel : card.keyLabel,
      shownText: card.hiddenRole === 'final' ? card.keyLabel : card.finalLabel,
      elapsedMs: Math.round(elapsed),
      errors: mem.cardErrors,
      attempts: Math.max(1, mem.cardAttempts),
      firstTry: first,
      wrong: !first,
      inputMode: card.hiddenRole === 'final' ? 'text' : 'key',
      typed: card.hiddenRole === 'final' ? (mem.spellingBuffer || '') : card.keyLabel,
      isReview: !!card.isReview
    };
    state.memoryArchive = MEM.recordCard(state.memoryArchive, rec, Date.now());
    saveMemoryArchive();
    mem.cardRecords.push(rec);
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    state.ui.feedback = null;
    state.ui.targetKey = null;
    return rec;
  }

  function completeMemoryCard(session) {
    const mem = session.memory;
    // 只要这一张卡期间打错过（哪怕已经重打一次），就不算“首答正确”。
    const firstTry = !mem || (mem.cardErrors || 0) === 0;
    const rec = recordMemoryCardOutcome(session, firstTry);
    if (!rec) return;
    if (!session.timed && session.completed >= session.countTarget) {
      finishSession('count');
      return;
    }
    if (session.timed && currentElapsedMs(session) / 1000 >= session.limitSec) {
      finishSession('time');
      return;
    }
    selectNextMemoryCard(session);
  }

  /**
   * 答错：立即记入错题本（持久化、权重 +1），展示正确答案 3 秒，
   * 然后回到同一张卡重打；答对才记录本张并进入下一张。
   */
  function wrongMemoryCard(session, key) {
    const mem = session.memory;
    const card = mem && mem.card;
    if (!card || mem.phase !== 'recall') return;
    session.errors += 1;
    if (key) session.wrongKeys[key] = (session.wrongKeys[key] || 0) + 1;
    mem.cardErrors += 1;
    mem.spellingBuffer = '';
    mem.lockedCount = 0;
    if (key) setFlash(key, 'wrong');
    playSound('wrong');
    if (session.stepErrors) session.stepErrors[0] = true;
    session.unitHadError = true;
    session.combo = 0;
    state.memoryArchive = MEM.noteWrong(state.memoryArchive, card.key, 'card', Date.now());
    saveMemoryArchive();
    if (!Array.isArray(mem.wrongBookKeys)) mem.wrongBookKeys = [];
    if (mem.wrongBookKeys.indexOf(card.key) < 0) mem.wrongBookKeys.push(card.key);
    mem.feedbackAnswer = {
      key: card.key,
      keyLabel: card.keyLabel,
      finals: card.finals.slice(),
      finalLabel: card.finalLabel,
      hiddenRole: card.hiddenRole,
      askRole: card.hiddenRole === 'final' ? 'final' : 'key'
    };
    mem.phase = 'feedback';
    mem.isRetry = true;
    mem.feedbackRemainingMs = MEM.RETRY_FEEDBACK_MS;
    mem.feedbackStartedAt = performance.now();
    state.ui.feedback = { type: 'error', kind: 'memory', text: '已记入错题本 · 先看清正确答案，3 秒后重打这张卡。' };
    state.ui.targetKey = null;
    session.locked = true;
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    renderAll();
    startMemoryFeedbackTimer(session);
  }

  /** 留下韵母、藏起键位：按下它对应的键。 */
  function processMemoryCardKey(session, key) {
    const mem = session.memory;
    const card = mem && mem.card;
    if (!card || mem.phase !== 'recall') return;
    if (mem.hiddenRole !== 'key') return; // 藏韵母时由输入框作答
    if (!session.started) beginTimer(session);
    if (mem.cardFirstKeyElapsed == null) mem.cardFirstKeyElapsed = currentElapsedMs(session);
    session.keystrokes += 1;
    mem.cardAttempts += 1;
    if (key === card.key) {
      setFlash(key, 'correct');
      state.ui.targetKey = null;
      state.ui.feedback = null;
      playSound('correct');
      completeMemoryCard(session);
      return;
    }
    wrongMemoryCard(session, key);
  }

  /**
   * 留下键位、藏起韵母：在输入框里打出该键的全部韵母。
   * 单韵母直接输入；双韵母自动识别、自动锁定：打完整第一个韵母后继续打第二个即可，
   * 不必输入 `/`（顺序不限，大小写不限；`/` `,` 仍兼容）。
   * 空格保留给“结束本组”。
   */
  function processMemoryInput(value, inputEl) {
    const session = state.session;
    if (!session || session.mode !== 'memory' || !session.memory) return;
    const mem = session.memory;
    const card = mem.card;
    if (!card || mem.phase !== 'recall' || mem.hiddenRole !== 'final' || session.locked) return;
    if (session.stage === 'paused' || session.stage === 'ended') return;
    if (!session.started) beginTimer(session);
    if (mem.cardFirstKeyElapsed == null) mem.cardFirstKeyElapsed = currentElapsedMs(session);
    const raw = String(value || '').trim().toLowerCase();
    if (!raw) {
      mem.spellingBuffer = '';
      mem.lockedCount = 0;
      updateMemoryLockDom(mem);
      return;
    }
    session.keystrokes += 1;
    mem.cardAttempts += 1;
    const finals = (card.finals && card.finals.length) ? card.finals : [card.final];
    const match = MEM.matchFinals(finals, raw);
    if (match.complete) {
      mem.spellingBuffer = match.buffer;
      mem.lockedCount = finals.length;
      mem.inputMode = 'text';
      state.ui.feedback = null;
      state.ui.targetKey = null;
      playSound('correct');
      completeMemoryCard(session);
      return;
    }
    if (match.prefix) {
      mem.spellingBuffer = raw;
      mem.lockedCount = match.lockedCount || 0;
      mem.inputMode = 'text';
      updateMemoryLockDom(mem);
      return;
    }
    if (inputEl) inputEl.value = '';
    wrongMemoryCard(session, '');
  }

  function assignMemorySentenceUnit(session, index) {
    const sent = session.memory && session.memory.sentence;
    if (!sent) return;
    const unit = sent.units[index];
    if (!unit) return;
    session.current = {
      char: unit.char,
      charIndex: unit.charIndex,
      pinyin: unit.pinyin,
      code: unit.code,
      initial: unit.initial,
      final: unit.final,
      initialKey: unit.initialKey,
      finalKey: unit.finalKey,
      zeroInitial: !!unit.zeroInitial
    };
    session.expectedKeys = unit.code.split('');
    session.stepRoles = [unit.zeroInitial ? 'zero' : 'initial', 'final'];
    session.stepIndex = 0;
    session.stepErrors = new Array(session.expectedKeys.length).fill(false);
    session.unitHadError = false;
    state.ui.feedback = null;
    state.ui.targetKey = null;
  }

  function enterMemorySentence(session, target) {
    const mem = session.memory;
    if (!target) {
      finishSession('manual');
      return;
    }
    const sentence = {
      id: target.id,
      text: target.text,
      units: target.units,
      finals: target.finals,
      totalUnits: target.units.length,
      index: 0,
      completed: 0,
      correctUnits: 0,
      errors: 0,
      attempts: 0,
      firstKeyElapsed: null
    };
    mem.phase = 'sentence';
    mem.sentence = sentence;
    mem.sentencePartial = null;
    mem.lastSentenceId = target.id;
    stopMemoryPreviewTimer();
    assignMemorySentenceUnit(session, 0);
    renderAll();
    toast('练了一会儿，用刚才练过的韵母读一句话。');
  }

  function finishMemorySentence(session) {
    const mem = session.memory;
    const sent = mem && mem.sentence;
    if (!sent) return;
    const elapsed = Math.max(0, currentElapsedMs(session) - (sent.firstKeyElapsed || 0));
    const rec = {
      id: sent.id,
      text: sent.text,
      units: sent.totalUnits,
      firstTryUnits: sent.correctUnits,
      errors: sent.errors,
      attempts: sent.attempts,
      elapsedMs: Math.round(elapsed),
      firstTry: sent.correctUnits === sent.totalUnits
    };
    state.memoryArchive = MEM.recordSentence(state.memoryArchive, rec, Date.now());
    saveMemoryArchive();
    mem.sentenceRecords.push(rec);
    mem.sentencesShown += 1;
    mem.lastSentenceId = rec.id;
    mem.sentence = null;
    mem.nextSentenceAt = session.completed + MEM.SENTENCE_EVERY;
    const data = ensureMemoryData();
    if (!Array.isArray(mem.recentSentenceIds)) mem.recentSentenceIds = [];
    mem.recentSentenceIds.push(rec.id);
    while (mem.recentSentenceIds.length > MEM.RECENT_SENTENCE_WINDOW) mem.recentSentenceIds.shift();
    const nextTarget = MEM.chooseTargetSentence(data.sentences, memoryPracticedFinals(), mem.recentSentenceIds, Math.random, memorySentenceUsage()) || data.sentences[0];
    mem.targetId = nextTarget.id;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    toast('句子完成 · 正确率 ' + Math.round((rec.firstTryUnits / rec.units) * 100) + '%', 'success');
    if (session.timed && currentElapsedMs(session) / 1000 >= session.limitSec) {
      finishSession('time');
      return;
    }
    if (!session.timed && session.completed >= session.countTarget) {
      finishSession('count');
      return;
    }
    selectNextMemoryCard(session);
  }

  function processMemorySentenceKey(session, key) {
    const mem = session.memory;
    const sent = mem && mem.sentence;
    if (!sent) return;
    if (!session.started) beginTimer(session);
    if (sent.firstKeyElapsed == null) sent.firstKeyElapsed = currentElapsedMs(session);
    session.keystrokes += 1;
    sent.attempts += 1;
    const expectedKey = session.expectedKeys[session.stepIndex];
    if (key === expectedKey) {
      setFlash(key, 'correct');
      state.ui.targetKey = null;
      state.ui.feedback = null;
      playSound('correct');
      if (session.stepIndex < session.expectedKeys.length - 1) {
        session.stepIndex += 1;
        renderAll();
        return;
      }
      const firstTry = !session.unitHadError;
      for (let j = 0; j < session.expectedKeys.length; j += 1) {
        const k = session.expectedKeys[j];
        const role = session.stepRoles[j] || 'final';
        const err = !!(session.stepErrors && session.stepErrors[j]);
        bumpStat(session.keyStats, k, err);
        if (!session.roleStats[role]) session.roleStats[role] = {};
        bumpStat(session.roleStats[role], k, err);
      }
      sent.completed += 1;
      if (firstTry) sent.correctUnits += 1;
      sent.index += 1;
      if (sent.index >= sent.totalUnits) {
        finishMemorySentence(session);
        return;
      }
      assignMemorySentenceUnit(session, sent.index);
      renderAll();
      return;
    }
    session.errors += 1;
    session.wrongKeys[key] = (session.wrongKeys[key] || 0) + 1;
    sent.errors += 1;
    // 句子中打错也计入该字韵母所在键位卡的错题本与权重（每个错键计一次）。
    const unitCard = memoryData && session.current ? memoryData.byId[session.current.finalKey] || memoryData.byId[session.current.final] : null;
    if (unitCard) {
      state.memoryArchive = MEM.noteWrong(state.memoryArchive, unitCard.id, 'sentence', Date.now());
      saveMemoryArchive();
      if (Array.isArray(mem.wrongBookKeys) && mem.wrongBookKeys.indexOf(unitCard.id) < 0) mem.wrongBookKeys.push(unitCard.id);
    }
    session.stepErrors[session.stepIndex] = true;
    session.unitHadError = true;
    setFlash(key, 'wrong');
    state.ui.targetKey = expectedKey;
    playSound('wrong');
    state.ui.feedback = makeMappingFeedback(session, expectedKey);
    renderAll();
  }

  function processMemoryLetter(session, key) {
    const mem = session.memory;
    if (!mem) return;
    if (mem.phase === 'preview') return;
    if (mem.phase === 'sentence') {
      processMemorySentenceKey(session, key);
      return;
    }
    processMemoryCardKey(session, key);
  }

  /* ======================================================================
     会话：计时、暂停、结束
     ====================================================================== */
  function beginTimer(session) {
    if (!session || session.started) return;
    session.started = true;
    session.stage = 'running';
    session.startTime = performance.now();
    session.elapsedMs = 0;
    session.elapsedSec = 0;
    startTick();
  }

  function pauseSession() {
    const session = state.session;
    if (!session || session.stage !== 'running' || !session.started) return;
    const memoryFeedback = session.mode === 'memory' && session.memory && session.memory.phase === 'feedback';
    if (session.locked && !memoryFeedback) return;
    if (session.mode === 'memory' && session.memory && session.memory.phase === 'preview') {
      const m = session.memory;
      m.previewRemainingMs = Math.max(0, m.previewRemainingMs - (performance.now() - (m.previewStartedAt || performance.now())));
      m.previewStartedAt = null;
      stopMemoryPreviewTimer();
    }
    if (memoryFeedback) {
      const m = session.memory;
      m.feedbackRemainingMs = Math.max(0, m.feedbackRemainingMs - (performance.now() - (m.feedbackStartedAt || performance.now())));
      m.feedbackStartedAt = null;
      stopMemoryFeedbackTimer();
    }
    session.elapsedMs = currentElapsedMs(session);
    session.elapsedSec = session.elapsedMs / 1000;
    session.startTime = null;
    session.stage = 'paused';
    stopTick();
    renderAll();
    focusModalSelector('.pause-card .btn--primary');
  }

  function resumeSession() {
    const session = state.session;
    if (!session || session.stage !== 'paused') return;
    session.stage = 'running';
    session.startTime = performance.now();
    startTick();
    if (session.mode === 'memory' && session.memory && session.memory.phase === 'preview') {
      session.memory.previewStartedAt = performance.now();
      startMemoryPreviewTimer(session);
    }
    if (session.mode === 'memory' && session.memory && session.memory.phase === 'feedback') {
      session.memory.feedbackStartedAt = performance.now();
      startMemoryFeedbackTimer(session);
    }
    renderAll();
    blurActive();
  }

  function cancelSessionAndReturn(message) {
    const wasArticle = state.session && state.session.mode === 'article';
    clearSessionState();
    state.view = wasArticle ? 'articles' : 'practice';
    if (wasArticle) {
      const selected = ensureSelectedArticle();
      if (selected) {
        const cached = analysisCache.get(selected.id);
        state.selectedAnalysis = cached ? { articleId: selected.id, analysis: cached } : null;
        state.analysisStatus = cached ? 'ready' : 'loading';
        if (!cached && !pendingAnalysis.has(selected.id)) ensureAnalysis(selected).catch(noop);
      }
    }
    renderAll();
    scrollMainTop();
    if (message) toast(message);
  }

  function exitOrEndSession() {
    const session = state.session;
    if (!session) return;
    if (session.stage === 'ready' || !session.started) {
      cancelSessionAndReturn();
      return;
    }
    finishSession('manual');
  }

  function finalizeUnit(session, firstTry) {
    const steps = session.expectedKeys.length;
    for (let j = 0; j < steps; j += 1) {
      const key = session.expectedKeys[j];
      const role = session.stepRoles[j] || 'final';
      const err = !!(session.stepErrors && session.stepErrors[j]);
      bumpStat(session.keyStats, key, err);
      if (!session.roleStats[role]) session.roleStats[role] = {};
      bumpStat(session.roleStats[role], key, err);
    }
    session.completed += 1;
    if (firstTry) {
      session.correctUnits += 1;
      session.combo = (session.combo || 0) + 1;
      if (session.combo > session.bestCombo) session.bestCombo = session.combo;
    } else {
      session.combo = 0;
    }
    if (session.unitHadError) addMistake(session);
    if (session.mode === 'article' && session.article) {
      const nextIndex = Math.min(session.article.currentIndex + 1, session.article.totalUnits);
      session.article.currentIndex = nextIndex;
      if (session.article.chapterId) {
        persistChapterProgress(session, Date.now());
      } else {
        state.progress[session.article.id] = {
          index: nextIndex,
          totalUnits: session.article.totalUnits,
          completed: nextIndex >= session.article.totalUnits,
          updatedAt: Date.now()
        };
        if (!ST.saveProgress(state.progress)) state.storageOK = false;
      }
    }
  }

  function bumpStat(map, key, isError) {
    if (!map[key]) map[key] = { attempts: 0, errors: 0 };
    map[key].attempts += 1;
    if (isError) map[key].errors += 1;
  }

  function addMistake(session) {
    let mistake;
    if (session.mode === 'final' || session.mode === 'initial') {
      mistake = {
        kind: session.mode,
        text: session.current.target,
        pinyin: (session.current.example && session.current.example.pinyin) || '',
        code: session.expectedKeys[0]
      };
    } else {
      const c = session.current;
      mistake = {
        kind: 'char',
        char: c.char || '',
        pinyin: c.pinyin || '',
        code: c.code || session.expectedKeys.join('')
      };
    }
    const keyOf = function (m) {
      return m.kind === 'char' ? (m.char + '|' + m.code) : (m.text + '|' + m.code);
    };
    const key = keyOf(mistake);
    if (!session.mistakes.some((m) => keyOf(m) === key)) {
      session.mistakes.push(mistake);
    }
  }

  function advanceAfterUnit(session) {
    if (state.session !== session || session.stage !== 'running') return;
    if (session.mode === 'article') {
      if (!session.article || session.article.currentIndex >= session.article.totalUnits) {
        finishSession('article');
        return;
      }
      assignArticleUnit(session, session.article.currentIndex);
    } else {
      if (!session.timed && session.completed >= session.countTarget) {
        finishSession('count');
        return;
      }
      if (session.completed >= session.pool.length * 50) {
        // 极端保护：避免无限循环异常
        finishSession('manual');
        return;
      }
      assignDrillPrompt(session);
    }
    state.ui.feedback = null;
    state.ui.targetKey = null;
    if (session.timed && session.started) {
      const elapsedSec = currentElapsedMs(session) / 1000;
      session.elapsedSec = elapsedSec;
      if (elapsedSec >= session.limitSec) {
        session.elapsedMs = session.limitSec * 1000;
        finishSession('time');
        return;
      }
    }
    renderAll();
    if (session.mode === 'article') scrollReaderCurrent();
  }

  function scheduleAdvance(session, delay) {
    clearAdvanceTimer();
    timers.advance = window.setTimeout(function () {
      timers.advance = null;
      if (state.session !== session || session.stage !== 'running') return;
      session.locked = false;
      advanceAfterUnit(session);
    }, delay);
  }

  function finishSession(reason) {
    const session = state.session;
    if (!session || session.stage === 'ended') return;
    clearAdvanceTimer();
    stopTick();
    clearFlashTimer();
    stopMemoryPreviewTimer();
    stopMemoryFeedbackTimer();
    let elapsedMs = currentElapsedMs(session);
    if (session.stage === 'ready' || !session.started) elapsedMs = 0;
    if (session.timed && session.limitSec) elapsedMs = Math.min(elapsedMs, session.limitSec * 1000);
    session.elapsedMs = Math.max(0, elapsedMs);
    session.elapsedSec = session.elapsedMs / 1000;
    session.stage = 'ended';
    session.locked = true;
    session.startTime = null;

    if (session.completed <= 0) {
      const wasArticle = session.mode === 'article';
      clearSessionState();
      state.view = wasArticle ? 'articles' : 'practice';
      if (wasArticle) {
        const selected = ensureSelectedArticle();
        if (selected) {
          if (isChaptered(selected)) {
            state.selectedAnalysis = null;
            state.analysisStatus = 'ready';
          } else {
            const cached = analysisCache.get(selected.id);
            state.selectedAnalysis = cached ? { articleId: selected.id, analysis: cached } : null;
            state.analysisStatus = cached ? 'ready' : 'loading';
            if (!cached && !pendingAnalysis.has(selected.id)) ensureAnalysis(selected).catch(noop);
          }
        }
      }
      renderAll();
      scrollMainTop();
      toast(reason === 'time' ? '时间到，还没完成一题。再试一次吧。' : '还没有完成一题。', 'error');
      return;
    }

    const meta = S.MODE_META[session.mode];
    const durationSec = Math.max(0.1, Math.round((session.elapsedMs / 1000) * 10) / 10);
    const accuracy = Math.round((session.correctUnits / session.completed) * 1000) / 10;
    const speedable = Math.max(durationSec, 0.5);
    const speed = Math.round((session.completed / (speedable / 60)) * 10) / 10;
    const kps = Math.round((session.keystrokes / speedable) * 100) / 100;
    const ts = Date.now();
    const isArticle = session.mode === 'article';
    const isMemory = session.mode === 'memory';
    const articleCompleted = isArticle && session.article && session.article.currentIndex >= session.article.totalUnits;
    let chapterInfo = null;
    if (isArticle && session.article && session.article.chapterId) {
      persistChapterProgress(session, ts);
      const art = session.article;
      const nextChapter = art.chapterIndex + 1 < art.chapterCount ? art.chapters[art.chapterIndex + 1] : null;
      const prog = state.progress[art.id] || {};
      chapterInfo = {
        chapterId: art.chapterId,
        chapterTitle: art.chapterTitle || '',
        chapterIndex: art.chapterIndex,
        chapterCount: art.chapterCount,
        bookCompleted: !!prog.completed,
        nextChapterId: articleCompleted && nextChapter ? nextChapter.id : null,
        nextChapterTitle: articleCompleted && nextChapter ? nextChapter.title : ''
      };
    }
    let memory = null;
    if (isMemory && session.memory) {
      const mem = session.memory;
      const sent = mem.sentence;
      const partial = sent ? {
        id: sent.id,
        text: sent.text,
        completedUnits: sent.completed,
        correctUnits: sent.correctUnits,
        totalUnits: sent.totalUnits,
        elapsedMs: Math.round(Math.max(0, session.elapsedMs - (sent.firstKeyElapsed || 0))),
        errors: sent.errors
      } : null;
      memory = {
        cardRecords: mem.cardRecords.slice(),
        sentenceRecords: mem.sentenceRecords.slice(),
        sentencePartial: partial,
        reviewCount: mem.reviewCount,
        newCount: mem.newCount,
        sentencesShown: mem.sentencesShown,
        wrongBookKeys: (mem.wrongBookKeys || []).slice()
      };
      state.memoryArchive = MEM.noteSession(state.memoryArchive, ts);
      saveMemoryArchive();
    }
    const result = {
      id: S.uid('h'),
      ts,
      mode: session.mode,
      modeLabel: meta.label,
      title: session.title || '',
      scopeLabel: session.scopeLabel || practiceScopeLabel(session.mode),
      durationSec,
      completed: session.completed,
      correctUnits: session.correctUnits,
      accuracy,
      speed,
      speedUnit: meta.speedUnit,
      errors: session.errors,
      keystrokes: session.keystrokes,
      kps,
      bestCombo: session.bestCombo,
      keyStats: session.keyStats,
      wrongKeys: session.wrongKeys,
      roleStats: session.roleStats,
      mistakes: session.mistakes.slice(0, ST.LIMITS.mistakes),
      errorMode: session.errorMode,
      timed: !!session.timed,
      limitSec: session.limitSec,
      countTarget: session.countTarget,
      articleId: session.articleId || null,
      articleTitle: session.articleTitle || '',
      articleCompleted: !!articleCompleted,
      articleTotal: isArticle && session.article ? session.article.totalUnits : 0,
      articleCurrentIndex: isArticle && session.article ? session.article.currentIndex : 0,
      chapterId: chapterInfo ? chapterInfo.chapterId : null,
      chapterTitle: chapterInfo ? chapterInfo.chapterTitle : '',
      chapterIndex: chapterInfo ? chapterInfo.chapterIndex : -1,
      chapterCount: chapterInfo ? chapterInfo.chapterCount : 0,
      bookCompleted: chapterInfo ? chapterInfo.bookCompleted : false,
      nextChapterId: chapterInfo ? chapterInfo.nextChapterId : null,
      nextChapterTitle: chapterInfo ? chapterInfo.nextChapterTitle : '',
      memory,
      reason: reason || 'manual',
      saved: true
    };

    if (isArticle && session.article) {
      if (session.article.chapterId) {
        persistChapterProgress(session, ts);
      } else {
        state.progress[session.article.id] = {
          index: session.article.currentIndex,
          totalUnits: session.article.totalUnits,
          completed: articleCompleted,
          updatedAt: ts
        };
        if (!ST.saveProgress(state.progress)) state.storageOK = false;
      }
    }

    const entry = ST.historyEntryFromResult(result);
    state.history.unshift(entry);
    if (state.history.length > ST.LIMITS.history) state.history.length = ST.LIMITS.history;
    const saved = ST.saveHistory(state.history);
    result.saved = !!saved;

    state.result = result;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    renderAll();
    playSound('finish');
  }

  /* ======================================================================
     会话：按键处理
     ====================================================================== */
  function makeMappingFeedback(session, expectedKey) {
    const role = session.stepRoles[session.stepIndex] || 'final';
    const zero = !!(session.current && session.current.zeroInitial);
    if (role === 'zero') {
      return { type: 'error', kind: 'literal', roleLabel: '零声母', expectedKey, action: 'correct' };
    }
    if (zero && role === 'final' && expectedKey !== (session.current && session.current.finalKey)) {
      return { type: 'error', kind: 'literal', roleLabel: '韵母', expectedKey, action: 'correct' };
    }
    if (role === 'initial') {
      return {
        type: 'error',
        kind: 'mapping',
        roleLabel: '声母',
        label: (session.current && session.current.initial) || expectedKey,
        expectedKey,
        action: 'correct'
      };
    }
    return {
      type: 'error',
      kind: 'mapping',
      roleLabel: '韵母',
      label: (session.current && session.current.final) || expectedKey,
      expectedKey,
      action: 'correct'
    };
  }

  function processLetter(key) {
    const session = state.session;
    if (!session || session.stage === 'paused' || session.stage === 'ended') return;
    if (session.locked) return;
    if (state.result || state.modal) return;
    if (!session.expectedKeys || !session.expectedKeys.length) return;
    key = String(key || '').toLowerCase();
    if (session.mode === 'memory') {
      processMemoryLetter(session, key);
      return;
    }
    if (session.stage === 'ready') beginTimer(session);
    const expectedKey = session.expectedKeys[session.stepIndex];
    if (!expectedKey) return;
    session.keystrokes += 1;

    if (key === expectedKey) {
      setFlash(key, 'correct');
      state.ui.targetKey = null;
      state.ui.feedback = null;
      playSound('correct');
      if (session.stepIndex < session.expectedKeys.length - 1) {
        session.stepIndex += 1;
        renderAll();
        return;
      }
      const firstTry = !session.unitHadError;
      finalizeUnit(session, firstTry);
      advanceAfterUnit(session);
      return;
    }

    // 错误键
    session.errors += 1;
    session.wrongKeys[key] = (session.wrongKeys[key] || 0) + 1;
    session.stepErrors[session.stepIndex] = true;
    session.unitHadError = true;
    session.combo = 0;
    setFlash(key, 'wrong');
    state.ui.targetKey = expectedKey;
    playSound('wrong');

    const isDrill = session.mode === 'final' || session.mode === 'initial';
    if (isDrill) {
      const skip = session.errorMode === 'skip';
      state.ui.feedback = {
        type: 'error',
        kind: 'drill',
        label: session.current.target,
        expectedKey,
        action: skip ? 'skip' : 'correct'
      };
      if (skip) {
        finalizeUnit(session, false);
        session.locked = true;
        renderAll();
        scheduleAdvance(session, 360);
        return;
      }
      renderAll();
      return;
    }

    state.ui.feedback = makeMappingFeedback(session, expectedKey);
    renderAll();
  }

  /* ======================================================================
     导航与视图
     ====================================================================== */
  function navigate(view) {
    if (state.session) {
      toast('练习进行中，先暂停或结束本次练习。');
      return;
    }
    if (state.modal || state.result) return;
    state.view = view;
    state.ui.feedback = null;
    state.ui.targetKey = null;
    state.ui.flashKey = null;
    state.ui.flashType = null;
    if (view === 'practice') {
      state.ui.previewKey = null;
    } else if (view === 'keymap') {
      if (!state.ui.previewKey) state.ui.previewKey = 'l';
    } else if (view === 'articles') {
      prepareArticlesOnEnter();
    }
    renderAll();
    scrollMainTop();
    if (view === 'articles') {
      const selected = selectedArticleForRender();
      if (selected && !isChaptered(selected) && !analysisCache.has(selected.id) && !pendingAnalysis.has(selected.id)) {
        ensureAnalysis(selected).catch(noop);
      }
    }
  }

  function selectPreviewKey(key) {
    if (!S.ALL_KEYS.includes(key)) return;
    state.ui.previewKey = key;
    renderAll();
  }

  /* ======================================================================
     设置与弹窗动作
     ====================================================================== */
  function openSettings() {
    if (state.session) {
      toast('练习进行中，先暂停或结束本次练习。');
      return;
    }
    if (state.modal || state.result) return;
    state.modal = { type: 'settings' };
    renderAll();
    focusModalSelector('.modal--settings [data-action="close-modal"]');
  }

  function closeModal() {
    if (!state.modal) return;
    const modal = state.modal;
    if (modal.type === 'confirm' && modal.returnTo === 'settings') {
      state.modal = { type: 'settings' };
      renderAll();
      focusModalSelector('.modal--settings [data-action="close-modal"]');
      return;
    }
    if (modal.type === 'import') {
      importToken += 1;
      importFileInfo = null;
    }
    state.modal = null;
    renderAll();
    if (state.view === 'articles') {
      const selected = ensureSelectedArticle();
      if (selected && !isChaptered(selected) && !analysisCache.has(selected.id) && !pendingAnalysis.has(selected.id)) {
        ensureAnalysis(selected).catch(noop);
      }
    }
  }

  function openImportModal() {
    if (state.session) {
      toast('练习进行中，先暂停或结束本次练习。');
      return;
    }
    if (state.modal || state.result) return;
    importToken += 1;
    importFileInfo = null;
    state.modal = { type: 'import' };
    renderAll();
    setImportChapterHint('');
    focusModalSelector('.import-drop [data-action="pick-file"]');
  }

  function askConfirm(config) {
    state.modal = Object.assign({ type: 'confirm' }, config);
    renderAll();
    focusModalSelector('.modal--confirm .btn--ghost');
  }

  function confirmAction() {
    const modal = state.modal;
    if (!modal || modal.type !== 'confirm') return;
    const action = modal.action;
    if (action === 'clear-history') {
      state.history = [];
      const ok = ST.saveHistory([]);
      toast(ok ? '训练记录已清空' : '本地存储不可用，记录已从当前页面清空', ok ? 'success' : 'error');
      state.modal = modal.returnTo === 'settings' ? { type: 'settings' } : null;
      renderAll();
      focusModalSelector('.modal--settings [data-action="close-modal"]');
      return;
    }
    if (action === 'clear-articles') {
      removeAllUserArticles();
      state.modal = modal.returnTo === 'settings' ? { type: 'settings' } : null;
      renderAll();
      focusModalSelector('.modal--settings [data-action="close-modal"]');
      return;
    }
    if (action === 'clear-memory') {
      state.memoryArchive = MEM.emptyArchive();
      const ok = ST.saveMemory(state.memoryArchive);
      if (!ok) state.storageOK = false;
      toast(ok ? '记忆卡存档已清空' : '本地存储不可用，记忆卡存档已从当前页面清空', ok ? 'success' : 'error');
      state.modal = modal.returnTo === 'settings' ? { type: 'settings' } : null;
      renderAll();
      focusModalSelector('.modal--settings [data-action="close-modal"]');
      return;
    }
    if (action === 'delete-article') {
      deleteUserArticle(modal.articleId);
      return;
    }
    state.modal = null;
    renderAll();
  }

  function removeAllUserArticles() {
    const removed = state.userArticles.map((a) => a.id);
    const prevArticles = state.userArticles;
    const prevProgress = state.progress;
    state.userArticles = [];
    removed.forEach((id) => {
      delete state.progress[id];
      analysisCache.delete(id);
      pendingAnalysis.delete(id);
    });
    state.selectedArticleId = null;
    state.selectedAnalysis = null;
    state.analysisStatus = 'idle';
    preserveSelectedArticle();
    const articlesSaved = ST.saveArticles([]);
    const progressSaved = ST.saveProgress(state.progress);
    if (!articlesSaved || !progressSaved) {
      state.userArticles = prevArticles;
      state.progress = prevProgress;
      toast('清空失败，请检查浏览器存储空间。', 'error');
      return;
    }
    persistPrefs();
    toast('已清空导入文章', 'success');
    const selected = selectedArticleForRender();
    if (selected) {
      if (isChaptered(selected)) {
        state.selectedAnalysis = null;
        state.analysisStatus = 'ready';
      } else {
        const cached = analysisCache.get(selected.id);
        state.selectedAnalysis = cached ? { articleId: selected.id, analysis: cached } : null;
        state.analysisStatus = cached ? 'ready' : 'loading';
        if (!cached && !pendingAnalysis.has(selected.id)) ensureAnalysis(selected).catch(noop);
      }
    }
  }

  function deleteUserArticle(id) {
    const article = findArticle(id);
    if (!article || article.category !== '导入') {
      state.modal = null;
      renderAll();
      return;
    }
    const prevArticles = state.userArticles;
    state.userArticles = state.userArticles.filter((a) => a.id !== id);
    if (!ST.saveArticles(state.userArticles)) {
      state.userArticles = prevArticles;
      toast('删除失败，请检查浏览器存储空间。', 'error');
      state.modal = null;
      renderAll();
      return;
    }
    delete state.progress[id];
    ST.saveProgress(state.progress);
    analysisCache.delete(id);
    pendingAnalysis.delete(id);
    const hadSelected = state.selectedArticleId === id;
    if (hadSelected) {
      state.selectedArticleId = null;
      state.selectedAnalysis = null;
      state.analysisStatus = 'idle';
      preserveSelectedArticle();
    }
    state.modal = null;
    persistPrefs();
    renderAll();
    toast('文章已删除', 'success');
    const selected = selectedArticleForRender();
    if (selected) {
      if (isChaptered(selected)) {
        state.selectedAnalysis = null;
        state.analysisStatus = 'ready';
      } else {
        const cached = analysisCache.get(selected.id);
        state.selectedAnalysis = cached ? { articleId: selected.id, analysis: cached } : null;
        state.analysisStatus = cached ? 'ready' : 'loading';
        if (!cached && !pendingAnalysis.has(selected.id)) ensureAnalysis(selected).catch(noop);
      }
      renderAll();
    }
  }

  function preserveSelectedArticle() {
    const list = UI.allArticles(state);
    if (!list.some((a) => a.id === state.selectedArticleId)) {
      state.selectedArticleId = list[0] ? list[0].id : null;
    }
    state.selectedAnalysis = null;
    state.analysisStatus = 'idle';
  }

  function resetSettings() {
    state.settings = Object.assign({}, ST.DEFAULT_SETTINGS);
    persistSettings();
    applyTheme();
    renderAll();
    focusModalSelector('.modal--settings [data-action="close-modal"]');
    toast('已恢复默认设置', 'success');
  }

  /* ======================================================================
     文章导入
     ====================================================================== */
  function decodeTextBuffer(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'UTF-8' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
      return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16 LE' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16 BE' };
    }
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
    } catch (err) {
      /* 继续尝试中文编码 */
    }
    const encodings = ['gb18030', 'gbk', 'big5'];
    for (let i = 0; i < encodings.length; i += 1) {
      try {
        const text = new TextDecoder(encodings[i]).decode(bytes);
        if (text && text.indexOf('\uFFFD') === -1) {
          return { text, encoding: encodings[i].toUpperCase() };
        }
      } catch (err) {
        /* try next */
      }
    }
    return { text: new TextDecoder('utf-8').decode(bytes), encoding: 'UTF-8（部分字符无法识别）' };
  }

  function normalizeImportedText(input) {
    return String(input || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u0000/g, '')
      .replace(/[\u200B-\u200D\u2060]/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function setImportError(message) {
    const el = qs('importError');
    if (!el) return;
    if (message) {
      el.hidden = false;
      el.textContent = message;
    } else {
      el.hidden = true;
      el.textContent = '';
    }
  }

  function detectChaptersFor(text) {
    if (!window.XHChapters || typeof window.XHChapters.detectChapters !== 'function') return [];
    try {
      return window.XHChapters.detectChapters(text);
    } catch (err) {
      return [];
    }
  }

  function setImportChapterHint(text) {
    const el = qs('importChapterHint');
    if (!el) return;
    const chapters = text ? detectChaptersFor(text) : [];
    if (chapters.length) {
      el.className = 'import-chapter-hint is-found';
      el.textContent = '识别到 ' + chapters.length + ' 章 · 将按章节阅读跟打（章节标题不参与跟打）';
    } else if (text) {
      el.className = 'import-chapter-hint';
      el.textContent = '未识别到章节 · 将作为整篇导入（支持 第X章 / 第X回 / 第X节 / Chapter N）';
    } else {
      el.className = 'import-chapter-hint';
      el.textContent = '章节识别：支持 第X章 / 第X回 / 第X节 / 序章 / Chapter N；识别到后可按章阅读跟打';
    }
    el.dataset.chapters = chapters.length ? String(chapters.length) : '0';
  }

  function scheduleImportChapterHint() {
    if (importChapterTimer) window.clearTimeout(importChapterTimer);
    importChapterTimer = window.setTimeout(function () {
      importChapterTimer = null;
      const textarea = qs('importText');
      setImportChapterHint(textarea ? textarea.value : '');
    }, 120);
  }

  function updateImportCount() {
    const text = qs('importText');
    const count = qs('importCount');
    if (text && count) count.textContent = (text.value ? text.value.length.toLocaleString('zh-CN') : '0') + ' 字符';
    scheduleImportChapterHint();
  }

  function loadImportFile(file) {
    if (!file) return;
    const token = ++importToken;
    const meta = qs('importFileMeta');
    if (!meta) return;
    meta.classList.remove('is-error');
    meta.textContent = '正在读取 ' + file.name + '…';
    setImportError('');
    const finishError = function (message) {
      if (token !== importToken) return;
      if (meta) {
        meta.classList.add('is-error');
        meta.textContent = message;
      }
      setImportError(message);
    };
    file.arrayBuffer().then(function (buffer) {
      if (token !== importToken) return;
      const decoded = decodeTextBuffer(buffer);
      const text = normalizeImportedText(decoded.text);
      if (token !== importToken) return;
      if (!text) {
        finishError('文件里没有可用的文字。');
        return;
      }
      const titleInput = qs('importTitleInput');
      const textarea = qs('importText');
      if (titleInput && !titleInput.value.trim()) {
        titleInput.value = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || '未命名文章';
      }
      if (textarea) textarea.value = text;
      updateImportCount();
      setImportChapterHint(text);
      setImportError('');
      importFileInfo = { name: file.name, encoding: decoded.encoding };
      if (meta) {
        meta.classList.remove('is-error');
        meta.textContent = file.name + ' · ' + decoded.encoding + ' · ' + text.length.toLocaleString('zh-CN') + ' 字符';
      }
      if (textarea) {
        try { textarea.focus(); } catch (err) { /* ignore */ }
      }
    }).catch(function (err) {
      if (token !== importToken) return;
      finishError((err && err.message) || '读取文件失败，请确认文件是文本格式。');
    });
  }

  function handleImportSubmit(event) {
    if (!event.target || event.target.id !== 'importForm') return;
    event.preventDefault();
    const titleInput = qs('importTitleInput');
    const textarea = qs('importText');
    if (!textarea) return;
    const text = normalizeImportedText(textarea.value);
    const title = ((titleInput && titleInput.value.trim()) || '未命名文章').slice(0, 60);
    if (!text) {
      setImportError('请先选择 TXT 文件，或粘贴一些文字。');
      return;
    }
    const hanziCount = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || []).length;
    if (!hanziCount) {
      setImportError('文章里没有可练习的汉字。请导入中文 TXT，或在内容中加入一些汉字。');
      return;
    }
    if (state.userArticles.length >= ST.LIMITS.articleCount) {
      setImportError('最多保存 ' + ST.LIMITS.articleCount + ' 篇导入文章，请先删除一些旧文章。');
      return;
    }
    const chapters = detectChaptersFor(text);
    const article = {
      id: S.uid('user'),
      title,
      subtitle: '',
      category: '导入',
      text,
      importedAt: Date.now(),
      sourceName: importFileInfo ? importFileInfo.name : '',
      encoding: importFileInfo ? importFileInfo.encoding : ''
    };
    if (chapters.length) article.chapters = chapters;
    const prev = state.userArticles;
    state.userArticles = [article].concat(prev);
    if (!ST.saveArticles(state.userArticles)) {
      state.userArticles = prev;
      setImportError('保存失败：浏览器存储空间可能不足，请清理空间后重试。');
      return;
    }
    state.modal = null;
    state.selectedArticleId = article.id;
    state.selectedAnalysis = null;
    state.analysisStatus = chapters.length ? 'ready' : 'loading';
    state.analysisError = null;
    importToken += 1;
    importFileInfo = null;
    persistPrefs();
    renderAll();
    toast('已导入《' + title + '》' + (chapters.length ? ' · 识别到 ' + chapters.length + ' 章' : '') + ' · 已自动存档', 'success');
    if (!chapters.length) ensureAnalysis(article).catch(noop);
  }

  /* ======================================================================
     动作分发
     ====================================================================== */
  function restoreModalFocus(action, el) {
    if (!state.modal) return;
    if (state.modal.type !== 'settings') {
      focusFirstModal();
      return;
    }
    if (action === 'toggle-setting') {
      focusModalSelector('.modal--settings [data-action="toggle-setting"][data-setting="' + el.dataset.setting + '"]');
    } else if (action === 'set-theme') {
      focusModalSelector('.modal--settings [data-action="set-theme"][data-value="' + el.dataset.value + '"]');
    } else if (action === 'set-error-mode') {
      focusModalSelector('.modal--settings [data-action="set-error-mode"][data-value="' + el.dataset.value + '"]');
    } else {
      focusFirstModal();
    }
  }

  function handleAction(action, el, event) {
    const modalOpen = !!state.modal;
    const resultOpen = !!state.result;

    switch (action) {
      case 'nav': {
        if (isLocked()) {
          if (state.result) return;
          toast('练习进行中，先暂停或结束本次练习。');
          return;
        }
        navigate(el.dataset.view || 'practice');
        return;
      }
      case 'set-mode': {
        if (isLocked() || modalOpen) return;
        const mode = el.dataset.mode;
        if (!S.MODE_META[mode] || mode === 'article') return;
        state.practice.mode = mode;
        state.practice.focusKeys = null;
        state.practice.focusRole = null;
        state.ui.previewKey = null;
        state.ui.feedback = null;
        persistPrefs();
        renderAll();
        return;
      }
      case 'toggle-group': {
        if (isLocked()) return;
        const group = el.dataset.group;
        const isFinal = state.practice.mode === 'final';
        const key = isFinal ? 'finalGroups' : 'initialGroups';
        const all = isFinal ? S.FINAL_GROUPS : S.INITIAL_GROUPS;
        const list = state.practice[key].slice();
        const index = list.indexOf(group);
        if (index >= 0) {
          if (list.length <= 1) {
            toast('至少保留一个出题范围。');
            return;
          }
          list.splice(index, 1);
        } else {
          list.push(group);
        }
        state.practice[key] = all.map((g) => g.id).filter((id) => list.includes(id));
        state.practice.focusKeys = null;
        state.practice.focusRole = null;
        persistPrefs();
        renderAll();
        return;
      }
      case 'select-all-groups': {
        if (isLocked()) return;
        if (state.practice.mode === 'final') state.practice.finalGroups = S.FINAL_GROUPS.map((g) => g.id);
        else if (state.practice.mode === 'initial') state.practice.initialGroups = S.INITIAL_GROUPS.map((g) => g.id);
        state.practice.focusKeys = null;
        state.practice.focusRole = null;
        persistPrefs();
        renderAll();
        return;
      }
      case 'set-time-mode': {
        if (isLocked()) return;
        const value = el.dataset.value;
        if (value !== 'timed' && value !== 'count') return;
        state.practice.timeMode = value;
        persistPrefs();
        renderAll();
        return;
      }
      case 'set-train-value': {
        if (isLocked()) return;
        const kind = el.dataset.kind;
        const value = Number(el.dataset.value);
        if (kind === 'timed') {
          if (![30, 60, 120, 180].includes(value)) return;
          state.practice.timedSec = value;
        } else if (kind === 'count') {
          if (![20, 50, 100].includes(value)) return;
          state.practice.countTarget = value;
        } else {
          return;
        }
        persistPrefs();
        renderAll();
        return;
      }
      case 'toggle-setting': {
        if (isLocked() && !modalOpen) return;
        const setting = el.dataset.setting;
        if (!['hints', 'fingerHint', 'sound'].includes(setting)) return;
        state.settings[setting] = !state.settings[setting];
        persistSettings();
        if (setting === 'sound' && state.settings.sound) {
          state.settings.sound = true;
          playSound('correct');
        }
        renderAll();
        restoreModalFocus(action, el);
        return;
      }
      case 'toggle-hints': {
        if (!isLocked() || resultOpen) return;
        state.settings.hints = !state.settings.hints;
        persistSettings();
        renderAll();
        return;
      }
      case 'toggle-sound': {
        state.settings.sound = !state.settings.sound;
        persistSettings();
        if (state.settings.sound) playSound('correct');
        renderAll();
        return;
      }
      case 'toggle-theme': {
        state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
        persistSettings();
        applyTheme();
        renderAll();
        return;
      }
      case 'set-theme': {
        const theme = el.dataset.value;
        if (theme !== 'light' && theme !== 'dark') return;
        state.settings.theme = theme;
        persistSettings();
        applyTheme();
        renderAll();
        restoreModalFocus(action, el);
        return;
      }
      case 'set-error-mode': {
        const value = el.dataset.value;
        if (value !== 'correct' && value !== 'skip') return;
        state.settings.errorMode = value;
        persistSettings();
        renderAll();
        restoreModalFocus(action, el);
        return;
      }
      case 'open-settings': {
        if (isLocked()) {
          if (!resultOpen) toast('练习进行中，先暂停或结束本次练习。');
          return;
        }
        openSettings();
        return;
      }
      case 'open-import': {
        if (isLocked()) return;
        openImportModal();
        return;
      }
      case 'close-modal': {
        closeModal();
        return;
      }
      case 'modal-backdrop': {
        if (event && event.target === el) closeModal();
        return;
      }
      case 'pick-file': {
        const input = qs('importFile');
        if (input) input.click();
        return;
      }
      case 'ask-clear-history': {
        if (!state.history.length) return;
        askConfirm({
          title: '清空全部训练记录？',
          message: '这将删除所有练习历史、最佳成绩和弱键统计，且无法恢复。导入文章、文章进度与记忆卡存档不会受影响。',
          confirmLabel: '确认清空',
          action: 'clear-history',
          returnTo: 'settings'
        });
        return;
      }
      case 'ask-clear-articles': {
        if (!state.userArticles.length) return;
        askConfirm({
          title: '清空导入的文章？',
          message: '这将删除你导入的全部 TXT 文章及对应练习进度，内置文章会保留。此操作无法恢复。',
          confirmLabel: '确认清空',
          action: 'clear-articles',
          returnTo: 'settings'
        });
        return;
      }
      case 'ask-clear-memory': {
        if (!MEM.archiveSummary(state.memoryArchive).hasData) return;
        askConfirm({
          title: '清空记忆卡存档？',
          message: '这将删除记忆卡每张卡片的练习次数、首答正确率、用时与句子记录。训练报告中的历史记录和文章进度不会受影响。此操作无法恢复。',
          confirmLabel: '确认清空',
          action: 'clear-memory',
          returnTo: 'settings'
        });
        return;
      }
      case 'delete-article': {
        if (isLocked()) return;
        const id = el.dataset.id;
        const article = findArticle(id);
        if (!article) return;
        askConfirm({
          title: '删除《' + article.title + '》？',
          message: '这篇文章和它的练习进度会被一起删除，无法恢复。',
          confirmLabel: '删除文章',
          action: 'delete-article',
          articleId: id,
          returnTo: null
        });
        return;
      }
      case 'confirm-action': {
        confirmAction();
        return;
      }
      case 'reset-settings': {
        resetSettings();
        return;
      }
      case 'select-article': {
        if (isLocked()) return;
        selectArticle(el.dataset.id);
        return;
      }
      case 'start-article': {
        if (isLocked() || modalOpen) return;
        const restart = el.dataset.restart === 'true';
        if (!restart && state.analysisStatus === 'loading') {
          toast('文章还在准备中，请稍候。');
          return;
        }
        startArticleRequest(el.dataset.id, restart, el.dataset.chapter || null);
        return;
      }
      case 'start-session': {
        if (isLocked() || modalOpen) return;
        startDrill();
        return;
      }
      case 'exit-session':
      case 'end-session': {
        exitOrEndSession();
        return;
      }
      case 'pause-session': {
        pauseSession();
        return;
      }
      case 'resume-session': {
        resumeSession();
        return;
      }
      case 'retry-session': {
        const wasArticle = state.session && state.session.mode === 'article';
        if (wasArticle) return;
        clearSessionState();
        state.view = 'practice';
        startDrill();
        return;
      }
      case 'retry-article': {
        const result = state.result || {};
        clearSessionState();
        state.view = 'articles';
        if (result.chapterId) startArticleRequest(result.articleId, true, result.chapterId);
        else if (result.articleId) startArticleRequest(result.articleId, true);
        else renderAll();
        return;
      }
      case 'resume-article': {
        const result = state.result || {};
        clearSessionState();
        state.view = 'articles';
        if (result.articleId) startArticleRequest(result.articleId, false, result.chapterId || null);
        else renderAll();
        return;
      }
      case 'next-chapter': {
        const result = state.result || {};
        if (!result.articleId || !result.nextChapterId) return;
        clearSessionState();
        state.view = 'articles';
        state.selectedArticleId = result.articleId;
        persistPrefs();
        startArticleRequest(result.articleId, false, result.nextChapterId);
        return;
      }
      case 'retry-chapter': {
        const result = state.result || {};
        if (!result.articleId || !result.chapterId) return;
        clearSessionState();
        state.view = 'articles';
        state.selectedArticleId = result.articleId;
        persistPrefs();
        startArticleRequest(result.articleId, true, result.chapterId);
        return;
      }
      case 'close-result': {
        const articleMode = state.result && state.result.mode === 'article';
        clearSessionState();
        state.view = articleMode ? 'articles' : 'practice';
        renderAll();
        scrollMainTop();
        if (articleMode) {
          const selected = selectedArticleForRender();
          if (selected && !isChaptered(selected) && !analysisCache.has(selected.id) && !pendingAnalysis.has(selected.id)) {
            ensureAnalysis(selected).catch(noop);
          }
        }
        return;
      }
      case 'close-result-report': {
        clearSessionState();
        state.view = 'report';
        renderAll();
        scrollMainTop();
        return;
      }
      case 'practice-weak': {
        if (isLocked()) return;
        const role = el.dataset.role === 'initial' ? 'initial' : 'final';
        const weak = ST.getWeakKeys(state.history, role, 5);
        if (!weak.length) {
          toast('暂时没有可专练的弱键。');
          return;
        }
        state.practice.mode = role;
        state.practice.focusKeys = weak.map((w) => w.key);
        state.practice.focusRole = role;
        state.ui.previewKey = null;
        persistPrefs();
        state.view = 'practice';
        renderAll();
        startDrill();
        return;
      }
      case 'set-report-role': {
        const role = el.dataset.role;
        if (!['all', 'initial', 'final', 'zero'].includes(role)) return;
        state.ui.reportRole = role;
        renderAll();
        return;
      }
      case 'set-report-metric': {
        const metric = el.dataset.metric;
        if (metric !== 'error' && metric !== 'volume') return;
        state.ui.reportHeat = metric;
        renderAll();
        return;
      }
      case 'keymap-select': {
        selectPreviewKey(el.dataset.key);
        return;
      }
      case 'clear-focus': {
        if (isLocked()) return;
        state.practice.focusKeys = null;
        state.practice.focusRole = null;
        renderAll();
        return;
      }
      default:
        return;
    }
  }

  /* ======================================================================
     事件绑定
     ====================================================================== */
  function onClick(event) {
    const keyEl = event.target.closest && event.target.closest('.key[data-key]');
    if (keyEl) {
      if (event.detail === 0) {
        handleVirtualKey(keyEl.dataset.key);
      }
      return;
    }
    const actionEl = event.target.closest && event.target.closest('[data-action]');
    if (!actionEl) return;
    handleAction(actionEl.dataset.action, actionEl, event);
  }

  function onPointerDown(event) {
    if (event.button != null && event.button !== 0) return;
    const keyEl = event.target.closest && event.target.closest('.key[data-key]');
    if (!keyEl) return;
    if (state.modal || state.result) return;
    if (event.pointerType === 'mouse' || event.pointerType === 'touch' || event.pointerType === 'pen') {
      event.preventDefault();
      handleVirtualKey(keyEl.dataset.key);
    }
  }

  function handleVirtualKey(key) {
    if (!S.ALL_KEYS.includes(key)) return;
    if (state.result || state.modal) return;
    if (state.session) {
      processLetter(key);
      return;
    }
    if (state.view === 'practice') {
      selectPreviewKey(key);
    } else if (state.view === 'keymap') {
      selectPreviewKey(key);
    }
  }

  function letterFromEvent(event) {
    if (event.repeat) return null;
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    const code = event.code || '';
    const match = /^Key([A-Z])$/.exec(code);
    if (match) return match[1].toLowerCase();
    if (event.key && event.key.length === 1 && /[a-zA-Z]/.test(event.key)) return event.key.toLowerCase();
    return null;
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      if (state.result) {
        event.preventDefault();
        const articleMode = state.result.mode === 'article';
        clearSessionState();
        state.view = articleMode ? 'articles' : 'practice';
        renderAll();
        scrollMainTop();
        return;
      }
      if (state.modal) {
        event.preventDefault();
        closeModal();
        return;
      }
      if (state.session) {
        const session = state.session;
        if (session.stage === 'paused') {
          event.preventDefault();
          resumeSession();
          return;
        }
        if (session.stage === 'running') {
          event.preventDefault();
          pauseSession();
          return;
        }
        if (session.stage === 'ready') {
          event.preventDefault();
          cancelSessionAndReturn();
          return;
        }
      }
      return;
    }

    if (state.modal || state.result) {
      if (event.key === 'Tab') trapFocus(event);
      return;
    }

    const target = event.target;
    const memoryInput = !!(state.session && state.session.mode === 'memory' && target && target.id === 'memoryInput');
    // 记忆卡输入框里按空格：仍然按“空格结束本组”处理，不插入空格。
    if (memoryInput && event.code === 'Space') {
      event.preventDefault();
      if (state.session.stage === 'ready') cancelSessionAndReturn();
      else if (state.session.stage !== 'ended') finishSession('manual');
      return;
    }
    const editable = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if (editable) return;

    if (state.session && event.code === 'Space') {
      event.preventDefault();
      if (state.session.mode === 'memory') {
        if (state.session.stage === 'ready') cancelSessionAndReturn();
        else if (state.session.stage !== 'ended') finishSession('manual');
      }
      return;
    }

    if (event.key === 'Enter') {
      const onButton = target && target.closest && target.closest('button, a, input, textarea, select');
      if (!onButton && state.view === 'practice' && !state.session) {
        event.preventDefault();
        startDrill();
      }
      return;
    }

    const key = letterFromEvent(event);
    if (!key) return;

    if (state.session) {
      if (state.session.stage === 'paused' || state.session.stage === 'ended') return;
      event.preventDefault();
      processLetter(key);
      return;
    }
    if (state.view === 'practice') {
      event.preventDefault();
      selectPreviewKey(key);
      return;
    }
    if (state.view === 'keymap') {
      event.preventDefault();
      selectPreviewKey(key);
      return;
    }
  }

  function onInput(event) {
    if (event.target && event.target.id === 'memoryInput') {
      processMemoryInput(event.target.value, event.target);
      return;
    }
    if (event.target && event.target.id === 'importText') {
      updateImportCount();
      setImportError('');
    }
    if (event.target && event.target.id === 'importTitleInput') {
      setImportError('');
    }
  }

  function onChange(event) {
    if (event.target && event.target.id === 'importFile') {
      const file = event.target.files && event.target.files[0];
      if (file) loadImportFile(file);
      event.target.value = '';
    }
  }

  function onSubmit(event) {
    if (event.target && event.target.id === 'importForm') {
      handleImportSubmit(event);
    }
  }

  function hasFiles(event) {
    const dt = event.dataTransfer;
    if (!dt) return false;
    if (dt.types) {
      for (let i = 0; i < dt.types.length; i += 1) {
        if (dt.types[i] === 'Files') return true;
      }
    }
    return !!(dt.files && dt.files.length);
  }

  function onDragOver(event) {
    if (!hasFiles(event)) return;
    if (state.modal && state.modal.type === 'import') {
      const drop = event.target.closest && event.target.closest('#importDrop');
      if (drop) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        drop.classList.add('is-dragover');
      }
    } else if (!state.modal && !state.result && !state.session && state.view === 'articles') {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function onDragLeave(event) {
    const drop = event.target.closest && event.target.closest('#importDrop');
    if (drop) drop.classList.remove('is-dragover');
  }

  function onDrop(event) {
    if (!hasFiles(event)) return;
    const files = event.dataTransfer && event.dataTransfer.files;
    const file = files && files[0];
    if (!file) return;
    if (state.modal && state.modal.type === 'import') {
      event.preventDefault();
      const drop = event.target.closest && event.target.closest('#importDrop');
      if (drop) drop.classList.remove('is-dragover');
      loadImportFile(file);
      return;
    }
    if (!state.modal && !state.result && !state.session && state.view === 'articles') {
      event.preventDefault();
      openImportModal();
      loadImportFile(file);
    }
  }

  function bindEvents() {
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', function () {
      if (state.session && state.session.mode === 'article' && state.session.article) {
        if (state.session.article.chapterId) {
          persistChapterProgress(state.session, Date.now());
        } else {
          const p = state.progress[state.session.article.id];
          if (p) {
            p.index = state.session.article.currentIndex;
            p.totalUnits = state.session.article.totalUnits;
            p.completed = p.index >= p.totalUnits;
            p.updatedAt = Date.now();
            ST.saveProgress(state.progress);
          }
        }
      }
    });
  }

  /* ======================================================================
     初始化
     ====================================================================== */
  function fatal(message) {
    const app = qs('app');
    if (app) {
      app.innerHTML = '<div class="fatal"><div class="boot__seal">鹤</div><h1>练习纸没能铺开</h1><p>' + esc(message) + '</p><p>请确认 <code>assets/js/pinyin-engine.js</code> 与 <code>assets/js/content.js</code> 已与页面放在同一目录下，然后刷新重试。</p></div>';
    }
  }

  /** 旧版导入的文章若从未开始练，升级后自动补章节识别；已练过的保持原样，避免进度错位。 */
  function migrateImportedChapters() {
    if (!window.XHChapters || !state.userArticles.length) return;
    let changed = false;
    state.userArticles.forEach(function (article) {
      if (Array.isArray(article.chapters) && article.chapters.length) return;
      const p = state.progress[article.id];
      if (p && ((Number(p.index) || 0) > 0 || p.completed)) return;
      const chapters = window.XHChapters.detectChapters(article.text);
      if (chapters.length) {
        article.chapters = chapters;
        changed = true;
      }
    });
    if (changed) ST.saveArticles(state.userArticles);
  }

  function init() {
    if (!window.XHPinyin || typeof window.XHPinyin.analyze !== 'function' || typeof window.XHPinyin.charToCode !== 'function') {
      fatal('缺少拼音转换引擎（pinyin-engine.js），无法生成双拼编码。');
      return;
    }
    if (!MEM || typeof MEM.buildData !== 'function') {
      fatal('缺少记忆卡模块（memory.js），请确认文件完整后刷新重试。');
      return;
    }
    try {
      ensureMemoryData();
    } catch (err) {
      fatal('记忆卡数据未能加载：' + (err && err.message ? err.message : '未知错误'));
      return;
    }
    migrateImportedChapters();
    // v1.1.2 及更早的“音节卡”记忆记录与新的“键位↔韵母”卡不兼容：
    // 旧记忆卡存档会被 normalizeArchive 丢弃；旧记忆卡历史（没有 ruleVersion=2）也移除，其他模式历史保留。
    (function migrateMemoryHistory() {
      const before = state.history.length;
      const kept = state.history.filter((item) => !(item && item.mode === 'memory' && (!item.memory || item.memory.ruleVersion !== 2)));
      if (kept.length !== before) {
        state.history = kept;
        ST.saveHistory(kept);
      }
    })();
    applyTheme();
    ensureSelectedArticle();
    // 预置默认选中文章
    if (state.selectedArticleId) persistPrefs();
    bindEvents();
    renderAll();
    window.__HEJIAN__ = {
      version: '1.4.1',
      getState: function () { return state; },
      startDrill: startDrill,
      startArticle: startArticleRequest,
      selectArticle: selectArticle,
      getMemoryData: function () { return memoryData; }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
