# R21 布局（2026-12-22）

在 R20 计划上移动 11 个器件，使背面三个插座前方的插头净空均不小于 5 mm：喇叭 5.19 mm，电池 5.33 mm，NFC 5.75 mm。
PCB 尚未布线。完整说明见 `docs/topics/r21.rst`，布局原则见 `docs/topics/r20.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R21.epro2` | 导出的工程（嘉立创EDA专业版 4.1.128） |
| `make_plan.py` | 移动清单 `MOVES` 与插头净空检查；引用 `drafts/R20` 的框架与检查 |
| `plan-r21.json`、`moves-r21.csv`、`summary-r21.json` | 布局计划、相对 R20 的移动清单、净空与间距 |
| `route-r21.json` | 试布线结果 |
| `r21-front.svg`、`r21-back.svg` | 正反面设计图 |
| `zones.json`、`cleanup-r21.json`、`drc-r21.json`、`reports/` | 机械区域、清理清单、DRC 记录、构建报告 |

```sh
PYTHONPATH=<shapely> python3 drafts/R21/make_plan.py --out drafts/R21 --render drafts/R21/r21
WORK=/tmp/anet-r21 tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R21/plan-r21.json drafts/R21/cleanup-r21.json /tmp/anet-r21-out YaKa-v4.0-R21
```
