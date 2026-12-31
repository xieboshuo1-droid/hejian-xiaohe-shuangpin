/* 鹤键 · 记忆卡 — 音节卡组、句子库、复习调度与本地存档（无依赖，file:// 可用） */
(function () {
  'use strict';

  const PREVIEW_MS = 3000;
  const SENTENCE_EVERY = 6;
  const REVIEW_GAP = 2;          // 连续 2 张非复习卡后，下一张安排复习
  const REVIEW_RATE = 0.35;      // 其他情况下随机复习的概率
  const TARGET_BIAS = 0.65;      // 选新卡时优先当前目标句音节的概率
  const ARCHIVE_VERSION = 2; // v2：卡片 = 键位 ↔ 韵母；v1 的“音节卡”存档作废
  /* 输入韵母时接受常见替代写法（ü 可打 v / u）。 */
  const SPELLING_FORMS = {
    'ü': ['ü', 'v', 'u'],
    'üe': ['üe', 've', 'ue'],
    'ün': ['ün', 'vn', 'un'],
    'üan': ['üan', 'van', 'uan']
  };

  /* 记忆卡句子库：每句只由下方音节卡组中的音节组成；没有零声母，方便统一考察声母/韵母。 */
  const SENTENCE_BANK = [
    { id: 'm-ma-qi', text: '妈妈骑马，马慢，妈妈骂马。' },
    { id: 'm-bird-cloud', text: '小鸟飞，白云飘。' },
    { id: 'm-spring', text: '春风吹，花满园。' },
    { id: 'm-morning', text: '你好，早上好。' },
    { id: 'm-sea', text: '我们去看海。' },
    { id: 'm-sun-moon', text: '日月明，山水清。' },
    { id: 'm-rain', text: '风停了，雨停了。' },
    { id: 'm-morning-mom', text: '早上好，妈妈。' },
    { id: 'm-bird', text: '小鸟飞。' },
    { id: 'm-mom-hao', text: '妈妈好。' }
  ];

  function isObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function clampInt(v, min, max) {
    const n = Math.floor(num(v, 0));
    return Math.max(min, Math.min(max, n));
  }

  function toSet(list) {
    if (!list) return new Set();
    // 跨 realm 的 Set 不能只靠 instanceof 判断；数组与任何可迭代集合都接受。
    if (Array.isArray(list) || typeof list[Symbol.iterator] === 'function') return new Set(Array.from(list));
    return new Set();
  }

  function randomPick(list, rng) {
    if (!list.length) return null;
    const rand = rng || Math.random;
    return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  }

  /* ======================================================================
     记忆卡卡组 = 34 个韵母 ↔ 键位；句子用于“用练过的韵母读一句话”
     ====================================================================== */
  function buildData(engine) {
    if (!engine || typeof engine.analyze !== 'function') {
      throw new Error('缺少拼音引擎，无法构建记忆卡。');
    }
    const scheme = window.XHScheme;
    if (!scheme || !Array.isArray(scheme.ALL_FINALS) || !scheme.FINAL_TO_KEY) {
      throw new Error('缺少键位表，无法构建记忆卡。');
    }
    const byId = {};
    const deck = scheme.ALL_FINALS.map((final) => {
      const key = String(scheme.FINAL_TO_KEY[final] || '').toLowerCase();
      if (!/^[a-z]$/.test(key)) throw new Error('韵母缺少键位：' + final);
      return {
        id: final,
        final,
        key,
        keyLabel: key.toUpperCase()
      };
    });
    deck.forEach((card) => { byId[card.id] = card; });
    const sentences = [];

    SENTENCE_BANK.forEach((def) => {
      const raw = engine.analyze(def.text);
      const units = (raw.units || []).map((u) => ({
        char: u.char,
        charIndex: Number(u.charIndex),
        pinyin: u.pinyin || u.pinyinPlain || '',
        pinyinPlain: u.pinyinPlain || '',
        initial: u.initial || '',
        final: u.final || '',
        initialKey: u.initialKey || '',
        finalKey: u.finalKey || '',
        code: String(u.code || '').toLowerCase(),
        zeroInitial: !!u.zeroInitial
      })).filter((u) => u.char && /^[a-z]{2}$/.test(u.code) && Number.isFinite(u.charIndex));

      if (!units.length) throw new Error('记忆卡句子没有可用汉字：' + def.text);
      units.forEach((u) => {
        if (!u.final || !u.pinyinPlain) throw new Error('记忆卡句子缺少韵母：' + def.text + ' → ' + u.char);
        if (!byId[u.final]) throw new Error('记忆卡句子包含卡组外的韵母：' + def.text + ' → ' + u.char + ' / ' + u.final);
      });

      const finals = [];
      units.forEach((u) => {
        if (finals.indexOf(u.final) < 0) finals.push(u.final);
      });
      sentences.push({
        id: def.id,
        text: def.text,
        units,
        finals,
        totalUnits: units.length
      });
    });

    return { sentences, deck, byId };
  }

  /* ======================================================================
     句子与出题调度
     ====================================================================== */
  function sentenceReady(sentence, practiced) {
    if (!sentence || !Array.isArray(sentence.finals) || !sentence.finals.length) return false;
    const set = toSet(practiced);
    return sentence.finals.every((final) => set.has(final));
  }

  /**
   * 选择下一句目标句子：所有句子只使用卡组里的韵母；
   * 刚开始练时优先选韵母种类少的短句，让第一句更早出现；之后偏向已经练过的韵母。
   */
  function chooseTargetSentence(sentences, practiced, lastId, rng) {
    if (!Array.isArray(sentences) || !sentences.length) return null;
    const practicedSet = toSet(practiced);
    let pool = sentences.filter((s) => s.id !== lastId);
    if (!pool.length) pool = sentences.slice();
    if (practicedSet.size < 6) {
      const short = pool.filter((s) => s.finals.length <= 4);
      if (short.length) pool = short;
    }
    if (practicedSet.size > 0) {
      const scored = pool.map((s) => ({
        s,
        overlap: s.finals.filter((id) => practicedSet.has(id)).length
      }));
      const maxOverlap = Math.max.apply(null, scored.map((x) => x.overlap));
      const near = scored.filter((x) => x.overlap >= maxOverlap - 1);
      if (near.length) pool = near.map((x) => x.s);
    }
    return randomPick(pool, rng);
  }

  /* 记忆卡只考“键位 ↔ 韵母”：随机藏键位，或藏韵母。 */
  function pickHiddenRole(rng) {
    const rand = rng || Math.random;
    return rand() < 0.5 ? 'key' : 'final';
  }

  /* 显示/提问辅助：藏键位时留下韵母（按键）；藏韵母时留下键位（在输入框打韵母）。 */
  function cardQuestion(card, hiddenRole) {
    const hidden = hiddenRole === 'key' ? 'key' : 'final';
    const showFinal = hidden === 'key';
    return {
      hiddenRole: hidden,
      shownRole: showFinal ? 'final' : 'key',
      askRole: showFinal ? 'key' : 'final',
      shownText: showFinal ? String(card && card.final || '') : String(card && card.keyLabel || ''),
      targetKey: String(card && card.key || ''),
      targetText: String(card && card.final || '')
    };
  }

  function spellingForms(text) {
    const key = String(text || '').toLowerCase();
    return (SPELLING_FORMS[key] || [key]).slice();
  }

  /**
   * 校验拼写缓冲：返回是否完整匹配、是否仍是某个合法写法前缀。
   * 大小写已在调用方归一；这里再兜底转小写。
   */
  function matchSpelling(text, buffer) {
    const b = String(buffer || '').toLowerCase();
    const forms = spellingForms(text);
    if (!b) return { complete: false, prefix: false, buffer: b };
    return {
      complete: forms.indexOf(b) >= 0,
      prefix: forms.some((f) => f.indexOf(b) === 0),
      buffer: b
    };
  }

  /**
   * 选下一张卡。
   * - 目标句到期且还有未练音节：强制优先目标句中的新音节，保证句子可以出现；
   * - 间隔若干张后强制安排复习（从练过的卡里随机挑，不连续重复上一张）；
   * - 其余情况下按概率复习/新卡；新卡优先当前目标句的音节；
   * - 所有卡都练过时只出复习卡。
   *
   * opts: { deck, target, cardById, practiced, lastId, completed, due, cardsSinceReview, rng }
   * 返回 { card, isReview, reason }
   */
  function pickNextCard(opts) {
    const deck = opts.deck || [];
    const byId = opts.cardById || {};
    const practiced = toSet(opts.practiced);
    const lastId = opts.lastId || null;
    const completed = Math.max(0, num(opts.completed, 0));
    const gap = Math.max(0, num(opts.cardsSinceReview, 0));
    const due = !!opts.due;
    const rng = opts.rng || Math.random;
    const target = opts.target;
    const targetIds = target && target.finals ? target.finals : [];

    const targetNew = targetIds
      .filter((id) => !practiced.has(id))
      .map((id) => byId[id])
      .filter(Boolean);
    const newCards = deck.filter((c) => !practiced.has(c.id));
    const reviewCards = deck.filter((c) => practiced.has(c.id) && c.id !== lastId);
    const allReview = deck.filter((c) => practiced.has(c.id));

    if (due && targetNew.length) {
      return { card: randomPick(targetNew, rng), isReview: false, reason: 'target' };
    }
    if (completed >= 2 && gap >= REVIEW_GAP && reviewCards.length) {
      return { card: randomPick(reviewCards, rng), isReview: true, reason: 'review' };
    }
    if (completed >= 2 && reviewCards.length && rng() < REVIEW_RATE) {
      return { card: randomPick(reviewCards, rng), isReview: true, reason: 'review' };
    }
    if (targetNew.length && rng() < TARGET_BIAS) {
      return { card: randomPick(targetNew, rng), isReview: false, reason: 'target' };
    }
    if (newCards.length) {
      return { card: randomPick(newCards, rng), isReview: false, reason: 'new' };
    }
    if (reviewCards.length) {
      return { card: randomPick(reviewCards, rng), isReview: true, reason: 'review' };
    }
    if (allReview.length) {
      return { card: randomPick(allReview, rng), isReview: true, reason: 'review' };
    }
    return null;
  }

  /* ======================================================================
     记忆卡存档
     ====================================================================== */
  function emptyArchive() {
    return {
      version: ARCHIVE_VERSION,
      cards: {},
      sentences: {},
      totals: {
        sessions: 0,
        cards: 0,
        reviews: 0,
        newCards: 0,
        firstTry: 0,
        errors: 0,
        attempts: 0,
        totalMs: 0,
        sentences: 0,
        sentenceUnits: 0,
        sentenceFirstTry: 0,
        sentenceErrors: 0,
        sentenceAttempts: 0,
        sentenceTotalMs: 0
      },
      updatedAt: 0
    };
  }

  function normalizeCardRecord(raw, id) {
    if (!isObject(raw)) return null;
    const final = String(raw.final || raw.id || id || '').trim();
    if (!final) return null;
    const key = String(raw.key || '').trim().toLowerCase();
    if (!/^[a-z]$/.test(key)) return null;
    const done = clampInt(raw.done, 0, 1000000);
    const firstTry = clampInt(raw.firstTry, 0, done);
    const errors = clampInt(raw.errors, 0, 100000000);
    const attempts = Math.max(errors + done, clampInt(raw.attempts, 0, 100000000));
    const totalMs = Math.max(0, num(raw.totalMs, 0));
    const lastMs = Math.max(0, num(raw.lastMs, 0));
    const bestMs = raw.bestMs == null ? null : Math.max(0, num(raw.bestMs, 0));
    const lastAt = Math.max(0, num(raw.lastAt, 0));
    return {
      id: final,
      final,
      key,
      keyLabel: key.toUpperCase(),
      done,
      firstTry,
      errors,
      attempts,
      totalMs,
      bestMs,
      lastMs,
      lastAt,
      lastHidden: raw.lastHidden === 'key' || raw.lastHidden === 'final' ? raw.lastHidden : '',
      lastAccuracy: Math.max(0, Math.min(100, num(raw.lastAccuracy, done ? (firstTry / done) * 100 : 0)))
    };
  }

  function normalizeSentenceRecord(raw, id) {
    if (!isObject(raw)) return null;
    const sid = String(raw.id || id || '').trim();
    if (!sid) return null;
    const done = clampInt(raw.done, 0, 1000000);
    const units = clampInt(raw.units, 0, 1000000);
    const firstTryUnits = clampInt(raw.firstTryUnits, 0, units);
    const errors = clampInt(raw.errors, 0, 100000000);
    const attempts = Math.max(errors + units, clampInt(raw.attempts, 0, 100000000));
    const totalMs = Math.max(0, num(raw.totalMs, 0));
    const lastMs = Math.max(0, num(raw.lastMs, 0));
    const bestMs = raw.bestMs == null ? null : Math.max(0, num(raw.bestMs, 0));
    return {
      id: sid,
      text: String(raw.text || ''),
      done,
      units,
      firstTryUnits,
      errors,
      attempts,
      totalMs,
      bestMs,
      lastMs,
      lastAt: Math.max(0, num(raw.lastAt, 0)),
      lastAccuracy: Math.max(0, Math.min(100, num(raw.lastAccuracy, units ? (firstTryUnits / units) * 100 : 0)))
    };
  }

  function normalizeArchive(raw) {
    const out = emptyArchive();
    // v1 的“音节卡”存档与 v2 的“键位↔韵母”不兼容，直接丢弃旧存档。
    if (!isObject(raw) || Number(raw.version) !== ARCHIVE_VERSION) return out;
    if (isObject(raw.cards)) {
      Object.keys(raw.cards).forEach((id) => {
        const c = normalizeCardRecord(raw.cards[id], id);
        if (c) out.cards[c.id] = c;
      });
    }
    if (isObject(raw.sentences)) {
      Object.keys(raw.sentences).forEach((id) => {
        const s = normalizeSentenceRecord(raw.sentences[id], id);
        if (s) out.sentences[s.id] = s;
      });
    }
    const rt = isObject(raw.totals) ? raw.totals : {};
    const cards = Object.keys(out.cards).map((id) => out.cards[id]);
    const sentences = Object.keys(out.sentences).map((id) => out.sentences[id]);
    const sums = {
      cards: cards.reduce((a, c) => a + c.done, 0),
      firstTry: cards.reduce((a, c) => a + c.firstTry, 0),
      errors: cards.reduce((a, c) => a + c.errors, 0),
      attempts: cards.reduce((a, c) => a + c.attempts, 0),
      totalMs: cards.reduce((a, c) => a + c.totalMs, 0),
      sentences: sentences.reduce((a, s) => a + s.done, 0),
      sentenceUnits: sentences.reduce((a, s) => a + s.units, 0),
      sentenceFirstTry: sentences.reduce((a, s) => a + s.firstTryUnits, 0),
      sentenceErrors: sentences.reduce((a, s) => a + s.errors, 0),
      sentenceAttempts: sentences.reduce((a, s) => a + s.attempts, 0),
      sentenceTotalMs: sentences.reduce((a, s) => a + s.totalMs, 0)
    };
    out.totals = {
      sessions: clampInt(rt.sessions, 0, 1000000),
      cards: Math.max(sums.cards, clampInt(rt.cards, 0, 100000000)),
      reviews: Math.max(clampInt(rt.reviews, 0, 100000000), Math.max(0, clampInt(rt.cards, 0, 100000000) - clampInt(rt.newCards, 0, 100000000))),
      newCards: clampInt(rt.newCards, 0, 100000000),
      firstTry: Math.max(sums.firstTry, clampInt(rt.firstTry, 0, 100000000)),
      errors: Math.max(sums.errors, clampInt(rt.errors, 0, 100000000)),
      attempts: Math.max(sums.attempts, clampInt(rt.attempts, 0, 100000000)),
      totalMs: Math.max(sums.totalMs, Math.max(0, num(rt.totalMs, 0))),
      sentences: Math.max(sums.sentences, clampInt(rt.sentences, 0, 100000000)),
      sentenceUnits: Math.max(sums.sentenceUnits, clampInt(rt.sentenceUnits, 0, 100000000)),
      sentenceFirstTry: Math.max(sums.sentenceFirstTry, clampInt(rt.sentenceFirstTry, 0, 100000000)),
      sentenceErrors: Math.max(sums.sentenceErrors, clampInt(rt.sentenceErrors, 0, 100000000)),
      sentenceAttempts: Math.max(sums.sentenceAttempts, clampInt(rt.sentenceAttempts, 0, 100000000)),
      sentenceTotalMs: Math.max(sums.sentenceTotalMs, Math.max(0, num(rt.sentenceTotalMs, 0)))
    };
    out.updatedAt = Math.max(0, num(raw.updatedAt, 0));
    return out;
  }

  function recordCard(archive, record, now) {
    const out = normalizeArchive(archive);
    const ts = now == null ? Date.now() : num(now, Date.now());
    const id = String(record && record.id || '').trim();
    if (!id) return out;
    const old = out.cards[id] || normalizeCardRecord({
      id,
      final: record.final || id,
      key: record.key || '',
      done: 0,
      firstTry: 0,
      errors: 0,
      attempts: 0,
      totalMs: 0,
      bestMs: null,
      lastMs: 0,
      lastAt: 0,
      lastHidden: '',
      lastAccuracy: 0
    }, id);
    const done = old.done + 1;
    const firstTry = old.firstTry + (record.firstTry ? 1 : 0);
    const errors = old.errors + Math.max(0, clampInt(record.errors, 0, 1000000));
    const attempts = old.attempts + Math.max(1, clampInt(record.attempts, 1, 1000000));
    const totalMs = old.totalMs + Math.max(0, num(record.elapsedMs, 0));
    const elapsed = Math.max(0, num(record.elapsedMs, 0));
    out.cards[id] = {
      id,
      final: String(record.final || old.final || id),
      key: String(record.key || old.key || '').toLowerCase(),
      keyLabel: String(record.key || old.key || '').toUpperCase(),
      done,
      firstTry,
      errors,
      attempts,
      totalMs,
      bestMs: old.bestMs == null ? elapsed : Math.min(old.bestMs, elapsed),
      lastMs: elapsed,
      lastAt: ts,
      lastHidden: record.hiddenRole === 'key' || record.hiddenRole === 'final' ? record.hiddenRole : old.lastHidden,
      lastAccuracy: record.firstTry ? 100 : 0
    };
    out.totals.cards += 1;
    out.totals.firstTry += record.firstTry ? 1 : 0;
    out.totals.errors += Math.max(0, clampInt(record.errors, 0, 1000000));
    out.totals.attempts += Math.max(1, clampInt(record.attempts, 1, 1000000));
    out.totals.totalMs += elapsed;
    if (record.isReview) out.totals.reviews += 1;
    else out.totals.newCards += 1;
    out.updatedAt = ts;
    return out;
  }

  function recordSentence(archive, record, now) {
    const out = normalizeArchive(archive);
    const ts = now == null ? Date.now() : num(now, Date.now());
    const id = String(record && record.id || '').trim();
    if (!id) return out;
    const units = Math.max(1, clampInt(record.units, 1, 100000));
    const firstTryUnits = Math.max(0, Math.min(units, clampInt(record.firstTryUnits, 0, units)));
    const old = out.sentences[id] || {
      id,
      text: '',
      done: 0,
      units: 0,
      firstTryUnits: 0,
      errors: 0,
      attempts: 0,
      totalMs: 0,
      bestMs: null,
      lastMs: 0,
      lastAt: 0,
      lastAccuracy: 0
    };
    const done = old.done + 1;
    const totalUnits = old.units + units;
    const totalFirstTry = old.firstTryUnits + firstTryUnits;
    const errors = old.errors + Math.max(0, clampInt(record.errors, 0, 1000000));
    const attempts = old.attempts + Math.max(units, clampInt(record.attempts, units, 1000000));
    const elapsed = Math.max(0, num(record.elapsedMs, 0));
    const totalMs = old.totalMs + elapsed;
    out.sentences[id] = {
      id,
      text: String(record.text || old.text || ''),
      done,
      units: totalUnits,
      firstTryUnits: totalFirstTry,
      errors,
      attempts,
      totalMs,
      bestMs: old.bestMs == null ? elapsed : Math.min(old.bestMs, elapsed),
      lastMs: elapsed,
      lastAt: ts,
      lastAccuracy: totalUnits ? (totalFirstTry / totalUnits) * 100 : 0
    };
    out.totals.sentences += 1;
    out.totals.sentenceUnits += units;
    out.totals.sentenceFirstTry += firstTryUnits;
    out.totals.sentenceErrors += Math.max(0, clampInt(record.errors, 0, 1000000));
    out.totals.sentenceAttempts += Math.max(units, clampInt(record.attempts, units, 1000000));
    out.totals.sentenceTotalMs += elapsed;
    out.updatedAt = ts;
    return out;
  }

  function noteSession(archive, now) {
    const out = normalizeArchive(archive);
    out.totals.sessions += 1;
    out.updatedAt = now == null ? Date.now() : num(now, Date.now());
    return out;
  }

  function archiveSummary(archive, deckSize) {
    const a = normalizeArchive(archive);
    const cards = Object.keys(a.cards).map((id) => a.cards[id]).sort((x, y) => y.lastAt - x.lastAt);
    const sentences = Object.keys(a.sentences).map((id) => a.sentences[id]).sort((x, y) => y.lastAt - x.lastAt);
    const done = cards.reduce((sum, c) => sum + c.done, 0);
    const firstTry = cards.reduce((sum, c) => sum + c.firstTry, 0);
    const totalMs = cards.reduce((sum, c) => sum + c.totalMs, 0);
    const sentenceUnitsDone = sentences.reduce((sum, s) => sum + s.units, 0);
    const sentenceFirstTry = sentences.reduce((sum, s) => sum + s.firstTryUnits, 0);
    return {
      deckSize: Math.max(0, num(deckSize, 0)),
      cardsPracticed: cards.length,
      cardsDone: done,
      cardFirstTry: firstTry,
      cardAccuracy: done ? (firstTry / done) * 100 : 0,
      averageMs: done ? totalMs / done : 0,
      cards,
      sentenceCount: sentences.length,
      sentenceDone: sentences.reduce((sum, s) => sum + s.done, 0),
      sentenceUnitsDone,
      sentenceFirstTry,
      sentenceAccuracy: sentenceUnitsDone ? (sentenceFirstTry / sentenceUnitsDone) * 100 : 0,
      sentences,
      totals: a.totals,
      updatedAt: a.updatedAt,
      hasData: cards.length > 0 || sentences.length > 0
    };
  }

  window.XHMemory = {
    PREVIEW_MS,
    SENTENCE_EVERY,
    REVIEW_GAP,
    REVIEW_RATE,
    TARGET_BIAS,
    SENTENCE_BANK,
    buildData,
    sentenceReady,
    chooseTargetSentence,
    pickHiddenRole,
    cardQuestion,
    spellingForms,
    matchSpelling,
    pickNextCard,
    emptyArchive,
    normalizeArchive,
    recordCard,
    recordSentence,
    noteSession,
    archiveSummary
  };
})();
