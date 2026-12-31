/*
 * Node test suite for the Xiaohe Shuangpin browser engine.
 *
 *   node tests/pinyin-engine.test.mjs
 *
 * Loads the built classic-script bundle in a bare VM sandbox (only `window`;
 * no DOM, fetch, XHR, TextEncoder, process or timers), then asserts:
 *   1. bundle/sandbox hygiene and size;
 *   2. all 34 final keys, all 23 initials and initialKind;
 *   3. y/w orthographic split, official ü policy (yu/ju/qu/xu, nv/lv/lt), zero initials;
 *   4. special/rare/invalid syllables and input normalization;
 *   5. Rime double_pinyin_flypy algebra cross-check (422 syllables);
 *   6. authoritative tests/xiaohe-vectors.json (477 syllables + 12 zero-initial + 133 tricky);
 *   7. analyze() units/charIndex/polyphones/corrections;
 *   8. charToCode() defaults, context, index, explicit reading;
 *   9. pinyin() wrapper (symbol/none/num) consistency;
 *  10. robustness (astral, combining marks, rare Hanzi, controls, empty);
 *  11. 1000+ Hanzi long-article performance (< 2 s).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const enginePath = path.join(root, 'assets/js/pinyin-engine.js');
const vectorsPath = path.join(root, 'tests/xiaohe-vectors.json');
const rimeVectorsPath = path.join(root, 'tools/pinyin-build/rime-flypy-vectors.json');

let passed = 0;
let failed = 0;
const failures = [];
function section(title) {
  console.log('\n== ' + title + ' ==');
}
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok   ' + name);
  } catch (e) {
    failed += 1;
    failures.push({ name, error: e });
    console.log('  FAIL ' + name);
    console.log('       ' + String((e && e.message) || e).split('\n').join('\n       '));
  }
}
// Objects returned from the VM sandbox carry the sandbox realm's prototypes;
// normalize through JSON so deepStrictEqual compares plain data only.
function normalize(value) {
  if (value === null || typeof value !== 'object') return value;
  return JSON.parse(JSON.stringify(value));
}
function eq(actual, expected, msg) {
  try {
    assert.deepStrictEqual(normalize(actual), normalize(expected));
  } catch (_e) {
    throw new Error((msg ? msg + ': ' : '') + 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
}
function ok(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
function hasKey(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/* ------------------------------------------------------------------ */
/* Load the bundle exactly like a browser classic script: only window  */
/* ------------------------------------------------------------------ */

const engineCode = fs.readFileSync(enginePath, 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
const loadStart = performance.now();
vm.runInContext(engineCode, sandbox, { filename: 'assets/js/pinyin-engine.js' });
const loadMs = performance.now() - loadStart;
const XH = sandbox.window.XHPinyin;

const UNIT_KEYS = ['char', 'charIndex', 'pinyin', 'pinyinPlain', 'initial', 'final', 'initialKey', 'finalKey', 'code', 'zeroInitial'];
const CHAR_KEYS = ['char', 'pinyin', 'pinyinPlain', 'initial', 'final', 'initialKey', 'finalKey', 'code', 'zeroInitial'];
const SYLLABLE_KEYS = ['pinyin', 'initial', 'final', 'initialKey', 'finalKey', 'code', 'zeroInitial', 'initialKind'];
const CODE_RE = /^[a-z]{2}$/;

/* ------------------------------------------------------------------ */
/* 1. Bundle and sandbox hygiene                                       */
/* ------------------------------------------------------------------ */

section('1. Bundle & offline classic-script sandbox');

test('bundle loads in a bare VM sandbox with only window', () => {
  eq(Object.keys(sandbox), ['window'], 'sandbox global keys');
  ok(XH && typeof XH === 'object', 'window.XHPinyin missing');
  eq(Object.keys(XH), ['version', 'syllableToCode', 'charToCode', 'analyze', 'pinyin'], 'API keys');
  eq(XH.version, '1.0.0');
  ok(typeof sandbox.fetch === 'undefined' && typeof sandbox.XMLHttpRequest === 'undefined' && typeof sandbox.document === 'undefined' && typeof sandbox.TextEncoder === 'undefined' && typeof sandbox.process === 'undefined', 'sandbox should not provide DOM/network/TextEncoder/process');
});

test('bundle is ASCII-only, no BOM, classic IIFE, offline and < 1.5 MB', () => {
  const bytes = Buffer.byteLength(engineCode, 'utf8');
  ok(bytes < 1.5 * 1024 * 1024, 'bundle too large: ' + bytes);
  ok(!/^\uFEFF/.test(engineCode), 'BOM present');
  let nonAscii = 0;
  for (let i = 0; i < engineCode.length; i++) if (engineCode.charCodeAt(i) > 0x7f) nonAscii += 1;
  eq(nonAscii, 0, 'non-ASCII code units');
  ok(engineCode.startsWith('/*!'), 'missing banner');
  const body = engineCode.slice(engineCode.indexOf('*/') + 2);
  for (const [label, re] of [
    ['fetch(', /\bfetch\s*\(/],
    ['XMLHttpRequest', /\bXMLHttpRequest\b/],
    ['WebSocket', /\bWebSocket\b/],
    ['sendBeacon', /\bsendBeacon\b/],
    ['dynamic import', /\bimport\s*\(/],
    ['require(', /\brequire\s*\(/],
    ['document.', /\bdocument\s*\./],
    ['TextEncoder', /\bTextEncoder\b/],
    ['http(s) URL in code body', /https?:\/\//],
  ]) {
    ok(!re.test(body), 'forbidden in bundle body: ' + label);
  }
  ok(!/^\s*(import|export)\s/m.test(body), 'ESM import/export found in classic script');
  ok(body.includes('window') && body.includes('XHPinyin'), 'IIFE must attach window.XHPinyin');
  // classic script executed via vm.Script already; also verify it parses as a Script, not a Module
  ok(new vm.Script(engineCode, { filename: 'check.js' }) instanceof vm.Script, 'vm.Script parse');
  const gzipBytes = zlib.gzipSync(Buffer.from(engineCode, 'utf8'), { level: 9 }).length;
  console.log('       bundle: ' + bytes + ' bytes (' + (bytes / 1024).toFixed(1) + ' KiB), gzip -9 ' + gzipBytes + ' bytes, load ' + loadMs.toFixed(1) + ' ms');
});

test('public API shapes', () => {
  eq(Object.keys(sandbox.window), ['XHPinyin'], 'only window.XHPinyin is exposed');
  ok(typeof XH.syllableToCode === 'function' && typeof XH.charToCode === 'function' && typeof XH.analyze === 'function' && typeof XH.pinyin === 'function', 'methods');
});

/* ------------------------------------------------------------------ */
/* 2. Mapping tables                                                   */
/* ------------------------------------------------------------------ */

section('2. Canonical mapping tables');

const FINALS = [
  ['a', 'a', 'ma'], ['o', 'o', 'bo'], ['e', 'e', 'ge'], ['i', 'i', 'mi'], ['u', 'u', 'mu'], ['ü', 'v', 'lü'],
  ['ai', 'd', 'bai'], ['ei', 'w', 'bei'], ['ui', 'v', 'dui'], ['ao', 'c', 'bao'], ['ou', 'z', 'dou'], ['iu', 'q', 'diu'],
  ['ie', 'p', 'bie'], ['üe', 't', 'xue'],
  ['an', 'j', 'ban'], ['en', 'f', 'ben'], ['in', 'b', 'bin'], ['un', 'y', 'dun'], ['ün', 'y', 'jun'],
  ['ang', 'h', 'bang'], ['eng', 'g', 'beng'], ['ing', 'k', 'bing'], ['ong', 's', 'dong'],
  ['ia', 'x', 'jia'], ['iao', 'n', 'biao'], ['ian', 'm', 'bian'], ['iang', 'l', 'jiang'], ['iong', 's', 'jiong'],
  ['ua', 'x', 'gua'], ['uo', 'o', 'guo'], ['uai', 'k', 'guai'], ['uan', 'r', 'guan'], ['uang', 'l', 'guang'], ['üan', 'r', 'juan'],
];

test('all 34 finals map to their keys', () => {
  eq(FINALS.length, 34, 'final count');
  for (const [final, key, syllable] of FINALS) {
    const r = XH.syllableToCode(syllable);
    ok(r, 'null for ' + syllable);
    eq(r.final, final, syllable + ' final');
    eq(r.finalKey, key, syllable + ' finalKey');
    eq(r.code, r.initialKey + r.finalKey, syllable + ' code = keys');
    eq(r.zeroInitial, false, syllable + ' zeroInitial');
  }
  // shared-key examples
  eq([XH.syllableToCode('duan').code, XH.syllableToCode('juan').code], ['dr', 'jr'], 'uan/üan → r');
  eq([XH.syllableToCode('dun').code, XH.syllableToCode('jun').code], ['dy', 'jy'], 'un/ün → y');
  eq([XH.syllableToCode('bo').code, XH.syllableToCode('guo').code], ['bo', 'go'], 'o/uo → o');
  eq([XH.syllableToCode('dong').code, XH.syllableToCode('jiong').code], ['ds', 'js'], 'ong/iong → s');
  eq([XH.syllableToCode('bing').code, XH.syllableToCode('guai').code], ['bk', 'gk'], 'ing/uai → k');
  eq([XH.syllableToCode('liang').code, XH.syllableToCode('guang').code], ['ll', 'gl'], 'iang/uang → l');
  eq([XH.syllableToCode('jia').code, XH.syllableToCode('gua').code], ['jx', 'gx'], 'ia/ua → x');
  eq([XH.syllableToCode('dui').code, XH.syllableToCode('lü').code], ['dv', 'lv'], 'ui/ü → v');
  eq([XH.syllableToCode('jue').code, XH.syllableToCode('xue').code], ['jt', 'xt'], 'üe → t');
});

test('the 34 finals cover every key a–z exactly as a 26-key layout', () => {
  const keys = new Set(FINALS.map(([, key]) => key));
  eq([...keys].sort().join(''), 'abcdefghijklmnopqrstuvwxyz', 'final key coverage');
  eq(keys.size, 26);
});

const INITIALS = [
  ['b', 'b', 'single', 'ba'], ['p', 'p', 'single', 'pa'], ['m', 'm', 'single', 'ma'], ['f', 'f', 'single', 'fa'],
  ['d', 'd', 'single', 'da'], ['t', 't', 'single', 'ta'], ['n', 'n', 'single', 'na'], ['l', 'l', 'single', 'la'],
  ['g', 'g', 'single', 'ga'], ['k', 'k', 'single', 'ka'], ['h', 'h', 'single', 'ha'],
  ['j', 'j', 'single', 'ji'], ['q', 'q', 'single', 'qi'], ['x', 'x', 'single', 'xi'],
  ['zh', 'v', 'digraph', 'zhi'], ['ch', 'i', 'digraph', 'chi'], ['sh', 'u', 'digraph', 'shi'],
  ['r', 'r', 'single', 'ri'], ['z', 'z', 'single', 'zi'], ['c', 'c', 'single', 'ci'], ['s', 's', 'single', 'si'],
  ['y', 'y', 'single', 'yi'], ['w', 'w', 'single', 'wu'],
];

test('all 23 initials map to their keys and initialKind', () => {
  eq(INITIALS.length, 23, 'initial count');
  for (const [initial, key, kind, syllable] of INITIALS) {
    const r = XH.syllableToCode(syllable);
    ok(r, 'null for ' + syllable);
    eq(r.initial, initial, syllable + ' initial');
    eq(r.initialKey, key, syllable + ' initialKey');
    eq(r.initialKind, kind, syllable + ' initialKind');
    eq(r.code[0], key, syllable + ' first key');
    eq(r.zeroInitial, false);
  }
});

/* ------------------------------------------------------------------ */
/* 3. y/w, ü, zero initials                                            */
/* ------------------------------------------------------------------ */

section('3. y/w orthographic split, official ü policy, zero initials');

const YW = [
  // syllable, final, code, chars
  ['ye', 'e', 'ye', ['也', '夜']],
  ['yao', 'ao', 'yc', ['要']],
  ['you', 'ou', 'yz', ['有']],
  ['yan', 'an', 'yj', ['眼']],
  ['yang', 'ang', 'yh', ['样']],
  ['yong', 'ong', 'ys', ['用']],
  ['wai', 'ai', 'wd', ['外']],
  ['wan', 'an', 'wj', ['万']],
  ['wang', 'ang', 'wh', ['王']],
  ['wen', 'en', 'wf', ['文']],
  ['weng', 'eng', 'wg', ['翁']],
  ['wei', 'ei', 'ww', ['为']],
  ['wo', 'o', 'wo', ['我']],
  ['wu', 'u', 'wu', ['五']],
  ['yi', 'i', 'yi', ['一']],
  ['yu', 'u', 'yu', ['鱼', '雨']],
  ['yue', 'üe', 'yt', ['月']],
  ['yuan', 'üan', 'yr', ['元']],
  ['yun', 'ün', 'yy', ['云']],
  ['ying', 'ing', 'yk', ['英']],
  ['ya', 'a', 'ya', ['鸭']],
  ['yin', 'in', 'yb', ['音']],
  ['yo', 'o', 'yo', ['哟']],
  ['wa', 'a', 'wa', ['挖']],
];

test('y/w are initials and the orthographic remainder maps as a final', () => {
  for (const [syllable, final, code, chars] of YW) {
    const r = XH.syllableToCode(syllable);
    ok(r, 'null for ' + syllable);
    eq(r.initial, syllable[0], syllable + ' initial');
    eq(r.initialKey, syllable[0], syllable + ' initialKey');
    eq(r.final, final, syllable + ' final');
    eq(r.finalKey, XH.syllableToCode(syllable).code[1], syllable + ' finalKey');
    eq(r.code, code, syllable + ' code');
    eq(r.zeroInitial, false);
    eq(r.initialKind, 'single');
    for (const ch of chars) {
      const c = XH.charToCode(ch);
      ok(c, 'charToCode null for ' + ch);
      eq([c.pinyinPlain, c.code], [syllable, code], charToCodeLabel(ch));
    }
  }
  // 鱼/雨/与/玉/语 are canonical yu, not yv; yv is accepted as an alias only.
  for (const ch of ['鱼', '雨', '与', '玉', '语']) eq(XH.charToCode(ch).code, 'yu', ch);
  for (const alias of ['yv', 'yü', 'YV3']) {
    const r = XH.syllableToCode(alias);
    eq([r.code, r.pinyin, r.finalKey], ['yu', 'yu', 'u'], 'alias ' + alias);
  }
});

function charToCodeLabel(ch) {
  return 'char ' + ch;
}

const U_POLICY = [
  // syllable, final, code, chars
  ['ju', 'u', 'ju', ['居', '句']],
  ['qu', 'u', 'qu', ['去']],
  ['xu', 'u', 'xu', ['需']],
  ['yu', 'u', 'yu', ['鱼', '雨']],
  ['nü', 'ü', 'nv', ['女']],
  ['lü', 'ü', 'lv', ['绿', '旅']],
  ['nüe', 'üe', 'nt', ['虐']],
  ['lüe', 'üe', 'lt', ['略']],
  ['jue', 'üe', 'jt', ['觉', '决']],
  ['que', 'üe', 'qt', ['缺']],
  ['xue', 'üe', 'xt', ['学', '雪']],
  ['yue', 'üe', 'yt', ['月']],
  ['juan', 'üan', 'jr', ['卷']],
  ['quan', 'üan', 'qr', ['全']],
  ['xuan', 'üan', 'xr', ['宣']],
  ['yuan', 'üan', 'yr', ['元']],
  ['jun', 'ün', 'jy', ['军']],
  ['qun', 'ün', 'qy', ['群']],
  ['xun', 'ün', 'xy', ['寻', '训']],
  ['yun', 'ün', 'yy', ['云']],
];

test('official ü policy: j/q/x/y + ü → U key; n/l + ü → V key; üe/üan/ün → t/r/y', () => {
  for (const [syllable, final, code, chars] of U_POLICY) {
    const r = XH.syllableToCode(syllable);
    ok(r, 'null for ' + syllable);
    eq(r.final, final, syllable + ' final');
    eq(r.finalKey, code[1], syllable + ' finalKey');
    eq(r.code, code, syllable + ' code');
    for (const ch of chars) {
      const c = XH.charToCode(ch);
      ok(c, 'charToCode null for ' + ch);
      eq(c.code, code, ch + ' code');
    }
  }
  // 居/去/需/鱼/月/元/云/女/绿/略 are the officially verified characters.
  for (const [ch, code] of [['居', 'ju'], ['句', 'ju'], ['去', 'qu'], ['需', 'xu'], ['鱼', 'yu'], ['雨', 'yu'], ['月', 'yt'], ['元', 'yr'], ['云', 'yy'], ['女', 'nv'], ['绿', 'lv'], ['略', 'lt']]) {
    eq(XH.charToCode(ch).code, code, ch);
  }
  // Compatibility aliases are accepted on input and canonicalized.
  const aliases = [
    ['jv', 'ju', 'ju'], ['qv', 'qu', 'qu'], ['xv', 'xu', 'xu'], ['yv', 'yu', 'yu'],
    ['jve', 'jue', 'jt'], ['jvan', 'juan', 'jr'], ['jvn', 'jun', 'jy'],
    ['yve', 'yue', 'yt'], ['yvan', 'yuan', 'yr'], ['yvn', 'yun', 'yy'],
    ['nve', 'nüe', 'nt'], ['lve', 'lüe', 'lt'], ['nue', 'nüe', 'nt'], ['lue', 'lüe', 'lt'],
    ['nv', 'nü', 'nv'], ['lv', 'lü', 'lv'], ['NÜ3', 'nü', 'nv'], ['LÜE4', 'lüe', 'lt'],
  ];
  for (const [input, pinyin, code] of aliases) {
    const r = XH.syllableToCode(input);
    ok(r, 'null for alias ' + input);
    eq([r.pinyin, r.code], [pinyin, code], 'alias ' + input);
  }
});

const ZERO = [
  // syllable, initialKey, finalKey, code, char
  ['a', 'a', 'a', 'aa', '啊'],
  ['o', 'o', 'o', 'oo', '哦'],
  ['e', 'e', 'e', 'ee', '鹅'],
  ['ai', 'a', 'i', 'ai', '爱'],
  ['ei', 'e', 'i', 'ei', '诶'],
  ['ao', 'a', 'o', 'ao', '奥'],
  ['ou', 'o', 'u', 'ou', '欧'],
  ['an', 'a', 'n', 'an', '安'],
  ['en', 'e', 'n', 'en', '恩'],
  ['er', 'e', 'r', 'er', '而'],
  ['ang', 'a', 'h', 'ah', '昂'],
  ['eng', 'e', 'g', 'eg', '鞥'],
];

test('zero initials: aa/oo/ee, 2-letter unchanged, ang→ah / eng→eg, er→er', () => {
  eq(ZERO.length, 12);
  for (const [syllable, initialKey, finalKey, code, ch] of ZERO) {
    const r = XH.syllableToCode(syllable);
    ok(r, 'null for ' + syllable);
    eq([r.initial, r.final, r.initialKey, r.finalKey, r.code, r.zeroInitial, r.initialKind], ['', syllable, initialKey, finalKey, code, true, 'zero'], syllable);
    eq(r.code, r.initialKey + r.finalKey, syllable + ' code = keys');
    const c = XH.charToCode(ch);
    ok(c, 'charToCode null for ' + ch);
    eq([c.code, c.zeroInitial, c.initial, c.pinyinPlain], [code, true, '', syllable], 'char ' + ch);
    eq([c.initialKey, c.finalKey], [initialKey, finalKey], 'char ' + ch + ' keys');
  }
  // 爱 ai (not ad), 安 an (not aj), 昂 ah (not ang/aj).
  eq([XH.charToCode('爱').code, XH.charToCode('安').code, XH.charToCode('昂').code], ['ai', 'an', 'ah']);
  // Rime-derived two-letter spellings are compatibility aliases only.
  for (const [alias, canonical, code, pinyin] of [
    ['ad', 'ai', 'ai', 'ai'], ['ew', 'ei', 'ei', 'ei'], ['ac', 'ao', 'ao', 'ao'],
    ['oz', 'ou', 'ou', 'ou'], ['aj', 'an', 'an', 'an'], ['ef', 'en', 'en', 'en'],
  ]) {
    const r = XH.syllableToCode(alias);
    ok(r, 'alias ' + alias);
    eq([r.pinyin, r.final, r.code, r.initialKey, r.finalKey], [pinyin, canonical, code, canonical[0], code[1]], 'alias ' + alias);
    eq(XH.syllableToCode(canonical).code, code);
  }
});

/* ------------------------------------------------------------------ */
/* 4. Special, invalid and normalization                               */
/* ------------------------------------------------------------------ */

section('4. Special/rare syllables, null handling and input normalization');

test('er/yo/lo specials; syllabic nasals and junk return null; never throw', () => {
  eq(XH.syllableToCode('er'), { pinyin: 'er', initial: '', final: 'er', initialKey: 'e', finalKey: 'r', code: 'er', zeroInitial: true, initialKind: 'zero' });
  eq([XH.syllableToCode('yo').code, XH.syllableToCode('yo').initialKey, XH.syllableToCode('yo').finalKey], ['yo', 'y', 'o']);
  eq([XH.syllableToCode('lo').code, XH.syllableToCode('lo').initialKey, XH.syllableToCode('lo').finalKey], ['lo', 'l', 'o']);
  for (const bad of ['m', 'n', 'ng', 'hm', 'hng', 'eh', 'xyz', 'hello', 'v', 'ü', 'üe', 'b', 'zh', 'r', 'jx', 'q', 'abc', 'xiao3x', '', '   ', null, undefined, 123, {}, []]) {
    eq(XH.syllableToCode(bad), null, 'should be null: ' + JSON.stringify(bad));
  }
  // ê is not in the official 12 zero initials; graceful fallback to the e key.
  eq(XH.syllableToCode('ê').code, 'ee');
  // rime luna's "eh" (誒/ㄝ) is outside the official inventory.
  eq(XH.syllableToCode('eh'), null);
});

test('tone marks, tone numbers, case, ü/v/u: and whitespace normalize', () => {
  const cases = [
    ['Xiǎo', 'xiao', 'xn'], ['XIAO3', 'xiao', 'xn'], ['  Xī  ', 'xi', 'xi'],
    ['lǜ', 'lü', 'lv'], ['LÜ4', 'lü', 'lv'], ['lv4', 'lü', 'lv'], ['lv', 'lü', 'lv'],
    ['nu:3', 'nü', 'nv'], ['NU:3', 'nü', 'nv'], ['nǚ', 'nü', 'nv'],
    ['nve4', 'nüe', 'nt'], ['NUE4', 'nüe', 'nt'], ['LÜE4', 'lüe', 'lt'],
    ['jv', 'ju', 'ju'], ['JUE2', 'jue', 'jt'], ['yuè', 'yue', 'yt'], ['YV3', 'yu', 'yu'],
    ['a1', 'a', 'aa'], ['ang2', 'ang', 'ah'], ['ér', 'er', 'er'], ['ō', 'o', 'oo'],
    ['zhi4', 'zhi', 'vi'], ['CHI1', 'chi', 'ii'], ['shí', 'shi', 'ui'], ['rì', 'ri', 'ri'],
    ['jiu3', 'jiu', 'jq'], ['liú', 'liu', 'lq'], ['guì', 'gui', 'gv'], ['kuài', 'kuai', 'kk'],
    ['chuáng', 'chuang', 'il'], ['shuāng', 'shuang', 'ul'], ['xué', 'xue', 'xt'], ['jūn', 'jun', 'jy'],
  ];
  for (const [input, pinyin, code] of cases) {
    const r = XH.syllableToCode(input);
    ok(r, 'null for ' + input);
    eq([r.pinyin, r.code], [pinyin, code], 'normalize ' + JSON.stringify(input));
  }
});

/* ------------------------------------------------------------------ */
/* 5. Rime flypy algebra cross-check                                   */
/* ------------------------------------------------------------------ */

section('5. Rime double_pinyin_flypy algebra cross-check');

test('422 Rime luna_pinyin syllables agree with the Rime flypy xform algebra', () => {
  ok(fs.existsSync(rimeVectorsPath), 'missing ' + rimeVectorsPath + ' (run tools/pinyin-build/validate-rime.mjs)');
  const data = JSON.parse(fs.readFileSync(rimeVectorsPath, 'utf8'));
  ok(data.count >= 400, 'too few Rime vectors: ' + data.count);
  let checked = 0;
  for (const v of data.vectors) {
    const r = XH.syllableToCode(v.pinyin);
    ok(r, 'engine null for Rime vector ' + v.pinyin);
    eq(r.code, v.code, 'Rime ' + v.pinyin + ' code');
    eq(r.initial, v.initial, 'Rime ' + v.pinyin + ' initial');
    eq(r.final, v.final, 'Rime ' + v.pinyin + ' final');
    eq(r.initialKey, v.initialKey, 'Rime ' + v.pinyin + ' initialKey');
    eq(r.finalKey, v.finalKey, 'Rime ' + v.pinyin + ' finalKey');
    eq(r.code, r.initialKey + r.finalKey, 'Rime ' + v.pinyin + ' key invariant');
    checked += 1;
  }
  eq(checked, data.count);
  eq(data.count, 422);
  console.log('       Rime: ' + checked + '/' + data.count + ' agree; excluded non-Xiaohe: ' + data.excludedNonXiaohe.join(', '));
});

/* ------------------------------------------------------------------ */
/* 6. Authoritative Xiaohe vectors                                     */
/* ------------------------------------------------------------------ */

section('6. Authoritative tests/xiaohe-vectors.json (mapping-researcher)');

function vectorEntry(v, label, problems) {
  const r = XH.syllableToCode(v.pinyin);
  const fail = (m) => problems.push(label + ' [' + v.pinyin + ']: ' + m);
  if (!r) { fail('engine returned null'); return; }
  for (const [field, actual] of [
    ['code', r.code], ['initial', r.initial], ['final', r.final],
    ['initialKey', r.initialKey], ['finalKey', r.finalKey], ['zeroInitial', r.zeroInitial],
  ]) {
    if (v[field] !== undefined && actual !== v[field]) fail(field + ' expected ' + JSON.stringify(v[field]) + ' got ' + JSON.stringify(actual));
  }
  if (r.code !== r.initialKey + r.finalKey) fail('code !== initialKey + finalKey');
  if (typeof v.pinyinAscii === 'string') {
    const a = XH.syllableToCode(v.pinyinAscii);
    if (!a || a.code !== v.code) fail('pinyinAscii ' + v.pinyinAscii + ' did not resolve to ' + v.code);
  }
  if (Array.isArray(v.codeAliases)) {
    for (const alias of v.codeAliases) {
      const a = XH.syllableToCode(alias);
      if (!a || a.code !== v.code) fail('alias ' + alias + ' did not canonicalize to ' + v.code);
    }
  }
  if (typeof v.writtenFinal === 'string') {
    const wf = v.initial ? v.pinyin.slice(v.initial.length) : v.pinyin;
    if (wf !== v.writtenFinal) fail('writtenFinal mismatch (' + wf + ' vs ' + v.writtenFinal + ')');
  }
  if (typeof v.char === 'string' && v.initial !== undefined && v.final !== undefined) {
    // char default readings are informational (polyphones: 曾 zēng/céng, 还 huán/hái)
  }
}

test('all 477 syllables, 12 zero initials and 133 tricky vectors validate (incl. aliases)', () => {
  ok(fs.existsSync(vectorsPath), 'missing ' + vectorsPath);
  const V = JSON.parse(fs.readFileSync(vectorsPath, 'utf8'));
  eq(V.scheme, 'xiaohe');
  eq([V.syllables.length, V.zeroInitials.length, V.tricky.length], [477, 12, 133], 'vector counts');
  const problems = [];
  for (const v of V.syllables) vectorEntry(v, 'syllables', problems);
  for (const v of V.zeroInitials) vectorEntry(v, 'zeroInitials', problems);
  for (const v of V.tricky) vectorEntry(v, 'tricky', problems);
  // final table examples
  let finalExamples = 0;
  for (const f of V.finals) {
    for (const ex of f.examples || []) {
      finalExamples += 1;
      const r = XH.syllableToCode(ex.pinyin);
      if (!r) { problems.push('finals[' + f.final + '] example ' + ex.pinyin + ': null'); continue; }
      if (f.key !== null && f.key !== undefined && r.finalKey !== f.key) problems.push('finals[' + f.final + '] ' + ex.pinyin + ' finalKey ' + r.finalKey + ' != ' + f.key);
      if (ex.code !== undefined && r.code !== ex.code) problems.push('finals[' + f.final + '] ' + ex.pinyin + ' code ' + r.code + ' != ' + ex.code);
    }
  }
  // initialKeys table
  for (const [initial, key] of Object.entries(V.initialKeys)) {
    const sample = V.syllables.find((s) => s.initial === initial);
    if (!sample) { problems.push('initialKeys[' + initial + ']: no sample'); continue; }
    const r = XH.syllableToCode(sample.pinyin);
    if (!r || r.initialKey !== key) problems.push('initialKeys[' + initial + '] expected ' + key);
  }
  eq(problems, [], 'vector mismatches');
  eq(finalExamples, 289, 'final examples');
  console.log('       vectors: 477 syllables + 12 zeroInitials + 133 tricky + ' + finalExamples + ' final examples validated, 0 mismatches');
});

/* ------------------------------------------------------------------ */
/* 7. analyze()                                                        */
/* ------------------------------------------------------------------ */

section('7. analyze() — units, charIndex, polyphones and corrections');

const SENT = '小鹤双拼，让每个音节只需两键。';
const SENT_UNITS = [
  ['小', 0, 'xiǎo', 'xiao', 'x', 'iao', 'xn'],
  ['鹤', 1, 'hè', 'he', 'h', 'e', 'he'],
  ['双', 2, 'shuāng', 'shuang', 'sh', 'uang', 'ul'],
  ['拼', 3, 'pīn', 'pin', 'p', 'in', 'pb'],
  ['让', 5, 'ràng', 'rang', 'r', 'ang', 'rh'],
  ['每', 6, 'měi', 'mei', 'm', 'ei', 'mw'],
  ['个', 7, 'gè', 'ge', 'g', 'e', 'ge'],
  ['音', 8, 'yīn', 'yin', 'y', 'in', 'yb'],
  ['节', 9, 'jié', 'jie', 'j', 'ie', 'jp'],
  ['只', 10, 'zhǐ', 'zhi', 'zh', 'i', 'vi'],
  ['需', 11, 'xū', 'xu', 'x', 'u', 'xu'],
  ['两', 12, 'liǎng', 'liang', 'l', 'iang', 'll'],
  ['键', 13, 'jiàn', 'jian', 'j', 'ian', 'jm'],
];

test("analyze('小鹤双拼，让每个音节只需两键。') has exact units, charIndex and skipped", () => {
  const r = XH.analyze(SENT);
  eq(r.text, SENT);
  eq(r.hanziCount, 13);
  eq(r.practiceCount, 13);
  eq(r.units.length, 13);
  eq(r.units.map((u) => u.char), SENT_UNITS.map((x) => x[0]));
  eq(r.units.map((u) => u.charIndex), SENT_UNITS.map((x) => x[1]));
  eq(r.units.map((u) => u.pinyin), SENT_UNITS.map((x) => x[2]));
  eq(r.units.map((u) => u.pinyinPlain), SENT_UNITS.map((x) => x[3]));
  eq(r.units.map((u) => u.initial), SENT_UNITS.map((x) => x[4]));
  eq(r.units.map((u) => u.final), SENT_UNITS.map((x) => x[5]));
  eq(r.units.map((u) => u.code), SENT_UNITS.map((x) => x[6]));
  for (const u of r.units) {
    eq(Object.keys(u), UNIT_KEYS, 'unit shape for ' + u.char);
    eq(u.code, u.initialKey + u.finalKey, 'code invariant for ' + u.char);
    eq(u.zeroInitial, false);
    ok(CODE_RE.test(u.code), 'invalid code ' + u.code);
    eq(SENT.slice(u.charIndex, u.charIndex + u.char.length), u.char, 'charIndex points at char');
  }
  // pinyinPlain for 小/双/需/键 is xiao/shuang/xu/jian; assert explicitly
  eq([r.units[0].pinyinPlain, r.units[2].pinyinPlain, r.units[10].pinyinPlain, r.units[12].pinyinPlain], ['xiao', 'shuang', 'xu', 'jian']);
  eq(r.skipped, [
    { char: '，', charIndex: 4, reason: 'non-hanzi' },
    { char: '。', charIndex: 14, reason: 'non-hanzi' },
  ]);
});

test('unit charIndex is the UTF-16 index into the original JS string', () => {
  const r = XH.analyze('小鹤双拼，让每个音节只需两键。');
  for (const u of r.units) eq(SENT[u.charIndex], u.char, 'text[charIndex]');
  // SENT chars: 0 小,1 鹤,2 双,3 拼,4 ，,5 让,6 每,7 个,8 音,9 节,10 只,11 需,12 两,13 键,14 。
  eq(r.units[4].charIndex, 5);
  eq(r.units[12].charIndex, 13);
});

const POLYPHONE_CASES = [
  // [text, expected pinyin (units joined), expected codes (units joined)]
  ['音乐', 'yīn yuè', 'yb yt'],
  ['快乐', 'kuài lè', 'kk le'],
  ['银行', 'yín háng', 'yb hh'],
  ['行走', 'xíng zǒu', 'xk zz'],
  ['长大', 'zhǎng dà', 'vh da'],
  ['长度', 'cháng dù', 'ih du'],
  ['我们', 'wǒ men', 'wo mf'],
  ['只要', 'zhǐ yào', 'vi yc'],
  ['还是', 'hái shì', 'hd ui'],
  ['归还', 'guī huán', 'gv hr'],
  ['觉得', 'jué de', 'jt de'],
  ['睡觉', 'shuì jiào', 'uv jn'],
  ['数学', 'shù xué', 'uu xt'],
  ['数一数', 'shǔ yi shǔ', 'uu yi uu'],
  ['朝阳', 'cháo yáng', 'ic yh'],
  ['朝代', 'cháo dài', 'ic dd'],
  ['重要', 'zhòng yào', 'vs yc'],
  ['重复', 'chóng fù', 'is fu'],
  ['传记', 'zhuàn jì', 'vr ji'],
  ['传说', 'chuán shuō', 'ir uo'],
  ['干净', 'gān jìng', 'gj jk'],
  ['干活', 'gàn huó', 'gj ho'],
  ['你好', 'nǐ hǎo', 'ni hc'],
  ['你好吗', 'nǐ hǎo ma', 'ni hc ma'],
  ['薄雾', 'bó wù', 'bo wu'],
  ['弯曲', 'wān qū', 'wj qu'],
  ['调节', 'tiáo jié', 'tn jp'],
  ['散步', 'sàn bù', 'sj bu'],
  ['行走在银行旁边', 'xíng zǒu zài yín háng páng biān', 'xk zz zd yb hh ph bm'],
  ['归还还是借出', 'guī huán hái shì jiè chū', 'gv hr hd ui jp iu'],
  ['音乐让我快乐', 'yīn yuè ràng wǒ kuài lè', 'yb yt rh wo kk le'],
  ['觉得睡觉很重要', 'jué de shuì jiào hěn zhòng yào', 'jt de uv jn hf vs yc'],
  ['重要的事情重复做', 'zhòng yào de shì qíng chóng fù zuò', 'vs yc de ui qk is fu zo'],
  ['传记传说都是故事', 'zhuàn jì chuán shuō dōu shì gù shì', 'vr ji ir uo dz ui gu ui'],
  ['朝阳升起，朝代更替', 'cháo yáng shēng qǐ cháo dài gēng tì', 'ic yh ug qi ic dd gg ti'],
  ['我们都在学习', 'wǒ men dōu zài xué xí', 'wo mf dz zd xt xi'],
  ['他慢慢地走过来', 'tā màn màn de zǒu guò lái', 'ta mj mj de zz go ld'],
  ['他跑得很快', 'tā pǎo de hěn kuài', 'ta pc de hf kk'],
  ['他看着窗外', 'tā kàn zhe chuāng wài', 'ta kj ve il wd'],
  ['我长大了', 'wǒ zhǎng dà le', 'wo vh da le'],
  ['他和我都笑了', 'tā hé wǒ dōu xiào le', 'ta he wo dz xn le'],
  ['数一数数学题', 'shǔ yi shǔ shù xué tí', 'uu yi uu uu xt ti'],
];

test('context polyphones resolve correctly for all listed pairs (and sentences)', () => {
  for (const [text, pinyin, codes] of POLYPHONE_CASES) {
    const r = XH.analyze(text);
    eq(r.units.map((u) => u.pinyin).join(' '), pinyin, 'pinyin: ' + text);
    eq(r.units.map((u) => u.code).join(' '), codes, 'codes: ' + text);
    for (const u of r.units) {
      ok(CODE_RE.test(u.code), text + ' invalid code ' + u.code);
      const back = XH.syllableToCode(u.pinyinPlain);
      ok(back && back.code === u.code, text + ' unit ' + u.char + ' code not reproducible from pinyinPlain ' + u.pinyinPlain);
      eq(u.zeroInitial, back.zeroInitial, text + ' zeroInitial mismatch for ' + u.char);
    }
  }
});

test('single-character defaults for 都/地/得/着/了/和', () => {
  const expected = [
    ['都', 'dōu', 'dz'], ['地', 'dì', 'di'], ['得', 'dé', 'de'],
    ['着', 'zhe', 've'], ['了', 'liǎo', 'ln'], ['和', 'hé', 'he'],
  ];
  for (const [ch, pinyin, code] of expected) {
    const c = XH.charToCode(ch);
    ok(c, 'charToCode null for ' + ch);
    eq([c.pinyin, c.code], [pinyin, code], 'default ' + ch);
    const r = XH.analyze(ch);
    eq([r.units[0].pinyin, r.units[0].code], [pinyin, code], 'analyze default ' + ch);
  }
});

const CORRECTION_CASES = [
  // 长
  ['长得很高', 'zhǎng de hěn gāo', 'vh de hf gc'],
  ['长高', 'zhǎng gāo', 'vh gc'],
  ['长女', 'zhǎng nǚ', 'vh nv'],
  ['长孙女', 'zhǎng sūn nǚ', 'vh sy nv'],
  ['局长', 'jú zhǎng', 'ju vh'],
  ['处长', 'chù zhǎng', 'iu vh'],
  ['馆长', 'guǎn zhǎng', 'gr vh'],
  ['秘书长', 'mì shū zhǎng', 'mi uu vh'],
  ['校长', 'xiào zhǎng', 'xn vh'],
  ['学校长期', 'xué xiào cháng qī', 'xt xn ih qi'],
  ['研究所所长', 'yán jiū suǒ suǒ zhǎng', 'yj jq so so vh'],
  ['研究所长期', 'yán jiū suǒ cháng qī', 'yj jq so ih qi'],
  ['各有所长', 'gè yǒu suǒ cháng', 'ge yz so ih'],
  ['一技之长', 'yí jì zhī cháng', 'yi ji vi ih'],
  ['一家之长', 'yì jiā zhī zhǎng', 'yi jx vi vh'],
  ['草长莺飞', 'cǎo zhǎng yīng fēi', 'cc vh yk fw'],
  ['此消彼长', 'cǐ xiāo bǐ zhǎng', 'ci xn bi vh'],
  ['拔苗助长', 'bá miáo zhù zhǎng', 'ba mn vu vh'],
  ['教学相长', 'jiào xué xiāng zhǎng', 'jn xt xl vh'],
  ['助长', 'zhù zhǎng', 'vu vh'],
  ['长相', 'zhǎng xiàng', 'vh xl'],
  ['长相思', 'cháng xiāng sī', 'ih xl si'],
  // 还
  ['还书', 'huán shū', 'hr uu'],
  ['还钱', 'huán qián', 'hr qm'],
  ['还我河山', 'huán wǒ hé shān', 'hr wo he uj'],
  ['以牙还牙', 'yǐ yá huán yá', 'yi ya hr ya'],
  ['返老还童', 'fǎn lǎo huán tóng', 'fj lc hr ts'],
  // 乐
  ['乐手', 'yuè shǒu', 'yt uz'],
  ['乐声', 'yuè shēng', 'yt ug'],
  ['乐迷', 'yuè mí', 'yt mi'],
  // 系 / 圈 / 率 / 泊 / 屏 / 宿
  ['系鞋带', 'jì xié dài', 'ji xp dd'],
  ['系扣子', 'jì kòu zǐ', 'ji kz zi'],
  ['圈养', 'juàn yǎng', 'jr yh'],
  ['圈舍', 'juàn shè', 'jr ue'],
  ['牛圈', 'niú juàn', 'nq jr'],
  ['率先', 'shuài xiān', 'uk xm'],
  ['率队', 'shuài duì', 'uk dv'],
  ['湖泊', 'hú pō', 'hu po'],
  ['梁山泊', 'liáng shān pō', 'll uj po'],
  ['屏住', 'bǐng zhù', 'bk vu'],
  ['屏除', 'bǐng chú', 'bk iu'],
  ['一宿', 'yí xiǔ', 'yi xq'],
  ['半宿', 'bàn xiǔ', 'bj xq'],
  // 薄
  ['薄利多销', 'bó lì duō xiāo', 'bo li do xn'],
  ['薄面', 'bó miàn', 'bo mm'],
  ['喷薄', 'pēn bó', 'pf bo'],
  ['喷薄而出', 'pēn bó ér chū', 'pf bo er iu'],
  // 传
  ['水浒传', 'shuǐ hǔ zhuàn', 'uv hu vr'],
  ['左传', 'zuǒ zhuàn', 'zo vr'],
  ['公羊传', 'gōng yáng zhuàn', 'gs yh vr'],
  ['谷梁传', 'gǔ liáng zhuàn', 'gu ll vr'],
  ['传记', 'zhuàn jì', 'vr ji'],
  ['自传', 'zì zhuàn', 'zi vr'],
  // 朝
  ['朝三暮四', 'zhāo sān mù sì', 'vc sj mu si'],
  ['朝令夕改', 'zhāo lìng xī gǎi', 'vc lk xi gd'],
  ['朝思暮想', 'zhāo sī mù xiǎng', 'vc si mu xl'],
  ['朝日', 'zhāo rì', 'vc ri'],
  ['朝日新闻', 'cháo rì xīn wén', 'ic ri xb wf'],
  ['朝气蓬勃', 'zhāo qì péng bó', 'vc qi pg bo'],
  ['朝阳', 'cháo yáng', 'ic yh'],
  // 数
  ['数数', 'shǔ shù', 'uu uu'],
  ['数见不鲜', 'shuò jiàn bù xiān', 'uo jm bu xm'],
  ['数不清', 'shǔ bù qīng', 'uu bu qk'],
  ['数得清', 'shǔ de qīng', 'uu de qk'],
  ['数得着', 'shǔ de zháo', 'uu de vc'],
  ['数九寒天', 'shǔ jiǔ hán tiān', 'uu jq hj tm'],
  ['数伏', 'shǔ fú', 'uu fu'],
  ['数奇', 'shù qí', 'uu qi'],
  // 教 / 参差 / 色 / 钻 / 夹岸 / 便要还家
  ['教书', 'jiāo shū', 'jn uu'],
  ['教课', 'jiāo kè', 'jn ke'],
  ['参差', 'cēn cī', 'cf ci'],
  ['参差错落', 'cēn cī cuò luò', 'cf ci co lo'],
  ['参差不齐', 'cēn cī bù qí', 'cf ci bu qi'],
  ['掉色', 'diào shǎi', 'dn ud'],
  ['色子', 'shǎi zǐ', 'ud zi'],
  ['落色', 'lào shǎi', 'lc ud'],
  ['钻木取火', 'zuān mù qǔ huǒ', 'zr mu qu ho'],
  ['钻出来', 'zuān chū lái', 'zr iu ld'],
  ['夹岸', 'jiā àn', 'jx an'],
  ['便要还家', 'biàn yāo huán jiā', 'bm yc hr jx'],
  // 重
  ['重组', 'chóng zǔ', 'is zu'],
  ['重聚', 'chóng jù', 'is ju'],
  ['重振', 'chóng zhèn', 'is vf'],
  ['重洋', 'chóng yáng', 'is yh'],
  ['重读', 'chóng dú', 'is du'],
  ['重读音节', 'zhòng dú yīn jié', 'vs du yb jp'],
  ['重男轻女', 'zhòng nán qīng nǚ', 'vs nj qk nv'],
  // 行
  ['行间', 'háng jiān', 'hh jm'],
  ['字里行间', 'zì lǐ háng jiān', 'zi li hh jm'],
  ['行市', 'háng shì', 'hh ui'],
  // 都
  ['古都', 'gǔ dū', 'gu du'],
  ['国都', 'guó dū', 'go du'],
  ['大都会', 'dà dū huì', 'da du hv'],
  // 和 / 着 / 咯 / 呗 / 嗯 / 呣 / 应和
  ['和面', 'huó miàn', 'ho mm'],
  ['和面机', 'huó miàn jī', 'ho mm ji'],
  ['和面时', 'huó miàn shí', 'ho mm ui'],
  ['和面包', 'hé miàn bāo', 'he mm bc'],
  ['牛奶和面包', 'niú nǎi hé miàn bāo', 'nq nd he mm bc'],
  ['水和面', 'shuǐ hé miàn', 'uv he mm'],
  ['和泥', 'huó ní', 'ho ni'],
  ['和稀泥', 'huò xī ní', 'ho xi ni'],
  ['和诗', 'hè shī', 'he ui'],
  ['和韵', 'hè yùn', 'he yy'],
  ['和牌', 'hú pái', 'hu pd'],
  ['和了', 'hú le', 'hu le'],
  ['和了解', 'hé liǎo jiě', 'he ln jp'],
  ['应和', 'yìng hè', 'yk he'],
  ['一唱一和', 'yí chàng yí hè', 'yi ih yi he'],
  ['曲高和寡', 'qǔ gāo hè guǎ', 'qu gc he gx'],
  ['暖和', 'nuǎn huo', 'nr ho'],
  ['和好', 'hé hǎo', 'he hc'],
  ['着慌', 'zháo huāng', 'vc hl'],
  ['着忙', 'zháo máng', 'vc mh'],
  ['穿着打扮', 'chuān zhuó dǎ bàn', 'ir vo da bj'],
  ['衣着', 'yī zhuó', 'yi vo'],
  ['沉着', 'chén zhuó', 'if vo'],
  ['着落', 'zhuó luò', 'vo lo'],
  ['着火', 'zháo huǒ', 'vc ho'],
  // 只 (zhǐ adverb vs zhī measure word)
  ['只需', 'zhǐ xū', 'vi xu'],
  ['只有', 'zhǐ yǒu', 'vi yz'],
  ['只争朝夕', 'zhǐ zhēng zhāo xī', 'vi vg vc xi'],
  ['只此一家', 'zhǐ cǐ yì jiā', 'vi ci yi jx'],
  ['一只会飞的鸟', 'yì zhī huì fēi de niǎo', 'yi vi hv fw de nn'],
  ['只言片语', 'zhī yán piàn yǔ', 'vi yj pm yu'],
  ['嗯', 'en', 'en'],
  ['呣', 'mu', 'mu'],
  ['好咯', 'hǎo lo', 'hc lo'],
  ['走咯', 'zǒu lo', 'zz lo'],
  ['好呗', 'hǎo bei', 'hc bw'],
];

test('curated polyphone corrections: 长/还/乐/系/圈/率/泊/屏/宿/薄/传/朝/数/教/行/重/和/着/…', () => {
  for (const [text, pinyin, codes] of CORRECTION_CASES) {
    const r = XH.analyze(text);
    eq(r.units.map((u) => u.pinyin).join(' '), pinyin, 'pinyin: ' + text);
    eq(r.units.map((u) => u.code).join(' '), codes, 'codes: ' + text);
    for (const u of r.units) {
      ok(CODE_RE.test(u.code), text + ' invalid code ' + u.code);
      eq(u.code, u.initialKey + u.finalKey, text + ' key invariant');
    }
  }
});

test('得 (de / dé / děi) is resolved by context', () => {
  const cases = [
    ['我得走了', 'wǒ děi zǒu le', 'dw'],
    ['你得努力', 'nǐ děi nǔ lì', 'dw'],
    ['我们得走了', 'wǒ men děi zǒu le', 'dw'],
    ['这得多少钱', 'zhè děi duō shǎo qián', 'dw'],
    ['还得多久', 'hái děi duō jiǔ', 'dw'],
    ['取得多少', 'qǔ dé duō shǎo', 'de'],
    ['我得出去了', 'wǒ děi chū qù le', 'dw'],
    ['我得出国', 'wǒ děi chū guó', 'dw'],
    ['我得出一个结论', 'wǒ dé chū yí gè jié lùn', 'de'],
    ['我得知这个消息', 'wǒ dé zhī zhè ge xiāo xī', 'de'],
    ['你得知道', 'nǐ děi zhī dào', 'dw'],
    ['你得了解', 'nǐ děi liǎo jiě', 'dw'],
    ['我得了奖', 'wǒ dé le jiǎng', 'de'],
    ['你得了吧', 'nǐ dé le ba', 'de'],
    ['不得不', 'bù dé bù', 'de'],
    ['我还得去', 'wǒ hái děi qù', 'dw'],
    ['我还得了一个奖', 'wǒ hái dé le yí gè jiǎng', 'de'],
    ['跑得快', 'pǎo de kuài', 'de'],
    ['长得很高', 'zhǎng de hěn gāo', 'de'],
    ['高兴得很', 'gāo xìng de hěn', 'de'],
    ['跑得不快', 'pǎo de bú kuài', 'de'],
    ['觉得不错', 'jué de bú cuò', 'de'],
    ['数得清', 'shǔ de qīng', 'de'],
    ['数得着', 'shǔ de zháo', 'de'],
    ['干得很好', 'gān de hěn hǎo', 'de'],
    ['同学们得赶紧', 'tóng xué men děi gǎn jǐn', 'dw'],
  ];
  for (const [text, pinyin, deCode] of cases) {
    const r = XH.analyze(text);
    eq(r.units.map((u) => u.pinyin).join(' '), pinyin, 'pinyin: ' + text);
    const at = [...text].indexOf('得');
    const unit = r.units.find((u) => u.charIndex === at);
    ok(unit, 'no 得 unit in ' + text);
    eq(unit.code, deCode, '得 code in ' + text);
  }
});

test('地 (dì / de): adverbial particle vs place/earth', () => {
  const cases = [
    ['慢慢地', 'màn màn de', 'mj mj de'],
    ['轻轻地', 'qīng qīng de', 'qk qk de'],
    ['忽地', 'hū de', 'hu de'],
    ['猛地', 'měng de', 'mg de'],
    ['蓦地', 'mò de', 'mo de'],
    ['风轻悄悄地', 'fēng qīng qiāo qiāo de', 'fg qk qn qn de'],
    ['蜜蜂嗡嗡地闹着', 'mì fēng wēng wēng de nào zhe', 'mi fg wg wg de nc ve'],
    ['认真地工作', 'rèn zhēn de gōng zuò', 'rf vf de gs zo'],
    ['呼朋引伴地卖弄', 'hū péng yǐn bàn de mài nòng', 'hu pg yb bj de md ns'],
    ['嘹亮地响着', 'liáo liàng de xiǎng zhe', 'ln ll de xl ve'],
    ['瑟缩地做梦', 'sè suō de zuò mèng', 'se so de zo mg'],
    ['冻得红惨惨地', 'dòng dé hóng cǎn cǎn de', 'ds de hs cj cj de'],
    ['闪闪地䀹着', 'shǎn shǎn de zhe', 'uj uj de ve'],
    ['他慢慢地走过来', 'tā màn màn de zǒu guò lái', 'ta mj mj de zz go ld'],
    ['她高兴地笑了', 'tā gāo xìng de xiào le', 'ta gc xk de xn le'],
    ['安全地到达', 'ān quán de dào dá', 'an qr de dc da'],
    ['脚踏实地地工作', 'jiǎo tà shí dì de gōng zuò', 'jn ta ui di de gs zo'],
    ['土地平旷', 'tǔ dì píng kuàng', 'tu di pk kl'],
    ['目的地', 'mù dì dì', 'mu di di'],
    ['安全地带', 'ān quán dì dài', 'an qr di dd'],
    ['天空中飘着白云', 'tiān kōng zhōng piāo zhe bái yún', 'tm ks vs pn ve bd yy'],
  ];
  for (const [text, pinyin, codes] of cases) {
    const r = XH.analyze(text);
    eq(r.units.map((u) => u.pinyin).join(' '), pinyin, 'pinyin: ' + text);
    eq(r.units.map((u) => u.code).join(' '), codes, 'codes: ' + text);
  }
  // 䀹 is outside pinyin-pro's data → skipped as unreadable, not crashed.
  const r = XH.analyze('闪闪地䀹着');
  eq(r.skipped, [{ char: '䀹', charIndex: 3, reason: 'unreadable' }]);
  eq([r.hanziCount, r.practiceCount], [5, 4]); // 5 Hanzi incl. unreadable 䀹; 4 practiceable
});

/* ------------------------------------------------------------------ */
/* 8. charToCode()                                                     */
/* ------------------------------------------------------------------ */

section('8. charToCode()');

test('default readings and exact result shape', () => {
  const cases = [
    ['都', 'dōu', 'dou', 'dz'], ['地', 'dì', 'di', 'di'], ['得', 'dé', 'de', 'de'],
    ['着', 'zhe', 'zhe', 've'], ['了', 'liǎo', 'liao', 'ln'], ['和', 'hé', 'he', 'he'],
    ['长', 'cháng', 'chang', 'ih'], ['还', 'hái', 'hai', 'hd'], ['乐', 'lè', 'le', 'le'],
    ['行', 'xíng', 'xing', 'xk'], ['重', 'zhòng', 'zhong', 'vs'], ['朝', 'cháo', 'chao', 'ic'],
    ['数', 'shù', 'shu', 'uu'], ['传', 'chuán', 'chuan', 'ir'], ['薄', 'báo', 'bao', 'bc'],
    ['泊', 'bó', 'bo', 'bo'], ['屏', 'píng', 'ping', 'pk'], ['宿', 'sù', 'su', 'su'],
    ['圈', 'quān', 'quan', 'qr'], ['率', 'lǜ', 'lü', 'lv'], ['系', 'xì', 'xi', 'xi'],
    ['觉', 'jué', 'jue', 'jt'], ['色', 'sè', 'se', 'se'], ['熟', 'shú', 'shu', 'uu'],
    ['血', 'xuè', 'xue', 'xt'], ['曾', 'céng', 'ceng', 'cg'], ['谁', 'shuí', 'shui', 'uv'],
    ['嗯', 'en', 'en', 'en'], ['呣', 'mu', 'mu', 'mu'], ['咯', 'lo', 'lo', 'lo'],
    ['呗', 'bei', 'bei', 'bw'], ['鞥', 'ēng', 'eng', 'eg'], ['诶', 'ēi', 'ei', 'ei'],
  ];
  for (const [ch, pinyin, plain, code] of cases) {
    const c = XH.charToCode(ch);
    ok(c, 'charToCode null for ' + ch);
    eq(Object.keys(c), CHAR_KEYS, 'charToCode shape for ' + ch);
    eq([c.char, c.pinyin, c.pinyinPlain, c.code], [ch, pinyin, plain, code], 'charToCode ' + ch);
    eq(c.code, c.initialKey + c.finalKey, 'charToCode key invariant ' + ch);
    eq(c.zeroInitial, code.length === 2 && (ch === '嗯' || ch === '诶' || ch === '鞥'), 'charToCode zeroInitial ' + ch);
    ok(CODE_RE.test(c.code), 'invalid code for ' + ch);
  }
});

test('context, index, multi-character and explicit-reading options', () => {
  const ctx = [
    ['乐', '音乐', null, 'yuè', 'yt'],
    ['乐', '快乐', null, 'lè', 'le'],
    ['行', '银行', null, 'háng', 'hh'],
    ['行', '行走', null, 'xíng', 'xk'],
    ['长', '长大', null, 'zhǎng', 'vh'],
    ['长', '长度', null, 'cháng', 'ih'],
    ['地', '慢慢地走', null, 'de', 'de'],
    ['地', '土地', null, 'dì', 'di'],
    ['得', '跑得快', null, 'de', 'de'],
    ['得', '我得走了', null, 'děi', 'dw'],
    ['和', '和面', null, 'huó', 'ho'],
    ['和', '我和他', null, 'hé', 'he'],
    ['朝', '朝三暮四', null, 'zhāo', 'vc'],
    ['朝', '朝阳', null, 'cháo', 'ic'],
    ['数', '数一数', null, 'shǔ', 'uu'],
    ['数', '数学', null, 'shù', 'uu'],
    ['重', '重复', null, 'chóng', 'is'],
    ['重', '重要', null, 'zhòng', 'vs'],
    ['还', '还书', null, 'huán', 'hr'],
    ['还', '还是', null, 'hái', 'hd'],
    ['乐', '音乐', 1, 'yuè', 'yt'],
    ['长', '长大后', 0, 'zhǎng', 'vh'],
    ['地', '慢慢地走', 2, 'de', 'de'],
  ];
  for (const [ch, context, index, pinyin, code] of ctx) {
    const opts = index === null ? { context } : { context, index };
    const c = XH.charToCode(ch, opts);
    ok(c, 'charToCode null for ' + ch + ' in ' + context);
    eq([c.char, c.pinyin, c.code], [ch, pinyin, code], ch + ' in ' + context + (index === null ? '' : ' @' + index));
    eq(c.code, c.initialKey + c.finalKey);
  }
  // multi-character string → treated as context, first Hanzi unit
  eq([XH.charToCode('长得很高').char, XH.charToCode('长得很高').pinyin, XH.charToCode('长得很高').code], ['长', 'zhǎng', 'vh']);
  eq([XH.charToCode('银行').char, XH.charToCode('银行').code], ['银', 'yb']);
  // explicit reading option (tone-marked and plain)
  eq([XH.charToCode('乐', { reading: 'yuè' }).pinyin, XH.charToCode('乐', { reading: 'yuè' }).code], ['yuè', 'yt']);
  eq([XH.charToCode('乐', { reading: 'yue' }).pinyin, XH.charToCode('乐', { reading: 'yue' }).code], ['yue', 'yt']);
  eq([XH.charToCode('女', { reading: 'nǚ' }).pinyin, XH.charToCode('女', { reading: 'nǚ' }).code], ['nǚ', 'nv']);
  eq(XH.charToCode('乐', { reading: 'not-a-syllable' }), null);
  // context that does not contain the char falls back to the isolated reading
  eq([XH.charToCode('乐', { context: '你好' }).pinyin, XH.charToCode('乐', { context: '你好' }).code], ['lè', 'le']);
});

test('charToCode null cases and zero-initial results', () => {
  for (const bad of ['A', '1', '，', ' ', '', '😀', '㐀', '㐁', null, undefined, 123, {}, []]) {
    eq(XH.charToCode(bad), null, 'null expected for ' + JSON.stringify(bad));
  }
  for (const [ch, code, ik, fk] of [['爱', 'ai', 'a', 'i'], ['安', 'an', 'a', 'n'], ['昂', 'ah', 'a', 'h'], ['而', 'er', 'e', 'r'], ['哦', 'oo', 'o', 'o'], ['鹅', 'ee', 'e', 'e'], ['啊', 'aa', 'a', 'a'], ['诶', 'ei', 'e', 'i'], ['奥', 'ao', 'a', 'o'], ['欧', 'ou', 'o', 'u'], ['恩', 'en', 'e', 'n'], ['鞥', 'eg', 'e', 'g']]) {
    const c = XH.charToCode(ch);
    ok(c, 'charToCode null for ' + ch);
    eq([c.code, c.initial, c.zeroInitial, c.initialKey, c.finalKey], [code, '', true, ik, fk], 'zero-initial char ' + ch);
    eq(c.code, c.initialKey + c.finalKey);
  }
});

/* ------------------------------------------------------------------ */
/* 9. pinyin() wrapper                                                 */
/* ------------------------------------------------------------------ */

section('9. pinyin() convenience wrapper');

test('default tone-marked output mirrors pinyin-pro spacing (corrections applied)', () => {
  const cases = [
    [SENT, 'xiǎo hè shuāng pīn ， ràng měi gè yīn jié zhǐ xū liǎng jiàn 。'],
    ['你好，世界！', 'nǐ hǎo ， shì jiè ！'],
    ['小鹤 双拼，ABC 123！', 'xiǎo hè   shuāng pīn ， A B C   1 2 3 ！'],
    ['中文\n换行\t制表', 'zhōng wén \n huàn háng \t zhì biǎo'],
    ['表情😀中文', 'biǎo qíng 😀 zhōng wén'],
    ['长得很高', 'zhǎng de hěn gāo'],
    ['数一数', 'shǔ yi shǔ'],
    ['嗯', 'en'],
    ['好咯', 'hǎo lo'],
    ['和面', 'huó miàn'],
    ['水浒传', 'shuǐ hǔ zhuàn'],
    ['', ''],
    ['A B', 'A   B'], // tokens are per code point, joined with one space (pinyin-pro format)
  ];
  for (const [text, expected] of cases) eq(XH.pinyin(text), expected, 'pinyin(' + JSON.stringify(text) + ')');
});

test('toneType none and num; options object/string; invalid toneType fallback', () => {
  eq(XH.pinyin(SENT, { toneType: 'none' }), 'xiao he shuang pin ， rang mei ge yin jie zhi xu liang jian 。');
  eq(XH.pinyin(SENT, { toneType: 'num' }), 'xiao3 he4 shuang1 pin1 ， rang4 mei3 ge4 yin1 jie2 zhi3 xu1 liang3 jian4 。');
  eq(XH.pinyin(SENT, 'none'), XH.pinyin(SENT, { toneType: 'none' }));
  eq(XH.pinyin(SENT, { toneType: 'bogus' }), XH.pinyin(SENT));
  eq(XH.pinyin('长得很高', { toneType: 'none' }), 'zhang de hen gao');
  eq(XH.pinyin('数一数', { toneType: 'num' }), 'shu3 yi0 shu3');
  eq(XH.pinyin('嗯', { toneType: 'num' }), 'en0');
  eq(XH.pinyin('谁', { toneType: 'num' }), 'shui2');
  eq(XH.pinyin('女', { toneType: 'num' }), 'nü3');
  eq(XH.pinyin(null), '');
  eq(XH.pinyin(undefined), '');
});

/* ------------------------------------------------------------------ */
/* 10. Robustness                                                      */
/* ------------------------------------------------------------------ */

section('10. Robustness — empty, non-Hanzi, astral, rare, controls');

function validateResult(text, r) {
  eq(r.text, text, 'result.text');
  eq(r.practiceCount, r.units.length, 'practiceCount === units.length');
  ok(r.hanziCount >= r.units.length, 'hanziCount >= units.length');
  const cps = [...text].length;
  eq(r.units.length + r.skipped.length, cps, 'units + skipped === code points');
  const seen = new Set();
  let last = -1;
  for (const u of r.units) {
    eq(Object.keys(u), UNIT_KEYS, 'unit keys');
    ok(CODE_RE.test(u.code), 'bad code ' + u.code);
    eq(u.code, u.initialKey + u.finalKey, 'key invariant');
    ok(typeof u.char === 'string' && u.char.length >= 1, 'unit char');
    ok(u.charIndex >= 0 && u.charIndex < text.length, 'charIndex range');
    eq(text.startsWith(u.char, u.charIndex), true, 'char at charIndex');
    ok(u.charIndex > last, 'units strictly ordered');
    last = u.charIndex;
    ok(!seen.has(u.charIndex), 'duplicate unit index');
    seen.add(u.charIndex);
    ok(u.pinyin && u.pinyinPlain && u.final && u.code, 'non-empty fields');
    ok(u.pinyinPlain === u.pinyinPlain.toLowerCase(), 'pinyinPlain lowercase');
    ok(!/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿ]/.test(u.pinyinPlain), 'pinyinPlain has no tone marks');
  }
  let lastSkip = -1;
  for (const s of r.skipped) {
    eq(Object.keys(s), ['char', 'charIndex', 'reason'], 'skipped keys');
    ok(['non-hanzi', 'unreadable', 'unencodable'].includes(s.reason), 'reason ' + s.reason);
    ok(s.charIndex > lastSkip, 'skipped ordered');
    lastSkip = s.charIndex;
    eq(text.startsWith(s.char, s.charIndex), true, 'skipped char at charIndex');
    ok(!seen.has(s.charIndex), 'index in both unit and skipped');
  }
}

test('empty string and non-string inputs do not crash', () => {
  for (const input of ['', null, undefined]) {
    const r = XH.analyze(input);
    eq(r.text, '');
    eq(r.units, []);
    eq(r.skipped, []);
    eq([r.hanziCount, r.practiceCount], [0, 0]);
  }
  const r = XH.analyze(12345);
  eq(r.text, '12345');
  eq(r.skipped.map((s) => s.char).join(''), '12345');
  eq([r.hanziCount, r.practiceCount], [0, 0]);
  const r2 = XH.analyze('   ');
  eq(r2.skipped.length, 3);
  ok(r2.skipped.every((s) => s.reason === 'non-hanzi'));
});

test('mixed text keeps charIndex exact for Hanzi and skipped non-Hanzi', () => {
  const text = '  小鹤 Hello, 2026！双拼。\n第二行';
  const r = XH.analyze(text);
  validateResult(text, r);
  eq(r.units.map((u) => u.char).join(''), '小鹤双拼第二行');
  eq(r.units.map((u) => u.code).join(' '), 'xn he ul pb di er hh'); // 第二行: 行 háng (line)
  eq(r.units[6].pinyin, 'háng');
  eq(r.skipped.length, 17);
  ok(r.skipped.every((s) => s.reason === 'non-hanzi'));
  eq(r.hanziCount, 7);
  eq(r.practiceCount, 7);
  for (const u of r.units) eq(text.slice(u.charIndex, u.charIndex + 1), u.char);
});

test('astral Hanzi, combining marks, ZWSP/BOM/ZWJ and lone surrogates', () => {
  const samples = [
    ['中\u0301文', 2, 1],
    ['中\u200b文', 2, 1],
    ['\uFEFF中文', 2, 1],
    ['中文\u200d中文', 4, 1],
    ['👨‍👩‍👧‍👦中文', 2, 7],
    ['😀中文', 2, 1],
    ['\uD800中文', 2, 1],
    ['中\r\n文', 2, 2],
    ['〇一二', 3, 0],
    ['々中文', 2, 1],
    ['㐀中文', 2, 1], // Ext-A 㐀 has no reading → unreadable
    ['𠀀中文', 2, 1], // Ext-B 𠀀 has no reading → unreadable (char is a surrogate pair)
    ['中\u0000文', 2, 1],
    ['中　文', 2, 1], // ideographic space
  ];
  for (const [text, unitCount, skipCount] of samples) {
    const r = XH.analyze(text);
    validateResult(text, r);
    eq([r.units.length, r.skipped.length], [unitCount, skipCount], 'counts for ' + JSON.stringify(text));
  }
  // Astral Hanzi is a single skipped entry with a 2-code-unit char, and a UTF-16 index.
  const r = XH.analyze('𠀀中文');
  eq(r.skipped[0], { char: '𠀀', charIndex: 0, reason: 'unreadable' });
  eq(r.units.map((u) => [u.char, u.charIndex]), [['中', 2], ['文', 3]]);
  eq([r.hanziCount, r.practiceCount], [3, 2]);
  // 〇 is a Hanzi and pinyin-pro reads it líng → lk.
  const ling = XH.analyze('〇');
  eq([ling.units[0].pinyin, ling.units[0].code], ['líng', 'lk']);
  // 々 is not a Chinese Hanzi → non-hanzi.
  eq(XH.analyze('々').skipped[0].reason, 'non-hanzi');
  // lone surrogate stays a non-hanzi skipped entry at index 0.
  eq(XH.analyze('\uD800中').skipped[0], { char: '\uD800', charIndex: 0, reason: 'non-hanzi' });
});

test('rare Hanzi without readings are skipped, not dropped or crashed', () => {
  for (const ch of ['㐀', '𠀀']) {
    const r = XH.analyze(ch);
    eq(r.units, []);
    eq(r.skipped, [{ char: ch, charIndex: 0, reason: 'unreadable' }]);
    eq([r.hanziCount, r.practiceCount], [1, 0]);
  }
  const text = '㐀中𠀀文';
  const r = XH.analyze(text);
  validateResult(text, r);
  eq(r.units.map((u) => [u.char, u.charIndex]), [['中', 1], ['文', 4]]);
  eq(r.skipped, [
    { char: '㐀', charIndex: 0, reason: 'unreadable' },
    { char: '𠀀', charIndex: 2, reason: 'unreadable' },
  ]);
  eq([r.hanziCount, r.practiceCount], [4, 2]);
});

/* ------------------------------------------------------------------ */
/* 11. Long article performance                                        */
/* ------------------------------------------------------------------ */

section('11. Long article (1000+ Hanzi) — correctness and < 2 s');

const LONG_PARTS = [
  '盼望着，盼望着，东风来了，春天的脚步近了。一切都像刚睡醒的样子，欣欣然张开了眼。山朗润起来了，水涨起来了，太阳的脸红起来了。小草偷偷地从土里钻出来，嫩嫩的，绿绿的。园子里，田野里，瞧去，一大片一大片满是的。坐着，躺着，打两个滚，踢几脚球，赛几趟跑，捉几回迷藏。风轻悄悄的，草软绵绵的。',
  '花下成千成百的蜜蜂嗡嗡地闹着，大小的蝴蝶飞来飞去。野花遍地是：杂样儿，有名字的，没名字的，散在草丛里，像眼睛，像星星，还眨呀眨的。鸟儿将窠巢安在繁花嫩叶当中，高兴起来了，呼朋引伴地卖弄清脆的喉咙，唱出宛转的曲子，与轻风流水应和着。牛背上牧童的短笛，这时候也成天嘹亮地响着。',
  '山不在高，有仙则名。水不在深，有龙则灵。斯是陋室，惟吾德馨。苔痕上阶绿，草色入帘青。谈笑有鸿儒，往来无白丁。可以调素琴，阅金经。无丝竹之乱耳，无案牍之劳形。南阳诸葛庐，西蜀子云亭。孔子云：何陋之有？',
  '晋太元中，武陵人捕鱼为业。缘溪行，忘路之远近。忽逢桃花林，夹岸数百步，中无杂树，芳草鲜美，落英缤纷。渔人甚异之，复前行，欲穷其林。林尽水源，便得一山，山有小口，仿佛若有光。便舍船，从口入。初极狭，才通人。复行数十步，豁然开朗。土地平旷，屋舍俨然，有良田、美池、桑竹之属。阡陌交通，鸡犬相闻。其中往来种作，男女衣着，悉如外人。黄发垂髫，并怡然自乐。',
  '便要还家，设酒杀鸡作食。村中闻有此人，咸来问讯。自云先世避秦时乱，率妻子邑人来此绝境，不复出焉，遂与外人间隔。问今是何世，乃不知有汉，无论魏晋。此人一一为具言所闻，皆叹惋。余人各复延至其家，皆出酒食。停数日，辞去。此中人语云：不足为外人道也。',
  '既出，得其船，便扶向路，处处志之。及郡下，诣太守，说如此。太守即遣人随其往，寻向所志，遂迷，不复得路。南阳刘子骥，高尚士也，闻之，欣然规往。未果，寻病终。后遂无问津者。',
];
const LONG_ARTICLE = LONG_PARTS.join('\n').repeat(2);

test('analyzes 1000+ Hanzi in under 2 s; every Hanzi is a unit with a valid 2-letter code', () => {
  ok(LONG_ARTICLE.length > 1500, 'fixture too short');
  let t0 = performance.now();
  const r = XH.analyze(LONG_ARTICLE);
  const ms = performance.now() - t0;
  validateResult(LONG_ARTICLE, r);
  ok(r.hanziCount >= 1000, 'hanziCount ' + r.hanziCount + ' < 1000');
  eq(r.practiceCount, r.hanziCount, 'all Hanzi should be practiceable in the fixture');
  eq(r.units.length, r.hanziCount);
  ok(r.skipped.every((s) => s.reason === 'non-hanzi'), 'no skipped Hanzi expected');
  ok(r.units.every((u) => CODE_RE.test(u.code)), 'all codes 2 letters');
  ok(ms < 2000, 'analyze took ' + ms.toFixed(1) + ' ms (limit 2000 ms)');
  const joined = r.units.map((u) => u.pinyin).join(' ');
  for (const fragment of [
    'shuǐ zhǎng qǐ lái le',
    'tōu tōu de cóng tǔ lǐ zuān chū lái',
    'wēng wēng de nào zhe',
    'hū péng yǐn bàn de mài nòng',
    'liáo liàng de xiǎng zhe',
    'yìng hè zhe',
    'tiáo sù qín',
    'huáng fà chuí tiáo',
    'biàn yāo huán jiā',
    'shuài qī zǐ yì rén',
    'yī zhuó',
    'jiàn gé',
    'hé lòu zhī yǒu',
    'jī quǎn xiāng wén',
    'yí rán zì lè',
    'wú wèn jīn zhě',
  ]) {
    ok(joined.includes(fragment), 'expected reading not found: ' + fragment);
  }
  console.log('       analyzed ' + LONG_ARTICLE.length + ' JS chars / ' + r.hanziCount + ' Hanzi in ' + ms.toFixed(1) + ' ms; ' + r.units.length + ' units, all valid codes');
});

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

section('Summary');
console.log('  ' + passed + ' passed, ' + failed + ' failed');
if (failed) {
  console.log('\nFailures:');
  for (const f of failures) console.log(' - ' + f.name + ': ' + String((f.error && f.error.message) || f.error).split('\n')[0]);
  process.exitCode = 1;
} else {
  console.log('  ALL TESTS PASSED');
  process.exitCode = 0;
}
