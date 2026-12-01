// Piano échantillonné (Salamander Grand Piano, Alexander Holm, CC BY 3.0) + métronome.
const SAMPLES = [];
for (let o = 0; o <= 8; o++) {
  for (const [n, pc] of [['C', 0], ['Ds', 3], ['Fs', 6], ['A', 9]]) {
    const m = 12 * (o + 1) + pc;
    if (m >= 21 && m <= 108) SAMPLES.push({ m, f: n + o + '.mp3' });
  }
}

class PianoAudio {
  constructor() {
    this.ctx = null;
    this.buf = new Map();
    this.loading = null;
    this.live = new Set();
    this.vol = 0.85;
    this.mvol = 0.55;
  }
  setVolume(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  setMetroVolume(v) { this.mvol = v; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.build();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.loading) {
      // Le registre utile (A1 à C6) d’abord : on peut jouer tout de suite ; le reste se charge ensuite.
      const load = (s) => fetch('audio/salamander/' + s.f)
        .then((r) => { if (!r.ok) throw new Error('son manquant ' + s.f); return r.arrayBuffer(); })
        .then((a) => new Promise((res, rej) => this.ctx.decodeAudioData(a, res, rej)))
        .then((b) => { this.buf.set(s.m, b); });
      const core = SAMPLES.filter((s) => s.m >= 33 && s.m <= 84);
      const rest = SAMPLES.filter((s) => !core.includes(s));
      this.loading = Promise.all(core.map(load)).then(() => { Promise.all(rest.map(load)).catch(() => {}); });
      this.loading.catch(() => { this.loading = null; });
    }
    return this.loading;
  }
  build() {
    const c = this.ctx;
    this.out = c.createGain();
    this.out.gain.value = this.vol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.bus = c.createGain();
    this.bus.gain.value = 0.62;
    const verb = c.createConvolver();
    const len = Math.floor(c.sampleRate * 2.4);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 200 ? i / 200 : 1);
    }
    verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.17;
    this.bus.connect(comp); this.bus.connect(verb); verb.connect(wet); wet.connect(comp);
    comp.connect(this.out); this.out.connect(c.destination);
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  note(m, t0, t1, v) {
    if (!this.buf.size) return;
    let best = null;
    for (const s of SAMPLES) if (this.buf.has(s.m) && (best == null || Math.abs(s.m - m) < Math.abs(best - m))) best = s.m;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.buf.get(best);
    src.playbackRate.value = Math.pow(2, (m - best) / 12);
    const vel = Math.max(0.05, Math.min(1, v));
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = 0.4;
    f.frequency.value = 900 + 11000 * Math.pow(vel, 1.5) * (m > 84 ? 1.2 : 1);
    const g = c.createGain();
    const peak = (0.08 + 0.92 * Math.pow(vel, 1.45)) * 0.55;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.004);
    const rel = Math.max(t0 + 0.05, t1);
    g.gain.setValueAtTime(peak, rel);
    g.gain.setTargetAtTime(0, rel, m < 48 ? 0.12 : 0.07);
    src.connect(f); f.connect(g); g.connect(this.bus);
    src.start(t0);
    src.stop(rel + 0.8);
    const h = { src, g };
    this.live.add(h);
    src.onended = () => this.live.delete(h);
  }
  click(t, accent) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(this.mvol * (accent ? 0.5 : 0.32), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + 0.08);
    const h = { src: o, g };
    this.live.add(h);
    o.onended = () => this.live.delete(h);
  }
  stopAll() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.live.forEach((h) => {
      try { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, 0.03); h.src.stop(t + 0.2); } catch (e) { /* déjà arrêté */ }
    });
    this.live.clear();
  }
}
export const audio = new PianoAudio();
export const SAMPLE_FILES = SAMPLES.map((s) => 'audio/salamander/' + s.f);
