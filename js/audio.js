/* Sternmoos – Klang: alles wird live erzeugt, es gibt keine Audiodateien */
'use strict';

SM.Audio = class {
  constructor() { this.ctx = null; this.music = true; this.sfx = true; this.step = 0; this.next = 0; this.r = rng(Date.now() & 65535); }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const x = this.ctx = new A();
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -16; comp.connect(x.destination);
    this.mus = x.createGain(); this.fx = x.createGain(); this.mus.gain.value = this.music ? .5 : 0; this.fx.gain.value = this.sfx ? .8 : 0;
    // Hall aus abklingendem Rauschen
    const len = x.sampleRate * 3.6, ir = x.createBuffer(2, len, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.75 - t * .6); d[i] = lp * Math.pow(1 - t, 2.6); } }
    const rev = this.rev = x.createConvolver(); rev.buffer = ir; const wet = x.createGain(); wet.gain.value = .5; rev.connect(wet); wet.connect(comp);
    for (const g of [this.mus, this.fx]) { g.connect(comp); g.connect(rev); }
    this.next = x.currentTime + .4; setInterval(() => this.schedule(), 200);
  }
  setMusic(on) { this.music = on; if (this.ctx) this.mus.gain.setTargetAtTime(on ? .5 : 0, this.ctx.currentTime, .4); }
  setSfx(on) { this.sfx = on; if (this.ctx) this.fx.gain.setTargetAtTime(on ? .8 : 0, this.ctx.currentTime, .05); }
  hz(n) { return 440 * 2 ** ((n - 69) / 12); }
  /** weicher Zupfton (zwei Sinus, leicht verstimmt, plus Anschlag) */
  pluck(n, t, v, out, d = 1.6) {
    const x = this.ctx, f = this.hz(n); for (const [m, a, k] of [[1, 1, 1], [2.003, .28, .5], [5.4, .09, .12]]) { const o = x.createOscillator(), g = x.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d * k); o.connect(g); g.connect(out); o.start(t); o.stop(t + d * k + .05); }
  }
  pad(notes, t, d) {
    const x = this.ctx; for (const n of notes) for (const dt of [-5, 6]) { const o = x.createOscillator(), g = x.createGain(), f = x.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = this.hz(n); o.detune.value = dt; f.type = 'lowpass'; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1000, t + d * .5); f.frequency.linearRampToValueAtTime(320, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.032, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.15); o.connect(f); f.connect(g); g.connect(this.mus); o.start(t); o.stop(t + d * 1.2); }
  }
  chord() { return [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 59, 66], [45, 52, 59, 64], [50, 57, 64, 66], [52, 55, 59, 66], [43, 54, 59, 62], [45, 50, 57, 64]][Math.floor(this.step / 16) % 8]; }
  schedule() {
    const x = this.ctx; if (!x || x.state !== 'running') return; if (this.next < x.currentTime - 1) this.next = x.currentTime + .1; const beat = .46;
    while (this.next < x.currentTime + .6) {
      const s = this.step % 16, ch = this.chord(), t = this.next + this.r() * .02; if (s === 0) { this.pad(ch, t, beat * 16); this.pluck(ch[0] - 12, t, .1, this.mus, 4); }
      const P = [62, 64, 66, 69, 71, 74, 76, 78, 81], breath = Math.floor(this.step / 64) % 3 !== 2; // jede dritte Strophe bleibt fast still
      if (breath && this.r() < [.75, .1, .32, .2][s % 4]) { this.mel = clamp((this.mel ?? 4) + Math.floor(this.r() * 5) - 2, 0, P.length - 1); this.pluck(P[this.mel], t, .05 + this.r() * .035, this.mus, 2.4); }
      if (s % 8 === 4 && this.r() < .55) this.pluck(ch[1 + Math.floor(this.r() * 3)] + 12, t, .035, this.mus, 2); this.next += beat; this.step++;
    }
  }
  place(level, col) { if (!this.ctx) return; const x = this.ctx, t = x.currentTime; const o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(190 + level * 22, t); o.frequency.exponentialRampToValueAtTime(78, t + .13); g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .17); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + .2); const n = [62, 66, 69, 71, 74, 78, 81, 83]; this.pluck(n[(level + col) % 8] + (level > 3 ? 12 : 0), t + .035, .13, this.fx, 1.1); }
  remove() { if (!this.ctx) return; const x = this.ctx, t = x.currentTime, o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(430, t + .11); g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .14); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + .16); this.pluck(57, t + .05, .05, this.fx, .5); }
  stone(i) { if (!this.ctx) return; this.pluck([74, 76, 78, 81, 83][i % 5], this.ctx.currentTime, .07, this.fx, .45); this.pluck(50, this.ctx.currentTime, .1, this.fx, .15); }
  discover() { if (!this.ctx) return; [66, 69, 74, 78, 81].forEach((n, i) => this.pluck(n, this.ctx.currentTime + .25 + i * .1, .11, this.fx, 2.2)); }
  squeak() { if (!this.ctx) return; const x = this.ctx; [0, .13].forEach((d, i) => { const t = x.currentTime + d, o = x.createOscillator(), g = x.createGain(); o.type = 'triangle'; const f = 620 + Math.random() * 160 + i * 190; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.45, t + .08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.linearRampToValueAtTime(0, t + .11); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + .13); }); }
  /** Triebwerk: gefiltertes Rauschen, das an- und wieder abschwillt */
  rausch(d = 7) { if (!this.ctx) return; const x = this.ctx, t = x.currentTime, n = x.createBufferSource(), b = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const f = x.createBiquadFilter(), g = x.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(120, t); f.frequency.linearRampToValueAtTime(620, t + d * .35); f.frequency.linearRampToValueAtTime(160, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + d * .2); g.gain.linearRampToValueAtTime(0, t + d); n.connect(f); f.connect(g); g.connect(this.fx); n.start(t); n.stop(t + d + .1); }
  /** Sternenflug: ein weiter Akkord mit einzelnen hellen Tönen */
  sterne() { if (!this.ctx) return; const t = this.ctx.currentTime + .1; this.pad([50, 57, 64, 69], t, 13); [74, 78, 81, 76, 83, 86, 81, 90, 85, 78].forEach((n, i) => this.pluck(n, t + 1 + i * 1.05 + this.r() * .3, .045, this.fx, 3.4)); }
  ankommen() { if (!this.ctx) return; const t = this.ctx.currentTime; [62, 69, 74, 78].forEach((n, i) => this.pluck(n, t + i * .16, .08, this.fx, 2.4)); }
  tick() { if (this.ctx) this.pluck(81, this.ctx.currentTime, .035, this.fx, .15); }
};
