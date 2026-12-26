# 盒型工作台 Windows 安装包计划

首版计划交付一个中文安装程序 `盒型工作台-版本号-Setup.exe`。用户双击即可选择 Illustrator 面板、独立 HTML 版或两者，不用自己解压、找扩展目录或运行命令。保留现有 ZIP 和免安装 HTML。已完成扩展试签和只读环境检查，中文 EXE 尚未生成。[第 6 轮实机验收](acceptance.md)与安装测试分别记录，进度见[待办](../../LEDGER.md)。

## 用户会看到什么

| 页面 | 显示内容和操作 |
| --- | --- |
| 欢迎 | 显示工作台图标、版本和一句用途说明。检测 Illustrator、已装工作台和文件占用情况。 |
| 选择组件 | 检出可用宿主时默认选面板，可加装独立版。找不到可用宿主时推荐独立版，提供「重新检测」。说明独立版能选型和预览，取图和同步需要 Illustrator。 |
| 确认安装 | 列出所选组件、位置、当前及目标版本。已有旧版时显示「备份并升级」，同版本提供「修复」。执行前可取消。 |
| 完成 | 逐项显示结果。面板给出「窗口 → 扩展功能 → 盒型工作台」及应显示的版本，独立版提供「打开独立版」。失败时说明原因、是否已恢复旧版和日志位置。 |

## PKG-001　先验证 Illustrator 能加载

### 本机试签与复查

在项目根目录运行 `node scripts/check.cjs --package`。它只读核对现有 HTML、ZIP 和扩展清单。若缺少构建或有意更新源码，先执行 `python scripts/package.py`。普通检查不需要 Adobe 工具，也不会生成证书。

在 Windows 使用 Adobe 仓库的 [ZXPSignCmd 4.1.3 x64](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD/4.1.3/x64)。工具位置为 `tools/adobe-zxp-4.1.3/ZXPSignCmd.exe`。脚本会核对该版本二进制文件的 SHA-256。工具不随扩展分发。

1. `python scripts/build-installer.py --test-zxp` 在临时目录生成一次性测试证书和随机口令，签名并复查 ZXP 和展开目录。通过后才输出到 `dist/Box31-版本号-test-摘要前缀.zxp`。签名有效期为 30 天，无时间戳，不安装证书。过期后重新试签。禁止用这套测试命令处理发布密钥。
2. `python scripts/build-installer.py --verify-zxp "实际文件路径"` 对照当前构建逐项检查包内文件，再调用 Adobe 工具验签两次。它验证内容与签名完整性，不判断发布者身份或宿主加载结果。每次试签都会生成新密钥，复核同一个包应使用原文件。
3. `powershell.exe -NoProfile -File tests/installer-environment.ps1` 可单独带到测试机运行。它只读列出进程权限、检测到的 Illustrator 版本与运行状态、启用调试的 CSXS 版本、标准位置的 UPIA 以及用户和公共目录的工作台副本。不会启动 Illustrator 或调用 UPIA。列表为空只表示检测范围内未发现。若有同名目录且 `BundleMatches` 为假，先核对来源。

### 干净环境验收

在安装前、安装后、卸载后各运行一次环境检查，保留三次差异。记录账户权限、工具版本及返回码、ZXP 摘要和面板底部版本。确认卸载后没有新增副本，原有数据和其他扩展未改变。使用独立环境，避免覆盖正在工作的面板。

1. 在隔离的 Windows 普通用户环境，先用已验的 Illustrator 30.0.0 做一轮安装、加载和移除。保持默认安全设置，不开启 CEP 调试模式。只用新建临时文档验证取图、新建和同步。
2. 从 `panel/CSXS/manifest.xml` 读取版本和宿主范围。沿用 `local.box31.studio` 与 `local.box31.studio.panel`。复用 `scripts/package.py` 校验过的 ZIP 清单，只取其中的 `panel/` 内容生成扩展。检查根目录含 `CSXS/manifest.xml`，用 Adobe 工具签名和验证 ZXP。参见 [Adobe 扩展签名指南](https://github.com/Adobe-CEP/Getting-Started-guides/blob/master/Package%20Distribute%20Install/readme.md)。
3. 优先验证调用本机已有的 [Adobe 安装工具 UPIA](https://blog.developer.adobe.com/en/publish/2021/06/new-command-line-tool-for-plugin-installation-replaces-exmancmd)。记录实际安装位置、权限、返回码和移除结果，不把该工具打进 EXE。若不可用，保留独立版安装和修复提示。对当前用户目录部署签名扩展的方案另行实测，通过后再作为可选路线。一次安装只用一种方式管理同一扩展。
4. 分开记录安装返回结果、磁盘版本及面板底部版本。第 6 轮曾出现磁盘已更新而打开的面板仍是旧版。若版本不符，先保存方案并重开面板，再排查[多目录同标识扩展](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md)。只把实测通过的宿主列为支持版本。

## PKG-002　制作中文向导

- 建议用 [Inno Setup](https://jrsoftware.org/inno-setup) 编译单个 EXE。使用固定的安装程序 `AppId`，按[当前用户模式](https://jrsoftware.org/inno-setup/documentation/topic_setup_privilegesrequired.htm)启动。面板所需的额外权限以 PKG-001 结果为准。关闭[自动关闭应用](https://jrsoftware.org/inno-setup/documentation/topic_setup_closeapplications.htm)与[自动重启应用](https://jrsoftware.org/inno-setup/documentation/topic_setup_restartapplications.htm)。遇到占用时提示保存方案、手动关闭相关窗口后重试，或取消。
- 独立版建议放在 `%LOCALAPPDATA%\Programs\Box31`，固定入口路径，提供开始菜单快捷方式，桌面图标可选。说明和卸载程序放在扩展目录外。面板与独立版的草稿、偏好各自保存，跨环境用项目文件传递。
- 拟新增 `installer/windows/Box31.iss` 和 `scripts/build-installer.py`。构建时共用已核验的文件和版本号，拒绝缺件、多件、重复路径与版本错配。常规检查只在临时目录验证打包逻辑，不向本机安装。第三方工具、证书、密钥和构建产物不入库。
- 验收首次安装、只装一个组件、后续补装、取消和重装。用中文用户名、带空格路径、系统缩放 100% 和 150% 核对中文提示、键盘焦点及禁用态。保留本机截图。

## PKG-003　升级、恢复与卸载

| 测试情形 | 通过条件 |
| --- | --- |
| 旧 CMD 版迁移 | 检查现有 `%APPDATA%\Adobe\CEP\extensions\local.box31.studio` 的清单、标识和版本。确认后先备份到 `%LOCALAPPDATA%\Box31\backups` 并逐文件校验。遇到未知目录、同名冲突或备份失败就停在写入前。 |
| 更新与修复 | 先在临时位置校验新版，再由原安装方式负责替换。升级后只保留一份生效扩展和一个卸载入口。同版可修复缺件，检测到更新版本时阻止意外降级。 |
| 中断与回滚 | 模拟空间不足、文件占用、签名无效和更新中断。失败时按安装方式恢复旧版及其安装记录，再核对旧版能打开。若恢复失败，保留备份并明确提示人工恢复步骤。 |
| 卸载与重装 | 从 Windows「已安装的应用」卸载。只移除本程序管理的组件和快捷方式，保留用户项目、图稿、备份及未知文件。复查收藏、最近使用、主题、预设、草稿和项目重新打开的结果，单列宿主存储限制。 |

交付前运行 `node scripts/check.cjs --full`，核对内置、扩展和动作实际数量。分别验证 CEP 扩展签名与 [Windows 安装及卸载程序签名](https://jrsoftware.org/inno-setup/documentation/topic_setup_signtool.htm)。记录版本、提交号、EXE 和 ZIP 的 SHA-256、支持的实测环境和已知限制。对外分发前确认刀模与动作数据的分发范围、工具许可和发布授权。

首版聚焦 Windows 手动安装与升级。把 Adobe 扩展部署步骤与向导分开，便于根据 [Adobe 的 CEP 与 UXP 迁移计划](https://blog.developer.adobe.com/en/publish/2026/09/investing-in-the-future-of-creative-cloud-extensibility-uxp-comes-to-our-flagship-applications)单独验证后续 Illustrator 版本。
