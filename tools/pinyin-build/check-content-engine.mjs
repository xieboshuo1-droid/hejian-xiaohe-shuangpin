import fs from "node:fs"; import vm from "node:vm";
const sb = { window: {} }; vm.createContext(sb);
vm.runInContext(fs.readFileSync("assets/js/pinyin-engine.js", "utf8"), sb);
vm.runInContext(fs.readFileSync("assets/js/content.js", "utf8"), sb);
const XH = sb.window.XHPinyin; const C = sb.window.XH_CONTENT;
console.log("content keys:", Object.keys(C));
console.log("samples:", C.samples.map(s => `${s.id} | ${s.title} | ${s.category} | ${[...s.text].filter(ch => /[\u4e00-\u9fff]/.test(ch)).length} hanzi`).join("\n  "));
const problems = [];
let totalUnits = 0, totalSkipped = 0, totalHanzi = 0;
for (const s of C.samples) {
  const r = XH.analyze(s.text);
  totalUnits += r.units.length; totalSkipped += r.skipped.length; totalHanzi += r.hanziCount;
  const badSkip = r.skipped.filter(x => x.reason !== 'non-hanzi');
  console.log(`\n[${s.id}] ${s.title}: units=${r.units.length} hanzi=${r.hanziCount} skippedNonHanzi=${r.skipped.length - badSkip.length} badSkipped=${JSON.stringify(badSkip)}`);
  const py = r.units.map(u => `${u.char}:${u.pinyin}/${u.code}`).join(' ');
  console.log(py.slice(0, 1200) + (py.length > 1200 ? ' ...' : ''));
  if (badSkip.length) problems.push({ id: s.id, badSkip });
  for (const u of r.units) if (!/^[a-z]{2}$/.test(u.code)) problems.push({ id: s.id, unit: u });
}
let charBad = [];
for (const ch of C.singleChars) { const c = XH.charToCode(ch); if (!c || !/^[a-z]{2}$/.test(c.code)) charBad.push([ch, c]); }
console.log(`\nsingleChars: ${C.singleChars.length}, bad: ${charBad.length}`, JSON.stringify(charBad.slice(0, 10)));
let finalBad = [];
for (const [key, ex] of Object.entries(C.finalExamples)) { const c = XH.charToCode(ex.char); const info = XH.syllableToCode(ex.pinyin); if (!c || !info || c.code !== info.code) finalBad.push([key, ex, c && c.code, info && info.code]); }
console.log(`finalExamples: ${Object.keys(C.finalExamples).length}, bad: ${finalBad.length}`, JSON.stringify(finalBad));
let initBad = [];
for (const [key, ex] of Object.entries(C.initialExamples)) { const c = XH.charToCode(ex.char); const info = XH.syllableToCode(ex.pinyin); if (!c || !info || c.code !== info.code) initBad.push([key, ex, c && c.code, info && info.code]); }
console.log(`initialExamples: ${Object.keys(C.initialExamples).length}, bad: ${initBad.length}`, JSON.stringify(initBad));
let zeroBad = [];
for (const ex of C.zeroInitialExamples) { const info = XH.syllableToCode(ex.pinyin); if (!info || info.code !== ex.code) zeroBad.push([ex, info && info.code]); }
console.log(`zeroInitialExamples: ${C.zeroInitialExamples.length}, bad: ${zeroBad.length}`, JSON.stringify(zeroBad));
console.log(`TOTAL sample units=${totalUnits} hanzi=${totalHanzi} skipped=${totalSkipped} problems=${problems.length}`);
