# 盒型工作台 · 项目代理约定

## 每轮改完提交一次 Git（用户长期约定）
- 每次接手先看 `git status --short --branch`、`git diff` 和 `git diff --cached`，识别用户已有的改动。不得重置、覆盖或替用户提交无关内容。
- 一次用户需求的实现、修复、说明和验证算一轮。完成且测试通过后，必须将本轮相关改动明确按路径加入暂存区，检查 `git diff --cached --stat` 和 `git diff --cached --check`，执行一次 `git commit -m "中文动词开头的简要说明"`。不要等用户再提醒；不要每保存一次文件就提交。已有他人暂存内容时，用路径限定的提交保护它；同文件有用户改动则只提交自己的区块，不能安全拆分时先询问。
- 无改动不建空提交；测试未过或 Git 被阻塞时保留现场、说明原因，不要声称完成。提交后运行 `git status --short --branch` 和 `git log -1 --oneline`，向用户报告短哈希、验证结果和未提交范围。
- 本约定只授权自动本地提交。推送、发版、改远端、改历史、强推及公开仓库均需用户另行明确授权。不得把凭据、用户图稿、原 JSX、完整反编译稿、分析数据、第三方工具、备份、构建包或测试截图加入仓库，不要 `git add .`。

## 开发与验证
- 维护源在 `panel/`，`panel/engine.js` 为现有绘图计算模块。勿运行原始脚本或整份逆向文件。保留毫米坐标和原 UV；不要通过隐藏纸片或贴色掩盖穿面。展开、贴图、3D、AI 和 SVG 的刀线须一致。修正折叠时须保留 V3.1 原刀模，不得为修复层级而增改刀线或压痕。
- 折叠改动运行 `node tests/verify.cjs`、`node tests/locking.cjs`、`node tests/motion.cjs`、`node tests/contact.cjs`，检查中间帧和多角度，不只检查 100%。
- 面板改动后运行 `python scripts/package.py`，再用 `node tests/browser.cjs 盒型工作台.html` 和 `node tests/interaction.cjs 盒型工作台.html` 检查独立版，核对压缩包。只改文档或配置则按改动范围验证。
- 实机测试只用新建临时 AI 文档，保持用户现有文档不变。更新已安装的扩展前核对文件、单独备份并验证；不要自行重启 Illustrator。
