# 鹤键 · 桌面 EXE（Electron）

这个目录把根目录的单文件应用 `xiaohe-trainer.html` 包成一个 Windows 便携 EXE。

> **当前状态**：v1.4.1 的 EXE 通过 GitHub Releases 分发（`Hejian-Xiaohe-Shuangpin-1.4.1-portable.exe`；本地交付时也放在根目录/桌面，不提交进 Git）。在已关闭 Smart App Control 的 Windows 11 上实际运行验证通过（`--smoke-test`、真实窗口、**记忆卡作答隐藏答案/双韵母自动锁定/答错看 3 秒再重打/错题本/权重**、**130 万字 / 123 章整本小说导入与自动存档**、章节阅读/下一章、重启持久化）。其他开启 SAC 的电脑仍会拦截未签名 EXE，可用仓库里的 `启动练习-应用窗口.vbs`（Edge 应用窗口）作为 SAC 兼容备用。完整证据与操作说明见 [../docs/desktop-build.md](../docs/desktop-build.md)。

## 构建

需要 Node 22+、pnpm 11、网络（首次下载 Electron 与打包工具）。

```powershell
# 1. 先在项目根目录生成最新单文件
node tools/build-single.mjs

# 2. 进入 desktop 目录，安装依赖并打包
cd desktop
pnpm install
pnpm run build
```

输出：`desktop/release/Hejian-Xiaohe-Shuangpin-1.4.1-portable.exe`（便携版，双击直接运行，无需安装；未签名）。

构建环境提示（`pnpm` 不在 PATH 或下载慢时）：

```powershell
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_CUSTOM_DIR = '45.8.3'
node node_modules\electron\install.js              # 若安装脚本没有自动下载

$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
node node_modules\electron-builder\out\cli\cli.js --win portable `
  --projectDir . --config.electronDist="$PWD\node_modules\electron\dist"
```

如果 electron-builder 报错 `The term 'pnpm' is not recognized` / `pnpm list ... produced no output`，请把 `pnpm` 放到 PATH（本机用一个转发到 `pnpm.mjs` 的临时 `pnpm.cmd` 完成构建）。

> QA 隔离：设置环境变量 `HEJIAN_USER_DATA` 可让 EXE 使用一份独立的用户数据目录（不影响 `%APPDATA%\HejianXiaohe` 里的真实记录）；`--smoke-test` 本身也使用临时目录。

## 开发运行

```powershell
cd desktop
pnpm install
pnpm start
```

## 自检（隐藏窗口，跑一遍真实按键流程后退出）

```powershell
cd desktop
# 如自动化终端注入 ELECTRON_RUN_AS_NODE=1，启动前先清除（资源管理器双击不需要）
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:HEJIAN_SMOKE_OUTPUT = 'C:\temp\hejian-smoke.json'
$env:HEJIAN_SMOKE_SHOT = 'C:\temp\hejian-smoke.png'
pnpm run smoke
```

`--smoke-test`（或 `HEJIAN_SMOKE=1`）会：
1. 加载 `app/index.html`，检查标题、26 键、4 个模式页签（含记忆卡）与引擎/应用版本；
2. 开始一组韵母定数练习，按正确键完成 1 题并结算；
3. 打开文章模式，解析《两键之间的节奏》，完成第一个字；
4. 检查 `鱼 → yu`、`女 → nv` 等规范编码与 `localStorage` 落盘；
5. 写报告到 `HEJIAN_SMOKE_OUTPUT`，可选截图到 `HEJIAN_SMOKE_SHOT`；成功退出码 0。

> 本机（SAC 关闭后）已实际执行并通过：根目录便携 EXE v1.4.1 `ok=true`、`packaged=true`、Electron 45.8.3 / Chrome 156、`app=1.4.1`；开发运行同样通过。另通过 CDP 在隔离用户数据中实测记忆卡 v1.4.1（K 隐藏答案/自动锁定、B 答错 3 秒反馈后同卡重打、错题本、空格结算、重开报告保留错题本/权重）；并保留 v1.3.1 的 **130 万字 / 123 章整本小说**导入（732 ms）、自动存档、第 3 章整章阅读、读 1 字后关闭重开恢复正文/章节/进度记录。详见根目录 `docs/desktop-build.md` 第 2.2 节。

## 桌面壳说明

- `main.js`：无菜单窗口、F11 全屏、外部跳转与网络请求被阻止、`contextIsolation` + `sandbox`、无 Node 注入。
- 数据目录固定在 `%APPDATA%\HejianXiaohe`（与浏览器版、Edge 应用窗口相互独立）；删除 EXE 不会自动删除记录。
- Electron 自带 Chromium 运行时，不依赖 WebView2 或本机浏览器；因此体积约 106 MiB。
- 无代码签名证书；本机关闭 SAC 后已运行；在仍开启 SAC 的电脑上会被拦截，在未启用 SAC 的机器上首次运行可能触发 SmartScreen 提示（选择“仍要运行”）。正式分发需代码签名。
- 只构建 x64；32 位系统 / ARM 未提供。
- 图标在 `build/icon.ico`（由根目录 `tools/make-icon.py` 生成）。
- 备用形态：`启动练习-应用窗口.vbs`（Edge 应用窗口，SAC 兼容；仓库不分发 `.lnk`）。
