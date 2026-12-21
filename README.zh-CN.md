<!-- GitHub 每个仓库只渲染一个 README。README.md 与 README.zh-CN.md 须同步更新。 -->
<p align="right">
  <a href="./README.md" hreflang="en">English</a> | <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r17-overview.png" alt="ANet Card PCB R17 三维模型与正面" width="100%"></a>
</p>

<p align="center">
  <strong>ANet Card 主板：屏幕居中、十字键在左、A/B 在右的掌机式布局。</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="修订 R17" src="https://img.shields.io/badge/revision-R17-E93024?style=flat-square"></a>
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img alt="项目站点" src="https://img.shields.io/badge/site-GitHub%20Pages-0D0D0F?style=flat-square"></a>
  <a href="docs/index.rst"><img alt="文档" src="https://img.shields.io/badge/docs-Sphinx-0D0D0F?style=flat-square"></a>
  <img alt="嘉立创EDA专业版 4.1" src="https://img.shields.io/badge/JLCEDA%20Pro-4.1-3A3F47?style=flat-square">
  <img alt="ESP32-S3R8" src="https://img.shields.io/badge/MCU-ESP32--S3R8-3A3F47?style=flat-square">
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/">布局查看器</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads">下载</a> ·
  <a href="#布局">布局</a> ·
  <a href="#迭代流程">迭代流程</a> ·
  <a href="#文档">文档</a>
</p>

# ANet Card PCB

**ANet Card PCB** 维护 [ANet Card](https://github.com/ANetResearch/ANetCard) 的主板（YaKa v4.0）及生成其布局的工具链。主板采用掌机式横向布局：屏幕位于正面中部，十字键在左，A/B 在右，SELECT/START 位于屏幕下方并对齐屏幕中轴。工程以嘉立创EDA专业版格式（`.epro2`）保存。每一轮修订都从交付的原始工程无头重新生成，经编辑器原生 DRC 校验后发布到[项目站点](https://anetresearch.github.io/ANetCardPCB/)，站点提供 WebGL 三维模型（器件按封装参数重建，按键为官方 AGB 导电胶与按键帽）、在线布局查看器与工程下载。

## 最新动态

- **2026-12-21** · 修订 **R17**：参照已验证的 V3（ESP32-C6）板重新布局。WS2812B 灯链 LED7～LED3 回到屏幕下方一排（间距 4.00 mm，距模组下沿 4.41 mm，以屏幕中轴居中）；单颗 LED1 位于正面右上角；充电指示灯 LED2 回到背面 USB-C 旁。主控 U1 移到背面右侧、紧邻天线（9.1 mm，R16 为 48.7 mm），九个匹配器件位于 LNA_IN 与馈点之间、距馈点约 6 mm 以内，晶振距 U1 5.8 mm。屏幕位置不变；十字键下移 1.50 mm；A/B 不动：精确间距搜索表明再上移 0.10 mm 胶垫即碰到屏幕右下角。滚轮沿右边上移 1.50 mm。站点三维模型现可在 Firefox 中载入。
- **2026-12-21** · 修订 **R16**：屏幕回到原始工程高度附近（模组中心 (47.75, 32.25) mm，较原始工程高 0.50 mm；R15 为 11.61 mm），较板中心右移 4.95 mm。A/B 按 GBA 习惯改为 A 在右上（SW4 旋转 10°，两键连线 29.1°）。十字键、A/B 与 SELECT/START 按官方 AGB 胶垫外形避让，位置由正面栅格搜索确定。滚轮沿右边上移 11.25 mm；主控及其外围器件整组移到屏幕上方。站点三维模型改为按封装尺寸显示器件，并加入官方 AGB 导电胶与按键帽。
- **2026-12-21** · 修订 **R15**：PCB 与 V4 原理图同步（器件由 286 个变为 308 个）；屏幕右移 2.00 mm、高度不变，SELECT/START 对齐屏幕中轴 X = 44.799 mm，背面机械件按 R13 装配模型定位；删除 V3 覆铜、区域与内电层分割；其余 160 个器件自动放置。尚未布线。

## 下载

| 文件 | 内容 |
|---|---|
| [`YaKa-v4.0-R17.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R17.epro2) | V4 原理图与 R17 布局，可在嘉立创EDA专业版 4.1 及以上版本中直接打开。 |
| [`plan-r17.json`](drafts/R17/plan-r17.json)、[`moves-r17.csv`](drafts/R17/moves-r17.csv) | 全部器件的坐标；R17 移动的器件及锚定器件的定位依据。 |
| [`YaKa-v4.0-R16.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R16.epro2)、[`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | 此前的修订，保留供比对。 |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | 交付的原始工程：V4 原理图，PCB 为 V3 布局，两者尚未同步。 |

SHA-256 校验值见站点的[下载一节](https://anetresearch.github.io/ANetCardPCB/#downloads)。

## 布局

| 项目 | R17 |
|---|---|
| 板框 | 85.598 × 53.975 mm，4 层，左上角 45° 倒角 |
| 屏幕 | 模组中心 (47.75, 32.25) mm，与 R16 相同：较原始工程高 0.50 mm，较板中心右移 4.95 mm |
| A/B | SW4 位于 (71.25, 13.5) mm，旋转 10°：A（WAKE_A）在右上。已在极限位置：再上移 0.10 mm 即碰到屏幕右下角，右侧贴近板边 |
| 十字键 | SW1 位于 (15.35, 17.5) mm，保持正向，较 R16 下移 1.50 mm：距屏幕 0.38 mm，距 SCREW3 螺帽 0.52 mm |
| SELECT/START | 触点组中心位于屏幕中轴 X = 47.75 mm |
| 指示灯 | WS2812B 灯链 LED7～LED3 一排，Y = 18.145 mm，X = 39.75～55.75 mm（同 V3）；LED1 位于右上 (78.5, 44.0) mm；充电指示灯 LED2 位于背面 USB-C 旁 |
| 射频 | U1 位于背面 (76.4, 10.4) mm，距天线 9.1 mm；匹配链距馈点约 6 mm 以内；晶振距 U1 5.8 mm；天线周围 0.8 mm 两面不放其他器件 |
| 右边缘 | 滚轮中心 (81.75, 30.75) mm，较 R16 上移 1.50 mm；喇叭与 NFC 插座位于 U1 上方 |
| 背面 | 电池 60.5 × 32.5 mm 与喇叭 35 × 20 mm 区域内不放器件；TF 卡座与耳机插座开口朝上边 |
| 其余器件 | 外围器件按 R15 确定所属 IC 并随之放置；其余器件经合法化放置 |
| 按键 | 官方 AGB 导电胶（外形取自封装禁布区）、十字帽、A/B 帽与一体式 SELECT/START |
| DRC | 760 项：未布线连接 757；SW2 封装内部 2；圆形 SCREW3 螺帽的方形包围盒 1 |

坐标单位为毫米，原点位于板框左下角，X 向右、Y 向上。

## 迭代流程

1. 从站点下载当前修订。
2. 在嘉立创EDA专业版中编辑，导出 `.epro2`。
3. 将文件提交到 `incoming/` 目录，或附在 Issue 中，并说明修改意图。
4. 工具链与当前修订做语义比对，把修改并入布局计划，从原始工程重新生成修订，执行 DRC 并更新站点。

重新生成修订需要 Linux 上的嘉立创EDA专业版客户端与虚拟显示：

```sh
python3 drafts/R17/make_plan.py
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R17/plan-r17.json drafts/R17/cleanup-r17.json out YaKa-v4.0-R17
python3 tools/site/build_site.py --out build/site
```

## 仓库结构

| 路径 | 内容 |
|---|---|
| `original/` | 交付的原始工程及其 SHA-256，不做修改。 |
| `design/` | 当前修订的 `.eprj3` 文件夹工程，便于逐文件查看。 |
| `drafts/R17/` | 当前修订：按键搜索、生成脚本、布局计划、清理清单、机械区域、导出的工程、DRC 报告与说明。 |
| `drafts/R16/`、`drafts/R15/` | 此前的修订，保留供比对；R17 的按键搜索引用 R16 的正面布局搜索。 |
| `drafts/R14/` | 已废止的工具链验证草案，保留作记录。 |
| `tools/eda/` | 离线读取、几何、合法化与渲染（Python）；无头编辑器脚本（JavaScript）；`build.sh`。 |
| `tools/site/`、`site/` | 站点生成脚本、三维模型数据生成脚本、STL 转换脚本、模板与静态资源（three.js r170 随站点发布于 `site/static/vendor/three`；AGB A/B 帽网格位于 `site/static/models`）。 |
| `docs/` | Sphinx 文档。 |

## 文档

文档使用 Sphinx 与 Read the Docs 主题编写，入口为 [docs/index.rst](docs/index.rst)：

- [项目概览](docs/intro/overview.rst)、[下载与打开工程](docs/intro/download.rst)、[迭代流程](docs/intro/workflow.rst)
- [布局目标与机械约束](docs/topics/layout.rst)、[R17 设计说明](docs/topics/r17.rst)、[R16 设计说明](docs/topics/r16.rst)、[R15 设计说明](docs/topics/r15.rst)
- [工程文件格式](docs/topics/file-format.rst)、[布局合法化](docs/topics/placement.rst)、[无头编辑器](docs/topics/headless.rst)、[项目站点](docs/topics/site.rst)
- [工具参考](docs/reference/tools.rst)、[设计规则](docs/reference/rules.rst)、[修订记录](docs/news.rst)

本地构建：`pip install -r docs/requirements.txt`，然后 `make -C docs html`。

## 许可

设计文件以 [CC BY-SA 4.0](LICENSE) 发布。十字键、A/B 与 SELECT/START 的触点几何参考 [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB)（CC BY-SA 4.0）。`tools/` 下的代码与站点生成器以 [Apache-2.0](tools/LICENSE) 发布；随站点发布的 three.js 采用 MIT 许可证。署名信息见 [NOTICE](NOTICE)。
