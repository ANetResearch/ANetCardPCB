# R26 审计修改（2026-12-22）

落实审计中的 S1、S3、S5 与 P1～P4。完整说明见 `docs/topics/r26.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R26.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `schematic.py` | 原理图修改 |
| `sync.sh` | 由原理图更新 PCB 并保存 |
| `board.py` | 新器件与移动器件的位置、局部改线、散热过孔、写入参数 |
| `plan-r26.json`、`routes.json`、`moves-r26.csv` | 布局计划、最终走线、移动清单 |
| `drc-r26.json`、`reports/` | DRC、总线时序、射频检查、编辑器截图 |

```sh
export PYTHONPATH=<shapely, numpy>
python3 drafts/R25/pullup.py base $P                       # P：R21 .eprj3 文件夹工程的副本，位于临时目录
python3 drafts/R26/schematic.py $P && bash drafts/R26/sync.sh $P
python3 drafts/R26/board.py route drafts/R26/routes.json drafts/R26/plan-r26.json
python3 drafts/R26/board.py args /tmp/args.json $P
tools/eda/route_build.sh $P drafts/R26/plan-r26.json /tmp/args.json /tmp/anet-r26-out YaKa-v4.0-R26
```
