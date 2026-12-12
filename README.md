# 盒型工作台 1.5.0

Illustrator CEP 面板与离线 HTML 共用一套毫米刀线、图稿裁切和折叠预览。操作、旧刀模兼容与打样注意事项见 [使用说明](使用说明.md)。项目不包含客户图稿、原始 JSX、完整逆向分析、运行工具或打包产物。

## 源码与构建

- `panel/` 为唯一源目录。`paper.js` 对接绘图计算并解析孔扣与底片，`catalog.js` 提供结构库及本地重建的瓦楞坑箱、软包装袋，`contour.js` 生成材料轮廓，`fold.js` 管理折叠和遮挡，`host/box.jsx` 负责 Illustrator 取图和新建。
- 可直接打开 `panel/index.html`；在项目根目录运行 `python scripts/package.py`（Python 3.10+）生成 `盒型工作台.html` 与 `盒型工作台_Illustrator扩展与本地版.zip`。
- 手动扣底只使用 V3.1 原始底部刀线和压痕。折片的弯曲、错层和盖舌沿壁滑入只影响三维预览，不生成新压痕。预览不是纸材仿真，生产前请打样。
- `fold.js` 以成盒时的盒身为固定轨道中心。折叠进度只驱动纸板姿态，普通旋转和缩放不重新计算取景。默认产品视角：35° 透视（以短边适配），所有视角都可左键自由环绕至盒顶和盒底，中键或 Shift + 左键平移，滚轮或 Alt + 右键拖动等比缩放，F 切换全程取景，双击复位。正视、俯视、底视等预设只改变朝向。
- `perspective.js` 复用 WebGL 2 上下文和单份裁切贴图，以齐次坐标插值原稿 UV；参数高亮不写入贴图。无需联网或额外框架。无 WebGL 2 时使用软件扫描线渲染，按相同的相机、遮挡次序与透视校正 UV 绘制，交互缓冲限制在 100 万像素内。

## 回归测试

在项目根目录执行。前五条只需要 Node.js；浏览器测试还需 Chrome、npm 与全局 `@playwright/cli`（测试从其依赖加载 Playwright）。

```powershell
node tests/verify.cjs
node tests/locking.cjs
node tests/motion.cjs
node tests/contact.cjs
node tests/catalog.cjs
python scripts/package.py
node tests/browser.cjs 盒型工作台.html
node tests/interaction.cjs 盒型工作台.html
```

`motion.cjs` 核对原底模 SVG 指纹、叠放次序和投影比例；`contact.cjs` 按刀线和孔位检查折片交线；`catalog.cjs` 检查新结构的刀线、材料归属、合拢尺寸、SVG 与模拟 AI 图层；`interaction.cjs` 检查硬件和软件透视的像素遮挡、斜视贴图采样和操作。`tests/results/` 收集测试报告与分镜。`tests/link.ps1` 仅用于装有 Illustrator 的 Windows 实机，使用临时文档检查取图与关联保护。提交规范见 [AGENTS.md](AGENTS.md)。
