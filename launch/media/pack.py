"""Pack the finished pictures by series and language and put the archives into the GitHub release.

    python3 pack.py <finished> --tag=launch-2026-12 [--only=key,life] [--kinds=jpg,png] [--keep=<folder>]

One archive at a time is written, uploaded, checked against the SHA-256 that GitHub reports, and deleted. Pictures with generated
parts receive one record on generated content (GB 45438-2025, key AIGC; IPTC source type) without being encoded again: an APP1
segment in JPEG files, text chunks in PNG files; an earlier record is replaced. Every archive holds a NOTICE.txt. The archives are the same, byte for byte, when
the pictures are the same, so an archive that lies in the release already is not sent again.
"""
import json
import os
import struct
import sys
import tempfile
import zipfile
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import index  # noqa: E402
import publish  # noqa: E402

NAMES = {'key': ('主视觉', 'Key visual'), 'life': ('生活系列海报', 'Posters: scenes of a life'), 'cards': ('人生卡片', 'Life cards'), 'product': ('产品系列海报', 'Posters: the product'),
         'manual': ('使用说明书', 'Instruction booklet'), 'world': ('国际系列、封面与头图', 'International pictures, covers and headers')}
NOTES = {False: ('产品图为三维渲染，外观与规格以实物为准。', 'Product shown as a 3D rendering. Appearance and specifications may change.'),
         True: ('产品图为三维渲染，外观与规格以实物为准。人物与场景由人工智能生成。',             # a series with generated people and scenes
                'Product shown as a 3D rendering; appearance and specifications may change. People and scenes were generated with AI.')}
NOTICE = '''ANet Card · {zh} / {en}

{note_zh}
{note_en}

发布时保留画面上的标注与说明，并使用平台的 AI 内容声明。付费投放只用计划书第 10.3 节和第 15 节列为可以投放的画面；同一张图片另有编号带 -ad 的版本时，用那一版。
Keep the labels and notices in the pictures when posting, and use the platform's declaration of AI-generated content. Paid placements use only the pictures
that sections 10.3 and 15 of the plan clear for them; where a picture has a version with -ad in its name, use that version.

Game Boy Advance 与 Game Boy Advance SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。
Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by Nintendo.

许可 / License: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ (标志与字标除外 / logo and wordmark excepted)
产品 / Product: https://card.agentnetwork.org.cn/ · https://card.agentnetwork.org.cn/en/
来源 / Source: https://github.com/ANetResearch/ANetCardPCB/tree/main/launch
'''


def png(b, xmp, record):
    """Put the record as text chunks behind the header, in place of an earlier one."""
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))  # noqa: E731
    assert b[12:16] == b'IHDR'
    out, at = [], 8
    while at < len(b):
        n = 12 + struct.unpack('>I', b[at:at + 4])[0]
        if not (b[at + 4:at + 8] == b'tEXt' and b[at + 8:].startswith(b'AIGC\x00') or b[at + 4:at + 8] == b'iTXt' and b[at + 8:].startswith(b'XML:com.adobe.xmp\x00')):
            out.append(b[at:at + n])
        at += n
    new = chunk(b'tEXt', b'AIGC\x00' + record.encode()) + chunk(b'iTXt', b'XML:com.adobe.xmp\x00\x00\x00\x00\x00' + xmp)
    return b[:8] + out[0] + new + b''.join(out[1:])


def pack(src, series, lang, kind, out):
    root = os.path.join(src, 'posters', series)
    ids = sorted(r['id'] for r in json.load(open(os.path.join(root, 'index.json'), encoding='utf-8')) if r['lang'] == lang)
    ids = [i for i in ids if os.path.exists(os.path.join(root, f'{i}.{kind}'))]
    if not ids:
        return None
    gen, path = series in index.GENERATED, os.path.join(out, f'pictures-{series}-{lang}{"" if kind == "jpg" else "-" + kind}.zip')
    zh, en = NAMES[series]
    note = NOTICE.format(zh=zh, en=en, note_zh=NOTES[gen][0], note_en=NOTES[gen][1])
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_STORED) as z:
        for n, b in [('NOTICE.txt', note.encode())] + [(f'{i}.{kind}', None) for i in ids]:
            if b is None:
                b = open(os.path.join(root, n), 'rb').read()
                if gen:
                    x = index.xmp(n[:-4])
                    b = index.record_jpeg(b, x) if kind == 'jpg' else png(b, x, json.dumps(dict(Label='1', ContentProducer='ANetResearch', ProduceID=n[:-4]), separators=(',', ':')))
            z.writestr(zipfile.ZipInfo(n, (2026, 12, 24, 0, 0, 0)), b)
    return path, len(ids)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    rid = publish.release(o['tag']) if 'tag' in o else None
    there = publish.assets(rid) if rid else {}
    with tempfile.TemporaryDirectory(dir=a[0]) as t:
        for series in [s for s in NAMES if s in o.get('only', ','.join(NAMES)).split(',')]:
            for kind in o.get('kinds', 'jpg').split(','):
                for lang in ('zh', 'en'):
                    r = pack(a[0], series, lang, kind, o.get('keep', t))
                    if not r:
                        continue
                    f, n = r
                    mb = os.path.getsize(f) / 1e6
                    if rid:
                        publish.upload(rid, f, there, 'application/zip')
                    print(os.path.basename(f), n, 'pictures', f'{mb:.1f} MB', 'in the release' if rid else '', flush=True)
                    if 'keep' not in o:
                        os.remove(f)


if __name__ == '__main__':
    main()
