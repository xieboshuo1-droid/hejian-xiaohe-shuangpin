#!/usr/bin/env node
/**
 * Cross-check the built browser engine against the independent mapping vectors
 * (tests/xiaohe-vectors.json) and the app's scheme.js constants.
 * Run: node tests/vector-check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const vectors = JSON.parse(read('tests/xiaohe-vectors.json'));
const engineCode = read('assets/js/pinyin-engine.js');
const sandbox = {};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(engineCode, sandbox, { filename: 'pinyin-engine.js' });
const E = sandbox.XHPinyin;

let pass = 0;
const failures = [];
function check(cond, label) {
  if (cond) pass += 1;
  else failures.push(label);
}

check(!!E, 'engine exposes XHPinyin');
if (!E) {
  console.error(failures.join('\n'));
  process.exit(1);
}

// 1. Finals and key layout
const finalsByFinal = new Map((vectors.finals || []).map((f) => [f.final, f]));
for (const f of vectors.finals || []) {
  if (f.final === 'er') continue; // er is a special zero-initial, not a keyed final
  const res = E.syllableToCode(f.examples[0].pinyin);
  check(res && res.code === f.examples[0].code, `final ${f.final}: ${f.examples[0].pinyin} → ${f.examples[0].code} (got ${res && res.code})`);
}

// 2. All canonical syllables
for (const s of vectors.syllables || []) {
  const res = E.syllableToCode(s.pinyin);
  check(!!res, `syllable ${s.pinyin}: engine returned null`);
  if (res) {
    check(res.code === s.code, `syllable ${s.pinyin}: expected ${s.code}, got ${res.code}`);
    check(res.initialKey === s.initialKey && res.finalKey === s.finalKey, `syllable ${s.pinyin}: expected keys ${s.initialKey}+${s.finalKey}, got ${res.initialKey}+${res.finalKey}`);
    check(!!res.zeroInitial === !!s.zeroInitial, `syllable ${s.pinyin}: zeroInitial mismatch`);
  }
}

// 3. Zero initials
for (const z of vectors.zeroInitials || []) {
  const res = E.syllableToCode(z.pinyin);
  check(res && res.code === z.code, `zero-initial ${z.pinyin}: expected ${z.code}, got ${res && res.code}`);
  check(res && !!res.zeroInitial === true, `zero-initial ${z.pinyin}: zeroInitial flag`);
  check(res && res.initialKey === z.initialKey && res.finalKey === z.finalKey, `zero-initial ${z.pinyin}: keys ${z.initialKey}+${z.finalKey} vs ${res && res.initialKey}+${res && res.finalKey}`);
  if (z.char) {
    const c = E.charToCode(z.char);
    check(c && c.code === z.code, `zero-initial char ${z.char}: expected ${z.code}, got ${c && c.code}`);
  }
}

// 4. Tricky vectors
for (const t of vectors.tricky || []) {
  const res = E.syllableToCode(t.pinyin);
  check(res && res.code === t.code, `tricky ${t.pinyin} (${t.char || ''}): expected ${t.code}, got ${res && res.code}`);
  if (res) {
    check(res.initialKey === t.initialKey && res.finalKey === t.finalKey, `tricky ${t.pinyin}: keys ${t.initialKey}+${t.finalKey} vs ${res.initialKey}+${res.finalKey}`);
  }
  if (t.char && t.canonicalReading !== false) {
    const c = E.charToCode(t.char);
    if (c) {
      check(c.code === t.code, `tricky char ${t.char}: expected ${t.code}, got ${c.code}`);
    }
  }
}

// 5. scheme.js cross-check (load in a browser-like sandbox)
const schemeSandbox = {};
schemeSandbox.window = schemeSandbox;
vm.createContext(schemeSandbox);
vm.runInContext(read('assets/js/scheme.js'), schemeSandbox, { filename: 'scheme.js' });
const S = schemeSandbox.XHScheme;
for (const k of Object.keys(vectors.initialKeys || {})) {
  check(S.INITIAL_TO_KEY[k] === vectors.initialKeys[k], `scheme initial ${k}: expected ${vectors.initialKeys[k]}, got ${S.INITIAL_TO_KEY[k]}`);
}
for (const k of Object.keys(S.FINAL_TO_KEY)) {
  const vf = finalsByFinal.get(k);
  check(vf && S.FINAL_TO_KEY[k] === vf.key, `scheme final ${k}: expected ${vf && vf.key}, got ${S.FINAL_TO_KEY[k]}`);
}
for (const key of Object.keys(S.FINALS_BY_KEY)) {
  const layout = (vectors.keyLayout || []).find((x) => x.key === key);
  if (!layout) continue;
  const expected = (layout.finals || []).filter((f) => f !== 'er');
  const actual = S.FINALS_BY_KEY[key] || [];
  check(expected.length === actual.length && expected.every((f) => actual.includes(f)), `scheme key ${key}: expected finals [${expected}], got [${actual}]`);
}

// 6. App examples consistency
const contentSandbox = {};
contentSandbox.window = contentSandbox;
vm.createContext(contentSandbox);
vm.runInContext(read('assets/js/content.js'), contentSandbox, { filename: 'content.js' });
const C = contentSandbox.XH_CONTENT || {};
for (const key of Object.keys(C.finalExamples || {})) {
  const ex = C.finalExamples[key];
  const code = E.charToCode(ex.char);
  check(code && code.finalKey === S.FINAL_TO_KEY[key], `content final example ${key} (${ex.char}): finalKey ${code && code.finalKey} vs ${S.FINAL_TO_KEY[key]}`);
}
for (const key of Object.keys(C.initialExamples || {})) {
  const ex = C.initialExamples[key];
  const code = E.charToCode(ex.char);
  check(code && code.initialKey === S.INITIAL_TO_KEY[key], `content initial example ${key} (${ex.char}): initialKey ${code && code.initialKey} vs ${S.INITIAL_TO_KEY[key]}`);
}
for (const ex of C.zeroInitialExamples || []) {
  const code = E.charToCode(ex.char);
  check(code && code.code === ex.code, `content zero example ${ex.char}: expected ${ex.code}, got ${code && code.code}`);
}

console.log(`vector cross-check: ${pass} passed, ${failures.length} failed`);
if (failures.length) {
  console.error('\nFailures:');
  for (const f of failures.slice(0, 60)) console.error('  ✗ ' + f);
  if (failures.length > 60) console.error(`  ... ${failures.length - 60} more`);
  process.exit(1);
}
console.log('VECTOR CHECK: PASS');
