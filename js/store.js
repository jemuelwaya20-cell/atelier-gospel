// Données personnelles, enregistrées sur l’appareil (localStorage), avec export et import.
const KEY = 'atelier-gospel.v1';
const DEFAULTS = {
  acquired: {},
  fav: {},
  notes: {},
  quiz: {},
  sessions: {},
  last: null,
  keyOf: {},
  settings: { theme: 'auto', vol: 0.85, mvol: 0.55, mode: 'chant', pct: 100, metro: false, full: false, score: false, showOct: true, dur: 30, niveau: 2, nbSeances: 3, nash: true, lat: 0, lyr: true },
  lastExport: null,
  songs: {},
  setlist: { date: null, items: [] },
  review: {},
  tools: { padKey: 'C', padVol: 0.5, loop: '128', bpm: {}, loopVol: 0.7 },
};
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const d = JSON.parse(raw);
    return { ...structuredClone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...(d.settings || {}) }, tools: { ...DEFAULTS.tools, ...(d.tools || {}) }, setlist: { ...DEFAULTS.setlist, ...(d.setlist || {}) } };
  } catch (e) {
    return structuredClone(DEFAULTS);
  }
}
export const state = load();
let timer = null;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* stockage plein ou bloqué */ } }, 150);
}
export const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
export function addDays(n, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function toggleFav(id) { if (state.fav[id]) delete state.fav[id]; else state.fav[id] = today(); save(); return !!state.fav[id]; }
// Une fiche jouée ou acquise revient plus tard, dans une nouvelle tonalité (1, 3, 7 puis 15 jours).
export function addReview(id) { if (id && !state.review[id]) { state.review[id] = { b: 0, due: addDays(1), keys: [] }; save(); } }
export function setAcquired(id, on) { if (on) { state.acquired[id] = today(); addReview(id); } else delete state.acquired[id]; save(); }
export function exportData() {
  return JSON.stringify({ app: 'atelier-gospel', version: 1, exported: new Date().toISOString(), data: state }, null, 1);
}
export function importData(text) {
  const j = JSON.parse(text);
  const d = j && j.app === 'atelier-gospel' ? j.data : null;
  if (!d || typeof d !== 'object') throw new Error('Ce fichier ne vient pas d’Atelier Gospel.');
  for (const k of Object.keys(DEFAULTS)) {
    if (k === 'settings') state.settings = { ...DEFAULTS.settings, ...(d.settings || {}) };
    else if (k === 'tools' || k === 'setlist') { if (d[k]) state[k] = { ...structuredClone(DEFAULTS[k]), ...d[k] }; }
    else if (d[k] !== undefined) state[k] = d[k];
  }
  save();
}
export function resetAll() {
  const fresh = structuredClone(DEFAULTS);
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  save();
}
