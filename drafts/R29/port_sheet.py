"""Interface sheet of the schematic (page INTERFACE) as an SVG with outlined text, in the layout of the delivered sheet.

    PYTHONPATH=<fonttools> python3 drafts/R29/port_sheet.py drafts/R29/ports.svg
"""
import sys
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-%s.ttc'; SC = 2        # face 2 of the collection is Noto Sans CJK SC
INK, IO, I2C, EXP, NOTE, FOOT = '#12345A', '#135F99', '#704BA1', '#00736B', '#AC412E', '#2A455D'
GPIO = [('0', 'BOOT_N    /    IN', '下载选择，低有效'), ('1', 'BAT_SENSE    /    ADC', '电池电压的 2/3'), ('2', 'PWR_HOLD    /    OUT', '侧键启动后置高，低释放'),
        ('3 / 45 / 46', 'JTAG / VDD / BOOT_SEL', '启动采样高 / 低 / 低，Flash 3.3 V'), ('4 / 5', 'KEY_A / B    /    IN', '侧键，经 Q6 / Q7，按下低'), ('6', 'PA_EN    /    OUT', 'U11 外放，高开'),
        ('7 / 41', 'RGB    /    OUT', '单灯 LED1 / 灯链 LED7 至 LED3'), ('8 / 9', 'I²C    /    SDA / SCL', '开漏，2.2 kΩ 上拉'), ('10 / 11 / 12', 'SPI2   CS_N / MOSI / CLK', 'LCD1    8 / 10 / 9 脚'),
        ('17', 'LCD_DC    /    OUT', 'LCD1    7 脚'), ('13 / 14 / 38', 'I²S    WS / BCLK / MCLK', '输出至 U10 与 U12'), ('15 / 16', 'I²S    /    DIN / DOUT', 'U12 至 MCU / MCU 至 U10'),
        ('18 / 21', 'SPI3    /    MOSI / CLK', 'J1    3 / 5 脚'), ('39 / 42', 'SPI3    /    MISO / CS_N', 'J1    7 / 2 脚'), ('43 / 44', 'UART0    /    TX / RX', 'U9 RXD / TXD'),
        ('48 / 47 / 19', 'WHEEL    A / B / SW', 'SW3    A / B / S 脚，上拉，按下低'), ('20 / 40', '未使用', 'NC'), ('26–37', '存储专用或保留', '禁止分配给外设')]
BUS = [('0x18', 'U10    ES8311', '播放 DAC'), ('0x19', 'U3    PCA9557', '外设控制，见下表'), ('0x1A', 'U16    PCA9557', '六键 + 充电状态'), ('0x24', 'U13    PN532', 'I0 高 / I1 低'),
       ('0x41', 'U12    ES7210', '双麦 + DAC 参考'), ('0x6B', 'U15    QMI8658A', '轮询，INT 未接')]
PORT = [('P0', 'LCD_BL   开漏，R87 上拉', '上     SW1.1'), ('P1', 'LCD_RST_N   低复位', '左     SW1.3'), ('P2', 'MOTOR_CTRL   高开', '下     SW1.5'), ('P3', 'COB_EN   高开', '右     SW1.7'),
        ('P4', 'VBUS_N   低在位', 'START   SW2.1'), ('P5', 'HP_DET   输入，闭合低', 'SELECT   SW2.5'), ('P6', 'HP_EN   高开', 'CHG_ACTIVE   充电中'), ('P7', 'TF_CD_N   插拔', 'CHG_DONE   充电结束')]
faces = {}


def text(s, x, y, size, color, bold=False, limit=None):
    if bold not in faces:
        f = TTFont(FONT % ('Bold' if bold else 'Regular'), fontNumber=SC); faces[bold] = (f, f.getGlyphSet(), f.getBestCmap())
    f, glyphs, cmap = faces[bold]; k = size / f['head'].unitsPerEm; pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); x0 = x
    for c in s:
        n = cmap[ord(c)]; glyphs[n].draw(TransformPen(pen, (k, 0, 0, -k, x, y))); x += glyphs[n].width * k
    assert limit is None or x <= limit, (s, round(x - limit, 1), 'too wide')
    return f'<path fill="{color}" d="{pen.getCommands()}" />'


def rows(out, x, width, cols, y, data, color, right):
    for i, r in enumerate(data):
        out.append(f'<rect x="{x}" y="{y}" rx="8" width="{width}" height="30" fill="{"#F0F5FA" if i % 2 == 0 else "#FAFBFD"}" />')
        for j, (c, s) in enumerate(zip(cols, r)):
            out.append(text(s, c, y + 22, 18, color if j == 0 else INK, j == 0, (cols[1:] + [right])[j] - 4))
        y += 30


def main(dst):
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="1556" height="714" viewBox="0 0 1556 714"><rect width="1556" height="714" fill="white" />',
         text('YaKa v4.0   /   接口速查', 10, 43, 33, '#000000', True), text('02    INTERFACE    /    主控视角', 1020, 41, 20, '#000000', True, 1545)]
    line = lambda y: o.append(f'<path d="M10 {y}H1545" fill="none" stroke="#8AA3B6" stroke-width="2" />')
    head = lambda x, y, w, s: o.extend([f'<rect x="{x}" y="{y}" rx="8" width="{w}" height="37" fill="#DFEDFA" />', text(s, x + 14, y + 26, 21, '#000000', True, x + w - 8)])
    line(66); head(10, 77, 758, '01    U1    /    ESP32-S3R8    ·    GPIO → 功能 → 端点'); rows(o, 10, 758, [24, 147, 400], 114, GPIO, IO, 768)
    head(790, 77, 755, '02    I²C    /    7 位地址    ·    SYS_3V3 上拉'); rows(o, 790, 755, [804, 936, 1180], 114, BUS, I2C, 1545)
    head(790, 309, 755, '03    扩展器    /    左列 U3 控制    ·    右列 U16 输入'); rows(o, 790, 755, [804, 936, 1180], 346, PORT, EXP, 1545)
    o.append(text('装配    /    R65 贴 51 Ω；R66 与 PN532 备用下拉 NC 不贴；COB、LCD1 与马达另装', 795, 625, 18, NOTE, True, 1545)); line(665)
    o.append(text('启动    /    拨杆 ON 下载。OFF 时长按侧键，IO2 维持供电。VBUS_N 低时读取 U16.P6/P7，高有效。两片极性均清零。IO19 先由 USB 改为普通输入。', 11, 699, 18, FOOT, False, 1545))
    open(dst, 'w', encoding='utf-8').write(''.join(o) + '</svg>')


if __name__ == '__main__':
    main(sys.argv[1])
