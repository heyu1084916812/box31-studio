# 盒型工作台 1.20.29

Illustrator CEP 面板与离线 HTML 共用一套毫米刀线、图稿裁切和折叠预览。操作、旧刀模兼容与打样注意事项见 [使用说明](使用说明.md)。项目不包含客户图稿、原始 JSX、完整逆向分析、运行工具或打包产物。

## 快速开始

[下载 1.20.29 Windows x64 测试安装包](https://github.com/heyu1084916812/box31-studio/releases/download/v1.20.29/Box31-1.20.29-Setup.exe) · [版本说明及校验值](https://github.com/heyu1084916812/box31-studio/releases/tag/v1.20.29)

- **Windows 安装测试版**　保存工作并退出 Illustrator，双击 `盒型工作台-1.20.29-Setup.exe`，点「立即安装」。已有旧版时勾选原来使用的组件，点「备份并安装」。重新打开 Illustrator，从「窗口 → 扩展功能」进入「盒型工作台」。再次运行同一 EXE 可修复或卸载它管理的组件。
- **自动更新**　1.20.29 起从[本项目的 GitHub Releases](https://github.com/heyu1084916812/box31-studio/releases)检查更新。1.20.28 及更早版本需要先用新版安装包升级一次。安装时可以关闭自动更新。启用后在面板「操作说明」查看状态。尚无公开版本或未联网时，可继续使用本机版本。
- 只想用浏览器时可在安装器里单选「独立版」，或直接打开原 ZIP 中的 `盒型工作台.html`。旧 ZIP 的 CMD 仅用于原来的手动安装方式，不要用它覆盖安装器管理的面板。
- 开发时直接打开 `panel/index.html`。在根目录运行 `python scripts/package.py` 生成单文件 HTML 和 ZIP。构建使用 Python 3.10 及以上版本的标准库。
- EXE 仅供 Windows x64 测试，未做 Windows 代码签名。扩展使用测试签名，从 2027-01-25 UTC 起此包停止安装 Illustrator 插件。开发命令、适用范围和待验项见[安装包说明](docs/plans/installer.md)。
- [当前待办](LEDGER.md) · [开发约定](AGENTS.md) · [文档索引](docs/README.md) · [版本记录](docs/releases/1.20.md)

## 工程检查

在根目录运行 `node scripts/check.cjs`。它顺序执行文档、检查工具自身、几何、打包和面板测试，报告通过、跳过和未执行的范围。任一检查失败即停止并返回非零退出码。默认和完整检查会更新本地构建产物与 `tests/results/`，不会安装扩展或操作 Illustrator。

| 命令 | 适用情况 |
| --- | --- |
| `node scripts/check.cjs --docs` | 仅检查文档链接、阅读预算、待办与归档编号 |
| `node scripts/check.cjs --geometry` | 检查刀模、折叠、接触、材质、输出及工艺层 |
| `node scripts/check.cjs --panel` | 重新打包，运行七组独立版测试，再核对 HTML 和 ZIP |
| `node scripts/check.cjs --package` | 只读核对 HTML、ZIP、CEP 标识与入口，不签名、不安装 |
| `node scripts/check.cjs --full` | 完整自动化验收，缺少扩展数据或覆盖数量不足时失败 |

本机验证使用 Node.js 24。面板测试使用 Chrome、npm 和全局 `@playwright/cli` 中的 Playwright。单项命令见[回归检查明细](docs/architecture/tests.md)。

内置 85 款。可选的 `panel/refs.json` 与 `panel/rigs.json` 留在本机，Git 不保存这两份数据。缺少它们时，默认命令明确列出跳过项。完整验收以至少 144 款扩展刀模、121 份实际匹配的折叠动作为基线。**自动化结果不包含实机验收**，详情见[验收方案](docs/plans/acceptance.md)。
