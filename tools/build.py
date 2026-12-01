# -*- coding: utf-8 -*-
"""Construit data/content.js à partir des fichiers c_*.py, vérifie les accords, puis génère sw.js.

Usage : python3 tools/build.py [--version 1.0.0]
"""
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import dsl  # noqa: E402

VERSION = '1.0.0'
if '--version' in sys.argv:
    VERSION = sys.argv[sys.argv.index('--version') + 1]

MODULES = ['c_lecons', 'c_passage', 'c_passage2', 'c_mouvements', 'c_mouvements2', 'c_riffs', 'c_riffs2', 'c_progressions',
           'c_lecons2', 'c_culte', 'c_rythme', 'c_passage3', 'c_progressions2']
for m in MODULES:
    if os.path.exists(os.path.join(HERE, m + '.py')):
        __import__(m)

DEFAULT_ATT = ('Avant de le jouer sous le chant, vérifie que la note chantée à ce moment appartient à l’accord '
               '(ou à une de ses extensions). Si elle frotte, garde cet accord pour les respirations et les passages instrumentaux.')

errs = dsl.check_all()
if errs:
    print('\n'.join(errs))
    print('%d erreur(s)' % len(errs))
    sys.exit(1)

items = []
for it in dsl.ITEMS:
    it = dict(it)
    if it['r'] in ('passage',) and 'attention' not in it:
        it['attention'] = DEFAULT_ATT
    it = dsl.typo_all(it)
    it['steps'] = [dict(s, t=dsl.typo(s['t'])) if 't' in s else s for s in it['steps']]
    items.append(it)
rubs = dsl.typo_all(dsl.RUBS)
rubs = [dict(r, sections=[dsl.typo_all(s) for s in r['sections']]) for r in rubs]
data = {'version': VERSION, 'rubriques': rubs, 'items': items}
js = '// Généré par tools/build.py : ne pas modifier à la main.\nexport default ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(os.path.join(ROOT, 'data', 'content.js'), 'w', encoding='utf-8') as f:
    f.write(js)

# Service worker : liste des fichiers à garder hors ligne + nom de cache unique par version.
files = ['index.html', 'manifest.webmanifest']
for d, exts in (('css', '.css'), ('js', '.js'), ('data', '.js'), ('vendor', '.js'), ('fonts', '.woff'), ('icons', '.png'), ('audio/salamander', '.mp3')):
    for fn in sorted(os.listdir(os.path.join(ROOT, d))):
        if fn.endswith(exts):
            files.append(d + '/' + fn)
h = hashlib.sha256()
for fn in files:
    with open(os.path.join(ROOT, fn), 'rb') as f:
        h.update(fn.encode())
        h.update(f.read())
cache = 'atelier-gospel-%s-%s' % (VERSION, h.hexdigest()[:10])
with open(os.path.join(HERE, 'sw.template.js'), encoding='utf-8') as f:
    sw = f.read()
sw = sw.replace('__CACHE__', cache).replace('__FILES__', json.dumps(files, indent=1))
with open(os.path.join(ROOT, 'sw.js'), 'w', encoding='utf-8') as f:
    f.write(sw)

count = {}
for it in items:
    count[it['r']] = count.get(it['r'], 0) + 1
print('OK : %d fiches %s · %d fichiers hors ligne · cache %s · content.js %d Ko' % (len(items), count, len(files), cache, len(js.encode()) // 1024))
