/* 鹤键 · 小鹤双拼练习 — 键位数据与通用工具（无依赖，file:// 可用） */
(function () {
  'use strict';

  const KEY_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
  ];

  const ALL_KEYS = KEY_ROWS.flat();

  /* 小鹤双拼：韵母 → 键位（34 个单键韵母；er 为零声母特例，不参与单键练习） */
  const FINAL_TO_KEY = {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', 'ü': 'v',
    ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q', ie: 'p', 'üe': 't',
    an: 'j', en: 'f', in: 'b', un: 'y', 'ün': 'y', ang: 'h', eng: 'g', ing: 'k', ong: 's',
    ia: 'x', iao: 'n', ian: 'm', iang: 'l', iong: 's', ua: 'x', uo: 'o', uai: 'k', uan: 'r', uang: 'l', 'üan': 'r'
  };

  const FINALS_BY_KEY = {
    q: ['iu'], w: ['ei'], e: ['e'], r: ['uan', 'üan'], t: ['üe'], y: ['un', 'ün'],
    u: ['u'], i: ['i'], o: ['o', 'uo'], p: ['ie'], a: ['a'], s: ['ong', 'iong'],
    d: ['ai'], f: ['en'], g: ['eng'], h: ['ang'], j: ['an'], k: ['ing', 'uai'],
    l: ['iang', 'uang'], z: ['ou'], x: ['ia', 'ua'], c: ['ao'], v: ['ui', 'ü'],
    b: ['in'], n: ['iao'], m: ['ian']
  };

  const FINAL_GROUPS = [
    { id: 'simple', label: '单韵母', finals: ['a', 'o', 'e', 'i', 'u', 'ü'] },
    { id: 'compound', label: '复韵母', finals: ['ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe'] },
    { id: 'nasal', label: '鼻韵母', finals: ['an', 'en', 'in', 'un', 'ün', 'ang', 'eng', 'ing', 'ong'] },
    { id: 'combined', label: '组合韵母', finals: ['ia', 'iao', 'ian', 'iang', 'iong', 'ua', 'uo', 'uai', 'uan', 'uang', 'üan'] }
  ];

  const ALL_FINALS = FINAL_GROUPS.flatMap((g) => g.finals);

  /* 23 个声母：zh/ch/sh 分别落在 v/i/u，y、w 作声母处理 */
  const INITIAL_TO_KEY = {
    b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l',
    g: 'g', k: 'k', h: 'h', j: 'j', q: 'q', x: 'x', r: 'r', z: 'z', c: 'c', s: 's',
    y: 'y', w: 'w', zh: 'v', ch: 'i', sh: 'u'
  };

  const INITIALS_BY_KEY = {
    a: [], b: ['b'], c: ['c'], d: ['d'], e: [], f: ['f'], g: ['g'], h: ['h'],
    i: ['ch'], j: ['j'], k: ['k'], l: ['l'], m: ['m'], n: ['n'], o: [], p: ['p'],
    q: ['q'], r: ['r'], s: ['s'], t: ['t'], u: ['sh'], v: ['zh'], w: ['w'], x: ['x'], y: ['y'], z: ['z']
  };

  const INITIAL_GROUPS = [
    { id: 'retroflex', label: '翘舌音', initials: ['zh', 'ch', 'sh'] },
    { id: 'flat', label: '平舌音', initials: ['z', 'c', 's'] },
    { id: 'other', label: '其余声母', initials: ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'y', 'w'] }
  ];

  const ALL_INITIALS = INITIAL_GROUPS.flatMap((g) => g.initials);

  const FINGER_OF_KEY = {
    q: 'L5', a: 'L5', z: 'L5',
    w: 'L4', s: 'L4', x: 'L4',
    e: 'L3', d: 'L3', c: 'L3',
    r: 'L2', f: 'L2', v: 'L2', t: 'L2', g: 'L2', b: 'L2',
    y: 'R2', h: 'R2', n: 'R2', u: 'R2', j: 'R2', m: 'R2',
    i: 'R3', k: 'R3',
    o: 'R4', l: 'R4',
    p: 'R5'
  };

  const FINGER_META = {
    L5: { name: '左手 · 小指', short: '左小指', color: '#b25e53' },
    L4: { name: '左手 · 无名指', short: '左无名指', color: '#bf804b' },
    L3: { name: '左手 · 中指', short: '左中指', color: '#b39a4f' },
    L2: { name: '左手 · 食指', short: '左食指', color: '#6d9877' },
    R2: { name: '右手 · 食指', short: '右食指', color: '#4f908b' },
    R3: { name: '右手 · 中指', short: '右中指', color: '#5e83a9' },
    R4: { name: '右手 · 无名指', short: '右无名指', color: '#8772a1' },
    R5: { name: '右手 · 小指', short: '右小指', color: '#a56884' }
  };

  const FINAL_EXAMPLES = {
    a: { char: '妈', pinyin: 'mā' },
    o: { char: '波', pinyin: 'bō' },
    e: { char: '哥', pinyin: 'gē' },
    i: { char: '米', pinyin: 'mǐ' },
    u: { char: '路', pinyin: 'lù' },
    'ü': { char: '女', pinyin: 'nǚ' },
    ai: { char: '海', pinyin: 'hǎi' },
    ei: { char: '飞', pinyin: 'fēi' },
    ui: { char: '贵', pinyin: 'guì' },
    ao: { char: '好', pinyin: 'hǎo' },
    ou: { char: '走', pinyin: 'zǒu' },
    iu: { char: '流', pinyin: 'liú' },
    ie: { char: '写', pinyin: 'xiě' },
    'üe': { char: '学', pinyin: 'xué' },
    an: { char: '看', pinyin: 'kàn' },
    en: { char: '人', pinyin: 'rén' },
    in: { char: '心', pinyin: 'xīn' },
    un: { char: '春', pinyin: 'chūn' },
    'ün': { char: '军', pinyin: 'jūn' },
    ang: { char: '忙', pinyin: 'máng' },
    eng: { char: '风', pinyin: 'fēng' },
    ing: { char: '星', pinyin: 'xīng' },
    ong: { char: '红', pinyin: 'hóng' },
    ia: { char: '家', pinyin: 'jiā' },
    iao: { char: '小', pinyin: 'xiǎo' },
    ian: { char: '天', pinyin: 'tiān' },
    iang: { char: '想', pinyin: 'xiǎng' },
    iong: { char: '熊', pinyin: 'xióng' },
    ua: { char: '花', pinyin: 'huā' },
    uo: { char: '火', pinyin: 'huǒ' },
    uai: { char: '快', pinyin: 'kuài' },
    uan: { char: '关', pinyin: 'guān' },
    uang: { char: '床', pinyin: 'chuáng' },
    'üan': { char: '全', pinyin: 'quán' }
  };

  const INITIAL_EXAMPLES = {
    b: { char: '爸', pinyin: 'bà' },
    p: { char: '跑', pinyin: 'pǎo' },
    m: { char: '妈', pinyin: 'mā' },
    f: { char: '飞', pinyin: 'fēi' },
    d: { char: '大', pinyin: 'dà' },
    t: { char: '天', pinyin: 'tiān' },
    n: { char: '你', pinyin: 'nǐ' },
    l: { char: '来', pinyin: 'lái' },
    g: { char: '哥', pinyin: 'gē' },
    k: { char: '看', pinyin: 'kàn' },
    h: { char: '好', pinyin: 'hǎo' },
    j: { char: '家', pinyin: 'jiā' },
    q: { char: '去', pinyin: 'qù' },
    x: { char: '小', pinyin: 'xiǎo' },
    zh: { char: '中', pinyin: 'zhōng' },
    ch: { char: '吃', pinyin: 'chī' },
    sh: { char: '书', pinyin: 'shū' },
    r: { char: '人', pinyin: 'rén' },
    z: { char: '走', pinyin: 'zǒu' },
    c: { char: '草', pinyin: 'cǎo' },
    s: { char: '三', pinyin: 'sān' },
    y: { char: '一', pinyin: 'yī' },
    w: { char: '我', pinyin: 'wǒ' }
  };

  const ZERO_INITIAL_EXAMPLES = [
    { pinyin: 'a', code: 'aa', char: '啊', tone: 'ā' },
    { pinyin: 'ai', code: 'ai', char: '爱', tone: 'ài' },
    { pinyin: 'an', code: 'an', char: '安', tone: 'ān' },
    { pinyin: 'ang', code: 'ah', char: '昂', tone: 'áng' },
    { pinyin: 'ao', code: 'ao', char: '奥', tone: 'ào' },
    { pinyin: 'e', code: 'ee', char: '鹅', tone: 'é' },
    { pinyin: 'ei', code: 'ei', char: '诶', tone: 'ēi' },
    { pinyin: 'en', code: 'en', char: '恩', tone: 'ēn' },
    { pinyin: 'eng', code: 'eg', char: '鞥', tone: 'ēng' },
    { pinyin: 'er', code: 'er', char: '而', tone: 'ér' },
    { pinyin: 'o', code: 'oo', char: '哦', tone: 'ó' },
    { pinyin: 'ou', code: 'ou', char: '欧', tone: 'ōu' }
  ];

  const YW_EXAMPLES = [
    { char: '也', pinyin: 'yě', code: 'ye' },
    { char: '要', pinyin: 'yào', code: 'yc' },
    { char: '有', pinyin: 'yǒu', code: 'yz' },
    { char: '眼', pinyin: 'yǎn', code: 'yj' },
    { char: '样', pinyin: 'yàng', code: 'yh' },
    { char: '用', pinyin: 'yòng', code: 'ys' },
    { char: '外', pinyin: 'wài', code: 'wd' },
    { char: '万', pinyin: 'wàn', code: 'wj' },
    { char: '王', pinyin: 'wáng', code: 'wh' },
    { char: '文', pinyin: 'wén', code: 'wf' },
    { char: '为', pinyin: 'wèi', code: 'ww' },
    { char: '我', pinyin: 'wǒ', code: 'wo' },
    { char: '五', pinyin: 'wǔ', code: 'wu' },
    { char: '一', pinyin: 'yī', code: 'yi' },
    { char: '鱼', pinyin: 'yú', code: 'yu' },
    { char: '月', pinyin: 'yuè', code: 'yt' },
    { char: '元', pinyin: 'yuán', code: 'yr' },
    { char: '云', pinyin: 'yún', code: 'yy' },
    { char: '英', pinyin: 'yīng', code: 'yk' }
  ];

  const MODE_META = {
    final: {
      id: 'final',
      tab: '韵母键位',
      label: '韵母键位',
      unit: '题',
      speedUnit: '题/分',
      eyebrow: '韵母专项',
      description: '34 个韵母，覆盖小鹤双拼全部韵母键位。看韵母、找按键、敲下去。',
      countLabel: '题'
    },
    initial: {
      id: 'initial',
      tab: '声母键位',
      label: '声母键位',
      unit: '题',
      speedUnit: '题/分',
      eyebrow: '声母专项',
      description: '23 个声母。特别注意 zh → V、ch → I、sh → U，其余声母就是它自己的字母。',
      countLabel: '题'
    },
    char: {
      id: 'char',
      tab: '单字全码',
      label: '单字全码',
      unit: '字',
      speedUnit: '字/分',
      eyebrow: '单字全码',
      description: '看汉字和拼音，敲出完整的两键编码：声母键 + 韵母键。',
      countLabel: '字'
    },
    memory: {
      id: 'memory',
      tab: '记忆卡',
      label: '记忆卡',
      unit: '卡',
      speedUnit: '卡/分',
      eyebrow: '记忆卡',
      description: '新卡先同时显示键位和全部韵母 3 秒（例：K ↔ ing / uai），随后随机藏起一半；复习卡不再预看，直接作答；作答时键帽小字和答案提示会隐藏。留下键位时在输入框里打出该键的全部韵母（两个都要对，打完整第一个自动锁定，不用打 /），留下韵母时按下对应的键。答错立即记入错题本，先看正确答案 3 秒，再回到同一张卡重打，答对才进下一张；错题之后按权重随机再出，最近 3 张不重复。',
      countLabel: '卡'
    },
    article: {
      id: 'article',
      tab: '文章练习',
      label: '文章练习',
      unit: '字',
      speedUnit: '字/分',
      eyebrow: '文章练习',
      description: '导入 TXT（也可以是一整本小说），自动识别“第X章 / 第X回 / 第X节 / Chapter N”等章节；按章选读，整章正文显示在阅读窗里，一边看小说一边逐字敲双拼。',
      countLabel: '字'
    }
  };

  const DEFAULT_SAMPLE = {
    id: 'fallback-sample',
    title: '小鹤双拼 · 音码速记',
    subtitle: '每个音节固定两键：声母一键，韵母一键。',
    category: '原创',
    text: '小鹤双拼把每个音节压成两键：声母一键，韵母一键。先记住韵母，再练声母，最后把两键连起来。\n初学者不必急着追求速度。看准韵母所在的键，让手指先慢下来，再慢慢快起来。\n每天练一小会儿，比一次练很久更有用。'
  };

  const MNEMONIC = {
    official: '秋闱软月云梳翅，松拥黛粉更航安。快莺两望奏夏蛙，撇草追鱼滨鸟眠。',
    note: 'a、e 与键同名；o 与 uo 同住 O 键；er 为零声母特例，直接输入 er。'
  };

  /* ---------- 通用工具 ---------- */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function shuffle(list, rng) {
    const arr = list.slice();
    const rand = rng || Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatClock(seconds, options) {
    const opts = options || {};
    let s = Number(seconds) || 0;
    s = opts.ceil ? Math.ceil(s) : Math.floor(s);
    s = Math.max(0, s);
    const m = Math.floor(s / 60);
    const rest = s % 60;
    return pad2(m) + ':' + pad2(rest);
  }

  function formatDuration(seconds) {
    let s = Math.max(0, Number(seconds) || 0);
    if (s < 60) return Math.round(s) + ' 秒';
    const total = Math.round(s);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const rest = total % 60;
    if (h > 0) return h + ' 小时 ' + m + ' 分';
    if (rest === 0) return m + ' 分钟';
    return m + ' 分 ' + pad2(rest) + ' 秒';
  }

  function formatMinutes(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    if (s < 60) return Math.max(1, Math.round(s)) + ' 秒';
    const m = s / 60;
    if (m >= 100) return Math.round(m) + ' 分钟';
    return (Math.round(m * 10) / 10).toString().replace(/\.0$/, '') + ' 分钟';
  }

  function formatNumber(n, digits) {
    const v = Number(n) || 0;
    return v.toLocaleString('zh-CN', {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits == null ? 1 : digits
    });
  }

  function formatPct(value, digits) {
    const d = digits == null ? 0 : digits;
    return (Math.round((Number(value) || 0) * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d) + '%';
  }

  function localDateKey(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function startOfLocalDay(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function formatRelativeDate(ts) {
    const d = new Date(ts);
    const now = new Date();
    const dayDiff = Math.round((startOfLocalDay(now.getTime()) - startOfLocalDay(d.getTime())) / 86400000);
    const time = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (dayDiff === 0) return '今天 ' + time;
    if (dayDiff === 1) return '昨天 ' + time;
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + time;
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }

  function dateKeyOf(ts) {
    return localDateKey(ts);
  }

  function getFinalExample(final) {
    const content = window.XH_CONTENT || {};
    const merged = Object.assign({}, FINAL_EXAMPLES, content.finalExamples || {});
    if (final === 'üe' && !merged['üe'] && merged.ue) return merged.ue;
    return merged[final] || null;
  }

  function getInitialExample(initial) {
    const content = window.XH_CONTENT || {};
    const merged = Object.assign({}, INITIAL_EXAMPLES, content.initialExamples || {});
    return merged[initial] || null;
  }

  function getZeroExamples() {
    const content = window.XH_CONTENT || {};
    return (content.zeroInitialExamples && content.zeroInitialExamples.length)
      ? content.zeroInitialExamples
      : ZERO_INITIAL_EXAMPLES;
  }

  function getMnemonic() {
    const content = window.XH_CONTENT || {};
    return (content.mnemonics && content.mnemonics.official)
      ? Object.assign({}, MNEMONIC, content.mnemonics)
      : MNEMONIC;
  }

  function getSamples() {
    const content = window.XH_CONTENT || {};
    return (content.samples && content.samples.length) ? content.samples : [DEFAULT_SAMPLE];
  }

  function getSingleChars() {
    const content = window.XH_CONTENT || {};
    return (content.singleChars && content.singleChars.length) ? content.singleChars : [];
  }

  function finalLabel(final) {
    return final === 'üe' ? 'üe' : final;
  }

  function keyFinalsLabel(key) {
    const finals = FINALS_BY_KEY[key] || [];
    return finals.join(' / ');
  }

  function keyInitialsLabel(key) {
    const initials = INITIALS_BY_KEY[key] || [];
    return initials.join(' / ');
  }

  function finalRoleLabel(key) {
    return keyFinalsLabel(key);
  }

  function initialRoleLabel(key) {
    return keyInitialsLabel(key);
  }

  /* ---------- 内联图标 ---------- */
  const ICON_PATHS = {
    target: '<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/><path d="M8 7.5h8M8 11h5"/>',
    keyboard: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.6"/><path d="M6 9.5h.01M9.5 9.5h.01M13 9.5h.01M16.5 9.5h.01M7.5 13h.01M11 13h.01M14.5 13h.01M18 13h.01M7.5 16h9" stroke-width="2.1"/>',
    chart: '<path d="M4 19V10M10 19V4M16 19v-7M21.5 19H2.5"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    volume: '<path d="M4 9.5h3L12 5v14l-5-4.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    'volume-off': '<path d="M4 9.5h3L12 5v14l-5-4.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.9M6.4 7.4A16 16 0 0 0 2.5 12S6 18 12 18c1.3 0 2.5-.3 3.6-.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    pause: '<rect x="7" y="5" width="3.4" height="14" rx="1.1" fill="currentColor" stroke="none"/><rect x="13.6" y="5" width="3.4" height="14" rx="1.1" fill="currentColor" stroke="none"/>',
    play: '<path d="M8.5 5.2L19 12 8.5 18.8z" fill="currentColor" stroke="none"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M4.5 12.6l4.8 4.8L19.5 6.8"/>',
    'arrow-left': '<path d="M19.5 12H4.5M11 5.5L4.5 12l6.5 6.5"/>',
    'arrow-right': '<path d="M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5"/>',
    upload: '<path d="M12 16V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15.5v3.6A1.4 1.4 0 0 0 5.4 20.5h13.2a1.4 1.4 0 0 0 1.4-1.4v-3.6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.8 7l.9 13h8.6l.9-13M10 11v5M14 11v5"/>',
    refresh: '<path d="M20 4.5v6.2h-6.2"/><path d="M19.2 10.7A8 8 0 1 0 20 15"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.2M12 7.6h.01" stroke-width="2.1"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v5.2l3.4 2"/>',
    bolt: '<path d="M13.4 2.5L5 13.2h6.2l-1.1 8.3L18.5 10h-6.2z"/>',
    spark: '<path d="M12 2.8l1.8 5.5 5.5 1.8-5.5 1.8L12 17.4l-1.8-5.5-5.5-1.8 5.5-1.8z"/><path d="M19 16.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>',
    'file-text': '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    'chevron-right': '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
    'chevron-down': '<path d="M5.5 9L12 15.5 18.5 9"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    flag: '<path d="M5 21V4M5 4h12l-2.2 4L17 12H5"/>',
    hand: '<path d="M8 12V5.8a1.4 1.4 0 0 1 2.8 0V11M10.8 11V4.8a1.4 1.4 0 0 1 2.8 0V11M13.6 11V6a1.4 1.4 0 0 1 2.8 0v8.6M16.4 10.5a1.4 1.4 0 0 1 2.8 0v4.7c0 3.4-2.4 5.8-5.8 5.8h-1.1c-2 0-3.2-.9-4.4-2.4l-3.4-4.1a1.5 1.5 0 0 1 2.2-2l1.3 1.2"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="M16 16l4.5 4.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    'rotate-ccw': '<path d="M4 4.5v6.2h6.2"/><path d="M4.8 10.7A8 8 0 1 1 4 15"/>'
  };

  function icon(name, options) {
    const opts = options || {};
    const size = opts.size || 18;
    const cls = opts.className ? ' ' + opts.className : '';
    const paths = ICON_PATHS[name] || ICON_PATHS.info;
    return '<svg class="icon' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }

  window.XHScheme = {
    KEY_ROWS,
    ALL_KEYS,
    FINAL_TO_KEY,
    FINALS_BY_KEY,
    FINAL_GROUPS,
    ALL_FINALS,
    INITIAL_TO_KEY,
    INITIALS_BY_KEY,
    INITIAL_GROUPS,
    ALL_INITIALS,
    FINGER_OF_KEY,
    FINGER_META,
    FINAL_EXAMPLES,
    INITIAL_EXAMPLES,
    ZERO_INITIAL_EXAMPLES,
    YW_EXAMPLES,
    MODE_META,
    DEFAULT_SAMPLE,
    MNEMONIC,
    getFinalExample,
    getInitialExample,
    getZeroExamples,
    getMnemonic,
    getSamples,
    getSingleChars,
    finalLabel,
    keyFinalsLabel,
    keyInitialsLabel,
    finalRoleLabel,
    initialRoleLabel,
    escapeHtml,
    clamp,
    uid,
    shuffle,
    pad2,
    formatClock,
    formatDuration,
    formatMinutes,
    formatNumber,
    formatPct,
    localDateKey,
    startOfLocalDay,
    dateKeyOf,
    formatRelativeDate,
    icon
  };
})();
