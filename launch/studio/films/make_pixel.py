"""Edit list of the pixel film 7, Press A to Continue (按 A 继续). Run after a change:  python3 make_pixel.py   (writes pixel.json)

The picture is one clip per ratio and language, drawn by pixel/road.py (native 320 x 180 and 180 x 320, enlarged six times):
    python3 ../pixel/road.py continue $LAUNCH_ROOT/pixel/cont/native $LAUNCH_ROOT/pixfilm
All dialogue is inside the pixel picture, so the type layer only carries the label and the closing lines.

The music (audio/score.py, pixel20, 120 beats a minute) fixes the times: her steps fall on eighth notes, the question
boxes open on beats 3.5 and 12 (a soft tick), the cursor of the first question goes from Deny to Allow on beat 6, the A key
falls on beats 8, 16 and 32, the four rising notes of beats 32 to 33.5 fill the lights of the pixel card (the fifth a
quarter beat after the fourth), the closing picture dissolves in on beat 34 and its A key goes down with the four-note
mark on beat 35 (17.5 s). The pixel card stands exactly where the rendered card of the closing stands (16:9 and 9:16).
No grain: it would break the pixels.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.chdir(HERE)
from parts import ai, closing, end, fx, music, shot, write  # noqa: E402

FOOT = {'zh': '产品处于开发阶段。产品画面为三维渲染，外观与规格以实物为准。像素人物与场景均为虚构，部分画面由人工智能生成。',
        'en': 'Product in development. Product shown as a 3D rendering; appearance and specifications may change. '
              'Pixel characters and places are fictional; parts of the picture were generated with AI.'}
# square, 3:4 and 4:5 are cut from the upright picture: the street, the question box and the card lie between rows 70 and 250
# of 320; the windows start on whole enlarged pixels (multiples of 6)
FOCUS = {'1x1': [.5, .5], '3x4': [.5, .46875], '4x5': [.5, .4703]}
CUT_IN = 17.0                                                                 # beat 34
KEY = 17.44                                                                   # the A key of the closing picture, with the mark at 17.5

pixel = dict(seconds=21.5, duck=0, grain=0, sound_out=.6, video=[
    shot('pixfilm/continue-{r}-{lang}.mp4', 0, 0, focus=FOCUS, full=True, **{'from': {'1x1': '9x16', '3x4': '9x16', '4x5': '9x16'}}),
    closing(CUT_IN, .45)],
    sound=[music('pixel20', 1.0),
           fx('tick', 1.75, -20), fx('tick', 6.0, -20), fx('tick', 14.0, -20),  # a question box opens
           fx('key', 3.0, -13),                                                # the cursor goes from Deny to Allow
           fx('snap', 4.0, -10), fx('snap', 8.0, -10),                         # Allow for the sweeper, Deny for the painter
           fx('snap', 16.0, -9),                                               # save
           fx('snap', KEY, -10)],
    type=[ai(3.4), end(KEY + .01, 21.5, '按 A 继续。', 'Press A to continue.', FOOT)])

write('pixel', '按 A 继续', 'Press A to Continue', {'21': pixel})
