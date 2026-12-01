// Plan de travail : jusqu’à trois séances par jour, chacune en quatre blocs
// (échauffement, notion du jour, exercice dans plusieurs tonalités, quiz flash).
import { CYCLE4 } from './theory.js';
import { ITEMS, byId } from './data.js';
import { state, save, today } from './store.js';

export const SEANCES = [
  { n: 1, id: 'harmonie', title: 'Harmonie', desc: 'Voicings, accords de passage, réharmonisation.', rubs: ['lecons', 'passage'], quiz: ['degres', 'domsec', 'triton', 'tritnotes', 'modal', 'relatif', 'clavier', 'contenu:passage'] },
  { n: 2, id: 'mouvements', title: 'Mouvements, riffs et runs', desc: 'Grâces, voix intérieures, riffs et runs.', rubs: ['mouvements', 'riffs'], quiz: ['oreille:mouvements', 'oreille:riffs', 'contenu:mouvements', 'contenu:riffs'] },
  { n: 3, id: 'culte', title: 'Au culte et rythme', desc: 'Intros, fins, prière, enchaînements, patterns et dynamique.', rubs: ['culte', 'rythme'], quiz: ['oreille:rythme', 'contenu:culte', 'contenu:rythme'] },
];

const dayNum = () => Math.floor(Date.now() / 86400000 - new Date().getTimezoneOffset() / 1440);

export function activeSessions() {
  const n = Math.max(1, Math.min(3, state.settings.nbSeances || 3));
  if (n === 3) return SEANCES;
  const d = dayNum();
  return Array.from({ length: n }, (_, j) => SEANCES[(d + j) % 3]).sort((a, b) => a.n - b.n);
}

export function blockDurations() {
  const f = (state.settings.dur || 30) / 30;
  return [5, 10, 10, 5].map((x) => Math.max(1, Math.round(x * f)));
}

// Prochaine notion non acquise, en commençant par le niveau choisi.
export function pickNext(rubs, exclude = []) {
  const lvl = state.settings.niveau || 2;
  const rank = (i) => (i.niveau === lvl ? 0 : i.niveau === lvl + 1 ? 1 : i.niveau < lvl ? 2 : 3);
  const c = ITEMS.map((it, idx) => ({ it, idx })).filter(({ it }) => rubs.includes(it.r) && !state.acquired[it.id] && !exclude.includes(it.id));
  c.sort((a, b) => rank(a.it) - rank(b.it) || a.idx - b.idx);
  if (c.length) return c[0].it.id;
  const all = ITEMS.filter((it) => rubs.includes(it.r));
  return all.length ? all[dayNum() % all.length].id : null;
}

export function dayPlan() {
  const d = today();
  let p = state.sessions[d];
  if (!p || !p.picks) {
    const dn = dayNum();
    p = { picks: {}, warm: {}, keys: {}, done: {} };
    const progs = ITEMS.filter((i) => i.r === 'progressions');
    SEANCES.forEach((s, j) => {
      const rubs = s.n === 1 ? (dn % 2 === 0 && ITEMS.some((i) => i.r === 'lecons' && !state.acquired[i.id]) ? ['lecons'] : ['passage'])
        : [s.rubs[dn % 2]];
      p.picks[s.n] = pickNext(rubs) || pickNext(s.rubs);
      if (progs.length) p.warm[s.n] = progs[(dn * 3 + j) % progs.length].id;
      const k0 = (dn * 5 + j * 4) % 12;
      p.keys[s.n] = [0, 1, 2].map((x) => CYCLE4[(k0 + x) % 12]);
    });
    state.sessions[d] = p;
    // On garde au plus 120 jours d’historique.
    const days = Object.keys(state.sessions).sort();
    while (days.length > 120) delete state.sessions[days.shift()];
    save();
  }
  return p;
}

// Tonalités de l’exercice : le cycle des quartes, à partir d’un point qui tourne chaque jour.
export function exerciseKeys() {
  const n = Math.max(3, Math.round(6 * (state.settings.dur || 30) / 30));
  const k0 = dayNum() % 12;
  return Array.from({ length: Math.min(12, n) }, (_, j) => CYCLE4[(k0 + j) % 12]);
}

export function markDone(n) {
  const p = dayPlan();
  p.done[n] = true;
  save();
}
export function streak() {
  let c = 0;
  const d = new Date();
  for (;;) {
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const s = state.sessions[iso];
    if (s && s.done && Object.keys(s.done).length) c++;
    else if (c > 0 || iso !== today()) break;
    d.setDate(d.getDate() - 1);
  }
  return c;
}
export const pickedItem = (n) => byId.get(dayPlan().picks[n]);
