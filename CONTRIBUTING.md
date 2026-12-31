# 参与贡献

欢迎 Issue、PR、测试反馈和文档修正。这个项目首先是一个本地、离线、无账号的小鹤双拼练习工具；改动请尽量保持“零外部请求、数据只在本机”的边界。

## 本地开发

环境：Node 24+、pnpm（可选 Python + pypinyin，用于映射研究脚本）、Microsoft Edge（Chromium，用于 E2E）。Windows 是最主要的平台。

```powershell
git clone https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin.git
cd hejian-xiaohe-shuangpin

# 仅运行单元测试时通常不需要安装依赖；
# content-check 需要 pinyin-pro：
pnpm install --dir tools/content-build

# 浏览器 E2E
pnpm install --dir tests/e2e

# 重建单文件 / 桌面版
pnpm install --dir tools/pinyin-build   # 仅重建拼音引擎时需要
pnpm install --dir desktop              # 仅打包 EXE 时需要
```

直接打开 `index.html` 即可开发调试（没有构建步骤）；修改源码后运行：

```powershell
node tools/build-single.mjs   # 生成 xiaohe-trainer.html 与 dist/xiaohe-trainer.html
```

单文件生成脚本只做 CSS/JS 内联；它用函数替换避免脚本里的 `$'` 被 `String.replace` 误解析，修改时请保留这个处理。

## 测试

```powershell
node tests/pinyin-engine.test.mjs
node tests/content-check.mjs
node tests/vector-check.mjs
node tests/memory.test.mjs
node tests/chapters.test.mjs

cd tests/e2e
node run.cjs
```

- 当前基线：单元测试 `30 + 212 + 2542 + 15 + 10`，浏览器 E2E **38** 项、0 控制台错误。
- E2E 使用系统 Edge，不下载浏览器；`EDGE_PATH` 可覆盖路径。测试使用独立浏览器上下文，不碰日常配置。
- 单文件测试会读取 `xiaohe-trainer.html`；改源码后先 `node tools/build-single.mjs`。1.3M 字小说用例在测试中动态生成，不占仓库体积，运行时间约数秒。
- 新增行为请同时补测试；涉及导入/章节/进度的改动请覆盖“刷新/重开恢复”。

## 提交建议

- 一个 PR 尽量只解决一件事；说明动机、行为和验证方式（附测试输出/截图更好）。
- 界面/文案改动请保持中文一致；错误提示要可行动。
- 不要把 `node_modules/`、`dist/`、`desktop/app/`、`desktop/release/`、`*.exe`、`*.lnk`、`tools/mapping-check/research/`、`.pylib/` 或本机存档提交进仓库。
- 不要提交真实用户数据、浏览器配置或绝对路径。
- 大文件（如立绘、字体、词典）先开 Issue 讨论许可与体积；默认不引入运行时外部资源。

## 范围与已知取舍

- 引擎映射以 `docs/xiaohe-spec.md` 与 `tests/xiaohe-vectors.json` 为准；改动映射/多音字规则必须同时更新向量与测试。
- 单字库固定 400 字、记忆卡固定 26 张键位卡（覆盖 34 韵母）、句子库固定 53 句；这些是有意保持的稳定范围。想扩展请先说明取舍。
- 章节识别是启发式，不追求解析所有网文排版；极端格式应优雅降级为整篇，而不是误切。
- 超大 TXT 不设字数上限，但受浏览器 `localStorage` 容量限制；不要把“无限”写进承诺。
- 兼容旧数据：记忆卡 v1 旧存档会被清理；旧导入文章未开始练时自动补章节，已开始练的保持整篇。请勿破坏已有进度。

## 安全与许可

- 不引入会联网、执行远程代码或读取用户目录的功能。
- 新依赖/数据请附许可信息，并更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 项目以 MIT 发布；小鹤双拼方案及官方产品的权利归其权利人，本项目为非官方工具。
- 安全问题请通过 Issue 或私下联系维护者，不要在公开 Issue 里贴真实用户数据。

## 提交 PR 前检查

- [ ] 相关单元测试与 E2E 通过
- [ ] 重新生成单文件（若改了源码）并更新截图（若改了界面）
- [ ] 更新 README / docs 中的测试数量与行为描述（如适用）
- [ ] 没有提交构建产物、依赖、绝对路径或真实用户数据
- [ ] 新增第三方内容已登记许可
