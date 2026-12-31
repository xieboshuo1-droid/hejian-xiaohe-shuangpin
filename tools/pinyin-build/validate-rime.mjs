/*
 * Cross-check the built engine against Rime's double_pinyin_flypy algebra.
 *
 * Source spellings: luna_pinyin.dict.yaml (research/luna_pinyin.dict.yaml,
 * downloaded from https://github.com/rime/rime-luna-pinyin).
 *
 * Rime's flypy algebra is applied WITHOUT the compatibility `derive` rules:
 *   - `derive/^([jqxy])u$/$1v/` adds jv/qv/xv/yv aliases; the primary spelling
 *     ju/qu/xu/yu is what the official 10.9c table uses, so we keep it.
 *   - `derive/^([aoe])([ioun])$/$1$1$2/` adds ad/ew/ac/oz/aj/ef aliases; the
 *     official rule keeps ai/ei/ao/ou/an/en, so we keep them.
 * All `xform` rules are applied exactly as in
 * https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml
 *
 * Output: rime-flypy-vectors.json with every comparable syllable and its code.
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const LUNA_URL = 'https://raw.githubusercontent.com/rime/rime-luna-pinyin/master/luna_pinyin.dict.yaml';
const dictFile = path.join(here, 'research/luna_pinyin.dict.yaml');
const engineFile = path.resolve(here, '../../assets/js/pinyin-engine.js');
const outFile = path.join(here, 'rime-flypy-vectors.json');

// Rime luna_pinyin is used as an independent validation source only (it is
// not bundled into the engine or redistributed with the app).  The snapshot
// is downloaded on demand when missing.
async function loadLunaDict() {
  if (fs.existsSync(dictFile)) return fs.readFileSync(dictFile, 'utf8');
  console.log('Downloading Rime luna_pinyin.dict.yaml (validation only)...');
  const res = await fetch(LUNA_URL);
  if (!res.ok) throw new Error('Cannot download ' + LUNA_URL + ': HTTP ' + res.status);
  const body = await res.text();
  fs.mkdirSync(path.dirname(dictFile), { recursive: true });
  fs.writeFileSync(dictFile, body, 'utf8');
  return body;
}

// Rime double_pinyin_flypy.schema.yaml speller/algebra xform rules, in order.
function rimeFlypyPrimary(spelling) {
  let s = spelling;
  s = s.replace(/^([aoe])(ng)?$/, (m, a, ng) => a + a + (ng || ''));
  s = s.replace(/iu$/, 'Q');
  s = s.replace(/(.)ei$/, '$1W');
  s = s.replace(/uan$/, 'R');
  s = s.replace(/[uv]e$/, 'T');
  s = s.replace(/un$/, 'Y');
  s = s.replace(/^sh/, 'U');
  s = s.replace(/^ch/, 'I');
  s = s.replace(/^zh/, 'V');
  s = s.replace(/uo$/, 'O');
  s = s.replace(/ie$/, 'P');
  s = s.replace(/i?ong$/, 'S');
  s = s.replace(/ing$|uai$/, 'K');
  s = s.replace(/(.)ai$/, '$1D');
  s = s.replace(/(.)en$/, '$1F');
  s = s.replace(/(.)eng$/, '$1G');
  s = s.replace(/[iu]ang$/, 'L');
  s = s.replace(/(.)ang$/, '$1H');
  s = s.replace(/ian$/, 'M');
  s = s.replace(/(.)an$/, '$1J');
  s = s.replace(/(.)ou$/, '$1Z');
  s = s.replace(/[iu]a$/, 'X');
  s = s.replace(/iao$/, 'N');
  s = s.replace(/(.)ao$/, '$1C');
  s = s.replace(/ui$/, 'V');
  s = s.replace(/in$/, 'B');
  return s.toLowerCase();
}

// --- Collect unique single-syllable spellings from Rime luna_pinyin ---------
const text = await loadLunaDict();
const spellings = new Set();
let inBody = false;
for (const line of text.split(/\r?\n/)) {
  if (line.trim() === '...') { inBody = true; continue; }
  if (!inBody || !line.trim() || line.startsWith('#')) continue;
  const parts = line.split('\t');
  if (parts.length < 2) continue;
  const word = parts[0].trim();
  const py = parts[1].trim().toLowerCase();
  if ([...word].length !== 1) continue; // single-character entries only
  if (!py || py.includes(' ')) continue;
  if (!/^[a-zü]+$/.test(py)) continue;
  spellings.add(py);
}

// --- Load the built engine in a bare window sandbox -------------------------
const code = fs.readFileSync(engineFile, 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'pinyin-engine.js' });
const XH = sandbox.window.XHPinyin;

// Rime luna spellings that are not 2-key Xiaohe syllables:
//   m/n/ng/hm/hng  syllabic nasals (official 10.9c has interjection-only
//                  codes om/on/og; not part of the core 2-key rules)
//   eh             luna spelling of 誒/ㄝ (interjection); not in official core
//                  (pinyin-pro reads 诶 as ēi → ei)
//   lvan           luna spelling of 挛/孪 (luán); Rime's algebra yields lvj,
//                  while the official code is lr (l + uan); engine normalizes
//                  lvan→lüan→lr, which is the intended official mapping.
const EXCLUDED_NON_XIAOHE = {
  m: 'syllabic nasal m',
  n: 'syllabic nasal n',
  ng: 'syllabic nasal ng',
  hm: 'syllabic nasal hm',
  hng: 'syllabic nasal hng',
  eh: 'luna interjection spelling (誒/ㄝ)',
  lvan: 'luna spelling of 挛/孪 (luán); official code lr, Rime algebra gives lvj',
};
const vectors = [];
const mismatches = [];
const excluded = [];
for (const spelling of [...spellings].sort()) {
  if (EXCLUDED_NON_XIAOHE[spelling] || spelling.includes('ê')) {
    excluded.push(spelling + (EXCLUDED_NON_XIAOHE[spelling] ? ' (' + EXCLUDED_NON_XIAOHE[spelling] + ')' : ' (ê)'));
    continue;
  }
  const refCode = rimeFlypyPrimary(spelling);
  const result = XH.syllableToCode(spelling);
  if (!/^[a-z]{2}$/.test(refCode)) {
    excluded.push(spelling + ' (rime ref ' + refCode + ')');
    continue;
  }
  if (!result) {
    mismatches.push({ pinyin: spelling, rimeCode: refCode, engine: null });
    continue;
  }
  if (result.code !== refCode) {
    mismatches.push({ pinyin: spelling, rimeCode: refCode, engineCode: result.code, final: result.final, finalKey: result.finalKey });
    continue;
  }
  vectors.push({
    pinyin: result.pinyin,
    pinyinAscii: spelling,
    code: result.code,
    initial: result.initial,
    final: result.final,
    initialKey: result.initialKey,
    finalKey: result.finalKey,
    zeroInitial: result.zeroInitial,
    initialKind: result.initialKind,
  });
}

fs.writeFileSync(outFile, JSON.stringify({
  scheme: 'xiaohe',
  generatedBy: 'tools/pinyin-build/validate-rime.mjs',
  source: 'Rime luna_pinyin.dict.yaml single-character spellings + Rime double_pinyin_flypy.schema.yaml xform rules (primary spellings, official zero-initial and jqxy-u policy)',
  rimeSchema: 'https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml',
  count: vectors.length,
  excludedNonXiaohe: excluded.sort(),
  vectors,
}, null, 2) + '\n', 'utf8');

console.log('Rime luna_pinyin single-syllable spellings:', spellings.size);
console.log('Comparable vectors written:', vectors.length, '->', path.relative(process.cwd(), outFile));
console.log('Excluded (not 2-key Xiaohe syllables):', excluded.length, '=>', excluded.sort().join(', '));
console.log('Mismatches:', mismatches.length);
for (const m of mismatches) console.log('  MISMATCH', JSON.stringify(m));
if (mismatches.length) process.exitCode = 1;
