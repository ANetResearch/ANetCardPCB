"""Edit lists of the three product films rendered from the exact model. Run after a change:  python3 make_cg.py
(writes keys.json, inside.json, colors.json beside this file; make.py writes the live-action films and is not imported,
because importing it would write its own lists again).

The pictures come from studio/blender/cgfilm.py (timelines in cgfilms.py) as gen/cg/<film>-<16x9|9x16>.mp4. They are
language-neutral: the display stays dark until the last A and then shows only the start page. Cuts and key sounds sit on
the beats of the music (studio/audio/score.py): keys20 104 beats a minute, inside30 84, colors12 80. Every film goes into
the closing picture with the dissolve of the other films (0.3 s, centred on the bar line). The narrow exports are cut from
the upright picture, which holds the whole card; only the open stack of inside goes into the square from the wide picture.
The square export has no band: the product films carry no subtitles.
"""
import json
import os

FOOT = {'zh': '画面为三维渲染，产品处于开发阶段，外观与规格以实物为准。',
        'en': '3D renderings. Product in development; appearance and specifications are subject to change.'}
FOOT_KEYS = {'zh': FOOT['zh'] + '按键声为后期制作。Game\u00a0Boy\u00a0Advance 与 GBA\u00a0SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。',
             'en': '3D renderings; product in development, subject to change. Key sounds were made in post-\u2060production. Game Boy Advance and GBA SP are '   # short: it stands below a closing of two lines
                   'trademarks of Nintendo, named only to identify the button parts. Not affiliated with Nintendo.'}
FOOT_AD = {'zh': FOOT['zh'] + '按键声为后期制作。', 'en': FOOT['en'] + ' Key sounds were made in post-production.'}
WHAT = {'zh': '为声音与智能体而做的随身终端', 'en': 'The pocket terminal for your voice and your agents'}
GRAIN = .0045                    # rendered pictures are clean; a little grain only against banding


def beats(bpm):
    return lambda n: round(n * 60.0 / bpm, 4)


def shot(src, at, into=0, fade=0, **k):
    d = dict(src=src, at=at, **{'in': into})
    if fade:
        d['fade'] = fade
    return dict(d, **k)


SQUARE = {'1x1': '9x16', '3x4': '9x16', '4x5': '9x16'}       # the narrower exports are cut from the upright picture


def cg(name, at=0, into=0, fade=0, focus=None, master=None, **k):
    """A product film; full: no subtitle band in the square export. focus: centre of the cut (0..1 of the master picture),
    master: which drawn picture each narrow export is cut from (default SQUARE)."""
    return shot(f'cg/{name}-{{r}}.mp4', at, into, fade, full=True, **{'from': master or SQUARE}, **({'focus': focus} if focus else {}), **k)


def closing(at, fade=.3, into=0.0):
    """The closing picture of every film (make.py), here entered after its own A key: the lights are on, the display shows the mark."""
    return shot('cg/closing-{ratio}.mp4', at, into, fade, full=True)              # blender/closing.py


def music(n, gain=1.5, into=0):
    return dict(dict(file=f'music/{n}.wav', bus='music', at=0, gain=gain), **({'in': into} if into else {}))


def later(cut, s):
    """The same film, begun s seconds later: a feed shows the first second, so nothing may stand still or fade in there."""
    c = dict(cut, seconds=round(cut['seconds'] - s, 4))
    c['video'] = [dict(v, at=round(v['at'] - s, 4)) if v['at'] else dict({k: x for k, x in v.items() if k != 'fade'}, **{'in': round(v['in'] + s, 4)}) for v in cut['video']]
    c['sound'] = [dict(x, **{'in': round(x.get('in', 0) + s, 4)}, fade=[.02, 0]) if x.get('bus') == 'music' else dict(x, at=round(x['at'] - s, 4)) for x in cut['sound'] if x.get('bus') == 'music' or x['at'] >= s]
    c['type'] = [dict(y, at=round(max(.15, y['at'] - s), 3), to=round(y['to'] - s, 3)) for y in cut['type'] if y['to'] > s + .6]
    return c


def fx(n, at, gain, seed=0):
    return dict(fx=n, at=round(at, 4), gain=gain, seed=seed)


def cap(at, to, zh, en, pos='low', on='dark'):
    return dict(k='cap', at=round(at, 3), to=round(to, 3), zh=zh, en=en, pos=pos, on=on)


def end(at, to, zh, en, foot=FOOT, more=WHAT, **k):
    return dict(k='end', at=round(at, 3), to=to, zh=[zh] + ([more['zh']] if more else []) + [foot['zh']], en=[en] + ([more['en']] if more else []) + [foot['en']], **k)


def write(name, zh, en, cuts, **top):
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{name}.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(name=name, title={'zh': f'{zh} · ANet Card', 'en': f'{en} · ANet Card'}, **top, cuts=cuts), f, ensure_ascii=False, indent=1)
    print(name, {k: c['seconds'] for k, c in cuts.items()})


# ---- 5 A Real Button: the keys are the percussion -------------------------------------------------------------------------
b = beats(104)
DOWN = .012                     # the click is heard as the key reaches the bottom
PRESSES = [('UP', 1), ('RIGHT', 2), ('DOWN', 3), ('LEFT', 3.5), ('UP', 4), ('RIGHT', 5), ('DOWN', 6), ('LEFT', 7), ('LEFT', 7.5),
           ('B', 8), ('A', 9.5), ('B', 10.5), ('A', 11), ('B', 12), ('A', 13), ('B', 13.5), ('A', 14.5), ('B', 15),
           ('SELECT', 16), ('START', 17), ('SELECT', 18), ('START', 18.5), ('B', 28), ('B', 29)]
HELD = .11
ROLLER = (21.5, 22.5)           # beats of the two pushes of the side roller (cgfilms.KEYS roller)


def key_sounds():
    out = []
    for i, (k, n) in enumerate(PRESSES):
        t = b(n)
        if k in ('A', 'B'):
            out += [fx('snap', t - DOWN, -7 if k == 'B' else -6, i), fx('up', t + HELD + .06, -17, i)]
        else:
            out += [fx('key', t - DOWN, -8, i), fx('up', t + HELD + .06, -15, i)]
    for i, n in enumerate(ROLLER):                                                   # the side roller pushed in (its wheel is smooth: no turn, no detents)
        out += [fx('key', b(n) - DOWN, -11, 50 + i), fx('up', b(n) + .24, -17, 50 + i)]
    out += [fx('tick', b(24.5) - .03, -7, 60), fx('key', b(24.5) - .01, -15, 61)]   # the power slider to ON
    out.append(fx('snap', b(30.5) - DOWN, -4, 70))                                   # the last A, with the four notes of the mark
    return out


KEYS_END = b(32)                # bar 8: the closing picture
WJ, NB = '\u2060', '\u00a0'      # word joiner and no-break space; "¦" (type.py) marks where a line may break in the narrow pictures
CAPS = [(.9, b(7.4), '原装导电胶的按压行程。', f'The travel of original rubber{NB}domes.'),
        (b(8.6), b(15.6), '机身按 GBA 与 GBA SP 的¦原装按键件设计。', f'The body is designed around original GBA and GBA{NB}SP buttons.')]
# paid placements carry no third-party marks (facts.md, 按键): the cut 21ad uses these lines and FOOT_AD instead of CAPS and FOOT_KEYS
PAID = [(CAPS[0][0], CAPS[0][1], '经典十字键，原装导电胶。', f'A classic cross key on original rubber{NB}domes.'), (CAPS[1][0], CAPS[1][1], '千禧年代的按键手感。', 'Buttons with the feel of the early 2000s.')]
keys21 = dict(seconds=21.5, grain=GRAIN, video=[cg('keys', 0, 0), closing(round(b(30.5) - .45, 4), .3)],       # the last A is the one of the closing picture: there the display lights up on black
              sound=[music('keys20', 1.5)] + key_sounds(),
              type=[cap(*CAPS[0], pos='top'), cap(*CAPS[1], pos='top')] + [end(KEYS_END + .05, 21.5, '有些事，|值得一颗真正的按键。', 'Some things deserve|a real button.', FOOT_KEYS, w, only=o)
                                                                                 for w, o in ((WHAT, ['16x9', '3x4']), (None, ['9x16', '4x5', '1x1']))])      # the long notice needs the place of the second line
keys21ad = dict(keys21, type=[cap(*PAID[0], pos='top'), cap(*PAID[1], pos='top'), end(KEYS_END + .05, 21.5, '有些事，|值得一颗真正的按键。', 'Some things deserve|a real button.', FOOT_AD)])
START = .45                     # the first key goes down at 0.58 s
write('keys', '真正的按键', 'A Real Button', {'21': later(keys21, START), '21ad': later(keys21ad, START)}, ai=False)

# ---- 6 All the Way In ------------------------------------------------------------------------------------------------------
d = beats(84)
INSIDE_END = d(36.6) + .76      # after the last A, when the lights are on
STACK = {'1x1': '16x9', '3x4': '9x16', '4x5': '9x16'}       # the open stack is tall: the square shows it whole only from the wide picture
HIGH = {'3x4': [.5, .46], '4x5': [.5, .46]}      # the open stack stands a little above the middle of the upright picture
BOARD = round(275 / 24, 4)       # first frame of the board shot (cgfilms B0 = beat 16), where the cut source may change
inside30 = dict(seconds=30, grain=GRAIN, video=[cg('inside', 0, 0, .3, master=STACK, focus=HIGH), cg('inside', BOARD, BOARD), closing(INSIDE_END - .15, .3, 1.0)],
                sound=[music('inside30', 1.5)] + [fx('tick', d(28 + i) - .02, -13, i) for i in (1, 2, 3, 4)] + [fx('snap', d(36.6) - DOWN, -6, 9)],
                type=[cap(.9, d(6.2), '89.2 × 57.6 × 11.0 mm', '89.2 × 57.6 × 11.0 mm', 'low'),
                      cap(d(17), d(23.4), '四层主板，沉金焊盘。', 'A four-layer board with immersion-gold pads.', 'low'),
                      cap(d(28.6), d(32.8), '四颗螺钉。', 'Four screws.', 'low'),
                      cap(d(33.4), d(36.4), '主板与外壳的设计文件公开。', 'The board and case design files are public.', 'low'),
                      end(INSIDE_END + .05, 30, '里面，也认真。', 'Care, all the way in.', FOOT_AD)])
BAR = round(4 * 60 / 84, 4)      # in the feeds the film begins one bar later, when the case already opens; the wide film keeps its quiet beginning
feed = later(inside30, BAR)
feed['type'][0]['to'] = 1.9       # the measures of the case stay long enough to be read
write('inside', '里面', 'All the Way In', {'30': dict(seconds=30, by={'16x9': inside30, '9x16': feed})}, ai=False)

# ---- 8 Nine Colours: a loop; the closing lines stand under the card the whole time ---------------------------------------------
MORE = {'zh': '十一种外观设计，' + WJ.join('这里是其中九种。') + WJ.join('背面的十字灯为暖白色。'), 'en': f'Nine of eleven designed looks. The{NB}cross on the back glows warm white.'}
colors12 = dict(seconds=12, grain=GRAIN, sound_out=0, video=[cg('colors', 0, 0, focus={'1x1': [.5, .43]})], sound=[music('colors12', 1.5)],      # no fade: the music joins its own beginning
                type=[dict(end(0, 12, '九种外观。', 'Nine looks.', FOOT, MORE), delay=0, static=True)])    # static (type.py): no entrance, so the typed loop closes too
write('colors', '九种外观', 'Nine Looks', {'12': colors12}, ai=False)
