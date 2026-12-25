"""Writes plates.json, the shot list of plates.py: the photographs and cut-outs of the poster series "product".

    python3 plates_shots.py [folder of the display pages, as the render machine sees it]      (default: ui)
    python3 plates_shots.py --display jobs.json      jobs for studio/ui/render.mjs, then: node render.mjs jobs.json <folder of the display pages>

Display pages: n/lock-1.png ... n/lock-9.png, the clock at nine times of one day without a date, so that one picture serves both
languages; zh/rec.png and en/rec.png, the recording page at 00:20 as the firmware leaves it, with Mark selected (CapturePage, focus = 0).
"""
import json
import os
import sys

if len(sys.argv) > 2 and sys.argv[1] == '--display':
    times = ('06:40', '07:55', '09:12', '10:24', '12:05', '15:30', '17:48', '20:16', '21:47')
    json.dump([dict(out=f'n/lock-{i + 1}.png', page='lock', time=t, date='', icons=[['message-square', int(i in (1, 4, 8))], ['battery-medium', 0]]) for i, t in enumerate(times)]
              + [dict(out=f'{g}/rec.png', page='capture', lang=g, time='00:20', level=.64, parts=1, marks=0, speech=16, focus=0) for g in ('zh', 'en')],
              open(sys.argv[2], 'w'), ensure_ascii=False)
    sys.exit()
UI = sys.argv[1] if len(sys.argv) > 1 else 'ui'
NEUTRAL = {"view": "Khronos PBR Neutral"}                      # colours as in the design data, no film curve
S = {}


def cam(at, field, **k):
    return dict({"look": [at[0], at[1], 0], "el": 90, "lens": 135, "field": field, "fnum": 40}, **k)


def table(paper="#cbc3b6", world=.42, exposure=-.36, k=1.0):    # straight from above: a window at the upper left, a little sky from the right
    return dict(NEUTRAL, set="flat", paper=paper, key=[0, 0, 90], key_power=0, fill_power=0, world=world, world_color="#eceae6", exposure=exposure, spp=256,
                lights=[{"at": [-62, 48, 72], "to": [0, 0, 0], "size": [46, 40], "power": 150000 * k, "color": "#fffbf5"},
                        {"at": [34, -40, 70], "to": [0, 0, 0], "size": [90, 90], "power": 7000 * k, "color": "#eef2f8"}])


# size: the card and a cassette of 1988 at one scale; "stack" for upright plates, "row" for the square
for g in ('zh', 'en'):
    for n, ratio, card, tape, at, field in (('stack', '1x1', (0, 27), (0, -41.5), (0, 8), 180), ('row', '3x2', (-20, 0), (82, 3.1), (5, 0), 172)):
        S[f"size-{n}-{g}"] = dict(table(), ratio=ratio, size=2800, props=[{"kind": "cassette", "at": list(tape)}],
                                  cards=[{"scheme": "warm", "pose": "lie", "at": list(card), "screen": f"{UI}/{g}/rec.png", "leds": .12}], cam=cam(at, field))
# nine finishes
S["nine"] = dict(table(paper="#d2cabd"), ratio="1x1", size=3200, cam=cam((0, 0), 462),
                 cards=[{"scheme": s, "pose": "lie", "at": [(i % 3 - 1) * 102, (1 - i // 3) * 78], "screen": f"{UI}/n/lock-{i + 1}.png", "leds": .12}
                        for i, s in enumerate(("warm", "sagepebble", "mist", "panel", "sand", "gauge", "sage", "indigo", "anet"))])
# the main board
S["board"] = {"set": "flat", "ratio": "1x1", "size": 3200, "paper": "#e2d9c9", "world": .25, "key": [-62, 48, 72], "key_size": 46, "key_size_y": 40, "key_power": 150000, "fill_power": 0,
                    "rake": [-80, -6, 12], "rake_power": 7000, "spp": 256, "lights": [{"at": [30, 60, 95], "to": [0, 0, 0], "size": [60, 30], "power": 30000, "color": "#fff6ea"}],
                    "pcb": {"mask_rough": .22, "gold_rough": .40, "silk_rough": .72, "coat": .5, "coat_rough": .10},
                    "cards": [{"scheme": "warm", "pose": "lie", "only_board": True, "hide": ["board:part-LCD1*"], "drop": True}], "cam": cam((0, 0), 158)}
# the rear at night
def back(ratio, field, look, **k):
    return dict({"set": "dark", "ratio": ratio, "size": 2400, "paper": "#23252b", "rim": [30, 35, 35], "rim_power": 3600, "front": [-34, -50, 26], "front_power": 0, "spp": 320,
                 "lights": [{"at": [-6, 48, 16], "to": [0, 0, 6], "size": [46, 4], "power": 1100, "color": "#c9d6ee"}, {"at": [0, 2, 34], "to": [0, 0, 6], "size": [30, 3], "power": 900, "color": "#dfe7f5"},
                            {"at": [-40, -44, 30], "to": [0, 0, 3], "size": [36, 30], "power": 9200, "color": "#adbbd6"}],
                 "cards": [{"scheme": "warm", "pose": "back", "yaw": -22, "glow": 5}], "cam": {"look": look, "az": 0, "el": 13, "lens": 100, "field": field, "fnum": 16}, "halo": 1.0}, **k)


S["rear-wide"] = back("3x2", 158, [1, 0, 25])
S["rear-tall"] = back("9x16", 212, [1, 0, 3])
# the rear by daylight: wordmark, conformity marks, the cross with its light on (press kit)
S["back-day"] = dict(NEUTRAL, set="paper", ratio="3x2", size=2400, paper="#e2dfdb", key=[-52, -50, 58], key_size=56, key_size_y=44, key_power=0, bounce_power=0, top_power=0, exposure=-.04, spp=320,
                     lights=[{"at": [-52, -50, 58], "to": [0, 0, 2], "size": [56, 44], "power": 62000, "color": "#fffdfa"}, {"at": [46, -40, 20], "to": [0, 0, 2], "size": [56, 40], "power": 6000, "color": "#f4f6fb"},
                             {"at": [6, 26, 64], "to": [0, 0, 0], "size": [70, 30], "power": 9000, "color": "#fbfbfd"}],
                     cards=[{"scheme": "warm", "pose": "back", "yaw": -22, "glow": 2.0}], cam={"look": [1, 0, 26], "az": 0, "el": 11, "lens": 100, "field": 150, "fnum": 16})


# exploded view: offsets along Z in mm
def layers(**o):
    z = dict(glass=107, bezel=95, front=70, keys=38, rubber=19, foam=5, plug=-14, battery=-25, coil=-36, rear=-52, screw=-74)
    z.update(o)
    names = {'screw': ['screw-1', 'screw-2', 'screw-3', 'screw-4'], 'rear': ['rear', 'filament'], 'battery': ['battery', 'speaker'], 'coil': ['coil'], 'plug': ['plug-battery', 'plug-speaker', 'plug-nfc'],
             'foam': ['lcd-foam'], 'rubber': ['rubber-dpad', 'rubber-ab', 'rubber-ss'], 'keys': ['dpad', 'cap-a', 'cap-b'], 'front': ['front', 'pipes-row', 'pipe-status', 'insert-1', 'insert-2', 'insert-3', 'insert-4'],
             'bezel': ['bezel'], 'glass': ['lens']}
    d = {n: [0, 0, z[k]] for k, v in names.items() for n in v}
    d.update({'speaker-foam': [0, 0, z['battery'] + 5], 'coil-ferrite': [0, 0, z['coil'] + 1.5], 'slider': [-9, 0, z['keys']], **{n: [0, 0, 0] for n in ('board', 'usb', 'usb-tongue', 'jack')}})
    d['screw-1'] = [0, 0, z['screw'] - 38]                          # the screw of the far corner hung behind the rear shell: all four are seen
    return d


def inside(ratio, look, field, **k):
    return dict(NEUTRAL, set="paper", ratio=ratio, size=2800, paper="#d2cabd", key_power=0, bounce_power=0, top_power=0, wall=110, exposure=-.34, spp=256,
                lights=[{"at": [-55, -20, 75], "to": [0, 0, 14], "size": [60, 46], "power": 105000, "color": "#fffaf2"}, {"at": [44, -36, 20], "to": [0, 0, 14], "size": [56, 40], "power": 9000, "color": "#eef2fa"},
                        {"at": [6, 26, 64], "to": [0, 0, 14], "size": [70, 30], "power": 15000, "color": "#fbfaf7"}, {"at": [0, 40, 60], "to": [0, 110, 40], "size": [120, 40], "power": 26000, "color": "#fbfaf7"}],
                cards=[{"scheme": "warm", "pose": "lie", "yaw": 0, "at": [0, 0, 150], "explode": 1.0, "layers": layers()}],
                points={"case": [4.5, 40, 73.9], "board": [85.6, 9, 0], "gold": [8.2, 17.5, .2]},
                cam={"look": look, "az": -30, "el": 33, "roll": 34, "lens": 95, "field": field, "fnum": 40}, **k)


S["apart"] = inside("1x1", [0, 0, 164], 224)
S["apart-tall"] = inside("3x4", [0, 0, 173], 274)
# the A key and the cross key, close: the light of the first set (shots.py), the colours of the design data
def close(ratio, cards_yaw, flag, camera, **k):
    return dict(NEUTRAL, set="paper", ratio=ratio, size=2400, paper="#453d38", key_power=0, bounce_power=1500, top_power=4000, rim=[45, 45, 20], rim_power=9000,
                lights=[{"at": [-40, 30, 45], "to": [0, 0, 6], "size": [50, 40], "power": 50000, "color": "#fffaf3"}], exposure=.08, spp=320, flags=[flag], cards=[{"scheme": "warm", "pose": "lie", "yaw": cards_yaw}], cam=dict({"az": 0, "lens": 100, "fnum": 11}, **camera), **k)


KEY, CROSS = [-10, 70, 30, 70, 40], [10, 70, 30, 70, 40]
S["key-wide"] = close("3x2", -18, KEY, {"look": {"at": [74.5, 17.5, 5.0]}, "focus": {"at": [77.27, 16.84, 5.6]}, "el": 34, "field": 40})
S["key-tall"] = close("9x16", -18, KEY, {"look": {"at": [72.0, 17.0, 5.0]}, "focus": {"at": [77.27, 16.84, 5.6]}, "el": 34, "field": 52, "shift": [0, -0.16]})
S["cross-wide"] = close("3x2", 14, CROSS, {"look": {"at": [17.5, 19, 5.0]}, "focus": {"at": [15.375, 17.5, 5.4]}, "el": 32, "field": 50})
S["cross-tall"] = close("9x16", 14, CROSS, {"look": {"at": [16.5, 18, 5.0]}, "focus": {"at": [15.375, 17.5, 5.4]}, "el": 32, "field": 62, "shift": [0, -0.16]})
# the two views of the specification, orthographic cut-outs at 16 px per mm (alpha: only the card and its shadow)
for n, pose, sh in (('spec-front', 'lie', True), ('spec-edge', 'edge', False)):
    S[n] = dict(NEUTRAL, set="flat", paper="#cfc7b8", key=[0, 0, 90], key_power=0, fill_power=0, world=.5, world_color="#eceae6", exposure=-.32, spp=256, alpha=True, shadow=sh, ratio="4x3", size=1560,
                lights=[{"at": [-44, 40, 92], "to": [0, 0, 0], "size": [56, 48], "power": 150000, "color": "#fffbf5"}, {"at": [34, -40, 70], "to": [0, 0, 0], "size": [90, 90], "power": 8000, "color": "#eef2f8"}],
                cards=[{"scheme": "warm", "pose": pose, "screen": f"{UI}/n/lock-4.png", "leds": .12}], cam={"look": [0, 0, 0], "el": 90, "ortho": 130})
json.dump(S, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plates.json'), 'w'), indent=1)
print(len(S), *S)
