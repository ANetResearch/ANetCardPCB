ANet Card PCB
=============

本仓库维护 ANet Card 主板（YaKa v4.0）的 PCB 工程与布局工具链。目标是横向布局：屏幕居中，十字键在左，
A/B 键在右，SELECT/START 位于中部并对齐屏幕中轴。工程以嘉立创EDA专业版的 ``.epro2`` 格式保存，
布局在本地编辑器与无头工具链之间往返迭代，每一轮结果都发布在
`项目站点 <https://anetresearch.github.io/ANetCardPCB/>`_ 上，可在线查看并下载。

当前修订为 R30：NFC 芯片与姿态传感器的中断输出接至主控，事件由中断通知，主控休眠时可由二者唤醒；器件与物料清单同 R29。
板维持 4 层，编辑器原生 DRC 中未连接项为 0。
配套外壳为 E4，见 :doc:`topics/enclosure`。PCB 已与 V4 原理图同步。布线结果尚未经过实物验证，投板前应先评审。

.. toctree::
   :maxdepth: 2
   :caption: 入门

   intro/overview
   intro/download
   intro/workflow

.. toctree::
   :maxdepth: 2
   :caption: 设计

   topics/layout
   topics/audit-schematic
   topics/audit-pcb
   topics/manufacture
   topics/enclosure
   topics/r30
   topics/r29
   topics/r28
   topics/r27
   topics/r26
   topics/r25
   topics/r24
   topics/r23
   topics/r22
   topics/r21
   topics/r20
   topics/r19
   topics/r18
   topics/r17
   topics/r16
   topics/r15

.. toctree::
   :maxdepth: 2
   :caption: 工具链

   topics/file-format
   topics/placement
   topics/headless
   topics/site
   宣发工具（英文） <topics/launch>

.. toctree::
   :maxdepth: 1
   :caption: 参考

   reference/pinout
   reference/tools
   reference/rules
   news
