// Clavier 88 touches (A0 à C8) en SVG, avec zoom sur la zone jouée.
const NS = 'http://www.w3.org/2000/svg';
const W = 24;
const H = 124;
const BW = 14;
const BH = 78;
const WHITE = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1];
export const isWhite = (m) => WHITE[((m % 12) + 12) % 12] === 1;
const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

export class Keyboard {
  constructor(host) {
    this.host = host;
    this.full = false;
    this.range = [48, 84];
    this.keys = new Map();
    this.build();
  }
  build() {
    const pos = {};
    let wi = 0;
    for (let m = 21; m <= 108; m++) {
      if (isWhite(m)) { pos[m] = { x: wi * W, w: true }; wi++; } else pos[m] = { x: wi * W - BW / 2, w: false };
    }
    this.pos = pos;
    this.width = wi * W;
    const svg = el('svg', { class: 'kbd', viewBox: `0 0 ${this.width} ${H + 18}`, preserveAspectRatio: 'xMidYMin meet', role: 'img', 'aria-label': 'Clavier' });
    const gw = el('g', {});
    const gb = el('g', {});
    for (let m = 21; m <= 108; m++) {
      const p = pos[m];
      const r = p.w ? el('rect', { x: p.x + 0.5, y: 0.5, width: W - 1, height: H, rx: 3 }) : el('rect', { x: p.x, y: 0.5, width: BW, height: BH, rx: 2.5 });
      r.setAttribute('class', p.w ? 'k w' : 'k b');
      const tx = el('text', { x: p.x + (p.w ? W / 2 : BW / 2), y: p.w ? H - 12 : BH - 10, class: 'num' + (p.w ? '' : ' nb'), 'text-anchor': 'middle' });
      (p.w ? gw : gb).append(r);
      this.keys.set(m, { r, tx, base: p.w ? 'k w' : 'k b' });
    }
    gb.append(...[...this.keys.values()].filter((k) => k.base === 'k b').map((k) => k.tx));
    gw.append(...[...this.keys.values()].filter((k) => k.base === 'k w').map((k) => k.tx));
    const mc = el('text', { x: pos[60].x + W / 2, y: H + 14, class: 'mc', 'text-anchor': 'middle' });
    mc.textContent = 'C4';
    const mark = el('path', { d: `M${pos[60].x + W / 2 - 4} ${H + 4}l4 -3 4 3z`, class: 'mcm' });
    svg.append(gw, gb, mark, mc);
    this.svg = svg;
    this.host.replaceChildren(svg);
  }
  setRange(lo, hi) {
    this.range = [lo, hi];
    this.applyView();
  }
  setFull(f) { this.full = f; this.applyView(); }
  applyView() {
    if (this.full) { this.svg.setAttribute('viewBox', `0 0 ${this.width} ${H + 18}`); return; }
    let [lo, hi] = this.range;
    lo = Math.max(21, lo - 3);
    hi = Math.min(108, hi + 3);
    while (!isWhite(lo) && lo > 21) lo--;
    while (!isWhite(hi) && hi < 108) hi++;
    let x0 = this.pos[lo].x;
    let x1 = this.pos[hi].x + W;
    const minW = 17 * W;
    if (x1 - x0 < minW) { const c = (x0 + x1) / 2; x0 = c - minW / 2; x1 = c + minW / 2; }
    x0 = Math.max(0, x0); x1 = Math.min(this.width, x1);
    if (x1 - x0 < minW) { if (x0 === 0) x1 = minW; else x0 = this.width - minW; }
    this.svg.setAttribute('viewBox', `${x0} 0 ${x1 - x0} ${H + 18}`);
  }
  update(state) {
    this.keys.forEach((k, m) => {
      const s = state.get(m);
      const cls = s ? `${k.base} ${s.c} ${s.h}` : k.base;
      if (k.r.getAttribute('class') !== cls) k.r.setAttribute('class', cls);
      const num = s && s.num != null ? String(s.num) : '';
      if (k.tx.textContent !== num) k.tx.textContent = num;
      k.tx.setAttribute('class', (k.base === 'k b' ? 'num nb' : 'num') + (s ? ' ' + s.c + ' ' + s.h : ''));
    });
  }
}
