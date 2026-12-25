"""Markdown of the plan to HTML: headings, paragraphs, lists, tables, quotes, code, bold, addresses. Written for ../plan/plan.*.md only.

Names in `code` become links into the page: texts of the copy library, films, pictures, and files of the repository.
"""
import collections
import html
import os
import re

LAUNCH = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Doc = collections.namedtuple('Doc', 'html chapters')


def target(name, ids, tree):
    """Where a name in code style leads, or None."""
    if ids:
        if name in ids['copy']:
            return f'#copy/{name}', ''
        if re.fullmatch(r'[a-z0-9-]{4,}', name):
            if any(i.startswith(name + '-') for i in ids['films']):
                return f'#films/{name}', ''
            if any(i.startswith(name + '-') for i in ids['posters']):
                return f'#posters/{name}', ''
    m = re.fullmatch(r'(?:launch/)?((?:plan|copy|brief|posters|studio|media|page)/[\w./-]+)', name)
    if m and '*' not in name and '<' not in name and os.path.exists(os.path.join(LAUNCH, m[1])):       # a folder that is filled later (media/photos/) gets no link yet
        return tree + m[1], ''
    return None


def smart(s, before=''):
    """Typographic quotation marks and apostrophes for English text; before: the character in front of s."""
    out = []
    for n, c in enumerate(s):
        if c in '"\'':
            opens = not re.match(r'[^\s(\[/–—“‘]', s[n - 1] if n else before)
            c = ('“' if opens else '”') if c == '"' else ('‘' if opens and not re.match(r"'\d\ds?\b", s[n:]) else '’')
        out.append(c)
    return ''.join(out)


def inline(s, ids, tree):
    """One line of text: code, bold, addresses, and <br> in the cells of tables. Everything else is escaped."""
    out, before = [], ''
    for part in re.split(r'(`[^`]+`|<https?://[^>\s]+>)', s):
        if ids and ids.get('lang') == 'en' and part[:1] not in ('`', '<'):
            part = smart(part, before)
        before = part[-1:] or before
        if part.startswith('`') and part.endswith('`') and len(part) > 2:
            t = target(part[1:-1], ids, tree)
            code = f'<code>{html.escape(part[1:-1])}</code>'
            out.append(f'<a href="{html.escape(t[0])}">{code}</a>' if t else code)
        elif re.fullmatch(r'<https?://[^>\s]+>', part):
            u = part[1:-1]
            short = re.sub(r'^https?://(www\.)?', '', u).rstrip('/')
            out.append(f'<a class="far" href="{html.escape(u)}">{html.escape(short.split("/")[0])}</a>')
        else:
            p = re.sub(r'&lt;br ?/?&gt;', '<br>', html.escape(part, quote=False))
            p = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', p)
            if ids and ids.get('sections'):
                p = re.sub(r'(第 |[Ss]ections? )(\d+(?:\.\d+)?)(?=[^\d.]|\.\D|\.$|$)', lambda m: f'{m[1]}<a href="#plan/{m[2]}">{m[2]}</a>' if m[2] in ids['sections'] and (m[1] != '第 ' or p[m.end():m.end() + 2] == ' 节') else m[0], p)
            if ids:
                p = re.sub(r'(?<![\w/`-])((?:zh|en)-[a-z0-9]+-\d\d)(?![\w-])', lambda m: f'<a href="#copy/{m[1]}">{m[1]}</a>' if m[1] in ids['copy'] else m[1], p)
            out.append(p)
    return ''.join(out)


def blocks(lines, ids, tree):
    """The body of a chapter."""
    out, i = [], 0
    run = lambda s: inline(s, ids, tree)  # noqa: E731
    join = lambda a: re.sub(r'(?<=[\u3000-\uffef]) (?=[\u3000-\uffef])', '', ' '.join(x.strip() for x in a))  # noqa: E731
    while i < len(lines):
        s = lines[i]
        if not s.strip() or s.startswith('<!--') or re.fullmatch(r'-{3,}\s*', s):
            i += 1
        elif s.startswith('```'):
            j = i + 1
            while j < len(lines) and not lines[j].startswith('```'):
                j += 1
            out.append('<pre>' + html.escape('\n'.join(lines[i + 1:j])) + '</pre>')
            i = j + 1
        elif m := re.match(r'(#{3,5}) (.*)', s):
            n = re.match(r'(\d+\.\d+)\s+(.*)', m[2])
            level = min(6, len(m[1]) + 1)
            out.append(f'<h{level} id="plan-{n[1].replace(".", "-")}"><span class="no">{n[1]}</span> {run(n[2])}</h{level}>' if n else f'<h{level}>{run(m[2])}</h{level}>')
            i += 1
        elif s.startswith('|'):
            j = i
            while j < len(lines) and lines[j].startswith('|'):
                j += 1
            rows = [[c.strip() for c in x.strip().strip('|').split('|')] for x in lines[i:j]]
            head, body = rows[0], rows[2:]
            t = ''.join(f'<th scope="col">{run(c)}</th>' for c in head)
            b = ''.join('<tr>' + ''.join(f'<td>{run(c)}</td>' for c in r) + '</tr>' for r in body)
            out.append(f'<div class="tb c{len(head)}"><table><thead><tr>{t}</tr></thead><tbody>{b}</tbody></table></div>')
            i = j
        elif s.startswith('>'):
            j = i
            while j < len(lines) and lines[j].startswith('>'):
                j += 1
            out.append('<blockquote><p>' + run(join(x[1:] for x in lines[i:j])) + '</p></blockquote>')
            i = j
        elif re.match(r'(- |\d+\. )', s):
            tag = 'ul' if s.startswith('- ') else 'ol'
            items, j = [], i
            while j < len(lines):
                if re.match(r'- ' if tag == 'ul' else r'\d+\. ', lines[j]):
                    items.append([re.sub(r'^(- |\d+\. )', '', lines[j])])
                elif lines[j].startswith(' ') and lines[j].strip() and items:
                    items[-1].append(lines[j])
                elif not lines[j].strip() and j + 1 < len(lines) and re.match(r'- ' if tag == 'ul' else r'\d+\. ', lines[j + 1]):
                    pass
                else:
                    break
                j += 1
            out.append(f'<{tag}>' + ''.join(f'<li>{run(join(x))}</li>' for x in items) + f'</{tag}>')
            i = j
        else:
            j = i
            while j < len(lines) and lines[j].strip() and not re.match(r'(\||#|>|```|<!--|- |\d+\. )', lines[j]):
                j += 1
            j = max(j, i + 1)
            out.append('<p>' + run(join(lines[i:j])) + '</p>')
            i = j
    return '\n'.join(out)


def plan(src, ids, tree):
    """The whole plan: one section per chapter, and the list of chapters for the contents."""
    ids = dict(ids, sections=set(re.findall(r'(?m)^#{2,3} (\d+(?:\.\d+)?)\.? ', src)))
    parts = re.split(r'(?m)^## ', src)
    first = parts[0].strip().split('\n')
    title = re.sub(r'^# ', '', first[0])
    out = [f'<header class="cover"><h3>{html.escape(title)}</h3>{blocks(first[1:], ids, tree)}</header>']
    chapters = []
    for p in parts[1:]:
        head, _, body = p.partition('\n')
        m = re.match(r'(\d+)\.\s+(.*)', head) or re.match(r'(?:附录|Appendix) ([A-Z])[：:.]?\s*(.*)', head)
        no, name = (m[1], m[2]) if m else ('', head)
        name = re.sub(r'[（(](?:由|generated|from|rendered)[^）)]*[）)]\s*$', '', name).strip()
        name = name[:1].upper() + name[1:]
        i = no.lower() or f'x{len(chapters)}'
        chapters.append(dict(id=i, no=no, title=name))
        out.append(f'<section class="ch" id="plan-{i}" data-ch="{i}"><h3><span class="pix">{no}</span> {inline(name, ids, tree)}</h3>\n{blocks(body.split(chr(10)), ids, tree)}</section>')
    return Doc('\n'.join(out), chapters)
