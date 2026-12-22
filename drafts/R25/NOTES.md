# R25 I2C 上拉电阻（2026-12-22）

R11、R12 由 4.7 kΩ 改为 2.2 kΩ，原理图与 PCB 同步。布局与走线同 R24。完整说明见 `docs/topics/r25.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R25.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `pullup.py` | 在 R24 修改的基础上替换 R11、R12，更新版本丝印 |
| `plan-r25.json` | 布局计划（位置与 R24 相同）；走线数据为 `drafts/R24/routes.json` |
| `drc-r25.json`、`reports/` | DRC 记录、编辑器截图、电源切换仿真结果 |

```sh
export PYTHONPATH=<shapely, numpy>
python3 drafts/R25/pullup.py base <R21 .eprj3 文件夹工程的副本>
python3 drafts/R25/pullup.py args /tmp/args.json
tools/eda/route_build.sh <上述副本> drafts/R25/plan-r25.json /tmp/args.json /tmp/anet-r25-out YaKa-v4.0-R25
```

审计结论见 `docs/topics/audit-schematic.rst` 与 `docs/topics/audit-pcb.rst`。S1（电源切换）尚未包含在 R25 中。
