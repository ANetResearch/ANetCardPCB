---
id: zh-bilibili-02
channel: bilibili
kind: video
audience: 极客与开发者
title: 里面，也认真｜ANet Card 第四代主板与外壳展开（三维渲染，30 秒）
assets: [thumb-inside-zh-4x3, inside-30-zh-16x9, prod-board-zh-4x5]
tags: [硬件, 电路板, PCB, ESP32, 开源硬件, 工业设计, 三维渲染, 硬件设计]
cta: 主板文件在 GitHub，欢迎挑错
link: https://anetresearch.github.io/ANetCardPCB/launch/
paid: false
note: "全片为设计数据渲染，不勾 AI 合成声明，但渲染说明必须在简介里。发布前对照成片核对章节时间。"
source: "章节时间按 studio/blender/cgfilms.py 的剪辑表（每分钟 84 拍）算出。"
---
## 简介
机身在空中慢慢打开：面板、键帽、导电胶、主板、电池、背板。停在主板上，再合上，亮屏。

下面按状态写清楚。

已实现（固件 0.6.2，在上一代主板上实测）：
· 录音以 WAV 文件写入 TF 卡，录音本身不需要网络
· 卡片开自己的热点，手机扫码，用浏览器播放、下载、删除录音，不经过互联网
· 智能体审批：方向键选择，A 键确认，默认停在“拒绝”
· 联系人当面添加，语音留言按住 A 说话、松开发送
· 签名网络更新，失败自动回滚；桌面版 Chrome 或 Edge 网页刷写

已设计（第四代主板 R30、外壳 E4，尚未制作样件）：
· 89.2 × 57.6 × 11.0 mm，左上角 45° 斜边
· ESP32-S3R8，双核 240 MHz，8 MB PSRAM，16 MB Flash
· 1.47 英寸彩色屏，320 × 172
· 2 只 MEMS 麦克风，35 × 20 mm 喇叭，3.5 mm 耳机插座
· 2.4 GHz Wi‑Fi 与低功耗无线连接
· 十字键、A/B、SELECT/START、可按压侧滚轮、电源拨钮
· 正面 6 颗 RGB 灯，背面 COB 灯丝十字光，振动马达，六轴姿态传感器
· 62 × 30 × 3.5 mm 锂电池，USB‑C 充电
· 四层主板，沉金焊盘；四颗螺钉

待实测，暂不给数字：续航、电池容量、待机时间、充电时间、重量。

公开的文件：
· 主板设计文件 CC BY-SA 4.0，工具 Apache-2.0：github.com/ANetResearch/ANetCardPCB
· 外壳的 STEP、STL 与 UV 打印图稿
· 固件与应用：github.com/ANetResearch/ANetCard（新增代码的许可尚未确定）

画面为三维渲染，产品处于开发阶段，外观与规格以实物为准。

## 章节
00:00 合着的卡片
00:03 一层一层打开
00:11 主板
00:17 合上
00:20 四颗螺钉
00:23 回到正面，按 A
00:27 片尾

## 置顶评论
欢迎来挑错。主板文件都在 GitHub 上：走线、封装、丝印、孔位，看到哪里不对，开 issue 或者在这里留言都行。
第四代还没有打样，现在改，代价小。
画面为三维渲染，产品处于开发阶段，外观与规格以实物为准。
