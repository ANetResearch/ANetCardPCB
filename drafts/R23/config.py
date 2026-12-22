"""R23 routing configuration: net classes, supply islands, keep-outs and the nets routed by hand (mm, origin lower-left).

Stack JLC04161H-7628: L1 signal, L15 GND (unbroken), L16 supplies, L2 signal; 0.21 mm between an outer layer and its plane.
"""
T, B = 0, 1
import mech
RF = 0.32           # about 49.5 ohm with the ground pour 0.254 mm beside the line, over 0.21 mm of 7628 (tools/eda/field2d.py)
USB_W, USB_G = 0.25, 0.155   # 88 ohm differential, same solver

PLANE = ('GND', 'SYS_3V3', 'AU_GND')
WIDTH = {}          # net: (main, neck) while routing; finish.py widens every segment up to its target where there is room
for n in PLANE:
    WIDTH[n] = (0.152, 0.127)
for n in ('BAT+', 'VIN', 'VOUT', 'VBUS'):
    WIDTH[n] = (0.305, 0.203)
for n in ('AU_3V3', '$3N132', '$3N133', 'OUT_P', 'OUT_N', '$3N139', 'TVDD', '$5N87', 'LEDK', '$5N40'):
    WIDTH[n] = (0.203, 0.127)
for n in ('ADC_3V3', 'CODEC_3V3', 'RF_3V3', 'VDD_SPI', 'AVDD', 'VREF', 'HPVDD', 'HPVSS', 'CPP', 'CPN', 'HP_L', 'HP_R',
          '$4N41', '$4N35', '$4N48', '$4N49', '$4N47', '$4N15', '$4N14', '$3N53', '$5N8', '$5N41', '$5N100', '$5N101', '$6N74', '$6N145'):
    WIDTH[n] = (0.152, 0.127)
for n in ('USBIN_D_P', 'USBIN_D_N'):
    WIDTH[n] = (0.254, 0.152)
INNER = ('BAT+', 'VIN', 'VOUT', 'VBUS', 'AU_3V3')      # feeds that may use the supply layer L16
SIGNAL = (0.127, 0.127)

# L16: SYS_3V3 everywhere except these islands. AU_GND meets GND only at R56.
AU_ISLAND = [(15.75, 31.0), (24.5, 31.0), (24.5, 41.3), (34.0, 41.3), (35.75, 43.05), (56.2, 43.05), (56.2, 44.5), (62.6, 44.5),
             (62.6, 53.5), (31.6, 53.5), (31.6, 51.0), (22.45, 51.0), (22.45, 39.17), (15.75, 39.17)]     # passes right of the jack cut-out to J2.1
RF_ISLAND = [(72.2, 0.5), (80.9, 0.5), (80.9, 9.0), (72.2, 9.0)]     # GND under the antenna-side matching network
# no copper on any layer: antenna data sheet, type 2 land pattern (6.3 x 4.0 mm). Only the feed and the ground strap enter it.
_x0, _y0, _x1, _y1 = mech.ANT_WINDOW
ANT_KEEPOUT = [(_x0, _y0), (_x0, _y1), (_x1, _y1), (_x1, _y0)]

V_ANT = (73.20, 6.15)
V_RF = (78.25, 6.15)
HAND = {   # net: list of (layer, width, points) and vias
    'LNA_IN': [(T, 0.2, [(69.12, 29.44), (69.12, 28.80)]), (T, RF, [(69.12, 28.70), (69.12, 28.54), (69.24, 28.42), (69.91, 28.42)])],
    'RF_PI': [(T, RF, [(69.12, 27.70), (69.36, 27.46), (69.91, 27.46), (70.15, 27.22), (70.15, 14.25), V_RF]), (B, RF, [V_RF, (77.52, 6.15)]), V_RF],
    'GND.rf': [(78.25, 7.05), (78.95, 5.65), (78.25, 5.25), (77.40, 5.25), (79.05, 6.60)],        # return path of the layer change at V_RF
    'GND.ant': [(72.40, 6.15), (72.45, 6.95), (72.45, 5.35), (73.05, 7.10)],                      # and at V_ANT
    'C15.2': [(T, 0.40, [(70.75, 28.42), (70.75, 27.46)])],
    'C14.2': [(T, 0.40, [(70.75, 27.46), (70.85, 27.36), (70.85, 26.62)]), (70.85, 26.62)],      # ground via of the RF shunt capacitors
    'L3.2': [(T, 0.508, [(78.09, 1.30), (79.90, 1.30), (80.35, 0.85), (81.30, 0.80)]), (80.50, 0.85), (81.30, 0.80)],    # ground end of the antenna, joined outside the window
    'ANT_PI': [(B, RF, [(75.62, 6.15), (76.15, 6.15), (76.68, 6.15)]), (B, RF, [(76.15, 6.15), (76.15, 5.39)]), (B, RF, [(76.15, 6.15), (76.15, 6.91)])],
    'ANT_FEED': [(B, RF, [(74.78, 6.15), (73.95, 6.15), V_ANT]), (B, RF, [(73.95, 6.15), (73.95, 5.39)]), (B, RF, [(73.95, 6.15), (73.95, 6.90)]),
                 (T, RF, [V_ANT, (73.20, 2.00), (73.90, 1.30), (74.60, 1.30)]), V_ANT],
    # 3.3 V from the regulator to the main copper of L16: a reserved 1 mm lane that no other supply feed crosses
    'SYS_3V3.u7': [(T, 0.5, [(25.90, 36.00), (25.55, 36.35), (25.55, 36.72)]), (T, 0.4, [(24.90, 36.60), (25.55, 36.72)]), (T, 0.5, [(25.90, 36.00), (26.35, 36.45), (26.35, 36.80)]),
                   (2, 1.0, [(25.55, 36.75), (30.50, 36.75)]), (25.55, 36.72), (26.35, 36.80)],
    'XTAL_N': [(T, 0.152, [(68.31, 31.45), (66.45, 31.45), (66.20, 31.20), (66.20, 25.20), (66.50, 24.90), (67.10, 24.90)]),
               (T, 0.152, [(67.67, 24.40), (67.67, 23.50)])],
    'XIN_P': [(T, 0.152, [(68.31, 31.05), (67.10, 31.05), (66.75, 30.70)])],
    'XTAL_P': [(T, 0.152, [(66.75, 29.60), (66.75, 28.45), (67.44, 27.76)]), (T, 0.127, [(67.44, 27.75), (67.44, 27.40), (67.63, 27.21), (68.50, 27.21), (68.76, 26.95), (68.76, 26.40)])],
    # below the jack cut-out, side by side on the front over L15; DN passes above U9.1 to U9.2, so the pair does not cross
    'USBOUT_D_P': [(T, USB_W, [(9.35, 43.15), (9.35, 42.20), (9.75, 41.80), (12.20, 41.80), (15.38, 38.62), (24.37, 38.62), (25.00, 39.25), (25.00, 44.75), (25.45, 45.20), (26.65, 45.20)])],
    'USBOUT_D_N': [(T, USB_W, [(11.25, 43.15), (11.25, 42.605), (11.65, 42.205), (12.375, 42.205), (15.555, 39.025), (24.20, 39.025), (24.595, 39.42), (24.595, 45.90), (25.015, 46.32),
                               (27.20, 46.32), (27.65, 45.87), (27.65, 45.20)])],
}
# ground fence along the 50 ohm line, set before routing so that the other nets leave room for it: every 2.2 mm, both sides alternately, 0.80 mm off the axis
_f = [(70.15 + (0.80 if k % 2 else -0.80), 25.4 - 1.1 * k) for k in range(11)]
_g = [(70.15 + 0.7071 * t + s * 0.57, 14.25 - 0.7071 * t + s * 0.57) for k in range(8) for t, s in ((0.9 + 1.1 * k, 1 if k % 2 else -1),)]
HAND['GND.fence'] = [(round(x, 3), round(y, 3)) for x, y in _f + _g]
RF_GUARD = 0.50         # no foreign track or via within this distance of the line edge: keeps the via openings of L15 out from under it
RF_GUARD_LINE = [(70.15, 26.0), (70.15, 14.25), V_RF]
RF_VIA_OPENING = 0.55   # radius of the opening in L15 and L16 around the two RF vias (0.50 / 0.30 mm): less shunt capacitance
QUIET = {'LNA_IN': 0.20, 'RF_PI': 0.20, 'ANT_PI': 0.10, 'ANT_FEED': 0.05, 'XTAL_N': 0.05, 'XTAL_P': 0.05, 'USBOUT_D_P': 0.03, 'USBOUT_D_N': 0.03}   # extra spacing kept by other nets

HAND_NET = {'L3.2': 'GND', 'C14.2': 'GND', 'C15.2': 'GND', 'GND.rf': 'GND', 'GND.ant': 'GND', 'GND.fence': 'GND', 'SYS_3V3.u7': 'SYS_3V3'}   # hand-routed single pads of a plane net

# length matching: (group, signal, reference) of tools/eda/bus_skew.py; the signal is lengthened to the reference
TUNE = [('LCD SPI (LCD1)', 'MOSI', 'SCLK'), ('TF SPI (J1)', 'MOSI', 'SCLK'), ('TF SPI (J1)', 'MISO', 'SCLK')]
