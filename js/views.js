// Écrans de l’application. Chaque vue remplit <main> et renvoie une fonction de nettoyage.
import { RUBS, ITEMS, byId, rubOf, secOf, itemsOf, VERSION } from './data.js';
import { state, save, toggleFav, setAcquired, exportData, importData, resetAll, today } from './store.js';
import { Player, stopAllPlayers } from './player.js';
import { KEYS, KEY, trText, esc } from './theory.js';
import { icon, NIVEAUX, MOMENTS, MOM_SHORT, doseHtml, momentsHtml, toast, fmtDate, fixTypo, applyTheme, install, isStandalone, downloadBackup, daysSince } from './ui.js';
import { THEMES, buildSet, runQuiz, dueCount, boxes } from './quiz.js';
import { SEANCES, BLOCKS, dayPlan, activeSessions, blockDurations, markDone, streak, dueReviews, reviewKey, reviewDone, applicationSong } from './seance.js';
import { simpleNash, suggest, refOf, keyIdOf, keyName, relKey } from './song.js';
import { audio } from './audio.js';

const T = (s, k = 'C') => trText(s || '', KEY[k] || KEY.C);
const niv = (n) => `<span class="niv n${n}">${NIVEAUX[n - 1]}</span>`;
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const dateLong = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const acquiredIn = (rid) => itemsOf(rid).filter((i) => state.acquired[i.id]).length;

// ------------------------------------------------------------------ Aujourd’hui
export function viewHome(main) {
  const plan = dayPlan();
  const ses = activeSessions();
  const durs = blockDurations();
  const total = durs.reduce((a, b) => a + b, 0);
  const last = state.last && byId.get(state.last);
  const due = dueCount();
  const acq = ITEMS.filter((i) => state.acquired[i.id]).length;
  const st = streak();
  const rv = dueReviews();
  const nSl = (state.setlist.items || []).filter((x) => state.songs[x.id]).length;
  main.innerHTML = `
    <header class="page-h">
      <p class="eyebrow">${dateLong()}</p>
      <h1>Atelier Gospel</h1>
      <p class="sub">${st > 1 ? `${st} jours de travail d’affilée. ` : ''}${plural(ses.length, 'séance')} de ${total} min au programme.</p>
    </header>
    <section class="block">
      <div class="ses-grid">${ses.map((s) => {
        const it = byId.get(plan.picks[s.n]);
        const done = plan.done[s.n];
        return `<a class="ses-card${done ? ' done' : ''}" href="#/seance/${s.n}">
          <span class="ses-top"><span class="ses-n">Séance ${s.n}</span>${done ? `<span class="ses-ok">${icon('check')} Faite</span>` : `<span class="ses-d">${icon('timer')} ${total} min</span>`}</span>
          <b class="ses-t">${esc(s.title)}</b>
          <span class="ses-it"><span class="lbl">Notion du jour</span>${it ? esc(it.title) : '—'}</span>
          <span class="btn ${done ? 'ghost' : 'primary'}">${done ? 'Refaire' : 'Commencer'}</span>
        </a>`;
      }).join('')}</div>
    </section>
    <section class="block tiles">
      ${last ? `<a class="tile" href="#/fiche/${last.id}"><span class="lbl">Reprendre</span><b>${esc(last.title)}</b><span class="sub">${esc(rubOf(last.r).title)}</span></a>` : ''}
      <a class="tile" href="#/quiz/revision"><span class="lbl">Quiz</span><b>${due ? plural(due, 'question') + ' à revoir' : 'Révision à jour'}</b><span class="sub">Répétition espacée</span></a>
      <a class="tile" href="#/chants"><span class="lbl">Dimanche</span><b>${nSl ? `Setlist : ${plural(nSl, 'chant')}` : 'Préparer la setlist'}</b><span class="sub">${nSl && state.setlist.date ? esc(fmtDate(state.setlist.date)) + ' · mode Scène' : 'Mode Chant, pad de prière, boucles'}</span></a>
      <a class="tile" href="#/suivi"><span class="lbl">Suivi</span><b>${acq} / ${ITEMS.length} notions acquises</b><span class="sub">${Object.keys(state.fav).length} en favoris</span></a>
    </section>
    ${rv.length ? `<section class="block"><h2 class="h2">À rejouer aujourd’hui</h2>
      <p class="sub">Les fiches déjà travaillées reviennent après 1, 3, 7 puis 15 jours, chaque fois dans une nouvelle tonalité.</p>
      <div class="rv-list">${rv.slice(0, 4).map(rvRow).join('')}</div></section>` : ''}
    <section class="block">
      <h2 class="h2">Bibliothèque</h2>
      <div class="rub-grid">${RUBS.map((r) => {
        const n = itemsOf(r.id).length;
        const a = acquiredIn(r.id);
        return `<a class="rub-card" href="#/biblio/${r.id}"><b>${esc(r.title)}</b><span class="sub">${esc(r.intro)}</span>
          <span class="prog"><i style="width:${n ? (a / n) * 100 : 0}%"></i></span><span class="count">${a} / ${n} acquises</span></a>`;
      }).join('')}</div>
    </section>
    ${backupHint()}
    ${!isStandalone() ? `<section class="block install-hint"><p><b>Installer l’app sur la tablette</b> : dans Chrome, menu ⋮ puis « Ajouter à l’écran d’accueil » (ou « Installer l’application »). Elle marchera ensuite hors ligne.</p>${install.prompt ? '<button type="button" class="btn primary do-install">Installer maintenant</button>' : ''}</section>` : ''}`;
  const bi = main.querySelector('.do-install');
  if (bi) bi.addEventListener('click', doInstall);
  const bk = main.querySelector('.do-backup');
  if (bk) bk.addEventListener('click', () => { downloadBackup(); bk.closest('section').remove(); });
  bindReviews(main);
  return () => {};
}
// Répétition espacée : « rejoue la fiche X dans une nouvelle tonalité ».
function rvRow(id) {
  const it = byId.get(id);
  const k = reviewKey(id);
  return `<div class="rv" data-id="${id}">
    <a class="rv-t" href="#/fiche/${id}?k=${encodeURIComponent(k)}"><b>${esc(it.title)}</b><span class="sub">Rejoue-la en <b class="ch">${esc(k)}</b> · ${esc(rubOf(it.r).short || rubOf(it.r).title)}</span></a>
    <span class="btns"><button type="button" class="btn ghost rv-ko">À revoir</button><button type="button" class="btn primary rv-ok">${icon('check')}<span>Réussi</span></button></span>
  </div>`;
}
function bindReviews(root) {
  root.querySelectorAll('.rv').forEach((row) => {
    const id = row.dataset.id;
    const done = (ok) => {
      reviewDone(id, ok);
      toast(ok ? 'Bien joué : elle reviendra plus tard' : 'Elle reviendra demain');
      const list = row.parentElement;
      row.remove();
      if (list && !list.querySelector('.rv') && list.closest('section.block')) list.closest('section.block').remove();
    };
    row.querySelector('.rv-ok').addEventListener('click', () => done(true));
    row.querySelector('.rv-ko').addEventListener('click', () => done(false));
  });
}
// Rappel mensuel d’export, seulement s’il y a quelque chose à sauvegarder.
function backupHint() {
  const has = Object.keys(state.acquired).length + Object.keys(state.notes).length + Object.keys(state.fav).length + Object.keys(state.quiz).length + Object.keys(state.songs).length;
  const d = daysSince(state.lastExport);
  if (!has || d < 30) return '';
  return `<section class="block install-hint"><p><b>Sauvegarde</b> : ${d === Infinity ? 'tu n’as encore jamais exporté tes données' : `dernière sauvegarde il y a ${d} jours`}. Elles ne sont que sur cet appareil.</p><button type="button" class="btn primary do-backup">${icon('down')}<span>Exporter maintenant</span></button></section>`;
}
async function doInstall() {
  if (!install.prompt) return;
  install.prompt.prompt();
  try { await install.prompt.userChoice; } catch (e) { /* annulé */ }
  install.prompt = null;
}

// ------------------------------------------------------------------ Bibliothèque
const filt = { niv: 0, mom: '', fav: false, acq: '', q: '' };
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function match(it) {
  if (filt.niv && it.niveau !== filt.niv) return false;
  if (filt.mom && !(it.moments || []).includes(filt.mom)) return false;
  if (filt.fav && !state.fav[it.id]) return false;
  if (filt.acq === 'oui' && !state.acquired[it.id]) return false;
  if (filt.acq === 'non' && state.acquired[it.id]) return false;
  if (filt.q) {
    const hay = norm([it.title, it.lede, (it.steps || []).map((s) => s.l).join(' '), secOf(it) ? secOf(it).title : ''].join(' '));
    if (!norm(filt.q).split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
export function viewBiblio(main, rid) {
  const r = rubOf(rid) || RUBS[0];
  main.innerHTML = `
    <header class="page-h"><h1>Bibliothèque</h1></header>
    <nav class="tabs" aria-label="Rubriques">${RUBS.map((x) => `<a href="#/biblio/${x.id}" ${x.id === r.id ? 'aria-current="page"' : ''}>${esc(x.short || x.title)} <span class="n" data-r="${x.id}"></span></a>`).join('')}</nav>
    <div class="filters">
      <label class="search">${icon('search')}<input type="search" placeholder="Chercher (ex. tierce, 5→1, triton)" value="${esc(filt.q)}" aria-label="Chercher"></label>
      <select class="f-niv" aria-label="Niveau"><option value="0">Tous niveaux</option>${NIVEAUX.map((n, i) => `<option value="${i + 1}" ${filt.niv === i + 1 ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="f-mom" aria-label="Moment"><option value="">Tous moments</option>${Object.entries(MOMENTS).map(([k, v]) => `<option value="${k}" ${filt.mom === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <select class="f-acq" aria-label="Acquises"><option value="">Acquises ou non</option><option value="non" ${filt.acq === 'non' ? 'selected' : ''}>À travailler</option><option value="oui" ${filt.acq === 'oui' ? 'selected' : ''}>Acquises</option></select>
      <button type="button" class="filt f-fav" aria-pressed="${filt.fav}">${icon('star')} Favoris</button>
    </div>
    <p class="rub-intro">${T(r.intro)}</p>
    <div class="list"></div>`;
  const list = main.querySelector('.list');
  const draw = () => {
    const its = itemsOf(r.id).filter(match);
    const secs = (r.sections || []).map((s) => ({ s, its: its.filter((i) => i.sec === s.id) })).filter((g) => g.its.length);
    list.innerHTML = secs.length ? secs.map(({ s, its: li }) => `
      <section class="sec-g">
        <header><h2>${esc(s.title)}</h2>${s.intro ? `<p>${T(s.intro)}</p>` : ''}</header>
        <div class="rows">${li.map((it) => `
          <a class="row${state.acquired[it.id] ? ' acq' : ''}" href="#/fiche/${it.id}">
            <span class="row-main"><b>${esc(it.title)}</b><span class="row-l">${T(it.short || '')}</span></span>
            <span class="row-meta">${niv(it.niveau)}${doseHtml(it.dose)}<span class="moms">${(it.moments || []).map((m) => `<span class="mom ${m}">${MOM_SHORT[m]}</span>`).join('')}</span>
              <span class="flags">${state.fav[it.id] ? `<span class="fl fav" title="Favori">${icon('star')}</span>` : ''}${state.acquired[it.id] ? `<span class="fl ok" title="Acquise">${icon('check')}</span>` : ''}</span></span>
          </a>`).join('')}</div>
      </section>`).join('') : '<p class="empty">Aucune fiche ne correspond à ces filtres.</p>';
    main.querySelectorAll('.tabs .n').forEach((e) => { const n = itemsOf(e.dataset.r).filter(match).length; e.textContent = n; });
    fixTypo(list);
  };
  main.querySelector('.search input').addEventListener('input', (e) => { filt.q = e.target.value.trim(); draw(); });
  main.querySelector('.f-niv').addEventListener('change', (e) => { filt.niv = +e.target.value; draw(); });
  main.querySelector('.f-mom').addEventListener('change', (e) => { filt.mom = e.target.value; draw(); });
  main.querySelector('.f-acq').addEventListener('change', (e) => { filt.acq = e.target.value; draw(); });
  main.querySelector('.f-fav').addEventListener('click', (e) => { filt.fav = !filt.fav; e.currentTarget.setAttribute('aria-pressed', String(filt.fav)); draw(); });
  draw();
  return () => {};
}

// ------------------------------------------------------------------ Fiche
function keysRow(cur, keys = KEYS.map((k) => k.id)) {
  return `<div class="keys" role="group" aria-label="Tonalité">${keys.map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === cur}">${k}</button>`).join('')}</div>`;
}
function placeHtml(place, k) {
  return `<ul class="place">${(place || []).map((p) => {
    const [tag, txt] = Array.isArray(p) ? p : ['', p];
    return `<li>${tag ? `<span class="mom ${tag}">${MOMENTS[tag]}</span> ` : ''}${T(txt, k)}</li>`;
  }).join('')}</ul>`;
}
export function viewFiche(main, id, params) {
  const it = byId.get(id);
  if (!it) { main.innerHTML = '<p class="empty">Fiche introuvable.</p>'; return () => {}; }
  state.last = id; save();
  const r = rubOf(it.r);
  const sec = secOf(it);
  let k = params.get('k') || state.keyOf[id] || 'C';
  if (!KEY[k]) k = 'C';
  const sib = itemsOf(it.r);
  const idx = sib.indexOf(it);
  const prev = sib[idx - 1];
  const next = sib[idx + 1];
  main.innerHTML = `
    <article class="fiche">
      <nav class="crumbs"><a href="#/biblio/${r.id}">${esc(r.title)}</a><span>›</span><span>${esc(sec ? sec.title : '')}</span></nav>
      <header class="fiche-h">
        <h1>${esc(it.title)}</h1>
        <div class="badges">${niv(it.niveau)}${doseHtml(it.dose)}${momentsHtml(it.moments)}</div>
        <p class="lede"></p>
      </header>
      <section class="card pl-card">
        <div class="keys-row"><span class="lbl">Tonalité</span>${keysRow(k)}</div>
        <div class="pl-host"></div>
      </section>
      <div class="fiche-grid">
        <section class="card txt t-place"><h2>Où et comment le placer</h2><div></div></section>
        <section class="card txt t-doigte"><h2>Doigté</h2><div></div></section>
        <section class="card txt t-why"><h2>Pourquoi ça marche</h2><div></div></section>
        ${it.attention ? '<section class="card txt warn t-att"><h2>À vérifier sous la mélodie</h2><div></div></section>' : ''}
        <section class="card mine">
          <h2>Mon suivi</h2>
          <div class="mine-btns">
            <button type="button" class="tgl fav" aria-pressed="${!!state.fav[id]}">${icon('star')}<span>Favori</span></button>
            <button type="button" class="tgl acq" aria-pressed="${!!state.acquired[id]}">${icon('check')}<span>Acquise</span></button>
          </div>
          <label class="notes"><span class="lbl">Mes notes</span><textarea rows="4" placeholder="Chants où l’utiliser, tonalité, ce qui coince…">${esc(state.notes[id] || '')}</textarea></label>
        </section>
      </div>
      <nav class="pn">
        ${prev ? `<a class="btn ghost" href="#/fiche/${prev.id}">${icon('prev')}<span>${esc(prev.title)}</span></a>` : '<span></span>'}
        ${next ? `<a class="btn ghost nx" href="#/fiche/${next.id}"><span>${esc(next.title)}</span>${icon('next')}</a>` : '<span></span>'}
      </nav>
    </article>`;
  const texts = () => {
    main.querySelector('.lede').innerHTML = T(it.lede, k);
    main.querySelector('.t-place div').innerHTML = placeHtml(it.place, k);
    main.querySelector('.t-doigte div').innerHTML = `<ul>${(it.doigte || []).map((d) => `<li>${T(d, k)}</li>`).join('')}</ul>`;
    main.querySelector('.t-why div').innerHTML = `<p>${T(it.pourquoi, k)}</p>`;
    if (it.attention) main.querySelector('.t-att div').innerHTML = `<p>${T(it.attention, k)}</p>`;
    fixTypo(main);
  };
  texts();
  const pl = new Player(main.querySelector('.pl-host'), it, k);
  main.querySelectorAll('.keys button').forEach((b) => b.addEventListener('click', () => {
    k = b.dataset.k;
    state.keyOf[id] = k; save();
    main.querySelectorAll('.keys button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    pl.setKey(k);
    texts();
  }));
  main.querySelector('.tgl.fav').addEventListener('click', (e) => { const on = toggleFav(id); e.currentTarget.setAttribute('aria-pressed', String(on)); toast(on ? 'Ajoutée aux favoris' : 'Retirée des favoris'); });
  main.querySelector('.tgl.acq').addEventListener('click', (e) => { const on = !state.acquired[id]; setAcquired(id, on); e.currentTarget.setAttribute('aria-pressed', String(on)); toast(on ? 'Notion acquise' : 'Notion remise à travailler'); });
  main.querySelector('.notes textarea').addEventListener('input', (e) => { const v = e.target.value; if (v.trim()) state.notes[id] = v; else delete state.notes[id]; save(); });
  return () => pl.destroy();
}

// ------------------------------------------------------------------ Séance
const nashSeq = (it) => {
  const a = it.steps.findIndex((x) => x.k !== 's');
  const out = [];
  for (let i = a; i < it.steps.length && it.steps[i].k !== 's'; i++) if (it.steps[i].k === 'c') out.push(simpleNash(it.steps[i].l));
  return out.filter((x, i) => i === 0 || x !== out[i - 1]).join(' – ');
};
export function viewSeance(main, n) {
  const def = SEANCES.find((s) => s.n === +n) || SEANCES[0];
  const plan = dayPlan();
  const durs = blockDurations();
  const total = durs.reduce((a, b) => a + b, 0);
  const it = byId.get(plan.picks[def.n]);
  const warm = byId.get(plan.warm[def.n]);
  const wkeys = plan.keys[def.n] || ['C', 'F', 'Bb'];
  const rvs = dueReviews();
  const rvId = rvs.length ? rvs[(def.n - 1) % rvs.length] : null;
  const app = applicationSong(def.n);
  const B = BLOCKS;
  const last = B.length - 1;
  const head = (b) => `<header><span class="b-n">${b + 1}</span><h2>${B[b]}</h2><span class="b-d">${durs[b]} min</span></header>`;
  let appHtml = '';
  let appKey = 'C';
  if (it && app) {
    const s = app.song;
    const ref = refOf(app.key, s.minor);
    appKey = keyIdOf(ref);
    const sg = suggest(s).filter((x) => x.fiche === it.id);
    appHtml = `<p>Chant : <a href="#/chants/chant/${encodeURIComponent(s.id)}?k=${encodeURIComponent(app.key)}"><b>${esc(s.title || 'Sans titre')}</b></a> en <b class="ch">${esc(keyName(app.key, s.minor))}</b>${app.fromSetlist ? ', dans la setlist de dimanche' : ''}. Écoute la notion dans la tonalité du chant, puis place-la dans le chant, au bon moment et au bon dosage.</p>
      ${sg.length ? sg.map((x) => `<p class="hint"><b>${esc(x.where.length ? x.where.join(' · ') : 'Dans ce chant')} :</b> ${trText(x.text + (x.lines ? ' ' + x.lines.join(' ; ') + '.' : ''), relKey('C', ref, false))}</p>`).join('')
    : '<p class="hint">Choisis l’endroit toi-même : une fin de phrase (respiration), un accord qui dure, ou le passage d’une section à l’autre. Vérifie sous la mélodie.</p>'}
      <div class="pl-host a"></div>`;
  } else if (it) {
    appHtml = `<p>Pas encore de chant pour dimanche. <a href="#/chants">Prépare la setlist</a> (onglet Chants) : chaque notion s’appliquera dans un vrai chant, dans sa vraie tonalité.</p>
      <p class="hint">En attendant : joue la notion dans ces trois tonalités.</p><div class="keys-row">${keysRow(wkeys[2], [...wkeys].reverse())}</div><div class="pl-host a"></div>`;
    appKey = wkeys[2];
  }
  main.innerHTML = `
    <header class="page-h"><p class="eyebrow">Séance ${def.n} · ${total} min</p><h1>${esc(def.title)}</h1><p class="sub">${esc(def.desc)}</p></header>
    <div class="timer" role="timer"><span class="t-lbl">Prêt ? Lance le minuteur du premier bloc.</span><span class="t-time">${String(durs[0]).padStart(2, '0')}:00</span>
      <button type="button" class="btn primary t-go">${icon('timer')}<span>Démarrer</span></button><button type="button" class="btn ghost t-nx">Bloc suivant</button></div>
    <ol class="blocks">
      <li class="blk" data-b="0">${head(0)}
        ${warm ? `<p>Joue <a href="#/fiche/${warm.id}">${esc(warm.title)}</a> dans ces trois tonalités tirées au hasard, mains ensemble. Dis les chiffres en jouant : <b class="nash-seq">${esc(nashSeq(warm))}</b>.</p>
        <div class="keys-row">${keysRow(wkeys[0], wkeys)}</div><div class="pl-host w"></div>` : '<p>Joue une progression de ton choix dans trois tonalités, en disant les chiffres.</p>'}
        ${rvId ? `<div class="rv-in"><span class="lbl">Puis, à rejouer</span>${rvRow(rvId)}</div>` : ''}
      </li>
      <li class="blk" data-b="1">${head(1)}
        ${it ? `<h3 class="b-it"><a href="#/fiche/${it.id}">${esc(it.title)}</a></h3><div class="badges">${niv(it.niveau)}${doseHtml(it.dose)}${momentsHtml(it.moments)}</div>
        <p>${T(it.lede)}</p><p class="hint">Lentement d’abord : mode Lent (ou 60 %), main par main si besoin. Quand c’est propre deux fois de suite, monte la vitesse par paliers : 70, 80, 90 puis 100 %.</p>
        <div class="pl-host n"></div>` : '<p>Tout est acquis dans cette rubrique. Bravo ! Choisis une fiche à revoir dans la bibliothèque.</p>'}
      </li>
      <li class="blk" data-b="2">${head(2)}
        <p>Repère le passage qui coince. Dans le lecteur de la notion, touche son étape (ou les flèches) pour l’écouter seule, active « Boucle », baisse la vitesse à 50 ou 60 %, puis remonte de 10 % chaque fois que c’est propre. Cinq fois de suite sans faute avant de passer à la suite.</p>
        ${it ? `<button type="button" class="btn ghost to-pl">${icon('prev')}<span>Revenir au lecteur</span></button>` : ''}
      </li>
      <li class="blk" data-b="3">${head(3)}${appHtml}</li>
      <li class="blk" data-b="4">${head(4)}
        <p>Rejoue la notion sans regarder l’écran, au tempo du chant. Demande-toi : est-ce propre ? en place ? assez doux sous la voix ? Dans quelle tonalité ça coince encore ?</p>
        ${it ? `<label class="acq-line"><input type="checkbox" class="acq-cb" ${state.acquired[it.id] ? 'checked' : ''}> Propre dans au moins trois tonalités : notion acquise (elle reviendra plus tard, dans une nouvelle tonalité)</label>` : ''}
      </li>
      <li class="blk" data-b="5">${head(5)}
        <div class="qz-host"><p>Trois questions sur le thème de la séance.</p><button type="button" class="btn primary qz-start">Lancer le quiz</button></div>
      </li>
    </ol>
    <div class="ses-end"><button type="button" class="btn primary end">${plan.done[def.n] ? 'Séance déjà faite aujourd’hui · la valider encore' : 'Terminer la séance'}</button></div>`;
  const players = [];
  if (warm) {
    const p = new Player(main.querySelector('.pl-host.w'), warm, wkeys[0]);
    players.push(p);
    bindKeys(main.querySelector('[data-b="0"] .keys'), (k) => p.setKey(k));
  }
  bindReviews(main);
  if (it) {
    players.push(new Player(main.querySelector('.pl-host.n'), it, state.keyOf[it.id] || 'C'));
    const pa = new Player(main.querySelector('.pl-host.a'), it, appKey);
    players.push(pa);
    const ka = main.querySelector('[data-b="3"] .keys');
    if (ka) bindKeys(ka, (k) => pa.setKey(k));
    main.querySelector('.to-pl').addEventListener('click', () => main.querySelector('.pl-host.n').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    main.querySelector('.acq-cb').addEventListener('change', (e) => { setAcquired(it.id, e.target.checked); toast(e.target.checked ? 'Notion acquise' : 'Notion remise à travailler'); });
  }
  main.querySelector('.qz-start').addEventListener('click', () => {
    const host = main.querySelector('.qz-host');
    const go = () => runQuiz(host, buildSet(def.quiz, 3), { compact: true, onAgain: go });
    go();
  });
  // Minuteur
  let cur = 0;
  let left = durs[0] * 60;
  let endAt = 0;
  let tick = 0;
  const tEl = main.querySelector('.t-time');
  const lEl = main.querySelector('.t-lbl');
  const goBtn = main.querySelector('.t-go');
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const mark = () => main.querySelectorAll('.blk').forEach((b) => b.classList.toggle('cur', +b.dataset.b === cur));
  const paint = () => { tEl.textContent = fmt(Math.max(0, left)); };
  const setRunning = (on) => { goBtn.querySelector('span').textContent = on ? 'Pause' : 'Reprendre'; };
  const stopTick = () => { clearInterval(tick); tick = 0; };
  const start = () => {
    endAt = Date.now() + left * 1000;
    lEl.textContent = `Bloc ${cur + 1} · ${B[cur]}`;
    setRunning(true);
    mark();
    tick = setInterval(() => {
      left = (endAt - Date.now()) / 1000;
      paint();
      if (left <= 0) {
        stopTick();
        toast(cur < last ? `Temps écoulé : passe au bloc ${cur + 2}.` : 'Séance terminée. Bravo !');
        if (audio.ctx) { const t = audio.now + 0.05; audio.click(t, true); audio.click(t + 0.18, true); }
        lEl.textContent = `Bloc ${cur + 1} terminé`;
        goBtn.querySelector('span').textContent = 'Démarrer';
      }
    }, 250);
  };
  const goTo = (b) => {
    stopTick();
    cur = Math.min(last, b);
    left = durs[cur] * 60;
    paint();
    mark();
    lEl.textContent = `Bloc ${cur + 1} · ${B[cur]}`;
    goBtn.querySelector('span').textContent = 'Démarrer';
    main.querySelector(`.blk[data-b="${cur}"]`).scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  goBtn.addEventListener('click', () => {
    if (tick) { stopTick(); left = (endAt - Date.now()) / 1000; setRunning(false); return; }
    if (left <= 0) { if (cur < last) goTo(cur + 1); else return; }
    start();
  });
  main.querySelector('.t-nx').addEventListener('click', () => { if (cur < last) { goTo(cur + 1); start(); } });
  main.querySelector('.end').addEventListener('click', () => { markDone(def.n); stopTick(); toast('Séance enregistrée. À la prochaine !'); location.hash = '#/'; });
  return () => { stopTick(); players.forEach((p) => p.destroy()); };
}
function bindKeys(host, fn) {
  host.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    host.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn(b.dataset.k);
  }));
}

// ------------------------------------------------------------------ Quiz
export function viewQuiz(main, spec) {
  if (spec) {
    const th = THEMES.find((t) => t.id === spec);
    main.innerHTML = `<header class="page-h"><p class="eyebrow"><a href="#/quiz">Quiz</a></p><h1>${spec === 'revision' ? 'Révision du jour' : esc(th ? th.title : 'Quiz')}</h1></header><div class="card qz-host"></div>`;
    const host = main.querySelector('.qz-host');
    const go = () => {
      const qs = buildSet(spec === 'revision' ? 'revision' : spec, 10);
      if (!qs.length) { host.innerHTML = '<p class="empty">Pas de question disponible pour le moment.</p>'; return; }
      runQuiz(host, qs, { onAgain: go, onExit: () => { location.hash = '#/quiz'; } });
    };
    go();
    return () => { audio.stopAll(); };
  }
  const due = dueCount();
  const b = boxes();
  const seen = b.reduce((x, y) => x + y, 0);
  main.innerHTML = `
    <header class="page-h"><h1>Quiz</h1><p class="sub">Pour mémoriser : les questions ratées reviennent vite, les questions sues reviennent de plus en plus tard (1, 3, 7 puis 15 jours).</p></header>
    <a class="card rev" href="#/quiz/revision"><span class="lbl">Révision du jour</span><b>${due ? plural(due, 'question') + ' à revoir' : 'Rien à revoir : nouvelles questions'}</b><span class="btn primary">Commencer</span></a>
    <section class="block"><h2 class="h2">Par thème</h2>
      <div class="th-grid">${THEMES.map((t) => `<a class="th" href="#/quiz/${t.id}"><b>${esc(t.title)}</b><span>${esc(t.desc)}</span></a>`).join('')}</div></section>
    <section class="block"><h2 class="h2">Mémoire</h2>
      <p class="sub">${seen ? `${plural(seen, 'question')} déjà vue${seen > 1 ? 's' : ''}.` : 'Aucune question vue pour l’instant.'}</p>
      <div class="boxes">${b.map((x, i) => `<div class="box"><b>${x}</b><span>${['À revoir', '1 jour', '3 jours', '7 jours', '15 jours'][i]}</span></div>`).join('')}</div></section>`;
  return () => {};
}

// ------------------------------------------------------------------ Suivi
export function viewSuivi(main) {
  const days = [];
  const d = new Date();
  d.setDate(d.getDate() - 27);
  for (let i = 0; i < 28; i++) {
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const s = state.sessions[iso];
    days.push({ iso, n: s && s.done ? Object.keys(s.done).length : 0, day: d.getDate() });
    d.setDate(d.getDate() + 1);
  }
  const list = (ids, extra) => (ids.length ? `<ul class="ilist">${ids.map((id) => byId.get(id)).filter(Boolean).map((it) => `<li><a href="#/fiche/${it.id}">${esc(it.title)}</a><span>${esc(rubOf(it.r).short || rubOf(it.r).title)}${extra ? ' · ' + extra(it) : ''}</span></li>`).join('')}</ul>` : '<p class="empty">Rien pour l’instant.</p>');
  const acqIds = Object.keys(state.acquired).sort((a, b) => (state.acquired[b] || '').localeCompare(state.acquired[a] || ''));
  const qs = Object.values(state.quiz);
  const ok = qs.reduce((a, r) => a + (r.ok || 0), 0);
  const ko = qs.reduce((a, r) => a + (r.ko || 0), 0);
  main.innerHTML = `
    <header class="page-h"><h1>Suivi</h1><p class="sub">Tout est enregistré sur cet appareil. Pense à exporter une sauvegarde de temps en temps (Réglages).</p></header>
    <section class="block"><div class="rub-prog">${RUBS.map((r) => {
      const n = itemsOf(r.id).length;
      const a = acquiredIn(r.id);
      return `<div class="rp"><span class="rp-t">${esc(r.title)}</span><span class="prog"><i style="width:${n ? (a / n) * 100 : 0}%"></i></span><span class="count">${a} / ${n}</span></div>`;
    }).join('')}</div></section>
    <section class="block"><h2 class="h2">Séances des 4 dernières semaines</h2>
      <div class="cal">${days.map((x) => `<span class="cd s${Math.min(3, x.n)}${x.iso === today() ? ' today' : ''}" title="${fmtDate(x.iso)} : ${x.n} séance(s)">${x.day}</span>`).join('')}</div>
      <p class="sub">Série en cours : ${plural(streak(), 'jour')}.</p></section>
    <section class="block"><h2 class="h2">Quiz</h2><p class="sub">${ok + ko ? `${ok} bonnes réponses sur ${ok + ko} (${Math.round((ok / (ok + ko)) * 100)} %).` : 'Pas encore de réponse.'} ${dueCount() ? plural(dueCount(), 'question') + ' à revoir aujourd’hui.' : ''}</p></section>
    <div class="suivi-grid">
      <section class="card"><h2>Favoris</h2>${list(Object.keys(state.fav))}</section>
      <section class="card"><h2>Acquises</h2>${list(acqIds, (it) => fmtDate(state.acquired[it.id]))}</section>
      <section class="card"><h2>Mes notes</h2>${list(Object.keys(state.notes), (it) => esc(state.notes[it.id].slice(0, 60)) + (state.notes[it.id].length > 60 ? '…' : ''))}</section>
    </div>`;
  return () => {};
}

// ------------------------------------------------------------------ Réglages
export function viewReglages(main) {
  const s = state.settings;
  const seg = (name, cur, opts) => `<div class="seg" role="group" data-set="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  main.innerHTML = `
    <header class="page-h"><h1>Réglages</h1></header>
    <div class="set-grid">
      <section class="card"><h2>Affichage</h2>
        <div class="set"><span>Thème</span>${seg('theme', s.theme, [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']])}</div>
        <div class="set"><span>Noms de notes avec octave (C4)</span>${seg('showOct', s.showOct, [[true, 'Oui'], [false, 'Non']])}</div>
        <div class="set"><span>Chiffres Nashville sous les accords (2 m7, 5 13…)</span>${seg('nash', s.nash, [[true, 'Affichés'], [false, 'Masqués']])}</div>
        <div class="set"><span>Clavier</span>${seg('full', s.full, [[false, 'Zoom sur la zone jouée'], [true, '88 touches']])}</div>
        <div class="set"><span>Partition simplifiée</span>${seg('score', s.score, [[true, 'Affichée'], [false, 'Masquée']])}</div>
      </section>
      <section class="card"><h2>Son</h2>
        <label class="set"><span>Volume du piano</span><input type="range" min="0" max="1" step="0.05" value="${s.vol}" data-range="vol"></label>
        <label class="set"><span>Volume du métronome</span><input type="range" min="0" max="1" step="0.05" value="${s.mvol}" data-range="mvol"></label>
        <div class="set"><span>Vitesse par défaut</span>${seg('mode', s.mode, [['lent', 'Lent'], ['chant', 'Chant'], ['pro', 'Pro']])}</div>
        <div class="set"><span>Métronome</span>${seg('metro', s.metro, [[true, 'Activé'], [false, 'Coupé']])}</div>
        <button type="button" class="btn ghost test-sound">${icon('play')}<span>Tester le son</span></button>
        <label class="set"><span>Réglage de latence : décalage de l’affichage (<b class="lat-v">${s.lat || 0}</b> ms)</span><input type="range" min="-100" max="300" step="10" value="${s.lat || 0}" data-lat></label>
        <div class="lat-test"><button type="button" class="btn ghost lat-go">${icon('play')}<span>Tester</span></button><span class="lat-dot" aria-hidden="true"></span>
          <span class="sub">Le point doit s’allumer en même temps que le clic. S’il s’allume avant, augmente le décalage (utile avec une enceinte Bluetooth).</span></div>
      </section>
      <section class="card"><h2>Plan de travail</h2>
        <div class="set"><span>Mon niveau</span>${seg('niveau', s.niveau, NIVEAUX.map((n, i) => [i + 1, n]))}</div>
        <div class="set"><span>Séances par jour</span>${seg('nbSeances', s.nbSeances, [[1, '1'], [2, '2'], [3, '3']])}</div>
        <div class="set"><span>Durée d’une séance</span>${seg('dur', s.dur, [[15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '60 min']])}</div>
        <p class="sub">Le niveau choisit les notions du jour en premier. Un changement compte à partir de demain (le plan du jour est déjà fixé).</p>
      </section>
      <section class="card"><h2>Mes données</h2>
        <p class="sub">Progression, favoris, notes, quiz, chants et setlist restent sur cet appareil. Exporte une sauvegarde pour la garder ou la passer sur un autre appareil.</p>
        <p class="sub st-info">${state.lastExport ? `Dernière sauvegarde : ${fmtDate(state.lastExport)}.` : 'Aucune sauvegarde exportée pour l’instant.'} <span class="st-persist"></span></p>
        <div class="btns"><button type="button" class="btn primary exp">${icon('down')}<span>Exporter</span></button>
          <label class="btn ghost imp">${icon('up')}<span>Importer</span><input type="file" accept="application/json,.json" hidden></label>
          <button type="button" class="btn danger rst">Tout effacer</button></div>
      </section>
      <section class="card"><h2>Application</h2>
        <p>Version <b>${esc(VERSION)}</b>${isStandalone() ? ' · installée' : ''}</p>
        <div class="btns"><button type="button" class="btn ghost upd">Rechercher une mise à jour</button>${install.prompt && !isStandalone() ? '<button type="button" class="btn primary do-install">Installer l’app</button>' : ''}</div>
        <p class="sub">Quand une nouvelle version est en ligne, un bandeau « Nouvelle version disponible » apparaît : touche « Mettre à jour ».</p>
      </section>
      <section class="card credits"><h2>Crédits</h2>
        <p>Son de piano : <b>Salamander Grand Piano</b> par Alexander Holm, licence CC BY 3.0.</p>
        <p>Partition : <b>abcjs</b> (licence MIT). Polices : <b>Figtree</b> et <b>Bricolage Grotesque</b> (SIL Open Font License).</p>
        <p>Contenu pédagogique : grilles d’accords et exemples écrits pour l’app. Aucune parole de chant n’est reproduite.</p>
      </section>
    </div>`;
  main.querySelectorAll('.seg[data-set]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    const key = g.dataset.set;
    let v = b.dataset.v;
    if (v === 'true' || v === 'false') v = v === 'true';
    else if (/^\d+$/.test(v)) v = +v;
    s[key] = v; save();
    g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (key === 'theme') applyTheme();
  })));
  main.querySelectorAll('[data-range]').forEach((r) => r.addEventListener('input', () => {
    s[r.dataset.range] = +r.value; save();
    if (r.dataset.range === 'vol') audio.setVolume(+r.value); else audio.setMetroVolume(+r.value);
  }));
  main.querySelector('.test-sound').addEventListener('click', async () => {
    stopAllPlayers();
    try {
      await audio.ensure();
      const t = audio.now + 0.1;
      [48, 55, 64, 67, 71, 74].forEach((m, j) => audio.note(m, t + j * 0.09, t + 2.4, 0.55));
      if (s.metro) [0, 1, 2, 3].forEach((j) => audio.click(t + j * 0.5, j === 0));
    } catch (e) { toast('Le son n’a pas pu se charger.'); }
  });
  main.querySelector('.exp').addEventListener('click', () => downloadBackup());
  if (navigator.storage && navigator.storage.persisted) {
    navigator.storage.persisted().then((p) => {
      const el = main.querySelector('.st-persist');
      if (el) el.textContent = p ? 'Stockage protégé : le navigateur ne les effacera pas de lui-même.' : 'Stockage non protégé : installe l’app pour le protéger, et exporte régulièrement.';
    }).catch(() => {});
  }
  const latIn = main.querySelector('[data-lat]');
  latIn.addEventListener('input', () => { s.lat = +latIn.value; save(); main.querySelector('.lat-v').textContent = s.lat; });
  main.querySelector('.lat-go').addEventListener('click', async () => {
    stopAllPlayers();
    try { await audio.ensure(); } catch (e) { toast('Le son n’a pas pu se charger.'); return; }
    const dot = main.querySelector('.lat-dot');
    const t0 = audio.now + 0.2;
    const beats = [0, 0.6, 1.2, 1.8, 2.4, 3.0, 3.6, 4.2].map((x) => t0 + x);
    beats.forEach((x, i) => audio.click(x, i % 4 === 0));
    const lag = () => (s.lat || 0) / 1000 + ((audio.ctx && audio.ctx.outputLatency) || 0);
    const step = () => {
      const t = audio.now - lag();
      const on = beats.some((x) => t >= x && t < x + 0.09);
      dot.classList.toggle('on', on);
      if (t < beats[beats.length - 1] + 0.2) requestAnimationFrame(step); else dot.classList.remove('on');
    };
    requestAnimationFrame(step);
  });
  main.querySelector('.imp input').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { importData(await f.text()); applyTheme(); audio.setVolume(state.settings.vol); audio.setMetroVolume(state.settings.mvol); toast('Sauvegarde importée'); viewReglages(main); } catch (err) { toast(err.message || 'Fichier illisible'); }
  });
  const rst = main.querySelector('.rst');
  let armed = 0;
  rst.addEventListener('click', () => {
    if (!armed) { rst.textContent = 'Confirmer : tout effacer'; armed = setTimeout(() => { armed = 0; rst.textContent = 'Tout effacer'; }, 5000); return; }
    clearTimeout(armed); armed = 0;
    resetAll(); applyTheme(); toast('Toutes les données ont été effacées'); viewReglages(main);
  });
  main.querySelector('.upd').addEventListener('click', async () => {
    if (!('serviceWorker' in navigator)) { toast('Mises à jour indisponibles dans ce navigateur'); return; }
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) { toast('Hors ligne ou app non installée'); return; }
    toast('Recherche en cours…');
    try { await reg.update(); } catch (e) { toast('Pas de connexion : réessaie plus tard'); return; }
    setTimeout(() => { if (!reg.waiting && !reg.installing) toast('Tu as déjà la dernière version'); }, 2500);
  });
  const bi = main.querySelector('.do-install');
  if (bi) bi.addEventListener('click', doInstall);
  return () => {};
}
