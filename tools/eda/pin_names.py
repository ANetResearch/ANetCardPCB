"""Check the GPIO numbers in net names against the pins of the MCU, and write the interface table.

    python3 tools/eda/pin_names.py <file.epro2> [--json out.json] [--rst docs/reference/pinout.rst]

A net name IO<n>_... must sit on the MCU pin that is GPIO<n>, the symbol must show the same number, and only that pin may carry the net.
GPIO numbers: ESP32-S3 datasheet, table 2-4 "IO MUX functions" (QFN56). Exit status 1 when a name is wrong.
"""
import argparse, collections, json, os, re, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epru  # noqa: E402
GPIO = {**{5 + n: n for n in range(15)}, 21: 15, 22: 16, 23: 17, 24: 18, 25: 19, 26: 20, 27: 21, 36: 48, 37: 47, 38: 33, 39: 34, 40: 35, 41: 36, 42: 37, 43: 38, 44: 39, 45: 40, 47: 41, 48: 42, 49: 43, 50: 44, 51: 45, 52: 46}
MCU, EXPANDERS = 'U1', {'U3': '0x19', 'U16': '0x1A'}
IO = {'6': 'IO0', '7': 'IO1', '9': 'IO2', '10': 'IO3', '11': 'IO4', '12': 'IO5', '13': 'IO6', '14': 'IO7'}        # PCA9557, TSSOP-16
USE = {'IO0_BOOT_N': ('输入', '启动模式；BOOT 键或自动下载电路拉低进入下载'), 'IO1_BAT_SENSE': ('模拟输入', '电池电压经 1 MΩ / 2 MΩ 分压，读数为电池电压的 2/3'), 'IO2_PWR_HOLD': ('输出', '高：保持供电'),
       'IO3_NFC_IRQ_N': ('输入', 'NFC 中断，低有效，可唤醒主控；10 kΩ 上拉'), 'IO4_KEY_A': ('输入', 'A 键，按下为低'), 'IO5_KEY_B': ('输入', 'B 键，按下为低'), 'IO6_PA_EN': ('输出', '高：喇叭功放工作；默认下拉'),
       'IO7_RGB_SINGLE': ('输出', 'LED1，WS2812 数据'), 'IO8_I2C_SDA': ('双向', '2.2 kΩ 上拉'), 'IO9_I2C_SCL': ('输出', '2.2 kΩ 上拉，400 kHz'), 'IO10_LCD_CS_N': ('输出', '低有效'), 'IO11_LCD_MOSI': ('输出', '屏幕 SDA'),
       'IO12_LCD_SCLK': ('输出', '屏幕 SCL'), 'IO13_I2S_WS': ('输出', '播放与采集共用'), 'IO14_I2S_BCLK': ('输出', '播放与采集共用'), 'IO15_I2S_DIN': ('输入', '来自 U12（麦克风）'), 'IO16_I2S_DOUT': ('输出', '至 U10（播放）'),
       'IO17_LCD_DC': ('输出', '低：命令；高：数据'), 'IO18_TF_MOSI': ('输出', 'TF 卡 CMD'), 'IO19_WHEEL_SW': ('输入', '滚轮按压，按下为低；默认属于片内 USB，须先配置为普通输入'), 'IO20_IMU_INT': ('输入', '姿态传感器中断，可唤醒主控；默认属于片内 USB，须先配置为普通输入'), 'IO21_TF_SCLK': ('输出', 'TF 卡 CLK，经 R9'),
       'IO38_I2S_MCLK': ('输出', '播放与采集共用'), 'IO39_TF_MISO': ('输入', 'TF 卡 DAT0'), 'IO41_RGB_CHAIN': ('输出', 'LED7 至 LED3，WS2812 数据'), 'IO42_TF_CS_N': ('输出', '低有效，TF 卡 DAT3'),
       'IO43_UART0_TX': ('输出', '至 CH340K，经 R1'), 'IO44_UART0_RX': ('输入', '来自 CH340K'), 'IO45_VDD_SEL': ('启动配置', '10 kΩ 下拉，VDD_SPI 为 3.3 V'), 'IO46_BOOT_SEL': ('启动配置', '10 kΩ 下拉'),
       'IO47_WHEEL_B': ('输入', '滚轮 B 相，10 kΩ 上拉'), 'IO48_WHEEL_A': ('输入', '滚轮 A 相，10 kΩ 上拉'),
       'LCD_BL': ('输出', '开漏，高：背光点亮；复位后默认点亮'), 'LCD_RST_N': ('输出', '低：屏幕复位；默认下拉'), 'MOTOR_CTRL': ('输出', '高：马达转动；默认下拉'), 'COB_EN': ('输出', '高：COB 点亮；默认下拉'),
       'VBUS_N': ('输入', '低：USB 已接入'), 'HP_DET': ('输入', '高：耳机已插入'), 'HP_EN': ('输出', '高：耳机放大器工作；默认下拉'), 'TF_CD_N': ('输入', '低：TF 卡已插入；极性以实物确认'),
       **{f'KEY_{k}': ('输入', '按下为低') for k in ('UP', 'DOWN', 'LEFT', 'RIGHT', 'START', 'SELECT')}, 'CHG_ACTIVE': ('输入', '高：充电中；无 USB 时亦为高'), 'CHG_DONE': ('输入', '高：已充满；无 USB 时亦为高')}


def read(path):
    with zipfile.ZipFile(path) as z:
        docs = epru.load_lines(l.decode('utf-8') for l in z.open(next(n for n in z.namelist() if n.endswith('.epru'))))
    pcb = next(d for d in docs if d['head'].get('docType') == 'PCB'); des = {b['parentId']: b['value'] for _, b in epru.by_type(pcb, 'ATTR') if b.get('key') == 'Designator'}
    net = {}
    for h, b in epru.by_type(pcb, 'PAD_NET'):
        c, p = json.loads(h['id'])[1:3]
        if c in des:
            net[des[c], p] = b['padNet']
    name = {}; symbols = {}
    for d in docs:
        if d['head'].get('docType') == 'SYMBOL':
            a = collections.defaultdict(dict)
            for _, b in epru.by_type(d, 'ATTR'):
                a[b['parentId']][b['key']] = b['value']
            symbols[d['head']['uuid']] = {v['Pin Number']: v.get('Pin Name') for v in a.values() if 'Pin Number' in v}
    for d in docs:
        if d['head'].get('docType') == 'SCH_PAGE':
            a = collections.defaultdict(dict)
            for _, b in epru.by_type(d, 'ATTR'):
                a[b['parentId']][b['key']] = b['value']
            for v in a.values():
                for p, n in symbols.get(v.get('Symbol'), {}).items():
                    name[v.get('Designator'), p] = n
    return net, name


def table(head, rows, widths):
    out = ['.. list-table::', '   :header-rows: 1', '   :widths: ' + widths, '']
    for r in [head, *rows]:
        out += [('   * - ' if i == 0 else '     - ') + str(c) for i, c in enumerate(r)]
    return '\n'.join(out) + '\n'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('project'); ap.add_argument('--json'); ap.add_argument('--rst'); a = ap.parse_args()
    net, name = read(a.project); ends = collections.defaultdict(list); bad = []
    for k, n in net.items():
        ends[n].append('.'.join(k))
    io = []
    for (d, p), n in sorted(net.items(), key=lambda t: GPIO.get(int(t[0][1]) if t[0][1].isdigit() else -1, 99)):
        m = re.match(r'IO(\d+)_', n)
        if d != MCU or not p.isdigit() or int(p) not in GPIO:
            if d == MCU and m:
                bad.append(f'{n} on pin {p}, which is no GPIO')
            continue
        g = GPIO[int(p)]
        if m and int(m[1]) != g:
            bad.append(f'{n} is on pin {p} = GPIO{g}')
        if n and not m:
            bad.append(f'{n or "-"} on pin {p} = GPIO{g} has no GPIO number')
        if not re.match(rf'GPIO{g}(/|$)', name[d, p]):
            bad.append(f'symbol pin {p} is called {name[d, p]}, expected GPIO{g}')
        io.append({'gpio': g, 'pin': int(p), 'pin_name': name[d, p], 'net': n, 'ends': sorted(x for x in ends[n] if x != f'{d}.{p}') if n else []})
    for n in ends:
        if re.match(r'IO\d+_', n) and not n.endswith('_R') and not any(i['net'] == n for i in io):
            bad.append(f'{n} does not reach the MCU')
    ex = [{'chip': d, 'address': EXPANDERS[d], 'io': IO[p], 'pin': int(p), 'net': net[d, p], 'ends': sorted(x for x in ends[net[d, p]] if x != f'{d}.{p}')} for d in EXPANDERS for p in IO]
    bad += [f'{n} has no description' for n in [i['net'] for i in io + ex] if n and n not in USE]
    if a.json:
        json.dump({'source': os.path.basename(a.project), 'errors': bad, 'gpio': io, 'expanders': ex}, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if a.rst:
        rev = re.search(r'R\d+', os.path.basename(a.project))[0]; t = f'接口表（{rev}）'
        used = [[f"GPIO{i['gpio']}", i['pin'], f"``{i['net']}``", *USE[i['net']], '、'.join(i['ends'])] for i in io if i['net']]
        free = '、'.join(f"GPIO{i['gpio']}（{i['pin']} 脚）" for i in io if not i['net'] and not 33 <= i['gpio'] <= 37)
        open(a.rst, 'w', encoding='utf-8').write(f'''{t}
{'=' * (2 * len(t))}

本页由 ``tools/eda/pin_names.py`` 从工程文件生成，供固件编写时核对。网名中的 GPIO 号与芯片引脚逐一校验，依据
`ESP32-S3 规格书 <https://documentation.espressif.com/esp32-s3_datasheet_en.pdf#page=22>`_ 的 IO MUX 功能表。

命名规则
--------

- 主控引脚的网络以 ``IO<GPIO 号>_功能`` 命名，GPIO 号必须等于该引脚的实际编号。
- 低有效的复位、片选、检测与启动网络以 ``_N`` 结尾。按键网络不加后缀，按下均为低电平。
- 串联电阻另一侧的网络以 ``_R`` 结尾。
- 原理图符号中，默认功能名与 GPIO 号不同的引脚同时标出两者，例如 36 脚为 ``GPIO48/SPICLK_N``，37 脚为 ``GPIO47/SPICLK_P``。

主控 U1
-------

{table(['GPIO', '引脚', '网络', '方向', '说明', '其他端点'], used, '11 7 21 11 30 20')}
- 未使用：{free}。
- GPIO33 至 GPIO37 由片内八线 PSRAM 占用，GPIO26 至 GPIO32 由 Flash 与 PSRAM 占用，均不可用。

扩展 IO
-------

两片 PCA9557 挂在 I2C 总线上。启动后应先把极性寄存器写为 0x00，否则 IO4 至 IO7 的读数反相。

{table(['器件与地址', '端口', '引脚', '网络', '方向', '说明', '其他端点'], [[f"{i['chip']}，{i['address']}", i['io'], i['pin'], f"``{i['net']}``", *USE[i['net']], '、'.join(i['ends'])] for i in ex], '14 7 7 17 9 26 20')}''')
    print(f'{len([i for i in io if i["net"]])} GPIO nets, {len(ex)} expander ports, {len(bad)} errors'); [print('  ', b) for b in bad]; return bool(bad)


if __name__ == '__main__':
    sys.exit(main())
