"""Writes studio/blender/product_stills.json, the first shot list of the poster series "product" (renders by product_stills.py).

The pages now use the second set, plates_shots.py and plates.py; of this list,
card-warm and board are used by the series "world", inside and board by the press kit (media/press.py).
"""
import json
dark = {"set": "paper", "paper": "#3b3532", "key": [-40, 30, 45], "key_size": 50, "key_size_y": 40, "key_power": 50000, "bounce_power": 1500,
        "top_power": 4000, "rim": [45, 45, 20], "rim_power": 9000}
flat = {"set": "flat", "paper": "#cfc7b8", "key": [-60, 50, 90], "key_power": 70000, "fill_power": 10000, "alpha": True,
        "flags": [[0, 0, 100, 70, 70]], "spp": 192}
S = {}
# 1 the A key
S["key-3x2"] = dict(dark, ratio="3x2", flags=[[-10, 70, 30, 70, 40]], cards=[{"scheme": "warm", "pose": "lie", "yaw": -18}],
                    cam={"look": {"at": [74.5, 17.5, 5.0]}, "focus": {"at": [77.27, 16.84, 5.6]}, "az": 0, "el": 34, "lens": 100, "field": 40, "fnum": 11})
S["key-9x16"] = dict(dark, ratio="9x16", flags=[[-10, 70, 30, 70, 40]], cards=[{"scheme": "warm", "pose": "lie", "yaw": -18}],
                     cam={"look": {"at": [74.0, 17.0, 5.0]}, "focus": {"at": [77.27, 16.84, 5.6]}, "az": 0, "el": 34, "lens": 100, "field": 52, "fnum": 11, "shift": [0, -0.16]})
# 2 the cross key
S["cross-3x2"] = dict(dark, ratio="3x2", flags=[[10, 70, 30, 70, 40]], cards=[{"scheme": "warm", "pose": "lie", "yaw": 14}],
                      cam={"look": {"at": [17.5, 19, 5.0]}, "focus": {"at": [15.375, 17.5, 5.4]}, "az": 0, "el": 32, "lens": 100, "field": 50, "fnum": 11})
S["cross-9x16"] = dict(dark, ratio="9x16", flags=[[10, 70, 30, 70, 40]], cards=[{"scheme": "warm", "pose": "lie", "yaw": 14}],
                       cam={"look": {"at": [16.5, 18, 5.0]}, "focus": {"at": [15.375, 17.5, 5.4]}, "az": 0, "el": 32, "lens": 100, "field": 62, "fnum": 11, "shift": [0, -0.16]})
# 6 the rear light in the dark
# a thin strip behind and above the card draws its top edge and the 45-degree corner, so the outline reads at phone size
back = {"set": "dark", "paper": "#151417", "rim": [30, 35, 35], "rim_power": 3600, "front_power": 1200,
        "lights": [{"at": [-6, 48, 16], "to": [0, 0, 6], "size": [46, 4], "power": 800, "color": "#ece9e4"},
                   {"at": [0, 2, 34], "to": [0, 0, 6], "size": [30, 3], "power": 650, "color": "#f3eee6"}]}
S["back-3x2"] = dict(back, ratio="3x2", cards=[{"scheme": "warm", "pose": "back", "yaw": -24, "glow": 6}],
                     cam={"look": [0, 0, 27], "az": 0, "el": 8, "lens": 85, "field": 165, "fnum": 16})
S["back-9x16"] = dict(back, ratio="9x16", cards=[{"scheme": "warm", "pose": "back", "yaw": -24, "glow": 6}],
                      cam={"look": [0, 0, 27], "az": 0, "el": 8, "lens": 85, "field": 190, "fnum": 16, "shift": [0, -0.15]})
# 3 inside: the layers of the card, from the screws up to the cover glass
# the screws hang far enough below the rear shell that all four are seen (the one at the far corner hid behind it)
L = {"screw-1": [0, 0, -190], "screw-2": [0, 0, -190], "screw-3": [0, 0, -190], "screw-4": [0, 0, -190],
     "rear": [0, 0, -112], "filament": [0, 0, -112],
     "battery": [0, 0, -62], "speaker": [0, 0, -62], "speaker-foam": [0, 16, -62], "coil": [0, 0, -74], "coil-ferrite": [0, 0, -72],
     "plug-battery": [0, -6, -34], "plug-speaker": [0, -6, -34], "plug-nfc": [-6, 0, -34],
     "board": [0, 0, 0], "usb": [0, 0, 0], "usb-tongue": [0, 0, 0], "jack": [0, 0, 0], "lcd-foam": [0, 0, 7],
     "rubber-dpad": [0, 0, 36], "rubber-ab": [0, 0, 36], "rubber-ss": [0, 0, 36],
     "dpad": [0, 0, 68], "cap-a": [0, 0, 68], "cap-b": [0, 0, 68], "slider": [-16, 0, 68],
     "front": [0, 0, 104], "pipes-row": [0, 0, 104], "pipe-status": [0, 0, 104], "insert-1": [0, 0, 104], "insert-2": [0, 0, 104], "insert-3": [0, 0, 104], "insert-4": [0, 0, 104],
     "bezel": [0, 0, 138], "lens": [0, 0, 152]}
L = {k: [v[0], v[1], round(v[2] * 0.75)] for k, v in L.items()}
S["inside"] = {"ratio": "9x16", "size": 2160, "set": "paper", "paper": "#cfc7b8", "key": [-50, -10, 60], "key_size": 70, "key_size_y": 50, "key_power": 60000,
               "bounce_power": 6000, "top_power": 10000, "alpha": True, "shadow": False,
               "cards": [{"scheme": "warm", "pose": "lie", "yaw": 18, "at": [0, 0, 170], "explode": 1.0, "layers": L}],
               "cam": {"look": [0, 0, 155], "az": -10, "el": 24, "lens": 85, "field": 318, "fnum": 32},
               # leader points: case = its top face near the lower right corner (the right wall faces away), board = the front edge
               "points": {"pad-dpad": [15.375, 21.5, 1.62], "pad-a": [77.27, 16.84, 1.62], "board-edge": [72.0, 0.0, 0.8], "board-left": [0.0, 25.0, 0.8],
                          "case-top": [84.6, 5.2, 81.9], "front-left": [-1.8, 30.0, 76.0], "screw": [81.6, 4.0, -150.5], "screw-l": [4.0, 4.0, -150.5],
                          "rear-right": [87.0, 30.0, -88.0], "lens-right": [66.0, 32.25, 119.0]}}
# 4 the main board, front
# Seen straight down, a flat surface mirrors what is straight above it. The sources stand outside that cone, so the glossy
# black mask stays black; the satin gold of immersion-gold pads (rougher than the mask) still catches them, and a low
# strip from the left draws the edges of parts and pads. The board rests on the paper: a short, tight shadow.
S["board"] = dict(flat, ratio="3x2", size=2400, paper="#ece6da", world=0.05, key=[-40, 30, 85], key_size=56, key_size_y=44, key_power=62000,
                  fill_power=0, rake=[-80, -6, 12], rake_power=7000, flags=[], spp=256,
                  lights=[{"at": [55, -45, 55], "size": [80, 60], "power": 16000, "color": "#fff6ea"}],
                  pcb={"mask_rough": 0.22, "gold_rough": 0.46, "silk_rough": 0.72, "coat": 0.5, "coat_rough": 0.08},
                  cards=[{"scheme": "warm", "pose": "lie", "only_board": True, "hide": ["board:part-LCD1*"], "drop": True}],
                  cam={"look": [0, 0, 0], "el": 90, "ortho": 110})
# 5, 7, 8 cards, cassette, bank card and the upper edge, all at 16 px per mm, light from the upper left
# "sagepebble" (style pebble in the sage preset) needs --art-extra (tools/art_extra.py); "lemon" stays in the list but is not used
for sc in ("warm", "mist", "indigo", "lemon", "sage", "sand", "anet", "gauge", "panel", "sagepebble"):
    S["card-" + sc] = dict(flat, ratio="4x3", size=1560, cards=[{"scheme": sc, "pose": "lie"}], cam={"look": [0, 0, 0], "el": 90, "ortho": 130})
S["cassette"] = dict(flat, ratio="4x3", size=1560, props=[{"kind": "cassette", "at": [0, 0]}], cam={"look": [0, 0, 0], "el": 90, "ortho": 130})
S["bankcard"] = dict(flat, ratio="4x3", size=1560, props=[{"kind": "bankcard", "at": [0, 0]}], cam={"look": [0, 0, 0], "el": 90, "ortho": 130})
S["edge"] = dict(flat, ratio="4x3", size=1560, shadow=False, cards=[{"scheme": "warm", "pose": "edge"}], cam={"look": [0, 0, 0], "el": 90, "ortho": 130})
import os
json.dump(S, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../studio/blender/product_stills.json'), 'w'), indent=1)
print(len(S), ','.join(S))
