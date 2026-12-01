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
  settings: { theme: 'auto', vol: 0.85, mvol: 0.55, mode: 'chant', pct: 100, metro: false, full: false, score: false, showOct: true, dur: 30, niveau: 2, nbSeances: 3, nash: true, lat: 0 },
  lastExport: null,
};
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const d = JSON.parse(raw);
    return { ...structuredClone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...(d.settings || {}) } };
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
export function toggleFav(id) { if (state.fav[id]) delete state.fav[id]; else state.fav[id] = today(); save(); return !!state.fav[id]; }
export function setAcquired(id, on) { if (on) state.acquired[id] = today(); else delete state.acquired[id]; save(); }
export function exportData() {
  return JSON.stringify({ app: 'atelier-gospel', version: 1, exported: new Date().toISOString(), data: state }, null, 1);
}
export function importData(text) {
  const j = JSON.parse(text);
  const d = j && j.app === 'atelier-gospel' ? j.data : null;
  if (!d || typeof d !== 'object') throw new Error('Ce fichier ne vient pas d’Atelier Gospel.');
  for (const k of Object.keys(DEFAULTS)) {
    if (k === 'settings') state.settings = { ...DEFAULTS.settings, ...(d.settings || {}) };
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
