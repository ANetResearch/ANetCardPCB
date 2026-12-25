# R30 NFC 与姿态中断接至主控（2026-12-25）

依据使用流程复核：U13（PN532）的 IRQ 接至 GPIO3，U15（QMI8658A）的 INT2 接至 GPIO20。不增加器件，物料清单同 R29。完整说明见 `docs/topics/r30.rst`，接口表见 `docs/reference/pinout.rst`。

| 文件 | 内容 |
|---|---|
| `YaKa-v4.0-R30.epro2` | 已布线的工程（嘉立创EDA专业版 4.1.128 导出） |
| `schematic.py` | 原理图修改：两条连线、网名、图页说明；PCB 中的网名同步更改 |
| `port_sheet.py`、`ports.svg`、`system.svg` | 接口速查与系统架构图页的生成脚本与图片 |
| `lay30.py` | R30 的器件位置与网络，供布线与检查脚本使用 |
| `board.py` | 以 R29 的走线为底逐条改动，并以间距引擎校验 |
| `export.py` | 布局计划与写入参数 |
| `checks.py`、`records.py` | 时序、射频、供电与走线质量检查；与 R29 逐条比较并生成检查记录 |
| `plan-r30.json`、`routes.json`、`moves-r30.csv` | 布局计划、最终走线、器件变动（C99、R116、C10） |
| `bom-smt.csv`、`assembly.csv` | 贴片物料清单、另装清单，同 R29 |
| `drc-r30.json`、`reports/` | DRC、ERC、端点表、与 R29 的比较、制造规范、总线时序、射频、供电与走线质量、编辑器截图 |

```sh
export PYTHONPATH=<shapely, numpy>:tools/eda:drafts/R27      # P：R29 的文件夹工程（提交 551a9e1 中的 design/YaKa v4.0 的副本），位于临时目录
python3 drafts/R30/schematic.py $P && bash drafts/R26/sync.sh $P
python3 drafts/R30/board.py drafts/R30/routes.json
python3 drafts/R30/export.py plan && python3 drafts/R30/export.py args /tmp/args.json $P
tools/eda/route_build.sh $P drafts/R30/plan-r30.json /tmp/args.json /tmp/anet-r30 YaKa-v4.0-R30       # 输出中的 project 即下一步的工程
bash drafts/R29/finish.sh <project> /tmp/anet-r30 YaKa-v4.0-R30 images
python3 drafts/R30/checks.py && python3 drafts/R30/records.py /tmp/anet-r30
python3 tools/eda/jlc_dfm.py drafts/R30/YaKa-v4.0-R30.epro2 --json drafts/R30/reports/jlc-dfm.json
python3 tools/eda/pin_names.py drafts/R30/YaKa-v4.0-R30.epro2 --json drafts/R30/reports/pin-names.json --rst docs/reference/pinout.rst
```
