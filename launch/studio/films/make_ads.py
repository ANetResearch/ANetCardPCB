"""Edit lists of the short ads: one live scene of about 15 s with its own dialogue, then the closing shot.   python3 make_ads.py

The scenes were made with MiniMax H3 (prompts/h3-zh.json, h3-en.json). Every ad exists with Chinese and with English
subtitles; the voices stay as they are. Times come from the measured sound of each clip. The sound of the scenes is made by
audio/dialogue.py from dialogue.json (levels of the lines, room tone after the last word); ROOM adds the tone of the place below
the whole scene, because the clips fall silent between the lines. The narrator says the line that stands on the screen, or nothing.
The number in an id is the length of the longest version: where a scene began slowly, one ratio starts later and is shorter.
"""
import math

from parts import FAMILY, FOOT_SCENE, MESSAGE, WHAT, ai, amb, closing, end, fx, say, tag, write

SRC = 'h3/final/{}.mp4'
UP = {'1x1': [.5, .42], '3x4': [.5, .45], '4x5': [.5, .43]}


ALL = {}
# film -> (room, until, next room) for the two drawn pictures; one name: the same room through the whole scene
ROOM = {'ad-manman': 'amb-braise', 'ad-shengao': 'amb-kitchen-winter', 'ad-guangbo': 'amb-kitchen-winter', 'ad-cundang': 'amb-kitchen-winter', 'ad-saveit': 'amb-evening', 'ad-nanpie': 'amb-evening',
        'ad-diantou': 'amb-night-room', 'ad-permission': 'amb-night-room', 'ad-songshou': ('amb-lane-bike', {'9x16': 10.21, '16x9': 8.92}, 'amb-kitchen-winter'),
        'ad-letgo': ('amb-lane-bike', {'9x16': 10.58, '16x9': 9.83}, 'amb-evening'), 'ad-daole': ('amb-morning-leave', {'9x16': 5.54, '16x9': 4.0}, 'amb-night-room'),
        'ad-getthere': ('amb-morning-leave', {'9x16': 5.71, '16x9': 4.6}, 'amb-night-room')}
# what the narrator says over the closing: (voice, seconds after the end of the scene in Chinese, in English)
LAST = {'ad-diantou': [('night-4', 1.25, 1.25)], 'ad-permission': [('night-4', 1.25, 1.25)], 'ad-manman': [('slow', 1.25, 1.25)], 'ad-songshou': [('first-1', 1.25, 1.25)], 'ad-letgo': [('first-1', 1.25, 1.25)],
        'ad-cundang': [('save-6', .9, .8), ('save-7', 2.45, 2.7)], 'ad-saveit': [('save-6', .9, .8), ('save-7', 2.45, 2.7)]}


def room(name, r, T, i):
    """Tone of the place below the scene; i: how much later than the clip the scene begins."""
    p, lv = ROOM[name], -40 if name in ('ad-diantou', 'ad-permission') else -37
    if isinstance(p, str):
        return [amb(p, 0, min(15, T + .4), lv, fade=[.3, .9])]
    cut = p[1][r] - i
    return [amb(p[0], 0, cut + .15, lv, fade=[.3, .3]), amb(p[2], round(cut - .15, 3), min(15, T + .4 - cut + .15), lv, fade=[.3, .9])]


# which plain line about the thing stands in the closing (parts.py); the others are family scenes in which somebody records
LINE = {**dict.fromkeys(('ad-diantou', 'ad-permission'), WHAT), **dict.fromkeys(('ad-daole', 'ad-guangbo', 'ad-songshou', 'ad-getthere', 'ad-letgo'), MESSAGE)}


def ad(name, title, takes, lines, last, cut=19):
    """takes: ratio -> dict(src, end, in, picture={...}, inserts=[...], sound=[...], type=[...]); lines: ratio -> [(in, out, zh, en)],
    in seconds of the clip. "in" lets the scene begin later than the clip. The same name may be used twice, when the ratios have
    different lengths."""
    cuts = {}
    for r, t in takes.items():
        i = t.get('in', 0)
        T = round(t['end'] - i, 3)
        v = [dict(dict(src=SRC.format(t['src']), at=0, **{'in': t.get('in', 0)}), **t.get('picture', {}))]
        if r == '9x16':
            v[0]['focus'] = t.get('focus', UP)
        for src, a, b, into in t.get('inserts', ()):                           # an exact picture of the product for a moment; the scene goes on below it
            v += [dict(src=src, at=round(a - i, 3), fade=.12, **{'in': into}, **({'focus': UP} if r == '9x16' else {})), dict(v[0], at=round(b - i, 3), fade=.12, **{'in': b})]
        v.append(closing(T, .28))
        s = [dict(file=f'ads/{t["src"]}.wav', bus='scene', at=0, **{'in': i}, fade=[.02, .1])] + room(name, r, T, i) + t.get('sound', []) + [dict(file='music/adend.wav', bus='music', at=round(T + .5 - 3.0, 3), gain=1.5), fx('snap', T + .45, -9)] + [dict(x, level=-20.5) for n, z, e_ in LAST.get(name, ()) for x in say(n, round(T + z, 3), round(T + e_, 3))]
        y = [ai()] + t.get('type', []) + [dict(k='sub', at=round(max(0, a - i), 2), to=round(b - i, 2), zh=z, en=e) for a, b, z, e in lines[r]] + [end(round(T + .4, 3), round(T + 3.9, 3), *last, FOOT_SCENE, LINE.get(name, FAMILY))]
        sec = math.ceil(round((T + 3.9) * 24, 3)) / 24                            # whole frames, rounded up: a sound one sample shorter than the picture costs the last two frames in the muxer
        cuts[r] = dict(seconds=math.ceil(sec * 1e6 - 1e-3) / 1e6, duck=3, video=v, sound=s, type=y)
    ALL.setdefault(name, (title, {}))[1][str(cut)] = dict(seconds=cut, by=cuts)


DOOR = [('不许踮脚。', 'No tiptoes.'), ('不许踮脚！', 'No tiptoes!'), ('你妈小时候，也踮。', 'Your mother did it too.'), ('外公，您再说一遍！', 'Grandpa, say that again!')]
ad('ad-shengao', ('身高线', 'The Door Frame'),
   {'16x9': dict(src='zh7-shengao-16x9', end=15.0), '9x16': dict(src='zh7-shengao-9x16', end=15.0)},
   {'16x9': [(.65, 2.3, *DOOR[0]), (2.98, 4.4, *DOOR[0]), (5.1, 6.9, *DOOR[1]), (8.45, 11.0, *DOOR[2]), (12.85, 15.0, *DOOR[3])],
    '9x16': [(.35, 1.9, *DOOR[0]), (5.0, 6.7, *DOOR[1]), (9.5, 12.0, *DOOR[2]), (12.85, 15.0, *DOOR[3])]},
   ('门框记得你多高。|卡片记得外公怎么说。', 'The door frame keeps your height.|This keeps his voice.'))

SUGAR = [('冰糖要小火，急不得。', 'Sugar wants a low flame.|No hurrying it.'), ('外婆，您慢慢讲，|我都存着呢。', 'Take your time, Grandma.|I’m saving all of it.'), ('存它做什么呀？', 'Saving it? What for?'), ('等我长大了，|做给您吃。', 'So I can cook it for you|when I’m big.')]
ad('ad-manman', ('外婆，您慢慢讲', 'Take Your Time, Grandma'),
   {'16x9': dict(src='zh2-manman-16x9', end=14.95), '9x16': dict(src='zh2-manman-9x16', end=14.6)},
   {'16x9': [(1.05, 4.2, *SUGAR[0]), (4.95, 8.8, *SUGAR[1]), (9.4, 11.3, *SUGAR[2]), (12.0, 14.8, *SUGAR[3])], '9x16': [(.55, 3.8, *SUGAR[0]), (4.25, 7.1, *SUGAR[1]), (8.3, 9.95, *SUGAR[2]), (10.4, 13.2, *SUGAR[3])]},
   ('您慢慢讲。', 'Take your time.'))

RADIO = [('爷爷，按住，说话，松开。', 'Grandpa. Hold, speak, let go.'), ('就这么简单？', 'That’s all?'), ('就这么简单。', 'That’s all.'), ('喂，喂。|今天是，腊月二十三。', 'Hello? Hello?|Today is … the twenty-third.'), ('您随便说就行！', 'Just talk!'), ('那就说说，|你爸爸小时候。', 'Then let me tell you|about your dad, when he was small.')]
ad('ad-guangbo', ('按住，说话', 'Hold, Speak'),
   {'16x9': dict(src='zh6-guangbo-16x9', end=15.05), '9x16': dict(src='zh6-guangbo-9x16', end=15.05)},
   {'16x9': [(.2, 3.0, *RADIO[0]), (3.1, 4.05, *RADIO[1]), (4.08, 4.95, *RADIO[2]), (5.0, 9.5, *RADIO[3]), (9.55, 11.6, *RADIO[4]), (12.2, 15.05, *RADIO[5])], '9x16': [(.2, 3.2, *RADIO[0]), (3.3, 4.42, *RADIO[1]), (4.45, 5.6, *RADIO[2]), (5.8, 9.8, *RADIO[3]), (10.15, 11.9, *RADIO[4]), (12.05, 15.05, *RADIO[5])]},
   ('按住，说话，松开。|就这么简单。', 'Hold. Speak. Let go.|That’s all.'))

SIS = [('姐！存档！快存档！', 'Sis! Save it! Quick, save it!'), ('那年冬天啊……', 'That winter …'), ('姐，存档。', 'Sis. Save it.'), ('存了。', 'Saved.')]
ad('ad-cundang', ('姐，存档', 'Save It, Sis'),
   {'16x9': dict(src='zh4-cundang-16x9', end=14.6, picture=dict(zoom=1.2047, focus=[.4768, .3])),
    '9x16': dict(src='zh4-cundang-9x16', end=14.35, **{'in': 1.0})},
   {'16x9': [(.9, 3.9, *SIS[0]), (6.3, 8.4, *SIS[1]), (9.1, 11.2, *SIS[2]), (12.1, 13.5, *SIS[3])], '9x16': [(1.8, 4.7, *SIS[0]), (6.45, 8.5, *SIS[1]), (8.65, 10.5, *SIS[2]), (11.35, 13.3, *SIS[3])]},
   ('人生没有读档。|但可以存档。', 'You can’t reload a life.|You can save it.'))

HOME = [('到了，说一声。', 'Tell me when you get there.'), ('知道啦。', 'I will.'), ('爸，我到了。', 'Dad, I’m here.')]
ad('ad-daole', ('到了，说一声', 'Say When You Get There'),
   {'9x16': dict(src='zh1-daole-9x16', end=15.0),
    '16x9': dict(src='zh1-daole-16x9', end=15.0)},
   {'9x16': [(1.1, 3.2, *HOME[0]), (4.1, 5.4, *HOME[1]), (6.15, 8.4, *HOME[2]), (9.3, 11.5, *HOME[2]), (12.4, 14.4, *HOME[2])],
    '16x9': [(.9, 2.8, *HOME[0]), (2.95, 3.98, *HOME[1]), (4.4, 6.6, *HOME[2]), (8.15, 10.3, *HOME[2]), (11.05, 13.2, *HOME[2])]},
   ('到了，说一声。', 'Say when you get there.'))

SEA = [('存档！存档！', 'Save it! Save it!'), ('那年……|我们开车去看海……', 'The year … we drove to the sea …'), ('存档。', 'Save it.'), ('存了。', 'Saved.')]
ad('ad-saveit', ('存了吗', 'Did You Save It?'),
   {'16x9': dict(src='en4-saveit-16x9', end=14.6, **{'in': 1.4}),
    '9x16': dict(src='en4-saveit-9x16', end=14.6, **{'in': 2.4}, picture=dict(zoom={'9x16': 1.19}), focus={'9x16': [0, 0], '1x1': [.5, .505], '3x4': [.5, .465], '4x5': [.5, .485]})},
   {'16x9': [(2.4, 4.8, *SEA[0]), (6.9, 9.9, *SEA[1]), (10.8, 11.95, *SEA[2]), (12.05, 13.3, *SEA[3])], '9x16': [(3.7, 5.6, *SEA[0]), (6.3, 9.9, *SEA[1]), (11.15, 12.05, *SEA[2]), (12.1, 13.4, *SEA[3])]},
   ('人生没有读档。|但可以存档。', 'You can’t reload a life.|You can save it.'))

PIE = [('外婆，黄油放多少？', 'How much butter, Nan?'), ('放到看着对。', 'Till it looks right.'), ('外婆。|我在录呢。', 'Nan.|I’m recording this.'), ('放到。看着。对。', 'Till. It looks. Right.')]
ad('ad-nanpie', ('外婆的派', "Nan's Pie"),
   {'9x16': dict(src='en2-nanpie-9x16', end=11.05)},
   {'9x16': [(.2, 1.9, *PIE[0]), (2.2, 3.55, *PIE[1]), (3.62, 6.4, *PIE[2]), (6.6, 9.2, *PIE[3])]},
   ('有些菜谱，|从来没写下来过。', 'Some recipes were|never written down.'), 15)

MUM = [('到了，吱一声。', 'Say something when you get there.'), ('好。', 'I will.'), ('妈？', 'Mum?'), ('我到了。', 'I’m here.')]
ad('ad-getthere', ('到了，吱一声', 'When You Get There'),
   {'16x9': dict(src='en1-getthere-16x9', end=15.0), '9x16': dict(src='en1-getthere-9x16', end=14.9)},
   {'16x9': [(.45, 2.9, *MUM[0]), (3.35, 4.45, *MUM[1]), (5.25, 6.2, *MUM[2]), (6.25, 7.9, *MUM[3]), (9.0, 10.2, *MUM[2]), (11.0, 12.1, *MUM[2]), (12.2, 14.0, *MUM[3])],
    '9x16': [(1.8, 3.95, *MUM[0]), (4.2, 5.55, *MUM[1]), (8.0, 8.95, *MUM[2]), (9.0, 10.6, *MUM[3]), (11.0, 12.2, *MUM[2]), (12.3, 14.2, *MUM[3])]},
   ('到了，吱一声。', 'Say something|when you get there.'))

OLD = ('你太外婆，|也没告诉过我。', 'Your great-grandmother|never told me either.')
ad('ad-nanpie', ('外婆的派', "Nan's Pie"),
   {'16x9': dict(src='en2-nanpie-16x9', end=15.0)},
   {'16x9': [(1.4, 2.95, *PIE[0]), (3.1, 4.6, *PIE[1]), (5.05, 7.2, *PIE[2]), (7.28, 9.6, *PIE[3]), (11.7, 14.9, *OLD)]},
   ('有些菜谱，|从来没写下来过。', 'Some recipes were|never written down.'), 19)

GO = [('外公，别松手啊！', 'Don’t let go, Grandpa!'), ('早就松啦！', 'I let go ages ago!'), ('外婆！我会骑车啦！', 'Grandma! I can ride a bike!')]
ad('ad-songshou', ('早就松手了', 'Already Let Go'),
   {'16x9': dict(src='zh3-songshou-16x9', end=15.4), '9x16': dict(src='zh3-songshou-9x16', end=15.0)},
   {'16x9': [(.3, 2.3, *GO[0]), (2.38, 4.5, *GO[1]), (5.45, 8.7, *GO[2]), (9.6, 12.9, *GO[2])], '9x16': [(.5, 2.95, *GO[0]), (3.05, 5.2, *GO[1]), (6.6, 9.9, *GO[2]), (10.5, 13.7, *GO[2])]},
   ('第一次，只有一次。', 'First times happen once.'))

LET = [('别松手！', 'Don’t let go!'), ('早就松开啦！', 'I let go ages ago!'), ('外公！我会骑车啦！', 'Grandad! I can ride a bike!')]
ad('ad-letgo', ('早就松开啦', 'I Let Go Ages Ago'),
   {'16x9': dict(src='en3-letgo-16x9', end=16.35), '9x16': dict(src='en3-letgo-9x16', end=15.45)},
   {'16x9': [(.1, 2.2, *LET[0]), (4.55, 6.35, *LET[1]), (6.7, 9.7, *LET[2]), (10.45, 13.6, *LET[2])], '9x16': [(.1, 2.2, *LET[0]), (4.55, 6.45, *LET[1]), (6.7, 9.9, *LET[2]), (10.65, 13.6, *LET[2])]},
   ('第一次，只有一次。', 'First times happen once.'), 20)

NOD = [('谁啊？', 'Who is it?'), ('构建助手。', 'The build agent.'), ('它要干嘛？', 'What does it want?'), ('等我点头。', 'A nod from me.')]
LIFT = {'gamma': 1.16}                                                         # the night a little brighter, for small displays in daylight
ad('ad-diantou', ('等我点头', 'A Nod From Me'),
   {'9x16': dict(src='zh5-liangdian-9x16', end=14.9, picture=dict(grade=LIFT), inserts=[('cards/askn-9x16-{lang}.mp4', 9.8, 11.65, .55)],
                sound=[fx('tick', .2, -14)], type=[tag(.35, 4.7, '凌晨两点', '2 a.m.')])},
   {'9x16': [(5.15, 6.9, *NOD[0]), (7.2, 8.7, *NOD[1]), (8.85, 9.78, *NOD[2]), (11.75, 13.9, *NOD[3])]},
   ('按 A 继续。|接着睡。', 'Press A to continue.|Go back to sleep.'))

ASK = [('谁啊？', 'Who is it?'), ('构建助手。', 'The build agent.'), ('它要什么？', 'What does it want?'), ('许可。', 'Permission.')]
ad('ad-permission', ('许可', 'Permission'),
   {'9x16': dict(src='en5-permission-9x16', end=15.0, picture=dict(grade=LIFT), inserts=[('cards/askn-9x16-{lang}.mp4', 10.2, 12.45, .3)],
                sound=[fx('tick', .5, -14)], type=[tag(.35, 4.7, '凌晨两点', '2 a.m.')])},
   {'9x16': [(5.55, 7.2, *ASK[0]), (7.5, 9.05, *ASK[1]), (9.15, 10.18, *ASK[2]), (12.65, 14.6, *ASK[3])]},
   ('按 A 继续。|接着睡。', 'Press A to continue.|Go back to sleep.'))

for name, (title, cuts) in ALL.items():
    write(name, title[0], title[1], cuts)
