/*
 * Print sample analyze() output for docs/pinyin-engine.md.
 *   node tools/pinyin-build/sample-analyze.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const code = fs.readFileSync(path.join(root, 'assets/js/pinyin-engine.js'), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'pinyin-engine.js' });
const XH = sandbox.window.XHPinyin;

const fullSentence = '小鹤双拼，让每个音节只需两键。';
const r = XH.analyze(fullSentence);
console.log('### ' + fullSentence);
console.log('```json');
console.log(JSON.stringify(r, null, 2));
console.log('```');

for (const text of ['音乐让我快乐，觉得睡觉很重要。', '他长得很高，慢慢地走过来，还得再练一练。']) {
  const res = XH.analyze(text);
  console.log('\n### ' + text);
  console.log('| char | charIndex | pinyin | pinyinPlain | initial | final | initialKey | finalKey | code | zeroInitial |');
  console.log('|---|---:|---|---|---|---|---|---|---|---|');
  for (const u of res.units) {
    console.log(`| ${u.char} | ${u.charIndex} | ${u.pinyin} | ${u.pinyinPlain} | ${u.initial || '""'} | ${u.final} | ${u.initialKey} | ${u.finalKey} | ${u.code} | ${u.zeroInitial} |`);
  }
  console.log(`\nhanziCount=${res.hanziCount}, practiceCount=${res.practiceCount}, skipped=${JSON.stringify(res.skipped)}`);
}
