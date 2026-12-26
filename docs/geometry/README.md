# 几何基准与检查边界

## 按输出链路定位

| 核对点 | 依据 | 检查入口 |
| --- | --- | --- |
| 刀模形状 | `panel/engine.js` 保留既有绘图计算。`paper.js` 的 `B.svg` 用于校对原始几何，`drafting.js` 的 `drawingSVG` 包含生产标注。 | `verify.cjs`、`catalog.cjs`、`drafting.cjs` |
| 贴图和曲面 | 同一张展开稿的毫米坐标和 UV 供裁切、软袋和三维折片使用。改相机、材质或折叠进度时复核取样点。 | `formed.cjs`、`interaction.cjs`、`products.cjs` |
| 运动 | 保留 V3.1 刀线和真实开孔。看对孔、斜插、回弹时的根部连接、左右镜像和不同盖底。 | `motion.cjs`、`locking.cjs`、`contact.cjs` |
| 扩展动作 | 本机 `refs.json` 提供刀模，`rigs.json` 提供折叠数据。检查实际匹配数量。每一次等比缩放都应保持刀线与折轴关系。 | `rigs.cjs`、`rig-contact.cjs` |
| 宿主与输出 | 在同一尺寸、方向、出血和标注条件下核对 AI 画板、矢量路径、SVG 和展开预览。 | `drafting.cjs`、`illustrator.ps1`、`protection.ps1` |

在根目录运行 `node scripts/check.cjs --geometry`。这组命令不操作 Illustrator。独立版与宿主分别按[验收方案](../plans/acceptance.md)检查。

## 如何读报告

交叉报告位于 `tests/results/折叠交叉复查.md`。先核对本次是否执行了 `rig-contact.cjs`，避免引用旧结果。按报告中的款式、折片和进度，从侧面、底面与斜视角复查。0.1、0.5、3 mm 指筛查采样间距，不能当作穿透深度。

采样无法覆盖任意纸厚、共面叠层、每个连续时刻或自定义开窗。对位即停、仅预折、分件预览等限制要随交付说明保留。纸材回弹、承重和量产公差需要实际打样。

### 需要单独说明的款式

- 156410 的两段压痕之间缺少插口刀线，预览停在盖舌对位。交叉筛查只覆盖到该位置，穿扣未验证。需要复核原图，不能自行补刀线。
- 112030、112031 的心形盖片停在穿扣前。复查时看清底部合拢与盖片穿扣的区别，实际穿扣方法需用实样确认。
