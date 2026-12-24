"""Find the spoken lines in a recording: start, end, peak and loudness of every stretch between pauses.

    python3 lines.py file.wav [pause seconds, default 0.45] [threshold dB below peak, default 34]
"""
import subprocess
import sys

import numpy as np


def load(path, sr=48000, ch=1):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, ch).copy()


def lines(x, sr=48000, pause=.45, below=34.0):
    h = int(sr * .010)
    n = len(x) // h
    e = np.sqrt((x[:n * h, 0].reshape(n, h) ** 2).mean(1) + 1e-12)
    k = np.convolve(e, np.ones(3) / 3, 'same')
    on = 20 * np.log10(k / k.max()) > -below
    out, s, q = [], None, 0
    for i, v in enumerate(on):
        if v:
            if s is None:
                s = i
            last = i
        elif s is not None and (i - last) * .010 > pause:
            out.append((s, last + 1))
            s = None
    if s is not None:
        out.append((s, last + 1))
    return [(a * .010, b * .010, 20 * np.log10(np.abs(x[a * h:b * h]).max() + 1e-9), 20 * np.log10(np.sqrt((x[a * h:b * h] ** 2).mean()) + 1e-9)) for a, b in out if (b - a) * .010 > .08]


if __name__ == '__main__':
    x = load(sys.argv[1])
    for a, b, p, r in lines(x, pause=float(sys.argv[2]) if len(sys.argv) > 2 else .45, below=float(sys.argv[3]) if len(sys.argv) > 3 else 34):
        print(f'{a:6.2f} {b:6.2f}  {b - a:5.2f} s  peak {p:6.1f}  rms {r:6.1f}')
