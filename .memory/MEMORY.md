# 盒型工作台技术经验

接手时以 [当前待办](../LEDGER.md) 找下一步。这里只记容易重犯的问题。下面的文件名均指 `tests/` 下的检查。

| 场景 | 原因与处理 | 复查 |
| --- | --- | --- |
| 刀模改动 | 层级和变形发生在 3D。为遮住穿面而改刀线会改变实际生产文件。保留 V3.1 轮廓、压痕、毫米坐标与原 UV。 | `motion.cjs`、`drafting.cjs` |
| 插扣回弹 | 只看成盒会漏掉插入途中脱节。检查对孔、斜插、回弹，终点与根部成 90°，上下、镜像、单双扣分开看。 | `locking.cjs`、`contact.cjs` |
| 扩展刀模 | 扩展线段和动作包不入库。缺包时部分测试会正常退出。看实际加载数和跳过项，交付前运行 `--full`。 | `rigs.cjs`、`rig-contact.cjs`、`formed.cjs` |
| 同款与同尺寸 | 套准只取部分裁切线，无法分辨压痕差异。扩展收藏按原始全套线段识别。关键词能指定插向，但筛选收藏时须保留已存选项。见[识别实验](IDENTITY.md)。 | `library.cjs`、`projects.cjs`、`protection.ps1` |
| 无效输入 | 保留的旧预览只供对照。禁止以旧模型写入 AI 或导出。出血重叠时暂停同步，修复后按上次成功内容去重。 | `browser.cjs`、`interaction.cjs`、`sync.ps1` |
| 项目与图稿 | 恢复前校验数据，确认后解除旧关联。已失效的 AI 对象蒙版不能覆盖有效草稿。项目文件和草稿可含图稿。 | `projects.cjs` |
| 窄面板 | 搜索、撤销或重建表单会改变元素位置。用字段 ID、原分区和滚动偏移恢复位置。310 × 480 下主尺寸点击高度至少 30 像素。 | `appearance.cjs`、`interaction.cjs` |
| 界面与输出 | 主题只影响工作台。用相同参数逐字节对比 SVG、裁切 PNG 和折叠 PNG。模拟宿主无法证明原生对话框或真实主题事件正常。 | `appearance.cjs`、[实机验收](../docs/plans/acceptance.md) |
| 候选版本 | CEP 面板打开期间仍可运行旧代码。安装后分开核对压缩包、扩展目录和面板底部版本。先保存当前方案再重开面板。 | [实机验收](../docs/plans/acceptance.md) |
| 安装试签 | 只从已校验的 ZIP 取面板文件，避免把用户稿件一起签入。Adobe 工具能验证 ZXP 和临时展开目录。启用 CEP 调试的机器无法证明默认环境可加载。 | `package-check.py`、`installer-environment.ps1`、[试签命令](../docs/plans/installer.md) |
| 安装验收 | 签名覆盖扩展目录，安装清单、备份和独立版另存。为检查漏装和写入时的变化，先向临时用户目录安装，再对实际落盘目录验签。 | `windows-setup.cs`、[安装包验收](../docs/plans/installer.md) |
| 自动更新 | 文件摘要只能检出内容变化。先用安装器内的发布公钥验签清单，缓存恢复时重复验签与摘要检查。模拟下载通过后，另用成品 `--check-feed` 核对实际 GitHub 响应。 | `windows-updates.cs`、`updates.cjs` |
| 更新地址迁移 | 更新程序由 EXE 安装，更新 ZIP 仅含面板和独立版。更换仓库时让旧版先运行新安装包。构建时以同一常量生成下载地址和签名清单，测试独立核对请求的仓库。 | `windows-updates.cs`、[更新验收](../docs/plans/installer.md) |
| 实机坐标 | Illustrator 把新路径放到图层最前。回读时倒序取路径，按画板左上角、左右及顶部留白还原毫米坐标。锚点相同的曲线仍要对照左右手柄。 | `illustrator.ps1`、`host-smoke.jsx` |
