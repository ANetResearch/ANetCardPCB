项目站点
========

站点由 ``tools/site/build_site.py`` 生成，发布在 ``gh-pages`` 分支上，地址为
https://anetresearch.github.io/ANetCardPCB/ 。

内容
----

- **三维模型**：当前修订的 WebGL 模型，可旋转、缩放与平移，提供斜视、正面、背面与侧面预设视角，
  可切换阻焊颜色、按键帽、导电胶与示意体积；单击器件显示型号、封装、三维模型、坐标与模型高度，
  单击按键帽或导电胶显示尺寸依据。
- **外壳浏览器**：页面 ``enclosure.html``，显示配套外壳的整机、爆炸图、安装流程、剖面、线束与工艺检查。
- **查看器**：各修订的正视与背视图，支持缩放、平移、搜索与图层开关；单击器件显示型号、封装、坐标与定位依据。
- **下载**：当前修订的工程文件与数据文件，附大小；全部校验值见 ``SHA256SUMS``。历次修订折叠在后，数据文件的名称带修订号，
  重名时构建停止。
- **设计决策、校验、迭代流程与修订记录。**
- **器件清单**：页面 ``parts.html`` 列出全部器件的坐标与依据，可筛选。
- **宣发**：目录 ``launch/`` 下的活动页，由 ``launch/page/build.py`` 生成，见 :doc:`launch`。
- **海外页面**：https://card.agentnetwork.org.cn/ ，英语、法语与西班牙语，由 ``launch/site/build.mjs`` 生成，运行在自有服务器上；目录 ``card/`` 保留旧地址。

修订清单
--------

``site/revisions.json`` 列出要发布的修订。每项给出编号、标签、状态（``current``、``baseline`` 或 ``superseded``）、
工程文件、机械区域、屏幕中轴、移动清单、DRC 报告与下载文件。

三维模型
--------

模型由 ``tools/site/model3d.py`` 生成，在 ``revisions.json`` 中标记 ``"model3d": true`` 的修订会输出三个文件：

``boards/<id>-3d.json``
   板框（含钻孔与槽孔）、板厚 1.6 mm、每个器件的几何，以及按键的导电胶与按键帽。

``boards/<id>-top.svg``、``boards/<id>-bottom.svg``
   顶面与底面的焊盘、通孔与丝印，按板坐标绘制、背景透明，浏览器载入后叠加在阻焊颜色上作为贴图。

**器件**。器件绑定的库三维模型在离线编辑器中不可用（编辑器导出的模型只有少数器件带实体，其余为零高度方块），
因此按器件属性 ``3D Model Title`` 中的封装参数重建，例如 ``C0402_L1.0-W0.5-H0.5``、
``SOT-23-3P_L2.9-W1.3-H1.0-LS2.4-P0.95``、``QFN-56_L7.0-W7.0-P0.40``：

- 片式阻容感、ESD 二极管、LED 与片式天线：本体加两端电极；电阻带黑色面层，LED 带透光面。
- SOT、SOD、SOP、TSSOP、MSOP、ESOP：本体按 L × W × H，引脚为鸥翼形（SOD-123FL 为平脚），位置取自焊盘，
  脚跨取 LS；二极管画出阴极色环，较大的 IC 画出第 1 脚标记。
- QFN、DFN、LGA、晶振、麦克风、2020 LED：本体加侧面可见的端子；晶振为陶瓷底座加金属盖，麦克风为基板加金属壳。
- 轻触开关：底座、金属片、圆形按柄与四个引脚。

本体朝向由焊盘排列决定（两端器件沿焊盘连线；多脚器件的 L 垂直于脚跨方向），无脚封装按 ``3D Model Transform``
中的外形尺寸判定。没有可用参数的器件（LCD、USB-C、TF 卡座、耳机插座、滚轮、拨动开关、线对板插座）取元件外形层
（第 48 层）的凸包按封装高度拉伸；LCD 模组取丝印外框，振动马达为引线末端 Ø7 × 2.15 mm 的圆盘，滚轮取丝印中半径最大的圆弧，其底座与拨动开关按器件图纸绘制。

**按键**。使用官方 AGB 配件，尺寸取自设计手册 R6、R10、R13：

- 导电胶片：外形为封装禁布区（含定位耳），底距板 0.05 mm、厚 0.65 mm，耳孔位置与孔径按 R10；十字键胶垫中心留 Ø4 避空。
- 导电胶粒：静止底高 0.32 mm；十字与 A/B 的承托凸台高 1.80 mm。
- 十字帽：圆底 Ø24 × 0.9 mm，十字 24 × 24 mm、臂宽 8 mm、高 3.0 mm，顶面 5.70 mm。
- A/B 帽：porcinus 的 Game-Boy-Advance-Parts 复刻模型（Apache-2.0），由 ``tools/site/stl2mesh.py`` 转为
  ``site/static/models/agb-ab-cap.json``，帽底位于 1.80 mm，单耳朝向远离另一键的一侧。
- SELECT/START：一体式硅胶凸台，顶面 5.00 mm。

电池（60.5 × 32.5 mm）与喇叭（35 × 20 mm）为示意体积。按键高度为装配假设，采购件到货后以实测为准。

板卡与器件的建模代码在 ``site/static/board3d.js``，由主板与外壳两个页面共用。查看器脚本为 ``site/static/model3d.js``，依赖 ``site/static/vendor/three`` 中随站点发布的 three.js r170
（MIT 许可证），不访问外部网络。所有模块都以相对路径导入 three.js（随附的 ``OrbitControls.js``、
``RoomEnvironment.js`` 已把 ``'three'`` 改为 ``'./three.module.min.js'``），页面不使用 import map：Firefox 在模块预载开始后
会忽略 import map，导致 ``'three'`` 无法解析。浏览器不支持 WebGL 时，该区域显示提示，二维查看器不受影响。
模型在滚动到可见范围附近时才开始载入。

生成与发布
----------

::

   python3 tools/site/build_site.py --out build/site

生成结果是纯静态文件。发布时把 ``build/site`` 的内容提交到 ``gh-pages`` 分支根目录；也可以把 ``gh-pages``
分支的工作树作为 ``--out``，生成时保留其中的 ``.git``。
页面模板位于 ``site/templates``，样式与脚本位于 ``site/static``；样式沿用 ANet Card 站点的配色与字体。

外壳浏览器
----------

``revisions.json`` 的 ``cases`` 列出外壳版本、所配主板与下载文件。数据由 ``tools/case/web.py`` 生成，位于 ``enclosure/<编号>/web``：

- ``<id>.json``：零件、安装步骤、线束与网格索引。
- ``<id>.bin``：公共零件网格。随配置变化的零件各有一个文件，按需载入。
- ``<id>-scan-<零件>.bin``：带壁厚值的面片，进入工艺检查时才载入。
- ``<id>-<图稿>.svg``：丝印图稿，颜色随所选配色替换。

页面地址可带参数，例如 ``enclosure.html#view=steps&step=8`` 或 ``enclosure.html#view=explode&style=panel&keys=agb&symbol=slash&cmf=smoke``。``measure=size`` 打开测量工具。
