---
id: zh-jike-03
channel: jike
kind: post
audience: 硬件爱好者
title: 
assets: [prod-board-zh-1x1]
tags: []
cta: 打开文件看看
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: 发在硬件或开源相关的圈子。有人指出问题，请他写上修订号和器件编号；当场答不了的，记成 issue，处理完再回来说一声。
source: 数字取自 drafts/R30/reports；电源切换的改动见 docs/topics/r26.rst。
---
ANet Card 的主板文件是公开的：github.com/ANetResearch/ANetCardPCB

第一次打开，可以先看三处。

一，按键。十字键、A 和 B 底下没有开关，只有板上露出来的几块沉金，上面盖一片导电胶。

二，电源切换那一角。插着 USB 走 USB，拔掉转电池。把 R25 和 R26 并排打开，看得见这里改了什么，为什么改。

三，走线的粗细。全板 2256 段，只有八种宽度。

嘉立创 EDA 专业版 4.1 以上能直接打开；没装的，项目主页有网页版。主板 CC BY-SA 4.0，外壳有 STEP 和 STL。

拿到一块陌生的板子，你先看哪里？

产品图为三维渲染，外观与规格以实物为准。
