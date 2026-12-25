"""Edit lists of the live-action films. Run after a change:  python3 make.py   (writes save.json, first.json, slow.json, night.json)

Every time is a second of the film. The music fixes some of them: the A key of the main film falls on beat 2 of bar 11,
the four-note mark on the first beat of the closing (chime), half a second after the closing picture begins. "duck" is how far
the music goes back below any voice (dB); the envelopes take it back further below the sentences that carry a film, so that every
line stands 8 to 12 LU above music and room, also on the speaker of a phone.
"""
from parts import *  # noqa: F401,F403
from parts import F2_LAST, FAMILY, LIFE, MESSAGE, NEARER, PRODUCT, TABLE, amb, ai, card, closing, end, father, fx, left, music, plate, say, shot, slot, song, sub, tag, voice, write  # noqa: F401

# ---- Save ----------------------------------------------------------------------------------------------------------------
# 1988 the girl sings and stops after "mi". 1995 the piano goes on, then the television. 2026 her daughter sings the end.
save60 = dict(seconds=60, duck=9, video=[
    plate('v1988', 0, 0, focus=TABLE, zoom=NEARER, push=[1, 1.025]), plate('v1995', 10, 0, .8, dict(TABLE, **{'1x1': [.5, .5]}), zoom=NEARER), shot('pixfilm/house-{r}-{lang}.mp4', 16.6667, focus={'1x1': [.40, .5], '3x4': [.5, .60], '4x5': [.5, .62]}),
    plate('v2003', 20, .9, focus=dict(TABLE, **{'1x1': [.62, .5], '9x16': [1, 1]}), zoom=NEARER), plate('vempty', 23.7, 0, .7, TABLE, zoom=NEARER), plate('v2026', 26.6667, 0, .9, TABLE, zoom=NEARER, push=[1, 1.03]),
    card('press', 33.3333, PRESS(1.6633), grade=PRODUCT), father(37.95, 1.90), card('near', 42.15, 1.0, focus={'1x1': [.45, .5], '3x4': [.5, .62], '4x5': [.5, .62], '9x16': [.5, 1]}, zoom={'9x16': 1.07}), father(45.95, 9.90), song(49.2, 49.6),
    card('leand', 53.2, .4, .8, {'1x1': [.6, .5], '3x4': [.5, .40], '4x5': [.5, .36]}, push=[1, 1.02]), closing(56.1667)],
    sound=[music('save60', env=[[0, 0], [20.4, 0], [21, -3], [35, -3], [36.5, -2], [53.2, -2], [53.6, -6], [56.3, -6], [57, -4], [60, -4]]), amb('amb-kitchen-winter', 0, 10.6, -38), amb('amb-summer-night', 9.8, 7, -38), amb('amb-morning-leave', 20, 4.6, -36), amb('amb-snow-room', 23.4, 15, -39), amb('amb-kitchen-winter', 37.2, 16.6, -39), amb('amb-evening', 53, 3.6, -39),
           fx('recorder', .42, -9), amb('fx-tape', .6, 4.8, -44, 2.0, fade=[.3, .6]), voice('sing1', .50, 4.24, 1.02, -20, room=.22, size=.9, fade=[.02, .05]), voice('girl', 7.92, 9.5, 7.0, -29, room=.2, size=.9),
           say('save-1', 5.75, 4.95), say('save-2', 10.75, 10.85), say('save-2b', 14.98, 14.6), fx('key', 19.07, -9), say('save-3', 21.0, 20.9), say('save-3b', 24.0, 23.2), say('save-4', 28.2, 27.95), say('save-5', 32.75, 32.6), fx('snap', 35.0, -5), fx('up', 37.27, -12),
           voice('father-b', .90, 13.6, 36.95, fade=[.02, .8], room=.2, size=.85), amb('fx-table', 37.6, 14.5, -40, 1.0, fade=[1.0, 1.5]), voice('sing-girl', 0, 4.12, round(49.6 - SONG, 3), -19, room=.26, size=1.1, fade=[.005, .1]), say('save-6', 53.75, 53.65), say('save-7', 55.28, 55.55), fx('snap', 56.6, -8), say('end', 57.55)],
    type=[ai(), slot(1, .35, 4.9, '1988', '1988'), slot(2, 10.7, 14.4, '1995', '1995'), slot(3, 20.3, 23.6, '2003　空', '2003  empty'), slot(4, 27.6, 33.1, '2026', '2026', True),
          sub(1.0, 4.85, *HUM), sub(5.65, 6.85, '六岁那年，', 'When I was six,', 4.9, 6.0), sub(6.85, 8.3, '爸爸按下录音键，', 'my father pressed Record,', 6.0, 8.3), sub(8.3, 9.95, '存下我唱的歌。', 'and kept a song of mine.', 8.3, 10.15), sub(10.7, 14.6, '十三岁，我和弟弟守着电视，|学会一个词：', 'At thirteen, my brother and I|learned a new word for it.', 10.8, 14.35), sub(14.9, 16.6, '存档。', 'Save.', 14.55),
          sub(20.9, 22.9, '后来我离开了家。', 'Then I left home.'), sub(23.95, 26.6, '很多事，没来得及存。', 'So much went by, unsaved.', 23.15, 26.6), sub(28.1, 30.7, '今年，爸爸六十八。', 'This year,¦my father turned sixty-eight.', 27.85, 31.1), sub(32.65, 35.2, '这一次，换我按。', 'This time, I press the button.', 32.5),
          left(37.1, 41.6, *F1), sub(42.25, 45.7, *F2), left(46.7, 49.1, *F3), left(49.55, 53.2, *SUNG), left(53.7, 55.2, '人生没有读档。', 'You can’t reload a life.', 53.6, 55.45), sub(55.25, 56.2, '但可以存档。', 'You can save it.', 55.5), end(56.55, 60, *CALL, what=FAMILY)])

save30 = dict(seconds=30, duck=9, video=[
    plate('v1988', 0, 0, focus=TABLE, zoom=NEARER), plate('v2026', 6.6, .5, .7, TABLE, zoom=NEARER, push=[1, 1.025]), card('press', 11.6, PRESS(1.6667), grade=PRODUCT), father(15.45, 1.85), card('near', 19.1, 1.0, focus={'1x1': [.45, .5], '3x4': [.5, .62], '4x5': [.5, .62], '9x16': [.5, 1]}, zoom={'9x16': 1.07}), song(21.72, 21.95), closing(26.3333)],
    sound=[music('save30', env=[[0, 0], [8.2, 0], [8.7, -4], [10.6, -4], [11.2, 0], [14.2, 0], [14.5, -2], [26.6, -2], [26.95, -4], [28.4, -4], [28.6, -3], [30, -3]]), amb('amb-kitchen-winter', 0, 7.2, -38), amb('amb-snow-room', 6.4, 9, -39), amb('amb-kitchen-winter', 15.0, 11.6, -39), fx('recorder', .42, -9), voice('sing1', .50, 4.24, .95, -22, room=.22, size=.9, fade=[.02, .4]),
           say('save-1', 3.9, 3.2), say('save-4', 8.7, 8.65), say('save-5', 11.15, 11.0), fx('snap', 13.27, -5), voice('father-b', .90, 5.45, 14.5, room=.2, size=.85), voice('father-b', 6.20, 7.30, 19.3, room=.2, size=.85), voice('father-b', 7.62, 9.55, 20.32, room=.2, size=.85), amb('fx-table', 15.4, 10.6, -40, 1.0, fade=[.6, 1.5]), voice('sing-girl', 0, 4.12, round(21.95 - SONG, 3), -19, room=.26, size=1.1, fade=[.005, .1]),
           fx('snap', 26.77, -8), say('save-6', 26.95, 26.95), say('save-7', 28.5, 28.75)],
    type=[ai(), slot(1, .35, 3.7, '1988', '1988'), slot(2, 7.2, 11.4, '2026', '2026', True), sub(.9, 3.7, HUM[0].split('|')[0].strip('　'), '♪ Do do sol sol la la sol …', .9, 3.05), sub(3.8, 4.95, '六岁那年，', 'When I was six,', 3.15, 4.3), sub(4.95, 6.45, '爸爸按下录音键，', 'my father pressed Record,', 4.3, 6.55), sub(6.45, 7.95, '存下我唱的歌。', 'and kept a song of mine.', 6.55, 8.4), sub(8.6, 10.9, '今年，爸爸六十八。', 'This year,¦my father turned sixty-eight.', 8.6, 10.85),
          sub(11.05, 13.6, '这一次，换我按。', 'This time, I press the button.', 10.95), left(14.65, 19.0, *F1), sub(19.2, 21.65, *F2_LAST), left(21.9, 26.2, *SUNG), end(26.72, 30, *LIFE, what=FAMILY)])

save15 = dict(seconds=15, duck=9, video=[
    plate('v1988', 0, .55, focus=TABLE, zoom=NEARER), card('press', 3.75, PRESS(1.75), grade=PRODUCT), song(7.27, 7.50), closing(11.0)],
    sound=[music('save15', 1, [[0, 0], [11.4, 0], [11.75, -5], [13.1, -5], [13.4, -2], [15, -2]]), amb('amb-kitchen-winter', 0, 11.2, -38), voice('sing1', .50, 3.02, .35, -20, room=.34, size=1.3, fade=[.02, .2]), amb('fx-tape', .1, 5.2, -46, 2.0, fade=[.1, 1.6]), say('save-5', 3.55, 3.45), fx('snap', 5.5, -8), voice('sing-girl', 0, 4.12, round(7.50 - SONG, 3), -18.5, room=.28, size=1.1, fade=[.005, .1]),
           fx('snap', 11.5, -8), say('save-6', 11.75, 11.75), say('save-7', 13.35, 13.6)],
    type=[ai(3.0), slot(1, .2, 3.6, '1988', '1988'), slot(2, 3.95, 7.1, '2026', '2026', True), sub(.35, 3.3, HUM[0].split('|')[0].strip('　'), '♪ Do do sol sol la la sol …'), sub(3.5, 6.1, '这一次，换我按。', 'This time, I press the button.', 3.4), left(7.45, 11.0, *SUNG), end(11.35, 15, *LIFE, what=FAMILY)])

save6 = dict(seconds=6, duck=5, video=[card('press', 0, PRESS(1.0), grade=PRODUCT), closing(2.6, .12, 1.0)],               # one press: key, notes, running lights and the display answer it together
             sound=[dict(file='music/chime.wav', bus='music', at=1.05, gain=2), amb('amb-kitchen-winter', 0, 3.0, -38), fx('snap', 1.0, -4), say('end', 3.3, 3.2)], type=[ai(2.5), end(2.75, 6, *CALL, what=FAMILY)])
write('save', '存档', 'Save', {'60': save60, '30': save30, '15': save15, '6': save6})

# ---- First Times ---------------------------------------------------------------------------------------------------------
first = dict(seconds=22, duck=9, video=[
    plate('f-bike', 0, 0, focus={'1x1': [.36, .5], '3x4': [.5, .55], '4x5': [.5, .56]}), plate('f-tooth', 4.1, 1.2, focus={'1x1': [.34, .5], '3x4': [.5, .5], '4x5': [.5, .5]}), plate('f-lace', 6.9, 2.0, focus={'1x1': [.30, .5], '3x4': [.5, .5], '4x5': [.5, .5]}), plate('f-snow', 9.6, 1.6, focus={'1x1': [.34, .5], '3x4': [.5, .6], '4x5': [.5, .6]}),
    card('sill', 12.6, .2, .4, {'1x1': [.40, .5], '3x4': [.5, .55], '4x5': [.5, .55]}), closing(17.25)],
    sound=[music('first20', 1, [[0, 0], [15.2, 0], [15.55, -2], [17.4, -2], [18.2, 0]]), amb('amb-lane-bike', 0, 4.4, -36), amb('amb-courtyard-snow', 9.4, 3.4, -36), amb('amb-lane-bike', 12.4, 5, -44, 6), voice('v-girl-bike', .34, 3.95, .45, -18.5, room=.06), say('first-1', 10.2, 10.1), fx('tick', 13.4, -16),
           voice('v-grandma-bike', .17, 1.98, 13.55, -19, room=0, chain='highpass=f=180,lowpass=f=6800,acompressor=threshold=-22dB:ratio=2:attack=8:release=160'), voice('v-grandma-bike', 2.92, 4.76, 15.55, -19, room=0, chain='highpass=f=180,lowpass=f=6800,acompressor=threshold=-22dB:ratio=2:attack=8:release=160'),
           fx('key', .3, -20), fx('key', 4.2, -20), fx('key', 7.0, -20), fx('key', 9.7, -20), fx('snap', 17.7, -8), say('first-2', 18.6)],
    type=[ai(), tag(.3, 3.95, '新纪录　第一次骑车', 'NEW  first bike ride'), tag(4.2, 6.75, '新纪录　第一颗掉下来的牙', 'NEW  first lost tooth'), tag(7.0, 9.45, '新纪录　第一次自己系鞋带', 'NEW  first tied shoelace'), tag(9.7, 12.5, '新纪录　第一次看见雪', 'NEW  first snow'),
          sub(.45, 4.0, '外婆！我会骑车啦！', '“Grandma! I can ride a bike!”'), sub(10.1, 12.4, '第一次，只有一次。', 'First times happen once.'), sub(13.55, 15.45, '听见啦。', '“I heard you.'), sub(15.5, 17.4, '慢一点骑，看着路啊。', 'Ride slowly. Watch the road.”'), end(17.65, 22, '第一次，只有一次。|存下来。', 'First times happen once.|Save them.', what=MESSAGE)])
write('first', '第一次', 'First Times', {'22': first})

# ---- Take Your Time ------------------------------------------------------------------------------------------------------
slow = dict(seconds=25, duck=6, video=[
    plate('s-stove', 0, 0, focus={'1x1': [.40, .5], '3x4': [.5, .6], '4x5': [.5, .6]}, push=[1, 1.02]), plate('s-hands', 5.1, 1.0, focus={'1x1': [.5, .5], '3x4': [.5, .5], '4x5': [.5, .5]}), card('flour', 9.2, 1.0, .3, {'1x1': [.36, .5], '3x4': [.5, .55], '4x5': [.5, .55]}),
    plate('s-door', 13.1, 0, .7, {'1x1': [.74, .5], '3x4': [.5, .6], '4x5': [.5, .6]}), card('flourn', 17.0, .3, .6, {'1x1': [.36, .5], '3x4': [.5, .55], '4x5': [.5, .55]}, push=[1, 1.03]), closing(21.1)],
    sound=[music('slow25', 0), amb('amb-braise', 0, 13.4, -36), amb('amb-kitchen-winter', 12.8, 8.6, -42), voice('grandma', .27, 3.20, .9), voice('grandma', 3.80, 5.10, 4.3), voice('grandma', 6.60, 7.70, 6.9), voice('grandma', 9.32, 10.70, 11.1), voice('grandma', 11.14, 12.45, 13.4), voice('grandma', 12.82, 14.62, 14.95),
           fx('snap', 21.55, -8), say('slow', 22.5)],
    type=[ai(), sub(.8, 4.1, '肉要先煸，煸出油来，', '“Sear the meat first,|until the fat comes out.'), sub(4.25, 6.3, '再放冰糖。', 'Then the rock sugar.'), sub(6.8, 9.0, '火要小。', 'Keep the flame low.'), sub(11.0, 13.1, '你妈妈小时候啊，', 'When your mother was little,'), sub(13.3, 16.8, '一闻到这个味道，|就从外面跑回来了。', 'one smell of this|and she came running home.”'),
          sub(17.5, 20.9, '外婆的红烧肉，|存成了一页。', 'Grandma’s recipe,|kept on one page.'), end(21.5, 25, '您慢慢讲。', 'Take your time.', FOOT2, FAMILY)])
write('slow', '慢慢讲', 'Take Your Time', {'25': slow})

# ---- 2 a.m. --------------------------------------------------------------------------------------------------------------
N = {'1x1': [.42, .5], '3x4': [.5, .60], '4x5': [.5, .60]}
night = dict(seconds=22, duck=9, video=[card('night', 0, 0, focus=N), plate('n-face', 4.3, .4, .25, {'1x1': [.36, .5], '3x4': [.5, .62], '4x5': [.5, .62]}), plate('n-face', 6.3, 1.1, 0, {'16x9': [.40, .46], '9x16': [.5, .5], '1x1': [.38, .46], '3x4': [.5, .52], '4x5': [.5, .52]}, zoom=1.45), shot('cards/asklong-{r}-{lang}.mp4', 7.9, 0, .2, {'1x1': [.5, .36], '3x4': [.5, .42], '4x5': [.5, .4]}, **{'from': {'1x1': '9x16'}}), plate('n-face', 13.0, 2.85, .5, {'1x1': [.36, .5], '3x4': [.5, .62], '4x5': [.5, .62]}), closing(17.2273, .6)],
             sound=[music('night25', 0, [[0, 0], [4.3, 0], [4.75, -2.5], [7.1, -2.5], [8, 0], [8.9, 0], [9.1, -1], [10, -1], [10.3, -4], [11.2, -4], [12, 0]]), amb('amb-night-room', 0, 14.9, -40), amb('amb-night-room', 13.2, 4.5, -42, 3), fx('tick', .62, -14), say('night-1', 1.5), say('night-2', 4.75), dict(file='voice/zh/night-3.wav', bus='voice', at=8.1, level=-19.5, lang='zh', **{'in': 0, 'out': .84}), dict(file='voice/zh/night-3.wav', bus='voice', at=9.15, level=-19.5, lang='zh', **{'in': .98, 'out': 1.85}),
                    dict(file='voice/zh/night-3.wav', bus='voice', at=10.35, level=-19.5, lang='zh', **{'in': 2.16, 'out': 2.9}), dict(file='voice/en/night-3.wav', bus='voice', at=8.0, level=-19.5, lang='en', **{'in': 0, 'out': .8}), dict(file='voice/en/night-3.wav', bus='voice', at=9.15, level=-19.5, lang='en', **{'in': 1.25, 'out': 2.1}), dict(file='voice/en/night-3.wav', bus='voice', at=10.3, level=-19.5, lang='en', **{'in': 2.45, 'out': 3.12}),
                    fx('key', 8.88, -9), fx('snap', 11.03, -8), fx('snap', 17.67, -10), say('night-4', 18.6)],
             type=[ai(), sub(1.4, 3.9, '凌晨两点。', 'Two in the morning.'), sub(4.65, 7.7, '它停在这里，|等你拿主意。', 'It stops here,|and waits for you.'), sub(8.0, 9.05, '看清，', 'Read it.'), sub(9.1, 10.2, '选好，', 'Choose.'), sub(10.3, 12.3, '按 A。', 'Press A.'),
                   end(17.65, 22, '按 A 继续。', 'Press A to continue.')])
write('night', '凌晨两点', '2 a.m.', {'22': night})
