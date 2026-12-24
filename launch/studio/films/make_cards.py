"""Edit list of the film "Life Cards" (cards.json) and the way of its camera (../blender/cardfilm.json).

Six people read one card each, all in one move along a table; every card brings the sound of its room with it. The two
languages have their own cards, their own voices and their own times; pictures and music take the times from here.

    python3 make_cards.py
"""
import json
import os

from parts import ai, closing, end, fx, sub, voice, write

END = 41.0                                                                     # the closing begins
# card, arrival and departure of the camera, spoken pieces [file, in, out, at], room [file, in, level]
ZH = [('bike', 0.0, 6.35, [('lc-bike', .72, 6.30, .90)], ('amb-lane-bike', 0, -37)),
      ('summer-night', 7.75, 11.15, [('lc-night', 1.10, 1.84, 7.55), ('lc-night', 3.25, 5.76, 8.62)], ('amb-summer-night', 0, -40)),
      ('noodles', 12.55, 17.0, [('lc-noodles', 2.00, 3.40, 12.35), ('lc-noodles', 5.78, 6.99, 14.35), ('lc-noodles', 8.69, 9.70, 15.95)], ('amb-braise', 0, -45)),
      ('cardigan', 18.4, 23.1, [('lc-cardigan', 1.62, 3.56, 18.01), ('lc-cardigan', 4.28, 6.95, 20.30)], ('lc-street-evening', 0, -39)),
      ('addressbook', 24.5, 28.65, [('lc-book', 1.05, 3.70, 24.25), ('lc-book', 4.85, 6.95, 26.90)], ('lc-desk', 0, -44)),
      ('dishes', 30.05, 35.2, [('lc-today', .74, 3.50, 29.85), ('lc-today', 5.10, 7.20, 33.00)], ('lc-rain-dishes', 0, -38)),
      ('device', 36.9, 99, [], None)]
EN = [('dog', 0.0, 6.7, [('lcd-dog-3', .70, 2.50, .90), ('lcd-dog-3', 3.15, 6.93, 3.05)], ('lc-car', 0, -38)),
      ('candles', 8.1, 14.15, [('lcd-candles-1', .06, 6.34, 7.90)], ('lc-candles', 0, -39)),
      ('race', 15.55, 21.2, [('lcd-race-2', 1.38, 7.20, 15.35)], ('lc-race', 0, -39)),
      ('paypacket', 22.6, 26.2, [('lcd-paypacket-4c', .13, 1.98, 22.40), ('lcd-paypacket-4c', 3.24, 4.70, 24.75)], ('lc-street-evening', 0, -39)),
      ('leaving', 27.6, 30.5, [('lce-leaving', 27.90, 30.30, 27.50)], ('lc-leaving', 0, -37)),
      ('tuesday', 31.9, 35.3, [('lcd-tuesday-1', .13, .76, 31.80), ('lcd-tuesday-1', 1.78, 2.52, 32.85), ('lcd-tuesday-1', 3.68, 4.60, 33.95)], ('lc-rain-dishes', 1.5, -39)),
      ('device', 36.95, 99, [], None)]

# the first picture: which figure fills the frame at the beginning (x, y from the middle of the card, nearness), until when the camera draws back
OPEN = {'zh': dict(wide=[.80, .68, .78], tall=[1.12, .95, .60], until=5.1, late=1.8),       # the girl; her father comes into view with "she looks back"
        'en': dict(wide=[-.84, 1.30, .78], tall=[-1.05, 1.0, .60], until=5.8, late=1.8)}    # the dog and the children


# what is said, one text for every spoken piece above: for the subtitle files (the film shows these words on the cards themselves)
SAID = {'zh': ['爸爸说他一直扶着。回头一看，|他在老远的地方。', '电一停，', '整条街的人都搬着凳子出来了。', '爸爸一句话也没说，', '给我煮了碗面，', '卧了两个蛋。', '先给妈妈买了件羊毛衫，', '剩下的交了房租。',
               '好多号码早就打不通了，', '她一页也没撕。', '吃完饭，和妈妈一起洗了碗。', '窗外下着小雨。'],
        'en': ['Every summer he rode in the back,', 'his nose in our hair,|all the way to Cornwall.', 'No lights, no telly.|Dad taught us rummy by candlelight.', 'Dad ran it in his work shoes.|Last, and waving the whole way.',
               'Cash in a brown envelope.', 'Flowers for Mum first.', 'Mum waved until we turned the corner.', 'Toast,', 'rain,', 'the radio on.']}


def speech(lang, rows):
    said = [(at, at + y - x) for _, _, _, words, _ in rows for _, x, y, at in words]
    assert len(said) == len(SAID[lang])
    return [dict(at=round(a, 2), to=round(b, 2), text=t) for (a, b), t in zip(said, SAID[lang])]


def sound(lang, rows):
    out = []
    for i, (card, a, b, words, room) in enumerate(rows):
        out += [voice(f, x, y, at, room=.07, lang=lang) for f, x, y, at in words]
        if room:                                                               # a room is heard from the moment its card comes into view until the next one does
            f, into, lv = room
            start = max(0, a - 1.6)
            out.append(dict(file=f'audio/{f}.wav', bus='amb', at=start, **{'in': into, 'out': into + b + 1.7 - start}, level=lv - 5, fade=[1.4 if i else .5, 1.7], lang=lang))
    return out


FOOT = {'zh': '产品处于开发阶段。产品画面为三维渲染，外观与规格以实物为准。像素场景与声音由人工智能生成，人物与故事均为虚构。',
        'en': 'Product in development. Product shown as a 3D rendering; appearance and specifications may change. Pixel scenes and voices were generated with AI; people and stories are fictional.'}
LOUD = {'zh': [[0, 0], [11.8, 0], [12.4, -2], [17.2, -2], [18, -3], [19.9, -3], [20.3, -6], [23.2, -6], [24, -3], [26.7, -3], [27, -6], [29.1, -6], [29.8, -5], [35.3, -5], [36.2, 0]],
        'en': [[0, 0], [7.5, 0], [8, -2], [14.5, -2], [15.3, -4], [24.2, -4], [24.7, -7], [26.4, -7], [27.4, -5], [35, -5], [36.2, 0]]}      # below the quiet readers the music goes back by hand
full = dict(seconds=45, duck=8, video=[
    dict(src='cards/lifecards-{r}-{lang}.mp4', at=0, **{'in': 0}, focus={'1x1': [.5, .5], '3x4': [.5, .40], '4x5': [.5, .37]}),
    closing(END, .4)],
    sound=[dict(file=f'music/cards45{l}.wav', bus='music', at=0, gain=3, lang=l, env=LOUD[l]) for l in ('zh', 'en')]
    + sound('zh', ZH) + sound('en', EN) + [fx('snap', END + .45, -9)],
    type=[ai(3.4), sub(37.5, 40.75, '你的那一张呢？', 'What would yours say?'), end(END + .5, 45, '一件小事，一张卡。', 'One small thing,|one card.', FOOT)])

if __name__ == '__main__':
    write('cards', '人生卡片', 'Life Cards', {'45': full}, speech={'45': {'zh': speech('zh', ZH), 'en': speech('en', EN)}})
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender', 'cardfilm.json')
    d = json.load(open(p))
    d['cuts'] = {'full': {l: dict(seconds=END + .5, open=OPEN[l], stations=[dict(card=c, arrive=a, leave=b, **({'wake': -.05, 'screen': 'rec-{lang}'} if c == 'device' else {})) for c, a, b, _, _ in rows])
                          for l, rows in (('zh', ZH), ('en', EN))}}
    json.dump(d, open(p, 'w'), ensure_ascii=False, indent=1)
