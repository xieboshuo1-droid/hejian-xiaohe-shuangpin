// Build a frequency-ordered common-character list from hanziDB (MIT; frequency ranks
// derived from Jun Da's Modern Chinese Character Frequency List), filtered to
// 通用规范汉字表一级字表 and the 1988 现代汉语常用字表 (3500).
import { readFileSync, writeFileSync } from 'node:fs';
import { pinyin } from 'pinyin-pro';

const here = new URL('.', import.meta.url);
const csv = readFileSync(new URL('./sources/hanzi_db.csv', here), 'utf8');
const common3500 = new Set(Array.from(readFileSync(new URL('./sources/common3500.txt', here), 'utf8')).filter((c) => /\p{Script=Han}/u.test(c)));
const lines = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
// Note: hanzi_db.csv fields can contain commas inside quotes, so re-parse with a small CSV splitter.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); if (row.length > 1) rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); if (row.length > 1) rows.push(row); }
  return rows;
}
const rows = parseCsv(csv).slice(1);
const stats = { total: rows.length, passed: 0 };
const selected = [];
const rejected = [];
for (const r of rows) {
  const rank = Number(r[0]);
  const ch = r[1];
  const py = r[2];
  const gs = Number(r[8]) || 0;
  if (rank > 700) break;
  const isHan = /^\p{Script=Han}$/u.test(ch || '');
  const inGS1 = gs >= 1 && gs <= 3500;
  const inCommon = common3500.has(ch);
  const pyPro = isHan ? pinyin(ch, { toneType: 'symbol', type: 'string' }) : '';
  const ok = isHan && inGS1 && inCommon && pyPro && pyPro !== ch;
  if (ok) {
    stats.passed++;
    selected.push({ rank, char: ch, py, gs, pyPro });
  } else {
    rejected.push({ rank, char: ch, gs, inGS1, inCommon, pyPro });
  }
}
console.log('rows:', rows.length, 'passed:', stats.passed, 'selected(top400):', selected.length);
console.log('--- first 60 selected ---');
console.log(selected.slice(0, 60).map((x) => x.char).join(''));
console.log('--- selected 390..430 ---');
console.log(selected.slice(389, 430).map((x) => `${x.rank}:${x.char}`).join(' '));
console.log('--- rejected among first 450 ---');
console.log(rejected.filter((x) => x.rank <= 450).map((x) => `${x.rank}:${x.char}(gs=${x.gs},gs1=${x.inGS1},c3500=${x.inCommon},py=${x.pyPro})`).join('\n'));
const top400 = selected.slice(0, 400).map((x) => x.char);
writeFileSync(new URL('./singlechars-400.json', here), JSON.stringify(top400, null, 0));
console.log('\nwrote singlechars-400.json, unique=', new Set(top400).size);
