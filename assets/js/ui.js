/* 鹤键 · 小鹤双拼练习 — 视图渲染（无依赖） */
(function () {
  'use strict';

  const S = window.XHScheme;
  const ST = window.XHStore;
  const esc = S.escapeHtml;

  /* ---------- 小型工具 ---------- */
  function qs(id) {
    return document.getElementById(id);
  }

  function speedText(value) {
    const v = Math.max(0, Number(value) || 0);
    if (v >= 100) return String(Math.round(v));
    const s = (Math.round(v * 10) / 10).toFixed(1);
    return s.endsWith('.0') ? s.slice(0, -2) : s;
  }

  function accuracyText(value, digits) {
    const d = digits == null ? 1 : digits;
    const v = Math.max(0, Math.min(100, Number(value) || 0));
    const s = v.toFixed(d);
    return (d > 0 ? s.replace(/\.0$/, '') : s) + '%';
  }

  function durationMetric(seconds) {
    const sec = Math.max(0, Number(seconds) || 0);
    if (sec < 60) return { value: String(Math.max(1, Math.round(sec))), unit: '秒' };
    if (sec < 3600) {
      const m = Math.round((sec / 60) * 10) / 10;
      return { value: String(m).replace(/\.0$/, ''), unit: '分钟' };
    }
    const h = Math.round((sec / 3600) * 10) / 10;
    return { value: String(h).replace(/\.0$/, ''), unit: '小时' };
  }

  function countHanzi(text) {
    const m = String(text || '').match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
    return m ? m.length : 0;
  }

  function weekdayName(date) {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return names[date.getDay()];
  }

  function todayStamp() {
    const d = new Date();
    return '<div class="today-stamp"><span class="today-stamp__dot"></span>' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · ' + weekdayName(d) + '</div>';
  }

  function tagClass(category) {
    if (category === '原创' || category === '古文' || category === '美文' || category === '导入') return 'tag--' + category;
    return 'tag--导入';
  }

  function modeIcon(mode) {
    if (mode === 'final') return 'target';
    if (mode === 'initial') return 'bolt';
    if (mode === 'char') return 'file-text';
    if (mode === 'memory') return 'spark';
    return 'book';
  }

  function fingerFor(key) {
    const id = S.FINGER_OF_KEY[key];
    return S.FINGER_META[id] || null;
  }

  function fingerHintHtml(key) {
    const meta = fingerFor(key);
    if (!meta) return '';
    return '<span class="finger-hint"><span class="finger-dot" style="--dot:' + meta.color + '"></span>' + esc(meta.name) + '</span>';
  }

  function zeroTone(example) {
    if (!example) return '';
    return example.tone || example.pinyin || '';
  }

  function mapInitialsForKeyboard(key) {
    return (S.INITIALS_BY_KEY[key] || []).filter((initial) => S.INITIAL_TO_KEY[initial] !== initial);
  }

  function keyboardLabels(mode) {
    if (mode === 'initial') return 'initial';
    if (mode === 'final') return 'final';
    return 'combined';
  }

  function keyAria(key, labelsMode) {
    const finals = S.FINALS_BY_KEY[key] || [];
    const initials = S.INITIALS_BY_KEY[key] || [];
    const parts = [];
    if (labelsMode !== 'final' && initials.length) parts.push('声母 ' + initials.join(' / '));
    if (labelsMode !== 'initial' && finals.length) parts.push('韵母 ' + finals.join(' / '));
    return '键 ' + key.toUpperCase() + (parts.length ? '，' + parts.join('，') : '');
  }

  /* ---------- 键盘 ---------- */
  function renderKeyboard(options) {
    const opts = options || {};
    const labelsMode = opts.labelsMode || 'final';
    const modeClass = opts.modeClass || '';
    const showLabels = opts.showLabels !== false;
    const classes = ['keyboard'];
    if (modeClass === 'initial') classes.push('keyboard--initial');
    if (modeClass === 'report') classes.push('keyboard--report');
    if (opts.fingers) classes.push('keyboard--fingers');
    if (!showLabels) classes.push('keyboard--nolabels');

    const rows = S.KEY_ROWS.map((row, rowIndex) => {
      const keys = row.map((key) => {
        const finals = S.FINALS_BY_KEY[key] || [];
        const initials = S.INITIALS_BY_KEY[key] || [];
        const badge = showLabels && labelsMode === 'combined' ? mapInitialsForKeyboard(key).join('/') : '';
        let mapHtml = '';
        if (showLabels) {
          if (labelsMode === 'initial') {
            mapHtml = initials.length ? initials.map((v) => '<span>' + esc(v) + '</span>').join('') : '';
          } else {
            mapHtml = finals.map((v) => '<span>' + esc(v) + '</span>').join('');
          }
        }
        const keyClasses = ['key'];
        if (opts.selectedKey === key) keyClasses.push('is-selected');
        if (opts.previewKey === key) keyClasses.push('is-preview');
        if (opts.flashKey === key) keyClasses.push(opts.flashType === 'wrong' ? 'is-wrong' : 'is-correct');
        if (opts.targetKey === key) keyClasses.push('is-target');
        if (opts.heatClass) {
          const hc = opts.heatClass(key);
          if (hc) keyClasses.push(hc);
        }
        const meta = fingerFor(key);
        const style = meta ? ' style="--finger-color:' + meta.color + '"' : '';
        const inner = '<span class="key__letter">' + key.toUpperCase() + '</span>' +
          (badge ? '<span class="key__badge">' + esc(badge) + '</span>' : '') +
          '<span class="key__mapping">' + mapHtml + '</span>';
        const aria = showLabels ? keyAria(key, labelsMode) : ('键 ' + key.toUpperCase());
        const extra = opts.heatTitle ? ' title="' + esc(opts.heatTitle(key)) + '"' : '';
        if (opts.interactive === false) {
          return '<div class="' + keyClasses.join(' ') + '" role="img" aria-label="' + esc(aria) + '"' + style + extra + '>' + inner + '</div>';
        }
        return '<button type="button" class="' + keyClasses.join(' ') + '" data-key="' + key + '" aria-label="' + esc(aria) + '"' + style + extra + '>' + inner + '</button>';
      }).join('');
      return '<div class="keyboard__row keyboard__row--' + (rowIndex + 1) + '">' + keys + '</div>';
    }).join('');

    return '<div class="keyboard-scroll"><div class="' + classes.join(' ') + '">' + rows + '</div></div>';
  }

  function previewDetailHtml(key, mode) {
    if (!key) return '<span>按下键盘字母，查看它对应的键位</span>';
    const parts = [];
    const initials = S.INITIALS_BY_KEY[key] || [];
    const finals = S.FINALS_BY_KEY[key] || [];
    if (mode === 'initial') {
      initials.forEach((initial) => {
        const ex = S.getInitialExample(initial);
        parts.push('声母 ' + esc(initial) + (ex ? ' · 例：' + esc(ex.char) + ' ' + esc(ex.pinyin) : ''));
      });
    } else if (mode === 'final') {
      finals.forEach((final) => {
        const ex = S.getFinalExample(final);
        parts.push(esc(final) + (ex ? ' · 例：' + esc(ex.char) + ' ' + esc(ex.pinyin) : ''));
      });
    } else {
      initials.forEach((initial) => {
        const ex = S.getInitialExample(initial);
        parts.push('声母 ' + esc(initial) + (ex ? ' · ' + esc(ex.char) + ' ' + esc(ex.pinyin) : ''));
      });
      finals.forEach((final) => {
        const ex = S.getFinalExample(final);
        parts.push('韵母 ' + esc(final) + (ex ? ' · ' + esc(ex.char) + ' ' + esc(ex.pinyin) : ''));
      });
    }
    return '<kbd>' + key.toUpperCase() + '</kbd><strong>→</strong><span>' + parts.join(' <span class="preview-sep">/</span> ') + '</span>';
  }

  function keyboardLegendHtml(mode, active) {
    let hint = '';
    if (mode === 'initial') {
      hint = 'zh → V · ch → I · sh → U；其余声母按本键';
    } else if (mode === 'final') {
      hint = '键帽上的小字是该键代表的韵母';
    } else if (mode === 'memory') {
      hint = '记忆卡：新卡预览和句子显示键帽小字；作答与重看时隐藏，凭记忆作答';
    } else {
      hint = '键帽小字是韵母；右上角 zh / ch / sh 是特殊声母';
    }
    return '<div class="keyboard-legend"><span class="keyboard-legend__hint">' + esc(hint) + '</span><span class="keyboard-legend__desktop">' +
      (active ? '点击键帽或敲物理键盘均可输入' : '按任意字母试键') + '</span><span class="keyboard-legend__mobile">左右滑动查看完整键盘</span></div>';
  }

  /* ---------- 侧边栏 ---------- */
  function renderSidebar(state) {
    const locked = !!state.session;
    const navItems = [
      { view: 'practice', icon: 'target', label: '练习台', sub: '韵母 · 声母 · 记忆卡' },
      { view: 'articles', icon: 'book', label: '文章库', sub: '导入 TXT 跟打' },
      { view: 'keymap', icon: 'keyboard', label: '键位图', sub: '口诀与全表' },
      { view: 'report', icon: 'chart', label: '训练报告', sub: '弱键与历史' }
    ];
    const nav = navItems.map((item) => {
      const active = state.view === item.view;
      return '<button type="button" class="nav__item' + (active ? ' is-active' : '') + (locked ? ' is-disabled' : '') + '" data-action="nav" data-view="' + item.view + '"' + (active ? ' aria-current="page"' : '') + (locked ? ' aria-disabled="true"' : '') + '>' +
        S.icon(item.icon, { size: 19 }) +
        '<span>' + item.label + '</span><small>' + item.sub + '</small></button>';
    }).join('');

    const themeIcon = state.settings.theme === 'dark' ? 'sun' : 'moon';
    const themeTitle = state.settings.theme === 'dark' ? '切换到浅色（宣纸）' : '切换到深色（墨夜）';
    const soundTitle = state.settings.sound ? '关闭音效' : '打开音效';
    const storageText = state.storageOK === false ? '本地存储不可用 · 仅本次有效' : '本地保存 · 离线可用';

    return '<aside class="sidebar">' +
      '<button type="button" class="brand" data-action="nav" data-view="practice" aria-label="鹤键，回到练习台">' +
        '<span class="seal seal--brand">鹤</span>' +
        '<span class="brand__text"><strong>鹤键</strong><small>XIAOHE SHUANGPIN</small></span>' +
      '</button>' +
      '<nav class="nav" aria-label="主导航">' + nav + '</nav>' +
      '<div class="sidebar__note"><div class="sidebar__note__label">练习札记</div><p>先求准，再求快。<br>每天十分钟，让手指记住键位。</p></div>' +
      '<div class="sidebar__footer">' +
        '<div class="sidebar__tools">' +
          '<button type="button" class="icon-btn" data-action="toggle-theme" title="' + themeTitle + '" aria-label="' + themeTitle + '">' + S.icon(themeIcon, { size: 17 }) + '</button>' +
          '<button type="button" class="icon-btn" data-action="toggle-sound" title="' + soundTitle + '" aria-label="' + soundTitle + '">' + S.icon(state.settings.sound ? 'volume' : 'volume-off', { size: 17 }) + '</button>' +
          '<button type="button" class="icon-btn" data-action="open-settings" title="设置" aria-label="打开设置"' + (locked ? ' aria-disabled="true"' : '') + '>' + S.icon('settings', { size: 17 }) + '</button>' +
        '</div>' +
        '<div class="sidebar__meta">' + esc(storageText) + '</div>' +
      '</div>' +
    '</aside>';
  }

  /* ---------- 练习台（待机） ---------- */
  function finalScopeLabel(state) {
    const p = state.practice;
    if (p.focusKeys && p.focusKeys.length) {
      return '弱键专练 · ' + p.focusKeys.map((k) => k.toUpperCase()).join(' / ');
    }
    const groups = S.FINAL_GROUPS.filter((g) => p.finalGroups.includes(g.id));
    if (groups.length === S.FINAL_GROUPS.length) return '全部 34 个韵母';
    return groups.map((g) => g.label).join(' + ');
  }

  function initialScopeLabel(state) {
    const p = state.practice;
    if (p.focusKeys && p.focusKeys.length) {
      return '弱键专练 · ' + p.focusKeys.map((k) => k.toUpperCase()).join(' / ');
    }
    const groups = S.INITIAL_GROUPS.filter((g) => p.initialGroups.includes(g.id));
    if (groups.length === S.INITIAL_GROUPS.length) return '全部 23 个声母';
    return groups.map((g) => g.label).join(' + ');
  }

  function practiceScopeLabel(state, mode) {
    if (mode === 'char') return '常用字库 · ' + Math.max(1, S.getSingleChars().length || 500) + ' 字';
    if (mode === 'memory') {
      const summary = window.XHMemory ? window.XHMemory.archiveSummary(state.memoryArchive, state.memoryDeckSize) : null;
      const learned = summary ? summary.cardsPracticed : 0;
      const total = state.memoryDeckSize || 0;
      return '已练 ' + learned + ' / ' + total + ' 张键位卡 · 34 韵母';
    }
    return mode === 'initial' ? initialScopeLabel(state) : finalScopeLabel(state);
  }

  function renderPracticeHero(state) {
    return '<header class="page-head">' +
      '<div class="page-head__main">' +
        '<div class="eyebrow"><span class="eyebrow__line"></span>小鹤双拼 · 每日一练</div>' +
        '<h1 class="hero-title">把双拼，练成<span class="hero-title__accent">肌肉记忆</span>。</h1>' +
        '<p class="hero-sub">从韵母、声母、单字到记忆卡，一次只专注一个按键。新卡先看 3 秒，复习卡直接作答；答错先看正确答案 3 秒，再重打这张卡，错题按权重再出。第一次敲键自动开始计时，所有记录只保存在本机。</p>' +
      '</div>' +
      '<div class="page-head__aside">' + todayStamp() +
        '<button type="button" class="text-link" data-action="nav" data-view="keymap">查看完整键位图 ' + S.icon('arrow-right', { size: 14 }) + '</button>' +
      '</div>' +
    '</header>';
  }

  function renderModeTabs(state) {
    const modes = ['final', 'initial', 'char', 'memory'];
    return '<div class="mode-tabs" role="tablist" aria-label="练习模式">' + modes.map((m) => {
      const active = state.practice.mode === m;
      const count = m === 'final' ? '34' : m === 'initial' ? '23' : m === 'char' ? '两键' : '26卡';
      return '<button type="button" role="tab" class="mode-tab' + (active ? ' is-active' : '') + '" aria-selected="' + (active ? 'true' : 'false') + '" data-action="set-mode" data-mode="' + m + '">' + S.MODE_META[m].tab + '<small>' + count + '</small></button>';
    }).join('') + '</div>';
  }

  function renderGroupChips(state, mode) {
    if (mode === 'char') return '';
    if (state.practice.focusKeys && state.practice.focusKeys.length) {
      const role = state.practice.focusRole === 'initial' ? '声母' : '韵母';
      return '<div class="setup-section"><div class="setup-label"><span>出题范围</span><button type="button" class="text-btn" data-action="clear-focus">退出弱键专练</button></div>' +
        '<div class="focus-banner"><span><strong>弱键专练</strong>：只出这些' + role + '所在的键 ' +
        '<span class="focus-banner__keys">' + state.practice.focusKeys.map((k) => '<kbd>' + esc(k.toUpperCase()) + '</kbd>').join('') + '</span></span></div></div>';
    }
    const isFinal = mode === 'final';
    const groups = isFinal ? S.FINAL_GROUPS : S.INITIAL_GROUPS;
    const selected = isFinal ? state.practice.finalGroups : state.practice.initialGroups;
    const allSelected = groups.every((g) => selected.includes(g.id));
    return '<div class="setup-section">' +
      '<div class="setup-label"><span>出题范围</span>' + (allSelected ? '<small>全选</small>' : '<button type="button" class="text-btn" data-action="select-all-groups">全选</button>') + '</div>' +
      '<div class="chips">' + groups.map((g) => {
        const active = selected.includes(g.id);
        const count = isFinal ? g.finals.length : g.initials.length;
        return '<button type="button" class="chip' + (active ? ' is-active' : '') + '" data-action="toggle-group" data-group="' + g.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + g.label + '<small>' + count + '</small></button>';
      }).join('') + '</div></div>';
  }

  function renderTimeControls(state) {
    const p = state.practice;
    const modeMeta = S.MODE_META[p.mode];
    const isTimed = p.timeMode === 'timed';
    const countOptions = [20, 50, 100];
    const timeOptions = [30, 60, 120, 180];
    const options = isTimed ? timeOptions : countOptions;
    const value = isTimed ? p.timedSec : p.countTarget;
    return '<div class="setup-row">' +
      '<div class="setup-section">' +
        '<div class="setup-label"><span>练习节奏</span></div>' +
        '<div class="segmented" role="group" aria-label="练习节奏">' +
          '<button type="button" class="' + (isTimed ? 'is-active' : '') + '" data-action="set-time-mode" data-value="timed">计时</button>' +
          '<button type="button" class="' + (!isTimed ? 'is-active' : '') + '" data-action="set-time-mode" data-value="count">定数</button>' +
        '</div>' +
      '</div>' +
      '<div class="setup-section">' +
        '<div class="setup-label"><span>' + (isTimed ? '时长' : '题量') + '</span><small>' + (isTimed ? '到点自动结算' : '做完自动结算') + '</small></div>' +
        '<div class="segmented" role="group" aria-label="' + (isTimed ? '时长' : '题量') + '">' +
          options.map((opt) => '<button type="button" class="' + (opt === value ? 'is-active' : '') + '" data-action="set-train-value" data-kind="' + (isTimed ? 'timed' : 'count') + '" data-value="' + opt + '">' + opt + (isTimed ? ' 秒' : ' ' + modeMeta.countLabel) + '</button>').join('') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderMemoryBrief(state) {
    const summary = window.XHMemory
      ? window.XHMemory.archiveSummary(state.memoryArchive, state.memoryDeckSize)
      : { cardsPracticed: 0, cardsDone: 0, latestAt: 0, hasData: false };
    return '<div class="setup-section">' +
      '<div class="setup-label"><span>记忆规则</span><small>新卡 3 秒 · 复习直答 · 答错看 3 秒再重打 · 错题加权</small></div>' +
      '<div class="memory-brief">' +
        '<div class="memory-brief__step"><span class="memory-brief__num">1</span><div><strong>新卡看 3 秒，复习直接打</strong><small>键位和全部韵母同显（例：K ↔ ing / uai）；复习卡不再 3 秒预看，直接出题。作答时键帽小字和答案提示都会隐藏</small></div></div>' +
        '<div class="memory-brief__step"><span class="memory-brief__num">2</span><div><strong>藏一半，打另一半</strong><small>藏键位就按对应的键；藏韵母就在输入框里打出该键的全部韵母。双韵母自动识别：打完整第一个会自动锁定，不用打 /</small></div></div>' +
        '<div class="memory-brief__step"><span class="memory-brief__num">3</span><div><strong>答错先看 3 秒，再重打这张</strong><small>答错立即记入错题本并显示正确答案 3 秒，随后回到同一张卡重打；答对才进下一张。错得越多权重越高，最近 3 张不重复</small></div></div>' +
        '<div class="memory-brief__step"><span class="memory-brief__num">4</span><div><strong>连成句</strong><small>每练 ' + (window.XHMemory ? window.XHMemory.SENTENCE_EVERY : 6) + ' 张，用练过的韵母弹出一句；' + (window.XHMemory ? window.XHMemory.SENTENCE_BANK.length : 0) + ' 句轮换，最近 4 句不重复</small></div></div>' +
      '</div>' +
      '<div class="memory-deck-line">' +
        '<span>已练 <strong>' + summary.cardsPracticed + '</strong> / ' + (state.memoryDeckSize || 0) + ' 张键位卡 · 34 韵母</span>' +
        '<span>累计 <strong>' + summary.cardsDone + '</strong> 次</span>' +
        '<span>错题本 <strong>' + (summary.wrongBookCount || 0) + '</strong> 张 · ' + (summary.wrongBookTotal || 0) + ' 次</span>' +
        (summary.hasData ? '<button type="button" class="text-btn" data-action="nav" data-view="report">查看记忆卡存档 ' + S.icon('arrow-right', { size: 12 }) + '</button>' : '<span>开始后自动保存每张卡的用时与正确率</span>') +
      '</div>' +
    '</div>';
  }

  function renderSetupCard(state) {
    const p = state.practice;
    const meta = S.MODE_META[p.mode];
    const scope = practiceScopeLabel(state, p.mode);
    const charCount = Math.max(1, S.getSingleChars().length || 500);
    return '<section class="card setup-card">' +
      '<div class="card-head">' +
        '<div><span class="section-kicker">' + esc(meta.eyebrow) + '</span><h2>' + esc(meta.label) + '</h2><p>' + esc(meta.description) + '</p></div>' +
        '<span class="scope-badge">' + S.icon('target', { size: 13 }) + esc(scope) + '</span>' +
      '</div>' +
      (p.mode === 'char'
        ? '<div class="setup-section"><div class="setup-label"><span>出题范围</span><small>内置常用字 · 随机抽取</small></div><div class="chips"><span class="chip is-active" style="cursor:default">常用字<small>' + charCount + '</small></span><span class="chip" style="cursor:default">全码两键</span></div></div>'
        : p.mode === 'memory'
          ? renderMemoryBrief(state)
          : renderGroupChips(state, p.mode)) +
      renderTimeControls(state) +
      '<div class="setup-footer">' +
        '<div class="hint-toggle"><button type="button" class="switch' + (state.settings.hints ? ' is-on' : '') + '" role="switch" aria-checked="' + (state.settings.hints ? 'true' : 'false') + '" aria-label="键位提示" data-action="toggle-setting" data-setting="hints"></button><span><strong>键位提示</strong><small>' + (state.settings.hints ? '显示键位图与编码提示；关掉可练盲打' : '已隐藏键位与编码，凭记忆作答') + '</small></span></div>' +
        '<div class="start-wrap">' +
          '<div class="start-hint">' + (p.mode === 'memory' ? '新卡先记 3 秒 · 复习直接作答 · 答错看 3 秒再重打<br><kbd>Enter</kbd> 开始 · <kbd>Space</kbd> 结束本组' : '敲下第一个键开始计时<br><kbd>Enter</kbd> 也可以开始') + '</div>' +
          '<button type="button" class="btn btn--primary btn--large" data-action="start-session">' + (p.mode === 'memory' ? '开始记忆' : '开始练习') + S.icon('arrow-right', { size: 17 }) + '</button>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function renderDailyCard(state) {
    const history = state.history;
    if (!history.length) {
      const isMemory = state.practice.mode === 'memory';
      const guide = isMemory
        ? '<div class="daily-guide">' +
            '<div class="daily-guide__item"><span class="daily-guide__num">1</span><div><strong>新卡 3 秒，复习直答</strong><span>新卡先看清键位和全部韵母（例：K ↔ ing / uai）；复习卡不再预看；作答时键帽提示隐藏。</span></div></div>' +
            '<div class="daily-guide__item"><span class="daily-guide__num">2</span><div><strong>藏一半，打另一半</strong><span>藏键位就按下对应的键；藏韵母就输入该键的全部韵母，打完整第一个自动锁定，不用打 /。</span></div></div>' +
            '<div class="daily-guide__item"><span class="daily-guide__num">3</span><div><strong>答错看 3 秒，再重打这张</strong><span>答错先看正确答案 3 秒，然后回到同一张卡重打；答对才进下一张，错题按权重再出。</span></div></div>' +
          '</div>'
        : '<div class="daily-guide">' +
            '<div class="daily-guide__item"><span class="daily-guide__num">1</span><div><strong>看题</strong><span>屏幕给出一个韵母或声母。</span></div></div>' +
            '<div class="daily-guide__item"><span class="daily-guide__num">2</span><div><strong>找键</strong><span>在键盘上找到它对应的键位。</span></div></div>' +
            '<div class="daily-guide__item"><span class="daily-guide__num">3</span><div><strong>敲下</strong><span>第一下按键自动开始计时，错了会亮出正确键位。</span></div></div>' +
          '</div>';
      return '<aside class="card daily-card">' +
        '<div class="daily-card__top"><span class="daily-card__label"><span class="dot"></span>开始之前</span></div>' +
        guide +
        '<div class="daily-divider"></div>' +
        '<p class="daily-quote">先求准，再求快。<br>把每一次按键，都敲得清楚。<span class="daily-quote__source">鹤键 · 练习札记</span></p>' +
        '<div class="daily-card__meta">' + (isMemory ? '答错先看 3 秒再重打这张卡；答对才进下一张；按空格可主动结束本组。' : '按错时默认需要重按正确键；可在设置中改为自动跳过。') + '</div>' +
      '</aside>';
    }
    const today = ST.getTodayStats(history);
    const last = history[0];
    const lastMeta = S.MODE_META[last.mode] || S.MODE_META.final;
    const duration = today.totalSec > 0 ? durationMetric(today.totalSec) : { value: '0', unit: '分钟' };
    const quote = S.getMnemonic();
    return '<aside class="card daily-card">' +
      '<div class="daily-card__top"><span class="daily-card__label"><span class="dot"></span>今日练习</span><button type="button" class="text-btn daily-card__nav" data-action="nav" data-view="report">查看报告 ' + S.icon('arrow-right', { size: 12 }) + '</button></div>' +
      '<div class="daily-card__value">' + esc(duration.value) + '<small>' + esc(duration.unit) + '</small></div>' +
      '<div class="daily-card__meta">' + (today.sessions ? '今天练了 ' + today.sessions + ' 次 · 正确率 ' + accuracyText(today.accuracy, 0) : '今天还没开练，先来一组？') + '</div>' +
      '<div class="daily-divider"></div>' +
      '<div class="daily-last"><span>上次 · ' + esc(lastMeta.label) + (last.title ? '《' + esc(last.title) + '》' : '') + '</span><span class="daily-last__speed">' + speedText(last.speed) + ' ' + esc(last.speedUnit || lastMeta.speedUnit) + '</span></div>' +
      '<div class="daily-card__meta">' + esc(S.formatRelativeDate(last.ts)) + ' · 正确率 ' + accuracyText(last.accuracy, 0) + ' · 完成 ' + last.completed + ' ' + esc(lastMeta.unit) + '</div>' +
      '<div class="daily-divider"></div>' +
      '<p class="daily-quote">' + esc(quote.official.split('。')[0] + '。') + '<span class="daily-quote__source">小鹤双拼口诀</span></p>' +
      '<div class="daily-card__meta">关掉键位提示，就能开始检验记忆。</div>' +
    '</aside>';
  }

  function renderPracticeIdle(state) {
    const meta = S.MODE_META[state.practice.mode];
    const previewKey = state.ui.previewKey;
    const labelsMode = keyboardLabels(state.practice.mode);
    return '<div class="page practice-page">' +
      renderPracticeHero(state) +
      renderModeTabs(state) +
      '<div class="practice-grid">' + renderSetupCard(state) + renderDailyCard(state) + '</div>' +
      '<section class="keyboard-section">' +
        '<div class="keyboard-head">' +
          '<div class="keyboard-head__title"><h3>键位速查</h3><span>按任意字母试键 · 开始后按设置显示或隐藏</span></div>' +
          '<div class="keyboard-preview">' + previewDetailHtml(previewKey, state.practice.mode) + '</div>' +
        '</div>' +
        renderKeyboard({ labelsMode, modeClass: state.practice.mode, previewKey, showLabels: true, fingers: false }) +
        keyboardLegendHtml(state.practice.mode, false) +
      '</section>' +
    '</div>';
  }

  /* ---------- 会话 HUD ---------- */
  function sessionHud(session, elapsedSec) {
    const elapsed = Math.max(0, elapsedSec == null ? (session.elapsedSec || 0) : elapsedSec);
    const meta = S.MODE_META[session.mode];
    let time = '00:00';
    let timeLabel = '用时';
    let sub = '';
    let progress = 0;
    let progressJade = false;

    if (session.mode === 'article') {
      const total = session.article.totalUnits;
      const index = Math.min(session.article.currentIndex, total);
      time = S.formatClock(elapsed, { ceil: false });
      timeLabel = '用时';
      sub = session.started ? ('第 ' + Math.min(index + 1, total) + ' / ' + total + ' 字') : ('共 ' + total + ' 字 · 敲下第一键开始');
      progress = total > 0 ? (index / total) * 100 : 0;
      progressJade = true;
    } else if (session.timed) {
      const remaining = Math.max(0, session.limitSec - elapsed);
      time = S.formatClock(remaining, { ceil: true });
      timeLabel = session.started ? '剩余时间' : '限时';
      sub = session.started ? ('已答 ' + session.completed + ' ' + meta.unit) : '敲下第一个键开始';
      progress = session.started ? Math.min(100, (elapsed / session.limitSec) * 100) : 0;
    } else {
      time = S.formatClock(elapsed, { ceil: false });
      timeLabel = '用时';
      sub = session.started ? (session.completed + ' / ' + session.countTarget + ' ' + meta.unit) : ('共 ' + session.countTarget + ' ' + meta.unit + ' · 敲下第一键开始');
      progress = Math.min(100, (session.completed / session.countTarget) * 100);
    }

    if (session.mode === 'memory' && session.memory) {
      const sent = session.memory.sentence;
      if (!session.started) {
        const firstCard = session.memory.card;
        sub = (firstCard && firstCard.isReview) ? '复习直接作答 · 第一键开始计时' : '新卡先记 3 秒 · 第一键开始计时';
      } else if (sent) {
        sub = '句子 · 第 ' + Math.min(sent.index + 1, sent.totalUnits) + ' / ' + sent.totalUnits + ' 字 · 已答 ' + session.completed + ' 卡';
      } else if (session.memory.phase === 'feedback') {
        sub = '错题重看 · 3 秒后重打第 ' + (session.completed + 1) + ' 张';
      } else if (session.memory.isRetry) {
        sub = '已答 ' + session.completed + ' ' + meta.unit + ' · 重打第 ' + (session.completed + 1) + ' 张';
      } else {
        sub = '已答 ' + session.completed + ' ' + meta.unit + ' · 第 ' + (session.completed + 1) + ' 张';
      }
    }

    const denominator = Math.max(elapsed, 0.5);
    const speed = session.completed > 0 ? (session.completed / (denominator / 60)) : 0;
    const accuracy = session.completed > 0 ? (session.correctUnits / session.completed) * 100 : null;

    return {
      time,
      timeLabel,
      sub,
      progress,
      progressJade,
      speed,
      speedText: speedText(speed),
      accuracy,
      accuracyText: accuracy == null ? '—' : accuracyText(accuracy, 0)
    };
  }

  function renderHud(state, session) {
    const hud = sessionHud(session, session.elapsedSec || 0);
    const meta = S.MODE_META[session.mode];
    return '<div class="session-hud" aria-label="本次练习数据">' +
      '<div class="hud-item">' +
        '<div class="hud-label" id="hudTimeLabel">' + esc(hud.timeLabel) + '</div>' +
        '<div class="hud-value" id="hudTime">' + esc(hud.time) + '</div>' +
        '<div class="hud-sub" id="hudSub">' + esc(hud.sub) + '</div>' +
      '</div>' +
      '<div class="hud-item">' +
        '<div class="hud-label">正确率</div>' +
        '<div class="hud-value" id="hudAccuracy">' + esc(hud.accuracyText) + '</div>' +
        '<div class="hud-sub">一次敲对</div>' +
      '</div>' +
      '<div class="hud-item">' +
        '<div class="hud-label">速度</div>' +
        '<div class="hud-value" id="hudSpeed"><span id="hudSpeedValue">' + esc(hud.speedText) + '</span><small>' + esc(meta.speedUnit) + '</small></div>' +
        '<div class="hud-sub" id="hudSpeedSub">' + (session.started ? '实时速度' : '等待开始') + '</div>' +
      '</div>' +
      '<div class="hud-item">' +
        '<div class="hud-label">连击</div>' +
        '<div class="hud-value hud-value--accent" id="hudCombo">' + (session.combo || 0) + '</div>' +
        '<div class="hud-sub">最高 ' + (session.bestCombo || 0) + '</div>' +
      '</div>' +
      '<div class="session-progress"><span class="session-progress__fill' + (hud.progressJade ? ' session-progress__fill--jade' : '') + '" id="sessionProgressFill" style="width:' + hud.progress.toFixed(2) + '%"></span></div>' +
    '</div>';
  }

  /* ---------- 提示与槽位 ---------- */
  function renderFeedback(feedback) {
    if (!feedback) return '';
    if (feedback.type === 'error') {
      let html = '';
      if (feedback.kind === 'memory') {
        return '<div class="feedback is-error" id="feedback" role="status" aria-live="polite">' + S.icon('refresh', { size: 14 }) + '<span>' + esc(feedback.text || '再看一遍记忆卡。') + '</span></div>';
      }
      if (feedback.kind === 'drill') {
        html = '<strong>' + esc(feedback.label) + '</strong> 在 <kbd>' + esc((feedback.expectedKey || '').toUpperCase()) + '</kbd> 键' + (feedback.action === 'skip' ? '，已跳到下一题' : '，再按一次');
      } else if (feedback.kind === 'mapping') {
        html = esc(feedback.roleLabel || '') + ' <strong>' + esc(feedback.label) + '</strong> 对应 <kbd>' + esc((feedback.expectedKey || '').toUpperCase()) + '</kbd>' + (feedback.action === 'skip' ? '，已跳过' : '，再按一次');
      } else {
        html = (feedback.roleLabel ? esc(feedback.roleLabel) + '位应按' : '这一键应按') + ' <kbd>' + esc((feedback.expectedKey || '').toUpperCase()) + '</kbd>' + (feedback.action === 'skip' ? '，已跳过' : '，再按一次');
      }
      return '<div class="feedback is-error" id="feedback" role="status" aria-live="polite">' + html + '</div>';
    }
    if (feedback.type === 'ok') {
      return '<div class="feedback is-ok" id="feedback" role="status" aria-live="polite">' + S.icon('check', { size: 14 }) + '<span>' + esc(feedback.text || '正确') + '</span></div>';
    }
    return '<div class="feedback" id="feedback" role="status" aria-live="polite">' + esc(feedback.text || '') + '</div>';
  }

  function slotLabel(role) {
    if (role === 'zero') return '零声母';
    if (role === 'initial') return '声母';
    return '韵母';
  }

  function renderSlots(session, state, extraClass) {
    const keys = session.expectedKeys || [];
    const stepIndex = session.stepIndex || 0;
    const roles = session.stepRoles || [];
    const errors = session.stepErrors || [];
    const hints = state.settings.hints;
    return '<div class="code-slots' + (extraClass ? ' ' + extraClass : '') + '" aria-label="双拼编码">' + keys.map((key, index) => {
      let cls = 'slot';
      let content = '';
      if (index < stepIndex) {
        cls += ' is-filled';
        content = key.toUpperCase();
      } else if (index === stepIndex) {
        cls += ' is-active';
        if (errors[index]) {
          cls += ' is-error';
          content = key.toUpperCase();
        } else if (hints) {
          cls += ' is-hint';
          content = key.toUpperCase();
        } else {
          cls += ' is-hidden';
          content = '·';
        }
      } else {
        if (hints) {
          cls += ' is-hint';
          content = key.toUpperCase();
        } else {
          cls += ' is-hidden';
          content = '·';
        }
      }
      return '<div class="slot-group"><span class="slot-group__label">' + slotLabel(roles[index]) + '</span><div class="' + cls + '">' + esc(content) + '</div></div>';
    }).join('') + '</div>';
  }

  function currentTargetLabel(session) {
    if (!session.current) return '';
    if (session.mode === 'final') return session.current.target;
    if (session.mode === 'initial') return session.current.target;
    return session.current.char || '';
  }

  function renderDrillPrompt(state, session) {
    const mode = session.mode;
    const meta = S.MODE_META[mode];
    const current = session.current || {};
    const watermark = mode === 'final' ? '韵' : '声';
    const example = current.example;
    const targetKey = session.expectedKeys && session.expectedKeys[0];
    const feedbackHtml = renderFeedback(state.ui.feedback);
    const instruction = state.settings.hints ? '在键盘上找到对应键' : '凭记忆按下对应键';
    return '<section class="prompt-card" data-watermark="' + watermark + '">' +
      '<div class="prompt-inner">' +
        '<div class="prompt-top"><span class="prompt-kicker">' + esc(mode === 'final' ? '韵母' : '声母') + '</span><span class="prompt-index">第 ' + (session.completed + (session.locked ? 0 : 1)) + ' ' + esc(meta.unit) + '</span></div>' +
        '<div class="target-final' + (mode === 'initial' ? ' target-final--initial' : '') + '">' + esc(current.target || '') + '</div>' +
        (example ? '<div class="target-example"><span class="target-example__label">例</span><span class="target-example__char">' + esc(example.char) + '</span><span class="target-example__pinyin">' + esc(example.pinyin) + '</span></div>' : '') +
        '<div class="prompt-hint-row"><span class="prompt-instruction"><span class="prompt-instruction__dot"></span>' + instruction + '</span>' + (state.settings.fingerHint && targetKey ? fingerHintHtml(targetKey) : '') + '</div>' +
        feedbackHtml +
      '</div>' +
    '</section>';
  }

  function renderCharPrompt(state, session) {
    const current = session.current || {};
    const feedbackHtml = renderFeedback(state.ui.feedback);
    return '<section class="prompt-card prompt-card--char" data-watermark="字">' +
      '<div class="prompt-inner">' +
        '<div class="prompt-top"><span class="prompt-kicker">单字全码</span><span class="prompt-index">第 ' + (session.completed + 1) + ' 字</span></div>' +
        '<div class="char-stage">' +
          '<div class="target-char">' + esc(current.char || '') + '</div>' +
          '<div class="char-info">' +
            '<div class="target-pinyin">' + esc(current.pinyin || '') + '<small>两键全码</small></div>' +
            renderSlots(session, state) +
          '</div>' +
        '</div>' +
        '<div class="prompt-hint-row"><span class="prompt-instruction"><span class="prompt-instruction__dot"></span>' + (state.settings.hints ? '依次敲下声母键与韵母键' : '凭记忆敲出完整编码') + '</span>' + (state.settings.fingerHint && session.expectedKeys ? fingerHintHtml(session.expectedKeys[session.stepIndex]) : '') + '</div>' +
        feedbackHtml +
      '</div>' +
    '</section>';
  }

  function memoryPreviewLeft(session) {
    const mem = session && session.memory;
    if (!mem || mem.phase !== 'preview') return 0;
    if (mem.previewStartedAt && session.stage !== 'paused') {
      return Math.max(0, mem.previewRemainingMs - (performance.now() - mem.previewStartedAt));
    }
    return Math.max(0, mem.previewRemainingMs || 0);
  }

  function memoryFeedbackLeft(session) {
    const mem = session && session.memory;
    if (!mem || mem.phase !== 'feedback') return 0;
    if (mem.feedbackStartedAt && session.stage !== 'paused') {
      return Math.max(0, mem.feedbackRemainingMs - (performance.now() - mem.feedbackStartedAt));
    }
    return Math.max(0, mem.feedbackRemainingMs || 0);
  }

  function memorySentenceHtml(sentence) {
    const text = (sentence && sentence.text) || '';
    const units = (sentence && sentence.units) || [];
    const byIndex = new Map();
    units.forEach((u, idx) => byIndex.set(u.charIndex, idx));
    let html = '';
    let i = 0;
    while (i < text.length) {
      const cp = text.codePointAt(i);
      const ch = String.fromCodePoint(cp);
      const width = cp > 0xFFFF ? 2 : 1;
      const unitIdx = byIndex.get(i);
      if (unitIdx == null) {
        html += '<span class="memory-sentence-punct">' + esc(ch) + '</span>';
      } else {
        let cls = 'memory-sentence-char';
        if (unitIdx < sentence.index) cls += ' is-past';
        else if (unitIdx === sentence.index) cls += ' is-current';
        html += '<span class="' + cls + '">' + esc(ch) + '</span>';
      }
      i += width;
    }
    return html;
  }

  function renderMemoryPrompt(state, session) {
    const mem = session.memory;
    const card = mem.card;
    if (mem.phase === 'sentence') {
      const sent = mem.sentence;
      if (!sent) return '';
      const current = session.current || {};
      const feedbackHtml = renderFeedback(state.ui.feedback);
      const targetKey = session.expectedKeys && session.expectedKeys[session.stepIndex];
      return '<section class="prompt-card memory-card memory-card--sentence" data-watermark="句">' +
        '<div class="prompt-inner">' +
          '<div class="prompt-top"><span class="prompt-kicker">记忆句子 · 只用练过的韵母</span><span class="prompt-index">第 ' + (sent.index + 1) + ' / ' + sent.totalUnits + ' 字</span></div>' +
          '<div class="memory-sentence" aria-label="记忆句子">' + memorySentenceHtml(sent) + '</div>' +
          '<div class="memory-sentence-current">' +
            '<div class="memory-sentence-charinfo"><span class="memory-sentence-charinfo__label">当前字</span><span class="memory-sentence-charinfo__value">' + esc(current.char || '') + '</span><span class="memory-sentence-charinfo__pinyin">' + esc(current.pinyin || '') + '</span></div>' +
            '<div class="dock-slots">' + renderSlots(session, state) + '</div>' +
          '</div>' +
          '<div class="prompt-hint-row"><span class="prompt-instruction"><span class="prompt-instruction__dot"></span>把这一句逐字敲成两键；打错的字会按韵母记进对应键位的错题本</span>' + (state.settings.fingerHint && targetKey ? fingerHintHtml(targetKey) : '') + '</div>' +
          feedbackHtml +
        '</div>' +
      '</section>';
    }
    if (!card) return '';
    const isReview = !!card.isReview;
    const n = session.completed + 1;
    const finalLabel = card.finalLabel || card.final || '';
    const finals = Array.isArray(card.finals) && card.finals.length ? card.finals : [card.final || ''];
    const multi = finals.length > 1;
    if (mem.phase === 'feedback') {
      const fb = mem.feedbackAnswer || card;
      const fbLabel = fb.finalLabel || fb.final || finalLabel;
      const totalMs = (window.XHMemory && window.XHMemory.RETRY_FEEDBACK_MS) || 3000;
      const left = memoryFeedbackLeft(session);
      const pct = Math.max(0, Math.min(100, (left / totalMs) * 100));
      return '<section class="prompt-card memory-card memory-card--feedback" data-watermark="错">' +
        '<div class="prompt-inner">' +
          '<div class="prompt-top"><span class="prompt-kicker">已记入错题本 · 先看 3 秒</span><span class="prompt-index">第 ' + n + ' 张 · 3 秒后重打这张卡</span></div>' +
          '<div class="memory-display">' +
            '<div class="memory-part memory-part--key"><span class="memory-part__label">键位</span><strong>' + esc(fb.keyLabel || card.keyLabel) + '</strong></div>' +
            '<div class="memory-plus">↔</div>' +
            '<div class="memory-part memory-part--final' + ((fb.finals && fb.finals.length > 1) || multi ? ' is-multi' : '') + '"><span class="memory-part__label">韵母</span><strong>' + esc(fbLabel) + '</strong></div>' +
          '</div>' +
          '<div class="memory-countdown memory-countdown--feedback">' +
            '<div class="memory-countdown__row"><span>记住正确答案</span><strong id="memoryFeedbackCountdown">' + (left / 1000).toFixed(1) + '</strong><span>秒后重打</span></div>' +
            '<div class="memory-preview-track"><span id="memoryFeedbackFill" style="width:' + pct.toFixed(1) + '%"></span></div>' +
          '</div>' +
          '<div class="memory-feedback-note"><strong>正确答案：' + esc((fb.keyLabel || card.keyLabel) + ' ↔ ' + fbLabel) + '</strong><span>这张卡已进错题本（权重 +1）；先记住，3 秒后回到这张卡重打，答对才进下一张。</span></div>' +
        '</div>' +
      '</section>';
    }
    if (mem.phase === 'preview') {
      const left = memoryPreviewLeft(session);
      const pct = Math.max(0, Math.min(100, (left / (window.XHMemory ? window.XHMemory.PREVIEW_MS : 3000)) * 100));
      return '<section class="prompt-card memory-card memory-card--preview" data-watermark="忆">' +
        '<div class="prompt-inner">' +
          '<div class="prompt-top"><span class="prompt-kicker">记忆卡 · 新卡</span><span class="prompt-index">第 ' + n + ' 张 · 先记住 3 秒</span></div>' +
          '<div class="memory-display">' +
            '<div class="memory-part memory-part--key"><span class="memory-part__label">键位</span><strong>' + esc(card.keyLabel) + '</strong></div>' +
            '<div class="memory-plus">↔</div>' +
            '<div class="memory-part memory-part--final' + (multi ? ' is-multi' : '') + '"><span class="memory-part__label">韵母' + (multi ? '（' + finals.length + ' 个）' : '') + '</span><strong>' + esc(finalLabel) + '</strong></div>' +
          '</div>' +
          '<div class="memory-countdown">' +
            '<div class="memory-countdown__row"><span>记住它</span><strong id="memoryCountdown">' + (left / 1000).toFixed(1) + '</strong><span>秒</span></div>' +
            '<div class="memory-preview-track"><span id="memoryPreviewFill" style="width:' + pct.toFixed(1) + '%"></span></div>' +
          '</div>' +
          '<div class="prompt-hint-row"><span class="prompt-instruction"><span class="prompt-instruction__dot"></span>稍后随机藏起一半，作答时键盘小字也会隐藏；' + (multi ? '这个键有两个韵母，之后要两个都打对，打完第一个自动锁定' : '留下键位就打韵母，留下韵母就按键位') + '</span></div>' +
        '</div>' +
      '</section>';
    }
    // 藏韵母：留下键位，在输入框里打出该键的全部韵母；藏键位：留下全部韵母，按对应的键。
    // 作答时绝不显示藏起来的那一半（含提示、placeholder、键盘小字），否则就是直接把答案告诉用户。
    const finalHidden = card.hiddenRole === 'final';
    const shownRole = finalHidden ? 'key' : 'final';
    const shownText = finalHidden ? card.keyLabel : finalLabel;
    const askRole = finalHidden ? '韵母' : '键位';
    const instruction = finalHidden
      ? (multi ? '留下键位 ' + esc(card.keyLabel) + '；把该键的全部韵母依次打进输入框' : '留下键位 ' + esc(card.keyLabel) + '；在输入框里打出它对应的韵母')
      : '留下韵母 ' + esc(finalLabel) + '；按下它对应的键';
    const askSmall = finalHidden
      ? (multi ? '这个键有 ' + finals.length + ' 个韵母，都要打对' : '在输入框里打出这个韵母')
      : (multi ? '按下这组韵母对应的键' : '按下这个韵母对应的键');
    const placeholder = multi ? '依次输入两个韵母，自动识别' : '在这里输入韵母';
    const inputHint = multi
      ? '连续输入即可：打完第一个会自动锁定，不用打 /；空格仍结束本组；打错会进入错题本'
      : '从第一个字母开始计时；打错会进入错题本；不区分大小写';
    const lockedNow = Math.min(Math.max(0, Number(mem.lockedCount) || 0), Math.max(0, finals.length - 1));
    const lockNoteText = '已自动锁定 ' + lockedNow + ' 个韵母 · 继续输入下一个';
    const kicker = mem.isRetry ? '重打 · 刚才答错过' : (isReview ? '复习 · 直接作答' : '作答 · 新卡');
    const indexNote = mem.isRetry ? ' · 重打刚才这张' : (isReview ? ' · 复习不预看' : '');
    return '<section class="prompt-card memory-card memory-card--recall' + (mem.isRetry ? ' memory-card--retry' : '') + '" data-watermark="忆">' +
      '<div class="prompt-inner">' +
        '<div class="prompt-top"><span class="prompt-kicker">' + kicker + '</span><span class="prompt-index">第 ' + n + ' 张' + indexNote + '</span></div>' +
        '<div class="memory-recall">' +
          '<div class="memory-part memory-part--' + shownRole + (!finalHidden && multi ? ' is-multi' : '') + '"><span class="memory-part__label">' + (finalHidden ? '键位' : (multi ? '韵母（' + finals.length + ' 个）' : '韵母')) + '</span><strong>' + esc(shownText) + '</strong></div>' +
          '<div class="memory-ask"><span class="memory-ask__label">要打的</span><strong>' + askRole + '</strong><small>' + askSmall + '</small></div>' +
        '</div>' +
        (finalHidden
          ? '<div class="memory-input-wrap"><div class="memory-input-box"><input id="memoryInput" class="memory-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="24" placeholder="' + esc(placeholder) + '" aria-label="输入' + (multi ? '全部韵母' : '韵母') + '" value="' + esc(mem.spellingBuffer || '') + '"></div><small>' + esc(inputHint) + '</small>' + (multi ? '<div id="memoryLockNote" class="memory-lock-note"' + (lockedNow > 0 ? '' : ' hidden') + '>' + lockNoteText + '</div>' : '') + '</div>'
          : '') +
        '<div class="prompt-hint-row"><span class="prompt-instruction"><span class="prompt-instruction__dot"></span>' + instruction + '</span></div>' +
        renderFeedback(state.ui.feedback) +
      '</div>' +
    '</section>';
  }

  function renderSessionBar(state, session, opts) {
    const meta = S.MODE_META[session.mode];
    const title = session.mode === 'article'
      ? (session.article.chapterTitle ? session.article.title + ' · ' + session.article.chapterTitle : session.article.title)
      : mainScopeLabel(session);
    const hintOn = state.settings.hints;
    const ready = !session.started;
    const paused = session.stage === 'paused';
    return '<div class="session-bar">' +
      '<button type="button" class="session-back" data-action="exit-session">' + S.icon('arrow-left', { size: 16 }) + '<span>' + (ready ? '返回' : '结束练习') + '</span></button>' +
      '<div class="session-title"><span class="pill pill--mode">' + esc(meta.label) + '</span><span class="session-title__text">' + esc(title) + '</span></div>' +
      '<div class="session-tools">' +
        '<button type="button" class="icon-btn' + (hintOn ? ' is-on' : '') + '" data-action="toggle-hints" title="' + (hintOn ? '隐藏键位提示' : '显示键位提示') + '" aria-label="' + (hintOn ? '隐藏键位提示' : '显示键位提示') + '" aria-pressed="' + (hintOn ? 'true' : 'false') + '">' + S.icon(hintOn ? 'eye' : 'eye-off', { size: 17 }) + '</button>' +
        (paused ? '<button type="button" class="icon-btn" data-action="resume-session" title="继续" aria-label="继续练习">' + S.icon('play', { size: 17 }) + '</button>' : '<button type="button" class="icon-btn" data-action="pause-session" title="暂停" aria-label="暂停练习"' + (ready ? ' disabled' : '') + '>' + S.icon('pause', { size: 17 }) + '</button>') +
        '<button type="button" class="btn btn--ghost btn--small" data-action="end-session">' + (ready ? '退出' : '结束') + '</button>' +
      '</div>' +
    '</div>';
  }

  function mainScopeLabel(session) {
    return session.scopeLabel || S.MODE_META[session.mode].label;
  }

  function renderSessionFoot(mode) {
    if (mode === 'memory') {
      return '<div class="session-foot"><span><kbd>Esc</kbd> 暂停</span><span><kbd>Space</kbd> 结束本组</span><span>答错看 3 秒再重打 · 复习不预看 · 最近 3 张不重复</span></div>';
    }
    return '<div class="session-foot"><span><kbd>Esc</kbd> 暂停</span><span>' + (mode === 'article' ? '标点、空格与英文自动跳过' : '关闭键位提示可检验记忆') + '</span><span>第一键开始计时</span></div>';
  }

  function renderActiveDrill(state) {
    const session = state.session;
    const isChar = session.mode === 'char';
    const isMemory = session.mode === 'memory';
    const labelsMode = isChar || isMemory ? 'combined' : session.mode;
    const mem = session.memory || {};
    // 记忆卡作答/重看时，键盘上的韵母小字会直接泄露答案，必须隐藏。
    const memoryHideAnswer = isMemory && (mem.phase === 'recall' || mem.phase === 'feedback');
    const showLabels = state.settings.hints && !memoryHideAnswer;
    const keyboard = renderKeyboard({
      labelsMode,
      modeClass: isChar ? 'char' : session.mode,
      showLabels,
      flashKey: state.ui.flashKey,
      flashType: state.ui.flashType,
      targetKey: state.ui.targetKey,
      fingers: false
    });
    const pauseHtml = session.stage === 'paused' ? renderPauseLayer(state, session) : '';
    const prompt = isMemory ? renderMemoryPrompt(state, session) : (isChar ? renderCharPrompt(state, session) : renderDrillPrompt(state, session));
    let keyboardTitle = showLabels ? '按物理键或点击键帽输入' : '键位已隐藏 · 按错会亮出正确键位';
    let keyboardPreview = state.ui.feedback && state.ui.feedback.type === 'error' ? (state.ui.feedback.action === 'skip' ? '已跳到下一题' : '看清高亮的键，再试一次') : (showLabels ? '找一找，再敲下' : '相信手指的记忆');
    if (isMemory) {
      if (mem.phase === 'preview') {
        keyboardTitle = '新卡先记住键位和全部韵母，3 秒后藏起一半';
        keyboardPreview = '记忆 3 秒';
      } else if (mem.phase === 'feedback') {
        keyboardTitle = '先看正确答案 3 秒；随后回到同一张卡重打';
        keyboardPreview = '已记入错题本 · 3 秒后重打';
      } else if (mem.phase === 'sentence') {
        keyboardTitle = showLabels ? '按物理键或点击键帽输入当前字的两键' : '键位已隐藏 · 按错会亮出当前键位';
        keyboardPreview = '把句子里的字敲成两键';
      } else if (mem.hiddenRole === 'final') {
        keyboardTitle = mem.isRetry ? '重打刚才这张卡：看着键位，把全部韵母打进输入框' : '看着键位，把全部韵母打进输入框';
        keyboardPreview = '输入韵母，不用按键盘上的键';
      } else {
        keyboardTitle = mem.isRetry ? '重打刚才这张卡：看着全部韵母，按下它们对应的键' : '看着全部韵母，按下它们对应的键';
        keyboardPreview = '按韵母对应的键';
      }
      if (state.ui.feedback && state.ui.feedback.type === 'error' && mem.phase !== 'feedback') keyboardPreview = '看清高亮的键，再试一次';
    }
    return '<div class="page session-page">' +
      renderSessionBar(state, session) +
      renderHud(state, session) +
      prompt +
      '<section class="keyboard-section">' +
        '<div class="keyboard-head">' +
          '<div class="keyboard-head__title"><h3>键盘</h3><span>' + keyboardTitle + '</span></div>' +
          '<div class="keyboard-preview">' + keyboardPreview + '</div>' +
        '</div>' +
        keyboard +
        keyboardLegendHtml(isMemory ? 'memory' : (isChar ? 'char' : session.mode), true) +
      '</section>' +
      renderSessionFoot(session.mode) +
      pauseHtml +
    '</div>';
  }

  function renderPauseLayer(state, session) {
    const hud = sessionHud(session, session.elapsedSec || 0);
    return '<div class="pause-layer" role="dialog" aria-modal="true" aria-label="练习已暂停">' +
      '<div class="pause-card">' +
        '<div class="pause-card__icon">' + S.icon('pause', { size: 20 }) + '</div>' +
        '<h2>先停一下。</h2>' +
        '<p>计时已经暂停。回来时，从这一刻继续。</p>' +
        '<div class="pause-card__stats">' +
          '<div class="pause-stat"><strong>' + session.completed + '</strong><span>' + esc(S.MODE_META[session.mode].unit) + '</span></div>' +
          '<div class="pause-stat"><strong>' + esc(hud.time) + '</strong><span>' + esc(hud.timeLabel) + '</span></div>' +
          '<div class="pause-stat"><strong>' + esc(hud.accuracyText) + '</strong><span>正确率</span></div>' +
        '</div>' +
        '<div class="pause-card__actions">' +
          '<button type="button" class="btn btn--primary" data-action="resume-session">' + S.icon('play', { size: 15 }) + '继续练习</button>' +
          '<button type="button" class="btn btn--ghost" data-action="end-session">结束本次</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 文章阅读器 ---------- */
  function buildParagraphsFallback(text) {
    const paras = [];
    let start = 0;
    const len = text.length;
    while (start <= len) {
      let end = text.indexOf('\n', start);
      if (end === -1) end = len;
      let s = start;
      let e = end;
      while (s < e && /\s/.test(text[s])) s++;
      while (e > s && /\s/.test(text[e - 1])) e--;
      if (e > s) paras.push({ start: s, end: e, text: text.slice(s, e) });
      start = end + 1;
      if (end === len) break;
    }
    return paras;
  }

  function readingHtml(analysis, currentIndex, opts) {
    const units = analysis.units || [];
    const text = analysis.text || '';
    const unit = units[currentIndex];
    if (!unit) return '';
    const paragraphs = (analysis.paragraphs && analysis.paragraphs.length) ? analysis.paragraphs : buildParagraphsFallback(text);
    let paraIndex = unit.paraIndex;
    if (typeof paraIndex !== 'number' || !paragraphs[paraIndex]) {
      paraIndex = paragraphs.findIndex((p) => unit.charIndex >= p.start && unit.charIndex < p.end);
      if (paraIndex < 0) paraIndex = 0;
    }
    const currentPara = paragraphs[paraIndex];
    if (!currentPara) return '';
    const unitSet = analysis.unitCharSet || new Set(units.map((u) => u.charIndex));
    const currentCharIndex = unit.charIndex;

    // 章节模式：整章正文都在阅读窗里，当前段逐字着色，其余段落保留文字；阅读窗内部滚动并自动定位当前字。
    if (opts && opts.fullChapter) {
      let html = '';
      paragraphs.forEach((p, idx) => {
        if (idx === paraIndex) {
          let inner = '';
          let i = p.start;
          while (i < p.end) {
            let ch = text[i];
            let width = 1;
            const code = text.charCodeAt(i);
            if (code >= 0xD800 && code <= 0xDBFF && i + 1 < p.end) {
              ch += text[i + 1];
              width = 2;
            }
            const isUnit = unitSet.has(i);
            let cls = 'reader-char';
            if (!isUnit) cls += ' is-skipped';
            if (i < currentCharIndex) cls += ' is-past';
            else if (i === currentCharIndex) cls += ' is-current';
            inner += '<span class="' + cls + '">' + esc(ch) + '</span>';
            i += width;
          }
          html += '<p class="reader-p reader-p--chapter reader-p--current">' + inner + '</p>';
        } else {
          html += '<p class="reader-p reader-p--chapter' + (idx < paraIndex ? ' reader-p--past' : '') + '">' + esc(p.text) + '</p>';
        }
      });
      return '<div class="reader-body reader-body--chapter" id="readerBody">' + html + '</div>';
    }
    const paraLen = currentPara.end - currentPara.start;
    const isLong = paraLen > 190;
    let start = currentPara.start;
    let end = currentPara.end;
    if (isLong) {
      start = Math.max(currentPara.start, currentCharIndex - 42);
      end = Math.min(currentPara.end, currentCharIndex + 104);
    }
    let currentInner = '';
    if (start > currentPara.start) currentInner += '<span class="reader-ellipsis">…</span>';
    // iterate code points safely
    let i = start;
    while (i < end) {
      let ch = text[i];
      let width = 1;
      const code = text.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < end) {
        ch += text[i + 1];
        width = 2;
      }
      const isUnit = unitSet.has(i);
      let cls = 'reader-char';
      if (!isUnit) cls += ' is-skipped';
      if (i < currentCharIndex) cls += ' is-past';
      else if (i === currentCharIndex) cls += ' is-current';
      currentInner += '<span class="' + cls + '">' + esc(ch) + '</span>';
      i += width;
    }
    if (end < currentPara.end) currentInner += '<span class="reader-ellipsis">…</span>';

    let prevHtml = '';
    let nextHtml = '';
    if (!isLong) {
      // 让当前段始终处在阅读窗口中间：首段往后补两段，末段往前补两段，其余前后各一段
      let startPara = paraIndex;
      let endPara = paraIndex;
      if (paragraphs.length <= 3) {
        startPara = 0;
        endPara = paragraphs.length - 1;
      } else if (paraIndex === 0) {
        startPara = 0;
        endPara = 2;
      } else if (paraIndex === paragraphs.length - 1) {
        startPara = paragraphs.length - 3;
        endPara = paragraphs.length - 1;
      } else {
        startPara = paraIndex - 1;
        endPara = paraIndex + 1;
      }
      for (let p = startPara; p < paraIndex; p += 1) {
        let prev = paragraphs[p].text;
        if (prev.length > 110) prev = '…' + prev.slice(prev.length - 110);
        prevHtml += '<p class="reader-p reader-p--prev">' + esc(prev) + '</p>';
      }
      for (let n = paraIndex + 1; n <= endPara; n += 1) {
        let next = paragraphs[n].text;
        if (next.length > 120) next = next.slice(0, 120) + '…';
        nextHtml += '<p class="reader-p reader-p--next">' + esc(next) + '</p>';
      }
    }

    return '<div class="reader-body" id="readerBody">' +
      prevHtml +
      '<p class="reader-p reader-p--current">' + currentInner + '</p>' +
      nextHtml +
    '</div>';
  }

  function renderArticleSession(state) {
    const session = state.session;
    const article = session.article;
    const analysis = article.analysis;
    const meta = S.MODE_META.article;
    const current = session.current || {};
    const chaptered = !!article.chapterId;
    const chapterNo = chaptered ? '第 ' + ((article.chapterIndex || 0) + 1) + ' / ' + article.chapterCount + ' 章' : '';
    const kicker = chaptered
      ? '章节跟读 · 《' + article.title + '》· ' + chapterNo
      : '文章跟打';
    const title = chaptered ? article.chapterTitle : article.title;
    const pauseHtml = session.stage === 'paused' ? renderPauseLayer(state, session) : '';
    const feedbackHtml = renderFeedback(state.ui.feedback);
    const fingerHtml = state.settings.fingerHint && session.expectedKeys ? fingerHintHtml(session.expectedKeys[session.stepIndex]) : '';
    const hintOn = state.settings.hints;
    return '<div class="page article-stage">' +
      renderSessionBar(state, session, { article: true }) +
      renderHud(state, session) +
      '<section class="reader-card">' +
        '<div class="reader-head">' +
          '<div><div class="reader-kicker">' + S.icon('book', { size: 12 }) + esc(kicker) + '</div><h2 class="reader-title">' + esc(title) + '</h2></div>' +
          '<div class="reader-meta"><strong>' + Math.min(article.currentIndex + 1, article.totalUnits) + ' / ' + article.totalUnits + '</strong>字 · ' + (chaptered ? '本章进度' : '文章进度') + '</div>' +
        '</div>' +
        readingHtml(analysis, article.currentIndex, { fullChapter: chaptered }) +
        '<div class="reader-foot"><span>' + (chaptered ? '整章阅读 · 自动定位当前字' : '标点、空格、英文与数字自动跳过') + '</span><span>' + (hintOn ? '键位提示已开启' : '键位提示已隐藏') + ' · ' + (chaptered ? '按章自动存档' : '进度自动保存') + '</span></div>' +
      '</section>' +
      '<section class="article-dock" aria-label="当前字与编码">' +
        '<div class="dock-current"><span class="dock-char">' + esc(current.char || '') + '</span><span class="dock-pinyin">' + esc(current.pinyin || '') + '</span></div>' +
        '<div class="dock-slots">' + renderSlots(session, state) + '</div>' +
        '<div class="dock-feedback feedback' + (state.ui.feedback && state.ui.feedback.type === 'error' ? ' is-error' : '') + '" role="status" aria-live="polite">' + (feedbackHtml ? feedbackHtml.replace(/^<div[^>]*>|<\/div>$/g, '') : '<span>依次敲下两键</span>') + '</div>' +
        '<div class="dock-finger">' + fingerHtml + '</div>' +
      '</section>' +
      '<div class="article-tip">' + (hintOn ? '看拼音，找键位；也可以关掉键位提示，只凭记忆。' : '按错时会亮出当前键位；别急，先求准。') + '</div>' +
      pauseHtml +
    '</div>';
  }

  /* ---------- 文章库 ---------- */
  function allArticles(state) {
    // 自己导入的文章排在前面，导入后立刻能在列表里看到
    return (state.userArticles || []).concat(S.getSamples());
  }

  function selectedArticle(state) {
    const list = allArticles(state);
    return list.find((a) => a.id === state.selectedArticleId) || list[0] || null;
  }

  function articleProgressInfo(article, state) {
    const progress = (state.progress || {})[article.id] || null;
    const analysis = state.selectedAnalysis && state.selectedAnalysis.articleId === article.id ? state.selectedAnalysis.analysis : null;
    const estimate = countHanzi(article.text);
    if (Array.isArray(article.chapters) && article.chapters.length) {
      const ranges = analysis && analysis.chapterRanges ? analysis.chapterRanges : null;
      const chapters = article.chapters.map((ch, idx) => {
        let total = 0;
        if (ranges && ranges[ch.id]) total = ranges[ch.id].count;
        else if (Number.isFinite(Number(ch.chars)) && Number(ch.chars) > 0) total = Number(ch.chars);
        else total = countHanzi(article.text.slice(ch.start, ch.end));
        const cp = progress && progress.chapters ? progress.chapters[ch.id] : null;
        let index = cp ? Math.max(0, Math.min(Number(cp.index) || 0, total)) : 0;
        const completed = total > 0 && (!!(cp && cp.completed) || index >= total);
        if (completed) index = total;
        const pct = total > 0 ? Math.min(100, Math.round((index / total) * 100)) : 0;
        return { id: ch.id, title: ch.title, index, total, completed, pct, number: idx + 1 };
      });
      const total = chapters.reduce((sum, c) => sum + c.total, 0);
      const index = chapters.reduce((sum, c) => sum + c.index, 0);
      const completed = total > 0 && chapters.every((c) => c.completed);
      const pct = total > 0 ? Math.min(100, Math.round((index / total) * 100)) : 0;
      let active = chapters.find((c) => progress && progress.chapterId === c.id && !c.completed);
      if (!active) active = chapters.find((c) => !c.completed);
      if (!active) active = chapters[0];
      return {
        progress,
        analysis,
        estimate: total,
        total,
        index,
        completed,
        pct,
        chaptered: true,
        chapters,
        activeChapter: active,
        doneChapters: chapters.filter((c) => c.completed).length
      };
    }
    const total = analysis ? analysis.units.length : (progress && progress.totalUnits ? progress.totalUnits : estimate);
    let index = progress ? Math.min(progress.index || 0, total) : 0;
    const completed = !!((progress && progress.completed) || (total > 0 && index >= total));
    if (completed && total > 0) index = total;
    const pct = total > 0 ? Math.min(100, Math.round((index / total) * 100)) : 0;
    return { progress, analysis, estimate, total, index, completed, pct };
  }

  function renderArticleItem(article, state, info) {
    const active = article.id === state.selectedArticleId;
    const category = article.category || '导入';
    const subtitle = article.subtitle || (article.sourceName ? '导入自 ' + article.sourceName : '');
    let foot;
    if (info.chaptered) {
      if (info.completed) foot = '<span class="done">已读完全书 · ' + info.chapters.length + ' 章</span><span>' + info.total + ' 字</span>';
      else if (info.index > 0) foot = '<span>已读 ' + info.doneChapters + ' / ' + info.chapters.length + ' 章 · ' + info.index + ' / ' + info.total + ' 字</span><span>' + info.pct + '%</span>';
      else foot = '<span>尚未开始 · ' + info.chapters.length + ' 章</span>';
    } else if (info.completed) foot = '<span class="done">已练完 · ' + info.total + ' 字</span>';
    else if (info.index > 0) foot = '<span>已练 ' + info.index + ' / ' + info.total + ' 字</span><span>' + info.pct + '%</span>';
    else foot = '<span>尚未开始</span>';
    const metaExtra = info.chaptered ? ' · ' + info.chapters.length + ' 章' : '';
    return '<button type="button" class="article-item' + (active ? ' is-active' : '') + '" data-action="select-article" data-id="' + esc(article.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
      '<div class="article-item__top"><span class="tag ' + tagClass(category) + '">' + esc(category) + '</span><span class="article-item__meta">约 ' + info.estimate + ' 字' + metaExtra + '</span></div>' +
      '<h3>' + esc(article.title) + '</h3>' +
      (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') +
      (info.index > 0 ? '<div class="mini-progress"><span style="width:' + info.pct + '%"></span></div>' : '') +
      '<div class="article-item__foot">' + foot + '</div>' +
    '</button>';
  }

  function renderArticleDetail(state, article, info) {
    if (!article) return '';
    const category = article.category || '导入';
    const imported = category === '导入' || article.id.startsWith('user-');
    const chaptered = !!info.chaptered;
    const sourceLine = imported ? '导入自 ' + (article.sourceName || 'TXT 文本') : (article.subtitle || '');
    let excerptSource = article.text;
    if (chaptered && article.chapters && article.chapters.length) {
      const first = article.chapters[0];
      const head = first.title && first.title !== '开篇' ? first.title + '\n' : '';
      excerptSource = head + article.text.slice(first.start, first.end);
    }
    const excerpt = excerptSource.length > 420 ? excerptSource.slice(0, 420) + '…' : excerptSource;
    const loading = state.analysisStatus === 'loading' && (!state.selectedAnalysis || state.selectedAnalysis.articleId !== article.id);
    const failed = state.analysisStatus === 'error';
    const noUnits = !!(info.analysis && info.total === 0);
    let primaryLabel = noUnits ? '没有可练习的汉字' : '开始练习';
    let primaryRestart = 'false';
    let primaryChapter = '';
    if (noUnits) {
      primaryLabel = '没有可练习的汉字';
    } else if (chaptered) {
      const active = info.activeChapter || info.chapters[0];
      if (info.completed) {
        primaryLabel = '再读一次';
        primaryRestart = 'true';
        primaryChapter = '';
      } else if (info.index > 0) {
        primaryLabel = '继续读 · 第 ' + active.number + ' 章';
        primaryChapter = active.id;
      } else {
        primaryLabel = '开始阅读';
        primaryChapter = active.id;
      }
    } else if (info.completed) {
      primaryLabel = '再练一次';
      primaryRestart = 'true';
    } else if (info.index > 0) {
      primaryLabel = '继续练习';
      primaryRestart = 'false';
    }
    const showRestart = info.index > 0 && !info.completed;
    let progressText;
    if (noUnits) progressText = '没有可练习的汉字';
    else if (chaptered) {
      if (info.completed) progressText = '已读完全书 · ' + info.chapters.length + ' 章 · ' + info.total + ' 字';
      else if (info.index > 0) progressText = '已读 ' + info.doneChapters + ' / ' + info.chapters.length + ' 章 · ' + info.index + ' / ' + info.total + ' 字';
      else progressText = '尚未开始 · 共 ' + info.chapters.length + ' 章 · 约 ' + info.estimate + ' 字';
    } else if (info.completed) {
      progressText = '已练完 · ' + info.total + ' 字';
    } else if (info.index > 0) {
      progressText = '已练 ' + info.index + ' / ' + info.total + ' 字';
    } else {
      progressText = '尚未开始 · 约 ' + info.estimate + ' 字';
    }
    const chapterList = chaptered
      ? '<div class="chapter-list">' +
          '<div class="chapter-list__head"><div><span class="section-kicker">章节</span><h3>按章阅读跟打</h3></div><span>' + info.chapters.length + ' 章 · 章节标题不参与跟打</span></div>' +
          '<div class="chapter-list__items">' +
            info.chapters.map((c) => {
              const isActive = info.activeChapter && info.activeChapter.id === c.id;
              let label = '开始';
              if (c.completed) label = '重读';
              else if (c.index > 0) label = '继续';
              else if (isActive) label = '开始';
              return '<button type="button" class="chapter-row' + (isActive ? ' is-active' : '') + (c.completed ? ' is-done' : '') + '" data-action="start-article" data-id="' + esc(article.id) + '" data-chapter="' + esc(c.id) + '" data-restart="false" aria-label="' + esc('第 ' + c.number + ' 章 ' + c.title + '，' + label) + '"' + (loading ? ' disabled' : '') + '>' +
                '<span class="chapter-row__no">' + String(c.number).padStart(2, '0') + '</span>' +
                '<span class="chapter-row__main"><strong>' + esc(c.title) + '</strong><small>' + (c.completed ? '已读完' : (c.index > 0 ? '已练 ' + c.index + ' / ' + c.total + ' 字' : '约 ' + c.total + ' 字')) + '</small></span>' +
                '<span class="chapter-row__bar"><span style="width:' + c.pct + '%"></span></span>' +
                '<span class="chapter-row__action">' + (c.completed ? S.icon('check', { size: 13 }) : S.icon('play', { size: 12 })) + label + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';
    const chapterMeta = chaptered ? '<span class="article-item__meta">' + info.chapters.length + ' 章</span>' : '';
    const primaryChapterAttr = primaryChapter ? ' data-chapter="' + esc(primaryChapter) + '"' : '';
    return '<section class="card article-detail">' +
      '<div class="detail-head"><div>' +
        '<div class="detail-head__meta"><span class="tag ' + tagClass(category) + '">' + esc(category) + '</span>' +
          (imported ? '<span class="article-item__meta">' + esc(article.sourceName || 'TXT') + '</span>' : '<span class="article-item__meta">内置文章</span>') +
          '<span class="article-item__meta">约 ' + info.estimate + ' 字</span>' + chapterMeta +
        '</div>' +
        '<h2 class="detail-title">' + esc(article.title) + '</h2>' +
        (sourceLine ? '<p class="detail-subtitle">' + esc(sourceLine) + '</p>' : '') +
      '</div></div>' +
      '<div class="detail-progress"><div class="detail-progress__bar"><span style="width:' + info.pct + '%"></span></div><span>' + esc(progressText) + '</span></div>' +
      '<div class="detail-preview">' + esc(excerpt) + '</div>' +
      chapterList +
      '<div class="detail-actions">' +
        '<button type="button" class="btn btn--primary" data-action="start-article" data-id="' + esc(article.id) + '"' + primaryChapterAttr + ' data-restart="' + primaryRestart + '"' + (loading || noUnits ? ' disabled' : '') + '>' + S.icon(noUnits ? 'info' : 'play', { size: 15 }) + (loading ? '正在准备…' : primaryLabel) + '</button>' +
        (showRestart ? '<button type="button" class="btn btn--ghost" data-action="start-article" data-id="' + esc(article.id) + '" data-restart="true">' + S.icon('rotate-ccw', { size: 14 }) + (chaptered ? '从第一章开始' : '从头开始') + '</button>' : '') +
        '<span class="detail-actions__spacer"></span>' +
        (imported ? '<button type="button" class="btn btn--danger-ghost" data-action="delete-article" data-id="' + esc(article.id) + '">' + S.icon('trash', { size: 14 }) + '删除</button>' : '') +
      '</div>' +
      (failed ? '<p class="detail-note" style="color:var(--danger)">文章解析失败，请检查文本是否正常。</p>' : '') +
      '<p class="detail-note">' + (chaptered
        ? '章节标题不参与跟打；正文按章保存进度，已自动存档。点章节即可开始或继续，阅读窗显示整章并自动定位当前字。'
        : '标点、空格、英文与数字会自动跳过；练习进度会自动保存。') + (loading ? ' 正在解析文章，请稍候…' : '') + '</p>' +
    '</section>';
  }

  function renderArticlesIdle(state) {
    const list = allArticles(state);
    let selected = selectedArticle(state);
    if (!selected && list.length) {
      selected = list[0];
    }
    const selectedInfo = selected ? articleProgressInfo(selected, state) : null;
    const items = list.map((article) => renderArticleItem(article, state, articleProgressInfo(article, state))).join('');
    return '<div class="page articles-page">' +
      '<header class="page-head">' +
        '<div class="page-head__main">' +
          '<div class="eyebrow"><span class="eyebrow__line"></span>文章练习 · 自定义跟打</div>' +
          '<h1 class="hero-title">把文章，读成<span class="hero-title__accent">指尖的节奏</span>。</h1>' +
          '<p class="hero-sub">导入 TXT（也可以是一整本小说），自动识别“第X章 / 第X回 / 第X节”等章节；按章选读，整章正文显示在阅读窗里，一边看小说一边逐字敲双拼。</p>' +
        '</div>' +
        '<div class="page-head__aside">' + todayStamp() +
          '<button type="button" class="btn btn--primary" data-action="open-import">' + S.icon('upload', { size: 16 }) + '导入 TXT</button>' +
        '</div>' +
      '</header>' +
      '<div class="articles-layout">' +
        '<section class="card article-list">' +
          '<div class="list-head"><h2>文章库</h2><span>共 ' + list.length + ' 篇</span></div>' +
          '<div class="article-items">' + items + '</div>' +
          '<button type="button" class="article-list__import" data-action="open-import"><span>' + S.icon('upload', { size: 15 }) + ' 导入自己的文章</span><span>' + S.icon('plus', { size: 15 }) + '</span></button>' +
        '</section>' +
        (selected ? renderArticleDetail(state, selected, selectedInfo) : '<section class="card empty-state"><div class="empty-state__seal">文</div><h2>还没有文章</h2><p>导入一篇 TXT，开始逐字练习。</p><button type="button" class="btn btn--primary" data-action="open-import">导入 TXT</button></section>') +
      '</div>' +
      '<div class="library-tip">支持 UTF-8 / GBK / UTF-16 编码的 TXT · 不设字数上限 · 自动识别章节 · 导入与进度自动存档在本机</div>' +
    '</div>';
  }

  /* ---------- 键位图 ---------- */
  function keyRolesSummary(key) {
    const parts = [];
    const initials = S.INITIALS_BY_KEY[key] || [];
    const finals = S.FINALS_BY_KEY[key] || [];
    if (initials.length) parts.push(initials.join(' / '));
    if (finals.length) parts.push(finals.join(' / '));
    return parts.join(' · ');
  }

  function keyDetailHtml(key) {
    const initials = S.INITIALS_BY_KEY[key] || [];
    const finals = S.FINALS_BY_KEY[key] || [];
    const meta = fingerFor(key);
    const rows = [];
    initials.forEach((initial) => {
      const ex = S.getInitialExample(initial);
      rows.push('<div class="detail-row"><span class="detail-row__role">声母</span><span class="detail-row__final detail-row__final--initial">' + esc(initial) + '</span><span class="detail-row__example">' + (ex ? '<b>' + esc(ex.char) + '</b><i>' + esc(ex.pinyin) + '</i>' : '') + '</span></div>');
    });
    finals.forEach((final) => {
      const ex = S.getFinalExample(final);
      rows.push('<div class="detail-row"><span class="detail-row__role">韵母</span><span class="detail-row__final">' + esc(final) + '</span><span class="detail-row__example">' + (ex ? '<b>' + esc(ex.char) + '</b><i>' + esc(ex.pinyin) + '</i>' : '') + '</span></div>');
    });
    let note = '规则：第一键是声母，第二键是韵母；n、l 后的 ü 写作 v，j、q、x、y 后的 ü 按拼音写作 u（句 ju、去 qu、需 xu、鱼 yu）。';
    if (key === 'v') note = 'V 键身兼三职：声母 zh、韵母 ui 与 ü。ü 在 n、l 后写作 v（女 nü → nv、绿 lü → lv）；j、q、x、y 后的 ü 按拼音写 u（句 ju、去 qu、需 xu、鱼 yu；部分输入法也兼容 jv/qv/xv/yv）。例如：中 zhong → vs，贵 gui → gv。';
    else if (key === 'i') note = 'I 键身兼两职：声母 ch、韵母 i。例如：吃 chi → ii，米 mi → mi。';
    else if (key === 'u') note = 'U 键身兼两职：声母 sh、韵母 u。例如：书 shu → uu，路 lu → lu。';
    else if (key === 't') note = 'T 键代表 üe（也写作 ue）。例如：学 xue → xt，月 yue → yt。';
    else if (key === 'y' || key === 'w') note = 'y、w 按声母处理，后面的字母按韵母键位取码。例如：也 ye、要 yao → yc、外 wai → wd。';
    else if (key === 'k' || key === 'l' || key === 'r' || key === 's' || key === 'x' || key === 'o') note = '这个键承载多个韵母，靠声母与词义自然区分，位置相同、并不冲突。';
    return '<aside class="card key-detail">' +
      '<div class="key-detail__top"><div class="keycap-large">' + key.toUpperCase() + '</div><div class="key-detail__name">' +
        '<div>' + (initials.length ? '<span class="role-tag role-tag--initial">声母</span> ' : '') + (finals.length ? '<span class="role-tag">韵母</span>' : '') + '</div>' +
        '<h2>' + esc(keyRolesSummary(key)) + '</h2>' +
        '<p>' + (meta ? esc(meta.name) : '') + ' · 按字母或点击键帽查看</p>' +
      '</div></div>' +
      '<div class="key-detail__list">' + rows.join('') + '</div>' +
      '<p class="key-detail__note">' + esc(note) + '</p>' +
    '</aside>';
  }

  function renderKeymap(state) {
    const selectedKey = (state.ui.previewKey && S.ALL_KEYS.includes(state.ui.previewKey)) ? state.ui.previewKey : 'l';
    const mnemonic = S.getMnemonic();
    const lines = mnemonic.official.split('。').filter((x) => x.trim().length);
    const zeroExamples = S.getZeroExamples();
    const ywExamples = S.YW_EXAMPLES.filter((ex) => ['也', '要', '有', '用', '外', '万', '王', '文', '鱼', '月', '元', '云'].includes(ex.char));
    const groupsHtml = S.FINAL_GROUPS.map((group) => {
      const cells = group.finals.map((final) => {
        const key = S.FINAL_TO_KEY[final];
        const ex = S.getFinalExample(final);
        return '<button type="button" class="final-cell' + (key === selectedKey ? ' is-active' : '') + '" data-action="keymap-select" data-key="' + key + '">' +
          '<span class="final-cell__key">' + key.toUpperCase() + '</span><span class="final-cell__final">' + esc(final) + '</span><span class="final-cell__example">' + (ex ? esc(ex.char) + ' ' + esc(ex.pinyin) : '') + '</span></button>';
      }).join('');
      return '<div class="final-group"><div class="final-group__head">' + group.label + '<span>' + group.finals.length + '</span></div><div class="final-grid">' + cells + '</div></div>';
    }).join('');
    const initialChips = S.ALL_INITIALS.map((initial) => '<span class="rule-chip"><b>' + esc(initial) + '</b> → <em>' + esc(S.INITIAL_TO_KEY[initial].toUpperCase()) + '</em></span>').join('');
    const zeroChips = zeroExamples.map((ex) => '<span class="zero-item"><b>' + esc(ex.char) + '</b> ' + esc(zeroTone(ex)) + '<code>' + esc(ex.code) + '</code></span>').join('');
    const ywChips = ywExamples.map((ex) => '<span class="rule-chip"><b>' + esc(ex.char) + '</b> ' + esc(ex.pinyin) + ' → <em>' + esc(ex.code) + '</em></span>').join('');
    return '<div class="page keymap-page">' +
      '<header class="page-head">' +
        '<div class="page-head__main">' +
          '<div class="eyebrow"><span class="eyebrow__line"></span>键位速查 · Xiaohe Layout</div>' +
          '<h1 class="hero-title">一张图，记住<span class="hero-title__accent">所有键位</span>。</h1>' +
          '<p class="hero-sub">小鹤双拼把每个音节压成两键：第一键声母，第二键韵母。点键帽或按字母，查看它承载的声母、韵母和例字。</p>' +
        '</div>' +
        '<div class="page-head__aside">' + todayStamp() +
          '<button type="button" class="btn btn--ink" data-action="nav" data-view="practice">' + S.icon('target', { size: 15 }) + '去练韵母</button>' +
        '</div>' +
      '</header>' +
      '<section class="mnemonic-card card">' +
        '<div class="mnemonic-card__main"><div class="mnemonic-card__label">小鹤口诀 · 官方版</div><div class="mnemonic-lines">' +
          lines.map((line) => '<span>' + esc(line) + '。</span>').join('<br>') +
        '</div></div>' +
        '<p class="mnemonic-note">口诀取每句首字记键：秋 q→iu、闱 w→ei、软 r→uan、月 t→üe。V 键管 ü（女 nǚ→nv）；j/q/x/y 后的 ü 按拼音写 u，如鱼 yu。</p>' +
      '</section>' +
      '<div class="keymap-layout">' +
        '<section class="card keymap-main">' +
          '<div class="keymap-main__head"><div><span class="section-kicker">全键盘</span><h2 class="section-title">26 个字母，26 个韵母位</h2></div><span class="keymap-main__hint">' + S.icon('info', { size: 13 }) + '按字母或点键帽查看 · 小屏可左右滑动</span></div>' +
          renderKeyboard({ labelsMode: 'combined', modeClass: 'combined', selectedKey, fingers: true, interactive: true }) +
          '<div class="finger-legend">' + Object.keys(S.FINGER_META).map((id) => '<span><span class="finger-dot" style="--dot:' + S.FINGER_META[id].color + '"></span>' + esc(S.FINGER_META[id].short) + '</span>').join('') + '</div>' +
          '<div class="keyboard-legend"><span class="keyboard-legend__hint">键帽上的小字是韵母；右上角 zh / ch / sh 是特殊声母</span><span>键盘上方色条表示建议指法</span></div>' +
        '</section>' +
        keyDetailHtml(selectedKey) +
      '</div>' +
      '<div class="keymap-tables">' +
        '<section class="card final-table-card">' +
          '<div class="table-card__head"><div><span class="section-kicker">韵母全表</span><h2>34 个单键韵母</h2></div><span>另：er → er（特殊零声母）</span></div>' +
          groupsHtml +
        '</section>' +
        '<section class="card rules-card">' +
          '<div class="table-card__head"><div><span class="section-kicker">规则速查</span><h2>声母 · 零声母 · y / w</h2></div></div>' +
          '<div class="rule-block"><h3><span class="num">1</span>23 个声母</h3><p class="rule-text">zh、ch、sh 分别落在 <code>V</code>、<code>I</code>、<code>U</code>；其余声母就用它自己的字母。y、w 也作声母处理。</p><div class="rule-chips">' + initialChips + '</div></div>' +
          '<div class="rule-block"><h3><span class="num">2</span>零声母</h3><p class="rule-text">没有声母的音节：单字母重复（<code>a → aa</code>、<code>o → oo</code>、<code>e → ee</code>）；双字母照写（<code>ai</code>、<code>an</code>、<code>er</code>…）；三字母用首字母 + 韵母键（<code>ang → ah</code>、<code>eng → eg</code>）。</p><div class="zero-grid">' + zeroChips + '</div></div>' +
          '<div class="rule-block"><h3><span class="num">3</span>y / w 开头</h3><p class="rule-text">y、w 作声母，后面的部分照常取韵母键。例如：<code>要 yao → yc</code>、<code>外 wai → wd</code>、<code>月 yue → yt</code>；<code>爱 ai</code> 是零声母，直接输入 <code>ai</code>，不是 <code>ad</code>。</p><div class="rule-chips">' + ywChips + '</div></div>' +
          '<div class="rule-block"><h3><span class="num">4</span>ü 与 er</h3><p class="rule-text"><code>ü</code> 在 n、l 后写作 <code>v</code>（女 nü → nv、绿 lü → lv）；j、q、x、y 后的 ü 按拼音写作 <code>u</code>（句 ju、去 qu、需 xu、鱼 yu；部分输入法兼容 jv/qv/xv/yv）。<code>üe</code> 在 T 键，<code>ün</code> 在 Y 键，<code>üan</code> 在 R 键。<code>er</code> 是特殊的零声母音节，直接输入 <code>er</code>，不参与单键韵母练习。</p></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 训练报告 ---------- */
  function formatHeatRoleLabel(role) {
    if (role === 'initial') return '声母位';
    if (role === 'final') return '韵母位';
    if (role === 'zero') return '零声母位';
    return '全部键位';
  }

  function heatData(report, role, metric) {
    let stats = report.keyStats;
    if (role === 'initial') stats = report.initialStats;
    else if (role === 'final') stats = report.finalStats;
    else if (role === 'zero') stats = report.zeroStats;
    let max = 0;
    let attempts = 0;
    let errors = 0;
    let covered = 0;
    S.ALL_KEYS.forEach((key) => {
      const s = stats[key];
      if (s && s.attempts > 0) {
        covered += 1;
        attempts += s.attempts;
        errors += s.errors;
        max = Math.max(max, s.attempts);
      }
    });
    function heatClass(key) {
      const s = stats[key];
      if (!s || !s.attempts) return 'heat-none';
      if (metric === 'volume') {
        const ratio = s.attempts / Math.max(1, max);
        if (ratio <= 0.25) return 'heat-1';
        if (ratio <= 0.5) return 'heat-2';
        if (ratio <= 0.75) return 'heat-3';
        return 'heat-4';
      }
      const rate = s.errors / s.attempts;
      if (rate === 0) return 'heat-1';
      if (rate <= 0.06) return 'heat-2';
      if (rate <= 0.15) return 'heat-3';
      if (rate <= 0.28) return 'heat-4';
      return 'heat-5';
    }
    function heatTitle(key) {
      const s = stats[key] || { attempts: 0, errors: 0 };
      const roleText = formatHeatRoleLabel(role);
      const mapping = role === 'initial'
        ? ((S.INITIALS_BY_KEY[key] || []).length ? '声母 ' + S.keyInitialsLabel(key) : '无对应声母')
        : (role === 'final' ? '韵母 ' + S.keyFinalsLabel(key) : '韵母 ' + S.keyFinalsLabel(key));
      if (!s.attempts) return key.toUpperCase() + ' · ' + mapping + ' · 暂无数据';
      const rate = s.errors / s.attempts;
      return key.toUpperCase() + ' · ' + mapping + ' · ' + roleText + '练习 ' + s.attempts + ' 次 · 错误 ' + s.errors + ' 次 · 错误率 ' + Math.round(rate * 100) + '%';
    }
    return { stats, max, attempts, errors, covered, heatClass, heatTitle, roleLabel: formatHeatRoleLabel(role) };
  }

  function weakList(report) {
    const combined = [];
    (report.weakFinal || []).forEach((w) => combined.push(Object.assign({}, w, { role: 'final', label: S.keyFinalsLabel(w.key) })));
    (report.weakInitial || []).forEach((w) => combined.push(Object.assign({}, w, { role: 'initial', label: S.keyInitialsLabel(w.key) })));
    combined.sort((a, b) => b.rate - a.rate || b.errors - a.errors || b.attempts - a.attempts || a.key.localeCompare(b.key));
    return combined.slice(0, 5);
  }

  function renderMemoryArchive(state) {
    if (!window.XHMemory) return '';
    const summary = window.XHMemory.archiveSummary(state.memoryArchive, state.memoryDeckSize);
    if (!summary.hasData) return '';
    const cardRows = summary.cards.map((c) => {
      const acc = c.done ? (c.firstTry / c.done) * 100 : 0;
      return '<tr>' +
        '<td><kbd>' + esc((c.key || '').toUpperCase()) + '</kbd></td>' +
        '<td><span class="memory-archive-syllable"><b>' + esc(c.finalLabel || c.final || '') + '</b></span></td>' +
        '<td>' + c.done + ' 次</td>' +
        '<td class="' + (acc < 80 ? 'is-low' : '') + '">' + accuracyText(acc, 0) + '</td>' +
        '<td>' + (c.wrongCount || 0) + ' 次 / <strong>' + (c.weight || 1) + '</strong></td>' +
        '<td>' + memoryTimeText(c.done ? c.totalMs / c.done : 0) + '</td>' +
        '<td>' + memoryTimeText(c.lastMs) + '</td>' +
        '<td class="session-time">' + esc(S.formatRelativeDate(c.lastAt)) + '</td>' +
      '</tr>';
    }).join('');
    const sentenceRows = summary.sentences.map((s) => {
      const acc = s.units ? (s.firstTryUnits / s.units) * 100 : 0;
      return '<div class="memory-archive-sentence"><span>' + esc(s.text || '') + '</span><small>' + s.done + ' 次 · 首答 ' + accuracyText(acc, 0) + ' · 平均 ' + memoryTimeText(s.done ? s.totalMs / s.done : 0) + '</small></div>';
    }).join('');
    return '<section class="card report-card memory-archive-card">' +
      '<div class="report-section-head">' +
        '<div><span class="section-kicker">记忆卡存档</span><h2>记住的每一个键位</h2></div>' +
        '<div class="memory-archive-meta">已练 <strong>' + summary.cardsPracticed + '</strong> / ' + (summary.deckSize || '—') + ' 张键位卡（34 韵母） · 错题本 <strong>' + (summary.wrongBookCount || 0) + '</strong> 张 / ' + (summary.wrongBookTotal || 0) + ' 次 · 句子 <strong>' + summary.sentenceDone + '</strong> 句</div>' +
      '</div>' +
      '<div class="memory-archive-stats">' +
        '<div><span>卡片首答正确率</span><strong>' + accuracyText(summary.cardAccuracy, 0) + '</strong></div>' +
        '<div><span>平均每张用时</span><strong>' + esc(memoryTimeText(summary.averageMs)) + '</strong></div>' +
        '<div><span>累计卡片完成</span><strong>' + summary.cardsDone + '<small> 次</small></strong></div>' +
        '<div><span>错题本 / 总权重</span><strong>' + (summary.wrongBookCount || 0) + ' 张<small> · ' + (summary.wrongBookTotal || 0) + ' 次</small></strong></div>' +
        '<div><span>句子首答正确率</span><strong>' + accuracyText(summary.sentenceAccuracy, 0) + '</strong></div>' +
      '</div>' +
      '<div class="memory-archive-table-wrap"><table class="session-table memory-archive-table"><thead><tr><th>键位</th><th>韵母</th><th>练过</th><th>首答正确率</th><th>错题 / 权重</th><th>平均用时</th><th>上次用时</th><th>上次练习</th></tr></thead><tbody>' + cardRows + '</tbody></table></div>' +
      (sentenceRows ? '<div class="memory-archive-sentences"><div class="memory-archive-sentences__label">记忆句子记录（' + summary.sentences.length + ' / ' + (window.XHMemory ? window.XHMemory.SENTENCE_BANK.length : 0) + ' 句）</div>' + sentenceRows + '</div>' : '') +
      '<p class="result-note">键位卡首答正确率按第一次输入是否答对计算（输入全部韵母或按键均可）；“错题 / 权重”来自错题本：每错一次权重 +1，练习与句子里都会累计，权重越高之后越容易被抽到。清空训练历史不会删除这里，可在设置中单独清空记忆卡存档。</p>' +
    '</section>';
  }

  function renderReport(state) {
    const report = ST.computeReport(state.history);
    const memSummary = window.XHMemory
      ? window.XHMemory.archiveSummary(state.memoryArchive, state.memoryDeckSize)
      : { hasData: false };
    const head = '<header class="page-head">' +
      '<div class="page-head__main">' +
        '<div class="eyebrow"><span class="eyebrow__line"></span>训练报告 · 数据只保存在本机</div>' +
        '<h1 class="hero-title">每一次敲击，<span class="hero-title__accent">都算数</span>。</h1>' +
        '<p class="hero-sub">看清正确率背后的键位，找到真正拖慢你的那几个键。报告汇总了全部练习记录，包括错键和每一次正确率。</p>' +
      '</div>' +
      '<div class="page-head__aside">' + todayStamp() +
        '<button type="button" class="btn btn--ink" data-action="nav" data-view="practice">' + S.icon('target', { size: 15 }) + '去练习</button>' +
      '</div>' +
    '</header>';

    if (!state.history.length && !memSummary.hasData) {
      return '<div class="page report-page">' + head +
        '<section class="card empty-state">' +
          '<div class="empty-state__seal">初</div>' +
          '<h2>空白的一页，正好起笔。</h2>' +
          '<p>完成第一组练习后，这里会出现你的速度、正确率、最佳记录，以及一张标出弱键的键位热力图。</p>' +
          '<button type="button" class="btn btn--primary" data-action="nav" data-view="practice">' + S.icon('target', { size: 15 }) + '开始第一次练习</button>' +
        '</section>' +
      '</div>';
    }

    const duration = durationMetric(report.totalSec);
    const role = state.ui.reportRole || 'all';
    const metric = state.ui.reportHeat || 'error';
    const heat = heatData(report, role, metric);
    const weak = weakList(report);
    const weakFinal = report.weakFinal || [];
    const weakInitial = report.weakInitial || [];
    const bestModes = ['final', 'initial', 'char', 'article', 'memory'];
    const bestLabels = { final: '韵母最佳', initial: '声母最佳', char: '单字最佳', article: '文章最佳', memory: '记忆卡最佳' };
    const recentRows = state.history.slice(0, 10).map((h) => {
      const meta = S.MODE_META[h.mode] || S.MODE_META.final;
      let scopeText = h.articleTitle || h.scopeLabel || '—';
      if (h.chapterTitle) scopeText += ' · 第 ' + ((Number(h.chapterIndex) || 0) + 1) + ' 章 ' + h.chapterTitle;
      if (h.mode === 'memory' && h.memory && h.memory.sentencesDone) scopeText += ' · 句子 ' + h.memory.sentencesDone;
      return '<tr>' +
        '<td class="session-time">' + esc(S.formatRelativeDate(h.ts)) + '</td>' +
        '<td><span class="session-mode"><span class="mode-dot mode-dot--' + h.mode + '"></span>' + esc(h.modeLabel || meta.label) + '</span></td>' +
        '<td class="session-scope-cell" title="' + esc(scopeText) + '">' + esc(scopeText) + '</td>' +
        '<td>' + (h.completed || 0) + ' ' + esc(meta.unit) + '</td>' +
        '<td class="session-acc' + ((Number(h.accuracy) || 0) < 80 ? ' is-low' : '') + '">' + accuracyText(h.accuracy, 0) + '</td>' +
        '<td><span class="session-speed">' + speedText(h.speed) + '<small>' + esc(h.speedUnit || meta.speedUnit) + '</small></span></td>' +
      '</tr>';
    }).join('');

    return '<div class="page report-page">' + head +
      '<div class="stat-grid">' +
        '<div class="card stat-card"><div class="stat-card__label">' + S.icon('clock', { size: 13 }) + '累计练习时长</div><div class="stat-card__value">' + esc(duration.value) + '<small>' + esc(duration.unit) + '</small></div><div class="stat-card__sub">' + report.sessionCount + ' 次练习 · 共练了 ' + report.practiceDays + ' 天</div></div>' +
        '<div class="card stat-card"><div class="stat-card__label">' + S.icon('target', { size: 13 }) + '累计完成</div><div class="stat-card__value">' + report.totalCompleted + '<small>次</small></div><div class="stat-card__sub">' + report.totalPrompts + ' 题 · ' + report.totalChars + ' 字' + (report.totalCards ? ' · ' + report.totalCards + ' 卡' : '') + '</div></div>' +
        '<div class="card stat-card"><div class="stat-card__label">' + S.icon('check', { size: 13 }) + '平均正确率</div><div class="stat-card__value">' + esc(accuracyText(report.avgAccuracy, 1)) + '</div><div class="stat-card__sub">按第一次按键即正确计算</div></div>' +
        '<div class="card stat-card"><div class="stat-card__label">' + S.icon('bolt', { size: 13 }) + '连续练习</div><div class="stat-card__value">' + report.streak + '<small>天</small></div><div class="stat-card__sub">' + (report.today.sessions ? '今天已练 ' + report.today.sessions + ' 次，保持住' : '今天还没练，续上这一天') + '</div></div>' +
      '</div>' +
      '<div class="best-strip">' +
        bestModes.map((m) => {
          const meta = S.MODE_META[m];
          const best = report.bestSpeeds[m];
          return '<div class="best-item"><div class="best-item__label">' + (bestLabels[m] || meta.label) + '</div>' +
            (best ? '<div class="best-item__value">' + speedText(best.speed) + '<small>' + esc(best.unit || meta.speedUnit) + '</small></div>' : '<div class="best-item__value best-item__value--empty">—</div>') + '</div>';
        }).join('') +
      '</div>' +
      renderMemoryArchive(state) +
      '<section class="card report-card">' +
        '<div class="report-section-head">' +
          '<div><span class="section-kicker">键位热力图</span><h2>哪些键，还在绊你？</h2></div>' +
          '<div class="heat-controls">' +
            '<div class="segmented" role="group" aria-label="统计范围">' +
              [['all', '全部'], ['initial', '声母'], ['final', '韵母'], ['zero', '零声母']].map(([id, label]) => '<button type="button" class="' + (role === id ? 'is-active' : '') + '" data-action="set-report-role" data-role="' + id + '">' + label + '</button>').join('') +
            '</div>' +
            '<div class="segmented" role="group" aria-label="热力指标">' +
              '<button type="button" class="' + (metric === 'error' ? 'is-active' : '') + '" data-action="set-report-metric" data-metric="error">错误率</button>' +
              '<button type="button" class="' + (metric === 'volume' ? 'is-active' : '') + '" data-action="set-report-metric" data-metric="volume">练习量</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        renderKeyboard({ labelsMode: 'combined', modeClass: 'report', interactive: false, fingers: false, heatClass: heat.heatClass, heatTitle: heat.heatTitle }) +
        '<div class="heat-summary">' +
          '<div class="heat-key-stats"><span>' + esc(heat.roleLabel) + '</span><span>练习 <strong>' + heat.attempts + '</strong> 次</span><span>错误 <strong>' + heat.errors + '</strong> 次</span>' + (heat.attempts ? '<span>错误率 <strong>' + Math.round((heat.errors / heat.attempts) * 100) + '%</strong></span>' : '') + '<span>覆盖 <strong>' + heat.covered + ' / 26</strong> 键</span></div>' +
          '<div class="heat-legend"><span>' + (metric === 'error' ? '错误率低' : '练习量少') + '</span><span class="heat-legend__bar' + (metric === 'volume' ? ' heat-legend__bar--volume' : '') + '"></span><span>' + (metric === 'error' ? '高' : '多') + '</span><span class="heat-legend--no-data"><span class="heat-legend__swatch"></span>暂无数据</span></div>' +
        '</div>' +
      '</section>' +
      '<div class="report-grid">' +
        '<section class="card report-card weak-card" style="margin-bottom:0">' +
          '<div class="panel-head"><h2>弱键提醒</h2><span>错误率优先</span></div>' +
          (weak.length
            ? '<div class="weak-list">' + weak.map((w) => '<div class="weak-item">' +
                '<div class="weak-key">' + w.key.toUpperCase() + '</div>' +
                '<div class="weak-info"><strong><span class="role-tag' + (w.role === 'initial' ? ' role-tag--initial' : '') + '">' + (w.role === 'initial' ? '声母' : '韵母') + '</span>' + esc(w.label) + '</strong><small>尝试 ' + w.attempts + ' 次 · 错误 ' + w.errors + ' 次 · 正确率 ' + Math.round(w.accuracy * 100) + '%</small></div>' +
                '<div class="weak-rate">' + Math.round(w.rate * 100) + '%<small>错误率</small></div>' +
              '</div>').join('') + '</div>' +
              '<div class="weak-actions">' +
                (weakFinal.length ? '<button type="button" class="btn btn--primary btn--small" data-action="practice-weak" data-role="final">' + S.icon('target', { size: 13 }) + '专练韵母弱键</button>' : '') +
                (weakInitial.length ? '<button type="button" class="btn btn--ghost btn--small" data-action="practice-weak" data-role="initial">' + S.icon('bolt', { size: 13 }) + '专练声母弱键</button>' : '') +
              '</div>'
            : '<div class="weak-empty"><strong>没有明显弱键</strong>目前没有需要单独加练的键位，保持手感就好。</div>') +
        '</section>' +
        '<section class="card report-card recent-card" style="margin-bottom:0">' +
          '<div class="panel-head"><h2>最近练习</h2><span>最近 ' + Math.min(10, state.history.length) + ' 次</span></div>' +
          '<div class="recent-table-wrap"><table class="session-table"><thead><tr><th>时间</th><th>模式</th><th>内容</th><th>完成</th><th>正确率</th><th>速度</th></tr></thead><tbody>' + recentRows + '</tbody></table></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 设置 / 导入 / 确认 ---------- */
  function renderSwitch(setting, value, label) {
    return '<button type="button" class="switch' + (value ? ' is-on' : '') + '" role="switch" aria-checked="' + (value ? 'true' : 'false') + '" aria-label="' + esc(label) + '" data-action="toggle-setting" data-setting="' + setting + '"></button>';
  }

  function renderSettingsModal(state) {
    const s = state.settings;
    const memSummary = window.XHMemory ? window.XHMemory.archiveSummary(state.memoryArchive, state.memoryDeckSize) : { hasData: false };
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal--settings" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">' +
        '<div class="modal-head"><div><span class="modal-kicker">偏好设置</span><h2 id="settingsTitle">让练习更顺手</h2></div><button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭设置">' + S.icon('x', { size: 18 }) + '</button></div>' +
        '<div class="modal-body">' +
          '<section class="setting-group">' +
            '<h3>练习</h3>' +
            '<div class="setting-row"><div class="setting-row__text"><strong>键位提示</strong><p>在练习时显示键盘上的韵母、声母以及当前编码的字母。关掉它，就进入只看拼音的盲打模式。</p></div><div class="setting-row__control">' + renderSwitch('hints', s.hints, '键位提示') + '</div></div>' +
            '<div class="setting-row"><div class="setting-row__text"><strong>指法提示</strong><p>在题目下方标出建议使用的指头，帮助建立正确的击键手指记忆。</p></div><div class="setting-row__control">' + renderSwitch('fingerHint', s.fingerHint, '指法提示') + '</div></div>' +
            '<div class="setting-row"><div class="setting-row__text"><strong>按键音效</strong><p>正确、错误与完成时的轻提示音。首次按键后才会启用声音。</p></div><div class="setting-row__control">' + renderSwitch('sound', s.sound, '按键音效') + '</div></div>' +
            '<div class="setting-row"><div class="setting-row__text"><strong>答错时</strong><p>只作用于韵母 / 声母单键练习；单字和文章始终需要把当前键按对。</p></div><div class="setting-row__control"><div class="segmented segmented--sm"><button type="button" class="' + (s.errorMode === 'correct' ? 'is-active' : '') + '" data-action="set-error-mode" data-value="correct">重按正确键</button><button type="button" class="' + (s.errorMode === 'skip' ? 'is-active' : '') + '" data-action="set-error-mode" data-value="skip">自动跳过</button></div></div></div>' +
          '</section>' +
          '<section class="setting-group">' +
            '<h3>外观</h3>' +
            '<div class="setting-row"><div class="setting-row__text"><strong>界面主题</strong><p>宣纸是明亮的暖色纸感；墨夜适合晚上或低光环境。</p></div><div class="setting-row__control"><div class="segmented segmented--sm"><button type="button" class="' + (s.theme === 'light' ? 'is-active' : '') + '" data-action="set-theme" data-value="light">' + S.icon('sun', { size: 12 }) + ' 宣纸</button><button type="button" class="' + (s.theme === 'dark' ? 'is-active' : '') + '" data-action="set-theme" data-value="dark">' + S.icon('moon', { size: 12 }) + ' 墨夜</button></div></div></div>' +
          '</section>' +
          '<section class="setting-group">' +
            '<h3>数据</h3>' +
            '<div class="setting-danger-row"><div class="setting-danger-row__text"><strong>清空训练记录</strong><p>删除全部历史、最佳成绩与弱键统计，文章进度不受影响。</p></div><button type="button" class="btn btn--ghost btn--small" data-action="ask-clear-history"' + (state.history.length ? '' : ' disabled') + '>清空记录</button></div>' +
            '<div class="setting-danger-row"><div class="setting-danger-row__text"><strong>清空导入文章</strong><p>删除你导入的 TXT 与对应进度，内置文章会保留。</p></div><button type="button" class="btn btn--ghost btn--small" data-action="ask-clear-articles"' + (state.userArticles.length ? '' : ' disabled') + '>清空文章</button></div>' +
            '<div class="setting-danger-row"><div class="setting-danger-row__text"><strong>清空记忆卡存档</strong><p>删除记忆卡的卡片熟练度、错题本与权重、用时、首答正确率与句子记录；训练报告中的历史记录不受影响。</p></div><button type="button" class="btn btn--ghost btn--small" data-action="ask-clear-memory"' + (memSummary.hasData ? '' : ' disabled') + '>清空存档</button></div>' +
            '<div class="setting-danger-row"><div class="setting-danger-row__text"><strong>恢复默认设置</strong><p>只重置键位提示、指法提示、音效、答错方式与主题，不会删除练习记录。</p></div><button type="button" class="btn btn--ghost btn--small" data-action="reset-settings">恢复默认</button></div>' +
          '</section>' +
          '<div class="about-box"><span class="seal">鹤</span><div><strong>鹤键 · 小鹤双拼练习</strong>版本 1.4.1 · 纯前端、离线可用。所有练习记录、文章、记忆卡存档与进度仅保存在本机（localStorage），不会上传。' + (state.storageOK === false ? '<br><span style="color:var(--danger)">当前浏览器禁用了本地存储，本次数据不会保存。</span>' : '') + '</div></div>' +
        '</div>' +
        '<div class="modal-foot">小提示：练习中按 <kbd class="inline-kbd">Esc</kbd> 可暂停；开始后敲下第一个字母键才会启动计时。</div>' +
      '</div>' +
    '</div>';
  }

  function renderImportModal() {
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal--import" role="dialog" aria-modal="true" aria-labelledby="importTitle">' +
        '<div class="modal-head"><div><span class="modal-kicker">导入文章</span><h2 id="importTitle">把喜欢的文字，拿来练手</h2></div><button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭导入窗口">' + S.icon('x', { size: 18 }) + '</button></div>' +
        '<form class="import-form" id="importForm" novalidate>' +
          '<!-- 导入即自动写入本机存档；正文与章节进度都不需要手动保存 -->' +
          '<div class="import-drop" id="importDrop">' +
            '<div class="import-drop__icon">' + S.icon('upload', { size: 19 }) + '</div>' +
            '<strong>把 TXT 拖到这里，或者</strong>' +
            '<button type="button" class="btn btn--ghost btn--small" data-action="pick-file">选择 TXT 文件</button>' +
            '<p>支持 UTF-8 / GBK / UTF-16 编码 · 不设字数上限，整本小说也可以<br>按“第X章 / 第X回 / 第X节 / Chapter N”等标题自动识别章节；导入即自动存档</p>' +
            '<div class="import-drop__file" id="importFileMeta"></div>' +
            '<input type="file" id="importFile" accept=".txt,text/plain" hidden>' +
          '</div>' +
          '<div class="field"><label for="importTitleInput">文章标题<span>可留空，默认使用文件名</span></label><input id="importTitleInput" type="text" maxlength="60" placeholder="例如：春 · 朱自清" autocomplete="off"></div>' +
          '<div class="field"><label for="importText">文章内容<span id="importCount">0 字符</span></label><textarea id="importText" spellcheck="false" placeholder="在这里粘贴文章，或从上方选择 TXT 文件…"></textarea></div>' +
          '<div class="import-chapter-hint" id="importChapterHint">章节识别：支持 第X章 / 第X回 / 第X节 / 序章 / Chapter N；识别到后可按章阅读跟打</div>' +
          '<div class="form-error" id="importError" hidden></div>' +
          '<div class="modal-actions" style="padding:18px 0 0"><button type="button" class="btn btn--ghost" data-action="close-modal">取消</button><button type="submit" class="btn btn--primary" id="importSubmit">' + S.icon('book', { size: 15 }) + '导入并自动存档</button></div>' +
        '</form>' +
      '</div>' +
    '</div>';
  }

  function renderConfirmModal(state) {
    const m = state.modal || {};
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal--confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">' +
        '<div class="confirm-icon">' + S.icon('trash', { size: 20 }) + '</div>' +
        '<h2 id="confirmTitle">' + esc(m.title || '确认操作') + '</h2>' +
        '<p>' + esc(m.message || '') + '</p>' +
        '<div class="modal-actions modal-actions--confirm">' +
          '<button type="button" class="btn btn--ghost" data-action="close-modal">取消</button>' +
          '<button type="button" class="btn btn--danger" data-action="confirm-action">' + esc(m.confirmLabel || '确认') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function memoryTimeText(ms) {
    const sec = Math.max(0, Number(ms) || 0) / 1000;
    if (sec < 60) return sec.toFixed(1) + ' 秒';
    return Math.floor(sec / 60) + ' 分 ' + Math.round(sec % 60) + ' 秒';
  }

  function memoryResultSections(r) {
    const mem = r.memory || {};
    const cards = Array.isArray(mem.cardRecords) ? mem.cardRecords : [];
    const sentences = Array.isArray(mem.sentenceRecords) ? mem.sentenceRecords : [];
    const partial = mem.sentencePartial || null;
    const firstTry = cards.filter((c) => c.firstTry).length;
    const chips = cards.map((c) => {
      const ask = c.hiddenRole === 'key' ? '键位' : '韵母';
      const errs = Math.max(0, Number(c.errors) || 0);
      const modeText = c.inputMode === 'text' ? '输入' : (c.inputMode === 'spell' ? '拼写' : '按键');
      return '<div class="memory-result-chip' + (c.firstTry ? ' is-first' : ' is-retry') + '">' +
        '<div class="memory-result-chip__word"><b>' + esc((c.key || '').toUpperCase()) + '</b><i>↔</i><b>' + esc(c.finalLabel || c.final || '') + '</b></div>' +
        '<div class="memory-result-chip__ask">问' + ask + ' · ' + modeText + '</div>' +
        '<div class="memory-result-chip__meta"><span>' + esc(memoryTimeText(c.elapsedMs)) + '</span><span>' + (c.firstTry ? '一次对' : '错 ' + errs + ' 次 · 已入错题本') + '</span></div>' +
      '</div>';
    }).join('');
    const reviewDone = cards.filter((c) => c.isReview).length;
    const newDone = cards.length - reviewDone;
    const sentenceRows = sentences.map((s) => {
      const total = Number(s.units) || 0;
      const acc = total ? (Number(s.firstTryUnits) / total) * 100 : 0;
      return '<div class="memory-sentence-result"><div class="memory-sentence-result__text">' + esc(s.text || '') + '</div>' +
        '<div class="memory-sentence-result__meta"><span>' + esc(memoryTimeText(s.elapsedMs)) + '</span><span>' + total + ' 字</span><span>首答 ' + accuracyText(acc, 0) + '</span><span>错误 ' + (Number(s.errors) || 0) + ' 次</span></div></div>';
    }).join('');
    const partialHtml = partial
      ? '<div class="memory-sentence-partial"><strong>句子未完成</strong><span>' + esc(partial.text || '') + '</span><small>已敲 ' + (Number(partial.completedUnits) || 0) + ' / ' + (Number(partial.totalUnits) || 0) + ' 字 · 未计入句子存档</small></div>'
      : '';
    const wrongKeys = Array.isArray(mem.wrongBookKeys) ? mem.wrongBookKeys : [];
    return '<div class="result-section memory-result-card">' +
      '<div class="result-section__head"><h3>本组卡片</h3><span>' + cards.length + ' 张 · 一次敲对 ' + firstTry + ' 张' + (wrongKeys.length ? ' · 错题本 +' + wrongKeys.length : '') + '</span></div>' +
      '<div class="memory-result-grid">' + chips + '</div>' +
      '<p class="result-note">每张卡的时间从第一次输入起算（输入全部韵母或按键都算）；复习卡不预看，双韵母键需要两个都打对，打完整第一个会自动锁定。答错会立即记入错题本（权重 +1），先看正确答案 3 秒，再回到同一张卡重打，答对才进下一张；最近 3 张不重复。</p>' +
    '</div>' +
    '<div class="result-section">' +
      '<div class="result-section__head"><h3>记忆句子</h3><span>' + sentences.length + ' 句完成' + (partial ? ' · 1 句进行中' : '') + '</span></div>' +
      (sentences.length ? '<div class="memory-sentence-results">' + sentenceRows + '</div>' : '<div class="memory-result-empty">还没有完成句子。每练 ' + (window.XHMemory ? window.XHMemory.SENTENCE_EVERY : 6) + ' 张，会用练过的韵母弹出一句。</div>') +
      partialHtml +
      '<p class="result-note">句子里每个字的韵母都来自前面练过的卡；句子里的错键也会按韵母计入对应键位的错题本与权重，句子记录同样保存用时与首答正确率。' +
        (cards.length ? ' 本组复习 ' + reviewDone + ' 张、新卡 ' + newDone + ' 张。' : '') +
      '</p>' +
    '</div>';
  }

  function renderResultModal(state) {
    const r = state.result;
    if (!r) return '';
    const isArticle = r.mode === 'article';
    const isMemory = r.mode === 'memory';
    const meta = S.MODE_META[r.mode] || S.MODE_META.final;
    const articleMode = isArticle;
    let title = '这一组，完成了。';
    if (isMemory) {
      title = r.accuracy >= 100 ? '全对，漂亮。' : '这一组，完成了。';
    } else if (r.mode === 'final' || r.mode === 'initial' || r.mode === 'char') {
      title = r.accuracy >= 100 ? '全对，漂亮。' : '这一组，完成了。';
    } else if (isArticle && r.chapterId) {
      if (r.bookCompleted) title = '这一本，读完了。';
      else if (r.articleCompleted) title = '这一章，练完了。';
      else title = '这一程，先到这里。';
    } else if (r.articleCompleted) {
      title = '这一篇，练完了。';
    } else {
      title = '这一程，先到这里。';
    }
    let metaLine;
    if (isArticle && r.chapterId) {
      const chapterNo = '第 ' + ((Number(r.chapterIndex) || 0) + 1) + ' / ' + (r.chapterCount || 0) + ' 章';
      const stateText = r.articleCompleted
        ? (r.bookCompleted ? '全书完成' : '本章完成')
        : '已练至 ' + (r.articleCurrentIndex || 0) + ' / ' + (r.articleTotal || 0) + ' 字';
      metaLine = meta.label + ' · 《' + (r.articleTitle || r.title || '文章') + '》· ' + chapterNo + '「' + (r.chapterTitle || '') + '」· ' + stateText + ' · ' + S.formatRelativeDate(r.ts);
    } else if (isArticle) {
      metaLine = meta.label + ' · 《' + (r.articleTitle || r.title || '文章') + '》 · ' + (r.articleCompleted ? '全篇完成' : '已练至 ' + (r.articleCurrentIndex || 0) + ' / ' + (r.articleTotal || 0) + ' 字') + ' · ' + S.formatRelativeDate(r.ts);
    } else {
      metaLine = meta.label + ' · ' + (r.scopeLabel || '') + ' · ' + S.formatRelativeDate(r.ts);
    }

    const mistakes = r.mistakes || [];
    let reviewHtml = '';
    if (mistakes.length) {
      if (r.mode === 'final' || r.mode === 'initial') {
        reviewHtml = '<div class="review-list">' + mistakes.slice(0, 12).map((m) => '<span class="review-chip review-chip--drill"><b>' + esc(m.text) + '</b><span>→</span><code>' + esc((m.code || '').toUpperCase()) + '</code></span>').join('') + '</div>';
      } else {
        reviewHtml = '<div class="review-list">' + mistakes.slice(0, 16).map((m) => '<span class="review-chip"><b>' + esc(m.char || '') + '</b><i>' + esc(m.pinyin || '') + '</i><code>' + esc((m.code || '').toUpperCase()) + '</code></span>').join('') + '</div>';
      }
      if (mistakes.length > (r.mode === 'final' || r.mode === 'initial' ? 12 : 16)) {
        reviewHtml += '<p class="result-note">还有 ' + (mistakes.length - (r.mode === 'final' || r.mode === 'initial' ? 12 : 16)) + ' 个，已一并记录。</p>';
      }
    } else {
      reviewHtml = '<div class="review-good">' + S.icon('check', { size: 16 }) + '<span>' + (isArticle ? '整段一次敲对，节奏很稳。' : '全部一次敲对，手感在线。') + '</span></div>';
    }

    const memoryHtml = isMemory ? memoryResultSections(r) : '';

    let actions = '';
    if (isArticle) {
      if (r.chapterId) {
        if (r.articleCompleted) {
          if (r.nextChapterId) {
            actions = '<button type="button" class="btn btn--primary" data-action="next-chapter" title="' + esc(r.nextChapterTitle || '下一章') + '">' + S.icon('play', { size: 15 }) + '下一章</button>' +
              '<button type="button" class="btn btn--ghost" data-action="retry-chapter">' + S.icon('rotate-ccw', { size: 14 }) + '重练本章</button>';
          } else {
            actions = '<button type="button" class="btn btn--primary" data-action="retry-chapter">' + S.icon('rotate-ccw', { size: 15 }) + '重练本章</button>';
          }
          actions += '<button type="button" class="btn btn--ghost" data-action="close-result">章节列表</button>';
        } else {
          actions = '<button type="button" class="btn btn--primary" data-action="resume-article">' + S.icon('play', { size: 15 }) + '继续本章</button>' +
            '<button type="button" class="btn btn--ghost" data-action="close-result">章节列表</button>';
        }
        actions += '<span class="result-actions__spacer"></span><button type="button" class="btn btn--quiet" data-action="close-result-report">查看报告 ' + S.icon('arrow-right', { size: 14 }) + '</button>';
      } else if (r.articleCompleted) {
        actions = '<button type="button" class="btn btn--primary" data-action="retry-article">' + S.icon('rotate-ccw', { size: 15 }) + '再练一次</button>' +
          '<button type="button" class="btn btn--ghost" data-action="close-result">返回文章库</button>';
        actions += '<span class="result-actions__spacer"></span><button type="button" class="btn btn--quiet" data-action="close-result-report">查看报告 ' + S.icon('arrow-right', { size: 14 }) + '</button>';
      } else {
        actions = '<button type="button" class="btn btn--primary" data-action="resume-article">' + S.icon('play', { size: 15 }) + '继续练习</button>' +
          '<button type="button" class="btn btn--ghost" data-action="close-result">返回文章库</button>';
        actions += '<span class="result-actions__spacer"></span><button type="button" class="btn btn--quiet" data-action="close-result-report">查看报告 ' + S.icon('arrow-right', { size: 14 }) + '</button>';
      }
    } else {
      actions = '<button type="button" class="btn btn--primary" data-action="retry-session">' + S.icon('rotate-ccw', { size: 15 }) + '再来一组</button>' +
        '<button type="button" class="btn btn--ghost" data-action="close-result">调整设置</button>' +
        '<span class="result-actions__spacer"></span><button type="button" class="btn btn--quiet" data-action="close-result-report">查看报告 ' + S.icon('arrow-right', { size: 14 }) + '</button>';
    }

    return '<div class="modal-backdrop modal-backdrop--result">' +
      '<div class="modal modal--result" role="dialog" aria-modal="true" aria-labelledby="resultTitle">' +
        '<div class="result-inner">' +
          '<button type="button" class="icon-btn result-close" data-action="close-result" aria-label="关闭结果">' + S.icon('x', { size: 18 }) + '</button>' +
          '<div class="result-seal">' + (isArticle && r.chapterId ? (r.bookCompleted ? '成书' : (r.articleCompleted ? '成章' : '日课')) : (isArticle && r.articleCompleted ? '成篇' : isMemory ? '忆' : '日课')) + '</div>' +
          '<div class="result-head"><span class="modal-kicker">' + (isArticle && r.chapterId ? (r.bookCompleted ? '全书完成' : (r.articleCompleted ? '章节完成' : '练习完成')) : (isArticle && r.articleCompleted ? '文章完成' : '练习完成')) + '</span><h2 id="resultTitle">' + esc(title) + '</h2><p>' + esc(metaLine) + '</p></div>' +
          '<div class="result-hero">' +
            '<div class="result-speed"><div class="result-speed__label">本次速度</div><div class="result-speed__value">' + speedText(r.speed) + '<small>' + esc(r.speedUnit || meta.speedUnit) + '</small></div></div>' +
            '<div class="result-metrics">' +
              '<div class="result-metric"><div class="result-metric__label">完成</div><div class="result-metric__value">' + r.completed + '<small>' + esc(meta.unit) + '</small></div></div>' +
              '<div class="result-metric"><div class="result-metric__label">用时</div><div class="result-metric__value">' + esc(S.formatDuration(r.durationSec)) + '</div></div>' +
              '<div class="result-metric"><div class="result-metric__label">正确率</div><div class="result-metric__value">' + accuracyText(r.accuracy, 1) + '</div></div>' +
              '<div class="result-metric"><div class="result-metric__label">最高连击</div><div class="result-metric__value">' + (r.bestCombo || 0) + '<small>次</small></div></div>' +
              '<div class="result-metric"><div class="result-metric__label">击键</div><div class="result-metric__value">' + (r.keystrokes || 0) + '<small>次</small></div></div>' +
              '<div class="result-metric"><div class="result-metric__label">击键 / 秒</div><div class="result-metric__value">' + (Number(r.kps) || 0).toFixed(1) + '<small>次/秒</small></div></div>' +
            '</div>' +
          '</div>' +
          (isMemory
            ? memoryHtml
            : '<div class="result-section"><div class="result-section__head"><h3>' + ((r.mode === 'final' || r.mode === 'initial') ? '本组易错' : '错字回顾') + '</h3><span>' + (mistakes.length ? '共 ' + mistakes.length + ' 个' : '') + '</span></div>' + reviewHtml + '</div>') +
          '<p class="result-note">' + (isMemory
            ? '正确率按键位卡第一次输入即正确计算（输入全部韵母或按键均可）；错题本、权重、每张卡用时与首答正确率已写入记忆卡存档。'
            : '正确率按第一次按键即正确计算；击键 / 秒包含纠错时多按的键。') + (r.saved === false ? ' 本地存储不可用，本次记录未保存。' : ' 本次记录已保存到训练报告。') + '</p>' +
          '<div class="result-actions">' + actions + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 汇总渲染 ---------- */
  function renderView(state) {
    if (state.view === 'practice') {
      if (state.session && state.session.mode !== 'article') return renderActiveDrill(state);
      return renderPracticeIdle(state);
    }
    if (state.view === 'articles') {
      if (state.session && state.session.mode === 'article') return renderArticleSession(state);
      return renderArticlesIdle(state);
    }
    if (state.view === 'keymap') return renderKeymap(state);
    if (state.view === 'report') return renderReport(state);
    return renderPracticeIdle(state);
  }

  function renderApp(state) {
    return renderSidebar(state) + '<main class="main" id="main">' + renderView(state) + '</main>';
  }

  function renderModal(state) {
    if (state.result) return renderResultModal(state);
    if (!state.modal) return '';
    if (state.modal.type === 'settings') return renderSettingsModal(state);
    if (state.modal.type === 'import') return renderImportModal(state);
    if (state.modal.type === 'confirm') return renderConfirmModal(state);
    return '';
  }

  window.XHUI = {
    renderApp,
    renderModal,
    sessionHud,
    renderSlots,
    readingHtml,
    previewDetailHtml,
    todayStamp,
    speedText,
    accuracyText,
    durationMetric,
    countHanzi,
    allArticles,
    selectedArticle,
    articleProgressInfo,
    buildParagraphsFallback,
    keyDetailHtml
  };
})();
