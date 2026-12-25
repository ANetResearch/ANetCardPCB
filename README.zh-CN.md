<!-- GitHub 每个仓库只渲染一个 README。README.md 与 README.zh-CN.md 须同步更新。 -->
<p align="right">
  <a href="./README.md" hreflang="en">English</a> | <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/"><img src="assets/readme/r30-overview.jpg" alt="ANet Card PCB R30 三维渲染与正面" width="100%"></a>
</p>

<p align="center">
  <strong>ANet Card 主板：屏幕居中、十字键在左、A/B 在右的横向布局。</strong>
</p>

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#downloads"><img alt="修订 R30" src="https://img.shields.io/badge/revision-R30-E93024?style=flat-square"></a>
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
  <a href="#文档">文档</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/card/">海外页面</a> ·
  <a href="https://anetresearch.github.io/ANetCardPCB/launch/">宣发</a>
</p>

# ANet Card PCB

**ANet Card PCB** 维护 [ANet Card](https://github.com/ANetResearch/ANetCard) 的主板（YaKa v4.0）及生成其布局的工具链。主板采用横向布局：屏幕位于正面中部，十字键在左，A/B 在右，SELECT/START 位于屏幕下方并对齐屏幕中轴。工程以嘉立创EDA专业版格式（`.epro2`）保存。每一轮修订都从交付的原始工程无头重新生成，经编辑器原生 DRC 校验后发布到[项目站点](https://anetresearch.github.io/ANetCardPCB/)，站点提供 WebGL 三维模型（器件按封装参数重建，按键为官方 AGB 导电胶与按键帽）、在线布局查看器与工程下载。

> **状态与说明。** 整机图片为三维渲染。第四代主板与外壳已完成设计，尚未制作样件，外观与规格以实物为准。Game Boy Advance 与 GBA SP 是任天堂的商标，此处仅说明按键零件的来源；本项目与任天堂没有关联。本设备尚未取得无线电与安全认证，目前不供销售。

## 最新动态

- **2026-12-25** · 修订 **R30**：NFC 芯片 U13 的 IRQ 接至 GPIO3，姿态传感器 U15 的 INT2 接至 GPIO20。事件由中断通知，固件不再以 I2C 轮询，主控深度睡眠时也可由二者唤醒。不增加器件：C99 掉头并右移 0.83 mm，R116 原位掉头，C10 左移 0.10 mm，其余位置不变。固件须先将 GPIO19 与 GPIO20 由片内 USB 改为普通输入；无源标签不能唤醒掉电的 PN532，待机时识别标签须使用芯片的自动轮询。未连接 0，编辑器 DRC 13 项，没有新增。结果尚未经过实物验证。
- **2026-12-25** · **海外页面**：提供[英语](https://anetresearch.github.io/ANetCardPCB/card/en/)、[法语](https://anetresearch.github.io/ANetCardPCB/card/fr/)与[西班牙语](https://anetresearch.github.io/ANetCardPCB/card/es/)版本，含整机的实时三维模型、48 秒影片、开发进度与等候名单。页面不使用 cookie，也不从其他服务器加载内容。页面源文件与名单服务在 `launch/site/` 中。
- **2026-12-24** · **宣发素材**：[活动页](https://anetresearch.github.io/ANetCardPCB/launch/)提供 21 部影片的 210 个版本、453 张海报、186 篇中英文文案、说明书、人生卡片制作工具，以及完整的宣发计划与投放排期。母版见 [Release](https://github.com/ANetResearch/ANetCardPCB/releases/tag/launch-2026-12)，制作工具见 `launch/studio/`。外壳 E4 背面与“拼色”“座舱”两种外观的印字改为 PERSONAL AGENT TERMINAL，结构不变。
- **2026-12-23** · 修订 **R29**：更正滚轮两相的网名：A 相接 GPIO48，B 相接 GPIO47，连线不变。统一原理图引脚命名，U1 的 10 个引脚同时标出 GPIO 号，低有效的复位网络以 _N 结尾，并更正接口速查图页。COB 的采购记录由排针改为软灯丝，限流电阻 R106 由 2.2 Ω 改为 3.3 Ω。新增贴片物料清单、另装清单与接口表。器件位置与铜皮同 R28，未连接 0，编辑器 DRC 13 项。按 R28 网名编写的固件须对调滚轮两相。结果尚未经过实物验证。
- **2026-12-23** · 外壳 **E4**，配套 R28 主板，取代 E3：GBA SP 的 A/B 键按 CAD 模型与拆解照片重新核对，帽径 8.0 mm，含键帽厚 12.9 mm；机身增加定位筋，键帽不会转动或装反。键帽总高仍须以实物核对。站点首页增加[产品规格图](https://anetresearch.github.io/ANetCardPCB/#spec)。尚未制作样件。
- **2026-12-23** · 外壳 **E3**，配套 R28 主板，取代 E2：A 面与中框一体，侧面无接缝；B 面为一整块平板，默认十字光。11 种外观，其中 6 种只更换 UV 打印文件；3 套按键，默认采用 GBA SP 的 A/B 键与 GBA 导电胶，SP 键尺寸按照片估算。[外壳浏览器](https://anetresearch.github.io/ANetCardPCB/enclosure.html)增加测量工具。尚未制作样件。
- **2026-12-22** · 修订 **R28**：主控四周与电源切换区重新优化：两区短于 0.3 mm 的线段由 76、59 段降至 30、32 段，换层过孔由 101、66 个降至 91、55 个。L16 供电走线以 1.0 mm 为主，空间不足处为 0.5 mm。按嘉立创公布的工艺数据核对制造与贴片要求，丝印最小字高提高到 1.0 mm。原理图与器件位置不变，未连接 0，编辑器 DRC 13 项。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R27**：整板重新布线：线宽按网络类别固定，由 59 种减为 8 种，走线段由 3799 降至 2381，短于 0.3 mm 的线段由 1045 降至 242，常规过孔统一为 0.50 / 0.30 mm。增加 LCD 复位下拉 R120，马达器件记录更正为 MT0720。器件 313 个，位置不变，4 层，未连接 0，编辑器 DRC 由 50 项降至 14 项。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R26**：修正电源切换电路：拔掉 USB 后电池开关正常导通（Q5 栅极改接 VBUS，增加泄放电阻 R117，C130 改为 1 µF）。滚轮按压接至 GPIO19。Flash 与 NFC 电容移近引脚，增加稳压与 NFC 芯片的散热过孔，功放旁增加第二处地连接。器件 312 个，4 层，未连接 0，编辑器 DRC 50 项。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R25**：I2C 上拉电阻 R11、R12 由 4.7 kΩ 改为 2.2 kΩ，估算上升时间由 187～331 ns 降至 88～155 ns，满足 400 kHz 的 300 ns 上限。原理图与 PCB 同步；布局与走线同 R24，4 层，未连接 0，编辑器 DRC 50 项。结果尚未经过实物验证。[审计](https://anetresearch.github.io/ANetCardPCB/audit.html)发现电源切换电路有 1 项缺陷，已由 R26 修正。
- **2026-12-22** · 修订 **R24**：COB 灯由 2.54 mm 排针封装改为背面焊线焊盘（1.8 × 1.55 mm，2 个），取消通孔，标注 COB 与正负极。限流电阻 R106 由 47 Ω 改为 2.2 Ω，COB 按 3 V 计电流约 127 mA，不超过 250 mA。更正 R23 在该处误标的 MOTOR。MIC2 偏置线移出天线匹配网络。其余布局与走线不变；4 层，未连接 0，编辑器 DRC 50 项。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R23**：绘制耳机插座 J2 的板框开槽（6.30 × 14.5 mm），整理丝印。喇叭两端间隙均为 0.96 mm，与其他器件不小于 1.0 mm。LCD 时钟与数据长度差 0.24 mm，TF 由 49.3 mm 降至 7.94 mm，满足 60 MHz 的时序要求。射频馈线改为 0.32 mm（49.9 Ω），天线净空扩大到 6.3 × 4.0 mm。全板重新布线，4 层，未连接 0；编辑器 DRC 50 项。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R22**：全板布线完成。4 层，未连接 0；走线约 4.69 m，过孔 869 个，泪滴 407 个，拐角为 45°。USB 主段差分长度差 0.013 mm；射频馈线为 50 Ω 微带，换层 1 次；地平面完整，模拟地单点接地。为布线微调 25 个器件，屏幕、按键、插座与电池不变。编辑器 DRC 由 745 项降至 77 项，走线、过孔、泪滴与覆铜没有间距违规。结果尚未经过实物验证。
- **2026-12-22** · 修订 **R21**：背面三个插座前方各留不小于 5 mm 的插头净空（喇叭 5.19 mm、电池 5.33 mm、NFC 5.75 mm）。喇叭插座上移 0.60 mm，滚轮下移 1.60 mm，电池插座向左上移动；共移动 11 个器件，其余与 R20 相同。
- **2026-12-22** · 修订 **R20**：以能够布线为首要目标重新布局。细间距芯片与外围器件之间留约 0.95 mm 扇出通道，行列整齐对称，槽位按连线长度与交叉数优化。新增试布线工具，4 层板上完成 97.4% 的连接（R19 为 90.7%，已验证的 V3 为 99.7%）；6 层结果接近，维持 4 层。主控旋转 90°，Flash 引脚正对 Flash。NFC 插座开口方向不变，距电池增至 5.75 mm。
- **2026-12-22** · 修订 **R19**：正面优先。ESP32-S3 主控移到正面屏幕右侧，晶振距封装 0.65 mm、Flash 距封装 2.35 mm，片端匹配网络位于滚轮两定位孔之间，经约 26 mm 的 50 Ω 馈线连接仍在背面馈点旁的天线端匹配网络。除必须贴近背面接插件的器件外全部放在正面：正面 247、背面 61（R18 为 214 与 94），33 个器件由背面移到正面，没有器件移到背面。电池（X 10.0～72.0 mm）与喇叭四周设 1.0 mm 空白安全区，距电池 3.0 mm 以内的背面只放 0402 级低矮器件，电池存在公差时也不会顶高后盖。插片式 3.5 mm 耳机插座在正面的本体区域及其外 1.0 mm 不放器件。PN532 移到十字键与 SELECT/START 之间。离线检查现将 U1 散热焊盘中的贯通过孔按通孔处理。屏幕、按键与灯链保持 R18 的位置。
- **2026-12-21** · 修订 **R18**：正反两面逐块重新布局。每颗 IC 居中，外围器件按引脚顺序排成四边等距直行（0.85 mm，内端对齐），功能块共用基线与格点；除 USB-C、充电指示灯、A/B 与马达外全部正交放置。屏幕上方五颗 IC 同一基线，编解码器位于屏幕中轴；电源 MOSFET 按 4.6 mm 等距排成两行；NFC 两路发射匹配网络左右镜像；TF 卡座 ESD 与卡座引脚一一对齐。电池按实物 62 × 30 mm 定位，较 R17 电池区左移 2.25 mm，引线由左端向上插入电池插座（同 V3）；喇叭按 35 × 20 mm 定位，2 mm 引线由 +X 端距下沿 3 mm 处水平引出，沿 TF 卡座下方进入右上角喇叭插座。天线匹配链全部移到背面，距馈点 5.3 mm 以内。屏幕、按键与灯链保持 R17 的位置。
- **2026-12-21** · 修订 **R17**：参照已验证的 V3（ESP32-C6）板重新布局。WS2812B 灯链 LED7～LED3 回到屏幕下方一排（间距 4.00 mm，距模组下沿 4.41 mm，以屏幕中轴居中）；单颗 LED1 位于正面右上角；充电指示灯 LED2 回到背面 USB-C 旁。主控 U1 移到背面右侧、紧邻天线（9.1 mm，R16 为 48.7 mm），九个匹配器件位于 LNA_IN 与馈点之间、距馈点约 6 mm 以内，晶振距 U1 5.8 mm。屏幕位置不变；十字键下移 1.50 mm；A/B 不动：精确间距搜索表明再上移 0.10 mm 胶垫即碰到屏幕右下角。滚轮沿右边上移 1.50 mm。站点三维模型现可在 Firefox 中载入。
- **2026-12-21** · 修订 **R16**：屏幕回到原始工程高度附近（模组中心 (47.75, 32.25) mm，较原始工程高 0.50 mm；R15 为 11.61 mm），较板中心右移 4.95 mm。A/B 按 GBA 习惯改为 A 在右上（SW4 旋转 10°，两键连线 29.1°）。十字键、A/B 与 SELECT/START 按官方 AGB 胶垫外形避让，位置由正面栅格搜索确定。滚轮沿右边上移 11.25 mm；主控及其外围器件整组移到屏幕上方。站点三维模型改为按封装尺寸显示器件，并加入官方 AGB 导电胶与按键帽。
- **2026-12-21** · 修订 **R15**：PCB 与 V4 原理图同步（器件由 286 个变为 308 个）；屏幕右移 2.00 mm、高度不变，SELECT/START 对齐屏幕中轴 X = 44.799 mm，背面机械件按 R13 装配模型定位；删除 V3 覆铜、区域与内电层分割；其余 160 个器件自动放置。尚未布线。

## 规格

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/#spec"><img src="site/static/spec-sheet.png" alt="ANet Card 产品规格图" width="100%"></a>
</p>

重量为估算值，电池容量与续航待实测。图片为渲染图。

## 外壳

<p align="center">
  <a href="https://anetresearch.github.io/ANetCardPCB/enclosure.html"><img src="assets/readme/e4-overview.jpg" alt="外壳 E4：部分外观、背面与爆炸图" width="100%"></a>
</p>

外壳随主板生成：螺丝孔、屏幕、按键、灯、麦克风与接口的位置取自工程文件，主板更新后重新运行 `tools/case/build.sh` 即可得到配套外壳，并自动检查干涉、间隙与装入路径。结构、线束与安装顺序见[外壳说明](docs/topics/enclosure.rst)。

## 下载

| 文件 | 内容 |
|---|---|
| [`YaKa-v4.0-R30.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R30.epro2) | V4 原理图与已布线的 PCB，可在嘉立创EDA专业版 4.1 及以上版本中直接打开。 |
| [`bom-smt.csv`](drafts/R30/bom-smt.csv)、[`assembly.csv`](drafts/R30/assembly.csv) | 贴片物料清单与另装清单。 |
| [接口表](docs/reference/pinout.rst) | 主控与扩展 IO 的端口、引脚、网名与端点。 |
| [`plan-r30.json`](drafts/R30/plan-r30.json)、[`routes.json`](drafts/R30/routes.json) | 全部器件的坐标与定位依据，以及最终走线数据。 |
| [`YaKa-v4.0-R29.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R29.epro2) | 上一修订，保留供比对。 |
| [`YaKa-v4.0-R28.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R28.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R27.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R27.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R26.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R26.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R25.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R25.epro2) | 此前的修订，保留供比对；含电源切换缺陷，不应投板。 |
| [`YaKa-v4.0-R24.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R24.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R23.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R23.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R22.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R22.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R21.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R20.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R20.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R19.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R19.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R18.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R18.epro2) | 此前的修订，保留供比对。 |
| [`YaKa-v4.0-R17.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R17.epro2)、[`YaKa-v4.0-R16.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R16.epro2)、[`YaKa-v4.0-R15.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/YaKa-v4.0-R15.epro2) | 此前的修订，保留供比对。 |
| [`ProPrj_YaKa-v4.0_2026-12-21.epro2`](https://anetresearch.github.io/ANetCardPCB/downloads/ProPrj_YaKa-v4.0_2026-12-21.epro2) | 交付的原始工程：V4 原理图，PCB 为 V3 布局，两者尚未同步。 |

外壳文件（[STEP](enclosure/E4/YaKa-Case-E4-STEP.zip)、[STL](enclosure/E4/YaKa-Case-E4-STL.zip)、[丝印图稿](enclosure/E4/YaKa-Case-E4-Artwork.zip)）位于 `enclosure/E4/`。

SHA-256 校验值见站点的[下载一节](https://anetresearch.github.io/ANetCardPCB/#downloads)。

## 布局

| 项目 | R30 |
|---|---|
| 板框 | 85.598 × 53.975 mm，4 层，左上角 45° 倒角 |
| 屏幕 | 模组中心 (47.75, 32.25) mm，自 R16 起不变：较原始工程高 0.50 mm，较板中心右移 4.95 mm |
| 按键 | 自 R17 起不变：十字键 SW1 位于 (15.35, 17.5) mm；A/B SW4 位于 (71.25, 13.5) mm，旋转 10°，A 在右上；SELECT/START 位于屏幕中轴 X = 47.75 mm |
| 指示灯 | WS2812B 灯链 LED7～LED3 一排，Y = 18.145 mm，每颗灯正下方一颗去耦电容；LED1 位于右上 (78.5, 44.0) mm；充电指示灯 LED2 位于背面 USB-C 旁 |
| 构图 | 正面优先；细间距芯片四周留约 0.95 mm 扇出通道，外围器件成行（0.95～1.05 mm）；U12、U10、U11 同在基线 Y = 47.90 mm，编解码器位于屏幕中轴；除 USB-C、LED2、A/B 与马达外全部正交 |
| 布线 | 4 层，未连接 0；走线 2256 段、过孔 805 个、泪滴 974 个；信号线宽 0.127 mm，电源支路 0.254 mm，供电干线 0.50 mm（L16 为 1.0 mm）；L15 为完整地平面，L16 为 3.3 V，并设模拟地分区与电源干线 |
| 差分对 | USB 防护器件至 CH340K：25.68 与 26.1 mm，无过孔，87.8 Ω；插座一侧时延差不足 1 ps（USB 全速，位宽 83 ns） |
| 总线 | 时钟与数据最大长度差：LCD SPI 6.33 mm、TF SPI 2.60 mm（60 MHz）；I2S 19.91 mm、I2C 23.93 mm；均满足器件时序 |
| 电池 | 62 × 30 mm，X 10.0～72.0、Y 0.5～30.5 mm（背面）；四周 1.0 mm 空白安全区；3.0 mm 以内的背面只放 0402 级器件；引线由左端向上插入电池插座，插座距电池 5.34 mm |
| 喇叭 | 35 × 20 mm，与 V3 丝印框一致，X 24.31～59.31、Y 33.5～53.5 mm（背面）；两端距耳机插座与 TF 卡座均为 0.96 mm，与其他器件不小于 1.0 mm；2 mm 引线由 +X 端距下沿 3 mm 处引出，沿 TF 卡座下方进入右上角喇叭插座 |
| 主控与射频 | U1 位于正面 (71.72, 32.85) mm，旋转 90°，Flash 引脚正对上方的 Flash；晶振位于左下角，与射频线分列两侧；馈线宽 0.32 mm、49.9 Ω，长 26.4 mm，换层 1 次至匹配网络；天线净空 6.3 × 4.0 mm，全部铜层 |
| 耳机插座 | 沉板式 3.5 mm 插座 J2 位于背面，上边缘开槽 6.30 × 14.5 mm；正面开槽区及其外 1.0 mm 不放器件 |
| 右边缘 | 滚轮中心 (81.75, 28.40) mm；NFC 插座位于滚轮下方 (81.35, 16.60) mm；喇叭插座位于右上角 |
| 插头净空 | 插座端面前方：喇叭 5.19 mm，电池 5.33 mm，NFC 5.75 mm |
| 器件 | 313 个：正面 252、背面 61；位置自 R27 起不变，仅 C99、R116 与 C10 在 R30 中微调；I2C 上拉 R11、R12 为 2.2 kΩ |
| COB 灯 | 背面 2 个焊线焊盘，1.8 × 1.55 mm，间距 2.54 mm，位于 (2.27, 19.57) mm，标注正负极；限流电阻 R106 为 3.3 Ω，电流约 91～152 mA，首板实测后定值 |
| 按键配件 | 官方 AGB 导电胶（外形取自封装禁布区）、十字帽、A/B 帽与一体式 SELECT/START |
| DRC | 13 项，未连接 0；间距 5（J2 端子孔距槽边 3，SW2 封装内部 2）；差分规则 7；SCREW3 包围盒 1 |
| 制造 | 最细走线 0.127 mm，嘉立创多层板下限 0.09 mm；双面贴装，需标准型 SMT、拼板与 5 mm 工艺边，见[制造与 SMT 下单](docs/topics/manufacture.rst) |

坐标单位为毫米，原点位于板框左下角，X 向右、Y 向上。

## 迭代流程

1. 从站点下载当前修订。
2. 在嘉立创EDA专业版中编辑，导出 `.epro2`。
3. 将文件提交到 `incoming/` 目录，或附在 Issue 中，并说明修改意图。
4. 工具链与当前修订做语义比对，把修改并入布局计划，从原始工程重新生成修订，执行 DRC 并更新站点。

重新生成修订需要 Linux 上的嘉立创EDA专业版客户端与虚拟显示：

```sh
python3 drafts/R21/make_plan.py --out drafts/R21
WORK=/tmp/anet-build tools/eda/build.sh "original/ProPrj_YaKa v4.0_2026-12-21.epro2" \
  drafts/R21/plan-r21.json drafts/R21/cleanup-r21.json out YaKa-v4.0-R21
# 布线：以上一步生成的文件夹工程（位于 WORK）为基础，详见 drafts/R28、drafts/R29 与 drafts/R30 中的 NOTES.md
python3 drafts/R25/pullup.py base /tmp/anet-build/project
python3 drafts/R26/schematic.py /tmp/anet-build/project
bash drafts/R26/sync.sh /tmp/anet-build/project
python3 drafts/R27/schematic.py /tmp/anet-build/project
bash drafts/R26/sync.sh /tmp/anet-build/project
gunzip -c drafts/R28/routes-raw.json.gz > /tmp/raw.json
python3 drafts/R28/polish.py /tmp/raw.json drafts/R28/routes.json
python3 drafts/R28/export.py plan
python3 drafts/R28/export.py args /tmp/route-args.json /tmp/anet-build/project
tools/eda/route_build.sh /tmp/anet-build/project drafts/R28/plan-r28.json /tmp/route-args.json /tmp/anet-r28 YaKa-v4.0-R28
python3 drafts/R29/schematic.py $PROJECT && bash drafts/R26/sync.sh $PROJECT     # PROJECT: 上一步输出的文件夹工程
bash drafts/R29/finish.sh $PROJECT /tmp/anet-r29 YaKa-v4.0-R29 && python3 drafts/R29/records.py /tmp/anet-r29
python3 drafts/R30/schematic.py $PROJECT && bash drafts/R26/sync.sh $PROJECT
python3 drafts/R30/board.py drafts/R30/routes.json && python3 drafts/R30/export.py plan && python3 drafts/R30/export.py args /tmp/route-args.json $PROJECT
tools/eda/route_build.sh $PROJECT drafts/R30/plan-r30.json /tmp/route-args.json /tmp/anet-r30 YaKa-v4.0-R30
python3 tools/site/build_site.py --out build/site
```

## 仓库结构

| 路径 | 内容 |
|---|---|
| `original/` | 交付的原始工程及其 SHA-256，不做修改。 |
| `design/` | 当前修订的 `.eprj3` 文件夹工程，便于逐文件查看。 |
| `drafts/R30/` | 当前修订：两条中断线的原理图修改与局部走线脚本，最终走线数据，物料清单，检查记录，导出的工程与说明。 |
| `drafts/R29/` | R30 所依据的修订：网名、引脚名与器件记录的修改脚本，物料清单，检查记录，导出的工程与说明。 |
| `drafts/R28/` | R29 所依据的修订：收尾与导出脚本，最终走线数据，制造规范检查，导出的工程与说明。 |
| `drafts/R27/` | R28 所依据的修订：网络类别、布线与收尾脚本，最终走线数据，导出的工程、检查报告与说明。 |
| `drafts/R26/` | R27 所依据的修订：原理图修改、局部布局与布线脚本，导出的工程、检查报告与说明。 |
| `drafts/R25/` | R26 所依据的修订：上拉电阻修改脚本，导出的工程、检查报告与说明。 |
| `drafts/R24/` | R25 所依据的修订：COB 焊盘与走线修改脚本，最终走线数据，导出的工程、检查报告与说明。 |
| `drafts/R23/` | R24 所依据的修订：机械数据、摆位、布线、丝印与检查脚本，最终走线数据，导出的工程、检查报告与说明。 |
| `drafts/R22/`、`drafts/R21/`、`drafts/R20/`、`drafts/R19/`、`drafts/R18/`、`drafts/R17/`、`drafts/R16/`、`drafts/R15/` | 此前的修订，保留供比对；R23 以 R21 的同步工程与 R22 的布局计划为基准。 |
| `drafts/R14/` | 已废止的工具链验证草案，保留作记录。 |
| `enclosure/E4/` | 配套 R28、R29 与 R30 的外壳：STEP、STL 与丝印图稿包，网页数据与校核报告。 |
| `tools/case/` | 外壳生成、校核与网页导出脚本，零件、安装步骤与线束数据。 |
| `tools/eda/` | 离线读取、几何、合法化与渲染（Python）；无头编辑器脚本（JavaScript）；`build.sh`。 |
| `tools/site/`、`site/` | 站点生成脚本、三维模型数据生成脚本、STL 转换脚本、模板与静态资源（three.js r170 随站点发布于 `site/static/vendor/three`；AGB A/B 帽网格位于 `site/static/models`）。 |
| `launch/` | ANet Card 宣发：影片、海报、中英文文案、计划与排期、活动页，以及生成它们的制作工具。 |
| `docs/` | Sphinx 文档。 |

## 文档

文档使用 Sphinx 与 Read the Docs 主题编写，入口为 [docs/index.rst](docs/index.rst)：

- [项目概览](docs/intro/overview.rst)、[下载与打开工程](docs/intro/download.rst)、[迭代流程](docs/intro/workflow.rst)
- [布局目标与机械约束](docs/topics/layout.rst)、[原理图审计](docs/topics/audit-schematic.rst)、[PCB 审计](docs/topics/audit-pcb.rst)、[制造与 SMT 下单](docs/topics/manufacture.rst)、[外壳](docs/topics/enclosure.rst)、[R30 设计说明](docs/topics/r30.rst)、[R29 设计说明](docs/topics/r29.rst)、[R28 设计说明](docs/topics/r28.rst)、[R27 设计说明](docs/topics/r27.rst)、[R26 设计说明](docs/topics/r26.rst)、[R25 设计说明](docs/topics/r25.rst)、[R24 设计说明](docs/topics/r24.rst)、[R23 设计说明](docs/topics/r23.rst)、[R22 设计说明](docs/topics/r22.rst)、[R21 设计说明](docs/topics/r21.rst)、[R20 设计说明](docs/topics/r20.rst)、[R19 设计说明](docs/topics/r19.rst)、[R18 设计说明](docs/topics/r18.rst)、[R17 设计说明](docs/topics/r17.rst)、[R16 设计说明](docs/topics/r16.rst)、[R15 设计说明](docs/topics/r15.rst)
- [工程文件格式](docs/topics/file-format.rst)、[布局合法化](docs/topics/placement.rst)、[无头编辑器](docs/topics/headless.rst)、[项目站点](docs/topics/site.rst)
- [工具参考](docs/reference/tools.rst)、[设计规则](docs/reference/rules.rst)、[修订记录](docs/news.rst)

本地构建：`pip install -r docs/requirements.txt`，然后 `make -C docs html`。

## 许可

设计文件以 [CC BY-SA 4.0](LICENSE) 发布。十字键、A/B 与 SELECT/START 的触点几何参考 [OpenTendo-AGB](https://github.com/Redherring32/OpenTendo-AGB)（CC BY-SA 4.0）。`tools/` 下的代码与站点生成器以 [Apache-2.0](tools/LICENSE) 发布；随站点发布的 three.js 采用 MIT 许可证。署名信息见 [NOTICE](NOTICE)。
