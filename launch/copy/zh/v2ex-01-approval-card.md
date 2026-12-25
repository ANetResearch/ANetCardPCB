---
id: zh-v2ex-01
channel: v2ex
kind: thread
audience: 开发者
title: 做了一张卡片大小的终端，在卡上批准 AI 编程智能体的请求，主板文件公开
assets: [prod-board-zh-16x9]
tags: []
cta: 主板文件在 GitHub
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: 发在“分享创造”节点。V2EX 规则：“请不要把 AI 生成的内容发送到这里”。本稿只是要点，必须由本人用自己的话重写后发布，回帖也由本人回答。配量产机的照片（photo-ask、photo-board），不贴生成图；用照片就不必写渲染说明，仍用主板渲染图时，保留末尾那一句。
source: 要点见 brief/facts.md；请求的路径见固件仓库 docs/card-protocol.rst。
---
【要点：发帖前请本人用自己的话重写】

1. 一句话
做了一张卡片大小的终端。编程智能体要权限的时候，它亮起来，我在上面选“允许”或“拒绝”，按 A。

2. 为什么做
[本人填写：哪一次让你想做它。当时智能体在等什么，你在哪里，两三句。]

3. 它怎么工作
· 智能体（例如 Claude Code）请求权限、提出问题、等待方案批准时，ANet Inbox 把请求送到卡片上。页面上有名字、剩余时间、风险等级、摘要、两到三个选项。
· 默认选中“拒绝”。方向键选，A 确认，B 稍后。
· 卡片至多批准中等风险。高风险的，在卡片上只能拒绝，批准要回到手机或电脑上。
· 到期没处理，算拒绝。几台设备同时收到，以先到的有效回答为准。免打扰时段不响，不亮屏。

4. 里面是什么
89.2 × 57.6 × 11.0 mm。ESP32-S3R8（双核 240 MHz，8 MB PSRAM，16 MB Flash），1.47 英寸 320 × 172 彩色屏，2 只 MEMS 麦克风，2.4 GHz Wi‑Fi，TF 卡槽，62 × 30 × 3.5 mm 电池，USB‑C。十字键、A/B、SELECT/START、侧滚轮、电源拨钮。
主板四层。公开的文件现在是 R30：313 个器件，走线 2256 段，八种宽度。

5. 另一半用处
录音。轻按 A，再按住 A，WAV 写进 TF 卡，不用联网；卡片自己开热点，手机浏览器取回。

6. 公开了什么
· 主板设计文件 CC BY-SA 4.0，工具 Apache-2.0：https://github.com/ANetResearch/ANetCardPCB
· 外壳 STEP、STL、UV 打印图稿，同一个仓库
· 固件与应用的源码：https://github.com/ANetResearch/ANetCard ，可以看，许可以那边的说明为准；不叫它开源

7. 会被问到的，先答在前面
· 语音转文字：录音走你自己开通的 MiniMax 密钥，要联网；按住 A 的提问也可以交给同一局域网里运行 ANet Local 的 Mac。没有托管服务。
· TF 卡上的录音和密钥没有加密。
· 续航：没有数字可报，不要估。
· 认证：FCC 授权、RoHS、CCC。
· 怎么买、多少钱：到 card.agentnetwork.org.cn 加入等候名单；价格在开放购买时公布，等候名单会先收到。只在有人问的时候写。

8. 想听的意见
· 风险等级该由谁来标：智能体自己、Inbox 的规则，还是人事先配好？
· 卡片上允许批准中等风险，是不是已经太宽了？
· 主板文件，看到哪里画得不对。

Claude Code 是 Anthropic 的商标，此处仅说明可配合使用的软件；本产品与 Anthropic 没有关联。产品图为三维渲染，外观与规格以实物为准。
