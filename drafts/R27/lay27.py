"""R27: board data, net classes and routing rules (mm, origin lower-left).

One width per net class. A neck is used only next to a pad that is narrower than the track or stands in a fine-pitch row:
  signal          0.127    (5 mil), no neck
  ground, 3.3 V   0.254    pad to via or pour, neck 0.2032 (8 mil, minimum of the GND rule)
  analog supply   0.254    neck 0.2032
  supply feed     0.50     battery, VIN, VOUT, VBUS, neck 0.254
  RF 0.32 (50 ohm) and USB 0.25 / 0.155 (88 ohm) stay as calculated in R23
"""
import copy, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); sys.path.insert(0, os.path.join(D, 'R26'))
import board as r26  # noqa: E402
cob, F, rt, cf = r26.cob, r26.F, r26.rt, r26.F.cf
from shapely.geometry import Polygon, box  # noqa: E402

SIG, NECK, SUP, PWR = float(os.environ.get('SIG', '0.127')), 0.2032, 0.254, 0.5
POWER = ('BAT+', 'VIN', 'VOUT', 'VBUS')
SUPPLY = ('AU_3V3', '$3N132', '$3N133', '$3N134', '$3N135', 'OUT_P', 'OUT_N', '$3N139', 'TVDD', '$5N87', 'LEDK', '$5N40', 'ADC_3V3', 'CODEC_3V3', 'RF_3V3', 'VDD_SPI', 'AVDD', 'VREF', 'HPVDD', 'HPVSS',
          'CPP', 'CPN', '$4N41', '$4N35', '$4N48', '$4N49', '$4N47', '$4N15', '$4N14', '$3N53', '$5N8', '$5N41', '$5N100', '$5N101')
cf.WIDTH = {**{n: (SUP, NECK) for n in cf.PLANE + SUPPLY}, **{n: (PWR, SUP) for n in POWER}}
cf.SIGNAL = (SIG, SIG)
cf.HAND = {n: [(i[0], {0.127: SIG, 0.152: SIG, 0.4: 0.5, 0.508: 0.5}.get(i[1], i[1]), i[2]) if len(i) == 3 else i for i in v] for n, v in cf.HAND.items()}
rt.RES = float(os.environ.get('GRID', '0.0765'))

NEW = {'R120': (79.18, 46.35, 90, 'LCD_RST 下拉 10 kΩ，靠近 U3', 'R116')}
NETS = {('R120', '1'): 'LCD_RST', ('R120', '2'): 'GND'}
MATCH = cob.MATCH           # no foreign tracks in the antenna matching network

POCKETS = [(22.0, 50.6, 32.0, 54.5), (14.0, 38.0, 15.75, 46.0)]      # SYS_3V3 areas of L16 cut off by the audio island and the jack cut-out: no supply via there

NARROW = box(15.2, 30.6, 24.8, 41.5)        # headphone corner of the audio island: supply feeds stay narrow so that its ground is not cut


def load():
    b, place, pads, holes, geo = r26.load(); place = dict(place)
    for d, (x, y, r, _, src) in NEW.items():
        c = copy.copy(b.comps[src]); c.des = d; b.comps[d] = c; b.pad_nets.update(NETS); best = None
        aim = next(Polygon(p[4]) for p in pads if p[:2] == ('U3', '7'))
        for rot in (r, r + 180):
            g = c.geometry(x, y, rot, 1); ps = [(d, n, NETS[d, n], r26.LAYERS[k], p) for n, k, p in g['pads'] if k in r26.LAYERS]
            q = min(Polygon(p[4]).distance(aim) for p in ps if p[2] == 'LCD_RST')
            if best is None or q < best[0]:
                best = (q, rot, ps, g)
        place[d] = (x, y, best[1] % 360, 1); pads += best[2]; geo[d] = best[3]
    return b, place, pads, holes, geo
