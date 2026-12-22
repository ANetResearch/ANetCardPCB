"""Bus check of R23: pin-to-pin lengths, clock-to-data skew and the margin at the clock rate. Writes reports/bus-timing.json.

    python3 drafts/R23/timing.py routes.json
SPI at 60 MHz (owner requirement). I2S and I2C at the rates the parts are used with; limits from the data sheets in SOURCES.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', '..', 'tools', 'eda'))
import route as rt, bus_skew as bus  # noqa: E402
PS = 5.8                # ps per mm on the outer layers (tools/eda/field2d.py)
SOURCES = {'LCD': 'ST7789V3 V0.1 table 6: write cycle >= 16 ns, data setup / hold >= 7 ns', 'SD': 'SD high-speed mode: 50 MHz, setup 6 ns, hold 2 ns, output delay <= 14 ns',
           'I2S': 'ES7210 rev 9.1: SCLK <= 26 MHz, LRCK edge within +-10 ns of the SCLK falling edge', 'I2C': 'ES8311 / ES7210 / QMI8658A / PN532: 400 kHz, data setup >= 100 ns, rise time <= 300 ns'}


def main(src):
    r = json.load(open(src)); b, _, pads, _, _ = rt.load(); q = bus.report(r, pads); out = {}
    # (group, clock MHz, time available for skew in ns, signals compared with the clock)
    half = 1000 / 60 / 2
    jobs = [('LCD SPI (LCD1)', 60, half - 7, ('MOSI',)), ('TF SPI (J1)', 60, half - 6, ('MOSI',)), ('Flash (U4)', 80, 1.0, ('D', 'Q', 'HD', 'WP', 'CS')),
            ('I2S codec (U10)', 3.072, 10, ('WS', 'DOUT')), ('I2S ADC (U12)', 3.072, 10, ('WS', 'DIN'))] + [(g, 0.4, 100, ('SDA',)) for g in q if g.startswith('I2C')]
    for g, f, ns, sig in jobs:
        L = q[g]['mm']; clk = next(iter(L)); d = {s: round(L[s] - L[clk], 2) for s in sig}; w = max(abs(v) for v in d.values())
        out[g] = {'clock_mhz': f, 'lengths_mm': L, 'difference_to_clock_mm': d, 'worst_mm': w, 'worst_ps': round(w * PS), 'available_ns': round(ns, 2), 'limit_mm': round(ns * 1000 / PS), 'ok': w * PS < ns * 1000}
        print(f"{g:18} {f:6} MHz  worst {w:6.2f} mm {w * PS:5.0f} ps  available {ns:6.2f} ns ({ns * 1000 / PS:.0f} mm)  {'ok' if out[g]['ok'] else 'FAIL'}  {L}")
    t = q['TF SPI (J1)']['mm']; rt_ps = (t['SCLK'] + t['MISO']) * PS
    out['TF read'] = {'round_trip_ps': round(rt_ps), 'data_valid_after_clock_ns': round(14 + rt_ps / 1000, 2), 'cycle_ns': {'60 MHz': 16.67, '50 MHz': 20.0, '40 MHz': 25.0}}
    print('TF read: data valid', out['TF read']['data_valid_after_clock_ns'], 'ns after the falling clock edge at the MCU')
    # I2C bus capacitance: copper from delay / impedance (about 0.085 pF/mm), 5 to 10 pF per device pin
    for n in ('IO8_I2C_SDA', 'IO9_I2C_SCL'):
        mm = sum(((s[2][0] - s[3][0]) ** 2 + (s[2][1] - s[3][1]) ** 2) ** .5 for s in r['segs'] if s[0] == n); lo, hi = (mm * 0.085 + 7 * c for c in (5, 10))
        out[n] = {'copper_mm': round(mm, 1), 'bus_pf': [round(lo), round(hi)], 'rise_ns_4k7': [round(0.8473 * 4.7 * c) for c in (lo, hi)], 'rise_ns_2k2': [round(0.8473 * 2.2 * c) for c in (lo, hi)]}
        print(n, out[n])
    out['sources'] = SOURCES
    json.dump(out, open(os.path.join(HERE, 'reports', 'bus-timing.json'), 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
