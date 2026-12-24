"""The last line of the tune, sung by the granddaughter: small corrections of pitch, nothing else is changed.

    python3 sing.py <recording> <out.wav>

A child does not sing like an instrument, and shall not: the two notes that stood a quarter of a tone beside the
accompaniment move by half a semitone at most. The score follows her time, not the other way round.
"""
import subprocess
import sys

import numpy as np

import engine as e

PIECES = [(.56, .985, -40), (.985, 1.62, -14), (1.62, 2.52, 12), (2.52, 2.985, 10), (2.985, 3.40, 52), (3.40, 4.69, 6)]        # in, out, cents
X = .012                                                                                 # cross-fade


def shifted(path, a, b, cents):
    c = ['ffmpeg', '-v', 'error', '-ss', f'{a:.4f}', '-t', f'{b - a:.4f}', '-i', path, '-af', f'aresample={e.SR},rubberband=pitch={2 ** (cents / 1200):.6f}:formant=preserved:pitchq=quality', '-ac', '1', '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    n = int((b - a) * e.SR)
    return np.pad(x, (0, max(0, n - len(x))))[:n]


def main(src, out):
    first, last = PIECES[0][0], PIECES[-1][1]
    y = np.zeros(int((last - first) * e.SR) + 1)
    for i, (a, b, c) in enumerate(PIECES):
        a0, b0 = a - (X if i else 0), b + (X if i + 1 < len(PIECES) else 0)
        x = shifted(src, a0, b0, c)
        n = int(2 * X * e.SR)
        r = np.linspace(0, 1, n)
        if i:
            x[:n] *= np.sin(r * np.pi / 2) ** 2
        if i + 1 < len(PIECES):
            x[-n:] *= np.cos(r * np.pi / 2) ** 2
        k = int((a0 - first) * e.SR)
        y[k:k + len(x)] += x[:len(y) - k]
    y = np.stack([y, y], 1)
    e.write(out, e.fade(y / np.abs(y).max() * .7, .01, .12), 16)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
