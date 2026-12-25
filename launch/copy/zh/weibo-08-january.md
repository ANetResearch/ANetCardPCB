---
id: zh-weibo-08
channel: weibo
kind: post
audience: 全部
title: 
assets: [prod-board-zh-16x9]
tags: [硬件设计, 电路板]
cta: 主板文件在 GitHub
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: 与公众号当月的信同一晚发，晚半小时。那封信讲录音，这一条讲主板，各说各的，不附文章。技术问题由做板子的人自己回答，会慢一点。
---
把 ANet Card 的主板放大了看，线的粗细只有八种。一条普通的信号线，从头到尾一个样。

早先不是这样。我们写的布线程序，看见有空就把线加宽一点，结果一条线从这头走到那头，要胖瘦好几回，全板数下来有 59 种宽度。电是通的，可是看着心慌；真出了毛病，也说不清哪一处是有意的，哪一处是程序顺手撑开的。

后来先定规矩，再布线：普通信号线一律 0.127 毫米，供电的线宽一些，天线那一条按 50 欧姆算出来。59 种，变成 8 种。

外壳合上，谁也看不见。以后在这块板子上找毛病的人，看得见。

文件公开，想自己看一眼的：https://github.com/ANetResearch/ANetCardPCB

产品图为三维渲染，外观与规格以实物为准。
