# 桌面版：独立 EXE 与 Edge 应用窗口

- 日期：2026-12-31（Asia/Shanghai）
- 目标：把 `xiaohe-trainer.html` 包装成 Windows 桌面应用。
- 结论：**Electron 独立 EXE v1.4.1 已构建并在本机实际运行验证通过。** 本机 Smart App Control 最初拦截了未签名 EXE；使用者关闭该功能后，`--smoke-test`（packaged=true）、远程调试检查（练习 / 文章 / 记忆卡 / 历史 / 进度 / 记忆卡存档）与正常关闭重开持久化均通过。另提供 SAC 兼容的 Edge 应用窗口（`鹤键 · 小鹤双拼练习.lnk`）作为备用，也已通过同样维度的实测。两者数据目录相互独立。
- v1.4.1 重点：**记忆卡作答隐藏答案；双韵母自动锁定；答错先看 3 秒正确答案再重打同一张**。EXE 通过 CDP 实测 K 作答无答案泄露、`ing` 自动锁定、`uai` 完成；B 答错反馈 `remain=3000`、`completed=1`、错题本 +1，随后同一张 B 重打，答对后 `completed=2`、`firstTry=false/errors=1`；空格结算、重开报告保留错题本/权重；并保留 v1.4.0 的 26 卡/53 句/复习直答，以及 v1.3.1 的 130 万字/123 章小说、章节、自动存档与关闭重开恢复记录。
- v1.3.1 历史重点：**取消字数/文件大小上限、整本小说按章懒解析、自动存档**。EXE 通过 CDP 实测 130 万字 / 123 章小说导入（732 ms）、自动存档、第 3 章整章阅读（660 段 / 8,580 单位）、读 1 字后关闭重开，正文/123 章/进度/上次第 2 个字全部恢复；并保留 v1.3.0 的旧文章补章节、5 章示例导入/整章阅读/下一章与 v1.2.0 记忆卡（7 张）实测记录。
- 环境提示：部分自动化终端会向子进程注入 `ELECTRON_RUN_AS_NODE=1`，启动 EXE 前需清除它（否则 Electron 以 Node 模式启动、EXE 退出）；从资源管理器双击不受影响。注册表中没有该变量。

---

## 1. 最终产物

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `鹤键-小鹤双拼练习-1.4.1-独立版.exe`（Release 附件名 `Hejian-Xiaohe-Shuangpin-1.4.1-portable.exe`） | 110,923,161 bytes（约 106 MiB） | Electron 45.8.3 便携 EXE，x64；不依赖浏览器；**未签名**；v1.4.1；不提交进 Git，通过 GitHub Releases 分发 |
| `鹤键 · 小鹤双拼练习.lnk` | 本地生成（不提交） | Edge 应用窗口快捷方式（可选，自定义图标）；仓库只提供 `启动练习-应用窗口.vbs`，快捷方式含本机绝对路径，不随仓库分发 |
| `启动练习-应用窗口.vbs` | — | 用 Edge `--app` 打开独立应用窗口；SAC 兼容；会刷新本地应用副本 |
| `desktop/` | 源码 | Electron 壳、NSIS/打包配置、图标、构建脚本与自检模式 |
| `docs/screenshots/08-app-window.png` | — | Edge 应用窗口实际运行截图（v1.4.1 记忆卡设置页；1440×873） |
| `docs/screenshots/09-exe-window.png` | — | 独立 EXE 实际运行截图（v1.4.1 记忆卡结算：K 自动锁定、B 重打后错题本；1347×737 可视区） |
| `docs/screenshots/16-article-chapters.png` | — | 章节列表（单文件版实测；v1.3.1） |
| `docs/screenshots/17-chapter-reader.png` | — | 第 2 章整章阅读窗（单文件版实测；v1.3.1） |
| `docs/screenshots/18-exe-chapter-reader.png` | — | 独立 EXE 实测：130 万字 / 123 章小说第 3 章整章阅读（v1.3.1，1347×737） |

- 独立 EXE SHA-256：`AF75D454328A0478832857EAA52C82FE3BDDD3C6D78C3ACFD1A900959B06E914`
- 文件大小：`110,923,161 bytes`；发布时根目录/桌面副本与 Release 附件哈希一致。
- 文件元数据：ProductName `鹤键·小鹤双拼练习`；FileDescription `鹤键 · 小鹤双拼练习 — 离线桌面版`；CompanyName `Hejian`；FileVersion / ProductVersion `1.4.1`。
- 数字签名：**NotSigned**（`Get-AuthenticodeSignature`；Sigcheck 同样报告 Unsecured）。
- 图标：`desktop/build/icon.ico`（EXE 与任务栏图标；由 `tools/make-icon.py` 生成），已嵌入 EXE 并随 `extraResources` 进入运行时。

---

## 2. Smart App Control 与启动环境

### 2.1 开启 SAC 时的表现（历史记录 / 其他电脑）

工程刚构建时，本机 Smart App Control 处于强制执行状态：

```text
VerifiedAndReputablePolicyState = 1
SAC_PreviousState               = 2
SAC_EnforcementReason           = 1
```

运行独立 EXE（或 `release/win-unpacked` 中的 Electron 子进程）时，Code Integrity 日志 `Microsoft-Windows-CodeIntegrity/Operational` 记录：

- 事件 **3077 / 3033**：进程尝试加载未满足 Enterprise 签名要求的可执行文件；
- 事件 **3118**：`Smart App Control Block Details`；
- Policy ID：`{0283ac0f-fff1-49ae-ada1-8a933130cad6}`。

当时的实际表现：

- 便携 EXE 的 NSIS 启动器可以运行并解包，但解出的 `鹤键·小鹤双拼练习.exe` 被拦截；
- 直接运行 `win-unpacked` 中的 Electron 子进程，被 PowerShell / ShellExecute 拦截；
- 同机编译的 C# hello、IExpress 与多数 NSIS 测试 EXE 同样被拦截（系统性策略，不是本程序特有；未找到可依赖的通用绕过方式）；
- 本机没有可用的、受信任的 **代码签名证书**。用自签名证书签名后仍被拦截；正确做法是使用受信任 CA 的代码签名证书，或采用微软商店 / 受信任分发渠道。微软 Q&A 上也有本地开发程序自签名后仍被 Smart App Control 拦截的同类案例：[Smart App Control (SAC) blocks my locally developed and correctly signed C++ *.exe](https://learn.microsoft.com/en-us/answers/questions/6071318/smart-app-control-sac-blocks-my-locally-developed#1)。

### 2.2 关闭 SAC 后的实测（当前状态）

使用者已关闭 Smart App Control，当前注册表：

```text
VerifiedAndReputablePolicyState = 0
SAC_PreviousState               = 1
SAC_EnforcementReason           = 6
```

随后对本机 EXE 的实测全部通过：

- **`ELECTRON_RUN_AS_NODE` 陷阱**：部分自动化终端会注入 `ELECTRON_RUN_AS_NODE=1`，子进程继承后 Electron 会以 Node 模式启动，表现为 EXE 无窗口退出（包内 `require('electron')` 返回路径，`app` 为 undefined；便携 stub 退出码 9，或普通启动约 8 秒后退出 0）。清除该环境变量后恢复正常。该变量**不在**用户/系统注册表环境变量中，资源管理器双击不会继承；仅从自动化终端验证时需要清除。本项目也据此保留了诊断日志。
- **`--smoke-test`（v1.4.1）**：包内 `packaged=true`、Electron 45.8.3 / Chrome 156.0.8078.159，`app=1.4.1`、`engine=1.0.0`；4 个模式页签（含「记忆卡」）；韵母定数 1 题（accuracy 100，history=1、localStorage 写入 1 条）；文章 204 字；`ok=true`。
- **CDP 记忆卡 v1.4.1（隔离用户数据）**：K 作答只显示 `K`、无 `ing / uai`、`labels=0`/`finger=0`；`ing` 后 `lockedCount=1`、`completed=0`、锁定提示；`uai` 后完成；B 答错 `remain=3000`、`completed=1`、`records=1`、`wrongBook.b={count:1,cardCount:1}`；`isRetry=true` 回到同一张 B，答对后 `completed=2`、B `firstTry=false/errors=1`；空格结算 `completed=2`、`wrongBookKeys=["b"]`；重开报告保留错题本/权重；截图 `docs/screenshots/09-exe-window.png`。
- **正常窗口启动**：资源管理器双击式无参数启动（清除自动化环境变量后）打开窗口，标题「鹤键 · 小鹤双拼练习」；进程正常退出。
- **CDP 1.3M 字整本小说 + 自动存档（v1.3.1，隔离用户数据）**：130 万字 / 123 章 TXT 导入并自动存档（732 ms）；提示“识别到 123 章”、章节列表 123 行；`selectedAnalysis=false`（未做整篇解析）；点第 3 章仅解析该章（660 段 / 8,580 单位）进入整章阅读；读 1 字后关闭重开，正文 1,300,261 字符、123 章、进度与上次第 2 个字“风”全部恢复，继续阅读从第 2 个字开始；截图 `docs/screenshots/18-exe-chapter-reader.png`。
- **CDP 章节示例（v1.3.0，保留记录）**：旧文章自动补 5 章；5 章示例整章阅读、结算“这一章，练完了。”/“成章”、下一章；重开后逐章进度保留。
- **远程调试（v1.2.0 记忆卡，保留记录，隔离用户数据）**：先写入旧 v1 记忆存档/历史并清理；实际完成 7 张：`A↔a`、`G↔eng`、`A↔a`（藏键位）、`K↔ing`（藏韵母→输入框→`ing`）、`S↔ong`、`K↔ing`、`N↔iao`（留 `N`→`iao`）；重开后 5 个韵母（共 7 次完成）；截图 `docs/screenshots/09-exe-window.png`。
- **持久化（v1.4.1）**：关闭测试实例后以同一隔离数据重新启动；记忆卡 `wrongBook.b`、`K.done=1`、B 记录与报告错题/权重保留；1.3M 小说正文 1,300,261 字符、123 章、第 3 章进度与上次第 2 个字全部恢复（v1.3.1 记录）；旧文章章节与 v1.2.0 记忆卡存档（5 韵母/7 次完成）保留记录；未触碰使用者的真实数据目录。
- **v1.0.0 既有验证（保留记录）**：窗口 1347×737；真实点击“开始练习”、定数 1 题完成；文章解析 204 字、完成首字、中途结束；`history=2`、`progress={index:1,totalUnits:204}`；关闭重开后保留。v1.3.1 的 smoke 中仍覆盖韵母练习、文章与历史/进度落盘。
- **SAC 事件**：SAC 关闭后启动过程中无 3077 拦截记录。
- **截图**：`docs/screenshots/18-exe-chapter-reader.png`（1347×737，v1.3.1：130 万字 / 123 章第 3 章整章阅读，“按章自动存档”）；`09-exe-window.png`（v1.4.1 记忆卡结算，含错题本，1347×737 可视区）；待机页短屏需轻微滚动，练习中与文章跟打使用短屏布局；v1.4.1 EXE 结算弹窗在短屏内部可滚动。

> 说明：以上是“本机当前状态”的实测。EXE 仍未签名；在仍开启 SAC 的电脑上会被拦截，需要走第 2.3 节的方式。

### 2.3 如果目标电脑仍开启 SAC

1. 打开 **Windows 安全中心 → 应用和浏览器控制 → 智能应用控制**，查看是否能关闭；关闭会降低系统对未知程序的防护，部分 Windows 版本上重新开启可能需要重置或重装系统，请先确认风险与可用性。
2. 确认关闭后，再双击 `鹤键-小鹤双拼练习-1.4.1-独立版.exe`。
3. 也可以使用 `启动练习-应用窗口.vbs`（Edge 应用窗口，SAC 兼容备用），或换一台未启用 Smart App Control 的电脑。
4. 若要正式分发给其他人，需要为 Electron 子进程与便携启动器做**受信任代码签名**；仅打包不签名无法通过 SAC。

---

## 3. 备用形态：Edge 应用窗口

Edge 是微软签名的受信任程序，不触发 Smart App Control 拦截；在仍开启 SAC 的电脑上可作为后备。启动脚本：

- 将 `xiaohe-trainer.html` 复制到稳定位置：`%LOCALAPPDATA%\HejianXiaohe\EdgeApp\app.html`；
- 用独立配置目录启动 Edge 应用窗口：

```text
msedge.exe --app="file:///<用户目录>/AppData/Local/HejianXiaohe/EdgeApp/app.html"
  --user-data-dir="%LOCALAPPDATA%\HejianXiaohe\EdgeApp\profile"
  --start-maximized --no-first-run --no-default-browser-check
```

- 窗口无地址栏 / 工具栏，标题为「鹤键 · 小鹤双拼练习」，任务栏图标来自页面 favicon；自行创建快捷方式时可指定 `desktop/build/icon.ico`。
- 应用文件与数据在 `%LOCALAPPDATA%\HejianXiaohe\EdgeApp`；与 Electron EXE（`%APPDATA%\HejianXiaohe`）和浏览器 HTML 的存储互不相通。
- v1.4.1 启动脚本会把最新单文件刷新到稳定副本；已核对 `app.html` 与根目录 `xiaohe-trainer.html` 的 SHA-256 一致（`F2DD4AB3933FF8E9278CC42F04FEE4B65CEB63E1621B5E92642A7B77AAC432BD`，949,071 bytes）；v1.4.1 记忆卡设置页截图见 `08-app-window.png`。
- 需要系统已安装 Microsoft Edge（Windows 10/11 默认自带）。脚本会自动在常见路径与注册表 `App Paths` 中查找。
- 如移动项目文件夹，自建快捷方式的绝对路径会失效；直接双击 `启动练习-应用窗口.vbs` 即可，或重新创建快捷方式。稳定副本在 LocalAppData 中，数据不会因移动项目而丢失。

### 实测（通过 Edge 远程调试协议）

使用 `--remote-debugging-port` 连接真实应用窗口（窗口可视区 1440×873），实际执行：

- 页面标题「鹤键 · 小鹤双拼练习」；`h1`「把双拼，练成肌肉记忆。」；26 键；引擎 v1.0.0；4 个模式页签（含「记忆卡」）；v1.4.1 稳定副本与单文件一致。
- v1.4.1：Edge 稳定副本刷新为 949,071 bytes；记忆卡设置页（26 键位卡、53 句、隐藏答案/自动锁定/3 秒重打说明）实拍 `docs/screenshots/08-app-window.png`（1440×873）。
- v1.0.0 时已实测：韵母定数练习 1 题（`accuracy=100%`，`history=1`）；文章《两键之间的节奏》解析 204 字、完成首字“初”、进度 `progress=1`；结束文章 `history=2`；正常关闭重开后历史与进度保留；验证后清除测试记录。
- v1.3.1 更新：稳定副本已刷新为含章节懒解析与自动存档的版本；通过 CDP 在真实应用窗口中导入 **132 万字 / 125 章**小说（199 ms，提示“识别到 125 章”，正文自动写入存档），刷新后正文 1,321,407 字符、125 章、章节列表 125 行、`selectedAnalysis=false`；版本 `1.3.1`；验证后清空测试数据。
- v1.3.0（保留记录）：导入 5 章示例小说、第 2 章两段阅读、页面无纵向滚动、记忆卡设置页截图。
- v1.2.0（保留记录）：稳定副本刷新为记忆卡版本；完成 11 张记忆卡（`K↔ing` 藏韵母输入 `ing`），重开持久化 8 个韵母/1 会话/1 条历史。
- 截图见 `docs/screenshots/08-app-window.png`；页面在 1440×873 的待机态有轻微纵向滚动（小屏待机布局），练习中与文章跟打使用短屏布局。

> 注意：强制结束 Edge 进程可能来不及把最近写入的 `localStorage` 刷盘（Chromium 通用行为）。请正常关闭窗口；第一次测试用强制结束进程时，重开记录为空，改为正常关闭后验证通过。

![Edge 应用窗口截图](screenshots/08-app-window.png)

---

## 4. 独立 EXE 的构建、结构校验与运行验证

### 构建参数

- Electron `45.8.3`（Windows x64，Chromium 运行时）
- electron-builder `26.18.0`，目标 `portable`
- `asar` 打包；压缩级别 `maximum`；`npmRebuild: false`
- 应用入口 `desktop/main.js`；应用页面 `desktop/app/index.html`（由根目录 `xiaohe-trainer.html` 复制）
- 图标 `desktop/build/icon.ico`；`extraResources` 输出到运行时 `resources/icon.ico`
- 单实例锁未启用；无原生依赖

### 打包结果校验

- `desktop/release/win-unpacked/resources/app.asar`：961,368 bytes
  - `app/index.html`：949,071 bytes；SHA-256 `F2DD4AB3933FF8E9278CC42F04FEE4B65CEB63E1621B5E92642A7B77AAC432BD`，与根目录 `xiaohe-trainer.html` **逐字节一致**；
  - `main.js`：11,285 bytes，SHA-256 `FCAF72914F11D04CB3496674206A6BADA069FE4E03B5AFFE4943FB5EE3913080`；
  - `package.json`：已打入（version 1.4.1）。
- 运行时资源：`icon.ico`、`elevate.exe`、Electron 许可与 Chromium 许可文件齐全。
- 便携 EXE：110,923,161 bytes；图标资源提取为 32×32 渲染正常；版本信息 1.4.1。
- 便携启动器行为：解包到临时目录并启动 Electron 子进程；SAC 开启时子进程被拦截（事件日志见 2.1），SAC 关闭后成功运行（见 2.2）。
- Electron 壳静态检查：`node --check main.js`、`node --check prepare.mjs` 通过。
- 运行时验证：`--smoke-test` 报 `packaged=true`、Electron 45.8.3 / Chrome 156.0.8078.159；正常窗口启动成功；CDP 实测通过（细节见 2.2）。

### 主进程行为

`desktop/main.js`：

- 单窗口；默认尺寸按工作区自适应（1366×768 等小屏落在 1286×700，触发短屏布局）；最小 1024×700；
- 隐藏菜单栏；`F11` 全屏；
- `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，不注入 Node；
- 阻止 `http(s)/ws(s)` 请求、拒绝新窗口、限制页面跳转；只加载本地 `file://`；
- 数据目录固定为 `%APPDATA%\HejianXiaohe`（与 Edge 应用窗口、浏览器 HTML 独立）；
- 仅允许 `file://`；生产模式关闭 DevTools；无自动更新、无遥测。

### 自检模式与运行验证

`desktop/main.js` 内置 `--smoke-test`（或 `HEJIAN_SMOKE=1`）：隐藏窗口加载应用，真实完成 1 题韵母定数练习、解析文章《两键之间的节奏》、完成首字，检查 `鱼 → yu` / `女 → nv` 与历史/进度落盘，并输出页签（含记忆卡）、应用版本与 `packaged` 信息，然后写 JSON 并退出。

```powershell
# 清除自动化环境继承的 ELECTRON_RUN_AS_NODE（资源管理器双击不需要）
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:HEJIAN_SMOKE_OUTPUT = 'C:\temp\hejian-smoke.json'
$env:HEJIAN_SMOKE_SHOT   = 'C:\temp\hejian-smoke.png'
# 根目录 EXE（便携版，参数/环境变量会传给子进程）
.\鹤键-小鹤双拼练习-1.4.1-独立版.exe --smoke-test
# 或开发运行
desktop\node_modules\electron\dist\electron.exe desktop --smoke-test
```

本机实测结果（SAC 关闭后）：

- 根目录便携 EXE（v1.4.1）：`ok=true`；`shell={electron:"45.8.3",chrome:"156.0.8078.159",packaged:true}`；`app=1.4.1`、`tabs=['韵母键位','声母键位','单字全码','记忆卡']`；韵母定数完成 1 题（accuracy 100，历史写入 1 条）；文章 204 字；`ok=true`。
- 开发运行：`packaged=false`，同样的检查通过；截图见本次测试产物。
- 真实窗口（CDP，v1.4.1，隔离用户数据）：记忆卡 K 作答隐藏答案/自动锁定、B 答错 3 秒反馈后同卡重打、错题本、空格结算、重开报告保留；窗口可视区 1347×737；详见 2.2、`docs/screenshots/09-exe-window.png`。v1.3.1 的 130 万字 / 123 章整本小说导入+自动存档、第 3 章整章阅读、读 1 字后关闭重开恢复正文/章节/进度保留记录（`docs/screenshots/18-exe-chapter-reader.png`）。

---

## 5. 构建复现

首次构建需要联网下载 Electron 与打包工具。如果网络较慢可使用 npmmirror；如果 `pnpm` 未加入 PATH，electron-builder 调用 `pnpm list` 可能失败，可把 pnpm 所在目录加入 PATH，或使用临时包装器：

```powershell
# 0. 根目录生成最新单文件
node tools/build-single.mjs

# 1. 安装依赖
cd desktop
pnpm install

# 2. 下载 Electron 运行时（如安装脚本未自动完成）
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_CUSTOM_DIR = '45.8.3'
node node_modules\electron\install.js

# 3. 打包（如果 pnpm 已在 PATH，可直接 pnpm run build）
$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
node node_modules\electron-builder\out\cli\cli.js --win portable `
  --projectDir . `
  --config.electronDist="$PWD\node_modules\electron\dist"
```

输出：`release/Hejian-Xiaohe-Shuangpin-1.4.1-portable.exe`（本次已复制到根目录并改为中文文件名，桌面保留同一份副本）。

- 如果 `electron-builder` 报 “`pnpm list` ... produced no output / The term 'pnpm' is not recognized”，说明它需要的 `pnpm` 不在 PATH；在 PATH 前面放一个转发到 `pnpm.mjs` 的 `pnpm.cmd` 即可。一个正常安装了 pnpm 的系统可直接运行 `pnpm run build`。
- 无代码签名证书时构建日志会输出 `no code signing certificate configured, signing is skipped`，这是预期结果。
- 依赖与构建产物（`desktop/node_modules`、`desktop/release`）已在交付前清理；重新构建请按上述步骤。

---

## 6. 验证汇总

| 项目 | 结果 |
| --- | --- |
| Electron 打包（portable x64） | 构建成功；110,923,161 bytes（v1.4.1） |
| app.asar 内容与单文件一致性 | 通过（`app/index.html` 字节一致） |
| EXE 图标 / 元数据 / 版本 | 通过 |
| EXE 本机启动（SAC 开启时） | 被 Smart App Control 拦截（事件 3077/3033/3118）；环境策略，非应用功能错误 |
| EXE 本机启动（SAC 关闭后） | **通过**：正常窗口标题、无参数启动、CDP 真实操作 |
| Electron 自检模式 | **通过**：`packaged=true`、`ok=true` |
| 1.3M 字整本小说（EXE，CDP） | **通过**：130 万字 / 123 章导入+自动存档 732 ms → 第 3 章整章 660 段/8,580 单位 → 读 1 字 → 重开恢复正文/123 章/进度/第 2 个字 |
| 章节小说（EXE，CDP，v1.3.0 记录） | **通过**：旧文章补 5 章 → 导入 5 章 → 第 2 章整章 2 段/24 字 → 结算“这一章，练完了。”/“成章” → 下一章 → 重开逐章进度保留 |
| 记忆卡（EXE，CDP，v1.4.1） | **通过**：K 作答隐藏答案、`ing` 自动锁定、`uai` 完成；B 答错 `remain=3000`/`completed=1`/错题本 +1，随后同一张 B 重打，答对后 `completed=2`/`firstTry=false`；空格结算、重开报告保留错题本/权重；截图 `09-exe-window.png` |
| 记忆卡（EXE，CDP，v1.2.0 记录） | **通过**：7 张（`K↔ing`、`N↔iao` 留键位输入韵母；含藏键位按键与重试）→ 输入框聚焦/旧 v1 清理 → 空格结算 → 存档/历史；关闭重开后保留 |
| EXE 重启持久化 | **通过**（v1.4.1：记忆卡错题本/权重/卡片；v1.3.1：130 万字正文/123 章/进度/第 2 个字；v1.3.0：章节逐章进度；v1.2.0：5 个韵母/7 次完成；v1.0.0：history=2、progress index=1） |
| Edge 应用窗口功能 | 通过（v1.4.1：稳定副本 949,071 bytes 与记忆卡设置页实拍；v1.0 练习、文章、进度、历史；v1.3.1 导入 132 万字 / 125 章 + 刷新恢复；v1.3.0 导入 5 章小说 + 整章阅读；v1.2.0 完成 11 张记忆卡） |
| Edge 应用窗口重启持久化 | 通过（v1.0：history=2、progress index=1；v1.2.0：8 个韵母、sessions=1、history=1） |
| 网页版 / 内容 / 映射 / 记忆卡 / 章节 | 30 + 212 + 2542 + 17 + 10 + 38 项全部通过（详见 `docs/qa-report.md`） |
| GitHub Actions CI | 通过（main / v1.4.1 tag；unit 含 memory 17 + E2E 38） |
| 已知限制 | EXE 未签名；开启 SAC/企业策略的机器需签名或改用 Edge 应用窗口；Edge 形态依赖系统 Edge；三种数据目录独立；自动化终端需清除 `ELECTRON_RUN_AS_NODE` |

---

## 7. 给使用者的建议

- **本机日常练习**：双击 `鹤键-小鹤双拼练习-1.4.1-独立版.exe`。SAC 已关闭，EXE 实测可用；数据在 `%APPDATA%\HejianXiaohe`。
- **备用**：Edge 应用窗口（`启动练习-应用窗口.vbs`）也可用；如果换到仍开启 SAC 的电脑，优先用它。
- **换电脑 / 分发**：当前 EXE 未签名；开启 SAC 的机器会拦截。长期分发需要购买/申请受信任的代码签名证书并签名，或者把同款应用上架 Microsoft Store / 使用受信任分发渠道。
- **数据**：Edge 应用窗口、独立 EXE、浏览器 HTML 三者各自存储；不要混用后奇怪进度不见了。想换形态，可用原始 TXT 重新导入。
- **自动化验证**：从自动化终端启动 EXE 前清除 `ELECTRON_RUN_AS_NODE=1`；资源管理器双击不受影响。
