"""Convert routes.json into the argument file of tools/eda/js/route-apply.js (mil, layer ids of the editor)."""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import config as cf  # noqa: E402
M = 39.37007874
LAYER = {0: 1, 1: 2, 2: 16}
STALE = ['6108465c45fad463', '82ca25a66906e60a', '9a85b24ad883b799', 'e1eccdf7688a0a25', 'b2286e2b8284d63a', '9b8f74c712215b14']     # V3 copper keep-outs


def flat(poly):
    return [round(v * M, 3) for p in poly for v in p]


def circle(x, y, r, n=24):
    return [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def main(src, dst):
    r = json.load(open(src))
    board = [(-0.5, -0.5), (86.1, -0.5), (86.1, 54.5), (-0.5, 54.5)]
    pours = [['GND', 1, 'L1 GND', flat(board), 9], ['GND', 2, 'L2 GND', flat(board), 9],
             ['AU_GND', 16, 'L16 AU_GND', flat(cf.AU_ISLAND), 1], ['GND', 16, 'L16 GND (RF)', flat(cf.RF_ISLAND), 2], ['SYS_3V3', 16, 'L16 SYS_3V3', flat(board), 9]]
    pours[:0] = [['AU_GND', 1, 'L1 AU_GND', flat(cf.AU_ISLAND), 1], ['AU_GND', 2, 'L2 AU_GND', flat(cf.AU_ISLAND), 1]]
    pours.append(['GND', 15, 'L15 GND', flat(board), 1])      # one unbroken ground plane, as a pour so that the DRC checks its connections
    args = {'clear': True, 'dropRegions': STALE, 'dropPours': True, 'layerType': {'15': 'SIGNAL', '16': 'SIGNAL'},
            'pairs': [['USBIN', 'USBIN_D_P', 'USBIN_D_N'], ['USBOUT', 'USBOUT_D_P', 'USBOUT_D_N']],
            'keepouts': [['antenna keep-out', 12, [7, 8], flat(cf.ANT_KEEPOUT)]] + [[f'RF via opening {k} L{l}', l, [7], flat(circle(*v, cf.RF_VIA_OPENING))] for k, v in (('RF', cf.V_RF), ('ANT', cf.V_ANT)) for l in (15, 16)],
            'segs': [[n, LAYER[l], *(round(v * M, 3) for v in (*p, *q, w))] for n, l, p, q, w in r['segs']],
            'vias': [[n, *(round(v * M, 3) for v in (x, y, d, h))] for n, x, y, d, h in r['vias']], 'tears': [[n, LAYER[l], flat(poly), ref, si] for n, l, poly, ref, si in r.get('tears', [])], 'pours': pours, 'rebuild': True}
    args.update(json.load(open(os.path.join(HERE, 'silk.json'), encoding='utf-8')))      # outline, jack footprint, silkscreen
    json.dump(args, open(dst, 'w'))
    print(len(args['segs']), 'segments', len(args['vias']), 'vias')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
