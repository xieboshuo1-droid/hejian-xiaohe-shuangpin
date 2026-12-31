// Build assets/js/content.js (window.XH_CONTENT) from curated source data.
// Usage: node tools/content-build/build-content.mjs
// Prerequisite: node tools/content-build/build-singlechars.mjs (writes singlechars-400.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

/* ------------------------------------------------------------------ *
 * 1. Articles (3–4 pieces, 100–220 Hanzi each; 500–700 Hanzi total)
 *    - 2 original pieces (原创)
 *    - 1 public-domain modern prose excerpt: 鲁迅《社戏》 (1922)
 *    - 1 public-domain classical excerpt: 欧阳修《醉翁亭记》 (1046)
 *    Paragraph breaks are editorial (\n); wording is unchanged except
 *    modern standard punctuation / the 地 variant noted in content-notes.
 * ------------------------------------------------------------------ */
const SAMPLES = [
  {
    id: 'sample-xiaohe-rhythm',
    title: '两键之间的节奏',
    subtitle: '初学小鹤双拼的一点体会',
    category: '原创',
    text: [
      '初学小鹤双拼，最难的并不是记住键位，而是让手指相信：一个音节，真的只要两键。声母大多照旧，韵母各归其键，两下敲完，一个字便稳稳落在屏幕上。',
      '我先把口诀抄在纸上，念熟两句，再按着键位一个一个地找。起初总要低头看键盘，指尖像刚学走路的孩子，一步一停；练了几天，手渐渐记住位置，视线也敢离开键盘了。',
      '后来才明白，双拼练的不是手速，而是心里的拍子。每个音节两下，不多不少；节奏稳了，速度自然跟上来。到那时，打字不再是一串忙乱的敲击，更像在窗边写一封安静的信，字句都轻轻落在纸上。'
    ].join('\n')
  },
  {
    id: 'sample-morning-crane',
    title: '晨雾里的白鹤',
    subtitle: '江边清晨的一段小景',
    category: '原创',
    text: [
      '天刚亮，江面上还浮着一层白雾。远处的芦苇被风轻轻一推，沙沙地响，像有人在梦里翻书。岸边的石阶还带着夜里的凉意，草叶上挂着几颗亮晶晶的水珠。',
      '忽然，芦苇深处传来一阵翅膀拍水的声音。一只白鹤从雾里飞起来，翅膀慢慢张开，像打开一把折扇。它在江面上绕了半圈，又轻轻落回浅滩，低头啄了啄水，仿佛那里藏着一条小鱼。',
      '太阳从东边的山后探出头来，雾气一点点散开，江面亮成一片淡金色。我转身回到书桌前，打开电脑，把刚才看见的景色写进文档。键盘的声音很轻，像白鹤拍了两下翅膀。'
    ].join('\n')
  },
  {
    id: 'sample-shexi-luxun',
    title: '社戏（节选）',
    subtitle: '鲁迅｜豆麦清香里，摇橹去看一场社戏',
    category: '美文',
    text: [
      '两岸的豆麦和河底的水草所发散出来的清香，夹杂在水气中扑面的吹来；月色便朦胧在这水气里。',
      '淡黑的起伏的连山，仿佛是踊跃的铁的兽脊似的，都远远地向船尾跑去了，但我却还以为船慢。',
      '他们换了四回手，渐望见依稀的赵庄，而且似乎听到歌吹了，还有几点火，料想便是戏台，但或者也许是渔火。'
    ].join('\n')
  },
  {
    id: 'sample-zuiwengtingji-ouyangxiu',
    title: '醉翁亭记（节选）',
    subtitle: '欧阳修｜山行六七里，醉翁之意不在酒',
    category: '古文',
    text: [
      '山行六七里，渐闻水声潺潺，而泻出于两峰之间者，酿泉也。峰回路转，有亭翼然临于泉上者，醉翁亭也。',
      '作亭者谁？山之僧智仙也。名之者谁？太守自谓也。太守与客来饮于此，饮少辄醉，而年又最高，故自号曰醉翁也。',
      '醉翁之意不在酒，在乎山水之间也。山水之乐，得之心而寓之酒也。'
    ].join('\n')
  }
];

/* ------------------------------------------------------------------ *
 * 2. Single characters: hanziDB / Jun Da frequency ranks 1–400.
 *    All 400 are in 通用规范汉字表一级字表 and the 1988 现代汉语常用字表.
 * ------------------------------------------------------------------ */
const SINGLE_CHARS = JSON.parse(readFileSync(path.join(here, 'singlechars-400.json'), 'utf8'));
if (SINGLE_CHARS.length !== 400) throw new Error('singlechars-400.json must contain 400 characters');

/* ------------------------------------------------------------------ *
 * 3. Final examples: all 34 single-key finals.
 *    Each has a real initial (never zero-initial) and the exact final.
 *    pinyin-pro readings were checked, and every char is in 一级字表.
 * ------------------------------------------------------------------ */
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
  ao: { char: '草', pinyin: 'cǎo' },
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

/* ------------------------------------------------------------------ *
 * 4. Initial examples: all 23 initials. char's pinyin starts with it.
 *    zh / ch / sh map to V / I / U; y and w count as initials.
 * ------------------------------------------------------------------ */
const INITIAL_EXAMPLES = {
  b: { char: '爸', pinyin: 'bà' },
  p: { char: '跑', pinyin: 'pǎo' },
  m: { char: '猫', pinyin: 'māo' },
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
  y: { char: '也', pinyin: 'yě' },
  w: { char: '我', pinyin: 'wǒ' }
};

/* ------------------------------------------------------------------ *
 * 5. Zero-initial examples: all 12 zero initials with official codes.
 *    a→aa, o→oo, e→ee; ai/ei/ao/ou/an/en/er unchanged; ang→ah, eng→eg.
 *    pinyin = toneless syllable; tone = tone-marked reading shown to users.
 * ------------------------------------------------------------------ */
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

/* ------------------------------------------------------------------ *
 * 6. Official mnemonic + note that maps every phrase to keys.
 *    Official text reproduced verbatim from 小鹤双拼 official help.
 * ------------------------------------------------------------------ */
const MNEMONICS = {
  official: '秋闱软月云梳翅，松拥黛粉更航安。快莺两望奏夏蛙，撇草追鱼滨鸟眠。',
  note: '逐句对照键盘：「秋(q→iu)、闱(w→ei)、软(r→uan/üan)、月(t→üe)、云(y→un/ün)、梳(u→sh 声母)、翅(i→ch 声母)」；「松(s→ong)、拥(s→iong)、黛(d→ai)、粉(f→en)、更(g→eng)、航(h→ang)、安(j→an)」；「快(k→uai)、莺(k→ing)、两(l→iang)、望(l→uang)、奏(z→ou)、夏(x→ia)、蛙(x→ua)」；「撇(p→ie)、草(c→ao)、追(v→ui，兼 zh 声母)、鱼(v→ü 的键位)、滨(b→in)、鸟(n→iao)、眠(m→ian)」。a、e、i、o、u 与键同名（o 兼管 uo）；V 键是 ü 的键位：nü、lü 写作 nv、lv（女 nǚ→nv、绿 lǜ→lv），j、q、x、y 后的 ü 按拼音写 u（鱼 yú→yu、去 qù→qu、居 jū→ju、虚 xū→xu），部分输入法兼容 yv/qv/xv/jv，本练习以官方码表为准。声母 b p m f d t n l g k h j q x r z c s 各归本键，zh、ch、sh 分别落在 V、I、U，y、w 按声母处理。零声母：a→aa、o→oo、e→ee，ang→ah、eng→eg，ai、ei、ao、ou、an、en、er 保持原拼两键。'
};

/* ------------------------------------------------------------------ *
 * 7. Optional per-key tips (a–z), one short line each.
 *    Every final/initial listed above appears in its key's tip.
 * ------------------------------------------------------------------ */
const KEY_TIPS = {
  a: '韵母 a；零声母 a 打 aa',
  b: '声母 b；韵母 in（滨）',
  c: '声母 c；韵母 ao（草）',
  d: '声母 d；韵母 ai（黛）',
  e: '韵母 e；零声母 e 打 ee',
  f: '声母 f；韵母 en（粉）',
  g: '声母 g；韵母 eng（更）；零声母 eng 打 eg',
  h: '声母 h；韵母 ang（航）；零声母 ang 打 ah',
  i: '声母 ch（翅）；韵母 i',
  j: '声母 j；韵母 an（安）；居 ju 的 ü 写 u',
  k: '声母 k；韵母 uai（快）/ ing（莺）',
  l: '声母 l；韵母 iang（两）/ uang（望）',
  m: '声母 m；韵母 ian（眠）',
  n: '声母 n；韵母 iao（鸟）',
  o: '韵母 o / uo；零声母 o 打 oo',
  p: '声母 p；韵母 ie（撇）',
  q: '声母 q；韵母 iu（秋）；去 qu 的 ü 写 u',
  r: '声母 r；韵母 uan / üan（软）',
  s: '声母 s；韵母 ong（松）/ iong（拥）',
  t: '声母 t；韵母 üe（月）',
  u: '声母 sh（梳）；韵母 u（鱼 yu、去 qu 的第二键）',
  v: '声母 zh（追）；韵母 ui / ü（女→nv）；j/q/x/y 后写 u',
  w: '声母 w；韵母 ei（闱）',
  x: '声母 x；韵母 ia（夏）/ ua（蛙）；虚 xu 的 ü 写 u',
  y: '声母 y；韵母 un / ün（云）；鱼 yu 的 ü 写 u',
  z: '声母 z；韵母 ou（奏）'
};

/* ------------------------------------------------------------------ *
 * Emit assets/js/content.js
 * ------------------------------------------------------------------ */
const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'";
const entries = (obj) => Object.entries(obj).map(([k, v]) => `    ${q(k)}: { char: ${q(v.char)}, pinyin: ${q(v.pinyin)} }`).join(',\n');

const lines = [];
lines.push('/*!');
lines.push(' * 鹤键 · 小鹤双拼练习 — 内置内容（window.XH_CONTENT）');
lines.push(' *');
lines.push(' * 结构：samples / singleChars / finalExamples / initialExamples /');
lines.push(' *       zeroInitialExamples / mnemonics / keyTips');
lines.push(' *');
lines.push(' * 来源与许可：');
lines.push(' * - 原创文章两篇（《两键之间的节奏》《晨雾里的白鹤》）：本项目原创，随项目发布。');
lines.push(' * - 鲁迅《社戏》节选：作者 1936 年逝世，中国著作权保护期（作者终生+50年）已届满；');
lines.push(' *   最初发表于 1922 年 12 月《小说月报》，美国亦已进入公有领域。');
lines.push(' * - 欧阳修《醉翁亭记》节选：北宋作品，公有领域。');
lines.push(' * - singleChars：取 hanziDB（MIT，Rudd Fawcett）中 Jun Da 现代汉语字频第 1–400 位，');
lines.push(' *   400 字全部通过《通用规范汉字表》一级字表与 1988《现代汉语常用字表》核对。');
lines.push(' * - 口诀为小鹤双拼官方记忆口诀，逐字未改。');
lines.push(' * 详见 docs/content-notes.md；校验脚本 tests/content-check.mjs。');
lines.push(' */');
lines.push('(function (root) {');
lines.push("  'use strict';");
lines.push('');
lines.push('  root.XH_CONTENT = {');
lines.push('    samples: [');
for (let i = 0; i < SAMPLES.length; i++) {
  const s = SAMPLES[i];
  lines.push('      {');
  lines.push(`        id: ${q(s.id)},`);
  lines.push(`        title: ${q(s.title)},`);
  lines.push(`        subtitle: ${q(s.subtitle)},`);
  lines.push(`        category: ${q(s.category)},`);
  lines.push(`        text: ${q(s.text)}`);
  lines.push('      }' + (i < SAMPLES.length - 1 ? ',' : ''));
}
lines.push('    ],');
lines.push('');
lines.push('    /* 400 个常用简体汉字，按字频由高到低排列；无重复、无标点。 */');
lines.push('    singleChars: [');
for (let i = 0; i < SINGLE_CHARS.length; i += 40) {
  const chunk = SINGLE_CHARS.slice(i, i + 40).map(q).join(', ');
  lines.push('      ' + chunk + (i + 40 < SINGLE_CHARS.length ? ',' : ''));
}
lines.push('    ],');
lines.push('');
lines.push('    /* 34 个单键韵母：例字均带声母（非零声母），且韵母恰为目标韵母。 */');
lines.push('    finalExamples: {');
lines.push(entries(FINAL_EXAMPLES));
lines.push('    },');
lines.push('');
lines.push('    /* 23 个声母：例字拼音以该声母开头；zh/ch/sh 分别对应 V/I/U。 */');
lines.push('    initialExamples: {');
lines.push(entries(INITIAL_EXAMPLES));
lines.push('    },');
lines.push('');
lines.push('    /* 12 个零声母：pinyin 为无调音节，tone 为展示用带调读音。 */');
lines.push('    zeroInitialExamples: [');
lines.push(ZERO_INITIAL_EXAMPLES.map((e) => `      { pinyin: ${q(e.pinyin)}, code: ${q(e.code)}, char: ${q(e.char)}, tone: ${q(e.tone)} }`).join(',\n'));
lines.push('    ],');
lines.push('');
lines.push('    /* 官方口诀原文 + 逐句键位说明。 */');
lines.push('    mnemonics: {');
lines.push(`      official: ${q(MNEMONICS.official)},`);
lines.push(`      note: ${q(MNEMONICS.note)}`);
lines.push('    },');
lines.push('');
lines.push('    /* 26 键一句话提示：键 → 该键承载的声母/韵母与例字。 */');
lines.push('    keyTips: {');
lines.push(Object.entries(KEY_TIPS).map(([k, v]) => `      ${q(k)}: ${q(v)}`).join(',\n'));
lines.push('    }');
lines.push('  };');
lines.push('})(typeof window !== \'undefined\' ? window : globalThis);');
lines.push('');

const outPath = path.join(root, 'assets', 'js', 'content.js');
writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('wrote', path.relative(root, outPath), '(' + lines.join('\n').length + ' chars)');
console.log('samples:', SAMPLES.map((s) => s.id + ':' + (s.text.match(/\p{Script=Han}/gu) || []).length).join(', '));
console.log('singleChars:', SINGLE_CHARS.length, 'finalExamples:', Object.keys(FINAL_EXAMPLES).length, 'initialExamples:', Object.keys(INITIAL_EXAMPLES).length, 'zeroInitialExamples:', ZERO_INITIAL_EXAMPLES.length, 'keyTips:', Object.keys(KEY_TIPS).length);
