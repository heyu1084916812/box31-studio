# 盒型工作台 1.2

Illustrator CEP 面板与离线 HTML 共用一套毫米刀线、图稿裁切和折叠预览。操作、旧刀模兼容与打样注意事项见 [使用说明](使用说明.md)。项目不包含客户图稿、原始 JSX、完整逆向分析、运行工具或打包产物。

## 源码与构建

- `panel/` 为唯一源目录。`paper.js` 对接绘图计算并解析孔扣与底片，`contour.js` 生成材料轮廓，`fold.js` 管理折叠和遮挡，`host/box.jsx` 负责 Illustrator 取图和新建。
- 可直接打开 `panel/index.html`；在项目根目录运行 `python scripts/package.py`（Python 3.10+）生成 `盒型工作台.html` 与 `盒型工作台_Illustrator扩展与本地版.zip`。
- 手动扣底默认「全包底」会改变刀线和压痕。旧稿请选择「V3.1 原刀模」。预览是分段运动，不是纸材仿真，生产前请打样。

## 回归测试

在项目根目录执行。前三条只需要 Node.js；浏览器测试还需 Chrome、npm 与全局 `@playwright/cli`（测试从其依赖加载 Playwright）。

```powershell
node tests/verify.cjs
node tests/locking.cjs
node tests/motion.cjs
python scripts/package.py
node tests/browser.cjs 盒型工作台.html
node tests/interaction.cjs 盒型工作台.html
```

`tests/results/` 收集测试报告与分镜。`tests/link.ps1` 仅用于装有 Illustrator 的 Windows 实机，使用临时文档检查取图与关联保护。提交规范见 [AGENTS.md](AGENTS.md)。
