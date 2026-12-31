#!/usr/bin/env node
/**
 * tests/content-check.mjs — validate assets/js/content.js (window.XH_CONTENT).
 *
 * Run:  node tests/content-check.mjs
 *
 * Checks:
 *  1. exact XH_CONTENT shape; all 34 finals / 23 initials / 12 zero initials;
 *  2. every example's char + tone-marked pinyin agrees with pinyin-pro and with
 *     the Xiaohe mapping rules (initial key + final key = 2-key code);
 *  3. zero-initial examples follow the official rule (a→aa, o→oo, e→ee,
 *     ai/ei/ao/ou/an/en/er unchanged, ang→ah, eng→eg);
 *  4. articles: counts, paragraphing, punctuation, rare-char policy, and
 *     context polyphone readings (the readings are checked explicitly);
 *  5. singleChars: 350–500 unique common Hanzi, frequency order (hanziDB),
 *     all in 通用规范一级字表 + 1988《现代汉语常用字表》;
 *  6. mnemonic official text, mapping coverage in note/keyTips;
 *  7. if assets/js/pinyin-engine.js exists: cross-check every example and
 *     analyze() every article with the real engine (skipped when absent).
 *
 * pinyin-pro is read from tools/content-build/node_modules (installed there).
 */
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const BUILD_DIR = path.join(ROOT, 'tools', 'content-build');
const SOURCE_DIR = path.join(BUILD_DIR, 'sources');

/* ------------------------------------------------------------------ *
 * tiny test runner
 * ------------------------------------------------------------------ */
let passed = 0;
const failures = [];
const warnings = [];
let currentSection = '';
function section(name) {
  currentSection = name;
  console.log('\n== ' + name + ' ==');
}
function pass(msg) {
  passed++;
  console.log('  ok   ' + msg);
}
function info(msg) {
  console.log('  info ' + msg);
}
function warn(msg) {
  warnings.push(msg);
  console.log('  WARN ' + msg);
}
function fail(msg) {
  failures.push(currentSection + ': ' + msg);
  console.log('  FAIL ' + msg);
}
function check(cond, okMsg, failMsg) {
  if (cond) pass(okMsg);
  else fail(failMsg || okMsg);
  return !!cond;
}
function eq(actual, expected, label) {
  if (actual === expected) {
    pass(label);
    return true;
  }
  fail(label + ' — expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  return false;
}

/* ------------------------------------------------------------------ *
 * authoritative Xiaohe mapping (matches docs/xiaohe-spec.md / scheme.js)
 * ------------------------------------------------------------------ */
const FINAL_TO_KEY = {
  a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', 'ü': 'v',
  ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q', ie: 'p', 'üe': 't',
  an: 'j', en: 'f', in: 'b', un: 'y', 'ün': 'y', ang: 'h', eng: 'g', ing: 'k', ong: 's',
  ia: 'x', iao: 'n', ian: 'm', iang: 'l', iong: 's', ua: 'x', uo: 'o', uai: 'k', uan: 'r', uang: 'l', 'üan': 'r'
};
const FINAL_ORDER = ['a', 'o', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe', 'an', 'en', 'in', 'un', 'ün', 'ang', 'eng', 'ing', 'ong', 'ia', 'iao', 'ian', 'iang', 'iong', 'ua', 'uo', 'uai', 'uan', 'uang', 'üan'];
const INITIAL_TO_KEY = {
  b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l', g: 'g', k: 'k', h: 'h',
  j: 'j', q: 'q', x: 'x', r: 'r', z: 'z', c: 'c', s: 's', y: 'y', w: 'w', zh: 'v', ch: 'i', sh: 'u'
};
const INITIAL_ORDER = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w'];
const ZERO_CODES = { a: 'aa', o: 'oo', e: 'ee', ai: 'ai', ei: 'ei', ao: 'ao', ou: 'ou', an: 'an', en: 'en', er: 'er', ang: 'ah', eng: 'eg' };
const ZERO_ORDER = ['a', 'ai', 'an', 'ang', 'ao', 'e', 'ei', 'en', 'eng', 'er', 'o', 'ou'];
const MNEMONIC_OFFICIAL = '秋闱软月云梳翅，松拥黛粉更航安。快莺两望奏夏蛙，撇草追鱼滨鸟眠。';
/* expected key for each mnemonic character (official two-line mnemonic; 鱼 hints
 * the ü key position — its own code is yu, not yv; see the canonical ü rule). */
const MNEMONIC_HINTS = {
  秋: 'q', 闱: 'w', 软: 'r', 月: 't', 云: 'y', 梳: 'u', 翅: 'i',
  松: 's', 拥: 's', 黛: 'd', 粉: 'f', 更: 'g', 航: 'h', 安: 'j',
  快: 'k', 莺: 'k', 两: 'l', 望: 'l', 奏: 'z', 夏: 'x', 蛙: 'x',
  撇: 'p', 草: 'c', 追: 'v', 鱼: 'v', 滨: 'b', 鸟: 'n', 眠: 'm'
};

const KEYS_BY_FINAL = {};
for (const [final, key] of Object.entries(FINAL_TO_KEY)) (KEYS_BY_FINAL[key] ||= []).push(final);
const INITIALS_BY_KEY = {};
for (const [initial, key] of Object.entries(INITIAL_TO_KEY)) (INITIALS_BY_KEY[key] ||= []).push(initial);

/* ------------------------------------------------------------------ *
 * pinyin helpers
 * ------------------------------------------------------------------ */
const TONE_MARKS = {
  'ā': ['a', 1], 'á': ['a', 2], 'ǎ': ['a', 3], 'à': ['a', 4],
  'ē': ['e', 1], 'é': ['e', 2], 'ě': ['e', 3], 'è': ['e', 4],
  'ī': ['i', 1], 'í': ['i', 2], 'ǐ': ['i', 3], 'ì': ['i', 4],
  'ō': ['o', 1], 'ó': ['o', 2], 'ǒ': ['o', 3], 'ò': ['o', 4],
  'ū': ['u', 1], 'ú': ['u', 2], 'ǔ': ['u', 3], 'ù': ['u', 4],
  'ǖ': ['ü', 1], 'ǘ': ['ü', 2], 'ǚ': ['ü', 3], 'ǜ': ['ü', 4],
  'ń': ['n', 2], 'ň': ['n', 3], 'ǹ': ['n', 4], 'ḿ': ['m', 2]
};

function stripTone(input) {
  let plain = '';
  let tone = 0;
  let marks = 0;
  for (const ch of String(input || '')) {
    const m = TONE_MARKS[ch];
    if (m) {
      plain += m[0];
      tone = m[1];
      marks++;
    } else {
      plain += ch.toLowerCase();
    }
  }
  return { plain, tone, marks };
}

/* Written-form final → key: this is what the official encoder consumes.
 * Canonical Xiaohe (confirmed by 小鹤音形 10.9c official dict + Rime flypy):
 *   女 nǚ → nv, 绿 lǜ → lv; 居/去/虚/鱼 = ju/qu/xu/yu (second key U);
 *   学/月 → ue → T; 军/云 → un → Y; 全/元 → uan → R.
 * jv/qv/xv/yv are compatibility aliases in some IMEs, NOT the canonical codes.
 */
const WRITTEN_FINAL_TO_KEY = {
  a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
  ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q', ie: 'p', ue: 't', ve: 't',
  an: 'j', en: 'f', in: 'b', un: 'y', ang: 'h', eng: 'g', ing: 'k', ong: 's',
  ia: 'x', ua: 'x', uo: 'o', uai: 'k', uan: 'r', iao: 'n', ian: 'm', iang: 'l', uang: 'l', iong: 's',
  'ü': 'v', 'üe': 't', 'ün': 'y', 'üan': 'r'
};

/**
 * Split a syllable into Xiaohe parts using standard written orthography.
 *  - zero-initial syllables return initial === '' and final === the whole written pinyin
 *  - y/w count as initials; the remainder is the final (ye→e, yu→u, yue→ue, yun→un)
 *  - after j/q/x/y, ü is written u and the canonical code uses the U key (居 ju, 去 qu,
 *    虚 xu, 鱼 yu); only nü/lü are written nv/lv (女 nǚ→nv, 绿 lǜ→lv)
 */
function splitSyllable(input) {
  const { plain, tone, marks } = stripTone(input);
  let rest = plain.replace(/ü/g, 'v');
  let initial = '';
  if (/^(zh|ch|sh)/.test(rest)) {
    initial = rest.slice(0, 2);
    rest = rest.slice(2);
  } else if (/^[bpmfdtnlgkhjqxrzcsyw]/.test(rest)) {
    initial = rest[0];
    rest = rest.slice(1);
  }
  return { plain, tone, marks, initial, final: rest };
}

function codeOf(input) {
  const { plain } = stripTone(input);
  if (Object.prototype.hasOwnProperty.call(ZERO_CODES, plain)) return ZERO_CODES[plain];
  const sp = splitSyllable(input);
  if (sp.initial === '') return null;
  const ik = INITIAL_TO_KEY[sp.initial];
  const fk = WRITTEN_FINAL_TO_KEY[sp.final];
  return ik && fk ? ik + fk : null;
}

/* zero-initial rule implemented from the spec (independent of the table) */
function officialZeroCode(plain) {
  if (plain === 'a' || plain === 'o' || plain === 'e') return plain + plain;
  if (plain === 'ang') return 'ah';
  if (plain === 'eng') return 'eg';
  if (['ai', 'ei', 'ao', 'ou', 'an', 'en', 'er'].includes(plain)) return plain;
  return null;
}

/* ------------------------------------------------------------------ *
 * load pinyin-pro + content + optional engine
 * ------------------------------------------------------------------ */
let pinyin;
try {
  const requireFromBuild = createRequire(path.join(BUILD_DIR, 'package.json'));
  ({ pinyin } = requireFromBuild('pinyin-pro'));
} catch (err) {
  console.error('Cannot load pinyin-pro from tools/content-build/node_modules.');
  console.error('Run: (cd tools/content-build && node <pnpm.mjs> add pinyin-pro) — see docs/content-notes.md');
  process.exit(2);
}

const contentPath = path.join(ROOT, 'assets', 'js', 'content.js');
if (!existsSync(contentPath)) {
  console.error('Missing assets/js/content.js');
  process.exit(2);
}
const contentSource = readFileSync(contentPath, 'utf8');
const contentSandbox = { window: {} };
vm.createContext(contentSandbox);
vm.runInContext(contentSource, contentSandbox, { filename: 'assets/js/content.js' });
const C = contentSandbox.window.XH_CONTENT;

function loadEngine() {
  const enginePath = path.join(ROOT, 'assets', 'js', 'pinyin-engine.js');
  if (!existsSync(enginePath)) return null;
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    atob,
    btoa
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(enginePath, 'utf8'), sandbox, { filename: 'assets/js/pinyin-engine.js' });
  return sandbox.XHPinyin || (sandbox.window && sandbox.window.XHPinyin) || null;
}
let engine = null;
let engineError = null;
try {
  engine = loadEngine();
} catch (err) {
  engineError = err;
}

/* ------------------------------------------------------------------ *
 * optional reference data: hanziDB (rank, general_standard_num) + 1988 list
 * ------------------------------------------------------------------ */
let reference = null;
try {
  const csvPath = path.join(SOURCE_DIR, 'hanzi_db.csv');
  const commonPath = path.join(SOURCE_DIR, 'common3500.txt');
  if (existsSync(csvPath) && existsSync(commonPath)) {
    const db = new Map();
    for (const line of readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1)) {
      const m = line.match(/^(\d+),([^,]),/);
      if (!m) continue;
      db.set(m[2], { rank: Number(m[1]), gs: Number(line.slice(line.lastIndexOf(',') + 1)) || 0 });
    }
    const common = new Set(Array.from(readFileSync(commonPath, 'utf8')).filter((c) => /\p{Script=Han}/u.test(c)));
    reference = { db, common };
  }
} catch (err) {
  reference = null;
}

const isHanzi = (ch) => /^\p{Script=Han}$/u.test(ch);
const countHanzi = (text) => (text.match(/\p{Script=Han}/gu) || []).length;
const isCommon = (ch) => {
  if (!reference) return null;
  const row = reference.db.get(ch);
  return !!row && row.gs >= 1 && row.gs <= 3500 && reference.common.has(ch);
};
const isGS1 = (ch) => {
  if (!reference) return null;
  const row = reference.db.get(ch);
  return !!row && row.gs >= 1 && row.gs <= 3500;
};

/* ================================================================== *
 * 1. Shape
 * ================================================================== */
section('1. XH_CONTENT shape');
const EXPECTED_TOP_KEYS = ['samples', 'singleChars', 'finalExamples', 'initialExamples', 'zeroInitialExamples', 'mnemonics', 'keyTips'];
check(C && typeof C === 'object', 'window.XH_CONTENT is an object', 'window.XH_CONTENT missing');
if (C) {
  eq(Object.keys(C).join(','), EXPECTED_TOP_KEYS.join(','), 'top-level keys match expected shape');
}

/* ================================================================== *
 * 2. Articles
 * ================================================================== */
section('2. Articles (samples)');
const ALLOWED_CATEGORIES = ['原创', '古文', '美文'];
const ALLOWED_PUNCT = new Set(Array.from('，。；：？！、—…“”‘’《》·'));
const GS_EXCEPTIONS = new Set(['潺', '辄']); // 通用规范二级字, the only two outside 一级 in all articles
const COMMON_1988_EXCEPTIONS = new Set(['曰', '潺', '辄']); // 曰 is 一级 but not in the 1988 2500/3500 list in our source
const ARTICLE_READING_CHECKS = {
  'sample-xiaohe-rhythm': [
    ['再按着键位一个一个地找', '地', 'de'],
    ['再按着键位一个一个地找', '着', 'zhe'],
    ['真的只要两键', '只', 'zhǐ'],
    ['一个字便稳稳落在屏幕上', '便', 'biàn'],
    ['声母大多照旧', '大', 'dà'],
    ['把口诀抄在纸上', '把', 'bǎ'],
    ['手渐渐记住位置', '渐', 'jiàn'],
    ['孩子', '子', 'zi'],
    ['练了几天', '了', 'le'],
    ['拍子', '子', 'zi'],
    ['更像在窗边写一封安静的信', '更', 'gèng'],
    ['字句都轻轻落在纸上', '落', 'luò']
  ],
  'sample-morning-crane': [
    ['江面上还浮着一层白雾', '还', 'hái'],
    ['远处的芦苇被风轻轻一推', '被', 'bèi'],
    ['沙沙地响', '地', 'de'],
    ['石阶还带着夜里的凉意', '着', 'zhe'],
    ['草叶上挂着几颗亮晶晶的水珠', '着', 'zhe'],
    ['芦苇深处传来一阵翅膀拍水的声音', '传', 'chuán'],
    ['一只白鹤从雾里飞起来', '只', 'zhī'],
    ['像打开一把折扇', '折', 'zhé'],
    ['像打开一把折扇', '扇', 'shàn'],
    ['绕了半圈', '圈', 'quān'],
    ['低头啄了啄水', '啄', 'zhuó'],
    ['仿佛那里藏着一条小鱼', '佛', 'fú'],
    ['藏着一条小鱼', '藏', 'cáng'],
    ['藏着一条小鱼', '鱼', 'yú'],
    ['雾气一点点散开', '散', 'sàn'],
    ['我转身回到书桌前', '转', 'zhuǎn']
  ],
  'sample-shexi-luxun': [
    ['两岸的豆麦和河底的水草', '和', 'hé'],
    ['所发散出来的清香', '散', 'sàn'],
    ['夹杂在水气中扑面的吹来', '夹', 'jiā'],
    ['月色便朦胧在这水气里', '便', 'biàn'],
    ['仿佛是踊跃的铁的兽脊似的', '似', 'shì'],
    ['仿佛是踊跃的铁的兽脊似的', '脊', 'jǐ'],
    ['都远远地向船尾跑去了', '都', 'dōu'],
    ['都远远地向船尾跑去了', '地', 'de'],
    ['都远远地向船尾跑去了', '去', 'qù'],
    ['但我却还以为船慢', '为', 'wéi'],
    ['但我却还以为船慢', '还', 'hái'],
    ['他们换了四回手', '了', 'le'],
    ['渐望见依稀的赵庄', '渐', 'jiàn'],
    ['而且似乎听到歌吹了', '似', 'sì'],
    ['而且似乎听到歌吹了', '了', 'le'],
    ['还有几点火', '还', 'hái'],
    ['料想便是戏台', '便', 'biàn']
  ],
  'sample-zuiwengtingji-ouyangxiu': [
    ['山行六七里', '行', 'xíng'],
    ['渐闻水声潺潺', '潺', 'chán'],
    ['而泻出于两峰之间者', '间', 'jiān'],
    ['峰回路转', '转', 'zhuǎn'],
    ['有亭翼然临于泉上者', '翼', 'yì'],
    ['作亭者谁', '谁', 'shuí'],
    ['太守自谓也', '谓', 'wèi'],
    ['太守与客来饮于此', '与', 'yǔ'],
    ['太守与客来饮于此', '饮', 'yǐn'],
    ['饮少辄醉', '少', 'shǎo'],
    ['饮少辄醉', '辄', 'zhé'],
    ['故自号曰醉翁也', '号', 'hào'],
    ['故自号曰醉翁也', '曰', 'yuē'],
    ['山水之乐', '乐', 'lè'],
    ['得之心而寓之酒也', '得', 'dé'],
    ['得之心而寓之酒也', '寓', 'yù'],
    ['在乎山水之间也', '乎', 'hū']
  ]
};

function readingInContext(text, target, occurrence = 0) {
  const found = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== target) continue;
    found.push(i);
  }
  if (found.length <= occurrence) return null;
  const arr = pinyin(text, { type: 'all', toneType: 'symbol' });
  // type:'all' emits one item per input code point; map by origin/index defensively.
  const zh = arr.filter((x) => x.isZh);
  const hanziBefore = countHanzi(text.slice(0, found[occurrence]));
  const item = zh[hanziBefore];
  return item && item.origin === target ? item.pinyin : null;
}

const articleReadingPlan = new Map(); // id -> { chars, expected: [{char,pinyin,code}], text }
if (C) {
  const samples = C.samples;
  check(Array.isArray(samples), 'samples is an array', 'samples must be an array');
  check(samples.length >= 3 && samples.length <= 4, 'samples count 3–4 (' + samples.length + ')', 'samples count must be 3–4, got ' + samples.length);
  const ids = new Set();
  let totalHanzi = 0;
  for (const s of samples) {
    const label = s && s.id ? s.id : '(missing id)';
    check(typeof s.id === 'string' && s.id.startsWith('sample-'), label + ': id starts with sample-', label + ': bad id');
    check(!ids.has(s.id), label + ': id unique', label + ': duplicate id');
    ids.add(s.id);
    check(typeof s.title === 'string' && s.title.trim().length > 0, label + ': title non-empty', label + ': title missing');
    check(typeof s.subtitle === 'string' && s.subtitle.trim().length > 0, label + ': subtitle non-empty', label + ': subtitle missing');
    check(ALLOWED_CATEGORIES.includes(s.category), label + ': category valid (' + s.category + ')', label + ': invalid category ' + JSON.stringify(s.category));
    check(typeof s.text === 'string' && s.text.length > 0, label + ': text present', label + ': text missing');
    if (typeof s.text !== 'string') continue;

    // paragraphs, whitespace, zero-width, punctuation
    const paras = s.text.split('\n');
    check(paras.length >= 2 && paras.length <= 4, label + ': 2–4 paragraphs (' + paras.length + ')', label + ': paragraph count ' + paras.length);
    check(paras.every((p) => p.length > 0 && p === p.trim()), label + ': no empty/untrimmed paragraphs', label + ': paragraph has leading/trailing whitespace or is empty');
    check(!s.text.includes('\r'), label + ': no CR characters', label + ': contains CR');
    check(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/.test(s.text), label + ': no ASCII control / zero-width chars', label + ': contains control or zero-width char');
    const badPunct = Array.from(s.text).filter((ch) => !isHanzi(ch) && ch !== '\n' && !ALLOWED_PUNCT.has(ch));
    check(badPunct.length === 0, label + ': only Hanzi + standard Chinese punctuation + newlines', label + ': unexpected non-Hanzi chars: ' + JSON.stringify([...new Set(badPunct)].join('')));
    check(!/[A-Za-z0-9]/.test(s.text), label + ': no Latin letters or digits', label + ': contains Latin/digits');

    // Hanzi count
    const hz = Array.from(s.text).filter(isHanzi);
    totalHanzi += hz.length;
    check(hz.length >= 100 && hz.length <= 220, label + ': ' + hz.length + ' Hanzi (100–220)', label + ': Hanzi count ' + hz.length + ' outside 100–220');

    // title transparency for borrowed excerpts
    if (s.category !== '原创') {
      check(s.title.includes('（节选）'), label + ': borrowed text marked （节选）', label + ': non-original sample title should mark （节选）');
    }

    // rare char policy + readings
    const uniq = [...new Set(hz)];
    const rare = uniq.filter((ch) => isGS1(ch) === false && !GS_EXCEPTIONS.has(ch));
    check(rare.length === 0, label + ': all Hanzi in 通用规范一级字表 (exceptions: ' + [...GS_EXCEPTIONS].join('、') + ')', label + ': chars outside 一级字表: ' + rare.join(''));
    if (reference) {
      const not1988 = uniq.filter((ch) => !reference.common.has(ch) && !COMMON_1988_EXCEPTIONS.has(ch));
      check(not1988.length === 0, label + ': all Hanzi in 1988《现代汉语常用字表》 (exceptions: ' + [...COMMON_1988_EXCEPTIONS].join('、') + ')', label + ': chars outside 1988 常用字表: ' + not1988.join(''));
      const exceptionChars = uniq.filter((ch) => GS_EXCEPTIONS.has(ch) || COMMON_1988_EXCEPTIONS.has(ch));
      if (exceptionChars.length) info(label + ': documented exceptions present: ' + exceptionChars.join(' '));
    } else {
      warn('reference lists missing; skipped 一级/1988 commonness check for ' + label);
    }

    // pinyin-pro: every Hanzi resolves; expected reading (with structural 地 → de)
    const proItems = pinyin(s.text, { type: 'all', toneType: 'symbol' }).filter((x) => x.isZh);
    eq(proItems.length, hz.length, label + ': pinyin-pro returns one reading per Hanzi');
    const expected = [];
    let badUnits = [];
    for (let i = 0; i < hz.length; i++) {
      const item = proItems[i];
      if (!item || item.origin !== hz[i]) {
        badUnits.push(hz[i] + '(align)');
        continue;
      }
      const ch = hz[i];
      const py = ch === '地' ? 'de' : item.pinyin; // all 地 in our articles are structural particles
      const code = codeOf(py); // zero-initial syllables (而/安/岸…) resolve to their official 2-key codes
      if (!code || code.length !== 2 || !/^[a-z]{2}$/.test(code)) badUnits.push(ch + ':' + py + '→' + code);
      expected.push({ char: ch, pinyin: py, code });
    }
    check(badUnits.length === 0, label + ': every Hanzi resolves to a 2-key code', label + ': unencodable readings: ' + badUnits.join(' '));
    articleReadingPlan.set(s.id, { text: s.text, chars: hz, expected });

    // explicit context polyphone checks against pinyin-pro (+ documented 地 rule)
    const checks = ARTICLE_READING_CHECKS[s.id] || [];
    check(checks.length > 0, label + ': has explicit reading checks (' + checks.length + ')', label + ': no explicit reading checks defined');
    for (const [context, ch, expect] of checks) {
      if (!s.text.includes(context)) {
        fail(label + ': context not found in text: ' + JSON.stringify(context));
        continue;
      }
      const actual = readingInContext(context, ch);
      if (actual === null) {
        fail(label + ': cannot locate ' + ch + ' in context ' + JSON.stringify(context));
        continue;
      }
      if (ch === '地') {
        check((actual === 'dì' || actual === 'de') && expect === 'de', label + ': reading 地 in "' + context + '" → de (pinyin-pro gives ' + actual + ', engine must correct)', label + ': unexpected 地 reading ' + actual);
      } else {
        eq(actual, expect, label + ': reading ' + ch + ' in "' + context + '" = ' + expect);
      }
    }
  }
  check(totalHanzi >= 500 && totalHanzi <= 700, 'total Hanzi 500–700 (' + totalHanzi + ')', 'total Hanzi ' + totalHanzi + ' outside 500–700');
  const dist = {};
  for (const s of samples) dist[s.category] = (dist[s.category] || 0) + 1;
  info('articles: ' + samples.map((s) => '《' + s.title + '》' + countHanzi(s.text) + '字/' + s.category).join('；'));
  info('categories: ' + JSON.stringify(dist) + '; total Hanzi = ' + totalHanzi);
}

/* ================================================================== *
 * 3. Example dictionaries: finals / initials
 * ================================================================== */
section('3. finalExamples — 34 finals, non-zero initial, exact final');
if (C) {
  const fe = C.finalExamples;
  check(fe && typeof fe === 'object', 'finalExamples is an object', 'finalExamples missing');
  if (fe) {
    eq(Object.keys(fe).join(','), FINAL_ORDER.join(','), '34 finals present in expected order');
    eq(Object.keys(fe).length, 34, 'exactly 34 final entries');
    check(!('er' in fe), 'er is NOT in finalExamples', 'er must not be in finalExamples');
    const seenChars = new Set();
    let allGood = true;
    for (const final of FINAL_ORDER) {
      const ex = fe[final];
      if (!ex || Object.keys(ex).join(',') !== 'char,pinyin') {
        fail('final ' + final + ': shape must be {char, pinyin}');
        allGood = false;
        continue;
      }
      const sp = splitSyllable(ex.pinyin);
      let itemOk = true;
      const checks = [
        [isHanzi(ex.char), 'char is a single Hanzi'],
        [stripTone(ex.pinyin).marks === 1, 'pinyin has exactly one tone mark'],
        [sp.initial !== '', 'has an initial (not zero-initial)'],
        [INITIAL_TO_KEY[sp.initial] !== undefined, 'initial is a valid Xiaohe initial'],
        [WRITTEN_FINAL_TO_KEY[sp.final] === FINAL_TO_KEY[final], 'written final "' + sp.final + '" maps to key ' + FINAL_TO_KEY[final] + ' (target ' + final + ')']
      ];
      for (const [ok, desc] of checks) {
        if (!ok) {
          fail('final ' + final + ' (' + ex.char + ' ' + ex.pinyin + '): ' + desc);
          itemOk = false;
          allGood = false;
        }
      }
      if (!itemOk) continue;
      // pinyin-pro agreement (default reading) + decomposition cross-check
      const pro = pinyin(ex.char, { type: 'all', toneType: 'symbol' })[0] || {};
      if (!(pro.isZh && pro.pinyin === ex.pinyin)) {
        fail('final ' + final + ': pinyin-pro reads ' + ex.char + ' as ' + JSON.stringify(pro.pinyin) + ', content says ' + ex.pinyin);
        allGood = false;
      }
      if (pro.initial !== sp.initial) {
        fail('final ' + final + ': pinyin-pro initial ' + JSON.stringify(pro.initial) + ' != ' + sp.initial);
        allGood = false;
      }
      const proFinalPlain = stripTone(pro.final || '').plain;
      if (proFinalPlain !== final) {
        fail('final ' + final + ': pinyin-pro final ' + JSON.stringify(proFinalPlain) + ' != ' + final);
        allGood = false;
      }
      if (seenChars.has(ex.char)) warn('final examples repeat char ' + ex.char);
      seenChars.add(ex.char);
      if (isCommon(ex.char) === false) {
        fail('final ' + final + ': example char ' + ex.char + ' is not a common 一级/1988 char');
        allGood = false;
      }
      const code = codeOf(ex.pinyin);
      if (!code || code !== INITIAL_TO_KEY[sp.initial] + FINAL_TO_KEY[final]) {
        fail('final ' + final + ': derived code mismatch (' + code + ')');
        allGood = false;
      }
    }
    if (allGood) pass('all 34 final examples: char, tone-marked pinyin, initial + exact final, pinyin-pro, common char, code OK');
    info('examples: ' + FINAL_ORDER.map((f) => f + '=' + fe[f].char + ' ' + fe[f].pinyin).join(' '));
  }
}

section('4. initialExamples — 23 initials');
if (C) {
  const ie = C.initialExamples;
  check(ie && typeof ie === 'object', 'initialExamples is an object', 'initialExamples missing');
  if (ie) {
    eq(Object.keys(ie).join(','), INITIAL_ORDER.join(','), '23 initials present in expected order');
    eq(Object.keys(ie).length, 23, 'exactly 23 initial entries');
    let allGood = true;
    for (const initial of INITIAL_ORDER) {
      const ex = ie[initial];
      if (!ex || Object.keys(ex).join(',') !== 'char,pinyin') {
        fail('initial ' + initial + ': shape must be {char, pinyin}');
        allGood = false;
        continue;
      }
      const sp = splitSyllable(ex.pinyin);
      let itemOk = true;
      const checks = [
        [isHanzi(ex.char), 'char is a single Hanzi'],
        [stripTone(ex.pinyin).marks === 1, 'pinyin has exactly one tone mark'],
        [sp.initial === initial, 'initial is exactly ' + initial + ' (got ' + sp.initial + ')'],
        [ex.pinyin.toLowerCase().startsWith(initial), 'pinyin starts with ' + initial],
        [WRITTEN_FINAL_TO_KEY[sp.final] !== undefined, 'written final is encodable (' + sp.final + ')']
      ];
      for (const [ok, desc] of checks) {
        if (!ok) {
          fail('initial ' + initial + ' (' + ex.char + ' ' + ex.pinyin + '): ' + desc);
          itemOk = false;
          allGood = false;
        }
      }
      if (!itemOk) continue;
      const pro = pinyin(ex.char, { type: 'all', toneType: 'symbol' })[0] || {};
      if (!(pro.isZh && pro.pinyin === ex.pinyin)) {
        fail('initial ' + initial + ': pinyin-pro reads ' + ex.char + ' as ' + JSON.stringify(pro.pinyin) + ', content says ' + ex.pinyin);
        allGood = false;
      }
      if (pro.initial !== initial) {
        fail('initial ' + initial + ': pinyin-pro initial ' + JSON.stringify(pro.initial) + ' != ' + initial);
        allGood = false;
      }
      if (isCommon(ex.char) === false) {
        fail('initial ' + initial + ': example char ' + ex.char + ' is not a common 一级/1988 char');
        allGood = false;
      }
      const expectedCode = codeOf(ex.pinyin);
      if (!expectedCode || expectedCode !== INITIAL_TO_KEY[initial] + WRITTEN_FINAL_TO_KEY[sp.final]) {
        fail('initial ' + initial + ': canonical code mismatch for ' + ex.char + ' ' + ex.pinyin + ' (' + expectedCode + ')');
        allGood = false;
      }
    }
    if (allGood) pass('all 23 initial examples: char, pinyin, starts with initial, canonical code, pinyin-pro, common char OK');
    info('examples: ' + INITIAL_ORDER.map((i) => i + '=' + ie[i].char + ' ' + ie[i].pinyin + '→' + codeOf(ie[i].pinyin)).join(' '));
  }
}

/* ================================================================== *
 * 4b. canonical ü rule — 小鹤音形 10.9c official dict + Rime flypy
 *     ü after n/l is written v (女 nǚ→nv, 绿 lǜ→lv); after j/q/x/y the
 *     pinyin spelling is u and the canonical second key is U (居 ju, 去 qu,
 *     虚 xu, 鱼 yu); jv/qv/xv/yv are only compatibility aliases.
 * ================================================================== */
section('4b. canonical ü rule (n/l → V; j/q/x/y → U)');
const U_RULE_CASES = [
  ['女', 'nǚ', 'nv'], ['绿', 'lǜ', 'lv'], ['略', 'lüè', 'lt'],
  ['居', 'jū', 'ju'], ['去', 'qù', 'qu'], ['虚', 'xū', 'xu'], ['鱼', 'yú', 'yu'], ['雨', 'yǔ', 'yu'],
  ['学', 'xué', 'xt'], ['月', 'yuè', 'yt'], ['军', 'jūn', 'jy'], ['全', 'quán', 'qr'],
  ['云', 'yún', 'yy'], ['元', 'yuán', 'yr'], ['远', 'yuǎn', 'yr'], ['选', 'xuǎn', 'xr'],
  ['圈', 'quān', 'qr'], ['转', 'zhuǎn', 'vr'], ['传', 'chuán', 'ir'], ['春', 'chūn', 'iy']
];
{
  let uRuleOk = true;
  for (const [ch, py, expected] of U_RULE_CASES) {
    const pro = pinyin(ch, { type: 'all', toneType: 'symbol' })[0] || {};
    if (pro.pinyin !== py) {
      fail('ü rule fixture: pinyin-pro reads ' + ch + ' as ' + JSON.stringify(pro.pinyin) + ', expected ' + py);
      uRuleOk = false;
    }
    const got = codeOf(py);
    if (got !== expected) {
      fail('canonical code for ' + ch + ' ' + py + ' is ' + got + ', expected ' + expected);
      uRuleOk = false;
    }
  }
  check(uRuleOk, 'canonical ü codes: 女 nǚ→nv, 绿 lǜ→lv, 居 ju, 去 qu, 虚 xu, 鱼 yu, 学 xt, 月 yt, 军 jy, 全 qr, 云 yy, 元 yr');
  check(codeOf('qù') === 'qu' && codeOf('yú') === 'yu' && codeOf('jū') === 'ju' && codeOf('xū') === 'xu', 'j/q/x/y + ü canonical second key is U, not V');
  if (C && C.finalExamples && C.finalExamples['ü']) {
    check(C.finalExamples['ü'].char === '女' && codeOf(C.finalExamples['ü'].pinyin) === 'nv', 'finalExamples.ü uses 女 nǚ (nv), not a j/q/x/y syllable');
  }
}

/* ================================================================== *
 * 5. zeroInitialExamples
 * ================================================================== */
section('5. zeroInitialExamples — 12 zero initials, official codes');
const ZERO_ACCEPTED = {
  a: ['ā', 'á', 'ǎ', 'à', 'a'],
  o: ['ō', 'ó', 'ò', 'é'],
  e: ['é'],
  ai: ['ài'],
  ei: ['ēi', 'éi', 'ěi', 'èi', 'xī'],
  ao: ['ào'],
  ou: ['ōu'],
  an: ['ān'],
  en: ['ēn'],
  er: ['ér'],
  ang: ['áng'],
  eng: ['ēng']
};
const ZERO_OUTSIDE_COMMON = new Set(['诶', '鞥']); // documented in content-notes.md
if (C) {
  const ze = C.zeroInitialExamples;
  check(Array.isArray(ze), 'zeroInitialExamples is an array', 'zeroInitialExamples missing');
  if (Array.isArray(ze)) {
    eq(ze.map((e) => e.pinyin).join(','), ZERO_ORDER.join(','), 'all 12 zero initials present in expected order');
    eq(ze.length, 12, 'exactly 12 zero-initial entries');
    const seen = new Set();
    let allGood = true;
    for (const ex of ze) {
      const label = 'zero ' + ex.pinyin;
      if (Object.keys(ex).join(',') !== 'pinyin,code,char,tone') {
        fail(label + ': keys must be pinyin, code, char, tone');
        allGood = false;
        continue;
      }
      const checks = [
        [Object.prototype.hasOwnProperty.call(ZERO_CODES, ex.pinyin), 'pinyin in zero-initial set'],
        [ex.code === ZERO_CODES[ex.pinyin], 'code matches official table (' + ZERO_CODES[ex.pinyin] + ')'],
        [ex.code === officialZeroCode(ex.pinyin), 'code matches official zero-initial rule'],
        [isHanzi(ex.char), 'char is a single Hanzi'],
        [!seen.has(ex.char), 'char unique'],
        [stripTone(ex.tone).plain === ex.pinyin, 'tone-marked syllable strips to ' + ex.pinyin],
        [stripTone(ex.tone).marks === 1, 'tone has exactly one tone mark'],
        [ZERO_ACCEPTED[ex.pinyin].includes(ex.tone), 'tone is an accepted reading (' + ZERO_ACCEPTED[ex.pinyin].join('/') + ')']
      ];
      for (const [ok, desc] of checks) {
        if (!ok) {
          fail(label + ' (' + ex.char + ' ' + ex.tone + '): ' + desc);
          allGood = false;
        }
      }
      seen.add(ex.char);
      const sp = splitSyllable(ex.tone);
      if (sp.initial !== '' || sp.final !== ex.pinyin) {
        fail(label + ': splitSyllable gives initial=' + JSON.stringify(sp.initial) + ' final=' + JSON.stringify(sp.final));
        allGood = false;
      }
      const pro = pinyin(ex.char, { type: 'all', toneType: 'symbol' })[0] || {};
      const proTone = pro.pinyin || '';
      if (stripTone(proTone).plain !== ex.pinyin) {
        fail(label + ': pinyin-pro toneless reading ' + JSON.stringify(proTone) + ' does not match ' + ex.pinyin);
        allGood = false;
      }
      if (!ZERO_ACCEPTED[ex.pinyin].includes(proTone)) {
        fail(label + ': pinyin-pro reading ' + JSON.stringify(proTone) + ' not among accepted readings');
        allGood = false;
      }
      if (reference) {
        if (ZERO_OUTSIDE_COMMON.has(ex.char)) {
          info(label + ': ' + ex.char + ' is a documented exception (outside 通用规范/1988 tables)');
        } else if (!isCommon(ex.char)) {
          fail(label + ': ' + ex.char + ' is not a common 一级/1988 char');
          allGood = false;
        }
      }
      if (proTone !== ex.tone) {
        info(label + ': display tone ' + ex.tone + '; pinyin-pro default ' + proTone + ' (both standard readings)');
      }
    }
    if (allGood) pass('all 12 zero-initial examples: official codes, tone-marked readings, pinyin-pro, commonness OK');
    info('examples: ' + ze.map((e) => e.char + ' ' + e.tone + '→' + e.code).join('  '));
  }
}

/* ================================================================== *
 * 6. Mnemonics
 * ================================================================== */
section('6. mnemonics');
const EXPECTED_KEY_TIPS_KEYS = 'abcdefghijklmnopqrstuvwxyz'.split('');
if (C) {
  const m = C.mnemonics;
  check(m && typeof m === 'object', 'mnemonics is an object', 'mnemonics missing');
  if (m) {
    eq(m.official, MNEMONIC_OFFICIAL, 'official mnemonic is verbatim');
    check(typeof m.note === 'string' && m.note.length > 0, 'note present', 'note missing');
    const note = m.note || '';
    // every final and initial must be covered by the note or keyTips
    const tips = C.keyTips || {};
    const coverageText = note + '\n' + Object.values(tips).join('\n');
    const missingFinals = FINAL_ORDER.filter((f) => !coverageText.includes(f));
    const missingInitials = INITIAL_ORDER.filter((i) => !coverageText.includes(i));
    check(missingFinals.length === 0, 'note + keyTips cover all 34 finals', 'finals not covered by note/keyTips: ' + missingFinals.join(' '));
    check(missingInitials.length === 0, 'note + keyTips cover all 23 initials', 'initials not covered by note/keyTips: ' + missingInitials.join(' '));
    // the note spells out each mnemonic character with its key; compare against the
    // verified hint table (the mnemonic maps 鱼 to the ü key position, while 鱼 itself is yu).
    const mnemonicChars = Array.from(MNEMONIC_OFFICIAL).filter(isHanzi);
    let hintsOk = true;
    for (const ch of mnemonicChars) {
      const key = MNEMONIC_HINTS[ch];
      if (!key) {
        fail('no verified key hint for mnemonic character ' + ch);
        hintsOk = false;
        continue;
      }
      if (!note.includes(ch)) {
        fail('note does not mention mnemonic character ' + ch);
        hintsOk = false;
      }
      if (!note.includes(ch + '(' + key + '→')) {
        fail('note does not spell out ' + ch + '(' + key + '→…)' );
        hintsOk = false;
      }
    }
    check(mnemonicChars.length === 28, 'mnemonic has 28 Hanzi hints', 'unexpected mnemonic length: ' + mnemonicChars.length);
    check(hintsOk, 'note spells out all 28 mnemonic-character → key hints');
    // canonical ü clarification requested after the mapping review
    check(note.includes('女 nǚ→nv') && note.includes('鱼 yú→yu') && note.includes('去 qù→qu'), 'note explains canonical ü: 女 nǚ→nv; j/q/x/y+ü written u (鱼 yu, 去 qu)');
    check(note.includes('j、q、x、y') && note.includes('yv/qv/xv/jv'), 'note distinguishes official u spelling from yv/qv/xv/jv aliases');
  }
}

/* ================================================================== *
 * 7. keyTips
 * ================================================================== */
section('7. keyTips');
if (C) {
  const tips = C.keyTips;
  check(tips && typeof tips === 'object', 'keyTips is an object', 'keyTips missing');
  if (tips) {
    eq(Object.keys(tips).join(','), EXPECTED_KEY_TIPS_KEYS.join(','), 'keyTips has exactly keys a–z');
    let allGood = true;
    for (const key of EXPECTED_KEY_TIPS_KEYS) {
      const tip = tips[key];
      if (typeof tip !== 'string' || !tip.length || tip.includes('\n') || tip.length > 40) {
        fail('keyTip ' + key + ': must be a single short line (got ' + JSON.stringify(tip) + ')');
        allGood = false;
        continue;
      }
      for (const f of KEYS_BY_FINAL[key] || []) {
        if (!tip.includes(f)) {
          fail('keyTip ' + key + ': missing final ' + f + ' — ' + tip);
          allGood = false;
        }
      }
      for (const i of INITIALS_BY_KEY[key] || []) {
        if (!tip.includes(i)) {
          fail('keyTip ' + key + ': missing initial ' + i + ' — ' + tip);
          allGood = false;
        }
      }
    }
    for (const [key, needle] of [['a', 'aa'], ['e', 'ee'], ['o', 'oo'], ['h', 'ah'], ['g', 'eg']]) {
      if (!tips[key] || !tips[key].includes(needle)) {
        fail('keyTip ' + key + ': should mention zero-initial code ' + needle);
        allGood = false;
      }
    }
    check((tips.v || '').includes('nv') && (tips.v || '').includes('j/q/x/y') && (tips.v || '').includes('女'), 'keyTip v clarifies 女→nv and j/q/x/y+ü→u');
    check((tips.u || '').includes('鱼 yu') && (tips.u || '').includes('去 qu'), 'keyTip u points 鱼 yu / 去 qu at the U key');
    if (allGood) pass('all 26 keyTips: one short line each, finals/initials per key, zero-initial codes mentioned');
  }
}

/* ================================================================== *
 * 8. singleChars
 * ================================================================== */
section('8. singleChars');
if (C) {
  const sc = C.singleChars;
  check(Array.isArray(sc), 'singleChars is an array', 'singleChars missing');
  if (Array.isArray(sc)) {
    check(sc.length >= 350 && sc.length <= 500, 'count 350–500 (' + sc.length + ')', 'count ' + sc.length + ' outside 350–500');
    eq(new Set(sc).size, sc.length, 'all singleChars unique');
    check(sc.every((ch) => typeof ch === 'string' && isHanzi(ch)), 'all entries are single Hanzi', 'non-Hanzi entry: ' + JSON.stringify(sc.find((ch) => typeof ch !== 'string' || !isHanzi(ch))));
    check(sc.every((ch) => ch === ch.trim()), 'no whitespace in entries', 'whitespace found');

    // pinyin-pro: every char has a valid reading → 2-key code
    const badRead = [];
    let zeroChars = 0;
    const codes = new Map();
    for (const ch of sc) {
      const pro = pinyin(ch, { type: 'all', toneType: 'symbol' })[0] || {};
      if (!pro.isZh || !pro.pinyin) {
        badRead.push(ch + '(no reading)');
        continue;
      }
      const code = codeOf(pro.pinyin);
      if (!code || !/^[a-z]{2}$/.test(code)) {
        badRead.push(ch + ':' + pro.pinyin + '→' + code);
        continue;
      }
      if (splitSyllable(pro.pinyin).initial === '') zeroChars++;
      codes.set(ch, { pinyin: pro.pinyin, code });
    }
    check(badRead.length === 0, 'every char resolves to a standard reading and 2-key code', 'unresolved: ' + badRead.join(' '));
    info('readings: ' + codes.size + '/' + sc.length + ' valid; zero-initial chars: ' + zeroChars + '; sample: ' + [...codes.entries()].slice(0, 6).map(([c, v]) => c + ' ' + v.pinyin + '→' + v.code).join(', '));

    // frequency order + commonness (requires the reference source files)
    if (reference) {
      const badGS = sc.filter((ch) => isGS1(ch) === false);
      const badCommon = sc.filter((ch) => !reference.common.has(ch));
      check(badGS.length === 0, 'all in 通用规范汉字表一级字表', 'not in 一级字表: ' + badGS.join(''));
      check(badCommon.length === 0, 'all in 1988《现代汉语常用字表》', 'not in 1988 常用字表: ' + badCommon.join(''));
      const ranks = sc.map((ch) => (reference.db.get(ch) || {}).rank || 0);
      check(ranks.every((r) => r > 0), 'all chars found in hanziDB frequency list', 'chars missing from hanziDB: ' + sc.filter((ch) => !reference.db.get(ch)).join(''));
      let increasing = true;
      for (let i = 1; i < ranks.length; i++) if (ranks[i] <= ranks[i - 1]) increasing = false;
      check(increasing, 'ordered strictly by hanziDB frequency rank (' + ranks[0] + '→' + ranks[ranks.length - 1] + ')', 'frequency order broken');
      check(ranks[ranks.length - 1] <= 400, 'all within top 400 frequency ranks', 'max rank ' + ranks[ranks.length - 1]);
      info('frequency ranks: ' + ranks[0] + '–' + ranks[ranks.length - 1] + '; 一级字表: ' + sc.length + '/' + sc.length + '; 1988 常用字表: ' + sc.length + '/' + sc.length);
    } else {
      warn('reference lists missing; skipped frequency-order and commonness checks');
    }

    // coverage of the article corpus (informational)
    if (C.samples) {
      const articleChars = new Set();
      for (const s of C.samples) for (const ch of Array.from(s.text || '')) if (isHanzi(ch)) articleChars.add(ch);
      const covered = [...articleChars].filter((ch) => sc.includes(ch)).length;
      info('article corpus coverage by singleChars: ' + covered + '/' + articleChars.size + ' unique article chars');
    }
  }
}

/* ================================================================== *
 * 9. scheme.js cross-check (if present)
 * ================================================================== */
section('9. scheme.js / docs cross-check');
const schemePath = path.join(ROOT, 'assets', 'js', 'scheme.js');
if (existsSync(schemePath)) {
  try {
    const sb = { window: {} };
    vm.createContext(sb);
    vm.runInContext(readFileSync(schemePath, 'utf8'), sb, { filename: 'assets/js/scheme.js' });
    const S = sb.window.XHScheme;
    if (S) {
      eq(JSON.stringify(S.FINAL_TO_KEY), JSON.stringify(FINAL_TO_KEY), 'scheme.js FINAL_TO_KEY matches expected 34-key map');
      eq(JSON.stringify(S.INITIAL_TO_KEY), JSON.stringify(INITIAL_TO_KEY), 'scheme.js INITIAL_TO_KEY matches expected 23-key map');
      if (C) {
        eq(Object.keys(C.finalExamples).slice().sort().join(','), S.ALL_FINALS.slice().sort().join(','), 'content.finalExamples covers scheme.ALL_FINALS');
        eq(Object.keys(C.initialExamples).slice().sort().join(','), S.ALL_INITIALS.slice().sort().join(','), 'content.initialExamples covers scheme.ALL_INITIALS');
        const zeroInScheme = S.ZERO_INITIAL_EXAMPLES.map((e) => e.pinyin + ':' + e.code).sort().join(' ');
        const zeroInContent = C.zeroInitialExamples.map((e) => e.pinyin + ':' + e.code).sort().join(' ');
        eq(zeroInContent, zeroInScheme, 'content zero-initial codes match scheme.js');
      }
    } else {
      warn('scheme.js loaded but window.XHScheme missing');
    }
  } catch (err) {
    fail('scheme.js could not be loaded: ' + err.message);
  }
} else {
  warn('scheme.js not present; skipped cross-check');
}

/* ================================================================== *
 * 10. Engine cross-check (optional, run when pinyin-engine.js exists)
 * ================================================================== */
section('10. pinyin-engine.js cross-check');
if (engineError) {
  fail('pinyin-engine.js exists but failed to load: ' + engineError.message);
} else if (!engine) {
  warn('assets/js/pinyin-engine.js not present yet — engine cross-check skipped (pinyin-pro checks above still ran)');
} else {
  info('engine version: ' + JSON.stringify(engine.version || 'unknown'));

  // 10a. canonical ü rule through the engine (去→qu, 鱼→yu, 女→nv, 居→ju, ...)
  {
    const cases = [['女', 'nv'], ['绿', 'lv'], ['居', 'ju'], ['去', 'qu'], ['虚', 'xu'], ['鱼', 'yu'], ['学', 'xt'], ['月', 'yt'], ['军', 'jy'], ['全', 'qr'], ['云', 'yy'], ['元', 'yr']];
    const badU = [];
    for (const [ch, expected] of cases) {
      let r = null;
      try { r = engine.charToCode(ch); } catch (err) { r = null; }
      if (!r || r.code !== expected) badU.push(ch + '→' + (r && r.code) + ' expected ' + expected);
    }
    check(badU.length === 0, 'engine: canonical ü codes 女 nv / 绿 lv / 居 ju / 去 qu / 虚 xu / 鱼 yu / 学 xt / 月 yt / 军 jy / 全 qr / 云 yy / 元 yr', 'engine canonical ü mismatches: ' + badU.join('; '));
  }

  // 10a-2. finalExamples
  if (C) {
    let bad = [];
    for (const final of FINAL_ORDER) {
      const ex = C.finalExamples[final];
      const r = engine.charToCode(ex.char);
      const code = codeOf(ex.pinyin);
      const sp = splitSyllable(ex.pinyin);
      if (!r || r.code !== code || r.pinyin !== ex.pinyin || r.initial !== sp.initial) {
        bad.push(final + ':' + ex.char + ' ' + ex.pinyin + '→' + (r && r.code) + '/' + (r && r.pinyin) + '/' + (r && r.initial));
      }
    }
    check(bad.length === 0, 'engine: all 34 final example chars → expected 2-key code + pinyin + initial', 'engine mismatches: ' + bad.join('; '));

    // 10b. initialExamples
    bad = [];
    for (const initial of INITIAL_ORDER) {
      const ex = C.initialExamples[initial];
      const r = engine.charToCode(ex.char);
      const expectedCode = codeOf(ex.pinyin);
      if (!r || r.initial !== initial || r.pinyin !== ex.pinyin || r.code !== expectedCode || !/^[a-z]{2}$/.test(r.code || '')) {
        bad.push(initial + ':' + ex.char + ' ' + ex.pinyin + '→' + (r && r.initial) + '/' + (r && r.pinyin) + '/' + (r && r.code) + ' expected ' + expectedCode);
      }
    }
    check(bad.length === 0, 'engine: all 23 initial example chars → expected initial + pinyin + canonical 2-key code', 'engine mismatches: ' + bad.join('; '));

    // 10c. zeroInitialExamples
    bad = [];
    const toneNotes = [];
    for (const ex of C.zeroInitialExamples) {
      const r = engine.charToCode(ex.char);
      if (!r || r.code !== ex.code || r.zeroInitial !== true || stripTone(r.pinyin).plain !== ex.pinyin) {
        bad.push(ex.char + ' ' + ex.tone + '→' + (r && r.code) + '/' + (r && r.pinyin) + '/zero=' + (r && r.zeroInitial));
      } else if (r.pinyin !== ex.tone) {
        toneNotes.push(ex.char + ': content ' + ex.tone + ' / engine ' + r.pinyin);
      }
    }
    check(bad.length === 0, 'engine: all 12 zero-initial chars → official code + zeroInitial true + matching syllable', 'engine mismatches: ' + bad.join('; '));
    if (toneNotes.length) info('engine default tone differs from display tone (accepted readings): ' + toneNotes.join('; '));

    // 10d. singleChars — the engine may choose a different (but still standard) default
    // reading for polyphones than pinyin-pro (e.g. 了 le vs liǎo); accept any standard
    // reading as long as the engine's code equals the canonical code of its own reading.
    bad = [];
    const defaultDiffs = [];
    for (const ch of C.singleChars) {
      const proDefault = (pinyin(ch, { type: 'all', toneType: 'symbol' })[0] || {}).pinyin || '';
      const accepted = pinyin(ch, { multiple: true, toneType: 'symbol', type: 'array' }).map((x) => stripTone(x).plain);
      const acceptedSet = new Set(accepted);
      const r = engine.charToCode(ch);
      if (!r || !/^[a-z]{2}$/.test(r.code || '')) {
        bad.push(ch + '→' + (r && r.code));
        continue;
      }
      const readingPlain = stripTone(r.pinyin || '').plain;
      const expectedCode = codeOf(r.pinyin || '');
      if (!acceptedSet.has(readingPlain) || r.code !== expectedCode) {
        bad.push(ch + ' ' + (r.pinyin || '?') + '→' + r.code + ' (canonical ' + expectedCode + ', accepted ' + [...acceptedSet].join('/') + ')');
        continue;
      }
      if (r.pinyin !== proDefault) defaultDiffs.push(ch + ': ' + r.pinyin + ' (pinyin-pro default ' + proDefault + ')');
    }
    check(bad.length === 0, 'engine: all ' + C.singleChars.length + ' singleChars → standard reading + canonical 2-key code', 'engine failures: ' + bad.slice(0, 30).join(' ') + (bad.length > 30 ? ' …' : ''));
    if (defaultDiffs.length) info('engine single-char default reading differs from pinyin-pro for: ' + defaultDiffs.join('; '));

    // 10e. articles: analyze() every sample; compare every unit with expected readings
    for (const s of C.samples) {
      const plan = articleReadingPlan.get(s.id);
      if (!plan) continue;
      let analysis;
      try {
        analysis = engine.analyze(s.text);
      } catch (err) {
        fail(s.id + ': engine.analyze threw ' + err.message);
        continue;
      }
      if (!analysis || !Array.isArray(analysis.units)) {
        fail(s.id + ': engine.analyze returned no units');
        continue;
      }
      const label = s.id;
      eq(analysis.units.length, plan.chars.length, label + ': engine analyze units === Hanzi count (' + plan.chars.length + ')');
      const skippedHz = (analysis.skipped || []).filter((x) => isHanzi(x.char));
      check(skippedHz.length === 0, label + ': no Hanzi skipped by engine', label + ': skipped Hanzi: ' + skippedHz.map((x) => x.char).join(''));
      const diffs = [];
      const badCodes = [];
      for (let i = 0; i < plan.expected.length; i++) {
        const exp = plan.expected[i];
        const u = analysis.units[i];
        if (!u) {
          diffs.push('#' + i + ' missing');
          continue;
        }
        if (u.char !== exp.char || u.pinyin !== exp.pinyin) {
          diffs.push('#' + i + ' ' + exp.char + ' expected ' + exp.pinyin + ', engine ' + u.pinyin);
        }
        if (u.code !== exp.code || !/^[a-z]{2}$/.test(u.code || '')) {
          badCodes.push('#' + i + ' ' + exp.char + ' expected ' + exp.code + ', engine ' + u.code);
        }
      }
      check(badCodes.length === 0, label + ': every article unit has the expected 2-key code', label + ': code mismatches: ' + badCodes.slice(0, 20).join('; '));
      if (diffs.length === 0) {
        pass(label + ': engine pinyin matches expected readings for all ' + plan.expected.length + ' Hanzi');
      } else {
        fail(label + ': ' + diffs.length + ' pinyin mismatch(es): ' + diffs.slice(0, 25).join('; ') + (diffs.length > 25 ? ' …' : ''));
      }
      // explicit 地 check (all 地 in the built-in articles are structural particles)
      const di = analysis.units.filter((u) => u.char === '地');
      check(di.every((u) => u.pinyin === 'de'), label + ': engine reads structural 地 as de (' + di.length + ' occurrence(s))', label + ': engine 地 readings: ' + di.map((u) => u.pinyin).join('/'));
    }
  }
}

/* ================================================================== *
 * Summary
 * ================================================================== */
console.log('\n' + '='.repeat(64));
console.log('checks passed: ' + passed + ', failed: ' + failures.length + ', warnings: ' + warnings.length);
if (warnings.length) console.log('warnings:\n  - ' + warnings.join('\n  - '));
if (failures.length) {
  console.log('failures:\n  - ' + failures.join('\n  - '));
  process.exit(1);
}
console.log('CONTENT CHECK: PASS');
