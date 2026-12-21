无头编辑器
==========

工程的原理图同步、器件移动、清理、DRC 与导出都在嘉立创EDA专业版的无头会话中完成，由 ``tools/eda/build.sh`` 串联。

主机准备
--------

.. list-table::
   :widths: 26 74

   * - 客户端
     - lceda-pro 4.1.128（Linux x64），安装于 ``~/.local/opt/lceda-pro``，启动器 ``~/.local/bin/lceda-pro``
   * - 显示
     - Xvfb 虚拟显示 ``:99``，以用户级 systemd 服务 ``lceda-xvfb.service`` 运行
   * - 沙箱
     - 启动器设置 ``ELECTRON_DISABLE_SANDBOX=1``；命令行解析器不接受前置的 ``--no-sandbox``
   * - 运行模式
     - 离线模式（``lceda-pro mode query``）。半离线模式下文件系统接口不可用
   * - 路径
     - 客户端只读写白名单目录（系统临时目录、``~/LCEDA-Pro/projects``）；``build.sh`` 的工作目录必须位于 ``/tmp`` 之下

会话
----

``lceda-pro open --path <工程> --headless true`` 打开工程并返回会话编号；``lceda-pro invoke --session <编号> --code-file <脚本>``
在会话中执行 JavaScript，脚本可使用编辑器接口 ``eda.*`` 并通过 ``__CLI__.args`` 接收参数。返回值包裹在
``{"ok": ..., "value": ...}`` 中，``ok`` 为真只表示脚本执行完毕，业务结果需检查 ``value``。

接口文档可在本机查询::

   lceda-pro doc api --search importChanges
   lceda-pro doc api --class-name PCB_PrimitiveComponent

类名区分大小写（``PCB_PrimitivePour`` 而非 ``pcb_PrimitivePour``）。

构建流程
--------

::

   WORK=/tmp/<目录> tools/eda/build.sh <原始.epro2> <plan.json> <cleanup.json> <输出目录> <名称>

1. 导入：把原始 ``.epro2`` 复制到工作目录，在空白会话中导入为 ``.eprj3`` 文件夹工程。
2. 打开工程，轮询直到 ``getAllPcbsInfo`` 返回 PCB。
3. 从原理图更新 PCB（``pcb_Document.importChanges(undefined, true)``）。若没有任何器件增减，构建立即失败，
   因为这说明更新未执行。
4. 按布局计划移动全部器件，并清除旧走线；在一个命令组内完成，出错时整体回滚。
5. 清理：删除清单中的覆铜、区域、内电层分割线、丝印文字与填充，然后重新铺铜。
6. 运行原生 DRC（``pcb_Drc.checkDetailed``），把结果归并到器件；保存编辑器截图。
7. 导出 ``.epro2``。

输出目录中保留每一步的 JSON 报告：``eco.json``、``apply.json``、``cleanup.json``、``drc.json``、``render.json``、``export.json``。

故障处理
--------

- 原理图更新耗时异常（数分钟）并返回 ``false``：客户端状态异常。执行 ``lceda-pro stop`` 后重新构建。
- 项目级接口报 ``Cannot read properties of undefined``：工程尚未加载完毕，等待 ``dmt_Project.waitForReady`` 后重试。
- 只结束自己启动的进程，并按进程号或 ``lceda-pro stop`` 结束，不按名称批量结束进程。
