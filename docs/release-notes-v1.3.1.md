# 鹤键 · 小鹤双拼练习 v1.3.1

面向小鹤双拼（音码）的本地、离线打字练习工具。这个版本重点是：**整本小说不再被字数上限拦住**，以及**自动存档**。

## 下载

| 文件 | 说明 |
| --- | --- |
| `Hejian-Xiaohe-Shuangpin-1.3.1-portable.exe` | Windows x64 便携独立 EXE（约 106 MiB，未签名，无需安装/浏览器）。同 `SHA256SUMS.txt` 中的哈希校验。 |
| `hejian-xiaohe-shuangpin-1.3.1.html` | 免安装单文件 HTML（约 891 KB）；复制到任何地方用 Edge / Chrome 打开即可。 |
| `hejian-xiaohe-shuangpin-1.3.1-source.zip` | 源码包（不含 EXE、依赖与第三方研究快照）；也可直接 clone 仓库。 |
| `SHA256SUMS.txt` | 上述文件的 SHA-256。 |

> EXE 未签名。Windows 11 的 Smart App Control（或类似应用控制策略）可能拦截未签名 EXE；这是系统策略。可改用单文件 HTML，或运行仓库里的 Edge 应用窗口脚本（需要系统 Edge，绕开未签名 EXE），或关闭 Smart App Control / 使用受信任证书签名后再运行。

## v1.3.1 变更

- **取消字数 / 文件大小上限**：移除单篇 200,000 字符、合计 600,000 字符与 8MB 文件限制（仍保留最多 30 篇导入文章）。1,317,543 字的整本小说可直接导入。
- **整本小说按章懒解析**：导入/选书只识别章节与字数，点开某章才解析该章正文；不再对整本书做全文拼音分析。1.3M 字导入+存档实测约 0.2–0.7 秒。
- **自动存档**：导入即写正文+章节；每完成一个字立即保存当前章进度；刷新/关闭重开恢复正文、章节列表与上次读到的位置。1.3M 字实测刷新后正文、123 章与第 2 个字位置保留。
- **更明确的存档提示**：按钮“导入并自动存档”，阅读窗“按章自动存档”，详情页“已自动存档”。
- 章节/整章阅读、逐章进度、下一章/重练本章/章节列表等 v1.3.0 功能保留。
- 前代功能保留：韵母 / 声母 / 单字 / 文章、3 秒“键位 ↔ 韵母”记忆卡（如 `K↔ing`）、记忆卡复习与句子、报告/热力图/弱键、深浅主题、移动端布局。

## 验证

- 逻辑测试：引擎 30、内容 212、向量 2542、记忆卡 15、章节 10。
- 浏览器 E2E：38 项通过（含 1.3M 字 / 123 章整本小说：无字数上限、按章懒解析、自动存档、刷新恢复）。
- EXE：130 万字 / 123 章导入+存档 732 ms；读 1 字后关闭重开，正文 1,300,261 字符、123 章、进度与第 2 个字恢复。
- Edge 应用窗口：132 万字 / 125 章导入+存档 199 ms；刷新恢复。
- 细节见仓库 `docs/qa-report.md`、`docs/chapter-reading.md`。

## 使用提示

- 章节标题（`第X章` / `第X回` / `第X节` / `Chapter N` 等）请独占一行；标题不参与跟打。非常规标题会降级为整篇跟打。
- 自动存档只在本机：EXE 数据在 `%APPDATA%\HejianXiaohe`，Edge 应用窗口在 `%LOCALAPPDATA%\HejianXiaohe\EdgeApp`，浏览器在站点 `localStorage`。三种形态互不相通；清站点数据/换电脑会丢记录，当前没有云同步或导出。
- 实际容量受 `localStorage` 限制（本机实测单篇 130 万字可存）；同时放多本超大书可能写满存储。无章节标题的超大 TXT 仍会整篇解析，会慢一些。
- 没有账号、没有网络请求、没有遥测。

## 许可与致谢

- 代码与原创内容：[MIT](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/blob/main/LICENSE)。
- 第三方组件与数据：[THIRD_PARTY_NOTICES.md](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/blob/main/THIRD_PARTY_NOTICES.md)（pinyin-pro、hanziDB / Jun Da 字频表、Rime 小鹤方案、Electron/Chromium 等）。
- 小鹤双拼 / 小鹤音形由何海峰（散步的鹤）设计；本项目为非官方个人练习工具，与官方无关联。
- 内置的鲁迅《社戏》、欧阳修《醉翁亭记》节选为公版作品；原创短文、记忆卡句子与示例素材由本项目创作/整理。

欢迎 Issue、PR 与测试反馈：<https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin>。
