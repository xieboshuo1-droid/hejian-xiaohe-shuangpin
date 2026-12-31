/* 鹤键 · 小鹤双拼练习 — 本地存储与统计（无依赖，file:// 可用） */
(function () {
  'use strict';

  const KEYS = {
    settings: 'hejian.settings.v1',
    prefs: 'hejian.prefs.v1',
    history: 'hejian.history.v1',
    articles: 'hejian.articles.v1',
    progress: 'hejian.progress.v1',
    memory: 'hejian.memory.v1'
  };

  const DEFAULT_SETTINGS = {
    theme: 'light',
    sound: true,
    hints: true,
    fingerHint: true,
    errorMode: 'correct'
  };

  const DEFAULT_PREFS = {
    mode: 'final',
    timeMode: 'timed',
    timedSec: 60,
    countTarget: 50,
    finalGroups: ['simple', 'compound', 'nasal', 'combined'],
    initialGroups: ['retroflex', 'flat', 'other'],
    lastArticleId: null
  };

  const LIMITS = {
    history: 300,
    // 不设单篇/总字符上限：整本小说按章懒解析；实际容量只受浏览器 localStorage 限制。
    articleChars: Infinity,
    articleCount: 30,
    totalUserChars: Infinity,
    mistakes: 40
  };

  let storageOK = null;

  function testStorage() {
    if (storageOK !== null) return storageOK;
    try {
      const k = 'hejian.__test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      storageOK = true;
    } catch (err) {
      storageOK = false;
    }
    return storageOK;
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function isObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v);
  }

  function loadSettings() {
    const raw = readJSON(KEYS.settings, {});
    const s = Object.assign({}, DEFAULT_SETTINGS);
    if (isObject(raw)) {
      if (raw.theme === 'light' || raw.theme === 'dark') s.theme = raw.theme;
      if (typeof raw.sound === 'boolean') s.sound = raw.sound;
      if (typeof raw.hints === 'boolean') s.hints = raw.hints;
      if (typeof raw.fingerHint === 'boolean') s.fingerHint = raw.fingerHint;
      if (raw.errorMode === 'correct' || raw.errorMode === 'skip') s.errorMode = raw.errorMode;
    }
    return s;
  }

  function saveSettings(settings) {
    return writeJSON(KEYS.settings, settings);
  }

  function normalizePractice(p) {
    const out = Object.assign({}, DEFAULT_PREFS);
    if (!isObject(p)) return out;
    const validModes = ['final', 'initial', 'char', 'memory'];
    if (validModes.includes(p.mode)) out.mode = p.mode;
    if (p.timeMode === 'timed' || p.timeMode === 'count') out.timeMode = p.timeMode;
    if ([30, 60, 120, 180].includes(Number(p.timedSec))) out.timedSec = Number(p.timedSec);
    if ([20, 50, 100].includes(Number(p.countTarget))) out.countTarget = Number(p.countTarget);
    if (Array.isArray(p.finalGroups)) {
      const ids = p.finalGroups.filter((id, i, arr) => typeof id === 'string' && arr.indexOf(id) === i);
      if (ids.length) out.finalGroups = ids;
    }
    if (Array.isArray(p.initialGroups)) {
      const ids = p.initialGroups.filter((id, i, arr) => typeof id === 'string' && arr.indexOf(id) === i);
      if (ids.length) out.initialGroups = ids;
    }
    if (typeof p.lastArticleId === 'string') out.lastArticleId = p.lastArticleId;
    return out;
  }

  function loadPrefs() {
    return normalizePractice(readJSON(KEYS.prefs, {}));
  }

  function savePrefs(prefs) {
    return writeJSON(KEYS.prefs, prefs);
  }

  function loadHistory() {
    const raw = readJSON(KEYS.history, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => isObject(item) && item.mode && Number.isFinite(Number(item.ts))).slice(0, LIMITS.history);
  }

  function saveHistory(history) {
    return writeJSON(KEYS.history, history.slice(0, LIMITS.history));
  }

  function normalizeChapters(raw, textLength) {
    if (!Array.isArray(raw) || !raw.length) return undefined;
    const out = [];
    raw.slice(0, 5000).forEach((c, i) => {
      if (!isObject(c)) return;
      const start = Math.max(0, Math.floor(Number(c.start)));
      const end = Math.min(textLength, Math.max(0, Math.floor(Number(c.end))));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
      if (out.length && start < out[out.length - 1].end) return;
      out.push({
        id: String(c.id || ('ch-' + (out.length + 1))).slice(0, 40),
        title: String(c.title || '未命名章节').slice(0, 80),
        start,
        end,
        chars: Math.max(0, Math.floor(Number(c.chars) || 0))
      });
    });
    return out.length ? out : undefined;
  }

  function loadArticles() {
    const raw = readJSON(KEYS.articles, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => isObject(item) && typeof item.id === 'string' && typeof item.text === 'string' && item.text.trim().length > 0)
      .map((item) => {
        const article = {
          id: item.id,
          title: String(item.title || '未命名文章').slice(0, 60),
          subtitle: String(item.subtitle || '').slice(0, 120),
          category: '导入',
          text: item.text,
          importedAt: Number(item.importedAt) || Date.now(),
          sourceName: String(item.sourceName || '')
        };
        const chapters = normalizeChapters(item.chapters, item.text.length);
        if (chapters) article.chapters = chapters;
        return article;
      });
  }

  function saveArticles(articles) {
    return writeJSON(KEYS.articles, articles);
  }

  function loadProgress() {
    const raw = readJSON(KEYS.progress, {});
    if (!isObject(raw)) return {};
    const out = {};
    Object.keys(raw).forEach((id) => {
      const p = raw[id];
      if (isObject(p)) {
        const item = {
          index: Math.max(0, Math.floor(Number(p.index) || 0)),
          totalUnits: Math.max(0, Math.floor(Number(p.totalUnits) || 0)),
          completed: !!p.completed,
          updatedAt: Number(p.updatedAt) || 0
        };
        if (typeof p.chapterId === 'string' && p.chapterId) item.chapterId = p.chapterId;
        if (isObject(p.chapters)) {
          item.chapters = {};
          Object.keys(p.chapters).forEach((cid) => {
            const cp = p.chapters[cid];
            if (!isObject(cp)) return;
            item.chapters[cid] = {
              index: Math.max(0, Math.floor(Number(cp.index) || 0)),
              totalUnits: Math.max(0, Math.floor(Number(cp.totalUnits) || 0)),
              completed: !!cp.completed,
              updatedAt: Number(cp.updatedAt) || 0
            };
          });
        }
        out[id] = item;
      }
    });
    return out;
  }

  function saveProgress(progress) {
    return writeJSON(KEYS.progress, progress);
  }

  function loadMemory() {
    const raw = readJSON(KEYS.memory, null);
    return isObject(raw) ? raw : null;
  }

  function saveMemory(memory) {
    return writeJSON(KEYS.memory, memory);
  }

  function clearAllData() {
    Object.keys(KEYS).forEach((k) => {
      try {
        localStorage.removeItem(KEYS[k]);
      } catch (err) {
        /* ignore */
      }
    });
  }

  function emptyKeyMap() {
    return {};
  }

  function mergeKeyStat(target, source) {
    if (!isObject(source)) return;
    Object.keys(source).forEach((key) => {
      const s = source[key];
      if (!isObject(s)) return;
      if (!target[key]) target[key] = { attempts: 0, errors: 0 };
      target[key].attempts += Math.max(0, Number(s.attempts) || 0);
      target[key].errors += Math.max(0, Number(s.errors) || 0);
    });
  }

  function aggregateKeyStats(history, role) {
    const out = {};
    (history || []).forEach((entry) => {
      if (role === 'initial' && isObject(entry.roleStats) && isObject(entry.roleStats.initial)) {
        mergeKeyStat(out, entry.roleStats.initial);
      } else if (role === 'final' && isObject(entry.roleStats) && isObject(entry.roleStats.final)) {
        mergeKeyStat(out, entry.roleStats.final);
      } else if (role === 'zero' && isObject(entry.roleStats) && isObject(entry.roleStats.zero)) {
        mergeKeyStat(out, entry.roleStats.zero);
      } else if (!role || role === 'all') {
        mergeKeyStat(out, entry.keyStats);
      }
    });
    return out;
  }

  function weakKeysFromStats(stats, role, limit, minAttempts) {
    const min = minAttempts == null ? 1 : minAttempts;
    const S = window.XHScheme;
    return Object.keys(stats || {})
      .map((key) => {
        const s = stats[key] || {};
        const attempts = Number(s.attempts) || 0;
        const errors = Number(s.errors) || 0;
        return {
          key,
          role,
          attempts,
          errors,
          rate: attempts > 0 ? errors / attempts : 0,
          accuracy: attempts > 0 ? (attempts - errors) / attempts : 1
        };
      })
      .filter((item) => item.errors > 0 && item.attempts >= min)
      .filter((item) => {
        if (role === 'initial') return (S.INITIALS_BY_KEY[item.key] || []).length > 0;
        return (S.FINALS_BY_KEY[item.key] || []).length > 0;
      })
      .sort((a, b) => b.rate - a.rate || b.errors - a.errors || b.attempts - a.attempts || a.key.localeCompare(b.key))
      .slice(0, limit || 5);
  }

  function getWeakKeys(history, role, limit) {
    return weakKeysFromStats(aggregateKeyStats(history, role), role, limit || 5, 3);
  }

  function getTodayStats(history, now) {
    const today = window.XHScheme.localDateKey(now == null ? Date.now() : now);
    const entries = (history || []).filter((h) => window.XHScheme.localDateKey(h.ts) === today);
    const totalSec = entries.reduce((sum, h) => sum + (Number(h.durationSec) || 0), 0);
    const completed = entries.reduce((sum, h) => sum + (Number(h.completed) || 0), 0);
    const correct = entries.reduce((sum, h) => sum + (Number(h.correctUnits) || 0), 0);
    return {
      sessions: entries.length,
      totalSec,
      completed,
      accuracy: completed > 0 ? (correct / completed) * 100 : 0
    };
  }

  function computeStreak(history, now) {
    const S = window.XHScheme;
    const set = new Set((history || []).map((h) => S.localDateKey(h.ts)));
    if (!set.size) return 0;
    const todayStart = S.startOfLocalDay(now == null ? Date.now() : now);
    let cursor = todayStart;
    if (!set.has(S.localDateKey(cursor))) {
      cursor -= 86400000;
      if (!set.has(S.localDateKey(cursor))) return 0;
    }
    let streak = 0;
    while (set.has(S.localDateKey(cursor))) {
      streak += 1;
      cursor -= 86400000;
    }
    return streak;
  }

  function computeReport(history, now) {
    const list = history || [];
    const S = window.XHScheme;
    const totalSec = list.reduce((sum, h) => sum + (Number(h.durationSec) || 0), 0);
    const totalCompleted = list.reduce((sum, h) => sum + (Number(h.completed) || 0), 0);
    const totalCorrect = list.reduce((sum, h) => sum + (Number(h.correctUnits) || 0), 0);
    let totalPrompts = 0;
    let totalChars = 0;
    let totalCards = 0;
    const days = new Set();
    const bestSpeeds = { final: null, initial: null, char: null, article: null, memory: null };
    const modeCount = { final: 0, initial: 0, char: 0, article: 0, memory: 0 };

    list.forEach((h) => {
      const completed = Number(h.completed) || 0;
      if (h.mode === 'final' || h.mode === 'initial') totalPrompts += completed;
      else if (h.mode === 'memory') totalCards += completed;
      else totalChars += completed;
      if (modeCount[h.mode] != null) modeCount[h.mode] += 1;
      days.add(S.localDateKey(h.ts));
      if (bestSpeeds[h.mode] != null || h.mode in bestSpeeds) {
        const speed = Number(h.speed) || 0;
        if (!bestSpeeds[h.mode] || speed > bestSpeeds[h.mode].speed) {
          bestSpeeds[h.mode] = {
            speed,
            unit: h.speedUnit || (h.mode === 'article' || h.mode === 'char' ? '字/分' : h.mode === 'memory' ? '卡/分' : '题/分'),
            ts: h.ts,
            title: h.title || h.scopeLabel || ''
          };
        }
      }
    });

    return {
      sessionCount: list.length,
      totalSec,
      totalCompleted,
      totalPrompts,
      totalChars,
      totalCards,
      avgAccuracy: totalCompleted > 0 ? (totalCorrect / totalCompleted) * 100 : 0,
      practiceDays: days.size,
      streak: computeStreak(list, now),
      bestSpeeds,
      modeCount,
      today: getTodayStats(list, now),
      keyStats: aggregateKeyStats(list, 'all'),
      initialStats: aggregateKeyStats(list, 'initial'),
      finalStats: aggregateKeyStats(list, 'final'),
      zeroStats: aggregateKeyStats(list, 'zero'),
      weakInitial: weakKeysFromStats(aggregateKeyStats(list, 'initial'), 'initial', 5, 3),
      weakFinal: weakKeysFromStats(aggregateKeyStats(list, 'final'), 'final', 5, 3)
    };
  }

  function historyEntryFromResult(result) {
    const entry = {
      id: result.id,
      ts: result.ts,
      mode: result.mode,
      modeLabel: result.modeLabel,
      title: result.title || '',
      scopeLabel: result.scopeLabel || '',
      durationSec: result.durationSec,
      completed: result.completed,
      correctUnits: result.correctUnits,
      accuracy: result.accuracy,
      speed: result.speed,
      speedUnit: result.speedUnit,
      errors: result.errors,
      keystrokes: result.keystrokes,
      kps: result.kps,
      bestCombo: result.bestCombo,
      errorMode: result.errorMode,
      timed: result.timed,
      limitSec: result.limitSec,
      countTarget: result.countTarget,
      articleId: result.articleId || null,
      articleTitle: result.articleTitle || '',
      articleCompleted: !!result.articleCompleted,
      articleTotal: result.articleTotal || 0,
      chapterId: result.chapterId || null,
      chapterTitle: result.chapterTitle || '',
      chapterIndex: Number.isFinite(Number(result.chapterIndex)) ? Number(result.chapterIndex) : -1,
      chapterCount: Number(result.chapterCount) || 0,
      bookCompleted: !!result.bookCompleted,
      wrongKeys: result.wrongKeys || {},
      keyStats: result.keyStats || {},
      roleStats: result.roleStats || { initial: {}, final: {}, zero: {} },
      mistakes: (result.mistakes || []).slice(0, LIMITS.mistakes)
    };
    if (result.mode === 'memory' && result.memory) {
      const m = result.memory;
      const cards = Array.isArray(m.cardRecords) ? m.cardRecords : [];
      const sentences = Array.isArray(m.sentenceRecords) ? m.sentenceRecords : [];
      const sentenceUnits = sentences.reduce((sum, s) => sum + (Number(s.units) || 0), 0);
      const sentenceFirstTry = sentences.reduce((sum, s) => sum + (Number(s.firstTryUnits) || 0), 0);
      entry.memory = {
        ruleVersion: 2,
        cardCount: cards.length,
        cardFirstTry: cards.filter((c) => c && c.firstTry).length,
        cardAccuracy: cards.length ? (cards.filter((c) => c && c.firstTry).length / cards.length) * 100 : 0,
        reviews: cards.filter((c) => c && c.isReview).length,
        newCards: cards.filter((c) => c && !c.isReview).length,
        sentencesDone: sentences.length,
        sentenceUnits,
        sentenceFirstTry,
        sentenceAccuracy: sentenceUnits ? (sentenceFirstTry / sentenceUnits) * 100 : 0
      };
    }
    return entry;
  }

  window.XHStore = {
    KEYS,
    DEFAULT_SETTINGS,
    DEFAULT_PREFS,
    LIMITS,
    testStorage,
    loadSettings,
    saveSettings,
    loadPrefs,
    savePrefs,
    normalizePractice,
    loadHistory,
    saveHistory,
    loadArticles,
    saveArticles,
    loadProgress,
    saveProgress,
    loadMemory,
    saveMemory,
    clearAllData,
    aggregateKeyStats,
    getWeakKeys,
    getTodayStats,
    computeStreak,
    computeReport,
    historyEntryFromResult
  };
})();
