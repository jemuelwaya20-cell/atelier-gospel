// Quiz : questions de théorie (générées dans les 12 tonalités), lecture de voicings, oreille et fiches.
// Répétition espacée (Leitner) : bonne réponse → boîte suivante (1, 3, 7, 15 jours), erreur → retour à la boîte 0.
import { KEYS, KEY, trChord, trNoteText, trText, esc, prepareSteps } from './theory.js';
import { compile } from './engine.js';
import { audio } from './audio.js';
import { Keyboard } from './keyboard.js';
import { stopAllPlayers } from './player.js';
import { ITEMS, byId, rubOf } from './data.js';
import { state, save, today } from './store.js';
import { shuffle, pick, icon, fixTypo } from './ui.js';
import { simpleNash } from './song.js';

const KEY_IDS = KEYS.map((k) => k.id);
const DEG = ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7(b5)'];
const ROM = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii'];
const SEC = { 2: ['A7', 'Dm7'], 3: ['B7', 'Em7'], 4: ['C7', 'Fmaj7'], 5: ['D7', 'G7'], 6: ['E7', 'Am7'] };
const MODAL = { iv: 'Fm', bVI: 'Ab', bVII: 'Bb', bIII: 'Eb', 'ii7(b5)': 'Dm7(b5)', bII: 'Db' };
const BOX_DAYS = [0, 1, 3, 7, 15];

export const THEMES = [
  { id: 'degres', title: 'Degrés', desc: 'Quel accord sur quel degré, dans les 12 tonalités.' },
  { id: 'domsec', title: 'Dominantes secondaires', desc: 'Le V7 qui mène à chaque degré.' },
  { id: 'triton', title: 'Substitution tritonique', desc: 'Le 7 qui remplace une dominante.' },
  { id: 'tritnotes', title: 'Tritons', desc: 'Les deux notes qui créent la tension d’un 7.' },
  { id: 'modal', title: 'Échange modal', desc: 'Les accords empruntés au mineur.' },
  { id: 'relatif', title: 'Relatifs', desc: 'Le mineur qui partage les notes du majeur.' },
  { id: 'clavier', title: 'Lire un voicing', desc: 'Un accord sur le clavier : quel est son nom ?' },
  { id: 'oreille', title: 'À l’oreille', desc: 'Écoute un exemple et reconnais l’idée.' },
  { id: 'progs', title: 'Progressions à l’oreille', desc: 'L’app joue une grille : reconnais-la en chiffres (1 – 4 – 5…).' },
  { id: 'contenu', title: 'Questions des fiches', desc: 'Où, quand et pourquoi utiliser chaque idée.' },
];

const ch = (s) => `<b class="ch">${esc(s)}</b>`;
const opts = (good, bad, fmt = ch) => shuffle([{ h: fmt(good), ok: true }, ...bad.slice(0, 3).map((b) => ({ h: fmt(b) }))]);
const uniq = (a) => [...new Set(a)];

// --- Générateurs (chaque question a un identifiant stable pour la révision espacée)
const GEN = {
  degres(K = pick(KEY_IDS), d = 1 + Math.floor(Math.random() * 7)) {
    const k = KEY[K];
    d = +d;
    const good = trChord(DEG[d - 1], k);
    const bad = shuffle(DEG.filter((_, i) => i !== d - 1)).map((c) => trChord(c, k));
    return {
      id: `degres-${K}-${d}`, theme: 'degres',
      prompt: `En ${ch(K)}, quel accord se joue sur le degré <b>${d}</b> (${ROM[d - 1]}) ?`,
      options: opts(good, bad),
      explain: `En ${K} : ${DEG.map((c, i) => `${i + 1} = ${trChord(c, k)}`).join(' · ')}.`,
    };
  },
  domsec(K = pick(KEY_IDS), t = pick([2, 3, 4, 5, 6])) {
    const k = KEY[K];
    t = +t;
    const [dom, target] = SEC[t].map((c) => trChord(c, k));
    const bad = shuffle(Object.keys(SEC).filter((x) => +x !== t)).map((x) => trChord(SEC[x][0], k));
    return {
      id: `domsec-${K}-${t}`, theme: 'domsec',
      prompt: `En ${ch(K)}, quelle dominante secondaire mène au <b>${t}</b> (${ch(target)}) ?`,
      options: opts(dom, bad),
      explain: `${dom} est le V7 de ${target} : sa fondamentale est une quinte au-dessus de celle de ${target}, et sa tierce majeure monte d’un demi-ton vers ${target}.`,
    };
  },
  triton(K = pick(KEY_IDS)) {
    const k = KEY[K];
    const dom = trChord('G7', k);
    const sub = trChord('Db7', k);
    const bad = ['D7', 'C7', 'Ab7'].map((c) => trChord(c, k));
    return {
      id: `triton-${K}`, theme: 'triton',
      prompt: `Quelle est la substitution tritonique de ${ch(dom)} ?`,
      options: opts(sub, bad),
      explain: `${dom} et ${sub} ont le même triton (${trNoteText('B', k)} et ${trNoteText('F', k)}, inversés). Leurs fondamentales sont à trois tons l’une de l’autre, et ${sub} descend d’un demi-ton vers la résolution.`,
    };
  },
  tritnotes(K = pick(KEY_IDS)) {
    const k = KEY[K];
    const n = (x) => trNoteText(x, k);
    const dom = trChord('G7', k);
    const good = `${n('B')} et ${n('F')}`;
    const bad = [`${n('G')} et ${n('D')}`, `${n('B')} et ${n('D')}`, `${n('F')} et ${n('A')}`];
    return {
      id: `tritnotes-${K}`, theme: 'tritnotes',
      prompt: `Quel triton se cache dans ${ch(dom)} ?`,
      options: opts(good, bad, (s) => `<b>${esc(s)}</b>`),
      explain: `Le triton d’un accord de 7e de dominante, c’est sa tierce et sa 7e : ${good}. Ces deux notes veulent se résoudre en se rapprochant (ou en s’écartant) d’un demi-ton.`,
    };
  },
  modal(K = pick(KEY_IDS), deg = pick(Object.keys(MODAL))) {
    const k = KEY[K];
    const good = trChord(MODAL[deg], k);
    const bad = shuffle(Object.keys(MODAL).filter((x) => x !== deg)).map((x) => trChord(MODAL[x], k));
    return {
      id: `modal-${K}-${deg}`, theme: 'modal',
      prompt: `En ${ch(K)}, quel est l’accord <b>${esc(deg)}</b> emprunté au mineur ?`,
      options: opts(good, bad),
      explain: `On emprunte les accords de la tonalité mineure de même nom : en ${K}, ${Object.keys(MODAL).map((x) => `${x} = ${trChord(MODAL[x], k)}`).join(' · ')}.`,
    };
  },
  relatif(K = pick(KEY_IDS)) {
    const k = KEY[K];
    const good = trChord('Am', k);
    const bad = ['Em', 'Dm', 'Cm'].map((c) => trChord(c, k));
    return {
      id: `relatif-${K}`, theme: 'relatif',
      prompt: `Quel est le relatif mineur de ${ch(K)} ?`,
      options: opts(good, bad),
      explain: `Le relatif mineur se trouve sur le degré 6 : ${good}. Mêmes notes, même armure ; c’est pour ça que 1 → 6 sonne si naturel.`,
    };
  },
  clavier(itemId, si, K = pick(KEY_IDS)) {
    const pool = chordPool();
    let e = pool.find((x) => x.item.id === itemId && x.si === +si);
    if (!e) e = pick(pool);
    const steps = prepareSteps(e.item.steps, K);
    const s = steps[e.si];
    const pcs = (st) => [...new Set([...st._L, ...st._R].map((m) => m % 12))].sort((a, b) => a - b).join(',');
    const mine = pcs(s);
    const bad = [];
    for (const o of shuffle(pool)) {
      if (bad.length >= 3) break;
      const st = prepareSteps([o.item.steps[o.si]], K)[0];
      if (st.label === s.label || bad.includes(st.label) || pcs(st) === mine) continue;
      bad.push(st.label);
    }
    return {
      id: `clavier-${e.item.id}-${e.si}`, theme: 'clavier', key: K,
      prompt: 'Quel est le nom de cet accord ?',
      kbd: { L: s._L, R: s._R },
      options: opts(s.label, bad),
      explain: `${s.label} : main gauche ${s.Lo.map((n) => nameN(n)).join(' · ')}, main droite ${s.Ro.map((n) => nameN(n)).join(' · ')}. Exemple tiré de « ${e.item.title} ».`,
      link: e.item.id,
    };
  },
  oreille(itemId, K = pick(KEY_IDS), rub) {
    const pool = earPool(rub);
    const it = byId.get(itemId) && earPool().includes(byId.get(itemId)) ? byId.get(itemId) : pick(pool);
    const same = earPool().filter((x) => x.sec === it.sec && x.id !== it.id);
    const others = earPool().filter((x) => x.r === it.r && x.id !== it.id && !same.includes(x));
    const bad = shuffle(same).concat(shuffle(others)).slice(0, 3).map((x) => x.title);
    return {
      id: `oreille-${it.id}`, theme: 'oreille', key: K,
      prompt: 'Écoute l’exemple : quelle idée entends-tu ?',
      play: { item: it.id, key: K },
      options: opts(it.title, bad, (x) => `<b>${esc(x)}</b>`),
      explain: trText(it.lede, KEY[K]),
      link: it.id,
    };
  },
  progs(itemId, K = pick(KEY_IDS)) {
    const pool = PROGS.map((id) => byId.get(id)).filter(Boolean);
    const it = PROGS.includes(itemId) && byId.get(itemId) ? byId.get(itemId) : pick(pool);
    const good = progSeq(it);
    const bad = shuffle(pool.filter((x) => x !== it).map(progSeq).filter((x) => x !== good)).slice(0, 3);
    const [a, b] = firstSection(it);
    const k = KEY[K];
    const chords = it.steps.slice(a, b + 1).filter((s) => s.k === 'c').map((s) => trChord(s.l, k));
    return {
      id: `progs-${it.id}`, theme: 'progs', key: K,
      prompt: 'Écoute la grille : quels chiffres entends-tu ?',
      play: { item: it.id, key: K, a, b },
      options: opts(good, bad, (x) => `<b>${esc(x)}</b>`),
      explain: `En ${esc(K)} : ${chords.map((c) => ch(c)).join(' – ')} (${esc(good)}). Écoute d’abord la basse : elle donne le chiffre de chaque accord.`,
      link: it.id,
    };
  },
  contenu(itemId, j, rub) {
    const pool = ITEMS.filter((i) => i.qz && i.qz.length && (!rub || i.r === rub));
    if (!pool.length) return null;
    let it = byId.get(itemId);
    if (!it || !it.qz || !it.qz[+j]) { it = pick(pool); j = Math.floor(Math.random() * it.qz.length); }
    const q = it.qz[+j];
    const fmt = (x) => trText(x, KEY.C);
    return {
      id: `contenu-${it.id}-${j}`, theme: 'contenu',
      prompt: fmt(q[0]),
      options: shuffle([{ h: fmt(q[1]), ok: true }, ...q.slice(2, 5).map((b) => ({ h: fmt(b) }))]),
      explain: q[5] ? fmt(q[5]) : `Voir la fiche « ${esc(it.title)} ».`,
      link: it.id,
    };
  },
};
// Oreille : les grilles de base, jouées dans une tonalité au hasard (première partie de la fiche seulement).
const PROGS = ['pg-1-4-5', 'pg-1-6-4-5', 'pg-1-5-6-4', 'pg-2-5-1', 'pg-6-4-1-5', 'pg-1-4-13-5', 'pg-1-6-2-5', 'pg-3-6-2-5-1', 'pg-2-5-1-4', 'pg-4-5-3-6'];
function firstSection(it) {
  const a = it.steps.findIndex((s) => s.k !== 's');
  let b = a;
  while (b + 1 < it.steps.length && it.steps[b + 1].k !== 's') b++;
  return [a, b];
}
const progSeq = (it) => { const [a, b] = firstSection(it); return it.steps.slice(a, b + 1).filter((s) => s.k === 'c').map((s) => simpleNash(s.l)).join(' – '); };
const nameN = (n) => 'CDEFGAB'[n.l] + (n.a > 0 ? '#'.repeat(n.a) : 'b'.repeat(-n.a)) + n.o;

let CP = null;
function chordPool() {
  if (CP) return CP;
  CP = [];
  ITEMS.filter((i) => i.r === 'progressions' || i.r === 'lecons').forEach((item) => {
    item.steps.forEach((s, si) => {
      if (s.k === 'c' && /^[A-G]/.test(s.l) && !s.pre && !s.preL && !s.crush && s.L.length && s.R.length >= 2 && !s.noquiz) CP.push({ item, si });
    });
  });
  return CP;
}
function earPool(rub) {
  return ITEMS.filter((i) => ['passage', 'mouvements', 'riffs', 'rythme'].includes(i.r) && (!rub || i.r === rub));
}

// Reconstruit une question à partir de son identifiant (révisions).
export function fromId(id) {
  const t = id.split('-')[0];
  const rest = id.slice(t.length + 1);
  try {
    if (t === 'clavier' || t === 'contenu') {
      const k = rest.lastIndexOf('-');
      return GEN[t](rest.slice(0, k), rest.slice(k + 1));
    }
    if (t === 'oreille') return GEN.oreille(rest);
    if (t === 'progs') return GEN.progs(rest);
    if (GEN[t]) return GEN[t](...rest.split('-'));
  } catch (e) { /* question obsolète */ }
  return null;
}
export function make(theme) {
  const [t, rub] = theme.split(':');
  try {
    if (t === 'oreille') return GEN.oreille(null, undefined, rub);
    if (t === 'clavier') return GEN.clavier(null, null);
    if (t === 'contenu') return GEN.contenu(null, null, rub);
    return GEN[t]();
  } catch (e) {
    return null;
  }
}

export function dueIds() {
  const d = today();
  return Object.keys(state.quiz).filter((id) => state.quiz[id].due <= d);
}
export const dueCount = () => dueIds().length;
export function boxes() {
  const b = [0, 0, 0, 0, 0];
  Object.values(state.quiz).forEach((r) => { b[r.b || 0]++; });
  return b;
}
function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function record(q, ok) {
  const r = state.quiz[q.id] || { b: 0, ok: 0, ko: 0 };
  if (ok) { r.b = Math.min(4, (r.b || 0) + 1); r.ok++; } else { r.b = 0; r.ko++; }
  r.due = addDays(BOX_DAYS[r.b]);
  r.last = today();
  state.quiz[q.id] = r;
  save();
}

// Série de questions : révision (dues d’abord) ou thème(s).
export function buildSet(spec, n = 10) {
  const out = [];
  const seen = new Set();
  const push = (q) => { if (q && !seen.has(q.id) && q.options.length >= 2) { seen.add(q.id); out.push(q); } };
  if (spec === 'revision') {
    shuffle(dueIds()).slice(0, n).forEach((id) => push(fromId(id)));
    const themes = THEMES.map((t) => t.id);
    let guard = 0;
    while (out.length < n && guard++ < 200) {
      const q = make(pick(themes));
      if (q && !state.quiz[q.id]) push(q);
    }
  } else {
    const themes = [].concat(spec);
    let guard = 0;
    while (out.length < n && guard++ < 200) push(make(pick(themes)));
  }
  return out.slice(0, n);
}

async function playItem(itemId, K, a, b) {
  const it = byId.get(itemId);
  stopAllPlayers();
  await audio.ensure();
  audio.stopAll();
  const steps = prepareSteps(it.steps, K);
  const c = compile(steps, { bpm: it.bpm || 68, mode: 'chant', pct: a != null ? 1.15 : 1, dyn: it.dyn || 0.5, swing: !!it.swing, a, b });
  const minT = Math.min(0, ...c.notes.map((x) => x.t0));
  const start = audio.now + 0.15 - minT;
  c.notes.forEach((x) => audio.note(x.m, start + x.t0, start + x.t1, x.v));
}
async function playChord(L, R) {
  stopAllPlayers();
  await audio.ensure();
  audio.stopAll();
  const t = audio.now + 0.1;
  L.forEach((m, j) => audio.note(m, t + j * 0.01, t + 2.2, 0.5));
  R.forEach((m, j) => audio.note(m, t + 0.02 + j * 0.012, t + 2.2, 0.46));
}

// Interface d’une série de questions.
export function runQuiz(host, qs, { onAgain, onExit, onEnd, compact } = {}) {
  let i = 0;
  let score = 0;
  const show = () => {
    if (i >= qs.length) return end();
    const q = qs[i];
    host.innerHTML = `
      <div class="qz">
        <div class="qz-top"><span class="qz-n">Question ${i + 1} / ${qs.length}</span><span class="qz-t">${esc(THEMES.find((t) => t.id === q.theme).title)}</span>
          <span class="qz-bar"><i style="width:${(i / qs.length) * 100}%"></i></span></div>
        <p class="qz-q">${q.prompt}</p>
        ${q.play ? `<button type="button" class="btn play qz-play">${icon('play')}<span>Écouter</span></button>` : ''}
        ${q.kbd ? '<div class="qz-kbd kbw"></div><button type="button" class="btn ghost qz-chord">' + icon('ear') + '<span>Entendre l’accord</span></button>' : ''}
        <div class="qz-opts">${q.options.map((o, j) => `<button type="button" class="opt" data-j="${j}">${o.h}</button>`).join('')}</div>
        <div class="qz-fb" hidden></div>
      </div>`;
    if (q.kbd) {
      const kb = new Keyboard(host.querySelector('.qz-kbd'));
      const all = q.kbd.L.concat(q.kbd.R);
      kb.setRange(Math.min(...all), Math.max(...all));
      const st = new Map();
      q.kbd.L.forEach((m) => st.set(m, { c: 'on', h: 'L' }));
      q.kbd.R.forEach((m) => st.set(m, { c: 'on', h: 'R' }));
      kb.update(st);
      host.querySelector('.qz-chord').addEventListener('click', () => playChord(q.kbd.L, q.kbd.R).catch(() => {}));
    }
    if (q.play) {
      const b = host.querySelector('.qz-play');
      b.addEventListener('click', () => { b.disabled = true; playItem(q.play.item, q.play.key, q.play.a, q.play.b).catch(() => {}).finally(() => { b.disabled = false; }); });
    }
    host.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(q, +b.dataset.j)));
    fixTypo(host);
  };
  const answer = (q, j) => {
    const ok = !!q.options[j].ok;
    if (ok) score++;
    record(q, ok);
    host.querySelectorAll('.opt').forEach((b, k) => {
      b.disabled = true;
      if (q.options[k].ok) b.classList.add('good');
      else if (k === j) b.classList.add('bad');
    });
    const fb = host.querySelector('.qz-fb');
    fb.hidden = false;
    fb.innerHTML = `<p class="qz-v ${ok ? 'ok' : 'ko'}">${ok ? icon('check') + ' Bonne réponse' : 'Pas tout à fait'}</p>
      <p>${q.explain}</p>
      <div class="qz-act">${q.link && !compact ? `<a class="btn ghost" href="#/fiche/${q.link}${q.key ? '?k=' + q.key : ''}">Ouvrir la fiche</a>` : ''}
      <button type="button" class="btn primary qz-next">${i + 1 < qs.length ? 'Question suivante' : 'Voir le score'}</button></div>`;
    fixTypo(fb);
    fb.querySelector('.qz-next').addEventListener('click', () => { audio.stopAll(); i++; show(); });
    fb.querySelector('.qz-next').focus({ preventScroll: true });
  };
  const end = () => {
    host.innerHTML = `<div class="qz qz-end">
      <p class="qz-score"><b>${score}</b> / ${qs.length}</p>
      <p>${score === qs.length ? 'Parfait, tout est juste.' : score >= qs.length * 0.7 ? 'Très bien. Les erreurs reviendront dans tes révisions.' : 'Les erreurs reviendront dans tes révisions, jusqu’à ce qu’elles soient acquises.'}</p>
      <div class="qz-act">${onExit ? '<button type="button" class="btn ghost qz-exit">Terminer</button>' : ''}${onAgain ? '<button type="button" class="btn primary qz-again">Nouvelle série</button>' : ''}</div></div>`;
    fixTypo(host);
    if (onAgain) host.querySelector('.qz-again').addEventListener('click', () => onAgain());
    if (onExit) host.querySelector('.qz-exit').addEventListener('click', () => onExit(score));
    if (onEnd) onEnd(score);
  };
  show();
}
