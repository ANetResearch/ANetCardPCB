---
id: zh-xiaohongshu-07
channel: xiaohongshu
kind: note
audience: 极客与设计爱好者
title: 把主板当成一幅画来画
assets: [xhs-07-board-zh-3x4, prod-board-zh-3x4, prod-inside-zh-3x4]
tags: [电路板, PCB, 硬件设计, 工业设计, 开源硬件]
cta: 看不懂的地方，在评论里问
link: https://anetresearch.github.io/ANetCardPCB/launch/
paid: false
note: 图为主板设计文件的渲染。仓库名照写，小红书不放外链。
---
这是 ANet Card 第四代主板的正面，图按设计文件渲染。画这块板的时候，我们给自己定了一个标准：拿出来，能当一幅画看。

怎么看一块主板：
· 金色的方块和圆点，是焊盘。表面沉金，元件焊在上面。
· 细细的线，是走线，电和信号在里面走。同一类线，用同一个宽度，所以远看是整齐的。
· 小圆孔是过孔，把一层的线接到另一层。这块板一共四层。
· 板上印的字和框，是丝印，告诉装配的人每个零件放在哪里。

里面的几样东西：
· 主控 ESP32-S3R8，双核 240 MHz，8 MB PSRAM，16 MB Flash。
· 两只 MEMS 麦克风，一只 35 × 20 mm 的喇叭，一个 3.5 mm 耳机插座。
· TF 卡槽。录音写在这里。
· 背面一道 COB 灯丝，透过外壳，亮成一个十字。

整张卡 89.2 × 57.6 × 11.0 mm，和一盘磁带差不多大。这么小的机身里，除了主板，还要放下一块 62 × 30 × 3.5 mm 的电池。

设计文件公开在 GitHub 上，仓库叫 ANetResearch/ANetCardPCB。主板文件以 CC BY-SA 4.0 发布，工具以 Apache-2.0 发布。可以打开它，一根线一根线地看，也欢迎挑错。

说明：画面为三维渲染，产品处于开发阶段，外观与规格以实物为准。
