"""The film "A Real Button" as the landing page shows it (launch/site): python3 make.py writes keys.json beside this file.

Picture, cuts and sounds are those of the cut 21ad in ../keys.json; run make_cg.py first after a change there. Two things differ:
the captions and the closing line stand in the four languages of the page, and the film ends with the line and the name alone.
No address (the reader is there already) and no notices: those stand in the foot of the page.

    python3 ../../film/film.py keys.json web zh,en 16x9 <out> --root=<generated material>        and again with fr,es and with 9x16
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
WORDS = {
    'Buttons with the feel of the early 2000s.': dict(fr='Le toucher des boutons des années 2000.', es='El tacto de los botones de los 2000.'),
    'A classic cross key on rubber domes.': dict(fr='Une croix classique, sur caoutchouc.', es='Una cruceta clásica, sobre goma.'),
}
END = dict(zh=['有些事，|值得一颗真正的按键。'], en=['Some things deserve|a real button.'], fr=['Certaines choses|méritent un vrai bouton.'], es=['Hay cosas que merecen|un botón de verdad.'])
TITLE = dict(zh='真正的按键 · ANet Card', en='A Real Button · ANet Card', fr='Un vrai bouton · ANet Card', es='Un botón de verdad · ANet Card')

cut = json.load(open(os.path.join(HERE, '..', 'keys.json'), encoding='utf-8'))['cuts']['21ad']
cut['type'] = [dict(k='end', at=t['at'], to=t['to'], **END) if t['k'] == 'end' else dict(t, **WORDS[t['en'].replace('\u00a0', ' ')]) for t in cut['type']]
with open(os.path.join(HERE, 'keys.json'), 'w', encoding='utf-8') as f:
    json.dump(dict(name='keys', title=TITLE, ai=False, cuts=dict(web=cut)), f, ensure_ascii=False, indent=1)
print('keys: web', cut['seconds'], 's,', ', '.join(END))
