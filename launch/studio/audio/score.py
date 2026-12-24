"""The music of the campaign, written as code and rendered offline.

    VSCO_DIR=... SCORE_CACHE=... python3 score.py <piece|all> <out folder>

Pieces
  save60, save30, save15   the main film. The tune is "Ah ! vous dirai-je, maman" (France, 1761, public domain), known
                           as "Twinkle, Twinkle, Little Star" and in Chinese as a children's song. In 1988 the girl
                           forgets it half way; the score goes on from there and completes it at the end.
  keys20                   "Some things deserve a real button": the keys are the percussion
  night25                  "Two in the morning"
  inside30                 "All the way in"
  first20                  "First times happen once"
  slow25                   "Take your time"
  pixel20                  "Press A to continue", 8-bit voices only
  colors12                 a loop
  cards45zh, cards45en     "Life cards": one chord for each card, timed by ../blender/cardfilm.json
  chime                    the four notes at the end of every film (1 5 9 10 of the key)

All other tunes are original. The function of each piece returns stereo audio; `render` adds room, level and limiter.
"""
import os
import sys

import numpy as np

from engine import SR, Track, fade, highpass, limiter, lowpass, loudness, noise, piano, pulse, rng, room, sampled, triangle, write

C, D, E, F, G, A, B = 60, 62, 64, 65, 67, 69, 71


class Piece:
    def __init__(self, name, seconds, bpm, key=0):
        self.name, self.seconds, self.beat, self.key = name, seconds, 60 / bpm, key
        self.bus = {k: Track(seconds) for k in ('piano', 'strings', 'chip', 'glock', 'hit')}
        self.g = rng(name)

    def t(self, beat):
        return beat * self.beat

    def human(self, k=0.010):
        return float(self.g.normal(0, k))

    def pno(self, beat, notes, dur, vel, felt=1.0, roll=0.0, pan=0.0):
        for i, m in enumerate(notes if isinstance(notes, (list, tuple)) else [notes]):
            v = float(np.clip(vel * (1 + self.g.normal(0, .05)), .05, 1))
            self.bus['piano'].add(piano(m + self.key, dur * self.beat, v, felt), self.t(beat) + i * roll + self.human(), pan=pan + (m - 64) / 90)

    def bow(self, beat, notes, dur, vel, section='cello', attack=0.35, release=0.9, bright=None, swell=None):
        for m in notes if isinstance(notes, (list, tuple)) else [notes]:
            d = dur * self.beat
            y = sampled(section, m + self.key, d, vel, release=release, attack=attack, bright=bright)
            if swell:
                n = len(y)
                y = y * np.interp(np.arange(n) / n, [0, .5, 1], [swell[0], swell[1], swell[2] if len(swell) > 2 else swell[0]])[:, None]
            self.bus['strings'].add(y, self.t(beat) + self.human(.015), pan={'cello': .25, 'viola': .1, 'violin': -.3}[section])

    def chip(self, beat, m, dur, vel, duty=.25, pan=0.0, **k):
        self.bus['chip'].add(pulse(m + self.key, dur * self.beat, vel, duty, **k), self.t(beat), pan=pan)

    def bass(self, beat, m, dur, vel):
        self.bus['chip'].add(triangle(m + self.key, dur * self.beat, vel), self.t(beat))

    def glk(self, beat, m, vel, dur=2.5, pan=-.15):
        self.bus['glock'].add(sampled('glock', m + self.key, dur, vel, release=.8, bright=7500), self.t(beat) + self.human(.004), pan=pan)

    def tick(self, beat, vel, color=7000, decay=.018, seed=0, pan=0.0, metal=False):
        self.bus['hit'].add(noise(.25, vel, color, decay, seed, metal), self.t(beat), pan=pan)

    def chime(self, beat, vel=.8, long=4.0, chip=True, step=.105):
        """1 5 9 10: the campaign's sound mark."""
        for i, m in enumerate((72, 79, 86, 88)):
            at = beat + i * step / self.beat
            if chip:
                self.chip(at, m, (long if i == 3 else .5) / self.beat * (.45 if i == 3 else 1), vel * .20, duty=.25, decay=.16, sustain=.25, bright=6500, release=.25)
            self.glk(at, m, vel * .42, dur=long if i == 3 else 1.2)
        self.pno(beat, [48, 60], long / self.beat, vel * .42)

    def mix(self, piano_room=.24, strings_room=.34, chip_room=.16, glock_room=.42, size=2.4, damp=3800, gains=None):
        g = dict(piano=1.0, strings=.9, chip=.62, glock=.8, hit=.8)
        g.update(gains or {})
        send = dict(piano=piano_room, strings=strings_room, chip=chip_room, glock=glock_room, hit=.12)
        dry = sum(self.bus[k].x * g[k] for k in self.bus)
        wet = sum(self.bus[k].x * g[k] * send[k] for k in self.bus)
        y = dry + room(wet, size, damp, seed=3) * 1.0
        return highpass(y, 32, 1)[:int(self.seconds * SR)]


# ---- the main film -----------------------------------------------------------------------------------------------------
TUNE_A = [(0, C), (1, C), (2, G), (3, G), (4, A), (5, A), (6, G, 2), (8, F), (9, F), (10, E), (11, E), (12, D), (13, D), (14, C, 2)]
TUNE_B = [(0, G), (1, G), (2, F), (3, F), (4, E), (5, E), (6, D, 2)]


def line(tune):
    return [(n[0], n[1], n[2] if len(n) > 2 else 1) for n in tune]


def save60():
    """72 beats a minute, 18 bars of four. Seconds of the picture: bar x 3.333."""
    p = Piece('save60', 60, 72)
    b = lambda bar, beat=0: bar * 4 + beat  # noqa: E731
    # 1995, bars 3-4: the piano takes the tune where the girl stopped
    p.pno(b(3) - .5, [48], 4.5, .20)
    for n, m, d in line(TUNE_B):
        p.pno(b(3) + n, m + 12, d * 1.4, .40 if n % 4 == 0 else .34)
    for at, ch, v in ((0, (52, 59, 62), .22), (2, (50, 57, 60), .20), (4, (52, 55, 62), .22), (6, (43, 53, 60), .20)):
        p.pno(b(3) + at, ch, 2.1, v, roll=.012)
    # bar 5: the same line on the television, 8-bit and twice as fast; its last note is the save sound (bar 6: nothing)
    for n, m, d in line(TUNE_B)[:-1]:
        p.chip(b(5) + n / 2, m + 12, d * .41, .30, duty=.25, decay=.16, sustain=.5, bright=7000)
        p.chip(b(5) + n / 2 + .25, m + 7 if m != 64 else m + 8, .16, .10, duty=.125, decay=.08, sustain=.2, pan=.3)
    for i, m in enumerate((48, 55, 60, 55, 53, 57, 60, 57, 52, 55, 60, 55)):
        p.bass(b(5) + i * .25, m, .21, .32)
    for i in range(6):
        p.tick(b(5) + i * .5, .18 if i % 2 else .10, 8000, .016, i, pan=.12)
    for i, m in enumerate((72, 79, 86, 88)):
        p.chip(b(5, 3) + i * .105 / p.beat, m, (.9 if i == 3 else .11) / p.beat, .26, duty=.25, decay=.3 if i == 3 else .1, sustain=.3, bright=6800, release=.2)
    # bars 6-7: she leaves; long values, wide spacing
    p.bow(b(6, .6), [45, 52], 4.6, .34, 'cello', attack=1.3, release=1.4, bright=1800)
    p.pno(b(6, .8), [45], 3.4, .26)
    p.pno(b(6, 1.6), [76], 3, .24)
    p.pno(b(6, 3), [74], 2, .20)
    p.pno(b(7), [41, 53], 4, .24)
    p.pno(b(7, 1), [72], 3, .22)
    p.pno(b(7, 3), [71], 1.4, .17)
    p.bow(b(7), [41, 48], 4.2, .28, 'cello', attack=1.0, release=1.4, bright=1700)
    # bars 8-9: today; the tune returns from its beginning
    for n, m, d in line(TUNE_A)[:7]:
        p.pno(b(8) + n, m, d * 1.5, .40)
        p.bow(b(8) + n - .06, m - 12, d * 1.08, .40, 'cello', attack=.14, release=.35, bright=2600)
    for at, ch, v in ((0, (48, 55, 64), .22), (2, (52, 59, 62), .22), (4, (41, 53, 60, 64), .23), (6, (52, 55, 60), .21)):
        p.pno(b(8) + at, ch, 2.1, v, roll=.014)
    p.bow(b(8), [60, 64], 4.2, .20, 'viola', attack=1.0, release=.9, bright=2400)
    p.bow(b(9), [60, 65], 2.1, .22, 'viola', attack=.5, release=.7, bright=2400)
    p.bow(b(9, 2), [55, 64], 2.2, .22, 'viola', attack=.5, release=.9, bright=2400)
    # bar 10: breath before the key; the click of the picture stands at beat 2
    p.bow(b(10), [50, 57, 65], 1.9, .24, 'viola', attack=.4, release=.5, bright=2200)
    p.pno(b(10), [38, 50], 2, .22)
    # bars 11-14: his voice; almost nothing
    for bar, ch, d in ((10.9, (53, 60, 64), 4.6), (12.05, (52, 59, 62), 4.2), (13.05, (50, 57, 60), 4.0), (14, (53, 59, 62), 3.2)):
        p.bow(b(bar), ch, d, .145, 'viola', attack=1.3, release=1.2, bright=1500)
    p.bow(b(11), [41], 4.6, .15, 'cello', attack=1.4, release=1.4, bright=900)
    p.bow(b(14), [43], 3.2, .17, 'cello', attack=.8, release=.9, bright=1200)
    p.pno(b(12, 1.2), [79], 2, .11)
    p.pno(b(13, .7), [81], 2, .11)
    sung(p, 49.6, .20)
    # her last note fades in the quiet room; then everyone repeats the line that was missing for thirty-eight years,
    # and its last note is the moment at which the A key goes down (bar 17)
    ending(p, b(16, 1), .5, .86)
    p.bow(b(17), [48, 55], 3.4, .28, 'cello', attack=.2, release=2.2, bright=1700)
    p.bow(b(17), [64, 67], 3.2, .19, 'viola', attack=.3, release=2.4, bright=2200)
    p.chime(b(17), .56, 3.6)
    return fade(p.mix(), 0, 1.0)


HER = (0, .37, 1.02, 1.36, 1.96, 2.37, 2.80)         # the time of the granddaughter in seconds: F F E E D D C (audio/sing.py)


def sung(p, at, v=.2):
    """Three quiet chords under the girl, placed on her syllables. The piano follows her, she does not follow the piano."""
    t = lambda i: (at + HER[i] - .02) / p.beat  # noqa: E731
    for i, ch, d in ((0, (41, 48, 57), 1.2), (2, (40, 48, 55), 1.1), (4, (38, 45, 53), .5), (5, (43, 50, 53), .5), (6, (36, 48, 55, 60), 1.6)):
        p.pno(t(i), ch, d * 1.6, v * (1.1 if i == 6 else 1), roll=.02)
    p.bow(t(2), [48, 55], (HER[4] - HER[2]) / p.beat + .3, v * .55, 'viola', attack=.5, release=.6, bright=1500)
    p.bow(t(4), [50, 53], (HER[6] - HER[4]) / p.beat + .2, v * .6, 'viola', attack=.3, release=.5, bright=1600)
    p.bow(t(6), [48, 52, 55], 1.7, v * .7, 'viola', attack=.3, release=.8, bright=1800)


def ending(p, at, unit=.5, v=1.0):
    """The last line of the tune (F F E E D D C) for everyone; unit is the length of a note in beats."""
    for n, m, d in line(TUNE_A)[7:]:
        n -= 8
        w = v * (1 + .04 * n)
        p.pno(at + n * unit, [m, m + 12], d * unit * 1.8, .50 * w)
        p.bow(at + n * unit - .06, m + 12, d * unit * 1.1, .34 * w, 'violin', attack=.10, release=.4, bright=5200)
        p.bow(at + n * unit - .06, m, d * unit * 1.1, .32 * w, 'viola', attack=.10, release=.4, bright=3600)
        p.glk(at + n * unit, m + 24, .14 * v)
    for q, ch in ((0, (41, 48, 57, 60)), (2, (40, 48, 55, 60)), (4, (38, 45, 53, 60)), (5, (43, 50, 53, 59)), (6, (36, 48, 55, 64))):
        p.pno(at + q * unit, ch, 2.2 * unit * 1.4, .33 * v, roll=.02)
        p.bow(at + q * unit - .05, ch[0] if ch[0] > 40 else ch[0] + 12, (2.1 if q != 4 else 1.1) * unit * 1.05, .40 * v, 'cello', attack=.14, release=.6, bright=2200)


def save30():
    """Cut-down: tune A, breath, voice, her line. 72 beats, 9 bars."""
    p = Piece('save30', 30, 72)
    b = lambda bar, beat=0: bar * 4 + beat  # noqa: E731
    for n, m, d in line(TUNE_A)[:7]:
        p.pno(b(1.5) + n, m + 12, d * 1.5, .36)
    for at, ch in ((0, (48, 55, 64)), (2, (52, 59, 62)), (4, (41, 53, 60, 64)), (6, (52, 55, 60))):
        p.pno(b(1.5) + at, ch, 2.1, .21, roll=.014)
    p.bow(b(1.5), [48, 55], 4.2, .22, 'cello', attack=1.0, release=.9, bright=1700)
    p.bow(b(2.5), [53, 60], 4.2, .24, 'cello', attack=.6, release=.9, bright=1700)
    p.bow(b(3.6), [50, 57, 65], 1.6, .20, 'viola', attack=.4, release=.5, bright=2200)
    for bar, ch, d in ((4.2, (53, 60, 64), 4.4), (5.3, (52, 59, 62), 4.0), (6.1, (53, 59, 62), 2.0)):
        p.bow(b(bar), ch, d, .150, 'viola', attack=1.0, release=1.0, bright=1500)
    sung(p, 21.95, .22)
    p.bow(b(7.45), [48, 55], 5.0, .24, 'cello', attack=.5, release=1.8, bright=1700)
    p.bow(b(7.7), [60, 64, 67], 4.2, .18, 'viola', attack=.6, release=1.8, bright=2200)
    p.chime(b(8.05), .60, 2.9)
    return fade(p.mix(), 0, .8)


def save15():
    """The song in one breath: she begins it, the granddaughter ends it. The first line is sung without music."""
    p = Piece('save15', 15, 76)
    b = 1 / p.beat
    p.pno(3.05 * b, [48, 55, 64, 72], 3, .30, roll=.02)
    p.bow(3.0 * b, [48, 55], 3.6, .24, 'cello', attack=.7, release=.8, bright=1700)
    p.pno(5.0 * b, [50, 57, 65], 2, .24, roll=.02)
    p.bow(5.0 * b, [50, 57, 65], 1.9, .22, 'viola', attack=.5, release=.5, bright=2200)
    sung(p, 7.50, .26)
    p.bow(10.4 * b, [48, 55], 4.6, .24, 'cello', attack=.4, release=1.6, bright=1700)
    p.bow(10.5 * b, [60, 64, 67], 4.4, .18, 'viola', attack=.5, release=1.6, bright=2200)
    p.chime(11.55 * b, .60, 3.0)
    return fade(p.mix(), 0, .8)


# ---- the other films ------------------------------------------------------------------------------------------------------
def keys20():
    """Percussion made of keys, a triangle bass, short pulses; 104 beats, F minor to A flat. The clicks are added in the mix."""
    p = Piece('keys20', 21.5, 104, key=5)
    n = int(20 / p.beat)
    roots = [36, 36, 44, 43]
    for bar in range(1, n // 4):
        r = roots[bar % 4]
        for at, d in ((0, .7), (1.5, .4), (2.5, .4)) if bar > 1 else ((0, 1.5),):
            p.bass(bar * 4 + at, r + (12 if at == 2.5 else 0), d, .42)
        if bar >= 3:
            for i, m in enumerate((60, 63, 67, 70, 67, 63, 72, 70)):
                p.chip(bar * 4 + i * .5, m + (0 if bar % 4 < 2 else (-4 if bar % 4 == 2 else -5) + (4 if m in (63,) else 0)), .22, .085, duty=.125, decay=.07, sustain=.1, pan=(-1) ** i * .35, bright=5200)
        if bar >= 4:
            p.bow(bar * 4, [r + 24, r + 31], 4.1, .16, 'viola', attack=.5, release=.6, bright=2000)
    p.chime(n - 4 + .5, .8, 3.8)
    return fade(p.mix(chip_room=.10, size=1.4), 0, .8)


def night25():
    """Low room, a slow arpeggio that waits; 66 beats, A minor, ends open in C."""
    p = Piece('night25', 22, 66)
    ch = [(45, 52, 60, 64), (41, 53, 60, 64), (38, 50, 57, 65), (40, 52, 59, 62), (41, 53, 60, 67), (43, 50, 59, 65)]
    for i, c in enumerate(ch):
        p.bow(i * 4, c[:2], 4.4, .22, 'cello', attack=1.2, release=1.6, bright=1100)
        p.bow(i * 4 + .4, c[2:], 4.2, .11, 'viola', attack=1.6, release=1.6, bright=1300)
        for k in range(8):
            m = (c[1], c[2], c[3], c[2])[k % 4] + 12
            p.chip(i * 4 + k * .5, m, .30, .050 if i else .035, duty=.125, decay=.12, sustain=.12, pan=(-1) ** k * .3, bright=2600)
    for at, m, v in ((6.0, 76, .20), (7.5, 74, .16), (10, 72, .18), (14, 71, .18), (15.5, 74, .16), (17.5, 79, .20)):
        p.pno(at, m, 3, v)
    p.chime(19.5, .72, 3.9)
    return fade(p.mix(piano_room=.36, chip_room=.30, size=3.2, damp=3000), 1.0, .8)


THEME = [(0, 76, 1.5), (1.5, 74, .5), (2, 72, 1), (3, 69, 1), (4, 74, 1.5), (5.5, 72, .5), (6, 71, 1), (7, 67, 1),
         (8, 71, 1), (9, 74, 1), (10, 79, 1.5), (11.5, 76, .5), (12, 72, 3),
         (16, 77, 1.5), (17.5, 76, .5), (18, 74, 1), (19, 69, 1), (20, 76, 1.5), (21.5, 74, .5), (22, 71, 1), (23, 74, 1), (24, 72, 3)]
CHORDS = [(41, 57, 60, 64), (43, 55, 59, 62), (40, 55, 59, 62), (45, 57, 60, 64), (38, 53, 57, 60), (43, 53, 59, 62), (48, 55, 64, 67)]


def inside30():
    """The original theme over a steady pulse of eighths; 84 beats."""
    p = Piece('inside30', 30, 84)
    for i, c in enumerate(CHORDS):
        at = 4 + i * 4
        for k in range(8):
            p.pno(at + k * .5, (c[1], c[2], c[3], c[2], c[1] + 12, c[3], c[2], c[3])[k], .9, .20 + .02 * i, pan=-.1)
        p.pno(at, c[0], 4, .30)
        if i:
            p.bow(at, [c[0] if c[0] > 40 else c[0] + 12], 4.2, .20 + .03 * i, 'cello', attack=.3, release=.8, bright=1700)
        if i > 1:
            p.bow(at, c[2:], 4.2, .10 + .025 * i, 'viola', attack=.5, release=.8, bright=2600)
    for k in range(8):
        p.pno(k * .5, (57, 60, 64, 60, 57, 64, 60, 64)[k], .9, .15)
    for at, m, d in THEME:
        p.pno(4 + at, m, d * 1.3, .40)
        if at >= 16:
            p.bow(4 + at - .06, m, d * 1.05, .30, 'violin', attack=.12, release=.4, bright=5000)
            p.glk(4 + at, m + 12, .10)
    p.chime(36.6, .8, 3.4)
    return fade(p.mix(), 0, .9)


def first20():
    """Light and bright, glockenspiel and pulses; 96 beats."""
    p = Piece('first20', 22, 96)
    seq = [(48, 55, 64), (53, 57, 65), (45, 55, 60), (43, 55, 62), (48, 55, 64), (41, 57, 60), (43, 53, 59), (48, 60, 64)]
    for i, c in enumerate(seq[:7]):
        for k, m in enumerate((c[0], c[2], c[1], c[2])):
            p.pno(i * 4 + k, m, 1.1, .26 if k else .32)
        p.bow(i * 4, [c[1]], 4.1, .16, 'viola', attack=.5, release=.7, bright=2600)
    tune = [(0, 79, 1), (1, 76, .5), (1.5, 74, .5), (2, 72, 1.5), (4, 81, 1), (5, 79, .5), (5.5, 76, .5), (6, 77, 1.5), (8, 76, 1), (9, 79, .5), (9.5, 84, .5), (10, 83, 1), (11, 79, 1), (12, 81, 1), (13, 79, .5), (13.5, 74, .5), (14, 74, 2),
            (16, 79, 1), (17, 76, .5), (17.5, 74, .5), (18, 72, 1.5), (20, 77, 1), (21, 81, .5), (21.5, 84, .5), (22, 81, 2), (24, 79, 1), (25, 77, .5), (25.5, 74, .5), (26, 71, 1.5)]
    for at, m, d in tune:
        p.glk(at, m, .20)
        p.chip(at, m, d * .7, .105, duty=.25, decay=.14, sustain=.25, bright=5200)
    p.chime(28.4, .8, 4.0)
    return fade(p.mix(chip_room=.22), 0, .8)


def slow25():
    """Piano and cello, much air; 60 beats, the voice of the grandmother stands in front."""
    p = Piece('slow25', 25, 60, key=-2)
    for at, c in ((0, (48, 55, 64)), (4, (45, 52, 60)), (8, (41, 53, 60)), (12, (43, 50, 59)), (16, (41, 53, 57)), (18, (43, 53, 59)), (20, (48, 55, 64))):
        p.pno(at, c, 3.8, .20, roll=.05)
        p.bow(at + .2, [c[0]], 3.9, .16, 'cello', attack=1.2, release=1.4, bright=1000)
    for at, m, v in ((1.5, 79, .22), (2.5, 76, .20), (5.5, 74, .18), (6.5, 72, .20), (9.5, 77, .20), (10.5, 76, .18), (13.5, 74, .18), (16, 81, .26), (17, 79, .24), (18, 77, .26), (19, 74, .24), (20, 72, .28)):
        p.pno(at, m, 2.4, v)
    p.chime(21.6, .7, 3.0)
    return fade(p.mix(piano_room=.34, size=2.8), .3, .9)


def pixel20():
    """Only the four voices of an 8-bit machine; 120 beats, original."""
    p = Piece('pixel20', 21.5, 120)
    lead = [(0, 72, .5), (.5, 76, .5), (1, 79, .75), (2, 77, .5), (2.5, 76, .5), (3, 74, .75), (4, 76, .5), (4.5, 74, .5), (5, 72, 1), (6, 69, .5), (6.5, 71, .5), (7, 72, .75),
            (8, 74, .5), (8.5, 77, .5), (9, 81, .75), (10, 79, .5), (10.5, 77, .5), (11, 76, .75), (12, 77, .5), (12.5, 76, .5), (13, 74, 1), (14, 71, .5), (14.5, 74, .5), (15, 79, .75)]
    roots = [48, 53, 45, 53, 50, 48, 43, 43]
    for rep in range(2):
        o = rep * 16
        for at, m, d in lead:
            p.chip(o + at, m, d * .9, .30, duty=.5 if rep else .25, decay=.16, sustain=.45, vibrato=12 if d > .7 else 0)
            p.chip(o + at + .25, m - (12 if rep == 0 else 5), d * .5, .10, duty=.125, decay=.08, sustain=.2, pan=.35)
        for i in range(32):
            r = roots[(i // 4) % 8]
            p.bass(o + i * .5, r + (12 if i % 2 else 0) - 0, .4, .40)
        for i in range(32):
            p.tick(o + i * .5, .22 if i % 4 == 2 else .09, 9000, .03 if i % 4 == 2 else .012, i, pan=.1)
    for i, m in enumerate((72, 76, 79, 84)):
        p.chip(32 + i * .5, m, .45, .26, duty=.25, decay=.2, sustain=.4)
        p.bass(32 + i * .5, m - 24, .45, .36)
    p.chime(35.0, .8, 3.7)
    return fade(p.mix(chip_room=.06, size=1.0, gains=dict(chip=.9)), 0, .5)


def adend():
    """Under the last words of a scene, then the sound mark at 3.0 s: joins any film, C major."""
    p = Piece('adend', 7.2, 60)
    p.bow(0, [55, 64], 3.3, .13, 'viola', attack=1.6, release=.9, bright=1700)
    p.bow(0, [48], 3.3, .12, 'cello', attack=1.8, release=.9, bright=1100)
    for at, m, v in ((.9, 76, .15), (1.7, 74, .14), (2.35, 72, .15)):
        p.pno(at, m, 2.4, v)
    p.bow(3.0, [48, 55, 64], 3.4, .17, 'viola', attack=.4, release=1.6, bright=2000)
    p.chime(3.0, .62, 3.6)
    return fade(p.mix(piano_room=.32, size=2.6), .4, 1.0)


def cards45(lang):
    """Life cards: felt piano in quiet eighths. A new chord for every card, on the beat next to the moment the camera arrives; a few
    notes of melody only while it travels, so that they never meet a voice. Strings come in with the third card; the last chord
    stays open until the four notes of the closing resolve it. 72 beats a minute."""
    import json
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender', 'cardfilm.json')))['cuts']['full'][lang]
    p = Piece('cards45', 45, 72, key=-2)
    q = lambda s: round(s / p.beat * 2) / 2                                    # noqa: E731 - nearest eighth
    S = d['stations']
    at = [0] + [q(s['arrive'] - .35) for s in S[1:]] + [q(41.45)]
    go = [q(s['leave']) for s in S[:-1]]
    # root and three upper notes, pattern low - mid - high - mid
    chords = [(48, 55, 62, 64), (45, 52, 60, 67), (41, 48, 57, 64), (40, 48, 55, 62), (38, 53, 57, 64), (43, 53, 60, 62), (41, 55, 57, 60)]
    for i, c in enumerate(chords):
        b, n = at[i], int((at[i + 1] - at[i]) * 2)
        for k in range(n):
            m = (c[0], c[1], c[3], c[2], c[1] + 12, c[2], c[3], c[1])[k % 8]
            if i == 6 and k > n - 5:                                           # the question: the figure stops, the chord stays
                break
            p.pno(b + k * .5, m, 1.6 if k % 8 else 3.6, (.27 if k % 8 == 0 else .19 if k % 2 == 0 else .155) * (1.0 if i else min(1, .7 + k * .03)))
        if i >= 2:
            v = (.10, .12, .13, .14, .17)[i - 2]
            p.bow(b, [c[0]], at[i + 1] - b + .5, v, 'cello', attack=1.4, release=1.3, bright=1100)
            p.bow(b + .5, [c[1] + 12 if i > 3 else c[2]], at[i + 1] - b, v * .8, 'viola', attack=1.6, release=1.3, bright=1700)
    tunes = [((0, 76, .5), (.5, 79, .5), (1, 84, 1.5)), ((0, 79, .5), (.5, 81, .5), (1, 76, 1.5)), ((0, 77, .5), (.5, 76, .5), (1, 74, 1.5)), ((0, 72, .5), (.5, 76, .5), (1, 81, 1.5)),
             ((0, 81, .5), (.5, 79, .5), (1, 77, 1.5)), ((0, 74, .5), (.5, 77, .5), (1, 79, .5), (1.5, 84, 2.5))]
    for b, t in zip(go, tunes):
        for o, m, n in t:
            p.pno(b + o, m, n + 1.2, .30)
            p.glk(b + o, m, .13)
    e = q(S[-1]['arrive'] + .9)
    for o, m in ((0, 72), (.5, 79), (1, 86)):                                  # three of the four notes of the sound mark, as a question
        p.glk(e + o, m, .15, dur=3)
        p.pno(e + o, m, 3, .22)
    p.chime(41.45 / p.beat, .75, 3.0)
    x = p.mix(piano_room=.32, size=2.7)
    n = np.stack([lowpass(rng('tape' + c).normal(0, 1, len(x)), 5200) for c in 'lr'], 1)
    x += n / np.sqrt((n ** 2).mean()) * 10 ** (-59 / 20)                       # a breath of tape: the one room that all six voices share
    return fade(x, .25, .9)


def cards45zh():
    return cards45('zh')


def cards45en():
    return cards45('en')


def colors12():
    """Two bars of four chords, joins its own beginning; 80 beats, 16 beats = 12 seconds."""
    p = Piece('colors12', 12, 80)
    p.bus = {k: Track(24) for k in p.bus}
    p.seconds = 24
    for rep in range(2):
        for i, c in enumerate(((41, 57, 60, 64), (43, 55, 59, 62), (40, 55, 59, 62), (45, 57, 60, 64))):
            at = rep * 16 + i * 4
            for k in range(8):
                p.pno(at + k * .5, (c[1], c[2], c[3], c[2], c[1] + 12, c[3], c[2], c[3])[k], .9, .24)
                p.chip(at + k * .5, (c[1], c[2], c[3], c[2], c[1] + 12, c[3], c[2], c[3])[k] + 12, .25, .045, duty=.125, decay=.08, sustain=.1, pan=(-1) ** k * .4)
            p.pno(at, c[0], 4, .32)
            p.bow(at, [c[0], c[2]], 4.2, .20, 'cello', attack=.4, release=.8, bright=1700)
        for at, m, d in THEME[:13]:
            p.glk(rep * 16 + at, m, .18)
    return p.mix()[12 * SR:24 * SR]


def chime():
    p = Piece('chime', 4.5, 60)
    p.chime(.05, .9, 3.8)
    return fade(p.mix(), 0, .8)


PIECES = {f.__name__: f for f in (save60, save30, save15, keys20, night25, inside30, first20, slow25, pixel20, colors12, cards45zh, cards45en, adend, chime)}


def render(name, folder, target=-20.0):
    """Level the piece to a working loudness; the final level is set in the mix of each film."""
    x = PIECES[name]()
    f = os.path.join(folder, name + '.wav')
    x = x / np.abs(x).max() * .5
    write(f, x)
    q = loudness(f)
    x = limiter(x * 10 ** ((target - q['I']) / 20), .80)
    write(f, x)
    return name, loudness(f)


if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    for n in PIECES if sys.argv[1] == 'all' else sys.argv[1].split(','):
        print(*render(n, sys.argv[2]), flush=True)
