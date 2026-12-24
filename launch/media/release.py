"""Write the description of the GitHub release from the manifest, and publish the release when asked.

    python3 release.py --tag=launch-2026-12 [--publish] [--print]

The description lists every film with its lengths and ratios, the picture archives, the naming of the files and the notices.
"""
import collections
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import index  # noqa: E402
import pack  # noqa: E402
import publish  # noqa: E402

PAGE = 'https://anetresearch.github.io/ANetCardPCB/launch/'
TREE = 'https://github.com/ANetResearch/ANetCardPCB/tree/main/launch'
FCC = ('This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, '
       'or sold or leased, until authorization is obtained.')


GET = f'https://github.com/{publish.REPO}/releases/download'


def body(there, tag):
    m = json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))
    known = index.lists()
    films = collections.OrderedDict()
    for r in m['films']:
        if r['id'] + '.mp4' in there:
            films.setdefault(r['film'], collections.OrderedDict()).setdefault(r['cut'], set()).add(r['ratio'])
    n = sum(1 for r in m['films'] if r['id'] + '.mp4' in there)
    order = ['16x9', '9x16', '3x4', '4x5', '1x1']
    rows = '\n'.join('| `%s` | %s | %s | %s |' % (f, known[f]['title']['zh'], known[f]['title']['en'], '; '.join('%s s: %s' % (c, ', '.join(x for x in order if x in q)) for c, q in cuts.items())) for f, cuts in films.items())
    zips = lambda x, l: ' · '.join(f'[{t}]({GET}/{tag}/{a}) {there[a]["size"] / 1e6:.0f} MB' for t, a in (('JPG', f'pictures-{x}-{l}.zip'), ('PNG', f'pictures-{x}-{l}-png.zip')) if a in there)  # noqa: E731
    count = collections.Counter(r['series'] for r in m['posters'])
    packs = '\n'.join(f'| {zh} / {en} | {count[x]} | {zips(x, "zh")} | {zips(x, "en")} |' for x, (zh, en) in pack.NAMES.items() if zips(x, 'zh') or zips(x, 'en'))
    return f'''ANet Card 首轮宣发的成片与图片。完整的计划、排期、文案与在线预览见[活动页]({PAGE})，制作工具与源文件见 [`launch/`]({TREE})。

Finished films and pictures of the first ANet Card campaign. The plan, the calendar, all texts and previews are on the [campaign page]({PAGE}en/); the tools and sources are in [`launch/`]({TREE}).

## 影片 / Films

共 {n} 个文件。文件名为 `<影片>-<时长>-<语言>-<比例>.mp4`：`zh` 为中文字幕或旁白，`en` 为英文。时长带 `ad` 的版本不含第三方商标，供付费投放使用；编号以 `ad-` 开头的是情景短片，哪些可以投放见计划书第 10.3 节。

{n} files. Names are `<film>-<length>-<language>-<ratio>.mp4`: `zh` has Chinese subtitles or narration, `en` English. Lengths ending in `ad` carry no third-party marks and are meant for paid placements; an id that begins with `ad-` is a scene film, and section 10.3 of the plan says which of these may be used in ads.

| 编号 / Id | 中文 | English | 时长与比例 / Lengths and ratios |
|---|---|---|---|
{rows}

H.264, 24 fps, BT.709, AAC, −14 LUFS. 字幕文件 / subtitle files: [`launch/media/subtitles`]({TREE}/media/subtitles).

## 图片 / Pictures

共 {sum(count.values())} 张，两倍像素（例如 3:4 为 2160 × 2880）。/ {sum(count.values())} pictures at double size, for example 2160 × 2880 for 3:4.

| 系列 / Series | 张数 / Count | 中文 | English |
|---|---|---|---|
{packs}

## 使用说明 / Notices

- 产品处于开发阶段，第四代主板与外壳尚未制作样件。产品画面为三维渲染，外观与规格以实物为准。
- 除产品短片外，影片与海报中的人物、场景与语音由人工智能生成，人物均为虚构。发布时保留画面上的标注，并使用平台的 AI 内容声明。
- Game Boy Advance 与 Game Boy Advance SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。
- Product in development; the fourth-generation board and case have not been built. The product is shown as a 3D rendering; appearance and specifications may change.
- Except in the product films, the people, scenes and voices in films and posters were generated with AI; all characters are fictional. Keep the labels in the picture and use the platform's declaration of AI-generated content.
- Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, named only as the source of the button parts; this product is not affiliated with Nintendo.
- {FCC}

许可 / Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，标志与字标除外 / logo and wordmark excepted. 第三方来源见 / third-party sources: [`launch/LICENSES.md`]({TREE}/LICENSES.md).
'''


def main():
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    rid = publish.release(o['tag'])
    b = body(publish.assets(rid), o['tag'])
    if 'print' in o:
        print(b)
        return
    d = dict(name='ANet Card 宣发素材 2026-12 / Launch material', body=b, tag_name=o['tag'], target_commitish='main')
    if 'publish' in o:
        d.update(draft=False, prerelease=False, make_latest='false')
    r = publish.call('PATCH', f'{publish.API}/releases/{rid}', d)
    print(r['html_url'], 'draft' if r['draft'] else 'published', len(b), 'characters')


if __name__ == '__main__':
    main()
