"""Building blocks of the edit lists: shots, voices, subtitles, closing. Imported by make.py, make_ads.py and others."""
import json
import os

# Small print of the closing: the notices of SCHEMA.md (Language and notices). RENDER: the rendered product alone; FOOT: with generated people and scenes;
# FOOT2: a display that shows text made from speech; FOOT_SCENE: scene films, in which the video model drew the card in the hands
RENDER = {'zh': '产品图为三维渲染，外观与规格以实物为准。', 'en': 'Product shown as a 3D rendering. Appearance and specifications may change.'}
FOOT = {'zh': RENDER['zh'] + '人物与场景由人工智能生成。',
        'en': 'Product shown as a 3D rendering; appearance and specifications may change. People and scenes were generated with AI.'}
FOOT2 = {'zh': FOOT['zh'] + '语音成文需要联网。', 'en': FOOT['en'] + ' Speech to text needs a network connection.'}
FOOT_SCENE = {'zh': '剧情画面连同其中的产品由人工智能生成，外观以实物为准。', 'en': 'The scenes, including the product in them, were generated with AI. Appearance may differ.'}
# What the thing is, one plain line for the closing. Three of them, so that the line fits the story above it:
WHAT = {'zh': '一张会录音的卡片，智能体有事也来问你', 'en': 'A pocket terminal for your voice and your AI agents'}          # films with an agent, and films about the object
FAMILY = {'zh': '一张会录音的卡片，没有网络也能录', 'en': 'A card that records voices, with or without a network'}      # family films in which somebody records
MESSAGE = {'zh': '一张会录音的卡片，也能给家里捎句话', 'en': 'A card that records voices, and sends a few words home'}     # films whose story is a message: sending needs a network, so the line above would be wrong there
ADDRESS = 'card.agentnetwork.org.cn'                                            # the last quiet line of every closing, the same in both languages
TABLE = {'1x1': [.515, .5], '3x4': [.5, .62], '4x5': [.5, .66], '9x16': [.5, 1]}                 # where the people sit in the wide and the upright picture
CARD = {'1x1': [.44, .5], '3x4': [.5, .62], '4x5': [.5, .64]}
NEARER = {'9x16': 1.14}                                                        # the upright picture a little larger and higher, so that the subtitles stand on the empty table


def shot(src, at, into=0, fade=0, focus=None, **k):
    d = dict(src=src, at=at, **{'in': into})
    if fade:
        d['fade'] = fade
    if focus:
        d['focus'] = focus
    return dict(d, **k)


def plate(n, at, *a, **k):
    return shot(f'plates/{n}-{{r}}.mp4', at, *a, **k)


def card(n, at, *a, **k):
    return shot(f'cards/{n}-{{r}}-{{lang}}.mp4', at, *a, **k)


def closing(at, fade=.3, into=0):
    return shot('cg/closing-{ratio}.mp4', at, into, fade, full=True)              # blender/closing.py


def say(n, zh=None, en=None, **k):
    """A line of the narrator; zh and en are the times in each language."""
    out = []
    for l, t in (('zh', zh), ('en', en if en is not None else zh)):
        if t is not None and t is not False:
            out.append(dict(file=f'voice/{l}/{n}.wav', bus='voice', at=t, level=-19.5, lang=l, **k))
    return out


def voice(f, a, b, at, level=-19, **k):
    return dict(file=f'audio/{f}.wav', bus='voice', **{'in': a, 'out': b}, at=at, level=level, **dict(dict(room=.10, size=.7), **k))


def amb(f, at, length, level, into=0, **k):
    return dict(file=f'audio/{f}.wav', bus='amb', at=at, **{'in': into, 'out': into + length}, level=level, **k)


def fx(n, at, gain):
    return dict(fx=n, at=at, gain=gain)


def music(n, gain=1.5, env=None):
    """env: [[second, dB], ...]; below the most important sentences the music goes back by hand as well."""
    return dict(dict(file=f'music/{n}.wav', bus='music', at=0, gain=gain), **({'env': env} if env else {}))


def sub(at, to, zh=None, en=None, at2=None, to2=None):
    """A subtitle; at2 and to2 are the times of the English version where they differ."""
    if at2 is None and zh and en:
        return [dict(k='sub', at=at, to=to, zh=zh, en=en)]
    out = [dict(k='sub', at=at, to=to, zh=zh)] if zh else []
    return out + ([dict(k='sub', at=at if at2 is None else at2, to=to if to2 is None else to2, en=en)] if en else [])


def slot(n, at, to, zh, en, live=False):
    return dict(dict(k='slot', n=n, at=at, to=to, zh=zh, en=en), **({'live': True} if live else {}))


def tag(at, to, zh, en):
    """A new record, like in an old game: same box as the save slots, without a number."""
    return dict(k='slot', at=at, to=to, zh=zh, en=en)


def ai(to=3.4):
    return dict(k='ai', at=0, to=to)


def lines(call, what, foot):
    """The closing from top to bottom: the call; below the wordmark the quiet lines, what the product is (None leaves it out) and its address,
    set as one block ("|" breaks the line in type.py); the small print."""
    return [call, f'{what}|{ADDRESS}' if what else ADDRESS, foot]


def end(at, to, zh, en, foot=FOOT, what=WHAT):
    return dict(k='end', at=at, to=to, zh=lines(zh, what['zh'], foot['zh']), en=lines(en, what['en'], foot['en']))


def write(name, zh, en, cuts, **top):
    """top: flags of the whole film, such as ai=False for a film without any generated picture or voice."""
    for c in [x for c in cuts.values() for x in (c['by'].values() if 'by' in c else [c])]:
        for k in ('sound', 'type'):
            c[k] = [y for x in c[k] for y in (x if isinstance(x, list) else [x])]
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{name}.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(name=name, title={'zh': f'{zh} · ANet Card', 'en': f'{en} · ANet Card'}, **top, cuts=cuts), f, ensure_ascii=False, indent=1)
    print(name, {k: c['seconds'] for k, c in cuts.items()})


CALL = ('按 A，存下这一刻。', 'Press A.|Save this moment.')
LIFE = ('人生没有读档。|但可以存档。', 'You can’t reload a life.|You can save it.')
PRODUCT = {'gain': [1.03, 1.05, 1.12], 'gamma': [1.18, 1.19, 1.22], 'contrast': 1.08, 'pivot': .5, 'sat': .97}      # the thumb on the A key: the case as cream as in the closing
PRESS = lambda t: {'16x9': round(2.18 - t, 3), '9x16': round(4.08 - t, 3)}      # in-point so that the key is down t seconds after the cut  # noqa: E731
WITH = {'1x1': [.42, .5], '3x4': [.5, .47], '4x5': [.5, .465]}                 # people and product together
FATHER, SONG = .60, .07                                                        # in-point of the driving recordings (tests/drive.py), first sung note inside sing-girl.wav


def father(film, src):
    """Shot of the speaking father: at film time `film` he has reached second `src` of his recording."""
    return card('lean', film, round(src - FATHER, 3), focus=WITH)


def song(at, onset, **k):
    """Shot of the singing granddaughter; `onset` is the film time of her first note (0.53 s in the clip)."""
    return card('sing', at, round(at - onset + .53, 3), focus=WITH, **k)


def left(*a):
    """Subtitles beside the product (16:9), because it stands at the lower edge."""
    return [dict(i, side=True) for i in sub(*a)]


HUM = ('♪ 哆哆 嗦嗦 啦啦 嗦　|发发 咪咪……', '♪ Do do sol sol la la sol, |fa fa mi mi …')
SUNG = ('我女儿：|♪ 发发 咪咪 来来 哆 ♪', 'My daughter:|♪ Fa fa mi mi re re do ♪')
F1 = ('那年冬天啊，|你非要对着机器唱歌。', '“That winter, you insisted|on singing to the machine.')
F2 = ('唱到一半，|忘了后头怎么唱。', 'Halfway through, |you forgot the rest.')
F2_LAST = (F2[0], F2[1] + '”')                                                 # the short cut ends his words here, so the quotation closes here
F3 = ('还怪我，|没提醒你。', 'And blamed me |for not reminding you.”')
