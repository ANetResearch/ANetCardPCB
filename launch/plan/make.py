"""Source of plan/calendar.json, gated.json, utm.json, budget.json and of the generated parts of plan.zh.md and plan.en.md
(appendices A and B, the weekly load table, the first-week checklist).

    python3 plan/make.py [--d=YYYY-MM-DD]     default D = 2027-01-18 (Monday), so that D-21 = 2026-12-28

Edit the rows below, not the JSON files: every run rewrites them. Copy ids are those of the copy library (copy/copy.json and the
heads of copy/<lang>/*.md); an id that is in neither gets copy_status "to-write". A text with bracketed gaps ([…] or 【…】)
gets "fill-in", a draft that its poster has to rewrite (V2EX, Reddit, Hacker News, Hackaday) gets "rewrite". After a run, check with  python3 plan/check.py
"""
import datetime as dt
import glob
import json
import os
import re
import sys
from urllib.parse import urlencode

PLAN = os.path.dirname(os.path.abspath(__file__))
LAUNCH = os.path.dirname(PLAN)
D0 = dt.date(2027, 1, 18)
for _a in sys.argv[1:]:
    if _a.startswith('--d='):
        D0 = dt.date.fromisoformat(_a[4:])
WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
WDZ = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

# ---------------------------------------------------------------- destinations
# Only the landing page (/card/en/) can ever record campaign parameters (decision D3 of the plan); the campaign page
# (/launch/) runs no analytics, so its links carry none.
DEST = {
    'landing': 'https://anetresearch.github.io/ANetCardPCB/card/en/',
    'page': 'https://anetresearch.github.io/ANetCardPCB/launch/',
    'cards': 'https://anetresearch.github.io/ANetCardPCB/launch/#cards',
    'board': 'https://github.com/ANetResearch/ANetCardPCB',
    'firmware': 'https://github.com/ANetResearch/ANetCard',
    'boardsite': 'https://anetresearch.github.io/ANetCardPCB/',
}
DEST_EN = {'page': DEST['page'] + 'en/', 'cards': DEST['page'] + 'en/#cards'}          # the English half of the campaign page
TAGGED = ('landing',)
MEDIUM = {'gongzhonghao': 'social', 'shipinhao': 'video', 'shorts': 'video', 'jike': 'community', 'v2ex': 'community', 'kuaishou': 'video',
          'linkedin': 'social', 'crowdfunding': 'crowdfunding', 'x': 'social', 'instagram': 'social', 'tiktok': 'social', 'youtube': 'video',
          'reddit': 'community', 'hackernews': 'community', 'hackaday': 'community', 'github': 'community', 'email': 'email', 'press': 'press',
          'bilibili': 'video', 'zhihu': 'community', 'weibo': 'social', 'xiaohongshu': 'social', 'douyin': 'video', 'producthunt': 'community'}

# ---------------------------------------------------------------- assets
# Film ids follow SCHEMA.md: <film>-<cut>-<lang>-<ratio>. The live-scene ads are cut at 19 s, Nan's Pie at 15 s
# (studio/films/ad-*.json, key "cuts"), with a 19 s cut of Nan's Pie in 16:9 and 1:1, I Let Go at 20 s. cards-45 is the film Life Cards, cards-01 to -12 are posters. Posters: series ids of posters/*/posters.json (product series: prod-key, prod-cross,
# prod-inside, prod-board, prod-nine, prod-back, prod-size, prod-spec).


def F(film, cut, lang, ratio):
    return f'{film}-{cut}-{lang}-{ratio}'


AD_CUT = {'nanpie': '15', 'letgo': '20'}


def adz(name, r='9x16'):
    return f'ad-{name}-{AD_CUT.get(name, "19")}-zh-{r}'


def ade(name, r='9x16'):
    return f'ad-{name}-{AD_CUT.get(name, "19")}-en-{r}'


def card(n, l, r):
    return f'cards-{n:02d}-{l}-{r}'


COVER = re.compile(r'(wx|xhs|thumb|header|banner|og|github|avatar)-')            # posters/world/covers.json: covers, account pictures, link previews
AI_FILMS = {'save', 'first', 'slow', 'night', 'pixel'}
RENDER_FILMS = {'save', 'first', 'slow', 'night', 'keys', 'inside', 'colors', 'pixel'}
PEOPLE_FILMS = {'save', 'first', 'slow', 'night'}           # films with generated people (pixel figures are not realistic people)
NO_DEVICE = ('cards-', 'life-door', 'life-first-', 'life-1995', 'life-2003', 'thumb-first', 'thumb-getthere', 'avatar', 'wx-first', 'xhs-03-first')   # pictures in which the product does not appear


def shows_device(assets):
    return any(not a.startswith(NO_DEVICE) or a.startswith(('cards-45-', 'cards-table')) for a in assets)      # the film Life Cards ends on the product, the poster of the table shows it


def has_people(assets):
    for a in assets:
        s = a.split('-')[0]
        if a.startswith('ad-') or s in PEOPLE_FILMS or s in ('key', 'world', 'life'):
            return True
    return False


def labels(assets, lang, gba=False, render=False, ai=False, device=None, body=''):
    """Notice tags. fcc: every English item that shows or describes the product (47 CFR 2.803(d)(2)(iii)(A)).
    ai-people: every English item with generated people (NY GBL 396-b covers advertisements, organic brand posts included)."""
    out = set()
    for a in assets:
        s = a.split('-')[0]
        if a.startswith('ad-'):
            out |= {'ai', 'ai-product', 'render'}      # every scene film ends on the rendered card
        elif s in AI_FILMS or s in RENDER_FILMS:
            if s in AI_FILMS:
                out.add('ai')
            if s in RENDER_FILMS:
                out.add('render')
        elif s in ('key', 'world'):
            out |= {'ai', 'render'}
        elif s == 'life':
            out.add('ai')
            if not a.startswith(NO_DEVICE):
                out.add('render')
        elif s == 'cards':
            out |= {'ai', 'render'} if a.startswith('cards-45-') else {'ai'}
        elif s in ('prod', 'manual', 'board'):
            out.add('render')
        elif COVER.match(a):                             # the same rule as in copy/build.py
            if not re.search(r'-(inside|board)-|^(github|avatar)-', a):
                out.add('ai')
            if not re.search(r'-(first|pixel|getthere|nanspie)-|^avatar-', a):
                out.add('render')
    if re.search(r'三维渲染|3D render', body, re.I):
        out.add('render')
    if re.search(r'人工智能生成|AI 生成|AI-generated', body, re.I):
        out.add('ai')
    if re.search(r'GBA|Game\s*Boy', body):
        gba = True
    if gba:
        out.add('gba')
    if render:
        out.add('render')
    if ai:
        out.add('ai')
    if lang == 'en':
        dev = shows_device(assets) if device is None else device
        if dev:
            out.add('fcc')
        if has_people(assets):
            out.add('ai-people')
    return sorted(out)


# ---------------------------------------------------------------- calendar rows (aligned with the copy library of 2026-12-24)
# copy: an id of the copy library, a new id (written later, copy_status "to-write"), or None (the owner writes it).
# Optional keywords: link (a key of DEST), condition, make (how it is made), gba / render / ai (extra notice tags),
# device (False for an English item that neither shows nor describes the product; True for one without pictures that does),
# paid, tier, test, variant, tz, h (hours per person, overriding the estimate of section "load" below).
Z, E_ = 'zh', 'en'
TZ = {'zh': 'Asia/Shanghai', 'en': 'America/New_York'}
C = []


def R(day, ch, lang, kind, copy, assets, who, time, title, bz, be, goal, kpi, **kw):
    C.append(dict(day=day, channel=ch, lang=lang, kind=kind, copy=copy, assets=assets, who=who, time=time, title=title, brief={'zh': bz, 'en': be},
                  goal=goal, kpi=kpi, **kw))


MAN_ZH = [f'manual-{i:02d}-zh-3x4' for i in range(1, 9)]
FIRSTS = lambda l, r: [f'life-first-{k}-{l}-{r}' for k in ('bike', 'tooth', 'lace', 'snow')] + [f'life-window-{l}-{r}']  # noqa: E731
WORLD = [f'world-{k}-en-4x5' for k in ('bread', 'bicycle', 'friends', 'rain', 'train', 'night', 'hands', 'palm')]
LIVE_ZH = {'landing': '落地页已上线；否则不放链接', 'cards': '做卡页面已上线；否则不放入口，只写开放日期'}
LIVE_EN = {'landing': 'landing page live; otherwise no link', 'cards': 'card maker live; otherwise no address, only the opening date'}
AUDIT = '目的地已审核，见第 2.4 节'
AUDIT_EN = 'destinations audited, see section 2.4'

# ======================================================== seed, zh
R(-21, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-04', ['prod-board-zh-16x9'], 'A 口述 / B 起草 / A 定稿 / B 发', '21:00', '我们在做一张卡片：做到了哪一步',
  '负责人的第一封信：为什么做；今天能用的（固件 0.6.2，上一代 V3 主板）；还没有的（第四代样件、认证、国内价格）；附开放主板链接。',
  'Founder letter: why; what works today (firmware 0.6.2 on the V3 board); what does not exist yet (fourth-generation sample, certification, price in China); link to the open board.',
  '定下诚实的基调；第一批公众号关注', '阅读数；新增关注；留言中的问题数', audience='极客、怀旧', link='board', condition=AUDIT,
  make='周一上午 A 口述 30 分钟，B 起草，A 定稿 1 小时；开放主板链接在目的地审核完成后才放。', h={'A': 1.5, 'B': 4.5})
R(-20, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-06', ['prod-key-zh-3x4', 'prod-cross-zh-3x4', 'keys-21-zh-3x4'], 'B', '20:00', '',
  '为什么还要一颗真按键：一整套键的用处，键从哪里来（正文写明任天堂商标说明），量产件未定。标题与话题不出现第三方商标。',
  'Why a real button: what the full set of keys is for, where the keys come from (Nintendo line in the text), volume parts undecided. No third-party mark in title or tags.',
  '怀旧人群的第一次认同', '收藏率；互动率', audience='怀旧、极客', gba=True)
R(-19, 'jike', Z, 'post', 'zh-jike-03', ['prod-board-zh-1x1'], 'A', '12:00', '第四代主板，欢迎挑错',
  '在硬件或开源圈子请大家挑主板的错，附仓库链接。', 'Asks hardware people to find mistakes in the board, with the repository link.',
  '开源硬件的第一批反馈', 'GitHub issue 数；评论', audience='极客', link='board', condition=AUDIT)
R(-18, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-01', ['cards-all-zh-3x4'] + [card(i, Z, '3x4') for i in range(1, 13)], 'B', '20:00', '',
  '人生卡片首发：十二张示例卡（注明示例），第 1 周提示“给 2026 存一张，哪怕是没什么特别的一天”；在活动页做卡，只存在自己设备上。做卡页面若未上线，正文改为“做卡页面将在 [日期] 开放”，不放任何入口。',
  'Life cards launch: twelve example cards (marked as examples), week-1 prompt "save one card for 2026, even an ordinary day"; made on the page, kept on your own device. If the card maker is not live, the text says "the card maker opens on [date]" and gives no address.',
  '发起人生卡片；让人第一次动手', '收藏数；他人带 #人生卡片 的笔记数', audience='子女、父母', link='cards')
R(-18, 'weibo', Z, 'post', 'zh-weibo-06', [F('save', '6', Z, '16x9'), card(12, Z, '3x4')], 'B', '21:00', '2026，要保存吗？',
  '年末一条：像素对话框“要保存吗？ ▶是 否”，6 秒按键短片，人生卡片入口（做卡页面未上线时不放链接，只写开放日期）。', 'Year-end post: the pixel dialogue "Save? ▶Yes No", the 6-second key film, link to the life cards (no link, only the opening date, while the maker is not live).',
  '年末话题；人生卡片入口', '转发数；他人带话题的帖子数', audience='全部', link='cards')
R(-17, 'bilibili', Z, 'video', 'zh-bilibili-10', [F('cards', '45', Z, '16x9')], 'B（定时发布）', '18:00', '人生卡片｜六个人，六张卡，每人一句话',
  '元旦：短片《人生卡片》，六个人各念一张自己的卡；置顶评论请大家写自己的一张。', "New Year's Day: the film Life Cards, six people read one card each; the pinned comment asks for yours.",
  '人生卡片；怀旧人群', '播放；评论里写下的卡片数', audience='全部', link='cards')
R(-16, 'shipinhao', Z, 'video', 'zh-shipinhao-08', [F('cards', '45', Z, '9x16')], 'B', '20:00', '六个人，六张人生卡片', '《人生卡片》竖版；最后一张是 2026 年 10 月的一个星期二。', 'Life Cards, vertical; the last card is an ordinary Tuesday in October 2026.',
  '家庭转发', '转发率；完播率', audience='子女、长辈', link='cards')
R(-15, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-07', ['prod-board-zh-3x4', 'prod-inside-zh-3x4'], 'B', '20:00', '',
  '把主板当成一幅画：怎样看一块主板，里面有什么（设计文件渲染）。', 'The board as a picture: how to read a board and what is on it (renders of the design files).',
  '极客与设计爱好者', '收藏率', audience='极客')
R(-14, 'bilibili', Z, 'video', 'zh-bilibili-05', [], 'A 拍 / B 剪 / B 发', '18:00', '开发记录 01｜在卡片上批准 AI 智能体的请求',
  '4–6 分钟真实画面：V3 主板与固件 0.6.2 收到编程智能体的请求，方向键离开默认的“拒绝”，A 确认，“已提交”；高风险只能拒绝；主板文件公开。无合成配音。',
  'Dev log 01, 4-6 min of real footage: the V3 board with firmware 0.6.2 receives a coding agent request, the D-pad moves off the default "Deny", A confirms, "Submitted"; high risk can only be denied; board files public. No synthetic voice.',
  '极客的信任：真实演示', '平均播放进度；关注；评论中的技术问题', audience='极客', link='board',
  make='A 用手机拍摄真实过程（第 1 周周三），B 剪辑。律师答复第 14.1 节的问题之前，画面里的智能体名称打码或换成通用名称“编程智能体”。', h={'A': 2.5, 'B': 5.5})
R(-13, 'douyin', Z, 'video', 'zh-douyin-05', [F('keys', '21', Z, '9x16')], 'B', '19:00', '',
  '按键短片；文案写零件来源与任天堂说明，话题不放第三方商标；按键声为后期制作。', 'Key film; part origin and the Nintendo line in the text, no third-party marks as tags; key sounds post-produced.',
  '测试抖音对产品特写的反应', '5 秒留存；完播率；播放量', audience='怀旧', gba=True)
R(-12, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-13', [card(6, Z, '3x4')], 'B', '20:00', '搬家那天',
  '人生卡片第 2 周：搬家那天，门框上的身高线搬不走。示例卡一张，邀请做卡。', 'Life cards week 2: moving day; the pencil marks on the door frame stay behind. One example card, invitation.',
  '人生卡片第二周', '收藏数；他人卡片数', audience='子女、怀旧', link='cards')
R(-11, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-02', ['prod-key-zh-16x9', F('keys', '21', Z, '16x9'), 'prod-cross-zh-1x1', 'prod-inside-zh-4x5'], 'B 写 / A 审 / B 发', '21:00', '',
  '为什么还要做一颗真正的按键：揉面的外婆与一颗键；键从哪里来，还有哪些没定；文末商标说明与渲染说明。',
  'Why a real button at all: a grandmother with floury hands and one key; where the keys come from, what is still open; trademark and render notes at the end.',
  '怀旧与极客；公众号关注', '阅读完成率；新增关注', audience='怀旧、极客', gba=True)
R(-10, 'zhihu', Z, 'article', 'zh-zhihu-02', [F('night', '22', Z, '16x9')], 'B 改写 / A 审', '21:00', '',
  '回答“无人值守的编程智能体，权限确认怎么设计”：默认选中拒绝、高风险只能拒绝、到期视为拒绝；开头写利益相关。',
  'Answer on how to design permission prompts for unattended coding agents: Deny selected by default, high risk deny-only, expiry counts as denial; interest disclosed at the top.',
  '开发者的讨论', '赞同；收藏；评论质量', audience='极客', link='firmware', make='文字由 AI 起草，发布者通读改写，并在创作声明中选择相应项。', h={'B': 3, 'A': 0.5})
R(-10, 'douyin', Z, 'video', 'zh-douyin-09', [F('cards', '45', Z, '9x16')], 'B', '19:00', '六张卡，六个人，每人一句话', '《人生卡片》抖音版；勾选“内容由 AI 生成”。', 'Life Cards on Douyin; "AI-generated" declared.',
  '人生卡片', '完播率；评论', audience='全部')
R(-9, 'v2ex', Z, 'thread', 'zh-v2ex-01', ['prod-board-zh-16x9'], 'A（本人重写）', '10:00', '',
  '“分享创造”节点：做了一张批准编程智能体请求的卡片，主板文件公开。底稿必须由本人用自己的话重写，只贴渲染和 V3 实物照片。',
  '"Share & create" node: a card for approving coding-agent requests, board files public. The draft must be rewritten by the owner in their own words; renders and real V3 photos only.',
  '开发者社区', '回复；GitHub 引荐', audience='极客', link='board', make='V2EX 规则：不发 AI 生成的内容。')
R(-9, 'weibo', Z, 'video', 'zh-weibo-05', [F('pixel', '21', Z, '16x9')], 'B', '12:00', '按 A 继续',
  '像素短片《按 A 继续》与审批规则一句。', 'The pixel film and one line on the approval rule.', '微博存在感', '播放；转发', audience='极客、怀旧')
R(-8, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-08', MAN_ZH, 'B', '20:00', '',
  '说明书八页：开机、轻按 A 再按住、WAV 写进 TF 卡、用卡片热点取回；整理需要联网服务。', 'Eight manual pages: power on, tap then hold A, WAV on the TF card, retrieval over the card\'s hotspot; organising needs a network service.',
  '把“录音属于自己”讲清楚', '收藏率；“怎么买”类评论数（只记录）', audience='子女、父母')
R(-7, 'bilibili', Z, 'video', 'zh-bilibili-04', [F('keys', '21', Z, '16x9'), 'prod-key-zh-4x5'], 'B', '18:00', '',
  '《真正的按键》21 秒；简介写零件来源、OpenTendo-AGB、量产件未定、按键声为后期制作；标签不放第三方商标。',
  '"A Real Button", 21 s; description: part origin, OpenTendo-AGB, volume parts undecided, key sounds post-produced; no third-party marks as tags.',
  '怀旧与极客', '平均播放进度；收藏', audience='怀旧、极客', gba=True)
R(-6, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-14', [card(3, Z, '3x4')], 'B', '20:00', '爸爸的自行车后座',
  '人生卡片第 3 周：小时候坐过的后座。', 'Life cards week 3: the back seat of a father\'s bicycle.', '人生卡片', '收藏；他人卡片数', audience='子女、怀旧', link='cards')
R(-6, 'douyin', Z, 'video', 'zh-douyin-06', [F('inside', '30', Z, '9x16')], 'B', '19:00', '',
  '《里面》展开图；尺寸、四层主板、四颗螺钉；设计文件在 GitHub。', '"All the Way In": size, four-layer board, four screws; files on GitHub.', '极客', '完播；收藏', audience='极客')
R(-5, 'weibo', Z, 'video', 'zh-weibo-04', [F('inside', '30', Z, '16x9'), 'prod-board-zh-1x1'], 'B', '12:00', '打开给你看',
  '《里面》微博版；写明续航与重量未实测。', '"All the Way In" on Weibo; states that battery life and weight are not measured.', '覆盖', '播放；转发', audience='极客')
R(-4, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-05', ['cards-all-zh-1x1', 'cards-table-zh-16x9'], 'B 写 / A 审', '21:00', '人生卡片怎么做：一份给全家的说明',
  '做卡三步：选场景、写标题日期和一句话、保存 3:4 竖图或 9:16 全屏图；卡片只在浏览器里生成，不上传；图片自带“AI 生成”标注；不要写孩子的全名、学校和住址。',
  'Three steps: choose a scene, write a title, a date and one line, save the 3:4 or the 9:16 picture; the card is made in the browser and never uploaded; every picture carries the "AI-generated" label; no child\'s full name, school or address.',
  '让子女带全家参与', '阅读数；转发', audience='子女、长辈', link='cards')
R(-3, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-09', ['life-door-zh-3x4'], 'B', '20:00', '',
  '门框上的身高线，刷墙前怎样存下来：拍、拓、量、讲。', 'Pencil marks on the door frame before repainting: photograph, trace, measure, tell.',
  '首映前的情绪；真正有用', '收藏率', audience='子女、父母')
R(-3, 'shipinhao', Z, 'video', 'zh-shipinhao-05', [F('save', '6', Z, '9x16')], 'B', '20:00', '周一中午，《存档》',
  '6 秒预告：A 键按下，灯亮。只写首映时间，不写任何产品日期。', '6-second teaser: A goes down, lights fill. Premiere time only, no product date.',
  '首映预约', '预约数（如可用）；转发', audience='子女')
R(-3, 'bilibili', Z, 'video', 'zh-bilibili-02', [F('inside', '30', Z, '16x9'), 'prod-board-zh-4x5'], 'B', '18:00', '',
  '《里面》30 秒；简介按已实现 / 已设计 / 待实测逐条列出。不勾 AI 声明，渲染说明必须在简介里。',
  '"All the Way In", 30 s; description lists works today / designed / to be measured. No AI declaration; render notice in the description.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='board')
R(-1, 'weibo', Z, 'post', 'zh-weibo-03', ['life-door-zh-16x9', card(6, Z, '3x4')], 'B', '12:00', '同一道门框',
  '两张门框并排：1988 年与今天；刷墙前先拍下来、讲一遍。', 'Two door frames side by side, 1988 and today; photograph them and tell them before repainting.', '首映前的情绪', '转发', audience='子女')

# ======================================================== launch day D, zh
R(0, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-01', ['key-song-zh-16x9', F('save', '60', Z, '16x9'), 'life-press-pair-zh-1x1', 'life-1995-zh-1x1', 'life-2003-zh-1x1', 'life-evening-zh-1x1'], 'B 发 / A 审', '07:30', '',
  '《存档》背后的事：为什么是这首歌，怎样拍（人物与房间为生成画面，卡片由设计数据渲染，音乐由代码写成），文末短片。',
  'The story behind "Save": why this song, how it was made (generated people and rooms, the card rendered from design data, music written as code), the film at the end.',
  '首映主阵地；公众号关注', '阅读数；新增关注；转发', audience='子女、父母', link='page')
R(0, 'bilibili', Z, 'video', 'zh-bilibili-01', [F('save', '60', Z, '16x9'), 'key-song-zh-4x5'], 'B', '12:00', '',
  '60 秒主片首映；简介写制作说明与声明；置顶评论链接开发记录 01。', 'Premiere of the 60-second film; method and declarations in the description; pinned comment links dev log 01.',
  '首映；把故事观众引向开发记录', '播放量；平均播放进度；关注', audience='子女、极客', link='page')
R(0, 'shipinhao', Z, 'video', 'zh-shipinhao-01', [F('save', '60', Z, '9x16')], 'B', '12:00', '',
  '竖版主片；描述写给从家庭群点进来的人：“家里那盘老磁带，还在不在？”', 'Vertical main film; copy written for people arriving from family chats: "Is the old tape still at home?"',
  '在家庭聊天中被转发', '转发数；完播率', audience='子女、长辈', link='page')
R(0, 'weibo', Z, 'video', 'zh-weibo-01', [F('save', '60', Z, '16x9')], 'B', '12:30', '《存档》', '横版主片首发。', 'Landscape film premiere.', '覆盖', '播放；转发', audience='全部', link='page')
R(0, 'douyin', Z, 'video', 'zh-douyin-01', [F('save', '60', Z, '9x16')], 'B', '19:00', '', '竖版主片；发文助手勾选“内容由 AI 生成”。', 'Vertical main film; "AI-generated" declared.',
  '覆盖', '播放；完播率；关注', audience='子女', link='page')
R(0, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-12', ['key-song-zh-3x4', 'life-press-pair-zh-3x4', F('save', '60', Z, '3x4')], 'B', '20:00', '',
  '“1988 年，我唱到一半忘了”：正文第一行写明是短片；附怎样把老磁带转成数字文件。', '"In 1988 I forgot the rest of the song": first line says it is a film; how to digitise an old tape.',
  '首映；收藏', '收藏率；互动率', audience='子女、父母')

# ======================================================== echo, zh
R(1, 'press', Z, 'press', 'zh-press-01', ['prod-size-zh-16x9', 'prod-board-zh-16x9', 'prod-spec-zh-16x9', 'prod-inside-zh-16x9', 'key-song-zh-16x9', F('save', '60', Z, '16x9')], 'B 起草 / A 亲自发送', '09:00', '',
  '中文新闻稿与资料：负责人亲自发给少数科技与设计媒体的编辑，附图逐张标注渲染或生成；不引用任何人的话；不发给 Hackaday。',
  'Chinese press note and kit: the owner sends it personally to a few technology and design editors, each picture labelled as render or generated; no quotes; never to Hackaday.',
  '媒体报道', '回复；报道', audience='媒体', link='page', gba=True, h={'B': 2, 'A': 1})
R(1, 'jike', Z, 'post', 'zh-jike-01', ['key-song-zh-1x1', 'prod-key-zh-1x1'], 'B', '12:00', '人可以是生成的，产品不行',
  '拍片的规矩：人物可以生成，产品一律按设计数据渲染。', 'The rule of the films: people may be generated, the product is always rendered from design data.',
  '设计与影像圈的信任', '评论', audience='设计爱好者')
R(2, 'douyin', Z, 'video', 'zh-douyin-04', [F('night', '22', Z, '9x16')], 'B', '19:00', '', '《凌晨两点》：默认停在“拒绝”，方向键选到“允许”，A 确认。', '"2 a.m.": rests on "Deny", right to "Allow", A confirms.',
  '开发者', '播放；评论里的技术问题', audience='极客')
R(2, 'jike', Z, 'post', 'zh-jike-02', [F('night', '22', Z, '1x1')], 'B', '21:00', '光标一开始停在“拒绝”', '审批的三条规矩，问大家怎样给智能体定规矩。', 'The three approval rules; asks how others set rules for their agents.',
  '开发者讨论', '评论', audience='极客')
R(3, 'bilibili', Z, 'video', 'zh-bilibili-03', [F('night', '22', Z, '16x9'), 'life-night-zh-4x5'], 'B', '18:00', '', '《凌晨两点》；置顶评论写审批的几条规矩。', '"2 a.m."; pinned comment lists the approval rules.',
  '开发者', '平均播放进度；收藏', audience='极客')
R(3, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-15', [card(5, Z, '3x4')], 'B', '20:00', '停电的夏夜', '人生卡片第 4 周：小时候的一个夏夜。', 'Life cards week 4: a summer night of childhood.',
  '人生卡片', '收藏；他人卡片数', audience='子女、怀旧', link='cards')
R(4, 'zhihu', Z, 'article', 'zh-zhihu-03', ['prod-board-zh-16x9'], 'B 起草 / A 审定', '21:00', '开放主板：文件、许可证，以及还没做到的事',
  '主板文件 CC BY-SA 4.0、工具 Apache-2.0；固件新增代码的许可未定（不称开源）；待实测项目。', 'Board files CC BY-SA 4.0, tools Apache-2.0; licence of new firmware code undecided (not called open source); what is still to be measured.',
  '极客的信任', '收藏；GitHub 引荐', audience='极客', link='board', make='A 先给事实清单（30 分钟），B 起草 2,000 字左右，A 审定（30 分钟）；文字由人写，发布时在正文写明利益相关。', h={'A': 1, 'B': 4})
R(5, 'shipinhao', Z, 'video', 'zh-shipinhao-02', [F('slow', '25', Z, '9x16')], 'B', '20:00', '', '外婆在灶前讲红烧肉；整理成一页需要联网并配置服务。', 'Grandma tells the braised pork; organising needs a network service.',
  '长辈与子女', '转发数；完播率', audience='长辈、子女')
R(6, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-04', ['life-recipe-zh-3x4', F('slow', '25', Z, '3x4')], 'B', '20:00', '', '外婆的红烧肉没有克数：站在灶边边做边录，问火候不问克数。',
  'Grandma\'s braised pork has no grams: record at the stove, ask about heat and timing, not weights.', '子女的收藏', '收藏率', audience='子女')
R(7, 'douyin', Z, 'video', 'zh-douyin-03', [F('slow', '25', Z, '9x16')], 'B', '19:00', '', '《慢慢讲》抖音版。', '"Take your time" on Douyin.', '长辈题材', '完播率；播放', audience='长辈、子女')
R(8, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-05', ['life-night-zh-3x4', F('night', '22', Z, '3x4')], 'B', '20:00', '', '凌晨两点，构建助手在等谁：审批页面照固件 0.6.2 抄写。',
  '2 a.m., who is the build agent waiting for: the approval page copied from firmware 0.6.2.', '开发者', '收藏率', audience='极客')
R(9, 'shipinhao', Z, 'video', 'zh-shipinhao-03', [adz('guangbo')], 'B', '20:00', '', '孙子教爷爷“按住，说话，松开”（片中卡片为生成画面，注明）。只作自然发布。',
  'A grandson teaches "hold, speak, let go" (the card is generated, marked). Organic only.', '长辈题材', '转发；完播', audience='长辈、子女')
R(9, 'kuaishou', Z, 'video', 'zh-kuaishou-01', [adz('guangbo')], 'B', '19:00', '', '同一情景的快手版。只作自然发布。', 'The same scene on Kuaishou. Organic only.', '长辈题材（可选渠道）', '播放；转发', audience='长辈、子女')
R(10, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-16', [card(2, Z, '3x4')], 'B', '20:00', '外婆的红烧肉', '人生卡片第 5 周：只有一个人会做的那道菜。', 'Life cards week 5: the dish only one person in the family can make.',
  '人生卡片', '收藏；他人卡片数', audience='子女、长辈', link='cards')
R(10, 'bilibili', Z, 'video', 'zh-bilibili-06', [], 'A 拍 / B 剪 / B 发', '18:00', '开发记录 02｜一个请求，从电脑走到卡片上',
  '真实画面：ANet Inbox 把请求送到卡片，屏幕唤醒、灯光与振动；到期即拒绝；多台设备以先到的有效回答为准。',
  'Real footage: ANet Inbox delivers a request, the screen wakes, light and vibration; expiry means denial; the first valid answer of several devices wins.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='firmware', make='A 录屏与拍摄 2 小时；B 剪辑 4 小时；智能体名称的处理同开发记录 01。', h={'A': 2, 'B': 4.5})
R(11, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-03', ['life-father-zh-16x9', 'manual-05-zh-3x4'], 'B 发 / A 审', '07:30', '',
  '给爸妈录一段声音，要问哪十二个问题：用手机就可以；先告诉对方在录。产品只出现一次。', 'Twelve questions to ask your parents: a phone will do; tell them you are recording. The product appears once.',
  '真正有用的内容；转发到家庭群', '转发数；收藏', audience='子女、长辈', link='page')
R(11, 'zhihu', Z, 'article', 'zh-zhihu-01', [], 'B 改写 / A 审', '21:00', '', '回答“怎样把父母的声音长久保存”：录什么、用什么录、格式、存在哪里、怎么找到；开头写利益相关。',
  'Answer on keeping parents\' voices for decades: what to record, with what, which format, where, how to find it again; interest disclosed first.', '长尾搜索', '赞同；收藏', audience='子女',
  make='文字由 AI 起草，发布者通读改写，并在创作声明中选择相应项。')
R(12, 'douyin', Z, 'video', 'zh-douyin-08', [adz('cundang')], 'B', '19:00', '', '1995 年弟弟喊“存档”，今天他轻声说同一句（片中卡片为生成画面，注明）。',
  '1995 the brother shouts "Save it", today he whispers it (the card is generated, marked).', '子女人群', '完播；转发', audience='子女')
R(12, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-02', ['life-father-zh-3x4', 'life-press-pair-zh-3x4'], 'B', '20:00', '',
  '给爸录段声音，别先问大问题：饭桌上就能问的小问题清单。', 'Recording Dad: do not start with the big questions; a list of small ones for the dinner table.', '回家前的收藏', '收藏率', audience='子女')
R(13, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-11', [adz('guangbo', '3x4')], 'B', '20:00', '', '教爸妈用新东西，只教一个键：几个教长辈的办法，用什么设备都适用（配图为情景短片的画面，片中卡片为生成画面）。',
  'Teaching parents something new: teach one key; methods that work with any device (picture: a frame of the scene film; the card in it is generated).', '长辈的子女', '收藏率', audience='子女')
R(13, 'weibo', Z, 'video', 'zh-weibo-02', [F('first', '22', Z, '16x9')], 'B', '12:00', '第一次', '孩子第一次说出的一整句话；《第一次》。', 'A child\'s first whole sentence; "First Times".', '父母', '转发', audience='父母')
R(14, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-03', FIRSTS(Z, '3x4'), 'B', '20:00', '', '孩子的第一次来不及掏手机：留下一句原话、一个日期、一个在场的人。',
  'A child\'s first time comes before you find the phone: keep the exact words, a date and who was there.', '父母', '收藏率', audience='父母')
R(14, 'douyin', Z, 'video', 'zh-douyin-02', [F('first', '22', Z, '9x16')], 'B', '19:00', '', '《第一次》抖音版。只作自然发布。', '"First times" on Douyin. Organic only.', '父母', '完播', audience='父母')
R(15, 'douyin', Z, 'video', 'zh-douyin-07', [adz('shengao')], 'B', '19:00', '', '门框上的身高线情景短片（片中卡片为生成画面，注明）。只作自然发布。', 'The door-frame scene (card generated, marked). Organic only.',
  '子女与父母', '完播；转发', audience='子女、父母')
R(15, 'kuaishou', Z, 'video', 'zh-kuaishou-02', [F('first', '22', Z, '9x16')], 'B', '19:00', '', '《第一次》快手版。只作自然发布。', '"First times" on Kuaishou. Organic only.', '父母（可选渠道）', '播放', audience='父母')
R(16, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-17', [card(11, Z, '3x4')], 'B', '20:00', '等绿皮车', '人生卡片第 6 周：回家的那趟车。', 'Life cards week 6: the train home.',
  '人生卡片', '收藏；他人卡片数', audience='子女', link='cards')
R(16, 'shipinhao', Z, 'video', 'zh-shipinhao-07', [adz('daole')], 'B', '20:00', '到了，说一声', '春运返乡的情景短片《到了，说一声》：站台上把卡片交到孩子手里，到了以后发一段语音（片中卡片为生成画面，注明）。片中只有成年人，可用于付费。',
  'Spring Festival travel: the scene film "Say When You Get There": the card handed over on the platform, a voice message on arrival (the card is generated, marked). Adults only, so cleared for paid use.',
  '返乡路上的家庭转发', '转发数；完播率', audience='子女、长辈')
R(17, 'shipinhao', Z, 'video', 'zh-shipinhao-04', [adz('manman')], 'B', '20:00', '', '灶前的情景短片（片中卡片为生成画面，注明）。只作自然发布。', 'The stove scene (card generated, marked). Organic only.',
  '长辈与子女', '转发；完播', audience='长辈、子女')
R(18, 'shipinhao', Z, 'video', 'zh-shipinhao-06', [F('save', '30', Z, '9x16')], 'B（定时发布）', '17:00', '今晚，记得存档', '除夕。《存档》30 秒版；一句“今晚，记得存档”。',
  'New Year\'s Eve. "Save" in 30 s; one line: "Tonight, remember to save."', '除夕的家庭转发', '转发数', audience='子女、长辈')
R(18, 'douyin', Z, 'video', 'zh-douyin-12', [F('save', '30', Z, '9x16')], 'B（定时发布）', '17:00', '今晚，记得存档', '除夕：为这一晚写的四句话，配《存档》30 秒版。',
  'New Year\'s Eve: four lines written for the evening, with the 30-second cut of "Save".', '覆盖', '播放', audience='子女')
R(18, 'weibo', Z, 'post', 'zh-weibo-07', [F('save', '30', Z, '16x9')], 'B（定时发布）', '17:00', '今晚，记得存档', '除夕微博。', 'New Year\'s Eve on Weibo.', '覆盖', '转发', audience='全部')
R(19, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-18', ['cards-all-zh-3x4'], 'B（定时发布）', '10:00', '大年初一，大家做的卡',
  '若已获至少 6 位作者书面同意：展示他们的卡并署名；否则只发团队的示例卡并说明是示例。', 'If at least six makers agreed in writing: their cards with credit; otherwise the team\'s example cards, marked as examples.',
  '让参与被看见', '收藏；新作者数', audience='全部', condition='作者同意 ≥ 6；否则换示例卡')
R(20, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-25', [card(12, Z, '3x4')], 'B（定时发布）', '10:00', '',
  '写给父母：和孩子一起，用做卡器给外公外婆做一张卡；孩子负责说，大人负责打字。', 'For parents: make a card for the grandparents together with the child; the child talks, the adult types.',
  '一家三代一起做的一件小事', '收藏；他人卡片数', audience='父母', link='cards')
R(23, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-19', [card(10, Z, '3x4')], 'B', '20:00', '妈妈的手写地址本', '人生卡片第 7 周：过年翻出来的一样旧东西。', 'Life cards week 7: an old thing found over the holiday.',
  '人生卡片', '收藏；他人卡片数', audience='子女、长辈', link='cards')
R(25, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-10', ['prod-nine-zh-3x4', 'prod-back-zh-3x4', F('colors', '12', Z, '3x4')], 'B（定时发布）', '20:00', '',
  '同一个机身，换六种图案：11 种外观为什么这样分（全部为渲染）。', 'One body, six prints: why the eleven styles are split this way (all renders).', '假期里的轻内容', '收藏；评论中的颜色偏好', audience='设计爱好者')
R(28, 'v2ex', Z, 'thread', 'zh-v2ex-02', [], 'A（本人重写）', '10:00', '', '问大家怎么看“只存不传”的开关：先写清现在的做法与界限，只提问，不承诺。',
  'Asks what people think of a store-only switch: today\'s behaviour and limits first, a question, no promise.', '开发者的真实意见', '回复质量', audience='极客', link='firmware',
  make='V2EX 规则：不发 AI 生成的内容，本人重写。')
R(29, 'bilibili', Z, 'video', 'zh-bilibili-07', [F('inside', '30', Z, '16x9')], 'A 拍 / B 剪 / B 发', '18:00', '开发记录 03｜里面：主板逐层看',
  '真实的 V3 主板与第四代设计图对照；四颗螺钉；STEP 与 STL 公开。', 'The real V3 board beside the fourth-generation design; four screws; STEP and STL public.',
  '极客的信任', '平均播放进度；GitHub 引荐', audience='极客', link='board', make='A 拍主板 1 小时；B 剪辑 4 小时。')
R(30, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-06', [], 'A 写 / B 发', '21:00', '一月记录：做到了什么，还没做到什么',
  '每月状态：样件进度、认证进度、上月的更正（如有）、下月要做的事；不写日期承诺。', 'Monthly status: sample, certification, corrections of last month (if any), next month; no date promises.',
  '信任；留存', '阅读数；取关数', audience='全部', link='board')
R(30, 'xiaohongshu', Z, 'note', 'zh-xiaohongshu-20', [card(8, Z, '3x4')], 'B', '20:00', '第一次领工资', '人生卡片第 8 周。', 'Life cards week 8: the first pay.',
  '人生卡片', '收藏；他人卡片数', audience='子女', link='cards')
R(30, 'weibo', Z, 'post', 'zh-weibo-08', [], 'B', '21:30', '一月记录', '每月状态的摘要与公众号链接。', 'Summary of the monthly status, link to the article.', '信任', '转发', audience='全部')

# ======================================================== monthly, zh
for d, n, wk, t, te in [(37, 'zh-xiaohongshu-21', 1, '第一次骑车', 'a first bicycle ride'), (44, 'zh-xiaohongshu-22', 7, '考砸了那天', 'the day an exam went wrong'),
                        (51, 'zh-xiaohongshu-23', 4, '最后一颗乳牙', 'the last milk tooth'), (58, 'zh-xiaohongshu-24', 9, '接到录取通知书', 'the letter you waited for')]:
    R(d, 'xiaohongshu', Z, 'note', n, [card(wk, Z, '3x4')], 'B', '20:00', t, f'人生卡片每周提示：{t}。', f'Life cards weekly prompt: {te}.', '人生卡片', '收藏；他人卡片数', audience='全部', link='cards')
R(31, 'douyin', Z, 'video', 'zh-douyin-10', [adz('diantou')], 'B', '19:00', '半夜两点，谁在找你', '情景短片《等我点头》：一对夫妻，半夜，智能体来请求（片中卡片为生成画面，注明）。片中只有成年人，可用于付费。',
  'Scene film "A Nod From Me": a couple, two in the morning, a request from an agent (card generated, marked). Adults only, so cleared for paid use.', '极客与他们的家人', '完播率；转发', audience='极客')
R(38, 'douyin', Z, 'video', 'zh-douyin-11', [adz('songshou')], 'B', '19:00', '早就松啦', '情景短片《早就松手了》，与第 9 周的卡片《第一次骑车》同一周（片中卡片为生成画面，注明）。只作自然发布。',
  'Scene film "Already Let Go", in the week of the card "First bicycle ride" (card generated, marked). Organic only.', '父母', '完播率', audience='父母')
R(47, 'shipinhao', Z, 'video', 'zh-shipinhao-09', [adz('songshou')], 'B', '20:00', '早就松啦', '《早就松手了》视频号版。只作自然发布。', '"Already Let Go" on Channels. Organic only.', '家庭转发', '转发率', audience='父母、长辈')
R(35, 'douyin', Z, 'repost', 'zh-douyin-01', [F('save', '30', Z, '9x16')], 'B', '19:00', '六岁那年', '《存档》30 秒版重发，只换封面（一个变量）。', '"Save" 30 s again, only the cover changed (one variable).',
  '复测封面', '5 秒留存对比', audience='子女')
R(42, 'shipinhao', Z, 'repost', 'zh-shipinhao-02', [F('slow', '25', Z, '9x16')], 'B', '20:00', '您慢慢讲', '《慢慢讲》原样重发一次。', '"Take your time" posted again, unchanged.',
  '复测开头', '完播率对比', audience='长辈、子女')
R(49, 'douyin', Z, 'repost', 'zh-douyin-04', [F('night', '22', Z, '9x16')], 'B', '19:00', '凌晨两点', '重发，只换标题。', 'Again, only the title changed.', '复测标题', '播放对比', audience='极客')
R(57, 'bilibili', Z, 'video', 'zh-bilibili-08', [], 'A / B', '18:00', '开发记录 04｜二月', '每月开发记录：做了什么、遇到什么问题。', 'Monthly dev log: what was done, what went wrong.', '留存', '平均播放进度', audience='极客', link='board')
R(58, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-07', [], 'A 写 / B 发', '21:00', '二月记录', '每月状态。', 'Monthly status.', '信任', '阅读；取关', audience='全部', link='board')
R(63, 'kuaishou', Z, 'repost', 'zh-kuaishou-02', [F('first', '22', Z, '9x16')], 'B', '19:00', '外婆，我会骑车了', '春季重发。', 'Spring repost.', '父母', '播放', audience='父母')
R(85, 'bilibili', Z, 'video', 'zh-bilibili-09', [], 'A / B', '18:00', '开发记录 05｜三月', '每月开发记录。', 'Monthly dev log.', '留存', '平均播放进度', audience='极客', link='board')
R(86, 'gongzhonghao', Z, 'article', 'zh-gongzhonghao-08', [], 'A 写 / B 发', '21:00', '三月记录', '每月状态。', 'Monthly status.', '信任', '阅读；取关', audience='全部', link='board')

# ======================================================== seed, en
R(-21, 'github', E_, 'post', 'en-github-01', ['prod-board-en-16x9'], 'C drafts / A approves / C posts', '09:00', 'Discussions are open',
  'README 刷新、社交预览图、开启 Discussions：一条欢迎帖。', 'Refreshed README, social preview, Discussions opened with a welcome post: what to ask, what we answer.',
  'A place where developers can ask', 'Stars; watchers; first outside questions', audience='geeks', link='board', condition=AUDIT_EN, h={'C': 2, 'A': 0.5})
R(-20, 'x', E_, 'thread', 'en-x-03', ['prod-board-en-16x9'], 'A writes / C posts', '09:00', 'How the board was drawn',
  '主板是怎么画的：八条线程，主板 85.60 × 53.98 mm，四层，一条线宽一个网络类；配图用真实设计文件生成的主板图。', 'Eight posts: the board, 85.60 x 53.98 mm, four layers, one width per net class; pictures generated from the real design files.',
  'Credibility with makers', 'Engagement rate; GitHub clicks', audience='geeks', link='board', render=True, condition=AUDIT_EN,
  make='Board pictures from site/static of the ANetCardPCB repository, except spec-photo.jpg; A checks every picture for printed words before use; each is labelled as a render of the design files.')
R(-19, 'linkedin', E_, 'post', 'en-linkedin-02', ['world-palm-en-1x1'], 'C drafts / A edits and posts', '16:00', 'There is no photograph yet',
  '还没有一张实物照片：负责人说明每张图都是渲染或生成，我们会一直这样标注。', 'Owner: there is no photograph of the card yet; every picture is a rendering or generated, and we will keep saying so.',
  'Trust through candour (optional channel)', 'Reactions; comments', audience='press, partners', h={'C': 1, 'A': 0.5})
R(-18, 'x', E_, 'post', 'en-x-11', [card(6, E_, '4x5')], 'C', '09:00', 'Save 2026?', '人生卡片第 1 周英文版。', 'Life cards week 1: save one card for 2026; an ordinary Tuesday is enough.',
  'Start the life cards abroad', 'Replies with own cards; reposts', audience='nostalgic adults', link='cards')
R(-18, 'instagram', E_, 'post', 'en-instagram-08', [card(6, E_, '3x4'), 'cards-all-en-3x4'], 'C', '09:00', 'Save 2026?', '人生卡片第 1 周轮播。', 'Life cards week 1 carousel: the twelve example cards and the prompt.',
  'Start the life cards abroad', 'Saves; shares; tagged posts by others', audience='nostalgic adults', link='cards')
R(-17, 'x', E_, 'video', 'en-x-20', [F('cards', '45', E_, '16x9')], 'C (scheduled)', '09:00', 'Life Cards', '元旦：短片《人生卡片》英文版，六个人各念一张卡。', "New Year's Day: the film Life Cards, six people read one card each.",
  'Life cards', 'Views; replies with own cards', audience='nostalgic adults', link='cards')
R(-17, 'instagram', E_, 'reel', 'en-instagram-20', [F('cards', '45', E_, '9x16')], 'C (scheduled)', '12:00', 'What would yours say?', '《人生卡片》英文竖版。', 'Life Cards as a Reel.', 'Life cards', 'Shares; saves', audience='nostalgic adults', link='cards')
R(-16, 'youtube', E_, 'video', 'en-youtube-10', [F('cards', '45', E_, '16x9')], 'C', '10:00', '', '《人生卡片》长视频位；“AI use”选是。', 'Life Cards as a regular upload; "AI use": Yes.', 'Life cards; search', 'Views; comments', audience='nostalgic adults', link='cards')
R(-15, 'tiktok', E_, 'video', 'en-tiktok-04', [F('cards', '45', E_, '9x16')], 'C', '09:00', 'Which day would you put on a card?', '《人生卡片》英文竖版。', 'Life Cards, vertical.', 'Life cards', 'Completion; comments', audience='nostalgic adults')
R(-14, 'hackaday', E_, 'project', None, [], 'A (C checks the photos)', '09:00', 'Hackaday.io project page',
  '项目页：真实的 V3 照片、项目日志 1、第四代只用标注为 CAD 渲染的图；不放生成画面；负责人亲写。',
  'Project page: real V3 photos, project log 1, the fourth generation only as labelled CAD renders; no generated pictures; written by the owner.',
  'Credibility with hardware people', 'Followers; skulls; comments', audience='geeks', link='board', render=True,
  make='A writes (3 h); C selects the photos and checks the labels (1 h). Hackaday.io deletes AI-generated content.', h={'A': 3, 'C': 1})
R(-14, 'youtube', E_, 'video', 'en-youtube-05', [], 'A / C', '10:00', 'Dev log 01: approving an AI agent on a card',
  '开发记录 01 的英文字幕版（真实画面，无合成配音；“AI use”选否）。', 'Dev log 01 with English subtitles (real footage, no synthetic voice; "AI use": No).',
  'Proof of the core function', 'Average view duration; subscribers', audience='geeks', link='firmware')
R(-13, 'x', E_, 'video', 'en-x-12', [], 'A / C', '09:00', 'It asks. You decide.', '25 秒真实片段：请求到达，方向键离开“拒绝”，A 确认，“已提交”。',
  '25 s of real footage: a request arrives, the D-pad leaves "Deny", A confirms, "Submitted".', 'The hero mechanic, shown for real', 'Video views; engagement rate',
  audience='geeks', link='firmware', make='C cuts from A\'s footage of dev log 01.')
R(-12, 'reddit', E_, 'thread', 'en-reddit-02', [], 'A', '10:00', '', 'r/PrintedCircuitBoard 设计评审请求，按版规格式；负责人用自己的话。',
  'Review request on r/PrintedCircuitBoard in the community\'s format; the owner in their own words.', 'Real feedback from board designers', 'Findings in comments', audience='geeks', link='board', render=True)
R(-12, 'instagram', E_, 'post', 'en-instagram-09', [card(8, E_, '4x5')], 'C', '12:00', 'Snow day', '人生卡片第 2 周。', 'Life cards week 2: snow day.', 'Life cards', 'Saves', audience='nostalgic adults', link='cards')
R(-11, 'x', E_, 'thread', 'en-x-09', [F('keys', '21', E_, '16x9')], 'C', '09:00', 'A real button', '按键短片，商标说明作为回复紧随其后。', 'Key film; the trademark line follows as a reply.',
  'Nostalgic and maker overlap', 'Views; engagement rate', audience='nostalgic adults', gba=True)
R(-11, 'instagram', E_, 'post', 'en-instagram-05', WORLD, 'C', '09:00', 'Small things count', '八张海外生活照片轮播，手掌那张放最后。', 'Carousel of eight international scenes, the palm last.',
  'The voice-diary audience', 'Saves; shares', audience='adults')
R(-8, 'tiktok', E_, 'video', 'en-tiktok-02', [F('keys', '21', E_, '9x16')], 'C', '09:00', 'Some things deserve a real button', '按键短片；“Your brand”声明。',
  'Key film; "Your brand" disclosure; the trademark line stays in the caption.', 'Reach', 'Views; completion', audience='nostalgic adults', gba=True)
R(-8, 'youtube', E_, 'video', 'en-youtube-04', [F('inside', '30', E_, '16x9')], 'C', '10:00', '', '《里面》；“AI use”选否，保留渲染说明。', '"All the Way In"; "AI use": No; render notice kept.',
  'Open hardware signal', 'Views; GitHub clicks', audience='geeks', link='board')
R(-7, 'hackaday', E_, 'log', None, [], 'A', '09:00', 'Log 2: the key contact geometry', '项目日志 2：按键触点。', 'Project log 2: contact geometry of the keys, after OpenTendo-AGB.',
  'Credibility', 'Followers', audience='geeks', gba=True, render=True, h={'A': 2})
R(-6, 'x', E_, 'video', 'en-x-08', [F('inside', '30', E_, '16x9')], 'C', '09:00', 'Care, all the way in', '展开图短片；仓库链接放在回复里。', 'Exploded-view film; repository link in a reply.',
  'Open hardware signal', 'GitHub clicks; stars', audience='geeks', link='board')
R(-5, 'reddit', E_, 'thread', 'en-reddit-01', [], 'A', '10:00', '', 'r/esp32 展示帖：负责人个人账号，先问版主。', 'Showcase on r/esp32 from the owner\'s account, moderators asked first.',
  'Developer interest', 'Comments; GitHub referrals', audience='geeks', link='board', render=True, condition='moderator permission received')
R(-5, 'instagram', E_, 'post', 'en-instagram-10', [card(11, E_, '4x5')], 'C', '12:00', 'Our first computer', '人生卡片第 3 周。', 'Life cards week 3: our first computer.', 'Life cards', 'Saves', audience='nostalgic adults', link='cards')
R(-4, 'instagram', E_, 'post', 'en-instagram-04', ['life-door-en-4x5', 'life-press-pair-en-4x5', 'life-press-en-4x5'], 'C', '09:00', 'The same door frame',
  '三张轮播：门框、两次按下、A 键。', 'Carousel of three: the door frame pair, the two presses, the A key.', 'Emotion before the premiere', 'Saves; shares', audience='adults')
R(-3, 'shorts', E_, 'video', 'en-shorts-02', [F('pixel', '21', E_, '9x16')], 'C', '16:00', '', '像素短片《按 A 继续》。', 'The pixel film "Press A to Continue".', 'Reach', 'Views', audience='geeks')
R(-3, 'x', E_, 'post', 'en-x-13', [F('save', '6', E_, '16x9')], 'C', '09:00', 'Monday', '首映预告：一首用了三十八年才唱完的歌。', 'Teaser: Monday, a film about a song that took thirty-eight years to finish.',
  'Premiere reminder', 'Engagement rate', audience='all')

# ======================================================== launch day D, en
R(0, 'x', E_, 'video', 'en-x-01', [F('save', '60', E_, '16x9')], 'C', '09:00', 'Save', '主片；链接放在自己的回复里。', 'The film; the link in a reply to our own post.',
  'Premiere', 'Views; engagement rate', audience='all', link='page')
R(0, 'youtube', E_, 'video', 'en-youtube-01', [F('save', '60', E_, '16x9')], 'C', '10:00', '', '主片首映；“AI use”选是；章节；英文字幕。', 'Premiere; "AI use": Yes; chapters; English SRT.',
  'Premiere', 'Views; average view duration', audience='all', link='landing', fcc=True)
R(0, 'instagram', E_, 'post', 'en-instagram-03', ['key-song-en-4x5'], 'C', '12:00', 'The half-sung song', '主视觉单图；打开 AI 标签。', 'The key visual; AI label on.',
  'Premiere', 'Reach; saves', audience='all')

# ======================================================== echo, en
R(1, 'hackernews', E_, 'thread', 'en-hackernews-01', [], 'A', '08:00', 'Show HN', '文案库只给要点；负责人亲自写、亲自回复；链接主板仓库，不链等候名单。',
  'The library gives points only; the owner writes and answers every comment personally; links the board repository, never the waiting list. The FCC notice stands at the top of the linked README and as the last line of the post.', 'Developer reach',
  'Points; comments; GitHub stars that day', audience='geeks', link='board', tz='America/Los_Angeles', render=True,
  make='A only. 08:00 Pacific is 00:00 in Beijing: A answers until 04:00 and is off duty until 12:00 (rota in section 5.2). The time is an assumption to test.', h={'A': 6})
R(1, 'x', E_, 'thread', 'en-x-02', [F('save', '60', E_, '16x9'), 'life-press-pair-en-16x9'], 'C', '12:00', 'How the film was made', '九条线程：故事与哪些部分是真的。第 6、8 条不可删。',
  'Nine posts: the story, and an honest note on which parts are real. Posts 6 and 8 stay.', 'Trust', 'Engagement rate', audience='all', link='page')
R(2, 'hackaday', E_, 'email', 'en-hackaday-01', [], 'A', '09:00', 'Tip to Hackaday', '文案库给要点；负责人写给 tips@hackaday.com，链接项目页。', 'The library gives points; the owner writes to tips@hackaday.com, linking the project page.',
  'Editorial pickup', 'Article yes/no', audience='press')
R(2, 'x', E_, 'video', 'en-x-05', [F('night', '22', E_, '16x9')], 'C', '09:00', '2 a.m.', '《凌晨两点》，字幕与链接回复。', '"2 a.m." with SRT; link in a reply.', 'Developer reach',
  'Views; engagement rate', audience='geeks', link='landing', fcc=True)
R(2, 'instagram', E_, 'post', 'en-instagram-11', [card(2, E_, '4x5')], 'C', '12:00', "Dad's tape for the drive", '人生卡片第 4 周。', "Life cards week 4: Dad's tape for the drive.",
  'Life cards', 'Saves; tagged posts', audience='nostalgic adults', link='cards')
R(3, 'instagram', E_, 'reel', 'en-instagram-02', [F('night', '22', E_, '9x16')], 'C', '09:00', '2 a.m.', 'Reels 版。', 'As a Reel.', 'Developer reach', 'Reach', audience='geeks')
R(4, 'shorts', E_, 'video', 'en-shorts-01', [F('save', '30', E_, '9x16')], 'C', '16:00', '', '30 秒竖版；“AI use”选是。', 'The 30-second vertical cut; "AI use": Yes.', 'Reach', 'Views', audience='all', link='page')
R(6, 'youtube', E_, 'video', 'en-youtube-02', [F('night', '22', E_, '16x9')], 'C', '10:00', '', '《凌晨两点》长视频位。', '"2 a.m." as a regular upload.', 'Search', 'Views', audience='geeks', link='landing', fcc=True)
R(6, 'tiktok', E_, 'video', 'en-tiktok-03', [ade('saveit')], 'C', '09:00', 'Did you save it?', '情景短片（片中卡片为生成画面，注明）。开头 1995 年两个孩子握着手柄，所以只作自然发布，永不付费。',
  'Scene film (the card is generated, marked). It opens in 1995 on two children holding game pads, so organic only, never paid.', 'Reach', 'Views; completion', audience='adults')
R(8, 'x', E_, 'thread', 'en-x-04', [F('night', '22', E_, '16x9'), 'life-press-en-16x9'], 'C', '09:00', 'Some things deserve a real button', '九条线程：为什么要键，键用来做什么；第 8 条商标说明紧跟第 7 条。',
  'Nine posts: why keys, what they are for; post 8, the trademark line, directly after post 7.', 'Agent developers', 'Engagement rate', audience='geeks', link='landing', gba=True, fcc=True)
R(9, 'linkedin', E_, 'post', 'en-linkedin-01', ['life-night-en-1x1'], 'C drafts / A edits and posts', '16:00', 'Where should an agent ask?', '智能体该在哪里问人：负责人的帖子，链接放第一条评论。',
  'Owner: where an agent\'s question should land; link in the first comment.', 'Engineering leads (optional channel)', 'Reactions; comments', audience='geeks', link='landing', h={'C': 1, 'A': 0.5})
R(8, 'reddit', E_, 'thread', None, [], 'A', '10:00', 'r/ClaudeAI: approving agent requests on a card', '负责人发在指定帖或经版主同意；第一人称。', 'In the designated thread or with moderator permission; first person.',
  'Agent developers', 'Comments; GitHub referrals', audience='geeks', link='firmware', condition='moderator permission or designated thread')
R(9, 'press', E_, 'press', 'en-press-01', ['prod-size-en-16x9', 'prod-board-en-16x9', 'prod-spec-en-16x9', 'key-song-en-16x9', 'life-night-en-16x9', F('save', '60', E_, '16x9')], 'C drafts / A sends', '09:00', 'Press kit and five notes',
  '新闻资料页上线；负责人给五位编辑写个人短信，附资料；不发给 Hackaday。', 'Press kit page live; the owner writes five personal notes to editors with the kit; never to Hackaday.',
  'Editorial coverage', 'Replies; articles', audience='press', link='landing', gba=True, h={'C': 3, 'A': 1})
R(9, 'x', E_, 'video', 'en-x-07', [F('slow', '25', E_, '16x9')], 'C', '09:00', 'Take your time', '《慢慢讲》；第二句是诚实的界限，保留。', '"Take your time"; the second sentence is the honest limit and stays.',
  'Adult children', 'Views', audience='adults', link='landing', fcc=True)
R(9, 'instagram', E_, 'post', 'en-instagram-12', [card(3, E_, '4x5')], 'C', '12:00', "Nan's handwriting", '人生卡片第 5 周。', "Life cards week 5: Nan's handwriting.", 'Life cards', 'Saves', audience='nostalgic adults', link='cards')
R(10, 'instagram', E_, 'post', 'en-instagram-07', ['life-recipe-en-4x5', 'life-father-en-4x5'], 'C', '09:00', 'Grandma\'s braised pork', '两张轮播；第三段的界限保留。', 'Carousel of two; the honest limit in the third paragraph stays.',
  'Adult children', 'Saves', audience='adults')
R(10, 'reddit', E_, 'thread', 'en-reddit-03', [], 'A', '10:00', '', '只在版规允许时：先给价值，不链产品，不提产品名，除非有人问。', 'Only where the sidebar allows: value first, no product link, no product name unless asked.',
  'Goodwill in a non-tech community', 'Comments', audience='adults', condition='rules checked', device=False, h={'A': 1.5})
R(13, 'tiktok', E_, 'video', 'en-tiktok-01', [ade('nanpie')], 'C', '09:00', "Nan's pie", '情景短片，只作自然发布。', 'Scene film, organic only.', 'Reach', 'Views', audience='adults')
R(13, 'instagram', E_, 'post', 'en-instagram-22', [card(9, E_, '4x5')], 'C', '10:00', 'With your child: a card for a grandparent',
  '写给父母：周日半小时，和孩子一起给外公外婆做一张卡。', 'For parents: half an hour on a Sunday, a card for a grandparent made together.',
  'Something small for three generations', 'Saves; cards made by others', audience='parents', link='cards', device=False)
R(13, 'youtube', E_, 'video', 'en-youtube-06', [], 'A / C', '10:00', 'Dev log 02: a request, from computer to card', '开发记录 02 英文字幕版。', 'Dev log 02 with English subtitles.',
  'Proof', 'Average view duration', audience='geeks', link='firmware')
R(15, 'x', E_, 'thread', 'en-x-14', [], 'A / C', '09:00', 'What it does not do (yet)', '诚实清单：没有离线语音，没有续航数字，没有 NFC 碰一碰，没有托管语音服务，英文语音开发中。',
  'Honest list: no offline speech, no battery figures, no NFC tap, no hosted speech service, English speech in development.', 'Trust through limits', 'Engagement rate; replies', audience='geeks', link='landing', fcc=True)
R(15, 'reddit', E_, 'thread', None, [], 'A', '10:00', 'r/cyberdeck: a card-sized terminal', '负责人；先读版规；第一人称；真实照片在前。', 'Owner; read the sidebar first; first person; real photos first.',
  'Maker community', 'Comments', audience='geeks', link='board', condition='rules checked')
R(16, 'x', E_, 'video', 'en-x-06', [F('first', '22', E_, '16x9')], 'C', '09:00', 'First times', '《第一次》；两句台词注明出自影片。只作自然发布。', '"First Times"; the two quoted lines are the film\'s characters. Organic only.',
  'Parents abroad', 'Views', audience='adults', link='landing', fcc=True)
R(16, 'instagram', E_, 'post', 'en-instagram-13', [card(4, E_, '4x5')], 'C', '12:00', 'The power cut', '人生卡片第 6 周。', 'Life cards week 6: the power cut.', 'Life cards', 'Saves', audience='nostalgic adults', link='cards')
R(17, 'instagram', E_, 'post', 'en-instagram-06', FIRSTS(E_, '4x5'), 'C', '09:00', 'First times', '五张轮播：四个第一次与窗台。只作自然发布。', 'Carousel of five: four firsts and the window sill. Organic only.',
  'Parents abroad', 'Saves', audience='adults')
R(18, 'x', E_, 'post', 'en-x-15', ['cards-all-en-1x1'], 'C', '09:00', 'Lunar New Year', '团队休假到 2 月 14 日，回复会慢；附卡片。', 'The team is with family until 14 February; replies will be slower. The cards.',
  'Honesty about capacity', 'Replies', audience='all')
R(20, 'youtube', E_, 'video', 'en-youtube-03', [F('slow', '25', E_, '16x9')], 'C', '10:00', '', '《慢慢讲》英文字幕版。', '"Take your time", Chinese voice with English subtitles.', 'Reach', 'Views', audience='adults', link='landing', fcc=True)
R(23, 'instagram', E_, 'post', 'en-instagram-14', [card(12, E_, '4x5')], 'C', '12:00', 'The day I left', '人生卡片第 7 周。', 'Life cards week 7: the day I left.', 'Life cards', 'Saves', audience='nostalgic adults', link='cards')
R(24, 'instagram', E_, 'reel', 'en-instagram-01', [F('first', '22', E_, '9x16')], 'C', '09:00', 'First times', 'Reels 版；只作自然发布。', 'As a Reel; organic only.', 'Reach', 'Reach', audience='adults')
R(24, 'tiktok', E_, 'video', 'en-tiktok-06', [ade('permission')], 'C', '09:00', 'Who is it?', '情景短片《许可》：半夜，智能体来请求（片中卡片为生成画面，注明）。片中只有成年人。', 'Scene film "Permission": two in the morning, a request from an agent (card generated, marked). Adults only.',
  'Developers and the people who live with them', 'Completion; shares', audience='geeks')
R(27, 'youtube', E_, 'video', 'en-youtube-11', [ade('getthere', '16x9')], 'C', '10:00', '', '《到了，吱一声》横版。片中只有成年人。', '"When You Get There", landscape. Adults only.', 'Reach', 'Views', audience='adults', link='landing', fcc=True)
R(28, 'hackaday', E_, 'log', None, [], 'A', '09:00', 'Log 3: where we are', '项目日志 3：状态。', 'Project log 3: status.', 'Credibility', 'Followers', audience='geeks', h={'A': 2})
R(30, 'email', E_, 'email', 'en-email-02', [], 'A writes / C sends', '09:00', '', '第一封每月信（纯文本，无追踪）：负责人填写本月事实；只发已确认的地址。',
  'First monthly letter (plain text, no tracking): the owner fills in this month\'s facts; confirmed addresses only.', 'Keep the list warm', 'Unsubscribes; replies', audience='waiting list',
  link='landing', fcc=True, condition='waiting list open')
R(30, 'x', E_, 'thread', 'en-x-16', [], 'A / C', '09:00', 'January status', '每月状态线程。', 'Monthly status thread.', 'Trust', 'Engagement rate', audience='all', link='board')
R(30, 'github', E_, 'post', 'en-github-02', [], 'A', '09:00', 'Status: January', 'Discussions 每月状态。', 'Monthly status in Discussions.', 'Developers', 'Discussion replies', audience='geeks', link='board')
R(30, 'instagram', E_, 'post', 'en-instagram-15', [card(5, E_, '4x5')], 'C', '12:00', 'First pay packet', '人生卡片第 8 周。', 'Life cards week 8: first pay packet.', 'Life cards', 'Saves', audience='nostalgic adults', link='cards')

# ======================================================== monthly, en
for d, n, wk, te in [(37, 'en-instagram-16', 1, 'The dog came too'), (44, 'en-instagram-17', 9, "Grandad's allotment"), (51, 'en-instagram-18', 7, "The parents' race"),
                     (58, 'en-instagram-19', 10, 'Chips on the sea wall')]:
    R(d, 'instagram', E_, 'post', n, [card(wk, E_, '4x5')], 'C', '12:00', te, '人生卡片每周提示。', f'Life cards weekly prompt: {te.lower()}.', 'Life cards', 'Saves; tagged posts', audience='nostalgic adults', link='cards')
R(34, 'youtube', E_, 'video', 'en-youtube-07', [F('inside', '30', E_, '16x9')], 'A / C', '10:00', 'Dev log 03: all the way in', '开发记录 03 英文字幕版。', 'Dev log 03 with English subtitles.', 'Proof', 'Average view duration', audience='geeks', link='board')
R(31, 'tiktok', E_, 'video', 'en-tiktok-05', [ade('letgo')], 'C', '09:00', 'I let go ages ago', '情景短片《早就松开啦》：父亲教女儿骑车，她先告诉外公。只作自然发布。', 'Scene film "I Let Go Ages Ago": a father, a first bike ride, and Grandad hears it first. Organic only.', 'Parents abroad', 'Completion', audience='adults')
R(36, 'instagram', E_, 'reel', 'en-instagram-21', [ade('letgo')], 'C', '09:00', 'I let go ages ago', 'Reels 版；只作自然发布。', 'As a Reel; organic only.', 'Parents abroad', 'Reach', audience='adults')
R(38, 'shorts', E_, 'video', 'en-shorts-03', [ade('permission')], 'C', '16:00', '', '《许可》竖版。', '"Permission", vertical.', 'Developer reach', 'Views', audience='geeks')
R(48, 'youtube', E_, 'video', 'en-youtube-12', [F('ad-nanpie', '19', E_, '16x9')], 'C', '10:00', '', '《外婆的派》19 秒横版，保留晚上那一场。只作自然发布。', '"Nan\'s Pie", the 19-second landscape cut with the evening scene. Organic only.', 'Family recipes', 'Views', audience='adults')
R(51, 'x', E_, 'video', 'en-x-21', [F('ad-nanpie', '19', E_, '16x9')], 'C', '09:00', "Nan's pie", '《外婆的派》横版。只作自然发布。', '"Nan\'s Pie", landscape. Organic only.', 'Reach', 'Views', audience='adults')
R(41, 'tiktok', E_, 'repost', 'en-tiktok-03', [ade('saveit')], 'C', '09:00', 'Did you save it?', '重发，只换封面。', 'Again, only the cover changed.', 'Retest the cover', 'Completion vs. first post', audience='adults')
R(44, 'x', E_, 'post', 'en-x-17', ['cards-all-en-1x1'], 'C', '09:00', 'Cards you made', '经作者同意展示他们的卡，署名。', 'Cards made by others, shown with their consent and credit.', 'Participation seen', 'Replies; new makers', audience='all',
  condition='at least six makers agreed')
R(56, 'hackaday', E_, 'log', None, [], 'A', '09:00', 'Log 4', '项目日志 4。', 'Project log 4.', 'Credibility', 'Followers', audience='geeks')
R(58, 'email', E_, 'email', 'en-email-04', [], 'A writes / C sends', '09:00', 'Where we are, February', '每月信。', 'Monthly letter.', 'Keep the list warm', 'Unsubscribes; replies', audience='waiting list',
  link='landing', fcc=True, condition='waiting list open')
R(58, 'x', E_, 'thread', 'en-x-18', [], 'A / C', '09:00', 'February status', '每月状态线程。', 'Monthly status thread.', 'Trust', 'Engagement rate', audience='all', link='board')
R(62, 'youtube', E_, 'video', 'en-youtube-08', [], 'A / C', '10:00', 'Dev log 04: February', '每月开发记录英文字幕版。', 'Monthly dev log, English subtitles.', 'Retention', 'Average view duration', audience='geeks', link='board')
R(84, 'hackaday', E_, 'log', None, [], 'A', '09:00', 'Log 5', '项目日志 5。', 'Project log 5.', 'Credibility', 'Followers', audience='geeks')
R(86, 'email', E_, 'email', 'en-email-05', [], 'A writes / C sends', '09:00', 'Where we are, March', '每月信。', 'Monthly letter.', 'Keep the list warm', 'Unsubscribes; replies', audience='waiting list',
  link='landing', fcc=True, condition='waiting list open')
R(86, 'x', E_, 'thread', 'en-x-19', [], 'A / C', '09:00', 'March status', '每月状态线程。', 'Monthly status thread.', 'Trust', 'Engagement rate', audience='all', link='board')
R(90, 'youtube', E_, 'video', 'en-youtube-09', [], 'A / C', '10:00', 'Dev log 05: March', '每月开发记录。', 'Monthly dev log.', 'Retention', 'Average view duration', audience='geeks', link='board')

# ======================================================== paid (small frame; each runs only if the owner chose "small" or "medium" and its condition holds)
R(2, 'xiaohongshu', Z, 'boost', 'zh-xiaohongshu-12', ['key-song-zh-3x4', 'life-press-pair-zh-3x4'], 'B', '20:00', '薯条加热 B1：首映图文笔记',
  '只加热图文那一条，不加热 60 秒影片（1995 年的场景里有游戏手柄）。48 小时互动率 ≥ 3% 时才加热；上限 600 元。加热前用测试笔记确认平台是否自动标“广告”，否则正文加“广告”二字。', 'Boost only the note with pictures, not the 60-second film (its 1995 scene shows game pads), and only if its 48-hour interaction rate is at least 3 %; cap CNY 600. Before boosting, a test note shows whether the platform marks it as an ad; if not, the text carries "广告".',
  '把已证明的内容推给更多人', '每千次曝光收藏数；每 100 元新增关注', audience='子女、父母', paid=True, tier='small', test='B1', condition='48 小时互动率 ≥ 3%')
R(7, 'shipinhao', Z, 'boost', 'zh-shipinhao-02', [F('slow', '25', Z, '9x16')], 'B', '20:00', '视频号加热 B2：您慢慢讲', '微信豆加热 D+5 的《慢慢讲》，上限 1,000 元；广告标识的确认同 B1。',
  'Boost "Take your time" (posted D+5) with WeChat beans, cap CNY 1,000; ad marking checked as for B1.', '长辈子女人群', '每 100 元转发数；完播率', audience='长辈、子女', paid=True, tier='small', test='B2')
R(8, 'douyin', Z, 'ad', 'zh-ads-01', [F('save', '30', Z, '9x16')], 'B', '19:00', 'T1 A 组：标题 A“爸爸的声音，存一段下来”',
  'T1：同一支《存档》30 秒，只换标题与文案（A 组）；同一定向、预算、时段。', 'T1: the same "Save" 30 s film, only headline and text differ (arm A); same targeting, budget and window.',
  '哪一句标题留住人', '完播率（每组至少 961 次播放，见第 10 节）', audience='子女', paid=True, tier='small', test='T1', variant='A')
R(8, 'douyin', Z, 'ad', 'zh-ads-01', [F('save', '30', Z, '9x16')], 'B', '19:00', 'T1 B 组：标题 B“他存下了你。现在换你。”', 'T1 的 B 组。', 'T1 arm B.',
  '哪一句标题留住人', '完播率（每组至少 961 次播放）', audience='子女', paid=True, tier='small', test='T1', variant='B')
R(8, 'instagram', E_, 'ad', 'en-ads-01', [ade('getthere')], 'C', '12:00', 'T3 arm A: variant D text with "When You Get There"', 'Meta A/B 测试 T3，A 组：家人故事。用 en-ads-01 D 组的文字配《到了，吱一声》（片中只有成年人）；AI、合成表演者与 FCC 说明齐全。',
  'Meta A/B test T3, arm A: the family story. The text of en-ads-01 variant D with "When You Get There", a film in which only adults appear; AI, synthetic-performer and FCC notices.', 'Which story brings people to the page', 'Outbound CTR (11,496 impressions per arm)',
  audience='adults', paid=True, tier='small', test='T3', variant='D', link='landing', fcc=True, condition='waiting list open and UTM capture live')
R(8, 'instagram', E_, 'ad', 'en-ads-02', [ade('permission')], 'C', '12:00', 'T3 arm B: variant E with "Permission"', 'Meta A/B 测试 T3，B 组：智能体审批。用 en-ads-02 E 组的文字配《许可》（片中只有成年人），两组都是情景短片。',
  'Meta A/B test T3, arm B: agent approval. The text of en-ads-02 variant E with "Permission" (adults only), so that both arms are scene films.', 'Which story brings people to the page', 'Outbound CTR (11,496 impressions per arm)', audience='geeks', paid=True, tier='small', test='T3',
  variant='E', link='landing', fcc=True, condition='waiting list open and UTM capture live')
# ---------------------------------------------------------------- gated sequences (anchor: E waiting list open, S first working sample, K Kickstarter launch, C certification)
G = []

GC = {'privacy notice final, form endpoint live, double opt-in tested, FCC notice beside the form': '隐私声明定稿（律师确认）、表单端点上线、双重确认已实测、FCC 说明在表单旁',
      'as above': '同上',
      'first R30 + E4 unit works with firmware': '第一台 R30 + E4 能运行固件', 'S passed': 'S 验收通过', 'at least 6 working units': '至少 6 台可用样机',
      'S passed; campaign page, reward and refund terms approved by A and counsel': 'S 通过；众筹页、档位与退款条款经 A 与律师确认',
      'Kickstarter approval': 'Kickstarter 审核通过',
      'go/no-go passed (section 11.4)': 'go/no-go 公式通过（第 11.4 节）', 'go/no-go passed': 'go/no-go 通过', 'PH featuring guidelines met': '符合 Product Hunt 推荐规则',
      'campaign live': '众筹进行中', 'SRRC and other required certificates in hand': '已取得型号核准及其他必需证书', 'FCC grant / EU DoC': '已取得 FCC 授权或欧盟符合性声明'}


def gate(anchor, day, ch, lang, kind, who, title, bz, be, cond, **kw):
    G.append(dict(anchor=anchor, day=day, channel=ch, lang=lang, kind=kind, who=who, title=title, brief={'zh': bz, 'en': be}, condition={'zh': GC[cond], 'en': cond}, **kw))


E_COND = 'privacy notice final, form endpoint live, double opt-in tested, FCC notice beside the form'
gate('E', 0, 'x', E_, 'post', 'C', 'The waiting list is open', '等候名单开放的那条帖子：只有这一条在正文里放链接。', 'The one post with the link in the text.', E_COND, link='landing', device=True, copy='en-x-10')
gate('E', 0, 'email', E_, 'email', 'C', 'Welcome after confirmation', '确认地址后自动发出，须与网站邮件文案一致。', 'Sent automatically after confirmation; must match the site\'s mail text.', 'as above', device=True, copy='en-email-01')
gate('E', 0, 'github', E_, 'post', 'A', 'README links the list', 'README 加等候名单链接。', 'README links the waiting list.', 'as above', link='landing', device=True, copy=None)
gate('E', 0, 'instagram', E_, 'post', 'C', 'Link in bio', '主页链接改为落地页，简介用一句话介绍。', 'Bio link points to the landing page; bio text from the one-liners.', 'as above', link='landing', device=True, copy='en-oneliner-01')
gate('S', 0, 'internal', Z, 'check', 'A', '样机验收', '按事实表逐项核对：尺寸、按键、屏幕页面、灯、录音、审批；拍摄 40 张真实照片与 3 段视频。', 'Check against the fact sheet: size, keys, screen pages, lights, recording, approval; shoot 40 real photos and 3 clips.', 'first R30 + E4 unit works with firmware', copy=None)
gate('S', 2, 'bilibili', Z, 'video', 'A / B', '开发记录｜第一台第四代样机', '真实画面；可以用“上手”；包装样件之前不说“开箱”。', 'Real footage; "hands-on" allowed; no "unboxing" before a packaging sample.', 'S passed', copy=None)
gate('S', 2, 'youtube', E_, 'video', 'A / C', 'Dev log: the first fourth-generation unit', '英文字幕版。', 'English subtitles.', 'S passed', device=True, copy=None)
gate('S', 3, 'xiaohongshu', Z, 'note', 'B', '第一台样机，真实照片', '第一次可以写“实拍”。', 'First time "real photos" may be written.', 'S passed', copy=None)
gate('S', 3, 'x', E_, 'thread', 'A / C', 'Real photos of the first unit', '真实照片线程。', 'Thread of real photos.', 'S passed', device=True, copy=None)
gate('S', 3, 'hackaday', E_, 'log', 'A', 'Log: first unit', '项目日志：第一台。', 'Project log: first unit.', 'S passed', device=True, copy=None)
gate('S', 5, 'gongzhonghao', Z, 'article', 'A', '样机到了：和设计一致的，要改的', '逐项写清与设计的差异。', 'Each difference from the design, stated.', 'S passed', copy=None)
gate('S', 7, 'creator', Z, 'outreach', 'B', '样机出借与创作者合作（中文）', '出借 6–10 台，附事实表；付费底稿 zh-creator-01 至 03 须先按“已用过样机”改写，经蒲公英、花火、星图报备并标“广告”。', 'Lend 6-10 units with the fact sheet; the paid scripts zh-creator-01 to 03 must first be rewritten for creators who have used the unit, filed through the platforms and labelled as advertising.', 'at least 6 working units', copy='zh-creator-01')
gate('S', 7, 'creator', E_, 'outreach', 'C', 'Prototype loans begin', '海外出借，附事实表，不给脚本。', 'Loans abroad with the fact sheet, never a script.', 'at least 6 working units', device=True, copy=None)
gate('S', 10, 'crowdfunding', E_, 'submit', 'A / C', 'Submit the project for review', '提交审核：真实照片与视频，AI 声明，不用照片级渲染；故事稿见文案库。', 'Submit for review: real photos and video, AI disclosure, no photorealistic renderings; story draft in the library.', 'S passed; campaign page, reward and refund terms approved by A and counsel', device=True, copy='en-crowdfunding-01')
gate('S', 21, 'crowdfunding', E_, 'prelaunch', 'C', 'Pre-launch page', '审核通过后上线预热页，在每月信和 X 里各提一次。', 'After approval, the pre-launch page; mentioned once in the monthly letter and on X.', 'Kickstarter approval', device=True, copy=None)
gate('K', 0, 'email', E_, 'email', 'A / C', 'It can be backed now', '承诺过的那封信：附 FCC 条件销售说明与退款条款。', 'The promised mail: FCC conditional-sale disclosure and refund terms.', 'go/no-go passed (section 11.4)', link='landing', device=True, copy='en-email-03')
gate('K', 0, 'x', E_, 'thread', 'A / C', 'The campaign is live', '真实样机影片。', 'Real prototype film.', 'go/no-go passed', device=True, copy=None)
gate('K', 0, 'youtube', E_, 'video', 'C', 'Campaign film', '众筹影片（真实画面）。', 'Campaign film (real footage).', 'go/no-go passed', device=True, copy=None)
gate('K', 0, 'reddit', E_, 'thread', 'A', 'One community, first person', '只选一个社区。', 'One community only.', 'go/no-go passed', device=True, copy=None)
gate('K', 0, 'producthunt', E_, 'launch', 'A / C', 'Product Hunt (optional)', '仅在软件部分可用时；否则不发。', 'Only if the software side is usable; otherwise skip.', 'PH featuring guidelines met', device=True, copy='en-producthunt-01')
gate('K', 1, 'instagram', E_, 'reel', 'C', 'The campaign is live', '真实画面 Reels。', 'Real-footage Reel.', 'go/no-go passed', device=True, copy=None)
gate('K', 7, 'crowdfunding', E_, 'update', 'A', 'Update 1', '第一周更新：数字照实写。', 'First weekly update: numbers as they are.', 'campaign live', device=True, copy=None)
gate('C', 0, 'gongzhonghao', Z, 'article', 'A', '认证完成之后', '只有这时才写国内价格、销售渠道、发货时间（且有依据）。', 'Only now: price in China, sales channel, delivery time (with a basis).', 'SRRC and other required certificates in hand', copy=None)
gate('C', 0, 'x', E_, 'post', 'C', 'Authorized', '在已授权的地区去掉 FCC 未授权说明；CE 只在符合性声明之后。', 'Drop the FCC notice where authorised; CE only after the Declaration of Conformity.', 'FCC grant / EU DoC', device=True, copy=None)

# ---------------------------------------------------------------- copy library: copy/copy.json plus the heads of copy/<lang>/*.md (files newer than copy.json)


def _head(path):
    t = open(path, encoding='utf-8').read()
    m = re.match(r'---\n(.*?)\n---\n?(.*)', t, re.S)
    if not m:
        return None
    h, body = m.groups()
    d = {'body': body}
    for line in h.splitlines():
        k, _, v = line.partition(':')
        v = v.split('  #')[0].strip()
        if k.strip() == 'assets':
            d['assets'] = [x.strip() for x in v.strip('[]').split(',') if x.strip()]
        elif k.strip() in ('id', 'channel', 'title', 'kind'):
            d[k.strip()] = v.strip('"').strip("'")
    return d if d.get('id') else None


LIB = {}
_cj = os.path.join(LAUNCH, 'copy', 'copy.json')
if os.path.exists(_cj):
    LIB = {x['id']: x for x in json.load(open(_cj, encoding='utf-8'))}
for _f in sorted(glob.glob(os.path.join(LAUNCH, 'copy', '*', '*.md'))):
    _d = _head(_f)
    if _d and _d['id'] not in LIB:
        LIB[_d['id']] = _d

# ---------------------------------------------------------------- pictures that only the owner can take
# Rows that live from real pictures of the previous board. The shot list with these names stands in section 17 of the plan;
# the files go to launch/media/v3/. Without them the row is not posted.
SHOTS = {'v3-01-board': ('V3 主板正面，自然光，没有手', 'the V3 board from the front, daylight, no hands'),
         'v3-02-ask-deny': ('请求刚到，屏幕停在“拒绝”', 'a request has arrived, Deny is selected'),
         'v3-03-allow-sent': ('选到“允许”，按 A，屏幕写着“已提交”', 'Allow chosen, A pressed, the display says Submitted'),
         'v3-04-recording': ('轻按 A 再按住 A，录音页面走着时间', 'a short press of A, then hold: the recording page counts'),
         'v3-approve-25': ('一镜到底的审批：请求到达，方向键离开“拒绝”，A，“已提交”；剪成 25 秒，横竖各一条',
                           'the approval in one take: request, cross key leaves Deny, A, Submitted; cut to 25 s, landscape and upright')}
REAL = {'zh-bilibili-05': ('v3-approve-25', 'v3-02-ask-deny', 'v3-03-allow-sent'), 'zh-bilibili-06': ('v3-approve-25', 'v3-01-board'),
        'en-youtube-05': ('v3-approve-25', 'v3-02-ask-deny', 'v3-03-allow-sent'), 'en-youtube-06': ('v3-approve-25', 'v3-01-board'),
        'en-x-12': ('v3-approve-25',), 'zh-v2ex-01': ('v3-02-ask-deny', 'v3-01-board'), 'en-reddit-01': ('v3-02-ask-deny', 'v3-03-allow-sent', 'v3-01-board'),
        'en-hackernews-01': ('v3-02-ask-deny', 'v3-approve-25'), 'en-hackaday-01': ('v3-01-board', 'v3-02-ask-deny'),
        ('hackaday', -14): ('v3-01-board', 'v3-02-ask-deny', 'v3-03-allow-sent', 'v3-04-recording'), ('hackaday', -7): ('v3-01-board',),
        ('reddit', 8): ('v3-approve-25',), ('reddit', 15): ('v3-01-board', 'v3-02-ask-deny')}


def state(ch, lib):
    """'fill-in': the text has gaps that somebody must fill; 'rewrite': the poster writes it again in their own words; else 'ready'."""
    if ch in ('v2ex', 'reddit', 'hackernews', 'hackaday'):
        return 'rewrite'
    gaps = [g for g in re.findall(r'\[([^\]\n]{2,})\](?!\()|【([^】\n]+)】', lib.get('body', '')) if (g[0] or g[1]) != 'Review Request']
    return 'fill-in' if gaps else 'ready'


# ---------------------------------------------------------------- build


def build():
    out = []
    for r in sorted(C, key=lambda r: (r['day'], r['lang'] != 'zh', r['time'], r['channel'])):
        r = dict(r)
        d = D0 + dt.timedelta(days=r['day'])
        lang, ch = r['lang'], r['channel']
        phase = 'seed' if r['day'] < 0 else 'launch' if r['day'] == 0 else 'echo' if r['day'] <= 30 else 'monthly'
        tz = r.pop('tz', TZ[lang])
        link = r.pop('link', None)
        cp = r.get('copy')
        lib = LIB.get(cp) if cp else None
        title = r['title'] or (lib or {}).get('title') or ''
        status = 'owner' if cp is None else state(ch, lib) if lib else 'to-write'
        if r['kind'] not in ('boost', 'ad'):              # the cover goes first: the head of the text names it
            r['assets'] = [a for a in (lib or {}).get('assets', []) if COVER.match(a) and a not in r['assets']] + r['assets']
        need = REAL.get(cp) or REAL.get((ch, r['day'])) or ()
        url = None
        if link:
            base = DEST_EN.get(link, DEST[link]) if lang == 'en' else DEST[link]
            # parameters only where they can be recorded (the landing page) and only in channels that allow links in the text
            plain = link not in TAGGED or ch in ('xiaohongshu', 'douyin', 'shipinhao', 'kuaishou', 'hackernews', 'reddit', 'hackaday')
            if plain:
                url = base
            else:
                q = {'utm_source': ch, 'utm_medium': 'paid' if r.get('paid') else MEDIUM.get(ch, 'social'),
                     'utm_campaign': 'anet-2027q1' if r['day'] <= 30 else 'anet-monthly', 'utm_content': cp or f'{lang}-{ch}-d{r["day"]}'}
                if r.get('test'):
                    q['utm_term'] = r['test'].lower() + '-' + (r.get('variant') or 'x').lower()
                url = base + '?' + urlencode(q)
        device = r.get('device')
        if device is None and lang == 'en' and not r['assets']:
            device = True                              # an English text without pictures that is about the product
        lab = labels(r['assets'], lang, r.get('gba'), r.get('render'), r.get('ai'), device, (lib or {}).get('body', '') if lib else '')
        e = dict(day=r['day'], date=d.isoformat(), weekday=WD[d.weekday()], time=r['time'], tz=tz, channel=ch, lang=lang, copy=cp, copy_status=status, kind=r['kind'],
                 title=title, assets=r['assets'], goal=r['goal'], kpi=r['kpi'], who=r['who'], paid=bool(r.get('paid')), phase=phase, gate='G0',
                 audience=r.get('audience'), brief=r['brief'], labels=lab)
        for k in ('tier', 'test', 'variant', 'condition', 'make'):
            if r.get(k):
                e[k] = r[k]
        if link in ('landing', 'cards') and not r.get('condition') and r['day'] >= -21:
            # fallback written into the row itself (section 2.4 of the plan)
            e['condition'] = (LIVE_EN if lang == 'en' else LIVE_ZH)[link]
        if need:
            e['needs'] = list(need)
        if url:
            e['link'] = url
        e['hours'] = est(r)
        out.append(e)
    return out


# ---------------------------------------------------------------- load: hours per person (estimates; the rates are in section 6.6 of the plan)
POST_H = {'xiaohongshu': 1.5, 'gongzhonghao': 1.5, 'youtube': 1.0, 'bilibili': 0.75, 'x': 0.75, 'instagram': 0.75, 'linkedin': 0.75, 'zhihu': 1.0,
          'tiktok': 0.5, 'shorts': 0.5, 'douyin': 0.5, 'shipinhao': 0.5, 'kuaishou': 0.5, 'weibo': 0.5, 'jike': 0.5, 'email': 0.5, 'github': 0.5, 'press': 1.0}
OWNER_H = {'hackernews': 6.0, 'reddit': 3.5, 'v2ex': 3.0, 'hackaday': 2.0, 'jike': 0.75, 'github': 0.5}


def est(r):
    if r.get('h'):
        return dict(r['h'])
    who, ch, kind = r['who'], r['channel'], r['kind']
    if kind in ('boost', 'ad'):
        return {who.strip()[0]: 1.0}
    rules = [
        ('A 写 / B 发', {'A': 2.0 if r['title'].endswith('记录') else 3.0, 'B': 1.5}),
        ('B 写 / A 审 / B 发', {'B': 4.5, 'A': 0.5}), ('B 写 / A 审', {'B': 4.5, 'A': 0.5}), ('B 发 / A 审', {'B': 1.5, 'A': 0.5}),
        ('B 改写 / A 审', {'B': 3.0, 'A': 0.5}), ('A 拍 / B 剪 / B 发', {'A': 2.0, 'B': 5.0}), ('A writes / C posts', {'A': 2.0, 'C': 1.0}),
        ('A writes / C sends', {'A': 1.5, 'C': 0.5}), ('A（本人重写）', {'A': 3.0}),
    ]
    for k, v in rules:
        if who == k:
            return dict(v)
    if who == 'A / B':                       # monthly dev log in Chinese
        return {'A': 2.5, 'B': 5.0}
    if who == 'A / C':
        if ch == 'youtube':                  # English subtitles and upload of a dev log filmed for Bilibili
            return {'C': 2.0}
        if ch == 'x' and r['kind'] == 'video':
            return {'C': 1.5, 'A': 0.25}
        return {'A': 1.0, 'C': 0.75}         # status threads and the limits thread
    if who.startswith('A') and len(who.split()[0]) == 1 and who.split()[0] == 'A':
        return {'A': OWNER_H.get(ch, 1.0)}
    p0 = who.strip()[0]
    return {p0: POST_H.get(ch, 0.5)}


# Daily replies and the weekly report (estimates): B and C 1.25 h a day each; A 0.5 h a day for technical, privacy and legal
# questions (1 h a day in the premiere week). Holiday 5 to 13 February: B and C 1 h a day, A on call only (0.25 h a day).
HOLIDAY = (dt.date(2027, 2, 5), dt.date(2027, 2, 13))


def recurring(day):
    d = D0 + dt.timedelta(days=day)
    hol = HOLIDAY[0] <= d <= HOLIDAY[1]
    h = {'A': 0.25 if hol else (1.0 if 0 <= day <= 6 else 0.5), 'B': 1.0 if hol else 1.25, 'C': 1.0 if hol else 1.25}
    if d.weekday() == 0 and day > -21:       # weekly report on Mondays from week 2: C fills it in, all three review
        h['C'] += 1.5
        for k in 'ABC':
            h[k] += 0.5
    return h


# ---------------------------------------------------------------- first week: every task of A, B and C from Monday D-21 to Monday D-14
# (day, who, zh task, en task, file or text, hours per person). Calendar items of these days are added automatically.
WEEK1 = [
    (-21, 'A', '确认：D 日期与第 18 节的事项', 'Settle: the date of D and the items of section 18', '本计划 / this plan', {'A': 1.0}),
    (-21, 'A', '目的地收尾：改掉固件仓库文档里的一处措辞，复看主板网站、两份 README、活动页与落地页，确认无误后签字', 'Close the destination audit: change the one phrase in the documentation of the firmware repository, read the board website, both READMEs, the campaign page and the landing page once more, and sign', '第 2.4 节 / section 2.4', {'A': 1.0}),
    (-21, 'C', '复核目的地审核：逐个打开链接，截图存档，在归档表里勾选“目的地已审核”', 'Re-check the audit: open every destination, screenshot it, tick "destinations audited" in the archive sheet', '第 2.4 节 / section 2.4', {'C': 0.5}),
    (-21, 'B', '中文账号盘点：名称、简介（zh-oneliner-01）、专业号类型、两步验证、密码管理器；换上头像与头图；找到每个平台的 AI 声明入口并截图', 'Chinese accounts: names, bios (zh-oneliner-01), professional account type, two-factor authentication, password manager; set the account picture and the header; find and screenshot each platform\'s AI declaration', 'zh-oneliner-01、avatar-en-1024x1024、header-bilibili-zh-2560x400', {'B': 2.5}),
    (-21, 'C', '海外账号盘点：名称、简介（en-oneliner-01）、两步验证；找到 YouTube“AI use”、TikTok AI 标签与“Your brand”、Instagram AI 标签；换上头像与头图；查 A 的 Reddit 账号年龄与历史', 'International accounts: names, bios (en-oneliner-01), two-factor authentication; set the account picture and the headers; find YouTube "AI use", TikTok AI label and "Your brand", Instagram AI label; check the age and history of A\'s Reddit account', 'en-oneliner-01, avatar-en-1024x1024, header-x-en-1500x500, banner-youtube-en-2560x1440', {'C': 2.0}),
    (-21, 'C', '建周报表格、更正记录、归档文件夹；记录 D-21 基线（各平台粉丝、GitHub star 与 watch）', 'Set up the weekly report sheet, correction log and archive folder; record the D-21 baselines (followers per platform, GitHub stars and watchers)', '第 12.5 节 / section 12.5', {'C': 2.0}),
    (-20, 'A', '拍 V3 主板的四张真实照片，文件名照下面的拍摄清单；逐张检查 en-x-03 要用的主板图上有没有印字', 'Take the four real photos of the V3 board, named as in the shot list below; check every board picture for en-x-03 for printed words', 'launch/media/v3/', {'A': 1.0}),
    (-20, 'B', '每个平台发一条仅自己可见的测试，叠加网格，确认竖屏安全区', 'Post one private test per platform with a grid overlay to confirm the vertical safe zones', '安全区叠图 / safe-zone overlay', {'B': 1.5}),
    (-20, 'B', '在两家运营商的手机网络下打开主板网站与 GitHub，记录能否打开与用时；活动页上线后再测一次', 'Open the board website and GitHub on two mainland mobile networks and record whether they load and how long it takes; repeat for the campaign page once it is live', '第 12.3 节 / section 12.3', {'B': 0.5}),
    (-19, 'A', '在手机上走一遍活动页 /launch/：打开做卡器、做一张卡、保存图片；发现问题当天改，改不完就用各条的替代做法', 'Walk through the campaign page /launch/ on a phone: open the card maker, make a card, save the picture; fix what fails on the same day, or use the fallback of each item', '第 2.4 节 / section 2.4', {'A': 0.5}),
    (-19, 'C', '核对 /launch/ 与 #cards 返回 HTTP 200，结果写进归档表；此后每天复查', 'Check that /launch/ and #cards return HTTP 200 and log the result; repeat daily', '第 12.3 节 / section 12.3', {'C': 0.25}),
    (-19, 'A', '拍摄开发记录 01 的真实画面：V3 收到编程智能体的请求，方向键离开“拒绝”，A 确认，“已提交”', 'Film the real approval for dev log 01: a coding-agent request on the V3 board, the D-pad leaves "Deny", A confirms, "Submitted"', '手机、V3 主板 / phone, V3 board', {'A': 2.5}),
    (-19, 'A', '给 r/esp32、r/PrintedCircuitBoard 的版主发 modmail，问展示帖是否欢迎', 'Modmail r/esp32 and r/PrintedCircuitBoard to ask whether a showcase is welcome', '—', {'A': 0.5}),
    (-19, 'B', '准备人生卡片首发：十二张示例卡按顺序上图；做卡页面未上线时改用替代文字', 'Prepare the life-card launch: the twelve example cards in order; the fallback text if the maker is not live', 'zh-xiaohongshu-01、zh-weibo-06', {'B': 2.0}),
    (-19, 'C', '准备人生卡片第 1 周的英文帖子与图片', 'Prepare the week-1 life-card posts and pictures in English', 'en-instagram-08, en-x-11', {'C': 1.0}),
    (-18, 'A', '把律师问题清单发出（第 14.6 节）', 'Send counsel the list of questions (section 14.6)', '第 14.6 节 / section 14.6', {'A': 1.0}),
    (-17, 'B', '元旦值守：10:00 与 21:00 各看一次评论（已计入每日回复）', 'New Year\'s Day: check comments at 10:00 and 21:00 (counted in daily replies)', '—', {}),
    (-16, 'B', '剪辑开发记录 01', 'Edit dev log 01', 'A 的素材 / A\'s footage', {'B': 5.5}),
    (-16, 'C', '从 A 的素材剪 25 秒审批片段 v3-approve-25，横竖各一条；开发记录 01 的英文字幕', 'Cut the 25-second approval clip v3-approve-25 from A\'s footage, landscape and upright; English subtitles for dev log 01', 'launch/media/v3/, en-x-12, en-youtube-05', {'C': 2.5}),
    (-15, 'A', '审开发记录 01 成片：画面全部真实，未用合成配音，智能体名称按第 14.1 节处理', 'Review dev log 01: every frame real, no synthetic voice, the agent name handled as in section 14.1', '—', {'A': 0.5}),
    (-15, 'A', '从编辑器导出原理图 PDF（文件、导出、PDF），与六张图层图放在一起，供周三的评审帖使用', 'Export the schematic as a PDF from the editor (File, Export, PDF) and put it beside the six layer pictures, for the review post on Wednesday', 'launch/media/board/', {'A': 0.25}),
    (-15, 'A', '写 Hackaday.io 项目页（周一发布）', 'Write the Hackaday.io project page (posted on Monday)', '真实照片 / real photos', {'A': 3.0}),
    (-14, 'C', '第一份周报；北京时间 10:00 三人评审 30 分钟', 'First weekly report; 10:00 Beijing review with all three, 30 minutes', '第 12.5 节 / section 12.5', {}),
]


def load_rows():
    """Hours per person and week, from the calendar (est), the first-week tasks and the recurring duties."""
    weeks = {}
    def add(day, h):
        w = (day + 21) // 7
        a = weeks.setdefault(w, {'A': 0.0, 'B': 0.0, 'C': 0.0})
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


# ---------------------------------------------------------------- utm.json, budget.json and the plan's generated tables
cal = build()
for e in cal:
    if e['copy'] == 'zh-bilibili-05':        # filming of dev log 01 is a first-week task (WEEK1, D-19); this row carries the editing
        e['hours'] = {'B': 0.5}
    if e['copy'] == 'en-youtube-05':
        e['hours'] = {'C': 0.5}               # the subtitles are a first-week task of C (WEEK1, D-16); this is the upload
    if e['copy'] == 'en-x-12':
        e['hours'] = {'C': 0.75}              # the cut is a first-week task of C; this is the posting
    if e['channel'] == 'hackaday' and e['kind'] == 'project':
        e['hours'] = {'A': 0.25, 'C': 1.0}            # written on Sunday (WEEK1, D-15); this is posting and the photo check
json.dump(cal, open(os.path.join(PLAN, 'calendar.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for g in G:
    g['labels'] = labels([], g['lang'], g.pop('gba', False), False, False, g.pop('device', None))
    if g.get('link'):
        g['link'] = DEST[g.pop('link')]
json.dump(G, open(os.path.join(PLAN, 'gated.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

links = [dict(copy=e['copy'], day=e['day'], channel=e['channel'], lang=e['lang'], url=e['link']) for e in cal if e.get('link') and '?' in e['link']]
plain = sorted({e['link'] for e in cal if e.get('link') and '?' not in e['link']})
KEYS = sorted(k for k in json.load(open(os.path.join(LAUNCH, 'copy', 'channels.json'), encoding='utf-8')) if not k.startswith('_')) if os.path.exists(os.path.join(LAUNCH, 'copy', 'channels.json')) else []
utm = {
    'checked': '2026-12-24',
    'rules': {
        'utm_source': 'the channel key of copy/channels.json, lower case: ' + ', '.join(k for k in KEYS if k not in ('ads', 'creator', 'oneliner', 'reply', 'facebook')),
        'utm_medium': 'social | video | community | email | press | paid | crowdfunding | qr | bio',
        'utm_campaign': 'anet-2027q1 from D-21 to D+30; anet-monthly afterwards; anet-ks for the Kickstarter period',
        'utm_content': 'the copy id of the item (for example en-x-08), so that every click belongs to one text',
        'utm_term': 'paid only: test id and variant, for example t3-d',
        'format': 'ASCII, lower case, hyphens, no spaces, no personal data, no free text; never add parameters by hand outside this file',
        'tagged': 'only links to the landing page (/card/en/), the one page that can record the parameters once decision D3 of the plan is taken',
        'not_tagged': 'the campaign page /launch/ (it runs no analytics by design, so parameters there could never be recorded); links to GitHub (GitHub shows referrers itself); links in Hacker News, Hackaday and Reddit posts (owner-written, clean links are expected); Xiaohongshu, Douyin, Channels and Kuaishou (no external links in the text)',
        'capture': 'GitHub Pages keeps no logs and the pages run no analytics. The waiting-list service stores only the path of the page (site/server/core.mjs, sourcePath). Parameters are counted only after the site keeps the five utm_ values (allow-listed) in the source field and names them in the privacy notice (decision D3 in the plan). Until then only platform click counts exist.',
        'china': 'Xiaohongshu, Douyin, Channels and Kuaishou posts carry no external links; WeChat articles use the read-more link; Bilibili descriptions carry the plain URL.',
    },
    'destinations': DEST,
    'links': links,
    'plain_links': plain,
}
json.dump(utm, open(os.path.join(PLAN, 'utm.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

W = load_rows()
_seed = [W[w] for w in sorted(W) if w <= 2]
A_SEED = round(sum(x['A'] for x in _seed) / max(1, len(_seed)))
A_ECHO = round(sum(W[w]['A'] for w in sorted(W) if 3 <= w <= 4) / 2)
BC = round(sum(W[w]['B'] + W[w]['C'] for w in sorted(W) if w <= 6) / 14)

tiers = [
    {'name': '0 · 只用自有渠道 / Organic only', 'gate': 'G0 and later', 'lines': [
        {'item': '自有渠道发布 / Owned channels', 'amount': 0, 'why': f'所有排期内容由团队发布；成本是时间：按第 6.4 节的估算，A 在预热期每周约 {A_SEED} 小时、首映两周每周约 {A_ECHO} 小时，B、C 平均每人每周约 {BC} 小时。 / All calendar items posted by the team; the cost is time: by the estimate in section 6.4, A about {A_SEED} h a week in seeding and about {A_ECHO} h in the two premiere weeks, B and C about {BC} h a week each on average.'},
        {'item': '人生卡片页面 / Life-card maker', 'amount': 0, 'why': '活动页托管在 GitHub Pages。 / The campaign page is hosted on GitHub Pages.'},
        {'item': '创作者 / Creators', 'amount': 0, 'why': '只邀请，不付费；样机出现前不出借第四代样机。 / Invitations only, no payment; no fourth-generation loans before a working sample.'},
    ]},
    {'name': '小 · 8,000 元 / Small, CNY 8,000', 'gate': 'G0; T3 only after the waiting list is open and records sources', 'lines': [
        {'item': '小红书薯条 B1 / Xiaohongshu boost B1', 'amount': 1500, 'why': '只加热 48 小时互动率 ≥ 3% 的笔记，每条上限 600 元；CPM 20–50 元（代理商文章，2026-04）时约 3–7.5 万次曝光。 / Boost only notes at 3 % or more after 48 h, CNY 600 cap per note; at CNY 20-50 CPM (agency article, 2026-04) about 30,000-75,000 impressions.'},
        {'item': '抖音测试 T1（巨量引擎或 DOU+） / Douyin test T1 (Ocean Engine or DOU+)', 'amount': 1500, 'why': '同一支《存档》30 秒，只换 zh-ads-01 的标题与文案 A、B；两组各至少 961 次播放（完播率 30% → 36%）；先用 100 元测出实际单价，再按公式定每组预算。 / The same 30-second "Save", only headline and text A and B of zh-ads-01 differ; at least 961 plays per arm (completion 30 % to 36 %); the first CNY 100 measures the real price, then the formula sets the budget per arm.'},
        {'item': '视频号加热 B2 / Channels boost B2', 'amount': 1000, 'why': '《慢慢讲》给长辈的子女；上限 1,000 元。 / "Take your time" for the children of older people; cap CNY 1,000.'},
        {'item': 'Meta A/B 测试 T3 / Meta A/B test T3', 'amount': 2000, 'why': 'A 组：en-ads-01 D 组文字配《到了，吱一声》（ad-getthere，片中只有成年人）；B 组：en-ads-02 E 组配《许可》（ad-permission，片中只有成年人）。每组 11,496 次曝光（点击率 1.71% → 2.22%）；CPM 约 12 美元（由 WordStream 2025 的 CPC 0.70 美元 × CTR 1.71% 推得）时每组约 138 美元，两组约 276 美元；按当日汇率折算。 / Arm A: the text of en-ads-01 variant D with "When You Get There" (ad-getthere, adults only); arm B: en-ads-02 variant E with "Permission" (ad-permission, adults only). 11,496 impressions per arm (CTR 1.71 % to 2.22 %); at about USD 12 CPM (derived from WordStream 2025 CPC USD 0.70 x CTR 1.71 %) about USD 138 per arm, USD 276 for both; converted at the day\'s rate.'},
        {'item': '预留 / Reserve', 'amount': 2000, 'why': '除夕前后加热表现最好的一条，或用于更正的置顶。 / Boost the best piece around New Year\'s Eve, or pin a correction.'},
    ]},
    {'name': '中 · 40,000 元 / Medium, CNY 40,000', 'gate': 'G0 lines as in Small; the rest only after the first working sample (G1)', 'lines': [
        {'item': '小档全部 / Everything in Small', 'amount': 8000, 'why': '同上。 / As above.'},
        {'item': '样机出借物流与保险 / Loan shipping and insurance', 'amount': 3000, 'why': '6–10 台样机往返（估算）；样机本身不计入宣发预算。 / 6-10 units both ways (estimate); the units themselves are not campaign budget.'},
        {'item': '实物拍摄 / Real photography of the sample', 'amount': 5000, 'why': 'Kickstarter 要求展示能工作的原型且不许照片级渲染；一天的棚拍与视频（估算）。 / Kickstarter requires working prototypes and bans photorealistic renderings; one studio day of photos and video (estimate).'},
        {'item': '付费创作者合作 / Paid creator collaborations', 'amount': 12000, 'why': '底稿 zh-creator-01 至 03 先按“用过样机”改写；样机出现后，经蒲公英、花火或星图下单，标“广告”；创作者须用过样机；按 1–10 万粉丝 500–3,000 元/篇（代理商文章，2026-04）约 4–6 篇。 / The scripts zh-creator-01 to 03 are first rewritten for creators who have used the unit; after a working sample, ordered through Pugongying, Huahuo or Xingtu and labelled as advertising; at CNY 500-3,000 per note for 10-100 k followers (agency article, 2026-04) about 4-6 notes.'},
        {'item': 'Kickstarter 预热页关注广告 / Pre-launch follower ads', 'amount': 8000, 'why': '只在 Kickstarter 预热页获批之后，且负责人书面同意时启用；按 1 美元约合 7.2 元的假设汇率约 1,100 美元；服务商案例均值 2.44 美元/关注（PledgeBox，服务商数据）；每个关注花费超过 5 美元即停（假设的停止线，约为服务商均值的两倍）。 / Only after the Kickstarter pre-launch page is approved and with the owner\'s written go-ahead; about USD 1,100 at an assumed CNY 7.2 per USD; vendor case average USD 2.44 per follower (PledgeBox, vendor data); stop above USD 5 per follower (an assumed stop line, about twice the vendor average).'},
        {'item': '小红书聚光创意测试 / Xiaohongshu Juguang creative test', 'amount': 2000, 'why': '需企业专业号；样机照片版与渲染版对比，一个变量。 / Needs an enterprise account; real-photo cover against render cover, one variable.'},
        {'item': '预留 / Reserve', 'amount': 2000, 'why': '危机置顶或延误说明的加热。 / Pinned crisis or delay notice.'},
    ]},
]
for t in tiers:
    t['total'] = sum(l['amount'] for l in t['lines'])
budget = {'currency': 'CNY', 'checked': '2026-12-24', 'note': '三档是负责人决定的框架，不是建议支出。价格仍在计划阶段，付费投放只用于学习，不用于获客。美元项按当日汇率折算。 / Three frames for the owner\'s decision, not a recommendation to spend. The price is still at the planning stage, so paid media is for learning, not for acquisition. USD lines at the day\'s rate.', 'tiers': tiers}
json.dump(budget, open(os.path.join(PLAN, 'budget.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---------------------------------------------------------------- generated tables of the two documents
CHN = {'gongzhonghao': ('公众号', 'WeChat official account'), 'shipinhao': ('视频号', 'WeChat Channels'), 'shorts': ('YouTube Shorts', 'YouTube Shorts'), 'jike': ('即刻', 'Jike'),
       'v2ex': ('V2EX', 'V2EX'), 'kuaishou': ('快手', 'Kuaishou'), 'linkedin': ('LinkedIn', 'LinkedIn'), 'crowdfunding': ('众筹页', 'Kickstarter'), 'creator': ('创作者', 'Creators'),
       'xiaohongshu': ('小红书', 'Xiaohongshu'), 'douyin': ('抖音', 'Douyin'), 'bilibili': ('B 站', 'Bilibili'), 'weibo': ('微博', 'Weibo'), 'zhihu': ('知乎', 'Zhihu'),
       'x': ('X', 'X'), 'youtube': ('YouTube', 'YouTube'), 'instagram': ('Instagram', 'Instagram'), 'tiktok': ('TikTok', 'TikTok'), 'reddit': ('Reddit', 'Reddit'),
       'hackernews': ('Hacker News', 'Hacker News'), 'hackaday': ('Hackaday', 'Hackaday'), 'github': ('GitHub', 'GitHub'), 'email': ('邮件', 'Email'), 'press': ('媒体', 'Press'),
       'producthunt': ('Product Hunt', 'Product Hunt'), 'internal': ('内部', 'Internal')}
LAB = {'zh': {'ai': 'AI', 'ai-product': 'AI产品', 'ai-people': 'AI人物', 'render': '渲染', 'gba': '商标', 'fcc': 'FCC'},
       'en': {'ai': 'AI', 'ai-product': 'AI product', 'ai-people': 'AI people', 'render': 'render', 'gba': 'trademark', 'fcc': 'FCC'}}

WHO = {'A（本人重写）': 'A (rewrites in their own words)', 'B 发 / A 审': 'B posts / A reviews', 'B 改写 / A 审': 'B rewrites / A reviews', 'B（定时发布）': 'B (scheduled)',
       'A 写 / B 发': 'A writes / B posts', 'A 拍 / B 剪 / B 发': 'A films / B edits / B posts', 'B 写 / A 审': 'B writes / A reviews',
       'B 写 / A 审 / B 发': 'B writes / A reviews / B posts', 'A 口述 / B 起草 / A 定稿 / B 发': 'A dictates / B drafts / A finalises / B posts',
       'B 起草 / A 亲自发送': 'B drafts / A sends in person', 'B 起草 / A 审定': 'B drafts / A approves',
       'A writes / C posts': 'A 写 / C 发', 'A writes / C sends': 'A 写 / C 发送', 'C drafts / A approves / C posts': 'C 起草 / A 批准 / C 发',
       'C drafts / A edits and posts': 'C 起草 / A 改定并发布', 'C (scheduled)': 'C（定时发布）', 'C drafts / A sends': 'C 起草 / A 发送', 'A (C checks the photos)': 'A（C 核对照片）'}
COND = {'作者同意 ≥ 6；否则换示例卡': 'at least six makers agreed; otherwise example cards', '48 小时互动率 ≥ 3%': 'interaction rate at least 3 % after 48 h',
        'moderator permission received': '已获版主同意', 'moderator permission or designated thread': '已获版主同意或在指定帖中', 'rules checked': '已核对版规',
        'waiting list open': '等候名单已开放', 'at least six makers agreed': '至少 6 位作者同意', 'waiting list open and UTM capture live': '等候名单已开放且能记录来源参数',
        AUDIT: AUDIT_EN, AUDIT_EN: AUDIT, **{v: LIVE_EN[k] for k, v in LIVE_ZH.items()}, **{v: LIVE_ZH[k] for k, v in LIVE_EN.items()}}


def fmt_h(h):
    return ', '.join(f'{k} {v:g}' for k, v in sorted(h.items()) if v) or '—'


MARK = {'ready': ('', ''), 'fill-in': ('（有空格要填）', ' (gaps to fill)'), 'rewrite': ('（本人重写）', ' (rewrite in your own words)'), 'to-write': ('（待写）', ' (to write)')}


def table(lang):
    zh = lang == 'zh'
    h = ('| 日 | 日期 | 时间 | 渠道 | 文案 | 内容 | 素材 | 谁 | 说明 |\n|---|---|---|---|---|---|---|---|---|' if zh else
         '| Day | Date | Time | Channel | Copy | Content | Assets | Who | Notices |\n|---|---|---|---|---|---|---|---|---|')
    rows = [h]
    for e in cal:
        d = e['day']
        day = 'D' if d == 0 else f'D{d:+d}'
        dd = dt.date.fromisoformat(e['date'])
        date = f'{dd.month}/{dd.day} {WDZ[dd.weekday()]}' if zh else f'{dd.strftime("%b")} {dd.day} {e["weekday"]}'
        tz = {'Asia/Shanghai': '北京' if zh else 'Beijing', 'America/New_York': 'ET', 'America/Los_Angeles': 'PT'}[e['tz']]
        ch = CHN[e['channel']][0 if zh else 1] + (('（付费）' if zh else ' (paid)') if e['paid'] else '')
        copy = ('`' + e['copy'] + '`' + MARK[e['copy_status']][0 if zh else 1]) if e['copy'] else ('负责人亲写' if zh else 'owner writes')
        lab = ('、' if zh else ', ').join(LAB[lang][x] for x in e['labels'])
        cond = e.get('condition')
        same = e['lang'] == lang
        b = e['brief'][lang]
        dup = e['title'] and (b.startswith(e['title'][:5]) or e['title'].startswith(b.split('：')[0].split(':')[0][:8]))
        txt = (e['title'] + ('：' if zh else ': ') if same and not dup else '') + b
        if cond:
            cond = cond if same else COND[cond]
            txt += ('（条件：' + cond + '）') if zh else f' (condition: {cond})'
        if e.get('needs'):
            names = ('、' if zh else ', ').join(f'`{x}`' for x in e['needs'])
            txt += f'（须有实拍素材 {names}；没有就不发）' if zh else f' (needs the real pictures {names}; not posted without them)'
        assets = ' '.join(f'`{a}`' for a in e['assets']) or '—'
        who = e['who'] if same else WHO.get(e['who'], e['who'])
        rows.append(f'| {day} | {date} | {e["time"]} {tz} | {ch} | {copy} | {txt} | {assets} | {who} | {lab or "—"} |')
    return '\n'.join(rows)


def gtable(lang):
    zh = lang == 'zh'
    h = ('| 锚点 | 日 | 渠道 | 语言 | 内容 | 谁 | 前提 | 说明 |\n|---|---|---|---|---|---|---|---|' if zh else
         '| Anchor | Day | Channel | Lang | Content | Who | Condition | Notices |\n|---|---|---|---|---|---|---|---|')
    rows = [h]
    for g in G:
        ch = CHN[g['channel']][0 if zh else 1]
        same = g['lang'] == lang
        txt = (g['title'] + ('：' if zh else ': ') if same else '') + g['brief'][lang]
        cond = g['condition'][lang]
        who = g['who'] if same else WHO.get(g['who'], g['who'])
        lab = ('、' if zh else ', ').join(LAB[lang][x] for x in g['labels']) or '—'
        rows.append(f'| {g["anchor"]} | {g["anchor"]}{g["day"]:+d} | {ch} | {g["lang"]} | {txt} | {who} | {cond} | {lab} |')
    return '\n'.join(rows)


def ltable(lang):
    zh = lang == 'zh'
    h = ('| 周 | 日期 | A | B | C | A 的主要事项 |\n|---|---|---|---|---|---|' if zh else '| Week | Dates | A | B | C | A\'s main items |\n|---|---|---|---|---|---|')
    rows = [h]
    for w in sorted(W):
        d1 = D0 + dt.timedelta(days=-21 + 7 * w)
        d2 = d1 + dt.timedelta(days=6)
        span = f'{d1.month}/{d1.day}–{d2.month}/{d2.day}' if zh else f'{d1.strftime("%b")} {d1.day}–{d2.strftime("%b")} {d2.day}'
        lo, hi = -21 + 7 * w, -21 + 7 * w + 6
        items = []
        for e in cal:
            if lo <= e['day'] <= hi and e['hours'].get('A', 0) >= 1:
                items.append((e['hours']['A'], CHN[e['channel']][0 if zh else 1] + (f' `{e["copy"]}`' if e['copy'] else '')))
        for t in WEEK1:
            if lo <= t[0] <= hi and t[5].get('A', 0) >= 1:
                items.append((t[5]['A'], t[2].split('：')[0] if zh else t[3].split(':')[0]))
        items.sort(key=lambda x: -x[0])
        top = ('；' if zh else '; ').join(f'{n} {v:g} h' if not zh else f'{n} {v:g} 小时' for v, n in items[:4]) or '—'
        a, b, c = (round(W[w][k]) for k in 'ABC')
        rows.append(f'| {w + 1} | {span} | {a} | {b} | {c} | {top} |')
    return '\n'.join(rows)


def short(e, lang):
    """The item's own title in its language; otherwise the first clause of the brief in the reader's language."""
    if e['lang'] == lang and e['title']:
        return e['title']
    b = e['brief'][lang]
    cut = min([i for i in (b.find('：'), b.find(':'), b.find('；'), b.find(';'), b.find('。'), b.find('. ')) if i > 0] or [len(b)])
    s = b[:cut].rstrip('.。')
    for o, c in (('（', '）'), ('(', ')')):
        if s.count(o) > s.count(c):
            s = s[:s.rfind(o)].rstrip()
    return s if len(s) <= 90 else s[:s.rfind(' ', 0, 90)] + ' …'


def wtable(lang):
    """First-week checklist: tasks of WEEK1 plus the calendar items of D-21 to D-14, for all three people."""
    zh = lang == 'zh'
    h = ('| 日 | 谁 | 做什么 | 用什么 | 小时 |\n|---|---|---|---|---|' if zh else '| Day | Who | Task | With | Hours |\n|---|---|---|---|---|')
    items = []
    for t in WEEK1:
        use = t[4].split(' / ')[0 if zh else -1] if ' / ' in t[4] else t[4]
        hrs = fmt_h(t[5]) if t[5] else ('已计入日常工作' if zh else 'in the daily duties')
        items.append((t[0], '0', t[1], t[2] if zh else t[3], use, hrs))
    for e in cal:
        if -21 <= e['day'] <= -14:
            ch = CHN[e['channel']][0 if zh else 1]
            tz = {'Asia/Shanghai': '北京' if zh else 'Beijing', 'America/New_York': 'ET', 'America/Los_Angeles': 'PT'}[e['tz']]
            title = short(e, lang)
            task = (f'{e["time"]} {tz} 发布（{ch}）：{title}' if zh else f'{e["time"]} {tz}, {ch}: {title}')
            if e.get('condition'):
                c = e['condition'] if e['lang'] == lang else COND[e['condition']]
                task += f'（条件：{c}）' if zh else f' (condition: {c})'
            who = e['who'] if e['lang'] == lang else WHO.get(e['who'], e['who'])
            items.append((e['day'], e['time'], who, task, f'`{e["copy"]}`' if e['copy'] else ('负责人亲写' if zh else 'owner writes'), fmt_h(e['hours'])))
    items.sort(key=lambda x: (x[0], x[1]))
    for day, _, who, task, use, hrs in items:
        dd = D0 + dt.timedelta(days=day)
        dl = f'{WDZ[dd.weekday()]} {dd.month}/{dd.day}（D{day:+d}）' if zh else f'{WD[dd.weekday()]} {dd.day} {dd.strftime("%b")} (D{day:+d})'
        rows_txt = f'| {dl} | {who} | {task} | {use} | {hrs} |'
        h += '\n' + rows_txt
    return h


def counts(lang):
    n = len(cal)
    nz = sum(e['lang'] == 'zh' for e in cal)
    paid = sum(e['paid'] for e in cal)
    ready = [e for e in cal if e['copy_status'] == 'ready']
    fill, again = (sum(e['copy_status'] == k for e in cal) for k in ('fill-in', 'rewrite'))
    real = sum(bool(e.get('needs')) for e in cal)
    todo = sorted({e['copy'] for e in cal if e['copy_status'] == 'to-write'})
    own = sum(e['copy_status'] == 'owner' for e in cal)
    if lang == 'zh':
        return (f'排期共 {n} 条：中文 {nz} 条，英文 {n - nz} 条，其中付费 {paid} 条（只在负责人选定预算档且条件满足时执行）。'
                f'{len(ready)} 条的文字可以照发（{len({e["copy"] for e in ready})} 个编号）；{fill} 条的文字里留有要填的空格，多为每月记录与拍摄之后才知道的事；'
                f'{again} 条只给底稿，由发布者用自己的话重写；{own} 条由负责人亲写，不进文案库{f"；{len(todo)} 个编号还要写" if todo else ""}。'
                f'{real} 条须有上一代主板的真实素材（第 17 节拍摄清单），没有就不发。')
    return (f'The calendar has {n} items: {nz} in Chinese and {n - nz} in English, {paid} of them paid (run only if the owner chose a budget frame '
            f'and the condition holds). The texts of {len(ready)} items can be posted as they are ({len({e["copy"] for e in ready})} ids); {fill} have gaps to fill, '
            f'mostly monthly records and facts known only after filming; {again} are drafts that the poster rewrites in their own words; {own} are written by the '
            f'owner and never enter the library{f"; {len(todo)} ids are still to be written" if todo else ""}. {real} items need real pictures of the previous board (shot list in '
            f'section 17) and are not posted without them.')


def shots(lang):
    """Shot list: the pictures only the owner can take, with the rows that wait for them."""
    zh = lang == 'zh'
    h = '| 文件名 | 画面 | 等它的条目 |\n|---|---|---|' if zh else '| File name | Picture | Items that wait for it |\n|---|---|---|'
    for k, (z, e_) in SHOTS.items():
        rows = [('`' + e['copy'] + '`') if e['copy'] else CHN[e['channel']][0 if zh else 1] + f' D{e["day"]:+d}' for e in cal if k in e.get('needs', ())]
        h += f'\n| `{k}` | {z if zh else e_} | {("、" if zh else ", ").join(rows)} |'
    return h


def loadsum(lang):
    a = [round(W[w]['A']) for w in sorted(W)]
    b = max(round(W[w]['B']) for w in W)
    c = max(round(W[w]['C']) for w in W)
    tot = sum(a)
    if lang == 'zh':
        return (f'按这张表，A 在第 1 周约 {a[0]} 小时，首映那一周约 {a[3]} 小时，8 周合计约 {tot} 小时（平均每周约 {round(tot / len(a))} 小时）；'
                f'B 最忙的一周约 {b} 小时，C 约 {c} 小时。')
    return (f'By this table A needs about {a[0]} hours in week 1 and about {a[3]} in the premiere week, about {tot} hours over the eight weeks '
            f'(about {round(tot / len(a))} a week on average); B peaks at about {b} hours a week and C at about {c}.')


for lang in ('zh', 'en'):
    f = os.path.join(PLAN, f'plan.{lang}.md')
    if not os.path.exists(f):
        continue
    s = open(f, encoding='utf-8').read()
    for tag, fn in (('calendar', table), ('gated', gtable), ('load', ltable), ('week1', wtable), ('counts', counts), ('loadsum', loadsum), ('shots', shots)):
        s = re.sub(rf'(<!-- {tag}:start -->).*?(<!-- {tag}:end -->)', lambda m, fn=fn: m[1] + '\n' + fn(lang) + '\n' + m[2], s, flags=re.S)
    open(f, 'w', encoding='utf-8').write(s)

n_zh = sum(e['lang'] == 'zh' for e in cal)
print('calendar', len(cal), 'zh', n_zh, 'en', len(cal) - n_zh, 'paid', sum(e['paid'] for e in cal), 'gated', len(G), 'tagged links', len(links))
print('status', {k: sum(e['copy_status'] == k for e in cal) for k in ('ready', 'fill-in', 'rewrite', 'to-write', 'owner')}, 'need real pictures', sum(bool(e.get('needs')) for e in cal))
print('load per week (A, B, C):', [(w + 1, round(W[w]['A'], 1), round(W[w]['B'], 1), round(W[w]['C'], 1)) for w in sorted(W)])
print('budget', [(t['name'], t['total']) for t in tiers])
