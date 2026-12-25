---
id: zh-press-01
channel: press
kind: press
audience: 媒体
title: ANet Card 发布：按下 A，留住家人的声音，也让智能体先问再做
assets: [prod-size-zh-16x9, prod-board-zh-16x9, prod-spec-zh-16x9, prod-inside-zh-16x9, key-song-zh-16x9, save-60-zh-16x9]
tags: []
cta: 加入等候名单
link: https://card.agentnetwork.org.cn/
paid: false
note: 短片首映当天上午十点由负责人亲自发出；日子变了，改日期一行。随稿附媒体资料包与这里列出的图片，每张图注明是渲染还是生成；资料包里另有一张背面图，看得见认证标志。不发给 Hackaday（对方不收新闻稿）。正文不引用任何人的话。编辑问到价格：价格在开放购买时公布，等候名单会先收到。编辑问到固件：源码可以看，不称开源。
source: 事实见 brief/facts.md；与英文版 en/press-01-release.md 同一天发，内容一致。
---
2027 年 1 月 18 日，香港——Chatchat Technology (HK) Limited 今天发布 ANet Card，一台磁带大小的随身终端。按下 A，它把家人的声音录进一张可以取出的 TF 卡；智能体做到需要人点头的地方，会把请求送到它的屏幕上，由人看清、选好、按 A 确认。ANet Card 已经量产，等候名单已经开放：https://card.agentnetwork.org.cn/ 。

**留住一段声音**

轻按 A，再按住 A，开始录音；同样再来一次，结束。录音是 WAV 文件，写在 TF 卡上，取出来，任何电脑都能播放。这一步不需要网络。卡片也可以开启自己的热点，手机扫码连接后，在浏览器里播放、下载、删除录音，不经过互联网。电源拨钮在 OFF 时，长按 A 或 B，卡片直接开机录音。

联网以后，录音可以转成文字，支持中文、英文、法文与西班牙文，再整理成一页：一段摘要，几件要做的事。转写由在线语音服务完成，用户填入自己开通的服务密钥。填入以后，TF 卡上的录音会在后台上传；不填，录音只留在 TF 卡上。录音文件没有加密，谁拿到 TF 卡都能播放。

卡片没有唤醒词，按键之后才开始听。整天记录的“随身记录”是一项单独的设置，默认关闭。

**先问，再做**

编程智能体（例如 Claude Code）请求权限、提出问题或等待方案批准时，请求会送到卡片上。屏幕亮起，灯光与振动提示，页面上是智能体的名称、要做的事、风险等级与剩余时间，光标停在“拒绝”。用方向键选择，按 A 确认。

高风险的请求在卡片上只能拒绝，批准须在手机或电脑上进行。到期没有处理的请求，按拒绝处理。免打扰时段内到达的请求，不响，也不亮屏。

**人和人之间**

联系人当面添加：两张卡片显示同样的四位数，双方核对、确认。之后可以互发文字与语音留言，端到端加密，语音单条至多 60 秒。

两个人见面时，还可以把两张卡贴在一起。双方都同意以后，各自的智能体交换一张便笺；录音与日记从不交换。这个功能叫 Kindred。

**按键与机身**

机身按 Game Boy Advance 与 GBA SP 的原装按键件设计：十字键与导电胶按前者，A、B 键帽按后者。按键的触点就在主板上，按下去先软后实，不看屏幕也知道按到了没有。

- 机身 89.2 × 57.6 × 11.0 mm，按键处厚 12.9 mm
- ESP32-S3R8，双核 240 MHz，8 MB PSRAM，16 MB Flash
- 1.47 英寸彩色屏，320 × 172
- 两只 MEMS 麦克风，喇叭，3.5 mm 耳机插座，TF 卡槽
- 2.4 GHz Wi‑Fi；正面六颗 RGB 灯，背面一个十字形的光；振动马达
- 62 × 30 × 3.5 mm 锂电池，USB‑C 充电
- 闹钟、待办、提醒，还有一个小游戏

**认证**

ANet Card 已取得 FCC 授权，通过环保（RoHS）与 CCC 认证，标志印在机身背面。

**公开的文件**

主板设计文件以 CC BY-SA 4.0 发布，工具以 Apache-2.0 发布，外壳提供 STEP 与 STL 文件：https://github.com/ANetResearch/ANetCardPCB 。固件与应用的源码可在 https://github.com/ANetResearch/ANetCard 查看。

**短片《存档》**

与产品一同发布的短片长六十秒。1988 年，六岁的女孩对着录音机唱《小星星》，唱到一半忘了后头。三十八年后，她按下 A，录下父亲的声音；她的女儿把那半首歌唱完。

**购买与资料**

开放购买的那一天，等候名单上的每一位先收到消息。带图注的图片在媒体资料包里，短片在同一页下载：https://anetresearch.github.io/ANetCardPCB/launch/#downloads-press 。需要评测用的卡片，请写信到下面的邮箱。

**关于 Chatchat Technology (HK) Limited**

Chatchat Technology (HK) Limited 位于香港，出品 ANet Card。ANet Card 是个人智能体网络 ANet 的随身终端。

**媒体联系**

ink@chatchat.space

Game Boy Advance 与 GBA SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。Claude Code 是 Anthropic 的商标，此处仅说明可配合使用的软件；本产品与 Anthropic 没有关联。产品图为三维渲染，外观与规格以实物为准。人物与场景由人工智能生成。
