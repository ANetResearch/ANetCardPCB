"""Press kit: one archive per language with pictures that carry no headline, a caption for each, the fact sheet and the notices.

    python3 press.py <finished> <generated> <out folder> [--tag=launch-2026-12]

<finished> holds the exported posters (posters/<series>/*.jpg), <generated> the renderings and scene pictures of the studio. With
--tag the archives go into the GitHub release. Editors get what they can print: the case in four colours and nine finishes, keys,
back, size, inside and board, two cut-outs with a transparent background, two copper layers and three scenes. Scenes with people carry the record on generated content (index.xmp).
"""
import io
import json
import os
import sys
import zipfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import index  # noqa: E402
import publish  # noqa: E402

ART = os.path.join(HERE, '..', 'posters', 'product', 'img')
# file name in the kit, source ({g} generated, {f} finished, {a} cut-outs of the posters, {h} this folder; {l} language), captions, generated
PICTURES = [
    ('01-cream.png', '{g}/colour/cream-3x2.png', '米色机身。', 'The case in cream.', False),
    ('02-two-tone.png', '{g}/colour/two-tone-3x2.png', '米色面板，深色机身。', 'Cream front, dark body.', False),
    ('03-lilac-grey.png', '{g}/colour/lilac-grey-3x2.png', '淡紫灰色机身。', 'The case in lilac gray.', False),
    ('04-smoke.png', '{g}/colour/smoke-3x2.png', '烟色半透明机身，隐约看得见主板。', 'Translucent smoke case, with the board showing through.', False),
    ('05-nine-finishes.jpg', '{a}/nine.jpg', '十一种外观中的九种。下面两行共用“经典”机身，只换配色与印刷图案。', 'Nine of the eleven finishes. The lower two rows share the Classic body; color and print differ.', False),
    ('06-buttons-a-b.jpg', '{a}/key-wide.jpg', 'A 键与 B 键。机身按 GBA SP 的原装键帽设计。', 'Buttons A and B. The case is designed around original Game Boy Advance SP key caps.', False),
    ('07-cross-key.jpg', '{a}/cross-wide.jpg', '十字键。', 'The cross key.', False),
    ('08-rear-light.jpg', '{a}/rear-wide.jpg', '背面：灯丝的光从印刷留出的十字里透出来。', 'The back: light from a filament shows through the cross that the print leaves free.', False),
    ('09-size.jpg', '{a}/size-stack-{l}.jpg', '与一盘磁带放在一起。89.2 × 57.6 × 11.0 毫米。', 'Beside an audio cassette. 89.2 × 57.6 × 11.0 mm.', False),
    ('10-inside.jpg', '{a}/apart.jpg', '展开图：屏幕边框、机身、按键、导电胶、主板、电池、后盖与四颗螺钉。', 'Exploded view: display frame, case, keys, rubber contacts, board, battery, back plate and four screws.', False),
    ('11-board.jpg', '{a}/board.jpg', '第四代主板 R29 正面，85.60 × 53.98 毫米。', 'Fourth-generation main board, revision R29, front, 85.60 × 53.98 mm.', False),
    ('12-inside-cutout.png', '{a}/inside.webp', '展开图，背景透明，供排版使用。', 'Exploded view with a transparent background, for layouts.', False),
    ('13-board-cutout.png', '{a}/board.webp', '主板 R29 正面，背景透明，供排版使用。', 'Board R29, front, with a transparent background, for layouts.', False),
    ('14-copper-top.png', '{h}/board/yaka-r29-1-top.png', '主板 R29 的顶层铜皮，由设计文件直接画出。', 'Top copper layer of board R29, drawn from the design file.', False),
    ('15-copper-bottom.png', '{h}/board/yaka-r29-4-bottom.png', '主板 R29 的底层铜皮，由设计文件直接画出。', 'Bottom copper layer of board R29, drawn from the design file.', False),
    ('16-scene-save.jpg', '{g}/stills/sing-16x9-{l}.png', '短片《存档》：外孙女唱完半首歌，外公在听。', 'From the film Save: a granddaughter finishes half a song, and her grandfather listens.', True),
    ('17-scene-kitchen.jpg', '{g}/stills/flour-16x9-{l}.png', '短片《慢慢讲》：外婆在灶前讲红烧肉，卡片立在案板上。', 'From the film Take Your Time: a grandmother explains braised pork; the card stands on the floury table.', True),
    ('18-scene-night.jpg', '{g}/stills/night-16x9-{l}.png', '短片《凌晨两点》：智能体请求批准，卡片默认停在“拒绝”。', 'From the film 2 a.m.: an agent asks for approval; the card starts on Deny.', True),
    ('19-fact-sheet.jpg', '{f}/posters/product/prod-spec-{l}-16x9.jpg', '参数一览：设计值与尚未测量的项目。', 'Fact sheet: design values, and what has not been measured yet.', False),
]
HEAD = {
    'zh': ('ANet Card 媒体资料\n\nANet Card 是为声音与智能体而做的随身终端，大小与一盘磁带相近，有十字键和圆形 A、B 键。固件今天运行在上一代样机主板上；第四代主板与外壳是设计，尚未制造。\n\n'
           '图片说明（使用时请保留括号里的一句）\n'),
    'en': ('ANet Card press kit\n\nANet Card is a pocket terminal for your voice and your AI agents, the size of an audio cassette, with a cross key and round A and B keys. The firmware runs today on\n'
           'the previous generation of prototype boards; the fourth-generation board and case are designed and have not been built.\n\nCaptions (please keep the sentence in brackets)\n'),
}
MARK = {'zh': ('三维渲染，产品处于开发阶段，外观与规格以实物为准', '人物与场景由人工智能生成，人物不存在；卡片为三维渲染', '由设计文件画出，主板尚未制造'),
        'en': ('3D rendering. Product in development; appearance and specifications are subject to change', 'People and scene generated with AI, the people do not exist; the card is a 3D rendering', 'Drawn from the design file; the board has not been built yet')}
TAIL = {
    'zh': ('\n新闻稿见文案库 zh-press-01；日期、公司名称与联系方式由负责人在发出前填写。影片母版：https://github.com/ANetResearch/ANetCardPCB/releases\n'
           '主板与外壳设计文件：https://github.com/ANetResearch/ANetCardPCB\n\n图片许可：CC BY-SA 4.0；标志与字标可用于对本产品的报道。\n'
           'Game Boy Advance 与 Game Boy Advance SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。\n'),
    'en': ('\nThe text of the release is en-press-01 in the copy library; company, city, date and contact are filled in before it is sent. Film masters: https://github.com/ANetResearch/ANetCardPCB/releases\n'
           'Design files of board and case: https://github.com/ANetResearch/ANetCardPCB\n\nPictures: CC BY-SA 4.0; the logo and the wordmark may be used in reports about this product.\n'
           'Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, named only as the source of the button parts; this product is not affiliated with Nintendo.\n'
           'This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or\n'
           'leased, until authorization is obtained.\n'),
}


def kit(lang, finished, generated, out):
    path = os.path.join(out, f'press-kit-{lang}.zip')
    text = HEAD[lang]
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_STORED) as z:
        put = lambda n, b: z.writestr(zipfile.ZipInfo(n, (2026, 12, 24, 0, 0, 0)), b)  # noqa: E731
        for name, src, zh, en, gen in PICTURES:
            src = src.format(g=generated, f=finished, a=ART, h=HERE, l=lang)
            if os.path.splitext(src)[1] == os.path.splitext(name)[1]:
                b = open(src, 'rb').read()
            else:
                m, im = io.BytesIO(), Image.open(src)
                if name.endswith('.jpg'):
                    im.convert('RGB').save(m, 'JPEG', quality=94, subsampling=0)
                else:
                    im.save(m, 'PNG')
                b = m.getvalue()
            if gen:
                b = index.record_jpeg(b, index.xmp('press-' + name[:-4] + '-' + lang))
            put(name, b)
            mark = MARK[lang][1 if gen else 2 if 'copper' in name else 0]
            text += f'{name}  {zh if lang == "zh" else en} ' + (f'（{mark}。）\n' if lang == 'zh' else f'({mark}.)\n')
        put('READ-ME.txt', (text + TAIL[lang]).encode())
    return path


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    os.makedirs(a[2], exist_ok=True)
    rid = publish.release(o['tag']) if 'tag' in o else None
    there = publish.assets(rid) if rid else {}
    for lang in ('zh', 'en'):
        f = kit(lang, a[0], a[1], a[2])
        if rid:
            publish.upload(rid, f, there, 'application/zip')
        print(json.dumps(dict(file=os.path.basename(f), mb=round(os.path.getsize(f) / 1e6, 1), pictures=len(PICTURES))))


if __name__ == '__main__':
    main()
