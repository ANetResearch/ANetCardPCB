# R22 布线（2026-12-22）

全板布线完成：4 层，未连接 0。完整说明见 `docs/topics/r22.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R22.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `place.py`、`plan-r22.json`、`moves-r22.csv` | 为布线所做的 25 处摆位微调 |
| `config.py` | 线宽、L16 分区、天线净空、射频与晶振及 USB 的手工走线 |
| `route.py`、`routes-raw.json.gz` | 布线器入口（`tools/eda/route.cpp`）与选用的原始结果（种子 2） |
| `finish.py`、`reinforce.py`、`routes.json` | 拉直、加宽、桥接、缝合过孔、泪滴与独立校验；3.3 V 稳压器输出的并联过孔；最终走线 |
| `export_args.py` | 转换为写入工程所用的参数 |
| `drc-r22.json`、`reports/`、`r22-front.svg`、`r22-back.svg` | DRC 记录、编辑器截图、走线图 |

```sh
export PYTHONPATH=<shapely, numpy>
python3 drafts/R22/place.py
python3 drafts/R22/route.py --budget 60 --fix 780 --seeds 2:1.35:0.7 --out /tmp/raw.json      # 或解压 routes-raw.json.gz
python3 drafts/R22/finish.py /tmp/raw.json --out /tmp/finished.json
python3 drafts/R22/reinforce.py /tmp/finished.json --out drafts/R22/routes.json
python3 drafts/R22/export_args.py drafts/R22/routes.json /tmp/args.json
tools/eda/route_build.sh <R21 .eprj3 文件夹工程> drafts/R22/plan-r22.json /tmp/args.json /tmp/anet-r22-out YaKa-v4.0-R22
```

布线器按时间预算运行，不同机器上的重跑结果可能不同；`routes-raw.json.gz` 保存了实际采用的结果。
