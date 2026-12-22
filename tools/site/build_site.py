"""Build the project site (GitHub Pages) from the revisions listed in site/revisions.json.

For every revision the script renders front and back SVG views of the board with tools/eda/plot.py,
writes a per-component data file for the viewer, copies the downloadable files and records their
size and SHA-256. The pages themselves are generated from the templates in site/templates.

Usage: python3 tools/site/build_site.py [--out build/site]
"""
import argparse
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


def copy_downloads(rev, out):
    files = []
    for d in rev.get('downloads', []):
        src = os.path.join(ROOT, d['path'])
        name = d.get('name') or os.path.basename(src)
        dst = os.path.join(out, 'downloads', name)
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


def drc_rows(drc):
    notes = drc.get('notes', {})
    rows = []
    for rule, n in drc['counts'].items():
        rows.append(f'<tr><td>{esc(rule)}</td><td class="num">{n}</td><td>{esc(notes.get(rule, ""))}</td></tr>')
    return '\n'.join(rows)


def history(revs):
    out = []
    for rev in revs:
        out.append(f'<div class="version"><b>{esc(rev["label"])}</b> <span class="muted">· {esc(rev["date"])}</span>'
                   f'<p>{rev["summary_html"]}</p></div>')
    return '\n'.join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'build', 'site'))
    a = ap.parse_args()
    manifest = json.load(open(os.path.join(SITE, 'revisions.json'), encoding='utf-8'))
    out = a.out
    if os.path.isdir(out):
        # keep '.git' so that a gh-pages worktree can be used as the output directory
        for name in os.listdir(out):
            if name == '.git':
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
    for rev in manifest['revisions']:
        if rev.get('viewer', True) and rev.get('epro2'):
            data = revision_data(rev, out)
            rev['stats'] = {k: data[k] for k in ('count', 'top', 'bottom')}
            if rev.get('model3d'):
                model3d.build(rev['id'], os.path.join(ROOT, rev['epro2']),
                              os.path.join(ROOT, rev['zones']) if rev.get('zones') else None, os.path.join(out, 'boards'))
            viewer.append({'id': rev['id'], 'label': rev['label'], 'axis': rev.get('axis'), **rev['stats']})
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
        'DOWNLOADS': download_cards(manifest['revisions']),
        'HISTORY': history(manifest['revisions']),
        'VIEWER_JSON': esc(json.dumps(viewer, ensure_ascii=False)),
        'BUILT': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
        'COMMIT': esc(os.environ.get('SITE_COMMIT', 'working tree')),
    }
    for page in ('index.html', 'parts.html', 'audit.html'):
        with open(os.path.join(out, page), 'w', encoding='utf-8') as f:
            f.write(render_template(page, ctx))
    with open(os.path.join(out, '.nojekyll'), 'w') as f:
        f.write('')
    sums = [f"{f['sha256']}  {f['name']}" for r in manifest['revisions'] for f in r['files']]
    with open(os.path.join(out, 'downloads', 'SHA256SUMS'), 'w') as f:
        f.write('\n'.join(sums) + '\n')
    print(json.dumps({'out': out, 'revisions': [r['id'] for r in manifest['revisions']],
                      'files': sum(len(r['files']) for r in manifest['revisions'])}))


if __name__ == '__main__':
    main()
