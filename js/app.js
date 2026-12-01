// Démarrage : navigation, routes, thème, mise à jour (service worker).
import { state } from './store.js';
import { audio } from './audio.js';
import { stopAllPlayers } from './player.js';
import { icon, fixTypo, applyTheme, install } from './ui.js';
import { viewHome, viewBiblio, viewFiche, viewSeance, viewQuiz, viewSuivi, viewReglages } from './views.js';

const NAV = [
  ['', 'home', 'Aujourd’hui'],
  ['biblio', 'lib', 'Bibliothèque'],
  ['quiz', 'quiz', 'Quiz'],
  ['suivi', 'chart', 'Suivi'],
  ['reglages', 'set', 'Réglages'],
];

function shell() {
  document.body.innerHTML = `
    <a class="skip" href="#main">Aller au contenu</a>
    <nav class="nav" aria-label="Navigation principale">
      <a class="brand" href="#/" aria-label="Atelier Gospel, accueil"><img src="icons/icon-192.png" alt="" width="36" height="36"><span>Atelier<br>Gospel</span></a>
      ${NAV.map(([r, ic, l]) => `<a class="nv" data-r="${r}" href="#/${r}">${icon(ic)}<span>${l}</span></a>`).join('')}
    </nav>
    <div class="upd-banner" role="status" hidden><span>Nouvelle version disponible.</span><button type="button" class="btn primary">Mettre à jour</button></div>
    <main id="main" tabindex="-1"></main>`;
}

let cleanup = () => {};
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = new URLSearchParams(qs || '');
  const main = document.getElementById('main');
  try { cleanup(); } catch (e) { /* rien */ }
  stopAllPlayers();
  audio.stopAll();
  const top = parts[0] || '';
  document.querySelectorAll('.nav .nv').forEach((a) => {
    const r = a.dataset.r;
    const on = r === top || (r === 'biblio' && top === 'fiche') || (r === '' && top === 'seance');
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  main.className = 'v-' + (top || 'home');
  let c;
  switch (top) {
    case 'biblio': c = viewBiblio(main, parts[1] || 'lecons'); break;
    case 'fiche': c = viewFiche(main, decodeURIComponent(parts[1] || ''), params); break;
    case 'seance': c = viewSeance(main, parts[1] || '1'); break;
    case 'quiz': c = viewQuiz(main, parts[1]); break;
    case 'suivi': c = viewSuivi(main); break;
    case 'reglages': c = viewReglages(main); break;
    default: c = viewHome(main);
  }
  cleanup = c || (() => {});
  fixTypo(main);
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

// --- Mise à jour : le nouveau service worker attend ; l’utilisateur choisit quand l’activer.
let wantReload = false;
function showUpdate(worker) {
  const b = document.querySelector('.upd-banner');
  b.hidden = false;
  b.querySelector('button').onclick = () => {
    wantReload = true;
    b.querySelector('button').disabled = true;
    worker.postMessage({ type: 'SKIP_WAITING' });
  };
}
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
    });
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 60 * 60 * 1000);
  }).catch(() => {});
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.prompt = e; });
window.addEventListener('appinstalled', () => { install.prompt = null; });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

shell();
applyTheme();
audio.setVolume(state.settings.vol);
audio.setMetroVolume(state.settings.mvol);
window.addEventListener('hashchange', route);
route();
registerSW();
// Demande au navigateur de ne pas effacer les données de l’app (accordé plus facilement à une app installée).
if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {});
