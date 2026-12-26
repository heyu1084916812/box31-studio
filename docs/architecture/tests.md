# 回归检查明细

完整入口和检查范围见[仓库说明](../../README.md)。下列命令供定位失败时单独复查。

## 回归测试

运行 `node tests/engineering.cjs` 检查统一命令自身。选项与缺包分支在内存中测试。打包器用临时样本检查额外文件、内容变化、过期 HTML 和版本不匹配。单项脚本可能在缺少数据时提前退出，完整验收以 `node scripts/check.cjs --full` 的实际覆盖数为准。

`tests/package-check.py` 还在中文空格路径中模拟错误扩展标识、入口、宿主、重复或越界文件、混入图稿、缺失签名和内容变化。普通检查只验证结构与出错时停止，真实签名和宿主加载按[安装包验收](../plans/installer.md)另测。

运行 `node tests/layers.cjs` 可单独检查工艺图层增删、顺序、选区撤回与来源隔离。

插锁扣入孔后回弹至 90°。`locking.cjs` 检查原折线两侧的连接、成盒夹角和回弹过程，`contact.cjs` 检查纸片与真实孔位的相交情况。

在项目根目录执行。几何测试使用 Node.js。独立版测试还需 Chrome、npm 与全局 `@playwright/cli`（测试从其依赖加载 Playwright）。

```powershell
node tests/smoke.cjs
node tests/outline.cjs
node tests/verify.cjs
node tests/locking.cjs
node tests/motion.cjs
node tests/contact.cjs
node tests/catalog.cjs
node tests/materials.cjs
node tests/drafting.cjs
node tests/layers.cjs
node tests/formed.cjs
node tests/rigs.cjs
node tests/rig-contact.cjs
python scripts/package.py
node tests/library.cjs 盒型工作台.html
node tests/browser.cjs 盒型工作台.html
node tests/interaction.cjs 盒型工作台.html
node tests/products.cjs 盒型工作台.html
node tests/projects.cjs 盒型工作台.html
node tests/appearance.cjs 盒型工作台.html
node tests/updates.cjs 盒型工作台.html
python scripts/package.py --check
```

`updates.cjs` 在模拟 CEP 核对离线提示、焦点、检查中禁用、纯文本说明和结构库刷新。Windows 带签名更新包的构建另跑 `windows-setup.cs` 和 `windows-updates.cs`，只使用临时用户路径和模拟 GitHub 响应，见[安装包验收](../plans/installer.md)。

`motion.cjs` 核对原底模 SVG 指纹、叠放次序和投影比例；`contact.cjs` 按刀线和孔位检查折片交线；`catalog.cjs` 检查新结构的刀线、材料归属、合拢尺寸、SVG 与模拟 AI 图层；`materials.cjs` 遍历结构和适配材质组合，检查自动选档、手动覆盖与几何变化；`browser.cjs` 检查统一选型、撤销、双片贴图和导出；`interaction.cjs` 对照硬件和软件透视的材质像素、遮挡、斜视贴图采样和模拟 CEP 关联。`tests/results/` 收集测试报告与分镜。实机脚本的调用条件见[验收方案](../plans/acceptance.md)。提交规范见 [AGENTS.md](../../AGENTS.md)。

`library.cjs` 用裁切相同、压痕不同的样例验证标识。在浏览器内修改临时页面中的扩展数据，复查重排、改名、重复刀模、缺包和恢复。另测搜索分组、收藏、最近使用、键盘焦点、禁用项和模拟 CEP 写入隔离。

`products.cjs` 检查开窗位移、合拢与充盈度、扇形展开、环标半径、封套接缝、清晰度和工艺分版。

在 Windows PowerShell 5.1 中运行 `tests/illustrator.ps1 -Layout lock`，仅连接已运行的 Illustrator 并使用新建临时文档。脚本比对 SVG 画板和分段路径，再从 AI 逐点回读刀线、压痕、出血线和开窗，检查锚点及两个手柄与输入的坐标差小于 0.01 mm。默认 `lock` 为双插盒吊孔圆孔插锁，`film` 为胶片直插盒，`kit` 为抽屉盒。还可选择 `cup`、`label`、`band`、`window`、`large`、`plate`。`film` 和 `plate` 需要本机扩展刀模库。

`interaction.cjs` 对同三款代表样稿在裁切图上取色，跟踪同一处标记在 0%、48%、64%、80%、100% 的斜上和斜下视角投影，复查预览前后 SVG。检查日志中软件和 WebGL 两组均应列出三款各 11 个取样点。缺少胶片款时只执行其余两款。`browser.cjs` 另核对 156410、112030、112031 的停止提示。`projects.cjs` 保留的双工艺样稿供[原生对话框复查](../plans/acceptance.md)使用。

1.9 的纸盒跨角窗仅在显式选择该窗型后截断开口内的压痕。普通结构保留原 V3.1 绘图路径。`products.cjs` 覆盖正背面窗口、底褶、跨角压痕、窗口灯光响应与蒙版。`interaction.cjs` 也检查物体与相机操作的隔离。
