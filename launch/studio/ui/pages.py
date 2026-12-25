"""List the display pages that the films need, as a job file for render.mjs.

    python3 pages.py jobs.json && node render.mjs jobs.json <out folder> 4

Folders per language:  rec/NNNN (recording from 00:00, 6 pictures per second), rec3/NNNN (from 03:21), ask/<focus>-<left> and
ask/sent (posters), ask2/<focus>-<left> and ask2/sent-<left> (films: a question that fits one line in Chinese), lock, saved, note, chat-<n>, talk/NNNN, tap, answer/NN, listen/NNNN.
"""
import json
import math
import sys

SPEECH = [.05, .08, .35, .72, .9, .64, .5, .82, .7, .33, .12, .05, .4, .78, .86, .6, .74, .52, .2, .06, .04, .3, .66, .88, .7, .45, .8, .62, .28, .1]
T = {
    'zh': dict(date='12月24日 星期四', agent='构建助手', ask='把测试通过的版本部署到预览环境？', ask2='把测试过的版本部署到预览站？', opts=['拒绝', '允许'], sent='已提交', gran='外婆', me='外婆，我会骑车了', re='慢一点骑，看着路', hint='A 播放 · 按住 A 说话', got='已送达',
               t1='1988 年那首歌', m1='12-24 16:42 · 6 分钟', s1='那年唱到一半的歌，\n今天外孙女唱完了。', t2='外婆的红烧肉', m2='12-24 18:20 · 26 分钟', s2='先煸后炖，冰糖少许，收汁关小火。\n· 周六买五花肉', ans='明天上午九点提醒您给外婆打电话，已经记下。', word='正在听', stop='停顿后自动发送', name='小雨'),
    'en': dict(date='Thu 24 Dec', agent='Build agent', ask='Deploy the tested build to the preview site?', opts=['Deny', 'Allow'], sent='Answer sent', gran='Grandma', me='Grandma, I can ride a bike now', re='Slowly. Watch the road', hint='A Play · Hold A to talk', got='Delivered',
               t1='The song from 1988', m1='12-24 16:42 · 6 min', s1='She forgot the end at six.\nHer daughter sang it today.', t2="Grandma's recipe", m2='12-24 18:20 · 26 min', s2='Sear, then simmer. A little rock sugar; low heat at the end.', ans='I will remind you at nine tomorrow to call Grandma. It is noted.', word='Listening', stop='Sends after a pause', name='Maya'),
}


def clock(s):
    return f'{int(s) // 60:02d}:{int(s) % 60:02d}'


def main(out):
    j = []
    for g, w in T.items():
        for i in range(150):
            t = i / 6
            j.append(dict(out=f'{g}/rec/{i:04d}.png', page='capture', lang=g, time=clock(t), level=SPEECH[i % 30] if t > .8 else .02, parts=1, marks=0, speech=int(max(0, t - 1) * .82)))
        for i in range(108):
            t = 201 + i / 6
            j.append(dict(out=f'{g}/rec3/{i:04d}.png', page='capture', lang=g, time=clock(t), level=SPEECH[(i * 7 // 5) % 30], parts=2, marks=1, speech=int(t * .78)))
        for f in (0, 1):
            for n in range(292, 276, -1):
                j.append(dict(out=f'{g}/ask/{f}-{n}.png', page='approval', lang=g, agent=w['agent'], left=f'{n // 60}:{n % 60:02d}', risk=1, summary=w['ask'], options=w['opts'], focus=f))
        for n, left in (('sent', '4:42'), ('sent-290', '4:50'), ('sent-289', '4:49')):
            j.append(dict(out=f'{g}/ask/{n}.png', page='approval', lang=g, agent=w['agent'], left=left, risk=1, summary=w['ask'], options=w['opts'], focus=1, toast=w['sent']))
        film = dict(page='approval', lang=g, agent=w['agent'], risk=1, summary=w.get('ask2', w['ask']), options=w['opts'])
        for n in range(292, 276, -1):
            left = f'{n // 60}:{n % 60:02d}'
            j += [dict(film, out=f'{g}/ask2/{f}-{n}.png', left=left, focus=f) for f in (0, 1)] + [dict(film, out=f'{g}/ask2/sent-{n}.png', left=left, focus=1, toast=w['sent'])]
        j.append(dict(out=f'{g}/lock.png', page='lock', time='21:47', date=w['date'], icons=[['message-square', 1], ['battery-medium', 0]]))
        j.append(dict(out=f'{g}/lock2.png', page='lock', time='02:00', date=w['date'], icons=[['list-checks', 1], ['battery-medium', 0]]))
        j.append(dict(out=f'{g}/saved.png', page='record', lang=g, title=w['t1'], meta=w['m1'], summary=w['s1']))
        j.append(dict(out=f'{g}/note.png', page='record', lang=g, title=w['t2'], meta=w['m2'], summary=w['s2']))
        a = dict(voice='0:07', text=w['me'], out=True, state=w['got'], id='q1')
        b = dict(voice='0:12', text=w['re'], id='w8')
        j.append(dict(out=f'{g}/chat-1.png', page='chat', lang=g, name=w['gran'], rows=[a], select=-1, hint=w['hint']))
        for i in range(9):
            j.append(dict(out=f'{g}/chat-2-{i}.png', page='chat', lang=g, name=w['gran'], rows=[a, dict(b, played=i / 8)] if i else [a, b], select=1, hint=w['hint']))
        for i in range(48):
            j.append(dict(out=f'{g}/talk/{i:04d}.png', page='talk', lang=g, clock=i / 6, level=SPEECH[i % 30], time=f'0:{i // 6:02d}'))
        j.append(dict(out=f'{g}/tap.png', page='contact', lang=g, name=w['name'], card='8FB4', code='7316'))
        for i in range(12):
            j.append(dict(out=f'{g}/answer/{i:02d}.png', page='answer', lang=g, text=w['ans'], played=i / 11, clock=i / 4))
        for i in range(36):
            j.append(dict(out=f'{g}/listen/{i:04d}.png', page='listen', word=w['word'], hint=w['stop'], levels=[SPEECH[(i + k * 3) % 30] * (.25 + .75 * math.sin(math.pi * k / 25)) for k in range(26)]))
    j.append(dict(out='boot.png', page='boot'))
    json.dump(j, open(out, 'w'), ensure_ascii=False)
    print(len(j), 'pages')


main(sys.argv[1])
