"""The product films of the launch as timelines for cgfilm.py: keys, inside, colors.

Times come from the music (studio/audio/score.py): keys20 104 beats a minute, inside30 84, colors12 80. b(n) is the time of
beat n. Points of the card are millimetres of the board frame (x to the right, y up, z out of the display; the case runs
from -1.8 to 87.4 in x, -1.8 to 55.8 in y and -7.1 to 3.9 in z). One unit of the scene is 10 mm.
"""


def beats(bpm):
    return lambda n: round(n * 60.0 / bpm, 4)


def taps(seq, held=.11, depth=1.0):
    """[(key, time)] to press entries."""
    return [[k, t, held, depth] for k, t in seq]


# ---- 5 A Real Button ----------------------------------------------------------------------------------------------------
b = beats(104)
KEY_LIGHTS = [
    dict(name='key', at=(30, 150, 190), aim=(43, 27, 0), size=26, power=4300, color='#fff3e2'),
    dict(name='fill', at=(40, -230, 70), aim=(43, 20, 0), size=24, power=230, color='#f2efe9'),
    dict(name='rim', at=(230, 90, 45), aim=(43, 27, 0), size=3, size_y=28, power=900, color='#e8eeff'),
    dict(name='sweep', at=[[0, (-160, 70, 95)], [21.5, (260, 70, 95), 'linear']], aim=(43, 27, 0), size=2.4, size_y=32, power=700, color='#fff6ea'),
]
DPAD, AB, SS = (15.375, 17.513, 4.6), (71.3, 13.6, 4.8), (47.75, 6.0, 4.0)
LIFT = {'16x9': (0, .06), '9x16': (0, 0)}       # the wide picture of the first two shots sits lower, so the caption at the top stays on dark ground
KEYS = dict(
    seconds=21.5, fps=24, bpm=104, set='dark', floor=-0.55,
    cards=[dict(scheme='warm', board=True)],
    world=dict(color='#c9d2de', strength=.015, back='#0b0a09'),
    lights=KEY_LIGHTS,
    shots=[
        # the cross key, close: four directions
        dict(at=0, card=dict(loc=(0, 0, 0)), camera=[
            [0, dict(aim=DPAD, focus=DPAD, az=-20, el=31, lens=100, fstop=.34, dist={'16x9': 16.8, '9x16': 21.5}, shift=LIFT)],
            [b(8), dict(az=-9, el=27, dist={'16x9': 14.6, '9x16': 18.8})]]),
        # B and A
        dict(at=b(8), camera=[
            [b(8), dict(aim=AB, focus=AB, az=16, el=24, lens=100, fstop=.32, dist={'16x9': 21.5, '9x16': 26.0}, shift=LIFT)],
            [b(16), dict(az=4, el=21, dist={'16x9': 19.0, '9x16': 23.5})]]),
        # SELECT and START, a slow push
        dict(at=b(16), camera=[
            [b(16), dict(aim=SS, focus=SS, az=-8, el=20, lens=100, fstop=.30, dist={'16x9': 18.0, '9x16': 21.5})],
            [b(20), dict(az=-3, el=19, dist={'16x9': 16.6, '9x16': 20.0})]]),
        # the side roller, close: the wheel is pushed in twice (the design data has a smooth wheel, so it is not turned)
        dict(at=b(20), camera=[
            [b(20), dict(aim=(86.0, 27.0, -2.4), focus=(88.9, 28.4, -4.6), az=44, el=17, lens=100, fstop=.40, dist={'16x9': 12.5, '9x16': 16.5})],
            [b(24), dict(az=50, el=18, dist={'16x9': 11.8, '9x16': 15.6})]],
             lights={'rim': dict(at=(240, 40, 25), aim=(86, 28, -3), power=1100), 'sweep': dict(power=0)}),
        # the power slider on the left side, then round the corner to the front for the last A
        dict(at=b(24), camera=[
            [b(24), dict(aim=(-1.6, 29.7, -2.0), focus=(-2.2, 29.7, -2.0), az=-76, el=9, lens=100, fstop=.30, dist={'16x9': 17.0, '9x16': 20.0})],
            [b(25.6), dict(az=-74, el=10)],
            [b(29.6), dict(aim=(44.0, 25.0, 2.0), focus=(62.0, 18.0, 4.5), az=-14, el=33, fstop=.9, dist={'16x9': 33.0, '9x16': 48.0})],
            [b(33), dict(az=-11, el=34, dist={'16x9': 31.5, '9x16': 46.0})]]),
    ],
    press=taps([('UP', b(1)), ('RIGHT', b(2)), ('DOWN', b(3)), ('LEFT', b(3.5)),
                ('UP', b(4)), ('RIGHT', b(5)), ('DOWN', b(6)), ('LEFT', b(7)), ('LEFT', b(7.5)),
                ('B', b(8)), ('A', b(9.5)), ('B', b(10.5)), ('A', b(11)),
                ('B', b(12)), ('A', b(13)), ('B', b(13.5)), ('A', b(14.5)), ('B', b(15)),
                ('SELECT', b(16)), ('START', b(17)), ('SELECT', b(18)), ('START', b(18.5)),
                ('B', b(28)), ('B', b(29))]) + [['A', b(30.5), .34, 1.0]],
    roller=[[b(21.5), 'push'], [b(22.5), 'push']],
    slider=[[0, 0], [b(24.5) - .06, 0], [b(24.5), 1, 'out']],
    leds=dict(row=[[0, 0], [b(30.5), 0], [b(30.5) + .42, 5, 'linear']], status=0, power=3.0),
    screen=dict(image='boot.png', bright=[[0, 0], [b(30.5) + .10, 0], [b(30.5) + .30, 1.6, 'out']]),
)


# ---- 6 All the Way In ----------------------------------------------------------------------------------------------------
d = beats(84)
B0, B1 = d(16), d(24)           # the board shot (chords 4 to 6)
FAR = 14                        # while the camera rests on the board, the parts in front of it are out of the picture
# the exploded view in layers, millimetres along the normal of the board (as the poster "inside", a little closer together):
# cover glass, bezel, front with light pipes and inserts, keys, rubber, display module and its foam, board, plugs, battery
# and speaker, NFC coil, rear with the filament, screws. 16:9 keeps the inner gaps and draws the outer layers in, so that
# the whole stack stays in the wide picture.
LAYER = {'lens': (96, 86), 'bezel': (86, 78), 'front': (64, 62), 'keys': (40, 37), 'rubber': (22, 21), 'foam': (17, 16), 'lcd': (9, 9),
         'plugs': (-14, -12), 'battery': (-30, -26), 'coil': (-40, -35), 'rear': (-60, -50), 'screws': (-98, -80)}     # (9:16, 16:9)


def lay(name, x=0, y=0):
    z9, z16 = LAYER[name]
    return {'9x16': [x, y, z9], '16x9': [x, y, z16]}


def group(parts, to, open_, close, objects=()):
    """One layer: opens, moves out of the picture while the camera rests on the board (B0 to B1, during the cuts), closes."""
    t = [[0, 0], [open_[0], 0], [open_[1], 1, 'inout'], [B0 - .001, 1], [B0, FAR, 'step'], [B1 - .001, FAR], [B1, 1, 'step']]
    t += [[close[0], 1], [close[1], 0, 'inout']]
    return dict(parts=list(parts), objects=list(objects), to=to, track=t)


FRONT = ['front', 'pipes-row', 'pipe-status', 'insert-1', 'insert-2', 'insert-3', 'insert-4']
SCREWS = [dict(parts=[f'screw-{i}'], to=lay('screws'),
               track=[[0, 0], [d(4) + .12 * i, 0], [d(7) + .12 * i, 1, 'inout'], [d(28 + i) - .95, 1], [d(28 + i), 0, 'inout']]) for i in (1, 2, 3, 4)]
CENTRE = (42.8, 27.0, -1.6)
INSIDE = dict(
    seconds=30, fps=24, bpm=84, set='void',
    cards=[dict(scheme='warm', board=True)],
    pcb=dict(mask_rough=.32, gold_rough=.30, silk_rough=.70, coat=.25, coat_rough=.14),
    world=dict(color='#c9d2de', strength=.05, back='#0d0c0b'),
    lights=[
        dict(name='key', at=(-170, -40, 280), aim=(43, 27, 0), size=44, power=7000, color='#fff2e0'),
        dict(name='glint', at=(43, 330, 190), aim=(43, 27, 0), size=70, size_y=24, power=3800, color='#fff7ee'),
        dict(name='top', at=(43, 40, 440), aim=(43, 27, 0), size=60, power=2600, color='#fbf6ee'),
        dict(name='rim', at=(300, 170, 10), aim=(43, 27, 0), size=4, size_y=40, power=2200, color='#e7edff'),
        dict(name='fill', at=(150, -260, 90), aim=(43, 27, 0), size=30, power=700, color='#f4f1ec'),
        dict(name='sweep', at=[[0, (-240, 60, 200)], [B0, (160, 60, 200), 'linear']], aim=(43, 27, 0), size=3, size_y=50, power=1500, color='#fff4e4'),
    ],
    shots=[
        # the whole card, then layer after layer opens along the axis of the assembly; the camera draws back to the stack
        dict(at=0, card=dict(tilt=0), camera={
            '16x9': [[0, dict(aim=CENTRE, focus=(43, 27, 0), az=-32, el=27, lens=85, fstop=2.4, dist=44)], [d(4), dict(az=-31, dist=45)],     # the square export holds the whole card
                     [d(12), dict(aim=(43, 27, 14.0), focus=(43, 27, 4), az=-26, el=24, dist=77)], [B0, dict(az=-23, el=24, dist=73)]],
            '9x16': [[0, dict(aim=CENTRE, focus=(43, 27, 0), az=-30, el=26, lens=85, fstop=2.4, dist=46)], [d(4), dict(az=-29, dist=48)],
                     [d(12), dict(aim=(43, 27, -3.0), focus=(43, 27, 4), az=-24, el=24, dist=70)], [B0, dict(az=-21, el=24, dist=67)]]}),
        # the board, close: the light runs over the gold, from the pads of the cross key to those of A and B
        dict(at=B0, camera={
            '16x9': [[B0, dict(aim=(17, 15, 0), focus=(17, 15, 0), az=-15, el=38, lens=100, fstop=.5, dist=15.0)],
                     [B1, dict(aim=(68, 14, 0), focus=(68, 14, 0), az=-8, el=36, dist=14.4)]],
            '9x16': [[B0, dict(aim=(19, 16, 0), focus=(19, 16, 0), az=-15, el=38, lens=100, fstop=.5, dist=19.0)],
                     [B1, dict(aim=(66, 14, 0), focus=(66, 14, 0), az=-8, el=36, dist=18.2)]]},
             lights={'sweep': {'at': [[B0, (-150, 240, 170)], [B1, (240, 240, 170), 'inout']], 'aim': [[B0, (20, 15, 0)], [B1, (70, 14, 0), 'inout']], 'power': 2200},
                     'fill': {'at': (90, 228, 150), 'aim': (35, 12, 0), 'power': 900}, 'glint': {'power': 900}, 'top': {'power': 4800}}),
        # from below: everything comes back, then four screws, one after the other
        dict(at=B1, camera={
            '16x9': [[B1, dict(aim=(43, 27, -6.0), focus=(43, 27, -7), az=14, el=-27, roll=180, lens=85, fstop=2.4, dist=64)], [d(29), dict(aim=CENTRE, az=17, el=-26, dist=40)],
                     [d(33), dict(az=19, dist=37.5)]],
            '9x16': [[B1, dict(aim=(43, 27, -6.0), focus=(43, 27, -7), az=14, el=-27, roll=180, lens=85, fstop=2.4, dist=60)], [d(29), dict(aim=CENTRE, az=17, el=-26, dist=44)],
                     [d(33), dict(az=19, dist=41)]]},     # seen from below: the camera turned over, so that the print on the rear reads upright
             lights={'key': {'at': (-170, -40, -280), 'power': 9000}, 'top': {'at': (43, 40, -440), 'power': 3600}, 'fill': {'at': (150, -260, -90), 'power': 1400},
                     'rim': {'at': (300, 170, -10)}, 'glint': {'at': (43, 330, -190)}, 'sweep': {'power': 0}}),
        # the front again; the display wakes with the last A
        dict(at=d(33), camera={
            '16x9': [[d(33), dict(aim=CENTRE, focus=(43, 27, 3), az=-24, el=26, lens=100, fstop=1.4, dist=36)], [30, dict(az=-20, el=27, dist=33)]],
            '9x16': [[d(33), dict(aim=CENTRE, focus=(43, 27, 3), az=-22, el=26, lens=100, fstop=1.4, dist=52)], [30, dict(az=-18, el=27, dist=48)]]},
             lights={'sweep': {'power': 0}, 'glint': {'power': 2400}}),
    ],
    explode=[group(['lens'], lay('lens'), (d(5.4), d(9.2)), (d(25.4), d(28.4))),
             group(['bezel'], lay('bezel'), (d(5.6), d(9.4)), (d(25.4), d(28.4))),
             group(FRONT, lay('front'), (d(6.0), d(9.8)), (d(25.1), d(28.0))),
             group(['slider'], lay('keys', -15), (d(6.4), d(10.2)), (d(24.9), d(27.8))),
             group(['dpad', 'cap-a', 'cap-b'], lay('keys'), (d(6.4), d(10.2)), (d(24.7), d(27.6))),
             group(['rubber-dpad', 'rubber-ab', 'rubber-ss'], lay('rubber'), (d(6.8), d(10.6)), (d(24.3), d(27.2))),
             group(['lcd-foam'], lay('foam'), (d(7.2), d(11.0)), (d(24.2), d(27.0))),
             group([], lay('lcd'), (d(7.4), d(11.2)), (d(24.1), d(26.8)), objects=['board:part-LCD1', 'display', 'module']),
             group(['plug-battery', 'plug-speaker'], lay('plugs', 0, -6), (d(6.6), d(10.0)), (B1, d(26.4))),
             group(['plug-nfc'], lay('plugs', -6), (d(6.6), d(10.0)), (B1, d(26.4))),
             group(['battery', 'speaker'], lay('battery'), (d(6.2), d(9.8)), (B1, d(26.8))),
             group(['speaker-foam'], lay('battery', 0, 12), (d(6.2), d(9.8)), (B1, d(26.8))),
             group(['coil', 'coil-ferrite'], lay('coil'), (d(5.8), d(9.6)), (d(24.4), d(27.2))),
             group(['rear', 'filament'], lay('rear'), (d(4.8), d(8.8)), (d(26.6), d(29.0)))] + SCREWS,
    screws=dict(turns=.8),
    press=[['A', d(36.6), .30, 1.0]],
    leds=dict(row=[[0, 0], [d(36.6), 0], [d(36.6) + .42, 5, 'linear']], status=0, power=3.0),
    screen=dict(image='boot.png', bright=[[0, 0], [d(36.6) + .10, 0], [d(36.6) + .30, 1.6, 'out']]),
)

# ---- 8 Nine Colours ------------------------------------------------------------------------------------------------------
# One card turns half a turn on twelve beats of the loop and comes round as the next look; three times it stays itself and
# shows its back with the cross alight. The turns land on beats 1 2 3, 5 6 7, 9 10 11, 13 14 15 of the 16 (12 s); on the first
# beat of every chord it rests, so the frames at the seam (beat 15 to beat 1) are still and the loop closes on itself.
c = beats(80)
TURN = .32                      # one half turn, landing on the beat
LANDS = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]
STATES = [('warm', 'F'), ('anet', 'F'), ('anet', 'B'), ('gauge', 'F'), ('indigo', 'F'), ('indigo', 'B'), ('panel', 'F'),
          ('sage', 'F'), ('sage', 'B'), ('sand', 'F'), ('mist', 'F'), ('lemon', 'F')]          # after landing 0 .. 11; landing 12 is warm again
ORDER = list(dict.fromkeys(n for n, _ in STATES))
GLOW = {'sage': 2.2}           # the light ones need more light for the cross to read as light
yaw, show = [[0, 0]], [[0, 0]]
for i, n in enumerate(LANDS):
    yaw += [[c(n) - TURN, 180 * i], [c(n), 180 * (i + 1), 'inout']]
    nxt = STATES[(i + 1) % len(STATES)][0]
    if nxt != STATES[i][0]:                                    # a new card takes the place when the turning one is edge on
        show += [[c(n) - TURN / 2 - .001, show[-1][1]], [c(n) - TURN / 2, ORDER.index(nxt), 'step']]
# the turn of each card about the vertical, so that it shows the face of its state: (180 x face - 180 x landing) mod 360
OFFSET = {}
for i, (n, face) in enumerate(STATES):
    o = (180 * (face == 'B') - 180 * i) % 360
    assert OFFSET.setdefault(n, o) == o, n
COLORS = dict(
    seconds=12, fps=24, bpm=80, set='end', blur=True,
    cards=[dict(scheme=n, board=True if i == 0 else 'roller', yaw=OFFSET[n], glow=GLOW.get(n, 1.0)) for i, n in enumerate(ORDER)],
    world=dict(color='#fff4e4', strength=.40, back='#ece4d4'),
    lights=[dict(name='top', world=True, at=(0, 4, 62), aim=(0, 4, 0), size=70, power=25000, color='#fff6ea', spread=170),
            dict(name='key', world=True, at=(-42, -52, 46), aim=(0, 0, 2.9), size=22, power=22000, color='#fff0dc', spread=150),
            dict(name='rim', world=True, at=(34, 26, 20), aim=(0, 0, 3.2), size=3, size_y=26, power=5200, color='#fff4e6', spread=150)],
    shots=[dict(at=0, card=[[t, dict(loc=(0, 0, 2.88), tilt=90, yaw=v)] + e for t, v, *e in yaw],
                camera={'16x9': dict(target=(0, 0, 2.88), az=0, el=8, lens=110, dist=62, shift=(0, -.092), fstop=11),
                        '9x16': dict(target=(0, 0, 2.88), az=0, el=8, lens=110, dist=66, shift=(0, -.18), fstop=11)})],
    show=show,
    glow=6.0,
    screen=dict(image='boot.png', bright=1.6),
)

FILMS = {'keys': KEYS, 'inside': INSIDE, 'colors': COLORS}
