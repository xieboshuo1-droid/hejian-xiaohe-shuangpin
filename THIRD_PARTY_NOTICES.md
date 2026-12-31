# 第三方组件与数据说明

本项目代码与原创内容以根目录 [LICENSE](LICENSE)（MIT）发布；下列第三方组件/数据仍归其各自作者所有，并适用各自许可。分发本项目的源码或二进制时请保留本文件与 `licenses/` 下的许可文本。

## 项目声明

- 本项目是非官方、个人练习工具，与 小鹤双拼 / 小鹤音形 的作者及官方产品无关联；方案本身及官方产品的权利归其权利人（何海峰 / 散步的鹤）所有。
- 项目代码与原创内容以 MIT 发布；第三方组件与数据按各自许可使用（见下）。

## 运行时与构建依赖

| 组件 | 版本 | 用途 | 许可 / 说明 |
| --- | --- | --- | --- |
| [pinyin-pro](https://github.com/zh-lx/pinyin-pro) | 3.29.5 | 离线拼音转换；打包进 `assets/js/pinyin-engine.js` | MIT；许可全文见 [licenses/pinyin-pro.LICENSE](licenses/pinyin-pro.LICENSE)。构建工具 `tools/pinyin-build`、`tools/content-build` 也使用它。 |
| [Electron](https://www.electronjs.org/) | 45.8.3 | Windows 独立 EXE 运行时 | MIT；Electron / Chromium 的许可与第三方声明随打包产物（`LICENSE`、`LICENSES.chromium.html` 等）分发。 |
| [electron-builder](https://www.electron.build/) | 26.18.0 | 打包 Windows portable EXE | MIT；仅构建时使用。 |
| [playwright-core](https://playwright.dev/) | 1.66.1 | 浏览器端到端测试 | Apache-2.0；仅测试时使用，不进入应用。 |
| [esbuild](https://esbuild.github.io/) | 0.28.2 | 打包拼音引擎 | MIT；仅 `tools/pinyin-build` 使用。 |
| [pypinyin](https://github.com/mozillazg/python-pinyin) | 研究工具依赖 | `tools/mapping-check` 的读音对照 | MIT；不进入应用，也不随仓库提交 `.pylib/`。研究快照与原始词典不随仓库分发。 |

## 数据与内容

- **hanziDB**（`tools/content-build/sources/hanzi_db.csv`）：Rudd Fawcett，MIT；许可见 [licenses/hanziDB.LICENSE](licenses/hanziDB.LICENSE) 与 `tools/content-build/sources/hanziDB.LICENSE`。本项目的 400 常用字取自其字频排序前 400。
- **Jun Da 字频表**：hanziDB 的字频排序基于 Jun Da（2004）Modern Chinese Character Frequency List。原作者声明该字频表供研究与教学使用，商业使用需事先取得书面许可。若将本项目用于商业用途，请自行评估/替换该数据来源；详见 [docs/content-notes.md](docs/content-notes.md)。
- **《通用规范汉字表》《现代汉语常用字表》等**：用于选字与校验的公开标准字表，本项目仅引用其字表范围做筛选/校验（`tools/content-build/sources/common3500.txt` 等）。
- **Rime 小鹤双拼方案**：`tools/content-build/sources/double_pinyin_flypy.schema.yaml` 来自 Rime 的 double-pinyin 方案（schema 署名：double pinyin layout by 鶴；Rime schema by 佛振）。Rime 项目及其 schema 以 LGPL-3.0 发布，详见 [rime/rime-double-pinyin](https://github.com/rime/rime-double-pinyin) 与 [rime/rime](https://github.com/rime/rime)。该文件仅作键位研究与校验参考，不参与应用运行。
- **内置文章**：鲁迅《社戏》（1922）与欧阳修《醉翁亭记》（1046）节选为公版作品；两篇原创短文、记忆卡句子库、示例小说、测试素材由本项目创作或整理，按 MIT 发布。
- **小鹤双拼 / 小鹤音形**：方案由何海峰（散步的鹤）设计。本项目是非官方、个人练习工具，与方案作者/官方产品无关联；方案本身及官方产品的权利归其权利人所有。
- **未随仓库分发的第三方研究快照**：`tools/mapping-check/research/`（官方小鹤字典、Rime 数据、`flypy_help.chm` 等）、`.pylib/`、`node_modules/` 与第三方词典仅保存在本地，不纳入本仓库；重新生成校验报告前请从合法来源获取并放入对应目录。

## 许可文本位置

- 项目主许可：[LICENSE](LICENSE)
- pinyin-pro：[licenses/pinyin-pro.LICENSE](licenses/pinyin-pro.LICENSE)
- hanziDB：[licenses/hanziDB.LICENSE](licenses/hanziDB.LICENSE)（与 `tools/content-build/sources/hanziDB.LICENSE` 相同）
- Electron / Chromium：见 Releases 中 EXE 解包后的 `resources/` 与安装目录许可文件；源码构建时由 electron-builder 自动收集。
- Rime：见上游仓库的 `LICENSE`。

若发现署名或许可标注有遗漏，欢迎提 Issue 或 PR 更正。
