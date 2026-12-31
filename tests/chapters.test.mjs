#!/usr/bin/env node
/**
 * TXT 章节识别测试：常见章节标题、正文偏移、开篇、卷/章回退与误判防护。
 * 运行：node tests/chapters.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/chapters.js'), 'utf8'), sandbox, { filename: 'chapters.js' });
const C = sandbox.XHChapters;

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok  ' + name);
  } catch (err) {
    failed += 1;
    console.error('  FAIL ' + name + '\n       ' + (err && err.message ? err.message : err));
  }
}

const fixture = fs.readFileSync(path.join(HERE, 'fixtures', 'import-chapters.txt'), 'utf8').replace(/\r\n?/g, '\n').trim();

console.log('\n[1] 章节识别');
test('示例小说：识别 5 章（开篇 + 第一章 + 第2章 + 第三章归航 + 番外）', () => {
  const chapters = C.detectChapters(fixture);
  assert.equal(chapters.length, 5);
  assert.equal(chapters.map((c) => c.title).join('|'), ['开篇', '第一章 出发', '第2章 灯塔', '第三章 归航', '番外 清晨'].join('|'));
  assert.equal(chapters.map((c) => c.id).join('|'), ['ch-1', 'ch-2', 'ch-3', 'ch-4', 'ch-5'].join('|'));
});

test('章节 start/end 指向正文，不含标题行；顺序不重叠', () => {
  const chapters = C.detectChapters(fixture);
  for (let i = 0; i < chapters.length; i += 1) {
    const c = chapters[i];
    assert.ok(c.start >= 0 && c.end > c.start && c.end <= fixture.length);
    assert.equal(C.countHanzi(fixture.slice(c.start, c.end)), c.chars);
    assert.ok(c.chars > 0);
    if (i > 0) assert.ok(c.start >= chapters[i - 1].end);
    assert.ok(!fixture.slice(c.start, c.end).trimStart().startsWith('第'), '正文不应从章节标题开始：' + c.title);
  }
  const second = chapters[1];
  assert.ok(fixture.slice(second.start, second.end).includes('船慢慢离开岸边'));
  const third = chapters[2];
  assert.ok(fixture.slice(third.start, third.end).includes('海面很黑，只有灯塔的光。'));
  assert.ok(!fixture.slice(third.start, third.end).includes('第2章 灯塔'));
});

test('无章节文本返回空数组（普通文章仍按整篇处理）', () => {
  assert.equal(C.detectChapters('清晨的港口很安静。\n\n船慢慢离开岸边。').length, 0);
  assert.equal(C.detectChapters('').length, 0);
  assert.equal(C.detectChapters('   \n\n  ').length, 0);
});

test('常见标题格式：数字/汉字序号、空格/冒号、章/回/节、英文、装饰与无分隔', () => {
  const cases = [
    ['第一章 初遇', 'chapter', '第一章 初遇'],
    ['第1章：初遇', 'chapter', '第1章：初遇'],
    ['第001章', 'chapter', '第001章'],
    ['第 3 章 初遇', 'chapter', '第 3 章 初遇'],
    ['第2回 归来', 'chapter', '第2回 归来'],
    ['第4节 夜谈', 'chapter', '第4节 夜谈'],
    ['Chapter 12 The Sea', 'chapter', 'Chapter 12 The Sea'],
    ['【第二章 灯塔】', 'chapter', '第二章 灯塔'],
    ['## 第三章 归航', 'chapter', '第三章 归航'],
    ['正文 第一章 出发', 'chapter', '第一章 出发'],
    ['第一章初遇', 'chapter', '第一章初遇'],
    ['序章', 'chapter', '序章'],
    ['楔子 雨夜', 'chapter', '楔子 雨夜'],
    ['尾声', 'chapter', '尾声'],
    ['番外 2', 'chapter', '番外 2'],
    ['第一卷 风起', 'volume', '第一卷 风起']
  ];
  for (const [line, kind, title] of cases) {
    const hit = C.classifyHeading(line);
    assert.ok(hit, '应识别：' + line);
    assert.equal(hit.kind, kind, line);
    assert.equal(hit.title, title, line);
  }
});

test('防误判：正文里的“第一章……”、长行、带句读的叙述不算标题', () => {
  for (const line of [
    '第一章的故事很长，我们慢慢讲。',
    '他翻到第一章，看到一句话。',
    '第一章 初遇 是我最喜欢的一章，因为那里写了海和灯塔。',
    '第一章的标题在这里并不重要。',
    '这是一段正文，里面提到了第二章。',
    '第一章'
  ]) {
    if (line === '第一章') {
      assert.ok(C.classifyHeading(line), '单独的“第一章”应识别');
      continue;
    }
    assert.equal(C.classifyHeading(line), null, '不应识别：' + line);
  }
});

test('开篇/前言：第一章之前有正文时生成“开篇”，只有空白时不生成', () => {
  const withPre = '书名\n\n序言一段。\n\n第一章 开始\n正文。';
  const a = C.detectChapters(withPre);
  assert.equal(a.length, 2);
  assert.equal(a[0].title, '开篇');
  assert.ok(withPre.slice(a[0].start, a[0].end).includes('序言一段。'));
  const noPre = '\n\n第一章 开始\n正文。';
  const b = C.detectChapters(noPre);
  assert.equal(b.length, 1);
  assert.equal(b[0].title, '第一章 开始');
});

test('只有卷标题时退化为按卷分章；卷+章时按章分章', () => {
  const volOnly = '第一卷 风起\n正文一。\n\n第二卷 云涌\n正文二，继续。';
  const a = C.detectChapters(volOnly);
  assert.equal(a.length, 2);
  assert.equal(a[0].title, '第一卷 风起');
  assert.equal(a[0].id, 'ch-1');
  assert.ok(volOnly.slice(a[0].start, a[0].end).includes('正文一。'));
  const volAndChapter = '第一卷 风起\n\n第一章 开始\n正文一。\n\n第二章 继续\n正文二。';
  const b = C.detectChapters(volAndChapter);
  assert.equal(b.map((c) => c.title).join('|'), ['开篇', '第一章 开始', '第二章 继续'].join('|'));
  assert.ok(volAndChapter.slice(b[0].start, b[0].end).includes('第一卷 风起'));
  assert.ok(volAndChapter.slice(b[1].start, b[1].end).includes('正文一。'));
});

test('空章节（只有标题没有正文）不产生章节；全部为空则返回空', () => {
  assert.equal(C.detectChapters('第一章\n第二章\n第三章').length, 0);
  const text = '第一章 空\n\n第二章 有内容\n正文在这里。\n\n第三章 也空';
  const chapters = C.detectChapters(text);
  assert.equal(chapters.length, 1);
  assert.equal(chapters[0].title, '第二章 有内容');
  assert.equal(chapters[0].id, 'ch-1');
});

test('章节标题长度上限与行首/行尾装饰清理', () => {
  assert.equal(C.classifyHeading('=== 第一章 出发 ===').title, '第一章 出发');
  assert.equal(C.classifyHeading('第一章 ' + '很长'.repeat(40)), null);
  assert.equal(C.classifyHeading(''), null);
});

test('输出字段完整：id/title/start/end/chars，fixture 的每一章均非空', () => {
  const chapters = C.detectChapters(fixture);
  for (const c of chapters) {
    assert.equal(typeof c.id, 'string');
    assert.equal(typeof c.title, 'string');
    assert.equal(typeof c.start, 'number');
    assert.equal(typeof c.end, 'number');
    assert.equal(typeof c.chars, 'number');
    assert.ok(c.title.length <= 80);
    assert.ok(c.end > c.start);
  }
});

console.log('\n========================================');
console.log('CHAPTER TESTS: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
