# R16 布局（2026-12-21）

R16 把屏幕放回原始工程的高度附近，并按 GBA 习惯把 A 键放到右上；三组按键按官方 AGB 导电胶与按键帽的外形避让。
PCB 与原理图同步，器件已就位，尚未布线。完整说明见 `docs/topics/r16.rst`，在线查看与下载见
https://anetresearch.github.io/ANetCardPCB/ 。

## 文件

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R16.epro2` | 导出的工程（嘉立创EDA专业版 4.1.128） |
| `search_front.py` | 正面布局搜索：屏幕位置、十字键、A/B（含旋转）、SELECT/START 的栅格可行性搜索 |
| `make_plan.py` | 生成布局计划：锚定表、滚轮与插座重排、整组上移、合法化 |
| `plan-r16.json` | 308 个器件的坐标、旋转与所在层（mm，原点在板框左下角） |
| `moves-r16.csv` | 相对 R15 移动的 173 个器件：R15 位置、新位置、位移与依据 |
| `summary-r16.json` | 计划摘要：锚定器件、整组上移的器件、剩余冲突 |
| `zones.json` | 机械区域（电池、喇叭）与板边器件 |
| `cleanup-r16.json` | 删除的 V3 覆铜、区域、内电层分割线、丝印文字与填充（与 R15 相同） |
| `drc-r16.json` | 编辑器 DRC 计数、说明与非布线项明细 |
| `reports/` | 构建各步骤的报告与编辑器截图 |

## 复现

```sh
# 可选：重新搜索正面布局（需要 shapely 与 numpy；--move-roller 允许滚轮沿右边移动）
python3 drafts/R16/search_front.py --move-roller --ymin 31.75 --ymax 34.0 --out /tmp/front.json
# 生成计划并在无头编辑器中构建
python3 drafts/R16/make_plan.py
WORK=/tmp/anet-r16 tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R16/plan-r16.json drafts/R16/cleanup-r16.json /tmp/anet-r16-out YaKa-v4.0-R16
```

`make_plan.py` 需要 shapely（滚轮与电源开关槽孔的间距检查）。计划生成是确定的。

## 结果摘要

- 屏幕中心 (47.75, 32.25)：较原始工程高 0.50 mm（R15 为 11.61 mm），距上边 12.03 mm，较板中心右移 4.95 mm。
- 原高度 31.75 无可行解：十字键胶垫 28.9 mm、屏幕 36.5 mm 与 A/B 胶垫（最窄 19.4 mm）在 85.6 mm 板宽内无法同排，
  A/B 必须下移到屏幕右下方，与 SELECT/START、滚轮定位槽、SCREW2 争夺空间。
- 滚轮不动时屏幕至少要上移 7.00 mm；滚轮沿右边上移 11.25 mm 后，最低可行高度为 +0.50 mm。
- A/B：SW4 旋转 10°，A（WAKE_A）在右上，两键连线 29.1°；SELECT/START 中心 X = 47.75；十字键 (15.0, 19.0)。
- BOOT/RESET 移至 A/B 胶垫上方的右边缘；喇叭插座移到滚轮原位置下方，NFC 插座原位转 180°；电源开关沿左边上移 1.75 mm。
- LCD 模组外框设为正面禁放区（封装只画出排线；R15 有 16 个器件位于模组下方，原始工程中没有）。
- 原屏幕下方的 IC（U1、U4 Flash、U3、U6、U15、U16）连同外围器件整组上移 20.13 mm，再合法化与回归；U1 位于 (56.95, 45.97)。
  相对 R15 移动 173 个器件：锚定 10、整组上移后未再移动 15、合法化 148（其中 37 个按所属 IC 回归）；26 个无源器件换面。
- 晶振 U2 距 U1 9.2 mm（R15 为 7.5 mm），Flash U4 距 U1 11.5 mm；各 IC 外围器件到 IC 的距离之和 778 mm（R15 为 657 mm）。
- DRC 758 项：未布线 756；SW2 封装内部间距 2。不再有禁布区包围盒例外（R15 为 2 项）。

## 待办

- 外壳：滚轮侧窗上移 11.25 mm；按 A/B 新角度（29.1°）与位置开孔。
- J2 板框开槽；SW2 封装触点间距；布线与电源内电层分割；V3 遗留丝印整理。
- U1 至底边天线 L3 的距离由 37.6 mm 增至 48.7 mm：布线时评估射频走线，必要时把天线移到上边或右上角。
