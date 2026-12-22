# R23 耳机插座开槽、装配间隙、等长与射频修正（2026-12-22）

全板重新布线：4 层，未连接 0。完整说明见 `docs/topics/r23.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R23.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `mech.py` | 耳机插座开槽、J2 焊盘、喇叭位置与天线净空的尺寸 |
| `place.py`、`plan-r23.json`、`moves-r23.csv` | 18 个器件的摆位调整，并检查喇叭与电池间隙 |
| `config.py` | 线宽、L16 分区、天线净空、射频与晶振及 USB 的手工走线、馈线两侧的地过孔 |
| `route.py`、`routes-raw.json.gz` | 布线器入口（`tools/eda/route.cpp`）与选用的原始结果（种子 3） |
| `finish.py`、`reclock.py`、`touch.py`、`routes.json` | 收尾与 SPI 等长；缩短 TF 时钟并让开 SCREW1；消除微米级舍入并最终校验；最终走线 |
| `silk.py`、`silk.json` | 丝印、板框与 J2 封装的修改 |
| `export_args.py` | 转换为写入工程所用的参数 |
| `timing.py`、`rf_check.py`、`reports/` | 总线时序、射频与差分检查、装配间隙、编辑器截图 |
| `drc-r23.json`、`r23-front.svg`、`r23-back.svg` | DRC 记录、走线图 |

```sh
export PYTHONPATH=<shapely, numpy>
python3 drafts/R23/place.py
python3 drafts/R23/route.py --budget 60 --fix 780 --seeds 3:1.35:0.7 --out /tmp/raw.json      # 或解压 routes-raw.json.gz
python3 drafts/R23/finish.py /tmp/raw.json --out /tmp/finished.json
python3 drafts/R23/reclock.py /tmp/finished.json /tmp/reclocked.json
python3 drafts/R23/touch.py /tmp/reclocked.json drafts/R23/routes.json drafts/R23/r23
python3 drafts/R23/silk.py
python3 drafts/R23/timing.py drafts/R23/routes.json
python3 drafts/R23/rf_check.py drafts/R23/routes.json
python3 drafts/R23/export_args.py drafts/R23/routes.json /tmp/args.json
tools/eda/route_build.sh <R21 .eprj3 文件夹工程> drafts/R23/plan-r23.json /tmp/args.json /tmp/anet-r23-out YaKa-v4.0-R23
```

布线器按时间预算运行，不同机器上的重跑结果可能不同；`routes-raw.json.gz` 保存了实际采用的结果。
