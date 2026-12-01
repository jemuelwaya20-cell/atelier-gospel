// Lecteur d’exemple : étapes cliquables, clavier, ligne de notes, partition, modes de vitesse.
import { prepareSteps, trText, esc, KEY, nashOf } from './theory.js';
import { compile, stateAt, noteLine } from './engine.js';
import { audio } from './audio.js';
import { Keyboard } from './keyboard.js';
import { renderScore } from './score.js';
import { state, save } from './store.js';
import { icon } from './ui.js';

const MODES = [['lent', 'Lent'], ['chant', 'Tempo du chant'], ['pro', 'Pro']];
const PCTS = [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150];
let current = null;

export function stopAllPlayers() { if (current) current.stop(); }

export class Player {
  constructor(host, item, keyId, opts = {}) {
    this.host = host;
    this.item = item;
    this.keyId = keyId || 'C';
    this.opts = opts;
    this.run = null;
    this.cur = -1;
    this.raf = 0;
    this.render();
    this.setKey(this.keyId);
  }
  get set() { return state.settings; }
  render() {
    const s = this.set;
    const h = this.host;
    h.classList.add('pl');
    h.innerHTML = `
      <div class="pl-bar">
        <span class="pl-main">
          <button class="btn play" type="button" aria-pressed="false">${icon('play', 'i-play')}${icon('stop', 'i-stop')}<span class="pl-lbl">Écouter</span></button>
          <button class="btn icon st-prev" type="button" aria-label="Étape précédente" title="Étape précédente">${icon('prev')}</button>
          <button class="btn icon st-next" type="button" aria-label="Étape suivante" title="Étape suivante (écoute pas à pas)">${icon('next')}</button>
        </span>
        <div class="seg mode" role="group" aria-label="Vitesse d’exemple">${MODES.map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${s.mode === k}">${l}</button>`).join('')}</div>
        <label class="pct">Vitesse <select aria-label="Vitesse en pourcentage">${PCTS.map((p) => `<option value="${p}" ${p === s.pct ? 'selected' : ''}>${p} %</option>`).join('')}</select></label>
        <div class="tgs">
          <button type="button" class="tg" data-t="loop" aria-pressed="false">Boucle</button>
          <button type="button" class="tg" data-t="metro" aria-pressed="${s.metro}">Métronome</button>
          <button type="button" class="tg" data-t="full" aria-pressed="${s.full}">88 touches</button>
          <button type="button" class="tg" data-t="score" aria-pressed="${s.score}">Partition</button>
        </div>
        <span class="time" aria-live="off"></span>
      </div>
      <p class="msg" hidden></p>
      <div class="chips" role="group" aria-label="Étapes : touche une étape pour l’écouter seule"></div>
      <div class="kbw"></div>
      <div class="nl"></div>
      <p class="tx"></p>
      <div class="score" ${s.score ? '' : 'hidden'}><p class="score-h">Partition simplifiée · rythme approximatif</p><div class="score-in"></div></div>`;
    this.el = {
      play: h.querySelector('.play'), chips: h.querySelector('.chips'), kbw: h.querySelector('.kbw'), nl: h.querySelector('.nl'),
      tx: h.querySelector('.tx'), time: h.querySelector('.time'), msg: h.querySelector('.msg'), score: h.querySelector('.score'), scoreIn: h.querySelector('.score-in'),
      sel: h.querySelector('select'),
    };
    this.kb = new Keyboard(this.el.kbw);
    this.kb.setFull(s.full);
    this.loop = false;
    this.el.play.addEventListener('click', () => (this.run ? this.stop() : this.play(0, this.steps.length - 1)));
    h.querySelector('.st-prev').addEventListener('click', () => this.stepBy(-1));
    h.querySelector('.st-next').addEventListener('click', () => this.stepBy(1));
    h.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      this.set.mode = b.dataset.mode; save();
      h.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      this.refreshTime();
      if (this.run) this.play(this.run.a, this.run.b);
    }));
    this.el.sel.addEventListener('change', () => { this.set.pct = +this.el.sel.value; save(); this.refreshTime(); if (this.run) this.play(this.run.a, this.run.b); });
    h.querySelectorAll('.tg').forEach((b) => b.addEventListener('click', () => {
      const t = b.dataset.t;
      if (t === 'loop') { this.loop = !this.loop; b.setAttribute('aria-pressed', String(this.loop)); return; }
      this.set[t] = !this.set[t]; save();
      b.setAttribute('aria-pressed', String(this.set[t]));
      if (t === 'full') this.kb.setFull(this.set.full);
      if (t === 'score') { this.el.score.hidden = !this.set.score; if (this.set.score) this.drawScore(); }
    }));
  }
  setKey(keyId) {
    this.stop();
    this.keyId = keyId;
    this.steps = prepareSteps(this.item.steps, keyId);
    this.c0 = compile(this.steps, { bpm: this.bpm, mode: 'lent', pct: 1, dyn: this.item.dyn || 0.5 });
    let lo = 108;
    let hi = 21;
    this.steps.forEach((s) => {
      const ms = s.k === 'c' ? [...s._L, ...s._R, ...(s._pre || []).flat(), ...(s._preL || []).flat(), ...(s._crush || [])] : s.k === 'f' ? s.no.map((x) => x.m) : [];
      ms.forEach((m) => { lo = Math.min(lo, m); hi = Math.max(hi, m); });
    });
    this.kb.setRange(lo, hi);
    this.el.chips.innerHTML = this.steps.map((s, i) => (s.k === 's'
      ? `<span class="chip s">${trText(s.label, KEY[keyId] || KEY.C)}</span>`
      : `<button type="button" class="chip ${s.k}" data-i="${i}">${esc(s.label)}${s.k === 'c' && this.set.nash && nashOf(s.l) ? `<small class="nash">${esc(nashOf(s.l))}</small>` : ''}</button>`)).join('');
    this.el.chips.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => this.audition(+b.dataset.i)));
    this.refreshTime();
    this.show(this.firstShown());
    if (this.set.score && !this.el.score.hidden) this.drawScore();
  }
  get bpm() { return this.item.bpm || 68; }
  firstShown() { return this.steps.findIndex((s) => s.k !== 's'); }
  refreshTime() {
    const c = compile(this.steps, this.cfg(0, this.steps.length - 1));
    const sec = Math.round(c.total + 1);
    const bpm = Math.round(this.bpm * (this.set.pct / 100) * (this.set.mode === 'lent' ? 0.6 : 1));
    this.el.time.textContent = `${bpm} bpm · ${sec < 60 ? sec + ' s' : Math.floor(sec / 60) + ' min ' + String(sec % 60).padStart(2, '0')}`;
  }
  cfg(a, b) { return { bpm: this.bpm, mode: this.set.mode, pct: this.set.pct / 100, dyn: this.item.dyn || 0.5, a, b, swing: !!this.item.swing }; }
  drawScore() {
    const fail = () => { this.el.scoreIn.textContent = 'Partition indisponible pour cet exemple.'; };
    try { renderScore(this.el.scoreIn, this.steps).catch(fail); } catch (e) { fail(); }
  }
  show(i) {
    if (i < 0) return;
    this.cur = i;
    this.el.chips.querySelectorAll('[data-i]').forEach((b) => b.toggleAttribute('aria-current', +b.dataset.i === i));
    this.kb.update(stateAt(this.c0, this.steps, 0, i, false));
    this.writeLine(i);
  }
  writeLine(i) {
    const s = this.steps[i];
    if (!s) return;
    this.el.nl.innerHTML = noteLine(s, this.set.showOct).map(([h, l, t]) => `<span><b class="hand ${h}">${esc(l)}</b>${esc(t)}</span>`).join('');
    this.el.tx.innerHTML = s.t ? trText(s.t, KEY[this.keyId] || KEY.C) : '';
  }
  stepBy(dir) {
    let i = this.cur;
    do { i += dir; } while (i >= 0 && i < this.steps.length && this.steps[i].k === 's');
    if (i < 0 || i >= this.steps.length) i = dir > 0 ? this.firstShown() : this.lastShown();
    this.audition(i);
  }
  lastShown() { for (let i = this.steps.length - 1; i >= 0; i--) if (this.steps[i].k !== 's') return i; return -1; }
  audition(i) {
    const s = this.steps[i];
    let a = i;
    let b = i;
    if (s.k === 'f') {
      if (i > 0 && this.steps[i - 1].k === 'c') a = i - 1;
      if (i + 1 < this.steps.length && this.steps[i + 1].k === 'c') b = i + 1;
    }
    if (s.k === 'c' && !s.d && i + 1 < this.steps.length && this.steps[i + 1].k === 'f') b = i + 1;
    this.show(i);
    this.play(a, b);
  }
  async play(a, b) {
    if (current && current !== this) current.stop();
    this.stop(true);
    current = this;
    this.el.play.setAttribute('aria-pressed', 'true');
    this.el.play.querySelector('.pl-lbl').textContent = 'Arrêter';
    try {
      const first = !audio.buf.size;
      if (first) this.message('Chargement du piano…');
      await audio.ensure();
      this.message('');
    } catch (e) {
      this.message('Le son n’a pas pu se charger. Vérifie la connexion la première fois, ensuite l’app marche hors ligne.');
      this.stop();
      return;
    }
    if (current !== this) return;
    const c = compile(this.steps, this.cfg(a, b));
    const minT = Math.min(0, ...c.notes.map((n) => n.t0));
    const start = audio.now + 0.15 - minT;
    c.notes.forEach((n) => audio.note(n.m, start + n.t0, start + n.t1, n.v));
    if (this.set.metro) {
      let k = 0;
      for (let x = 0; x < c.total - 1e-6; x += c.spb, k++) audio.click(start + x, k % 4 === 0);
    }
    this.run = { c, start, a, b };
    const tick = () => {
      if (!this.run) return;
      const r = this.run;
      const t = audio.now - r.start - this.lag();
      let k = 0;
      while (k + 1 < r.c.stepT.length - 1 && t >= r.c.stepT[k + 1]) k++;
      const i = r.a + k;
      if (this.steps[i] && this.steps[i].k !== 's') {
        if (i !== this.cur) {
          this.cur = i;
          this.el.chips.querySelectorAll('[data-i]').forEach((x) => x.toggleAttribute('aria-current', +x.dataset.i === i));
          this.writeLine(i);
        }
        this.kb.update(stateAt(r.c, this.steps, t, i, true));
      }
      if (t > r.c.total + 0.35) {
        if (this.loop) { this.play(r.a, r.b); return; }
        this.stop();
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop(silent) {
    cancelAnimationFrame(this.raf);
    const was = !!this.run;
    this.run = null;
    if (was) audio.stopAll();
    if (current === this && !silent) current = null;
    this.el.play.setAttribute('aria-pressed', 'false');
    this.el.play.querySelector('.pl-lbl').textContent = 'Écouter';
    if (was && !silent) this.show(this.cur >= 0 ? this.cur : this.firstShown());
  }
  // Le son sort avec un léger retard (enceinte, Bluetooth…) : l’affichage attend d’autant.
  lag() { return (this.set.lat || 0) / 1000 + ((audio.ctx && audio.ctx.outputLatency) || 0); }
  message(m) { this.el.msg.textContent = m; this.el.msg.hidden = !m; }
  destroy() { this.stop(); }
}
