"""R22 placement: the R21 plan with the crystal / RF corner of U1 rearranged so that both can be routed on the front
without crossing. Writes plan-r22.json and moves-r22.csv next to this file.

U1 pins 54/53 (XIN_P, XTAL_N) leave to the left, pin 1 (LNA_IN) downward. The crystal is turned by 180 deg: XTAL_N comes
down on the outside to its lower left pad, XTAL_P through L6 to its upper right pad. The shunt capacitors of the RF pi
network move to the right of L5 and leave the left side to the crystal.
"""
import csv, importlib.util, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
s = importlib.util.spec_from_file_location('r21plan', os.path.join(ROOT, 'drafts', 'R21', 'make_plan.py'))
r21 = importlib.util.module_from_spec(s); s.loader.exec_module(r21)
import geom  # noqa: E402

XT = '晶振：旋转 180°，XTAL_N 沿外侧、XTAL_P 经 L6 直达，走线不过孔、不与射频线交叉'
RF = '射频片端匹配：移至 L5 右侧，左侧通道留给晶振走线'
SET = {  # designator: (x, y, rot, reason)
    'U2': (68.05, 25.65, 180, XT), 'L6': (66.75, 30.15, None, XT), 'C17': (67.25, 23.50, 0, '晶振负载电容：紧邻 XTAL_N 焊盘'),
    'C18': (67.86, 27.75, 0, '晶振负载电容：L6 与 XTAL_P 焊盘之间'),
    'C15': (70.31, 28.42, 0, RF), 'C14': (70.31, 27.46, 0, RF),
    'C10': (71.76, 27.44, None, 'RF_3V3 去耦：右移，为匹配电容让位'), 'C5': (72.98, None, None, 'RF_3V3 去耦：随 C10 右移'),
    'R15': (None, None, 270, 'USB CC2 下拉：掉头，信号端朝 USB-C'), 'R20': (None, None, 270, 'USB CC1 下拉：掉头，信号端朝 USB-C'),
    'R24': (None, None, 270, '栅极电阻：掉头，信号端正对 Q4 栅极'),
    'C107': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'R72': (37.44, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'R73': (37.44, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'NC': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'C111': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'R74': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'R70': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'C112': (37.54, None, None, 'PN532 右侧元件列：右移 0.32 mm，通道可容纳过孔'),
    'C27': (25.45, 31.75, 90, 'U7 输入电容：由 U6 侧移至 VOUT 源头 Q1 旁，屏幕投影之外距 U7 最近的位置'),
    'R11': (61.60, 43.30, 90, 'I2C 上拉：移出模拟地分区，就近接 SYS_3V3'), 'R12': (62.60, 43.30, 90, 'I2C 上拉：移出模拟地分区，就近接 SYS_3V3'),
    'L2': (74.02, None, None, 'RF_3V3 滤波电感：随 C5 右移'), 'R92': (74.82, None, None, 'JTAG 选择电阻：等距'), 'C11': (75.82, None, None, 'U1 电源去耦：等距'),
}


def main():
    board = geom.Board(os.path.join(ROOT, 'drafts', 'R21', 'YaKa-v4.0-R21.epro2'))
    lay, _ = r21.r20.build(board)
    old = {i['des']: i for i in json.load(open(os.path.join(ROOT, 'drafts', 'R21', 'plan-r21.json'), encoding='utf-8'))}
    items = []
    for d, i in old.items():
        i = dict(i)
        if d in SET:
            x, y, r, why = SET[d]
            i.update(x=x if x is not None else i['x'], y=y if y is not None else i['y'], rot=r if r is not None else i['rot'], src=why)
        items.append(i); lay.place[d] = (i['x'], i['y'], i['rot'], i['layer'])
    lay.zones = [z for z in lay.zones if not z['name'].endswith(' plug')]
    lay._cache.clear()
    bad = [c for c in lay.conflicts() if c[:3] not in r21.WAIVERS]
    for d in list(SET) + ['L5', 'L2', 'R92', 'C11', 'U1']:
        for n, _, p in lay.geom(d)['pads']:
            if d != 'U1' or n in ('1', '2', '3', '4', '53', '54', '55', '56'):
                xs, ys = [q[0] for q in p], [q[1] for q in p]
                print(f"{d}.{n:3} {board.pad_nets.get((d, n))!s:9} x {min(xs):.2f}-{max(xs):.2f}  y {min(ys):.2f}-{max(ys):.2f}")
    print('conflicts', bad)
    json.dump(items, open(os.path.join(HERE, 'plan-r22.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, 'moves-r22.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['designator', 'r21_x', 'r21_y', 'r21_rot', 'r21_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        for i in items:
            if i['des'] in SET:
                o = old[i['des']]; sd = 'B' if i['layer'] == 2 else 'T'
                w.writerow([i['des'], f"{o['x']:.3f}", f"{o['y']:.3f}", f"{o['rot']:g}", sd, f"{i['x']:.3f}", f"{i['y']:.3f}", f"{i['rot']:g}", sd,
                            f"{math.hypot(i['x'] - o['x'], i['y'] - o['y']):.2f}", i['src']])


if __name__ == '__main__':
    main()
