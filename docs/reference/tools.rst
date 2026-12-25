工具参考
========

Python 工具以普通 ``python3`` 运行，需要 numpy 与 Pillow。

离线工具（``tools/eda``）
-------------------------

.. list-table::
   :header-rows: 1
   :widths: 34 66

   * - 命令
     - 作用
   * - ``epru.py``
     - 读取 ``.epru`` 日志格式，按 ticket 取每个对象的最新记录。供其他工具调用。
   * - ``extract.py <file.epru> <outdir>``
     - 导出 PCB 与原理图的器件表，并列出两者的位号与封装差异。
   * - ``semdiff.py <a> <b>``
     - 语义比对两个工程：器件、焊盘网络、走线、过孔、覆铜、区域、原理图实例与连线。
   * - ``geom.py``
     - 封装与器件几何：焊盘、丝印、外形、禁布区、槽孔与坐标变换；板框、网络与器件信息。
   * - ``layout.py check <file.epro2> --zones <zones.json>``
     - 检查器件之间、器件与禁布区、器件与机械区域、器件与板边的冲突。作为库时提供 ``Layout.legalise``。
   * - ``route_check.py <file.epro2> [--plan <plan.json>] [--inner N] [--budget 秒] [--out 前缀]``
     - 试布线：以协商拥塞法在两个外层（可加内层信号层）上布线，输出布通率、未布通引脚与走线图。用于比较布局，
       结果不写入工程。首次运行时以 ``g++`` 编译 ``route_check.cpp``。
   * - ``route.cpp``
     - 正式布线器，由修订目录中的 ``route.py`` 编译并调用。协商拥塞布线后以逐出链修复：未布通的连接穿过阻挡走线插入，
       被挤出的连接重新排队，直至全部布通。
   * - ``bus_skew.py <routes.json>``
     - 按铜线实际路径计算各总线主控引脚至负载引脚的长度，含串联电阻与过孔，输出与时钟的差值。
   * - ``field2d.py``
     - 以二维有限差分求解外层走线的单端与差分阻抗，计入铜厚、阻焊与线旁铺铜。仅需 numpy。
   * - ``inject_routing.py <args.json> <PCB.epcb2>``
     - 把走线、过孔、泪滴、覆铜、禁铜区、差分对、层类型、板框、丝印与封装修改写入 ``.eprj3`` 文件夹工程的 PCB 源文件。编辑器须先关闭该工程。
   * - ``route_build.sh <工程> <plan.json> <args.json> <输出目录> <名称>``
     - 经 lceda 命令行完成摆位、写入走线、重建覆铜、原生 DRC 与 ``.epro2`` 导出。
   * - ``plot.py <file.epro2> <out.svg> [--plan] [--zones] [--axis] [--view front|back]``
     - 渲染正视或背视 SVG。每个器件是带 ``data-des`` 等属性的分组，供站点查看器使用。
   * - ``render_svg.py``
     - 早期的正视渲染脚本，保留用于对照。

编辑器脚本（``tools/eda/js``）
------------------------------

以 ``lceda-pro invoke --session <编号> --code-file <脚本> --args '<JSON>'`` 运行。

.. list-table::
   :header-rows: 1
   :widths: 22 26 52

   * - 脚本
     - 参数
     - 作用
   * - ``import.js``
     - ``src``、``dest``
     - 把 ``.epro2`` 导入为 ``.eprj3`` 文件夹工程。
   * - ``eco.js``
     - 无
     - 从原理图更新 PCB，报告增减的位号与是否成功。
   * - ``apply-plan.js``
     - ``plan``、``clearRouting``、``label``
     - 在一个命令组内按计划移动器件，出错时回滚。
   * - ``cleanup.js``
     - ``pours``、``regions``、``polylines``、``strings``、``fills``、``rebuild``
     - 删除指定图元，可选重新铺铜，然后保存。
   * - ``drc-summary.js``
     - 无
     - 运行 ``checkDetailed``，按规则计数并把每一项归到器件。
   * - ``pour-drc.js``
     - ``max``
     - 重建全部覆铜并保存，运行 DRC，按规则与对象类型归类。
   * - ``render.js``
     - ``dir``、``name``
     - 缩放到板框并保存截图。
   * - ``export.js``
     - ``name``、``dir``
     - 导出 ``.epro2``。
   * - ``drc-keepout.js``、``bbox.js``、``sw2-ab.js``
     - 见源码
     - 调试用：禁布区冲突、包围盒查询、SELECT/START 位置比较。

构建脚本
--------

``tools/eda/build.sh``
   串联上述编辑器脚本，从原始工程生成一个修订。见 :doc:`../topics/headless`。

``drafts/R15/make_plan.py [--shift MM] [--dry]``
   生成 R15 的布局计划 ``plan-r15.json``、移动清单 ``moves-r15.csv`` 与摘要 ``summary-r15.json``。
   ``--shift`` 为屏幕右移量，默认 2.0 mm。

``drafts/R16/search_front.py [--move-roller] [--ymin Y] [--ymax Y] [--all] [--out FILE]``
   正面布局搜索。按 0.25 mm 栅格扫描屏幕中心，从 ``--ymin`` 起逐行上移，每行由板中心向两侧扫描横向位置；对每个位置
   放置 SELECT/START、十字键与 A/B（旋转 −20°～40°），输出每行的第一个可行解与最低可行解的精确间距。
   ``--move-roller`` 允许滚轮沿右边移动。需要 shapely 与 numpy。

``drafts/R16/make_plan.py [--dry]``
   生成 R16 的布局计划 ``plan-r16.json``、移动清单 ``moves-r16.csv`` 与摘要 ``summary-r16.json``。
   需要 shapely（槽孔间距检查）。

``drafts/R17/search_keys.py [--outline] [--sweep] [--out FILE]``
   屏幕固定时的按键搜索，按精确间距（矢量距离）检查：十字键（正向）在各横向位置的最低中心，A/B 在各旋转角下的最高中点。
   螺丝与天线默认按编辑器禁布区检查所用的包围盒计，``--outline`` 改按实际外形计。``--sweep`` 在保持屏幕高度的前提下
   扫描屏幕横向位置。需要 shapely 与 numpy。

``tools/eda/power_path.py``
   电源切换电路的瞬态仿真，比较现有电路与建议电路在拔除 USB 后的行为。

``tools/eda/route_fine.cpp``
   布线程序。在 ``route.cpp`` 的基础上，对拐弯、过孔与方向计入代价，连通后逐条或按局部窗口重布，以降低总代价；由 ``drafts/R27/wire.py`` 调用。

``tools/eda/route_quality.py ROUTES... [--json OUT] [--list]``
   统计走线质量：线宽种类与变化、短线段、拐弯、台阶、绕行、锐角汇接与过孔规格。可同时比较多个修订。

``tools/eda/supply_drop.py ROUTES FOLDER MODULE [--json OUT]``
   计算供电路径的走线电阻与压降，不计铺铜。

``tools/eda/zone_quality.py LABEL=ROUTES... [--json OUT]``
   统计主控四周与电源切换区的走线段、短线段、拐弯、绕行长度与换层过孔。

``tools/eda/jlc_dfm.py PROJECT.epro2 [--json OUT]``
   按嘉立创公布的工艺数据检查线宽、间距、孔、焊环、板边、阻焊桥、丝印与贴片间距。

``tools/eda/panel_edges.py PROJECT.epro2 [DEPTH] [LENGTH]``
   列出上下板边可设拼板连接桥的区段，以及伸出板边的器件。

``tools/eda/pin_names.py PROJECT.epro2 [--json OUT] [--rst OUT]``
   核对主控网名中的 GPIO 号、符号引脚名与实际引脚，并生成 :doc:`pinout`。名称有误时返回非零。

``drafts/R30/schematic.py``、``port_sheet.py``、``board.py``、``export.py``、``checks.py``、``records.py``
   依次为：连接两条中断线；重绘系统架构与接口速查图页；以 R29 的走线为底改动局部并独立校验；生成布局计划与写入参数；检查时序、射频、供电与走线质量；与 R29 逐条比较，生成检查记录。

``drafts/R29/schematic.py``、``port_sheet.py``、``finish.sh``、``records.py``
   依次为：在原理图与 PCB 中同步修改名称与器件记录；重绘接口速查图页；重建铺铜，运行 ERC 与 DRC 并导出；与 R28 比较铜皮，生成物料清单与检查记录。

``drafts/R28/polish.py``、``export.py``
   在 R27 收尾步骤上增加移点、L16 供电线宽规则与重复走线清理；生成写入参数并统一丝印最小字高。

``drafts/R27/schematic.py``、``wire.py``、``polish.py``、``export.py``
   依次为：修改原理图；整板布线；整理路径、定宽并独立校验；生成布局计划与写入参数。

``drafts/R26/schematic.py``、``sync.sh``、``board.py route|args``
   依次为：在文件夹工程中修改原理图；由原理图更新 PCB 并保存；放置新器件、局部改线并独立校验，生成写入参数。

``drafts/R25/pullup.py base|args``
   在 R24 修改的基础上替换 R11、R12 的器件，并更新版本丝印。

``drafts/R24/cob.py base|route|args``
   ``base`` 修改文件夹工程中 COB 的封装；``route`` 由 R23 走线生成 R24 走线并独立校验；``args`` 生成写入工程的参数。

``drafts/R23/place.py``、``silk.py``、``timing.py <routes.json>``、``rf_check.py <routes.json>``
   ``place.py`` 生成 R23 的布局计划并检查喇叭与电池间隙；``silk.py`` 生成丝印、板框与 J2 封装的修改记录；``timing.py`` 与 ``rf_check.py``
   输出总线时序和射频检查报告。``mech.py`` 保存开槽、喇叭与天线净空的尺寸。布线流程与 R22 相同，见 ``drafts/R23/NOTES.md``。

``drafts/R22/route.py [--budget 秒] [--fix 秒] [--seeds 列表] --out <raw.json>``
   按 ``config.py`` 的线宽、分区与手工走线生成布线问题，并行运行多个种子，保留最佳结果。

``drafts/R22/finish.py <raw.json> --out <finished.json> [--svg 前缀]``、``drafts/R22/reinforce.py``
   拉直走线、按余量加宽、放大过孔、桥接被隔开的平面、添加缝合过孔与泪滴，并按项目规则独立校验间距与连通性
   （按覆铜的实际形状判断）。需要 shapely 与 numpy。

``drafts/R21/make_plan.py [--out DIR] [--render PREFIX]``
   在 R20 计划上移动列出的器件，生成 ``plan-r21.json``、``moves-r21.csv`` 与 ``summary-r21.json``，并检查三个插座前方的
   插头净空；存在未处理的冲突时以非零状态退出。需要 shapely。

``drafts/R20/make_plan.py [--out DIR] [--render PREFIX] [--labels] [--upto BLOCK]``
   生成 R20 的布局计划 ``plan-r20.json``、移动清单 ``moves-r20.csv`` 与摘要 ``summary-r20.json``。``slots.py`` 与
   ``anneal.cpp`` 以模拟退火把两端器件分配到设计好的行列槽位，代价为连线长度加飞线交叉数。需要 shapely 与 ``g++``。

``drafts/R19/make_plan.py [--out DIR] [--render PREFIX] [--labels] [--upto BLOCK]``
   生成 R19 的布局计划 ``plan-r19.json``、移动清单 ``moves-r19.csv`` 与摘要 ``summary-r19.json``。机械框架
   ``drafts/R19/frame.py`` 定义电池与喇叭的安全区、电池低矮带与耳机插座的正面禁布区；``extra_checks()`` 检查
   距电池 3.0 mm 以内的背面器件是否均为低矮封装，摘要列出背面器件与电池的距离及馈线长度估计。需要 shapely。

``drafts/R18/make_plan.py [--out DIR] [--render PREFIX] [--labels] [--upto BLOCK]``
   生成 R18 的布局计划 ``plan-r18.json``、移动清单 ``moves-r18.csv`` 与摘要 ``summary-r18.json``。机械框架见
   ``drafts/R18/frame.py``，放置工具见 ``drafts/R18/tidy.py``；各功能块逐一给出位置、朝向与器件顺序，
   ``island()`` 按引脚顺序为 IC 排四边等距器件行。``--render`` 输出正反两面设计图（SVG），``--upto`` 只放置到指定功能块。
   需要 shapely。

``drafts/R17/make_plan.py [--dry]``
   生成 R17 的布局计划 ``plan-r17.json``、移动清单 ``moves-r17.csv`` 与摘要 ``summary-r17.json``：灯链与指示灯、
   背面右侧的主控与天线匹配链、按 R15 参考的外围器件分组，其余器件合法化。需要 shapely。

``tools/site/build_site.py [--out DIR]``
   生成项目站点。见 :doc:`../topics/site`。

``tools/site/model3d.py ID EPRO2 OUT_DIR [--zones ZONES]``
   为一个修订生成三维模型数据与正反面贴图（``ID-3d.json``、``ID-top.svg``、``ID-bottom.svg``）。
   ``build_site.py`` 会对标记了 ``model3d`` 的修订自动调用。

``tools/site/stl2mesh.py STL OUT --axis X,Y,Z --up AXIS [--name ...] [--source ...] [--license ...] [--notice ...]``
   把二进制 STL 转为站点使用的紧凑网格（float32 坐标、int8 法线、uint16 索引，base64 编码）。法线按 35° 折角平滑；
   零件轴线移到原点并转为 +Z，底面位于 Z = 0。处理下载的文件时以 ``python3 -I`` 运行。

外壳工具（``tools/case``）
--------------------------

依赖见 ``tools/case/requirements.txt``。

.. list-table::
   :header-rows: 1
   :widths: 34 66

   * - 命令
     - 作用
   * - ``build.sh <board.epro2> <主板编号> <外壳编号>``
     - 依次生成实体、校核、网页数据与下载包，输出到 ``enclosure/<外壳编号>``。
   * - ``enclosure.py <board.epro2> --board3d <3d.json> --out <dir>``
     - 由主板工程生成外壳各零件的 STEP 与 STL，随配置变化的零件以 ``零件@外观-按键`` 命名。``--only front,rear`` 仅生成指定零件。
   * - ``fit.py <dir> --board3d <3d.json>``
     - 对全部配置检查干涉、间隙、线束与装入路径，写入 ``reports/fit.json``。
   * - ``web.py <dir> --id <id> --out <dir>``
     - 生成浏览器使用的网格、壁厚数据与丝印图稿。
   * - ``sculta_check.mjs <sculta 目录> <dir> <out.json>``
     - 以 Sculta 独立复核实体、间隙与装入路径。
   * - ``parts.json``、``sequence.json``、``harness.json``
     - 零件说明与爆炸位移、安装步骤、线束路径。
   * - ``fonts``、``models``
     - Inter Black Italic 字体（SIL OFL 1.1）与GBA 的 A 键 CAD 复刻模型（Apache-2.0）。
