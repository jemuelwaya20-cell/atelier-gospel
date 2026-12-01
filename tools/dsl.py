# -*- coding: utf-8 -*-
"""Petit langage pour écrire les exemples (notation américaine, C4 = do central = MIDI 60).

C(label, 'C2 G2', 'E4 G4 B4 D5', 4, t='…', pre='D#4', crush='Eb4', hits=[0, 2], roll=.08, arpL=.25, hold='R')
F(label, [('C5', 0), ('B4+D5', .5), ('A4', 1, 'g')], h='R', d=2, leg=True, run=True)
S('puis', 1)

Textes : [Accord] et {Note} sont transposés par l’app ; @T affiche la tonalité choisie.
"""
import re

LPC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
TOK = re.compile(r'^([A-G])(##|bb|#|b)?(-?\d)$')
ACC = {None: 0, '': 0, '#': 1, '##': 2, 'b': -1, 'bb': -2}


def midi(tok):
    m = TOK.match(tok)
    if not m:
        raise ValueError('note inconnue : %r' % tok)
    l, a, o = m.groups()
    return 12 * (int(o) + 1) + LPC[l] + ACC[a]


def toks(s):
    return s.split() if s else []


# ------------------------------------------------------------------ étapes
def C(l, L, R, d, t=None, **kw):
    s = {'k': 'c', 'l': l, 'L': toks(L), 'R': toks(R), 'd': d}
    for x in toks(L) + toks(R):
        midi(x)
    if t:
        s['t'] = t
    for key in ('pre', 'preL'):
        if key in kw:
            v = kw.pop(key)
            groups = [g.split('+') for g in v.split()]
            for g in groups:
                for x in g:
                    midi(x)
            s[key] = groups
    if 'crush' in kw:
        s['crush'] = toks(kw.pop('crush'))
    if 'lh' in kw:
        s['lh'] = [[tk, round(float(off), 4)] for tk, off in kw.pop('lh')]
        for tk, off in s['lh']:
            midi(tk)
            assert 0 <= off < d, ('lh hors mesure', l)
    s.update(kw)
    return s


def F(l, items, h='R', d=1, t=None, **kw):
    entries = []
    for it in items:
        entries.append((it[0], round(float(it[1]), 4), it[2] if len(it) > 2 else None))
    n = []
    for i, (tk, off, flag) in enumerate(entries):
        k = sum(1 for (_, o2, f2) in entries[i + 1:] if f2 == 'g' and o2 == off) if flag == 'g' else None
        for p in tk.split('+'):
            midi(p)
            e = [p, off]
            if flag == 'g':
                e += ['g', k]
            elif flag == 'x':
                e += ['x']
            n.append(e)
    s = {'k': 'f', 'l': l, 'n': n, 'h': h, 'd': d}
    if t:
        s['t'] = t
    if 'stop' in kw:
        kw['stop'] = toks(kw['stop'])
    s.update(kw)
    return s


def S(l='puis', d=1):
    return {'k': 's', 'l': l, 'd': d}


# Rythmes
def seq(notes, start=0.0, step=0.5):
    return [(x, start + i * step) for i, x in enumerate(toks(notes))]


def trip(notes, start=0.0):
    return seq(notes, start, 1 / 3)


def six(notes, start=0.0):
    return seq(notes, start, 1 / 6)


def group(notes, start, beats):
    """n notes réparties également sur « beats » temps (groupes irréguliers 5, 6, 7, 9…)."""
    ns = toks(notes)
    return [(x, start + i * beats / len(ns)) for i, x in enumerate(ns)]


def g(notes, off):
    """Grâces (petites notes) avant la note jouée à « off »."""
    return [(x, off, 'g') for x in toks(notes)]


# ------------------------------------------------------------------ contenu
RUBS = []
ITEMS = []
_cur = {'r': None, 's': None}


def rubrique(id, title, short, intro):
    RUBS.append({'id': id, 'title': title, 'short': short, 'intro': intro, 'sections': []})
    _cur['r'] = id


def sec(id, title, intro=''):
    r = next(x for x in RUBS if x['id'] == _cur['r'])
    r['sections'].append({'id': id, 'title': title, 'intro': intro})
    _cur['s'] = id


def use(rid, sid=None):
    """Reprendre une rubrique (et éventuellement une section) déjà créée."""
    _cur['r'] = rid
    if sid:
        _cur['s'] = sid


NIV = {'deb': 1, 'int': 2, 'ava': 3, 'pro': 4}


def item(id, title, niv, dose, mom, short, lede, place, doigte, pourquoi, steps, attention=None, qz=None, bpm=68, swing=False, dyn=0.5):
    assert all(m in ('chant', 'resp', 'instru', 'priere') for m in mom.split()), id
    it = {
        'id': id, 'r': _cur['r'], 'sec': _cur['s'], 'title': title, 'niveau': NIV[niv], 'dose': dose,
        'moments': mom.split(), 'short': short, 'lede': lede,
        'place': [list(p) if isinstance(p, tuple) else p for p in place],
        'doigte': doigte, 'pourquoi': pourquoi, 'steps': steps, 'bpm': bpm,
    }
    if attention:
        it['attention'] = attention
    if qz:
        it['qz'] = [list(q) for q in qz]
    if swing:
        it['swing'] = True
    if dyn != 0.5:
        it['dyn'] = dyn
    ITEMS.append(it)
    return it


# ------------------------------------------------------------------ vérification des accords
IV = {'1': 0, 'b9': 1, '9': 2, '#9': 3, 'b3': 3, '3': 4, '11': 5, '4': 5, '#11': 6, 'b5': 6, '5': 7, '#5': 8, 'b13': 8, '6': 9, '13': 9, 'bb7': 9, 'b7': 10, '7': 11, '2': 2}
CORE = {
    '': ({'3'}, {'1', '5'}),
    'm': ({'b3'}, {'1', '5'}),
    '°': ({'b3', 'b5'}, {'1'}),
    '°7': ({'b3', 'b5', 'bb7'}, {'1'}),
    'sus4': ({'4'}, {'1', '5'}),
    'sus2': ({'2'}, {'1', '5'}),
    '6': ({'3', '6'}, {'1', '5'}),
    'm6': ({'b3', '6'}, {'1', '5'}),
    '6/9': ({'3', '6', '9'}, {'1', '5'}),
    'm6/9': ({'b3', '6', '9'}, {'1', '5'}),
    'maj7': ({'3', '7'}, {'1', '5'}),
    'maj9': ({'3', '7', '9'}, {'1', '5'}),
    'maj13': ({'3', '7', '13'}, {'1', '5', '9'}),
    '7': ({'3', 'b7'}, {'1', '5'}),
    '9': ({'3', 'b7', '9'}, {'1', '5'}),
    '13': ({'3', 'b7', '13'}, {'1', '5', '9'}),
    '7sus4': ({'4', 'b7'}, {'1', '5'}),
    '9sus4': ({'4', 'b7', '9'}, {'1', '5'}),
    '13sus4': ({'4', 'b7', '13'}, {'1', '5', '9'}),
    'm7': ({'b3', 'b7'}, {'1', '5'}),
    'm9': ({'b3', 'b7', '9'}, {'1', '5'}),
    'm11': ({'b3', 'b7', '11'}, {'1', '5', '9'}),
}
LABEL = re.compile(r'^([A-G])(#|b)?(.*?)(?:/([A-G])(#|b)?)?$')


def chord_spec(label):
    m = LABEL.match(label)
    if not m:
        return None
    root = (LPC[m.group(1)] + ACC[m.group(2)]) % 12
    body = m.group(3)
    bass = (LPC[m.group(4)] + ACC[m.group(5)]) % 12 if m.group(4) else None
    adds = [x.strip() for p in re.findall(r'\(([^)]*)\)', body) for x in p.split(',')]
    core = re.sub(r'\([^)]*\)', '', body)
    if core not in CORE:
        raise ValueError('symbole inconnu : %s' % label)
    req, allow = set(CORE[core][0]), set(CORE[core][1])
    for a in adds:
        if a == 'add9':
            req.add('9')
        elif a == 'maj7':
            req.add('7')
        elif a in ('9', '11', '13', 'b9', '#9', '#11', 'b13', 'b5', '#5', 'add11'):
            req.add(a.replace('add', ''))
            if a in ('b5', '#5'):
                allow.discard('5')
            if a in ('b9', '#9'):
                allow.discard('9')
        else:
            raise ValueError('extension inconnue : %s dans %s' % (a, label))
    return root, bass, {IV[x] for x in req}, {IV[x] for x in allow} | {IV[x] for x in req}


def check_chord(s, nxt, where):
    errs = []
    label = s['l']
    try:
        spec = chord_spec(label)
    except ValueError as e:
        return [where + str(e)]
    if spec is None or s.get('free'):
        return []
    root, bass, req, allow = spec
    ms = [midi(x) for x in s['L'] + s['R']]
    if not ms:
        return [where + 'accord vide']
    rel = {(m - root) % 12 for m in ms}
    extra = set(rel)
    if nxt and nxt['k'] == 'f' and not s['d']:
        extra |= {(midi(e[0]) - root) % 12 for e in nxt['n'] if len(e) < 3}
    lowest = min(ms)
    for x in rel:
        if x not in allow and not (bass is not None and x == (bass - root) % 12):
            errs.append(where + '%s : note %s hors de l’accord' % (label, [n for n in s['L'] + s['R'] if (midi(n) - root) % 12 == x]))
    for x in req:
        if x not in extra:
            errs.append(where + '%s : il manque l’intervalle %d demi-tons' % (label, x))
    want = bass if bass is not None else root
    if lowest % 12 != want and not s.get('rootless'):
        errs.append(where + '%s : la basse est %s' % (label, [n for n in s['L'] + s['R'] if midi(n) == lowest][0]))
    # grâces : chaque petite note doit viser une note de l’accord (±1 ou ±2 demi-tons)
    for key, pool in (('pre', s['R']), ('preL', s['L'])):
        if key in s:
            pm = [midi(x) for x in pool]
            for x in s[key][-1]:
                if not any(midi(x) + dd in pm for dd in (1, 2, -1, -2)):
                    errs.append(where + 'grâce %s sans cible' % x)
    for x in s.get('crush', []):
        if not any(midi(x) + dd in [midi(y) for y in s['R']] for dd in (1, -1)):
            errs.append(where + 'note écrasée %s sans voisine' % x)
    return errs


def check_fill(s, where):
    errs = []
    main = sorted((e[1], midi(e[0])) for e in s['n'] if len(e) < 3)
    # Pas de trémolo : deux notes qui alternent vite plus de deux fois.
    seqm = [m for _, m in main]
    offs = [o for o, _ in main]
    for i in range(len(seqm) - 4):
        a, b = seqm[i], seqm[i + 1]
        if a != b and seqm[i + 2] == a and seqm[i + 3] == b and seqm[i + 4] == a and offs[i + 4] - offs[i] <= 1.01:
            errs.append(where + 'ressemble à un trémolo (%s)' % s['l'])
            break
    for e in s['n']:
        if not 21 <= midi(e[0]) <= 108:
            errs.append(where + 'note hors du clavier %s' % e[0])
    if offs and max(offs) > s['d'] + 1e-6 and s['d'] > 0:
        errs.append(where + 'note après la fin de l’étape (%s)' % s['l'])
    return errs


TEXT_NOTE = re.compile(r'(?<![\w\[{/#])([A-G])(#|b)?(\d)?(?![\w’\'#])')


def check_text(txt, where):
    """Repère des noms de notes hors balises (ils ne seraient pas transposés)."""
    if not txt:
        return []
    clean = re.sub(r'\[[^\]]*\]|\{[^}]*\}', '', txt)
    bad = [m.group(0) for m in TEXT_NOTE.finditer(clean)]
    return [where + 'note hors balise dans le texte : %s → « %s »' % (bad, txt[:70])] if bad else []


def check_all():
    errs = []
    ids = set()
    for it in ITEMS:
        w = it['id'] + ' : '
        if it['id'] in ids:
            errs.append(w + 'identifiant en double')
        ids.add(it['id'])
        st = it['steps']
        for i, s in enumerate(st):
            ww = w + 'étape %d ' % (i + 1)
            if s['k'] == 'c':
                errs += check_chord(s, st[i + 1] if i + 1 < len(st) else None, ww)
                for x in s['L'] + s['R']:
                    if not 21 <= midi(x) <= 108:
                        errs.append(ww + 'note hors du clavier ' + x)
            elif s['k'] == 'f':
                errs += check_fill(s, ww)
            errs += check_text(s.get('t'), ww)
        for f in ('lede', 'pourquoi', 'attention', 'short'):
            errs += check_text(it.get(f), w + f + ' ')
        for p in it['place']:
            errs += check_text(p[1] if isinstance(p, list) else p, w + 'place ')
        for d in it['doigte']:
            errs += check_text(d, w + 'doigté ')
        for q in it.get('qz', []):
            for x in q:
                errs += check_text(x, w + 'quiz ')
    return errs


# ------------------------------------------------------------------ typographie
NB = ' '
NNB = ' '


def typo(s):
    if not isinstance(s, str):
        return s
    s = s.replace("'", '’')
    s = re.sub(r' ([;!?»])', NNB + r'\1', s)
    s = re.sub(r' :', NB + ':', s)
    s = s.replace('« ', '«' + NB)
    return s


def typo_all(x):
    if isinstance(x, str):
        return typo(x)
    if isinstance(x, list):
        return [typo_all(v) for v in x]
    if isinstance(x, dict):
        return {k: (typo_all(v) if k in ('t', 'lede', 'place', 'doigte', 'pourquoi', 'attention', 'short', 'qz', 'title', 'intro') else v) for k, v in x.items()}
    return x
