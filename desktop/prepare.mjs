#!/usr/bin/env node
/**
 * 把根目录的 xiaohe-trainer.html（单文件离线版）复制为 Electron 的 app/index.html。
 * 构建 EXE 前请先在项目根目录运行：node tools/build-single.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const src = path.join(root, 'xiaohe-trainer.html');
const destDir = path.join(here, 'app');
const dest = path.join(destDir, 'index.html');

if (!fs.existsSync(src)) {
  console.error('找不到 ' + src + '，请先在项目根目录运行 node tools/build-single.mjs');
  process.exit(1);
}
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
const kb = (fs.statSync(dest).size / 1024).toFixed(0);
console.log('已复制单文件应用到 desktop/app/index.html（' + kb + ' KB）');
