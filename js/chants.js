// Chants : setlist du dimanche, mes chants (mode Chant), mode Scène, pad de prière et boucles rythmiques.
// Les grilles et les paroles saisies restent sur l’appareil (et dans les sauvegardes exportées).
import { byId } from './data.js';
import { state, save, today, addDays } from './store.js';
import { esc, trText, KEY } from './theory.js';
import { icon, toast, fixTypo, doseHtml, MOMENTS, fmtDate } from './ui.js';
import { MAJ, MIN, FEELS, FEEL_LIST, TYPES, LEVELS, keyName, refOf, keyIdOf, relKey, suggest, songHtml, checkText, transitionHint } from './song.js';
import { pad, loop, LOOPS, LOOP_ORDER, onToolsChange } from './tools.js';

const INTROS = ['cu-note-tempo', 'cu-intro-refrain', 'cu-intro-boucle', 'cu-intro-pedale'];
const FINS = ['cu-fin-4m', 'cu-fin-251', 'cu-fin-backdoor', 'cu-ritardando', 'cu-accord-final', 'cu-tag', 'cu-sortir-vamp'];
const TRANS = ['cu-ench-pivot', 'cu-ench-dominante', 'cu-ench-annonce', 'cu-ench-tempo', 'mod-demi-ton', 'mod-ton', 'mod-quarte'];
const LOOP_FICHE = { 128: 'ry-128-base', 68: 'ry-68', droite: 'ry-droite-arp', mid: 'ry-mid-base' };
const ftitle = (id) => (byId.get(id) ? byId.get(id).title : '');
const songList = () => Object.values(state.songs).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'fr'));
const keysOf = (minor) => (minor ? MIN : MAJ);
// Texte écrit dans l’espace « C » des fiches, affiché dans la tonalité de référence choisie.
const inKey = (text, ref) => trText(text, relKey('C', ref, false));
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
function nextSunday() {
  const d = new Date();
  return addDays((7 - d.getDay()) % 7, d);
}
const sel = (cls, ids, cur) => `<select class="${cls}"><option value="">—</option>${ids.filter((x) => byId.has(x)).map((x) => `<option value="${x}" ${x === cur ? 'selected' : ''}>${esc(ftitle(x))}</option>`).join('')}</select>`;
const keySelect = (cls, minor, cur) => `<select class="${cls}" aria-label="Tonalité">${keysOf(minor).map((t) => `<option value="${t}" ${t === cur ? 'selected' : ''}>${keyName(t, minor)}</option>`).join('')}</select>`;
const songMeta = (s) => [keyName(s.key, s.minor), s.tempo ? `${s.tempo} bpm` : '', FEELS[s.feel] || ''].filter(Boolean).join(' · ');

export function viewChants(main, parts, params) {
  const sub = parts[0] || '';
  if (sub === 'chant') return viewSong(main, decodeURIComponent(parts[1] || ''), params);
  if (sub === 'edit') return viewEdit(main, decodeURIComponent(parts[1] || 'new'));
  return viewHub(main, sub === 'mes' || sub === 'outils' ? sub : '');
}

// ------------------------------------------------------------------ Accueil des chants (onglets)
function viewHub(main, tab) {
  const n = Object.keys(state.songs).length;
  main.innerHTML = `
    <header class="page-h"><h1>Chants</h1><p class="sub">Ta setlist du dimanche, tes grilles et tes outils pour le culte. Tout reste sur cet appareil.</p></header>
    <nav class="tabs" aria-label="Chants">
      <a href="#/chants" ${tab === '' ? 'aria-current="page"' : ''}>Setlist du dimanche</a>
      <a href="#/chants/mes" ${tab === 'mes' ? 'aria-current="page"' : ''}>Mes chants <span class="n">${n}</span></a>
      <a href="#/chants/outils" ${tab === 'outils' ? 'aria-current="page"' : ''}>Pad et boucles</a>
    </nav>
    <div class="hub"></div>`;
  const host = main.querySelector('.hub');
  if (tab === 'mes') return mesChants(host);
  if (tab === 'outils') return outils(host);
  return setlistTab(host);
}

function mesChants(host) {
  const list = songList();
  host.innerHTML = `
    <div class="btns"><a class="btn primary" href="#/chants/edit/new">${icon('plus')}<span>Nouveau chant</span></a></div>
    ${list.length ? `<div class="rows">${list.map((s) => `<a class="row" href="#/chants/chant/${encodeURIComponent(s.id)}">
      <span class="row-main"><b>${esc(s.title || 'Sans titre')}</b><span class="row-l">${esc(songMeta(s))} · ${plural((s.sections || []).length, 'section')}</span></span></a>`).join('')}</div>`
    : `<p class="empty">Aucun chant pour l’instant. Ajoute la grille d’un chant de ton église : les accords seuls, ou les paroles avec les accords entre crochets. L’app te propose ensuite comment le gospeliser, niveau par niveau.</p>`}`;
  return () => {};
}

// ------------------------------------------------------------------ Setlist du dimanche
function setlistTab(host) {
  const sl = state.setlist;
  if (!sl.date) { sl.date = nextSunday(); save(); }
  const draw = () => {
    const items = sl.items.filter((x) => state.songs[x.id]);
    if (items.length !== sl.items.length) { sl.items = items; save(); }
    const songs = songList();
    host.innerHTML = `
      <section class="card sl-head">
        <label class="set sl-date"><span>Date</span><input type="date" class="sl-d" value="${esc(sl.date)}"></label>
        <div class="btns">${items.length ? `<a class="btn primary" href="#/scene/0">${icon('screen')}<span>Mode Scène</span></a>` : ''}
          ${items.length ? '<button type="button" class="btn ghost sl-new">Nouvelle setlist</button>' : ''}</div>
        ${sl.date < today() ? '<p class="sub">Cette setlist est passée. « Nouvelle setlist » la vide pour dimanche prochain.</p>' : ''}
      </section>
      ${items.length ? `<ol class="sl">${items.map((x, i) => slItem(x, i, items)).join('')}</ol>` : '<p class="empty">La setlist est vide. Ajoute les chants de dimanche dans l’ordre du culte.</p>'}
      <section class="card sl-add"><h2>Ajouter un chant</h2>
        ${songs.length ? `<div class="btns"><select class="sl-pick" aria-label="Chant à ajouter">${songs.map((s) => `<option value="${esc(s.id)}">${esc(s.title || 'Sans titre')} (${esc(keyName(s.key, s.minor))})</option>`).join('')}</select>
          <button type="button" class="btn primary sl-go">${icon('plus')}<span>Ajouter</span></button></div>` : ''}
        <p class="sub">${songs.length ? 'Ou crée un nouveau chant :' : 'Commence par saisir tes chants :'} <a href="#/chants/edit/new">nouveau chant</a>.</p>
      </section>`;
    fixTypo(host);
    bind(items);
  };
  const bind = (items) => {
    host.querySelector('.sl-d').addEventListener('change', (e) => { sl.date = e.target.value || nextSunday(); save(); draw(); });
    const nw = host.querySelector('.sl-new');
    let armed = 0;
    if (nw) nw.addEventListener('click', () => {
      if (!armed) { nw.textContent = 'Confirmer : vider la setlist'; armed = setTimeout(() => { armed = 0; nw.textContent = 'Nouvelle setlist'; }, 5000); return; }
      clearTimeout(armed);
      sl.items = []; sl.date = nextSunday(); save(); toast('Setlist vidée'); draw();
    });
    const go = host.querySelector('.sl-go');
    if (go) go.addEventListener('click', () => {
      const s = state.songs[host.querySelector('.sl-pick').value];
      if (!s) return;
      sl.items.push({ id: s.id, key: s.key, intro: '', fin: '', trans: '', notes: '' });
      save(); toast(`« ${s.title} » ajouté à la setlist`); draw();
    });
    host.querySelectorAll('.sl-it').forEach((li) => {
      const i = +li.dataset.i;
      const it = items[i];
      const move = (d) => { const j = i + d; if (j < 0 || j >= items.length) return; [sl.items[i], sl.items[j]] = [sl.items[j], sl.items[i]]; save(); draw(); };
      li.querySelector('.it-up').addEventListener('click', () => move(-1));
      li.querySelector('.it-down').addEventListener('click', () => move(1));
      li.querySelector('.it-del').addEventListener('click', () => { sl.items.splice(i, 1); save(); toast('Chant retiré de la setlist'); draw(); });
      li.querySelector('.it-key').addEventListener('change', (e) => { it.key = e.target.value; save(); draw(); });
      [['it-intro', 'intro'], ['it-fin', 'fin'], ['it-trans', 'trans']].forEach(([c, k]) => {
        const s = li.querySelector('.' + c);
        if (s) s.addEventListener('change', () => { it[k] = s.value; save(); });
      });
      li.querySelector('.it-notes').addEventListener('input', (e) => { it.notes = e.target.value; save(); });
    });
  };
  draw();
  return () => {};
}
function slInfo(x) {
  const s = state.songs[x.id];
  return s && { key: x.key || s.key, minor: !!s.minor, tempo: s.tempo, feel: s.feel, title: s.title };
}
function slItem(x, i, items) {
  const s = state.songs[x.id];
  const nx = items[i + 1];
  const hint = nx ? transitionHint(slInfo(x), slInfo(nx)) : null;
  return `<li class="card sl-it" data-i="${i}">
    <div class="sl-top">
      <span class="sl-n">${i + 1}</span>
      <a class="sl-t" href="#/chants/chant/${encodeURIComponent(s.id)}?k=${encodeURIComponent(x.key || s.key)}"><b>${esc(s.title || 'Sans titre')}</b><span class="sub">${esc([s.tempo ? s.tempo + ' bpm' : '', FEELS[s.feel] || ''].filter(Boolean).join(' · '))}</span></a>
      <label class="sl-key"><span class="lbl">Tonalité</span>${keySelect('it-key', s.minor, x.key || s.key)}</label>
      <span class="sl-mv"><button type="button" class="btn icon it-up" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${icon('cup')}</button><button type="button" class="btn icon it-down" aria-label="Descendre" ${i === items.length - 1 ? 'disabled' : ''}>${icon('cdown')}</button><button type="button" class="btn icon it-del" aria-label="Retirer de la setlist">${icon('trash')}</button></span>
    </div>
    <div class="sl-grid">
      <label><span class="lbl">Intro prévue</span>${sel('it-intro', INTROS, x.intro)}</label>
      <label><span class="lbl">Fin prévue</span>${sel('it-fin', FINS, x.fin)}</label>
      ${nx ? `<label><span class="lbl">Vers « ${esc(state.songs[nx.id].title || '')} »</span>${sel('it-trans', TRANS, x.trans)}</label>` : ''}
      <label class="wide"><span class="lbl">Notes : attention reprise…</span><input type="text" class="it-notes" value="${esc(x.notes || '')}" placeholder="Ex. : refrain deux fois à la fin, le chanteur reprend le pont"></label>
    </div>
    ${hint ? `<p class="sl-hint">${icon('next')}<span><b>Pour enchaîner :</b> ${trText(hint.text, KEY.C)} <a href="#/fiche/${hint.fiche}?k=${encodeURIComponent(keyIdOf(refOf(x.key || s.key, s.minor)))}">${esc(ftitle(hint.fiche))}</a>${hint.tempo ? ` · <a href="#/fiche/cu-ench-tempo">${esc(ftitle('cu-ench-tempo'))}</a>` : ''}</span></p>` : ''}
  </li>`;
}

// ------------------------------------------------------------------ Un chant : grille, transposition, suggestions
function viewSong(main, id, params) {
  const song = state.songs[id];
  if (!song) { main.innerHTML = '<p class="empty">Chant introuvable. <a href="#/chants/mes">Mes chants</a></p>'; return () => {}; }
  const ks = keysOf(song.minor);
  let disp = ks.includes(params.get('k')) ? params.get('k') : song.key;
  let lvl = Math.min(4, Math.max(1, +params.get('n') || 1));
  const set = state.settings;
  const sugs = suggest(song);
  main.innerHTML = `
    <header class="page-h">
      <p class="eyebrow"><a href="#/chants/mes">Mes chants</a> · Mode Chant</p>
      <h1>${esc(song.title || 'Sans titre')}</h1>
      <p class="sub">Tonalité d’origine : <b>${esc(keyName(song.key, song.minor))}</b>${song.tempo ? ` · ${song.tempo} bpm` : ''}${FEELS[song.feel] ? ` · ${FEELS[song.feel]}` : ''}</p>
    </header>
    <section class="card song-ctl">
      <div class="keys-row"><span class="lbl">Jouer en</span><div class="keys" role="group" aria-label="Transposer">${ks.map((t) => `<button type="button" data-k="${t}" aria-pressed="${t === disp}">${keyName(t, song.minor)}</button>`).join('')}</div></div>
      <div class="btns">
        <button type="button" class="tg t-nash" aria-pressed="${!!set.nash}">Chiffres Nashville</button>
        <button type="button" class="tg t-lyr" aria-pressed="${set.lyr !== false}">Paroles</button>
        <a class="btn ghost" href="#/chants/edit/${encodeURIComponent(id)}">${icon('edit')}<span>Modifier</span></a>
        <button type="button" class="btn ghost add-sl">${icon('plus')}<span>Ajouter à la setlist</span></button>
      </div>
    </section>
    ${song.notes ? `<section class="card warn"><h2>Notes</h2><p>${esc(song.notes)}</p></section>` : ''}
    <div class="card song-body"></div>
    <section class="card sug">
      <h2>Gospeliser ce chant</h2>
      <p class="sub">Quatre niveaux, du plus simple au plus riche : chaque niveau s’ajoute au précédent. Les accords sont donnés dans la tonalité choisie ; chaque idée renvoie à sa fiche.</p>
      <div class="seg lvl" role="group" aria-label="Niveau">${LEVELS.map(([n, t]) => `<button type="button" data-l="${n}" aria-pressed="${n === lvl}">${n} · ${esc(t)}</button>`).join('')}</div>
      <p class="lvl-d"></p>
      <div class="sug-list"></div>
    </section>`;
  const body = main.querySelector('.song-body');
  const draw = () => {
    body.innerHTML = songHtml(song, disp, { nash: !!set.nash, lyr: set.lyr !== false }) || '<p class="sub">Pas encore de grille : touche « Modifier ».</p>';
    const ref = refOf(disp, song.minor);
    const lk = (s) => (s.kt === 'tonic' ? keyIdOf(disp) : keyIdOf(ref));
    const list = sugs.filter((s) => s.lvl === lvl);
    main.querySelector('.lvl-d').textContent = LEVELS[lvl - 1][2];
    main.querySelector('.sug-list').innerHTML = list.length ? list.map((s) => `
      <article class="sgc">
        <header class="sgc-h"><b>${esc(s.title)}</b><span class="badges"><span class="mom ${s.moment}">${MOMENTS[s.moment]}</span>${doseHtml(s.dose)}</span></header>
        <p>${inKey(s.text, ref)}</p>
        ${s.lines ? `<ul class="sgc-lines">${s.lines.map((l) => `<li>${inKey(l, ref)}</li>`).join('')}</ul>` : ''}
        ${s.where.length ? `<p class="sgc-where"><span class="lbl">Où</span> ${esc(s.where.join(' · '))}</p>` : ''}
        ${s.verify ? `<p class="sgc-warn">${icon('ear')}<span>Vérifie sous la mélodie : la note chantée doit appartenir au nouvel accord (ou à ses extensions). Sinon, garde-le pour les respirations.</span></p>` : ''}
        <a class="btn ghost sgc-link" href="#/fiche/${s.fiche}?k=${encodeURIComponent(lk(s))}">Fiche : ${esc(ftitle(s.fiche))}</a>
      </article>`).join('') : '<p class="empty">Ajoute des accords à la grille pour recevoir des suggestions.</p>';
    fixTypo(main);
  };
  draw();
  main.querySelectorAll('.keys button').forEach((b) => b.addEventListener('click', () => {
    disp = b.dataset.k;
    main.querySelectorAll('.keys button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    history.replaceState(null, '', `#/chants/chant/${encodeURIComponent(id)}?k=${encodeURIComponent(disp)}&n=${lvl}`);
    draw();
  }));
  main.querySelectorAll('.lvl button').forEach((b) => b.addEventListener('click', () => {
    lvl = +b.dataset.l;
    main.querySelectorAll('.lvl button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    history.replaceState(null, '', `#/chants/chant/${encodeURIComponent(id)}?k=${encodeURIComponent(disp)}&n=${lvl}`);
    draw();
  }));
  main.querySelector('.t-nash').addEventListener('click', (e) => { set.nash = !set.nash; save(); e.currentTarget.setAttribute('aria-pressed', String(set.nash)); draw(); });
  main.querySelector('.t-lyr').addEventListener('click', (e) => { set.lyr = set.lyr === false; save(); e.currentTarget.setAttribute('aria-pressed', String(set.lyr)); draw(); });
  main.querySelector('.add-sl').addEventListener('click', () => {
    if (!state.setlist.date) state.setlist.date = nextSunday();
    state.setlist.items.push({ id, key: disp, intro: '', fin: '', trans: '', notes: '' });
    save();
    toast(`Ajouté à la setlist en ${keyName(disp, song.minor)}`);
  });
  return () => {};
}

// ------------------------------------------------------------------ Saisie d’un chant
function viewEdit(main, id) {
  const isNew = !state.songs[id];
  const w = isNew
    ? { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: '', key: 'C', minor: false, tempo: 72, feel: 'droite', sections: [{ type: 'couplet', text: '' }, { type: 'refrain', text: '' }], notes: '' }
    : structuredClone(state.songs[id]);
  main.innerHTML = `
    <header class="page-h"><p class="eyebrow"><a href="#/chants/mes">Mes chants</a></p><h1>${isNew ? 'Nouveau chant' : 'Modifier le chant'}</h1></header>
    <form class="card song-form" novalidate>
      <label class="set"><span>Titre</span><input type="text" class="f-title" value="${esc(w.title)}" placeholder="Titre du chant" autocomplete="off"></label>
      <div class="f-row">
        <label class="set"><span>Tonalité</span><span class="f-key"></span></label>
        <div class="set"><span>Mode</span><div class="seg f-mode" role="group"><button type="button" data-m="0" aria-pressed="${!w.minor}">Majeur</button><button type="button" data-m="1" aria-pressed="${!!w.minor}">Mineur</button></div></div>
        <label class="set"><span>Tempo (bpm)</span><input type="number" class="f-tempo" min="30" max="220" inputmode="numeric" value="${w.tempo || ''}"></label>
        <label class="set"><span>Feel</span><select class="f-feel">${FEEL_LIST.map(([k, v]) => `<option value="${k}" ${k === w.feel ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <details class="help"><summary>Comment écrire la grille</summary>
        <ul>
          <li><b>Accords seuls</b> : <code>G C/G | D Em | C D G</code>. La barre <code>|</code> sépare les mesures (facultative), <code>/</code> prolonge l’accord d’un temps, <code>%</code> répète la mesure, <code>x2</code> répète la ligne.</li>
          <li><b>Avec paroles</b> : l’accord entre crochets juste avant la syllabe, par exemple <code>[G]Paroles de la [C]ligne</code>.</li>
          <li><b>Paroles seules</b> : une ligne sans accord.</li>
          <li>Notation américaine : <code>C(add9)</code>, <code>Am7(11)</code>, <code>D9/F#</code>, <code>G13</code>, <code>Bm7(b5)</code>, <code>C#°7</code>.</li>
        </ul>
      </details>
      <div class="f-secs"></div>
      <button type="button" class="btn ghost f-add">${icon('plus')}<span>Ajouter une section</span></button>
      <label class="set"><span>Notes</span><textarea class="f-notes" rows="2" placeholder="Qui chante, reprises, signaux…">${esc(w.notes || '')}</textarea></label>
      <p class="sub">Les grilles et les paroles restent sur cet appareil (et dans tes sauvegardes exportées). Rien n’est envoyé en ligne.</p>
      <div class="btns"><button type="submit" class="btn primary">${icon('check')}<span>Enregistrer</span></button>
        <a class="btn ghost" href="${isNew ? '#/chants/mes' : '#/chants/chant/' + encodeURIComponent(id)}">Annuler</a>
        ${isNew ? '' : '<button type="button" class="btn danger f-del">Supprimer le chant</button>'}</div>
    </form>`;
  const $ = (s) => main.querySelector(s);
  const drawKey = () => {
    const ks = keysOf(w.minor);
    if (!ks.includes(w.key)) w.key = ks[MAJ.indexOf(w.key) >= 0 ? MAJ.indexOf(w.key) : 0];
    $('.f-key').innerHTML = keySelect('f-k', w.minor, w.key);
    $('.f-k').addEventListener('change', (e) => { w.key = e.target.value; });
  };
  const stat = (t) => {
    const c = checkText(t);
    if (!t.trim()) return 'Section vide.';
    return `${plural(c.n, 'accord')}${c.lyr ? ' · avec paroles' : ''}${c.bad.length ? ` · <b class="bad">non reconnu${c.bad.length > 1 ? 's' : ''} : ${esc(c.bad.join(', '))}</b>` : ''}`;
  };
  const drawSecs = () => {
    $('.f-secs').innerHTML = w.sections.map((s, i) => `
      <div class="sec-ed" data-i="${i}">
        <div class="sec-ed-h">
          <select class="s-type" aria-label="Type de section">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === s.type ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <span class="sl-mv"><button type="button" class="btn icon s-up" aria-label="Monter la section" ${i === 0 ? 'disabled' : ''}>${icon('cup')}</button><button type="button" class="btn icon s-down" aria-label="Descendre la section" ${i === w.sections.length - 1 ? 'disabled' : ''}>${icon('cdown')}</button><button type="button" class="btn icon s-del" aria-label="Supprimer la section">${icon('trash')}</button></span>
        </div>
        <textarea class="s-text" rows="5" spellcheck="false" autocapitalize="off" placeholder="G C/G | D Em | C D G&#10;[G]Paroles avec [C]accords (facultatif)">${esc(s.text || '')}</textarea>
        <p class="s-stat sub">${stat(s.text || '')}</p>
      </div>`).join('');
    main.querySelectorAll('.sec-ed').forEach((el) => {
      const i = +el.dataset.i;
      el.querySelector('.s-type').addEventListener('change', (e) => { w.sections[i].type = e.target.value; });
      const ta = el.querySelector('.s-text');
      ta.addEventListener('input', () => { w.sections[i].text = ta.value; el.querySelector('.s-stat').innerHTML = stat(ta.value); });
      const mv = (d) => { const j = i + d; [w.sections[i], w.sections[j]] = [w.sections[j], w.sections[i]]; drawSecs(); };
      el.querySelector('.s-up').addEventListener('click', () => mv(-1));
      el.querySelector('.s-down').addEventListener('click', () => mv(1));
      el.querySelector('.s-del').addEventListener('click', () => { w.sections.splice(i, 1); drawSecs(); });
    });
  };
  drawKey();
  drawSecs();
  main.querySelectorAll('.f-mode button').forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.m === '1';
    if (m === !!w.minor) return;
    const i = keysOf(w.minor).indexOf(w.key);
    w.minor = m;
    w.key = keysOf(m)[i >= 0 ? i : 0];
    main.querySelectorAll('.f-mode button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    drawKey();
  }));
  $('.f-add').addEventListener('click', () => {
    const types = w.sections.map((s) => s.type);
    w.sections.push({ type: types.includes('refrain') ? (types.includes('pont') ? 'couplet' : 'pont') : 'refrain', text: '' });
    drawSecs();
    const last = main.querySelectorAll('.s-text');
    if (last.length) last[last.length - 1].focus();
  });
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    w.title = $('.f-title').value.trim();
    if (!w.title) { toast('Donne un titre au chant'); $('.f-title').focus(); return; }
    const t = parseInt($('.f-tempo').value, 10);
    w.tempo = Number.isFinite(t) ? Math.max(30, Math.min(220, t)) : null;
    w.feel = $('.f-feel').value;
    w.notes = $('.f-notes').value.trim();
    w.updated = today();
    state.songs[w.id] = w;
    // La tonalité prévue dans la setlist reste valable si le mode n’a pas changé.
    state.setlist.items.forEach((x) => { if (x.id === w.id && !keysOf(w.minor).includes(x.key)) x.key = w.key; });
    save();
    toast('Chant enregistré');
    location.hash = '#/chants/chant/' + encodeURIComponent(w.id);
  });
  const del = $('.f-del');
  let armed = 0;
  if (del) del.addEventListener('click', () => {
    if (!armed) { del.textContent = 'Confirmer : supprimer'; armed = setTimeout(() => { armed = 0; del.textContent = 'Supprimer le chant'; }, 5000); return; }
    clearTimeout(armed);
    delete state.songs[w.id];
    state.setlist.items = state.setlist.items.filter((x) => x.id !== w.id);
    save();
    toast('Chant supprimé');
    location.hash = '#/chants/mes';
  });
  return () => { clearTimeout(armed); };
}

// ------------------------------------------------------------------ Pad de prière et boucles rythmiques
function outils(host) {
  host.innerHTML = `<div class="tools-grid"><section class="card tool pad-c"></section><section class="card tool loop-c"></section></div>`;
  const a = padUI(host.querySelector('.pad-c'));
  const b = loopUI(host.querySelector('.loop-c'));
  return () => { a(); b(); };
}
export function padUI(el, keys = MAJ) {
  el.innerHTML = `
    <h2>${icon('wave')} Pad de prière</h2>
    <p class="sub">Une nappe douce dans la tonalité choisie, sans tierce et sans aigus, pour jouer pendant la prière. Pendant qu’il joue, touche une autre tonalité : il y glisse en fondu.</p>
    <div class="keys pad-keys" role="group" aria-label="Tonalité du pad">${keys.map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}</div>
    <div class="btns"><button type="button" class="btn primary pad-go">${icon('play')}<span>Démarrer</span></button></div>
    <label class="set"><span>Volume du pad</span><input type="range" min="0" max="1" step="0.05" value="${state.tools.padVol}" class="pad-vol"></label>`;
  const go = el.querySelector('.pad-go');
  const paint = () => {
    const cur = pad.on ? pad.key : state.tools.padKey;
    el.querySelectorAll('.pad-keys button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === cur)));
    go.innerHTML = pad.on ? `${icon('stop')}<span>Arrêter en fondu</span>` : `${icon('play')}<span>Démarrer</span>`;
  };
  el.querySelectorAll('.pad-keys button').forEach((b) => b.addEventListener('click', () => {
    try { if (pad.on) pad.fadeTo(b.dataset.k); else { state.tools.padKey = b.dataset.k; save(); paint(); } } catch (e) { toast('Le son n’a pas pu démarrer.'); }
  }));
  go.addEventListener('click', () => {
    try { if (pad.on) pad.stop(); else pad.start(state.tools.padKey || 'C'); } catch (e) { toast('Le son n’a pas pu démarrer.'); }
  });
  el.querySelector('.pad-vol').addEventListener('input', (e) => pad.setVol(+e.target.value));
  paint();
  return onToolsChange(paint);
}
export function loopUI(el) {
  el.innerHTML = `
    <h2>${icon('drum')} Boucles rythmiques</h2>
    <p class="sub">Une batterie discrète pour travailler les patterns de la rubrique Rythme : la noire pointée en 12/8 et en 6/8, la noire en croches droites et en mid-tempo.</p>
    <div class="seg loop-feel" role="group" aria-label="Feel">${LOOP_ORDER.map((k) => `<button type="button" data-f="${k}">${LOOPS[k].title}</button>`).join('')}</div>
    <label class="set"><span>Tempo : <b class="loop-v"></b> temps par minute</span><input type="range" class="loop-bpm" step="1"></label>
    <div class="beats" aria-hidden="true"></div>
    <div class="btns"><button type="button" class="btn primary loop-go"></button><a class="btn ghost loop-f" href="#/">Fiche du pattern</a></div>
    <label class="set"><span>Volume de la boucle</span><input type="range" min="0" max="1" step="0.05" value="${state.tools.loopVol}" class="loop-vol"></label>`;
  const rng = el.querySelector('.loop-bpm');
  const go = el.querySelector('.loop-go');
  const dots = el.querySelector('.beats');
  let raf = 0;
  const paint = () => {
    const f = loop.feel;
    const P = LOOPS[f];
    el.querySelectorAll('.loop-feel button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
    rng.min = P.bpm[0]; rng.max = P.bpm[1]; rng.value = loop.bpmOf();
    el.querySelector('.loop-v').textContent = loop.bpmOf();
    el.querySelector('.loop-f').href = '#/fiche/' + LOOP_FICHE[f];
    dots.innerHTML = Array.from({ length: P.beats }, (_, i) => `<i data-b="${i}"></i>`).join('');
    go.innerHTML = loop.on ? `${icon('stop')}<span>Arrêter</span>` : `${icon('play')}<span>Démarrer</span>`;
    cancelAnimationFrame(raf);
    if (loop.on) {
      const tick = () => {
        const m = loop.beatNow();
        dots.querySelectorAll('i').forEach((d) => d.classList.toggle('on', !!m && +d.dataset.b === m.beat));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
  };
  el.querySelectorAll('.loop-feel button').forEach((b) => b.addEventListener('click', () => { loop.setFeel(b.dataset.f); paint(); }));
  rng.addEventListener('input', () => { loop.setBpm(+rng.value); el.querySelector('.loop-v').textContent = rng.value; });
  go.addEventListener('click', () => { try { if (loop.on) loop.stop(); else loop.start(); } catch (e) { toast('Le son n’a pas pu démarrer.'); } });
  el.querySelector('.loop-vol').addEventListener('input', (e) => loop.setVol(+e.target.value));
  paint();
  const off = onToolsChange(paint);
  return () => { off(); cancelAnimationFrame(raf); };
}

// ------------------------------------------------------------------ Mode Scène
export function viewScene(main, idx) {
  const items = state.setlist.items.filter((x) => state.songs[x.id]);
  if (!items.length) {
    main.innerHTML = '<div class="scene"><p class="empty">La setlist est vide. <a href="#/chants">Préparer la setlist</a></p></div>';
    return () => {};
  }
  let i = Math.max(0, Math.min(items.length - 1, idx || 0));
  const set = state.settings;
  const draw = () => {
    const x = items[i];
    const s = state.songs[x.id];
    const disp = x.key || s.key;
    const nx = items[i + 1];
    const ns = nx && state.songs[nx.id];
    const hint = nx ? transitionHint(slInfo(x), slInfo(nx)) : null;
    const trans = x.trans ? esc(ftitle(x.trans)) : hint ? trText(hint.text, KEY.C) : '';
    main.innerHTML = `
      <div class="scene">
        <header class="sc-top">
          <a class="btn ghost" href="#/chants">${icon('close')}<span>Quitter</span></a>
          <span class="sc-pos">${i + 1} / ${items.length}${state.setlist.date ? ' · ' + esc(fmtDate(state.setlist.date)) : ''}</span>
          <span class="sc-tools">
            <button type="button" class="tg sc-nash" aria-pressed="${!!set.nash}">Chiffres</button>
            <button type="button" class="tg sc-lyr" aria-pressed="${set.lyr !== false}">Paroles</button>
            <button type="button" class="tg sc-pad" aria-pressed="${pad.on}">${icon('wave')}<span>Pad</span></button>
          </span>
        </header>
        <div class="sc-head">
          <h1 class="sc-title">${esc(s.title || 'Sans titre')}</h1>
          <div class="sc-meta"><span class="sc-key">${esc(keyName(disp, s.minor))}</span><span>${[s.tempo ? s.tempo + ' bpm' : '', FEELS[s.feel] || ''].filter(Boolean).map(esc).join(' · ')}</span></div>
        </div>
        <div class="sc-plan">
          <div><span class="lbl">Intro</span><b>${x.intro ? esc(ftitle(x.intro)) : '—'}</b></div>
          <div><span class="lbl">Fin</span><b>${x.fin ? esc(ftitle(x.fin)) : '—'}</b></div>
        </div>
        ${x.notes ? `<p class="sc-notes">${icon('warn')}<span>${/^\s*attention/i.test(x.notes) ? '' : '<b>Attention :</b> '}${esc(x.notes)}</span></p>` : ''}
        ${s.notes ? `<p class="sc-snotes">${esc(s.notes)}</p>` : ''}
        <div class="sc-body">${songHtml(s, disp, { nash: !!set.nash, lyr: set.lyr !== false })}</div>
        <footer class="sc-next">${ns ? `<span class="lbl">Ensuite</span><span><b>${esc(ns.title || '')}</b> en <b>${esc(keyName(nx.key || ns.key, ns.minor))}</b></span>${trans ? `<span class="sc-tr">Transition : ${trans}</span>` : ''}` : '<span class="lbl">Dernier chant de la setlist</span>'}</footer>
        <nav class="sc-nav"><button type="button" class="btn ghost sc-prev" ${i === 0 ? 'disabled' : ''}>${icon('prev')}<span>Précédent</span></button>
          <button type="button" class="btn primary sc-nx" ${ns ? '' : 'disabled'}><span>Suivant</span>${icon('next')}</button></nav>
      </div>`;
    fixTypo(main);
    main.querySelector('.sc-prev').addEventListener('click', () => go(i - 1));
    main.querySelector('.sc-nx').addEventListener('click', () => go(i + 1));
    main.querySelector('.sc-nash').addEventListener('click', () => { set.nash = !set.nash; save(); draw(); });
    main.querySelector('.sc-lyr').addEventListener('click', () => { set.lyr = set.lyr === false; save(); draw(); });
    main.querySelector('.sc-pad').addEventListener('click', () => {
      try { if (pad.on) pad.stop(); else pad.start(disp); } catch (e) { toast('Le son n’a pas pu démarrer.'); }
    });
  };
  const go = (j) => {
    if (j < 0 || j >= items.length || j === i) return;
    i = j;
    history.replaceState(null, '', '#/scene/' + i);
    const x = items[i];
    // Le pad suit la setlist : fondu vers la tonalité du chant suivant.
    if (pad.on) { try { pad.fadeTo(x.key || state.songs[x.id].key); } catch (e) { /* son indisponible */ } }
    draw();
    window.scrollTo(0, 0);
  };
  const onKey = (e) => {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
  };
  document.addEventListener('keydown', onKey);
  draw();
  const off = onToolsChange(() => { const b = main.querySelector('.sc-pad'); if (b) b.setAttribute('aria-pressed', String(pad.on)); });
  return () => { document.removeEventListener('keydown', onKey); off(); };
}
