"""Puts the sound of the overseas film in its places: table of the voices, times, sound lists for film.py, reference mixes.

    python3 laydown.py <sound folder> [--mix] [--lang=en,fr,es] [--cut=45,15]

Reads films/overseas/takes.json (who speaks) and in the sound folder: voice-<lang>-<scene>.wav and treat.json (diary.py), room-*.wav (rooms.py),
the stems of overseas.py. Writes key-press.wav and key-release.wav (the A key of the other films, see fx in film.py), voices.json, timeline.json,
sound-45.json, sound-15.json (blocks "seconds", "duck", "sound" of a cut of film.py; the files are named relative to the parent of the
sound folder) and, with --mix, mix-<cut>-<lang>.wav, made by film.py itself.

Every file is prepared so that a gain of 0 dB is the right place in the mix; only the whole is raised at the end, to -14 LUFS.
"""
import json
import os
import sys

import numpy as np

import engine as e
import overseas
from diary import PRE

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'film'))
import film  # noqa: E402

SR = e.SR
TAKES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'films', 'overseas', 'takes.json')
SCENES = ['bread', 'train', 'bicycle', 'rain', 'friends']
LANGS = ['en', 'fr', 'es']
SHORT = {'bread': (1, 3), 'friends': (2,)}                                     # sentences of the 15 second cut
BREAK = .34                                                                    # pause between them
HIT, CLICK = .004, 2 / 24                                                      # the click stands at HIT in the file of a key; a recording is started
                                                                               # so long before its picture comes. The first scene has no click: it opens quietly
# A down and up where one sees it held: the train (the thumb lies on the key) and the last scene
KEYS = {'45': {'train': (8.5 - CLICK, 15.917), 'end': (41.75, 43.333)}, '15': {'end': (9.875, 11.292)}}
CLIP_IN = {'train': .75, 'friends15': 2.2, 'end': .5}                          # in-points of the clips of the pictures; 1 s where nothing is written
FPS = 24
NUMBERS = {'11:04': 3, '1979': 3, '85,': 3, '23:04': 3, '79': 3}                    # figures of the page, counted as they are spoken


def speech(x, below=38.0):
    """First and last sound of a voice in seconds."""
    w = int(.012 * SR)
    c = np.concatenate([[0], np.cumsum(x ** 2)])
    i = np.arange(0, len(x) - w, w // 3)
    v = 10 * np.log10((c[i + w] - c[i]) / w + 1e-14)
    on = np.where(v > v.max() - below)[0]
    return float(i[on[0]] / SR), float((i[on[-1]] + w) / SR)


def table(folder):
    """voices.json: who speaks, how long, where the sentences stand in the file."""
    log, spec = (json.load(open(f, encoding='utf-8')) for f in (os.path.join(folder, 'treat.json'), TAKES))
    out = {}
    for lang in LANGS:
        for scene in SCENES:
            k = f'{lang}-{scene}'
            x = e.read(os.path.join(folder, f'voice-{k}.wav'), 1)[:, 0]
            a, b = speech(x)
            rows = []
            for p, q, words in log[k]['marks']:
                u, v = speech(x[int(p * SR):int(q * SR)], 34)
                if words:
                    rows.append([words, p + u, p + v])
                else:
                    rows[-1][2] = p + v
            words = sum(NUMBERS.get(w, 1) for w in ' '.join(r[0] for r in rows).split())
            f = e.loudness(os.path.join(folder, f'voice-{k}.wav'))
            out[k] = dict(file=f'voice-{k}.wav', lang=lang, scene=scene, person=spec[k]['who'], voice=spec[k]['voice'], seconds=round(len(x) / SR, 3), begin=round(a, 3), end=round(b, 3),
                          lufs=f['I'], true_peak=f['TP'], words=words, words_per_second=round(words / (b - a), 2), tempo=log[k]['tempo'],
                          phrases=[dict(text=t, begin=round(p, 3), end=round(q, 3)) for t, p, q in rows])
    return out


def keys(folder):
    """The A key: press and release, quiet, with a trace of a small room. The release lies so low that a phone would not play it: it gets
    more above 2 kHz."""
    for name, kind, db, bright in (('press', 'snap', -17, 0), ('release', 'up', -20, .9)):
        x = np.concatenate([film.fx(kind), np.zeros((int(.15 * SR), 2))]) * 10 ** (db / 20)
        x = x + bright * e.highpass(x, 2000, 2)
        x = e.fade(x + e.room(x, .22, 3200, .004, 7, 200) * .12, 0, .12)
        e.write(os.path.join(folder, f'key-{name}.wav'), x)


def rooms(cuts, end, over=.25):
    """Room tones, each blended into the next over half a second around the cut."""
    out = []
    for i, s in enumerate(SCENES + ['end'] if len(cuts) == 6 else ['bread', 'friends', 'end']):
        a, b = max(0, cuts[i] - over), (cuts + [end])[i + 1] + (over if i + 1 < len(cuts) else 0)
        out.append(dict(file=f'sound/room-{s}.wav', bus='amb', at=round(a, 3), **{'in': 0, 'out': round(b - a, 3)}, fade=[.02 if i == 0 else 2 * over, 2 * over if i + 1 < len(cuts) else .4]))
    return out


def lists(v):
    """Sound lists of both cuts and, for every language, the sentences with their times."""
    res, sub = {}, {}
    for k, t in overseas.CUTS.items():
        s = [dict(file=f'sound/overseas{k}-{x}.wav', bus='music', at=0) for x in ('strings', 'piano', 'mark')] + rooms(t['cuts'], t['end'])
        key = lambda kind, at: s.append(dict(file=f'sound/key-{kind}.wav', bus='fx', at=round(at - HIT, 3)))  # noqa: E731
        for i, scene in enumerate(SCENES if k == '45' else SHORT):
            down, up = KEYS[k].get(scene, (t['cuts'][i] - CLICK, None))
            if i:
                key('press', down)
            for lang in LANGS:
                q, at = v[f'{lang}-{scene}'], t['speech'][i][0]
                rows = sub.setdefault(k, {}).setdefault(lang, [])
                if k == '45':                                                  # the whole recording
                    rows += [dict(text=p['text'], begin=round(at - PRE + p['begin'], 3), end=round(at - PRE + p['end'], 3)) for p in q['phrases']]
                    continue
                for n in SHORT[scene]:
                    p = q['phrases'][n - 1]
                    z = q['phrases'][n]['begin'] - .02 if n < len(q['phrases']) else q['seconds']
                    s.append(dict(file=f'sound/voice-{lang}-{scene}.wav', bus='voice', at=round(at - .03, 3), **{'in': round(p['begin'] - .03, 3), 'out': round(min(p['end'] + .35, z), 3)}, chain='', fade=[.012, .10], lang=lang))
                    rows.append(dict(text=p['text'], begin=round(at, 3), end=round(at + p['end'] - p['begin'], 3)))
                    at += p['end'] - p['begin'] + BREAK
            if k == '45':
                s.append(dict(file=f'sound/voice-{{lang}}-{scene}.wav', bus='voice', at=round(t['speech'][i][0] - PRE, 3), chain='', fade=[0, 0]))
            if up:
                key('release', up)
        key('press', KEYS[k]['end'][0])
        key('release', KEYS[k]['end'][1])
        res[k] = dict(seconds=t['end'], duck=0, sound_out=.6 if k == '45' else .5, sound=s)
    return res, sub


def main():
    folder = os.path.abspath(sys.argv[1])
    keys(folder)
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[2:] if x.startswith('--'))
    v = table(folder)
    save = lambda n, d: json.dump(d, open(os.path.join(folder, n), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)  # noqa: E731
    save('voices.json', v)
    res, sub = lists(v)
    line = {}
    for k in res:
        t = overseas.CUTS[k]
        names, rows = SCENES + ['end'] if k == '45' else ['bread', 'friends', 'end'], []
        for i, (n, a, b) in enumerate(zip(names, t['cuts'], t['cuts'][1:] + [t['end']])):
            q = dict(scene=n, begin=a, end=b, first_frame=round(a * FPS), last_frame=round(b * FPS) - 1)
            q['clip_in'] = CLIP_IN.get(n + k if k == '15' else n, CLIP_IN.get(n, 1.0))
            down, up = KEYS[k].get(n, (None, None))
            if down:
                q.update(key_down=round(down, 3), key_up=up, clip_press=round(q['clip_in'] + down - a, 3), clip_release=round(q['clip_in'] + up - a, 3))
            elif i:
                q.update(started=round(a - CLICK, 3))
            if n == 'end':
                q.update(mark=t['mark'], last=t['last'])
            else:
                q.update(voice_from=t['speech'][i][0], voice_to=t['speech'][i][1])
            rows.append(q)
        line[k] = dict(seconds=t['end'], fps=FPS, scenes=rows, subtitles=sub[k])
        save(f'sound-{k}.json', res[k])
    save('timeline.json', line)
    for k, d in line.items():
        for lang, rows in d['subtitles'].items():
            late = []
            for i, c in enumerate(d['scenes'][:-1]):
                z = max(r['end'] for r in rows if c['begin'] <= r['begin'] < c['end'])
                late.append(round(c['end'] - z, 2))
            print(f'{k} s {lang}: air after the last word, scene by scene: {late}')
    if 'mix' in o:
        for k in o.get('cut', '45,15').split(','):
            for lang in o.get('lang', 'en,fr,es').split(','):
                film._files.clear()
                f = os.path.join(folder, f'mix-{k}-{lang}.wav')
                if os.path.exists(f + '.key'):
                    os.remove(f + '.key')                                      # film.py looks at the list only, not at changed sound files
                film.sound(res[k], lang, os.path.dirname(folder), f)


if __name__ == '__main__':
    main()
