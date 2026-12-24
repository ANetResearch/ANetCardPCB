"""Writes posters.json of the series "cards" from the cards in cards.js: titles and alt texts in both languages.

The same id holds a different memory in each language (cards-01 is 第一次骑车 in Chinese and The dog came too in
English): the English cards are their own memories, not translations. A page must not switch one item between the
languages as if it were a translation.

    python3 list.py          (run in posters/cards/tools)
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(HERE, '..', 'cards.js'), encoding='utf-8').read()
# What each final picture shows, written from the scenes as they are (page/maker/scenes, looked at 4x), for the alt texts.
D = {
    'bike': '春天的胡同，柳枝垂下来。扎两个小辫的女孩独自骑着红色小自行车，回头张望；爸爸站在胡同的另一头，离她很远',
    'braise': '冬夜的厨房，窗外下着雪。外婆在砖灶前用铁锅烧红烧肉，锅里冒着热气；系绿围巾的小外孙踩在小板凳上，凑在她身边看',
    'backseat': '黄昏的白杨路，太阳快落下去了。爸爸骑着一辆黑色的老自行车，孩子坐在后座上，一只手扶着他的背',
    'tooth': '夏日傍晚的砖房院子，葡萄架下。男孩扬起手，把牙扔上房顶；奶奶坐在小板凳上看着他',
    'summer-night': '停电的夏夜，胡同里。爷爷坐在竹椅上，妈妈摇着蒲扇，孩子睡在竹床上，小桌上点着一支蜡烛；远处的邻居也坐在外面乘凉',
    'moving': '老楼前停着一辆蓝色小货车，车上捆着衣柜、纸箱、被褥和自行车，一个男人正在拉绳子。女孩站在敞开的楼门里，门框上有几道铅笔画的横线',
    'noodles': '夜里的小厨房。男孩趴在桌上，面前放着一碗面；爸爸背对着他，站在灶前',
    'cardigan': '傍晚的街上，年轻女子抱着一个纸袋，从亮着灯的服装店门口走过；远处是公交车站和路灯',
    'letter': '夏天的院门口。穿绿制服的邮递员扶着自行车，递过来一个大信封；穿蓝裙子的女孩跑出门去接，妈妈和邻居在后面看',
    'addressbook': '午后的书桌上摊着一本写满名字和号码的地址本，旁边是老式拨盘电话、一杯茶、一副眼镜和一支钢笔',
    'train': '冬夜的小站台，绿皮车停在旁边，车窗亮着。父亲穿着长大衣，把孩子裹在怀里，脚边放着编织袋和箱子',
    'dishes': '晚上的小厨房，窗外下着雨。女儿和白发的母亲站在水池前，一个洗碗，一个擦碗；椅子上睡着一只猫',
    'dog': 'a maroon estate car on a country lane between hedges, sheep in the fields behind; a shaggy dog rides in the back behind two laughing children, their parents in front',
    'tape': 'at night on the motorway, seen from the back seat: the father drives, the mother sleeps in the passenger seat, a cassette sits in the car stereo, street lights ahead',
    'handwriting': 'on a kitchen table by lace curtains, an open birthday card with lines of handwriting, an envelope, reading glasses, a cup of tea and a teapot in a knitted cosy',
    'candles': 'during a power cut a family plays cards by candlelight at a low table in the living room; the dog sleeps on the rug',
    'paypacket': 'on a wet evening by a factory wall, a young man in overalls buys a bunch of flowers from a woman at a street stall; workers walk home under a street lamp',
    'tuesday': 'a rainy morning in a small kitchen: a father and his young daughter eat toast at the table, a cat sits on the window sill, a radio stands on the counter',
    'race': 'on a school field four parents run a race; a father in shirt and tie runs at the back and waves; children cheer in front',
    'snow': 'a terraced street under snow: two children pull a red sledge along the pavement, their mother watches from the lit front door',
    'allotment': 'at an allotment a grandfather in a flat cap kneels with a trowel among the bean poles; a small boy sits beside him eating peas',
    'seawall': 'a family eats chips on the sea wall, a gull standing close by, the pier and the beach behind them',
    'computer': 'at night in his bedroom a boy types at a home computer connected to a small television that shows lines of a program; a desk lamp, a cassette recorder, a poster of the planets',
    'leaving': 'a small red car drives away down a suburban street; at the garden gate a mother waves, the father beside her, a cat on the wall',
}
# Cards that can be read in every format of the still (tools/table.py)
SEEN = {'zh': ['bike', 'summer-night', 'train', 'braise', 'addressbook'], 'en': ['dog', 'candles', 'tape', 'handwriting', 'snow']}


def cards(lang):
    blk = SRC[SRC.index(f'  {lang}: ['):]
    blk = blk[:blk.index('\n  ],')]
    out = [dict(re.findall(r"(\w+): '((?:[^'\\]|\\.)*)'", ln)) for ln in blk.split('\n') if 'scene:' in ln]
    return [{k: v.replace("\\'", "'") for k, v in c.items()} for c in out]


def main():
    zh, en = cards('zh'), cards('en')
    assert len(zh) == 12 and len(en) == 12
    items = []
    for i, (z, e) in enumerate(zip(zh, en)):
        n = f'{i + 1:02d}'
        items.append({'id': f'cards-{n}', 'page': f'card.html#{n}', 'langs': ['zh', 'en'], 'ratios': ['3x4', '4x5', '9x16'],
                      'title': {'zh': f"人生卡片：{z['title']}", 'en': f"Life card: {e['title']}"},
                      'alt': {'zh': f"人生卡片 No.{n}《{z['title']}》。像素画：{D[z['scene']]}。日期 {z['date']}，卡片上写着：“{z['line']}”卡片下方：一件小事，一张卡。你也可以做一张自己的。",
                              'en': f"Life card No.{n}, “{e['title']}”. Pixel picture: {D[e['scene']]}. Dated {e['date']}; the card reads: “{e['line']}” Below the card: One small thing, one card. Make one of your own."}})
    items.append({'id': 'cards-all', 'page': 'all.html', 'langs': ['zh', 'en'], 'ratios': ['3x4', '1x1', '16x9'],
                  'title': {'zh': '人生卡片：十二张', 'en': 'Life cards: twelve'},
                  'alt': {'zh': '十二张人生卡片排成网格：' + '、'.join(c['title'] for c in zh) + '。每张卡片都有左上角的切角、一幅像素画、标题、日期和一句话。标题：一件小事，一张卡。你也可以做一张自己的。',
                          'en': 'Twelve life cards in a grid: ' + '; '.join(c['title'] for c in en) + '. Each card has a cut upper left corner, a pixel picture, a title, a date and one line. Headline: One small thing, one card. Make one of your own.'}})
    name = {'zh': {c['scene']: c['title'] for c in zh}, 'en': {c['scene']: c['title'] for c in en}}
    items.append({'id': 'cards-table', 'page': 'table.html', 'langs': ['zh', 'en'], 'ratios': ['3x4', '4x5', '9x16', '1x1', '16x9'],
                  'title': {'zh': '写得下的，写成一张卡', 'en': 'Some of it fits on a card'},
                  'alt': {'zh': '午后的阳光斜照在胡桃木桌上，桌上散放着纸质的人生卡片：' + '、'.join(name['zh'][k] for k in SEEN['zh']) + '。暖白色的 ANet Card 躺在卡片中间，屏幕停在录音页面，00:20；旁边是一支红色铅笔。标题：写得下的，写成一张卡。写不下的，按 A 讲。桌面与产品为三维渲染，像素画由人工智能生成。',
                          'en': 'Low afternoon sun on a walnut table with life cards on paper: ' + '; '.join(name['en'][k] for k in SEEN['en']) + '. A warm white ANet Card lies among them, its display on the recording page at 00:20, a red pencil beside it. Headline: Some of it fits on a card. For the rest, press A. Table and product are a 3D rendering, the pixel pictures were generated with AI.'}})
    with open(os.path.join(HERE, '..', 'posters.json'), 'w', encoding='utf-8') as f:
        json.dump({'series': 'cards', 'items': items}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(len(items), 'items')


if __name__ == '__main__':
    main()
