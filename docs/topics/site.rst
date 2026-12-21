项目站点
========

站点由 ``tools/site/build_site.py`` 生成，发布在 ``gh-pages`` 分支上，地址为
https://anetresearch.github.io/ANetCardPCB/ 。

内容
----

- **查看器**：各修订的正视与背视图，支持缩放、平移、搜索与图层开关；单击器件显示型号、封装、坐标与定位依据。
- **下载**：工程文件、布局计划与移动清单，附大小与 SHA-256。
- **设计决策、校验、迭代流程与修订记录。**
- **器件清单**：页面 ``parts.html`` 列出全部器件的坐标与依据，可筛选。

修订清单
--------

``site/revisions.json`` 列出要发布的修订。每项给出编号、标签、状态（``current``、``baseline`` 或 ``superseded``）、
工程文件、机械区域、屏幕中轴、移动清单、DRC 报告与下载文件。

生成与发布
----------

::

   python3 tools/site/build_site.py --out build/site

生成结果是纯静态文件。发布时把 ``build/site`` 的内容提交到 ``gh-pages`` 分支根目录。
页面模板位于 ``site/templates``，样式与脚本位于 ``site/static``；样式沿用 ANet Card 站点的配色与字体。
