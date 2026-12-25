"""Check the copy library and write copy.json for the campaign page.

    python3 build.py                 check copy/zh and copy/en, write copy/copy.json
    python3 build.py --lang zh       check one language only (copy.json still holds every item that passes the parser)
    python3 build.py --strict        asset ids missing from media/manifest.json are errors, not warnings
    python3 build.py --list          print one line per item: id, lengths, title
    python3 build.py --check         check only; copy.json is not written
    python3 build.py --only TEXT     check only, and print only what concerns files with TEXT in their name (--only zh/bilibili)

Checks, per file copy/<lang>/<channel>-<nn>-<name>.md:
  * YAML head: required keys and types, id = <lang>-<channel>-<nn> and agrees with the file name and folder;
  * channel and kind exist in channels.json; region fits the language;
  * lengths: title, posted text (body plus tags where the platform shows them in the text), parts (`## name`),
    minimum length of articles; X counts weighted characters, keys ending in "words" count words;
  * ids unique; asset ids follow the patterns of SCHEMA.md (films <film>-<cut>-<lang>-<ratio>, posters
    <series>-<name>-<lang>-<ratio>, covers and headers <wx|xhs|thumb|og|github|avatar|header|banner>-<name>-<lang>-<ratio>) and, when media/manifest.json exists, are listed there; before the manifest exists,
    films are looked up in studio/films/<film>.json and exports.json, posters in posters/<series>/posters.json;
  * stage: the product is finished and in mass production (facts.md, 发布阶段). Words of the stages before that (开发阶段, 样机,
    尚未制作, 计划价, in development, prototype, not built yet, works today ...) are errors in the head, notes included, and in
    the text; the list STAGE below is the whole of it. “Prototype” may stand in a quoted name of a standard or of somebody
    else's page. Warnings (list HINT): phrases that usually go with those stages (previous board, no date, not measured), and
    statements that facts.md has overtaken (no games, speech in Chinese only). Kindred without its two conditions is one too;
  * certificates: FCC, RoHS and CCC may be named as facts.md states them. The sentence that the device has not been
    authorized (47 CFR 2.803) is an error, and so are CE, CMIIT, every number of a certificate, and a remark that one is missing;
  * price: no text names one, in either language (facts.md, 产品). Every amount of money is an error, and so are a range, a word
    that praises a price nobody has named (affordable, 平价) and the remark that it is undecided. Who asks gets the sentence of
    PRICE_ANSWER; the field “[price]” of the opening mail and of the order page passes;
  * links: the product page is https://card.agentnetwork.org.cn/en/ in English items, https://card.agentnetwork.org.cn/ in
    Chinese ones, and the bare name card.agentnetwork.org.cn in both; its old address on github.io is an error. An item whose
    call to action is the waiting list links the product page; another call beside that link is a warning. Life cards, downloads
    and the press kit stay on the campaign page, for English items on its English half (/launch/en/); as a link for anything
    else that page is a warning. No link to a page of ours carries parameters;
  * banned words: the terms facts.md forbids (parsed from its lines with 不得, 不可以, 不使用, 不再出现, 不说) plus the fixed lists
    below, absolute terms of the Advertising Law, scarcity, platform slang, exclamation marks, emoji;
  * notices, in the standard sentences of STANDARD below: the render notice when a picture or film shows the product, the AI
    notice when something in it was generated, in English items also the notice on generated people (NY GBL 396-b), the
    scene-film notice for the live ad films (the video model drew their card; this one sentence covers the closing picture
    too), the Nintendo line when GBA or Game Boy is named, the Anthropic line when Claude is named. Paid items name no
    third-party mark and use no film cut or poster that shows one (keys-21, prod-key, prod-cross).
    A notice stands once per item, at the end; twice is an error, in the middle of the text a warning. In libraries of
    single answers (kinds reply, faq, bio) this holds for every answer on its own, in ads for every part, because each
    group of an ad may carry a notice of its own (“## D 说明”, “## D Notice”);
  * the note speaks to the person who posts: file names of the sources belong into the field "source";
  * internal business wording (cost, margin, suppliers, sourcing difficulty, open commercial decisions) anywhere in a
    file, head and notes included (facts.md, 不写进公开文件的内容).
copy.json names for every item the notices found in the posted text (field "notices"); plan/check.py compares them with the
labels of the calendar. Errors stop the build (exit 1) and nothing is written. Warnings are printed; copy.json (a list of items, SCHEMA.md) keeps
the warnings of each item in its field "warnings". Files in copy/<lang>/ that are not <name>.md are reported.
"""
import argparse
import json
import os
import re
import sys
import unicodedata

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
LAUNCH = os.path.dirname(HERE)
FACTS = os.path.join(LAUNCH, 'brief', 'facts.md')
MANIFEST = os.path.join(LAUNCH, 'media', 'manifest.json')
OUT = os.path.join(HERE, 'copy.json')
LANGS = ('zh', 'en')

HEAD = {'id': str, 'channel': str, 'kind': str, 'audience': str, 'title': str, 'assets': list, 'tags': list, 'cta': str,
        'link': str, 'paid': bool, 'note': str}
KINDS = {'note', 'post', 'thread', 'video', 'article', 'ad', 'reply', 'email', 'press', 'store', 'bio', 'faq'}

# assets (SCHEMA.md)
FILM_CUTS = {'save': {'60', '30', '15', '6'}, 'first': {'22'}, 'slow': {'25'}, 'night': {'22'}, 'keys': {'21', '21ad'},
             'inside': {'30'}, 'colors': {'12'}, 'pixel': {'21'}, 'cards': {'45'}}
AD_CUTS = {'15', '19', '20'}                                   # SCHEMA.md: "ads: 15, 19 or 20"
ADS = {'zh': {'ad-shengao', 'ad-manman', 'ad-guangbo', 'ad-cundang', 'ad-daole', 'ad-songshou', 'ad-diantou'},
       'en': {'ad-saveit', 'ad-nanpie', 'ad-getthere', 'ad-letgo', 'ad-permission'}}
MARKED_CUTS = {('keys', '21')}                                 # cuts whose captions name Nintendo marks (films/make_cg.py)
MARKED_POSTERS = {'prod-key', 'prod-cross'}              # posters that print GBA / Game Boy Advance (posters/product)
UNPAID = json.load(open(os.path.join(HERE, '..', 'plan', 'unpaid.json'), encoding='utf-8'))     # what may not be used in paid placements
RATIOS = ('16x9', '9x16', '1x1', '3x4', '4x5')
SERIES = ('key', 'life', 'cards', 'manual', 'prod', 'world')   # the posters of the folder product/ carry the short prefix prod-
FILM_RE = re.compile(r'(?!cards-(?:0\d|1[0-2])-)(?P<film>ad-[a-z]+|[a-z]+)-(?P<cut>\d+(?:ad)?)-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r')')
POSTER_RE = re.compile(r'(?P<series>' + '|'.join(SERIES) + r')-(?P<name>[a-z0-9]+(?:-[a-z0-9]+)*)-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r')')
COVER_RE = re.compile(r'(?P<series>wx|xhs|thumb|og|github|avatar|header|banner)(?:-(?P<name>[a-z0-9]+(?:-[a-z0-9]+)*))?-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r'|\d+x\d+)')   # posters/world/covers.json
# which assets need which notice, unless media/manifest.json says so itself (fields "ai" and "render")
FILM_AI = {'save', 'first', 'slow', 'night', 'pixel', 'cards'}          # generated people or scenes, synthetic narration; ads too
POSTER_AI = {'key', 'life', 'cards', 'world'}                  # manual and prod are drawn and rendered (media/index.py)
POSTER_RENDER = {'key', 'life', 'manual', 'prod', 'world'}
POSTER_NO_PRODUCT = {'life-door'}                              # pictures known to show no product (door frames 1988 / 2026)
POSTER_PRODUCT = {'cards-table'}                               # the one picture of the life cards with the product on the table
FILMS_DIR = os.path.join(LAUNCH, 'studio', 'films')            # edit lists: <film>.json with its cuts, exports.json
POSTERS_DIR = os.path.join(LAUNCH, 'posters')                  # posters/<series>/posters.json

# the sentences as they are posted (facts.md, 每件物料必须带有的说明); a message about a missing notice quotes them
STANDARD = {
    'zh': {'render': '产品图为三维渲染，外观与规格以实物为准。', 'ai': '人物与场景由人工智能生成。（没有人物时：含人工智能生成内容。）',
           'adcard': '剧情画面连同其中的产品由人工智能生成，外观以实物为准。',
           'nintendo': 'Game Boy Advance 与 GBA SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。',
           'anthropic': 'Claude Code 是 Anthropic 的商标，此处仅说明可配合使用的软件；本产品与 Anthropic 没有关联。'},
    'en': {'render': 'Product shown as a 3D rendering. Appearance and specifications may change.',
           'ai': 'People and scenes were generated with AI. (without people: Contains AI-generated content.)',
           'people': 'People and scenes were generated with AI. (with a scene film: Contains AI-generated people.)',
           'adcard': 'The scenes, including the product in them, were generated with AI. Appearance may differ.',
           'nintendo': 'Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo ... ANet Card is not affiliated with, sponsored or endorsed by Nintendo.',
           'anthropic': 'Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.'},
}
# how a check knows them: the standard sentences and no other wording, with a full stop or a semicolon between two halves
NOTICE = {
    'zh': {'render': (r'产品图为三维渲染[，。；]\s*外观与规格以实物为准',), 'ai': (r'含人工智能生成内容|人物与场景由人工智能生成|连同其中的产品由人工智能生成',),
           'adcard': (r'剧情画面连同其中的产品由人工智能生成[，。；]\s*外观以实物为准',),
           'nintendo': (r'任天堂的商标', r'没有关联'), 'anthropic': (r'Anthropic\s*的商标',)},
    'en': {'render': (r'product shown as a 3D rendering[.;]\s*appearance and specifications may change',),
           'ai': (r'\bcontains AI-generated (?:content|people)\b|\bpeople and scenes were generated with AI\b|\bincluding the product in them, were generated with AI\b',),
           'people': (r'\bcontains AI-generated people\b|\bpeople and scenes were generated with AI\b',),
           'adcard': (r'the scenes, including the product in them, were generated with AI[.;]\s*appearance may differ',),
           'nintendo': (r'trademarks? of Nintendo', r'not affiliated'), 'anthropic': (r'trademark of Anthropic',)},
}
# one match = one notice, in the old wording too: what is found twice in one item is an error
ONCE = {
    'zh': {'render notice': r'外观与规格以实物为准', 'AI notice': r'含人工智能生成内容|(?:^|[。；\n])[^。；\n]{0,30}(?<!其中的产品)由人工智能生成(?=[，。；\n]|$)',
           'scene-film notice': r'连同其中的产品由人工智能生成', 'Nintendo line': r'任天堂的商标', 'Anthropic line': r'Anthropic\s*的商标',
           'notice on speech to text': r'语音成文需要联网'},
    'en': {'render notice': r'appearance and specifications (?:may change|are subject to change)',
           'AI notice': r'\bcontains AI-generated (?:content|people)\b|(?:^|[.;\n])(?![^.;\n]*including the product)[^.;\n]{0,80}\bgenerated (?:with|by) AI(?=[,.;\n]|$)',
           'scene-film notice': r'including the product in them, were generated', 'Nintendo line': r'trademarks? of Nintendo',
           'Anthropic line': r'trademarks? of Anthropic', 'notice on speech to text': r'speech to text needs a network connection'},
}
PEOPLE = re.compile(r'ad-|(save|first|slow|night)-\d|(key|life|world)-|thumb-(save|first|slow|night|getthere|nanspie)-')      # assets with generated people, the same rule as in plan/make.py
SOURCE_NAME = re.compile(r'\b[\w/-]+\.(js|mjs|py|json|md|rst|html|css)\b')          # not in a note: the person who posts has no use for it
# notices as they are found in a posted text, under the names of the labels in plan/calendar.json
FOUND = {label: '|'.join(NOTICE[lg][k][0] for lg in LANGS if k in NOTICE[lg])
         for label, k in (('ai', 'ai'), ('render', 'render'), ('gba', 'nintendo'), ('ai-people', 'people'), ('ai-product', 'adcard'))}
SOFT = set()                                                   # (lang, notice) pairs reported as warnings instead of errors
# facts.md, 不写进公开文件的内容: no cost, margin, supplier or sourcing judgements, open commercial decisions, anywhere in a file
INTERNAL = {'zh': re.compile(r'成本|毛利|单位贡献|盈亏|供应商|报价|采购难度|库存有限|替代件|认证费用|法律主体|价格是否维持'),
            'en': re.compile(r'\b(new[- ]old[- ]stock|stock (of [a-z ]+ )?is limited|limited stock|unit cost|below cost|gross margin|'
                             r'contribution margin|supplier quotes?|sourcing risk|certification fees?|legal entity)\b', re.I)}
NINTENDO = re.compile(r'GBA|Game\s*Boy|任天堂|Nintendo', re.I)
THIRD = re.compile(r'GBA|Game\s*Boy|任天堂|Nintendo|Claude|Anthropic|Bluetooth|蓝牙|Playdate|Braun', re.I)
CLAUDE = re.compile(r'Claude')


def quoted_after(words):
    """The terms facts.md quotes directly after one of these words: 不再出现“开发中”“开发阶段” gives 开发中 and 开发阶段."""
    text = open(FACTS, encoding='utf-8').read() if os.path.exists(FACTS) else ''
    return [q for m in re.finditer(f'(?:{words})((?:“[^”\\n]+”)+)', text) for q in re.findall('“([^”]+)”', m[1])]


# What a text may no longer say: [(pattern, reason)], for the head and the text of every item, in both languages. plan/check.py reads the files of the
# plan with the same list. The English patterns are ASCII, so that a word directly beside Chinese characters is found as well.
FINISHED = 'the product is finished and in mass production (facts.md, 发布阶段)'
PRICE_ANSWER = {'zh': '价格在开放购买时公布，等候名单会先收到。', 'en': 'The price will be announced when orders open. The waiting list hears it first.'}      # to somebody who asks
PROTOTYPE = re.compile(r'\bprototyp\w*', re.I | re.A)            # allowed inside a quoted name, see NAMED
STAGE = [
    (re.compile(r'(?:目前)?处于开发(?:阶段|中)?|开发阶段|开发中(?!心)|(?:还|仍|仍然|尚)在(?:开发(?!者)|设计)|目前处于|样机(?:阶段)?|样件|原型机|(?:没有?|未)打样|尚未制作|还没有?做出来|'
                r'尚未做出|(?:没有|尚无)实物|计划价|已实现|已设计|待实测' + ''.join('|' + re.escape(q) for q in quoted_after('不再出现'))), FINISHED),
    (re.compile(r"\b(?:in|under) (?:active |early )?development\b|\bdevelopment stage\b|\bstage of development\b|"
                r"(?:\bnot|n[’']t|\bnothing(?: here)? has|\bnone of it is) (?:yet )?(?:been )?built\b(?: yet\b)?(?! (?:for|to|in|into|on|around|by|with|from|as)\b)|"
                r"\bbuilt yet\b|\byet to be built\b|\bplanned price\b|(?<!still )(?<!at )(?<!to )\b(?:works?|runs?) today\b|\bstill to do(?= ?:)|"
                r"\bwhere (?:we are\b(?! going)|(?:things|the work|ANet Card) stands?\b(?! still)|it stands(?=,))|\bno finished (?:unit|card)s?\b|"
                r"\bno photographs? (?:yet|of (?:it|the (?:finished )?card|ANet Card))\b", re.I | re.A), FINISHED),
    (PROTOTYPE, FINISHED + '; the word stands only in a quoted name of a standard or of a third-party page'),
    (re.compile(r'has not been authori[sz]ed(?:[^\n]{0,240}?until authori[sz]ation is obtained)?|may not be,? offered for sale|until authori[sz]ation is obtained|47 CFR 2\.803|'
                r'\bFCC (?:notice|line|statement|disclosure)|FCC ?(?:声明|说明|未授权)', re.I | re.A),
     'the device has its FCC authorization: the sentence goes, with every rule about it'),
    (re.compile(r'认证[^。；\n]{0,8}(?:没有做|没做|未做|尚未|还没有)|(?:没有|尚未|未)(?:做|取得|通过|获得)[^。；，\n]{0,8}认证|'
                r'\bno (?:radio|safety)[^.\n]{0,24}\b(?:authori[sz]ation|certification)|\bnot yet: (?:radio )?(?:certifi|authori[sz])\w+', re.I | re.A),
     'FCC authorization, RoHS and CCC are in hand (facts.md)'),
    (re.compile(r'(?<![A-Za-z0-9-])CE(?![A-Za-z0-9-])|CMIIT|SRRC|型号核准|UKCA|Declaration of Conformity|符合性声明'), 'not confirmed: CE and CMIIT are not mentioned (facts.md)'),
    (re.compile(r'\bFCC ?ID\b|工厂代码|\bfactory code\b', re.I | re.A), 'no number of a certificate is known: write none (facts.md)'),
    (re.compile(r'(?:价格|售价|定价)[^。；\n]{0,14}(?:没有定|没定|未定|待定|待公布|尚未确定|没有确定|没有公布|未公布)|(?:海外|国内|美元|人民币)的?(?:价格|售价|定价)|'
                r'\bprices? (?:is |are |has |have |was |still |yet )*(?:TB[AD]\b|to be (?:announced|confirmed|decided|set)|undecided|open\b(?! source)|not (?:yet |been )*(?:set|fixed|decided|final|announced))|'
                r'\bno (?:definite |final |fixed )?price yet\b|\bprice in China\b', re.I | re.A),
     f'no text names a price, and none remarks that it is open (facts.md, 产品); who asks gets the answer “{PRICE_ANSWER["zh"]}” / “{PRICE_ANSWER["en"]}”'),
    (re.compile(r'\bgates? [ESKC]\b|闸门 ?[ESKC](?![A-Za-z])|(?<![A-Za-z])[ESKC] ?闸门', re.A), 'the gates of the plan are P (photographs done), D (first showing), O (orders open), L (first deliveries)'),
]
# a name in quotation marks (two words at least, not a sentence about ourselves), the title or the address of somebody else's page
OWN = r'(?:card\.agentnetwork\.org\.cn|anetresearch\.github\.io|github\.com/ANetResearch)'
NAMED = re.compile(r'“(?![^”\n]*\b(?:[Oo]ur|[Ww]e)\b)[^”\n]{0,60}\s[^”\n]{0,60}”|(?<![\w"])"(?=\S)(?![^"\n]*\b(?:[Oo]ur|[Ww]e)\b)[^"\n]{0,40}\s[^"\n]{0,40}"(?!\w)|《[^》\n]{2,60}》|'
                   r'\[[^\]\n]{2,90}\]\((?!https?://(?:www\.)?' + OWN + r')https?://[^)\n]+\)|https?://(?!(?:www\.)?' + OWN + r')\S+')
# phrases that usually belong to the stages before, and statements that facts.md has overtaken: warnings, somebody has to look at the sentence
INVITE = '“加入等候名单，第一时间知道最新消息。” / “Join the waiting list and be the first to know.”'          # how a call to the waiting list sounds: it says what is in it for the reader
HINT = [
    (re.compile(r'上一代|\bprevious[- ](?:generation|board)|\bV3 board\b', re.I | re.A), 'the previous board is no subject of the campaign any more'),
    (re.compile(r'买不到|尚未开售|没有日期|\bno date\b|\bcan be backed\b', re.I | re.A), 'write an invitation instead: ' + INVITE),
    (re.compile(r'此前每月至多|\bwe write when orders open\b', re.I | re.A), 'how often we write is no reason to join; write an invitation instead: ' + INVITE),
    (re.compile(r'(?:没有?|未)(?:实测|测过|量过)|暂不给数字|\b(?:not|n[’\']t) (?:yet )?(?:been )?measured\b|\bunmeasured\b', re.I | re.A), 'what has no figure is left out, without an explanation'),
    (re.compile(r'做到了(?:什么|哪一步)|没做到(?:什么|的)|正在(?:开发(?!者)|设计)|\bstill to do\b(?! ?:)|\bwhat (?:works|got done)[^.\n]{0,20}\bnot\b', re.I | re.A), 'an account of the progress: the piece gets a new subject'),
    (re.compile(r'FCC ?认证|\bFCC[- ](?:certified|approved)\b', re.I | re.A), 'facts.md says “FCC 授权”, in English “FCC authorization”'),
    (re.compile(r'(?:没有|不运行)游戏(?!机|手柄)|(?:不能|不可以)玩游戏|玩游戏吗？\s*(?:不|没)|\b(?:has|have|runs?|plays?) no games?\b|\bnot (?:run|play|have) (?:any )?games?\b', re.I | re.A),
     'a small game ships with the card (facts.md, 发布阶段)'),
    (re.compile(r'(?:只|仅)(?:支持|认|识别|能识别|懂)[^。；\n]{0,6}中文(?![、和与])|\b(?:(?:works?|speech is) (?:for |in )?|handles? )Chinese\b(?!,? (?:and )?(?:English|French|Spanish))|\bChinese only\b|'
                r'\bnot understand English\b|\bEnglish(?:, French and Spanish)? (?:is|are|is(?: not|n[’\']t)) (?:in development|verified|yet|supported yet|coming)', re.I | re.A),
     'speech to text works in Chinese, English, French and Spanish (facts.md, 语音与录音)'),
]
# Kindred is named together with its two conditions (facts.md, 卡片之间): both people agree first; recordings and the diary are never exchanged
KINDRED = {'zh': (r'Kindred|卡[^。\n]{0,10}贴在一起', r'双方[^。；\n]{0,10}(?:同意|点头|答应)|都(?:同意|点头|答应)', r'(?:录音|日记)[^。；\n]{0,16}不|不[^。；\n]{0,12}(?:录音|日记)'),
           'en': (r'\bKindred\b', r'\bboth\b[^.\n]{0,60}\b(?:agree|say yes|accept|confirm)|\b(?:agree|say yes)\b[^.\n]{0,30}\bboth\b',
                  r'\b(?:recordings?|diary)\b[^.\n]{0,80}\bnever\b|\bnever\b[^.\n]{0,80}\b(?:recordings?|diary)\b')}

# fixed lists; facts.md adds its own terms (see facts_terms)
BANNED = {
    'zh': [
        '掌机', '游戏机', '游戏系统', '游戏主机', '游戏设备', '任天堂授权', '任天堂官方', '官方授权', '授权款', '联名', '可以运行游戏', '兼容游戏',
        '碰一碰', '灵魂融合', '贴贴',
        '全部在本地', '离线语音', '数据不离开设备', '加密保存', '本地运行', '完全本地', '记住你', '越来越懂你', '懂你',
        '实拍', '开箱', '上手', '自动批准', '开源固件', '固件开源', '防走失', '陪护', '认知改善', '预防老年痴呆',
        '蓝牙', 'Bluetooth',
        '最佳', '最好', '最强', '最高级', '最先进', '最便宜', '国家级', '首款', '唯一', '顶级', '极致', '全网', '史上', '独家', '无敌', '100%',
        '限量', '限时', '预售', '首发价', '早鸟', '抢购', '秒杀', '售罄', '现货', '发货', '上市时间', '原价', '折扣', '优惠',
        '平价', '低价', '亲民', '性价比', '实惠', '划算',
        '家人们', '宝子', '绝绝子', '姐妹们', '集美', 'yyds', '闭眼入', '冲鸭', '天花板', '神器', '黑科技', '颠覆', '革命性', '划时代',
        '温馨', '美好', '感动', '治愈',
    ],
    'en': [
        'handheld', 'console', 'game device', 'gaming device', 'game system', 'play games', 'runs games', 'Nintendo-licensed',
        'officially licensed', 'licensed by Nintendo', 'offline voice', 'fully local', 'never leaves', 'stays on your device',
        'encrypted', 'remembers you', 'gets to know you', 'unboxing', 'hands-on', 'real photo', 'auto-approve', 'automatically approve',
        'open-source firmware', 'open source firmware', 'best-in-class', "world's first", 'revolutionary', 'game-changing',
        'game changer', 'the best', 'limited edition', 'sold out', 'hurry', 'last chance', 'early bird', 'Bluetooth',
        'heartwarming', 'magical', 'unleash', 'supercharge', 'seamless', 'error-free', 'flawless',
        'affordable', 'affordably', 'inexpensive', 'low-cost', 'budget-friendly', 'good value', 'planned price', 'price tag', 'price range',
    ],
}
ABSOLUTE = {'zh': [re.compile(r'第一(?!时间|[次颗个天年句步页条行张遍声件回位口份种段批代下趟首辆道笔封双部场台盘把只间站排层块届])'), re.compile(r'最(?!新消息|[后近初先终早])')],
            'en': [re.compile(r'\b(best|first-ever|only one|number one|#1)\b', re.I)]}
AMOUNT = r'\d(?:[\d.,]*\d)?'
PRICE = {'zh': re.compile(r'(?:US\$|HK\$|[¥￥$€£]|USD|CNY|RMB|EUR|GBP)\s*' + AMOUNT + '|' + AMOUNT + r'\s*(?:万|千|百)?(?:元(?![旦月宵素年器件])|块钱|美元|美金|欧元|英镑|USD|RMB|CNY)|'
                          r'三十九(?:块|元|美元|点九)|四十(?:美元|美金)|(?<![\d.])39[.,]9\d?(?!\d)', re.I),
         'en': re.compile(r'(?:US\$|HK\$|[¥￥$€£]|USD|CNY|RMB|EUR|GBP|CAD|AUD)\s*' + AMOUNT + '|' + AMOUNT + r'\s*(?:US dollars|dollars|euros|yuan|USD|EUR|RMB|CNY)\b|'
                          r'\b(?:ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)(?:-[a-z]+)? (?:US )?dollars\b|(?<![\d.])39[.,]9\d?(?!\d)', re.I)}
STYLE = {
    'zh': [(re.compile(r'不是[^。！？\n]{0,24}?而是'), '“不是……而是……”句式'), (re.compile(r'赋能|打造|助力|沉浸式|满满|氛围感|仪式感|宝藏|神仙|种草|安利|狠狠|谁懂|破防|陪伴|守护|温暖|珍贵|意义非凡'), '空泛或营销用语'),
           (re.compile(r'[~～]'), '波浪号'), (re.compile(r'？{2,}|。{2,}'), '重复标点')],
    'en': [(re.compile(r"\bnot (just|only) [^.]{0,40}\bbut\b", re.I), '"not just X but Y"'),
           (re.compile(r'\b(elevate|empower|delve|game-?changer|journey|unlock|cherish|treasured?|precious)\b', re.I), 'empty or advertising word')],
}
EXCLAIM = re.compile(r'[!！]')
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B50\u2B55\u231A\u231B\u23E9-\u23F3\uFE0F\U0001F1E6-\U0001F1FF]')
SMALL = re.compile('|'.join(rx for d in ONCE.values() for rx in d.values()) + r'|三维渲染|虚构|商标|没有关联|以实物为准|后期制作|联网|示例|^广告|^[#＃]|3D rendering|fictional|do(?:es)? not exist|trademark|affiliated|'
                   r'may (?:change|differ)|post-production|network connection|^Examples?\b', re.I)            # small print: what may stand beside a notice
URL = re.compile(r'https?://\S+')
HOME = {'zh': 'https://card.agentnetwork.org.cn/', 'en': 'https://card.agentnetwork.org.cn/en/'}      # the product page; pictures and films print card.agentnetwork.org.cn
LINK = re.compile(r'(?:https?://)?(?:www\.)?' + OWN + r'[^\s)\]}>"”’」》，。；、）】]*', re.I)
WAITING = re.compile(r'waiting list|等候名单', re.I)
CALL = {'zh': '“加入等候名单”', 'en': '“Join the waiting list”'}                                          # what the product page is for
CAMPAIGN = re.compile(r'https://anetresearch\.github\.io/ANetCardPCB/launch/(?:en/)?')
FOR_CAMPAIGN = re.compile(r'人生卡片|做卡|下载|说明书|life cards?|card maker|download|press kit|booklet', re.I)     # what the campaign page is for


def facts_terms():
    """Terms facts.md forbids: quoted terms in lines that say 不得 / 不使用 / 不可以, the list after 不得称为 / 不可以说, quotes directly after 不说.
    What the list STAGE knows is left to it."""
    out = set(quoted_after('不说'))
    if not os.path.exists(FACTS):
        return out
    for line in open(FACTS, encoding='utf-8'):
        if not re.search(r'不得|不可以|不使用|不称为', line):
            continue
        for m in re.finditer(r'不得称为([^。|]+)', line):
            out.update(x.strip() for x in re.split(r'[、，,]', m[1]) if x.strip())
        for m in re.finditer(r'不可以说：([^\n]+)', line):
            for x in re.split(r'[、；;]', m[1]):
                x = x.strip(' 。“”')
                x = re.sub(r'等.*$', '', x)
                if 1 < len(x) <= 12:
                    out.add(x)
        if re.search(r'不得宣传|不使用|不得出现|不得提及', line):
            out.update(q for q in re.findall(r'“([^”]{2,14})”', line))
    # plain words in a forbidden list, and facts that may be said (“目前没有‘只存不传’的开关”)
    out = {t.strip('“”‘’ ') for t in out} - {'合作', '只存不传'}
    return {t for t in out if t and not re.search(r'[A-Za-z]{2,}\s[A-Za-z]', t) and not stage(t)}


def strings(head, body):
    """[(place, text)]: every value of the head of an item, and its text."""
    values = [(k, x) for k, v in head.items() for x in (v if isinstance(v, list) else [v])]
    return [(k, str(x)) for k, x in values if x not in (None, '') and not isinstance(x, bool)] + [('text', body)]


def flat(text):
    """No-break spaces as spaces: “USD 39.90” and “in development” are found however they are set. The length stays the same."""
    return text.replace('\u00a0', ' ').replace('\u202f', ' ')


def stage(text):
    """[(words, reason)]: what a text still says of the stages that are over, and of certificates or prices it must not name (list STAGE)."""
    text = flat(text)
    bare = NAMED.sub(lambda m: ' ' * len(m[0]), text)
    return [(' '.join(m[0].split()), why) for rx, why in STAGE for m in rx.finditer(bare if rx is PROTOTYPE else text)]


def hints(text):
    """[(words, reason)]: phrases that usually belong to the stages before; somebody has to look at the sentence (list HINT)."""
    return [(' '.join(m[0].split()), why) for rx, why in HINT for m in rx.finditer(flat(text))]


def prices(text, lang):
    """The prices a text names: every one is an error. The field “[price]” is none."""
    return [m[0] for m in PRICE[lang].finditer(flat(text))]


def links(text, lang=None):
    """[(link, reason)]: links to pages of ours that lead to the wrong place or carry parameters; without a language only what holds for both."""
    out = []
    for u in (m[0].rstrip('.,;:!?*_`\'') for m in LINK.finditer(text)):
        low = u.lower()
        if re.search(r'anetresearch\.github\.io/anetcardpcb/card(?![\w-])', low):
            out.append((u.split('?')[0], f'the old address of the product page, which is {HOME[lang] if lang else HOME["en"] + " or " + HOME["zh"]}'))
        elif '?' in u and ('github.com/' not in low or 'utm_' in low):
            out.append((u, 'links to pages of ours carry no parameters'))
        elif lang and 'card.agentnetwork.org.cn' in low and u != HOME[lang] and low.rstrip('/') not in ('card.agentnetwork.org.cn', HOME[lang][8:-1]):      # as a link in full, in a text also bare
            out.append((u, f'{"an English" if lang == "en" else "a Chinese"} text leads to {HOME[lang]}'))
        elif lang == 'en' and re.search(r'anetresearch\.github\.io/anetcardpcb/launch(?:/|$)', low) and '/launch/en/' not in low:
            out.append((u, 'an English text leads to the English half of the campaign page, …/launch/en/'))
    return out + [(u, 'no counting parameters') for u in URL.findall(text) if 'utm_' in u.lower() and not LINK.match(u)]


def twice(text, lang):
    """[(notice, times)]: the notices that stand more than once in a piece."""
    found = [(what, sum(1 for _ in re.finditer(rx, flat(text), re.I))) for what, rx in ONCE[lang].items()]
    return [(what, n) for what, n in found if n > 1]


def buried(text, lang):
    """The words that go on after a notice although they are no notice: notices stand at the end of a text (or of the part that carries them)."""
    for _, part in sections(flat(text)):
        m = re.search('|'.join(NOTICE[lang][k][0] for k in ('render', 'ai', 'adcard')), part, re.I)
        rest = re.sub(r'^[^。！？；.!?;\n]*[。！？；.!?;]?', '', part[m.end():]) if m else ''                      # after the sentence of the notice
        rest = re.split(r'[^\n]*\{leave_url\}', rest)[0]                                              # the foot of a mail comes after everything
        more = [x.strip() for x in re.split(r'(?<=[。！？；.!?;])\s*|\n+', rest) if len(x.strip()) > 1 and not SMALL.search(x)]
        if sum(map(len, more)) > (24 if lang == 'zh' else 60):
            return more[0]
    return ''


def width_x(text):
    """X's weighted length: URLs 23, code points outside the light ranges 2."""
    n = 0
    for u in URL.findall(text):
        n += 23
    text = URL.sub('', text)
    for ch in text:
        c = ord(ch)
        n += 1 if (c <= 4351 or 8192 <= c <= 8205 or 8208 <= c <= 8223 or 8242 <= c <= 8247) else 2
    return n


def length(text, how):
    text = unicodedata.normalize('NFC', text)
    if how == 'x-weighted':
        return width_x(text)
    if how == 'words':
        return len(text.split())
    return len(text)


def per_lang(v, lang):
    return v.get(lang, v.get('zh')) if isinstance(v, dict) else v


def parse(path):
    raw = open(path, encoding='utf-8').read().replace('\r\n', '\n')
    m = re.match(r'---\n(.*?)\n---\n?(.*)\Z', raw, re.S)
    if not m:
        raise ValueError('no YAML head between --- lines')
    head = yaml.safe_load(m[1]) or {}
    if not isinstance(head, dict):
        raise ValueError('YAML head is not a mapping')
    return head, m[2].strip('\n')


def sections(body):
    """Split at lines `## name`; returns [(name, text)], the text before the first header has the name ''."""
    out, name, buf = [], '', []
    for line in body.split('\n'):
        m = re.match(r'##\s+(.+?)\s*$', line)
        if m and not line.startswith('###'):
            out.append((name, '\n'.join(buf).strip()))
            name, buf = m[1], []
        else:
            buf.append(line)
    out.append((name, '\n'.join(buf).strip()))
    return [(n, t) for n, t in out if n or t]


def part_limit(parts, name):
    """Limit of the part key that matches a section name best (exact, then as first or last word; longest wins)."""
    best, size = None, -1
    for key, lim in parts.items():
        for alt in key.split('|'):
            if alt == '*' and size < 0:
                best, size = (key, lim), 0
            elif name == alt or name.startswith(alt + ' ') or name.endswith(' ' + alt):
                if len(alt) > size:
                    best, size = (key, lim), len(alt)
    return best


def has(text, pats):
    return all(re.search(p, flat(text), re.I) for p in pats)


class Report:
    def __init__(self):
        self.err, self.warn = [], []

    def e(self, where, msg):
        self.err.append(f'{where}: {msg}')

    def w(self, where, msg):
        self.warn.append(f'{where}: {msg}')


def asset_flags(aid, manifest):
    """(ai, render, scene film with a card drawn by the video model) for one asset id: what the row of the manifest says, else what follows from the id.
    A scene film needs no render notice of its own, its one sentence covers the closing picture too."""
    ai = render = scene = False
    m = FILM_RE.fullmatch(aid)
    if m and (m['film'] in FILM_CUTS or m['film'].startswith('ad-')):
        scene = m['film'].startswith('ad-')
        ai, render = m['film'] in FILM_AI or scene, not scene
    elif POSTER_RE.fullmatch(aid):
        m = POSTER_RE.fullmatch(aid)
        name = f"{m['series']}-{m['name']}"
        ai, render = m['series'] in POSTER_AI, name in POSTER_PRODUCT or m['series'] in POSTER_RENDER and name not in POSTER_NO_PRODUCT
    elif COVER_RE.fullmatch(aid):                                # posters/world/covers.js: the board is a rendering, the bicycle and the pixel road show no product
        ai, render = not re.search(r'-(inside|board)-', aid), not re.search(r'-(first|pixel|getthere|nanspie)-', aid)
    row = next((r for r in manifest.get('films', []) + manifest.get('posters', []) if r.get('id') == aid), {}) if manifest else {}
    return bool(row.get('ai', ai)), bool(row.get('render', render)), bool(row.get('model_card', scene))


def planned():
    """What the studio plans before media/manifest.json exists: {film: {cut: {(lang, ratio)} or None}}, {poster id}, {prod alias}."""
    films, posters = {}, set()
    exports = {}
    p = os.path.join(FILMS_DIR, 'exports.json')
    if os.path.exists(p):
        for f, v in json.load(open(p, encoding='utf-8')).items():
            rows = v if isinstance(v, list) else [v]
            exports[f] = {(lg, r) for row in rows for lg in row.get('langs', []) for r in row.get('ratios', [])}
    if os.path.isdir(FILMS_DIR):
        for fn in os.listdir(FILMS_DIR):
            if fn.endswith('.json') and fn not in ('exports.json', 'dialogue.json'):
                try:
                    d = json.load(open(os.path.join(FILMS_DIR, fn), encoding='utf-8'))
                except ValueError:
                    continue
                if isinstance(d, dict) and isinstance(d.get('cuts'), dict):
                    films[fn[:-5]] = {c: exports.get(fn[:-5]) for c in d['cuts']}
    if os.path.isdir(POSTERS_DIR):
        for s in os.listdir(POSTERS_DIR):
            for name in ('posters.json', 'covers.json'):
                p = os.path.join(POSTERS_DIR, s, name)
                if not os.path.exists(p):
                    continue
                try:
                    d = json.load(open(p, encoding='utf-8'))
                except ValueError:
                    continue
                for it in (d.get('items', []) if isinstance(d, dict) else d):
                    for lg in it.get('langs', []):
                        for r in it.get('ratios', []):
                            posters.add(f"{it['id']}-{lg}-{r}")
    return films, posters


def check_asset(aid, lang, where, rep, manifest, strict, known, plan):
    m = FILM_RE.fullmatch(aid)
    if m and not (m['film'] in FILM_CUTS or m['film'].startswith('ad-')):
        m = None                                                 # a poster such as cards-06-zh-3x4 or life-1995-zh-1x1
    if m:
        f, cut = m['film'], m['cut']
        if f.startswith('ad-'):
            if f not in ADS['zh'] | ADS['en']:                   # every ad exists with Chinese and English subtitles
                rep.e(where, f'unknown ad film {f}')
            if cut not in AD_CUTS:
                rep.e(where, f'{aid}: ad cuts are {sorted(AD_CUTS)} (SCHEMA.md, films/make_ads.py)')
        elif cut not in FILM_CUTS[f]:
            rep.e(where, f'{aid}: cut {cut} is not one of {sorted(FILM_CUTS[f])}')
    elif not (POSTER_RE.fullmatch(aid) or COVER_RE.fullmatch(aid)):
        rep.e(where, f'asset id {aid!r} matches neither <film>-<cut>-<lang>-<ratio> nor <series>-<name>-<lang>-<ratio> nor a cover')
        return
    g = (m or POSTER_RE.fullmatch(aid) or COVER_RE.fullmatch(aid))['lang']
    if g != lang:
        rep.w(where, f'{aid}: asset language {g} in a {lang} item')
    if known is not None:
        if aid not in known:
            (rep.e if strict else rep.w)(where, f'{aid} is not (yet) in media/manifest.json')
        return
    films, posters = plan
    if m:
        cuts = films.get(m['film'])
        if cuts is None:
            rep.w(where, f'{aid}: no edit list studio/films/{m["film"]}.json yet')
        elif m['cut'] not in cuts:
            rep.w(where, f'{aid}: studio/films/{m["film"]}.json has no cut {m["cut"]} (cuts {sorted(cuts)})')
        elif cuts[m['cut']] is not None and (m['lang'], m['ratio']) not in cuts[m['cut']]:
            rep.w(where, f'{aid}: studio/films/exports.json plans no {m["lang"]} {m["ratio"]} for {m["film"]}')
    elif aid not in posters:
        pm = POSTER_RE.fullmatch(aid)
        rep.w(where, f'{aid}: no such poster in posters/{"product" if pm["series"] == "prod" else pm["series"]}/posters.json yet (to be made)')


def check_words(text, lang, where, rep, terms, headers_free):
    probe = text
    if headers_free:                                             # questions of a reply library are the readers' words
        probe = '\n'.join(l for l in text.split('\n') if not l.startswith('## '))
    probe_l = probe.lower()
    for t in sorted(terms):
        if (t.lower() in probe_l) if lang == 'en' else (t in probe):
            rep.e(where, f'banned term “{t}”')
    for rx in ABSOLUTE[lang]:
        for m in rx.finditer(probe):
            s = probe[max(0, m.start() - 6):m.end() + 6].replace('\n', ' ')
            rep.e(where, f'absolute term “{m[0]}” in “{s}”')
    if EXCLAIM.search(probe):
        rep.e(where, 'exclamation mark')
    if EMOJI.search(probe):
        rep.e(where, 'emoji or pictograph')
    for rx, what in STYLE[lang]:
        for m in rx.finditer(probe):
            rep.w(where, f'style: {what} “{m[0]}”')


def check_whole(places, lang, where, rep):
    """Rules for the head and the text together: stage of the product, certificates, prices, links. One message per reason, with the words and their places."""
    said, maybe = {}, {}
    for place, text in places:
        for w, why in stage(text):
            said.setdefault(why, {}).setdefault(w.lower(), [w]).append(place)
        for w, why in hints(text):
            maybe.setdefault(why, []).append(w)
        for p in prices(text, lang):
            rep.e(where, f'price “{p}” in the {place}: no text names one; who asks gets the answer “{PRICE_ANSWER[lang]}”')
        for u, why in links(text, lang if place in ('link', 'cta', 'text') else None):
            rep.e(where, f'{u} in the {place}: {why}')
    for why, words in said.items():
        rep.e(where, ', '.join(f'“{w[:40]}{"…" * (len(w) > 40)}” ({", ".join(p + (f" ×{at.count(p)}" if at.count(p) > 1 else "") for p in dict.fromkeys(at))})'
                               for w, *at in words.values()) + f': {why}')
    for why, words in maybe.items():
        rep.w(where, f'look again at {", ".join(f"“{w}”" for w in dict.fromkeys(words))}: {why}')


def check_notices(text, need, lang, where, rep):
    for k in need:
        if not has(text, NOTICE[lang][k]):
            label = {'render': 'render notice', 'ai': 'AI notice', 'adcard': 'notice for a scene film (the video model drew the card in it)', 'people': 'notice on generated people',
                     'nintendo': 'Nintendo trademark line', 'anthropic': 'Anthropic trademark line'}[k]
            (rep.w if (lang, k) in SOFT else rep.e)(where, f'missing {label}: {STANDARD[lang][k]}')


def check_once(text, lang, where, rep):
    """A notice stands once in a piece, and at its end."""
    for what, n in twice(text, lang):
        rep.e(where, f'{what} stands {n} times: once per piece, at the end')
    after = buried(text, lang)
    if after:
        rep.w(where, f'the text goes on after a notice (“{after[:40]}”): notices stand at the end')


def plain(text):
    """Text as read: without Markdown marks (headings, emphasis, bullets of lists) and without line breaks."""
    out = []
    for line in text.split('\n'):
        line = re.sub(r'^\s*(#{1,6}\s+|[-*>]\s+|\d+[.)]\s+)', '', line)
        out.append(re.sub(r'[*_`]', '', line).strip())
    return re.sub(r' {2,}', ' ', ''.join(out))


def build(langs, strict=False, listing=False):
    rep = Report()
    channels = json.load(open(os.path.join(HERE, 'channels.json'), encoding='utf-8'))
    channels = {k: v for k, v in channels.items() if not k.startswith('_')}
    manifest = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else None
    known = None if manifest is None else {r['id'] for r in manifest.get('films', []) + manifest.get('posters', [])}
    terms = {'zh': set(BANNED['zh']) | facts_terms(), 'en': set(BANNED['en'])}
    plan = planned() if manifest is None else None
    items, seen = [], {}
    for lang in LANGS:
        folder = os.path.join(HERE, lang)
        if not os.path.isdir(folder):
            continue
        for fn in sorted(os.listdir(folder)):
            check = lang in langs
            r = rep if check else Report()
            if fn.upper().startswith('README') or fn.startswith('.') or os.path.isdir(os.path.join(folder, fn)):
                continue
            if not fn.endswith('.md'):
                r.w(f'{lang}/{fn}', 'not a .md file: not read, not in copy.json')
                continue
            where = f'{lang}/{fn}'
            w0 = len(r.warn)
            try:
                head, body = parse(os.path.join(folder, fn))
            except (ValueError, yaml.YAMLError) as ex:
                r.e(where, f'cannot read head: {ex}')
                continue
            for k, t in HEAD.items():
                v = head.get(k)
                if v is None and t in (str,) and k in ('title', 'note', 'cta', 'audience'):
                    head[k] = v = ''
                if v is None and t is list:
                    head[k] = v = []
                if not isinstance(v, t):
                    r.e(where, f'head “{k}” must be {t.__name__}, is {type(v).__name__}')
            extra = set(head) - set(HEAD) - {'series', 'order', 'seconds', 'lang', 'author', 'digest', 'day', 'source'}
            if extra:
                r.w(where, f'unknown head keys {sorted(extra)}')
            iid, ch = str(head.get('id', '')), str(head.get('channel', ''))
            fm = re.fullmatch(r'([a-z0-9]+)-(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md', fn)
            if not fm:
                r.e(where, 'file name must be <channel>-<nn>-<name>.md in lower case')
            elif iid != f'{lang}-{fm[1]}-{fm[2]}':
                r.e(where, f'id {iid!r} must be {lang}-{fm[1]}-{fm[2]} (from the file name)')
            if fm and ch != fm[1]:
                r.e(where, f'channel {ch!r} differs from the file name ({fm[1]})')
            if iid in seen:
                r.e(where, f'id {iid} also used by {seen[iid]}')
            seen[iid] = where
            c = channels.get(ch)
            if c is None:
                r.e(where, f'channel {ch!r} not in channels.json')
                continue
            if c['region'] != 'all' and (c['region'] == 'cn') != (lang == 'zh'):
                r.w(where, f'channel {ch} is a {c["region"]} channel')
            kind = head.get('kind')
            if kind not in KINDS:
                r.e(where, f'kind {kind!r} is not one of {sorted(KINDS)}')
            elif kind not in c.get('kinds', [kind]):
                r.w(where, f'kind {kind} is unusual for {ch} ({c.get("kinds")})')
            paid = head.get('paid') is True
            if c.get('paid_only') and not paid:
                r.e(where, f'{ch} items are paid: set paid: true')
            how = c.get('count', 'chars')
            title = str(head.get('title') or '')
            tmax = per_lang(c.get('title_max'), lang)
            if tmax == 0 and title:
                r.w(where, f'{ch} has no title field; the title is only for the library')
            elif tmax and length(title, 'chars') > tmax:
                r.e(where, f'title {length(title, "chars")} > {tmax} characters: {title}')
            elif tmax and not title:
                r.e(where, 'title is empty')
            tags = [str(t) for t in head.get('tags') or []]
            for t in tags:
                if t.startswith('#') or ' ' in t.strip():
                    r.e(where, f'tag {t!r}: without # and without spaces')
                if THIRD.search(t):
                    r.e(where, f'tag {t!r} names a third-party mark')
            tmx = c.get('tags_max')
            if tmx is not None and len(tags) > tmx:
                (r.w if tmx == 0 else r.e)(where, f'{len(tags)} tags > {tmx}')
            if c.get('tags_chars_max') and len(','.join(tags)) > c['tags_chars_max']:
                r.e(where, f'tags longer than {c["tags_chars_max"]} characters')
            posted = body
            if c.get('tags_in_body') and tags:
                posted = body + '\n\n' + ' '.join(c.get('tag_style', '#{tag}').format(tag=t) for t in tags)
            total = (title + '\n' + posted) if c.get('total_includes_title') else posted
            n = length(total, how)
            bmax, bmin = per_lang(c.get('body_max'), lang), per_lang(c.get('body_min'), lang)
            parts = c.get('parts') or {}
            secs = sections(body) if parts else []
            if not (c.get('thread_parts') and len(secs) > 1) and bmax and n > bmax:
                r.e(where, f'{n} > {bmax} ({how}) for the posted text')
            if bmin:
                main = body
                if c.get('body_min_part'):
                    alts = c['body_min_part'].split('|')
                    main = next((tx for nm, tx in sections(body) if nm in alts), body)
                n_min = length(plain(main), how)
                if n_min < bmin:
                    r.e(where, f'{n_min} < {bmin} ({how}, text without marks and line breaks{", part " + c["body_min_part"] if c.get("body_min_part") else ""}): too short for {ch}')
            plen = {}
            for name, text in secs:
                if not name:
                    continue
                pl = part_limit(parts, name)
                if pl is None:
                    r.w(where, f'part “{name}” has no limit in channels.json')
                    continue
                key, lim = pl
                lim = per_lang(lim, lang)
                k_how = 'words' if key.endswith('words') else how
                pn = length(text, k_how)
                plen[name] = pn
                if pn > lim:
                    r.e(where, f'part “{name}”: {pn} > {lim} ({k_how})')
            fold = c.get('fold_at')
            first = body.split('\n\n')[0]
            if fold and length(first, how) > fold:
                r.w(where, f'first paragraph {length(first, how)} characters: the feed shows only the first {fold}')
            # assets
            assets = [str(a) for a in head.get('assets') or []]
            for a in assets:
                check_asset(a, lang, where, r, manifest, strict, known, plan)
            need_ai = need_render = need_card = False
            for a in assets:
                ai, rd, mc = asset_flags(a, manifest)
                need_ai |= ai
                need_render |= rd
                need_card |= mc
                fm_, pm_ = FILM_RE.fullmatch(a), POSTER_RE.fullmatch(a)
                why = paid and next((w for k, w in {**UNPAID['all'], **UNPAID['cn' if lang == 'zh' else 'abroad']}.items() if a.startswith(k)), None)
                if why:
                    r.e(where, f'paid item uses {a}: {why} (plan/unpaid.json)')
                if paid and fm_ and (fm_['film'], fm_['cut']) in MARKED_CUTS:
                    r.e(where, f'paid item uses {a}: this cut shows third-party marks; use a paid cut without them ({fm_["film"]}-{fm_["cut"]}ad-…)')
                elif paid and pm_ and f"{pm_['series']}-{pm_['name']}" in MARKED_POSTERS:
                    r.e(where, f'paid item uses {a}: this poster prints third-party marks')
            ratio = c.get('ratio')
            if assets and ratio in RATIOS:
                m = FILM_RE.fullmatch(assets[0]) or POSTER_RE.fullmatch(assets[0])
                if m and m['ratio'] != ratio:
                    r.w(where, f'cover {assets[0]} is {m["ratio"]}, {ch} wants {ratio}')
            if not assets and ratio and kind in ('note', 'video'):
                r.w(where, 'no assets for a picture or film channel')
            link = str(head.get('link') or '')
            if link and not re.fullmatch(r'https://\S+', link):
                r.e(where, f'link {link!r} must be an https URL')
            cta = str(head.get('cta') or '')
            if WAITING.search(cta) and link != HOME[lang] and not links(link, lang):
                r.e(where, f'the call to action is the waiting list, so the link is {HOME[lang]}')
            if cta and not WAITING.search(cta) and link == HOME[lang]:
                r.w(where, f'the call to action for the product page is {CALL[lang]}, here “{cta}”')
            if CAMPAIGN.fullmatch(link) and ch != 'press' and not FOR_CAMPAIGN.search(body) and not any(a.startswith(('cards-', 'manual-')) for a in assets):
                r.w(where, f'the campaign page is for life cards, downloads and the press kit; everything else leads to {HOME[lang]} with the call {CALL[lang]}')
            # words and notices
            internal = set(c.get('internal_parts') or [])
            shown = posted
            if internal:
                shown = '\n\n'.join(f'## {nm}\n{tx}' if nm else tx for nm, tx in sections(posted) if nm not in internal)
            public = '\n'.join([title, shown, cta])
            check_words(public, lang, where, r, terms[lang], kind in ('reply', 'faq'))
            check_whole(strings(head, body), lang, where, r)
            name, *asked = KINDRED[lang]
            if re.search(name, shown) and not all(re.search(rx, shown, re.I) for rx in asked):
                r.w(where, 'names Kindred: say in the same text that both people agree first, and that recordings and the diary are never exchanged')
            if lang == 'en' and any('personal agent terminal' in t.lower() for t in [title] + [tx for nm, tx in secs if re.search(r'Headline|Tagline|Subtitle', nm)]):
                r.w(where, '“personal agent terminal” is no headline in a text for consumers (direction of the launch edition)')
            for m_ in INTERNAL[lang].finditer(open(os.path.join(folder, fn), encoding='utf-8').read()):
                r.e(where, f'internal business wording “{m_[0]}” (facts.md: not in public files; neutral example: 机身按 GBA 与 GBA SP 的原装按键件设计)')
            if paid and THIRD.search(public):
                r.e(where, f'paid item names a third-party mark: {THIRD.search(public)[0]}')
            need = []
            if need_render:
                need.append('render')
            if need_ai:
                need.append('ai')
            if need_card:
                need.append('adcard')
            if lang == 'en' and any(PEOPLE.match(a) for a in assets):
                need.append('people')
            if SOURCE_NAME.search(str(head.get('note') or '')):
                r.e(where, f'the note names a source file ({SOURCE_NAME.search(head["note"])[0]}): move that sentence into "source"')
            if kind in ('reply', 'faq') and secs:
                for name, text in secs:
                    w = f'{where} [{name or "intro"}]'
                    if NINTENDO.search(text) and not paid:
                        check_notices(text, ['nintendo'], lang, w, r)
                    if CLAUDE.search(text) and not paid:
                        check_notices(text, ['anthropic'], lang, w, r)
                check_notices(shown, need, lang, where, r)
            else:
                if NINTENDO.search(public) and not paid:
                    need.append('nintendo')
                if CLAUDE.search(public) and not paid:
                    need.append('anthropic')
                check_notices(shown, need, lang, where, r)
            for w, text in [(f'{where} [{name or "intro"}]', text) for name, text in secs] if kind in ('reply', 'faq', 'bio', 'ad') and secs else [(where, shown)]:
                check_once(text, lang, w, r)
            if c.get('human_only') and 'human_only' not in str(head.get('note')) and '本人' not in str(head.get('note')) and 'owner' not in str(head.get('note')).lower():
                r.w(where, f'{ch} accepts no AI-written text: the note must tell the poster to write it in their own words')
            item = dict(id=iid, lang=lang, channel=ch, channel_name=c['name'].get(lang, c['name']['en']), kind=kind,
                        audience=head.get('audience', ''), title=title, assets=assets, tags=tags, cta=head.get('cta', ''),
                        link=link, paid=paid, note=head.get('note', ''), body=body, posted=posted, chars=n, count=how,
                        parts=plen, file=f'copy/{lang}/{fn}', notices=[k for k, rx in FOUND.items() if re.search(rx, flat(shown), re.I)], warnings=[x.split(': ', 1)[1] for x in r.warn[w0:]])
            for k in ('series', 'order', 'seconds', 'author', 'digest', 'day', 'source'):
                if k in head:
                    item[k] = head[k]
            items.append(item)
            if listing and check:
                print(f'{iid:28} {n:5} {how:10} {title}')
    order = list(channels)
    items.sort(key=lambda x: (LANGS.index(x['lang']), order.index(x['channel']) if x['channel'] in order else 99, x['id']))
    return items, rep


def main():
    ap = argparse.ArgumentParser(description='Check the copy library and write copy.json (see the head of this file).')
    ap.add_argument('--lang', choices=LANGS, help='check one language only')
    ap.add_argument('--strict', action='store_true', help='asset ids missing from media/manifest.json are errors')
    ap.add_argument('--list', action='store_true', help='print one line per item')
    ap.add_argument('--check', action='store_true', help='check only; copy.json is not written')
    ap.add_argument('--only', metavar='TEXT', default='', help='check only, and print only what concerns files with TEXT in their name')
    a = ap.parse_args()
    langs = (a.lang,) if a.lang else LANGS
    items, rep = build(langs, strict=a.strict, listing=a.list)
    rep.err, rep.warn = ([x for x in lines if a.only in x.split(': ', 1)[0]] for lines in (rep.err, rep.warn))
    for w in rep.warn:
        print('warning', w)
    for e in rep.err:
        print('ERROR  ', e)
    per = {}
    for x in items:
        per.setdefault((x['lang'], x['channel']), 0)
        per[(x['lang'], x['channel'])] += 1
    for lang in LANGS:
        row = [f'{ch} {n}' for (lg, ch), n in per.items() if lg == lang]
        if row:
            print(lang, sum(n for (lg, _), n in per.items() if lg == lang), 'items:', ', '.join(row))
    print(len(rep.err), 'errors,', len(rep.warn), 'warnings')
    if rep.err:
        sys.exit(1)
    if a.check or a.only:
        return
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print('wrote', os.path.relpath(OUT, LAUNCH), len(items), 'items')


if __name__ == '__main__':
    main()
