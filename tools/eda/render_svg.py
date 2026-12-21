"""Render the PCB of an LCEDA Pro .epro2 / .epru log to a layered SVG (read-only).

Usage: python3 -I render_svg.py <file.epro2|file.epru> <out.svg> [--title TEXT] [--axis X_MM]

Coordinates in the log are mil, Y up, origin at the board's lower-left corner.
The SVG uses millimetres with Y flipped so the board reads as seen from the front.
"""
import os, json, math, sys, zipfile, io, argparse, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epru

MIL = 0.0254
TOP_COPPER, BOT_COPPER, TOP_SILK, BOT_SILK, MULTI = 1, 2, 3, 4, 12
KEY_PARTS = {'SW1': 'D-PAD', 'SW2': 'SELECT / START', 'SW4': 'A / B', 'LCD1': 'LCD', 'SW3': 'ROLLER (B)',
             'J2': '3.5 mm JACK (B)', 'U1': 'ESP32-S3R8', 'L3': 'ANT', 'U13': 'PN532', 'J1': 'TF (B)', 'USB1': 'USB-C (B)'}


def load_docs(path):
    if path.endswith('.epro2'):
        with zipfile.ZipFile(path) as z:
            name = [n for n in z.namelist() if n.endswith('.epru')][0]
            data = z.read(name).decode('utf-8')
        tmp = io.StringIO(data)
        return epru.load_lines(tmp)
    return epru.load(path)


def path_to_svg(p, xf):
    """Convert an LCEDA path list to SVG path data, applying xf(x, y) -> (X, Y) in mm (SVG space)."""
    if not p:
        return ''
    if isinstance(p[0], list):
        return ' '.join(path_to_svg(r, xf) for r in p)
    out = []
    i = 0
    cur = None
    cmd = None
    if p and isinstance(p[0], str):
        cmd = p[0]
    while i < len(p):
        t = p[i]
        if isinstance(t, str):
            cmd = t
            i += 1
            if cmd == 'CIRCLE':
                cx, cy, r = p[i:i + 3]; i += 3
                X, Y = xf(cx, cy); R = r * MIL
                out.append(f'M{X - R:.4f},{Y:.4f} a{R:.4f},{R:.4f} 0 1,0 {2 * R:.4f},0 a{R:.4f},{R:.4f} 0 1,0 {-2 * R:.4f},0')
                cur = None
            elif cmd == 'R':
                x, y, w, h, rot, _rnd = p[i:i + 6]; i += 6
                a = math.radians(rot or 0)
                pts = []
                for lx, ly in ((0, 0), (w, 0), (w, -h), (0, -h)):
                    pts.append(xf(x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a)))
                out.append('M' + ' L'.join(f'{X:.4f},{Y:.4f}' for X, Y in pts) + ' Z')
                cur = None
            continue
        if cur is None:
            x, y = p[i], p[i + 1]; i += 2
            cur = (x, y)
            X, Y = xf(x, y)
            out.append(f'M{X:.4f},{Y:.4f}')
            continue
        if cmd == 'ARC':
            ang, x, y = p[i:i + 3]; i += 3
            x0, y0 = cur
            chord = math.hypot(x - x0, y - y0)
            if abs(ang) < 1e-6 or chord < 1e-9:
                X, Y = xf(x, y); out.append(f'L{X:.4f},{Y:.4f}')
            else:
                r = chord / (2 * abs(math.sin(math.radians(ang) / 2))) * MIL
                large = 1 if abs(ang) > 180 else 0
                sweep = 1 if ang > 0 else 0
                X, Y = xf(x, y)
                out.append(f'A{r:.4f},{r:.4f} 0 {large},{sweep} {X:.4f},{Y:.4f}')
            cur = (x, y)
        else:  # 'L' and unknown commands: treat as line-to pairs
            x, y = p[i], p[i + 1]; i += 2
            cur = (x, y)
            X, Y = xf(x, y); out.append(f'L{X:.4f},{Y:.4f}')
    return ' '.join(out)


def pad_shape(pad, fx):
    """Return SVG path data for a footprint pad under the footprint transform fx (mil local -> SVG mm)."""
    dp = pad.get('defaultPad') or {}
    t = dp.get('padType')
    cx, cy = pad.get('centerX', 0), pad.get('centerY', 0)
    pa = math.radians(pad.get('padAngle') or 0)
    if t == 'POLYGON':
        return path_to_svg(dp.get('path'), fx)
    w, h = dp.get('width') or 0, dp.get('height') or 0
    pts = []
    if t in ('RECT', None):
        corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    else:  # OVAL / ELLIPSE approximated by a 24-gon (stadium for OVAL)
        corners = []
        if t == 'OVAL' and abs(w - h) > 1e-6:
            r = min(w, h) / 2
            L = (max(w, h) - min(w, h)) / 2
            for k in range(13):
                a = math.pi / 2 + math.pi * k / 12
                corners.append((-L + r * math.cos(a), r * math.sin(a)) if w >= h else (r * math.sin(a), -L + r * math.cos(a)))
            for k in range(13):
                a = -math.pi / 2 + math.pi * k / 12
                corners.append((L + r * math.cos(a), r * math.sin(a)) if w >= h else (r * math.sin(a), L + r * math.cos(a)))
        else:
            for k in range(24):
                a = 2 * math.pi * k / 24
                corners.append((w / 2 * math.cos(a), h / 2 * math.sin(a)))
    for lx, ly in corners:
        rx = lx * math.cos(pa) - ly * math.sin(pa)
        ry = lx * math.sin(pa) + ly * math.cos(pa)
        pts.append(fx(cx + rx, cy + ry))
    return 'M' + ' L'.join(f'{X:.4f},{Y:.4f}' for X, Y in pts) + ' Z'


def render(path, out, title='', axis=None):
    docs = load_docs(path)
    fps = {}
    for d in docs:
        if d['head'].get('docType') == 'FOOTPRINT':
            fps[d['head']['uuid']] = d
    pcb = [d for d in docs if d['head'].get('docType') == 'PCB'][0]
    comps = {}
    for hj, bj in epru.by_type(pcb, 'COMPONENT'):
        comps[hj['id']] = {**bj, 'a': {}}
    for hj, bj in epru.by_type(pcb, 'ATTR'):
        if bj.get('parentId') in comps:
            comps[bj['parentId']]['a'][bj.get('key')] = bj.get('value')
    W, H = 3370 * MIL, 2125 * MIL
    world = lambda x, y: (x * MIL, H - y * MIL)
    layers = {k: [] for k in ('outline', 'keepout', 'bot_silk', 'bot_pad', 'top_silk', 'top_pad', 'labels')}
    for hj, bj in epru.by_type(pcb, 'POLY'):
        if bj.get('polyType') == 'BOARD_OUTLINE' or bj.get('layerId') == 11:
            layers['outline'].append(path_to_svg(bj.get('path'), world))
    for c in comps.values():
        fp = fps.get(c['a'].get('Footprint'))
        if not fp or c.get('x') is None:
            continue
        bottom = c.get('layerId') == BOT_COPPER
        ang = math.radians(c.get('angle') or 0)
        ox, oy = c['x'], c['y']

        def fx(lx, ly, ang=ang, ox=ox, oy=oy, bottom=bottom):
            if bottom:
                ly = -ly
            gx = ox + lx * math.cos(ang) - ly * math.sin(ang)
            gy = oy + lx * math.sin(ang) + ly * math.cos(ang)
            return world(gx, gy)
        for hj, bj in epru.by_type(fp, 'PAD'):
            if bj.get('layerId') in (TOP_COPPER, MULTI):
                layers['bot_pad' if bottom else 'top_pad'].append(pad_shape(bj, fx))
        for hj, bj in epru.by_type(fp, 'POLY'):
            if bj.get('layerId') == TOP_SILK:
                layers['bot_silk' if bottom else 'top_silk'].append(path_to_svg(bj.get('path'), fx))
        for hj, bj in epru.by_type(fp, 'REGION'):
            if 'COMPONENT' in (bj.get('prohibitType') or []) and not bottom:
                layers['keepout'].append(path_to_svg(bj.get('path'), fx))
        des = c['a'].get('Designator')
        if des in KEY_PARTS:
            X, Y = world(ox, oy)
            layers['labels'].append((X, Y, des, KEY_PARTS[des], bottom))
    pad = 6
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad - 7} {W + 2 * pad} {H + 2 * pad + 7}" width="{(W + 2 * pad) * 12:.0f}" height="{(H + 2 * pad + 7) * 12:.0f}" font-family="Helvetica, Arial, sans-serif">',
           f'<rect x="{-pad}" y="{-pad - 7}" width="{W + 2 * pad}" height="{H + 2 * pad + 7}" fill="#0f1720"/>']
    svg.append(f'<g id="outline"><path d="{" ".join(layers["outline"])}" fill="#16324a" stroke="#9fb3c8" stroke-width="0.2"/></g>')
    svg.append(f'<g id="bottom" opacity="0.55"><path d="{" ".join(layers["bot_silk"])}" fill="none" stroke="#5aa0ff" stroke-width="0.12"/>'
               f'<path d="{" ".join(layers["bot_pad"])}" fill="#2f6fd6" stroke="none"/></g>')
    svg.append(f'<g id="keepout"><path d="{" ".join(layers["keepout"])}" fill="#3ddc97" fill-opacity="0.10" stroke="#3ddc97" stroke-width="0.12" stroke-dasharray="0.6 0.4"/></g>')
    svg.append(f'<g id="top"><path d="{" ".join(layers["top_silk"])}" fill="none" stroke="#f2c94c" stroke-width="0.12"/>'
               f'<path d="{" ".join(layers["top_pad"])}" fill="#e5533d" stroke="none"/></g>')
    if axis is not None:
        svg.append(f'<line x1="{axis}" y1="-2" x2="{axis}" y2="{H + 2}" stroke="#ffffff" stroke-width="0.12" stroke-dasharray="1 0.6"/>'
                   f'<text x="{axis + 0.6}" y="-0.6" fill="#ffffff" font-size="1.6">X = {axis:.3f} mm</text>')
    for X, Y, des, lab, bottom in layers['labels']:
        col = '#9cc3ff' if bottom else '#ffffff'
        svg.append(f'<circle cx="{X:.3f}" cy="{Y:.3f}" r="0.45" fill="{col}"/>'
                   f'<text x="{X + 0.8:.3f}" y="{Y - 0.8:.3f}" fill="{col}" font-size="1.5" font-weight="bold">{html.escape(des)} · {html.escape(lab)}</text>')
    svg.append(f'<text x="0" y="{-pad - 2.6}" fill="#e6edf3" font-size="2.4" font-weight="bold">{html.escape(title)}</text>')
    svg.append(f'<text x="0" y="{-pad + 0.2}" fill="#9fb3c8" font-size="1.4">Front view · red: top pads · blue: bottom pads (X-ray) · yellow: top silkscreen · green: top keep-out · units mm, origin lower-left</text>')
    svg.append('</svg>')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('\n'.join(svg))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--title', default='')
    ap.add_argument('--axis', type=float, default=None)
    a = ap.parse_args()
    render(a.src, a.out, a.title, a.axis)
