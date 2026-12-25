"""Press kit: one archive per language with pictures that carry no headline, a caption for each, the fact sheet and the notices.

    python3 press.py <finished> <generated> <out folder> [--tag=launch-2026-12]

<finished> holds the exported posters (posters/<series>/*.jpg), <generated> the renderings and scene pictures of the studio. With
--tag the archives go into the GitHub release. Editors get what they can print: the case in four colours and nine finishes, keys,
back by night and by daylight, size, inside and board, two cut-outs with a transparent background, two copper layers, three scenes
and the specifications. Scenes with people carry the record on generated content (index.xmp).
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
from pack import NOTES  # noqa: E402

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
    ('08-rear-light.jpg', '{a}/rear-wide.jpg', '背面：灯丝的光从印刷留出的十字里透出来。', 'The back: a filament lies in it, and the print lets its light out only through the cross.', False),
    ('09-back-day.jpg', '{a}/back-day.jpg', 'ANet Card 背面：字标、十字光，左下角为 FCC、CCC 与 RoHS 标志。', 'The back of ANet Card: wordmark, cross of light and the FCC, CCC and RoHS marks at the lower left.', False),
    ('10-size.jpg', '{a}/size-stack-{l}.jpg', '与一盘磁带放在一起。89.2 × 57.6 × 11.0 毫米。', 'Beside an audio cassette. 89.2 × 57.6 × 11.0 mm.', False),
    ('11-inside.jpg', '{a}/apart.jpg', '展开图：屏幕边框、机身、按键、导电胶、主板、电池、后盖与四颗螺钉。', 'Exploded view: display frame, case, keys, rubber contacts, board, battery, back plate and four screws.', False),
    ('12-board.jpg', '{a}/board.jpg', '主板 R30 正面，85.60 × 53.98 毫米。', 'Main board, revision R30, front, 85.60 × 53.98 mm.', False),
    ('13-inside-cutout.png', '{a}/inside.webp', '展开图，背景透明，供排版使用。', 'Exploded view with a transparent background, for layouts.', False),
    ('14-board-cutout.png', '{a}/board.webp', '主板 R30 正面，背景透明，供排版使用。', 'Board R30, front, with a transparent background, for layouts.', False),
    ('15-copper-top.png', '{h}/board/yaka-r30-1-top.png', '主板 R30 的顶层铜皮，由设计文件直接画出。', 'Top copper layer of board R30, drawn from the design file.', False),
    ('16-copper-bottom.png', '{h}/board/yaka-r30-4-bottom.png', '主板 R30 的底层铜皮，由设计文件直接画出。', 'Bottom copper layer of board R30, drawn from the design file.', False),
    ('17-scene-save.jpg', '{g}/stills/sing-16x9-{l}.png', '短片《存档》：外孙女唱完半首歌，外公在听。', 'From the film Save: a granddaughter finishes half a song, and her grandfather listens.', True),
    ('18-scene-kitchen.jpg', '{g}/stills/flour-16x9-{l}.png', '短片《慢慢讲》：外婆在灶前讲红烧肉，卡片立在案板上。', 'From the film Take Your Time: a grandmother explains braised pork; the card stands on the floury table.', True),
    ('19-scene-night.jpg', '{h}/../posters/life/img/night-16x9-{l}.jpg', '短片《凌晨两点》：智能体请求批准，卡片默认停在“拒绝”。', 'From the film 2 a.m.: an agent asks for approval; the card starts on Deny.', True),
    ('20-fact-sheet.jpg', '{f}/posters/product/prod-spec-{l}-16x9.jpg', '规格表：主板 R30，外壳 E4。', 'Specifications: board R30, case E4.', False),
]
HEAD = {
    'zh': ('ANet Card 媒体资料\n\nANet Card 是一台随身终端，和一盘磁带差不多大，有十字键和 A、B 两颗圆键。录音写进可以取出的 TF 卡，不需要网络；转成文字支持中文、英文、法文与西班牙文，需要联网。\n'
           '智能体需要人拿主意时，在卡片上看清、选好、按 A 确认。产品已取得 FCC 授权，通过环保（RoHS）与 CCC 认证，标志印在外壳背面。\n\n产品页：https://card.agentnetwork.org.cn/\n\n'
           '图片说明\n'),
    'en': ('ANet Card press kit\n\nANet Card is a pocket terminal for your voice and your AI agents, the size of an audio cassette, with a cross key and round A and B keys. Recording needs no network.\n'
           'Speech to text in Chinese, English, French and Spanish needs a network connection. When an AI agent needs a decision, a person reads the request on the card, chooses and\n'
           'confirms. The device is FCC authorized, has passed RoHS testing and holds China’s CCC certificate; the marks are on the back of the case.\n\n'
           'Product page: https://card.agentnetwork.org.cn/en/\n\nCaptions\n'),
}
USE = {'zh': '\n使用图片时，请附上对应编号的说明\n', 'en': '\nPlease add the matching notice when you use a picture\n'}
TAIL = {
    'zh': ('\n新闻稿见文案库 zh-press-01：https://anetresearch.github.io/ANetCardPCB/launch/\n影片母版：https://github.com/ANetResearch/ANetCardPCB/releases\n'
           '主板与外壳设计文件：https://github.com/ANetResearch/ANetCardPCB\n\n图片许可：CC BY-SA 4.0；标志与字标可用于对本产品的报道。\n'
           'Game Boy Advance 与 Game Boy Advance SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。\n'),
    'en': ('\nText of the press release: en-press-01 in the copy library, https://anetresearch.github.io/ANetCardPCB/launch/en/\nFilm masters: https://github.com/ANetResearch/ANetCardPCB/releases\n'
           'Design files of board and case: https://github.com/ANetResearch/ANetCardPCB\n\nPictures: CC BY-SA 4.0; the logo and the wordmark may be used in reports about this product.\n'
           'Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by Nintendo.\n'),
}


def span(n, sep):                                          # [1, 2, 3, 20] -> 01–03, 20
    g = []
    for i in n:
        g[-1].append(i) if g and g[-1][-1] == i - 1 else g.append([i])
    return sep.join(f'{x[0]:02d}' + (f'–{x[-1]:02d}' if len(x) > 1 else '') for x in g)


def kit(lang, finished, generated, out):
    path = os.path.join(out, f'press-kit-{lang}.zip')
    text, notes = HEAD[lang], {False: [], True: []}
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
            text += f'{name}  {zh if lang == "zh" else en}\n'
            if 'copper' not in name:                       # the copper layers are drawings, as their captions say
                notes[gen].append(int(name[:2]))
        text += USE[lang] + ''.join(f'{span(n, "、" if lang == "zh" else ", ")}  {NOTES[gen][lang == "en"]}\n' for gen, n in notes.items())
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
