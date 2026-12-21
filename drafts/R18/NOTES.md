# R18 布局（2026-12-21）

R18 重新布局正反两面的全部器件：每颗 IC 居中，外围器件按引脚顺序排成等距直行，功能块共用基线与格点。
电池按 62 × 30 mm、喇叭按 35 × 20 mm 重新定位，引线与 2P 插座按 V3 的做法布置。屏幕、按键、灯链与板边接插件保持 R17 的位置。
PCB 与原理图同步，器件已就位，尚未布线。完整说明见 `docs/topics/r18.rst`，在线查看与下载见 https://anetresearch.github.io/ANetCardPCB/ 。

## 文件

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R18.epro2` | 导出的工程（嘉立创EDA专业版 4.1.128） |
| `frame.py` | 机械框架：电池、喇叭、引线与插头空间、插座、滚轮、马达、MIC1、COB |
| `tidy.py` | 放置工具：按外形中心放置、按非地焊盘朝向翻转、行与格点 |
| `make_plan.py` | 生成布局计划：逐块给出位置、朝向与器件顺序；`island()` 按引脚顺序为 IC 排四边器件行 |
| `plan-r18.json` | 308 个器件的坐标、旋转与所在层（mm，原点在板框左下角），每个器件附定位依据 |
| `moves-r18.csv` | 相对 R17 移动的 287 个器件：R17 位置、新位置、位移与依据 |
| `summary-r18.json` | 计划摘要：电池与喇叭、功能块、主要 IC 位置、豁免项、剩余冲突 |
| `zones.json` | 机械区域（电池 62 × 30、喇叭 35 × 20）与板边器件 |
| `cleanup-r18.json` | 删除的 V3 覆铜、区域、内电层分割线、丝印文字与填充（与 R17 相同） |
| `drc-r18.json` | 编辑器 DRC 计数、说明与非布线项明细 |
| `reports/` | 构建各步骤的报告与编辑器截图 |

## 复现

```sh
PYTHONPATH=<shapely> python3 drafts/R18/make_plan.py --out drafts/R18            # 生成计划
PYTHONPATH=<shapely> python3 drafts/R18/make_plan.py --render /tmp/r18 --labels  # 可选：带位号的设计图
WORK=/tmp/anet-r18 tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R18/plan-r18.json drafts/R18/cleanup-r18.json /tmp/anet-r18-out YaKa-v4.0-R18
```

## 结果

- 电池 X 9.0～71.0、Y 0.5～30.5（较 R17 电池区左移 2.25 mm）；电池插座 POWER 在电池左端上方 3.66 mm（同 V3）。
- 喇叭 X 24.5～59.5、Y 33.5～53.5；引线中心 Y = 36.5，沿 TF 卡座下方进入右上角喇叭插座。
- 屏幕上方五颗 IC 同在 Y = 47.30，编解码器 U10 在屏幕中轴 X = 47.75。
- U1 背面 (74.99, 9.59)，距天线 8.4 mm，LNA_IN 至馈点 5.7 mm；匹配链全部在背面，距馈点 5.3 mm 以内；
  晶振距 U1 7.8 mm；Flash 移到背面，距 U1 11.9 mm。
- 正面 214、背面 94；相对 R17 移动 287 个，换面 86 个；除 USB-C、LED2、SW4 与马达外全部正交。
- 离线检查除 SCREW3 包围盒一项（同 R17）外无冲突；导出工程与计划逐器件一致。
- DRC 755 项：未布线连接 752（742 个贴片焊盘、5 个通孔焊盘、4 处内电层、1 个过孔）；SW2 封装内部间距 2；SCREW3 包围盒 1。

## 待办

- MIC 差分线较长（ADC 在屏幕上方）：成对走线并包地。
- EN 的 RC 距 EN 引脚约 3.6 mm。
- 外壳：滚轮侧窗按轮心 Y = 30.00；电池与喇叭引线槽按机械框架预留。
- SW2 封装间距 0.147 mm（规则 0.152 mm）。
