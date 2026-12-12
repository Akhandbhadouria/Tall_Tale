// One crisp white word at a time, bold black outline, lower third (y = 0.84), driven by data/words.json.
export class Captions {
  constructor(words, W, H) {
    this.words = words; this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H;
    Object.assign(this.c.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none' });
    document.body.appendChild(this.c); this.g = this.c.getContext('2d'); this.W = W; this.H = H;
  }
  draw(t) {
    const g = this.g; g.clearRect(0, 0, this.W, this.H);
    let w = null; for (const x of this.words) { if (t >= x.s - 0.02 && t < x.e + 0.06) w = x; }
    if (!w) return;
    const txt = w.w.replace(/[^\w'’!?-]/g, '').toUpperCase(); if (!txt) return;
    const age = t - w.s, pop = 1 + 0.12 * Math.exp(-age * 18);
    let fs = Math.round(this.W * 0.115 * pop); g.font = `900 ${fs}px Inter, "Arial Black", Helvetica, sans-serif`;
    while (g.measureText(txt).width > this.W * 0.86 && fs > 20) { fs -= 2; g.font = `900 ${fs}px Inter, "Arial Black", Helvetica, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const x = this.W / 2, y = this.H * 0.84;
    g.lineWidth = fs * 0.2; g.strokeStyle = '#000'; g.strokeText(txt, x, y);
    g.fillStyle = '#fff'; g.fillText(txt, x, y);
  }
}
