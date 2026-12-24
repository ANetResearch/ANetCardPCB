"""Change a clip to 24 pictures a second. Pictures between two others are built from the motion of both (optical flow).

    python3 retime.py <in> <out.mp4>

Models that speak in time with a recording deliver 30 pictures a second. Leaving out every fifth picture would stutter;
playing slower would lose the lips. Three of five new pictures lie between two old ones, the rest is copied.
"""
import subprocess
import sys

import cv2
import numpy as np


def main(src, out, fps=24):
    c = cv2.VideoCapture(src)
    a, n = c.get(cv2.CAP_PROP_FPS), int(c.get(cv2.CAP_PROP_FRAME_COUNT))
    W, H = int(c.get(3)), int(c.get(4))
    cv2.setNumThreads(4)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p',
                            '-c:v', 'libx264', '-profile:v', 'high444', '-preset', 'veryfast', '-crf', '9', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-threads', '4', out], stdin=subprocess.PIPE)
    gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    small = lambda f: cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (W // 2, H // 2), interpolation=cv2.INTER_AREA)  # noqa: E731
    up = lambda f: cv2.resize(f, (W, H), interpolation=cv2.INTER_LINEAR) * 2  # noqa: E731
    ok, now = c.read()
    i, nxt, flow = 0, None, None
    for k in range(int(round(n / a * fps))):
        p = k * a / fps
        while i < int(p + 1e-6):
            if nxt is None:
                ok, nxt = c.read()
            if nxt is None:
                break
            now, nxt, flow, i = nxt, None, None, i + 1
        t = p - i
        if t < .02 or i + 1 >= n:
            enc.stdin.write(now.tobytes())
            continue
        if nxt is None:
            ok, nxt = c.read()
            if not ok:
                enc.stdin.write(now.tobytes())
                nxt = None
                continue
        if flow is None:
            g0, g1 = small(now), small(nxt)
            flow = up(dis.calc(g0, g1, None)), up(dis.calc(g1, g0, None))
        f, b = flow
        x = cv2.remap(now, gx - f[..., 0] * t, gy - f[..., 1] * t, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        y = cv2.remap(nxt, gx - b[..., 0] * (1 - t), gy - b[..., 1] * (1 - t), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        enc.stdin.write(cv2.addWeighted(x, 1 - t, y, t, 0).tobytes())
    enc.stdin.close()
    if enc.wait():
        raise SystemExit('encoder failed')
    print(out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
