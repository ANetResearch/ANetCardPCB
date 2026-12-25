"""Source of plan/calendar.json, gated.json, utm.json and budget.json, and of the generated parts of plan.zh.md and plan.en.md
(appendices A and B, the weekly load, the first week, the shot list).

    python3 plan/make.py [--d=YYYY-MM-DD]     D = 2027-01-18 (Monday) by default, so that D-21 is 2026-12-28

Edit the rows below, not the JSON files: every run writes them again. A row says when, where, by whom and what for a text is posted.
Title, pictures and link come from the head of the text (copy/<lang>/*.md, read with copy/build.py); a row names them only where the text
does not, and for boosts, reposts and paid variants. The notices (labels) follow from the pictures and from the text.
Four days count: P, the photographs of units from production are done; D, the first showing of the film Save; O, orders open; L, the first
deliveries. Only D has a date. A row waits for P when its channel or its pictures ask for photographs (COMMUNITY, NEEDS).
copy_status: "ready"; "fill-in", the text has bracketed gaps ([…] or 【…】); "rewrite", the poster writes it again in their own words (V2EX,
Reddit, Hacker News, Hackaday); "owner", no text in the library; "to-write", an id that the library does not know.
Every row speaks the language of its text; the other language of goals, measures and conditions stands in page/content/calendar.json,
which the page uses as well. After a run: python3 plan/check.py
"""
import datetime as dt
import json
import os
import re
import sys

PLAN = os.path.dirname(os.path.abspath(__file__))
LAUNCH = os.path.dirname(PLAN)
sys.path.insert(0, os.path.join(LAUNCH, 'copy'))
import build as texts  # noqa: E402    copy/build.py: the texts as they are now, and the rules on pictures, notices and links

D0 = dt.date(2027, 1, 18)
for _a in sys.argv[1:]:
    if _a.startswith('--d='):
        D0 = dt.date.fromisoformat(_a[4:])
WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
WDZ = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']


def load(*p):
    return json.load(open(os.path.join(LAUNCH, *p), encoding='utf-8'))


MANIFEST = load('media', 'manifest.json')
LIB = {c['id']: c for c in texts.build(texts.LANGS)[0]}
OTHER = {k: v for k, v in load('page', 'content', 'calendar.json').items() if k in ('zh', 'en')}      # {language wanted: {string of a row: translation}}

# ---------------------------------------------------------------- where the rows lead to
PAGE = {'zh': 'https://anetresearch.github.io/ANetCardPCB/launch/', 'en': 'https://anetresearch.github.io/ANetCardPCB/launch/en/'}
BOARD, FIRMWARE = 'https://github.com/ANetResearch/ANetCardPCB', 'https://github.com/ANetResearch/ANetCard'
DEST = {'landing': texts.HOME,                                        # the product page: general links, waiting list, from O on the orders
        'page': PAGE,                                                 # campaign page: press kit, downloads, booklet
        'cards': {k: v + '#cards' for k, v in PAGE.items()},          # campaign page: the maker of life cards
        'board': {'zh': BOARD, 'en': BOARD}, 'firmware': {'zh': FIRMWARE, 'en': FIRMWARE}}


def link(r, lib):
    """The link of the text, where it leads to the right page; else the page named by the row."""
    if not r.get('link'):
        return None
    own, head = DEST[r['link']][r['lang']], (lib or {}).get('link')
    if head and not texts.links(head, r['lang']) and (r['link'] == 'page' or not texts.CAMPAIGN.fullmatch(head)):
        return head
    return own


# ---------------------------------------------------------------- notices
SAID = ((r'三维渲染|3D render', 'render'), (r'GBA|Game\s*Boy', 'gba'), (r'人工智能生成|AI 生成|AI-generated|generated with AI', 'ai'),
        (r'连同其中的产品由人工智能生成|including the product in them, were generated', 'ai-product'))


def labels(assets, lang, lib=None, render=False, gba=False):
    """What the pictures ask for (copy/build.py knows them) and what the text itself says. ai-people: English rows with generated people (NY GBL 396-b)."""
    out = set((lib or {}).get('notices') or ())
    for a in assets:
        ai, rendered, scene = texts.asset_flags(a, MANIFEST)
        out |= {k for k, v in (('ai', ai), ('render', rendered), ('ai-product', scene), ('ai-people', lang == 'en' and texts.PEOPLE.match(a))) if v}
    out |= {k for rx, k in SAID if re.search(rx, (lib or {}).get('body', ''), re.I)}
    return sorted(out | ({'render'} if render else set()) | ({'gba'} if gba else set()))


# ---------------------------------------------------------------- the rows of the calendar
# R(day, channel, language, kind, copy id or None, who, time, Chinese brief, English brief, goal, measure, …)
# Optional: title, assets (where the text has none), link (a key of DEST), audience, condition, make (how it is made), render / gba (notices of a row
# without a text), tz, h (hours per person instead of the estimate below), paid, tier, test, variant.
Z, E_ = 'zh', 'en'
TZ = {'zh': 'Asia/Shanghai', 'en': 'America/New_York'}
C = []


def R(day, ch, lang, kind, copy, who, time, bz, be, goal, kpi, title='', assets=(), **kw):
    C.append(dict(day=day, channel=ch, lang=lang, kind=kind, copy=copy, assets=list(assets), who=who, time=time, title=title, brief={'zh': bz, 'en': be}, goal=goal, kpi=kpi, **kw))


# ======================================================== Chinese, before D
R(-20, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-06', 'B', '20:00',
  '为什么还要一颗真按键：一整套键的用处，键从哪里来（正文写明任天堂商标说明）。标题与话题不出现第三方商标。',
  'Why a real button: what the full set of keys is for, where the keys come from (Nintendo line in the text). No third-party mark in title or tags.',
  '怀旧人群的第一次认同', '收藏率；互动率', audience='怀旧、极客')
R(-20, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-04', 'A 口述 / B 起草 / A 定稿 / B 发', '21:00',
  '负责人的第一封信：为什么是一张卡片，为什么留着真正的按键，它一天里做些什么；文末写怎样加入等候名单。',
  'The first letter from A: why a card, why real keys, what it does in the course of a day; the waiting list at the end.',
  '让人认识做这张卡片的人；第一批公众号关注', '阅读数；新增关注；留言中的问题数', audience='全部', link='landing', make='周二上午 A 口述 30 分钟，B 按口述改稿并排版，A 定稿 1 小时。', h={'A': 1.5, 'B': 2.5})
R(-19, 'jike', Z, 'post', 'zh-jike-03', 'A', '12:00',
  '主板文件公开：告诉硬件与开源圈子里的人先看哪一张图，附仓库链接。',
  'The board files are public: which sheet to look at first, for the hardware and open-source circles, with the repository link.',
  '开源硬件的第一批反馈', 'GitHub issue 数；评论', title='主板文件公开了', audience='极客', link='board')
R(-18, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-01', 'B', '20:00',
  '人生卡片首发：十二张示例卡（注明示例），第 1 周提示“给 2026 存一张，哪怕是没什么特别的一天”；做卡器在活动页上，做好的卡只存在自己的设备里。',
  'Life cards begin: twelve example cards (marked as examples), week-1 prompt "save one card for 2026, even an ordinary day"; the card maker is on the campaign page, and a finished card is kept only on your own device.',
  '发起人生卡片；让人第一次动手', '收藏数；他人带 #人生卡片 的笔记数', audience='子女、父母', link='cards')
R(-18, 'weibo', Z, 'post', 'zh-weibo-06', 'B', '21:00',
  '年末一条：像素对话框“要保存吗？ ▶是 否”，6 秒按键短片，人生卡片入口。',
  'Year-end post: the pixel dialogue "Save? ▶Yes No", the 6-second key film, link to the life cards.',
  '年末话题；人生卡片入口', '转发数；他人带话题的帖子数', title='2026，要保存吗？', audience='全部', link='cards')
R(-17, 'bilibili', Z, 'video', 'zh-bilibili-10', 'B（定时发布）', '18:00',
  '元旦：短片《人生卡片》，六个人各念一张自己的卡；置顶评论请大家写自己的一张。',
  "New Year's Day: the film Life Cards, six people read one card each; the pinned comment asks for yours.",
  '人生卡片；怀旧人群', '播放；评论里写下的卡片数', audience='全部', link='cards')
R(-16, 'shipinhao', Z, 'video', 'zh-shipinhao-08', 'B', '20:00',
  '《人生卡片》竖版；最后一张是 2026 年 10 月的一个星期二。',
  'Life Cards, vertical; the last card is an ordinary Tuesday in October 2026.',
  '家庭转发', '转发率；完播率', audience='子女、长辈', link='cards')
R(-15, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-07', 'B', '20:00',
  '把主板当成一幅画：怎样看一块主板，里面有什么（设计文件渲染）。',
  'The board as a picture: how to read a board and what is on it (renders of the design files).',
  '极客与设计爱好者', '收藏率', audience='极客')
R(-14, 'bilibili', Z, 'video', 'zh-bilibili-05', 'B 剪 / A 审 / B 发', '18:00',
  '真实画面：编程智能体的请求到达，方向键离开默认的“拒绝”，A 确认，“已提交”。直接按 A 是拒绝，高风险只能拒绝，没人理会也是拒绝。无合成配音。',
  'Close Up 1, real footage: a request from a coding agent arrives, the cross key leaves the preselected "Deny", A confirms, "Answer sent". A pressed at once means Deny, high risk can only be denied, no answer is a no. No synthetic voice.',
  '极客的信任：真实演示', '平均播放进度；关注；评论中的技术问题', audience='极客', link='board', make='素材在 12 月 28 日拍好；B 周四剪（第 17 节），A 周一上午看成片 30 分钟。', h={'B': 0.5})
R(-13, 'douyin', Z, 'video', 'zh-douyin-05', 'B', '19:00',
  '按键短片；文案写零件来源与任天堂说明，话题不放第三方商标；按键声为后期制作。',
  'Key film; part origin and the Nintendo line in the text, no third-party marks as tags; key sounds post-produced.',
  '测试抖音对产品特写的反应', '5 秒留存；完播率；播放量', audience='怀旧')
R(-12, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-13', 'B', '20:00',
  '人生卡片第 2 周：搬家那天，门框上的身高线搬不走。示例卡一张，邀请做卡。',
  'Life cards week 2: moving day; the pencil marks on the door frame stay behind. One example card, invitation.',
  '人生卡片第二周', '收藏数；他人卡片数', audience='子女、怀旧', link='cards')
R(-11, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-02', 'B 写 / A 审 / B 发', '21:00',
  '为什么还要做一颗真正的按键：揉面的外婆与一颗键；键从哪里来；文末商标说明与渲染说明。',
  'Why a real button at all: a grandmother with floury hands and one key; where the keys come from; trademark and render notes at the end.',
  '怀旧与极客；公众号关注', '阅读完成率；新增关注', audience='怀旧、极客')
R(-10, 'douyin', Z, 'video', 'zh-douyin-09', 'B', '19:00',
  '《人生卡片》抖音版；勾选“内容由 AI 生成”。',
  'Life Cards on Douyin; "AI-generated" declared.',
  '人生卡片', '完播率；评论', audience='全部')
R(-10, 'zhihu', Z, 'article', 'zh-zhihu-02', 'B 改写 / A 审', '21:00',
  '回答“无人值守的编程智能体，权限确认怎么设计”：默认选中拒绝、高风险只能拒绝、到期视为拒绝；开头写利益相关。',
  'Answer on how to design permission prompts for unattended coding agents: Deny selected by default, high risk deny-only, expiry counts as denial; interest disclosed at the top.',
  '开发者的讨论', '赞同；收藏；评论质量', audience='极客', link='firmware', make='文字由 AI 起草，发布者通读改写，并在创作声明中选择相应项。', h={'B': 3, 'A': 0.5})
R(-9, 'v2ex', Z, 'thread', 'zh-v2ex-01', 'A（本人重写）', '10:00',
  '“分享创造”节点：做了一张批准编程智能体请求的卡片，主板文件公开。底稿由 A 用自己的话重写，附量产机的照片。',
  '"Share & create" node: a card for approving requests of coding agents, board files public. A rewrites the draft in A\'s own words and adds photographs of a unit from production.',
  '开发者社区', '回复；GitHub 引荐', audience='极客', link='board', make='V2EX 规则：不发 AI 生成的内容。')
R(-9, 'weibo', Z, 'video', 'zh-weibo-05', 'B', '12:00',
  '像素短片《按 A 继续》与审批规则一句。',
  'The pixel film and one line on the approval rule.',
  '微博存在感', '播放；转发', title='按 A 继续', audience='极客、怀旧')
R(-8, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-08', 'B', '20:00',
  '说明书八页：开机、轻按 A 再按住、WAV 写进 TF 卡、用卡片热点取回；语音成文需要联网。',
  "Eight pages of the booklet: power on, tap then hold A, WAV on the microSD card, retrieval over the card's hotspot; speech to text needs a network connection.",
  '把“录音属于自己”讲清楚', '收藏率；“怎么买”类评论数（答以等候名单）', audience='子女、父母')
R(-7, 'bilibili', Z, 'video', 'zh-bilibili-04', 'B', '18:00',
  '《真正的按键》21 秒；简介写零件来源、OpenTendo-AGB、按键声为后期制作；标签不放第三方商标。',
  '"A Real Button", 21 s; description: part origin, OpenTendo-AGB, key sounds post-produced; no third-party marks as tags.',
  '怀旧与极客', '平均播放进度；收藏', audience='怀旧、极客')
R(-6, 'douyin', Z, 'video', 'zh-douyin-06', 'B', '19:00',
  '《里面》展开图；尺寸、四层主板、四颗螺钉；设计文件在 GitHub。',
  '"All the Way In": size, four-layer board, four screws; files on GitHub.',
  '极客', '完播；收藏', audience='极客')
R(-6, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-14', 'B', '20:00',
  '人生卡片第 3 周：小时候坐过的后座。',
  "Life cards week 3: the back seat of a father's bicycle.",
  '人生卡片', '收藏；他人卡片数', audience='子女、怀旧', link='cards')
R(-5, 'weibo', Z, 'video', 'zh-weibo-04', 'B', '12:00',
  '《里面》微博版：主板与外壳一层一层打开。',
  '"All the Way In" on Weibo: board and case open layer by layer.',
  '覆盖', '播放；转发', title='打开给你看', audience='极客')
R(-4, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-05', 'B 写 / A 审', '21:00',
  '做卡三步：选场景、写标题日期和一句话、保存 3:4 竖图或 9:16 全屏图；卡片只在浏览器里生成，不上传；图片自带“AI 生成”标注；不要写孩子的全名、学校和住址。',
  'Three steps: choose a scene, write a title, a date and one line, save the 3:4 or the 9:16 picture; the card is made in the browser and never uploaded; every picture carries the "AI-generated" label; no child\'s full name, school or address.',
  '让子女带全家参与', '阅读数；转发', audience='子女、长辈', link='cards')
R(-3, 'bilibili', Z, 'video', 'zh-bilibili-02', 'B', '18:00',
  '《里面》30 秒；简介写主板与外壳由哪些部分组成、文件在哪里。不勾 AI 声明，渲染说明写在简介里。',
  '"All the Way In", 30 s; the description names the parts of board and case and where the files are. No AI declaration; render notice in the description.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='board')
R(-3, 'shipinhao', Z, 'video', 'zh-shipinhao-05', 'B', '20:00',
  '6 秒预告：A 键按下，灯亮。只写首映时间。',
  '6-second teaser: A goes down, lights fill. Premiere time only.',
  '首映预约', '预约数（如可用）；转发', audience='子女')
R(-3, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-09', 'B', '20:00',
  '门框上的身高线，刷墙前怎样存下来：拍、拓、量、讲。',
  'Pencil marks on the door frame before repainting: photograph, trace, measure, tell.',
  '首映前的情绪；真正有用', '收藏率', audience='子女、父母')
R(-1, 'weibo', Z, 'post', 'zh-weibo-03', 'B', '12:00',
  '两张门框并排：1988 年与今天；刷墙前先拍下来、讲一遍。',
  'Two door frames side by side, 1988 and today; photograph them and tell them before repainting.',
  '首映前的情绪', '转发', title='同一道门框', audience='子女')

# ======================================================== Chinese, D
R(0, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-01', 'B 发 / A 审', '07:30',
  '《存档》背后的事：为什么是这首歌，怎样拍（人物与房间为生成画面，卡片由设计数据渲染，音乐由代码写成），文末短片。',
  'The story behind "Save": why this song, how it was made (generated people and rooms, the card rendered from design data, music written as code), the film at the end.',
  '首映主阵地；公众号关注', '阅读数；新增关注；转发', audience='子女、父母', link='landing')
R(0, 'press', Z, 'press', 'zh-press-01', 'B 起草 / A 亲自发送', '10:00',
  '中文新闻稿：A 亲自发给少数科技与设计媒体的编辑，附新闻资料（渲染图逐张标注，照片来自量产机）；可以申请评测机；不引用任何人的话；不发给 Hackaday。',
  'Chinese press release: A sends it in person to a few technology and design editors, with the press kit (renderings labeled one by one, photographs of units from production); units for reviews can be asked for; no quotes; never to Hackaday.',
  '媒体报道', '回复；报道', audience='媒体', link='page', h={'B': 2, 'A': 1})
R(0, 'bilibili', Z, 'video', 'zh-bilibili-01', 'B', '12:00',
  '60 秒主片首映；简介写制作方法与声明；置顶评论链接《近看》01。',
  'Premiere of the 60-second film; method and declarations in the description; the pinned comment links Close Up 1.',
  '首映；把看故事的人引向《近看》', '播放量；平均播放进度；关注', audience='子女、极客', link='landing')
R(0, 'shipinhao', Z, 'video', 'zh-shipinhao-01', 'B', '12:00',
  '竖版主片；描述写给从家庭群点进来的人：“家里那盘老磁带，还在不在？”',
  'Vertical main film; copy written for people arriving from family chats: "Is the old tape still at home?"',
  '在家庭聊天中被转发', '转发数；完播率', audience='子女、长辈', link='landing')
R(0, 'weibo', Z, 'video', 'zh-weibo-01', 'B', '12:30',
  '横版主片首发。',
  'Landscape film premiere.',
  '覆盖', '播放；转发', title='《存档》', audience='全部', link='landing')
R(0, 'douyin', Z, 'video', 'zh-douyin-01', 'B', '19:00',
  '竖版主片；发文助手勾选“内容由 AI 生成”。',
  'Vertical main film; "AI-generated" declared.',
  '覆盖', '播放；完播率；关注', audience='子女', link='landing')
R(0, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-12', 'B', '20:00',
  '“1988 年，我唱到一半忘了”：正文第一行写明是短片；附怎样把老磁带转成数字文件。',
  '"In 1988 I forgot the rest of the song": first line says it is a film; how to digitize an old tape.',
  '首映；收藏', '收藏率；互动率', audience='子女、父母')

# ======================================================== Chinese, D+1 to D+30
R(1, 'jike', Z, 'post', 'zh-jike-01', 'B', '12:00',
  '拍《存档》的规矩：人可以是生成的，卡片按设计数据渲染，再放进画面。只讲这一支。',
  'The rule of "Save": people may be generated, the card is rendered from the design data and set into the picture. About this film only.',
  '设计与影像圈的信任', '评论', title='人可以是生成的，产品不行', audience='设计爱好者')
R(2, 'douyin', Z, 'video', 'zh-douyin-04', 'B', '19:00',
  '《凌晨两点》：默认停在“拒绝”，方向键选到“允许”，A 确认。',
  '"2 a.m.": rests on "Deny", right to "Allow", A confirms.',
  '开发者', '播放；评论里的技术问题', audience='极客')
R(2, 'jike', Z, 'post', 'zh-jike-02', 'B', '21:00',
  '审批的三条规矩，问大家怎样给智能体定规矩。',
  'The three approval rules; asks how others set rules for their agents.',
  '开发者讨论', '评论', title='光标一开始停在“拒绝”', audience='极客')
R(3, 'bilibili', Z, 'video', 'zh-bilibili-03', 'B', '18:00',
  '《凌晨两点》；置顶评论写审批的几条规矩。',
  '"2 a.m."; pinned comment lists the approval rules.',
  '开发者', '平均播放进度；收藏', audience='极客')
R(3, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-15', 'B', '20:00',
  '人生卡片第 4 周：小时候的一个夏夜。',
  'Life cards week 4: a summer night of childhood.',
  '人生卡片', '收藏；他人卡片数', audience='子女、怀旧', link='cards')
R(4, 'zhihu', Z, 'article', 'zh-zhihu-03', 'B 起草 / A 审定', '21:00',
  '开放主板：文件里有什么，能拿它做什么。主板文件 CC BY-SA 4.0，工具 Apache-2.0；固件不称开源。',
  'The open board: what is in the files and what one may do with them. Board files CC BY-SA 4.0, tools Apache-2.0; the firmware is not called open source.',
  '极客的信任', '收藏；GitHub 引荐', audience='极客', link='board', make='B 通读改写，A 核对事实（30 分钟）；发布时在正文写明利益相关。', h={'A': 0.5, 'B': 2.5})
R(5, 'shipinhao', Z, 'video', 'zh-shipinhao-02', 'B', '20:00',
  '外婆在灶前讲红烧肉，声音整理成一页（需要联网）。',
  'Grandma tells the braised pork at the stove; her voice becomes a page (needs a network connection).',
  '长辈与子女', '转发数；完播率', audience='长辈、子女')
R(6, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-04', 'B', '20:00',
  '外婆的红烧肉没有克数：站在灶边边做边录，问火候不问克数。',
  "Grandma's braised pork has no grams: record at the stove, ask about heat and timing, not weights.",
  '子女的收藏', '收藏率', audience='子女')
R(7, 'douyin', Z, 'video', 'zh-douyin-03', 'B', '19:00',
  '《慢慢讲》抖音版。',
  '"Take your time" on Douyin.',
  '长辈题材', '完播率；播放', audience='长辈、子女')
R(8, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-05', 'B', '20:00',
  '凌晨两点，请求到达：页面上写着什么，怎样选，我们定了哪几条规矩。',
  'A long job stops at 2 a.m. and asks: what the request page says, how to choose, and the rules we set.',
  '开发者', '收藏率', audience='极客')
R(9, 'kuaishou', Z, 'video', 'zh-kuaishou-01', 'B', '19:00',
  '同一情景的快手版。只作自然发布。',
  'The same scene on Kuaishou. Organic only.',
  '长辈题材（可选渠道）', '播放；转发', audience='长辈、子女')
R(9, 'shipinhao', Z, 'video', 'zh-shipinhao-03', 'B', '20:00',
  '孙子教爷爷“按住，说话，松开”，情景短片。只作自然发布。',
  'A grandson teaches "hold, speak, let go"; scene film. Organic only.',
  '长辈题材', '转发；完播', audience='长辈、子女')
R(10, 'bilibili', Z, 'video', 'zh-bilibili-06', 'B 剪 / A 审 / B 发', '18:00',
  '电脑、手机与卡片同时收到，先到的有效回答算数；免打扰时段不亮屏；到时间没人理会，就是拒绝。',
  'Close Up 2: one request, three devices. The first valid answer counts; quiet hours keep the card dark; when time runs out, the answer is no.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='firmware', make='素材在 12 月 28 日拍好。', h={'A': 0.5, 'B': 4.5})
R(10, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-16', 'B', '20:00',
  '人生卡片第 5 周：只有一个人会做的那道菜。',
  'Life cards week 5: the dish only one person in the family can make.',
  '人生卡片', '收藏；他人卡片数', audience='子女、长辈', link='cards')
R(11, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-03', 'B 发 / A 审', '07:30',
  '给爸妈录一段声音，要问哪十二个问题：用手机就可以；先告诉对方在录。产品只出现一次。',
  'Twelve questions to ask your parents: a phone will do; tell them you are recording. The product appears once.',
  '真正有用的内容；转发到家庭群', '转发数；收藏', audience='子女、长辈', link='landing')
R(11, 'zhihu', Z, 'article', 'zh-zhihu-01', 'B 改写 / A 审', '21:00',
  '回答“怎样把父母的声音长久保存”：录什么、用什么录、格式、存在哪里、怎么找到；开头写利益相关。',
  "Answer on keeping parents' voices for decades: what to record, with what, which format, where, how to find it again; interest disclosed first.",
  '长尾搜索', '赞同；收藏', audience='子女', make='文字由 AI 起草，发布者通读改写，并在创作声明中选择相应项。')
R(12, 'douyin', Z, 'video', 'zh-douyin-08', 'B', '19:00',
  '1995 年弟弟喊“存档”，今天他轻声说同一句；情景短片。',
  'In 1995 the brother shouts "Save it", today he whispers it; scene film.',
  '子女人群', '完播；转发', audience='子女')
R(12, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-02', 'B', '20:00',
  '给爸录段声音，别先问大问题：饭桌上就能问的小问题清单。',
  'Recording Dad: do not start with the big questions; a list of small ones for the dinner table.',
  '回家前的收藏', '收藏率', audience='子女')
R(13, 'weibo', Z, 'video', 'zh-weibo-02', 'B', '12:00',
  '孩子头一回自己骑出去那天喊的那一句；《第一次》。',
  'What a child calls out on the day of the first bike ride alone; "First Times".',
  '父母', '转发', title='第一次', audience='父母')
R(13, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-11', 'B', '20:00',
  '教爸妈用新东西，只教一个键：几个教长辈的办法，用什么设备都适用（配图取自情景短片）。',
  'Teaching parents something new: teach one key; methods that work with any device (picture from the scene film).',
  '长辈的子女', '收藏率', audience='子女')
R(14, 'douyin', Z, 'video', 'zh-douyin-02', 'B', '19:00',
  '《第一次》抖音版。只作自然发布。',
  '"First times" on Douyin. Organic only.',
  '父母', '完播', audience='父母')
R(14, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-03', 'B', '20:00',
  '孩子的第一次来不及掏手机：留下一句原话、一个日期、一个在场的人。',
  "A child's first time comes before you find the phone: keep the exact words, a date and who was there.",
  '父母', '收藏率', audience='父母')
R(15, 'douyin', Z, 'video', 'zh-douyin-07', 'B', '19:00',
  '门框上的身高线，情景短片。只作自然发布。',
  'The door-frame scene film. Organic only.',
  '子女与父母', '完播；转发', audience='子女、父母')
R(15, 'kuaishou', Z, 'video', 'zh-kuaishou-02', 'B', '19:00',
  '《第一次》快手版。只作自然发布。',
  '"First times" on Kuaishou. Organic only.',
  '父母（可选渠道）', '播放', audience='父母')
R(16, 'shipinhao', Z, 'video', 'zh-shipinhao-07', 'B', '20:00',
  '春运返乡的情景短片《到了，说一声》：站台上把卡片交到孩子手里，到了以后发一段语音。片中只有成年人，可用于付费。',
  'Spring Festival travel: the scene film "Say When You Get There": the card handed over on the platform, a voice message on arrival. Adults only, so cleared for paid use.',
  '返乡路上的家庭转发', '转发数；完播率', audience='子女、长辈')
R(16, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-17', 'B', '20:00',
  '人生卡片第 6 周：回家的那趟车。',
  'Life cards week 6: the train home.',
  '人生卡片', '收藏；他人卡片数', audience='子女', link='cards')
R(17, 'shipinhao', Z, 'video', 'zh-shipinhao-04', 'B', '20:00',
  '灶前的情景短片。只作自然发布。',
  'The scene film at the stove. Organic only.',
  '长辈与子女', '转发；完播', audience='长辈、子女')
R(18, 'douyin', Z, 'video', 'zh-douyin-12', 'B（定时发布）', '17:00',
  '除夕：为这一晚写的四句话，配《存档》30 秒版。',
  'New Year\'s Eve: four lines written for the evening, with the 30-second cut of "Save".',
  '覆盖', '播放', audience='子女')
R(18, 'shipinhao', Z, 'video', 'zh-shipinhao-06', 'B（定时发布）', '17:00',
  '除夕。《存档》30 秒版；一句“今晚，记得存档”。',
  'New Year\'s Eve. "Save" in 30 s; one line: "Tonight, remember to save."',
  '除夕的家庭转发', '转发数', audience='子女、长辈')
R(18, 'weibo', Z, 'post', 'zh-weibo-07', 'B（定时发布）', '17:00',
  '除夕微博。',
  "New Year's Eve on Weibo.",
  '覆盖', '转发', title='今晚，记得存档', audience='全部')
R(19, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-18', 'B（定时发布）', '10:00',
  '若已获至少 6 位作者书面同意：展示他们的卡并署名；否则只发团队的示例卡并说明是示例。',
  "If at least six makers agreed in writing: their cards with credit; otherwise the team's example cards, marked as examples.",
  '让参与被看见', '收藏；新作者数', audience='全部', condition='作者同意 ≥ 6；否则换示例卡')
R(20, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-25', 'B（定时发布）', '10:00',
  '写给父母：和孩子一起，用做卡器给外公外婆做一张卡；孩子负责说，大人负责打字。',
  'For parents: make a card for the grandparents together with the child; the child talks, the adult types.',
  '一家三代一起做的一件小事', '收藏；他人卡片数', audience='父母', link='cards')
R(23, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-19', 'B', '20:00',
  '人生卡片第 7 周：过年翻出来的一样旧东西。',
  'Life cards week 7: an old thing found over the holiday.',
  '人生卡片', '收藏；他人卡片数', audience='子女、长辈', link='cards')
R(25, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-10', 'B（定时发布）', '20:00',
  '同一个机身，换六种图案：11 种外观为什么这样分（全部为渲染）。',
  'One body, six prints: why the eleven styles are split this way (all renders).',
  '假期里的轻内容', '收藏；评论中的颜色偏好', audience='设计爱好者')
R(28, 'v2ex', Z, 'thread', 'zh-v2ex-02', 'A（本人重写）', '10:00',
  '先说卡片怎样存、怎样取录音，再问两个取舍：文件要不要加密；转写用一个总开关，还是一段一段地选。只提问，不承诺。',
  'How the card keeps recordings, then two choices put to the readers: encrypt the files, or keep them readable on any computer; one switch for transcription, or a choice for each recording. Questions only, no promise.',
  '开发者的真实意见', '回复质量', audience='极客', link='firmware', make='V2EX 规则：不发 AI 生成的内容，本人重写。')
R(29, 'bilibili', Z, 'video', 'zh-bilibili-07', 'B 剪 / A 审 / B 发', '18:00',
  '拧开以后，把主板放到公开的设计文件旁边，一层一层看；线宽只有八种。',
  'Close Up 3: four screws come out, and the board lies beside its public design files, layer by layer, with only eight track widths.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='board', make='素材在 12 月 28 日拍好；各层的画面从设计软件导出。', h={'A': 0.5, 'B': 4.5})
R(30, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-20', 'B', '20:00',
  '人生卡片第 8 周。',
  'Life cards week 8: the first pay.',
  '人生卡片', '收藏；他人卡片数', audience='子女', link='cards')
R(30, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-06', 'A 写 / B 发', '21:00',
  '每月信，跟着一段录音走一遍：一个文件，一页字，存两份，过一阵再听。',
  'The monthly letter follows one recording: a file, a page, two copies, and listening to it again later.',
  '留存', '阅读数；取关数', audience='全部', link='landing')
R(30, 'weibo', Z, 'post', 'zh-weibo-08', 'B', '21:30',
  '主板上的线宽，从 59 种减到 8 种；单独成篇，与每月信同一晚。',
  'From 59 track widths on the board to eight; a piece of its own, on the evening of the monthly letter.',
  '留存', '转发', title='八种线宽', audience='全部')

# ======================================================== Chinese, month by month
R(31, 'douyin', Z, 'video', 'zh-douyin-10', 'B', '19:00',
  '情景短片《等我点头》：一对夫妻，半夜，智能体来请求。片中只有成年人，可用于付费。',
  'Scene film "A Nod From Me": a couple, two in the morning, a request from an agent. Adults only, so cleared for paid use.',
  '极客与他们的家人', '完播率；转发', audience='极客')
R(35, 'douyin', Z, 'repost', 'zh-douyin-01', 'B', '19:00',
  '《存档》30 秒版重发，只换封面（一个变量）。',
  '"Save" 30 s again, only the cover changed (one variable).',
  '复测封面', '5 秒留存对比', title='六岁那年', assets=['save-30-zh-9x16'], audience='子女')
R(37, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-21', 'B', '20:00',
  '人生卡片每周提示：第一次骑车。',
  'Life cards weekly prompt: a first bicycle ride.',
  '人生卡片', '收藏；他人卡片数', audience='全部', link='cards')
R(38, 'douyin', Z, 'video', 'zh-douyin-11', 'B', '19:00',
  '情景短片《早就松手了》，与第 9 周的卡片《第一次骑车》同一周。只作自然发布。',
  'Scene film "Already Let Go", in the week of the card "First bicycle ride". Organic only.',
  '父母', '完播率', audience='父母')
R(42, 'shipinhao', Z, 'repost', 'zh-shipinhao-02', 'B', '20:00',
  '《慢慢讲》原样重发一次。',
  '"Take your time" posted again, unchanged.',
  '复测开头', '完播率对比', title='您慢慢讲', assets=['slow-25-zh-9x16'], audience='长辈、子女')
R(44, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-22', 'B', '20:00',
  '人生卡片每周提示：考砸了那天。',
  'Life cards weekly prompt: the day an exam went wrong.',
  '人生卡片', '收藏；他人卡片数', audience='全部', link='cards')
R(47, 'shipinhao', Z, 'video', 'zh-shipinhao-09', 'B', '20:00',
  '《早就松手了》视频号版。只作自然发布。',
  '"Already Let Go" on Channels. Organic only.',
  '家庭转发', '转发率', audience='父母、长辈')
R(49, 'douyin', Z, 'repost', 'zh-douyin-04', 'B', '19:00',
  '重发，只换标题。',
  'Again, only the title changed.',
  '复测标题', '播放对比', title='凌晨两点', assets=['night-22-zh-9x16'], audience='极客')
R(51, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-23', 'B', '20:00',
  '人生卡片每周提示：最后一颗乳牙。',
  'Life cards weekly prompt: the last milk tooth.',
  '人生卡片', '收藏；他人卡片数', audience='全部', link='cards')
R(57, 'bilibili', Z, 'video', 'zh-bilibili-08', 'B 剪 / A 审 / B 发', '18:00',
  '录音为什么要两下；一段声音怎样变成一页，四种语言各一次。',
  'Close Up 4: why a recording starts with a tap and then a hold, and how a voice becomes a page, once in each of four languages.',
  '留存', '平均播放进度', audience='极客', link='landing', make='素材在 12 月 28 日拍好。', h={'A': 0.5, 'B': 4.5})
R(58, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-24', 'B', '20:00',
  '人生卡片每周提示：接到录取通知书。',
  'Life cards weekly prompt: the letter you waited for.',
  '人生卡片', '收藏；他人卡片数', audience='全部', link='cards')
R(58, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-07', 'A 写 / B 发', '21:00',
  '每月信：头一回选零件，第二回选按法；录音为什么是“轻按，再按住”。',
  'The monthly letter: the A key was chosen twice, first the part, then the way to press it. Why a recording takes two movements.',
  '留存', '阅读数；取关数', audience='全部', link='landing')
R(63, 'kuaishou', Z, 'repost', 'zh-kuaishou-02', 'B', '19:00',
  '春季重发。',
  'Spring repost.',
  '父母', '播放', title='外婆，我会骑车啦', assets=['first-22-zh-9x16'], audience='父母')
R(85, 'bilibili', Z, 'video', 'zh-bilibili-09', 'B 剪 / A 审 / B 发', '18:00',
  'Kindred：双方都同意，两边的智能体才交换一张便笺；有一个人不同意，便笺就不交换。录音与日记从不交换。两种情况都拍。',
  'Close Up 5, Kindred: two cards touch. Notes are exchanged only when both people agree; when one of them does not, no note is exchanged. Recordings and the diary never are. Both cases are filmed.',
  '留存', '平均播放进度', audience='极客', link='landing', make='素材在 12 月 28 日拍好。', h={'A': 0.5, 'B': 4.5})
R(86, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-08', 'A 写 / B 发', '21:00',
  '每月信，写给不写程序的人：光标为什么停在“拒绝”，为什么没人回答就算不行。',
  'The monthly letter, for people who do not write software: an agent asks before it acts. Why the cursor rests on Deny, and why no answer is a no.',
  '留存', '阅读数；取关数', audience='全部', link='landing')

# ======================================================== English, before D
R(-21, 'github', E_, 'post', 'en-github-01', 'C drafts / A approves / C posts', '09:00',
  'GitHub 开启 Discussions：一条欢迎帖，写清可以问什么、我们怎样回答。',
  'Discussions open on GitHub with a welcome post: what to ask, what we answer.',
  'A place where developers can ask', 'Stars; watchers; first outside questions', audience='geeks', link='board', h={'C': 1, 'A': 0.25})
R(-20, 'x', E_, 'thread', 'en-x-03', 'A writes / C posts', '09:00',
  '主板是怎么画的：85.60 × 53.98 mm，四层，一个网络类一种线宽；配图用设计文件生成的主板图。',
  'How the board was drawn: 85.60 × 53.98 mm, four layers, one width per net class; pictures generated from the design files.',
  'Credibility with makers', 'Engagement rate; GitHub clicks', title='How the board was drawn', audience='geeks', link='board', make='Board pictures from site/static of the ANetCardPCB repository, except spec-photo.jpg; A checks every picture for printed words before use.', h={'A': 1, 'C': 1})
R(-19, 'linkedin', E_, 'post', 'en-linkedin-02', 'C drafts / A edits and posts', '16:00',
  '这颗键是怎样选出来的，A 自己的话。',
  "How the key was chosen, in A's own words.",
  'Trust in the people behind it (optional channel)', 'Reactions; comments', title='How the key was chosen', audience='press, partners', h={'C': 1, 'A': 0.5})
R(-18, 'instagram', E_, 'post', 'en-instagram-08', 'C', '09:00',
  '人生卡片第 1 周轮播。',
  'Life cards week 1 carousel: the twelve example cards and the prompt.',
  'Start the life cards abroad', 'Saves; shares; tagged posts by others', title='Save 2026?', audience='nostalgic adults', link='cards')
R(-18, 'x', E_, 'post', 'en-x-11', 'C', '09:00',
  '人生卡片第 1 周英文版。',
  'Life cards week 1: save one card for 2026; an ordinary Tuesday is enough.',
  'Start the life cards abroad', 'Replies with own cards; reposts', title='Save 2026?', audience='nostalgic adults', link='cards')
R(-17, 'x', E_, 'video', 'en-x-20', 'C (scheduled)', '09:00',
  '元旦：短片《人生卡片》英文版，六个人各念一张卡。',
  "New Year's Day: the film Life Cards, six people read one card each.",
  'Life cards', 'Views; replies with own cards', title='Life Cards', audience='nostalgic adults', link='cards')
R(-17, 'instagram', E_, 'reel', 'en-instagram-20', 'C (scheduled)', '12:00',
  '《人生卡片》英文竖版。',
  'Life Cards as a Reel.',
  'Life cards', 'Shares; saves', title='What would yours say?', audience='nostalgic adults', link='cards')
R(-16, 'youtube', E_, 'video', 'en-youtube-10', 'C', '10:00',
  '《人生卡片》长视频位；“AI use”选是。',
  'Life Cards as a regular upload; "AI use": Yes.',
  'Life cards; search', 'Views; comments', audience='nostalgic adults', link='cards')
R(-15, 'tiktok', E_, 'video', 'en-tiktok-04', 'C', '09:00',
  '《人生卡片》英文竖版。',
  'Life Cards, vertical.',
  'Life cards', 'Completion; comments', title='Which day would you put on a card?', audience='nostalgic adults')
R(-14, 'hackaday', E_, 'project', None, 'A (C checks the photos)', '09:00',
  '项目页：量产机的照片，项目日志 1，设计图标为 CAD 渲染；不放生成画面；A 亲写。',
  'Photographs of a unit from production, project log 1, design pictures labeled as CAD renders; no generated pictures; written by A.',
  'Credibility with hardware people', 'Followers; skulls; comments', title='Hackaday.io project page', audience='geeks', link='board', make='A writes it on Thursday (3 h); C selects the photographs and checks the labels (1 h). Hackaday.io deletes AI-generated content.', render=True, h={'A': 0.25, 'C': 1})
R(-14, 'youtube', E_, 'video', 'en-youtube-05', 'A / C', '10:00',
  '《近看》01 的英文字幕版（真实画面，无合成配音；“AI use”选否）。',
  'With English subtitles; real footage, no synthetic voice; "AI use": No.',
  'Proof of the core function', 'Average view duration; subscribers', audience='geeks', link='firmware', h={'C': 0.5})
R(-13, 'x', E_, 'video', 'en-x-12', 'A / C', '09:00',
  '25 秒真实片段：请求到达，方向键离开“拒绝”，A 确认，“已提交”。',
  '25 s of real footage: a request arrives, the cross key leaves "Deny", A confirms, "Answer sent".',
  'The hero mechanic, shown for real', 'Video views; engagement rate', title='It asks. You decide.', audience='geeks', link='firmware', make='C cuts it from clip-approve (section 17).', h={'C': 0.75})
R(-12, 'reddit', E_, 'thread', 'en-reddit-02', 'A', '10:00',
  '发在 r/PCB 或 r/electronics：线宽怎样从 59 种减到 8 种，附全部文件与吃紧的地方；先问版主；A 用自己的话写。',
  'On r/PCB or r/electronics: how 59 track widths became eight, with all files and the tight places; moderators asked first; written by A.',
  'Real feedback from board designers', 'Findings in comments', audience='geeks', condition='moderator permission received', link='board')
R(-12, 'instagram', E_, 'post', 'en-instagram-09', 'C', '12:00',
  '人生卡片第 2 周。',
  'Life cards week 2: snow day.',
  'Life cards', 'Saves', title='Snow day', audience='nostalgic adults', link='cards')
R(-11, 'instagram', E_, 'post', 'en-instagram-05', 'C', '09:00',
  '八张海外生活照片轮播，手掌那张放最后。',
  'Carousel of eight international scenes, the palm last.',
  'The voice-diary audience', 'Saves; shares', title='Small things count', audience='adults')
R(-11, 'x', E_, 'thread', 'en-x-09', 'C', '09:00',
  '按键短片，商标说明作为回复紧随其后。',
  'Key film; the trademark line follows as a reply.',
  'Nostalgic and maker overlap', 'Views; engagement rate', title='A real button', audience='nostalgic adults')
R(-8, 'tiktok', E_, 'video', 'en-tiktok-02', 'C', '09:00',
  '按键短片；“Your brand”声明。',
  'Key film; "Your brand" disclosure; the trademark line stays in the caption.',
  'Reach', 'Views; completion', title='Some things deserve a real button', audience='nostalgic adults')
R(-8, 'youtube', E_, 'video', 'en-youtube-04', 'C', '10:00',
  '《里面》；“AI use”选否，保留渲染说明。',
  '"All the Way In"; "AI use": No; render notice kept.',
  'Open hardware signal', 'Views; GitHub clicks', audience='geeks', link='board')
R(-7, 'hackaday', E_, 'log', None, 'A', '09:00',
  '项目日志 2：按键触点。',
  'How the contacts are shaped, after OpenTendo-AGB.',
  'Credibility', 'Followers', title='Log 2: the key contact geometry', audience='geeks', gba=True, render=True, h={'A': 2})
R(-6, 'x', E_, 'video', 'en-x-08', 'C', '09:00',
  '展开图短片；仓库链接放在回复里。',
  'Exploded-view film; repository link in a reply.',
  'Open hardware signal', 'GitHub clicks; stars', title='Care, all the way in', audience='geeks', link='board')
R(-5, 'reddit', E_, 'thread', 'en-reddit-01', 'A', '10:00',
  'r/esp32 展示帖：用 A 的个人账号，先问版主；第一人称，照片在前。',
  "Showcase on r/esp32 from A's own account, moderators asked first; first person, photographs first.",
  'Developer interest', 'Comments; GitHub referrals', audience='geeks', link='board', condition='moderator permission received')
R(-5, 'instagram', E_, 'post', 'en-instagram-10', 'C', '12:00',
  '人生卡片第 3 周。',
  'Life cards week 3: our first computer.',
  'Life cards', 'Saves', title='Our first computer', audience='nostalgic adults', link='cards')
R(-4, 'instagram', E_, 'post', 'en-instagram-04', 'C', '09:00',
  '三张轮播：门框、两次按下、A 键。',
  'Carousel of three: the door frame pair, the two presses, the A key.',
  'Emotion before the premiere', 'Saves; shares', title='The same door frame', audience='adults')
R(-3, 'x', E_, 'post', 'en-x-13', 'C', '09:00',
  '首映预告：一首用了三十八年才唱完的歌。',
  'Teaser: Monday, a film about a song that took thirty-eight years to finish.',
  'Premiere reminder', 'Engagement rate', title='Monday', audience='all')
R(-3, 'shorts', E_, 'video', 'en-shorts-02', 'C', '16:00',
  '像素短片《按 A 继续》。',
  'The pixel film "Press A to Continue".',
  'Reach', 'Views', audience='geeks')

# ======================================================== English, D
R(0, 'press', E_, 'press', 'en-press-01', 'C drafts / A sends', '09:00',
  '英文新闻稿与新闻资料；A 另给五位编辑写个人短信；可以申请评测机；不发给 Hackaday。',
  'Press release and press kit; A adds five personal notes to editors; units for reviews can be asked for; never to Hackaday.',
  'Editorial coverage', 'Replies; articles', audience='press', link='page', h={'C': 3, 'A': 1})
R(0, 'x', E_, 'video', 'en-x-01', 'C', '09:00',
  '主片；链接放在自己的回复里。',
  'The film; the link in a reply to our own post.',
  'Premiere', 'Views; engagement rate', title='Save', audience='all', link='landing')
R(0, 'youtube', E_, 'video', 'en-youtube-01', 'C', '10:00',
  '主片首映；“AI use”选是；章节；英文字幕。',
  'Premiere; "AI use": Yes; chapters; English SRT.',
  'Premiere', 'Views; average view duration', audience='all', link='landing')
R(0, 'instagram', E_, 'post', 'en-instagram-03', 'C', '12:00',
  '主视觉单图；打开 AI 标签。',
  'The key visual; AI label on.',
  'Premiere', 'Reach; saves', title='The half-sung song', audience='all')

# ======================================================== English, D+1 to D+30
R(1, 'hackernews', E_, 'thread', 'en-hackernews-01', 'A', '08:00',
  '文案库只给要点；A 亲自写、亲自回复；链接主板仓库，不链产品页。',
  'The library gives points only; A writes the post and answers every comment in person; it links the board repository, not the product page.',
  'Developer reach', 'Points; comments; GitHub stars that day', audience='geeks', link='board', make='A only. 08:00 Pacific is 00:00 in Beijing: A answers until 04:00 and is off duty until 12:00 (rota in section 5.2). The time is an assumption to test.', tz='America/Los_Angeles', h={'A': 6})
R(1, 'x', E_, 'thread', 'en-x-02', 'C', '12:00',
  '线程：故事怎样拍成，哪些部分是生成的、渲染的、真实的。',
  'A thread: how the story was made, and which parts are generated, rendered and real.',
  'Trust', 'Engagement rate', title='How the film was made', audience='all', link='landing')
R(2, 'hackaday', E_, 'email', 'en-hackaday-01', 'A', '09:00',
  '文案库给要点；A 写给 tips@hackaday.com，链接项目页。',
  'The library gives points; A writes to tips@hackaday.com, linking the project page.',
  'Editorial pickup', 'Article yes/no', audience='press')
R(2, 'x', E_, 'video', 'en-x-05', 'C', '09:00',
  '《凌晨两点》，字幕与链接回复。',
  '"2 a.m." with SRT; link in a reply.',
  'Developer reach', 'Views; engagement rate', title='2 a.m.', audience='geeks', link='landing')
R(2, 'instagram', E_, 'post', 'en-instagram-11', 'C', '12:00',
  '人生卡片第 4 周。',
  "Life cards week 4: Dad's tape for the drive.",
  'Life cards', 'Saves; tagged posts', title="Dad's tape for the drive", audience='nostalgic adults', link='cards')
R(3, 'instagram', E_, 'reel', 'en-instagram-02', 'C', '09:00',
  'Reels 版。',
  'As a Reel.',
  'Developer reach', 'Reach', title='2 a.m.', audience='geeks')
R(3, 'x', E_, 'post', 'en-x-10', 'C', '12:00',
  '只讲等候名单的一条帖子：怎样加入，加入以后会收到什么。',
  'The one post about the waiting list alone: how to join, and what you get for it.',
  'Waiting list', 'Clicks; new addresses', title='Join the waiting list', audience='all', link='landing')
R(4, 'shorts', E_, 'video', 'en-shorts-01', 'C', '16:00',
  '30 秒竖版；“AI use”选是。',
  'The 30-second vertical cut; "AI use": Yes.',
  'Reach', 'Views', audience='all', link='landing')
R(6, 'tiktok', E_, 'video', 'en-tiktok-03', 'C', '09:00',
  '情景短片。开头 1995 年两个孩子握着手柄，所以只作自然发布，永不付费。',
  'Scene film. It opens in 1995 on two children holding game pads, so organic only, never paid.',
  'Reach', 'Views; completion', title='Did you save it?', audience='adults')
R(6, 'youtube', E_, 'video', 'en-youtube-02', 'C', '10:00',
  '《凌晨两点》长视频位。',
  '"2 a.m." as a regular upload.',
  'Search', 'Views', audience='geeks', link='landing')
R(8, 'x', E_, 'thread', 'en-x-04', 'C', '09:00',
  '线程：为什么要键，键用来做什么；商标说明放在末尾。',
  'A thread: why keys, and what they are for; the trademark line stands at the end.',
  'Agent developers', 'Engagement rate', title='Some things deserve a real button', audience='geeks', link='landing')
R(8, 'reddit', E_, 'thread', None, 'A', '10:00',
  'A 发在指定帖或经版主同意；第一人称；附 25 秒真实画面。',
  'By A, in the designated thread or with moderator permission; first person; with the 25 seconds of real footage.',
  'Agent developers', 'Comments; GitHub referrals', title='r/ClaudeAI: approving agent requests on a card', audience='geeks', link='firmware', condition='moderator permission or designated thread')
R(9, 'x', E_, 'video', 'en-x-07', 'C', '09:00',
  '《慢慢讲》，字幕与链接回复。',
  '"Take Your Time" with subtitles; link in a reply.',
  'Adult children', 'Views', title='Take your time', audience='adults', link='landing')
R(9, 'instagram', E_, 'post', 'en-instagram-12', 'C', '12:00',
  '人生卡片第 5 周。',
  "Life cards week 5: Nan's handwriting.",
  'Life cards', 'Saves', title="Nan's handwriting", audience='nostalgic adults', link='cards')
R(9, 'linkedin', E_, 'post', 'en-linkedin-01', 'C drafts / A edits and posts', '16:00',
  '智能体该在哪里问人：A 的帖子，链接放第一条评论。',
  "By A: where an agent's question should land; link in the first comment.",
  'Engineering leads (optional channel)', 'Reactions; comments', title='Where should an agent ask?', audience='geeks', link='landing', h={'C': 1, 'A': 0.5})
R(10, 'instagram', E_, 'post', 'en-instagram-07', 'C', '09:00',
  '两张轮播：一份菜谱，一位父亲。',
  'Carousel of two: a recipe, a father.',
  'Adult children', 'Saves', title="Grandma's braised pork", audience='adults')
R(10, 'reddit', E_, 'thread', 'en-reddit-03', 'A', '10:00',
  '只在版规允许时：先给价值，不链产品，不提产品名，除非有人问。',
  'Only where the sidebar allows: value first, no product link, no product name unless asked.',
  'Goodwill in a non-tech community', 'Comments', audience='adults', condition='rules checked', h={'A': 1.5})
R(13, 'tiktok', E_, 'video', 'en-tiktok-01', 'C', '09:00',
  '情景短片，只作自然发布。',
  'Scene film, organic only.',
  'Reach', 'Views', title="Nan's pie", audience='adults')
R(13, 'instagram', E_, 'post', 'en-instagram-22', 'C', '10:00',
  '写给父母：周日半小时，和孩子一起给外公外婆做一张卡。',
  'For parents: half an hour on a Sunday, a card for a grandparent made together.',
  'Something small for three generations', 'Saves; cards made by others', title='With your child: a card for a grandparent', audience='parents', link='cards')
R(13, 'youtube', E_, 'video', 'en-youtube-06', 'A / C', '10:00',
  '《近看》02 的英文字幕版：一个请求，三台设备。',
  'With English subtitles.',
  'Proof', 'Average view duration', audience='geeks', link='firmware')
R(15, 'x', E_, 'thread', 'en-x-14', 'A / C', '09:00',
  '日记里的一页是怎样来的：说话，录音留在 microSD 卡上，联网写成文字，四种语言，一段摘要与待办；也可以用卡片自己的热点取回录音。',
  "How a page of the diary comes about: talk, the recording stays on the microSD card, text over the network in four languages, a summary and to-dos; or fetch the recording over the card's own hotspot.",
  'What the card does', 'Engagement rate; replies', title='How a page of the diary comes about', audience='geeks', link='landing')
R(15, 'reddit', E_, 'thread', None, 'A', '10:00',
  'A 发；先读版规；第一人称；照片在前。',
  'By A; read the sidebar first; first person; photographs first.',
  'Maker community', 'Comments', title='r/cyberdeck: a card-sized terminal', audience='geeks', link='board', condition='rules checked')
R(16, 'x', E_, 'video', 'en-x-06', 'C', '09:00',
  '《第一次》。只作自然发布。',
  '"First Times". Organic only.',
  'Parents abroad', 'Views', title='First times', audience='adults', link='landing')
R(16, 'instagram', E_, 'post', 'en-instagram-13', 'C', '12:00',
  '人生卡片第 6 周。',
  'Life cards week 6: the power cut.',
  'Life cards', 'Saves', title='The power cut', audience='nostalgic adults', link='cards')
R(17, 'instagram', E_, 'post', 'en-instagram-06', 'C', '09:00',
  '五张轮播：四个第一次与窗台。只作自然发布。',
  'Carousel of five: four firsts and the window sill. Organic only.',
  'Parents abroad', 'Saves', title='First times', audience='adults')
R(18, 'x', E_, 'post', 'en-x-15', 'C', '09:00',
  '团队和家人过年，2 月 15 日之前回复会慢；请大家向家里人问一个故事；附示例卡片。',
  'The team is with family; replies will be slow until 15 February. One story to ask for at the table; the example cards.',
  'Clear about who answers when', 'Replies', title='Lunar New Year', audience='all')
R(20, 'youtube', E_, 'video', 'en-youtube-03', 'C', '10:00',
  '《慢慢讲》英文字幕版。',
  '"Take your time", Chinese voice with English subtitles.',
  'Reach', 'Views', audience='adults', link='landing')
R(23, 'instagram', E_, 'post', 'en-instagram-14', 'C', '12:00',
  '人生卡片第 7 周。',
  'Life cards week 7: the day I left.',
  'Life cards', 'Saves', title='The day I left', audience='nostalgic adults', link='cards')
R(24, 'instagram', E_, 'reel', 'en-instagram-01', 'C', '09:00',
  'Reels 版；只作自然发布。',
  'As a Reel; organic only.',
  'Reach', 'Reach', title='First times', audience='adults')
R(24, 'tiktok', E_, 'video', 'en-tiktok-06', 'C', '09:00',
  '情景短片《许可》：半夜，智能体来请求。片中只有成年人。',
  'Scene film "Permission": two in the morning, a request from an agent. Adults only.',
  'Developers and the people who live with them', 'Completion; shares', title='Who is it?', audience='geeks')
R(27, 'youtube', E_, 'video', 'en-youtube-11', 'C', '10:00',
  '《到了，吱一声》横版。片中只有成年人。',
  '"When You Get There", landscape. Adults only.',
  'Reach', 'Views', audience='adults', link='landing')
R(28, 'hackaday', E_, 'log', None, 'A', '09:00',
  '项目日志 3：一段录音怎样变成文字。',
  'How a recording becomes text.',
  'Credibility', 'Followers', title='Log 3: from tap to text', audience='geeks', h={'A': 2})
R(30, 'email', E_, 'email', 'en-email-02', 'A writes / C sends', '09:00',
  '第一封每月信（纯文本，无追踪）：怎样请人讲一道菜的做法；只发已确认的地址。',
  'The first monthly letter, plain text, no tracking; to confirmed addresses only.',
  'Keep the list warm', 'Unsubscribes; replies', audience='waiting list', link='landing')
R(30, 'github', E_, 'post', 'en-github-02', 'A', '09:00',
  'Discussions 每月一帖：主板上每个元件都写着理由，请读者质疑其中一个。',
  'The monthly post in Discussions: every part on the board has a written reason, and readers are asked to question one.',
  'Developers', 'Discussion replies', audience='geeks', link='board')
R(30, 'x', E_, 'thread', 'en-x-16', 'A / C', '09:00',
  '线程：A 键下面没有开关，导电胶直接压在主板的沉金触点上。',
  'A thread: the rubber pad closes a gold contact on the board itself.',
  'Something worth reading', 'Engagement rate', title='No switch under the A key', audience='all', link='landing')
R(30, 'instagram', E_, 'post', 'en-instagram-15', 'C', '12:00',
  '人生卡片第 8 周。',
  'Life cards week 8: first pay packet.',
  'Life cards', 'Saves', title='First pay packet', audience='nostalgic adults', link='cards')

# ======================================================== English, month by month
R(31, 'tiktok', E_, 'video', 'en-tiktok-05', 'C', '09:00',
  '情景短片《早就松开啦》：父亲教女儿骑车，她先告诉外公。只作自然发布。',
  'Scene film "I Let Go Ages Ago": a father, a first bike ride, and Grandad hears it first. Organic only.',
  'Parents abroad', 'Completion', title='I let go ages ago', audience='adults')
R(34, 'youtube', E_, 'video', 'en-youtube-07', 'A / C', '10:00',
  '《近看》03 的英文字幕版：四颗螺钉，四层主板。',
  'With English subtitles; the passage from "All the Way In" is marked as a rendering.',
  'Proof', 'Average view duration', audience='geeks', link='board')
R(36, 'instagram', E_, 'reel', 'en-instagram-21', 'C', '09:00',
  'Reels 版；只作自然发布。',
  'As a Reel; organic only.',
  'Parents abroad', 'Reach', title='I let go ages ago', audience='adults')
R(37, 'instagram', E_, 'post', 'en-instagram-16', 'C', '12:00',
  '人生卡片每周提示。',
  'Life cards weekly prompt: the dog came too.',
  'Life cards', 'Saves; tagged posts', title='The dog came too', audience='nostalgic adults', link='cards')
R(38, 'shorts', E_, 'video', 'en-shorts-03', 'C', '16:00',
  '《许可》竖版。',
  '"Permission", vertical.',
  'Developer reach', 'Views', audience='geeks')
R(41, 'tiktok', E_, 'repost', 'en-tiktok-03', 'C', '09:00',
  '重发，只换封面。',
  'Again, only the cover changed.',
  'Retest the cover', 'Completion vs. first post', title='Did you save it?', assets=['ad-saveit-19-en-9x16'], audience='adults')
R(44, 'x', E_, 'post', 'en-x-17', 'C', '09:00',
  '经作者同意展示他们的卡，署名。',
  'Cards made by others, shown with their consent and credit.',
  'Participation seen', 'Replies; new makers', title='Cards you made', audience='all', condition='at least six makers agreed')
R(44, 'instagram', E_, 'post', 'en-instagram-17', 'C', '12:00',
  '人生卡片每周提示。',
  "Life cards weekly prompt: grandad's allotment.",
  'Life cards', 'Saves; tagged posts', title="Grandad's allotment", audience='nostalgic adults', link='cards')
R(48, 'youtube', E_, 'video', 'en-youtube-12', 'C', '10:00',
  '《外婆的派》19 秒横版，保留晚上那一场。只作自然发布。',
  '"Nan\'s Pie", the 19-second landscape cut with the evening scene. Organic only.',
  'Family recipes', 'Views', audience='adults')
R(51, 'x', E_, 'video', 'en-x-21', 'C', '09:00',
  '《外婆的派》横版。只作自然发布。',
  '"Nan\'s Pie", landscape. Organic only.',
  'Reach', 'Views', title="Nan's pie", audience='adults')
R(51, 'instagram', E_, 'post', 'en-instagram-18', 'C', '12:00',
  '人生卡片每周提示。',
  "Life cards weekly prompt: the parents' race.",
  'Life cards', 'Saves; tagged posts', title="The parents' race", audience='nostalgic adults', link='cards')
R(56, 'hackaday', E_, 'log', None, 'A', '09:00',
  '项目日志 4：外壳与四颗螺钉。',
  'How the case opens and closes.',
  'Credibility', 'Followers', title='Log 4: the case and its four screws', audience='geeks')
R(58, 'email', E_, 'email', 'en-email-04', 'A writes / C sends', '09:00',
  '每月信：录音为什么从“轻按，再按住”开始。',
  'The monthly letter: tap, then hold, and what that keeps out of your recordings.',
  'Keep the list warm', 'Unsubscribes; replies', audience='waiting list', link='landing')
R(58, 'x', E_, 'thread', 'en-x-18', 'A / C', '09:00',
  '线程：录音为什么要两下：轻按，再按住。',
  'A thread: why a recording takes two movements.',
  'Something worth reading', 'Engagement rate', title='Tap, then hold', audience='all', link='landing')
R(58, 'instagram', E_, 'post', 'en-instagram-19', 'C', '12:00',
  '人生卡片每周提示。',
  'Life cards weekly prompt: chips on the sea wall.',
  'Life cards', 'Saves; tagged posts', title='Chips on the sea wall', audience='nostalgic adults', link='cards')
R(62, 'youtube', E_, 'video', 'en-youtube-08', 'A / C', '10:00',
  '《近看》04 的英文字幕版：轻按，再按住。',
  'With English subtitles; one recording in each of the four languages.',
  'Retention', 'Average view duration', audience='geeks', link='landing')
R(84, 'hackaday', E_, 'log', None, 'A', '09:00',
  '项目日志 5：两张卡怎样找到对方。无线与声波互相确认，再核对四位码；Kindred 只在双方都同意之后交换便笺，录音与日记从不交换。',
  'Radio and sound confirm each other, then four digits; with Kindred, notes are exchanged only after both people agree, recordings and the diary never.',
  'Credibility', 'Followers', title='Log 5: how two cards find each other', audience='geeks')
R(86, 'email', E_, 'email', 'en-email-05', 'A writes / C sends', '09:00',
  '每月信：看得见的四颗螺钉，卡片怎样打开，为什么要能打开。',
  'The monthly letter: how the card opens, and why it should.',
  'Keep the list warm', 'Unsubscribes; replies', audience='waiting list', link='landing')
R(86, 'x', E_, 'thread', 'en-x-19', 'A / C', '09:00',
  '线程：四颗螺钉，卡片怎样打开，怎样合上。',
  'A thread: how the card opens and how it closes again.',
  'Something worth reading', 'Engagement rate', title='Four screws', audience='all', link='landing')
R(90, 'youtube', E_, 'video', 'en-youtube-09', 'A / C', '10:00',
  '《近看》05 的英文字幕版：两张卡片，一张桌子；Kindred 与它的两个条件。',
  'With English subtitles; Kindred and its two conditions.',
  'Retention', 'Average view duration', audience='geeks', link='landing')

# ======================================================== paid (each runs only with the budget frame named in its tier, and when its condition holds)
R(2, 'xiaohongshu', Z, 'boost', 'zh-xiaohongshu-12', 'B', '20:00',
  '只加热图文那一条，不加热 60 秒影片（1995 年的场景里有游戏手柄）。48 小时互动率 ≥ 3% 时才加热；上限 600 元。加热前用测试笔记确认平台是否自动标“广告”，否则正文加“广告”二字。',
  'Boost only the note with pictures, not the 60-second film (its 1995 scene shows game pads), and only if its 48-hour interaction rate is at least 3%; cap CNY 600. Before boosting, a test note shows whether the platform marks it as an ad; if not, the text carries "广告".',
  '把已证明的内容推给更多人', '每千次曝光收藏数；每 100 元新增关注', title='薯条加热 B1：首映图文笔记', assets=['key-song-zh-3x4', 'life-press-pair-zh-3x4'], audience='子女、父母', condition='48 小时互动率 ≥ 3%', paid=True, tier='small', test='B1')
R(7, 'shipinhao', Z, 'boost', 'zh-shipinhao-02', 'B', '20:00',
  '微信豆加热 D+5 的《慢慢讲》，上限 1,000 元；广告标识的确认同 B1。',
  'Boost "Take your time" (posted D+5) with WeChat beans, cap CNY 1,000; ad marking checked as for B1.',
  '长辈子女人群', '每 100 元转发数；完播率', title='视频号加热 B2：您慢慢讲', assets=['slow-25-zh-9x16'], audience='长辈、子女', paid=True, tier='small', test='B2')
R(8, 'instagram', E_, 'ad', 'en-ads-01', 'C', '12:00',
  'Meta A/B 测试 T3，A 组：家人的故事。用 en-ads-01 D 组的文字配《到了，吱一声》（片中只有成年人）；说明齐全。',
  'The family story, with the text of en-ads-01 variant D. Only adults appear in the film; all notices in place.',
  'Which story brings people to the page', 'Outbound CTR (11,496 impressions per arm)', title='T3 arm A: variant D with "When You Get There"', assets=['ad-getthere-19-en-9x16'], audience='adults', link='landing', paid=True, tier='small', test='T3', variant='D')
R(8, 'instagram', E_, 'ad', 'en-ads-02', 'C', '12:00',
  'Meta A/B 测试 T3，B 组：智能体来请求。用 en-ads-02 E 组的文字配《许可》（片中只有成年人），两组都是情景短片。',
  'An agent asks, with the text of en-ads-02 variant E. Adults only here as well, so that both arms are scene films.',
  'Which story brings people to the page', 'Outbound CTR (11,496 impressions per arm)', title='T3 arm B: variant E with "Permission"', assets=['ad-permission-19-en-9x16'], audience='geeks', link='landing', paid=True, tier='small', test='T3', variant='E')
R(8, 'douyin', Z, 'ad', 'zh-ads-01', 'B', '19:00',
  'T1：同一支《存档》30 秒，只换标题与文案（A 组）；同一定向、预算、时段。',
  'T1: the same "Save" 30 s film, only headline and text differ (arm A); same targeting, budget and window.',
  '哪一句标题留住人', '完播率（每组至少 961 次播放，见第 10 节）', title='T1 A 组：标题 A“爸爸的声音，存一段下来”', assets=['save-30-zh-9x16'], audience='子女', paid=True, tier='small', test='T1', variant='A')
R(8, 'douyin', Z, 'ad', 'zh-ads-01', 'B', '19:00',
  '同一支影片，换成标题 B。',
  'T1 arm B: the same film with headline B.',
  '哪一句标题留住人', '完播率（每组至少 961 次播放）', title='T1 B 组：标题 B“他存下了你。现在换你。”', assets=['save-30-zh-9x16'], audience='子女', paid=True, tier='small', test='T1', variant='B')
# ---------------------------------------------------------------- rows that count from a day without a date
# P the photographs are done, O orders open, L the first deliveries. The rows for O in Chinese run when the order page delivers to mainland China.
G = []


def W_(anchor, day, ch, lang, kind, who, title, bz, be, cz, ce, copy=None, link=None, needs=()):
    G.append(dict(anchor=anchor, day=day, channel=ch, lang=lang, kind=kind, copy=copy, who=who, title=title, brief={'zh': bz, 'en': be}, condition={'zh': cz, 'en': ce},
                  **({'link': link} if link else {}), **({'needs': list(needs)} if needs else {})))


SIGNED = ('选片已签字', 'the selection is signed')
ORDER = ('O-7 的检查已通过', 'the check of O-7 is passed')
CHINA = ('O-7 的检查已通过，订购页送达中国大陆', 'the check of O-7 is passed and the order page delivers to mainland China')
SENT = ('首批已寄出', 'the first units are on their way')

W_('P', 1, 'internal', Z, 'check', 'A', '选片与签字', '对照第 17.2 节逐个文件核对：都在，清楚，画面里没有私人信息，机器与出厂时一样。A 签字之后，等照片的条目才可以发。',
   'File by file against section 17.2: all there, sharp, nothing private in the picture, the unit as it leaves production. Rows that wait for photographs run once A has signed.',
   '清单上的文件都在 launch/media/photos/', 'every file of the list is in launch/media/photos/')
W_('P', 1, 'press', E_, 'press', 'C', 'Photographs in the press kit', '新闻资料加入四张照片：正面、背面、手中、主板；每张写明拍的是量产机。', 'Front, back, in the hand, the board; each says that it shows a unit from production.', *SIGNED, needs=('photo-front', 'photo-back', 'photo-hand', 'photo-board'))
W_('P', 2, 'creator', Z, 'outreach', 'B', '写给中文创作者的信', '第一批信与量产机：一封信只写给一个人，附事实表，不附话术。底稿 zh-creator-01 至 -03 供付费合作用：对方用过之后才签，经蒲公英、花火或星图下单，并标“广告”。',
   'The first letters and units: one letter to one person, with the fact sheet and without a script. The outlines zh-creator-01 to -03 are for paid work: agreed only after the creator has used the unit, ordered through Pugongying, Huahuo or Xingtu, and marked as advertising.',
   '选片已签字；可借出的量产机已清点', 'the selection is signed; the units for loan are counted', copy='zh-creator-01')
W_('P', 2, 'creator', E_, 'outreach', 'C', 'Letters to creators abroad', '海外第一批信与量产机，附事实表，不给脚本。', 'The first letters and units, with the fact sheet, never a script.', '选片已签字；可借出的量产机已清点', 'the selection is signed; the units for loan are counted')
W_('P', 9, 'x', E_, 'thread', 'C', 'In the hand', '四张量产机照片：正面、背面、手中、拇指按着 A。', 'Four photographs of a unit from production: front, back, in the hand, the thumb on A.', *SIGNED, link='landing', needs=('photo-front', 'photo-back', 'photo-hand', 'photo-thumb-a'))
W_('P', 11, 'xiaohongshu', Z, 'note', 'B', '拿在手里，是这么大', '第一组实拍：正面、手里、十字键近景、桌上。', 'The first photographs: front, in the hand, the cross key close up, on a table.', *SIGNED, needs=('photo-front', 'photo-hand', 'photo-cross', 'photo-table'))
W_('P', 13, 'instagram', E_, 'post', 'C', 'On the kitchen table', '照片轮播：手中、桌上、夜里。', 'A carousel of photographs: in the hand, on the table, at night.', *SIGNED, needs=('photo-hand', 'photo-table', 'photo-night'))
W_('P', 31, 'x', E_, 'video', 'C', 'Two cards on one table', '从 clip-two-cards 剪 15 秒。Kindred：两张卡贴在一起，双方都同意，才交换便笺；录音与日记从不交换。', 'Fifteen seconds from clip-two-cards. Kindred: the cards touch, both people agree, then their agents exchange notes; recordings and the diary are never exchanged.', *SIGNED, link='landing', needs=('clip-two-cards',))
W_('P', 32, 'shipinhao', Z, 'video', 'B', '两张卡贴在一起', '同一段的竖版。双方都同意，才交换便笺；录音与日记从不交换。', 'The same clip, upright. Notes are exchanged only after both people agree; recordings and the diary are never exchanged.', *SIGNED, needs=('clip-two-cards',))
W_('P', 40, 'instagram', E_, 'reel', 'C', 'Every key, once', '每个键按一次，只有真实的按键声，没有音乐。', 'Every key pressed once, with its real sound and no music.', *SIGNED, needs=('clip-keys',))
W_('P', 41, 'douyin', Z, 'video', 'B', '每个键，按一次', '每个键按一次，只有真实的按键声，没有音乐。', 'Every key pressed once, with its real sound and no music.', *SIGNED, needs=('clip-keys',))
W_('P', 43, 'xiaohongshu', Z, 'note', 'B', '卡片里还有一个小游戏', '一张照片，一句怎么玩。', 'The small game: one photograph, one line on how it is played.', *SIGNED, needs=('photo-game',))
W_('P', 43, 'x', E_, 'post', 'C', 'There is a small game in it', '卡片里的小游戏：一张照片，一句怎么玩。', 'One photograph, one line on how it is played.', *SIGNED, needs=('photo-game',))

W_('O', -30, 'crowdfunding', E_, 'store', 'A / C', 'Submit the campaign', '只在选定以众筹方式开放时执行：提交审核，只用照片与真实画面，写明哪里用了生成内容；页面文字在文案库。',
   'Only if orders open as a crowdfunding campaign: photographs and real footage only, and a line that says where generated content is used. The text of the page is in the library.',
   '已选定众筹方式，第 11.4 节的算式成立', 'a campaign is chosen and the sum of section 11.4 holds', copy='en-crowdfunding-01')
W_('O', -7, 'internal', Z, 'check', 'A', '订购页检查', '用一笔真实订单走完订购页：价格与它包含什么、送达地区、送达时间及其依据、退换办法、联系方式，各语言一致；对照第 14 节逐项勾选。',
   'Walk through the order page with one real order: the price and what it includes, where we deliver, when and on what basis, returns, how to reach us, the same in every language; tick off section 14.', '开放购买的日子已定', 'the day is set')
W_('O', -7, 'internal', E_, 'check', 'C', 'Change of the call', '列出所有写着“加入等候名单”的地方：各平台简介、置顶帖、README、新闻资料；备好新的文字，O 当天替换。',
   'List every place that says "Join the waiting list": bios, pinned posts, README, press kit. Prepare the new wording and change it on O.', '开放购买的日子已定', 'the day is set')
W_('O', 0, 'email', E_, 'email', 'A / C', 'Orders are open', '承诺过的那封信：已经开放购买。只发给已确认的地址，价格与条件写在开头。', 'The mail we promised. To confirmed addresses only, with price and terms in the first lines.', *ORDER, copy='en-email-03', link='landing')
W_('O', 0, 'x', E_, 'thread', 'A / C', 'Orders are open', '25 秒真实画面，订购页，三个最常被问到的问题。', 'Twenty-five seconds of real footage, the order page, the three questions asked most often.', *ORDER, link='landing', needs=('clip-approve',))
W_('O', 0, 'instagram', E_, 'post', 'C', 'Orders are open', '一张照片，一句话，简介里的链接。', 'One photograph, one line, the link in the bio.', *ORDER, link='landing')
W_('O', 0, 'github', E_, 'post', 'A', 'The order page in both README files', 'README 与 Discussions 写明订购页。', 'And a post in Discussions.', *ORDER, link='landing')
W_('O', 0, 'gongzhonghao', Z, 'article', 'A 写 / B 发', '开放购买了', '它会什么，包含什么，怎么买，怎么退。', 'What it does, what is included, how to order, how to return it.', *CHINA, link='landing')
W_('O', 0, 'weibo', Z, 'post', 'B', '开放购买了', '一段真实画面与订购页；视频号同日发同一段。', 'A piece of real footage and the order page; the same piece on Channels on the same day.', *CHINA, link='landing')
W_('O', 1, 'reddit', E_, 'thread', 'A', 'One community, first person', '只选一个社区；第一人称；先读版规。', 'One community only, in the first person, after reading its rules.', *ORDER, link='landing')
W_('O', 1, 'xiaohongshu', Z, 'note', 'B', '买之前常问的五件事', '照回复库答五个问题：要不要手机，要不要联网，录音在哪里，怎样充电，怎样退换。', 'Five questions answered from the reply library: phone, network, where recordings are kept, charging, returns.', *CHINA)
W_('O', 2, 'producthunt', E_, 'post', 'A / C', 'The software, to try without a card', '只在软件部分没有卡片也能试用时发；否则跳过。', 'Only if that is possible; otherwise it is skipped.', '符合 Product Hunt 的推荐规则', 'the featuring rules of Product Hunt are met', copy='en-producthunt-01', link='landing')
W_('O', 3, 'creator', E_, 'outreach', 'C', 'The order link in paid pieces', '从这天起，付费合作的内容可以带订购链接，并标明是广告；中文合作由 B 照此办理。', 'From this day on, and marked as advertising; B does the same for pieces in Chinese.', *ORDER)
W_('O', 7, 'x', E_, 'thread', 'A / C', 'What people asked in the first week', '第一周问得最多的问题，逐条回答；常见问题同日更新。', 'Answered one by one; the FAQ is updated on the same day.', *ORDER, link='landing')
W_('O', 7, 'gongzhonghao', Z, 'article', 'A 写 / B 发', '第一周，大家问了什么', '问得最多的，逐条回答；常见问题同日更新。', 'The questions of the first week, answered one by one; the FAQ is updated on the same day.', *CHINA, link='landing')

W_('L', -3, 'internal', Z, 'check', 'B', '交付前检查', '说明书与回复库说的是同一件事；客服邮箱有人值守；第 13.3 节的故障流程走过一遍。', 'The booklet and the reply library say the same; the support mailbox is staffed; the steps of section 13.3 for a faulty unit have been rehearsed once.', *SENT)
W_('L', 0, 'email', E_, 'email', 'A / C', 'The first evening', '写给买家：第一个晚上的四步。充电；连网，填好语音服务；录一段；看一页。', 'To the buyers, in four steps: charge; connect Wi-Fi and a speech service; record; read a page.', *SENT)
W_('L', 0, 'gongzhonghao', Z, 'article', 'A 写 / B 发', '第一个晚上', '写给买家的四步。充电；连网，填好语音服务；录一段；看一页。', 'Four steps for buyers: charge; connect Wi-Fi and a speech service; record; read a page.', '首批已寄往中国大陆', 'the first units are on their way to mainland China')
W_('L', 1, 'youtube', E_, 'video', 'A / C', 'From the box to the first page', '真实画面：从打开盒子到第一页日记，三分钟。', 'Real footage, three minutes: setting up, a first recording, the first page of the diary.', *SENT)
W_('L', 1, 'bilibili', Z, 'video', 'B 剪 / A 审 / B 发', '从盒子到第一页', '同一部的中文版。', 'The same film in Chinese.', '首批已寄往中国大陆', 'the first units are on their way to mainland China')
W_('L', 14, 'x', E_, 'post', 'C', 'What reviewers write', '链接独立评测，批评的也在内；不断章取义。', 'Links to independent reviews, the critical ones included; nothing quoted out of context.', '至少有两篇独立评测', 'at least two independent reviews are published')
W_('L', 30, 'email', E_, 'email', 'A writes / C sends', 'What you asked, what we changed', '写给买家与名单：第一个月问得最多的事，以及因此改了什么。', 'To buyers and to the list, after the first month.', '首批已送达', 'the first units have arrived')
W_('L', 30, 'gongzhonghao', Z, 'article', 'A 写 / B 发', '你们问的，我们改的', '第一个月问得最多的事，以及因此改了什么。', 'What was asked most in the first month, and what changed because of it.', '首批已送达中国大陆', 'the first units have arrived in mainland China')

# ---------------------------------------------------------------- photographs and films of units from production
# The shot list of section 17.2; the files go to launch/media/photos/. Each: (what it shows, how to take it), Chinese and English.
SHOTS = {
    'photo-front': (('正面，屏幕停在主页', '卡片平放在浅色桌面，镜头在正上方，窗在左侧；屏幕亮度居中，没有反光'), ('Front, display on the home page', 'flat on a pale table, camera straight above, window to the left; display at medium brightness, no reflection')),
    'photo-back': (('背面，十字光亮着，左下角的标志读得清', '机位不动，光从侧面来，让印字与螺钉显出来'), ('Back, the cross of light on, the marks at the lower left legible', 'same camera; light from the side, so that print and screws stand out')),
    'photo-hand': (('拿在手里', '成年人的手，拇指停在 A 上；背景是一张普通的桌子，看得出真实大小'), ('In the hand', 'an adult hand, the thumb resting on A; an ordinary table behind it, so that the true size shows')),
    'photo-thumb-a': (('拇指按下 A', '近景，焦点在键上，键正被按到底'), ('The thumb presses A', 'close up, focus on the key, the key all the way down')),
    'photo-cross': (('十字键近景', '侧光，看得见键面的凹处和它与机身的间隙'), ('The cross key, close up', 'light from the side, showing the hollow of the key and its gap to the case')),
    'photo-ask': (('请求到达，停在“拒绝”', '屏幕占画面一半；智能体名为“编程智能体”，内容虚构'), ('A request has arrived, Deny is selected', 'the display fills half the frame; the agent is called “coding agent”, the request is invented')),
    'photo-sent': (('选到“允许”，按 A，显示“已提交”', '与上一张同一机位'), ('Allow chosen, A pressed, the display says Answer sent', 'same camera as the picture before')),
    'photo-recording': (('轻按 A 再按住，录音页走着时间', '拇指在键上，时间清楚'), ('A tap, then a hold: the recording page counts', 'thumb on the key, the time legible')),
    'photo-page': (('日记里的一页：标题、几行字、一条待办', '内容虚构，不出现真人姓名'), ('A page of the diary: title, a few lines, one to-do', 'invented content, no name of a real person')),
    'photo-night': (('夜里的桌上，请求到达，灯亮', '天黑以后，只开一盏台灯；三脚架，不用闪光灯'), ('On a desk at night, a request arrives, the lights are on', 'after dark, one lamp only; tripod, no flash')),
    'photo-table': (('桌上的卡片，旁边是磁带与茶杯', '生活里的桌面，不出现品牌'), ('The card on a table, beside a cassette and a glass of tea', 'an everyday table, no brands')),
    'photo-board': (('主板正面与背面', '从只用来拆的那台取出，先拔下电池插头；旁边放一把尺'), ('The board, front and back', 'taken from the unit that is only there to be opened, the battery unplugged first; a ruler beside it')),
    'photo-game': (('卡片上的小游戏', '与正面同一机位'), ('The small game on the card', 'same camera as the front')),
    'clip-approve': (('请求到达，方向键离开“拒绝”，A，“已提交”', '一镜到底，电脑与卡片同时入画；横、竖各拍一遍'), ('A request arrives, the cross key leaves Deny, A, Answer sent', 'one take, computer and card in one picture; once landscape, once upright')),
    'clip-three-ends': (('三种“不行”：直接按 A；高风险；没人理会', '每种一镜到底；等到时间走完'), ('Three ways to a no: A at once; high risk; nobody answers', 'one take each; wait until the time has run out')),
    'clip-request': (('同一个请求到达电脑、手机与卡片，先到的回答算数', '三台设备同时入画；再拍免打扰时段，卡片黑屏 20 秒'), ('One request on computer, phone and card, the first answer counts', 'all three in one picture; then quiet hours, the card dark for 20 seconds')),
    'clip-record': (('一段真实的录音：讲一道菜的做法', '轻按 A，再按住，时间开始走，松手照样在录；同样再来一遍，结束。被录的人事先知道并同意'), ('A real recording: somebody tells how a dish is made', 'tap A, then hold: the time starts and goes on after the finger is gone; the same again ends it. The person recorded knows and has agreed')),
    'clip-page': (('录音变成一页，中文、英文、法文、西班牙文各一次', '屏幕特写；等待的时间可以剪，剪了就写明'), ('A recording becomes a page, once each in Chinese, English, French and Spanish', 'display close up; waiting may be cut, and then the film says so')),
    'clip-keys': (('每个键按一次，收真实的按键声', '话筒靠近，房间安静，机位不动'), ('Every key pressed once, with its real sound', 'microphone close, quiet room, camera fixed')),
    'clip-two-cards': (('两张卡贴在一起：一次两个人都同意，便笺交换；一次有一个人不同意', '两位成年人的手，两张卡片最好颜色不同，两块屏幕都看得清；便笺内容虚构'), ('Two cards touch: once both people agree and the notes are exchanged, once one of them does not', 'the hands of two adults, two cards, better in two colors, both displays legible; the notes are invented')),
    'clip-inside': (('拧开四颗螺钉，取下背板，再合上', '先拨到 OFF，拔掉 USB；俯拍；只拆专用的那台，背板慢慢抬，电池留在原处'), ('Four screws, the back comes off and goes on again', 'switched off and unplugged first; from above; only the unit for opening, the back lifted slowly, the battery left in place'))}
# Rows that are not posted without these pictures
NEEDS = {
    'zh-bilibili-05': ('clip-approve', 'clip-three-ends'), 'en-youtube-05': ('clip-approve', 'clip-three-ends'), 'en-x-12': ('clip-approve',),
    'zh-bilibili-06': ('clip-request',), 'en-youtube-06': ('clip-request',), 'zh-bilibili-07': ('clip-inside', 'photo-board'), 'en-youtube-07': ('clip-inside', 'photo-board'),
    'zh-bilibili-08': ('clip-record', 'clip-page'), 'en-youtube-08': ('clip-record', 'clip-page'), 'zh-bilibili-09': ('clip-two-cards',), 'en-youtube-09': ('clip-two-cards',),
    'zh-v2ex-01': ('photo-ask', 'photo-board'), 'zh-v2ex-02': ('photo-recording',), 'en-reddit-01': ('photo-hand', 'photo-ask', 'photo-board'), 'en-reddit-02': ('photo-board',),
    'en-hackernews-01': ('photo-hand', 'clip-approve'), 'en-hackaday-01': ('photo-front', 'photo-board'), ('hackaday', -14): ('photo-front', 'photo-hand', 'photo-ask', 'photo-sent', 'photo-board'),
    ('hackaday', -7): ('photo-cross', 'photo-board'), ('hackaday', 28): ('photo-recording', 'photo-page'), ('hackaday', 56): ('clip-inside',), ('hackaday', 84): ('clip-two-cards',),
    ('reddit', 8): ('clip-approve',), ('reddit', 15): ('photo-front', 'photo-hand')}
COMMUNITY = ('hackernews', 'hackaday', 'reddit', 'v2ex', 'creator')          # they want to see the thing itself


# ---------------------------------------------------------------- build


def state(ch, lib):
    if ch in ('v2ex', 'reddit', 'hackernews', 'hackaday'):
        return 'rewrite'
    gaps = [g for g in re.findall(r'\[([^\]\n]{2,})\](?!\()|【([^】\n]+)】', lib.get('body', '')) if (g[0] or g[1]) != 'Review Request']
    return 'fill-in' if gaps else 'ready'


def build():
    out = []
    for r in sorted(C, key=lambda r: (r['day'], r['lang'] != 'zh', r['time'], r['channel'])):
        ch, lang, cp, day = r['channel'], r['lang'], r['copy'], r['day']
        lib = LIB.get(cp) if cp else None
        own = r['kind'] in ('boost', 'repost', 'ad')                         # these name their title and pictures themselves
        title = r['title'] if own else (lib or {}).get('title') or r['title']
        assets = r['assets'] if own else (lib or {}).get('assets') or r['assets']
        need, date = NEEDS.get(cp) or NEEDS.get((ch, day)) or (), D0 + dt.timedelta(days=day)
        e = dict(day=day, date=date.isoformat(), weekday=WD[date.weekday()], time=r['time'], tz=r.get('tz', TZ[lang]), channel=ch, lang=lang, copy=cp,
                 copy_status='owner' if cp is None else state(ch, lib) if lib else 'to-write', kind=r['kind'], title=title, assets=assets, goal=r['goal'], kpi=r['kpi'], who=r['who'],
                 paid=bool(r.get('paid')), phase='seed' if day < 0 else 'launch' if day == 0 else 'echo' if day <= 30 else 'monthly', gate='P' if need or ch in COMMUNITY else 'D',
                 audience=r.get('audience'), brief=r['brief'], labels=labels(assets, lang, lib, r.get('render'), r.get('gba')))
        e.update({k: r[k] for k in ('tier', 'test', 'variant', 'condition', 'make') if r.get(k)})
        if need:
            e['needs'] = list(need)
        if link(r, lib):
            e['link'] = link(r, lib)
        e['hours'] = est(r)
        out.append(e)
    return out


# ---------------------------------------------------------------- hours per person (estimates; section 6.6 of the plan names the rates)
POST_H = {'xiaohongshu': 1.5, 'gongzhonghao': 1.5, 'youtube': 1.0, 'bilibili': 0.75, 'x': 0.75, 'instagram': 0.75, 'linkedin': 0.75, 'zhihu': 1.0,
          'tiktok': 0.5, 'shorts': 0.5, 'douyin': 0.5, 'shipinhao': 0.5, 'kuaishou': 0.5, 'weibo': 0.5, 'jike': 0.5, 'email': 0.5, 'github': 0.5, 'press': 1.0}
OWNER_H = {'hackernews': 6.0, 'reddit': 3.5, 'v2ex': 3.0, 'hackaday': 2.0, 'jike': 0.75, 'github': 0.5}
TEAM_H = {'A 写 / B 发': {'A': 1.5, 'B': 1.5}, 'B 写 / A 审 / B 发': {'B': 3.0, 'A': 0.5}, 'B 写 / A 审': {'B': 3.0, 'A': 0.5}, 'B 发 / A 审': {'B': 1.5, 'A': 0.5}, 'B 改写 / A 审': {'B': 2.5, 'A': 0.5},
          'A writes / C sends': {'A': 1.0, 'C': 0.5}, 'A（本人重写）': {'A': 3.0}}


def est(r):
    who, ch = r['who'], r['channel']
    if r.get('h'):
        return dict(r['h'])
    if r['kind'] in ('boost', 'ad'):
        return {who[0]: 1.0}
    if who in TEAM_H:
        return dict(TEAM_H[who])
    if who == 'A / C':                                                       # subtitles and upload of a film cut for Bilibili; a thread that A reads
        return {'C': 2.0} if ch == 'youtube' else {'A': 0.5, 'C': 0.75}
    return {who[0]: OWNER_H.get(ch, 1.0) if who[0] == 'A' else POST_H.get(ch, 0.5)}


# Daily replies and the weekly report: B and C 1.25 h a day each; A 0.5 h a day for technical, privacy and legal questions, 1 h in the week of the
# premiere. Spring Festival, 5 to 13 February: B and C 1 h a day, A on call only (0.25 h).
HOLIDAY = (dt.date(2027, 2, 5), dt.date(2027, 2, 13))


def recurring(day):
    d = D0 + dt.timedelta(days=day)
    hol = HOLIDAY[0] <= d <= HOLIDAY[1]
    h = {'A': 0.25 if hol else (1.0 if 0 <= day <= 6 else 0.5), 'B': 1.0 if hol else 1.25, 'C': 1.0 if hol else 1.25}
    if d.weekday() == 0 and day > -21:                                       # Mondays from the second week: C fills in the report, all three read it
        h['C'] += 1.5
        for k in 'ABC':
            h[k] += 0.5
    return h


# ---------------------------------------------------------------- first week: what everybody does from Monday D-21 to Monday D-14
# (day, who, Chinese, English, (with what, in both languages), hours). The rows of the calendar for these days are added by themselves.
WEEK1 = [
    (-21, 'ABC', '09:00–09:30 布置：两台量产机用来拍，另一台只用来拆；新的 TF 卡，虚构的联系人与消息，访客网络；把第 17.2 节的动作各做一遍', '09:00–09:30 Set up: two units from production for the pictures, one only to be opened; fresh microSD cards, invented contacts and messages, a guest network; go once through every action of section 17.2',
     ('第 17.2 节', 'section 17.2'), {'A': 0.5, 'B': 0.5, 'C': 0.5}),
    (-21, 'ABC', '09:30–12:00 照片，靠窗的自然光：A 操作卡片，B 拍，C 看清单、检查画面、记文件名', '09:30–12:00 Photographs by the window: A works the card, B takes the pictures, C keeps the list, looks for things that must not be seen, and writes down the file names',
     ('launch/media/photos/', 'launch/media/photos/'), {'A': 2.5, 'B': 2.5, 'C': 2.5}),
    (-21, 'ABC', '13:00–15:30 影片：智能体请求三段，录音与成文，按键声，两张卡', '13:00–15:30 Films: the three with a request, recording and page, the sound of the keys, two cards', ('三脚架、话筒、电脑、手机', 'tripod, microphone, computer, phone'), {'A': 2.5, 'B': 2.5, 'C': 2.5}),
    (-21, 'AB', '15:30–16:30 里面：拆开专用的那台，拍主板正反面', '15:30–16:30 Inside: open the unit for it, take the board from both sides', ('螺丝刀、尺', 'screwdriver, ruler'), {'A': 1.0, 'B': 1.0}),
    (-21, 'BC', '天黑以后：夜里的桌上', 'After dark: the desk at night', ('一盏台灯', 'one lamp'), {'B': 1.0, 'C': 1.0}),
    (-21, 'C', '当晚：全部素材备份两份，按第 17.2 节命名', 'The same evening: two copies of everything, named as in section 17.2', ('两块硬盘', 'two disks'), {'C': 0.5}),
    (-20, 'ABC', '09:30 选片与签字：每个文件名留一张，逐张检查有没有私人信息；A 签字，P 生效', '09:30 Selection and signature: one picture for every name, each checked for private things; A signs, and P is reached', ('第 17.2 节', 'section 17.2'), {'A': 1.5, 'B': 1.5, 'C': 1.5}),
    (-20, 'B', '公众号与小红书账号：名称、简介（写上 card.agentnetwork.org.cn，平台不让写的改写公众号名）、头像、头图、两步验证', 'WeChat and Xiaohongshu accounts: names, bios (with card.agentnetwork.org.cn, or the name of the WeChat account where a platform refuses an address), account picture, header, two-factor authentication', ('zh-oneliner-01', 'zh-oneliner-01'), {'B': 0.75}),
    (-20, 'C', '海外账号：名称、简介、头像、头图、两步验证。Instagram 主页放两个链接，先等候名单，后做卡器；TikTok 只放等候名单。找到 YouTube、TikTok、Instagram 的 AI 声明入口并截图', 'International accounts: names, bios, account picture, headers, two-factor authentication. Instagram carries two links, the waiting list first and the card maker second; TikTok only the waiting list. Find and screenshot the AI declaration of YouTube, TikTok and Instagram', ('en-oneliner-01', 'en-oneliner-01'), {'C': 2.0}),
    (-20, 'C', '选好的照片放进新闻资料', 'Put the chosen photographs into the press kit', ('launch/media/photos/', 'launch/media/photos/'), {'C': 1.0}),
    (-20, 'C', '建周报表格、更正记录、归档文件夹；记下 D-21 的基线（粉丝数，GitHub star 与 watch）', 'Set up the weekly report, the log of corrections and the archive; note the baselines of D-21 (followers, GitHub stars and watchers)', ('第 12.4 节', 'section 12.4'), {'C': 1.5}),
    (-19, 'B', '其余中文账号；每个平台发一条仅自己可见的测试，确认竖版安全区与 AI 声明入口', 'The other Chinese accounts; one private test per platform for the safe zone of upright films and the AI declaration', ('zh-oneliner-01', 'zh-oneliner-01'), {'B': 3.0}),
    (-19, 'B', '写给第一批中文创作者：每人一封，附事实表；寄出量产机', 'Letters to the first Chinese creators, one each, with the fact sheet; send the units', ('第 9 节', 'section 9'), {'B': 2.0}),
    (-19, 'C', '写给第一批海外创作者；寄出量产机', 'Letters to the first creators abroad; send the units', ('第 9 节', 'section 9'), {'C': 2.0}),
    (-19, 'A', '给 r/esp32 与 r/PCB 的版主写信，问做好的产品能不能发；r/PCB 不行就问 r/electronics', 'Write to the moderators of r/esp32 and r/PCB and ask whether a finished product may be shown; if r/PCB says no, r/electronics', ('—', '—'), {'A': 0.5}),
    (-19, 'C', '第一次每日检查：第 2.4 节的地址逐个打开，用自己的邮箱走一遍等候名单', 'The first daily check: open every address of section 2.4 and join the waiting list once with an address of our own', ('第 2.4 节', 'section 2.4'), {'C': 0.5}),
    (-19, 'B', '用两家运营商的手机网络打开第 2.4 节的地址，记下能否打开与用时', 'Open the addresses of section 2.4 on two mainland mobile networks and note whether they load and how fast', ('第 2.4 节', 'section 2.4'), {'B': 0.5}),
    (-19, 'B', '人生卡片首发：十二张示例卡排好顺序；自己用做卡器做一张', 'Prepare the life cards: the twelve example cards in order; make one with the card maker', ('zh-xiaohongshu-01、zh-weibo-06', 'zh-xiaohongshu-01, zh-weibo-06'), {'B': 1.0}),
    (-19, 'C', '人生卡片第 1 周的英文帖子与图片', 'The English posts and pictures for week 1 of the life cards', ('en-instagram-08、en-x-11', 'en-instagram-08, en-x-11'), {'C': 1.0}),
    (-18, 'B', '剪《近看》01', 'Edit Close Up 1', ('clip-approve、clip-three-ends', 'clip-approve, clip-three-ends'), {'B': 5.0}),
    (-18, 'C', '从同一素材剪 25 秒审批片段，横、竖各一条；《近看》01 的英文字幕', 'Cut the 25-second request from the same material, landscape and upright; English subtitles for Close Up 1', ('en-x-12、en-youtube-05', 'en-x-12, en-youtube-05'), {'C': 2.5}),
    (-18, 'A', '写 Hackaday.io 项目页', 'Write the Hackaday.io project page', ('照片、launch/media/board/', 'photographs, launch/media/board/'), {'A': 3.0}),
    (-17, 'BC', '元旦假期（1 至 3 日）：只有定时发布，每天 10:00 与 21:00 各看一次评论', 'Holiday, 1 to 3 January: scheduled posts only, comments read at 10:00 and 21:00', ('—', '—'), {}),
    (-14, 'A', '09:30 看《近看》01 的成片：画面全部真实，没有合成配音', '09:30 Watch Close Up 1: every frame real, no synthetic voice', ('—', '—'), {'A': 0.5}),
    (-14, 'ABC', '10:00 第一份周报，三人评审 30 分钟', '10:00 First weekly report, read together for 30 minutes', ('第 12.4 节', 'section 12.4'), {}),
]


def load_rows():
    """Hours per person and week: the rows of the calendar, the tasks of the first week, the daily duties."""
    weeks = {}

    def add(day, h):
        a = weeks.setdefault((day + 21) // 7, {'A': 0.0, 'B': 0.0, 'C': 0.0})
        for k, v in h.items():
            a[k] += v
    for e in cal:
        if e['day'] <= 34:
            add(e['day'], e['hours'])
    for t in WEEK1:
        add(t[0], t[5])
    for day in range(-21, 35):
        add(day, recurring(day))
    return weeks


# ---------------------------------------------------------------- calendar.json, gated.json, utm.json, budget.json
def save(name, data):
    with open(os.path.join(PLAN, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


cal = build()
save('calendar.json', cal)
for g in G:
    lib = LIB.get(g['copy']) if g['copy'] else None
    url = link(g, lib)
    g.pop('link', None)
    g['labels'] = labels((lib or {}).get('assets') or [], g['lang'], lib)
    if url:
        g['link'] = url
save('gated.json', G)
save('utm.json', {
    'checked': '2026-12-25',
    'rule': 'Every link is written as it stands here, without parameters. The product page is the one address for everything general; the campaign page serves life cards, press kit and downloads; '
            'GitHub serves the files. What a post brings is read from the platforms, from the daily number of confirmed addresses and from the traffic page of GitHub (plan, section 12).',
    'no_links': 'Posts on Xiaohongshu, Douyin, Channels and Kuaishou carry no link in the text; WeChat articles use the read-more link.',
    'destinations': DEST,
    'links': [dict(copy=e['copy'], day=e['day'], channel=e['channel'], lang=e['lang'], url=e['link']) for e in cal if e.get('link')]})

W = load_rows()
A_SEED, A_ECHO = round(sum(W[w]['A'] for w in range(3)) / 3), round((W[3]['A'] + W[4]['A']) / 2)
BC = round(sum(W[w]['B'] + W[w]['C'] for w in range(7)) / 14)
RATE = 'CNY 500–3,000 a note for creators with 10,000 to 100,000 followers (agency article, 2026-04)'
SMALL = [
    (('小红书薯条加热 B1', 'Xiaohongshu boost B1'), 1500, ('只加热 48 小时互动率 ≥ 3% 的笔记，每条上限 600 元；按每千次曝光 20–50 元（代理商文章，2026-04）约 3–7.5 万次曝光。', 'Only notes at 3% or more after 48 hours, CNY 600 at most for each; at CNY 20–50 per thousand impressions (agency article, 2026-04) about 30,000–75,000 impressions.')),
    (('抖音测试 T1', 'Douyin test T1'), 1500, ('同一支《存档》30 秒，只换标题与文案；两组各至少 961 次播放；先用 100 元测出单价，再按公式定每组预算。', 'The same 30 seconds of "Save", only headline and text differ; at least 961 plays for each arm; the first CNY 100 shows the price, then the formula sets the budget of each arm.')),
    (('视频号加热 B2', 'Channels boost B2'), 1000, ('《慢慢讲》，给长辈的子女。', '"Take Your Time", for the children of older people.')),
    (('Meta A/B 测试 T3', 'Meta A/B test T3'), 2000, ('家人的故事对智能体的故事，每组 11,496 次曝光；每千次曝光约 12 美元（由 WordStream 2025 的单次点击 0.70 美元与点击率 1.71% 推得）时，两组约 276 美元。', 'The family story against the story of the agent, 11,496 impressions for each arm; at about USD 12 per thousand (from USD 0.70 a click and a click rate of 1.71%, WordStream 2025) about USD 276 for both.')),
    (('预留', 'Reserve'), 2000, ('除夕前后加热表现突出的一条，或置顶一则更正。', 'Boost the piece that stands out around New Year\'s Eve, or pin a correction.'))]
TIERS = [
    (('0 · 只用自有渠道', '0 · Own channels only'), ('任何时候', 'any time'), [
        (('自有渠道发布', 'Owned channels'), 0, (f'所有条目由团队发布，花的是时间：A 在预热期每周约 {A_SEED} 小时，首映前后两周每周约 {A_ECHO} 小时；B、C 平均每人每周约 {BC} 小时（第 6.4 节）。',
                                          f'All entries are posted by the team and take time: A about {A_SEED} hours a week before the premiere and about {A_ECHO} in the two weeks from it, B and C about {BC} each on average (section 6.4).')),
        (('创作者', 'Creators'), 0, ('借出量产机，不付费；机器不计入宣发预算。', 'Units on loan, no payment; the units are not part of this budget.'))]),
    (('小 · 8,000 元', 'Small · CNY 8,000'), ('D+2 起', 'from D+2'), SMALL),
    (('中 · 40,000 元', 'Medium · CNY 40,000'), ('小档同上；其余在 P 之后，订购投放在 O 之后', 'the small frame as above; the rest after P, ads for orders after O'), [
        (('小档全部', 'Everything in Small'), sum(x[1] for x in SMALL), ('同上。', 'As above.')),
        (('评测机往返物流与保险', 'Loans: shipping and insurance'), 3000, ('约十台往返（估算）。', 'About ten units there and back (estimate).')),
        (('第二次拍摄', 'A second shoot'), 5000, ('一天棚拍，供订购页与开机影片使用（估算）。', 'One day in a studio, for the order page and the set-up film (estimate).')),
        (('付费创作者合作', 'Paid creators'), 12000, ('只找用过量产机的创作者；经蒲公英、花火或星图下单，标“广告”；1–10 万粉丝每篇 500–3,000 元（代理商文章，2026-04），约 4–6 篇。', f'Only creators who have used a unit; ordered through Pugongying, Huahuo or Xingtu and marked as advertising; {RATE}, about four to six pieces.')),
        (('开放购买后两周的投放', 'Ads in the two weeks after O'), 8000, ('先用 1,000 元看每一笔订单要用多少广告费，A 看过结果再决定其余部分。', 'The first CNY 1,000 shows how much advertising one order takes; A decides on the rest after seeing it.')),
        (('小红书聚光：封面测试', 'Xiaohongshu Juguang: cover test'), 2000, ('照片封面对渲染封面，只差这一处；需要企业专业号。', 'A photograph against a rendering as cover, nothing else differs; needs an enterprise account.')),
        (('预留', 'Reserve'), 2000, ('置顶一则说明，或加热表现突出的一条。', 'Pin a statement, or boost the piece that stands out.'))])]
save('budget.json', {
    'currency': 'CNY', 'checked': '2026-12-25',
    'note': '三档是框架，选哪一档由负责人决定。开放购买之前，付费投放只回答“哪支片子、哪个开头留得住人”；开放之后才可以带来订单。美元项按当日汇率折算。 / Three frames; which one is used is decided by A. Before orders open, '
            'paid media only answers which film and which opening hold people; after that it may bring orders. USD lines at the rate of the day.',
    'tiers': [dict(name=' / '.join(n), when=' / '.join(w), lines=[dict(item=' / '.join(i), amount=a, why=' / '.join(y)) for i, a, y in ls], total=sum(x[1] for x in ls)) for n, w, ls in TIERS]})

# ---------------------------------------------------------------- the generated parts of the two documents
CHN = {'gongzhonghao': ('公众号', 'WeChat official account'), 'shipinhao': ('视频号', 'WeChat Channels'), 'shorts': ('YouTube Shorts',) * 2, 'jike': ('即刻', 'Jike'), 'v2ex': ('V2EX',) * 2,
       'kuaishou': ('快手', 'Kuaishou'), 'linkedin': ('LinkedIn',) * 2, 'crowdfunding': ('众筹页', 'Crowdfunding page'), 'creator': ('创作者', 'Creators'), 'xiaohongshu': ('小红书', 'Xiaohongshu'),
       'douyin': ('抖音', 'Douyin'), 'bilibili': ('B 站', 'Bilibili'), 'weibo': ('微博', 'Weibo'), 'zhihu': ('知乎', 'Zhihu'), 'x': ('X',) * 2, 'youtube': ('YouTube',) * 2, 'instagram': ('Instagram',) * 2,
       'tiktok': ('TikTok',) * 2, 'reddit': ('Reddit',) * 2, 'hackernews': ('Hacker News',) * 2, 'hackaday': ('Hackaday',) * 2, 'github': ('GitHub',) * 2, 'email': ('邮件', 'Email'), 'press': ('媒体', 'Press'),
       'producthunt': ('Product Hunt',) * 2, 'internal': ('内部', 'Internal')}
LAB = {'zh': {'ai': 'AI', 'ai-product': 'AI产品', 'ai-people': 'AI人物', 'render': '渲染', 'gba': '商标'}, 'en': {'ai': 'AI', 'ai-product': 'AI product', 'ai-people': 'AI people', 'render': 'render', 'gba': 'trademark'}}
MARK = {'ready': ('', ''), 'fill-in': ('（有空格要填）', ' (gaps to fill)'), 'rewrite': ('（本人重写）', ' (rewrite in your own words)'), 'to-write': ('（待写）', ' (to write)')}
CITY = {'Asia/Shanghai': ('北京', 'Beijing'), 'America/New_York': ('ET', 'ET'), 'America/Los_Angeles': ('PT', 'PT')}
SAME = ('A', 'B', 'C', 'A / B', 'A / C')
asked, missing = {'zh': set(), 'en': set()}, []


def tr(e, k, lang):
    """A string of a row in the language of the document."""
    v = e.get(k)
    if not v or e['lang'] == lang or v in SAME:
        return v
    asked[lang].add(v)
    if v not in OTHER[lang]:
        missing.append((lang, v))
    return OTHER[lang].get(v, v)


def rows(head, lines):
    return '\n'.join(['| ' + ' | '.join(head) + ' |', '|' + '---|' * len(head)] + ['| ' + ' | '.join(x) + ' |' for x in lines])


def when(e, i):
    return f'{e["time"]} {CITY[e["tz"]][i]}'


def joined(xs, i):
    return ('、', ', ')[i].join(xs)


def date_of(day, i):
    d = D0 + dt.timedelta(days=day)
    return f'{d.month}/{d.day} {WDZ[d.weekday()]}' if i == 0 else f'{WD[d.weekday()]} {d.day} {d.strftime("%b")}'


def waits(e, i):
    """What a row waits for: its condition, its photographs."""
    c = tr(e, 'condition', ('zh', 'en')[i])
    s = (f'（条件：{c}）', f' (condition: {c})')[i] if c else ''
    if e.get('needs'):
        s += (f'（等照片：{joined([f"`{x}`" for x in e["needs"]], i)}）', f' (waits for {joined([f"`{x}`" for x in e["needs"]], i)})')[i]
    elif e['gate'] == 'P':
        s += ('（P 之后）', ' (after P)')[i]
    return s


def headed(t, b, i):
    """The title in front of the brief, unless the brief says it already."""
    plain = lambda s: s.lower().replace('’', "'").lstrip('"“《')  # noqa: E731
    first = re.split(r'[：:。；;，,]', plain(b))[0]
    if not t or plain(b).startswith(plain(t)[:6]) or plain(b).rstrip('.。').endswith(plain(t)) or first and plain(t).startswith(first[:8]):
        return b
    return t + (' ' if i and t[-1] in '.?!' else '' if not i and t[-1] in '。？！' else ('：', ': ')[i]) + b


def calendar(i):
    lang, out = ('zh', 'en')[i], []
    for e in cal:
        b, t = e['brief'][lang], e['title'] if e['lang'] == lang else ''
        copy = (f'`{e["copy"]}`' + MARK[e['copy_status']][i]) if e['copy'] else ('A 亲写', 'by A')[i]
        out.append(['D' if e['day'] == 0 else f'D{e["day"]:+d}', date_of(e['day'], i), when(e, i), CHN[e['channel']][i] + (('（付费）', ' (paid)')[i] if e['paid'] else ''), copy, headed(t, b, i) + waits(e, i),
                    ' '.join(f'`{a}`' for a in e['assets']) or '—', tr(e, 'who', lang), joined([LAB[lang][x] for x in e['labels']], i) or '—'])
    return rows((['日', '日期', '时间', '渠道', '文案', '内容', '素材', '谁', '说明'], ['Day', 'Date', 'Time', 'Channel', 'Text', 'Content', 'Pictures and films', 'Who', 'Notices'])[i], out)


def gated(i):
    lang = ('zh', 'en')[i]
    out = [[f'{g["anchor"]}{g["day"]:+d}', CHN[g['channel']][i], ('中文' if g['lang'] == 'zh' else '英文', 'Chinese' if g['lang'] == 'zh' else 'English')[i], headed(g['title'] if g['lang'] == lang else '', g['brief'][lang], i) + (f'（`{g["copy"]}`）' if g['copy'] and i == 0 else f' (`{g["copy"]}`)' if g['copy'] else '') + waits(dict(g, condition=None, gate=''), i),
            tr(g, 'who', lang), g['condition'][lang]] for g in G]
    return rows((['日', '渠道', '语言', '内容', '谁', '前提'], ['Day', 'Channel', 'Language', 'Content', 'Who', 'Condition'])[i], out)


def hours(v, i):
    return f'{v:g} 小时' if i == 0 else f'{v:g} h'


def weekly(i):
    out = []
    for w in sorted(W):
        lo = -21 + 7 * w
        a, b = D0 + dt.timedelta(days=lo), D0 + dt.timedelta(days=lo + 6)
        items = [(e['hours']['A'], CHN[e['channel']][i] + (f' `{e["copy"]}`' if e['copy'] else '')) for e in cal if lo <= e['day'] <= lo + 6 and e['hours'].get('A', 0) >= 1]
        if w == 0:
            items = [(sum(t[5].get('A', 0) for t in WEEK1 if t[0] == -21), ('拍摄', 'Day of photographs')[i])] + [(t[5]['A'], re.split(r'[：；:;]', re.sub(r'^\d\d:\d\d\S* ', '', t[2 + i]))[0]) for t in WEEK1 if t[0] > -21 and t[5].get('A', 0) >= 1] + items
        items.sort(key=lambda x: -x[0])
        span = f'{a.month}/{a.day}–{b.month}/{b.day}' if i == 0 else f'{a.day} {a.strftime("%b")} – {b.day} {b.strftime("%b")}'
        out.append([str(w + 1), span] + [str(round(W[w][k])) for k in 'ABC'] + [('；', '; ')[i].join(f'{n} {hours(v, i)}' for v, n in items[:3]) or '—'])
    return rows((['周', '日期', 'A', 'B', 'C', 'A 的主要事项'], ['Week', 'Dates', 'A', 'B', 'C', 'What takes A longest'])[i], out)


def short(e, i):
    """The title of an entry in its own language; else the first clause of the brief."""
    lang = ('zh', 'en')[i]
    if e['lang'] == lang and e['title']:
        return e['title']
    s = re.split(r'[：；。]|: |; |\. ', e['brief'][lang])[0].rstrip('.。')
    for o, c in ('（）', '()'):
        if s.count(o) > s.count(c):
            s = s[:s.rfind(o)].rstrip()
    return s if len(s) <= 90 else s[:s.rfind(' ', 0, 90)] + ' …'


def week1(i):
    """The first week: its tasks, and the entries of the calendar from D-21 to D-14."""
    spent = lambda h: joined([f'{k} {v:g}' for k, v in sorted(h.items()) if v], i) or ('计入日常', 'daily duties')[i]  # noqa: E731
    ahead = {'Asia/Shanghai': 0, 'America/New_York': 13, 'America/Los_Angeles': 16}                      # hours to Beijing, winter time
    items = [(t[0], 0, joined(t[1], i), t[2 + i], ' '.join(t[4][i:i + 1]), spent(t[5])) for t in WEEK1]
    for e in cal:
        if -21 <= e['day'] <= -14:
            items.append((e['day'], 1 + int(e['time'][:2]) + ahead[e['tz']], tr(e, 'who', ('zh', 'en')[i]), (f'{when(e, 0)} {CHN[e["channel"]][0]}：{short(e, 0)}', f'{when(e, 1)}, {CHN[e["channel"]][1]}: {short(e, 1)}')[i] + waits(e, i), f'`{e["copy"]}`' if e['copy'] else ('A 亲写', 'by A')[i], spent(e['hours'])))
    items.sort(key=lambda x: x[:2])
    return rows((['日', '谁', '做什么', '用什么', '小时'], ['Day', 'Who', 'What', 'With', 'Hours'])[i], [[date_of(d, i), who, what, use, h] for d, _, who, what, use, h in items])


def counts(i):
    n, zh, paid = len(cal), sum(e['lang'] == 'zh' for e in cal), sum(e['paid'] for e in cal)
    k = {s: sum(e['copy_status'] == s for e in cal) for s in ('ready', 'fill-in', 'rewrite', 'owner', 'to-write')}
    p = sum(e['gate'] == 'P' for e in cal)
    if i == 0:
        return (f'排期共 {n} 条，中文 {zh} 条，英文 {n - zh} 条，其中付费 {paid} 条。{k["ready"]} 条的文字可以照发；' + (f'{k["fill-in"]} 条留有空格，发布前填；' if k['fill-in'] else '')
                + f'{k["rewrite"]} 条只给底稿，由 A 用自己的话重写；{k["owner"]} 条由 A 亲写，不进文案库' + (f'；{k["to-write"]} 条还要写' if k['to-write'] else '') + f'。{p} 条等照片（P）。另有 {len(G)} 条从 P、O、L 起算（附录 B）。')
    return (f'The calendar has {n} entries, {zh} in Chinese and {n - zh} in English, {paid} of them paid. The texts of {k["ready"]} can be posted as they are; ' + (f'{k["fill-in"]} have gaps to fill before posting; ' if k['fill-in'] else '')
            + f'{k["rewrite"]} are drafts that A rewrites; {k["owner"]} are written by A and never enter the library' + (f'; {k["to-write"]} are still to be written' if k['to-write'] else '') + f'. {p} wait for the photographs (P). '
            f'{len(G)} more count from P, O and L (appendix B).')


def shots(i):
    out = []
    for k, v in SHOTS.items():
        wait = [f'`{e["copy"]}`' if e['copy'] else f'{CHN[e["channel"]][i]} D{e["day"]:+d}' for e in cal if k in e.get('needs', ())]
        wait += [f'{CHN[g["channel"]][i]} {g["anchor"]}{g["day"]:+d}' for g in G if k in g.get('needs', ())]
        out.append([f'`{k}`', v[i][0], v[i][1], joined(wait, i) or '—'])
    return rows((['文件名', '画面', '怎样拍', '等它的条目'], ['File', 'What it shows', 'How to take it', 'Entries that wait for it'])[i], out)


def loadsum(i):
    a = [round(W[w]['A']) for w in sorted(W)]
    b, c = (max(round(W[w][k]) for w in W) for k in 'BC')
    if i == 0:
        return f'A 在第 1 周约 {a[0]} 小时，首映那一周约 {a[3]} 小时，八周合计约 {sum(a)} 小时，平均每周约 {round(sum(a) / len(a))} 小时；B 最忙的一周约 {b} 小时，C 约 {c} 小时。'
    return f'A needs about {a[0]} hours in week 1 and about {a[3]} in the week of the premiere, about {sum(a)} over the eight weeks, {round(sum(a) / len(a))} a week on average; the busiest week takes B about {b} hours and C about {c}.'


def money(i):
    out = [[n[i], f'{sum(x[1] for x in ls):,}', w[i], ('；', '; ')[i].join(f'{x[0][i]} {x[1]:,}' for x in ls if x[1]) or ls[0][2][i].split(('：', ' and take time: ')[i])[0].rstrip('。.')] for n, w, ls in TIERS]
    return rows((['档', '合计（元）', '何时可用', '分配（元）'], ['Frame', 'Total (CNY)', 'When', 'What for (CNY)'])[i], out)


def length(i, s):
    """How long the part is that everybody reads: chapters 0 to 5, 13 and 17, without the shot list and the days of the first week."""
    s = re.sub(r'<!-- (week1|shots|length):start -->.*?<!-- \1:end -->', '', s, flags=re.S)
    part = re.sub(r'<https?://[^>]+>|<!--.*?-->|`', '', ''.join(c for c in re.split(r'(?m)^(?=## )', s) if re.match(r'## (?:[0-5]|13|17)\. ', c)))
    n = len(re.findall(r'[A-Za-z0-9][\w\'’.,+%–-]*', part)) + (len(re.findall(r'[\u4e00-\u9fff]', part)) if i == 0 else 0)
    return ((f'三个人都要读的是第 0 至 5 章、第 13 章与第 17 章，约 {round(n, -2):,} 字，二十分钟左右。第 6 至 12 章按分工读：第 6 至 10 章给 B、C，其中第 9 章 A 也读；第 11、12 章给 C。'
             '第 14 章是发布前的自查表，第 16 章每月初看一次，第 15 章与附录供查阅。') if i == 0 else
            (f'Everybody reads chapters 0 to 5, 13 and 17, about {round(n, -2):,} words, some twenty minutes. Chapters 6 to 12 are read by those who do the work: 6 to 10 by B and C, 9 by A as well, '
             '11 and 12 by C. Chapter 14 is the checklist before posting, chapter 16 is looked at once a month, chapter 15 and the appendices are for reference.'))


for i, lang in enumerate(('zh', 'en')):
    f = os.path.join(PLAN, f'plan.{lang}.md')
    s = open(f, encoding='utf-8').read()
    for tag, fn in (('calendar', calendar), ('gated', gated), ('load', weekly), ('week1', week1), ('counts', counts), ('loadsum', loadsum), ('shots', shots), ('budget', money), ('length', lambda i: length(i, s))):
        if f'<!-- {tag}:start -->' not in s:
            print(f'plan.{lang}.md: no place for the part “{tag}”')
        s = re.sub(rf'(<!-- {tag}:start -->).*?(<!-- {tag}:end -->)', lambda m, fn=fn: m[1] + '\n' + fn(i) + '\n' + m[2], s, flags=re.S)
    with open(f, 'w', encoding='utf-8') as o:
        o.write(s)

# ---------------------------------------------------------------- report
for e in cal:                                                                # what the page translates as well
    for k in ('goal', 'kpi', 'who', 'audience', 'condition', 'make'):
        tr(e, k, 'en' if e['lang'] == 'zh' else 'zh')
for lang, v in dict.fromkeys(missing):
    print(f'page/content/calendar.json: no {lang} for: {v}')
for lang in ('zh', 'en'):
    for v in sorted(set(OTHER[lang]) - asked[lang]):
        print(f'page/content/calendar.json: {lang} not used any more: {v}')
for e in cal:
    head = (LIB.get(e['copy']) or {}).get('link')
    if e.get('link') and head and head != e['link']:
        print(f'{e["copy"]}: the text links {head}, the calendar {e["link"]}')
print('calendar', len(cal), 'zh', sum(e['lang'] == 'zh' for e in cal), 'en', sum(e['lang'] == 'en' for e in cal), 'paid', sum(e['paid'] for e in cal), 'wait for P', sum(e['gate'] == 'P' for e in cal), 'gated', {a: sum(g['anchor'] == a for g in G) for a in 'POL'})
print('texts', {k: sum(e['copy_status'] == k for e in cal) for k in ('ready', 'fill-in', 'rewrite', 'to-write', 'owner')})
print('hours per week (A, B, C):', [(w + 1, round(W[w]['A'], 1), round(W[w]['B'], 1), round(W[w]['C'], 1)) for w in sorted(W)])
print('budget', [(n[1], sum(x[1] for x in ls)) for n, _, ls in TIERS])
