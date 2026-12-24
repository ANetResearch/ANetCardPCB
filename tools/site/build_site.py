"""Build the project site (GitHub Pages) from the revisions listed in site/revisions.json.

For every revision the script renders front and back SVG views of the board with tools/eda/plot.py,
writes a per-component data file for the viewer, copies the downloadable files and records their
size and SHA-256. The pages themselves are generated from the templates in site/templates.

Usage: python3 tools/site/build_site.py [--out build/site]
"""
import argparse
import concurrent.futures as cf
import csv
import datetime
import hashlib
import html
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import layout  # noqa: E402
import plot  # noqa: E402
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model3d  # noqa: E402
from geom import TOP  # noqa: E402

SITE = os.path.join(ROOT, 'site')
REPO_URL = 'https://github.com/ANetResearch/ANetCardPCB'


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def human(n):
    for unit in ('B', 'KB', 'MB', 'GB'):
        if n < 1024 or unit == 'GB':
            return f'{n:.0f} {unit}' if unit == 'B' else f'{n:.1f} {unit}'
        n /= 1024.0


def load_moves(path):
    if not path:
        return {}
    with open(os.path.join(ROOT, path), encoding='utf-8') as f:
        return {r['designator']: r for r in csv.DictReader(f)}


def revision_data(rev, out):
    """Render the views of one revision and return its component table and statistics."""
    src = os.path.join(ROOT, rev['epro2'])
    board = geom.Board(src)
    zones = layout.load_zones(os.path.join(ROOT, rev['zones'])) if rev.get('zones') else ()
    axis = rev.get('axis')
    for view in ('front', 'back'):
        svg = plot.render(board, None, zones, None, '', axis, view, (), None, background=False)
        with open(os.path.join(out, 'boards', f"{rev['id']}-{view}.svg"), 'w', encoding='utf-8') as f:
            f.write(svg)
    moves = load_moves(rev.get('moves'))
    parts = []
    for des, comp in sorted(board.comps.items(), key=lambda kv: natural(kv[0])):
        info = comp.part_info()
        m = moves.get(des)
        row = {
            'des': des, 'fp': comp.fp.title, 'side': 'T' if comp.layer == TOP else 'B',
            'x': round(comp.x, 3), 'y': round(comp.y, 3), 'rot': round(comp.angle % 360, 2),
            'device': info['device'], 'value': info['value'], 'mpn': info['mpn'], 'lcsc': info['lcsc'],
            'mfr': info['manufacturer'],
        }
        if m:
            # columns of the previous position are prefixed with that revision (r13_x, r15_x, ...)
            pre = next(k[:-2] for k in m if k.endswith('_x') and k != 'x')
            row['moved'] = float(m['moved_mm'])
            row['kind'] = m['reason'] if m['reason'] in ('legalised', 'banded', 'cluster') else 'anchor'
            row['reason'] = '' if row['kind'] != 'anchor' else m['reason']
            row['from'] = [float(m[pre + '_x']), float(m[pre + '_y']), m[pre + '_side']]
        parts.append(row)
    with open(os.path.join(out, 'boards', f"{rev['id']}.json"), 'w', encoding='utf-8') as f:
        json.dump({'id': rev['id'], 'label': rev['label'], 'parts': parts}, f, ensure_ascii=False, separators=(',', ':'))
    top = sum(1 for p in parts if p['side'] == 'T')
    return {'parts': parts, 'count': len(parts), 'top': top, 'bottom': len(parts) - top,
            'bounds': board.bounds()}


def natural(des):
    head = des.rstrip('0123456789')
    tail = des[len(head):]
    return (head, int(tail) if tail else -1, des)


def render_revision(rev, out):
    """Views, component table and 3D data of one revision; None when it has no project file."""
    if not (rev.get('viewer', True) and rev.get('epro2')):
        return None
    data = revision_data(rev, out)
    if rev.get('model3d'):
        model3d.build(rev['id'], os.path.join(ROOT, rev['epro2']),
                      os.path.join(ROOT, rev['zones']) if rev.get('zones') else None, os.path.join(out, 'boards'))
    return {k: data[k] for k in ('count', 'top', 'bottom')}


def copy_downloads(rev, out):
    files = []
    for d in rev.get('downloads', []):
        src = os.path.join(ROOT, d['path'])
        name = d.get('name') or os.path.basename(src)
        if d.get('kind') != 'project' and rev['id'] not in name.lower():      # every revision has a routes.json: the name says which one it is
            name = '-{}'.format(rev['id']).join(os.path.splitext(name))
        dst = os.path.join(out, 'downloads', name)
        if os.path.exists(dst):
            raise SystemExit(f'two downloads have the name {name}')
        shutil.copyfile(src, dst)
        files.append({'label': d['label'], 'name': name, 'href': f'downloads/{name}', 'size': os.path.getsize(dst),
                      'human': human(os.path.getsize(dst)), 'sha256': sha256(dst), 'kind': d.get('kind', 'file'),
                      'note': d.get('note', '')})
    return files


def render_template(name, ctx):
    with open(os.path.join(SITE, 'templates', name), encoding='utf-8') as f:
        s = f.read()
    for k, v in ctx.items():
        s = s.replace('{{' + k + '}}', v)
    if '{{' in s:
        start = s.index('{{')
        raise SystemExit(f'unfilled placeholder in {name}: {s[start:start + 40]}')
    return s


def esc(s):
    return html.escape(str(s), quote=True)


def span(first, last):
    """'R26 至 R15', and without the second space before a Chinese label."""
    return esc(f'{first} 至{" " if last[:1].isascii() else ""}{last}')


def download_cards(revs):
    out = []
    files = [(rev, f) for rev in revs for f in rev['files']]
    files.sort(key=lambda rf: (rf[1]['kind'] != 'project', revs.index(rf[0])))
    for rev, f in files:
        if True:
            primary = f['kind'] == 'project' and rev.get('status') == 'current'
            out.append(
                f'<article class="dl{" primary" if primary else ""}">'
                f'<div class="dl-head"><span class="pill{" ok" if rev.get("status") == "current" else ""}">{esc(rev["label"])}</span>'
                f'<span class="dl-kind">{esc(f["label"])}</span></div>'
                f'<h3><a href="{esc(f["href"])}" download>{esc(f["name"])}</a></h3>'
                f'<p class="desc">{esc(f["note"])}</p>'
                f'<dl class="kv"><div><dt>大小</dt><dd>{esc(f["human"])}</dd></div>'
                f'<div><dt>日期</dt><dd>{esc(rev["date"])}</dd></div></dl>'
                f'<p class="hash"><span>SHA-256</span><code>{esc(f["sha256"])}</code></p>'
                f'<a class="btn{" red" if primary else ""}" href="{esc(f["href"])}" download>下载</a>'
                '</article>')
    return '\n'.join(out)


def download_list(revs, older=''):
    """The current revision: its project file as a card, its other files in a table. All earlier revisions: one folded table."""
    now = next(r for r in revs if r.get('status') == 'current')
    link = lambda f, text: f'<a href="{esc(f["href"])}" download>{esc(text)}</a>'  # noqa: E731
    split = lambda r: ([f for f in r['files'] if f['kind'] == 'project'], [f for f in r['files'] if f['kind'] != 'project'])  # noqa: E731
    (main_file,), rest = split(now)
    out = [f'<article class="dl primary wide"><div><div class="dl-head"><span class="pill ok">{esc(now["label"])}</span>'
           f'<span class="dl-kind">{esc(main_file["label"])} · {esc(main_file["human"])} · {esc(now["date"])}</span></div>'
           f'<h3>{link(main_file, main_file["name"])}</h3><p class="desc">{esc(main_file["note"])}</p>'
           f'<p class="hash"><span>SHA-256</span><code>{esc(main_file["sha256"])}</code></p></div>'
           f'<a class="btn red" href="{esc(main_file["href"])}" download>下载工程</a></article>',
           '<div class="tablewrap"><table class="files"><thead><tr><th>' + esc(now['label']) + ' 的其他文件</th><th>内容</th><th class="num">大小</th></tr></thead><tbody>']
    out += [f'<tr><td>{link(f, f["name"])}</td><td><b>{esc(f["label"])}</b>{esc(f["note"])}</td><td class="num">{esc(f["human"])}</td></tr>' for f in rest]
    old = [r for r in revs if r is not now and r['files']]
    out.append('</tbody></table></div>'
               f'<details class="old"><summary>历次修订的文件 <span>{span(old[0]["label"], old[-1]["label"])}，{sum(len(r["files"]) for r in old)} 个文件，供比对</span></summary>'
               f'<div><p class="note">{esc(older)}</p><div class="tablewrap"><table class="files"><thead><tr><th>修订</th><th>工程文件</th><th>数据与检查</th></tr></thead><tbody>')
    for r in old:
        p, data = split(r)
        out.append(f'<tr><td>{esc(r["label"])}<small>{esc(r["date"])}</small></td>'
                   f'<td>{"".join(link(f, f["name"]) + " <i>" + esc(f["human"]) + "</i><small>" + esc(f["note"]) + "</small>" for f in p)}</td>'
                   f'<td class="links">{"".join(link(f, f["label"]) for f in data)}</td></tr>')
    out.append('</tbody></table></div></div></details>')
    return '\n'.join(out)


def case_checks(d, fit, second):
    """Rows of the fit table, from enclosure/<id>/reports/fit.json and sculta.json."""
    reps = fit['configurations']
    first, P = reps[0], d['params']
    g = first['gaps']
    low = lambda key: min(r['gaps'][key] for r in reps if key in r['gaps'])  # noqa: E731
    fronts = [(v, k) for r in reps for v, k in r['gaps'].get('front', [])]
    rear = sorted(x for r in reps for x in r['gaps'].get('rear', []))
    hits = sum(len(r['interference']) for r in reps)
    blocked = sum(p['max_overlap'] > 0.02 for r in reps for p in r['paths'])
    crossed = sum(bool(w['overlap']) for r in reps for w in r['wires'])
    lcd = min(v for v, k in fronts if k == 'LCD1')
    rest = min((v, k) for v, k in fronts if k != 'LCD1')
    ok = all(c['ok'] for c in second['clearance'].values()) and set(second['paths'].values()) == {'clear'}
    cell = -1.6 - P['battery_tape'] - P['battery'][2]
    rows = [
        ('零件干涉', f'{hits} 处', f'{len(reps)} 种配置：5 种机身与 3 套按键（“全景”不配 GBA 键），另加 3 种发光符号与 1 种屏幕开口；UV 打印的 6 种外观与“经典”零件相同，不重复计算'),
        ('装配路径', '全部通过' if not blocked else f'{blocked} 处受阻', f"{len(first['paths'])} 个装入动作逐点检查；主板按“斜插、推向滚轮侧、放平”的实际路径检查"),
        ('线束', '无穿模' if not crossed else f'{crossed} 处干涉', f"{len(first['wires'])} 根导线按走线路径检查"),
        ('机身与正面器件', f'{rest[0]:.2f} mm', f'最小间隙，位于 {rest[1]}；屏幕模组上方另留 {lcd:.2f} mm 压缩泡棉'),
        ('B 面与背面器件', f'{rear[0][0]:.2f} mm', f'最小间隙，位于 {rear[0][1]}'),
        ('电池与 B 面', f"{cell - P['recess']['z']:.2f} mm", f"读卡线圈占用后剩余 {g['coil / rear']:.2f} mm；灯丝距电池 {low('filament / battery'):.2f} mm"),
        ('接口', f"USB {g['usb / front']:.2f} mm，耳机 {g['jack / front']:.2f} mm", '插座外壳与开口的单边间隙'),
        ('键帽与拨钮', f"{min(low('dpad / front'), low('cap-a / front'), low('cap-b / front')):.2f} mm，{g['slider / front']:.2f} mm", '三套键帽、电源拨钮与机身的最小间隙'),
        ('独立复核', '一致' if ok else '有差异', f"Sculta 网格引擎检查 {len(second['solids'])} 个实体、{len(second['clearance'])} 组间隙与 {len(second['paths'])} 条直线装入路径"),
    ]
    return '\n'.join(f'<tr><td>{esc(a)}</td><td>{esc(b)}</td><td>{esc(c)}</td></tr>' for a, b, c in rows)


LOOKS = [       # style, colours, name, inspiration, process
    ('classic', 'warm', '经典', '四宫格参考图', '无需打印图案'), ('stripe', 'sand', '色带', '七十年代电子产品的平行色带', 'UV 打印'),
    ('dots', 'indigo', '网点', '漫画半调网点', 'UV 打印'), ('split', 'sage', '斜切', '左上角斜边的延伸', 'UV 打印'),
    ('gauge', 'warm', '刻度', '功能主义的刻度与标识', 'UV 打印'), ('trace', 'anet', '走线', '主板的走线与过孔', 'UV 打印'),
    ('panel', 'warm', '拼色', '参考图 ref01', 'UV 打印'), ('ribs', 'mist', '竖槽', '铝制旅行箱', '模具或 3D 打印成型'),
    ('pebble', 'lemon', '圆润', '河滩上的鹅卵石', '模具或 3D 打印成型'), ('cockpit', 'duo', '座舱', '参考图与 45° 切角', '整片面板'),
    ('full', 'warm', '全景', '整面深色镜片', '整片面板')]


def look_cards():
    return '\n'.join(f'      <a class="look" href="#style={s}&amp;cmf={c}" data-look="style={s}&amp;cmf={c}"><img src="style-{s}.jpg" width="640" height="410" loading="lazy" alt="{esc(n)}"><b>{esc(n)}</b><span>{esc(i)}</span><em>{esc(p)}</em></a>'
                     for s, c, n, i, p in LOOKS)


def build_case(case, out):
    """Copy the enclosure data and return the template values."""
    src = os.path.join(ROOT, case['dir'])
    os.makedirs(os.path.join(out, 'enclosure'), exist_ok=True)
    for n in sorted(os.listdir(os.path.join(src, 'web'))):
        shutil.copyfile(os.path.join(src, 'web', n), os.path.join(out, 'enclosure', n))
    d = json.load(open(os.path.join(src, 'web', case['id'] + '.json'), encoding='utf-8'))
    fit = json.load(open(os.path.join(src, 'reports', 'fit.json'), encoding='utf-8'))
    second = json.load(open(os.path.join(src, 'reports', 'sculta.json'), encoding='utf-8'))
    case['files'] = copy_downloads(case, out)
    P = d['params']
    W, H = d['data']['size']
    o = 2 * (P['gap'] + P['wall'])
    return {
        'CASE_ID': esc(case['id']), 'CASE_LABEL': esc(case['label']), 'CASE_BOARD': esc(case['board']), 'CASE_BOARD_LABEL': esc(case['board'].upper()),
        'CASE_SIZE': f'{W + o:.1f} × {H + o:.1f}', 'CASE_THICK': f"{P['front_out'] - P['rear_out']:.1f}",
        'CASE_THICK_KEYS': f"{P['ab_top'] - P['rear_out']:.1f}", 'CASE_THICK_SP': f"{P['cap_rest'] + P['sp_ab']['h'] - P['rear_out']:.1f}", 'CASE_THICK_AGB': f"{P['agb_ab_top'] - P['rear_out']:.1f}", 'CASE_STEPS100': str(len(d['steps']) * 100),
        'CASE_LOOKS': look_cards(), 'CASE_CHECKS': case_checks(d, fit, second), 'CASE_DOWNLOADS': download_cards([case]),
    }


def drc_rows(drc):
    notes = drc.get('notes', {})
    rows = []
    for rule, n in drc['counts'].items():
        rows.append(f'<tr><td>{esc(rule)}</td><td class="num">{n}</td><td>{esc(notes.get(rule, ""))}</td></tr>')
    return '\n'.join(rows)


def history(revs, shown=3):
    out = [f'<div class="version"><b>{esc(rev["label"])}</b> <span class="muted">· {esc(rev["date"])}</span>'
           f'<p>{rev["summary_html"]}</p></div>' for rev in revs]
    if len(out) > shown:
        out.insert(shown, f'<details class="old"><summary>更早的修订 <span>{span(revs[shown]["label"], revs[-1]["label"])}</span></summary>')
        out.append('</details>')
    return '\n'.join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'build', 'site'))
    a = ap.parse_args()
    manifest = json.load(open(os.path.join(SITE, 'revisions.json'), encoding='utf-8'))
    out = a.out
    if os.path.isdir(out):
        # keep '.git' so that a gh-pages worktree can be used as the output directory, and the two sites built elsewhere:
        # launch/ (launch/page/build.py) and card/ (launch/site/build.mjs)
        for name in os.listdir(out):
            if name in ('.git', '.nojekyll', 'launch', 'card'):
                continue
            path = os.path.join(out, name)
            if os.path.isdir(path) and not os.path.islink(path):
                shutil.rmtree(path)
            else:
                os.remove(path)
    shutil.copytree(os.path.join(SITE, 'static'), out, dirs_exist_ok=True)
    os.makedirs(os.path.join(out, 'boards'))
    os.makedirs(os.path.join(out, 'downloads'))
    viewer = []
    revs = manifest['revisions']
    with cf.ProcessPoolExecutor(min(6, os.cpu_count() or 1)) as ex:      # one process per revision
        stats = list(ex.map(render_revision, revs, [out] * len(revs)))
    for rev, st in zip(revs, stats):
        if st:
            rev['stats'] = st
            viewer.append({'id': rev['id'], 'label': rev['label'], 'axis': rev.get('axis'), **st})
        rev['files'] = copy_downloads(rev, out)
    current = next(r for r in manifest['revisions'] if r.get('status') == 'current')
    shot = ''
    if current.get('screenshot'):
        name = f"{current['id']}-editor.png"
        shutil.copyfile(os.path.join(ROOT, current['screenshot']), os.path.join(out, 'boards', name))
        shot = (f'<figure class="shot-ed"><img src="boards/{name}" alt="{esc(current["label"])} 在编辑器中的截图" loading="lazy">'
                f'<figcaption>嘉立创EDA专业版无头会话中的 {esc(current["label"])}：器件已就位，蓝色细线为待布线的连接。</figcaption></figure>')
    drc = json.load(open(os.path.join(ROOT, current['drc']), encoding='utf-8'))
    primary = next(f for f in current['files'] if f['kind'] == 'project')
    ctx = {
        'REPO': REPO_URL,
        'CURRENT_LABEL': esc(current['label']),
        'CURRENT_ID': esc(current['id']),
        'VIEWER_TOGGLE': ''.join('<button data-rev="%s"%s>%s</button>' % (esc(v['id']), ' class="on"' if i == 0 else '', esc(v['label']))
                                 for i, v in enumerate(viewer)),
        'CURRENT_DATE': esc(current['date']),
        'PRIMARY_HREF': esc(primary['href']),
        'PRIMARY_NAME': esc(primary['name']),
        'PRIMARY_SIZE': esc(primary['human']),
        'PRIMARY_SHA': esc(primary['sha256']),
        'COUNT': str(current['stats']['count']),
        'TOP': str(current['stats']['top']),
        'BOTTOM': str(current['stats']['bottom']),
        'DRC_TOTAL': str(drc['total']),
        'DRC_PLACEMENT': str(drc['total'] - drc['counts'].get('Common', 0)),
        'DRC_ROWS': drc_rows(drc),
        'SCREENSHOT': shot,
        'DOWNLOADS': download_list(manifest['revisions'], manifest['older_note']),
        'HISTORY': history(manifest['revisions']),
        'VIEWER_JSON': esc(json.dumps(viewer, ensure_ascii=False)),
        'BUILT': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
        'COMMIT': esc(os.environ.get('SITE_COMMIT', 'working tree')),
    }
    case = next(c for c in manifest['cases'] if c.get('status') == 'current')
    ctx.update(build_case(case, out))
    for page in ('index.html', 'enclosure.html', 'parts.html', 'audit.html'):
        with open(os.path.join(out, page), 'w', encoding='utf-8') as f:
            f.write(render_template(page, ctx))
    with open(os.path.join(out, '.nojekyll'), 'w') as f:
        f.write('')
    sums = [f"{f['sha256']}  {f['name']}" for r in manifest['revisions'] + [case] for f in r['files']]
    with open(os.path.join(out, 'downloads', 'SHA256SUMS'), 'w') as f:
        f.write('\n'.join(sums) + '\n')
    print(json.dumps({'out': out, 'revisions': [r['id'] for r in manifest['revisions']],
                      'files': sum(len(r['files']) for r in manifest['revisions'])}))


if __name__ == '__main__':
    main()
