# R28 主控四周与电源切换区优化（2026-12-22）

原理图与器件位置同 R27，只改走线与丝印。完整说明见 `docs/topics/r28.rst`，制造与下单要求见 `docs/topics/manufacture.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R28.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `routes-raw.json.gz` | 选用的布线结果 |
| `polish.py` | 收尾：在 `drafts/R27/polish.py` 基础上增加移点、L16 供电线宽规则、重复走线清理 |
| `export.py` | 布局计划与写入参数；低于 1.0 mm 的文字提高到 1.0 mm |
| `plan-r28.json`、`routes.json`、`moves-r28.csv` | 布局计划（同 R27）、最终走线、器件变动（无） |
| `drc-r28.json`、`reports/` | DRC、走线质量、区域统计、制造规范检查、总线时序、射频、供电电阻、编辑器截图 |

```sh
export PYTHONPATH=<shapely, numpy>:tools/eda:drafts/R27      # P：按 drafts/R27/NOTES.md 同步后的 R27 文件夹工程
gunzip -c drafts/R28/routes-raw.json.gz > /tmp/raw.json
python3 drafts/R28/polish.py /tmp/raw.json drafts/R28/routes.json drafts/R28/r28
python3 drafts/R28/export.py plan && python3 drafts/R28/export.py args /tmp/args.json $P
tools/eda/route_build.sh $P drafts/R28/plan-r28.json /tmp/args.json /tmp/anet-r28 YaKa-v4.0-R28
python3 tools/eda/jlc_dfm.py /tmp/anet-r28/YaKa-v4.0-R28.epro2 --json drafts/R28/reports/jlc-dfm.json
```

继续搜索时运行 `drafts/R27/wire.py --load`，环境变量：`ROUTE_REGION=1`，`ROUTE_ZONES="60,24,84,46;3,20,31,43"`，`ROUTE_WIDE=1.0`，`ROUTE_WIDE_X=0`，
`ROUTE_THIN=12,30.6,24.8,43`，`ROUTE_ISLAND=12`；参数 `--budget 0 --fix 1 --refine 180 --bend 0.6`。搜索有时间限额，结果随计算机而异；选用的结果已存档。
