// Petits outils d’interface partagés.
import { state, save, exportData, today } from './store.js';
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const P = {
  home: '<path d="M3.5 10.5 12 4l8.5 6.5V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  lib: '<path d="M5 4h3v16H5zM10 4h3v16h-3z"/><path d="m15.2 5.1 2.9-.8 3.9 14.6-2.9.8z"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.4"/><path d="M12 17.2v.01"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M2.5 20.5h19"/>',
  set: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.6" fill="currentColor" stroke="none"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  prev: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  next: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.4M9.5 2.5h5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  ear: '<path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  note: '<path d="M9 18V5.5l11-2v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  down: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14"/>',
  up: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  key: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v8M16 5v8M8 13v6M12 13v6M16 13v6"/>',
  loop: '<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 12v-1.5a4 4 0 0 1 4-4h12M7 20.5 4 17.5l3-3"/><path d="M20 12v1.5a4 4 0 0 1-4 4H4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  wave: '<path d="M2.5 12c2.4-5.5 4.6-5.5 6.3 0s3.9 5.5 6.4 0 4-5.5 6.3 0"/>',
  drum: '<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M7 3.5l4 5.5M17 3.5l-4 5.5"/>',
  cup: '<path d="m6 14.5 6-6 6 6"/>',
  cdown: '<path d="m6 9.5 6 6 6-6"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.01"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

export const NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé', 'Pro'];
export const DOSES = ['', 'Discret', 'Coloré', 'Moment fort'];
export const MOMENTS = { chant: 'Pendant le chant', resp: 'Dans les respirations', instru: 'Intro, interlude, fin', priere: 'Pendant la prière' };
export const MOM_SHORT = { chant: 'Chant', resp: 'Respirations', instru: 'Instrumental', priere: 'Prière' };

export function doseHtml(d) {
  return `<span class="dose" data-d="${d}" title="Dosage : ${DOSES[d]}"><i></i><i></i><i></i><b>${DOSES[d]}</b></span>`;
}
export function momentsHtml(ms) {
  return (ms || []).map((m) => `<span class="mom ${m}">${MOMENTS[m]}</span>`).join('');
}

// Typographie française : espaces insécables avant : ; ! ? » et après «.
const NB = ' ';
const NNB = ' ';
export function fixTypo(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach((n) => {
    const v = n.nodeValue;
    const f = v.replace(/ ([;!?»])/g, NNB + '$1').replace(/ :/g, NB + ':').replace(/« /g, '«' + NB);
    if (f !== v) n.nodeValue = f;
  });
}

let toastT = 0;
export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

export function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// Thème clair / sombre / automatique.
export function applyTheme() {
  const t = state.settings.theme;
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
  const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', dark ? '#0D1020' : '#F3F4F9');
}

// Installation (Android : Chrome propose l’installation si l’app remplit les critères PWA).
export const install = { prompt: null };
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Sauvegarde : fichier JSON téléchargé, date retenue pour le rappel mensuel.
export function downloadBackup() {
  const blob = new Blob([exportData()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `atelier-gospel-sauvegarde-${today()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  state.lastExport = today();
  save();
  toast('Sauvegarde exportée');
}
export function daysSince(iso) {
  if (!iso) return Infinity;
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor((Date.now() - new Date(y, m - 1, d).getTime()) / 86400000);
}
