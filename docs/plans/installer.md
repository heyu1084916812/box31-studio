# 盒型工作台 Windows 安装程序

## 安装和卸载

1. 先保存工作并退出 Illustrator。双击 `盒型工作台-1.20.29-Setup.exe`。检测到 Illustrator 时默认勾选插件，也可加选独立版。
2. 点「立即安装」。已有旧版时点「备份并安装」。安装程序不会关闭或重启 Illustrator。
3. 打开 Illustrator，从「窗口 → 扩展功能」打开「盒型工作台」，核对面板底部的 1.20.29。选装独立版后，可从完成页或开始菜单打开。

保留安装包。再次打开它，选择组件并点「备份并安装」可修复缺件。卸载时点「卸载组件」，只勾选需要移除的组件，再点「确认卸载」。未勾选的组件保留。独立版和面板可通过项目文件交换方案。

本版供 Windows x64 和 .NET Framework 4.8 环境测试。EXE 尚未做 Windows 代码签名。扩展使用测试签名，本次构建自 2027-01-25 UTC 起停止安装插件，仍可卸载及使用独立版。遇到系统拦截请保留提示，不要修改安全设置。普通用户无需解压、运行命令、安装证书或准备 UPIA。

## PKG-002　单窗口安装器

工作台使用现有的蓝色主操作和盒型标识。安装器使用 Windows 自带的 .NET Framework 和 WPF，构建时直接编译 C# 与 XAML，免去额外编译器安装。输出只需一个 EXE。包内保留经 Adobe 工具验证的扩展文件和独立版 HTML，运行时校验内嵌内容的 SHA-256。此校验不能代替 Windows 发布者签名。

| 组件 | 当前用户位置 |
| --- | --- |
| Illustrator 面板 | `%APPDATA%\Adobe\CEP\extensions\local.box31.studio` |
| 独立版 | `%LOCALAPPDATA%\Programs\Box31\盒型工作台.html` 及当前用户的开始菜单快捷方式 |
| 更新程序 | `%APPDATA%\Box31\Updates\Box31.exe`，同目录保存更新状态、已下载的包和可选的暂停标记 |
| 安装清单 | `%LOCALAPPDATA%\Box31\install`，记录每个组件的版本和各文件摘要 |
| 备份 | `%LOCALAPPDATA%\Box31\backups`，按时间和唯一编号分别保留 |

按 [Adobe 的用户扩展目录规则](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md)部署，保留 ZXP 中的签名文件、mimetype 与面板原始字节。沿用 `local.box31.studio` 与 `local.box31.studio.panel`。不修改 CEP 调试开关、不向系统证书库添加证书。发现在其他目录安装的同标识副本时先排查冲突，避免两个安装工具同时管理一个扩展。

## UPD-001　GitHub 自动更新

1. 1.20.28 内置的旧地址无法发现本仓库的发布。旧版用户先运行一次 1.20.29 或更高版本的安装包，勾选已安装的组件，点「备份并安装」。两个组件共用一个更新程序。自动更新默认开启，可在安装或修复时更改。不会添加开机任务。卸载最后一个组件时一起移除更新程序和下载缓存。
2. 在 Windows 上打开面板，由 CEP 启动本机程序检查更新。进入「操作说明」可以重试和查看版本说明。从开始菜单打开独立版会先打开本地页面，再检查更新。直接双击 HTML 时保持离线。更新程序只请求发布信息和附件，不上传方案、图稿或本地路径。
3. 按 [GitHub 最新正式版本接口](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)查询 [heyu1084916812/box31-studio](https://github.com/heyu1084916812/box31-studio/releases)，再按[附件编号](https://docs.github.com/en/rest/releases/assets#get-a-release-asset)下载。安装器使用匿名请求。没有公开稳定版时提示暂无可获取的版本。检查失败时保留当前版本。
4. 先用内置公钥验证 `Box31.update` 中的 RSA-3072 / SHA-256 签名，再核对产品、仓库、版本标签、期限和大小。对更高版本按签名清单下载 `Box31.zip`，核对 SHA-256、路径、扩展标识和版本。缓存重新使用时重复验签与摘要检查。只更新已由安装器管理且版本较低的组件，不下载并启动新的 EXE。
5. 下载后，若脚本一致且扩展数据有变化，工作台可在下次从内置款式进入结构库时刷新。已登记的分类和款式顺序必须兼容。正在使用的扩展款式保留，切换到内置款式后再进入结构库可刷新。不会在编辑中更改当前设计的刀线、撤销栈或 AI 文档。
6. 程序、界面和其余数据随签名包一起落盘。需要更新插件时等待 Illustrator 自行退出，更新前备份，写入异常时回滚。单独更新独立版不需要关闭 Illustrator，重新打开页面后生效。更新器自身和公钥更换仍需新版安装器。

**发布方本地准备**　在签名账户下，给下方构建命令加上 `--release-notes "本版更新说明"`。构建器同时运行 `tests/windows-updates.cs`，在 `dist/v版本号/` 生成上述两个附件。Git 仓库只保存 `installer/windows/update.pub` 公钥，私钥由当前 Windows 用户的不可导出密钥容器 `Box31.Stable.Releases.v1` 保管。换账号或重装系统可能失去后续签名能力。发布前须规划签名环境和密钥轮换，不能用新生成的密钥直接为旧安装器签发更新。

**发布位置**　`scripts/windows_setup.py` 中的 `UPDATE_REPOSITORY` 同时写入签名清单和更新程序。测试独立核对请求路径，旧仓库的签名清单不会被新客户端接受。1.20.28 的签名附件和旧通道测试文件不要复用。本地构建不会推送或发布。

**上线与验收**　源码仓库已公开。推送代码和发版仍按项目约定取得授权。正式交付前确认签名及扩展资源分发范围。稳定版标签用 `v版本号`，例如 `v1.20.29`，上传同一次构建的 `Box31.update` 和 `Box31.zip`，另附对应安装程序供首次安装。仅推送代码、创建标签或发布预发布版无法触发自动更新。开发人员可运行安装器的 `--check-feed` 只读检查。返回 0 表示清单及更新包摘要验证成功，4 表示最新正式版本接口返回 404，其他非零值需检查网络和发布内容。最后在普通账户从较低版本实际打开 CEP，验证状态提示、关闭宿主后的进程存活、重新加载和卸载，并核对收藏、项目与草稿。

## PKG-001　实机验收

- 选未启用 CEP 调试的 Windows 普通账户，在 Illustrator 30.0.0 先测插件，再测独立版和同时选装。记录安装前和卸载后环境。可让开发人员单独运行只读的 `tests/installer-environment.ps1` 辅助核对，不需要交给用户执行。
- 按上面的安装流程双击操作，在 100% 与 150% 系统缩放下检查中文、焦点、取消和禁用态。测试正在运行的 Illustrator 是否得到保护，退出后能否直接继续。核对独立版可从开始菜单正常启动。
- 区分安装完成、磁盘文件版本和实际面板底部版本。只用新建临时文档，改尺寸，观察展开与 3D，测试新建刀模、取图和同步。手动重开 Illustrator 后再次核对版本，最后从安装器卸载并确认原有文件与扩展完整。另见[第 6 轮验收](acceptance.md)。

## 开发构建

在 Windows x64 使用 [Adobe ZXPSignCmd 4.1.3 x64](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD/4.1.3/x64)，放在 `tools/adobe-zxp-4.1.3/ZXPSignCmd.exe`。脚本会核对工具摘要。工具、证书、私钥、截图和构建包不入库。

1. 运行 `node scripts/check.cjs --package` 只读核对 HTML、ZIP 和清单。如需要新构建，先执行 `python scripts/package.py`。普通检查不会启动安装器或执行签名。
2. 运行 `python scripts/build-installer.py --test-zxp`。脚本从已核验的 ZIP 提取面板文件，生成一次性 30 天自签证书，验证 ZXP 与展开目录，再自动清理临时密钥。无时间戳，禁止用于正式分发。详情见 [Adobe 签名说明](https://github.com/Adobe-CEP/Getting-Started-guides/blob/master/Package%20Distribute%20Install/readme.md)。
3. 把上一步实际输出的 ZXP 路径传给 `python scripts/build-installer.py --windows-setup "ZXP文件路径"`。已有同一构建的有效测试 ZXP 可直接使用。脚本复验签名，读取期限，生成图标，并调用 .NET Framework x64 编译器。先在临时目录运行 `tests/windows-setup.cs`，用 Adobe 工具验签安装器写出的目录，逐字节比对独立版，最后运行成品的 `--check` 只读自检。全部通过后才写入 `dist`。
4. 只复核扩展时运行 `python scripts/build-installer.py --verify-zxp "ZXP文件路径"`。界面渲染样张只保存在 `tests/results/installer`。交付前另外运行 `node scripts/check.cjs --full`，确认扩展数据的分发范围和发布授权。

## PKG-003　恢复与交付边界

- 识别旧 CMD 安装的清单、扩展标识和版本。拒绝覆盖未知目录、未知文件、目录链接、其他来源的签名面板或较新版本。先逐文件备份并核验，再替换。捕获写入失败后按相反顺序恢复已改动文件。异常断电后自动恢复尚未验证。
- 卸载仅处理本安装器管理的选中组件。遇到清单内文件被改动时停止，未知文件留在原处。不清理项目、图稿、浏览器或宿主存储。后续需实机核对收藏、最近使用、主题、预设和草稿。
- 正式交付前仍需验证干净账户加载和更新、增加 Windows「已安装的应用」入口、落实正式签名和发布授权。当前待办见[清单](../../LEDGER.md)。
