"""Write subtitle files (SRT) for all films from their edit lists, so that platforms can show them as real captions.

    python3 subtitles.py ../studio/films <out folder>

One file per film, cut and language: <film>-<cut>-<lang>.srt. If the pictures of the ratios have different times, the drawn
ratio is part of the name: <film>-<cut>-<lang>-9x16.srt. Contents: spoken and sung lines, and the closing line. A film whose words
stand in the picture (cards) names them in its list under "speech".
"""
import json
import os
import sys


def stamp(t):
    ms = round(t * 1000)
    return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'


def broken(s):
    return '\n'.join(x.strip() for x in s.replace('\u2060', '').replace('\u00a0', ' ').replace('¦', '' if any('\u4e00' <= c <= '\u9fff' for c in s) else ' ').split('|'))      # without the joiners of the title layer


def lines(cut, lang, speech=()):
    out = [(x['at'], x['to'], broken(x['text'])) for x in speech]
    for i in cut.get('type', []):
        s = i.get(lang)
        if not s:
            continue
        if i['k'] in ('sub', 'cap', 'big'):
            out.append((i['at'], i['to'], broken(s)))
        elif i['k'] == 'end':
            out.append((i['at'] + i.get('delay', .45), i['to'], broken(s[0])))
    out = sorted(set(out))                                 # a closing that is set differently per ratio is in the list twice, its line counts once
    return [(a, min(b, out[n + 1][0]) if n + 1 < len(out) else b, s) for n, (a, b, s) in enumerate(out)]


def main():
    src, dst = sys.argv[1:3]
    os.makedirs(dst, exist_ok=True)
    n = 0
    for f in sorted(os.listdir(src)):
        film = json.load(open(os.path.join(src, f), encoding='utf-8')) if f.endswith('.json') else {}
        if 'cuts' not in film:
            continue
        for name, cut in film['cuts'].items():
            for r, c in (cut['by'].items() if 'by' in cut else [('', cut)]):
                for lang in ('zh', 'en'):
                    t = lines(c, lang, film.get('speech', {}).get(name, {}).get(lang, ()))
                    if t:
                        with open(os.path.join(dst, f'{film["name"]}-{name}-{lang}{"-" + r if r else ""}.srt'), 'w', encoding='utf-8') as h:
                            h.write('\n'.join(f'{k}\n{stamp(a)} --> {stamp(b)}\n{s}\n' for k, (a, b, s) in enumerate(t, 1)))
                        n += 1
    print(n, 'files')


if __name__ == '__main__':
    main()
