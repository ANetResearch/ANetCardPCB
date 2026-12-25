"""Display and lights of the exact card in "Small things count.": one page and six light values for every film frame.

    python3 pages.py                       writes <OVERSEAS_WORK>/ui/jobs-rooms.json, jobs-short.json, jobs-end.json and the light curves ui/<name>.json
    node ../../ui/render.mjs <work>/ui/jobs-rooms.json <work>/ui 2 ; node ../../ui/render.mjs <work>/ui/jobs-end.json <work>/ui 4

The card shows what its firmware shows: the clock (LockPage); while A is held the talk page with the running time, its rings
and the five lights follow the voice; after letting go the written line (rec_page.cc). Lights as in fx.cc: at the press they fill
from the middle in a quarter of a second, while talking the radius is 0.6 + 2.2 x level, the status light stays at 0.7, at the
release they shrink to the middle. The display is in English in every version of the film.
As on the page, the hint "A Send to phone" is left out of the written page (render.mjs draws it, pictures.py covers it).

The level comes from the English recordings voice-en-<scene>.wav in <OVERSEAS_SOUND> (default: the folder "sound" beside the working
folder), which begin 0.05 s after the press (laydown.py). --voice=<scene>:<file.wav>:<start> takes another file, start is the time of
its beginning after the press. Without a recording it is a calm reading of the words (syllables, commas, full stops).
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

FPS = 24
WORK = os.path.abspath(os.environ.get('OVERSEAS_WORK') or os.path.join(os.environ.get('LAUNCH_ROOT', '.'), '../overseas/work'))
SOUND = os.path.abspath(os.environ.get('OVERSEAS_SOUND') or os.path.join(WORK, '../sound'))
HOLD = 10.0                                    # seconds of the talk page that are prepared
SCENES = {
    'bread': ('07:42', 'Rye, second try', 'Rye came out right this time. Less water, ten more minutes. Half the loaf goes to Mrs. Ortiz downstairs.'),
    'train': ('23:12', 'Last train home', 'Made the 11:04 with a minute to spare. Shoes off. Just me and a man asleep on his cello case.'),
    'bicycle': ('18:30', 'The blue bike is done', 'New chain, new brake pads, the old bell. Rode it to the corner and back. It took four winters.'),
    'rain': ('06:20', 'Pepper and the rain', 'Rained the whole loop. Pepper stopped at every puddle like it was news. Leave a towel by the door.'),
    'friends': ('10:55', 'Coffee with Pilar', 'Same table, same two coffees. She still says the 1979 flood was my fault. Next Saturday.'),
}
END = dict(time='21:04', seconds=11.0, press=1.5, mark=.5)           # the card alone (blender/overseas_end.py)


def smooth(x, up=.045, down=.16):
    """Attack and release of a level meter."""
    y, v = np.zeros_like(x), 0.0
    for i, a in enumerate(x):
        k = 1 - np.exp(-1 / FPS / (up if a > v else down))
        v += (a - v) * k
        y[i] = v
    return y


def reading(text, seed, start=.25, end=None):
    """Level 0..1 of somebody saying the text without hurry, first word at `start` after the press, last sound at `end`."""
    if end:                                                           # find the pace that ends there
        lo, hi = .4, 1.6
        for _ in range(24):
            pace = (lo + hi) / 2
            lo, hi = (pace, hi) if said(text, seed, start, pace)[1] < end else (lo, pace)
        return said(text, seed, start, pace)
    return said(text, seed, start, 1.0)


def said(text, seed, start, pace):
    rng = np.random.default_rng(seed)
    n = int(HOLD * FPS)
    t = np.arange(n) / FPS
    lev, at = np.zeros(n), start
    spoken = text.replace('11:04', 'eleven oh four').replace('1979', 'nineteen seventy nine').replace('Mrs.', 'Missis')
    for w in spoken.split():
        s = max(1, len(re.findall(r'[aeiouy]+', re.sub(r'e\b', '', w.lower()))))
        for k in range(s):
            a = rng.uniform(.55, 1.0) * (1.0 if k == 0 else .75)
            lev = np.maximum(lev, a * np.exp(-.5 * ((t - at - .08 * pace) / (.062 * min(1, pace))) ** 2))
            at += rng.uniform(.145, .20) * pace
        at += (.42 if w[-1] == '.' else .17 if w[-1] == ',' else .035) * pace
    return smooth(np.clip(lev, .05, 1)), at - .42 * pace


def recorded(parts):
    """Level of the recordings [(file, beginning after the press, from, to)]; from and to are seconds of the file, to may be None."""
    n, h = int(HOLD * FPS), 48000 // FPS
    x, end = np.zeros(n * h, np.float32), 0.0
    for path, at, a, b in parts:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout
        y = np.frombuffer(raw, np.float32)[int(round(a * 48000)):int(round(b * 48000)) if b else None]
        i = int(round(at * 48000))
        y = y[max(0, -i):][:len(x) - max(0, i)]
        x[max(0, i):max(0, i) + len(y)] += y
        end = max(end, max(0, i) / 48000 + len(y) / 48000)
    lev = 20 * np.log10(np.sqrt(np.mean(x.reshape(n, h) ** 2, axis=1)) + 1e-6)
    top = np.percentile(lev[lev > -60], 92)
    return smooth(np.clip((lev - top + 26) / 26, .05, 1)), end


def lights(level, t):
    """Six values for the time t after the press."""
    d = np.abs(np.arange(5) - 2.0)
    fill = np.clip(t / .25 * 2.6 - d, 0, 1)
    hear = .12 + .88 * np.clip(.6 + 2.2 * level - d, 0, 1)
    k = np.clip((t - .25) / .15, 0, 1)
    return np.append(fill * (1 - k) + hear * k, .7 * np.clip(t / .15, 0, 1))


def clock(t):
    return f'{int(t) // 60}:{int(t) % 60:02d}'


def short(ui):
    """The scenes with a voice in the cut of 15 seconds: other sentences, no release (sound-15.json and timeline.json of laydown.py)."""
    if not all(os.path.exists(os.path.join(SOUND, f)) for f in ('sound-15.json', 'timeline.json')):
        return
    line, sound = (json.load(open(os.path.join(SOUND, f), encoding='utf-8')) for f in ('timeline.json', 'sound-15.json'))
    jobs = []
    for c in line['15']['scenes']:
        name = c['scene']
        if name not in SCENES:
            continue
        parts = [(os.path.join(SOUND, f'voice-en-{name}.wav'), x['at'] - c['key_down'], x['in'], x['out']) for x in sound['sound'] if x['file'].endswith(f'voice-en-{name}.wav')]
        lev, end = recorded(parts)
        jobs.append({'out': f'{name}15/lock.png', 'page': 'lock', 'time': SCENES[name][0], 'face': 'smiley'})
        for f, a in enumerate(lev[:int(6.8 * FPS)]):
            jobs.append({'out': f'{name}15/{f:04d}.png', 'page': 'talk', 'lang': 'en', 'clock': round(f / FPS, 4), 'level': round(float(a), 3), 'time': clock(f / FPS)})
        json.dump({'fps': FPS, 'words_end': round(float(end), 2), 'level': np.round(lev, 3).tolist(), 'leds': [np.round(lights(a, f / FPS), 3).tolist() for f, a in enumerate(lev)]},
                  open(os.path.join(ui, name + '15.json'), 'w'))
        print(name, 'in the short cut:', len(parts), 'pieces, ends', round(float(end), 2), 's after the press')
    json.dump(jobs, open(os.path.join(ui, 'jobs-short.json'), 'w'))


def main():
    ui = os.path.join(WORK, 'ui')
    os.makedirs(ui, exist_ok=True)
    voice = dict((v.split(':')[0], v.split(':')[1:]) for v in (x.split('=', 1)[1] for x in sys.argv[1:] if x.startswith('--voice=')))
    rooms = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pictures.json'), encoding='utf-8'))['rooms']
    jobs = []
    for i, (name, (time, title, text)) in enumerate(SCENES.items()):
        r = rooms[name]
        if name not in voice and os.path.exists(os.path.join(SOUND, f'voice-en-{name}.wav')):
            voice[name] = [os.path.join(SOUND, f'voice-en-{name}.wav'), .05]
        lev, end = recorded([(voice[name][0], float(voice[name][1]), 0, None)]) if name in voice else reading(text, 40 + i, end=r['release'] - r['press'] - .22)
        jobs.append({'out': f'{name}/lock.png', 'page': 'lock', 'time': time, 'face': 'smiley'})
        jobs.append({'out': f'{name}/line.png', 'page': 'record', 'lang': 'en', 'title': title, 'meta': time, 'summary': text})
        for f, a in enumerate(lev):
            jobs.append({'out': f'{name}/{f:04d}.png', 'page': 'talk', 'lang': 'en', 'clock': round(f / FPS, 4), 'level': round(float(a), 3), 'time': clock(f / FPS)})
        json.dump({'fps': FPS, 'words_end': round(float(end), 2), 'level': np.round(lev, 3).tolist(), 'leds': [np.round(lights(a, f / FPS), 3).tolist() for f, a in enumerate(lev)]},
                  open(os.path.join(ui, name + '.json'), 'w'))
        print(name, 'from', os.path.basename(voice[name][0]) if name in voice else 'the text', '- ends', round(float(end), 2), 's after the press')
    json.dump(jobs, open(os.path.join(ui, 'jobs-rooms.json'), 'w'))
    short(ui)
    # the last scene: nobody speaks. The card hears the four notes of the sound mark (0.105 s apart, long last note; they begin
    # END['mark'] after the press) and then only the quiet room
    n, p = int(END['seconds'] * FPS), END['press']
    t = np.arange(n) / FPS - p
    lev = .15 + .07 * np.sin(2 * np.pi * (t - .4) / 3.4) + .03 * np.sin(2 * np.pi * t / 1.27 + 1.0) + .02 * np.sin(2 * np.pi * t / .71)
    for i, v in enumerate((.42, .58, .78, 1.0)):
        o = t - END['mark'] - i * .105
        lev = np.maximum(lev, np.where(o >= 0, v * np.exp(-np.clip(o, 0, None) / (1.25 if i == 3 else .3)), 0))
    lev = smooth(np.clip(lev, .02, 1), up=.03, down=.12)
    jobs = [{'out': 'end/lock.png', 'page': 'lock', 'time': END['time'], 'face': 'smiley'}]
    for f in range(n):
        if t[f] >= 0:
            jobs.append({'out': f'end/{f:04d}.png', 'page': 'talk', 'lang': 'en', 'clock': round(float(t[f]), 4), 'level': round(float(lev[f]), 3), 'time': clock(t[f])})
    json.dump(jobs, open(os.path.join(ui, 'jobs-end.json'), 'w'))
    json.dump({'fps': FPS, 'press': p, 'mark': p + END['mark'], 'seconds': END['seconds'], 'leds': [np.round(lights(lev[f], t[f]) if t[f] > 0 else np.zeros(6), 3).tolist() for f in range(n)]}, open(os.path.join(ui, 'end.json'), 'w'))


if __name__ == '__main__':
    main()
