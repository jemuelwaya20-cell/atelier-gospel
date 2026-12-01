// Notes, tonalités et transposition (notation américaine, C4 = C central).
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LPC = [0, 2, 4, 5, 7, 9, 11];
const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// dl : décalage en lettres, ds : décalage en demi-tons depuis C (toujours entre -6 et +5).
export const KEYS = [
  { id: 'C', dl: 0, ds: 0, flat: false },
  { id: 'Db', dl: 1, ds: 1, flat: true },
  { id: 'D', dl: 1, ds: 2, flat: false },
  { id: 'Eb', dl: 2, ds: 3, flat: true },
  { id: 'E', dl: 2, ds: 4, flat: false },
  { id: 'F', dl: 3, ds: 5, flat: true },
  { id: 'Gb', dl: -3, ds: -6, flat: true },
  { id: 'G', dl: -3, ds: -5, flat: false },
  { id: 'Ab', dl: -2, ds: -4, flat: true },
  { id: 'A', dl: -2, ds: -3, flat: false },
  { id: 'Bb', dl: -1, ds: -2, flat: true },
  { id: 'B', dl: -1, ds: -1, flat: false },
];
export const KEY = Object.fromEntries(KEYS.map((k) => [k.id, k]));
// Cycle des quartes, pour travailler dans plusieurs tonalités.
export const CYCLE4 = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'B', 'E', 'A', 'D', 'G'];

const ACC = { '': 0, '#': 1, '##': 2, b: -1, bb: -2 };
export function parse(tok) {
  const m = /^([A-G])(##|bb|#|b|)(-?\d+)$/.exec(tok);
  if (!m) throw new Error('Note inconnue : ' + tok);
  return { l: LETTERS.indexOf(m[1]), a: ACC[m[2]], o: +m[3] };
}
export const midiOf = (n) => 12 * (n.o + 1) + LPC[n.l] + n.a;

function simple(midi, flat) {
  const name = (flat ? FL : SH)[((midi % 12) + 12) % 12];
  const l = LETTERS.indexOf(name[0]);
  const a = name.length > 1 ? (name[1] === '#' ? 1 : -1) : 0;
  return { l, a, o: Math.floor((midi - LPC[l] - a) / 12) - 1 };
}
const awkward = (n) => n.a > 1 || n.a < -1 || (n.a === -1 && (n.l === 0 || n.l === 3)) || (n.a === 1 && (n.l === 2 || n.l === 6));

// Transposition « orthographiée » : la lettre bouge avec l’intervalle, l’altération suit.
export function trSpelled(n, key) {
  if (!key || key.id === 'C') return { ...n };
  const abs = n.o * 7 + n.l + key.dl;
  const l = ((abs % 7) + 7) % 7;
  const o = Math.floor(abs / 7);
  const target = midiOf(n) + key.ds;
  return { l, a: target - (12 * (o + 1) + LPC[l]), o };
}
export function tr(n, key) {
  const r = trSpelled(n, key);
  return awkward(r) ? simple(midiOf(r), key ? key.flat : false) : r;
}
// Transposition d’un groupe de notes (un accord) : si une note est mal écrite, tout l’accord est réécrit
// du même côté (dièses ou bémols) pour rester lisible et cohérent.
export function trGroup(ns, key) {
  const r = ns.map((n) => trSpelled(n, key));
  const bad = r.filter(awkward);
  if (!bad.length) return { notes: r, side: null };
  const side = bad.some((n) => n.a > 0) ? 'flat' : 'sharp';
  return { notes: r.map((n) => simple(midiOf(n), side === 'flat')), side };
}
export function respell(n, side) { return side ? simple(midiOf(n), side === 'flat') : n; }
export const accStr = (a) => (a > 0 ? '#'.repeat(a) : a < 0 ? 'b'.repeat(-a) : '');
export const nameOf = (n, oct) => LETTERS[n.l] + accStr(n.a) + (oct ? n.o : '');

// Accords : la fondamentale et la basse se transposent, le reste du symbole ne bouge pas.
const ROOT = /^([A-G])(#|b)?/;
export function trChord(label, key, side) {
  if (!key || key.id === 'C' || !ROOT.test(label)) return label;
  let body = label;
  let bass = '';
  const sl = /\/([A-G])(#|b)?$/.exec(label);
  if (sl) { body = label.slice(0, sl.index); bass = sl[1] + (sl[2] || ''); }
  const m = ROOT.exec(body);
  const conv = (s) => {
    let n = tr(parse(s + '4'), key);
    if (side) n = respell(trSpelled(parse(s + '4'), key), side);
    return nameOf(n, false);
  };
  let out = conv(m[1] + (m[2] || '')) + body.slice(m[0].length);
  if (bass) out += '/' + conv(bass);
  return out;
}
export function trNoteText(s, key) {
  const m = /^([A-G])(#|b)?(-?\d)?$/.exec(s);
  if (!m) return s;
  const n = tr(parse(m[1] + (m[2] || '') + (m[3] || '4')), key);
  return nameOf(n, m[3] != null);
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);
// Texte : [Accord] et {Note} sont transposés et mis en forme.
export function trText(s, key) {
  return esc(s)
    .replace(/@T/g, '<b class="ch">' + (key ? key.id : 'C') + '</b>')
    .replace(/\[([^\]]+)\]/g, (_, c) => '<b class="ch">' + esc(trChord(c, key)) + '</b>')
    .replace(/\{([^}]+)\}/g, (_, n) => '<b class="nt">' + esc(trNoteText(n, key)) + '</b>');
}
export const plainText = (s, key) => String(s).replace(/@T/g, key ? key.id : 'C').replace(/\[([^\]]+)\]/g, (_, c) => trChord(c, key)).replace(/\{([^}]+)\}/g, (_, n) => trNoteText(n, key));

// Noms de notes isolés dans un libellé (« D# · E », « C-D-E ») : transposés un par un.
export function trTokens(str, key) {
  if (!key || key.id === 'C') return str;
  return String(str).replace(/(^|[^A-Za-z])([A-G])(#|b)?(-?\d)?(?![a-z])/g, (_, pre, l, a, o) => pre + trNoteText(l + (a || '') + (o || ''), key));
}

// Une note transposée hors du clavier (sous A0 ou au-dessus de C8) remonte ou descend d’une octave.
function fit(n) {
  while (midiOf(n) < 21) n.o++;
  while (midiOf(n) > 108) n.o--;
  return n;
}
// Chiffres Nashville, calculés sur le symbole écrit en C : Dm7 → 2 m7, C/E → 1/3, Bb → b7.
const degN = (l, a) => (a === '#' ? '#' : a === 'b' ? 'b' : '') + (LETTERS.indexOf(l) + 1);
export function nashOf(label) {
  const m = /^([A-G])(#|b)?(.*?)(?:\/([A-G])(#|b)?)?$/.exec(label || '');
  if (!m) return '';
  const body = m[3] || '';
  return degN(m[1], m[2]) + (body ? ' ' + body : '') + (m[4] ? '/' + degN(m[4], m[5]) : '');
}

// Préparation d’un exemple pour une tonalité : notes orthographiées + midi.
export function prepareSteps(steps, keyId) {
  const key = KEY[keyId] || KEY.C;
  return steps.map((s) => {
    const o = { ...s };
    if (s.k === 'c') {
      const L = s.L.map(parse);
      const R = s.R.map(parse);
      const g = trGroup(L.concat(R), key);
      g.notes.forEach(fit);
      o.Lo = g.notes.slice(0, L.length);
      o.Ro = g.notes.slice(L.length);
      o._L = o.Lo.map(midiOf);
      o._R = o.Ro.map(midiOf);
      o.label = trChord(s.l, key, g.side);
      const grp = (list) => (list || []).map((x) => [].concat(x).map((t) => fit(tr(parse(t), key))));
      if (s.pre) o.preO = grp(s.pre);
      if (s.preL) o.preLO = grp(s.preL);
      if (s.crush) o.crushO = s.crush.map((t) => fit(tr(parse(t), key)));
      if (s.lh) o._lh = s.lh.map(([t, off]) => [midiOf(fit(tr(parse(t), key))), off]);
      o._pre = o.preO ? o.preO.map((g2) => g2.map(midiOf)) : null;
      o._preL = o.preLO ? o.preLO.map((g2) => g2.map(midiOf)) : null;
      o._crush = o.crushO ? o.crushO.map(midiOf) : null;
    } else if (s.k === 'f') {
      o.no = s.n.map((x) => {
        const n = fit(tr(parse(x[0]), key));
        return { n, m: midiOf(n), off: x[1], f: x[2] || null, gk: x[3] || 0 };
      });
      o.label = trTokens(s.l, key);
      o.nnT = (s.nn || []).map((x) => trTokens(x, key));
      if (s.stop) o.stopM = s.stop.map((x) => midiOf(fit(tr(parse(x), key))));
    } else {
      o.label = s.l;
    }
    return o;
  });
}
