#!/usr/bin/env node
/**
 * 把 index.html + CSS + JS 打成一个可直接双击运行的单文件 HTML。
 * 用法：node tools/build-single.mjs
 * 输出：xiaohe-trainer.html（项目根目录）与 dist/xiaohe-trainer.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const scripts = [
  'assets/js/scheme.js',
  'assets/js/chapters.js',
  'assets/js/store.js',
  'assets/js/pinyin-engine.js',
  'assets/js/content.js',
  'assets/js/memory.js',
  'assets/js/ui.js',
  'assets/js/app.js'
];

for (const rel of scripts) {
  if (!fs.existsSync(path.join(root, rel))) {
    console.error('缺少文件：' + rel + '，请先完成构建再进行单文件打包。');
    process.exit(1);
  }
}

let html = read('index.html');
let css = read('assets/css/style.css');

html = html.replace(
  /<link rel="stylesheet" href="assets\/css\/style\.css">/,
  '<style>\n' + css + '\n</style>'
);

for (const rel of scripts) {
  const code = read(rel).replace(/<\/script/gi, '<\\/script');
  const re = new RegExp('<script src="' + rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"></script>');
  if (!re.test(html)) {
    console.error('index.html 中找不到脚本引用：' + rel);
    process.exit(1);
  }
  // 用函数替换，避免脚本源码里的 $' / $& / $` 被 String.replace 当成替换模式。
  html = html.replace(re, () => '<script>\n/* ---- ' + rel + ' ---- */\n' + code + '\n</script>');
}

html = html.replace(
  '<title>鹤键 · 小鹤双拼练习</title>',
  '<!-- 鹤键 · 小鹤双拼练习 · 单文件离线版（由 tools/build-single.mjs 生成） -->\n  <title>鹤键 · 小鹤双拼练习</title>'
);

fs.writeFileSync(path.join(root, 'xiaohe-trainer.html'), html, 'utf8');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'xiaohe-trainer.html'), html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log('已生成单文件离线版：xiaohe-trainer.html（' + kb + ' KB）');
console.log('同时写入：dist/xiaohe-trainer.html');
