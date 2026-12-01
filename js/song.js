// Mode Chant : grilles saisies par l’utilisateur (avec ou sans paroles), transposition, chiffres Nashville
// et suggestions de gospelisation en 4 niveaux, reliées aux fiches. Tout reste sur l’appareil.
import { LETTERS, trChord, nashOf, trNoteText, esc } from './theory.js';
import { byId } from './data.js';

const LPC = [0, 2, 4, 5, 7, 9, 11];
export const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
export const FEEL_LIST = [['128', 'Ballade 12/8'], ['68', '6/8'], ['droite', 'Ballade en croches droites'], ['mid', 'Louange mid-tempo'], ['libre', 'Libre (rubato)']];
export const FEELS = Object.fromEntries(FEEL_LIST);
export const TYPES = { intro: 'Intro', couplet: 'Couplet', pre: 'Pré-refrain', refrain: 'Refrain', pont: 'Pont', vamp: 'Vamp', tag: 'Tag', fin: 'Fin' };
const FLAT = { C: false, Db: true, D: false, Eb: true, E: false, F: true, Gb: true, G: false, Ab: true, A: false, Bb: true, B: false };

// ------------------------------------------------------------------ Tonalités
function ton(name) {
  const l = LETTERS.indexOf(name[0]);
  const a = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return { l, a, pc: (LPC[l] + a + 12) % 12 };
}
function spell(l, pc) {
  const a = ((((pc - LPC[l]) % 12) + 18) % 12) - 6;
  return LETTERS[l] + (a > 0 ? '#'.repeat(a) : 'b'.repeat(-a));
}
export const relMajor = (t) => { const x = ton(t); return spell((x.l + 2) % 7, (x.pc + 3) % 12); };
export const keyName = (t, minor) => t + (minor ? 'm' : '');
export const keyIdOf = (t) => ({ 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' }[t] || t);
const flatOf = (t, minor) => !!FLAT[keyIdOf(minor ? relMajor(t) : t)];
export const dominantOf = (t) => { const x = ton(t); return spell((x.l + 4) % 7, (x.pc + 7) % 12); };
// Tonalité de référence des fiches (écrites en C) : le majeur, ou le relatif majeur pour un chant en mineur.
export const refOf = (t, minor) => (minor ? relMajor(t) : t);

// Transposition relative d’une tonique à une autre (objet compatible avec trChord / trText).
export function relKey(from, to, minor) {
  const A = ton(from);
  const B = ton(to);
  let dl = (((B.l - A.l) % 7) + 7) % 7;
  if (dl > 3) dl -= 7;
  const raw = A.l + dl;
  const nat = LPC[((raw % 7) + 7) % 7] + 12 * Math.floor(raw / 7) - LPC[A.l];
  let ds = B.pc - A.pc;
  while (ds - nat > 6) ds -= 12;
  while (nat - ds > 6) ds += 12;
  return { id: dl === 0 && ds === 0 ? 'C' : '~' + to, dl, ds, flat: flatOf(to, minor) };
}
export const semis = (from, to) => (((ton(to).pc - ton(from).pc) % 12) + 12) % 12;

// ------------------------------------------------------------------ Accords saisis
const CH = /^([A-G])(#|b)?((?:[^/]|\/(?=9))*)(?:\/([A-G])(#|b)?)?$/;
const QUAL = /^(?:maj|min|dim|aug|sus|add|alt|no|m|M|°|ø|o|\+|-|#|b|\d|\(|\)|,|\/|\^)*$/;
export const normTxt = (s) => String(s).replace(/♭/g, 'b').replace(/♯/g, '#').replace(/Δ/g, 'maj7');
export function parseChord(t) {
  const m = CH.exec(t || '');
  if (!m || !QUAL.test(m[3])) return null;
  return { root: m[1] + (m[2] || ''), q: m[3], bass: m[4] ? m[4] + (m[5] || '') : '' };
}
const NC = /^N\.?C\.?$/i;

// Une ligne : grille d’accords, accords entre crochets dans les paroles, ou paroles seules.
export function classify(line) {
  const s = normTxt(line).trim();
  if (!s) return { k: 'blank' };
  if (s.includes('[')) {
    const segs = [];
    const bad = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0;
    let cur = { ch: null, txt: '' };
    let m;
    while ((m = re.exec(s))) {
      cur.txt += s.slice(last, m.index);
      segs.push(cur);
      const c = m[1].trim();
      const ok = !c || NC.test(c) || !!parseChord(c);
      if (!ok) bad.push(c);
      cur = { ch: c || null, txt: '', ok };
      last = re.lastIndex;
    }
    cur.txt += s.slice(last);
    segs.push(cur);
    return { k: 'cp', segs: segs.filter((x, i) => i > 0 || x.txt.trim()), bad };
  }
  const toks = s.replace(/\|/g, ' | ').split(/\s+/).filter(Boolean);
  let nCh = 0;
  let nSp = 0;
  const bad = [];
  const items = toks.map((t) => {
    if (/^[|:]+$/.test(t)) { nSp++; return { t: 'bar' }; }
    if (/^\(?[x×]\d+\)?$/i.test(t)) { nSp++; return { t: 'rep', v: '×' + t.replace(/\D/g, '') }; }
    if (t === '%') { nSp++; return { t: 'pct' }; }
    if (t === '/' || t === '.') { nSp++; return { t: 'slash' }; }
    if (/^[-–—,]$/.test(t)) { nSp++; return { t: 'sep' }; }
    if (NC.test(t)) { nSp++; return { t: 'nc' }; }
    if (parseChord(t)) { nCh++; return { t: 'ch', v: t }; }
    bad.push(t);
    return { t: 'bad', v: t };
  });
  const real = toks.length - nSp;
  if (nCh && (!bad.length || (real >= 2 && nCh / real >= 0.6))) return { k: 'grid', items, bad };
  return { k: 'lyr', txt: s };
}

// Les accords d’une section, avec une durée approximative (en mesures) et les fins de phrases.
export function events(text) {
  const ev = [];
  String(text || '').split('\n').map(classify).forEach((ln, li) => {
    const n0 = ev.length;
    if (ln.k === 'grid') {
      const hasBar = ln.items.some((x) => x.t === 'bar');
      let bars = [[]];
      ln.items.forEach((x) => {
        if (x.t === 'bar') { if (bars[bars.length - 1].length) bars.push([]); return; }
        if (!hasBar && x.t === 'ch' && bars[bars.length - 1].some((y) => y.t === 'ch')) bars.push([]);
        bars[bars.length - 1].push(x);
      });
      bars = bars.filter((b) => b.some((x) => x.t === 'ch' || x.t === 'pct'));
      let prev = null;
      bars.forEach((b) => {
        const items = b.some((x) => x.t === 'ch') ? b : prev;
        if (!items) return;
        const units = [];
        items.forEach((x) => {
          if (x.t === 'ch') units.push({ v: x.v, u: 1 });
          else if (x.t === 'slash' && units.length) units[units.length - 1].u++;
        });
        const tot = units.reduce((a, x) => a + x.u, 0) || 1;
        units.forEach((x) => ev.push({ label: x.v, dur: x.u / tot, li }));
        prev = items;
      });
      if (ln.items.some((x) => x.t === 'rep') && ev.length > n0 + 1) ev[ev.length - 1].loop = n0;
    } else if (ln.k === 'cp') {
      ln.segs.forEach((sg) => { if (sg.ch && sg.ok && parseChord(sg.ch)) ev.push({ label: sg.ch, dur: 1, li }); });
    }
    if (ev.length > n0) ev[ev.length - 1].end = true;
  });
  // Deux accords identiques qui se suivent : un seul accord, plus long.
  const out = [];
  ev.forEach((e) => {
    const p = out[out.length - 1];
    if (p && p.label === e.label && !p.end) { p.dur += e.dur; p.end = e.end; p.li = e.li; } else out.push({ ...e });
  });
  return out;
}

export function sectionLabels(song) {
  const n = {};
  const seen = {};
  (song.sections || []).forEach((s) => { n[s.type] = (n[s.type] || 0) + 1; });
  return (song.sections || []).map((s) => {
    seen[s.type] = (seen[s.type] || 0) + 1;
    return (TYPES[s.type] || 'Section') + (n[s.type] > 1 ? ' ' + seen[s.type] : '');
  });
}

// ------------------------------------------------------------------ Analyse (espace « C » de référence)
const DEGN = { C: '1', 'C#': '#1', Db: 'b2', D: '2', 'D#': '#2', Eb: 'b3', E: '3', F: '4', 'F#': '#4', Gb: 'b5', G: '5', 'G#': '#5', Ab: 'b6', A: '6', 'A#': '#6', Bb: 'b7', B: '7' };
function fn(lab) {
  const p = parseChord(lab);
  if (!p) return null;
  const q = p.q;
  const q2 = q.replace(/\(.*?\)/g, '').replace(/add\d+/g, '');
  const half = /ø|m7\(?b5\)?|m7-5/.test(q);
  const dim = !half && /^(dim|°|o)/.test(q);
  const minor = !half && !dim && /^(m(?!aj)|min|-)/.test(q);
  const maj7 = /maj|M7|\^/.test(q);
  const dom = !minor && !dim && !half && !maj7 && /(?:^|sus\d?)(?:7|9|11|13)|alt/.test(q2);
  return {
    lab, root: p.root, q, bass: p.bass, deg: DEGN[p.root] || '?', bdeg: p.bass ? DEGN[p.bass] || '?' : null,
    cls: half || dim ? 'd' : minor ? 'm' : dom ? 'D' : 'M', plain: q === '', sus: /sus/.test(q),
  };
}
// Chiffre court : 1, 6m, 5/7, 7°…
export function simpleNash(lab) {
  const f = fn(lab);
  if (!f) return '?';
  return f.deg + (f.cls === 'm' ? 'm' : f.cls === 'd' ? '°' : '') + (f.bdeg ? '/' + f.bdeg : '');
}
export function analyze(song) {
  const ref = refOf(song.key, song.minor);
  const toC = relKey(ref, 'C', false);
  const toT = relKey(song.key, 'C', false);
  const labels = sectionLabels(song);
  const secs = (song.sections || []).map((s, i) => ({
    i, type: s.type, label: labels[i],
    ev: events(s.text).map((e) => {
      const f = fn(trChord(e.label, toC));
      return f ? { ...e, ...f, nash: simpleNash(trChord(e.label, toT)) } : null;
    }).filter(Boolean),
  }));
  return { ref, secs };
}

// ------------------------------------------------------------------ Suggestions de gospelisation
export const LEVELS = [
  [1, 'Mélodie et basse', 'La mélodie seule à la main droite, une note de basse par accord.'],
  [2, 'Accords et renversements', 'Les accords à la main droite, mélodie en haut ; des renversements pour que la basse marche.'],
  [3, 'Passages et fill-ins', 'Des accords de passage entre les accords du chant, des riffs et des voix intérieures tirés des fiches.'],
  [4, 'Voicings et turnarounds', 'Voicings à deux mains, couleurs 9 et 13, turnarounds, intro et fin.'],
];
const ch = (l) => `[${l}]`;
const nt = (n) => `{${n}}`;
const uniqBy = (a, f) => a.filter((x, i) => a.findIndex((y) => f(y) === f(x)) === i);
const shiftNotes = (str, root) => str.replace(/\{([^}]+)\}/g, (_, n) => nt(trNoteText(n, relKey('C', root, false))));
const TR = {
  '1M>2m': 'tr-1-2', '1M>4M': 'tr-1-4', '1M>5M': 'tr-1-5', '1M>5D': 'tr-1-5', '1M>6m': 'tr-1-6', '2m>5M': 'tr-2-5', '2m>5D': 'tr-2-5',
  '3m>6m': 'tr-3-6', '4M>1M': 'tr-4-1', '4M>5M': 'tr-4-5', '4M>5D': 'tr-4-5', '5M>1M': 'tr-5-1', '5D>1M': 'tr-5-1', '5M>6m': 'tr-5-6',
  '5D>6m': 'tr-5-6', '6m>2m': 'tr-6-2',
};
const RICH = (f) => {
  if (f.cls === 'm' && (f.deg === '2' || f.deg === '6')) return f.root + 'm9';
  if (f.cls === 'm' && f.deg === '3') return f.root + 'm7';
  if (f.cls === 'M' && (f.deg === '1' || f.deg === '4') && (f.plain || f.q === 'maj7' || f.q === '(add9)')) return f.root + 'maj9';
  if ((f.cls === 'M' || f.cls === 'D') && f.deg === '5' && !f.sus && (f.plain || f.q === '7')) return f.root + '13';
  return null;
};
const FEEL_FICHE = {
  128: ['ry-128-base', 'Feel 12/8 : trois croches par temps à la main droite, très doucement ; la basse sur les temps 1 et 3.'],
  68: ['ry-68', 'Feel 6/8 : deux grands temps par mesure ; la main droite sur les croches 1, 3, 4 et 6, la basse sur 1 et 4.'],
  droite: ['ry-droite-arp', 'Croches droites : des arpèges réguliers à la main droite, la basse tenue, sans balancement.'],
  mid: ['ry-mid-base', 'Mid-tempo : des accords courts en croches avec des accents décalés (1, 2, « 2 et », « 3 et », 4).'],
  libre: ['cu-rubato', 'Tempo libre : change d’accord quand le chanteur arrive, pas quand la mesure le dit.'],
};

export function suggest(song) {
  const { secs } = analyze(song);
  const minor = !!song.minor;
  const T = minor ? 'Am' : 'C';
  const out = [];
  const add = (lvl, key, o, where) => {
    let s = out.find((x) => x.key === key);
    if (!s) { s = { lvl, key, where: [], verify: false, moment: 'chant', dose: 1, ...o }; out.push(s); }
    if (where && !s.where.includes(where)) s.where.push(where);
    return s;
  };
  const all = secs.flatMap((s) => s.ev.map((e) => ({ ...e, sec: s })));
  if (!all.length) return [];
  const main = secs.filter((s) => s.ev.length && !['intro', 'fin'].includes(s.type));
  const pairs = [];
  secs.forEach((s, si) => {
    s.ev.forEach((e, j) => {
      if (j + 1 < s.ev.length) pairs.push([e, s.ev[j + 1], s]);
      if (e.loop != null && s.ev[e.loop]) pairs.push([e, s.ev[e.loop], s]);
    });
    const nx = secs.slice(si + 1).find((x) => x.ev.length);
    if (s.ev.length && nx) pairs.push([s.ev[s.ev.length - 1], nx.ev[0], s]);
  });
  const has = (deg, cls) => all.some((e) => e.deg === deg && (!cls || e.cls === cls));

  // Niveau 1 : mélodie et basse.
  add(1, 'note', { title: 'Donner la note et le tempo', fiche: 'cu-note-tempo', moment: 'instru',
    text: `Avant de commencer : l’accord de ${ch(T)}, le tempo${song.tempo ? ` (${song.tempo})` : ''} et la première note du chanteur.` });
  const seq0 = (main.length ? main[0].ev : all).map((e) => e.nash).filter((x, i, a) => i === 0 || x !== a[i - 1]);
  const firstSeq = seq0.slice(0, 10).join(' – ') + (seq0.length > 10 ? ' …' : '');
  add(1, 'nash', { title: 'Penser en chiffres', fiche: 'nashville',
    text: `La grille ${main.length ? `du ${main[0].label.toLowerCase()} ` : ''}en chiffres : ${firstSeq}. Pense en chiffres et tu pourras jouer le chant dans toutes les tonalités.` });
  const bySeq = new Map();
  secs.forEach((s) => {
    if (!s.ev.length) return;
    const bass = s.ev.map((e) => (e.bass || e.root)).filter((n, i, a) => i === 0 || n !== a[i - 1]);
    const k = bass.join(' ');
    if (!bySeq.has(k)) bySeq.set(k, { bass, nash: s.ev.map((e) => e.nash), where: [] });
    bySeq.get(k).where.push(s.label);
  });
  const lines = [...bySeq.values()].map((g) => `${g.where.join(', ')} : ${g.bass.slice(0, 12).map(nt).join(' – ')}${g.bass.length > 12 ? ' …' : ''}`);
  add(1, 'basse', { title: 'Mélodie à droite, basse à gauche', fiche: 'basse', lines,
    text: `Main droite : la mélodie seule, bien chantée. Main gauche : une note de basse par accord.${all.some((e) => e.bass) ? ' Pour un accord avec barre, la basse est la note après la barre.' : ''}` });
  if (minor) {
    add(1, 'mineur', { title: 'Chant en mineur', fiche: 'pmi-1-4-5', kt: 'tonic',
      text: `Les accords de base sont le 1m, le 4m et le 5m : ${ch('Am')}, ${ch('Dm')}, ${ch('Em')}. Les chiffres sont comptés depuis ${ch('Am')}.` });
  }
  if (has('6', 'm') && has('4', 'M') && has('1', 'M') && (has('5', 'M') || has('5', 'D'))) {
    add(1, '6415', { title: 'Majeur ou mineur ?', fiche: 'pmi-6415',
      text: `Cette grille utilise ${ch('Am')}, ${ch('F')}, ${ch('C')} et ${ch('G')} : elle se lit en majeur (6m – 4 – 1 – 5) ou en mineur (1m – b6 – b3 – b7). L’accord sur lequel le chant se repose décide.` });
  }

  // Niveau 2 : accords main droite, mélodie en haut, renversements.
  add(2, 'mh', { title: 'La mélodie en haut des accords', fiche: 'melodie-haut',
    text: 'Main droite : l’accord sous la mélodie, la mélodie au 5e doigt (la note la plus haute). Main gauche : la basse.' });
  add(2, 'inv', { title: 'Le renversement le plus proche', fiche: 'triades',
    text: 'D’un accord à l’autre, garde les notes communes et bouge les autres d’un ton au plus : la main droite reste au même endroit.' });
  const ff = FEEL_FICHE[song.feel];
  if (ff) add(2, 'feel', { title: 'Le pattern du feel', fiche: ff[0], text: ff[1] });
  if (new Set(secs.filter((s) => s.ev.length).map((s) => s.type)).size >= 2) {
    add(2, 'dyn', { title: 'Une dynamique par section', fiche: 'ry-sections',
      text: 'Couplet plus léger, refrain plus plein, pont différent : la main droite monte d’un cran à chaque section, pas avant.' });
  }
  pairs.forEach(([a, b, s]) => {
    const A1 = a.deg === '1' && a.cls === 'M' && !a.bass;
    if (A1 && b.deg === '4' && b.cls === 'M' && !b.bass) {
      add(2, 'w13u', { title: 'La basse qui monte : 1 – 1/3 – 4', fiche: 'lo-1-3',
        text: `Entre ${ch(a.lab)} et ${ch(b.lab)} : passe par ${ch('C/E')}. La basse monte ${nt('C')} – ${nt('E')} – ${nt('F')}, la main droite ne bouge pas.` }, s.label);
    }
    if (a.deg === '4' && a.cls === 'M' && b.deg === '2' && b.cls === 'm') {
      add(2, 'w13d', { title: 'La basse qui descend : 4 – 1/3 – 2m', fiche: 'lo-1-3', verify: true,
        text: `Entre ${ch(a.lab)} et ${ch(b.lab)} : ${ch('C/E')} sur la fin de ${ch(a.lab)}. La basse descend ${nt('F')} – ${nt('E')} – ${nt('D')}.` }, s.label);
    }
    if (A1 && b.deg === '6' && b.cls === 'm') {
      add(2, 'w57d', { title: 'La basse qui descend : 1 – 5/7 – 6m', fiche: 'lo-5-7', verify: true,
        text: `Entre ${ch(a.lab)} et ${ch(b.lab)} : ${ch('G/B')} sur la fin de ${ch(a.lab)}. La basse descend ${nt('C')} – ${nt('B')} – ${nt('A')}.` }, s.label);
    }
    if (a.deg === '6' && a.cls === 'm' && b.deg === '1' && b.cls === 'M' && !b.bass) {
      add(2, 'w57u', { title: 'La basse qui monte : 6m – 5/7 – 1', fiche: 'lo-5-7', verify: true,
        text: `Entre ${ch(a.lab)} et ${ch(b.lab)} : ${ch('G/B')} sur la fin de ${ch(a.lab)}. La basse monte ${nt('A')} – ${nt('B')} – ${nt('C')}.` }, s.label);
    }
    const five = (x) => x.deg === '5' && (x.cls === 'M' || x.cls === 'D') && !x.bass;
    if ((five(a) && b.deg === '6' && b.cls === 'm') || (five(b) && a.deg === '1' && a.cls === 'M')) {
      const g = five(a) ? a : b;
      add(2, 'inv57', { title: 'Le 5 sur sa tierce', fiche: 'lo-5-7',
        text: `Joue ${ch(g.lab)} avec ${nt('B')} à la basse (${ch('G/B')}) : même accord, mais la basse avance par degrés (${nt('C')} – ${nt('B')} – ${nt('A')}) au lieu de sauter.` }, s.label);
    }
  });

  // Niveau 3 : accords de passage et fill-ins.
  pairs.forEach(([a, b, s]) => {
    const k = a.deg + a.cls + '>' + b.deg + b.cls;
    const id = a.bdeg === '7' && b.deg === '1' && !b.bass ? 'tr-7-1' : !a.bass && !b.bass ? TR[k] : null;
    const it = id && byId.get(id);
    if (!it || a.lab === b.lab) return;
    const short = /^[A-ZÀ-Ý][a-zà-ÿ’']/.test(it.short) ? it.short.charAt(0).toLowerCase() + it.short.slice(1) : it.short;
    add(3, 'tr:' + id, { title: it.title, fiche: id, moment: 'resp', dose: 2, verify: true,
      text: `Entre ${ch(a.lab)} et ${ch(b.lab)} (${a.nash} → ${b.nash}) : ${short}` }, s.label);
  });
  pairs.forEach(([a, b, s]) => {
    if (a.deg === '5' && (a.cls === 'M' || a.cls === 'D') && !a.bass && b.deg === '1' && b.cls === 'M') {
      add(3, 'lo45', { title: 'Le 4 sur la basse du 5', fiche: 'lo-4-5', verify: true,
        text: `À la place de ${ch(a.lab)} avant ${ch(b.lab)} : ${ch('F/G')}, un 5 doux, sans triton.` }, s.label);
    }
  });
  const long = all.filter((e) => e.dur >= 1 && e.cls === 'M' && (e.plain || e.q === '(add9)') && ['1', '4', '5'].includes(e.deg) && !e.bass);
  if (long.length) {
    const l = uniqBy(long, (e) => e.root).slice(0, 3);
    const s = add(3, 'sus', { title: 'Le sus4 qui se résout', fiche: 'lo-sus', verify: true,
      text: `Sur un accord qui dure (${l.map((e) => ch(e.lab)).join(', ')}) : commence en sus4 (${ch(l[0].root + 'sus4')}), puis laisse la quarte descendre sur la tierce.` });
    uniqBy(long, (e) => e.sec.label).forEach((e) => s.where.push(e.sec.label));
  }
  const plain14 = uniqBy(all.filter((e) => e.plain && !e.bass && e.cls === 'M' && (e.deg === '1' || e.deg === '4')), (e) => e.root);
  if (plain14.length) {
    add(3, 'add9', { title: 'La 9e ajoutée', fiche: 'lo-4add9', verify: true,
      text: `${plain14.map((e) => `${ch(e.root + '(add9)')} à la place de ${ch(e.lab)}`).join(', ')} : la couleur de base de la louange.` });
  }
  const ends = all.filter((e) => e.end && (e.cls === 'M' || e.cls === 'm'));
  if (ends.length) {
    const l = uniqBy(ends, (e) => e.lab).slice(0, 3);
    const s = add(3, 'riff', { title: 'Un riff dans la respiration', fiche: 'rf-321', moment: 'resp',
      text: `À la fin des phrases, quand la voix se tait : un riff 3-2-1 sur ${l.map((e) => ch(e.lab)).join(', ')}. Court, doux, et fini avant que la voix reprenne.` });
    uniqBy(ends, (e) => e.sec.label).forEach((e) => s.where.push(e.sec.label));
    add(3, 'echo', { title: 'Le run en écho', fiche: 'rc-echo', moment: 'resp',
      text: 'Quand le chanteur tient une fin de phrase : reprends doucement ses dernières notes, plus haut, sans le couvrir.' });
  }
  const heldM = all.find((e) => e.dur >= 1 && e.cls === 'M' && !e.bass && !e.sus);
  const heldm = all.find((e) => e.dur >= 1 && e.cls === 'm' && !e.bass);
  if (heldM) {
    add(3, 'vx56', { title: 'Une voix intérieure', fiche: 'vx-5-6', verify: true,
      text: `Sur ${ch(heldM.lab)} tenu : une petite ligne à l’intérieur de l’accord, ${shiftNotes('{G} – {G#} – {A} – {G#} – {G}', heldM.root)}.` }, heldM.sec.label);
  } else if (heldm) {
    const r = relKey('A', heldm.root, false);
    const line = '{E} – {F} – {F#} – {F} – {E}'.replace(/\{([^}]+)\}/g, (_, n) => nt(trNoteText(n, r)));
    add(3, 'vxm', { title: 'Une voix intérieure', fiche: 'vx-mineur', verify: true,
      text: `Sur ${ch(heldm.lab)} tenu : une petite ligne à l’intérieur de l’accord, ${line}.` }, heldm.sec.label);
  }
  if (minor && (has('3', 'm') || has('3', 'M') || has('3', 'D'))) {
    add(3, 'domh', { title: 'La dominante harmonique', fiche: 'pmi-dominante', moment: 'resp', dose: 2, verify: true,
      text: `Avant le retour sur ${ch('Am')} : ${ch('E7')} (avec sa sensible ${nt('G#')}) plutôt que ${ch('Em')}, pour une cadence plus forte.` });
  }

  // Niveau 4 : voicings deux mains, couleurs, turnarounds, intro et fin.
  add(4, 'sf', { title: 'Voicings deux mains sans fondamentale', fiche: 'sans-fondamentale', dose: 2, verify: true,
    text: 'Avec un bassiste : laisse-lui la fondamentale. Main gauche : la tierce et la 7e ; main droite : les extensions, la mélodie en haut.' });
  const rich = uniqBy(all.map((e) => ({ e, r: RICH(e) })).filter((x) => x.r && x.r !== x.e.lab), (x) => x.e.lab).slice(0, 5);
  if (rich.length) {
    add(4, 'ext', { title: 'Les couleurs 9 et 13', fiche: 'extensions', dose: 2, verify: true,
      text: `${rich.map((x) => `${ch(x.e.lab)} → ${ch(x.r)}`).join(', ')}. Vérifie chaque couleur sous la note chantée.` });
  }
  const tonicEnd = (s) => { const l = s.ev[s.ev.length - 1]; return l && (minor ? l.deg === '6' && l.cls === 'm' : l.deg === '1' && l.cls === 'M'); };
  const turnSecs = main.filter(tonicEnd);
  if (minor) {
    if (turnSecs.length) {
      const s = add(4, 'turnm', { title: 'Le 2 – 5 – 1 mineur', fiche: 'pg-2-5-1-min', kt: 'tonic', moment: 'resp', dose: 2, verify: true,
        text: `À la fin de la section, avant de reprendre : ${ch('Bm7(b5)')} ${ch('E7(b9)')} ${ch('Am9')}, le chemin qui ramène au début.` });
      turnSecs.forEach((x) => s.where.push(x.label));
    }
  } else if (turnSecs.length) {
    const s = add(4, 'turn', { title: 'Le turnaround 1 – 6 – 2 – 5', fiche: 'pg-1-6-2-5', moment: 'resp', dose: 2, verify: true,
      text: `Sur le dernier ${ch('C')}, avant de reprendre : ${ch('C')} ${ch('Am7')} ${ch('Dm7')} ${ch('G7')}, puis plus coloré : ${ch('C(add9)')} ${ch('A13')} ${ch('Dm9')} ${ch('G13')}.` });
    turnSecs.forEach((x) => s.where.push(x.label));
    add(4, 'turn2', { title: 'Le grand turnaround', fiche: 'pg-3-6-2-5-1', moment: 'instru', dose: 3, verify: true,
      text: `${ch('Em7')} ${ch('A13')} ${ch('Dm9')} ${ch('G13')} ${ch('Cmaj9')} : pour un interlude ou la fin d’une section, quand la voix ne chante pas.` });
  }
  const ref = secs.find((s) => s.type === 'refrain' && s.ev.length);
  if (ref) {
    const tail = ref.ev.slice(-4).map((e) => ch(e.lab)).join(' ');
    add(4, 'intro', { title: 'Intro sur la fin du refrain', fiche: 'cu-intro-refrain', moment: 'instru', dose: 2,
      text: `Intro : les dernières mesures du refrain (${tail}), puis on démarre. Tout le monde reconnaît le chant.` });
  } else {
    const head = uniqBy(all.slice(0, 2), (e) => e.lab).map((e) => ch(e.lab)).join(' – ');
    add(4, 'intro', { title: 'Une intro en boucle', fiche: 'cu-intro-boucle', moment: 'instru', dose: 1,
      text: `Intro : ${head} joué deux fois, au tempo du chant, puis on démarre.` });
  }
  if (minor) {
    add(4, 'fin', { title: 'Une fin qui ralentit', fiche: 'cu-ritardando', moment: 'instru', dose: 2,
      text: `Pour finir : ${ch('Bm7(b5)')} ${ch('E7(b9)')} ${ch('Am9')} en ralentissant, puis laisse sonner.` });
  } else {
    add(4, 'fin', { title: 'Fin 4 – 4m – 1', fiche: 'cu-fin-4m', moment: 'instru', dose: 2,
      text: `Pour finir : ${ch('Fmaj9')} ${ch('Fm9')} ${ch('C(add9)')} en ralentissant. Plus long : la fin 2 – 5 – 1 étendue (${ch('Dm9')} ${ch('G13')} ${ch('Em7')} ${ch('A7(b9)')} ${ch('Dm9')} ${ch('G13(b9)')} ${ch('C6/9')}).` });
    add(4, 'final', { title: 'L’accord final coloré', fiche: 'cu-accord-final', moment: 'instru', dose: 2,
      text: `Dernier accord : ${ch('C6/9')} ou ${ch('Cmaj9')} plutôt que ${ch('C')} seul.` });
    add(4, 'tag', { title: 'Le tag', fiche: 'cu-tag', moment: 'instru', dose: 2,
      text: `Pour une vraie fin : répète la dernière phrase en évitant le 1 (${ch('Am7')} à la place de ${ch('C')}), et garde ${ch('G13')} ${ch('C(add9)')} pour la dernière fois.` });
  }
  if (secs.some((s) => s.type === 'vamp' && s.ev.length)) {
    add(4, 'vamp', { title: 'Tenir le vamp', fiche: 'cu-vamp', moment: 'chant', dose: 1,
      text: 'Pendant le vamp : la même boucle à chaque tour, un seul détail qui change (registre, basse, rythme).' }, 'Vamp');
    add(4, 'svamp', { title: 'Sortir du vamp', fiche: 'cu-sortir-vamp', moment: 'instru', dose: 2,
      text: `Pour sortir : ${ch('Dm9')} ${ch('G9sus4')} ${ch('G13')}, puis ${ch('C(add9)')}, sur le signe du conducteur.` }, 'Vamp');
  }
  const nRef = secs.filter((s) => s.type === 'refrain' && s.ev.length).length;
  if (!minor && (nRef >= 2 || secs.some((s) => s.type === 'refrain' && s.ev.some((e) => e.loop != null)))) {
    add(4, 'mod', { title: 'Le dernier refrain plus haut', fiche: 'mod-demi-ton', moment: 'instru', dose: 3, verify: false,
      text: `Si le conducteur le prévoit : le dernier refrain un demi-ton plus haut, en passant par ${ch('Ab7')} (le 5 de la nouvelle tonalité, ${ch('Db')}).` }, 'Refrain');
  }
  return out.filter((s) => byId.has(s.fiche));
}

// ------------------------------------------------------------------ Affichage d’une grille
function chordHtml(lab, kd, kt, nash) {
  if (NC.test(lab)) return '<span class="sc nc"><b>N.C.</b></span>';
  if (!parseChord(lab)) return `<span class="sc bad" title="Accord non reconnu"><b>${esc(lab)}</b></span>`;
  const n = nash ? nashOf(trChord(lab, kt)) : '';
  return `<span class="sc"><b>${esc(trChord(lab, kd))}</b>${n ? `<small>${esc(n)}</small>` : ''}</span>`;
}
export function songHtml(song, disp, { nash = true, lyr = true } = {}) {
  const kd = relKey(song.key, disp, song.minor);
  const kt = relKey(song.key, 'C', false);
  const labs = sectionLabels(song);
  return (song.sections || []).map((s, i) => {
    const body = String(s.text || '').split('\n').map(classify).map((ln) => {
      if (ln.k === 'blank') return lyr ? '<div class="gap"></div>' : '';
      if (ln.k === 'lyr') return lyr ? `<p class="lyr">${esc(ln.txt)}</p>` : '';
      if (ln.k === 'grid') {
        return `<div class="gl">${ln.items.map((x) => {
          if (x.t === 'ch' || x.t === 'bad') return chordHtml(x.v, kd, kt, nash);
          if (x.t === 'bar') return '<i class="bar" aria-hidden="true"></i>';
          if (x.t === 'rep') return `<span class="rep">${esc(x.v)}</span>`;
          if (x.t === 'pct') return '<span class="sc pct"><b>%</b></span>';
          if (x.t === 'slash') return '<span class="sls">/</span>';
          if (x.t === 'nc') return '<span class="sc nc"><b>N.C.</b></span>';
          return '';
        }).join('')}</div>`;
      }
      if (!lyr) {
        const cs = ln.segs.filter((x) => x.ch);
        return cs.length ? `<div class="gl">${cs.map((x) => chordHtml(x.ch, kd, kt, nash)).join('')}</div>` : '';
      }
      return `<p class="cpl">${ln.segs.map((x) => `<span class="cps">${x.ch ? chordHtml(x.ch, kd, kt, nash) : '<span class="sc empty"><b> </b></span>'}<span class="cpt">${esc(x.txt) || ' '}</span></span>`).join('')}</p>`;
    }).join('');
    return `<section class="sg-sec t-${esc(s.type)}"><h3 class="sg-h">${esc(labs[i])}</h3>${body || '<p class="sub">Section vide.</p>'}</section>`;
  }).join('');
}
// Bilan d’une section (éditeur) : nombre d’accords, accords non reconnus.
export function checkText(text) {
  const lines = String(text || '').split('\n').map(classify);
  const bad = lines.flatMap((l) => l.bad || []);
  const n = events(text).length;
  const lyr = lines.some((l) => l.k === 'lyr' || (l.k === 'cp' && l.segs.some((x) => x.txt.trim())));
  return { n, bad: [...new Set(bad)], lyr };
}

// ------------------------------------------------------------------ Enchaîner deux chants
export function transitionHint(a, b) {
  if (!a || !b) return null;
  const ta = a.key;
  const tb = b.key;
  const d = semis(ta, tb);
  const dom = dominantOf(tb);
  const tgt = keyName(tb, b.minor);
  let r;
  if (d === 0 && !!a.minor === !!b.minor) r = { fiche: 'cu-ench-annonce', text: `Même tonalité : tiens un fond doux sur ${ch(ta + (a.minor ? 'm9' : '(add9)'))} pendant l’annonce, puis lance le chant.` };
  else if (d === 1) r = { fiche: 'mod-demi-ton', text: `Un demi-ton plus haut : ${ch(dom + '7')}, le 5 de ${ch(tgt)}, puis le chant.` };
  else if (d === 2) r = { fiche: 'mod-ton', text: `Un ton plus haut : ${ch(dom + '7sus4')} ${ch(dom + '7')}, puis ${ch(tgt)}.` };
  else if (d === 5 && !a.minor && !b.minor) r = { fiche: 'mod-quarte', text: `Une quarte plus haut : ${ch(ta)} devient ${ch(ta + '7')}, qui mène à ${ch(tgt)}.` };
  else if (d === 7 && !a.minor && !b.minor) {
    const piv = spell((ton(ta).l + 5) % 7, (ton(ta).pc + 9) % 12);
    r = { fiche: 'cu-ench-pivot', text: `Tonalités voisines : ${ch(piv + 'm7')} (le 6 de l’ancienne, le 2 de la nouvelle), ${ch(dom + '7')}, puis ${ch(tgt)}.` };
  } else r = { fiche: 'cu-ench-dominante', text: `Par la dominante : ${ch(dom + '7sus4')} ${ch(dom + '7')}, le 5 de ${ch(tgt)}, efface l’ancienne tonalité.` };
  if (a.tempo && b.tempo && (Math.abs(a.tempo - b.tempo) >= 20 || (a.feel && b.feel && a.feel !== b.feel && a.feel !== 'libre' && b.feel !== 'libre'))) {
    r.tempo = true;
    r.text += ` Le tempo change (${a.tempo} → ${b.tempo}) : installe le nouveau feel avant que la voix entre.`;
  }
  return r;
}
