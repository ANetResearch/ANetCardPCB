---
id: zh-reply-04
channel: reply
kind: reply
audience: 开发者
title: 开发者
assets: []
tags: []
cta: 
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: 每条单独复制使用。语气照常说话，先回答问题，再说还不知道的。答案里提到 GBA 或 Claude 的，说明那一句跟着一起贴，不可删。
---
## 支持哪些智能体？
请求由 ANet Inbox 送到卡片上。现在用得上的，是编程智能体（例如 Claude Code）请求权限、提出问题、等待方案批准的时候。
Claude Code 是 Anthropic 的商标，此处仅说明可配合使用的软件；本产品与 Anthropic 没有关联。

## 卡片能批准所有请求吗？
不能。卡片至多批准中等风险。高风险的请求，在卡片上只能拒绝，要批准，得回到手机或电脑上。

## 默认选的是什么？
默认选中“拒绝”。要允许，先用方向键选过去，再按 A 确认，屏幕显示“已提交”。B 是稍后处理。

## 没来得及处理会怎样？
到期未处理，视为拒绝。

## 几台设备都收到了，听谁的？
以先到达的有效回答为准。

## 半夜会吵醒我吗？
免打扰时段里到达的请求，不发声，也不亮屏。

## 开源吗？
主板设计文件以 CC BY-SA 4.0 发布，工具以 Apache-2.0 发布：github.com/ANetResearch/ANetCardPCB。固件与应用在 github.com/ANetResearch/ANetCard，新增代码的许可还没有确定，所以我们不说固件是开源的。外壳有 STEP、STL 和 UV 打印图稿。

## 能自己刷固件吗？
能。用桌面版 Chrome 或 Edge，在网页上刷写。网络更新带签名（ECDSA P-256），更新失败会自动回滚。

## 用的什么芯片？
第四代主板的主控是 ESP32-S3R8，双核 240 MHz，8 MB PSRAM，16 MB Flash。现在实测过的，是上一代主板（ESP32-C6）上的固件 0.6.2。

## 卡片之间的消息安全吗？
卡片第一次启动时生成自己的身份，私钥留在卡片上。卡片之间的文字、快捷短语和语音消息端到端密封，经 ANet hub 中继，带签名的送达回执。卡片只收联系人和你自己节点的消息。注意：TF 卡上的录音和密钥没有加密。
