"""The sound pack of ANet Card: the sounds of the films that answer a hand, each one alone, and the rest of the set in the same voice.

    VSCO_DIR=... SCORE_CACHE=... python3 sounds.py <launch>/media/sounds --takes=<generated material>/audio [--page=<launch>/site] [--only=mark,take] [--wav] [--jobs=4]

Written: masters/<name>.flac (48 kHz, 24 bit), preview.mp3 (all in order), sounds.json (the table, which the campaign page reads), README.md, and with --page what the
landing page needs: src/assets/sound/sounds.mp3 (one file) and src/js/sound-map.js. --page alone writes only that. --wav writes the masters as WAV, too.

The masters are dry and mono, so that they can stand in any place; the four film sounds that are played on instruments keep the room they have there
(stereo). In the preview everything stands in the small wooden room of the landing page.

Where the sounds come from
  film      made again from the source of the films, with their numbers and seeds: the keys (fx in film/film.py), the four-note mark and the save sound of the
            television (score.py). Nothing is cut out of a mix.
  set       new, written for this pack with the instruments of the films: rubber keys, the voices of a sound chip, glockenspiel and felt piano (VSCO 2, CC0)
  take      moments of recordings that an audio model made for the film "Save": cut, cleaned, levelled

One idea holds the set together. The mark has four notes, the degrees 1, 5, 9 and 10 of C (C5 G5 D6 E6). They are shared out: when the card begins to
listen, it plays 1 and 5, when it has heard everything, 9, and with the written page comes 10. A request asks 1 5 9 and stops; Allow gives the 10, Deny goes
home to the 1, Later leaves it open. The end of a game is the mark backwards. Every pitch is one of C D E G A, therefore any two sounds may meet.

Two ways to make a sound
  parts     a short list of noise bursts, struck bodies, pulse voices, bars and moving air (see PARTS). The page computes these sounds itself from the same
            numbers (src/js/sound.js): no file, no waiting, a sharp beginning, and no two presses alike
  notes     what is played on the glockenspiel and the felt piano. The page has it in its one file

Levels: put down at 0 dB the sounds belong together. "heard" is what an ear makes of a short sound: K-weighted loudness of its loudest 150 ms, the mean (dB) of
the whole sound and of what a small loudspeaker leaves of it (300 Hz to 8 kHz). The A key is the measure, every other sound has its distance from it.
Every file begins with 1 ms of silence, then comes the sound; the end is faded; true peak at most -1 dBTP. Same input, same files.
"""
import json
import multiprocessing
import os
import re
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'film'))
import engine as e  # noqa: E402
import film  # noqa: E402
from score import Piece, chime  # noqa: E402

SR = e.SR
REF, TOP = -24.5, -1.0                                                          # loudness of the A key as heard (LUFS), highest true peak
LEAD = 48                                                                       # samples before the sound
SCALE = (0, 2, 4, 7, 9)                                                         # C D E G A; a pitch is a step of this scale, 0 = middle C, 5 = the C above it


# ---- parts ---------------------------------------------------------------------------------------------------------------------------------
# n  burst      at, rise, dying (s), from, to (Hz), level                       noise through a band
# s  body       at, pitch (Hz), dying (s), level, bend, rise                    something struck: a sine that dies away; bend: its pitch begins higher (or lower) by that share
# p  pulse      at, step, length, level, duty, decay, sustain, release, bright, from step, glide, tremolo        the lead voice of a sound chip (engine.py, pulse)
# b  bar        at, step, level, dying (s, at C5), hardness                     a bar of metal: its three partials and the mallet
# w  air        at, quality, level, [s, Hz, level, s, Hz, level, ...]           noise through a band that moves
def pitch(step):
    k = int(np.floor(step))
    semis = lambda i: 12 * (i // 5) + SCALE[i % 5]  # noqa: E731
    return 261.6256 * 2 ** ((semis(k) + (step - k) * (semis(k + 1) - semis(k))) / 12)


def biquad(kind, f, q=.7071):
    w = 2 * np.pi * f / SR
    a, c = np.sin(w) / (2 * q), np.cos(w)
    b = {'hp': ((1 + c) / 2, -(1 + c), (1 + c) / 2), 'lp': ((1 - c) / 2, 1 - c, (1 - c) / 2)}[kind]
    return np.array(b) / (1 + a), np.array((-2 * c, 1 - a)) / (1 + a)


def causal(x, *sections):
    """Second order sections as in a mixing desk: nothing rings ahead of an attack. Computed at once in the frequency domain."""
    n = 1 << int(np.ceil(np.log2(len(x) + SR // 4)))
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    h = np.ones(len(z), complex)
    for s in sections:
        b, a = biquad(*s)
        h *= (b[0] + b[1] * z + b[2] * z ** 2) / (1 + a[0] * z + a[1] * z ** 2)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * (h[:, None] if x.ndim > 1 else h), n, axis=0)[:len(x)]


def burst(g, rise, d, lo, hi, a):
    t = np.arange(int((rise + 7 * d + .004) * SR)) / SR
    x = g.standard_normal(len(t)) * np.where(t < rise, t / max(rise, 1e-9), np.exp(-(t - rise) / d))
    return causal(x, ('hp', lo), ('lp', hi)) * a


def body(f, d, a, bend=0.0, rise=0.0):
    t = np.arange(int((rise + 7 * d) * SR)) / SR
    return a * np.sin(2 * np.pi * f * (t + bend * d * (1 - np.exp(-t / d)))) * np.where(t < rise, t / max(rise, 1e-9), 1) * np.exp(-t / d)


def pulse(step, dur, a, duty=.25, decay=.1, sustain=.3, release=.03, bright=6000, start=None, glide=.03, tremolo=0):
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    f = np.full(n, pitch(step))
    if start is not None:
        f = pitch(step) * (pitch(start) / pitch(step)) ** np.exp(-t / glide)
    ph = np.cumsum(f) / SR
    y = np.zeros(n)
    for h in range(1, int(bright / f.max()) + 1):
        y += 2 / (h * np.pi) * np.sin(np.pi * h * duty) * np.cos(2 * np.pi * h * ph) * np.exp(-.5 * (h * f[0] / bright) ** 2)
    env = np.minimum(1, t / .004) * (sustain + (1 - sustain) * np.exp(-t / decay))
    if tremolo:
        env *= .55 - .45 * np.cos(2 * np.pi * tremolo * t)
    d = int(dur * SR)
    env[d:] *= np.linspace(1, 0, n - d)
    return y * env * a * .5


def bar(step, a, d, hard=1.0):
    """1 : 2.756 : 5.404 are the partials of a bar that lies free. Lower notes ring longer."""
    f = pitch(step)
    d *= (523.25 / f) ** .4
    return [('s', 0, f, d, a), *(('s', 0, f * r, d * k, a * v * hard) for r, k, v in ((2.756, .30, .24), (5.404, .11, .12)) if f * r < 9500), ('n', 0, .0002, .0015, 1500, 7000, a * .10 * hard)]


def air(g, q, a, path):
    t0 = np.array(path, float).reshape(-1, 3).T
    n = int(t0[0][-1] * SR)
    t = np.arange(n) / SR
    lev = np.interp(t, t0[0], t0[2])
    x = g.standard_normal(n)
    k, s, out = 1 / q, [0.0] * 4, np.zeros(n)
    for i in range(0, n, 32):                                                   # two band-passes one after the other; the pitch moves every 32 samples
        c = np.tan(np.pi * min(float(np.exp(np.interp(t[i], t0[0], np.log(t0[1])))), .45 * SR) / SR)
        a1 = 1 / (1 + c * (c + k))
        for j in range(i, min(i + 32, n)):
            v = x[j]
            for m in (0, 2):
                b = a1 * (s[m] + c * (v - s[m + 1]))
                l = s[m + 1] + c * b  # noqa: E741
                s[m], s[m + 1], v = 2 * b - s[m], 2 * l - s[m + 1], b * k
            out[j] = v
    return out * lev * a


def made(parts, *seed, shift=0):
    """Adds the parts up. shift: steps of the scale (only voices with a step move)."""
    g, out = e.rng('sound', *seed), []
    for kind, at, *v in parts:
        if kind == 'b':
            out += [(at, body(*q[1:]) if k == 's' else burst(g, *q[1:])) for k, *q in bar(v[0] + shift, *v[1:])]
        elif kind == 'p':
            out.append((at, pulse(v[0] + shift, *v[1:8], *(s if s is None else s + shift for s in v[8:9]), *v[9:])))
        else:
            out.append((at, {'n': lambda *w: burst(g, *w), 's': body, 'w': lambda *w: air(g, *w)}[kind](*v)))
    y = np.zeros(max(int(round(at * SR)) + len(x) for at, x in out) + 1)
    for at, x in out:
        k = int(round(at * SR))
        y[k:k + len(x)] += x
    m = min(96, len(y))
    y[-m:] *= np.linspace(1, 0, m)
    return y


# ---- the sounds that are made of parts -----------------------------------------------------------------------------------------------------
def knock(at, low=1.0, a=1.0):
    """A knuckle on wood (rooms.py, tap_wood)."""
    return [('s', at, 168 * low, .045, .5 * a), ('s', at, 312 * low, .032, .35 * a), ('s', at, 585 * low, .018, .22 * a), ('s', at, 940 * low, .010, .12 * a), ('n', at, .0006, .0022, 500, 5000, .25 * a)]


def drop(at, f, a):
    """A drop: the skin of the water, then the bubble, whose tone rises."""
    return [('s', at, f * 1.9, .021, a, -.47, .003), ('n', at, .0002, .0009, 1500, 9000, a * .5)]


# the keys of the films, number for number as in film.py (fx); every press is a new throw of the same dice
KEY = [('n', 0, 0, .006, 500, 3800, .55), ('s', 0, 178, .016, .85), ('s', .001, 324, .010, .40), ('n', 0, 0, .0016, 2500, 9000, .16)]
UP = [('n', 0, 0, .004, 900, 5200, .26), ('s', 0, 262, .009, .30)]
SNAP = [('n', 0, 0, .0022, 1800, 9000, .75), ('s', 0, 640, .006, .40), ('s', 0, 210, .012, .50)]
TICK = [('n', 0, 0, .0014, 3000, 11000, .60), ('s', 0, 1150, .004, .25)]
AIRY = [('n', 0, 0, .004, 2000, 5200, .42)]                                     # the way up gets more above 2 kHz, as in "Small things count": a telephone would not play it otherwise
WARM = [('s', 0, 356, .010, .30), ('s', 0, 534, .0075, .24)]                    # 178 Hz is out of reach for a small loudspeaker: from its 2nd and 3rd partial the ear adds it

PARTS = {
    'a-down': SNAP,
    'a-up': UP + AIRY,
    'cross-down': KEY + WARM,
    'cross-up': UP + [('n', 0, 0, .004, 1700, 5200, .30)],
    # START and SELECT: the same rubber, a smaller key, therefore higher, shorter, lighter
    'small-down': [('n', 0, 0, .0042, 700, 5200, .62), ('s', 0, 268, .011, .62), ('s', 0, 507, .0075, .34), ('n', 0, 0, .0012, 3000, 10000, .20)],
    'small-up': [('n', 0, 0, .0030, 1100, 6500, .50), ('s', 0, 380, .007, .32)],
    # the wide berry keys of the page: more rubber under the finger, lower and rounder than the keys of the card
    'page-down': [('n', 0, .0005, .0068, 420, 2900, .50), ('s', 0, 155, .019, .80, .10), ('s', 0, 309, .012, .46), ('s', 0, 462, .008, .26), ('n', 0, 0, .0013, 2400, 8000, .12)],
    'page-up': [('n', 0, .0004, .0036, 800, 5200, .42), ('s', 0, 241, .010, .34), ('s', 0, 478, .006, .16)],
    # the slider at the side: plastic runs along plastic, then the detent takes it. On ends a little higher than off
    'switch-on': [('n', 0, .034, .0012, 2000, 5200, .17), ('n', .036, 0, .0022, 1500, 9000, .62), ('s', .036, 560, .007, .42), ('s', .036, 224, .014, .55), ('n', .049, 0, .0014, 2200, 9500, .26), ('s', .049, 820, .004, .14)],
    'switch-off': [('n', 0, .034, .0012, 1700, 4600, .17), ('n', .036, 0, .0024, 1300, 8000, .62), ('s', .036, 470, .008, .42), ('s', .036, 188, .016, .55), ('n', .047, 0, .0014, 2000, 9000, .22), ('s', .047, 690, .004, .14)],
    'wheel': TICK,
    'type': [('n', 0, .0003, .0021, 1700, 7200, .50), ('s', 0, 1010, .003, .18)],                    # a pencil touches paper
    # the save sound of the television in 1995 (film "Save", bar 5): the mark on the pulse voice alone
    'save': [('p', i * .105, s, .9 if i == 3 else .11, .26, .25, .3 if i == 3 else .1, .3, .2, 6800) for i, s in enumerate((5, 8, 11, 12))],
    'sent': [('p', .004, 8, .040, .30, .25, .04, .3, .03, 5200), ('p', .064, 10, .055, .34, .25, .05, .25, .09, 5600), ('b', .064, 10, .10, .09, .7), ('w', 0, .9, .20, [0, 900, 0, .02, 1200, .5, .10, 3400, .7, .17, 5000, 0])],
    # games
    'jump': [('p', 0, 4, .10, .45, .25, .055, .10, .06, 3600, 0, .034), ('n', 0, .001, .006, 500, 2400, .10)],                       # the pulse voice slides up a sixth and thins out
    'jump-high': [('p', 0, 7, .13, .45, .25, .065, .10, .08, 4200, 1, .045), ('n', 0, .001, .006, 500, 2400, .10)],
    'land': [('n', 0, .0006, .010, 260, 1500, .55), ('s', 0, 128, .018, .55, .25), ('s', 0, 345, .011, .36, .15), ('s', 0, 590, .006, .18)],                    # a pat with a body that a small loudspeaker has, too
    'land-high': [('n', 0, .0006, .014, 240, 1500, .60), ('s', 0, 112, .024, .60, .30), ('s', 0, 318, .013, .38, .18), ('s', 0, 560, .007, .20), ('n', .010, .020, .042, 700, 3600, .075)],     # and dust
    'step-left': [('n', 0, .0005, .0044, 520, 2700, .50), ('s', 0, 436, .0065, .34), ('s', 0, 840, .0035, .16)],
    'step-right': [('n', 0, .0005, .0044, 480, 2500, .50), ('s', 0, 368, .0068, .34), ('s', 0, 712, .0036, .16)],
    'take': [('p', 0, 7, .045, .16, .25, .05, .3, .04, 6400), ('b', 0, 7, .16, .09, .8), ('p', .066, 10, .055, .15, .25, .06, .25, .12, 6800), ('b', .066, 10, .24, .20, .9)],          # a note, and the one three steps up
    'near': [('w', 0, 1.5, 1.7, [0, 700, 0, .045, 1200, .10, .10, 2700, .30, .15, 1900, .12, .24, 900, 0]), ('b', .105, 12, .10, .10, .5)],                     # air goes past the ear, a small light answers
    'hit': [('p', 0, -7, .16, .55, .5, .09, .15, .08, 2200, -2, .045), ('n', 0, .0008, .024, 240, 2600, .42), ('s', 0, 104, .040, .60, .35), ('s', 0, 312, .020, .28, .2)],              # a soft blow, a voice that drops
    'count': [('p', 0, 10, .018, .34, .25, .018, .2, .035, 5200), ('b', 0, 10, .05, .03, .4)],
    'door': [('n', 0, 0, .0022, 1600, 8000, .40), ('s', 0, 1480, .010, .20), ('s', 0, 2230, .007, .10), ('n', .069, 0, .0028, 1100, 6000, .34), ('s', .069, 980, .012, .20), ('s', .073, 172, .040, .42, .1),
             ('s', .073, 316, .028, .26), ('s', .073, 540, .014, .14), ('w', 0, .8, 1.0, [0, 300, 0, .08, 420, .05, .22, 760, .10, .55, 420, 0]), ('b', .13, 3, .07, .34, .3), ('b', .16, 6, .06, .34, .3)],     # the latch, the wood, a room behind it
    'door-shut': knock(0, 1.12) + knock(.135, 1.05, .75),
    'lamp-on': [('n', 0, 0, .0016, 1800, 9000, .17), ('s', 0, 1250, .005, .11), ('s', 0, 410, .009, .16), ('s', .015, 392, .34, .10, 0, .09), ('s', .015, 523.25, .32, .12, 0, .10), ('s', .015, 659.26, .28, .085, 0, .11),
                ('s', .015, 1046.5, .20, .03, 0, .12), ('b', .055, 12, .035, .30, .5)],                                                                          # a small toggle, and the light has a tone that comes slowly
    'lamp-off': [('n', 0, 0, .0016, 1600, 8000, .20), ('s', 0, 1075, .005, .13), ('s', 0, 352, .009, .20), ('s', 0, 392, .075, .17, .34, .004), ('s', 0, 784, .050, .05, .34, .004)],                                     # and goes at once
    'slot': [('w', 0, .8, .9, [0, 1100, 0, .012, 1200, .12, .075, 2300, .26, .088, 2600, 0]), ('n', .090, 0, .0026, 1200, 8500, .60), ('s', .090, 192, .018, .62, .1), ('s', .090, 420, .011, .40), ('s', .090, 745, .006, .20), ('n', .104, 0, .0012, 2600, 9500, .20)],
    'slot-out': [('n', 0, 0, .0020, 1400, 8000, .34), ('s', 0, 610, .007, .26), ('s', 0, 250, .012, .30), ('w', .004, .8, .9, [0, 2600, 0, .014, 2600, .20, .060, 1900, .17, .120, 1200, 0])],
    'page': [('w', 0, .7, .9, [0, 2600, 0, .030, 3400, .16, .075, 4600, .07, .115, 3000, .20, .150, 2300, .10, .23, 1800, 0]), *(('n', at, .0001, .0005, 2500, 9000, a) for at, a in ((.018, .07), (.031, .10), (.044, .05), (.063, .04), (.098, .08), (.109, .10), (.123, .06), (.146, .04))),
             ('s', .118, 236, .012, .05)],                                                                                                                      # paper lifts, paper lies
    'splash': [('w', 0, .6, 1.0, [0, 1500, 0, .006, 1900, .34, .05, 1500, .20, .16, 1050, .07, .34, 800, 0]), ('s', 0, 190, .035, .30, .4), *drop(.012, 430, .55), *drop(.075, 760, .32), *drop(.118, 1120, .22), *drop(.190, 905, .18), *drop(.262, 1380, .11)],
    'dip': [('w', 0, .6, 1.0, [0, 700, 0, .010, 900, .40, .09, 620, .28, .26, 430, .12, .60, 330, 0]), ('s', 0, 150, .035, .30, .4), *drop(.020, 250, .85), *drop(.10, 340, .56), *drop(.21, 520, .36), *drop(.33, 430, .28), *drop(.45, 700, .18)],
    # "Quiet"
    'ping': [('b', 0, 5, .5, .040, .35), ('n', 0, .0004, .002, 900, 3200, .035)],                                                         # small, round, never sharp
    'pulse': [('s', 0, 196, .014, .5, .3, .002), ('s', 0, 392, .009, .30, .2, .002), ('n', 0, .001, .004, 300, 1400, .10)],                                     # the beat, felt more than heard
    'ring': [q for i in range(5) for q in ((('b', i * .043, 12 if i % 2 else 10, .20, .11, .55)), ('n', i * .043, 0, .0012, 1800, 7000, .06))],                 # two gongs and the clapper between them
    'window': [('p', 0, 5, .028, .22, .5, .03, .4, .02, 3400), ('p', .040, 7, .036, .24, .5, .04, .3, .05, 3800)],
    'window-shut': [('n', 0, 0, .0022, 1800, 9000, .30), ('s', 0, 420, .008, .20), ('p', .012, 8, .030, .20, .25, .04, .3, .02, 5200), ('p', .058, 10, .045, .22, .25, .05, .2, .08, 5600), ('b', .058, 10, .10, .10, .6)],
    'words': [('n', 0, .0002, .0035, 600, 4200, .50), ('s', 0, 520, .014, .42, .9), *(('n', at, .0002, .0013, 2200, 8000, a) for at, a in ((.026, .16), (.041, .22), (.062, .14), (.078, .17), (.103, .10), (.131, .07)))],
    'full': [('b', at, s, a, d, .5) for at, s, a, d in ((0, 10, .16, .30), (.055, 12, .16, .30), (.110, 13, .14, .30), (.165, 16, .12, .26))] + [('s', 0, 523.25, .26, .07, 0, .12), ('s', 0, 784, .24, .05, 0, .14)],
    'wind': [('w', 0, 1.6, 1.0, [0, 380, 0, .10, 520, .10, .30, 980, .32, .46, 760, .26, .62, 560, .12, .84, 420, 0]), ('w', 0, 9, .8, [0, 700, 0, .16, 860, .05, .34, 1320, .16, .52, 980, .07, .74, 760, 0])],        # and the edge it whistles over
    'cat': [('p', 0, 5.4, .19, .50, .25, .20, .7, .07, 1700, 2.0, .085, 26), ('s', 0, 262, .05, .16, -.3, .02)],                                                # it says what cats say when they land
    'paw': [('n', 0, .018, .016, 500, 2300, .40), ('s', .020, 205, .013, .42, .2), ('s', .020, 430, .008, .18)],
    'alarm': [q for at in (0, .20) for q in (('p', at, 10, .040, .22, .5, .05, .6, .012, 4200), ('p', at + .072, 12, .050, .22, .5, .05, .5, .03, 4600))],
    # "Run"
    'hundred': [('b', i * .058, s, (.17, .18, .19, .24)[i], (.10, .10, .12, .26)[i], .8) for i, s in enumerate((5, 8, 11, 12))] + [('p', i * .058, s, .034, .07, .25, .04, .3, .03, 5600) for i, s in enumerate((5, 8, 11, 12))],
    'friend': [('p', at, s, d, .17, .25, .07, .35, .05, 5200) for at, s, d in ((0, 5, .06), (.085, 7, .06), (.170, 8, .06), (.255, 10, .16))] + [('p', at, s, d, .11, .125, .07, .35, .05, 5200) for at, s, d in ((.170, 5, .06), (.255, 7, .16))] + [('b', at, s, a, d, .7) for at, s, a, d in ((0, 5, .08, .08), (.085, 7, .08, .08), (.170, 8, .08, .08), (.255, 10, .11, .24))],
    'friend-in': [*drop(0, 300, .5), *drop(.055, 420, .30), ('p', .150, 8, .06, .16, .25, .07, .35, .04, 5200), ('p', .235, 10, .14, .17, .25, .08, .35, .08, 5200), ('b', .235, 10, .10, .22, .7)],
    'bell': [('b', at, s, a, d, .7) for at, s, a, d in ((0, 13, .13, .07), (.030, 13, .15, .07), (.060, 13, .17, .16), (.165, 13, .11, .07), (.195, 13, .13, .07), (.225, 13, .15, .20))],
    # "Memory palace"
    'note': [('b', 0, 0, .40, .20, .30)],                                                                                                 # a music box in the next room
    'tick': [('n', 0, 0, .0014, 1200, 5200, .34), ('s', 0, 930, .0065, .40), ('s', 0, 1720, .0035, .18), ('s', 0, 410, .009, .22)],                             # a clock in the hall
    'tock': [('n', 0, 0, .0016, 1000, 4600, .34), ('s', 0, 720, .0075, .42), ('s', 0, 1330, .0040, .18), ('s', 0, 330, .010, .26)],
    'flame': [('w', 0, .8, .9, [0, 900, 0, .035, 1900, .26, .10, 900, .16, .20, 520, .06, .34, 420, 0]), ('n', .010, 0, .0012, 2500, 9000, .12), ('n', .047, 0, .0008, 2500, 9000, .07), ('s', .02, 262, .09, .10, 0, .05)],
    'flame-back': [('w', 0, .8, .8, [0, 900, 0, .035, 1900, .26, .10, 900, .16, .20, 520, .06, .34, 420, 0]), *(('s', .05, pitch(s), .26, a, 0, .05) for s, a in ((0, .12), (2, .10), (3, .10), (5, .07))), ('b', .10, 7, .07, .30, .4), ('b', .16, 8, .06, .30, .4)],
    'puff': [('w', 0, .9, 1.0, [0, 1500, 0, .028, 1700, .30, .09, 1050, .20, .18, 620, .08, .30, 420, 0]), ('s', .01, 300, .07, .10, .5, .02)],
    'clang': [('s', at, f * k, d, a * v) for at, k, v in ((0, 1, 1), (.118, .985, .42), (.190, 1.01, .20)) for f, d, a in ((412, .110, .26), (705, .085, .24), (1135, .060, .18), (1730, .038, .11), (2610, .020, .06))] + [('n', 0, 0, .003, 700, 5200, .24), ('n', .118, 0, .002, 900, 6000, .10)],
    'thunder': [('w', 0, .55, 1.0, [0, 150, 0, .12, 170, .55, .26, 120, .34, .40, 150, .50, .62, 105, .26, 1.05, 85, 0]), ('w', 0, .7, .8, [0, 420, 0, .14, 460, .22, .28, 380, .12, .42, 430, .18, .66, 340, .07, 1.0, 300, 0])],
    'thunder-near': [('n', 0, .002, .030, 260, 2600, .50), ('n', .055, .004, .050, 200, 1600, .36), ('w', .02, .55, 1.0, [0, 150, 0, .05, 190, .75, .20, 130, .45, .36, 160, .58, .60, 110, .28, 1.05, 85, 0]), ('w', .02, .7, .9, [0, 520, 0, .06, 560, .34, .22, 420, .16, .40, 460, .20, .66, 340, .07, 1.0, 300, 0])],
    'think': [('b', 0, 10, .16, .10, .5), ('b', .050, 13, .22, .22, .6), ('b', .085, 15, .08, .16, .4)],                                                        # there it is
    'think-ask': [('b', 0, 8, .20, .09, .5), ('b', .075, 9, .20, .09, .5), ('b', .150, 11, .22, .24, .5)],                                                      # where was it? up, and left open
}
# sets that climb the scale: name -> how many steps (the first one stands in PARTS)
CLIMB = {'take': 10, 'near': 5, 'count': 10, 'ping': 10, 'note': 15, 'hundred': 8}


# ---- the room ------------------------------------------------------------------------------------------------------------------------------
def two(x):
    return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x


def wood(seconds, seed=2, pre=.006):
    """A small wooden room. Each band dies at its own speed, the beginning opens within a few milliseconds (a click does not get a burst of noise), and the end is
    nothing: the room of engine.py, which is right under music, lays a trace of its beginning on its end."""
    n = int(seconds * 1.1 * SR)
    t, g, out = np.arange(n) / SR, e.rng('wood', seed), np.zeros((n, 2))
    for lo, hi, rt, a in ((110, 300, .95, .8), (300, 700, 1.0, 1), (700, 1500, .86, 1), (1500, 3200, .62, .9), (3200, 7000, .40, .7), (7000, 12000, .22, .4)):
        z = e.lowpass(e.highpass(g.standard_normal((3 * n, 2)), lo, 3), hi, 3)[n:2 * n]
        out += z / np.sqrt((z ** 2).mean()) * np.exp(-6.91 * t / (rt * seconds))[:, None] * a
    out *= (1 - np.exp(-t / .005))[:, None]
    out /= np.sqrt((out ** 2).sum(0))
    for ms, a, side in ((4.3, .42, .3), (7.1, .36, -.5), (10.7, .27, .6), (14.9, .20, -.25), (21.3, .14, .4)):
        k = int(ms / 1000 * SR)
        out[k:k + 3] += np.array([.25, .5, .25])[:, None] * a * np.array([1 + side, 1 - side])
    m = int(.12 * n)
    out[-m:] *= (np.cos(np.linspace(0, np.pi / 2, m)) ** 2)[:, None]
    return np.concatenate([np.zeros((int(pre * SR), 2)), out])


_rooms = {}


def stand(x, share):
    """The sound in the room: dry, plus a share of the room."""
    if not share:
        return two(x)
    ir = _rooms.setdefault(0, wood(.7))
    x = np.concatenate([two(x), np.zeros((len(ir), 2))])
    n = 1 << int(np.ceil(np.log2(len(x) + len(ir))))
    return x + share * np.fft.irfft(np.fft.rfft(causal(x, ('hp', 140), ('lp', 5200)), n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:len(x)]


# ---- measures ------------------------------------------------------------------------------------------------------------------------------
def kweighted(x):
    n = 1 << int(np.ceil(np.log2(len(x) + SR // 5)))
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    a = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2)
    b = (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2)
    return np.fft.irfft(np.fft.rfft(two(x), n, axis=0) * np.abs(a * b)[:, None], n, axis=0)[:len(x)]


def loud(x, window=.15):
    """Loudest moment of that length, in LUFS; a shorter sound is followed by silence."""
    w = int(window * SR)
    c = np.concatenate([[0], np.cumsum(np.concatenate([(kweighted(x) ** 2).sum(1), np.zeros(w)]))])
    return float(-.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-15))


def small(x):
    """What a telephone or a laptop gives back: 300 Hz to 8 kHz."""
    return causal(two(x), ('hp', 300, .54), ('hp', 300, 1.31), ('lp', 8000))


def heard(x):
    return (loud(x) + loud(small(x))) / 2


def peak(x, k=8):
    """True peak, dBTP."""
    y = np.concatenate([np.zeros((256, 2)), two(x), np.zeros((256, 2))])
    F = np.fft.rfft(y, axis=0)
    y = np.fft.irfft(np.concatenate([F, np.zeros((len(y) * k // 2 + 1 - len(F), 2))]), len(y) * k, axis=0) * k
    return float(20 * np.log10(np.abs(y).max() + 1e-12))


def neat(x, below=-54.0, out=.3, longest=None, clean=True):
    """Trimmed to the sample: 1 ms of silence, the sound, its end faded where it has sunk under "below" (dB under its loudest 5 ms). clean: nothing below 38 Hz, no DC."""
    x = causal(two(x), ('hp', 38)) if clean else two(x)
    m = np.abs(x).max(1)
    a = int(np.argmax(m > m.max() * .003))
    w = SR // 200
    c = np.concatenate([[0], np.cumsum(m ** 2)])
    q = np.sqrt((c[w:] - c[:-w]) / w)
    b = min(len(x), int(np.where(q > q.max() * 10 ** (below / 20))[0][-1]) + w)
    if longest:
        b = min(b, a + int(longest * SR))
    lead = min(24, a)
    x = x[a - lead:b].copy()
    k = min(len(x) - 48, int(max(.004, out * len(x) / SR) * SR))
    if lead:
        x[:lead] *= (np.sin(np.linspace(0, np.pi / 2, lead)) ** 2)[:, None]
    x[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]
    return np.concatenate([np.zeros((LEAD - lead, 2)), x])


# ---- the sounds that are played on instruments ---------------------------------------------------------------------------------------------
def put(n, *parts):
    """Adds sounds up: (sound, second, gain in dB)."""
    y = np.zeros((int(n * SR), 2))
    for x, at, db in parts:
        x, k = two(x), int(round(at * SR))
        m = min(len(x), len(y) - k)
        y[k:k + m] += x[:m] * 10 ** (db / 20)
    return y


class Notes(Piece):
    """A piece whose beat is one second, heard without its room."""

    def __init__(self, name, seconds):
        super().__init__('sound ' + name, seconds, 60)

    def human(self, k=0):
        return 0.0                                                             # a signal stands exactly where it belongs

    def dry(self, chip=.62, glock=.8, piano=1.0, low=92):
        x = self.bus['chip'].x * chip + self.bus['glock'].x * glock + self.bus['piano'].x * piano + self.bus['hit'].x * .8
        return causal(x, ('hp', low, .54), ('hp', low, 1.31))[:self.bus['chip'].n]


def film_mark():
    """The four notes exactly as every film ends: score.py, chime(), at the level of its file."""
    x = chime()
    return x * .548 / np.abs(x).max()


def film_save():
    """The save sound of the television in 1995 as the film has it: score.py, save60(), bar 5, in the room of that film."""
    p = Piece('save', 2.6, 60)
    for i, m in enumerate((72, 79, 86, 88)):
        p.chip(.02 + i * .105, m, .9 if i == 3 else .11, .26, duty=.25, decay=.3 if i == 3 else .1, sustain=.3, bright=6800, release=.2)
    return p.mix()


def film_lamps():
    """The last A of "Press A to Continue" fills the lamps of the card: score.py, pixel20(), bar 17, four rising notes on the pulse voice and its bass."""
    p = Piece('pixel20', 1.7, 120)
    for i, m in enumerate((72, 76, 79, 84)):
        p.chip(i * .5, m, .45, .26, duty=.25, decay=.2, sustain=.4)
        p.bass(i * .5, m - 24, .45, .36)
    return p.mix(chip_room=.06, size=1.0, gains=dict(chip=.9))


def closing():
    """The end of the films as in the shortest of them ("Save", 6 s): A goes down, a twentieth of a second later the mark. The two as loud to each other as in the finished film."""
    return put(4.7, (film.fx('snap', 0), 0, -4.8), (film_mark(), .05, 0))


def mark():
    """The same four notes without the room of the films, for the page, which has a room of its own."""
    p = Notes('mark', 3.4)
    p.chime(.004, .9, 2.8)
    return p.dry()


def talk():
    """The card begins to listen: 1 and 5. Short and soft, because the microphone is open already."""
    p = Notes('talk', .6)
    for at, m, v in ((.004, 72, .8), (.088, 79, 1.0)):
        p.chip(at, m, .055, .13 * v, duty=.25, attack=.006, decay=.045, sustain=.22, bright=4200, release=.09)
        p.glk(at, m, .30 * v, dur=.10, pan=0)
    return e.fade(p.dry(), 0, .25)


def talk_end():
    """Let go: 9, over a fifth of the piano."""
    p = Notes('talk end', 1.5)
    p.chip(.01, 86, .07, .15, duty=.25, attack=.006, decay=.06, sustain=.25, bright=4800, release=.18)
    p.glk(.01, 86, .34, dur=.55, pan=0)
    p.pno(.01, [55, 67], 1.0, .24)
    return p.dry()


def written():
    """The page is there: 10, and the piano comes home to C. After hold (1 5) and let go (9) the mark is complete."""
    p = Notes('written', 2.6)
    p.chip(.004, 88, .16, .15, duty=.25, decay=.12, sustain=.25, bright=5600, release=.30)
    p.glk(.004, 88, .38, dur=1.3, pan=0)
    p.pno(.004, [48, 60, 67], 2.0, .36, roll=.012)
    return p.dry()


def request():
    """An agent asks: the first three notes of the mark, as in the question of the life cards (score.py, cards45), in the time of a doorbell."""
    p = Notes('request', 2.2)
    for i, (m, v) in enumerate(((72, .85), (79, .92), (86, 1.0))):
        at = .01 + i * .165
        p.chip(at, m, .07, .12 * v, duty=.25, decay=.07, sustain=.25, bright=5200, release=.16)
        p.glk(at, m, .36 * v, dur=1.2 if i == 2 else .5, pan=0)
        p.pno(at, m - 12, 1.2, .20 * v)
    return p.dry()


def allow():
    """Yes: from 9 up to 10, with the chord of the closing. It gives the request its last note."""
    p = Notes('allow', 2.2)
    p.chip(.006, 86, .05, .15, duty=.25, decay=.07, sustain=.3, bright=6000, release=.05)
    p.glk(.006, 86, .30, dur=.25, pan=0)
    p.chip(.092, 88, .20, .18, duty=.25, decay=.15, sustain=.28, bright=6500, release=.28)
    p.glk(.092, 88, .42, dur=1.2, pan=0)
    p.pno(.092, [48, 60], 1.7, .38)
    return p.dry()


def deny():
    """No: from 5 home to 1, low, short, wooden. An answer, not an alarm."""
    p = Notes('deny', 1.2)
    for at, m, v, d in ((.006, 67, .85, .06), (.118, 60, 1.0, .10)):
        p.chip(at, m, d, .20 * v, duty=.5, decay=.06, sustain=.25, bright=2600, release=.06)
        p.bass(at, m, d, .22 * v)
        p.pno(at, [m, m - 12] if m == 60 else m, .22, .40 * v)
    return p.dry(low=70) + put(1.2, (made(knock(0, 1.25), 'deny'), .118, -16))


def later():
    """Later: 9 sinks to 5 and rings on, softer: put aside, not answered."""
    p = Notes('later', 1.9)
    p.glk(.006, 86, .32, dur=.45, pan=0)
    p.chip(.006, 86, .05, .07, duty=.125, decay=.05, sustain=.2, bright=3600, release=.12)
    p.glk(.186, 79, .30, dur=1.1, pan=0)
    p.pno(.186, 67, 1.1, .20)
    return p.dry()


def touch():
    """Two cards meet edge to edge: two bodies of plastic, then 1 and 5 together, and the 10 that belongs to both."""
    p = Notes('touch', 2.2)
    for at, m, v in ((.030, 72, .30), (.062, 79, .30), (.20, 88, .20)):
        p.glk(at, m, v, dur=1.0, pan=0)
        p.chip(at, m, .06, .05, duty=.125, attack=.01, decay=.08, sustain=.3, bright=3200, release=.3)
    p.pno(.030, [48, 55], 1.5, .24)
    plate = lambda f, a: [('s', 0, f, .012, .5 * a), ('s', 0, f * 2.31, .006, .32 * a), ('s', 0, f * 4.05, .003, .2 * a), ('n', 0, .0002, .0022, 900, 6500, .5 * a)]  # noqa: E731
    return p.dry() + put(2.2, (made(plate(395, 1), 'touch'), .002, -11), (made(plate(442, 1), 'touch', 2), .010, -15))


def message():
    """A message comes: 5, then 3, like a word through a door that stands open."""
    p = Notes('message', 1.3)
    for at, m, v in ((.006, 79, 1.0), (.120, 76, .85)):
        p.glk(at, m, .32 * v, dur=.55, pan=0)
        p.chip(at, m, .06, .11 * v, duty=.25, decay=.06, sustain=.25, bright=4600, release=.12)
        p.pno(at, m - 12, .6, .18 * v)
    return p.dry()


def over():
    """The mark backwards, an octave lower: 10 9 5 1. It ends at home."""
    p = Notes('over', 2.4)
    for i, (m, v) in enumerate(((76, .80), (74, .85), (67, .92), (60, 1.0))):
        at, last = .006 + i * .150, i == 3
        p.chip(at, m, .42 if last else .115, (.17 if last else .30) * v, duty=.25, decay=.16 if last else .09, sustain=.3, bright=3800, release=.25 if last else .05)
        p.bass(at, m - 12, .35 if last else .11, (.13 if last else .24) * v)
    p.pno(.456, [48, 60], 1.6, .22)
    return p.dry(low=70)


def best():
    """The best of the visit: the mark in one breath, then its 5 and its 1 on top, in glass."""
    p = Notes('best', 2.6)
    for i, m in enumerate((72, 79, 86, 88, 91, 96)):
        at, last = .006 + i * .078, i == 5
        p.chip(at, m, .40 if last else .064, .18 if last else .30, duty=.25, decay=.20 if last else .08, sustain=.3, bright=6800, release=.3 if last else .03)
        p.chip(at + .039, m - (5 if i % 2 else 12), .03, .08, duty=.125, decay=.04, sustain=.2, bright=5000)
        if i > 2:
            p.glk(at, m, (.24, .30, .40)[i - 3], dur=1.3 if last else .3, pan=0)
    p.pno(.396, [48, 60, 67], 1.8, .27, roll=.010)
    for i, m in enumerate((100, 103, 108)):
        p.glk(.56 + i * .085, m, (.13, .10, .07)[i], dur=.7, pan=0)
    return p.dry()


def place():
    """A new place: the piano counts 1 5 9, as after the third voice of "Small things count"."""
    p = Notes('place', 2.6)
    for i, m in enumerate((60, 67, 74)):
        p.pno(.006 + i * .135, m, 2.0, .40 + .03 * i)
        p.pno(.006 + i * .135, m - 12, 1.6, .16)
    p.glk(.276, 86, .10, dur=1.0, pan=0)
    return p.dry()


def home():
    """The day is over: the mark on the felt piano, slowly, an octave lower."""
    p = Notes('home', 3.4)
    for i, m in enumerate((60, 67, 74, 76)):
        p.pno(.006 + i * .205, m, 2.4, .40 + .02 * i)
    p.pno(.621, [48, 55], 2.6, .30)
    p.glk(.621, 88, .13, dur=1.6, pan=0)
    return p.dry()


def hush():
    """Do not disturb: a finger on the lips, and a cradle song of four notes that grows slower. Everything falls asleep on a low C."""
    p = Notes('hush', 3.0)
    for at, m, v, w in ((.10, 88, .30, .24), (.29, 86, .27, .21), (.53, 79, .25, .17), (.84, 76, .17, .13)):
        p.glk(at, m, v, dur=1.4, pan=0)
        p.pno(at, m - 12, 1.3, w)
    p.pno(.84, [48, 55], 1.9, .13)
    breath = [('w', 0, .7, 1.0, [0, 3200, 0, .05, 3600, .16, .22, 3000, .11, .50, 2100, .03, .80, 1500, 0])]
    return p.dry() + put(3.0, (made(breath, 'hush'), 0, -7))


# ---- moments of recordings -----------------------------------------------------------------------------------------------------------------
TAKES = ''
STILL = {'fx-tape': (3.0, 8.6), 'fx-table': (12.2, 13.7)}                       # where only the air of the take is heard


def moment(name, a, b, low):
    """A piece of a take. What stands steadily in it (hiss, hum) is taken out of its spectrum, the rumble under it cut away."""
    x = e.read(os.path.join(TAKES, name + '.wav'), 1)[:, 0]
    n, h = 512, 128
    w = np.hanning(n + 1)[:-1]
    air_ = x[int(STILL[name][0] * SR):int(STILL[name][1] * SR)]
    floor = np.mean([np.abs(np.fft.rfft(air_[i:i + n] * w)) ** 2 for i in range(0, len(air_) - n, h)], 0)
    y = np.pad(x[int((a - .02) * SR):int((b + .05) * SR)], (n, n))
    out = np.zeros(len(y))
    for i in range(0, len(y) - n, h):
        F = np.fft.rfft(y[i:i + n] * w)
        out[i:i + n] += np.fft.irfft(F * np.sqrt(np.maximum(1 - 2 * floor / (np.abs(F) ** 2 + 1e-12), .001)), n) * w
    out = causal(out[n:-n] / 1.5, ('hp', low, .54), ('hp', low, 1.31))
    k = int(.02 * SR)
    return e.fade(two(out[k:k + int((b - a) * SR)]), .0006, .35 * (b - a))[:, 0]


# ---- the table -----------------------------------------------------------------------------------------------------------------------------
def dice(name, n):
    """The same sound n times, each time a new throw."""
    return [(f'-{i + 1}' if n > 1 else '', lambda i=i: made(PARTS[name], name, i)) for i in range(n)]


def climb(name):
    return [(f'-{i + 1}', lambda i=i: made(PARTS[name], name, i, shift=i)) for i in range(CLIMB[name])]


def key(kind, seeds, also):
    """A key exactly as in the film, with what the pack adds to it."""
    return [(f'-{i + 1}', lambda i=i, s=s: film.fx(kind, s)[:, 0] * 2 + (np.pad(made(also, kind, i), (192, SR))[:int(.35 * SR)] if also else 0)) for i, s in enumerate(seeds)]


def one(f):
    return [('', f)]


NO, DESK, HALL = 0, .10, .19                                                    # how much goes into the room (preview and page): nothing, a little, as for an instrument
TABLE = [
    # name, files, heard (dB from the A key), room, source, what it is for
    ('Films', '影片'),
    ('closing', one(closing), 9.5, NO, 'film', 'The end of every film: the A key, then four notes', '每支影片的片尾：A 键，接着四个音'),
    ('mark', one(film_mark), 9.0, NO, 'film', 'The four notes alone, the mark of ANet Card', '单独的四个音：ANet Card 的声音标志'),
    ('save', one(film_save), 6.5, NO, 'film', 'Saved: the television of 1995 in the film “Save”', '保存成功：影片《存档》里 1995 年的电视机'),
    ('lamps', one(film_lamps), 6, NO, 'film', 'The lamps of the card fill, one after the other: the last A of the film “Press A to Continue”', '卡片的灯依次点亮：影片《按 A 继续》里的最后一次 A'),
    ('recorder', one(lambda: film.fx('recorder', 0)[:, 0] * 2), 2, NO, 'film', 'The Record key of 1988, at the beginning of the film “Save”', '1988 年的录音键，影片《存档》的开头'),
    ('Keys', '按键'),
    ('a-down', key('snap', (10, 12, 14, 16), []), 0, NO, 'film', 'A or B goes down', '按下 A 或 B'),
    ('a-up', key('up', (10, 12, 14, 16), AIRY), -7, NO, 'film', 'A or B comes up', '松开 A 或 B'),
    ('cross-down', key('key', (0, 1, 2, 3), WARM), -1, NO, 'film', 'An arm of the cross key goes down', '按下十字键'),
    ('cross-up', key('up', (0, 1, 2, 3), [('n', 0, 0, .004, 1700, 5200, .30)]), -8, NO, 'film', 'The cross key comes up', '松开十字键'),
    ('small-down', dice('small-down', 3), -3, NO, 'set', 'START or SELECT goes down', '按下 START 或 SELECT'),
    ('small-up', dice('small-up', 3), -9.5, NO, 'set', 'START or SELECT comes up', '松开 START 或 SELECT'),
    ('page-down', dice('page-down', 3), 0, NO, 'set', 'A wide key of the page goes down', '按下页面上的宽按键'),
    ('page-up', dice('page-up', 3), -7, NO, 'set', 'A wide key of the page comes up', '松开页面上的宽按键'),
    ('switch-on', dice('switch-on', 1), 2, NO, 'set', 'The power switch slides to ON', '电源开关拨到 ON'),
    ('switch-off', dice('switch-off', 1), 1, NO, 'set', 'The power switch slides to OFF', '电源开关拨到 OFF'),
    ('wheel', key('tick', (1, 2, 3, 4, 60), []), -7, NO, 'film', 'One step of the volume roller', '音量滚轮转过一格'),
    ('Card', '卡片'),
    ('talk', one(talk), 2, DESK, 'set', 'The card begins to listen: the first two notes of the mark', '开始听：标志的前两个音'),
    ('talk-end', one(talk_end), 3, HALL, 'set', 'The card has heard everything: the third note', '听完了：标志的第三个音'),
    ('written', one(written), 7, HALL, 'set', 'The page is written: the fourth note completes the mark', '写成一页：第四个音，标志完整了'),
    ('type', dice('type', 3), -15, NO, 'set', 'A word appears on the display', '屏幕上写出一个词'),
    ('page', dice('page', 1), -4, NO, 'set', 'A page turns', '翻过一页'),
    ('request', one(request), 6.5, HALL, 'set', 'An agent asks for permission: three notes, the question of the film “Life Cards”', '智能体请求许可：三个音的问句，出自影片《人生卡片》'),
    ('allow', one(allow), 7, HALL, 'set', 'Allowed: the question gets its last note', '允许：问句得到最后一个音'),
    ('deny', one(deny), 5, DESK, 'set', 'Denied: back to the first note', '拒绝：回到第一个音'),
    ('later', one(later), 3.5, HALL, 'set', 'Later: put aside, left open', '稍后再说：先放在一边'),
    ('touch', one(touch), 4.5, HALL, 'set', 'Two cards touch', '两张卡片贴在一起'),
    ('sent', dice('sent', 1), 1, DESK, 'set', 'A message is sent', '消息发出'),
    ('message', one(message), 4.5, HALL, 'set', 'A message arrives', '消息到达'),
    ('Games', '游戏'),
    ('slot', dice('slot', 1), 2, NO, 'set', 'A cartridge goes in', '插入卡带'),
    ('slot-out', dice('slot-out', 1), 0, NO, 'set', 'A cartridge comes out', '取出卡带'),
    ('count', climb('count'), -5, NO, 'set', 'Counting up, moving through a list', '计数，在列表里移动'),
    ('step-left', dice('step-left', 2), -11, NO, 'set', 'A step, left foot', '左脚一步'),
    ('step-right', dice('step-right', 2), -11, NO, 'set', 'A step, right foot', '右脚一步'),
    ('jump', dice('jump', 1), 0, NO, 'set', 'A jump', '跳起'),
    ('jump-high', dice('jump-high', 1), 1, NO, 'set', 'A high jump', '跳得更高'),
    ('land', dice('land', 2), -2, NO, 'set', 'The landing', '落地'),
    ('land-high', dice('land-high', 1), 1, NO, 'set', 'The landing after a high jump', '从高处落地'),
    ('take', climb('take'), 3, DESK, 'set', 'Something is found: ten steps of the scale, so that a run of finds becomes a tune', '拾到一件东西：十级音阶，连续拾取便成曲调'),
    ('near', climb('near'), 0, DESK, 'set', 'A near miss', '擦身而过'),
    ('hit', dice('hit', 1), 4, NO, 'set', 'A collision', '撞上障碍'),
    ('over', one(over), 5.5, HALL, 'set', 'The round is over: the mark backwards', '一局结束：标志倒着弹'),
    ('best', one(best), 7.5, HALL, 'set', 'The best round so far', '目前最好的一局'),
    ('hundred', climb('hundred'), 2, DESK, 'set', 'Another hundred points: the mark, small and quick', '又得一百分：标志的快速短版'),
    ('place', one(place), 5, HALL, 'set', 'A new place: three notes on the piano', '到了新的地方：钢琴弹三个音'),
    ('home', one(home), 6, HALL, 'set', 'The day is over: the mark on the piano', '一天结束：钢琴弹出标志'),
    ('friend', dice('friend', 1), 4, DESK, 'set', 'A friend comes along', '来了一位朋友'),
    ('friend-in', dice('friend-in', 1), 3, DESK, 'set', 'The friend steps into the puddle instead', '朋友替你踩进水洼'),
    ('splash', dice('splash', 1), 3, DESK, 'set', 'A step into a puddle', '踩进水洼'),
    ('dip', dice('dip', 1), 3, DESK, 'set', 'A fall into deep water', '落进深水'),
    ('bell', dice('bell', 1), 3, DESK, 'set', 'The bell of a bicycle', '自行车铃'),
    ('wind', dice('wind', 1), 0, DESK, 'set', 'A gust of wind', '一阵风'),
    ('cat', dice('cat', 1), 3, DESK, 'set', 'A cat arrives', '猫来了'),
    ('paw', dice('paw', 1), -3, NO, 'set', 'A paw strikes something away', '猫爪拍开一件东西'),
    ('ping', climb('ping'), -1, DESK, 'set', 'Something comes in: ten notes from left to right', '有东西飞进来：从左到右十个音'),
    ('pulse', dice('pulse', 1), -8, NO, 'set', 'The beat', '节拍'),
    ('ring', dice('ring', 1), 3, DESK, 'set', 'A telephone rings', '电话铃'),
    ('window', dice('window', 1), 1, NO, 'set', 'A window opens in the way', '弹出一个窗口'),
    ('window-shut', dice('window-shut', 1), 1, NO, 'set', 'The window is closed by hand', '亲手关掉窗口'),
    ('words', dice('words', 1), 0, NO, 'set', 'A balloon of speech bursts into its words', '一个对话气泡炸成许多词'),
    ('full', dice('full', 1), 3, HALL, 'set', 'The moon is full', '月圆了'),
    ('hush', one(hush), 5, HALL, 'set', 'Do not disturb: everything falls asleep', '勿扰：一切都睡着了'),
    ('alarm', dice('alarm', 1), 3, DESK, 'set', 'A friendly alarm clock', '友善的闹钟'),
    ('note', climb('note'), 0, HALL, 'set', 'The right step in the dark: a music box of fifteen notes', '黑暗里走对一步：十五个音的八音盒'),
    ('tick', dice('tick', 1), -4, DESK, 'set', 'A clock in the hall', '走廊里的钟：滴'),
    ('tock', dice('tock', 1), -4, DESK, 'set', 'The same clock, the other beat', '走廊里的钟：答'),
    ('lamp-on', dice('lamp-on', 1), 2, DESK, 'set', 'A lamp goes on', '灯亮了'),
    ('lamp-off', dice('lamp-off', 1), 0, DESK, 'set', 'The lamp goes out', '灯灭了'),
    ('flame', dice('flame', 1), -1, DESK, 'set', 'A candle is lit', '点燃蜡烛'),
    ('flame-back', dice('flame-back', 1), 3, DESK, 'set', 'A light is won back', '重新得到一支烛光'),
    ('puff', dice('puff', 1), 0, DESK, 'set', 'A candle is blown out', '蜡烛被吹灭'),
    ('door', dice('door', 1), 3, HALL, 'set', 'A door opens', '门开了'),
    ('door-shut', dice('door-shut', 1), 2, DESK, 'set', 'The door is locked: a knock', '门锁着：敲了两下'),
    ('clang', dice('clang', 1), 3, DESK, 'set', 'A foot in a saucepan', '踩到一口锅'),
    ('thunder', dice('thunder', 1), 2, HALL, 'set', 'Thunder, far away', '远处的雷声'),
    ('thunder-near', dice('thunder-near', 1), 5, HALL, 'set', 'Thunder, near', '近处的雷声'),
    ('think', dice('think', 1), 2, DESK, 'set', 'A picture comes to mind', '想起来了'),
    ('think-ask', dice('think-ask', 1), 2, DESK, 'set', 'Where was it: a question, left open', '它在哪儿呢：没有说完的问句'),
    ('Recorded', '录音'),
    ('tape-record', one(lambda: moment('fx-tape', .478, .860, 70)), 3, NO, 'take', 'The record key of an old recorder', '老录音机的录音键'),
    ('tape-stop', one(lambda: moment('fx-tape', 9.222, 9.450, 70)), 1, NO, 'take', 'The stop key of the same recorder', '同一台录音机的停止键'),
    ('glass', one(lambda: moment('fx-table', 11.455, 11.860, 90)), 1, NO, 'take', 'A tea glass is put down', '放下茶杯'),
]
# what the page asks for with a number, and the sound that answers
NAMES = {'jump': ['jump', 'jump-high'], 'land': ['land', 'land-high'], 'step': ['step-left', 'step-right'], 'slot': ['slot', 'slot-out'], 'door': ['door', 'door-shut'], 'window': ['window', 'window-shut'], 'cat': ['cat', 'paw'],
         'friend': ['friend', 'friend-in'], 'tick': ['tock', 'tick'], 'flame': ['flame', 'flame-back'], 'thunder': ['thunder', 'thunder-near'], 'think': ['think', 'think-ask'], 'splash': ['splash', 'dip']}
# what stands in the one file of the page: the sounds that are played on instruments. name -> maker, longest (s), end (dB under the loudest), and the notes that
# stand in for it until the file is there: (second, step, level)
CLIPS = {
    'mark': (mark, 2.8, -48, [(0, 5, 1), (.105, 8, 1), (.21, 11, 1), (.315, 12, 1.3), (0, 0, .7)]),
    'talk': (talk, .5, -46, [(0, 5, .8), (.084, 8, 1)]),
    'talk-end': (talk_end, 1.1, -44, [(0, 11, 1), (0, 3, .5)]),
    'written': (written, 1.6, -44, [(0, 12, 1), (0, 0, .8), (.012, 3, .6), (.024, 5, .6)]),
    'request': (request, 1.6, -44, [(0, 5, .85), (.165, 8, .92), (.33, 11, 1)]),
    'allow': (allow, 1.5, -44, [(0, 11, .8), (.086, 12, 1.2), (.086, 0, .8), (.086, 5, .6)]),
    'deny': (deny, .7, -44, [(0, 3, .9), (.112, 0, 1.1)]),
    'later': (later, 1.3, -44, [(0, 11, .9), (.18, 8, .8)]),
    'touch': (touch, 1.4, -44, [(.028, 5, .8), (.06, 8, .8), (.198, 12, .6)]),
    'message': (message, 1.0, -44, [(0, 8, 1), (.114, 7, .85)]),
    'over': (over, 1.5, -44, [(0, 7, .8), (.15, 6, .85), (.30, 3, .9), (.45, 0, 1.2)]),
    'best': (best, 1.9, -44, [(0, 5, .8), (.078, 8, .8), (.156, 11, .8), (.234, 12, .8), (.312, 13, .8), (.39, 15, 1.2), (.39, 0, .8)]),
    'place': (place, 1.6, -42, [(0, 0, 1), (.135, 3, 1), (.27, 6, 1)]),
    'home': (home, 2.5, -42, [(0, 0, 1), (.205, 3, 1), (.41, 6, 1), (.615, 7, 1.1), (.615, -5, .7)]),
    'hush': (hush, 2.3, -42, [(.10, 12, .7), (.29, 11, .7), (.53, 8, .7), (.84, 7, .7), (.84, -5, .7)]),
}


# ---- writing -------------------------------------------------------------------------------------------------------------------------------
def rows():
    """(group, name, files, heard, room, source, en, zh)"""
    group = None
    for r in TABLE:
        if len(r) == 2:
            group = r
        else:
            yield (group, *r)


def level(x, want):
    """The gain (dB) that brings a sound to its place, less where its peaks do not allow it."""
    g = REF + want - heard(x)
    return min(g, TOP - .05 - peak(x))


def flat(x):
    return np.abs(x[:, 0] - x[:, 1]).max() < 1e-9


def flac(path, x, mono, kind='flac', notes=()):
    d = np.clip(x[:, :1] if mono else x, -1, 1 - 2 ** -23)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', str(d.shape[1]), '-i', '-', '-map_metadata', '-1', *notes, '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    *(['-c:a', 'flac', '-sample_fmt', 's32', '-bits_per_raw_sample', '24', '-compression_level', '12', '-metadata_header_padding', '0'] if kind == 'flac' else ['-c:a', 'pcm_s24le']), path], input=d.tobytes(), check=True)


def outline(x):
    """The shape of a sound for the eye: one figure (0-9, a-z) for each bar. The longer the sound, the more bars, on a scale by ear: twice as long is eight bars more."""
    m = np.abs(x[LEAD:]).max(1)
    n = int(np.clip(round(6 + 8.3 * np.log2(len(m) / SR / .012)), 8, 78))
    v = np.array([k.max() for k in np.array_split(m, n)]) / m.max()
    return ''.join(np.base_repr(int(k), 36).lower() for k in np.maximum(1, np.round(35 * v ** .62)))


def render(row):
    """All files of one line of the table: [(file name, samples, facts)]"""
    _, name, files, want, _, source, *_ = row
    out = []
    for suffix, f in files:
        x = two(f())
        mix = source == 'film' and np.abs(x[:, 0] - x[:, 1]).max() > 1e-9       # what comes out of a film with its room stays as it is there
        x = neat(x if mix else two(x.mean(1)), -60.0 if mix else -54.0, clean=not mix)
        x = x * 10 ** (level(x, want) / 20)
        out.append((name + suffix, x, dict(seconds=round(len(x) / SR, 3), channels=1 if flat(x) else 2, heard=round(heard(x), 1), peak=round(peak(x), 1), shape=outline(x))))
    return out


CREDIT, LICENCE = 'ANet Card / ANetResearch', 'CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/'


def notes(title, name, generated):
    """What stands in the file: title, credit, licence, and the record on generated content (GB 45438-2025) where a model has recorded something."""
    m = dict(title=title, artist=CREDIT, copyright=LICENCE, **({'AIGC': film.record('sound-' + name)} if generated else {}))
    return [w for k, v in m.items() for w in ('-metadata', f'{k}={v}')]


def work(i):
    return render(list(rows())[i])


README = """# Sounds of ANet Card

The sounds that answer a hand: the keys of the card, the four notes at the end of the films, the card when it listens and writes, a request and its answer, and the four games.
{sounds} sounds in {files} files. [`preview.mp3`](preview.mp3) plays all of them in the order of the table ({length}). On the campaign page each can be heard and taken; the
landing page <https://card.agentnetwork.org.cn/> uses them.

- **Files**: [`masters/`](masters/), FLAC, 48 kHz, 24 bit. Trimmed to the sample: 1 ms of silence, then the sound; the end is faded; no true peak above -1 dBTP.
- **Dry**: one channel and no room, so that a sound can stand in any place. `closing`, `mark`, `save` and `lamps` keep the room they have in the films and are stereo. In the
  preview everything stands in the small wooden room of the landing page.
- **Levels**: played at the same setting, the sounds belong together. "Level" is the distance from the A key in dB, as an ear takes a short sound: K-weighted loudness of the
  loudest 150 ms, the mean of the whole sound and of what a small loudspeaker (300 Hz to 8 kHz) leaves of it.
- **Variants**: `name-1`, `name-2` ... of a key or a step are the same sound thrown again; take a different one each time. In `count`, `take`, `near`, `ping`, `note` and
  `hundred` the numbers climb the scale C D E G A.

## The idea

The mark at the end of every film has four notes: C, G, D, E, the degrees 1, 5, 9 and 10. The pack shares them out. When the card begins to listen, it plays the first two, when it
has heard everything, the third, and with the written page comes the fourth. A request asks with three and stops; Allow gives the last one, Deny goes home to the first, Later
leaves it open. A round of a game that is over plays them backwards. Every pitch belongs to one scale of five notes, therefore any two sounds may meet.

## Table

Source: **film**, made again from the source of the films with their numbers and seeds, not cut out of a mix; `a-up`, `cross-down` and `cross-up` have a little more above 300 Hz
than there, so that a telephone plays them, too. **set**, new for this pack with the instruments of the films. **take**, a moment of a recording that a generative audio model
made for the film "Save".

{table}

## Make them again

```bash
source studio/env.sh
python3 studio/audio/sounds.py media/sounds --takes=<generated material>/audio --page=site
```

The same input gives the same files. `--page=site` alone writes only what the landing page needs: one file with the sounds that are played on instruments, and the numbers from
which the page computes all the others. This text and the table are written by the program; change them there.

## Licence

Our own work, made with our own tools ([`studio/audio/sounds.py`](../../studio/audio/sounds.py)): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), credit
"ANet Card / ANetResearch". Glockenspiel and felt piano are recorded notes from VSCO 2 Community Edition by Versilian Studios (CC0 1.0). {takes} were recorded by a model
(`doubao-seed-audio-1-5-261128`) and are cut, cleaned and levelled; these files and the preview carry the record on generated content (key `AIGC`), which stays with them.
"""


def readme(table, seconds):
    t = lambda v: f'{v:.2f} s' if v >= .1 else f'{v * 1000:.0f} ms'  # noqa: E731
    out, group = [], None
    for r in table:
        if r['group'] != group:
            group = r['group']
            out += ['' if out else None, f'### {group}', '', '| Name | Files | Length | Level | Source | For |', '|---|---|---|---|---|---|']
        a = sorted(k['seconds'] for k in r['files'])
        out.append(f"| `{r['name']}` | {len(a)} | {t(a[0]) if t(a[0]) == t(a[-1]) else t(a[0]) + ' to ' + t(a[-1])} | {r['level'] and format(r['level'], '+g')} | {r['source']} | {r['en']} |")
    names = [f"`{r['name']}`" for r in table if r['source'] == 'take']
    return README.format(sounds=len(table), files=sum(len(r['files']) for r in table), length=f'{int(seconds // 60)} min {int(seconds % 60):02d} s', table='\n'.join(x for x in out if x is not None), takes=', '.join(names[:-1]) + ' and ' + names[-1])


def tidy(v):
    """Four figures are enough, and no zeros in front."""
    if isinstance(v, (list, tuple)):
        return [tidy(x) for x in v]
    if isinstance(v, float):
        v = float(f'{v:.4g}')
        return int(v) if v == int(v) else v
    return v


def js(v):
    return re.sub(r'(?<![\d.])0\.(?=\d)', '.', json.dumps(tidy(v), separators=(',', ':')).replace('null', ''))


SYNC = .03                                                                      # where a click stands in the file: decoders begin at different places, the page looks for it


def sketch(notes):
    """What stands in for a sound of the file: a bar and the pulse voice on each of its notes (the same lines stand in sound.js)."""
    return [q for at, step, a in notes for q in (('b', at, step, .17 * a, .26, .8), ('p', at, step, .06, .10 * a, .25, .09, .3, .14, 5000))]


def page(site, quality='6', rate=24000):
    """src/assets/sound/sounds.mp3 and src/js/sound-map.js"""
    want = {r[1]: (r[3], r[4]) for r in rows()}
    n = np.arange(48)
    click = np.sin(np.pi * n / 48) ** 2 * np.sin(2 * np.pi * n / 48) * .9
    tape = [np.pad(click, (int(SYNC * SR), int(.09 * SR) - 48))]
    at, clips = sum(len(x) for x in tape), {}
    for name, (f, longest, below, spare) in CLIPS.items():
        x = neat(f(), below, .35, longest).mean(1)[LEAD - 24:]
        g = 10 ** ((-3.2 - peak(x)) / 20)
        level_, room = want[name]
        stand_in = 10 ** ((REF + level_ - heard(made(sketch(spare), name, 'spare'))) / 20)
        clips[name] = [at / SR, len(x) / SR, 10 ** ((REF + level_ - heard(x * g)) / 20), room, stand_in, spare]
        tape += [x * g, np.zeros(int(.045 * SR))]
        at += len(tape[-2]) + len(tape[-1])
    tape = np.concatenate(tape)
    folder = os.path.join(site, 'src', 'assets', 'sound')
    os.makedirs(folder, exist_ok=True)
    wav, mp3 = os.path.join(folder, 'sounds.wav'), os.path.join(folder, 'sounds.mp3')
    flac(wav, two(tape), True, 'wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-ac', '1', '-ar', str(rate), '-q:a', quality, '-compression_level', '0', '-map_metadata', '-1', '-id3v2_version', '0', '-fflags', '+bitexact', mp3], check=True)
    os.remove(wav)
    parts = {}
    for name, p in PARTS.items():
        level_, room = want[name]
        steps = range(CLIMB.get(name, 1))
        g = [10 ** ((REF + level_ - np.mean([heard(made(p, name, 'level', i, k, shift=k)) for i in range(3)])) / 20) for k in steps]
        parts[name] = [g if len(g) > 1 else g[0], room, [list(q) for q in p]]
    line = lambda d: ''.join(f"  {json.dumps(k) if '-' in k else k}: {js(v)},\n" for k, v in d.items())  # noqa: E731
    path = os.path.join(site, 'src', 'js', 'sound-map.js')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f"""// The sound pack in numbers, written by launch/studio/audio/sounds.py --page: change them there, not here.
// SYNC: second of the click in the file. CLIPS: what is played on instruments: [second in the file, length, gain, share of the room, and what stands in until the file is
// there: its gain, its notes [second, step, level]]. PARTS: what the page computes: [gain (or one for each step), share of the room, parts]. NAMES: play(name, {{ n }}) -> sound n.
export const SYNC = {js(SYNC)};
export const CLIPS = {{
{line(clips)}}};
export const PARTS = {{
{line(parts)}}};
export const NAMES = {json.dumps(NAMES).replace('"', "'")};
""")
    print(f'page: sounds.mp3 {os.path.getsize(mp3) / 1000:.1f} KB ({len(tape) / SR:.1f} s, {len(clips)} sounds), sound-map.js {os.path.getsize(path) / 1000:.1f} KB ({len(parts)} sounds)')
    return tape, clips


def main():
    global TAKES
    a = [v for v in sys.argv[1:] if not v.startswith('--')]
    o = dict((v[2:] + '=').split('=')[:2] for v in sys.argv[1:] if v.startswith('--'))
    TAKES, only = o.get('takes', ''), set(filter(None, o.get('only', '').split(',')))
    if 'page' in o:
        page(o['page'])
    if not a:
        return
    out = a[0]
    os.makedirs(os.path.join(out, 'masters'), exist_ok=True)
    table, reel, clock = [], [], .3
    lines = list(rows())
    todo = [i for i, r in enumerate(lines) if not only or r[1] in only]
    pool = multiprocessing.get_context('fork').Pool(int(o.get('jobs') or 4))
    for i, done in zip(todo, pool.imap(work, todo)):
        (g_en, g_zh), name, _, want, room, source, en, zh = lines[i]
        for f, x, k in done:
            say = notes(f'{en} ({f})', f, source == 'take')
            flac(os.path.join(out, 'masters', f + '.flac'), x, k['channels'] == 1, notes=say)
            if 'wav' in o:
                flac(os.path.join(out, 'masters', f + '.wav'), x, k['channels'] == 1, 'wav', say)
            k['bytes'] = os.path.getsize(os.path.join(out, 'masters', f + '.flac'))
            k['at'] = round(clock, 3)
            reel.append((clock, stand(x, room)))
            clock += .18 if name in CLIMB else k['seconds'] * .9 + .13             # a scale is played as a scale, everything else waits for its turn
        clock += .35 + (.6 if room else 0)
        table.append(dict(name=name, group=g_en, groupZh=g_zh, source=source, level=want, scale=name in CLIMB, en=en, zh=zh, files=[dict(file=f, **k) for f, _, k in done]))
        print(f'{name:<13} {len(done):>2} x {done[0][2]["seconds"]:.3f} s  heard {done[0][2]["heard"]:6.1f}  peak {max(k["peak"] for _, _, k in done):5.1f}  {"mono" if done[0][2]["channels"] == 1 else "stereo"}', flush=True)
    pool.close()
    pool.join()
    if not only:
        wav = os.path.join(out, 'preview.wav')
        flac(wav, put(clock + 1.2, *((x, at, -1) for at, x in reel)), False, 'wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', '-ar', '44100', '-compression_level', '0', '-map_metadata', '-1', *notes('Sounds of ANet Card, all in order', 'preview', True), '-fflags', '+bitexact', os.path.join(out, 'preview.mp3')], check=True)
        os.remove(wav)
        with open(os.path.join(out, 'sounds.json'), 'w', encoding='utf-8') as f:
            json.dump(dict(rate=SR, bits=24, reference=REF, seconds=round(clock + 1.2, 2), sounds=table), f, ensure_ascii=False, indent=1)
            f.write('\n')
        with open(os.path.join(out, 'README.md'), 'w', encoding='utf-8') as f:
            f.write(readme(table, clock + 1.2))
        n = sum(len(t['files']) for t in table)
        print(f'{len(table)} sounds, {n} files, {sum(k["bytes"] for t in table for k in t["files"]) / 1e6:.2f} MB, {sum(k["seconds"] for t in table for k in t["files"]):.1f} s; preview {os.path.getsize(os.path.join(out, "preview.mp3")) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
