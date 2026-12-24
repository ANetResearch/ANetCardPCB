"""One shot with the exact card: scene (film or picture) + layers + display pages + lights + key travel -> film.

    <blender>/5.2/python/bin/python3.13 cardshot.py shots.json <name> <out folder> [--lang=zh] [--still=t] [--root=DIR]

A shot:
  {"layers": "lay/lean-16x9", "scene": "plates/vlean-16x9.mp4", "align": "ref/lean-16x9-align.json", "size": [1920, 1080],
   "seconds": 10, "from": 0, "hands": false,
   "ui": [[0, "ui/{lang}/rec/0002.png"], ...] or {"folder": "ui/{lang}/rec", "fps": 6, "first": 12},
   "bright": [[0, 0], [1.7, 0], [2.0, 1.6]], "leds": [[0, 0], [1.7, [1, 0, 0, 0, 0, 0]]], "press": {"A": [[1.55, 0], [1.63, 1]]},
   "thumb": {"key": "A", "move": [-2, 5], "near": 70, "far": 230}, "shade": 0, "spill": 0}
Times are seconds of the shot; between two keys values are eased. "thumb" moves the picture around a key together with
the key (the finger of a still scene presses it).
"""
import json
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comp  # noqa: E402

FPS = 24


def track(keys, t):
    """Value of a list of [time, value] at t; smooth between keys, constant outside."""
    if not isinstance(keys, list) or not isinstance(keys[0], list):
        return np.asarray(keys, float) if isinstance(keys, list) else keys
    if t <= keys[0][0]:
        return keys[0][1]
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t < b:
            k = (t - a) / max(b - a, 1e-6)
            k = k * k * (3 - 2 * k)
            f = lambda v: np.broadcast_to(np.asarray(v, float), (6,)) if isinstance(x, list) or isinstance(y, list) else float(v)  # noqa: E731
            return f(x) * (1 - k) + f(y) * k
    return keys[-1][1]


def reader(path, w, h, start, frames):
    c = ['ffmpeg', '-v', 'fatal', '-threads', '2', '-ss', f'{start:.4f}', '-i', path, '-frames:v', str(frames), '-vf',
         f'fps={FPS},scale={w}:{h}:flags=lanczos:in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24', '-f', 'rawvideo', '-']
    return subprocess.Popen(c, stdout=subprocess.PIPE, bufsize=w * h * 3)


def writer(path, w, h, crf=10):
    c = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-vf',
         'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-profile:v', 'high444', '-preset', 'veryfast', '-crf', str(crf), '-colorspace', 'bt709',
         '-color_primaries', 'bt709', '-color_trc', 'bt709', '-threads', '4', path]
    return subprocess.Popen(c, stdin=subprocess.PIPE)


def follow(path, w, h, start, frames, card, first):
    """Small movements of the drawn device over the film (it is held in hands): one transform per picture, relative to the first."""
    import cv2
    b = card.box
    p = np.array(list(card.keys.values()) + list(card.lit))
    x0, y0, x1, y1 = [int(v) for v in (p[:, 0].min(), p[:, 1].min(), card.keys['B'][0] + (card.keys['B'][0] - card.keys['START'][0]) * .8, p[:, 1].max())]
    m = int((x1 - x0) * .12)
    x0, y0, x1, y1 = max(b[0], x0 - m), max(b[1], y0 - m), min(b[2], x1), min(b[3], y1 + m)
    lit = np.int32(np.round(card.lit - [x0, y0]))
    k = min(1.0, 420 / (x1 - x0))
    size = (int((x1 - x0) * k), int((y1 - y0) * k))

    def prep(f):
        g = cv2.resize(cv2.cvtColor(f[y0:y1, x0:x1], cv2.COLOR_RGB2GRAY), size, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        g = cv2.GaussianBlur(g, (0, 0), 1.0)
        return cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    mask = np.full((size[1], size[0]), 255, np.uint8)
    cv2.fillConvexPoly(mask, np.int32(lit * k), 0)                                      # the drawn page may flicker
    T, out, last = prep(first), [], np.eye(2, 3, dtype=np.float32)
    r = reader(path, w, h, start, frames)
    for i in range(frames):
        raw = r.stdout.read(w * h * 3)
        if len(raw) < w * h * 3:
            out.append(out[-1])
            continue
        try:
            cc, M = cv2.findTransformECC(T, prep(np.frombuffer(raw, np.uint8).reshape(h, w, 3)), last.copy(), cv2.MOTION_EUCLIDEAN, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 1e-5), mask, 5)
            last = M if cc > .5 else last
        except cv2.error:
            pass
        A = np.vstack([last, [0, 0, 1]]).astype(float)
        S = np.array([[k, 0, 0], [0, k, 0], [0, 0, 1.0]])
        O = np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1.0]])
        out.append(O @ np.linalg.inv(S) @ A @ S @ np.linalg.inv(O))                      # first picture -> this picture, in full pixels
    q = np.array(out)[:, :2].reshape(frames, 6)
    f = np.exp(-.5 * (np.arange(-3, 4) / 1.0) ** 2)
    q = np.stack([np.convolve(np.pad(q[:, j], 3, 'edge'), f / f.sum(), 'valid') for j in range(6)], 1).reshape(frames, 2, 3)
    c = np.array([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 1])
    d = q @ c - c[:2]
    print(f'movement of the device: up to {np.abs(d[:, 0]).max():.1f} / {np.abs(d[:, 1]).max():.1f} px')
    return q


def clean_edge(scene, card, width=7):
    """The card drawn by the image model may show as a hairline around the exact one: replace such pixels by the surroundings."""
    b = card.box
    s = scene[b[1]:b[3], b[0]:b[2]]
    a = card.a[..., 0]
    solid = (a > .5).astype(np.float32)
    near = comp.spread(solid, width)
    known = (1 - near)[..., None]
    fill, w = s * known, known
    out, got = fill.copy(), known.copy()
    for r in (4, 8, 16, 32):                              # widen until every pixel next to the card has a value
        f, n = comp.blur(fill, r), comp.blur(w, r)
        ok = (n > .02) & (got < .5)
        out = np.where(ok, f / np.maximum(n, 1e-4), out)
        got = np.where(ok, 1, got)
    ring = (near > .5) & (a < .98)
    y = lambda v: v @ np.array([.3, .59, .11], np.float32)  # noqa: E731
    light = y(s) > y(out) + .05                             # brighter than the surroundings: a rest of the drawn case, not a shadow
    m = comp.blur((ring & light).astype(np.float32)[..., None], 1.0)
    return np.clip(m * 1.6, 0, 1) * (out - s)               # to be added


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) for x in sys.argv[1:] if x.startswith('--') and '=' in x)
    spec, name, out = a[:3]
    root = os.path.abspath(o.get('root', os.path.dirname(os.path.abspath(spec))))
    s = json.load(open(spec, encoding='utf-8'))['shots'][name]
    lang = o.get('lang', 'zh')
    P = lambda f: f.replace('{lang}', lang) if os.path.isabs(f) else os.path.join(root, f.replace('{lang}', lang))  # noqa: E731
    w, h = s['size']
    n = int(round(s['seconds'] * FPS))
    film = P(s['scene']).lower().endswith(('.mp4', '.mov', '.webm', '.mkv'))
    if film:
        r = reader(P(s['scene']), w, h, s.get('from', 0), n)
        first = np.frombuffer(r.stdout.read(w * h * 3), np.uint8).reshape(h, w, 3)
    else:
        q = comp.read(P(s['scene']), 3)
        first = (np.clip(comp.resize(q, w, h), 0, 1) * 255 + .5).astype(np.uint8)
    f0 = first.astype(np.float32) / 255
    card = comp.Card(P(s['layers']), w, h, P(s['align']) if s.get('align') else None)
    card.match(f0, hands=s.get('hands', False))
    moving = film and s.get('hands')                       # fingers move: a new matte for every picture
    matte = card.hands(f0)[0] if s.get('hands') and not film else None
    fix = clean_edge(f0, card) if s.get('clean', True) and not s.get('hands') else 0
    b = card.box
    ui = s.get('ui')

    def page(t):
        if ui is None:
            return None
        if isinstance(ui, dict):
            i = ui.get('first', 0) + int(max(0, t - ui.get('start', 0)) * ui['fps'])
            f = P(ui['folder'])
            i = min(i, ui.get('last', 10 ** 6))
            return os.path.join(f, f'{i:04d}.png')
        v = ui[0][1]
        for x, y in ui:
            if t >= x:
                v = y
        return P(v) if v else None

    th = s.get('thumb')
    if th:                                                  # field of the finger's movement: full at the key, none at the palm
        gy, gx = np.mgrid[0:b[3] - b[1], 0:b[2] - b[0]].astype(np.float32)
        kx, ky = card.keys[th['key']] - np.array([b[0], b[1]])
        d = np.hypot(gx + .5 - kx, gy + .5 - ky)
        e = np.clip((th['far'] - d) / (th['far'] - th['near']), 0, 1)
        field = (e * e * (3 - 2 * e)).astype(np.float32)

    done, bases, last_matte = {}, {}, [None]
    moves = follow(P(s['scene']), w, h, s.get('from', 0), n, card, first) if film and s.get('follow', bool(s.get('hands'))) else None

    def shifted(v, i, back=False):
        """A picture on the card's grid moved with the device (or the scene moved back onto the card's grid)."""
        import cv2
        M = moves[i].copy()
        O = np.array([[1, 0, b[0]], [0, 1, b[1]], [0, 0, 1.0]])
        M = (np.linalg.inv(O) @ np.vstack([M, [0, 0, 1]]) @ O)[:2]
        if np.abs(M - np.eye(2, 3)).max() < 1e-3:
            return v
        return cv2.warpAffine(v, M, (v.shape[1], v.shape[0]), flags=cv2.INTER_CUBIC | (cv2.WARP_INVERSE_MAP if back else 0), borderMode=cv2.BORDER_REPLICATE).reshape(v.shape)

    def exact(t):
        """The card at this time in the light of the scene; kept while page, lights and keys do not change."""
        press = {k: round(float(track(v, t)) * 4) / 4 for k, v in s.get('press', {}).items()}
        leds, bright = np.round(track(s.get('leds', 0), t), 2), round(float(track(s.get('bright', 1.6), t)), 2)
        p = page(t) if bright > .001 else None
        key = (p, str(leds), bright, str(press))
        if key not in done:
            if str(press) not in bases:
                bases[str(press)] = comp.view.to_linear(card.picture(None, 0, 0, press)[0])
            rgb, al = card.picture(p, leds, bright, press)
            base = bases[str(press)]
            rgb = np.clip(comp.view.to_srgb(base * card.gain + np.maximum(comp.view.to_linear(rgb) - base, 0)), 0, 1)
            if len(done) > 60:
                done.pop(next(iter(done)))
            done[key] = (rgb, al)
        return done[key] + (press, leds)

    def frame(img, t, i=0):
        c = img[b[1]:b[3], b[0]:b[2]].astype(np.float32) / 255
        rgb, al, press, leds = exact(t)
        if moving:
            z = img.astype(np.float32) / 255
            if moves is not None:
                z[b[1]:b[3], b[0]:b[2]] = shifted(c, i, back=True)                        # the matte is taken where the card stands still
            m = card.hands(z, press=press)[0]
            last_matte[0] = m if last_matte[0] is None else np.maximum(m, last_matte[0] * .45) * .8 + m * .2      # calm edges
            al = al * (1 - last_matte[0])
        elif matte is not None:
            al = al * (1 - matte)
        if moves is not None:
            rgb, al = np.clip(shifted(rgb, i), 0, 1), np.clip(shifted(al, i), 0, 1)
        c = c + fix
        if s.get('shade') and card.shade is not None:
            c = c * (1 - card.shade * s['shade'] * (1 - al))
        if s.get('spill') and card.led is not None:
            v = np.broadcast_to(np.asarray(leds, np.float32), (6,))
            if v.max() > 0:
                key = tuple(np.round(v, 2))
                if key not in glow:
                    glow[key] = np.clip(comp.blur(card.led * np.tensordot(v, card.ledw, 1), .012 * max(w, h)), 0, 1)
                c = c + s['spill'] * glow[key] * (1 - al)
        y = c * (1 - al) + rgb * al
        if th:
            k = float(press.get(th['key'], 0))
            if k > .01:
                y = comp.sample(y, gx - field * th['move'][0] * k, gy - field * th['move'][1] * k)
        z = img.copy()
        z[b[1]:b[3], b[0]:b[2]] = (np.clip(y, 0, 1) * 255 + .5).astype(np.uint8)
        return z

    glow = {}
    os.makedirs(out, exist_ok=True)
    if 'still' in o:
        t = float(o['still'])
        if film:
            r2 = reader(P(s['scene']), w, h, s.get('from', 0) + t, 1)
            first = np.frombuffer(r2.stdout.read(w * h * 3), np.uint8).reshape(h, w, 3)
        f = os.path.join(out, f'{name}-{lang}-{t:g}.png')
        comp.write(f, frame(first, t, min(n - 1, int(round(t * FPS)))).astype(np.float32) / 255)
        print(f)
        return
    f = os.path.join(out, f'{name}-{lang}.mp4')
    z = writer(f + '.part.mp4', w, h)
    img, last, still = first, None, None
    for i in range(n):
        t = i / FPS
        if film and i:
            raw = r.stdout.read(w * h * 3)
            if len(raw) == w * h * 3:
                img = np.frombuffer(raw, np.uint8).reshape(h, w, 3)
        key = None if film else (page(t), str(np.round(track(s.get('bright', 1.6), t), 2)), str(np.round(track(s.get('leds', 0), t), 2)), str([round(track(v, t), 2) for v in s.get('press', {}).values()]))
        if key is None or key != last:
            still = frame(img, t, i)
            last = key
        z.stdin.write(still.tobytes())
    z.stdin.close()
    if z.wait():
        raise SystemExit('encoder failed')
    os.replace(f + '.part.mp4', f)
    print(f, n, 'frames')


if __name__ == '__main__':
    main()
