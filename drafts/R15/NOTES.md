# R15 布局（2026-12-21）

R15 是第一个按 V4 原理图完成器件布局的修订：PCB 与原理图同步，器件已就位，尚未布线。
完整说明见 `docs/topics/r15.rst`，在线查看与下载见 https://anetresearch.github.io/ANetCardPCB/ 。

## 文件

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R15.epro2` | 导出的工程（嘉立创EDA专业版 4.1.128） |
| `make_plan.py` | 生成布局计划：锚定表、马达搜索、合法化、例外 |
| `plan-r15.json` | 308 个器件的坐标、旋转与所在层（mm，原点在板框左下角） |
| `moves-r15.csv` | 本轮移动的 174 个器件：上一修订位置、新位置、位移与依据 |
| `summary-r15.json` | 计划摘要：锚定器件、剩余冲突、例外 |
| `zones.json` | 机械区域（电池、喇叭）与板边器件 |
| `cleanup-r15.json` | 删除的 V3 覆铜、区域、内电层分割线、丝印文字与填充 |
| `drc-r15.json` | 编辑器 DRC 计数、说明与非布线项明细 |
| `reports/` | 构建各步骤的报告与编辑器截图 |

## 复现

```sh
python3 drafts/R15/make_plan.py --shift 2.0
WORK=/tmp/anet-r15 tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R15/plan-r15.json drafts/R15/cleanup-r15.json /tmp/anet-r15-out YaKa-v4.0-R15
```

计划生成是确定的：同一输入两次运行得到相同的 `plan-r15.json`。

## 结果摘要

- 原理图同步：286 → 308 个器件（新增 51，移除 29）。
- 屏幕中心 (44.799, 43.36)，较 R13 右移 2.00 mm，高度不变；SW2 触点组中心 X = 44.799。
- 合法化 160 个器件，总位移 476.1 mm，中位数 1.66 mm，最大 21.08 mm（U12）。
- DRC 754 项：未布线 750；禁布区包围盒 2（LCD1、SW2，已列为例外）；SW2 封装内部间距 2。

## 待办

- J2 板框开槽；SW2 封装触点间距；U12 音频走线长度复核；布线与电源内电层分割；V3 遗留丝印整理。
