项目概览
========

ANet Card 是接入 Agent 网络 ANet 的随身设备，固件与应用见
`ANetCard <https://github.com/ANetResearch/ANetCard>`_。本仓库只负责主板硬件：原理图、PCB 布局与生成它们的工具。

主板规格
--------

.. list-table::
   :widths: 24 76

   * - 板框
     - 85.598 × 53.975 mm（3370 × 2125 mil），左上角 45° 倒角，四角圆角约 3 mm
   * - 层数
     - 4 层：顶层、GND 内电层、电源内电层、底层
   * - 主控
     - ESP32-S3R8（QFN-56）；V3 为 ESP32-C6
   * - 屏幕
     - 1.47 英寸 LCD 模组，位于正面中部
   * - 输入
     - 十字键、A/B、SELECT/START、侧面滚轮（SIQ-02FVS3）、电源开关
   * - 背面
     - 电池（62 × 30 mm）、喇叭（35 × 20 mm）、TF 卡座、3.5 mm 耳机插座（PJ-3528S）、振动马达、NFC 天线插座

仓库结构
--------

.. list-table::
   :widths: 24 76

   * - ``original/``
     - 交付的原始工程 ``.epro2`` 及其 SHA-256。每一轮都从它重新生成，原文件不做修改。
   * - ``design/``
     - 当前修订（R30）的 ``.eprj3`` 文件夹工程，便于逐文件查看；原始工程的展开见首个提交。
   * - ``drafts/R30/``
     - 当前修订：两条中断线的原理图修改与局部走线脚本，最终走线数据，物料清单，检查记录，导出的工程与说明。
   * - ``drafts/R29/``
     - R30 所依据的修订：网名、引脚名与器件记录的修改脚本，物料清单，检查记录，导出的工程与说明。
   * - ``drafts/R28/``
     - R29 所依据的修订：收尾与导出脚本，最终走线数据，制造规范检查，导出的工程与说明。
   * - ``drafts/R27/``
     - R28 所依据的修订：网络类别、布线与收尾脚本，最终走线数据，检查记录，导出的工程与说明。
   * - ``drafts/R26/``
     - R27 所依据的修订：原理图修改、局部布局与布线脚本，最终走线数据，DRC 记录，导出的工程与说明。
   * - ``drafts/R25/``
     - R26 所依据的修订：上拉电阻修改脚本，DRC 记录，导出的工程与说明。
   * - ``drafts/R24/``
     - R25 所依据的修订：COB 焊盘与走线修改脚本，最终走线数据，DRC 记录，导出的工程与说明。
   * - ``drafts/R23/``、``drafts/R22/``、``drafts/R21/``、``drafts/R20/``、``drafts/R19/``、``drafts/R18/``、``drafts/R17/``、``drafts/R16/``、``drafts/R15/``
     - 此前的修订，保留供比对；R24 以 R23 的走线与脚本为基准。
   * - ``drafts/R14/``
     - 已废止的工具链验证草案，保留作记录。
   * - ``tools/eda/``
     - 离线读取与布局工具（Python）和无头编辑器脚本（JavaScript）。
   * - ``tools/site/``、``site/``
     - 项目站点的生成脚本、模板与静态资源。
   * - ``docs/``
     - 本文档（Sphinx）。

许可
----

设计文件以 CC BY-SA 4.0 发布。十字键、A/B 与 SELECT/START 的触点几何参考
`OpenTendo-AGB <https://github.com/Redherring32/OpenTendo-AGB>`_（CC BY-SA 4.0）与
`Game-Boy-Advance-Parts <https://github.com/porcinus/Game-Boy-Advance-Parts>`_（Apache-2.0）；耳机插座与滚轮为立创商城在售器件。
``tools/`` 下的代码以 Apache-2.0 发布。详见仓库根目录的 ``LICENSE`` 与 ``NOTICE``。
