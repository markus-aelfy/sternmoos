/* Sternmoos – Klang: alles wird live erzeugt, es gibt keine Audiodateien
   Wege: Musik, Klänge und Umgebung haben je einen Regler, dahinter Hall, sanfter Kompressor, Begrenzer.
   takt() läuft fünfmal je Sekunde, plant Musik voraus und stellt die Dauerklänge weich nach. */
'use strict';

/** Je Mond: Akkordfolgen für Tag und Nacht, Tonvorrat der Melodie, Schrittlänge und Klangfarbe [Vielfaches, Stärke, Nachklang] */
SM.STIMMUNG = [
  { beat: .46, leiter: [62, 64, 66, 69, 71, 74, 76, 78, 81], farbe: [[1, 1, 1], [2.003, .28, .5], [5.4, .09, .12]], hell: 1000,
    tag: [[[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 59, 66], [45, 52, 59, 64]], [[50, 57, 64, 66], [52, 55, 59, 66], [43, 54, 59, 62], [45, 50, 57, 64]]], nacht: [[[47, 54, 57, 62], [43, 50, 59, 66], [50, 57, 61, 66], [45, 52, 59, 64]], [[43, 50, 57, 66], [50, 57, 62, 66]]] },
  { beat: .52, leiter: [59, 62, 64, 67, 69, 71, 74, 76, 79], farbe: [[1, 1, .8], [3.01, .16, .2], [6.2, .06, .08]], hell: 800,
    tag: [[[52, 59, 62, 67], [48, 55, 59, 64], [43, 50, 59, 62], [50, 57, 62, 66]], [[45, 52, 60, 67], [52, 59, 62, 67], [48, 55, 62, 64], [43, 50, 59, 66]]], nacht: [[[52, 59, 62, 66], [48, 55, 59, 64]], [[45, 52, 59, 60], [52, 59, 62, 67], [48, 55, 59, 67], [50, 57, 64, 66]]] },
  { beat: .5, leiter: [64, 67, 69, 71, 74, 76, 79, 81, 83], farbe: [[1, 1, 1.2], [2.76, .14, .7], [4.07, .06, .35]], hell: 1300,
    tag: [[[53, 60, 64, 69], [43, 50, 59, 64], [45, 52, 60, 67], [48, 55, 64, 71]], [[48, 55, 62, 64], [53, 60, 67, 69], [52, 59, 62, 67], [53, 60, 64, 71]]], nacht: [[[45, 52, 59, 60], [53, 60, 64, 69]], [[53, 60, 64, 71], [48, 55, 62, 64], [45, 52, 60, 64], [43, 50, 59, 64]]] },
  { beat: .58, leiter: [56, 59, 61, 64, 66, 68, 71, 73, 76], farbe: [[1, 1, 1.3], [1.5, .1, .8], [2.01, .2, .5]], hell: 700,
    tag: [[[49, 56, 59, 64], [45, 52, 56, 61], [42, 49, 57, 64], [47, 54, 57, 64]], [[45, 52, 59, 61], [52, 56, 59, 66], [49, 56, 61, 63], [42, 49, 56, 57]]], nacht: [[[49, 56, 59, 64], [45, 52, 56, 61]], [[42, 49, 56, 57], [49, 56, 59, 64], [45, 52, 59, 61], [52, 56, 59, 66]]] },
];

SM.Audio = class {
  constructor() {
    this.ctx = null; this.music = true; this.sfx = true; this.r = rng(Date.now() & 65535); this.next = 0; this.step = 0; this.thema = 0; this.teil = null; this.letzte = {};
    this.um = { nacht: 0, wasser: 0, drinnen: false, all: 0, wind: 0 }; this.umAn = false; this.schub = 0; this.fuss = 0; this.geweckt = 0;
  }

  /* ---------- Aufbau, Wecken, Lautstärken ---------- */
  start() {
    if (this.ctx) { this.wecke(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const x = this.ctx = new A(), gain = (v, ...zu) => { const g = x.createGain(); g.gain.value = v; for (const z of zu) g.connect(z); return g; };
    /* Ausgang: Trittschall weg, sanft verdichten, Spitzen begrenzen, zuletzt eine weiche Kennlinie als Sicherung */
    const kurve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const v = i / 1024 - 1, a = Math.abs(v); kurve[i] = Math.sign(v) * (a < .7 ? a : .7 + .25 * Math.tanh((a - .7) / .25)); }
    const sicher = x.createWaveShaper(); sicher.curve = kurve; sicher.connect(x.destination); const pegel = gain(.62, sicher);
    const grenze = x.createDynamicsCompressor(); grenze.threshold.value = -8; grenze.knee.value = 4; grenze.ratio.value = 16; grenze.attack.value = .002; grenze.release.value = .15; grenze.connect(pegel);
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = .012; comp.release.value = .35; comp.connect(grenze);
    /* Gemeinsame Filter laufen fest in Stereo: sonst knackt es, sobald ein seitlicher Laut dazukommt */
    const stereo = this.stereo = k => { k.channelCount = 2; k.channelCountMode = 'explicit'; return k; }, tief = stereo(x.createBiquadFilter()); tief.type = 'highpass'; tief.frequency.value = 32; tief.connect(comp); this.haupt = gain(1, tief);
    /* Hall aus abklingendem Rauschen */
    const len = Math.floor(x.sampleRate * 3.2), ir = x.createBuffer(2, len, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.75 - t * .6); d[i] = lp * Math.pow(1 - t, 2.6) * Math.min(1, i / 200); } }
    const hall = stereo(x.createConvolver()); hall.buffer = ir; hall.connect(gain(.5, this.haupt));
    this.mus = gain(this.music ? .5 : 0, this.haupt, hall); this.fx = gain(this.sfx ? .8 : 0, this.haupt, hall);
    /* Nahe Geräusche (Schritte, Türen, Zimmer) klingen fast trocken, die Umgebung ganz ohne Hall */
    this.nah = gain(this.sfx ? .8 : 0, this.haupt, gain(.16, hall)); this.amb = gain(this.sfx ? .8 : 0, this.haupt);
    /* Ein gemeinsames Rauschen für alles; Ende und Anfang gehen ineinander über, damit die Schleife nicht knackt */
    const L = x.sampleRate * 5, U = Math.floor(x.sampleRate * .25), b = this.rauschen = x.createBuffer(1, L, x.sampleRate), d = b.getChannelData(0), roh = new Float32Array(L + U); let p0 = 0, p1 = 0; for (let i = 0; i < L + U; i++) { const w = Math.random() * 2 - 1; p0 = .985 * p0 + w * .12; p1 = .85 * p1 + w * .25; roh[i] = (p0 + p1 + w * .3) * .5; }
    for (let i = 0; i < L; i++) { const k = Math.min(1, i / U); d[i] = i < U ? roh[i] * Math.sqrt(k) + roh[L + i] * Math.sqrt(1 - k) : roh[i]; } let m = 0; for (const v of d) m += v / L; for (let i = 0; i < L; i++) d[i] -= m;
    this.next = x.currentTime + .4; this.geweckt = performance.now(); setInterval(() => this.takt(), 200);
    /* Beim Tabwechsel ausblenden und anhalten; danach (auf iOS erst bei der nächsten Berührung) weich zurück */
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ruhen(); else this.wecke(); });
    for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, () => { if (x.state !== 'running') this.wecke(); }, { capture: true, passive: true });
    this.wecke();
  }
  wecke() { const x = this.ctx; if (!x || document.hidden || !(this.music || this.sfx)) return; if (x.state !== 'running') { this.geweckt = performance.now(); Promise.resolve(x.resume()).catch(() => { }); } this.regle(this.haupt.gain, 1, .25); }
  ruhen() { const x = this.ctx; if (!x) return; this.regle(this.haupt.gain, 0, .05); clearTimeout(this.schlafT); this.schlafT = setTimeout(() => { if (x.state === 'running' && (document.hidden || !(this.music || this.sfx))) Promise.resolve(x.suspend()).catch(() => { }); }, 450); }
  /** Weich auf einen neuen Wert, ohne Sprung vom gerade klingenden */
  regle(p, v, t = .6) { const n = this.ctx.currentTime; p.cancelScheduledValues(n); p.setTargetAtTime(v, n, t); }
  setMusic(on) { this.music = on; if (!this.ctx) return; this.regle(this.mus.gain, on ? .5 : 0, .4); this.stillOderWach(); }
  setSfx(on) { this.sfx = on; if (!this.ctx) return; for (const g of [this.fx, this.nah, this.amb]) this.regle(g.gain, on ? .8 : 0, .08); this.stillOderWach(); }
  stillOderWach() { if (this.music || this.sfx) this.wecke(); else this.ruhen(); }
  /** Zeitpunkt für einen Klang oder 0, wenn gerade nichts klingen darf. name und pause verhindern Stapel gleicher Klänge */
  jetzt(name, pause = 0) { const x = this.ctx; if (!x || !this.sfx || x.state !== 'running' && performance.now() - this.geweckt > 400) return 0; const t = x.currentTime + .01; if (name) { if (t - (this.letzte[name] ?? -9) < pause) return 0; this.letzte[name] = t; } return t; }

  /* ---------- Bausteine ---------- */
  hz(n) { return 440 * 2 ** ((n - 69) / 12); }
  um1(v, k = .1) { return v * (1 + (this.r() * 2 - 1) * k); }
  raus(quelle, g, ziel, pan, mitte) { const x = this.ctx; let e = g; if (pan && x.createStereoPanner) { e = x.createStereoPanner(); e.pan.value = clamp(pan, -1, 1); g.connect(e); } e.connect(ziel); quelle.onended = () => { quelle.disconnect(); mitte?.disconnect(); g.disconnect(); if (e !== g) e.disconnect(); }; }
  /** Der Startwert 0 gilt sofort: sonst rutscht beim Runden ein ungedämpftes Sample durch und knackt */
  huelle(p, t, a, v, d) { p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(v * .001, t + d); p.linearRampToValueAtTime(0, t + d + .015); }
  /** Ton mit Anschwellen a, Länge d und Gleiten von f nach f2 */
  ton(t, { f, f2, d = .2, v = .1, a = .006, typ = 'sine', ziel = this.nah, pan = 0 }) { const x = this.ctx, o = x.createOscillator(), g = x.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); this.huelle(g.gain, t, Math.min(a, d * .6), v, d); o.connect(g); this.raus(o, g, ziel, pan); o.start(t); o.stop(t + d + .03); }
  /** Gefiltertes Rauschen, gleiche Angaben */
  hauch(t, { f, f2, q = .7, d = .1, v = .1, a = .004, art = 'bandpass', ziel = this.nah, pan = 0 }) { const x = this.ctx, n = x.createBufferSource(), k = x.createBiquadFilter(), g = x.createGain(); n.buffer = this.rauschen; n.loop = true; k.type = art; k.Q.value = q; k.frequency.setValueAtTime(f, t); if (f2) k.frequency.exponentialRampToValueAtTime(f2, t + d); this.huelle(g.gain, t, Math.min(a, d * .6), v, d); n.connect(k); k.connect(g); this.raus(n, g, ziel, pan, k); n.start(t, this.r() * 4.5); n.stop(t + d + .03); }
  /** weicher Zupfton; die Farbe bestimmt der Mond */
  pluck(n, t, v, out, d = 1.6, farbe = SM.STIMMUNG[0].farbe, pan = 0) { const f = this.hz(n); for (const [m, a, k] of farbe) this.ton(t, { f: f * m, d: d * k, v: v * a, ziel: out, pan }); }
  /** Fläche: je Ton zwei leicht verstimmte Stimmen, ein gemeinsames Filter */
  pad(notes, t, d, v = .032, hell = 1000, ziel = this.mus) {
    const x = this.ctx, f = x.createBiquadFilter(), g = x.createGain(), n = notes.length * 2; let offen = n; f.type = 'lowpass'; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(hell, t + d * .5); f.frequency.linearRampToValueAtTime(320, t + d);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.15); f.connect(g); g.connect(ziel);
    for (const q of notes) for (const dt of [-5, 6]) { const o = x.createOscillator(); o.type = 'triangle'; o.frequency.value = this.hz(q); o.detune.value = dt + this.r(); o.connect(f); o.onended = () => { o.disconnect(); if (!--offen) { f.disconnect(); g.disconnect(); } }; o.start(t); o.stop(t + d * 1.2); }
  }

  /* ---------- Musik ---------- */
  /** Mond 0–3. Der Wechsel kommt am nächsten Taktanfang, nach einem Atemzug Stille */
  stimmung(thema) { const i = clamp(Math.floor(+thema || 0), 0, 3); if (i === this.thema) return; this.thema = i; this.wechsel = true; }
  /** Ein neuer Abschnitt: Lied, Perlen (Akkordtöne), Fläche oder Stille, mit eigenem kleinen Motiv */
  abschnitt() {
    const S = SM.STIMMUNG[this.thema], nacht = this.um.nacht > .55, war = this.teil?.art, wahl = nacht ? [['lied', .3], ['perlen', .2], ['flaeche', .3], ['stille', .2]] : [['lied', .46], ['perlen', .22], ['flaeche', .18], ['stille', .14]], frei = wahl.filter(w => w[0] !== war || w[0] === 'lied' && this.r() < .4);
    let z = this.r() * frei.reduce((s, w) => s + w[1], 0), art = frei[0][0]; for (const [n, g] of frei) { z -= g; if (z <= 0) { art = n; break; } } if (this.wechsel) { art = 'stille'; this.wechsel = false; } else if (!war) art = 'lied';
    const folgen = nacht ? S.nacht : S.tag, folge = folgen[Math.floor(this.r() * folgen.length)], motiv = []; let h = 0; for (let s = 0; s < 16; s++) if (this.r() < [.8, .1, .34, .16][s % 4] * (nacht ? .65 : 1)) { motiv.push([s, h, .7 + this.r() * .5]); h += Math.floor(this.r() * 5) - 2; h = clamp(h, -4, 4); }
    const ruhe = art === 'stille'; this.teil = { art, S, nacht, folge, motiv, basis: 3 + Math.floor(this.r() * 3), takte: ruhe ? 1 + Math.floor(this.r() * 2) : folge.length * (folge.length < 4 || this.r() < .5 ? 2 : 1), takt: 0 }; this.step = 0;
  }
  schritte(t) {
    const s = this.step % 16; if (s === 0) { if (!this.teil || this.wechsel || this.step && ++this.teil.takt >= this.teil.takte) this.abschnitt(); }
    const T = this.teil, S = T.S, ch = T.folge[T.takt % T.folge.length], beat = S.beat * (T.nacht ? 1.12 : 1), r = () => this.r(), leise = T.nacht ? .75 : 1, spiel = (n, v, d, wo = 0) => this.pluck(n, t + r() * .022, v * leise, this.mus, d, S.farbe, wo + (r() - .5) * .3); this.step++;
    if (T.art !== 'stille') {
      if (s === 0) { this.pad(ch, t, beat * 16, T.art === 'flaeche' ? .036 : .029, S.hell * (T.nacht ? .7 : 1)); if (T.art !== 'perlen' || T.takt % 2 === 0) spiel(ch[0] - (ch[0] > 45 ? 12 : 0), .085, 4); }
      if (T.art === 'lied') { const letzte = T.takt === T.takte - 1; for (const [q, h, v] of T.motiv) if (q === s && !(letzte && s > 8) && r() < .86) { const i = clamp(T.basis + h + (r() < .15 ? 1 : 0) + (T.takt % 4 === 2 ? 1 : 0), 0, S.leiter.length - 1); spiel(S.leiter[i], .062 * v, 2.4, .12); } if (s % 8 === 4 && r() < .5) spiel(ch[1 + Math.floor(r() * 3)] + 12, .032, 2, -.25); }
      else if (T.art === 'perlen') { if (s % 2 === 0 && r() < .8) spiel(ch[[0, 1, 2, 3, 2, 1, 3, 2][s / 2]] + 12, .034 + .012 * (s % 8 === 0), 2.2, s % 4 ? .28 : -.28); if (s === 6 && r() < .5) spiel(S.leiter[T.basis + Math.floor(r() * 3)] + 12, .026, 3); }
      else if ((s === 5 || s === 11) && r() < .45) spiel(S.leiter[Math.floor(r() * S.leiter.length)] + 12, .026, 3.6);
    } return beat;
  }
  takt() {
    const x = this.ctx; if (!x || x.state !== 'running') return; const n = x.currentTime;
    /* Nach einer Lücke neu ansetzen statt Versäumtes auf einmal nachzuholen */
    if (this.next < n + .02) this.next = n + .12; if (this.music) while (this.next < n + 1.2) this.next += this.schritte(this.next); else this.next = n + .3; this.bett(n); this.triebwerk();
  }

  /* ---------- Umgebung: ein leises Bett, das sich langsam nachstellt ---------- */
  /** Darf in jedem Bild aufgerufen werden: merkt nur die Ziele, takt() stellt sie ein. Fehlende Werte bleiben, wie sie sind. */
  umgebung(u = {}) { for (const k of ['nacht', 'wasser', 'all', 'wind']) if (Number.isFinite(u[k])) this.um[k] = clamp(u[k]); if (u.drinnen !== undefined) this.um.drinnen = !!u.drinnen; this.umAn = true; }
  /** Endlos laufende Schicht aus Rauschen; gibt Lautstärke und Filter zurück */
  schicht(art, f, q, ziel, tempo = 1) { const x = this.ctx, n = x.createBufferSource(), k = x.createBiquadFilter(), g = x.createGain(); n.buffer = this.rauschen; n.loop = true; n.playbackRate.value = tempo; k.type = art; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k); k.connect(g); g.connect(ziel); n.start(0, this.r() * 4); return { g: g.gain, f: k.frequency, war: 0 }; }
  stelle(s, v) { if (Math.abs(v - s.war) < .0004 && !(v === 0 && s.war)) return; s.war = v; this.regle(s.g, v, .65); }
  bett(n) {
    if (!this.umAn || !this.sfx) return; const x = this.ctx, u = this.um;
    if (!this.B) { const wand = this.stereo(x.createBiquadFilter()), draussen = x.createGain(); wand.type = 'lowpass'; wand.frequency.value = 16000; wand.connect(draussen); draussen.connect(this.amb); this.B = { wand, draussen: { g: draussen.gain, war: 1 }, wind: this.schicht('lowpass', 420, .5, wand, .8), bach: this.schicht('bandpass', 900, .6, wand), glitzer: this.schicht('bandpass', 2600, 1.2, wand, 1.3), raum: this.schicht('lowpass', 190, .4, this.amb, .6), glut: this.schicht('bandpass', 420, .5, this.amb, .7), all: this.schicht('lowpass', 130, .5, this.amb, .5), schleier: this.schicht('bandpass', 1500, .8, this.amb, .4), vogel: n + 1.5, grille: n + 1, blase: n + .5, knister: n + .5 }; }
    const B = this.B, frei = 1 - u.all, draus = u.drinnen ? 0 : frei, boe = .7 + .3 * Math.sin(n * .37) * Math.sin(n * .13 + 1);
    if (this.innen !== u.drinnen) { this.innen = u.drinnen; this.regle(B.wand.frequency, u.drinnen ? 420 : 16000, .5); } this.stelle(B.draussen, u.drinnen ? .4 : 1);
    this.stelle(B.wind, (.008 + .05 * u.wind) * boe * frei); this.stelle(B.bach, .035 * u.wasser * frei); this.stelle(B.glitzer, .012 * u.wasser * frei); this.stelle(B.raum, u.drinnen ? .03 : 0); this.stelle(B.glut, u.drinnen ? .012 : 0); this.stelle(B.all, .05 * u.all); this.stelle(B.schleier, .004 * u.all * boe);
    /* Einzelne Laute mit viel Luft dazwischen */
    const r = () => this.r(), z = this.B, w = z.wand, tag = 1 - u.nacht;
    if (n > z.vogel) { z.vogel = n + 3.5 + r() * 8; if (r() < draus * tag * 1.2 - .15) this.vogel(n + .05, w); }
    if (n > z.grille) { z.grille = n + .7 + r() * 1.5; if (r() < draus * u.nacht - .1) { const f = 3300 + Math.floor(r() * 3) * 260, p = (r() - .5) * 1.4, v = .0045 + r() * .003, k = 2 + Math.floor(r() * 3); for (let i = 0; i < k; i++) this.ton(n + .05 + i * .062, { f, d: .05, v, a: .014, ziel: w, pan: p }); } }
    if (n > z.blase) { z.blase = n + .15 + r() * .7; if (r() < u.wasser * frei * .8) { const f = 420 + r() * 700; this.ton(n + .03, { f, f2: f * (1.25 + r() * .4), d: .05 + r() * .05, v: .006 + r() * .008, a: .012, ziel: w, pan: (r() - .5) * .8 }); } }
    if (n > z.knister) { z.knister = n + .12 + r() * (r() < .3 ? 2.2 : .6); if (u.drinnen) this.hauch(n + .03 + r() * .1, { f: 900 + r() * 2200, q: 2, d: .012 + r() * .03, v: .012 + r() * .03, a: .002, ziel: this.amb, pan: .3 }); }
  }
  /** Vögelchen: zwei bis fünf kurze, runde Pfiffe */
  vogel(t, ziel) { const r = () => this.r(), k = 2 + Math.floor(r() * 4), f = 1700 + r() * 900, p = (r() - .5) * 1.5, auf = r() < .5 ? 1.18 : .86, v = .006 + r() * .006; for (let i = 0; i < k; i++) { this.ton(t, { f: this.um1(f, .05), f2: f * auf, d: .08 + r() * .05, v: v * (1 - i * .1), a: .025, ziel, pan: p }); t += .12 + r() * .07; } }

  /** Triebwerk als Dauerklang, Stärke 0..1. Einmal setzen genügt, 0 lässt es ausklingen */
  faehre(k) { this.schub = Number.isFinite(+k) ? clamp(+k) : 0; }
  triebwerk() {
    const x = this.ctx, k = this.sfx ? this.schub : 0; if (!this.F) { if (!k) return; const g = x.createGain(), f = x.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 160; f.connect(g); g.connect(this.amb); const o = [55, 55.6, 82.5].map((h, i) => { const q = x.createOscillator(), v = x.createGain(); q.type = i < 2 ? 'triangle' : 'sine'; q.frequency.value = h; v.gain.value = [.5, .5, .3][i]; q.connect(v); v.connect(f); q.start(); return { p: q.frequency, h }; }); this.F = { g, f, o, luft: this.schicht('lowpass', 300, .4, this.amb, .8), war: 0 }; }
    const F = this.F; if (Math.abs(k - F.war) < .004 && !(k === 0 && F.war)) return; F.war = k; this.regle(F.g.gain, k * .05, .45); this.regle(F.f.frequency, 160 + 260 * k, .5); this.stelle(F.luft, k * .065); this.regle(F.luft.f, 220 + 520 * k * k, .6); for (const o of F.o) this.regle(o.p, o.h * (.85 + .3 * k), .7);
  }

  /* ---------- Bauen und Bedienen ---------- */
  place(level, col) { const t = this.jetzt('setzen', .03); if (!t) return; this.ton(t, { f: 190 + Math.min(level, 12) * 22, f2: 78, d: .17, v: .32, a: .004, ziel: this.fx }); const n = [62, 66, 69, 71, 74, 78, 81, 83]; this.pluck(n[(level + col) % 8] + (level > 3 ? 12 : 0), t + .035, .12, this.fx, 1.1); }
  remove() { const t = this.jetzt('weg', .03); if (!t) return; this.ton(t, { f: 130, f2: 430, d: .14, v: .18, a: .005, ziel: this.fx }); this.pluck(57, t + .05, .05, this.fx, .5); }
  stone(i) { const t = this.jetzt('strich', .045); if (!t) return; this.pluck([74, 76, 78, 81, 83][i % 5], t, .06, this.fx, .45); this.pluck(50, t, .09, this.fx, .15); }
  discover() { const t = this.jetzt('fund', .5); if (t) [66, 69, 74, 78, 81].forEach((n, i) => this.pluck(n, t + .25 + i * .1, .1, this.fx, 2.2)); }
  squeak() { const t = this.jetzt('quiek', .15); if (t) [0, .13].forEach((d, i) => { const f = 620 + this.r() * 160 + i * 190; this.ton(t + d, { f, f2: f * 1.45, d: .11, v: .1, a: .02, typ: 'triangle', ziel: this.fx }); }); }
  tick() { const t = this.jetzt('tick', .03); if (t) this.pluck(81, t, .032, this.fx, .15); }
  /** Ein einzelner Abflug in der Ferne: Rauschen, das an- und wieder abschwillt */
  rausch(d = 7) { const t = this.jetzt('rausch', 2); if (!t) return; const x = this.ctx, n = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); n.buffer = this.rauschen; n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(120, t); f.frequency.linearRampToValueAtTime(620, t + d * .35); f.frequency.linearRampToValueAtTime(160, t + d); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + d * .25); g.gain.linearRampToValueAtTime(0, t + d); n.connect(f); f.connect(g); this.raus(n, g, this.fx, 0, f); n.start(t); n.stop(t + d + .05); }
  /** Sternenflug: ein weiter Akkord mit einzelnen hellen Tönen */
  sterne() { const t = this.jetzt('sterne', 5); if (!t) return; this.pad([50, 57, 64, 69], t + .1, 13, .02, 1000, this.fx); [74, 78, 81, 76, 83, 86, 81, 90, 85, 78].forEach((n, i) => this.pluck(n, t + 1.1 + i * 1.05 + this.r() * .3, .032, this.fx, 3.4)); }
  ankommen() { const t = this.jetzt('ankunft', 1); if (t) [62, 69, 74, 78].forEach((n, i) => this.pluck(n, t + i * .16, .075, this.fx, 2.4)); }

  /* ---------- Alltag der Mooslinge ---------- */
  /** Ein Fuß setzt auf: 'wiese' | 'weg' | 'holz' | 'stein' | 'steg' */
  schritt(art = 'wiese') {
    const t = this.jetzt('schritt', .09); if (!t) return; this.fuss ^= 1; const u = (v, k) => this.um1(v, k), h = this.fuss ? 1 : .92, pan = this.fuss ? .08 : -.08, v = u(1, .22), H = (f, q, d, l, a = .006) => this.hauch(t, { f: u(f * h, .12), q, d: u(d, .15), v: l * v, a, pan }), T = (f, d, l) => this.ton(t, { f: u(f * h, .06), f2: f * h * .62, d, v: l * v, a: .004, pan });
    if (art === 'weg') { H(1500, .9, .055, .1); T(120, .06, .05); this.hauch(t + .03, { f: u(2300, .2), q: 1.2, d: .04, v: .034 * v, pan }); }
    else if (art === 'holz') { T(210, .08, .075); H(650, 1.4, .05, .06); }
    else if (art === 'stein') { T(270, .045, .045); H(1900, 1.3, .035, .08, .003); }
    else if (art === 'steg') { T(150, .13, .075); T(318, .06, .016); H(480, 1.6, .07, .035); }
    else { H(700, .5, .1, .12, .018); H(2600, .7, .07, .028, .02); T(95, .06, .04); }
  }
  tuer(auf = true) {
    const t = this.jetzt('tuer', .25); if (!t) return; const h = this.um1(1, .08);
    if (auf) { this.ton(t, { f: 420 * h, f2: 300, d: .05, v: .035 }); this.hauch(t, { f: 1500 * h, q: 2, d: .03, v: .03 }); this.hauch(t + .05, { f: 300, f2: 750 * h, q: .8, d: .36, v: .045, a: .14 }); this.ton(t + .07, { f: 235 * h, f2: 290 * h, d: .26, v: .009, a: .1, typ: 'triangle' }); }
    else { this.hauch(t, { f: 700 * h, f2: 280, q: .8, d: .28, v: .04, a: .12 }); this.ton(t + .24, { f: 135 * h, f2: 82, d: .15, v: .11, a: .005 }); this.hauch(t + .24, { f: 520, q: .9, d: .07, v: .05 }); this.ton(t + .31, { f: 390 * h, f2: 330, d: .04, v: .022 }); }
  }
  /** Weiches Moosling-Gemurmel. tonlage 0 (tief) bis 1 (hoch) */
  plauder(tonlage = .5) {
    const t0 = this.jetzt('plauder', .5); if (!t0) return; const r = () => this.r(), x = this.ctx, f0 = 210 * 2 ** (clamp(+tonlage || 0) * 1.1), n = 3 + Math.floor(r() * 4), frage = r() < .3, pan = (r() - .5) * .5; let t = t0;
    for (let i = 0; i < n; i++) { const d = .085 + r() * .07, f = f0 * (1 + (r() - .5) * .3) * (1 - i / n * .12) * (frage && i === n - 1 ? 1.3 : 1), o = x.createOscillator(), k = x.createBiquadFilter(), g = x.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .94, t); o.frequency.linearRampToValueAtTime(f * (frage && i === n - 1 ? 1.25 : 1.05), t + d * .5); o.frequency.linearRampToValueAtTime(f * .97, t + d + .02);
      k.type = 'bandpass'; k.Q.value = 1.6; k.frequency.setValueAtTime(420 + r() * 350, t); k.frequency.linearRampToValueAtTime(620 + r() * 700, t + d); this.huelle(g.gain, t, .028, .12 * (1 - i * .06), d + .03); o.connect(k); k.connect(g); this.raus(o, g, this.nah, pan, k); o.start(t); o.stop(t + d + .06); t += d + .02 + r() * .05; }
  }
  /** Eine kleine Tätigkeit im Zimmer, einmal angestoßen */
  ding(art) {
    const t = this.jetzt('ding', .12); if (!t) return; const r = () => this.r(), u = (v, k) => this.um1(v, k);
    if (art === 'kochen') { this.hauch(t, { f: u(2600), q: .6, d: 1.1, v: .012, a: .35 }); for (let i = 0; i < 5; i++) { const f = 260 + r() * 260; this.ton(t + .1 + r() * .9, { f, f2: f * 1.5, d: .06, v: .018, a: .014 }); } if (r() < .5) this.ton(t + .2, { f: u(1150), d: .22, v: .01 }); }
    else if (art === 'wasser') { this.hauch(t, { f: u(1300), f2: 950, q: .7, d: 1, v: .03, a: .25 }); for (let i = 0; i < 6; i++) { const f = 480 + r() * 600; this.ton(t + .1 + r() * .8, { f, f2: f * 1.4, d: .05, v: .012, a: .012 }); } }
    else if (art === 'giessen') { this.hauch(t, { f: u(2300), q: .5, d: 1.2, v: .016, a: .3 }); for (let i = 0; i < 9; i++) { const f = 800 + r() * 900; this.ton(t + .15 + r(), { f, f2: f * 1.25, d: .035, v: .008, a: .009 }); } }
    else if (art === 'blaettern') { this.hauch(t, { f: u(1700), f2: 3400, q: .7, d: .2, v: .03, a: .08 }); this.hauch(t + .17, { f: u(1100), q: .8, d: .07, v: .02, a: .015 }); }
    else if (art === 'haemmern') for (let i = 0, n = 2 + Math.floor(r() * 2); i < n; i++) { const q = t + i * .27 + r() * .02; this.ton(q, { f: u(340, .04), f2: 210, d: .08, v: .045 }); this.hauch(q, { f: u(1300), q: 1.2, d: .035, v: .025 }); }
    else if (art === 'klavier') { const S = SM.STIMMUNG[this.thema], n = 3 + Math.floor(r() * 3); let i = 2 + Math.floor(r() * 4), q = t; for (let k = 0; k < n; k++) { this.pluck(S.leiter[i], q, .05, this.fx, 1.5, [[1, 1, 1], [2.001, .3, .6], [3.003, .1, .35]]); i = clamp(i + Math.floor(r() * 5) - 2, 0, 8); q += [.24, .24, .48][Math.floor(r() * 3)]; } }
    else if (art === 'schlaf') { this.hauch(t, { f: 420, f2: 640, q: 1, d: 1.1, v: .02, a: .5 }); this.hauch(t + 1.35, { f: 560, f2: 330, q: 1, d: 1.3, v: .016, a: .35 }); }
    else if (art === 'tippen') for (let i = 0, n = 3 + Math.floor(r() * 5), q = t; i < n; i++) { this.hauch(q, { f: u(1700, .2), q: 1.5, d: .024, v: .02, a: .003 }); this.ton(q, { f: u(300), f2: 210, d: .03, v: .012 }); q += .08 + r() * .11; }
  }
};
