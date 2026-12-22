# 盒型工作台 1.15.0

Illustrator CEP 面板与离线 HTML 共用一套毫米刀线、图稿裁切和折叠预览。操作、旧刀模兼容与打样注意事项见 [使用说明](使用说明.md)。项目不包含客户图稿、原始 JSX、完整逆向分析、运行工具或打包产物。

## 源码与构建

- `panel/` 为唯一源目录。`paper.js` 对接绘图计算并解析孔扣与底片，`catalog.js` 提供唯一的结构索引（12 类、85 个样式）及瓦楞坑箱、软包装袋，`assembly.js` 负责天地盖、抽屉盒和书型翻盖盒的双片刀线与装配，`contour.js` 生成材料轮廓，`fold.js` 管理折叠和遮挡，`host/box.jsx` 负责 Illustrator 取图和新建。
- 可直接打开 `panel/index.html`；在项目根目录运行 `python scripts/package.py`（Python 3.10+）生成 `盒型工作台.html` 与 `盒型工作台_Illustrator扩展与本地版.zip`。
- 手动扣底只使用 V3.1 原始底部刀线和压痕。折片的弯曲、错层和盖舌沿壁滑入只影响三维预览，不生成新压痕。预览不是纸材仿真，生产前请打样。
- `materials.js` 将 27 个材质预设映射到现有纸厚、膜厚或板厚字段，按结构过滤。换同厚度材质、表面效果或楞向只更新着色，不重建图稿贴图，也不解除 AI 关联。楞纹按展开毫米坐标实时绘制，缩小后淡出，不加载额外的大图。结构、尺寸和厚度变更后需重新确认关联。
- `fold.js` 以成盒时的盒身为固定轨道中心。折叠进度只驱动纸板姿态，普通旋转和缩放不重新计算取景。按住空格临时使用物体坐标，绕成品中心旋转或平移。地面网格使用世界相机投影。面板默认使用正交投影，可切换至 35° 透视。所有视角都可左键自由环绕至盒顶和盒底，中键或 Shift + 左键平移，滚轮或 Alt + 右键拖动等比缩放，F 切换全程取景，双击复位。正视、俯视、底视等预设只改变朝向。
- `surfaces.js` 负责纸杯、环标和充填软袋的网格与毫米 UV。曲面使用深度缓冲，普通折片继续按 BSP 排序。容器、杯口和杯底仅作预览。
- `finishes.js` 独立生成文字、取色选区或外部蒙版的工艺黑版与压纹明暗。窗口覆膜只叠加到预览，反射根据世界灯向、相机位置与表面法线求取，裁切 PNG 保持透明。详见 [刀模与工艺参数来源](使用说明.md)。
- `perspective.js` 复用 WebGL 2 上下文和单份裁切贴图，以齐次坐标插值原稿 UV；参数高亮不写入贴图。无需联网或额外框架。无 WebGL 2 时使用软件扫描线渲染，按相同的相机、遮挡次序与透视校正 UV 绘制，交互缓冲限制在 100 万像素内。

- `drafting.js` 生成工作台、AI 和 SVG 共用的毫米标注、分段路径、描边与外轮廓出血。面板用 `drawingSVG` 导出，`paper.js` 的 `svg` 保留为原始刀模指纹基准。执行 `tests/drafting.cjs` 校验 85 款的外扩距离、原始几何及输出。`tests/illustrator.ps1` 仅连接已运行的 Illustrator，在新建临时文档内检查可编辑路径、标注、留白和回取。

## 回归测试

插锁扣入孔后回弹至 90°。`locking.cjs` 检查原折线两侧的连接、成盒夹角和回弹过程，`contact.cjs` 检查纸片与真实孔位的相交情况。

在项目根目录执行。前九条只需要 Node.js；浏览器测试还需 Chrome、npm 与全局 `@playwright/cli`（测试从其依赖加载 Playwright）。

```powershell
node tests/verify.cjs
node tests/locking.cjs
node tests/motion.cjs
node tests/contact.cjs
node tests/catalog.cjs
node tests/materials.cjs
node tests/drafting.cjs
node tests/rigs.cjs
node tests/rig-contact.cjs
python scripts/package.py
node tests/browser.cjs 盒型工作台.html
node tests/products.cjs 盒型工作台.html
node tests/interaction.cjs 盒型工作台.html
```

`motion.cjs` 核对原底模 SVG 指纹、叠放次序和投影比例；`contact.cjs` 按刀线和孔位检查折片交线；`catalog.cjs` 检查新结构的刀线、材料归属、合拢尺寸、SVG 与模拟 AI 图层；`materials.cjs` 遍历结构和适配材质组合，检查自动选档、手动覆盖与几何变化；`browser.cjs` 检查统一选型、撤销、双片贴图和导出；`interaction.cjs` 对照硬件和软件透视的材质像素、遮挡、斜视贴图采样和模拟 CEP 关联。`tests/results/` 收集测试报告与分镜。`tests/link.ps1` 仅用于装有 Illustrator 的 Windows 实机，使用临时文档检查取图与关联保护。提交规范见 [AGENTS.md](AGENTS.md)。

`products.cjs` 检查开窗位移、合拢与充盈度、扇形展开、环标半径、封套接缝、清晰度和工艺分版。Windows PowerShell 5.1 下可用 `tests/illustrator.ps1 -Layout cup` 检查纸杯，另可选择 `label`、`band`、`window` 或默认的 `lock`。仅在新建临时文档内运行。

1.9 的纸盒跨角窗仅在显式选择该窗型后截断开口内的压痕。普通结构保留原 V3.1 绘图路径。`products.cjs` 覆盖正背面窗口、底褶、跨角压痕、窗口灯光响应与蒙版。`interaction.cjs` 也检查物体与相机操作的隔离。

## 1.11 工艺与回读

- 工艺版红通道记录覆盖率，绿蓝通道记录压边梯度。WebGL 和软件渲染按纸面毫米坐标采样同一张微纹理，结合固定灯向、视线和粗糙度计算反射。黑版只使用覆盖率。
- Illustrator 扩展从独立开窗层读取闭合路径、编组或复合路径。以固定刀线校验套准，原曲线用于图稿裁切和矢量导出，细分轮廓用于越界检查、投影与直线压痕求交。详见[回读流程](使用说明.md)。
- `tests/drafting.cjs` 检查跨面带孔曲线与压痕。`tests/products.cjs` 对照两种渲染器的金银、凹凸、纸纹、覆膜和黑版。`tests/illustrator.ps1 -Layout lock` 在临时文档中创建编组复合路径并回读核对。

## 1.12 扩展刀模

可选的 `panel/refs.json` 为本机生成的数值线段集，不入 Git。每项包含分类、名称和毫米线段数组。线段记录类型、起止坐标及可选的两个三次曲线控制点。打包时独立版内嵌该数据，扩展读取同目录的本地文件。缺少数据时隐藏扩展刀模入口，保留原有参数化库。

`plates.js` 把本机线段按分类注册为独立款式，每次从原坐标重新计算刀线、控制点和毫米尺寸。已核对压痕的双插盒使用实际折轴，三款软袋使用原膜片排布，其余款式支持整版缩放和展开材质预览。多片图按外轮廓计算出血。来源和适用范围见使用说明。

`motion.cjs` 验证相机环绕不改变主光和投影落点，并覆盖光源转向与仰角。`browser.cjs` 验证滚动位置、刀模检索、载入、尺寸联动和导出。`drafting.cjs` 在存在本地参考库时一并检查所有款式的原始线段、缩放、投影、出血、标注和 SVG。`contact.cjs` 检查带折叠动作的扩展刀模。Illustrator 实机测试可运行 `tests/illustrator.ps1 -Layout plate`。

## 1.13 分步折叠和局部工艺层

- `panel/rigs.js` 按原刀线的套准标识读取本机可选的 `panel/rigs.json`，校验父子关系和数值，再按纸片定位、铰链角度、平移、翻转轨迹计算每一帧。原图毫米坐标直接作为 UV。缺少数据时仍可使用展开图、双插与袋身成型。非等比拉伸停用分步折叠。
- 仅重建本机动作包时，需已有本地参考线段和对应的公开预览数据。运行 `node scripts/compile-motion.cjs`，其中 `scripts/partition-motion.py` 依赖 Python 和 Shapely 2.1 以上版本。按原图外轮廓及孔位划分折面并检查面积。数值包与分析文件均不入 Git。正常打包和运行不需要 Shapely。
- `tests/rigs.cjs` 验证折面面积、原始 UV、逐帧刚性、多视角投影和部分多片盒的闭合范围。该检查不保证所有装配路径无干涉。240110 的弹性舌片单独检查入孔、折根连接和 90° 回弹。原有插扣、扣底的接触验算继续由 `locking.cjs` 与 `contact.cjs` 覆盖。
- 工艺层各自保留文字、蒙版、取色、排除矩形与材质参数。预览合成上层可见材质，导出时独立重绘所选黑版。`tests/products.cjs` 检查重排、隐藏、框选取消、恢复、逐层导出和删除。

## 1.13.1 复杂折片接触复查

- 更新本机动作包后运行 `node tests/rig-contact.cjs`。按原始尺寸逐款取样，计算两折片平面的交线，再分别检查交线两侧有没有纸料。保留孔洞和凹形轮廓。以 0.5 mm 和 3 mm 两个探测间距筛查，数值不代表穿透深度。
- 报告写入 `tests/results/折叠交叉复查.md`，按需要优先复查的进度区间排序。带参数运行时只统计指定的旧动作包，便于与当前版本比较。
- 回归断言覆盖已调整的 22 款的大范围交叉，以及特定底盒、套筒、内衬和盖片之间的接触。报告还列出断言范围外的风险。有限采样无法排除帧间接触、共面重叠和纸厚干涉，单独的插舌检查见 `tests/rigs.cjs`。

## 1.14.0 刀模同步、成型与工艺

- 在 Illustrator 中用新建文档开启单向同步。工作台合并连续参数输入，只替换当前会话创建的锁定工程层。自动取图仍独立控制。在已启动 Illustrator 的 Windows PowerShell 5.1 中运行 `./tests/sync.ps1`，临时文档测试涵盖画板、原图稿、标注、跨文档保护、解锁停止与原生对象透明度。测试结束不保存文档。
- `scripts/form-sheets.cjs` 按原图压痕生成额外的折叠图，`scripts/gussets.cjs` 联动八边形上下盖的公共顶点。成品预览、刀线推演、预折和分件分别标识。所有分步折叠款都要通过 3 mm 交叉筛查。小范围接触仍列在报告中。
- 运行 `node tests/formed.cjs` 检查新增膜片、围条与弧形折面。曲面按显式 UV 验证，刚体接触筛查仅适用于平面。运行 `node tests/products.cjs 盒型工作台.html` 核对灯光、材质、色值容限、完整选区与分层黑版。

## 1.15.0 连续框选与正交预览

- 展开图按毫米保存各工艺层的选框。自动框选估计每框底色，保留框内完整连通区域。AI 对象按每个原生对象的可见边界判断，多个框取并集，重复对象只渲染一次。
- 正交模式独立传递深度和投影除数。环绕按本次按下点的绝对位移计算角度。透视模式保留原视场角。
- 同一文档同时启用刀模同步与自动取图时，扩展只在原刀线图层身份匹配时续接取图。联动与多框选取的实机检查见 `tests/sync.ps1`。
