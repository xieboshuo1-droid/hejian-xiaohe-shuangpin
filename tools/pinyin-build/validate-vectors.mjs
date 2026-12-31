/*
 * Validate the built engine against the authoritative specs/vectors from
 * mapping-researcher (tests/xiaohe-vectors.json + docs/xiaohe-spec.md rules).
 *
 *   node tools/pinyin-build/validate-vectors.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const vectorsFile = path.join(root, 'tests/xiaohe-vectors.json');
const engineFile = path.join(root, 'assets/js/pinyin-engine.js');

const code = fs.readFileSync(engineFile, 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'pinyin-engine.js' });
const XH = sandbox.window.XHPinyin;

const vectors = JSON.parse(fs.readFileSync(vectorsFile, 'utf8'));
const problems = [];
let checked = 0;

const eq = (actual, expected, label) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    problems.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
};

function checkEntry(v, label) {
  checked += 1;
  if (!v || typeof v.pinyin !== 'string') return;
  const r = XH.syllableToCode(v.pinyin);
  if (!r) {
    problems.push(`${label} [${v.pinyin}]: engine returned null`);
    return;
  }
  if (v.code !== undefined) eq(r.code, v.code, `${label} [${v.pinyin}] code`);
  if (v.initial !== undefined) eq(r.initial, v.initial, `${label} [${v.pinyin}] initial`);
  if (v.final !== undefined) eq(r.final, v.final, `${label} [${v.pinyin}] final`);
  if (v.initialKey !== undefined) eq(r.initialKey, v.initialKey, `${label} [${v.pinyin}] initialKey`);
  if (v.finalKey !== undefined) eq(r.finalKey, v.finalKey, `${label} [${v.pinyin}] finalKey`);
  if (v.zeroInitial !== undefined) eq(r.zeroInitial, v.zeroInitial, `${label} [${v.pinyin}] zeroInitial`);
  // invariant: code === initialKey + finalKey
  if (r.code !== r.initialKey + r.finalKey) {
    problems.push(`${label} [${v.pinyin}]: code ${r.code} !== initialKey+finalKey ${r.initialKey + r.finalKey}`);
  }
  // codeAliases are compatibility input aliases only; engine canonicalizes them
  if (Array.isArray(v.codeAliases)) {
    for (const alias of v.codeAliases) {
      const a = XH.syllableToCode(alias);
      if (!a) problems.push(`${label} [${v.pinyin}]: alias ${alias} returned null`);
      else eq(a.code, v.code, `${label} [${v.pinyin}] alias ${alias} → canonical code`);
    }
  }
  // pinyinAscii (ü→v) must resolve to the same canonical code
  if (typeof v.pinyinAscii === 'string') {
    const a = XH.syllableToCode(v.pinyinAscii);
    if (!a) problems.push(`${label} [${v.pinyin}]: pinyinAscii ${v.pinyinAscii} returned null`);
    else eq(a.code, v.code, `${label} [${v.pinyin}] pinyinAscii code`);
  }
  // writtenFinal = pinyin minus initial
  if (typeof v.writtenFinal === 'string') {
    const wf = v.initial ? v.pinyin.slice(v.initial.length) : v.pinyin;
    eq(wf, v.writtenFinal, `${label} [${v.pinyin}] writtenFinal`);
  }
}

// 1. finals table: each final's key must hold its documented examples.
let finalExamples = 0;
for (const f of vectors.finals || []) {
  for (const ex of f.examples || []) {
    finalExamples += 1;
    const r = XH.syllableToCode(ex.pinyin);
    if (!r) {
      problems.push(`finals[${f.final}] example ${ex.pinyin}: null`);
      continue;
    }
    // er is the special final with no key; its zero-initial code is "er".
    if (f.key !== null && f.key !== undefined) eq(r.finalKey, f.key, `final ${f.final} key via ${ex.pinyin}`);
    if (ex.code !== undefined) eq(r.code, ex.code, `final ${f.final} example ${ex.pinyin} code`);
  }
}

// 2. initialKeys table: every initial's key must match engine output.
for (const [initial, key] of Object.entries(vectors.initialKeys || {})) {
  const sample = (vectors.syllables || []).find((s) => s.initial === initial);
  if (!sample) {
    problems.push(`initialKeys[${initial}]: no syllable example found`);
    continue;
  }
  const r = XH.syllableToCode(sample.pinyin);
  eq(r && r.initialKey, key, `initial ${initial} key via ${sample.pinyin}`);
}

// 3. All vector collections.
for (const s of vectors.syllables || []) checkEntry(s, 'syllables');
for (const s of vectors.zeroInitials || []) checkEntry(s, 'zeroInitials');
for (const s of vectors.tricky || []) checkEntry(s, 'tricky');
for (const s of vectors.edgeCases || []) {
  if (s && typeof s.pinyin === 'string' && s.code && s.id !== 'er-special') {
    // edgeCases may include non-core interjections; only check non-nasal ones
    if (['yo', 'lo'].includes(s.pinyin)) checkEntry(s, 'edgeCases');
  }
}

// 4. Informational: char examples → charToCode default reading.
const charInfo = { checked: 0, matched: 0, mismatched: [] };
const seenChar = new Set();
for (const s of vectors.syllables || []) {
  if (!s.char || seenChar.has(s.char)) continue;
  seenChar.add(s.char);
  charInfo.checked += 1;
  const c = XH.charToCode(s.char);
  if (c && c.code === s.code && c.pinyinPlain === s.pinyin) charInfo.matched += 1;
  else charInfo.mismatched.push({ char: s.char, vectorPinyin: s.pinyin, vectorCode: s.code, engine: c ? c.pinyin + '/' + c.code : null });
}
const trickyCharMismatch = [];
for (const s of vectors.tricky || []) {
  if (!s.char) continue;
  if (s.pinyin !== 'en' && s.pinyin !== 'ei' && s.pinyin !== 'lo' && s.pinyin !== 'yo' && s.pinyin !== 'eng') continue;
  const c = XH.charToCode(s.char);
  if (!c || c.code !== s.code) trickyCharMismatch.push({ char: s.char, expected: s.pinyin + '/' + s.code, engine: c ? c.pinyin + '/' + c.code : null });
}

console.log('Vectors source:', path.relative(root, vectorsFile));
console.log('Final examples checked:', finalExamples);
console.log('Syllables:', (vectors.syllables || []).length,
  '| zeroInitials:', (vectors.zeroInitials || []).length,
  '| tricky:', (vectors.tricky || []).length,
  '| vector entries validated:', checked);
console.log('Char default-reading check (syllables):', charInfo.matched + '/' + charInfo.checked, 'matched (informational; polyphonic characters may default to another reading)');
if (charInfo.mismatched.length) {
  console.log('Char default mismatches:', charInfo.mismatched.map((m) => `${m.char}:${m.vectorPinyin}→${m.engine}`).join(' '));
}
if (trickyCharMismatch.length) console.log('Tricky interjection char mismatches:', JSON.stringify(trickyCharMismatch));
console.log('PROBLEMS:', problems.length);
for (const p of problems.slice(0, 40)) console.log('  -', p);
if (problems.length > 40) console.log('  ... and', problems.length - 40, 'more');
if (problems.length) process.exitCode = 1;
