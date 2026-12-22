ANet Card PCB
=============

本仓库维护 ANet Card 主板（YaKa v4.0）的 PCB 工程与布局工具链。目标是掌机式横向布局：屏幕居中，十字键在左，
A/B 键在右，SELECT/START 位于中部并对齐屏幕中轴。工程以嘉立创EDA专业版的 ``.epro2`` 格式保存，
布局在本地编辑器与无头工具链之间往返迭代，每一轮结果都发布在
`项目站点 <https://anetresearch.github.io/ANetCardPCB/>`_ 上，可在线查看并下载。

当前修订为 R21：背面三个插座前方各留不小于 5 mm 的插头净空，其余沿用 R20。R20 以能够布线为首要目标重新布局：细间距芯片与外围器件之间留出扇出通道，行列整齐对称；
自动试布线在 4 层板上完成 97.6% 的连接（R19 为 90.7%），因此维持 4 层。
PCB 已与 V4 原理图同步，器件已就位，尚未布线。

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

.. toctree::
   :maxdepth: 1
   :caption: 参考

   reference/tools
   reference/rules
   news
