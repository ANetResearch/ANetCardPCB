"""Display and lights of the exact card in "Small things count.": one page and six light values for every film frame.

    python3 pages.py                    writes <OVERSEAS_WORK>/ui/jobs-rooms.json, jobs-end.json and one table for every clip: ui/<clip>.json
    node display.mjs <work>/ui/jobs-rooms.json <work>/ui 2 ; node display.mjs <work>/ui/jobs-end.json <work>/ui 4

The card shows what its firmware shows (0.6.2: card.cc, social.cc, rec_page.cc, fx.cc):

  capture   Bread, workshop, rain, friends: nobody touches the card, a recording is running. The recording page with its clock and the red
            dot that blinks (0.6 s on, 0.6 s off). Lights: when the recording begins, the five run up from left to right in 0.4 s, go
            back to half and out after 0.65 s; from then on only the first one glows, faintly (it counts the minutes). The status light is off.
  talk      Train and last scene: A is held. The talk page with the running time, its rings and the five lights follow the voice.
            At the press the lights fill from the middle in a quarter of a second, while somebody talks the radius is 0.6 + 2.2 x level and
            the status light stays at 0.7; at the release they shrink to the middle. Then the clock again; in the last scene the entry.

Rooms: English on the display in every version (too small to be read there). Last scene: the entry of the baker in the language of the film,
written letter by letter after A was let go; without the row of small words at the foot (display.mjs, "bare").

The level comes from the recordings that edit.json lays over a clip (OVERSEAS_SOUND, default: the folder "sound" beside the working
folder). The train has one table for each language, so the lights follow the voice that is heard; where a recording runs, the lights do
not depend on the voice and one table is enough. Times: "rooms" and "short" in pictures.json (seconds of the clip), END below.
"""
import json
import os
import subprocess

import numpy as np

FPS = 24
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.abspath(os.environ.get('OVERSEAS_WORK') or os.path.join(os.environ.get('LAUNCH_ROOT', '.'), '../overseas/work'))
SOUND = os.path.abspath(os.environ.get('OVERSEAS_SOUND') or os.path.join(WORK, '../sound'))
CLIP = 11.2                                    # seconds of a room clip that are prepared
LANGS = ('en', 'fr', 'es')
TIME = {'bread': '07:42', 'train': '23:12'}
# the last scene, seconds of its clip; the cut lies at IN. press, release: the key has arrived below, begins to rise; mark: first of the four notes;
# back: beginning and end of the way of the camera
IN = .5
END = {
    'end': dict(seconds=7.75, press=IN + 14 / 24, mark=IN + 26 / 24, release=IN + 52 / 24, back=(IN + .64, IN + 4.1)),
    'end15': dict(seconds=6.25, press=IN + 12 / 24, mark=IN + 23 / 24, release=IN + 46 / 24, back=(IN + .55, IN + 3.6)),
}
WRITE = .62                                    # seconds in which the sentence is written


def smooth(x, up=.045, down=.16):
    """Attack and release of a level meter."""
    y, v = np.zeros_like(x), 0.0
    for i, a in enumerate(x):
        k = 1 - np.exp(-1 / FPS / (up if a > v else down))
        v += (a - v) * k
        y[i] = v
    return y


def voice(E, cut, clip, lang):
    """The recordings that are heard over a clip: [(file, its beginning in the clip, from, to)]; from and to are seconds of the file."""
    C, room = E['cuts'][cut], clip.removesuffix(cut)
    shot = next(v for v in C['video'] if os.path.basename(v['src']).startswith(clip + '-'))
    return [(os.path.join(SOUND, f'voice-{lang}-{room}.wav'), x['at'] - shot['at'] + shot['in'], x.get('in', 0), x.get('out')) for x in C['sound']
            if x.get('lang', lang) == lang and os.path.basename(x['file']).replace('{lang}', lang) == f'voice-{lang}-{room}.wav']


def recorded(parts):
    """Level 0..1 of these recordings for every frame of a clip."""
    n, h = int(CLIP * FPS), 48000 // FPS
    x = np.zeros(n * h, np.float32)
    for path, at, a, b in parts:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout
        y = np.frombuffer(raw, np.float32)[int(round(a * 48000)):int(round(b * 48000)) if b else None]
        i = int(round(at * 48000))
        y = y[max(0, -i):][:len(x) - max(0, i)]
        x[max(0, i):max(0, i) + len(y)] += y
    lev = 20 * np.log10(np.sqrt(np.mean(x.reshape(n, h) ** 2, axis=1)) + 1e-6)
    top = np.percentile(lev[lev > -60], 92)
    return smooth(np.clip((lev - top + 26) / 26, .05, 1))


def held(level, t, r):
    """Six light values while A is held: t after the press, r after the release (fx.cc: kHold, kHear, kRelease)."""
    if t <= 0:
        return np.zeros(6)
    d = np.abs(np.arange(5) - 2.0)
    if r >= 0:                                                       # back to the middle; the status light last
        return np.append(np.clip(2.6 * (1 - r / .22) - d, 0, 1) * (r < .22), .7 * np.clip(1 - r / .25, 0, 1))
    fill = np.clip(t / .25 * 2.6 - d, 0, 1)
    hear = .12 + .88 * np.clip(.6 + 2.2 * level - d, 0, 1)
    k = np.clip((t - .25) / .15, 0, 1)
    return np.append(fill * (1 - k) + hear * k, .7 * np.clip(t / .15, 0, 1))


def recording(t):
    """Six light values t seconds after a recording was started (fx.cc: kCaptureStart for 0.65 s, then kCapture in its first minute)."""
    if t < 0:
        return np.zeros(6)
    if t < .65:
        return np.append(np.clip(t / .4 * 5 - np.arange(5), 0, 1) * (.5 if t > .45 else 1), 0)
    return np.array([.18, 0, 0, 0, 0, 0])


def phases(t, r, lock, talk, last):
    """Page and brightness t after the press and r after the release; between two pages the display is dark for a moment, as in the firmware."""
    if t < .10:
        return lock, 1.0 if t < .02 else max(0.0, 1 - (t - .02) / .06)
    if r < .12:
        return talk, min(1.0, .25 + (t - .10) / .10) if r < .04 else max(0.0, 1 - (r - .04) / .07)
    return last, float(np.clip((r - .12) / .14, 0, 1))


def capture(name, start, level, jobs):
    """A clip in which a recording runs from the second `start` on."""
    pages, leds, spoken = [], [], 0.0
    for f in range(int(CLIP * FPS)):
        t = f / FPS - start
        spoken += (level[f] > .25) / FPS
        s = max(0, int(t + 1e-6))
        out = f'{name}/{f:04d}.png'
        jobs.append(dict(out=out, page='capture', lang='en', time=f'{s // 60:02d}:{s % 60:02d}', level=round(float(level[f]), 3), parts=1, marks=0, speech=int(spoken), dot=int(max(t, 0) / .6) % 2 == 0))
        pages.append([out, 1.0])
        leds.append(np.round(recording(t), 3).tolist())
    return dict(fps=FPS, pages=pages, leds=leds)


def talk(name, press, release, level, time, jobs):
    """A clip in which A is held from `press` to `release`."""
    pages, leds, lock = [], [], f'{name}/lock.png'
    jobs.append(dict(out=lock, page='lock', time=time, face='smiley'))
    for f in range(int(CLIP * FPS)):
        t, r, out = f / FPS - press, f / FPS - release, f'{name}/{f:04d}.png'
        if t >= .10 and r < .12:
            jobs.append(dict(out=out, page='talk', lang='en', clock=round(t, 4), level=round(float(level[f]), 3), time=f'{int(t) // 60}:{int(t) % 60:02d}'))
        page, k = phases(t, r, lock, out, lock)
        pages.append([page, round(k, 3)])
        leds.append(np.round(held(level[f], t, r), 3).tolist())
    return dict(fps=FPS, press=press, release=release, pages=pages, leds=leds)


def last_scene(name, t, E, jobs):
    """Nobody speaks: the card hears the four notes of the sound mark (0.105 s apart, long last note) and then only the quiet room."""
    n, p, r = round(t['seconds'] * FPS), round(t['press'] * FPS), round(t['release'] * FPS)
    s = (np.arange(n) - p) / FPS
    lev = .15 + .07 * np.sin(2 * np.pi * (s - .4) / 3.4) + .03 * np.sin(2 * np.pi * s / 1.27 + 1.0) + .02 * np.sin(2 * np.pi * s / .71)
    for i, v in enumerate((.30, .55, .80, 1.0)):                      # one light, three, five, all of them bright
        o = s - (t['mark'] - t['press']) - i * .105
        lev = np.maximum(lev, np.where(o >= 0, v * np.exp(-np.clip(o, 0, None) / (1.25 if i == 3 else .3)), 0))
    lev = smooth(np.clip(lev, .02, 1), up=.03, down=.12)
    lock, pages = f'{name}/lock.png', {}
    jobs.append(dict(out=lock, page='lock', time=TIME['bread'], face='smiley'))
    for f in range(p, r + 3):
        jobs.append(dict(out=f'{name}/{f:04d}.png', page='talk', bare=True, lang='en', clock=round(float(s[f]), 4), level=round(float(lev[f]), 3), time=f'0:{int(s[f]):02d}'))
    for lang in LANGS:
        text, rows = E['close']['page'][lang], []
        steps = round(WRITE * FPS)
        for i in range(steps + 1):
            jobs.append(dict(out=f'{name}/{lang}-{i:02d}.png', page='record', bare=True, lang='en', title=E['scenes']['bread'][lang], meta=TIME['bread'], summary=text[:round(len(text) * i / steps)]))
        for f in range(n):
            i = min(steps, max(0, f - r - 6))
            rows.append(list(phases(s[f], (f - r) / FPS, lock, f'{name}/{f:04d}.png', f'{name}/{lang}-{i:02d}.png')))
        pages[lang] = rows
    return dict(t, fps=FPS, pages=pages, leds=[np.round(held(lev[f], s[f], (f - r) / FPS), 3).tolist() for f in range(n)])


def main():
    ui = os.path.join(WORK, 'ui')
    os.makedirs(ui, exist_ok=True)
    L, E = (json.load(open(os.path.join(HERE, f), encoding='utf-8')) for f in ('pictures.json', 'edit.json'))
    save, jobs = lambda n, d: json.dump(d, open(os.path.join(ui, n + '.json'), 'w')), []  # noqa: E731
    for room, r in L['rooms'].items():
        for lang in LANGS if 'press' in r else LANGS[:1]:
            level, name = recorded(voice(E, '45', room, lang)), f'{room}-{lang}' if 'press' in r else room
            save(name, talk(name, r['press'], r['release'], level, TIME[room], jobs) if 'press' in r else capture(name, r['start'], level, jobs))
    for name, r in L['short']['clips'].items():                       # the cut of 15 seconds: other sentences, other times
        save(name, capture(name, r['start'], recorded(voice(E, L['short']['name'], name, 'en')), jobs))
    save('jobs-rooms', jobs)
    n, jobs = len(jobs), []
    for name, t in END.items():
        save(name, last_scene(name, t, E, jobs))
    save('jobs-end', jobs)
    print(n, 'pages for the rooms,', len(jobs), 'for the last scene')


if __name__ == '__main__':
    main()
