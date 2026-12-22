"""R22 routing configuration: net classes, supply islands, keep-outs and the nets routed by hand (mm, origin lower-left).

Stack JLC04161H-7628: L1 signal, L15 GND (unbroken), L16 supplies, L2 signal; 0.21 mm between an outer layer and its plane.
"""
T, B = 0, 1
RF = 0.36           # 50 ohm microstrip over 0.21 mm of 7628
USB_W, USB_G = 0.25, 0.15   # about 92 ohm differential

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
AU_ISLAND = [(16.7, 31.0), (24.5, 31.0), (24.5, 41.3), (34.0, 41.3), (35.75, 43.05), (56.2, 43.05), (56.2, 44.5), (62.6, 44.5),
             (62.6, 53.5), (31.6, 53.5), (31.6, 51.0), (18.6, 51.0), (18.6, 38.9), (16.7, 38.9)]     # reaches the headphone jack
RF_ISLAND = [(72.7, 0.5), (80.6, 0.5), (80.6, 7.6), (72.7, 7.6)]     # GND under the antenna-side matching network
# no copper on any layer around the chip antenna, open toward the board edge
ANT_KEEPOUT = [(74.05, -0.5), (74.05, 1.95), (75.45, 1.95), (75.45, 2.9), (76.35, 2.9), (76.35, 6.8), (78.35, 6.8), (78.35, -0.5)]

V_ANT = (73.45, 2.90)
V_RF = (74.15, 5.60)
HAND = {   # net: list of (layer, width, points) and vias
    'LNA_IN': [(T, 0.2, [(69.12, 29.44), (69.12, 28.80)]), (T, RF, [(69.12, 28.70), (69.12, 28.54), (69.24, 28.42), (69.91, 28.42)])],
    'RF_PI': [(T, RF, [(69.12, 27.70), (69.36, 27.46), (69.91, 27.46), (70.15, 27.22), (70.15, 9.60), V_RF]),
              (B, RF, [V_RF, (74.43, 5.32), (74.97, 5.32)]), V_RF],
    'C15.2': [(T, 0.40, [(70.75, 28.42), (70.75, 27.46)])],
    'C14.2': [(T, 0.40, [(70.75, 27.46), (70.85, 27.36), (70.85, 26.62)]), (70.85, 26.62)],      # ground via of the RF shunt capacitors
    'L3.2': [(T, 0.508, [(78.09, 1.30), (79.20, 1.30), (79.20, 2.20)]), (79.20, 1.30), (79.20, 2.20)],    # GND end of the antenna, as on V3
    'ANT_PI': [(B, RF, [(75.81, 5.32), (75.81, 5.00), (75.36, 4.55), (75.30, 4.55), (74.83, 4.55), (74.39, 4.11), (73.95, 4.55), (73.60, 4.55)])],
    'ANT_FEED': [(B, RF, [(74.39, 3.27), (73.97, 2.85), (73.97, 2.35)]), (B, RF, [V_ANT, (73.97, 2.38)]),
                 (B, 0.25, [(73.97, 2.35), (74.50, 1.70), (74.89, 1.31)]), (T, RF, [V_ANT, (74.35, 2.00), (74.60, 1.75)]), V_ANT],
    'XTAL_N': [(T, 0.152, [(68.31, 31.45), (66.45, 31.45), (66.20, 31.20), (66.20, 25.20), (66.50, 24.90), (67.10, 24.90)]),
               (T, 0.152, [(67.67, 24.40), (67.67, 23.50)])],
    'XIN_P': [(T, 0.152, [(68.31, 31.05), (67.10, 31.05), (66.75, 30.70)])],
    'XTAL_P': [(T, 0.152, [(66.75, 29.60), (66.75, 28.45), (67.44, 27.76)]), (T, 0.127, [(67.44, 27.75), (67.44, 27.40), (67.63, 27.21), (68.50, 27.21), (68.76, 26.95), (68.76, 26.40)])],
    # DN carries three small meanders that match its length to DP. DN passes between R31/R32 and U9, DP enters U9.1 from the left; both stay on the front over L15
    'USBOUT_D_P': [(T, USB_W, [(9.35, 43.15), (9.35, 44.25), (9.65, 44.55), (26.00, 44.55), (26.40, 44.95), (26.65, 45.20)])],
    'USBOUT_D_N': [(T, USB_W, [(11.25, 43.15), (11.8, 43.15), (12.795, 44.145), (14.6, 44.145), (15.05, 43.695), (15.4, 43.695), (15.85, 44.145), (16.4, 44.145), (16.85, 43.695), (17.2, 43.695), (17.65, 44.145), (18.2, 44.145), (18.65, 43.695), (19.0, 43.695), (19.45, 44.145), (27.345, 44.145), (27.65, 44.45), (27.65, 45.2)])],
}
QUIET = {'LNA_IN': 0.20, 'RF_PI': 0.20, 'ANT_PI': 0.10, 'ANT_FEED': 0.05, 'XTAL_N': 0.05, 'XTAL_P': 0.05, }   # extra spacing kept by other nets

HAND_NET = {'L3.2': 'GND', 'C14.2': 'GND', 'C15.2': 'GND'}   # hand-routed single pads of a plane net
