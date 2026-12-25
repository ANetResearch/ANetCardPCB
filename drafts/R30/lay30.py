"""R30: board data of R29 with the two interrupt lines of the review of 2026-12-25 (mm, origin lower-left).

  IO3_NFC_IRQ_N   U13.25 (PN532 P70_IRQ) to U1.8 (GPIO3); R92, the 10 k pull-up that GPIO3 already had, keeps the idle level high
  IO20_IMU_INT    U15.9 (QMI8658A INT2) to U1.26 (GPIO20)
Both pins belong to the RTC domain of the ESP32-S3 and can end deep sleep. No part is added. Three small parts give way: C99 is
turned round and moves by 0.83 mm, R116 is turned round in place, C10 moves by 0.10 mm.
Import this module before wire.py or polish.py: it replaces the board data of lay27 for them.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); sys.path.insert(0, os.path.join(D, 'R27'))
import lay27 as L  # noqa: E402
R29 = {'IO47_WHEEL_A': 'IO48_WHEEL_A', 'IO48_WHEEL_B': 'IO47_WHEEL_B', 'RESET': 'RESET_N', 'LCD_RST': 'LCD_RST_N', 'RES&OFF': 'NFC_RSTPD_N', '$5N101': 'COB_A', '$5N100': 'COB_K'}    # net names corrected in R29
IRQ, INT = 'IO3_NFC_IRQ_N', 'IO20_IMU_INT'
INT_PIN = os.environ.get('INT_PIN', '9')
MOVE = {'C99': (34.08, 12.1, 180, 'PN532 接口电源去耦：掉头并右移 0.83 mm，3.3 V 端正对 U13 23 脚，让出 25 脚（IRQ）的出线'),
        'R116': (76.45, 35.1, 270, '滚轮 B 相上拉：原位掉头，信号端朝上，让出 U1 26 脚（IMU 中断）的出线'),
        'C10': (71.66, 27.44, None, '射频电源去耦：左移 0.10 mm，让出 NFC 中断线')}
NETS = {('U13', '25'): IRQ, ('U1', '8'): IRQ, ('R92', '2'): IRQ, ('U15', INT_PIN): INT, ('U1', '26'): INT}
NAME = {**R29, 'IO3_JTAG_SEL': IRQ}
pure = L.load
for q in (L.cf.WIDTH, L.cf.QUIET):
    q.update({NAME[n]: v for n, v in list(q.items()) if n in NAME})


def load():
    b, place, pads, holes, geo = pure(); new = lambda d, n, net: NETS.get((d, n)) or NAME.get(net, net)
    b.pad_nets = {k: new(*k, v) for k, v in b.pad_nets.items()}; b.pad_nets.update(NETS)
    pads = [(d, n, new(d, n, net), l, p) for d, n, net, l, p in pads if d not in MOVE]
    for d, (x, y, r, _) in MOVE.items():
        r = place[d][2] if r is None else r; place[d] = (x, y, r, 1); geo[d] = g = b.comps[d].geometry(x, y, r, 1); pads += [(d, n, b.pad_nets[d, n], L.r26.LAYERS[k], p) for n, k, p in g['pads'] if k in L.r26.LAYERS]
    return b, place, pads, holes, geo


L.load = load
