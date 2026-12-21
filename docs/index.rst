ANet Card PCB
=============

本仓库维护 ANet Card 主板（YaKa v4.0）的 PCB 工程与布局工具链。目标是掌机式横向布局：屏幕居中，十字键在左，
A/B 键在右，SELECT/START 位于中部并对齐屏幕中轴。工程以嘉立创EDA专业版的 ``.epro2`` 格式保存，
布局在本地编辑器与无头工具链之间往返迭代，每一轮结果都发布在
`项目站点 <https://anetresearch.github.io/ANetCardPCB/>`_ 上，可在线查看并下载。

当前修订为 R17：参照已验证的 V3（ESP32-C6）板，灯链回到屏幕下方一排，主控与天线匹配链集中在天线旁；
屏幕位置不变，十字键下移 1.50 mm，A 键在右上，按键按官方 AGB 导电胶与按键帽避让。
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
