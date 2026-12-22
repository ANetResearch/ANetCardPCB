# R24 COB 焊盘、限流电阻与匹配网络（2026-12-22）

以 R23 的走线、丝印与脚本为基准。完整说明见 `docs/topics/r24.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R24.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `cob.py` | COB 封装、R106 与 MIC2 偏置线的修改，走线校验，写入参数 |
| `plan-r24.json`、`routes.json` | 布局计划（位置与 R23 相同）与最终走线 |
| `drc-r24.json`、`reports/`、`r24-front.svg`、`r24-back.svg` | DRC 记录、总线与射频检查、编辑器截图、走线图 |

```sh
export PYTHONPATH=<shapely, numpy>
python3 drafts/R24/cob.py base <R21 .eprj3 文件夹工程的副本>
python3 drafts/R24/cob.py route drafts/R24/routes.json drafts/R24/r24
python3 drafts/R24/cob.py args /tmp/args.json
tools/eda/route_build.sh <上述副本> drafts/R24/plan-r24.json /tmp/args.json /tmp/anet-r24-out YaKa-v4.0-R24
```
