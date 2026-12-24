"""Collect the finished films and pictures: web versions, covers, thumbnails, check sums, manifest.json.

    python3 index.py <finished> <page folder> [--release=URL] [--web=<folder>] [--music=<folder>] [--posters-only] [--films-only]

<finished> holds films (<film>-<cut>-<lang>-<ratio>.mp4) and posters/<series>/*.jpg with index.json (posters/render.mjs).
Written: <page folder>/films/*.mp4 (H.264 at 1280 or 720 pixels, for 16:9 and 9:16 only: the other ratios are offered as masters),
films/*.jpg (covers), posters/<series>/*.jpg (at most 1920 pixels), thumb/*.jpg, music/*.mp3 (from --music=, or <finished>/../gen/music)
and media/manifest.json beside this file. Everything is made once in the store --web= (or <finished>/../pagemedia, the page folder of
publish.py) and linked from there, so that a page folder can be filled again within seconds; files that are newer than their source are kept.
Films keep the record on generated content (key AIGC, written by film.py); pictures with generated parts get the same record and the
IPTC source type in their XMP data. The masters are large: publish.py moves them to the GitHub release one by one and leaves a line for
each in <finished>/masters.json, from which this script goes on reading. The pictures in full size go there as archives (pack.py).
"""
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from xml.sax.saxutils import quoteattr

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
LISTS = os.path.join(HERE, '..', 'studio', 'films')
ORDER = ['save', 'cards', 'first', 'slow', 'night', 'keys', 'inside', 'colors', 'pixel', 'ad-shengao', 'ad-songshou', 'ad-letgo', 'ad-manman', 'ad-guangbo', 'ad-cundang', 'ad-saveit', 'ad-daole', 'ad-getthere', 'ad-nanpie',
         'ad-diantou', 'ad-permission']
TITLE = {}                                                # every title is read from the edit lists; an entry here would replace it
WEB = {'16x9': 1280, '9x16': 720, '1x1': 720, '3x4': 720, '4x5': 720}
NAME = re.compile(r'(.+)-(\d+(?:ad)?)-(zh|en)-(16x9|9x16|1x1|3x4|4x5)')     # 21ad: the cut for paid placements, without third-party marks
BOX = {'16x9': (1920, 1080), '9x16': (1080, 1920), '3x4': (1440, 1920), '4x5': (1440, 1800), '1x1': (1440, 1440)}      # web pictures: the sizes that the platforms show
ONLINE = ('16x9', '9x16')                                 # ratios that the page plays; the others are masters only
COVER = {'save': 3.0, 'save-6': 5.0, 'cards': 15.4, 'first': 2.0, 'slow': 2.0, 'night': 5.0, 'keys': 5.95, 'inside': (28.4, 25.5), 'colors': 1.2, 'pixel': 3.0, 'ad-shengao': 6.2, 'ad-songshou': (7.2, 8.0), 'ad-letgo': (15.2, 13.0),  # seconds, or 16:9 and 9:16
         'ad-manman': (12.4, 12.8), 'ad-guangbo': (5.3, 13.5), 'ad-cundang': (13.9, 7.0), 'ad-saveit': (12.1, 10.8), 'ad-daole': 12.6, 'ad-getthere': (12.8, 10.6), 'ad-nanpie': (7.0, 8.0), 'ad-diantou': 5.0, 'ad-permission': 2.0}
MUSIC = [('save60', 'save', '存档 · 完整版', 'Save, in full'), ('save30', 'save', '存档 · 30 秒', 'Save, 30 seconds'), ('save15', 'save', '存档 · 15 秒', 'Save, 15 seconds'), ('cards45zh', 'cards', '人生卡片', 'Life Cards (Chinese film)'),
         ('cards45en', 'cards', '人生卡片（英文版）', 'Life Cards'), ('first20', 'first', '第一次', 'First Times'), ('slow25', 'slow', '慢慢讲', 'Take Your Time'), ('night25', 'night', '凌晨两点', '2 a.m.'), ('keys20', 'keys', '真正的按键', 'A Real Button'),
         ('inside30', 'inside', '里面', 'All the Way In'), ('colors12', 'colors', '九种外观 · 循环', 'Nine Looks, a loop'), ('pixel20', 'pixel', '按 A 继续', 'Press A to Continue'), ('adend', 'ads', '情景短片的结尾', 'The end of every scene film'),
         ('chime', 'ads', '四个音的标志', 'The four-note mark')]        # written as code: studio/audio/score.py
FONT = {'zh': '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 'en': os.path.join(HERE, '..', 'studio', 'ui', 'fonts', 'Inter.ttf')}
GENERATED = ('key', 'life', 'world', 'cards')             # series with generated scenes; manual and product are drawn and rendered


def xmp(name):
    """Record of generated content for pictures: GB 45438-2025 (AIGC) and the IPTC term for composites with generated parts."""
    v = json.dumps(dict(Label='1', ContentProducer='ANetResearch', ProduceID=name, ReservedCode1='', ContentPropagator='', PropagateID='', ReservedCode2=''), separators=(',', ':'))
    return ('<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" '
            'xmlns:TC260="http://www.tc260.org.cn/ns/AIGC/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" '
            f'TC260:AIGC={quoteattr(v)} Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>').encode('utf-8')


def lists():
    """Titles and flags of all films, from the edit lists."""
    out = {}
    for n in ORDER:
        f = os.path.join(LISTS, n + '.json')
        if os.path.exists(f):
            d = json.load(open(f, encoding='utf-8'))
            out[n] = dict(title={l: TITLE[n][l == 'en'] if n in TITLE else d['title'][l].split(' · ANet')[0] for l in ('zh', 'en')}, ai=d.get('ai', True))
    return out


def label(path, lang, name):
    """A cover is a picture of its own: it gets the same visible label as the films and the record."""
    a = Image.open(path).convert('RGB')
    w, h = a.size
    k = round(min(w, h) * .0556)                                             # as in the films: the characters themselves are 5 % high
    f = ImageFont.truetype(FONT[lang], round(k * (1.0 if lang == 'zh' else 1.12)), index=2 if lang == 'zh' else 0)
    t = 'AI 生成' if lang == 'zh' else 'AI-generated'
    d = ImageDraw.Draw(a, 'RGBA')
    x0, y0, x1, y1 = d.textbbox((0, 0), t, font=f)
    m, q = round(min(w, h) * .036), round(k * .42)
    top = m if w >= h else round(h * .135)                                    # upright: below the names of the apps
    d.rounded_rectangle((w - m - (x1 - x0) - 2 * q, top, w - m, top + (y1 - y0) + 2 * q), radius=round(k * .22), fill=(18, 15, 13, 120))
    d.text((w - m - q - x1, top + q - y0), t, font=f, fill=(255, 255, 255, 240))
    a.save(path, quality=84, optimize=True, progressive=True, xmp=xmp(name))


def segments(b):
    """The marker segments of a JPEG file before the picture data: [(start, end)]."""
    at, out = 2, []
    while b[at] == 0xff and b[at + 1] != 0xda:
        n = 2 + struct.unpack('>H', b[at + 2:at + 4])[0]
        out.append((at, at + n))
        at += n
    return out


def record_jpeg(b, x):
    """Put the XMP record x into a JPEG file in place of an earlier one; the picture is not encoded again."""
    assert b[:2] == b'\xff\xd8'
    head = b'http://ns.adobe.com/xap/1.0/\x00'
    seg = segments(b)
    keep = [b[i:j] for i, j in seg if not (b[i + 1] == 0xe1 and b[i + 4:].startswith(head))]
    k = next((n for n, s in enumerate(keep) if s[1] != 0xe0), len(keep))        # behind the JFIF segment
    new = b'\xff\xe1' + struct.pack('>H', len(head) + len(x) + 2) + head + x
    return b[:2] + b''.join(keep[:k]) + new + b''.join(keep[k:]) + b[seg[-1][1] if seg else 2:]


def record(path, name):
    b = open(path, 'rb').read()
    with open(path + '.part', 'wb') as f:
        f.write(record_jpeg(b, xmp(name)))
    os.replace(path + '.part', path)


def newer(dst, src):
    return os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src)


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def film(f, out, known):
    """Web version and cover of one finished film, and its row for the manifest (without the address of the master)."""
    os.makedirs(os.path.join(out, 'films'), exist_ok=True)
    n = os.path.basename(f)
    i, m = n[:-4], NAME.fullmatch(n[:-4])
    web, cover = os.path.join(out, 'films', n), os.path.join(out, 'films', i + '.jpg')
    sec = float(json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)['format']['duration'])
    online = m[4] in ONLINE
    if online and not newer(web, f):
        subprocess.run(['nice', '-n', '5', 'ffmpeg', '-v', 'error', '-y', '-i', f, '-vf', f'scale={WEB[m[4]]}:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1800k', '-bufsize', '3600k', '-profile:v', 'high',
                        '-pix_fmt', 'yuv420p', '-g', '72', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '128k', '-map_metadata', '0', '-movflags', '+faststart+use_metadata_tags', web + '.part.mp4'], check=True)
        os.replace(web + '.part.mp4', web)
    if not newer(cover, f):
        c = COVER.get(f'{m[1]}-{m[2]}', COVER.get(m[1], sec * .3))
        c = c if not isinstance(c, tuple) else c[m[4] != '16x9']                 # the narrow formats use the times of the upright picture
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(min(c, sec - .2)), '-i', f, '-frames:v', '1', '-vf', f'scale={WEB[m[4]]}:-2:flags=lanczos', '-q:v', '2', cover], check=True)
        if known[m[1]]['ai'] and c > 3.0:                                      # earlier pictures carry the label of the film
            label(cover, m[3], i)
        elif known[m[1]]['ai']:                                                # and every one the record
            record(cover, i)
    return dict(id=i, film=m[1], cut=m[2], lang=m[3], ratio=m[4], seconds=round(sec, 2), web=f'films/{n}' if online else None, cover=f'films/{i}.jpg',
                mb=round(os.path.getsize(f) / 1e6, 1), web_mb=round(os.path.getsize(web) / 1e6, 1) if online else 0, sha256=sha(f))



def place(web, out, f):
    """Link (or copy) one file from the store into the page folder."""
    a, b = os.path.join(web, f), os.path.join(out, f)
    if not os.path.exists(a):
        if not os.path.exists(b):
            print('missing:', f)
        return
    if os.path.exists(b):
        if os.path.samefile(a, b) or newer(b, a):
            return
        os.remove(b)
    os.makedirs(os.path.dirname(b), exist_ok=True)
    try:
        os.link(a, b)
    except OSError:
        shutil.copy2(a, b)


def fetch(row, out, web):
    """Web version and cover of a film."""
    for f in (row['web'], row['cover']):
        if f:
            place(web, out, f)


def films(src, out, release, web):
    """All finished films: from masters.json if publish.py is in use, else from the files in <finished>."""
    known, p, rows = lists(), os.path.join(src, 'masters.json'), []
    gone = {i: x['row'] for i, x in json.load(open(p, encoding='utf-8')).items()} if os.path.exists(p) else None
    for i in sorted({n[:-4] for n in os.listdir(src) if n.endswith('.mp4')} | set(gone or ())):
        m, f = NAME.fullmatch(i), os.path.join(src, i + '.mp4')
        if not m or m[1] not in known:
            continue
        if gone is not None:
            if i not in gone:                                                  # finished a moment ago, or did not pass the check of export.py
                print('waits for publish.py:', i)
                continue
            r = dict(gone[i])
        else:
            r = film(f, web, known)
        fetch(r, out, web)
        r.update(title=known[m[1]]['title'][m[3]], ai=known[m[1]]['ai'], paid=m[2].endswith('ad'), master=f'{release}/{i}.mp4' if release else None)
        rows.append(r)
    return sorted(rows, key=lambda r: (ORDER.index(r['film']), -int(re.match(r'\d+', r['cut'])[0]), r['paid'], r['lang'] != 'zh', r['ratio']))


def picture(f, web, series, r):
    """Web version and thumbnail of one picture."""
    g, t = os.path.join(web, 'posters', series, r['id'] + '.jpg'), os.path.join(web, 'posters', series, 'thumb', r['id'] + '.jpg')
    if not newer(g, f) or not newer(t, f):
        more = dict(xmp=xmp(r['id'])) if series in GENERATED else {}
        with Image.open(f) as a:
            a = a.convert('RGB')
        a.thumbnail(BOX.get(r.get('ratio'), (1920, 1920)), Image.LANCZOS)
        a.save(g, quality=86, optimize=True, progressive=True, **more)
        a.thumbnail((640, 800), Image.LANCZOS)
        a.save(t, quality=80, optimize=True, progressive=True, **more)
    with Image.open(g) as a:
        return dict(r, file=f'posters/{series}/{r["id"]}.jpg', thumb=f'posters/{series}/thumb/{r["id"]}.jpg', web_w=a.width, web_h=a.height, kb=round(os.path.getsize(g) / 1000), archive=f'pictures-{series}-{r["lang"]}.zip')


def posters(src, out, web):
    rows = []
    root = os.path.join(src, 'posters')
    for s in sorted(os.listdir(root)) if os.path.isdir(root) else []:
        idx = os.path.join(root, s, 'index.json')
        if not os.path.exists(idx):
            continue
        os.makedirs(os.path.join(web, 'posters', s, 'thumb'), exist_ok=True)
        todo = [r for r in json.load(open(idx, encoding='utf-8')) if os.path.exists(os.path.join(root, s, r['id'] + '.jpg'))]
        with ThreadPoolExecutor(3) as ex:
            new = list(ex.map(lambda r: picture(os.path.join(root, s, r['id'] + '.jpg'), web, s, r), todo))
        for r in new:
            place(web, out, r['file'])
            place(web, out, r['thumb'])
        rows += new
    return rows


def music(src, out, web):
    """The music of the films as MP3 files for listening; the lossless files are made by studio/audio/score.py."""
    rows = []
    for n, film, zh, en in MUSIC:
        f, g = os.path.join(src, n + '.wav'), os.path.join(web, 'music', n + '.mp3')
        if not os.path.exists(f):
            continue
        os.makedirs(os.path.dirname(g), exist_ok=True)
        if not newer(g, f):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '2', '-metadata', f'title={en}', '-metadata', 'artist=ANet Card', '-metadata', 'album=ANet Card, music of the films', g], check=True)
        sec = float(json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)['format']['duration'])
        place(web, out, f'music/{n}.mp3')
        rows.append(dict(id=n, film=film, title=dict(zh=zh, en=en), file=f'music/{n}.mp3', seconds=round(sec, 1), mb=round(os.path.getsize(g) / 1e6, 1)))
    return rows


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    p, web = os.path.join(HERE, 'manifest.json'), o.get('web', os.path.join(a[0], '..', 'pagemedia'))
    m = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    if 'posters-only' not in o:
        m['films'] = films(a[0], a[1], o.get('release'), web)
    if 'films-only' not in o:
        m['posters'] = posters(a[0], a[1], web)
    if 'films-only' not in o and 'posters-only' not in o:
        m['music'] = music(o.get('music', os.path.join(a[0], '..', 'gen', 'music')), a[1], web)
    with open(p + '.part', 'w', encoding='utf-8') as f:
        json.dump(m, f, ensure_ascii=False, indent=1)
    os.replace(p + '.part', p)
    print({k: len(v) for k, v in m.items()}, 'web films', round(sum(r.get('web_mb', 0) for r in m.get('films', [])), 1), 'MB, web pictures', round(sum(r.get('kb', 0) for r in m.get('posters', [])) / 1000, 1), 'MB')


if __name__ == '__main__':
    main()
