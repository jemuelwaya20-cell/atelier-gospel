// Pad de prière et boucles rythmiques : sons synthétisés, programmés sur l’horloge audio.
// Ils ne s’arrêtent pas quand un exemple de fiche démarre ; un bandeau permet de les couper partout.
import { audio } from './audio.js';
import { state, save } from './store.js';

const PCN = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const listeners = new Set();
export const onToolsChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { /* vue fermée */ } });

function ctx() {
  audio.ensure().catch(() => {});
  if (!audio.ctx) throw new Error('Audio indisponible');
  return audio.ctx;
}

// ------------------------------------------------------------------ Pad
class Pad {
  constructor() { this.cur = null; this.g = null; }
  get on() { return !!this.cur; }
  get key() { return this.cur ? this.cur.key : null; }
  out() {
    if (!this.g) {
      this.g = audio.ctx.createGain();
      this.g.gain.value = state.tools.padVol;
      this.g.connect(audio.bus);
    }
    return this.g;
  }
  setVol(v) {
    state.tools.padVol = v; save();
    if (this.g) this.g.gain.setTargetAtTime(v, audio.now, 0.08);
  }
  // Nappe : fondamentale, quinte, octave et 9e (sans tierce : elle va sous le 1, le 4, le 6m et le 5sus),
  // oscillateurs légèrement désaccordés, filtre doux qui coupe les aigus.
  voice(key, fade) {
    const c = audio.ctx;
    const t = c.currentTime + 0.03;
    let root = 48 + (PCN[key] || 0);
    if (root > 54) root -= 12;
    const notes = [root - 12, root, root + 7, root + 12, root + 14, root + 19];
    const lev = [0.55, 0.9, 0.7, 0.55, 0.42, 0.26];
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(1, t + fade);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.5;
    const shelf = c.createBiquadFilter();
    shelf.type = 'highshelf'; shelf.frequency.value = 2500; shelf.gain.value = -12;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = c.createGain();
    lfoG.gain.value = 230;
    lfo.connect(lfoG); lfoG.connect(lp.frequency);
    lfo.start(t);
    const oscs = [lfo];
    notes.forEach((m, i) => {
      [[-8, 'sawtooth', 0.026], [8, 'sawtooth', 0.026], [0, 'triangle', 0.05]].forEach(([det, type, lv]) => {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = mtof(m);
        o.detune.value = det + (Math.random() - 0.5) * 5;
        const g = c.createGain();
        g.gain.value = lev[i] * lv;
        o.connect(g); g.connect(lp);
        o.start(t);
        oscs.push(o);
      });
    });
    lp.connect(shelf); shelf.connect(env); env.connect(this.out());
    return { env, oscs, key };
  }
  release(v, dur) {
    const t = audio.now;
    const g = v.env.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(0.0001, t + dur);
    v.oscs.forEach((o) => { try { o.stop(t + dur + 0.2); } catch (e) { /* déjà arrêté */ } });
  }
  start(key, fade = 3) {
    ctx();
    if (this.cur) { this.fadeTo(key); return; }
    this.cur = this.voice(key, fade);
    state.tools.padKey = key; save();
    emit();
  }
  // Fondu vers une autre tonalité : la nouvelle nappe monte pendant que l’ancienne s’éteint.
  fadeTo(key, dur = 5) {
    if (!this.cur) { this.start(key); return; }
    if (PCN[key] === PCN[this.cur.key]) { this.cur.key = key; emit(); return; }
    const old = this.cur;
    this.release(old, dur);
    this.cur = this.voice(key, dur);
    state.tools.padKey = key; save();
    emit();
  }
  stop(dur = 4) {
    if (!this.cur) return;
    this.release(this.cur, dur);
    this.cur = null;
    emit();
  }
}
export const pad = new Pad();

// ------------------------------------------------------------------ Boucles rythmiques
// Tempo en temps par minute : la noire pointée en 12/8 et 6/8, la noire en 4/4.
export const LOOP_ORDER = ['128', '68', 'droite', 'mid'];
export const LOOPS = {
  128: { title: 'Ballade 12/8', beats: 4, sub: 3, bpm: [40, 80], def: 56,
    kick: { 0: 1, 6: 0.8, 8: 0.35 }, rim: { 3: 0.75, 9: 0.75 }, hat: (s) => (s % 3 === 0 ? 0.55 : 0.28) },
  68: { title: '6/8', beats: 2, sub: 3, bpm: [36, 80], def: 50,
    kick: { 0: 1 }, rim: { 3: 0.7 }, hat: (s) => (s % 3 === 0 ? 0.55 : 0.3) },
  droite: { title: 'Ballade en croches droites', beats: 4, sub: 2, bpm: [56, 96], def: 72,
    kick: { 0: 1, 4: 0.85, 5: 0.35 }, rim: { 2: 0.75, 6: 0.75 }, hat: (s) => (s % 2 === 0 ? 0.42 : 0.3) },
  mid: { title: 'Louange mid-tempo', beats: 4, sub: 4, bpm: [84, 128], def: 100,
    kick: { 0: 1, 6: 0.7, 8: 0.9 }, snare: { 4: 1, 12: 1 }, hat: (s) => (s % 4 === 0 ? 0.45 : s % 2 === 0 ? 0.32 : 0.12) },
};
let noise = null;
function noiseBuf(c) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
class Loop {
  constructor() { this.timer = 0; this.g = null; this.marks = []; }
  get on() { return !!this.timer; }
  out() {
    if (!this.g) {
      this.g = audio.ctx.createGain();
      this.g.gain.value = state.tools.loopVol;
      this.g.connect(audio.out);
    }
    return this.g;
  }
  setVol(v) {
    state.tools.loopVol = v; save();
    if (this.g) this.g.gain.setTargetAtTime(v, audio.now, 0.05);
  }
  get feel() { return LOOPS[state.tools.loop] ? state.tools.loop : '128'; }
  bpmOf(f = this.feel) { return (state.tools.bpm && state.tools.bpm[f]) || LOOPS[f].def; }
  setBpm(b) { state.tools.bpm = { ...state.tools.bpm, [this.feel]: b }; save(); }
  setFeel(f) { state.tools.loop = f; save(); if (this.on) { this.step = 0; this.next = audio.now + 0.08; } emit(); }
  start() {
    ctx();
    if (this.timer) return;
    this.step = 0;
    this.next = audio.now + 0.1;
    this.marks = [];
    this.timer = setInterval(() => this.pump(), 25);
    this.pump();
    emit();
  }
  stop() {
    clearInterval(this.timer);
    this.timer = 0;
    this.marks = [];
    emit();
  }
  pump() {
    const c = audio.ctx;
    const P = LOOPS[this.feel];
    const n = P.beats * P.sub;
    while (this.next < c.currentTime + 0.12) {
      const s = this.step % n;
      this.hit(P, s, this.next);
      this.marks.push({ t: this.next, beat: Math.floor(s / P.sub), sub: s % P.sub });
      this.next += 60 / this.bpmOf() / P.sub;
      this.step = s + 1;
    }
    const old = c.currentTime - 2;
    while (this.marks.length && this.marks[0].t < old) this.marks.shift();
  }
  hit(P, s, t) {
    const c = audio.ctx;
    const o = this.out();
    const hv = P.hat(s);
    if (P.kick[s]) {
      const os = c.createOscillator();
      const g = c.createGain();
      os.frequency.setValueAtTime(140, t);
      os.frequency.exponentialRampToValueAtTime(50, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.34 * P.kick[s], t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      os.connect(g); g.connect(o);
      os.start(t); os.stop(t + 0.4);
    }
    const burst = (v, type, f, q, dec, tone) => {
      const src = c.createBufferSource();
      src.buffer = noiseBuf(c);
      const fl = c.createBiquadFilter();
      fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
      src.connect(fl); fl.connect(g); g.connect(o);
      src.start(t, Math.random() * 0.5); src.stop(t + dec + 0.02);
      if (tone) {
        const os = c.createOscillator();
        const g2 = c.createGain();
        os.type = 'triangle'; os.frequency.value = tone[0];
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.linearRampToValueAtTime(v * tone[1], t + 0.002);
        g2.gain.exponentialRampToValueAtTime(0.0008, t + tone[2]);
        os.connect(g2); g2.connect(o);
        os.start(t); os.stop(t + tone[2] + 0.02);
      }
    };
    // Petit « clic » de batte : la grosse caisse reste audible sur le haut-parleur d’une tablette.
    if (P.kick[s]) burst(0.05 * P.kick[s], 'highpass', 2800, 0.7, 0.012);
    if (P.rim && P.rim[s]) burst(0.26 * P.rim[s], 'bandpass', 1750, 2.5, 0.05, [520, 0.45, 0.035]);
    if (P.snare && P.snare[s]) burst(0.2 * P.snare[s], 'highpass', 1100, 0.7, 0.17, [190, 0.5, 0.09]);
    if (hv) burst(0.1 * hv, 'highpass', 7200, 0.8, 0.035);
  }
  // Temps joué en ce moment (pour l’affichage), en tenant compte de la latence de sortie.
  beatNow() {
    if (!this.on) return null;
    const t = audio.now - ((state.settings.lat || 0) / 1000 + ((audio.ctx && audio.ctx.outputLatency) || 0));
    let cur = null;
    for (const m of this.marks) { if (m.t <= t) cur = m; else break; }
    return cur;
  }
}
export const loop = new Loop();

export function stopTools() { pad.stop(1.5); loop.stop(); }
export function toolsLabel() {
  const a = [];
  if (pad.on) a.push(`Pad en ${pad.key}`);
  if (loop.on) a.push(`Boucle ${LOOPS[loop.feel].title}`);
  return a.join(' · ');
}
