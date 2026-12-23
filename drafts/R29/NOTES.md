# R29 网名、引脚名与采购记录更正（2026-12-23）

依据外部审核意见修改。器件位置与铜皮同 R28，丝印仅版本号改变。完整说明见 `docs/topics/r29.rst`，接口表见 `docs/reference/pinout.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R29.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `schematic.py` | 在原理图与 PCB 中同步修改网名、引脚名、COB、R106 与 LCD1 的器件记录、图页说明 |
| `port_sheet.py`、`ports.svg` | 接口速查图页的生成脚本与图片 |
| `finish.sh` | 重建铺铜，运行 ERC 与 DRC，导出工程 |
| `records.py` | 与 R28 逐条比较铜皮；生成走线数据、DRC 与 ERC 记录、物料清单 |
| `bom-smt.csv`、`assembly.csv` | 贴片物料清单、另装清单 |
| `plan-r29.json`、`routes.json`、`moves-r29.csv` | 布局计划（同 R28）、走线数据（几何同 R28）、器件变动（无） |
| `drc-r29.json`、`reports/` | DRC、ERC、端点表、与 R28 的比较、制造规范检查、编辑器截图 |

```sh
# P：R28 的文件夹工程（route_build.sh 的输出，或提交 24913a4 中的 design/YaKa v4.0 的副本），位于临时目录
python3 drafts/R29/schematic.py $P && bash drafts/R26/sync.sh $P
bash drafts/R29/finish.sh $P /tmp/anet-r29 YaKa-v4.0-R29
PYTHONPATH=<shapely> python3 drafts/R29/records.py /tmp/anet-r29
python3 tools/eda/pin_names.py drafts/R29/YaKa-v4.0-R29.epro2 --json drafts/R29/reports/pin-names.json --rst docs/reference/pinout.rst
```

ERC 可能附带 `ATTRMATCHCODE` 提示，由编辑器的器件标准化服务给出，时有时无，不属于电气检查；所列 46 个器件的记录与 R28 完全相同。
