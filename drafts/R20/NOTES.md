# R20 布局（2026-12-22）

R20 以能够布线为首要目标重新布局：细间距芯片与外围器件之间留约 0.95 mm 扇出通道，器件排成整齐对称的行列，
并以试布线工具 `tools/eda/route_check.py` 逐版验证。PCB 与原理图同步，器件已就位，尚未布线。
完整说明与数据见 `docs/topics/r20.rst`。

## 文件

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R20.epro2` | 导出的工程（嘉立创EDA专业版 4.1.128） |
| `frame.py` | 机械框架；NFC 插座远离电池 3.0 mm，电池插座左移 1.0 mm，其余同 R19 |
| `make_plan.py`、`tidy.py` | 生成布局计划：芯片位置与槽位行列由各功能块给出 |
| `slots.py`、`anneal.cpp` | 把两端器件分配到槽位：最小化连线长度与飞线交叉数，随机种子固定 |
| `plan-r20.json`、`moves-r20.csv`、`summary-r20.json` | 布局计划、相对 R19 的移动清单、摘要 |
| `route-r20.json` | 试布线对比结果 |
| `r20-front.svg`、`r20-back.svg`、`r20-route.svg` | 正反面设计图与试布线图 |
| `zones.json`、`cleanup-r20.json`、`drc-r20.json`、`reports/` | 机械区域、清理清单、DRC 记录、构建报告 |

## 复现

```sh
PYTHONPATH=<shapely> python3 drafts/R20/make_plan.py --out drafts/R20 --render drafts/R20/r20
PYTHONPATH=<shapely> python3 tools/eda/route_check.py drafts/R20/YaKa-v4.0-R20.epro2 --budget 300 --iters 150
WORK=/tmp/anet-r20 tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R20/plan-r20.json drafts/R20/cleanup-r20.json /tmp/anet-r20-out YaKa-v4.0-R20
```

试布线按时间预算停止，结果随机器速度略有差异。
