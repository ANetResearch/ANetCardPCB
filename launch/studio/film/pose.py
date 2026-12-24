"""Find the camera of a picture from the card drawn in it, so that the exact card can be rendered into the same place.

    python3 pose.py picture.png points.json out.json [--ref=render.jpg --refjson=render.json] [--focal=1.2] [--check=check.jpg]

points.json holds a rough start: at least four known points of the card with their pixels in the picture, for example
    {"LIT_TL": [812, 430], "LIT_TR": [...], "A": [...], "UP": [...], "SELECT": [...]}
The card is flat at the front, so one homography maps the front to the picture. It is refined against a frontal render by
an intensity based search (ECC on edges, tolerant to other light and to fingers in front), and then turned into a camera:
focal length in pixels, and the pose of the camera in the frame of the display object (millimetre / 10 = Blender units).
"""
import json
import os
import sys

import cv2
import numpy as np

# known points of the front in board coordinates (mm): x to the right, y up
KNOWN = {
    'LIT_TL': (32.20, 40.945), 'LIT_TR': (64.55, 40.945), 'LIT_BR': (64.55, 23.555), 'LIT_BL': (32.20, 23.555),
    'CROSS': (15.375, 17.513), 'UP': (15.375, 24.6), 'DOWN': (15.375, 10.4), 'LEFT': (8.3, 17.513), 'RIGHT': (22.45, 17.513),
    'A': (77.27, 16.838), 'B': (65.239, 10.177), 'SELECT': (43.762, 5.993), 'START': (51.738, 5.993),
    'LED1': (39.75, 18.145), 'LED3': (47.75, 18.145), 'LED5': (55.75, 18.145), 'LED6': (78.5, 44.0),
    'TR': (87.4, 55.8), 'BL': (-1.8, -1.8), 'BR': (87.4, -1.8), 'CUT1': (-1.8, 44.4), 'CUT2': (9.6, 55.8), 'MID_R': (87.4, 27.0),
}


def edges(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    g = cv2.GaussianBlur(g, (0, 0), 1.2)
    x, y = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
    m = np.sqrt(x * x + y * y)
    return cv2.GaussianBlur(np.minimum(m / (np.percentile(m, 99) + 1e-6), 1), (0, 0), 1.0)


def camera(H, w, h, focal=None):
    """Focal length (pixels) and pose from the homography mm -> pixels, principal point in the middle."""
    P = np.array([[1, 0, -w / 2], [0, 1, -h / 2], [0, 0, 1.0]])
    G = P @ H
    a, b = G[:, 0], G[:, 1]
    if focal is None:
        n1 = -(a[0] * b[0] + a[1] * b[1])
        d1 = a[2] * b[2]
        n2 = (b[0] ** 2 + b[1] ** 2) - (a[0] ** 2 + a[1] ** 2)
        d2 = a[2] ** 2 - b[2] ** 2
        f2 = (n1 * d1 + n2 * d2) / (d1 * d1 + d2 * d2 + 1e-30)
        focal = np.sqrt(f2) if f2 > 0 else 1.6 * max(w, h)
    K = np.array([[focal, 0, w / 2], [0, focal, h / 2], [0, 0, 1.0]])
    pts = np.array([(x, y) for x in np.linspace(0, 85, 8) for y in np.linspace(0, 54, 6)], float)
    q = cv2.perspectiveTransform(pts[None], H)[0]
    obj = np.c_[pts, np.zeros(len(pts))]
    ok, r, t = cv2.solvePnP(obj, q, K, None, flags=cv2.SOLVEPNP_IPPE)
    ok, r, t = cv2.solvePnP(obj, q, K, None, r, t, True, flags=cv2.SOLVEPNP_ITERATIVE)
    back = cv2.projectPoints(obj, r, t, K, None)[0][:, 0]
    return float(focal), r, t, float(np.sqrt(((back - q) ** 2).sum(1)).mean())


def place(w, h, u, v, scale, focal, el=0.0, az=0.0, roll=0.0):
    """Camera that shows the middle of the card at pixel (u, v) with `scale` pixels per millimetre, seen `el` degrees from
    above and `az` degrees from the right. For pictures whose device is drawn with wrong proportions: position and size are
    measured, the exact card replaces the drawing."""
    e, z, r = np.radians([el, az, roll])
    n = np.array([np.sin(z) * np.cos(e), np.sin(e), np.cos(z) * np.cos(e)])
    right = np.cross([0, 1, 0], n)
    right /= np.linalg.norm(right)
    up = np.cross(n, right)
    right, up = np.cos(r) * right + np.sin(r) * up, np.cos(r) * up - np.sin(r) * right
    d = focal / scale
    c = np.array([42.8, 27.0, 4.0]) - right * (u - w / 2) / focal * d + up * (v - h / 2) / focal * d + n * d
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = right, up, n, c
    return dict(width=w, height=h, focal=focal, matrix=m.tolist())


def main():
    if '--place' in sys.argv:           # python3 pose.py --place out.json width height u v px/mm focal el az roll
        a = sys.argv[sys.argv.index('--place') + 1:]
        json.dump(place(int(a[1]), int(a[2]), *map(float, a[3:])), open(a[0], 'w'))
        return
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) for x in sys.argv[1:] if x.startswith('--') and '=' in x)
    img = cv2.imread(a[0])
    h, w = img.shape[:2]
    P = json.load(open(a[1]))
    P = P.get(o['name']) if 'name' in o else P
    names = [n for n in P if n in KNOWN]
    X = np.array([KNOWN[n] for n in names], np.float64)
    Y = np.array([P[n] for n in names], np.float64)
    H, inl = cv2.findHomography(X, Y, cv2.RANSAC if len(names) > 5 else 0, 12)
    e = np.sqrt(((cv2.perspectiveTransform(X[None], H)[0] - Y) ** 2).sum(1))
    print('start: mean error', round(float(e.mean()), 2), 'px;', {n: round(float(v), 1) for n, v in zip(names, e)})
    if 'ref' in o:
        ref = cv2.imread(o['ref'])
        j = json.load(open(o['refjson']))                                         # a render of this studio with its data file: a frontal view of the same card
        L = [KNOWN[n] for n in ('LIT_TL', 'LIT_TR', 'LIT_BR', 'LIT_BL')] + [KNOWN[f'LED{i}'] for i in (1, 3, 5, 6)]
        q = j['lit'] + [j['leds'][i] for i in (0, 2, 4, 5)]
        A = cv2.findHomography(np.array(L, float), np.array(q, float) * ref.shape[1] / j['width'], 0)[0]
        step = 4.0 if w < 2600 else 6.0                                          # work on a rectified picture of the front, about 8 px per mm
        ppm = min(10.0, step * 2)
        W, HH = int(92 * ppm), int(60 * ppm)
        B = np.array([[ppm, 0, 3.0 * ppm], [0, -ppm, 57 * ppm], [0, 0, 1.0]])     # board mm -> rectified
        flat = cv2.warpPerspective(ref, B @ np.linalg.inv(A), (W, HH), flags=cv2.INTER_AREA)
        mask = np.zeros((HH, W), np.uint8)
        poly = np.array([[(-1.2, 43.8), (10.0, 55.2), (86.8, 55.2), (86.8, -1.2), (-1.2, -1.2)]], np.float64)
        cv2.fillPoly(mask, [np.int32(cv2.perspectiveTransform(poly, B)[0])], 255)
        for q in o.get('hide', '').split(';'):                                    # parts covered by fingers: x0,y0,x1,y1 in mm
            if q:
                p = np.array([[float(v) for v in q.split(',')]])
                c = cv2.perspectiveTransform(np.array([[(p[0, 0], p[0, 1]), (p[0, 2], p[0, 3])]]), B)[0]
                cv2.rectangle(mask, tuple(int(v) for v in c[0]), tuple(int(v) for v in c[1]), 0, -1)
        T = edges(flat)
        for sigma, n, kind in ((11, 60, cv2.MOTION_EUCLIDEAN), (9, 80, cv2.MOTION_AFFINE), (4, 100, cv2.MOTION_AFFINE), (3, 100, cv2.MOTION_HOMOGRAPHY)):
            now = cv2.warpPerspective(img, B @ np.linalg.inv(H), (W, HH), flags=cv2.INTER_LINEAR)
            U = edges(now)
            if kind == cv2.MOTION_HOMOGRAPHY and cc < .8:                          # not enough agreement for eight free values
                break
            M = np.eye(3 if kind == cv2.MOTION_HOMOGRAPHY else 2, 3, dtype=np.float32)
            try:
                cc, M = cv2.findTransformECC(cv2.GaussianBlur(T, (0, 0), sigma / 2), cv2.GaussianBlur(U, (0, 0), sigma / 2), M, kind,
                                             (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, n, 1e-7), mask, 5)
            except cv2.error as x:
                print('refinement stopped:', str(x)[:120])
                break
            M = np.vstack([M, [0, 0, 1]]) if M.shape[0] == 2 else M
            H = H @ np.linalg.inv(B) @ M.astype(np.float64) @ B
            H /= H[2, 2]
            print(f'  blur {sigma}: correlation {cc:.4f}')
        q = cv2.perspectiveTransform(X[None], H)[0]
        print('points after refinement moved by', {n: [round(float(v), 1) for v in d] for n, d in zip(names, q - Y)})
    f, r, t, err = camera(H, w, h, float(o['focal']) * w if 'focal' in o else None)
    R = cv2.Rodrigues(r)[0]
    # OpenCV camera (x right, y down, z forward) -> Blender camera (x right, y up, z back), millimetres -> object units
    C = np.eye(4)
    C[:3, :3], C[:3, 3] = R, t[:, 0]
    F = np.diag([1, -1, -1, 1.0])
    V = np.linalg.inv(F @ C)
    z = float(o.get('z', 3.9))                                                    # height of the front above the board in the object's frame
    V[:3, 3] += [0, 0, z]
    out = dict(picture=os.path.basename(a[0]), width=w, height=h, focal=f, matrix=V.tolist(), H=H.tolist(), fit=round(err, 3), z=z)
    json.dump(out, open(a[2], 'w'))
    print(f'focal {f:.0f} px = {f / w * 36:.1f} mm on 36 mm; distance {np.linalg.norm(t):.0f} mm; plane fit {err:.2f} px')
    if 'check' in o:
        v = img.copy()
        for n, p in KNOWN.items():
            c = cv2.perspectiveTransform(np.array([[p]], np.float64), H)[0, 0]
            cv2.drawMarker(v, tuple(int(round(x)) for x in c), (0, 255, 0), cv2.MARKER_CROSS, 24, 2)
        cv2.imwrite(o['check'], v, [cv2.IMWRITE_JPEG_QUALITY, 88])


if __name__ == '__main__':
    main()
