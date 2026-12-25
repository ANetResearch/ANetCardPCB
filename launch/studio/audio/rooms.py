"""Room tones and small sounds of the overseas film: computed here, or takes of an audio model put in place here. Nothing is downloaded.

    python3 rooms.py <out folder> [bread,train,bicycle,rain,friends,end,spots] [--takes=<folder>] [--voices=<folder with spoken takes>]

  bread      Kitchen, 07:42. A clock in the next room, birds outside, once a tap of wood after the last word
  train      23:12. The carriage from inside: rolling, the joints of the rails in pairs, air
  bicycle    Workshop, 18:30. Hands on a cotton rag, the evening outside. It is the front wheel that turns in the picture: it does not tick
  rain       06:20. Rain on paving, a drip from the arch, a gutter, far away the halyard of a boat
  friends    Cafe, 10:55. Cups, a spoon, the murmur of a full room. The murmur is made of spoken takes cut into pieces shorter than a
             word, shuffled and laid over each other: no language, no words
  end        The last scene: only air, so that the silence is not digital
  spots      Single sounds (tap, chain, cloth, cup, spoon, crust of a cooling loaf, dog), dry and close, for the editor. The film uses none of
             them: a single sound stands in it only where one sees where it comes from

--takes: a folder with <scene>.wav, chain.wav and dog.wav, made by the audio model that also made the rooms of the other films
(studio/ai). Where a take exists it is used: the pieces of PIECES are blended together, single loud moments are held back. The cafe is
the take and the computed murmur together, so that no word can be made out. The dog has no computed version. Without the folder
everything is computed.

Every room: 11 to 12 s, 48 kHz, stereo, 24 bit, levelled for a voice at -20 LUFS (see LEVEL). Sounds that could be noticed stand in the first
half second or after the seventh, where nobody speaks. Nothing depends on a clock or an unseeded random number.
"""
import glob
import os
import sys

import numpy as np

import engine as e

SR, SEC = e.SR, 12.0
N = int(SEC * SR)
LEVEL = dict(bread=-43, train=-39, bicycle=-43, rain=-40, friends=-40, end=-62)
LOW = dict(bicycle=90)                                                         # Hz: hands that rub also bump the microphone
HOLD = dict(bread=5.0)                                                         # dB: the tap stays a small sound
# scene: [from, to] in the take, blended over half a second in this order; the hands wipe, rest and wipe again when they do in the picture
PIECES = dict(train=[[.8, 12.9]], bicycle=[[.03, 7.05], [8.62, 11.75], [6.10, 8.45]], rain=[[1.0, 13.1]], friends=[[.85, 13.30]], bread=[[1.33, 12.98]])


# ---- building blocks -------------------------------------------------------------------------------------------------------
def shaped(n, curve, seed, wide=.6):
    """Steady noise with a spectrum given as [(Hz, dB), ...]; wide: how different left and right are (0 to 1)."""
    f = np.fft.rfftfreq(n, 1 / SR)
    hz, db = np.array(curve, float).T
    m = 10 ** (np.interp(np.log2(np.maximum(f, 1)), np.log2(hz), db, left=db[0] - 20, right=db[-1] - 30) / 20)
    g = e.rng('air', seed)
    q = [np.fft.irfft(np.fft.rfft(g.standard_normal(n)) * m, n) for _ in range(3)]
    c, s = np.cos(wide * np.pi / 4), np.sin(wide * np.pi / 4)
    y = np.stack([c * q[0] + s * q[1], c * q[0] + s * q[2]], 1)
    return y / np.sqrt((y ** 2).mean())


def drift(n, seconds, depth, seed):
    """Slow, irregular change of loudness around 1, depth in dB: rooms are never quite steady."""
    k = max(4, int(n / SR / seconds) + 3)
    p = e.rng('drift', seed).normal(0, depth, k)
    t = np.linspace(0, k - 1, n)
    i = np.minimum(t.astype(int), k - 2)
    w = (1 - np.cos((t - i) * np.pi)) / 2
    return 10 ** ((p[i] * (1 - w) + p[i + 1] * w) / 20)


def modes(freqs, decays, amps, seconds, g, bend=0.0):
    """Something hard is touched: a few partials that die at their own speed."""
    t = np.arange(int(seconds * SR)) / SR
    y = np.zeros(len(t))
    for f, d, a in zip(freqs, decays, amps):
        f *= 1 + g.normal(0, .006)
        y += a * np.sin(2 * np.pi * f * t * (1 + bend * t) + g.uniform(0, 2 * np.pi)) * np.exp(-t / d)
    y[:24] *= np.linspace(0, 1, 24)
    return y


def grain(seconds, lo, hi, attack, decay, g):
    """A touch without a pitch: filtered noise with a soft or hard beginning."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    y = g.standard_normal(n)
    y = e.lowpass(e.highpass(y, lo), hi)
    return y / (np.abs(y).max() + 1e-9) * np.minimum(1, t / attack) * np.exp(-np.maximum(t - attack, 0) / decay)


class Room:
    """Collects sounds in a place: every sound has a time, a side, a distance (1 = near) and a loudness in dB."""

    def __init__(self, seconds=SEC):
        self.dry, self.wet = e.Track(seconds), e.Track(seconds)

    def add(self, y, at, db=0.0, pan=0.0, far=1.0):
        if far > 1:
            y = e.lowpass(y, 15000 / far ** 1.3)
        a = 10 ** (db / 20)
        self.dry.add(np.repeat(y[:, None], 2, 1), at, a / far, pan)
        self.wet.add(np.repeat(y[:, None], 2, 1), at, a * min(1.0, .25 + .18 * far), pan * .5)
        return self

    def out(self, size, damp, amount, low=160, pre=.012, seed=5):
        return (self.dry.x + e.room(self.wet.x, size, damp, pre, seed, low) * amount)[:N]


def rms(x, db):
    return x / np.sqrt((x ** 2).mean() + 1e-20) * 10 ** (db / 20)


# ---- the places -----------------------------------------------------------------------------------------------------------
def clock(r, first=.35, db=-23, pan=.45, far=2.6):
    g = e.rng('clock')
    t, k = first, 0
    while t < SEC - .2:
        y = modes((620, 1480, 2700, 4300) if k % 2 == 0 else (560, 1320, 2450, 3900), (.006, .004, .0028, .002), (.9, .7, .5, .35), .07, g)
        z = grain(.03, 900, 6000, .00015, .0016, g) * 1.2
        y[:len(z)] += z
        for dt, a in ((.011, .35), (.029, .30)):                               # the escapement falls in steps
            q = int(dt * SR)
            y[q:] += y[:len(y) - q].copy() * a
        r.add(y, t, db + g.normal(0, .5), pan, far)
        t, k = t + 1.0 + (.012 if k % 2 else -.012), k + 1


def tap_wood(g, low=1.0):
    y = modes((168 * low, 312 * low, 585 * low, 940 * low), (.045, .032, .018, .010), (1, .7, .45, .25), .25, g)
    y[:int(.02 * SR)] += grain(.02, 500, 5000, .0006, .0022, g) * .5
    return y


def crust(g, seconds=3.0, rate=8.0):
    """A loaf sings when it leaves the oven: the crust shrinks and cracks in many tiny places."""
    y, t = np.zeros(int(seconds * SR)), .03
    while t < seconds - .1:
        f = float(np.exp(g.uniform(np.log(2300), np.log(7200))))
        z = modes((f, f * 1.7), (.0011, .0006), (1, .5), .012, g)
        z[:int(.004 * SR)] += grain(.004, 2000, 11000, .0001, .0005, g) * .5
        for _ in range(1 if g.random() > .16 else int(g.integers(2, 5))):       # sometimes three or four in a row
            k = int(t * SR)
            y[k:k + len(z)] += (z * 10 ** (g.normal(0, 4.5) / 20))[:len(y) - k]
            t += g.uniform(.012, .05)
        t += g.exponential(1 / rate)
    return y


def bread():
    r = Room()
    g = e.rng('kitchen')
    clock(r)
    r.add(tap_wood(g), 7.62, -27, -.55, 3.0)
    r.add(tap_wood(g, 1.06), 7.80, -32, -.55, 3.0)
    x = r.out(.40, 3400, .40)
    a = shaped(N, [(40, -2), (90, 0), (220, -9), (700, -20), (2500, -29), (9000, -40)], 'kitchen', .5) * drift(N, 2.4, .7, 'kitchen')[:, None]
    return x + rms(a, -57)


def train():
    g = e.rng('train')
    speed = drift(N, 3.2, .8, 'speed')[:, None]
    roll = rms(shaped(N, [(28, -10), (60, -2), (140, 0), (320, -3), (700, -8), (1500, -17), (4000, -30), (9000, -48)], 'roll', .6), -34) * speed
    hiss = rms(shaped(N, [(400, -14), (900, -3), (1700, 0), (2600, -6), (5000, -22)], 'hiss', .8) * drift(N, .7, 2, 'wheel')[:, None], -50)
    r = Room()
    t = .22
    while t < SEC - .3:                                                        # joints: two axles of a bogie, then the next bogie further away
        for dt, a, p in ((0, 0, -.12), (.108, -1.5, -.08), (.62, -6.5, .30), (.728, -8, .34)):
            y = modes((96, 188, 327, 512, 840), (.045, .030, .018, .012, .008), (.7, .7, .6, .5, .35), .32, g)
            y[:int(.09 * SR)] += e.lowpass(grain(.09, 260, 3200, .002, .018, g), 2560) * 1.6
            r.add(y, t + dt + g.normal(0, .004), -21 + a + g.normal(0, .9), p, 2.2)
        t += 1.335 + g.normal(0, .010)
    for t in (2.71, 6.9, 7.02, 10.4):                                          # something loose in the luggage rack
        r.add(modes((1180, 2240, 3900), (.010, .007, .004), (1, .6, .3), .06, g), t, -45 + g.normal(0, 2), .5, 3.0)
    return roll + hiss + r.out(.50, 2600, .70, 90)


def link(g):
    f = float(g.uniform(2900, 5200))
    return modes((f, f * 1.47, f * 2.09), (.0065, .0045, .003), (1, .7, .4), .10, g) * .7 + np.pad(grain(.006, 2500, 12000, .0002, .001, g) * .5, (0, int(.10 * SR) - int(.006 * SR)))


def chain(g, links=30):
    """A chain is laid on the bench: the links arrive one after the other, faster at the end."""
    y = np.zeros(int(1.1 * SR))
    t = .02
    for i in range(links):
        z = link(g) * g.uniform(.35, 1) * (.55 + .45 * i / links)
        k = int(t * SR)
        y[k:k + len(z)] += z[:len(y) - k]
        t += g.uniform(.010, .040) * (1.25 - .7 * i / links)
    w = tap_wood(g, 1.3) * .22
    k = int(t * SR)
    y[k:k + len(w)] += w[:len(y) - k]
    return y / np.abs(y).max()


def cloth(g, strokes=3):
    """Hands on a cotton rag."""
    y = np.zeros(int((.62 * strokes + .6) * SR))
    t = .02
    for i in range(strokes):
        d = g.uniform(.30, .46)
        n = int(d * SR)
        z = e.lowpass(e.highpass(g.standard_normal(n), 1300, 1), 5200) * np.sin(np.linspace(0, np.pi, n)) ** 2.2
        z *= 1 + .35 * np.clip(e.lowpass(g.standard_normal(n), 70) * 16, -1, 1)   # the weave
        k = int(t * SR)
        y[k:k + n] += z * g.uniform(.6, 1)
        t += d * g.uniform(.95, 1.25)
    return y / np.abs(y).max()


def bicycle():
    r = Room()
    g = e.rng('workshop')
    for t, n in ((.12, 3), (2.3, 2), (3.9, 1), (7.05, 3), (9.4, 2)):
        r.add(cloth(g, n), t, -40, -.20, 1.4)
    x = r.out(.50, 3400, .40)
    a = shaped(N, [(45, 0), (110, -2), (300, -11), (900, -21), (3000, -31), (9000, -44)], 'workshop', .6) * drift(N, 2.8, .8, 'workshop')[:, None]
    return x + rms(a, -58)


def drops(rate, lo, hi, long, seed, kinds=36, spread=.95):
    """Thousands of drops: a few dozen different ones, each thrown at random times and sides, folded together at once."""
    g = e.rng('drops', seed)
    m = 1 << int(np.ceil(np.log2(N + SR // 4)))
    F = np.zeros((m // 2 + 1, 2), complex)
    for _ in range(kinds):
        f = float(np.exp(g.uniform(np.log(lo), np.log(hi))))
        d = float(np.exp(g.uniform(np.log(long / 3), np.log(long))))
        z = modes((f, f * g.uniform(1.4, 2.3)), (d, d * .6), (1, .5), d * 8 + .004, g)
        q = grain(d * 5 + .003, lo, min(hi * 2.2, 15000), .0002, d * .7, g) * .9
        z[:len(q)] += q[:len(z)]
        n = g.poisson(rate / kinds * SEC)
        s = np.zeros((m, 2))
        k = g.integers(0, N, n)
        a = np.exp(g.normal(0, .75, n))
        p = g.uniform(-spread, spread, n)
        np.add.at(s[:, 0], k, a * np.cos((p + 1) * np.pi / 4))
        np.add.at(s[:, 1], k, a * np.sin((p + 1) * np.pi / 4))
        F += np.fft.rfft(s, axis=0) * np.fft.rfft(z, m)[:, None]
    y = np.fft.irfft(F, m, axis=0)[:N]
    return y / np.sqrt((y ** 2).mean())


def plip(g, f):
    """A drop into a puddle: the click of the surface, then the bubble, whose tone rises."""
    n = int(.12 * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.clip(t / .06, 0, 1) ** 1.4)) / SR) * np.exp(-t / .021) * np.minimum(1, t / .003)
    y[:int(.004 * SR)] += grain(.004, 1500, 9000, .0002, .0009, g) * .6
    return y


def rain():
    g = e.rng('rain')
    wash = rms(shaped(N, [(120, -26), (300, -12), (700, -4), (1600, 0), (3500, -3), (7000, -9), (13000, -20)], 'wash', .95), -41) * drift(N, 1.7, .8, 'gust')[:, None]
    many = rms(drops(420, 1100, 5200, .0032, 'many'), -44) * drift(N, 1.1, 1.1, 'many')[:, None]
    n = np.arange(N)
    bubble = np.abs(e.lowpass(e.rng('gutter').standard_normal(N), 17)) * 60
    gutter = shaped(N, [(400, -14), (900, -2), (1700, 0), (3000, -7), (6000, -22)], 'gutter', .3) * (.4 + bubble)[:, None]
    gutter = rms(gutter, -52) * np.array([1.25, .55])
    sea = rms(shaped(N, [(40, -3), (90, 0), (220, -8), (600, -22), (2000, -44)], 'sea', .8), -51) * (1 + .55 * np.sin(2 * np.pi * n / SR / 5.3 + 1.1))[:, None]
    r = Room()
    t = .62
    while t < SEC - .2:                                                        # the arch lets go of a drop, always at the same place
        r.add(plip(g, 780 + g.normal(0, 16)), t, -33 + g.normal(0, 1.2), -.42, 1.3)
        t += 1.42 + g.normal(0, .07)
    t = .2
    while t < SEC - .2:
        r.add(plip(g, float(np.exp(g.uniform(np.log(620), np.log(1650))))), t, -42 + g.normal(0, 3.5), g.uniform(-.9, .9), 2.0)
        t += g.exponential(.36)
    for t, a in ((7.35, 0), (7.71, -3), (8.42, -1), (11.1, -2)):               # rope against a mast, across the harbour
        r.add(modes((2140, 3270, 5010), (.16, .09, .05), (1, .5, .25), .6, g), t, -34 + a, .72, 9.0)
    return wash + many + gutter + sea + r.out(.7, 3600, .5)


def cup(g, base=1480, hard=1.0):
    y = modes((base, base * 2.31, base * 4.18, base * 5.9), (.046, .030, .016, .008), (1, .75 * hard, .45 * hard, .2 * hard), .45, g)
    y[:int(.03 * SR)] += grain(.03, 300, 3500, .0008, .004, g) * .7
    return y


def saucer(g):
    """A cup is put back: first contact, a tiny rattle, rest."""
    y = np.zeros(int(.7 * SR))
    for t, a, b in ((0, 1, 1420), (.047, .45, 1710), (.083, .28, 1655), (.108, .16, 1690)):
        z = cup(g, b, .8) * a
        k = int(t * SR)
        y[k:k + len(z)] += z[:len(y) - k]
    return y


def spoon(g, turns=5):
    y, t = np.zeros(int(1.8 * SR)), .01
    for _ in range(turns):
        z = modes((2860, 4730, 7350), (.060, .040, .018), (1, .8, .4), .35, g) * g.uniform(.35, 1)
        k = int(t * SR)
        y[k:k + len(z)] += z[:len(y) - k]
        t += g.uniform(.17, .25)
    return y


def murmur(folder, voices=13, seed='murmur'):
    """Spoken takes in pieces of 90 to 210 ms, cut where the voice is weakest, shuffled, several people at once, heard across a room."""
    files = sorted(glob.glob(os.path.join(folder, '*.wav')))
    if len(files) < voices:
        raise SystemExit(f'the cafe needs {voices} spoken takes: --voices=<folder>')
    g = e.rng(seed)
    out = np.zeros((N, 2))
    for f in [files[i] for i in g.choice(len(files), voices, replace=False)]:
        x = e.read(f, 1)[:, 0]
        x = x / (np.sqrt((x ** 2).mean()) + 1e-9)
        w = int(.012 * SR)
        lev = np.convolve(np.abs(x), np.ones(w) / w, 'same')
        cuts, i = [0], 0
        while i + int(.21 * SR) < len(x):
            a, b = i + int(.09 * SR), i + int(.21 * SR)
            i = a + int(np.argmin(lev[a:b]))
            cuts.append(i)
        bits = [x[a:b] for a, b in zip(cuts, cuts[1:]) if lev[a:b].max() > .25]
        g.shuffle(bits)
        y, t, k = np.zeros(N + SR), int(g.uniform(0, .8) * SR), 0
        while t < N:                                                           # people speak in turns: a few syllables, then a pause
            for _ in range(int(g.integers(5, 15))):
                z = bits[k % len(bits)].copy()
                k += 1
                q = min(240, len(z) // 3)
                z[:q] *= np.linspace(0, 1, q)
                z[-q:] *= np.linspace(1, 0, q)
                if t + len(z) >= len(y):
                    break
                y[t:t + len(z)] += z
                t += len(z) - q
            t += int(g.uniform(.4, 2.2) * SR)
        r = 2 ** (g.uniform(-2.2, 2.2) / 12)                                   # nobody of the film sits at the next table
        p = np.arange(N) * r % (N - 2)
        i = p.astype(int)
        y = y[i] * (1 - (p - i)) + y[i + 1] * (p - i)
        pan = g.uniform(-.9, .9)
        out += y[:, None] * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 10 ** (g.uniform(-7, 0) / 20)
    out = e.lowpass(e.highpass(out, 190), 1500, 2)
    out = out * .35 + e.room(out, 1.7, 2300, .022, 11, 200) * .9
    return out / np.sqrt((out ** 2).mean())


def friends(folder):
    g = e.rng('cafe')
    r = Room()
    r.add(saucer(g), 7.30, -33, .25, 1.6)
    r.add(spoon(g), 8.6, -42, -.6, 2.6)
    r.add(cup(g, 1650), .16, -41, .7, 3.4)
    for t, b, a, p in ((1.9, 1900, -43, .8), (2.02, 2250, -46, .8), (4.7, 1750, -44, -.75), (5.95, 2050, -46, .85), (9.9, 1800, -42, .8), (10.02, 2300, -45, .8)):
        r.add(cup(g, b), t, a, p, 5.0)                                         # behind the bar
    a = shaped(N, [(45, -2), (100, 0), (260, -8), (800, -17), (2500, -27), (8000, -40)], 'cafe', .6)
    steam = shaped(N, [(500, -20), (1500, -6), (3500, 0), (7000, -5), (12000, -16)], 'steam', .2) * np.interp(np.arange(N) / SR, [0, 9.4, 9.9, 11.2, 11.8, 12], [0, 0, 1, .8, 0, 0])[:, None]
    return rms(murmur(folder), -41) * drift(N, 1.9, 1.1, 'murmur')[:, None] + rms(a, -52) + steam * 10 ** (-57 / 20) + r.out(.75, 3200, .6)


def end():
    return rms(shaped(N, [(50, 0), (150, -4), (600, -13), (3000, -22), (10000, -30)], 'studio', .7), -60)


def dog(take):
    """The dog answers once: a small sound from the nose and the tag on the collar."""
    x = e.read(take, 1)[:, 0]
    e0 = np.array([np.sqrt((x[i:i + 960] ** 2).mean()) for i in range(0, len(x) - 960, 480)])
    k = int(np.argmax(e0[int(4 / .01):])) + int(4 / .01)                        # the loudest moment after the fourth second
    x = e.lowpass(e.highpass(x[int((k * .01 - .16) * SR):int((k * .01 + .72) * SR)], 150), 9000)
    return e.fade(np.repeat(x[:, None], 2, 1), .06, .22)[:, 0]


def laid(take):
    """The chain is laid down: a few links, soft; it is over when the key is pressed."""
    x = e.read(take, 1)[:, 0][int(.12 * SR):int(.86 * SR)]
    return e.fade(np.repeat(e.lowpass(e.highpass(x, 260, 2), 9000)[:, None], 2, 1), .06, .18)[:, 0]


def spots(take=None, metal=None):
    g = e.rng('spots')
    s = dict(tap=(tap_wood(g), -38), chain=(chain(g), -42), cloth=(cloth(g), -44), cup=(saucer(g), -38), spoon=(spoon(g), -42), crust=(crust(g), -52))
    if take:
        s['dog'] = (dog(take), -38)
    if metal:
        s['chain'] = (laid(metal), -44)
    out = {}
    for k, (y, db) in s.items():
        r = Room(5)
        r.add(y, .02, 0, 0, 1.4)
        x = (r.dry.x + e.room(r.wet.x, *((.26, 3600, .012) if k == 'dog' else (.45, 3400, .010)), 5, 180) * .35)[:int((len(y) / SR + .5) * SR)]
        out[k] = e.fade(x, 0, .20) * 10 ** (db / 20) / np.sqrt((x ** 2).mean() + 1e-20)
    return out


def placed(take, pieces, hold=9.0, low=38):
    """A generated room: pieces in a new order, blended with equal power; what stands more than "hold" dB above the rest is held back."""
    x, q = e.read(take, 2), int(.5 * SR)
    out = np.zeros((0, 2))
    for a, b in pieces:
        y = x[int(a * SR):int(b * SR)].copy()
        if len(out):
            w = np.linspace(0, np.pi / 2, q)[:, None]
            out[-q:] = out[-q:] * np.cos(w) + y[:q] * np.sin(w)
            y = y[q:]
        out = np.concatenate([out, y])
    out = e.highpass(out[:N], low, 2)
    w = int(.05 * SR)
    c = np.concatenate([[0], np.cumsum((out ** 2).sum(1))])
    i = np.arange(len(out))
    v = 10 * np.log10((c[np.minimum(i + w, len(out))] - c[np.maximum(i - w, 0)]) / (2 * w) + 1e-12)
    over = np.maximum(v - np.median(v) - hold, 0) * .7
    h = np.hanning(2 * w + 1)                                                  # comes and goes softly, a tenth of a second long
    over = np.fft.irfft(np.fft.rfft(over, 2 * N) * np.fft.rfft(h / h.sum(), 2 * N), 2 * N)[w:w + len(out)]
    return out * (10 ** (-over / 20))[:, None]


def save(name, x, db, out):
    f = os.path.join(out, name + '.wav')
    if db is not None:
        e.write(f, x / np.abs(x).max() * .5)
        x = x / np.abs(x).max() * .5 * 10 ** ((db - e.loudness(f)['I']) / 20)
        x = e.fade(x, .03, .03)
    if np.abs(x).max() > .7:
        raise SystemExit(f'{name}: too loud')
    e.write(f, x)
    q = e.loudness(f)
    print(f'{name:<16} {len(x) / SR:5.1f} s  {q["I"]:6.1f} LUFS  {q["TP"]:6.1f} dBTP', flush=True)


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    os.makedirs(a[0], exist_ok=True)
    take = lambda n: os.path.join(o['takes'], n + '.wav') if 'takes' in o and os.path.exists(os.path.join(o['takes'], n + '.wav')) else None  # noqa: E731
    for w in (a[1] if len(a) > 1 else 'bread,train,bicycle,rain,friends,end,spots').split(','):
        if w == 'spots':
            for k, x in spots(take('dog'), take('chain')).items():
                save('spot-' + k, x, None, a[0])
            continue
        x = None if take(w) and w in ('bread', 'train', 'bicycle', 'rain') else friends(o.get('voices', '')) if w == 'friends' else globals()[w]()
        if take(w) and w in PIECES:
            y = placed(take(w), PIECES[w], HOLD.get(w, 9.0), LOW.get(w, 38))
            x = y if x is None else rms(x, -43) + rms(y, -41)                  # the cafe: two murmurs
        save('room-' + w, x, LEVEL[w], a[0])
