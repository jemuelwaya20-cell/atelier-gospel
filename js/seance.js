// Plan de travail : jusqu’à trois séances par jour, chacune en six blocs (échauffement, notion du jour,
// zone difficile, application au chant du dimanche, auto-évaluation, quiz flash), + répétition espacée des fiches.
import { KEYS } from './theory.js';
import { ITEMS, byId } from './data.js';
import { state, save, today, addDays, addReview } from './store.js';

export const SEANCES = [
  { n: 1, id: 'harmonie', title: 'Harmonie', desc: 'Voicings, accords de passage, progressions.', rubs: ['lecons', 'passage', 'progressions'], quiz: ['degres', 'domsec', 'triton', 'tritnotes', 'modal', 'relatif', 'clavier', 'progs', 'contenu:passage'] },
  { n: 2, id: 'mouvements', title: 'Mouvements, riffs et runs', desc: 'Grâces, voix intérieures, riffs et runs.', rubs: ['mouvements', 'riffs'], quiz: ['oreille:mouvements', 'oreille:riffs', 'contenu:mouvements', 'contenu:riffs'] },
  { n: 3, id: 'culte', title: 'Au culte et rythme', desc: 'Intros, fins, prière, enchaînements, patterns et dynamique.', rubs: ['culte', 'rythme'], quiz: ['progs', 'oreille:rythme', 'contenu:culte', 'contenu:rythme'] },
];
export const BLOCKS = ['Échauffement', 'Notion du jour', 'Zone difficile', 'Application au chant du dimanche', 'Auto-évaluation', 'Quiz flash'];
// Fiches gardées dans la bibliothèque, mais jamais proposées dans le plan du jour.
export const HORS_PLAN = ['rp-irreguliers', 'rp-cascade', 'rp-alterne', 'rp-final', 'pm-tons', 'pm-tierces-min', 'mod-tierce', 'dom-chaine', 'bh-gamme', 'pg-vamp'];

export const dayNum = () => Math.floor(Date.now() / 86400000 - new Date().getTimezoneOffset() / 1440);

export function activeSessions() {
  const n = Math.max(1, Math.min(3, state.settings.nbSeances || 3));
  if (n === 3) return SEANCES;
  const d = dayNum();
  return Array.from({ length: n }, (_, j) => SEANCES[(d + j) % 3]).sort((a, b) => a.n - b.n);
}

export function blockDurations() {
  const f = (state.settings.dur || 30) / 30;
  return [5, 8, 5, 8, 3, 1].map((x) => Math.max(1, Math.round(x * f)));
}

const inPlan = (it) => !HORS_PLAN.includes(it.id);
// Prochaine notion non acquise, en commençant par le niveau choisi.
export function pickNext(rubs, exclude = []) {
  const lvl = state.settings.niveau || 2;
  const rank = (i) => (i.niveau === lvl ? 0 : i.niveau === lvl + 1 ? 1 : i.niveau < lvl ? 2 : 3);
  const c = ITEMS.map((it, idx) => ({ it, idx })).filter(({ it }) => rubs.includes(it.r) && inPlan(it) && !state.acquired[it.id] && !exclude.includes(it.id));
  c.sort((a, b) => rank(a.it) - rank(b.it) || a.idx - b.idx);
  return c.length ? c[0].it.id : null;
}
function rotating(rubs) {
  const all = ITEMS.filter((it) => rubs.includes(it.r) && inPlan(it));
  return all.length ? all[dayNum() % all.length].id : null;
}
const WARM = () => ITEMS.filter((i) => i.r === 'progressions' && inPlan(i) && i.sec !== 'cantiques');
function randomKeys(n) {
  const ids = KEYS.map((k) => k.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, n);
}

export function dayPlan() {
  const d = today();
  let p = state.sessions[d];
  if (!p || !p.picks) {
    const dn = dayNum();
    p = { picks: {}, warm: {}, keys: {}, done: {} };
    const progs = WARM();
    SEANCES.forEach((s, j) => {
      // Les rubriques de la séance tournent d’un jour à l’autre ; on saute celles qui sont entièrement acquises.
      const order = s.rubs.map((_, x) => s.rubs[(dn + x) % s.rubs.length]);
      p.picks[s.n] = order.map((r) => pickNext([r])).find(Boolean) || rotating(s.rubs);
      if (progs.length) p.warm[s.n] = progs[(dn * 3 + j) % progs.length].id;
      p.keys[s.n] = randomKeys(3);
    });
    state.sessions[d] = p;
    // On garde au plus 120 jours d’historique.
    const days = Object.keys(state.sessions).sort();
    while (days.length > 120) delete state.sessions[days.shift()];
    save();
  }
  return p;
}

export function markDone(n) {
  const p = dayPlan();
  p.done[n] = true;
  addReview(p.picks[n]);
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

// ------------------------------------------------------------------ Répétition espacée des fiches
const RV_DAYS = [1, 3, 7, 15];
export function dueReviews() {
  const d = today();
  return Object.keys(state.review).filter((id) => byId.has(id) && state.review[id].due <= d)
    .sort((a, b) => state.review[a].due.localeCompare(state.review[b].due));
}
// Une tonalité pas encore jouée pour cette fiche, stable pendant la journée.
export function reviewKey(id) {
  const r = state.review[id] || { keys: [] };
  const used = new Set(['C', ...(r.keys || [])]);
  let pool = KEYS.map((k) => k.id).filter((k) => !used.has(k));
  if (!pool.length) pool = KEYS.map((k) => k.id).filter((k) => k !== 'C');
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return pool[(h + dayNum()) % pool.length];
}
export function reviewDone(id, ok) {
  const r = state.review[id];
  if (!r) return;
  const k = reviewKey(id);
  if (ok) { r.b = Math.min(RV_DAYS.length - 1, (r.b || 0) + 1); if (!r.keys.includes(k)) r.keys.push(k); } else r.b = 0;
  r.due = addDays(RV_DAYS[r.b]);
  r.last = today();
  save();
}

// ------------------------------------------------------------------ Application au chant du dimanche
// Un chant de la setlist (sinon de « Mes chants »), différent pour chaque séance du jour.
export function applicationSong(n) {
  const items = (state.setlist.items || []).filter((x) => state.songs[x.id]);
  if (items.length) {
    const x = items[(dayNum() + n - 1) % items.length];
    return { song: state.songs[x.id], key: x.key || state.songs[x.id].key, fromSetlist: true };
  }
  const songs = Object.values(state.songs);
  if (!songs.length) return null;
  const s = songs[(dayNum() + n - 1) % songs.length];
  return { song: s, key: s.key, fromSetlist: false };
}
