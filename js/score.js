// Partition simplifiée (deux portées) générée à partir des mêmes étapes, rendue par abcjs.
// Le rythme est approximatif : la partition sert à lire les notes, le clavier et le son donnent le rythme exact.
import { LETTERS, midiOf } from './theory.js';

const pitch = (n) => {
  const L = LETTERS[n.l];
  return n.o >= 5 ? L.toLowerCase() + "'".repeat(n.o - 5) : L + ','.repeat(Math.max(0, 4 - n.o));
};
const accMark = (a) => (a === 1 ? '^' : a === 2 ? '^^' : a === -1 ? '_' : a === -2 ? '__' : '=');
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function lenStr(x) {
  const q = Math.round(x * 4);
  if (q <= 0) return '/4';
  const g = gcd(q, 4);
  const num = q / g;
  const den = 4 / g;
  if (den === 1) return num === 1 ? '' : String(num);
  return (num === 1 ? '' : String(num)) + '/' + den;
}
const CHORD_LEN = [1, 2, 3, 4, 6, 8];
const FILL_LEN = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8];
const nearest = (x, arr) => arr.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), arr[0]);

class Voice {
  constructor() { this.tok = []; this.acc = new Map(); }
  bar(sym) { this.tok.push(sym || '|'); this.acc.clear(); }
  note(n, keep) {
    const key = n.l + ':' + n.o;
    const cur = this.acc.has(key) ? this.acc.get(key) : 0;
    let s = '';
    if (n.a !== cur) { s = accMark(n.a); if (!keep) this.acc.set(key, n.a); }
    return s + pitch(n);
  }
  chord(ns, len, sym, graces) {
    const g = graces && graces.length ? '{' + graces.map((x) => accMark(x.a).replace('=', '') + pitch(x)).join('') + '}' : '';
    const body = ns.length === 1 ? this.note(ns[0]) : '[' + ns.map((n) => this.note(n)).join('') + ']';
    this.tok.push((sym ? `"${sym.replace(/"/g, '')}"` : '') + g + body + lenStr(len));
  }
  rest(len) { this.tok.push('x' + lenStr(len)); }
}

export function toAbc(steps) {
  const rh = new Voice();
  const lh = new Voice();
  const sorted = (arr) => [...arr].sort((p, q) => midiOf(p) - midiOf(q));
  steps.forEach((s, i) => {
    if (s.k === 's') {
      if (rh.tok.length) { rh.tok[rh.tok.length - 1] = '||'; lh.tok[lh.tok.length - 1] = '||'; }
      return;
    }
    if (s.k === 'c') {
      const len = s.d ? nearest(Math.min(8, s.d * 2), CHORD_LEN) : 1;
      const gr = (s.preO || []).flat().concat(s.crushO || []);
      if (s.Ro.length) rh.chord(sorted(s.Ro), len, s.label, gr); else rh.rest(len);
      if (s.Lo.length) lh.chord(sorted(s.Lo), len, null, (s.preLO || []).flat()); else lh.rest(len);
    } else if (s.k === 'f') {
      const offs = [...new Set(s.no.filter((x) => !x.f).map((x) => x.off))].sort((p, q) => p - q);
      offs.forEach((off, j) => {
        const nxt = j + 1 < offs.length ? offs[j + 1] : Math.max(off + 0.5, s.d);
        const len = nearest((nxt - off) * 2, FILL_LEN);
        const main = s.no.filter((x) => !x.f && x.off === off);
        const gr = s.no.filter((x) => x.f && x.off === off).map((x) => x.n);
        const up = main.filter((x) => (s.h === 'R' ? true : s.h === 'L' ? false : x.m >= 60)).map((x) => x.n);
        const down = main.filter((x) => (s.h === 'R' ? false : s.h === 'L' ? true : x.m < 60)).map((x) => x.n);
        if (up.length) rh.chord(sorted(up), len, null, s.h === 'L' ? [] : gr); else rh.rest(len);
        if (down.length) lh.chord(sorted(down), len, null, s.h === 'L' ? gr : []); else lh.rest(len);
      });
    }
    if (i < steps.length - 1) { rh.bar(); lh.bar(); }
  });
  rh.tok.push('|]'); lh.tok.push('|]');
  return ['X:1', 'M:none', 'L:1/8', 'K:C', '%%staves {1 2}', 'V:1 clef=treble', 'V:2 clef=bass',
    '[V:1] ' + rh.tok.join(' '), '[V:2] ' + lh.tok.join(' ')].join('\n');
}

let abcP = null;
function loadAbc() {
  if (window.ABCJS) return Promise.resolve();
  if (!abcP) {
    abcP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/abcjs-basic-min.js';
      s.onload = res;
      s.onerror = () => { abcP = null; rej(new Error('abcjs')); };
      document.head.append(s);
    });
  }
  return abcP;
}
export async function renderScore(host, steps) {
  await loadAbc();
  const w = Math.max(320, host.clientWidth - 8);
  window.ABCJS.renderAbc(host, toAbc(steps), {
    responsive: 'resize', staffwidth: w, scale: 0.92, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4,
    wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: 4 },
  });
}
