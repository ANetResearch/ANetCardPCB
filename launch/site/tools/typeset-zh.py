#!/usr/bin/env python3
"""The rules of Chinese setting for the copy of the Chinese page: run it after every change of a text in src/copy/*zh.json.

    python3 tools/typeset-zh.py            sets the hard spaces and reports what is against the rules (exit code 1)
    python3 tools/typeset-zh.py --check    only reports; says also where a hard space is missing

Set: U+00A0 between a number, a key or a short Latin word and the Chinese character it belongs to ("14 天", "按住 A"), U+2011 in "Wi-Fi".
Reported: no space between Chinese and Latin letters or figures; a space beside a full-width mark; half-width marks, straight quotes or three dots in
Chinese; exclamation marks; the reader addressed as 你.
"""
import json
import os
import re
import sys

COPY = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'copy')
FILES = ('zh', 'meta-zh', 'privacy-zh', 'mail-zh')
H, NB, HY = r'[\u4e00-\u9fff]', '\u00a0', '\u2011'
FIGURES = {'n', 'count', 'left', 'time', 'days', 'code', 'email', 'seconds'}          # what stands in for a placeholder: a figure for these, a character for the others
OWN = ('gesture.page.meta', '.lea.')          # the display writes 3月12日 as the software of the card does; friends say 你 to each other
RULES = (
    (rf'{H}[A-Za-z0-9]|[A-Za-z0-9]{H}', 'no space between Chinese and Latin'),
    (r'[，。、；：？！”）》」][ \u00a0]|[ \u00a0][，。、；：？！（《“「]', 'space beside a full-width mark'),
    (rf'{H}[,;:!?]|[,;:!?]{H}', 'half-width mark'),
    (r'\.\.\.', 'three dots, not an ellipsis'),
    (r'"|\'', 'straight quotes'),
    (r'  ', 'two spaces'),
    (r'[！!]', 'exclamation mark'),
    (r'你(?!最好)', 'the reader is not addressed'),
)


def hard(s):
    s = s.replace('Wi-Fi', f'Wi{HY}Fi').replace('{days} 天', f'{{days}}{NB}天')
    s = re.sub(rf'({H}) ([AB])(?![A-Za-z0-9])', rf'\1{NB}\2', s)          # 按住 A
    s = re.sub(rf'(?<![A-Za-z0-9])([AB]) ({H})', rf'\1{NB}\2', s)          # A 键
    s = re.sub(rf'(?<![A-Za-z])([\d.:]+) ({H})', rf'\1{NB}\2', s)          # 14 天
    s = re.sub(r'(第) (\d)', rf'\1{NB}\2', s)          # 第 2 版
    s = re.sub(rf'(?<![A-Za-z])(TF|IP|MB|Wi{HY}Fi) ({H})', rf'\1{NB}\2', s)
    return re.sub(r'(\d) (MB)\b', rf'\1{NB}\2', s)


def each(o, f):
    return {k: each(v, f) for k, v in o.items()} if isinstance(o, dict) else [each(v, f) for v in o] if isinstance(o, list) else f(o)


def leaves(o, at=''):
    for k, v in (o.items() if isinstance(o, dict) else enumerate(o)):
        yield from leaves(v, f'{at}{k}.') if isinstance(v, (dict, list)) else [(f'{at}{k}', v)]


def main():
    check, said = '--check' in sys.argv, 0
    for f in FILES:
        path = os.path.join(COPY, f + '.json')
        with open(path, encoding='utf-8') as fh:
            text = fh.read()
        old = json.loads(text)
        new = json.dumps(each(old, hard), ensure_ascii=False, indent=2) + '\n'
        if check:
            for (k, a), (_, b) in zip(leaves(old), leaves(json.loads(new))):
                if a != b:
                    said += 1
                    print(f'{f} {k}: a hard space is missing')
        elif new != text:
            with open(path, 'w', encoding='utf-8') as fh:
                fh.write(new)
            print(f'{f}: set')
        for k, v in leaves(json.loads(new)):
            if any(x in f'{k}.' for x in OWN):
                continue
            t = re.sub(r'\]\([^)]*\)', '', v)          # the address of a link
            t = re.sub(r'\{([^}]*)\}', lambda m: '0' if m[1] in FIGURES else '字', t)
            for rule, why in RULES:
                for m in re.finditer(rule, t):
                    said += 1
                    print(f'{f} {k}: {why}: …{t[max(0, m.start() - 8):m.end() + 8]}…')
    sys.exit(1 if said else 0)


if __name__ == '__main__':
    main()
