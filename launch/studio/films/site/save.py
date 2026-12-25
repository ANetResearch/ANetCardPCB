"""The web files of the Chinese film of the landing page (launch/site): “存档”, 60 seconds, from the masters of the campaign, without the notice
under the closing line. On the page that notice stands in the foot, and the film says at its beginning that it was generated with AI.

    python3 save.py <masters> <out>        masters: save-60-zh-16x9.mp4 and save-60-zh-9x16.mp4 of the release launch-2026-12

The ground of the closing stands still, so the place of the notice keeps the picture it had before the notice came. H.264 in two passes, and AV1
at about half of its size, like the other films of the page.
"""
import os
import subprocess
import sys
import tempfile

BEFORE = 1376                                                  # the last picture without the notice (24 a second)
PLACE = {'16x9': (440, 964, 1040, 92, 1280), '9x16': (150, 1484, 780, 156, 720)}       # x, y, width, height in the master; width of the web file
COLOUR = '-color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709'.split()
SOUND = '-ar 48000 -ac 2 -map_metadata 0 -metadata:s:a:0 language=chi -movflags +faststart+use_metadata_tags'.split()


def run(*a):
    subprocess.run(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True, env=dict(os.environ, SVT_LOG='1'))


def main():
    src, out = sys.argv[1:3]
    for ratio in sys.argv[3:] or PLACE:
        x, y, w, h, wide = PLACE[ratio]
        film, to = os.path.join(src, f'save-60-zh-{ratio}.mp4'), os.path.join(out, f'save-60-zh-{ratio}')
        with tempfile.TemporaryDirectory() as d:
            ground, patch, log = (os.path.join(d, n) for n in ('ground.yuv', 'patch.yuv', 'log'))
            run('-ss', f'{(BEFORE - 0.5) / 24:.4f}', '-i', film, '-frames:v', 1, '-vf', f'crop={w}:{h}:{x}:{y}', '-pix_fmt', 'yuv420p', '-f', 'rawvideo', ground)
            soft = lambda i, n: min(1, (i + 0.5) / 12, (n - i - 0.5) / 12)                     # its edges fade over 12 px
            alpha = bytes(round(255 * soft(i, w) * soft(j, h)) for j in range(h) for i in range(w))
            with open(patch, 'wb') as f:
                f.write(open(ground, 'rb').read() + alpha)
            feed = ['-i', film, '-f', 'rawvideo', '-pix_fmt', 'yuva420p', '-video_size', f'{w}x{h}', '-framerate', 24, '-i', patch, '-filter_complex',
                    f"[0:v][1:v]overlay={x}:{y}:format=yuv420:eof_action=repeat:enable='gte(n,{BEFORE + 1})',scale={wide}:-2:flags=lanczos[v]", '-map', '[v]']
            x264 = '-c:v libx264 -profile:v high -level 3.1 -preset slow -tune film -b:v 863k -maxrate 2600k -bufsize 5200k -g 120 -aq-mode 3 -pix_fmt yuv420p -threads 4 -passlogfile'.split() + [log]
            run(*feed, *x264, '-pass', 1, '-f', 'null', '-')
            run(*feed, '-map', '0:a', *x264, '-pass', 2, *COLOUR, '-c:a', 'aac', '-b:a', '128k', *SOUND, to + '.mp4')
            run(*feed, '-map', '0:a', *'-c:v libsvtav1 -preset 8 -crf 43 -g 240 -pix_fmt yuv420p10le -svtav1-params tune=0:scd=1:lp=4'.split(), *COLOUR, '-c:a', 'aac', '-b:a', '96k', *SOUND, to + '.av1.mp4')
        print(ratio, os.path.getsize(to + '.mp4'), os.path.getsize(to + '.av1.mp4'), flush=True)


main()
