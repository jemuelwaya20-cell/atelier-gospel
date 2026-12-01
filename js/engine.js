// Transforme un exemple (étapes déjà transposées) en notes jouées dans le temps.
// Modes : 'lent' (60 %, régulier), 'chant' (tempo du chant, jeu humanisé), 'pro' (runs à la vitesse d’un pianiste confirmé).
import { nameOf, midiOf } from './theory.js';

const RANK = { next: 0, held: 1, on: 2 };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function gauss() { let u = 0; let v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

export function compile(steps, o) {
  const notes = [];
  const stepT = [];
  let t = 0;
  let prev = null;
  let ring = [];
  const human = o.mode !== 'lent';
  const jit = o.mode === 'pro' ? 0.011 : o.mode === 'chant' ? 0.007 : 0;
  const vj = human ? 0.07 : 0.02;
  const rv = () => 1 + gauss() * vj;
  const spb0 = 60 / (o.bpm * o.pct * (o.mode === 'lent' ? 0.6 : 1));
  const end = (n, at) => { if (n.t1 == null || n.t1 > at) n.t1 = Math.max(at, n.t0 + 0.03); };
  // Même note rejouée presque en même temps : on garde seulement la nouvelle.
  const retire = (r, at) => { if (at - r.t0 < 0.05) r.dead = true; else end(r, at - 0.01); };
  const a = o.a || 0;
  const b = o.b == null ? steps.length - 1 : o.b;
  for (let si = a; si <= b; si++) {
    const s = steps[si];
    stepT.push(t);
    const spb = spb0 * (s.rit || 1);
    const v = s.v != null ? s.v : o.dyn;
    if (s.k === 'c') {
      const tieL = prev && !s.arpL && !prev.arpL && same(prev._L, s._L);
      const holdR = s.hold === 'R';
      const keep = [];
      ring.forEach((n) => {
        if (n.kind === 'c' && n.h === 'L' && tieL && s._L.includes(n.m)) keep.push(n);
        else if (n.kind === 'c' && n.h === 'R' && holdR && s._R.includes(n.m)) keep.push(n);
        else if (s.blur) keep.push(n);
        else end(n, t + 0.012);
      });
      ring = keep;
      const has = (h, m) => keep.some((n) => n.h === h && n.m === m);
      const nL = s._L.length;
      const lj = human ? gauss() * jit : 0;
      [['_pre', 'R'], ['_preL', 'L']].forEach(([k, h]) => {
        (s[k] || []).forEach((g, j, arr) => {
          const t0 = t - (arr.length - j) * 0.07 + lj;
          g.forEach((m) => notes.push({ m, t0, t1: t0 + 0.075, v: v * 0.5, h, kind: 'p', si }));
        });
      });
      (s._crush || []).forEach((m) => notes.push({ m, t0: t + lj, t1: t + lj + 0.085, v: v * 0.62, h: 'R', kind: 'p', si }));
      s._L.forEach((m, j) => {
        if (has('L', m)) return;
        let t0 = t - 0.006 + lj + (human ? j * 0.004 : 0);
        if (s.arpL) t0 = t + j * s.arpL * spb;
        if (s.roll) t0 = t + j * s.roll * spb;
        const n = { m, t0, t1: null, v: v * (j === 0 ? 0.86 : 0.72) * rv(), h: 'L', kind: 'c', si };
        notes.push(n); ring.push(n);
      });
      (s.hits || [0]).forEach((hb, hi) => {
        const hj = human ? gauss() * jit : 0;
        s._R.forEach((m, j) => {
          if (hi === 0 && has('R', m)) return;
          let t0 = t + hb * spb + hj + (human ? j * 0.005 : j * 0.004);
          if (s.roll && hi === 0) t0 = t + (nL + j) * s.roll * spb;
          ring.forEach((n) => { if (n.h === 'R' && n.m === m && n.t0 < t0) retire(n, t0); });
          const top = j === s._R.length - 1;
          const hw = s.hv ? (s.hv[hi] != null ? s.hv[hi] : 0.78) : (hi > 0 ? 0.78 : 1);
          const n = { m, t0, t1: null, v: v * (top ? 0.98 : 0.8) * hw * rv(), h: 'R', kind: 'c', si };
          notes.push(n); ring.push(n);
        });
      });
      (s._lh || []).forEach(([m, off]) => {
        const t0 = t + off * spb + (human ? gauss() * jit * 0.6 : 0);
        ring.forEach((n) => { if (n.h === 'L' && n.m === m && n.t0 < t0) retire(n, t0); });
        const n = { m, t0, t1: null, v: v * 0.74 * rv(), h: 'L', kind: 'c', si };
        notes.push(n); ring.push(n);
      });
      prev = s;
    } else if (s.k === 'f') {
      if (s.cutL) {
        ring.forEach((n) => { if (n.h === 'L') end(n, t + 0.01); });
        ring = ring.filter((n) => n.h !== 'L');
        if (prev) prev = { ...prev, _L: [] };
      }
      if (s.stop) {
        const stopM = s.stopM || [];
        ring = ring.filter((n) => { if (stopM.includes(n.m)) { end(n, t + 0.01); return false; } return true; });
      }
      const main = s.no.filter((x) => !x.f);
      let offs = [...new Set(main.map((x) => x.off))].sort((p, q) => p - q);
      const map = new Map(offs.map((x) => [x, x]));
      if (o.swing && o.mode !== 'lent') offs.forEach((x) => { const fr = x - Math.floor(x); if (Math.abs(fr - 0.5) < 1e-6) map.set(x, Math.floor(x) + 2 / 3); });
      if (o.mode === 'pro' && s.run && offs.length > 3) {
        // Run « pro » : il part plus tard, accélère et se pose sur la même arrivée.
        const last = offs[offs.length - 1];
        const first = offs[0];
        const pace = (s.pace || 0.052) / spb;
        const span = Math.min(last - first, (offs.length - 1) * pace);
        const start = last - span;
        offs.forEach((x, i) => { const u = i / (offs.length - 1); map.set(x, start + span * (1 - Math.pow(1 - u, 1.45))); });
      }
      const lgN = s.leg ? (s.legN || 1) : 0;
      const pos = offs.map((x) => map.get(x));
      s.no.forEach((x) => {
        const base = t + map.get(x.off) * spb + (human && !x.f ? gauss() * jit * 0.6 : 0);
        if (x.f) {
          const at = map.has(x.off) ? t + map.get(x.off) * spb : t + x.off * spb;
          const tg = x.f === 'g' ? at - (x.gk + 1) * 0.07 : at;
          notes.push({ m: x.m, t0: tg, t1: tg + 0.085, v: v * (x.f === 'g' ? 0.5 : 0.6), h: s.h, kind: 'f', si, num: null, g: 1 });
          return;
        }
        const oi = offs.indexOf(x.off);
        ring = ring.filter((r) => { if (r.m === x.m && r.t0 < base) { retire(r, base); return false; } return true; });
        const accent = s.acc && s.acc.includes(oi) ? 1.18 : 1;
        const n = { m: x.m, t0: base, t1: null, v: v * 0.8 * rv() * accent, h: s.h, kind: 'f', si, num: s.nonum ? null : oi + 1 };
        if (lgN && oi + lgN < offs.length) n.t1 = t + pos[oi + lgN] * spb + 0.02;
        notes.push(n);
        if (n.t1 == null) ring.push(n);
      });
    } else {
      ring.forEach((n) => end(n, t + 0.05));
      ring = [];
      prev = null;
    }
    t += s.d * spb;
  }
  stepT.push(t);
  notes.forEach((n) => { if (n.t1 == null) n.t1 = t + 1.6; });
  const out = notes.filter((n) => !n.dead);
  out.sort((p, q) => p.t0 - q.t0);
  return { notes: out, stepT, total: t, spb: spb0, a };
}

// État du clavier à l’instant t pendant l’étape i (live) ou en vue figée.
export function stateAt(c, steps, t, i, live) {
  const st = new Map();
  const s = steps[i];
  const ti = live ? t : (c.stepT[i - c.a] || 0) + 0.001;
  c.notes.forEach((n) => {
    if (n.si !== i && n.kind !== 'p' && !n.g && n.t0 <= ti && ti < n.t1) st.set(n.m, { c: 'held', h: n.kind === 'c' ? n.h : 'P' });
  });
  if (!s) return st;
  if (s.k === 'c') {
    s._L.forEach((m) => st.set(m, { c: 'on', h: 'L' }));
    s._R.forEach((m) => st.set(m, { c: 'on', h: 'R' }));
    c.notes.forEach((n) => { if (n.si === i && n.kind === 'p' && (!live || (n.t0 <= t && t < n.t1 + 0.06))) st.set(n.m, { c: 'on', h: 'P' }); });
  } else if (s.k === 'f') {
    c.notes.forEach((n) => {
      if (n.si !== i) return;
      const snd = n.t0 <= t && t < n.t1;
      if (n.g) {
        if (!live || snd) { const e = st.get(n.m); if (!e || e.h !== 'P') st.set(n.m, { c: 'on', h: 'P' }); }
        return;
      }
      const ns = !live ? 'on' : t < n.t0 ? 'next' : (snd && t < n.t0 + 0.3) ? 'on' : 'held';
      const e = st.get(n.m);
      if (!e || e.h !== 'P' || RANK[ns] >= RANK[e.c]) st.set(n.m, { c: ns, h: 'P', num: n.num });
    });
  }
  return st;
}

// Ligne de notes sous le clavier.
export function noteLine(s, withOct) {
  const nm = (n) => nameOf(n, withOct);
  if (s.k === 'c') {
    const tag = s.arpL ? (s.arpL < 0.3 ? ' (roulé)' : ' (arpège)') : s.roll ? ' (roulé)' : '';
    const out = [['L', 'MG', s.Lo.map(nm).join(' · ') + tag], ['R', 'MD', s.Ro.map(nm).join(' · ')]];
    if (s.preO) out.push(['P', 'grâce', s.preO.map((g) => g.map(nm).join('+')).join(' · ') + ' → ' + graceTarget(s.preO[s.preO.length - 1], s.Ro, s._R, nm)]);
    if (s.preLO) out.push(['P', 'grâce MG', s.preLO.map((g) => g.map(nm).join('+')).join(' · ') + ' → ' + graceTarget(s.preLO[s.preLO.length - 1], s.Lo, s._L, nm)]);
    if (s.crushO) out.push(['P', 'écrasé', s.crushO.map((n) => nm(n) + ' + ' + graceTarget([n], s.Ro, s._R, nm)).join(', ')]);
    return out;
  }
  if (s.k === 'f') {
    const hand = s.h === 'L' ? 'MG' : s.h === 'B' ? 'MG+MD' : 'MD';
    let groups;
    if (s.nnT && s.nnT.length) groups = s.nnT;
    else {
      const offs = [...new Set(s.no.filter((x) => !x.f).map((x) => x.off))].sort((p, q) => p - q);
      groups = offs.map((off) => {
        const pre = s.no.filter((x) => x.f && x.off === off).map((x) => nm(x.n));
        const main = s.no.filter((x) => !x.f && x.off === off).map((x) => nm(x.n)).join('+');
        return (pre.length ? '(' + pre.join(' ') + ') ' : '') + main;
      });
    }
    const txt = groups.map((g, j) => (groups.length > 1 ? (j + 1) + ' ' : '') + g).join(' · ');
    return [['P', hand, txt]];
  }
  return [];
}
function graceTarget(group, objs, midis, nm) {
  return group.map((n) => {
    const m = midiOf(n);
    for (const d of [1, 2, -1, -2]) { const i = midis.indexOf(m + d); if (i >= 0) return nm(objs[i]); }
    return '?';
  }).join('+');
}
