# R27 整板重新布线（2026-12-22）

增加 LCD 复位下拉 R120，更正马达器件记录，按网络类别重新布线。完整说明见 `docs/topics/r27.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R27.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `schematic.py` | 原理图修改 |
| `lay27.py` | 网络类别与线宽、R120 位置、电源层规则 |
| `wire.py` | 布线入口，调用 `tools/eda/route_fine.cpp` |
| `routes-raw.json.gz` | 选用的布线结果 |
| `polish.py` | 收尾：整理路径、按类别定宽、散热与缝合过孔、泪滴、独立校验 |
| `export.py` | 布局计划与写入参数 |
| `plan-r27.json`、`routes.json`、`moves-r27.csv` | 布局计划、最终走线、器件变动 |
| `drc-r27.json`、`reports/` | DRC、走线质量、总线时序、射频、供电电阻、编辑器截图 |

```sh
export PYTHONPATH=<shapely, numpy>                         # P：按 drafts/R26/NOTES.md 生成的 R26 文件夹工程
python3 drafts/R27/schematic.py $P && bash drafts/R26/sync.sh $P
gunzip -c drafts/R27/routes-raw.json.gz > /tmp/raw.json
python3 drafts/R27/polish.py /tmp/raw.json drafts/R27/routes.json drafts/R27/r27
python3 drafts/R27/export.py plan && python3 drafts/R27/export.py args /tmp/args.json $P
tools/eda/route_build.sh $P drafts/R27/plan-r27.json /tmp/args.json /tmp/anet-r27 YaKa-v4.0-R27
python3 tools/eda/route_quality.py drafts/R26/routes.json drafts/R27/routes.json
```

重新搜索布线时运行 `wire.py`，并以 `--load` 分段续算。搜索按时间限额进行，结果随计算机而异；选用的结果已存为 `routes-raw.json.gz`。
选用结果的末段参数：`--bend 0.6`，`ROUTE_ISLAND=12`，`ROUTE_WIDE=1.0`，`ROUTE_WIDE_X=29`。
