设计规则
========

工程中的设计规则（RULE 记录）决定编辑器 DRC 的口径；布局工具的参数按这些规则设定，并留有余量。

编辑器规则
----------

.. list-table::
   :header-rows: 1
   :widths: 30 30 40

   * - 规则
     - 取值
     - 说明
   * - copperThickness1oz：焊盘间
     - 约 0.10～0.15 mm（4～6 mil）
     - 不同网络铜皮之间
   * - copperThickness1oz：板框
     - 0.254 mm（10 mil）
     - 铜皮到板框
   * - copperThickness1oz：孔
     - 0.30 mm（11.8 mil）
     - 铜皮到孔与槽孔
   * - otherClearance：器件间
     - 0
     - 器件外形之间不检查间距
   * - otherClearance：禁布区
     - 按器件包围盒
     - 器件包围盒不得进入器件禁布区

布局工具参数
------------

.. list-table::
   :header-rows: 1
   :widths: 40 20 40

   * - 参数
     - 取值
     - 说明
   * - 器件占位间距
     - 0.25 mm
     - 占位轮廓之间
   * - 通孔与槽孔附加余量
     - 0.10 mm
     - 两面同时占用
   * - 禁布区附加余量
     - 0.05 mm
     - 与器件包围盒比较
   * - 板边余量
     - 0.25 mm
     - 板边器件除外
   * - 栅格分辨率
     - 0.05 mm
     -
