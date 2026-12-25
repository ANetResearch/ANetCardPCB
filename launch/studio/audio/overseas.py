"""Music of the film "Small things count." (overseas page), written as code: a few piano notes, one held string, the four-note mark.

    VSCO_DIR=... SCORE_CACHE=... python3 overseas.py <out folder> [--cut=45,15] [--times=timeline.json]

The piano counts. After the first voice it plays one note, after the second two, after the third three: the degrees 1, 5, 9 of the
scale, always the same notes above another harmony. After the fourth it asks again, an octave higher, and stops before the fourth
note. That note (degree 10) comes only in the last scene, when the A key is down and the five lights answer: 1 5 9 10, the mark of all
films of the campaign and of the page. The last note of the piece is its first one, alone.

Rules: no piano while somebody speaks; one soft held chord under a voice, never one that moves; no swell towards the end.
All positions are computed from the times of the cut, so a changed cut only needs changed numbers:

  cuts    beginning of every scene; the last one is the scene with the card alone
  speech  [first word, last word] of every scene with a voice (the longest of the three languages)
  mark    the first note of the mark in the last scene, when the five lights answer; the A key is down half a second earlier
  last    the last two notes: the first when A has come up again and the entry is written, the second with the headline
  end     end of the film; the files go on for RING seconds, so that a longer last scene does not stop them

Stems (24 bit, 48 kHz, stereo): <name>-strings.wav, <name>-piano.wav, <name>-mark.wav; <name>.wav is their plain sum. They are levelled
for a voice at -20 LUFS: added without any gain, the music stays 16 to 20 dB below it.
"""
import json
import os
import sys

import numpy as np

import engine as e
from score import Piece

RING = 6.0
CUTS = {
    '45': dict(cuts=[0, 8.5, 16.917, 24.75, 32.583, 41.167], speech=[[1.0, 7.45], [9.0, 15.75], [17.417, 23.8], [25.25, 31.6], [33.083, 40.1]], mark=42.25, last=[43.583, 44.733], end=48.0),
    '15': dict(cuts=[0, 5.083, 9.375], speech=[[.4, 4.75], [5.333, 8.95]], mark=10.333, last=[11.458, 12.417], end=15.0),
}
GAIN = dict(strings=.30, piano=.60, mark=1.04)                                 # the balance of the piece; see "levelled" above

# held strings of each scene: (section, note, loudness, upper limit in Hz). C, F, C, F, C, G, C: only major chords, in the middle of the
# instruments, where they are warm; the deepest note stands under the workshop. Every chord takes in the piano notes that ring into it.
HELD = {
    'morning': [('viola', 55, .15, 1300), ('cello', 48, .13, 900), ('viola', 64, .11, 1500)],    # G, then C, and the third only with the gift
    'night': [('cello', 53, .13, 900), ('viola', 57, .12, 1200), ('viola', 60, .10, 1300)],      # F major, close together: a small warm room
    'workshop': [('cello', 40, .15, 800), ('viola', 55, .12, 1200), ('viola', 60, .12, 1400)],   # C over a deep E
    'rain': [('cello', 53, .13, 1000), ('viola', 60, .11, 1400), ('viola', 65, .10, 1600)],      # F, open and light
    'friends': [('cello', 43, .12, 850), ('viola', 60, .11, 1400), ('viola', 64, .11, 1500)],    # C over G: nearly home
    'leading': [('cello', 43, .13, 850), ('viola', 59, .11, 1300), ('viola', 62, .10, 1400)],    # G: the breath before the key
    'home': [('cello', 48, .20, 900), ('viola', 55, .15, 1400), ('viola', 64, .12, 1600)],
}
MOTIF = (60, 67, 74, 76)                                                       # degrees 1, 5, 9, 10


class Film(Piece):
    """Piece whose beat is one second: the picture leads, not a metronome."""

    def __init__(self, name, seconds):
        super().__init__(name, seconds, 60)

    def hold(self, a, b, voices, attack=1.8, release=1.6):
        """Held notes from a to b (seconds). A bow is as long as its sample; a longer note takes a second one, blended over a second."""
        for section, m, v, top in voices:
            t = a
            while t < b - .4:
                d = min(b - t, 6.4)
                if 0 < b - t - d < 2.2:
                    d = (b - t) / 2 + .5
                self.bow(t, m, d, v, section, attack=attack if t == a else 1.1, release=release if t + d >= b - .05 else 1.1, bright=top)
                t += d if t + d >= b - .05 else d - .5

    def notes(self, at, step, seq, vel, ring=3.4, body=True):
        """Single felt notes; the lower octave gives them wood without being heard as a note of its own."""
        for i, m in enumerate(seq):
            v = vel * (1 + .05 * i)
            self.pno(at + i * step, m, ring, v)
            if body and m >= 60:
                self.pno(at + i * step, m - 12, ring * .8, v * .42)


def place(speech_end, next_word, n, step=.52, after=.62, before=.30):
    """Beginning and distance of n notes between the last word and the next first word; the key is released in the first half second."""
    a, b = speech_end + after, next_word - before
    if n > 1:
        step = min(step, max(.30, (b - a) / (n - 1)))
    return (a if n > 1 else min(a + .10, b)), step


def film45(t):
    p, mark = Film('overseas45', t['end'] + RING), Film('overseas45-mark', t['end'] + RING)
    c, s, first = t['cuts'], t['speech'], t['mark']
    # the string enters while the first voice is already speaking: nobody notices when it begins
    p.hold(s[0][0] + 1.3, c[1] + .25, HELD['morning'][:1], attack=3.6)
    p.hold(s[0][0] + 2.9, c[1] + .25, HELD['morning'][1:2], attack=2.8)
    p.hold(s[0][0] + 4.3, c[1] + .25, HELD['morning'][2:], attack=2.2)
    p.hold(c[1] - .10, c[2] + .25, HELD['night'], attack=2.0)
    p.hold(c[2] - .10, c[3] + .25, HELD['workshop'], attack=1.7)
    p.hold(c[3] - .10, c[4] + .20, HELD['rain'], attack=1.7)
    p.hold(c[4] - .10, s[4][1] + .1, HELD['friends'], attack=1.6)
    p.hold(s[4][1] - .3, first - .35, HELD['leading'], attack=1.0, release=.7)
    # one, two, three; and once more, higher, as a question
    a, d = place(s[0][1], s[1][0], 1)
    p.notes(a, d, MOTIF[:1], .30, 4.2)
    a, d = place(s[1][1], s[2][0], 2)
    p.notes(a, d, MOTIF[:2], .28, 3.8)
    a, d = place(s[2][1], s[3][0], 3)
    p.notes(a, d, MOTIF[:3], .23, 3.6)
    a, d = place(s[3][1], s[4][0], 3)
    p.notes(a, d, [m + 12 for m in MOTIF[:3]], .27, 3.0, body=False)
    close(p, mark, first, t['last'])
    return p, mark


def film15(t):
    p, mark = Film('overseas15', t['end'] + RING), Film('overseas15-mark', t['end'] + RING)
    c, s, first = t['cuts'], t['speech'], t['mark']
    p.hold(s[0][0] + .8, c[1] + .2, HELD['morning'], attack=2.4)
    p.hold(c[1] - .1, s[1][1] + .1, HELD['friends'], attack=1.4)
    p.hold(s[1][1] - .3, first - .3, HELD['leading'], attack=.8, release=.6)
    a, d = place(s[0][1], s[1][0], 1, after=.42, before=.22)
    p.notes(a, d, MOTIF[:1], .29, 3.0)
    close(p, mark, first, t['last'])
    return p, mark


def close(p, mark, first, last):
    """The lights answer: the mark, then a held C, two notes on the way back, and the note with which the piece began."""
    mark.chime(first, .62, 4.4)
    p.hold(first, first + 5.2, HELD['home'], attack=.9, release=3.2)
    p.notes(last[0], last[1] - last[0], (67, 60), .15, 4.6)


def stem(p, buses, gains, room=.34, size=2.7, damp=3400, low=50):
    """Dry sound and room of some buses; below "low" the samples hold only the rumble of the room they were recorded in.
    Everything here is linear, therefore the stems add up to the piece."""
    x = e.highpass(sum(p.bus[k].x * gains.get(k, 1.0) for k in buses), low, 3)
    return (x + e.room(x * room, size, damp, seed=3))[:int(p.seconds * e.SR)]


def under(x, speech, down=4.0, early=.5, late=.9):
    """The held string makes room for a voice: a few dB, over half a second, like a player who listens."""
    t, d = [0.0], [0.0]
    for a, b in speech:
        t += [max(a - early, t[-1] + .01), a + .15, b, b + late]
        d += [d[-1], -down, -down, 0.0]
    return x * (10 ** (np.interp(np.arange(len(x)) / e.SR, t, d) / 20))[:, None]


def render(name, t, out):
    p, m = {'45': film45, '15': film15}[name](t)
    s = dict(strings=under(stem(p, ['strings'], {}, room=.42), t['speech']) * GAIN['strings'], piano=stem(p, ['piano'], {}, room=.36, low=95) * GAIN['piano'],
             mark=stem(m, ['piano', 'chip', 'glock'], dict(piano=.9, chip=.50, glock=.80), room=.38, low=80) * GAIN['mark'])
    n = int(p.seconds * e.SR)
    s = {k: e.fade(v[:n], 0, 1.5) for k, v in s.items()}
    s[''] = sum(s.values())
    peak = np.abs(s['']).max()
    if peak > .89:
        raise SystemExit(f'too loud: {peak:.2f}')
    for k, v in s.items():
        f = os.path.join(out, f'overseas{name}' + (f'-{k}' if k else '') + '.wav')
        e.write(f, v)
        q = e.loudness(f)
        print(f'{os.path.basename(f):<26} {n / e.SR:5.1f} s  {q["I"]:6.1f} LUFS  {q["TP"]:6.1f} dBTP', flush=True)


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    if 'times' in o:
        for k, v in json.load(open(o['times'], encoding='utf-8')).items():
            if k in CUTS:
                CUTS[k] = {q: v.get(q, CUTS[k][q]) for q in CUTS[k]}
    os.makedirs(a[0], exist_ok=True)
    for k in o.get('cut', '45,15').split(','):
        render(k, CUTS[k], a[0])
