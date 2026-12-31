# 鹤键 · 小鹤双拼练习

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tests](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/actions/workflows/tests.yml/badge.svg)](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/actions/workflows/tests.yml)
[![Release](https://img.shields.io/github/v/release/xieboshuo1-droid/hejian-xiaohe-shuangpin?display_name=tag)](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/releases)

> 开源仓库：<https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin>（下载、源码、Issue 与更新）

一个为小鹤双拼（音码）做的本地打字练习程序：随机出韵母、按对应键、计时训练、导入 TXT / 小说跟打；**记忆卡**（26 张键位卡覆盖 34 韵母，如 `K ↔ ing / uai`；新卡看 3 秒、复习直接答；双韵母两个都打对；答错进错题本、按权重再出；最近 3 张不重复；53 句轮换）；v1.3 新增 **TXT 章节识别与整章阅读**（自动识别“第X章 / 第X回 / 第X节 / Chapter N”，按章选读，一边看整章小说一边跟打）；v1.3.1 **取消字数/文件大小上限**（1.3M 字整本小说按章懒解析）并强化**自动存档**（导入即存、逐字存进度、刷新/重开恢复），并带键位图、单字全码、正确率、连击、弱键分析、记忆卡存档与训练报告。

纯前端、零网络请求、离线可用；练习记录、导入文章、记忆卡存档和进度只保存在本机。提供桌面 EXE、Edge 应用窗口、单文件 HTML 三种打开方式（数据目录互不相通）。

![练习台](docs/screenshots/01-practice.png)

> 截图来自本项目实际运行；更多界面见 [docs/screenshots](docs/screenshots)。

---

## 获取与快速开始

### 从 GitHub 下载

- **Windows 独立 EXE**：到 [Releases](https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin/releases) 下载 `Hejian-Xiaohe-Shuangpin-1.4.0-portable.exe`（约 106 MiB；未签名；不随 Git 仓库提交，避免仓库过大）。
- **免安装单文件 HTML**：直接使用仓库里的 [`xiaohe-trainer.html`](xiaohe-trainer.html)（或 Release 附件）。
- **源码**：`git clone https://github.com/xieboshuo1-droid/hejian-xiaohe-shuangpin.git`，或在 GitHub 页面点 *Code → Download ZIP*。
- **更新说明与校验值**：[v1.4.0 Release Notes](docs/release-notes-v1.4.0.md)；Release 附件包含 `SHA256SUMS.txt`。

### 方式 A：独立 EXE（推荐，无浏览器依赖）

下载 Release 里的 **`Hejian-Xiaohe-Shuangpin-1.4.0-portable.exe`** 后双击（约 106 MiB；便携版，无需安装，不需要浏览器，数据在 `%APPDATA%\HejianXiaohe`）。

EXE v1.4.0 已在关闭 Smart App Control 的 Windows 11 上实际运行验证：窗口标题、韵母/文章、**记忆卡 K 双韵母/错题本/权重/空格结算**、历史/进度/记忆卡存档落盘与关闭重开后的持久化全部通过（`--smoke-test` 与远程调试验证）；v1.3.1 的 130 万字小说/自动存档验证保留。包结构与校验见 [docs/desktop-build.md](docs/desktop-build.md)。仓库根目录不放 EXE；如需自行构建见下方「桌面 EXE 重新打包」。

> **其他电脑 / 重装后注意**：EXE **未签名**。如果目标电脑开启了 Windows 的 **智能应用控制（Smart App Control）**，未签名 EXE 会被拦截（提示 `An Application Control policy has blocked this file`）——这是系统安全策略，不是程序损坏。此时可以：
> - 在 Windows 安全中心 → 应用和浏览器控制 → 智能应用控制 中关闭（会降低系统防护；部分系统版本重新开启需重置/重装，请先确认），或
> - 换一台未启用 Smart App Control 的电脑；
> - 正式分发需使用受信任的代码签名证书。
>
> 如果从自动化终端启动 EXE 做验证，请先清除继承的 `ELECTRON_RUN_AS_NODE=1`（有些 Electron 自动化环境会设置它，会让 Electron 以 Node 模式启动）；从资源管理器双击不受影响。

### 方式 B：Edge 应用窗口（SAC 兼容备用）

双击 **`启动练习-应用窗口.vbs`**。

它用已签名的 Microsoft Edge 打开一个无地址栏的独立应用窗口，标题「鹤键 · 小鹤双拼练习」，数据保存在 `%LOCALAPPDATA%\HejianXiaohe\EdgeApp`。在仍开启 Smart App Control 的电脑上可绕过未签名 EXE 限制；已通过练习、文章、记忆卡、进度/存档落盘与重启持久化实测。需要系统已安装 Edge（Windows 10/11 默认自带）。

> 仓库不分发 `.lnk` 快捷方式（快捷方式里会写入创建者的本机绝对路径）；需要桌面图标时可右键 `启动练习-应用窗口.vbs` → 发送到 → 桌面快捷方式，或自行指向它。应用与数据保存在 LocalAppData，移动项目文件夹不会丢数据。

### 方式 C：单文件 HTML / 浏览器

双击 **`xiaohe-trainer.html`** 或 **`启动练习.bat`**。单文件版把 CSS、JS、拼音引擎和内容全部内联，不需要服务器、不需要联网；可以单独复制到任何地方使用。

也可以保持目录结构，直接用 Edge / Chrome 打开 `index.html`；或本地起服务器：

```powershell
# 在项目目录下
python -m http.server 53120
# 浏览器打开 http://127.0.0.1:53120/
```

### 从源码运行

仓库里的 `index.html` 可直接用浏览器打开（无需构建）；修改源码后运行 `node tools/build-single.mjs` 重新生成单文件版。测试、重新打包单文件 / EXE 的完整步骤见下方[开发与测试](#开发与测试)。

> **数据互不相通**：浏览器打开 `xiaohe-trainer.html`、Edge 应用窗口、独立 EXE 使用各自独立的本地存储。固定用同一种方式打开，记录才会连续。
>
> 浏览器要求：较新的 Microsoft Edge / Chrome（桌面端体验最佳；手机可点屏幕键盘练习）。不需要安装 Node、Python 或任何字体。

**三种桌面/本地形态对比**

| | 独立 EXE | Edge 应用窗口 | 单文件 HTML |
| --- | --- | --- | --- |
| 实测状态 | ✅ Windows 11 已实测 | ✅ 备用 | ✅ 立即 |
| 依赖浏览器 | 否（自带 Chromium） | 需要 Edge | 需要浏览器 |
| 数据目录 | `%APPDATA%\HejianXiaohe` | `%LOCALAPPDATA%\HejianXiaohe\EdgeApp` | 浏览器站点存储 |
| 大小 | 约 106 MiB | 约 1 MiB（不含 Edge） | 约 891 KB |
| 分发 | 需代码签名 | 需 Edge | 单个 HTML |

---

## 功能一览

### 1. 五种练习模式

| 模式 | 练什么 | 说明 |
| --- | --- | --- |
| **韵母键位** | 34 个单键韵母 | 看韵母，按对应的一个键。可按单韵母 / 复韵母 / 鼻韵母 / 组合韵母自由组合出题；支持只练弱键。34 个单键韵母之外，`er` 作为特殊零声母不参与单键练习。 |
| **声母键位** | 23 个声母 | 重点练 `zh → V`、`ch → I`、`sh → U`，其余声母按本键；支持翘舌音、平舌音、其余声母分组。 |
| **单字全码** | 400 个常用字 | 看汉字与拼音，依次敲出声母键 + 韵母键（两键全码），覆盖零声母、`ü` 等规则。 |
| **记忆卡** | 26 张键位卡（覆盖 34 韵母）+ 53 句 | 新卡先看 3 秒**键位 ↔ 全部韵母**（例：K ↔ ing / uai）；**复习卡不预看、直接作答**；藏韵母时输入该键全部韵母（双韵母要两个都打对），藏键位时按键。答错立即进**错题本**、不原地重来；错得越多**权重**越高、之后越容易被抽到；最近 3 张不重复；53 句轮换，只用已练韵母。详见下一节。 |
| **文章练习** | 自定义 TXT / 小说 / 内置文章 | 自动识别章节（第X章 / 回 / 节 / Chapter N）；按章阅读跟打，整章正文显示在滚动阅读窗里；逐章保存进度，读完一章可“下一章”；标点、空格、英文、数字自动跳过。 |

### 2. 记忆卡（v1.4 调整：复习直答、双韵母全对、错题权重、更多句子）

![记忆卡预览：K ↔ ing / uai](docs/screenshots/11-memory-preview.png)

- **26 张键位卡，覆盖 34 个韵母**：每张卡是一个键位和它承载的全部韵母，例如 `K ↔ ing / uai`、`R ↔ uan / üan`、`N ↔ iao`。双韵母键（K/L/O/V/Y/S/X/R）不再拆成两张只考一个韵母的卡；不包含声母、音节或 `T+ing`。
- **新卡 3 秒，复习卡直接作答**：第一次遇到某键位卡时，先同时显示键位和全部韵母 3 秒（预览期间按键不计数）；**复习卡（存档里已练过的卡，包括答错过的卡）不再预看**，直接进入作答，顶部标「复习 · 直接作答 / 复习不预看」。
- **藏一半，答另一半**：
  - **藏韵母**（留下键位）：自动出现输入框并聚焦。单韵母直接输入；**双韵母键必须两个都打对**，如 `K` 输入 `inguai`（`uaiing`、`ing/uai`、`ing,uai` 也算对，顺序不限）；只打一个算未完成，打错/漏打会记错。不区分大小写；`ü` 可打 `ü` / `v` / `u`。
  - **藏键位**（留下全部韵母）：按下对应的键，如看到 `ing / uai` 按 **K**。
  - 输入框里的**空格仍用于结束本组**，所以双韵母请连写或用 `/` `,` 分隔；输入框下方会提示。
- **答错进错题本，不原地重来**：答错立即给对应键位卡记 1 次错题并保存（即使马上结束也不丢），展示正确答案约 1 秒后自动换下一张；这张卡也计入已作答（不算一次对），之后作为复习卡直接作答。
- **权重与随机**：每张卡的权重 = `1 + 错题次数`；记忆卡练习和句子跟打中的每次错误都会累加，**错得越多权重越高**，在复习池中越容易被加权抽到。
- **最近 3 张不重复**：无论新卡、复习卡还是错题卡，最近 3 张出现过的键位不会被再次选中；答错的卡不会立刻回来。
- **更多句子、轮换不重复**：`SENTENCE_BANK` 增至 **53 句**（6–24 字，覆盖全部 34 韵母、全部非零声母）；每 6 张一次句子检查点，只出已练韵母；出句避开最近 **4 句**，并优先使用次数最少的句子。目标句优先选“只差 1–3 个韵母”的句子，保证下一句能较快出现。
- **句子里的错也计入权重**：句子仍要求按对正确键继续，但每次错键都会按当前字的韵母记到对应键位卡的错题本。
- **存档每张卡与每句话**：首答正确率、错误次数、输入/按键次数、平均 / 最佳 / 上次用时、复习次数，以及错题本/权重；结算页逐卡列出（答错卡标「错 n 次 · 已入错题本」），报告页「记忆卡存档」新增「错题 / 权重」列。见 [docs/memory-card.md](docs/memory-card.md)。
- **复习节奏**：连续 2 张非复习卡后优先复习；另有 35% 随机复习；全部练过后只出复习；复习池按权重加权。
- **主动结束**：按 **空格** 结束本组（输入框内亦然）；`Esc` 暂停（新卡预览倒计时冻结）。其他模式空格仍只阻止页面滚动。
- **旧存档**：v1.1.x 音节卡存档仍丢弃；旧 v1.2/v1.3 的 `ing`、`uai` 等韵母卡会自动合并成键位卡，`errors` 初始化错题本，句子记录保留；存档版本仍为 v2。旧记忆卡历史清理规则不变。

![记忆卡第 1 题：K 需要 ing + uai 两个都打对](docs/screenshots/12-memory-recall.png)

![答错自动进入错题本并换下一张](docs/screenshots/19-memory-feedback.png)

![记忆卡句子](docs/screenshots/13-memory-sentence.png)

![记忆卡结算：错题本 +1](docs/screenshots/14-memory-result.png)

> 设计口径：单卡用时从第一次输入到本次作答结束；答错卡片的计时到判错为止，不等错题反馈；复习卡没有 3 秒预看；第一张新卡预览不计入整组用时。句子按确认的规则使用**双拼两键**逐字作答。权重只统计记忆卡练习与句子中的错误；详细规则、迁移与限制见 [docs/memory-card.md](docs/memory-card.md)。

### 3. 计时与计分

- **计时**：30 / 60 / 120 / 180 秒，倒计时结束自动结算；记忆卡也适用。
- **定数**：20 / 50 / 100 题（或字 / 卡），完成后自动结算。
- **第一次输入才开始计时**，不必担心点开始后手还没放上键盘；记忆卡新卡的 3 秒预览不计入整组计时，复习卡没有预览。
- 实时显示：剩余时间 / 用时、正确率、速度、连击、进度条。
- `Esc` 暂停 / 继续；暂停时计时停止，可继续或结束本次；记忆卡的预览倒计时也会冻结。记忆卡模式按 `空格` 结束本组。
- 结算页显示：本次速度、完成数、用时、正确率、最高连击、击键、击键/秒，以及**本组易错 / 错字回顾**；记忆卡另外逐卡列出用时、首答、问的是键位还是韵母、输入/按键，以及句子记录。
- 记录自动保存，可在「训练报告」查看。

**口径说明**

- **正确率**：按“第一次输入就正确”的题 / 字 / 卡计算。韵母/声母、单字、文章答错后重按正确仍算完成，但该题不再计入一次正确；记忆卡答错也计一次作答，但不算“一次对”，并进入错题本。记忆卡每张卡另记录首答正确率；句子按“首答正确的字数 / 总字数”单独计算。
- **速度**：韵母 / 声母为 `题/分`；单字 / 文章为 `字/分`；记忆卡为 `卡/分`。按实际有效练习时长计算。
- **记忆卡单卡用时**：从第一次输入（输入韵母的第一个字母，或按下键位）到本次作答结束；答错卡片的计时到判错为止，不包含错题反馈等待；复习卡没有 3 秒预看。藏键位按对应键时首次输入即答案，单卡时间会接近 0；藏韵母用输入框时用时会自然累计。
- **击键 / 秒**：包含纠错时多按的键；记忆卡用输入框时每个字母都计入。
- **最高连击**：连续“一次敲对”的最长次数；记忆卡是连续首答正确的卡数。

### 4. 反馈与学习辅助

- **键位提示**：键盘上标出每个键承载的韵母；单字 / 文章 / 记忆卡模式同时显示当前编码字母与提示。
- **盲打模式**：在设置或练习顶栏关闭「键位提示」，键盘只保留字母；按错时会亮出正确键，并显示提示。关闭后单字 / 文章只显示拼音，凭记忆输入；记忆卡则凭记忆输入韵母或按键。
- **即错即学**：按错时立刻高亮正确键，并显示类似“`iong` 在 S 键，再按一次”的提示；单字 / 文章会指出是声母还是韵母。记忆卡答错会展示正确答案并记入错题本，随后换下一张（不原地重来）。
- **指法提示**：题目下方会显示建议使用的指头（如“右手 · 无名指”），键位图页有完整指法配色。可在设置中关闭。
- **音效**：正确 / 错误 / 完成时的轻提示音，可在侧边栏或设置中关闭。
- **答错方式**：韵母 / 声母单键练习可选「重按正确键」或「自动跳过」；单字与文章始终要求答对再继续；记忆卡答错则记入错题本并换下一张（见第 2 节）。
- **口诀与键位图**：官方口诀、26 键总览、34 韵母全表、零声母表、`y/w` 与 `ü` 规则，一页速查；点键帽或按字母查看例字。

![纠错与高亮](docs/screenshots/02-drill.png)

### 5. 训练报告

- 累计练习时长、累计完成、平均正确率、连续练习天数。
- 五种模式（韵母 / 声母 / 单字 / 文章 / 记忆卡）的最佳速度。
- **键位热力图**：可切换「全部 / 声母 / 韵母 / 零声母」，以及「错误率 / 练习量」；覆盖情况与错误总数一目了然。记忆卡的输入/按键目标键也会计入统计。
- **弱键提醒**：错误率优先列出需要加强的键（至少 3 次尝试才进入推荐，避免偶然误触），支持一键「专练韵母弱键 / 专练声母弱键」。
- **记忆卡存档**：已练键位卡 / 26（34 韵母）、累计完成、首答正确率、平均每张用时、错题本张数/次数、句子首答正确率；逐张列出键位与全部韵母、练习次数、首答正确率、**错题 / 权重**、平均/上次用时，以及句子记录（已用句数 / 53）。可在设置中单独清空（含错题本与权重）。
- **最近练习**：时间、模式、内容、完成数、正确率、速度。

> 弱键专练会直接按当前练习节奏（计时 / 定数）出题，并把范围收窄到这些键对应的韵母或声母；界面会显示“弱键专练 · K / L / Q”。

![记忆卡存档](docs/screenshots/15-memory-report.png)

### 6. 文章导入、小说章节识别与整章阅读（v1.3.1）

![章节列表](docs/screenshots/16-article-chapters.png)

- 支持 **UTF-8 / GBK（GB18030）/ UTF-16 LE / UTF-16 BE** 的 `.txt` 文件；支持文件选择、拖拽，以及直接粘贴文本。
- **自动识别章节**：导入或粘贴时识别 `第X章` / `第X回` / `第X节` / `第X卷`（无章标题时按卷）/ `序章`、`楔子`、`引子`、`尾声`、`番外` / `Chapter N` 等整行标题；识别到后在导入框显示“识别到 N 章”，并拆成可选的章节。
  - 章节标题行**不参与跟打**；正文从标题下一行开始；第一章之前的序言/书名页会成为「开篇」。
  - 标题需独占一行、整行较短；带句末标点的叙述不会被误判。规则详见 [docs/chapter-reading.md](docs/chapter-reading.md)。
- **按章阅读跟打**：导入后的文章详情显示章节列表（每章约多少字、进度、开始/继续/重读）；点任意章节从该章开始或继续，已读完的章节可“重读”。
- **整章阅读窗**：章节模式下，阅读窗显示这一章的**整段正文**（内部滚动并自动定位到当前字），当前段落逐字高亮，后面的段落正常显示——可以一边看小说一边打。阅读窗下方仍是当前字、两键槽位与键位提示。
- **逐章进度**：每章单独记录 `index / totalUnits / completed`；文章级进度=已完成章节数/总章数、已练字数/总字数。刷新、关闭重开和继续阅读都保留每章进度。
- **章节结算 / 下一章**：读完一章弹出“这一章，练完了。”，可直接点“下一章”、重练本章或返回章节列表；全部章节读完显示“全书完成 / 成书”。中途结束显示“继续本章”。
- **不误伤旧文章**：没有章节标题的 TXT（含内置文章）仍按整篇跟打；v1.2 之前导入且**尚未开始练**的文章在升级后会自动补章节识别；已经练过的旧导入文章保持整篇，避免进度错位（要按章读可重新导入）。
- **不设字数 / 文件大小上限（v1.3.1）**：1.3M 字 / 123 章（Edge 实测 125 章）的整本小说已实测导入；最多保存 30 篇导入文章。整本小说**不分析整篇**：选书/导入时只识别章节，点开哪章才解析哪章（实测 130 万字导入+存档约 0.2–0.7 秒），所以大文件不会卡在整篇拼音分析上。
- **自动存档（v1.3.1 强化）**：导入即把正文与章节自动写入本机存档；每完成一个字立即写章节进度；刷新、关闭重开都会回到上次读到的字/章。1.3M 字实测刷新后正文、章节列表、阅读位置全部保留。实际可存容量取决于浏览器 `localStorage`（本机实测单篇 130 万字可存）。
- 导入后置顶显示，可编辑标题（默认取文件名）；可删除文章（同时删除其进度）。
- 自动跳过标点、空格、英文、数字与其他非汉字字符；只对汉字练习双拼编码。
- 内置 4 篇文章：两篇原创短文、鲁迅《社戏》节选、欧阳修《醉翁亭记》节选（仍按整篇跟打）。

![整章阅读](docs/screenshots/17-chapter-reader.png)

![文章跟打](docs/screenshots/04-article.png)

### 7. 其他

- 宣纸（浅色）/ 墨夜（深色）主题，跟随你的选择保存。
- 响应式布局；手机上可点屏幕键盘作答（键盘可左右滑动）；记忆卡在 1366×768 练习态无纵向滚动，移动端无横向溢出。
- 物理键盘按 `event.code` 识别字母，不依赖输入法状态；即使系统输入法处于中文状态，也可以直接按字母练习（无需先切英文）；记忆卡输入框大小写不敏感。
- 离线单文件版无任何外部请求；所有数据只写入本机 `localStorage`。
- 设置里可分别清空训练记录、清空导入文章、清空记忆卡存档、恢复默认设置；破坏性操作有二次确认。

![训练报告](docs/screenshots/05-report.png)

---

## 怎么练：一点建议

1. **先韵母，再声母，再全码。** 韵母是双拼最需要形成肌肉记忆的部分；先把 34 个韵母练到不用想，再练声母（尤其 `zh/ch/sh` 三个特殊键）。
2. **先求准，再求快。** 默认的「重按正确键」会让错误的键位被立即纠正；等正确率稳定在 95% 以上，再考虑关闭键位提示或使用「自动跳过」。
3. **关掉键位提示就是测试。** 开题前可以先在「键位速查」里按字母试键、看例字；开始后关闭提示，凭记忆作答。
4. **每天十分钟。** 训练报告里的连续练习天数与弱键提醒，适合用来安排短时高频的练习。
5. **用文章 / 小说检验迁移。** 随机键位练熟后，用文章练习把“看汉字 → 想拼音 → 拆声韵 → 敲两键”连成一条线。导入小说 TXT 后会自动识别章节：先选一章，整章正文显示在阅读窗里，可以一边看小说一边打；读完一章点“下一章”接着读。文章里的多音字会按上下文判断读音并显示在屏幕上；练习前先看一眼当前字的拼音即可。
6. **用记忆卡做回忆训练。** 先关掉键位提示，用「记忆卡」练 6–10 分钟：新卡先看 3 秒，复习卡直接作答；藏韵母就在输入框里打出该键的全部韵母（双韵母两个都打对），藏键位就按对应的键。答错会进错题本、不原地重来，之后按权重随机再出；53 句轮换，只在练过的韵母凑齐时出现，适合检验“韵母 → 键位”的迁移。

---

## 小鹤双拼键位速查

**韵母**（34 个单键韵母；`er` 是特殊零声母，不占单键）：

| 键 | 韵母 | 键 | 韵母 | 键 | 韵母 | 键 | 韵母 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Q | iu | W | ei | E | e | R | uan / üan |
| T | üe（ue） | Y | un / ün | U | u | I | i |
| O | o / uo | P | ie | A | a | S | ong / iong |
| D | ai | F | en | G | eng | H | ang |
| J | an | K | ing / uai | L | iang / uang | Z | ou |
| X | ia / ua | C | ao | V | ui / ü | B | in |
| N | iao | M | ian | | | | |

**声母**（23 个）：`zh → V`，`ch → I`，`sh → U`；其余声母就是它自己的字母；`y`、`w` 也作声母处理。

**零声母**：

- 单字母重复：`a → aa`，`o → oo`，`e → ee`
- 双字母照写：`ai → ai`，`ei → ei`，`ao → ao`，`ou → ou`，`an → an`，`en → en`，`er → er`
- 三字母用首字母 + 韵母键：`ang → ah`，`eng → eg`

**`y` / `w` 开头**：把 `y`、`w` 当作声母，后面的部分照常取韵母键。

- `也 yě → ye`、`要 yào → yc`、`有 yǒu → yz`、`用 yòng → ys`
- `外 wài → wd`（不是 `wk`）、`万 wàn → wj`、`王 wáng → wh`、`文 wén → wf`、`翁 wēng → wg`
- `月 yuè → yt`、`元 yuán → yr`、`云 yún → yy`、`英 yīng → yk`

**`ü` 与 `j/q/x/y`**（最容易混淆的一条）：

- `n`、`l` 后的 `ü` 写作 `v`，按 V 键：`女 nǚ → nv`，`绿 lǜ → lv`，`略 lüè → lt`
- `j`、`q`、`x`、`y` 后的 `ü` 按拼音写作 `u`，按 U 键：**`鱼 yú → yu`、`去 qù → qu`、`居 jū → ju`、`需 xū → xu`**
- 官方 10.9c 码表与 xhup 中，`yv / jv / qv / xv` 不是规范编码；部分输入法（搜狗、微信、Rime 的兼容派生）也接受这些写法。本程序按官方规范输出 `yu / ju / qu / xu`；相关兼容写法和证据见 [docs/xiaohe-spec.md](docs/xiaohe-spec.md)。
- `üe` 在 T 键（`学 xué → xt`、`月 yuè → yt`）；`ün` 在 Y 键（`军 jūn → jy`）；`üan` 在 R 键（`全 quán → qr`）。

> 官方键帽上 `R` 常只印 `uan`、`Y` 常只印 `un`，因为 `üan` 总是写作 `uan`、`ün` 总是写作 `un`；本程序在键盘上同时标出 `uan / üan`、`un / ün`，方便把拼音和目标键对应起来。

**记忆口诀（官方版）**：

> 秋闱软月云梳翅，松拥黛粉更航安。
> 快莺两望奏夏蛙，撇草追鱼滨鸟眠。

完整键位图页还可以按字母 / 点击键帽查看每个键承载的声母、韵母、例字和指法：

![键位图](docs/screenshots/06-keymap.png)

---

## 数据与隐私

- 不联网、不上传、不统计；没有账号和后端。独立 EXE 也阻止所有 http/https/ws 请求。
- 记录保存在本机 `localStorage`（键名：`hejian.settings.v1` 设置、`hejian.prefs.v1` 上次配置、`hejian.history.v1` 训练记录最多 300 条、`hejian.articles.v1` 导入文章（含章节）、`hejian.progress.v1` 文章/章节进度、`hejian.memory.v1` 记忆卡存档 v2）。
- 三种打开方式的数据目录**互相独立**：
  - 浏览器 / 单文件 HTML：当前浏览器的站点存储（`file://` 与 `http://127.0.0.1:53120` 也互相独立）。
  - Edge 应用窗口：`%LOCALAPPDATA%\HejianXiaohe\EdgeApp\profile`（稳定的应用文件在 `%LOCALAPPDATA%\HejianXiaohe\EdgeApp\app.html`）。
  - 独立 EXE：`%APPDATA%\HejianXiaohe`。
- 清除浏览器站点数据 / 更换浏览器 / 更换打开方式会看不到旧记录；Edge 应用窗口与 EXE 使用各自的固定目录，正常关闭会保存。
- 设置 → 数据：可清空训练记录、清空导入文章、清空记忆卡存档、恢复默认设置；清空操作均需确认。清空训练记录不会删除记忆卡存档，清空记忆卡存档也不会删除训练历史。
- 如需备份，目前没有内置导出；可以保留导入用的原始 TXT，或备份对应数据目录。后续可加“导出 / 导入数据”。
- Edge 应用窗口通过 `启动练习-应用窗口.vbs` 启动（仓库不含 `.lnk`）；如果移动项目，直接运行 VBS 即可。Edge 应用窗口依赖系统 Edge；独立 EXE 自带 Chromium，但未签名，在仍开启 SAC 的电脑上会被拦截；在已关闭 SAC 的 Windows 11 上已验证可用。

---

## 常见问题

**Q：按了键没反应？**
A：确认当前没有弹窗 / 输入框；练习中直接按字母即可，不需要点输入框。若使用中文输入法且浏览器拦截了按键，也可以点击屏幕键盘；本程序会优先用物理键码 `event.code` 识别字母。第一次按键会启动计时。`Esc` 暂停，`Enter` 在练习台开始。

**Q：为什么第一次按键才开始计时？**
A：避免点完“开始”后手还没放上键盘就被计时。倒计时 / 用时 / 题量都从第一次有效输入开始计算。暂停后时间停止，继续时接着走。记忆卡第一张卡的 3 秒预览不计时；单卡用时从第一次作答输入起算。

**Q：为什么“正确率”不是按键正确率？**
A：这里按“题目 / 汉字是否一次敲对”计算；一个汉字有两键，任意一键第一次按错，这个字就不算“一次敲对”。这样更接近打字软件里“打对多少字”的口径。击键数和击键/秒单独列出，包含纠错时多按的键。

**Q：`鱼` 为什么打 `yu`，不是 `yv`？**
A：官方小鹤音形 10.9c 与 xhup 中，`j/q/x/y` 后的 `ü` 按拼音写作 `u`，所以规范编码是 `yu / ju / qu / xu`；`v` 只用于 `n/l` 后的 `ü`（`nv / lv`）以及 V 键上的 `ü` 韵母。部分输入法兼容 `yv/jv/qv/xv`，但本程序按官方规范显示和判定。详见 [docs/xiaohe-spec.md](docs/xiaohe-spec.md)。

**Q：`爱` 是 `ai` 还是 `ad`？`安` 是 `an` 还是 `aj`？**
A：按官方零声母规则，双字母零声母保持原拼两键：`爱 → ai`、`安 → an`、`昂 → ah`。Rime 等方案会额外派生 `ad/aj` 等兼容别名，本程序不把它们当作规范答案。

**Q：文章里的多音字读音不对怎么办？**
A：引擎会结合上下文判断多音字（音乐 / 快乐、银行 / 行走、长大 / 长度、重要 / 重复、朝阳 / 朝代、觉得 / 睡觉、还是 / 归还、数学 / 数一数、传记 / 传说、干净 / 干活、薄雾、弯曲、调节、散步、都 / 地 / 得 / 着 / 了 / 和 等）。屏幕上会显示当前字被采用的拼音和对应编码，练习时以屏幕显示为准。极少数上下文仍可能误判；可以换用更明确的词句，或告诉我们具体句子。

**Q：文章里的标点、英文、数字要打吗？**
A：不用。它们会自动跳过，只练汉字。这样可以把注意力放在双拼编码上，也避免中英文标点切换打断节奏。

**Q：文章进度在哪里？**
A：每篇导入文章 / 内置文章单独记录进度。中途「结束」或关闭页面后，文章库会显示“继续练习”，从上次完成的汉字继续；详情里也可「从头开始」。练完会标记“已练完”。章节小说按章分别记录进度：详情页列出每章进度，主按钮指向当前进行中的章，读完一章可直接“下一章”；「从第一章开始 / 再读一次」会清空本书所有章节进度。

**Q：章节识别支持哪些标题？TXT 要怎么排版？**
A：独占一行的 `第X章` / `第X回` / `第X节`、`序章` / `楔子` / `引子` / `尾声` / `番外`、`Chapter N` 会被识别；整本只有 `第X卷` 时按卷分。标题行不参与跟打，正文从下一行开始；第一章之前的书名页/序言会成为「开篇」。TXT 里请让章节标题单独占一行（如 `第一章 出发`），普通段落保留换行。非标准标题（如 `1. 初遇`、`Episode 3`）不会被识别，此时按整篇导入。详见 [docs/chapter-reading.md](docs/chapter-reading.md)。

**Q：可以导入整本小说吗？**
A：可以。v1.3.1 起不设字数和文件大小上限，1.3M 字 / 123 章的整本小说已实测；导入时只识别章节，点开某章才解析该章，所以不会对整本做拼音分析。导入即自动存档，章节进度每敲一个字自动保存；刷新/重开后正文、章节列表和上次读到的位置都在。实际容量取决于浏览器 `localStorage`（本机单篇 130 万字可存；最多 30 篇导入文章）。旧版导入且尚未开始练的文章会自动补章节识别；已开始练的旧文章保持整篇，想按章读请重新导入。

**Q：为什么弱键提醒有时是空的？**
A：每个键至少累计 3 次被考到，且出现过错误，才会进入弱键推荐，避免因为只蒙错一次就推荐。多练几组后，弱键会逐渐浮现。记忆卡的输入/按键也会计入这个统计。

**Q：记忆卡卡面上是什么？怎么答？**
A：卡面是 **键位 ↔ 该键的全部韵母**：26 张键位卡覆盖 34 个韵母，例如 `K ↔ ing / uai`、`R ↔ uan / üan`、`N ↔ iao`，没有声母，也不会出现 `T+ing` 这种组合。**新卡**先看 3 秒；**复习卡**不预看、直接作答。随机藏一半：**藏韵母**时出现输入框——单韵母直接打，双韵母必须两个都打对（如 `inguai`、`uaiing`、`ing/uai` 均可，顺序不限，大小写不限，`ü` 可用 `v`/`u`）；**藏键位**时按对应的键。答错立即记入错题本并换下一张（不原地重来）；之后按权重随机再出，最近 3 张不重复。

**Q：记忆卡为什么有些卡用时是 0.0 秒？**
A：单卡用时从第一次输入算起，到本次作答结束；复习卡不预看，所以直接作答。藏键位直接按键时，第一次输入就是答案，时间会接近 0；想得到有比较意义的用时，请在藏韵母时用输入框把韵母打出来。答错卡片的计时到判错为止，不再包含重新展示 3 秒的时间（错题会之后作为复习卡再出）。

**Q：记忆卡答错了会怎样？错题本和权重怎么算？**
A：答错会立即给对应键位卡记 1 次错题并保存，展示正确答案约 1 秒后换下一张——**不原地重来**；这张卡也算一次作答（不算首答正确），之后按复习卡直接作答。每张卡权重 = `1 + 错题次数`，记忆卡练习与句子跟打中的错误都会累加；复习池按权重加权随机，错得越多越容易被抽到，但不是必出。最近 3 张出现过的键位不会重复；错题卡要等至少隔 3 张后才可能回来。

**Q：记忆卡里句子什么时候出现？要打什么？**
A：每完成 6 张卡检查一次。句子库现在有 **53 句**（6–24 字，覆盖全部 34 韵母），出句会避开最近 4 句并优先用没怎么用过的；目标句优先选“只差 1–3 个韵母”的句子。只有句子里每个**韵母**都在前面练过时才弹出；句子只包含练过的韵母。句子用**双拼两键**逐字敲完整句（标点跳过），句子用时与首答正确率单独记录；句子中打错的字也会按韵母计入对应键位卡的错题本与权重。

**Q：旧版记忆卡记录去哪了？**
A：v1.2.0 把记忆卡从“声母+韵母音节卡”改成“键位 ↔ 韵母卡”，v1.1.x 的旧记忆卡存档与旧记忆卡历史不兼容，启动时会丢弃并清理（其他模式历史保留）。v1.4.0 把旧 v2 的 `ing`、`uai` 等韵母卡自动合并到对应键位卡，并用原 `errors` 初始化错题本，句子记录保留；存档版本仍是 v2。

**Q：记忆卡里按空格会怎样？**
A：记忆卡练习中按空格 = 主动结束本组并结算；暂停中按空格也结束；在输入框里按空格同样结束本组。双韵母键请把那两个韵母连写或用 `/` `,` 分隔（例如 `inguai` / `ing/uai`），不要把空格当分隔符。句子阶段按空格同样结束整组，未完成的句子会在结算中标记为「未完成」，不计入句子存档。其他模式空格仍只阻止滚动，暂停用 `Esc`。

**Q：记忆卡存档在哪里？清空记录会删掉吗？**
A：在 `hejian.memory.v1`。设置 → 数据里有单独的「清空记忆卡存档」（会一并清空卡片、错题本与权重、句子记录）；清空训练记录不会删它，清空它也不会删训练历史。训练报告会同时展示历史与存档。

**Q：独立 EXE 双击没反应 / 提示被 Application Control 阻止？**
A：目标 Windows 开启了 Smart App Control（或类似应用控制策略），它会拦截未签名且无信誉的 EXE。在已关闭 Smart App Control 的 Windows 11 上 EXE 已验证可用；如果换到仍开启 SAC 的电脑，可先用 `启动练习-应用窗口.vbs`（Edge 应用窗口，已签名 Edge），或关闭 Smart App Control / 换机 / 使用受信任代码签名证书后再运行 EXE。详见 [docs/desktop-build.md](docs/desktop-build.md)。如果是在自动化终端里启动失败，请先清除继承的 `ELECTRON_RUN_AS_NODE=1` 环境变量；资源管理器双击不受影响。

**Q：Edge 应用窗口和 EXE / 网页的记录能互通吗？**
A：不能。三种形态使用三个数据目录；切换形态后历史、导入文章和进度各自独立。想换形态时，重新导入原始 TXT 即可；当前没有内置数据迁移。请在一种形态里长期练习。

**Q：数据能同步到别的电脑吗？**
A：不能。当前是纯本地设计。可以把 `xiaohe-trainer.html`、Edge 启动文件或 EXE 和原始 TXT 拷走，但记录不会跟着走（Edge 应用窗口的数据在 `%LOCALAPPDATA%\HejianXiaohe`，EXE 在 `%APPDATA%\HejianXiaohe`，可手动备份对应目录）。

**Q：支持哪些浏览器？**
A：在 Microsoft Edge（Chromium）上完整测试；Chrome 及其他 Chromium 内核浏览器应同样可用。Safari、Firefox 未做完整验证。移动端布局可用，主要以桌面物理键盘练习为目标。

---

## 项目结构

```text
hejian-xiaohe-shuangpin/
├─ 启动练习-应用窗口.vbs                 Edge 应用窗口启动脚本（SAC 兼容）
├─ xiaohe-trainer.html                  单文件离线 HTML（预构建，GitHub 也可直接下载）
├─ 启动练习.bat                          用默认浏览器打开单文件 HTML
├─ index.html                          源码版入口
├─ LICENSE                             MIT（代码 / 原创内容；第三方说明见 THIRD_PARTY_NOTICES.md）
├─ THIRD_PARTY_NOTICES.md              第三方组件与数据许可说明
├─ CONTRIBUTING.md                     贡献指南
├─ .github/workflows/tests.yml         CI（单元测试 + 浏览器 E2E）
├─ licenses/                          pinyin-pro / hanziDB 许可文本
├─ desktop/
│  ├─ main.js                          Electron 主进程（窗口 / 安全策略 / 自检）
│  ├─ prepare.mjs                      复制单文件为 app/index.html
│  ├─ package.json                     electron-builder 配置
│  ├─ build/icon.ico                   应用图标（256 / 128 / 64 / 48 / 32 / 24 / 16）
│  └─ README.md                        桌面构建与自检说明
│  （说明：desktop/app/ 与 dist/ 为本地构建产物，不提交；EXE 通过 Releases 分发）
├─ assets/
│  ├─ css/style.css             全部界面样式（宣纸 / 墨夜）
│  └─ js/
│     ├─ scheme.js              键位、指法、例字、分组、图标与工具
│     ├─ chapters.js            TXT 章节识别（第X章/回/节、卷、序章、Chapter N、偏移）
│     ├─ store.js               本地存储、历史、弱键与报告聚合
│     ├─ pinyin-engine.js       离线拼音 → 小鹤双拼引擎（含 pinyin-pro）
│     ├─ content.js             内置文章、400 常用字、例字、口诀
│     ├─ memory.js              记忆卡 34 韵母↔键位卡组 / 句子 / 复习调度 / 存档 / 输入匹配
│     ├─ ui.js                  全部页面与弹窗渲染
│     └─ app.js                 状态、训练引擎、记忆卡状态机、计时、输入、导入与交互
├─ docs/
│  ├─ xiaohe-spec.md            小鹤双拼键位规范、y/w、ü、零声母、来源与向量说明
│  ├─ pinyin-engine.md          拼音引擎 API、数据来源、测试与重建说明
│  ├─ content-notes.md          内容来源、版权、读音校验与取舍
│  ├─ memory-card.md            记忆卡玩法、计时/准确率口径、复习与句子规则、存档结构
│  ├─ chapter-reading.md        章节识别规则、章节偏移、逐章进度、整章阅读窗与限制
│  ├─ qa-report.md              功能 / 数据 / 视觉 QA 记录
│  ├─ release-notes-v1.4.0.md   当前版本更新说明（也用于 GitHub Release）
│  ├─ release-notes-v1.3.1.md   上一版本更新说明
│  ├─ desktop-build.md          EXE / Edge 应用窗口构建与 Smart App Control 说明
│  └─ screenshots/              实际运行截图（01–19，含记忆卡 10–15 & 19、章节 16–18）
├─ samples/                     可直接导入的示例 TXT（含章节小说样例《小船》）
├─ tests/
│  ├─ pinyin-engine.test.mjs    引擎测试（30 项）
│  ├─ content-check.mjs         内容校验 + 引擎交叉校验（212 项）
│  ├─ vector-check.mjs          引擎 / 向量 / 键位 / 例字交叉校验（2542 项）
│  ├─ memory.test.mjs           记忆卡 26 键位卡 / 双韵母输入 / 错题权重 / 53 句 / 最近 3 张 / 迁移测试（17 项）
│  ├─ chapters.test.mjs         章节识别 / 偏移 / 开篇 / 卷回退 / 误判防护测试（10 项）
│  ├─ fixtures/import-chapters.txt  章节测试小说样例（5 章）
│  ├─ xiaohe-vectors.json       477 音节 + 12 零声母 + 133 易错向量
│  ├─ fixtures/                 UTF-8 / GBK / UTF-16 / 长文测试素材
│  └─ e2e/                      浏览器端到端测试与截图脚本（38 项 + capture / capture-memory / capture-chapters）
├─ tools/
│  ├─ build-single.mjs          生成单文件离线版
│  ├─ make-icon.py              生成桌面图标（2000→ICO / PNG）
│  ├─ pinyin-build/             拼音引擎源码、构建脚本与依赖
│  ├─ content-build/            内容生成 / 校验源
│  └─ mapping-check/            键位研究与向量校验工具（第三方研究快照不随仓库提交）
├─ CONTRIBUTING.md              贡献指南
├─ THIRD_PARTY_NOTICES.md       第三方组件 / 数据许可说明
└─ README.md
```

---

## 开发与测试

运行环境（本项目开发时）：Node v24.21、pnpm 11、Microsoft Edge（Chromium）、pnpm 安装的 `playwright-core`（仅测试用）、`pinyin-pro 3.29.5`（引擎打包 / 内容校验用）、Electron 45.8.3 / electron-builder 26.18.0（桌面打包用）。

### 运行测试

```powershell
# 1. 映射引擎测试（30 项）
node tests/pinyin-engine.test.mjs

# 2. 内容校验 + 引擎交叉校验（212 项）
node tests/content-check.mjs

# 3. 引擎 / 权威向量 / scheme.js / 内容例字交叉校验（2542 项）
node tests/vector-check.mjs

# 4. 记忆卡逻辑测试（17 项）与章节识别测试（10 项）
node tests/memory.test.mjs
node tests/chapters.test.mjs
```

开发时实际结果：

- `pinyin-engine.test.mjs`：**30 passed, 0 failed**
- `content-check.mjs`：**212 passed, 0 failed, 0 warnings**
- `vector-check.mjs`：**2542 passed, 0 failed**
- `memory.test.mjs`：**17 passed, 0 failed**
- `chapters.test.mjs`：**10 passed, 0 failed**
- GitHub Actions CI（`.github/workflows/tests.yml`）：main 与 `v1.4.0` tag 均 **success**（unit tests 含 memory 17 项 + Edge E2E 38 项）。
- 浏览器 QA（`tests/e2e/run.cjs`）：**38 passed, 0 failed**，0 控制台错误；覆盖韵母 / 声母 / 单字 / 文章 / 章节小说 / **1.3M 字整本小说（无字数上限、按章懒解析、自动存档、刷新恢复）** / 记忆卡、计时与暂停、错误重按 / 自动跳过、导入 UTF-8 / GBK / UTF-16、60,000 字符长文、章节识别/整章阅读/逐章进度/下一章、拖拽导入、删除与清空、弱键专练、报告、深色主题、屏幕键盘、移动端布局、`file://` 持久化与单文件离线版；详见 [docs/qa-report.md](docs/qa-report.md) 与 [docs/chapter-reading.md](docs/chapter-reading.md)。
- 桌面封装：Electron 独立 EXE（未签名，v1.4.0，**110,930,325 bytes**，SHA-256 `221A8D5AE524EFC2944EB282AAB7A608EDAF98C17F0452730D8438EC543ED882`）构建成功；本机关闭 Smart App Control 后实际运行通过，`--smoke-test` 与远程调试覆盖 **记忆卡 v1.4（K 双韵母、B 错题本、空格结算、重开报告保留错题本/权重）**，并保留 v1.3.1 的 **130 万字 / 123 章整本小说导入（约 0.7 秒）、自动存档、整章阅读、逐字进度、关闭重开恢复**；窗口标题、图标与布局正常。Edge 应用窗口（SAC 兼容备用）稳定副本已刷新为 940,238 bytes 并实拍 v1.4.0 记忆卡设置页；132 万字 / 125 章导入与刷新恢复、章节导入/整章阅读验证保留。详见 [docs/desktop-build.md](docs/desktop-build.md) 与 [docs/qa-report.md](docs/qa-report.md)。

> 新环境首次运行（Node 24 + pnpm）：
>
> ```powershell
> pnpm install --dir tools/content-build   # content-check 需要 pinyin-pro
> pnpm install --dir tests/e2e             # 浏览器 E2E 需要 playwright-core
> pnpm install --dir desktop              # 仅重新打包 EXE 时需要
> # 只有重建拼音引擎时才需要：
> pnpm install --dir tools/pinyin-build
> ```
>
> 仓库不提交 `node_modules/`、`tools/mapping-check/research/` 与 `.pylib/`；只跑 `tests/` 下的单元测试（除 content-check 外）通常不需要安装依赖。CI 会安装 `tools/content-build` 与 `tests/e2e` 的依赖后跑全部测试。

浏览器端到端测试（`playwright-core` + 本机 Edge，不下载额外浏览器）：

```powershell
cd tests/e2e
pnpm install
node run.cjs
```

### 桌面 EXE 重新打包

```powershell
# 1. 根目录：生成最新单文件
node tools/build-single.mjs

# 2. desktop 目录：安装并打包（首次会下载 Electron / NSIS；国内可设 npmmirror）
cd desktop
pnpm install
pnpm run build
```

- 输出 `desktop/release/Hejian-Xiaohe-Shuangpin-1.4.0-portable.exe`，再复制到根目录并改中文名即可。
- 如果 `pnpm` 未加入 PATH，electron-builder 调用 `pnpm list` 可能失败；可把 pnpm 所在目录加入 PATH，或使用临时包装器，并传 `--config.electronDist` 指向 `node_modules/electron/dist`。完整命令、镜像环境变量与自检方式见 [docs/desktop-build.md](docs/desktop-build.md) 与 [desktop/README.md](desktop/README.md)。
- 重新打包不会改变 EXE 未签名的属性；在开启 Smart App Control 的其他电脑上仍会被拦截。

### 修改后重新打包单文件

```powershell
node tools/build-single.mjs
```

输出 `xiaohe-trainer.html` 与 `dist/xiaohe-trainer.html`。记忆卡截图：`cd tests/e2e && node capture-memory.cjs`（真实等待 3 秒预览，约 1 分钟，输出 `docs/screenshots/10`–`15` 与 `19`）。章节截图：`node capture-chapters.cjs`（输出 `docs/screenshots/16`–`17`）。

### 构建拼音引擎

```powershell
node tools/pinyin-build/build.mjs
```

源码在 `tools/pinyin-build/src/`；引擎的输出、API、来源与测试见 [docs/pinyin-engine.md](docs/pinyin-engine.md)。

---

## 数据与算法说明

- **映射来源**：小鹤官方看云文档、小鹤音形 10.9c 单字码表、xhup 反查库（52,054 条）、Rime `double_pinyin_flypy` 方案与 `rime-ice` 词库，以及多种独立输入法实现。完整证据链、矛盾记录与 477 条音节向量见 [docs/xiaohe-spec.md](docs/xiaohe-spec.md) 与 `tests/xiaohe-vectors.json`。
- **拼音与多音字**：`pinyin-pro` 提供上下文分词与读音；引擎在 `tools/pinyin-build/src/corrections.js` 中补充了小鹤练习常见词与结构助词 `地`（de）等修正，并处理 `得 / 着 / 了 / 和` 等边界；文章逐字校验见 [docs/content-notes.md](docs/content-notes.md) 与 `content-check.mjs`。
- **文章编码**：`analyze(text)` 为每个汉字给出原字符串 `charIndex`、带调拼音、声母 / 韵母、双拼编码与是否零声母；文章练习按 `units` 顺序推进，`progress` 存的是已完成汉字数，不是原始字符下标。
- **单字题库**：取 hanziDB（MIT）中 Jun Da 现代汉语字频前 400 字，全部为常用简体字；单字显示引擎默认读音。
- **正确率 / 速度 / 弱键**：均为本地按历史记录即时汇总；报告基于全部历史；弱键推荐的最少尝试次数为 3。
- **记忆卡**：26 张键位卡覆盖 34 个韵母（双韵母键 K/L/O/V/Y/S/X/R 必须两个都打对）；53 句库（6–24 字、覆盖 34 韵母、无零声母），出句避开最近 4 句并优先最少使用；新卡 3 秒预览、复习卡直接作答；答错立即进错题本、不原地重来，权重 = 1 + 错题次数（卡片练习 + 句子错误），加权随机复习；最近 3 张不重复；目标句只在句中所有韵母都练过时出现；每 6 张一次句子检查点；存档版本 v2（旧 v1 记忆数据不兼容，首次启动清理）。详细口径与规则见 [docs/memory-card.md](docs/memory-card.md)。

---

## 内容与许可

- 代码、原创文章《两键之间的节奏》《晨雾里的白鹤》由本项目创作；代码以 MIT 许可提供（见 `LICENSE`）。
- 内置《社戏（节选）》鲁迅（1922 年发表，作者 1936 年逝世；中国、美国均已进入公有领域）；《醉翁亭记（节选）》欧阳修（北宋，公有领域）。来源与版权核对见 [docs/content-notes.md](docs/content-notes.md)。
- 常用字表参考 hanziDB（MIT，Rudd Fawcett）与 Jun Da 字频；核对依据含《通用规范汉字表》《现代汉语常用字表》。
- 记忆卡句子库 53 句（少量为民间绕口令/常见短句，如“妈妈骑马，马慢，妈妈骂马。”；其余为原创）仅用于发音与键位练习，不来自受版权保护的现代文本；句子库与卡组在 `assets/js/memory.js` 中可查看。
- 拼音引擎打包 [pinyin-pro](https://github.com/zh-lx/pinyin-pro)（MIT），许可文本随引擎打包在文件头。
- 桌面独立 EXE 使用 [Electron](https://www.electronjs.org/) 45.8.3（MIT）与 Chromium（BSD 等开源许可）；运行时许可文件（`LICENSE.electron.txt`、`LICENSES.chromium.html`）随 EXE 打包。Edge 应用窗口直接使用系统 Microsoft Edge，不附带浏览器二进制。
- 小鹤双拼 / 小鹤音形是小鹤作者何海峰（散步的鹤）的方案；本项目是非官方的个人练习工具，键位与口诀用于学习交流，官方产品与商标归其权利人所有。

---

## 版本记录

### v1.4.0（2026-12-31，记忆卡：复习直答、双韵母全对、错题本权重、53 句轮换）

- **更多、更有变化的句子**：`SENTENCE_BANK` 从 10 句扩到 **53 句**（6–24 字），覆盖全部 34 韵母、全部非零声母、去掉重复；每句仍只用已练韵母。出句**避开最近 4 句**，优先**使用次数最少**的句子；目标句优先选“只差 1–3 个韵母”的句子，减少来回重复。
- **复习卡不再 3 秒预看**：新卡（存档里没有的键位卡）仍先看 3 秒；**复习卡直接作答**，顶部标「复习 · 直接作答 / 复习不预看」，不再有 3 秒倒计时。答错过的卡也算已练，之后按复习直接作答。
- **双韵母键两个都打对**：卡片从 34 张韵母卡合并为 **26 张键位卡**（覆盖 34 韵母；R/Y/O/S/K/L/X/V 共 8 个双韵母键）。藏韵母时 `K` 要输入 `ing` + `uai`（`inguai` / `uaiing` / `ing/uai` 均可，顺序不限；只打一个不算对）；藏键位时看到 `ing / uai` 按 `K`。
- **错题本 + 权重**：答错立即记入错题本（卡片练习 + 句子跟打；每次 +1）并保存；**不原地重来**——展示正确答案约 1 秒后换下一张。权重 = `1 + 错题次数`，复习池按权重加权随机，错得越多权重越高、越容易被抽到（不是保底必出）。
- **最近 3 张不重复**：最近 3 张出现过的键位不再抽到（跨新卡/复习/错题池）；答错的卡不会立刻回来；极小候选池才回退。
- **报告/结算**：结算逐卡显示「错 n 次 · 已入错题本」与「错题本 +N」；报告新增「错题本 / 总权重」与「错题 / 权重」列；练习台显示「错题本 N 张 · N 次」；清空记忆卡存档会连错题本/权重一起清空。
- **旧数据**：仍清理 v1.1.x 音节卡；旧 v1.2/v1.3 的 v2 韵母卡（`ing`、`uai` 等）自动合并为键位卡，并用原 `errors` 初始化错题本；句子记录保留；存档版本仍为 2。
- **验证**：`memory.test.mjs` **17 项**（26 卡/34 韵母、53 句覆盖、双韵母、加权随机、最近 3 张、错题本、v2 合并迁移、6 张成句模拟）；E2E **38 项**（记忆卡 9 项：预览/双韵母、复习直答、错题本不重复、双韵母输错、53 句轮换与句子错题权重、迁移/报告/清空、响应式、自动结算）；EXE v1.4.0 实测 K 双韵母/B 错题本/结算/重开报告；Edge 1.4.0 稳定副本与设置页实拍。
- **产物**：单文件 `xiaohe-trainer.html` 940,238 bytes（SHA-256 `35EBF884729038E195CE506E1ADFADF3136AA0AB7399FBA6A79FF4DCD8282F3F`）；独立 EXE **1.4.0**（110,930,325 bytes，SHA-256 `221A8D5AE524EFC2944EB282AAB7A608EDAF98C17F0452730D8438EC543ED882`）；截图 08–15、19 已按 v1.4.0 重拍（10–15 记忆卡、19 错题本反馈），16–18 章节沿用 1.3.1 实际运行截图。

### v1.3.1（2026-12-31，取消字数上限 + 自动存档；v1.4 沿用）

- **取消单篇/字数/文件大小限制**：移除 200,000 字符、合计 600,000 字符与 8MB 文件上限；导入 1,317,543 字的整本小说不再被拒绝（保留最多 30 篇导入文章）。实际容量取决于浏览器 `localStorage`。
- **整本小说按章懒解析**：导入/选书时不做整篇拼音分析，只识别章节；点开某章才解析该章正文。1.3M 字 / 123 章导入+存档实测约 0.2–0.7 秒；不再因整篇分析卡住。
- **自动存档**：导入即自动写入正文与章节；每完成一个字立即写章节进度；刷新/关闭重开恢复正文、章节列表与上次读到的字/章。1.3M 字实测刷新后 123 章与第 2 个字位置保留。导入按钮改为“导入并自动存档”，阅读窗显示“按章自动存档”。
- **章节进度按估算/实际统一**：未打开的章用章节汉字数估算，打开后更新为该章实际跟打单位数；文章级进度与章节列表一致。
- **验证**：E2E 增至 **38 项**（新增“1.3M 字整本小说：无字数上限、按章懒解析、自动存档与重载恢复”）；EXE 实测 130 万字 / 123 章、Edge 应用窗口实测 132 万字 / 125 章，均验证刷新/重开后正文、章节与进度保留；原有章节/记忆卡测试保持通过。
- **产物**：单文件 `xiaohe-trainer.html` 912,789 bytes（SHA-256 `71C8F2D6156BBC2E53EDA88D6F15B66B7C58665A0388C4BA0F6274164E33C1CD`）；独立 EXE **1.3.1**（110,919,835 bytes，SHA-256 `96861EE4820648CCD3570FE1B4916622CEAB51016898D041E8804184B4013AA4`）；截图 16–18 已按新界面重拍（18 为 1.3M 字 / 123 章 EXE 实测）。

### v1.3.0（2026-12-31，章节识别与整章阅读；v1.4 沿用）

- **TXT 章节识别**：导入/粘贴时自动识别 `第X章 / 第X回 / 第X节 / 第X卷（无章时）/ 序章 / 楔子 / 尾声 / 番外 / Chapter N`；标题独占一行、不含句末标点；章节标题不参与跟打；第一章前的书名页/序言成为「开篇」；纯标题空章节忽略。导入框显示“识别到 N 章”，导入后的文章详情显示章节列表（约字数、逐章进度、开始/继续/重读）。
- **一边看小说一边打**：章节模式一次练一章，阅读窗显示**整章正文**（内部滚动、自动定位当前字），当前段逐字高亮、后续段落正常可读；下方仍是当前字/拼音/两键槽位/键位提示。没有章节的文章保持原来的紧凑阅读窗。
- **逐章进度与继续**：`hejian.progress.v1` 增加 `chapters`/`chapterId`；每章独立 `index/totalUnits/completed`；文章级进度为已完成章节/总章数与已练字数/总字数。读完一章显示“这一章，练完了。”/“成章”，可“下一章 / 重练本章 / 章节列表”；全部读完显示“全书完成 / 成书”；中途结束“继续本章”。刷新、重开、下一章都保留逐章进度。
- **旧导入文章**：未开始练的旧文章升级后自动补章节；已练过的保持整篇，避免进度错位；内置文章仍整篇。
- **上限提高**：单篇 60,000 → **200,000 字符**，文件 4MB → **8MB**，导入合计 300,000 → **600,000 字符**（仍受 localStorage 限制）；导入框/页脚/校验/测试同步。
- **修复构建脚本**：`build-single.mjs` 用函数替换，避免脚本源码中的 `$'` 被 `String.replace` 当成替换模式（新增章节模块后暴露）。
- **验证**：`chapters.test.mjs` 10 项、`memory.test.mjs` 15 项；E2E 37 项（新增章节 2 项）；EXE 实测旧文章自动补 5 章、导入 5 章小说、整章阅读第 2 章两段、章节结算/下一章、逐章进度重启保留；Edge 应用窗口同样实测导入与整章阅读；`--smoke-test` 通过。
- **产物**：单文件 `xiaohe-trainer.html` 911,700 bytes（SHA-256 `3DB5EBF54185127FD6AF266A20B1D00A219E8104FEDBBB448FEE0B3A3D9040BD`）；独立 EXE **1.3.0**（110,917,435 bytes，SHA-256 `0A1B4FC5AF80605B4D4FEBD20E6328AD47A895B4006587CC127A0C1766DCBE3A`）。新增截图 `16-article-chapters.png`、`17-chapter-reader.png`、`18-exe-chapter-reader.png`。

### v1.2.0（2026-12-30，记忆卡键位↔韵母；规则已由 v1.4.0 调整）

- **记忆卡按用户反馈重做：卡面是“键位 ↔ 韵母”**（`K ↔ ing`、`N ↔ iao`），不再出现声母/音节卡，因此不会再出现 `T+ing` 这种无关系的组合。34 张卡对应 34 个韵母（同一键的多个韵母各一张，如 `K↔ing`、`K↔uai`）。
- **藏哪半答哪半**：3 秒后随机藏起键位或韵母。藏韵母时卡片下方出现**输入框**并自动聚焦，直接在框里打韵母（如留下 `K` 打 `ing`、留下 `N` 打 `iao`，不区分大小写，`ü` 可用 `v/u`）；藏键位时留下韵母，按对应的键（如留下 `ing` 按 `K`）。输入到正确字母即完成，打错立刻重现整张卡 3 秒，错误与重看时间算进本卡。
- **句子按已练韵母生成**：目标句只使用卡组里的韵母；当句中每个韵母都练过时弹出，只包含练过的韵母；不再是“音节全部练过”。句子仍按确认的规则用双拼两键逐字敲。
- **存档与旧数据**：记忆卡存档升为 v2（键位/韵母/首答/用时/按键或输入）；v1.1.x 的旧“音节卡”存档与旧记忆卡历史不兼容，v1.2.0 首次启动会丢弃旧记忆卡存档并清理旧记忆卡历史，其他模式历史保留。报告改为按韵母/键位展示。
- **验证**：逻辑测试 15 项、E2E 35 项；EXE 实测完成 7 张，明确覆盖 `K↔ing`（留 `K` 输入 `ing`）与 `N↔iao`（留 `N` 输入 `iao`）；旧 v1 数据清理、输入框自动聚焦、打错重现、存档与关闭重开持久化、Edge 应用窗口均通过。
- **产物**：单文件 `xiaohe-trainer.html` 874,781 bytes；独立 EXE **1.2.0**（110,906,136 bytes，SHA-256 `C588E8868F24D96CADB79C6AF768CE36BF03167E26F95FCD4096F442A10F8780`）。截图 08–15 已按新卡面重拍。

### v1.1.2（2026-12-30，记忆卡规则已由 v1.2.0 取代）

- **再次修正记忆卡规则（第二次用户实测反馈）**：v1.1.1 固定考韵母键后，留下声母时会要韵母键（如留下 `n` 却要 `i`）——用户指出“N 和 i 有什么关系”，仍是交叉对应。v1.1.2 改为：**只考卡片上留下的那一半**——留下 `n` 按 **N**、留下 `i` 按 **I**、留下 `e` 按 **E**、留下 `ing` 按 **K**。藏声母/藏韵母仍随机；界面、结算、逐键统计都按“留下的那一半”走，不再跨声母/韵母取键。
- 测试：逻辑测试 15 项、浏览器 E2E 35 项；新增 `n→N`、`i→I` 且 `n` 不映射到 `i` 的断言；EXE 实测在 `ni` 卡上（藏韵母、留下 `n`）目标键为 **N**（不再要 `I`），并覆盖 `ting`（留 `ing`→K）等。
- 重新打包：单文件 `xiaohe-trainer.html` 870,263 bytes；独立 EXE **1.1.2**（110,910,147 bytes，SHA-256 `CB4AF0C4B4AB6163D3C1A13FF0E9B9800F6F88FABEB03141D644D569BFACBCA9`）。

### v1.1.1（2026-12-30，记忆卡规则已由 v1.2.0 取代）

- **修正记忆卡规则（用户反馈）**：藏哪一半仍然随机（只留下声母或韵母），但**答案固定为韵母对应的键**——`e → E`、`ing → K`、`ao → C`；留声母时回忆韵母，留韵母时直接按它的键。不会再出现“看到 `e` 却要按 `L`”这种把声母键当答案的反向题，也不再把声母键算作韵母答案。
- 界面同步：预览/作答提示明确写“不管留下哪一半，都按韵母对应的键”；结算与存档的提问统一为「问韵母」；热力图/弱键只统计韵母键。（此规则仍有交叉问题，已由 v1.1.2 改为只考留下部分。）
- 测试：`memory.test.mjs` 增至 **15 项**（新增 `e→E`、`ing→K` 与随机藏半规则）；浏览器 E2E 保持 **35 项**通过（断言目标键必须是韵母键）；EXE 与 Edge 应用窗口均实测新规则并验证关闭重开后的存档持久化。
- 重新打包：单文件 `xiaohe-trainer.html` 868,818 bytes；独立 EXE **1.1.1**（110,912,648 bytes，SHA-256 `1E57B495BBDBBBCB6C43B5EC2E7E933E7724C64D0251B5B9E681BD97B10B4034`）。

### v1.1.0（2026-12-30，记忆卡规则已由 v1.2.0 取代）

- 新增「记忆卡」模式：32 张音节卡、3 秒双面预览、随机隐藏声母/韵母；按对应键或拼写隐藏拼音作答（大小写不敏感，`ü` 兼容写法）；答错重现同一张卡直至答对；每卡/每句用时与首答正确率、错误、次数记录；`Esc` 暂停（预览冻结）、`空格` 主动结束。（v1.1.2 已改为只考卡片上留下的那一半，见上一节。）
- 复习与句子：连续 2 张新卡后强制复习；35% 随机复习；跨会话读取存档；每 6 张一次句子检查点，目标句音节全部练过才弹出，句子只含已练音节；句子按双拼两键逐字作答，句子用时/正确率单独记录。
- 存档与报告：新增 `hejian.memory.v1`；训练报告新增记忆卡最佳速度、记忆卡存档卡片/句子记录、逐卡首答率/平均与上次用时；设置中可单独清空记忆卡存档，清空历史不会删存档；热力图/弱键统计纳入记忆卡。
- 测试：新增 `tests/memory.test.mjs`（14 项）与 9 项记忆卡 E2E；浏览器 E2E 基线更新为 35 项；新增记忆卡截图 10–15。
- 桌面封装：EXE 升级为 1.1.0（未签名，约 106 MiB）；本机关闭 Smart App Control 后通过 `--smoke-test`、真实窗口 CDP（含记忆卡练习/存档）与关闭重开持久化验证；详见 `docs/desktop-build.md`、`docs/memory-card.md` 与 `docs/qa-report.md`。

### v1.0.0（2026-12-30）

- 首个完整版本：韵母 / 声母 / 单字 / 文章四种模式；计时 / 定数；错误重按 / 自动跳过；键位与指法提示；键位图、零声母与 `y/w` / `ü` 规则；报告、热力图、弱键专练；TXT 导入（UTF-8 / GBK / UTF-16，拖拽 / 粘贴）；文章进度；深色主题；单文件离线版。
- 映射修正：`鱼/去/居/需` 等采用官方规范 `yu/qu/ju/xu`；`yv/jv/qv/xv` 作为兼容别名记录，不作为规范输出；配套独立向量与自动校验。
- 文章与内容：4 篇内置文章、400 常用字、34 韵母 / 23 声母 / 12 零声母例字；结构助词“地”按 de 处理；多音字上下文校验。
- 质量：引擎 / 内容 / 向量 / 浏览器端到端多条测试通过。
- 桌面封装：Electron 45.8.3 便携 EXE（未签名，约 106 MiB）与 Edge 应用窗口两种形态；本机关闭 Smart App Control 后，独立 EXE 通过 `--smoke-test`、远程调试练习/文章与关闭重开持久化验证；Edge 应用窗口同样通过 CDP 实测；打包、证据与操作说明见 [docs/desktop-build.md](docs/desktop-build.md) 与 `docs/screenshots/09-exe-window.png`。

---

## 参与贡献

欢迎 Issue、PR、测试反馈与文档修正。开始前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

- 问题反馈：请附 Windows 版本、打开方式（EXE / Edge 应用窗口 / 单文件 HTML）、复现步骤；如果是 TXT 章节识别问题，请附脱敏后的标题行样例。
- 功能建议：先开 Issue 说明使用场景，再动代码；项目刻意保持离线、无账号、无云同步。
- 提交 PR：附测试结果；改界面请附截图；不要把 `node_modules/`、构建产物、EXE 或真实用户数据提交进仓库。
- CI：`.github/workflows/tests.yml` 会在 Windows 上运行单元测试与 Edge E2E。

## 许可与第三方

- 项目代码与原创内容以 [MIT License](LICENSE) 发布。
- 第三方组件、内置文章与数据来源见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)（pinyin-pro、hanziDB / Jun Da 字频表、Rime 小鹤方案、Electron/Chromium 等）。
- 小鹤双拼 / 小鹤音形由何海峰（散步的鹤）设计；本项目是非官方、个人练习工具，与官方无关联，方案及官方产品权利归其权利人。
- 内置的鲁迅《社戏》《醉翁亭记》节选为公版作品；原创短文、句子库和示例素材随项目以 MIT 发布。

## English

**Hejian Xiaohe Shuangpin Trainer** is an offline, local-first typing trainer for Xiaohe Shuangpin (小鹤双拼), an input method scheme for Standard Chinese. It runs as a portable Electron app for Windows, an Edge app window, or a single self-contained HTML file.

Highlights:

- 34 final-key drills, 23 initial drills, 400-character full-code drills, built-in articles, timing, accuracy, combo, weak-key analytics and reports.
- A 3-second memory-card mode that drills **key ↔ final** pairs (e.g. `K ↔ ing`): one side is hidden at random; type the final in an input box or press the key. Wrong cards repeat; review cards and short sentences are mixed in; progress is archived locally.
- TXT import with automatic chapter detection (`第X章`, `第X回`, `第X节`, `Chapter N`, etc.), per-chapter progress and a full-chapter reading pane. Large novels are parsed **chapter-by-chapter on demand**; files over 1.3M characters have been tested. Everything is auto-saved locally: imported text, chapters, per-character chapter progress and the last reading position.
- No account, no network requests, no telemetry. Data lives in the browser's `localStorage` / the app's local profile; there is no cloud sync.
- Tests: 30 engine + 212 content + 2542 mapping-vector + 15 memory-card + 10 chapter unit checks and 38 browser E2E checks on Windows/Edge.

The UI is in Chinese. Windows is the primary target. The portable EXE is unsigned; Windows Smart App Control may block it, in which case use the Edge app window (`启动练习-应用窗口.vbs`) or the single HTML file.

License: MIT for the code and original content; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party components and data. This is an unofficial personal project; 小鹤双拼 is a scheme by 何海峰 (散步的鹤), and all rights to the scheme and its official products remain with its owner.
