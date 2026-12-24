/* Sternmoos – einen Moosling begleiten: Kamera über der Schulter oder aus seinen Augen, auf Wunsch selbst steuern */
'use strict';

/* Einstellungen für den Kino-Modus: [Drehung, Neigung, Abstand] um die Figur, im Zimmer und am Raumhafen um die übliche Kameraseite */
const AUSSEN = [[0, 0, 1.5], [.75, -.05, 1.45], [1.5, .1, 1.6], [2.55, .1, 1.5], [-.55, -.5, 2.9], [.35, .16, .95], [-1.35, .04, 1.55], [-2.7, .02, 1.9], [.2, -.75, 4]], INNEN = [[0, 0, 1.5], [.8, .35, 1.5], [-.8, .2, 1.5], [.4, -.45, 1.5], [-.45, .6, 1.5]], RUHIG = [[0, 0, 1.45], [.55, .12, 1.3], [-.6, -.15, 1.9], [.25, -.5, 2.6]], AMTOR = [[0, 0, 1.5], [.5, .35, 1.2], [-.6, .1, 1.9], [-1.3, -.2, 2.4]];

SM.Begleitung = class {
  constructor(G, api) {
    this.G = G; this.api = api; this.m = null; this.sicht = 'hinter'; this.steuern = false; this.tempo = 1; this.weit = 1.5; this.yaw = 0; this.pitch = 0; this.ruhe = 0; this.v = [1, 0, 0]; this.keys = new Set(); this.stick = [0, 0]; this.star = null; this.ort = ''; this.text = {};
    const $ = this.$ = s => document.querySelector(s); this.box = $('#pov'); const on = (s, f) => { $(s).onclick = e => { f(e); G.audio.tick(); e.currentTarget.blur(); }; };
    on('#pov-sicht', () => this.blickwechsel()); on('#pov-hand', () => this.uebernehmen(!this.steuern)); on('#pov-kino', () => this.kinoAn(!this.kino)); on('#pov-tempo', () => this.schneller()); on('#pov-ende', () => this.stop()); on('#pov-vor', () => this.naechster(1)); on('#pov-zurueck', () => this.naechster(-1)); on('#pov-tun', () => this.tu());
    const j = $('#stick'), knopf = j.firstElementChild, zieh = e => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.stick = [x / l, -y / l]; knopf.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; }, los = () => { this.stick = [0, 0]; knopf.style.transform = ''; };
    for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(e, () => this.regung(), { capture: true, passive: true });
    j.onpointerdown = e => { e.preventDefault(); j.setPointerCapture(e.pointerId); zieh(e); }; j.onpointermove = e => { if (j.hasPointerCapture(e.pointerId)) zieh(e); }; j.onpointerup = j.onpointercancel = los;
  }
  get L() { return this.G.life; }

  /* ---------- Anfangen und aufhören ---------- */
  start(m) {
    if (this.m) this.loslassen(true); const L = this.L; this.m = m; L.K.folge = m; this.G.folge = this; this.steuern = false; this.yaw = this.pitch = 0; this.ort = ''; this.star = this.api.stern(); this.welt = L; this.neuB = SM.now; this.text = {}; if (m.f) this.v = m.f;
    if (m.wo === 'drin') { m.r = { x: 0, z: 0, f: [0, 1], q: null, sofort: true }; L.raumAuf(m.c, L.artVon(m)); if (!L.raum) m.r = null; } if (this.L.raum || m.wo === 'schiff') this.blende = 1; else this.G.fahrt(2); document.body.classList.add('folgt'); this.box.hidden = false; this.zeichneBild(); this.knoepfe(); this.regung(); this.tonAlt = null; this.api.entdeckt('begleiter');
  }
  loslassen(weiter) { const m = this.m, L = this.L; if (!m) return; if (this.steuern) this.uebernehmen(false); m.versteckt = false; if (m.wo === 'drin') { m.r = null; if (!m.rest || m.rest < 1) m.rest = 5; } L.kabine = null; L.raumZu(); if (!weiter) L.K.folge = null; this.m = null; }
  stop(still) { const m = this.m; if (!m) return; if (this.kino) this.kinoAn(false); const p = m.wo === 'schiff' ? m.schiff.h.mitte : m.pos || this.L.p.cells[m.from].dir, v = this.v, dunkel = m.wo !== 'draussen'; if (!still) { if (dunkel) this.blende = 1; else this.G.fahrt(1.9); } this.zu = 0; this.loslassen(); this.G.folge = null; this.G.blick = null; document.body.classList.remove('folgt', 'steuert', 'ruhig', 'traum'); this.G.audio.faehre(0); this.box.hidden = true; this.$('#lid').style.opacity = 0; this.$('#ziele').hidden = true; if (!still) this.api.zurueck(p, v); else { this.blende = 0; this.$('#schnitt').style.opacity = 0; } }
  naechster(d) { const F = this.L.folk.filter(m => m.wo !== 'weg').sort((a, b) => a.id - b.id), i = F.indexOf(this.m); if (F.length > 1) this.start(F[(i + d + F.length) % F.length]); }
  blickwechsel() { this.kinoAn(false); this.sicht = this.sicht === 'ich' ? 'hinter' : 'ich'; this.yaw = this.pitch = 0; this.ort = ''; this.G.fahrt(.8); this.knoepfe(); }
  /** Kino: die Kamera gleitet von selbst durch ruhige Einstellungen */
  kinoAn(an) { if (an === !!this.kino) return; if (an) { if (this.steuern) this.uebernehmen(false); if (this.sicht === 'ich') this.blickwechsel(); this.kino = { weit: this.weit, rest: 0, p: null, nr: -1 }; this.ruhe = 9; } else { this.weit = this.kino.weit; this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); this.kino = null; } this.knoepfe(); }
  regie(dt, ort) {
    const k = this.kino, m = this.m; if (!k || !dt) return; if (this.ruhe < 5) { k.p = null; return; }
    if (ort !== k.ort || !k.p) { k.ort = ort; k.rest = 0; k.p = { p: [this.yaw, this.pitch, this.weit], v: [0, 0, 0] }; }
    if (ort === 'schiff') { k.p = null; return; } const innen = ort === 'drin', B = innen ? INNEN : ort === 'hafen' ? AMTOR : ort === 'ruhe' ? RUHIG : AUSSEN;
    if (ort === 'offen') { k.eng = this.engst < .55 ? (k.eng || 0) + dt : 0; if (k.eng > 1.2) k.rest = Math.min(k.rest, 0); }
    if ((k.rest -= dt) <= 0) {
      let nr = 0; const u = V.norm(m.pos), a = V.mad(m.pos, u, .28 * m.s), v = this.v; for (let i = 0; i < 12; i++) { nr = Math.floor(Math.random() * B.length); if (nr === k.nr) continue; if (ort !== 'offen') break; const [y, p, w] = B[nr], f = V.norm(V.rot(v, u, y)), s = V.norm(V.cross(f, u)), r = V.rot(f, s, -.27 + p * .8); if (this.strecke(a, V.mad(a, r, -w)) > .92) break; nr = 0; }
      k.nr = nr; k.eng = 0; k.rest = 8 + Math.random() * 6; const z = B[nr], um = Math.PI * 2; k.ziel = [z[0] + Math.round((k.p.p[0] - z[0]) / um) * um, z[1], z[2]]; k.zug = (Math.random() < .5 ? -1 : 1) * .022;
    }
    k.ziel[0] += k.zug * dt; SM.feder(k.p, k.ziel, 1.05, dt); [this.yaw, this.pitch, this.weit] = k.p.p;
  }
  schneller() { this.tempo = this.tempo === 1 ? 3 : 1; this.knoepfe(); }
  knoepfe() { const p = (s, on) => this.$(s).setAttribute('aria-pressed', on); p('#pov-sicht', this.sicht === 'ich'); p('#pov-hand', this.steuern); p('#pov-tempo', this.tempo > 1); p('#pov-kino', !!this.kino); document.body.classList.toggle('steuert', this.steuern); this.$('#pov-hilfe').textContent = this.kino ? 'Zurücklehnen, die Kamera macht den Rest' : !this.steuern ? 'Ziehen schaut sich um' : this.G.device === 'touch' ? 'Links laufen, ziehen schaut sich um' : 'WASD laufen, Umschalt rennen, Leertaste hüpfen, Ziehen schaut sich um'; }
  /** Porträt in der Leiste; trägt dieselbe Arbeitskleidung wie die Figur */
  zeichneBild() { this.bildKleid = this.L.kleid(this.m); this.$('#pov-bild').innerHTML = SM.moosBild(this.m.col, this.m, this.bildKleid); this.$('#pov-name').textContent = this.m.name; }

  /* ---------- Eingabe ---------- */
  zieh(dx, dy) { this.ruhe = 0; if (this.steuern && this.m.frei && this.m.wo === 'draussen') this.v = V.rot(this.v, V.norm(this.m.frei.d), -dx * .005); else this.yaw -= dx * .005; this.pitch = clamp(this.pitch - dy * .004, -1.1, 1.1); if (this.sicht === 'ich' && !this.steuern) this.yaw = clamp(this.yaw, -2.7, 2.7); }
  zoom(d) { if (this.sicht === 'ich') { if (d > 8) this.blickwechsel(); return; } this.weit = clamp(this.weit * Math.exp(d * .0016), .6, 4.5); }
  taste(k) {
    if (k === 'escape') { if (!this.$('#ziele').hidden) this.$('#ziele').hidden = true; else this.stop(); } else if (k === 'v') this.blickwechsel(); else if (k === 'enter' || k === 'f') this.uebernehmen(!this.steuern); else if (k === 't') this.schneller(); else if (k === 'k') this.kinoAn(!this.kino); else if (k === 'n') this.naechster(1); else if (k === 'e') this.tu(); else if (k === ' ' && this.steuern) this.huepf(); else if (k === 'm') this.api.leute(); else return false; return true;
  }
  huepf() { const m = this.m; if (m.wo === 'drin' && m.r) { if (!m.r.hoch) { m.r.hoch = .001; m.r.vy = .85; } } else if (m.frei && !m.frei.luft) { m.frei.luft = .001; m.frei.vy = 1.5; } }
  richtung() { const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0); let x = k('d', 'arrowright') - k('a', 'arrowleft') + this.stick[0], y = k('w', 'arrowup') - k('s', 'arrowdown') + this.stick[1]; const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }

  /* ---------- Selbst steuern ---------- */
  uebernehmen(an) {
    const m = this.m, L = this.L; if (an === this.steuern) return; this.steuern = an; this.yaw = 0; if (an) { this.kinoAn(false); this.api.entdeckt('steuern'); this.greifZu(); } else if (m.frei) {
      const f = m.frei; m.frei = null; const h = m.h; if (m.wo === 'drin') { const zuhaus = m.c === m.orte[L.slot + 'heim']; m.phase = !zuhaus ? 'arbeit' : h >= 22.5 || h < 6 ? 'schlaf' : h > 14 ? 'abend' : 'morgen'; m.tp = 0; if (m.r) Object.assign(m.r, { q: null, tu: false, neu: false, hoch: 0, liegt: false, innen: 0 }); }
      else { const c = L.ok(f.c) ? f.c : [...L.p.cells[f.c].nb].find(q => L.ok(q)); if (c === undefined) L.stranden(m); else { Object.assign(m, { from: c, to: c, last: c, t: 1, wait: 0 }); L.phase(m, h > 6 && h < 16 ? 'hin' : h < 19 && h >= 16 ? 'zurueck' : 'heim'); L.spur(m, [m.pos, L.punkt(m, c)], () => { }); } }
    } this.$('#ziele').hidden = true; this.knoepfe();
  }
  /** Übernimmt, sobald es geht: nicht mitten in der Tür oder im Flug */
  greifZu() {
    const m = this.m, L = this.L; if (m.frei || m.phase === 'reise' || m.wo === 'schiff' || m.spur || m.einstieg) return; Object.assign(m, { wartet: null, wait: 0, sitzt: null, zurBank: null }); if (m.mit) { if (m.mit.mit === m) m.mit.mit = null; m.mit = null; }
    if (m.wo === 'drin') { if (!L.raum || !m.r) return; m.frei = { innen: true }; Object.assign(m.r, { tu: false, geht: false, liegt: false, innen: 0 }); return; }
    const p = m.pos || L.punkt(m, m.from), d = V.norm(p); m.frei = { d, p, c: L.p.nearest(p), f: m.f || this.v, h: V.len(p), geht: false, luft: 0, vy: 0 }; this.v = V.tangent(this.v, d);
  }
  begehbar(q) { const C = this.L.c; return C.walkable(q) || C.kindAt(q, C.base(q)) === HAFEN; }
  hoehe(d, c) { const L = this.L, C = L.c, P = L.p; if (C.gf(c)) return P.levelR(C.base(c)) + .1; return L.foot(d, c, c) + (C.pads.includes(c) && V.dist(V.mul(d, P.R), V.mul(P.cells[c].dir, P.R)) < .84 ? .08 : 0); }
  /** Zelle, in der man nach dem Stück s in Richtung e stünde; null, wenn dort etwas im Weg ist */
  platz(f, e, s) {
    const L = this.L, C = L.c, P = L.p, d = V.norm(V.mad(f.d, e, s / P.R)); let q = f.c, b = V.dot(P.cells[q].dir, d); for (const k of P.cells[f.c].nb) { const w = V.dot(P.cells[k].dir, d); if (w > b) { b = w; q = k; } }
    if (q !== f.c && !(this.begehbar(q) && C.canStep(f.c, q))) return null; if (L.ships.some(z => z.t > 6 && z.t < 18 && V.dist(V.mul(d, V.len(z.h.mitte)), z.h.mitte) < .52 && V.dot(d, z.h.up) > V.dot(f.d, z.h.up))) return null;
    const p = V.mul(d, f.h); return L.umher(q).some(o => { const n = V.dist(p, o.p); return n < o.r + .07 && n < V.dist(f.p, o.p); }) ? null : q;
  }
  laufe(dt) {
    const m = this.m, f = m.frei, L = this.L, C = L.c, P = L.p, [ex, ey] = this.richtung(), an = this.anlauf ||= [0, 0], q = 1 - Math.exp(-dt * 11); an[0] += (ex - an[0]) * q; an[1] += (ey - an[1]) * q; const [x, y] = an, n = Math.hypot(x, y); this.v = V.tangent(this.v, f.d); const R = V.cross(this.v, f.d); f.geht = n > .1; let soll = [0, 0, 0];
    if (f.geht) {
      let dir = V.norm(V.add(V.mul(this.v, y), V.mul(R, x))); const v = (this.keys.has('shift') ? 1.7 : 1) * Math.min(1, n);
      /* Voraustasten: ist der gerade Weg versperrt, gleitet die Figur daran entlang und bleibt dabei auf ihrer Seite */
      const g = f.seite || 1; for (const a of [0, .4 * g, .8 * g, -.4 * g, -.8 * g, 1.2 * g, -1.2 * g, 1.45 * g, -1.45 * g]) { const e = V.rot(dir, f.d, a); if (this.platz(f, e, .03) === null || this.platz(f, e, .11) === null) continue; soll = V.mul(e, v * Math.cos(a)); if (a) f.seite = Math.sign(a); break; }
      f.f = this.sicht === 'ich' ? this.v : V.tangent(dir, f.d); if (this.sicht !== 'ich' && y > -.3) this.v = V.tangent(V.lerp(this.v, dir, dt * .9 * Math.abs(x)), f.d);
    } else if (this.sicht === 'ich') f.f = this.v;
    { /* Anlaufen und Abbremsen mit Schwung */ const w = f.lauf = V.lerp(V.mad(f.lauf ||= [0, 0, 0], f.d, -V.dot(f.lauf, f.d)), soll, 1 - Math.exp(-dt * 15)), s = V.len(w); if (s > .004) { const q = this.platz(f, V.mul(w, 1 / s), s * dt); if (q === null) f.lauf = [0, 0, 0]; else { f.d = V.norm(V.mad(f.d, w, dt / P.R)); f.c = q; } } }
    const z = this.hoehe(f.d, f.c); f.h += (z - f.h) * (1 - Math.exp(-dt * 14)); if (f.luft) { f.vy -= dt * 3.4; f.luft = Math.max(0, f.luft + f.vy * dt); } f.p = V.mul(f.d, f.h + f.luft); m.from = m.to = f.c; m.t = 1;
  }
  laufeDrin(dt) {
    const m = this.m, r = m.r, Q = this.L.raum; if (!r || !Q) return; const [ex, ey] = this.richtung(), an = this.anlauf ||= [0, 0], k = 1 - Math.exp(-dt * 11); an[0] += (ex - an[0]) * k; an[1] += (ey - an[1]) * k; const [x, y] = an, n = Math.hypot(x, y); if (r.hoch) { r.vy -= dt * 3; r.hoch = Math.max(0, r.hoch + r.vy * dt); } r.geht = n > .1; if (!r.geht) { if (this.sicht === 'ich' && !r.tu) { r.f = this.lokal(this.blickF); r.fz = null; } return; }
    if (r.tu) { r.tu = false; r.liegt = false; } const F = this.lokal(this.blickF || Q.v(r.f)), S = [F[1] * -1, F[0]], d = [F[0] * y + S[0] * x, F[1] * y + S[1] * x], s = dt * .6; let a = r.x + d[0] * s, b = r.z + d[1] * s; const frei = (a, b) => { const l = Math.hypot(a, b); return l < Q.ri || l < Math.hypot(r.x, r.z) || Math.hypot(a - Q.tuer.x, b - Q.tuer.z) < .16; }; if (!frei(a, b)) { const l = Math.hypot(a, b); a *= Q.ri / l; b *= Q.ri / l; } r.x = a; r.z = b; if (this.sicht === 'ich') { r.f = F; r.fz = null; } else this.L.dreh(r, V.norm([d[0], 0, d[1]]).filter((_, i) => i !== 1));
  }
  lokal(w) { const Q = this.L.raum, a = V.dot(w, Q.X), b = V.dot(w, Q.Z), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
  /** Was die Taste E hier bewirkt */
  aktion() {
    const m = this.m, L = this.L; if (!this.steuern || !m.frei) return null;
    if (m.wo === 'drin') { const Q = L.raum, r = m.r; if (!Q || !r) return null; if (r.tu) return { text: 'Aufhören', tu: () => { r.tu = false; r.liegt = false; } }; const t = Math.hypot(r.x - Q.tuer.x, r.z - Q.tuer.z); let best = null, bd = .3; for (const p of Q.plaetze) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; best = p; } } if (t < .2 && t < bd) return { text: 'Hinausgehen', tu: () => { const v = V.mul(Q.v(Q.tuer.f), -1); m.frei = null; L.heraus(m); this.v = v; } }; return best && { text: SM.TUN[best.id] || best.text[0].toUpperCase() + best.text.slice(1), tu: () => { Object.assign(r, { tu: true, p: best, x: best.x, z: best.z, f: [...best.f], liegt: best.pose === 'liegen', geht: false }); } }; }
    const f = m.frei, nah = p => V.dist(f.p, p), h = L.ports.find(h => nah(h.mitte) < 1.05 || nah(h.tor) < .95); if (h) return { hafen: h.c, text: 'Mit der Fähre fliegen', tu: () => this.reiseziele(h) };
    let t = null, bd = .62; for (const q of [f.c, ...L.p.cells[f.c].nb]) { const x = L.arbeit.find(a => a.c === q); if (!x) continue; const d = nah(L.tuerPunkt(x)); if (d < bd) { bd = d; t = x; } }
    if (t) { const C = L.c, wer = L.folk.find(x => x !== m && x.orte[L.slot + 'heim'] === t.c), eigen = m.orte[L.slot + 'heim'] === t.c, arbeit = m.orte[L.slot + 'job'] === t.c, haus = C.kindAt(t.c, C.base(t.c)) === HAUS; return { text: eigen ? 'Nach Hause gehen' : arbeit || !haus ? `${SM.beruf(C, t.c).ort} betreten` : wer ? `Bei ${wer.name} vorbeischauen` : 'Haus betreten', tu: () => { m.frei = null; L.spur(m, [m.pos, L.tuerPunkt(t)], () => { L.phase(m, arbeit || !haus ? 'arbeit' : eigen ? 'heim' : 'bummel'); m.wo = 'drin'; m.c = t.c; m.r = null; L.raumAuf(t.c, haus && !arbeit ? 'wohnung' : SM.beruf(C, t.c).id); if (!L.raum) { L.heraus(m); return; } m.r = { x: L.raum.tuer.x, z: L.raum.tuer.z, f: [...L.raum.tuer.f], tu: false, t: 0, i: 0, q: null }; m.frei = { innen: true }; }); m.spur.haus = t.c; } }; }
    const g = L.folk.find(x => x !== m && x.wo === 'draussen' && x.pos && nah(x.pos) < .55); return g ? { text: `${g.name} grüßen`, tu: () => { L.greet(g); this.G.audio.squeak(); this.api.sag(g); } } : null;
  }
  tu() { const a = this.aktion(); if (a) a.tu(); }
  reiseziele(h) {
    const L = this.L, box = this.$('#ziele'), K = L.K; this.zielHafen = h.c; box.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'Wohin soll es gehen?' }), ...K.ziele(L.slot).map(z => { const b = document.createElement('button'); b.textContent = K.name(z); b.onclick = () => { box.hidden = true; const m = this.m, h = this.L.ports.find(x => x.c === this.zielHafen); if (!m?.frei?.d || !h) return; m.frei = null; m.reise = z; L.phase(m, 'reise'); Object.assign(m, { from: h.out, to: h.out, last: h.out, t: 1 }); L.anstellen(m, h, [m.pos]); }; return b; })); box.hidden = false; box.querySelector('button')?.focus();
  }

  /* ---------- Kamera ---------- */
  vor(dt) { if (this.m.frei && !this.m.frei.innen !== (this.m.wo !== 'drin')) this.m.frei = null; if (this.steuern) { this.greifZu(); const m = this.m; if (m.frei) m.wo === 'drin' ? this.laufeDrin(dt) : this.laufe(dt); } const m = this.m; m.versteckt = this.sicht === 'ich'; this.L.kabine = m.wo === 'schiff' && this.sicht === 'ich' ? m.schiff : null; }
  /** Rückt die Kamera näher heran, wenn ein Haus oder der Boden im Weg ist */
  strecke(a, b, terminal) {
    const C = this.L.c, P = C.p, voll = V.dist(a, b), n = Math.max(6, Math.ceil(voll / .09)); let gut = 1;
    for (let i = 1; i <= n; i++) {
      const p = V.lerp(a, b, i / n), r = V.len(p), d = V.norm(p), c = P.nearest(d), top = C.topOf(c), l = Math.floor((r - P.R) / SM.H);
      if (!terminal && (this.L.ships.some(s => s.t > 7 && s.t < 18 && V.dist(a, s.h.mitte) > .62 && V.dist(p, V.mad(s.h.mitte, s.h.up, .3)) < .62) || this.L.ports.some(h => h.gross && V.dist(p, V.mad(h.tor, h.up, .62)) < .36))) { gut = Math.max(.3, (i - 1) / n); break; }
      if (C.kindAt(c, C.base(c)) === HAFEN) continue; if (C.get(c, l) || (top >= 0 && l === top + 1 && C.kindAt(c, top) !== MARKT)) { gut = Math.max(.12, (i - 2.2) / n); break; }
    }
    return gut;
  }
  frei(a, b, terminal) {
    const voll = V.dist(a, b), gut = this.engst = this.strecke(a, b, terminal);
    /* Der Kameraarm zieht zügig ein und fährt gemächlich wieder aus */
    const soll = gut * voll, alt = this.arm && this.armT === SM.now - this.dt && this.armArt === !!terminal ? this.arm : null; this.armArt = !!terminal; if (!alt || !this.dt) this.arm = { p: [soll], v: [0] }; else SM.feder(alt, [soll], soll < alt.p[0] ? 14 : 3.2, this.dt); this.armT = SM.now; return V.mad(a, V.mul(V.sub(b, a), 1 / (voll || 1)), Math.min(voll, this.arm.p[0]));
  }
  /** Versperrt eine Wand den üblichen Platz, sucht sich die Kamera einen freien darüber oder daneben und gleitet dorthin */
  weiche(a, f, u, dreh) {
    const W = this.aus ||= { p: [0, 0], v: [0, 0], z: [0, 0], n: 0, frei: 0 }, richt = ([y, p]) => dreh(f, u, y, -p), T = this.dt; if (!this.arm) { W.p = [0, 0]; W.v = [0, 0]; W.z = [0, 0]; W.n = 0; }
    if ((W.n -= T) <= 0) {
      W.n = .12; const gut = z => this.strecke(a, V.mad(a, richt(z), -this.weit)), null0 = gut([0, 0]); W.frei = null0 > .9 ? W.frei + .12 : 0;
      if (W.z[0] || W.z[1] ? W.frei > .9 : null0 > .62) W.z = [0, 0];
      else if (!(W.z[0] || W.z[1]) || gut(W.z) < .62) { let best = null0 + .1, z = [0, 0]; for (const k of this.steuern ? [[0, .4], [0, .8]] : [[0, .4], [.6, .15], [-.6, .15], [0, .8], [1.15, .2], [-1.15, .2]]) { const g = gut(k); if (g > best + .05) { best = g; z = k; } if (g > .9) break; } W.z = z; }
    }
    if (T) SM.feder(W, W.z, 2.4, T); return Math.abs(W.p[0]) + Math.abs(W.p[1]) > 1e-4 ? richt(W.p) : f;
  }
  /** Liegt ein Hang zwischen Kamera und Figur, steigt die Kamera darüber */
  ueberHang(a, b, u) {
    const P = this.L.p, n = 8; let hub = 0; for (let i = 2; i <= n; i++) { const p = V.lerp(a, b, i / n), d = V.norm(p), c = P.nearest(d), fehlt = P.R + P.height(d, c) + .1 + .06 * i / n - V.len(p); if (fehlt > 0) hub = Math.max(hub, fehlt * n / i); }
    const h = this.hang ||= { p: [0], v: [0] }; SM.feder(h, [Math.min(hub, 2.4)], hub > h.p[0] ? 7 : 2.2, this.dt); return V.mad(b, u, h.p[0]);
  }
  /** Am Terminal steht die Kamera seitlich vor dem Tor: so sieht man die Fähre kommen und abheben */
  terminal(h, p) { const E = V.tangent(V.sub(h.tor, h.mitte), h.up), a = V.rot(E, h.up, .72 + this.yaw), g = V.mad(h.mitte, h.up, .3); return { eye: this.frei(g, V.add(V.mad(h.mitte, a, 1.35 + this.weit * .62), V.mul(h.up, .85 - this.pitch)), true), at: V.mad(V.lerp(p, h.mitte, .4), h.up, .3) }; }
  nach(dt) {
    const m = this.m, L = this.L, G = this.G, P = L.p, ich = this.sicht === 'ich', Q = m.wo === 'drin' ? L.raum : null, ort = (Q ? 'r' + Q.c + '/' + L.slot : m.wo === 'drin' ? 'tuer' : ich ? m.wo : 'offen') + this.sicht, schnitt = ort !== this.ort, neuerMond = this.mond !== L; this.mond = L; this.dt = dt; this.ruhe += dt; if (this.kino && !schnitt) this.regie(dt, m.wo === 'schiff' ? 'schiff' : Q ? 'drin' : m.pos && (m.spur || m.wartet) && L.ports.some(h => V.dist(m.pos, h.mitte) < 1.9) ? 'hafen' : m.sitzt || (m.mit && m.wait > 0) ? 'ruhe' : 'offen'); else if (!this.steuern && this.ruhe > 2.5) { this.yaw *= Math.exp(-dt * 1.5); this.pitch *= Math.exp(-dt * 1.5); }
    if (schnitt) { if (this.ort) this.blende = 1; this.ort = Q && !(m.haltung && m.r) ? 'gleich' : ort; this.eckZ = null; this.arm = null; this.hang = null; this.yaw = 0; this.pitch = 0; if (this.kino) { this.kino.p = null; this.weit = this.kino.weit; } }
    const dreh = (f, u, y, p) => { const a = V.norm(V.rot(f, u, y)), s = V.cross(a, u); return V.norm(V.rot(a, V.norm(s), p)); }, /* k: wie eng die Kamera folgt. Federn für Ort, Blickpunkt und Hochachse: kein Anrucken, wenn sich das Ziel sprunghaft ändert */
      weich = (b, k, mit) => { const um = mit || [0, 0, 0]; /* mit: Bezugspunkt. Neben der fliegenden Fähre wird relativ zu ihr geglättet, sonst hinkte die Kamera hinterher */
        const ziel = [...V.sub(b.eye, um), ...V.sub(b.at, um), ...b.up]; let o = this.zug; if (schnitt || !this.b || !o) o = this.zug = { p: ziel, v: new Array(9).fill(0), um, mit }; else { if (!o.mit !== !mit) for (let i = 0; i < 6; i++) o.p[i] += o.um[i % 3] - um[i % 3]; o.um = um; o.mit = mit; if (dt > 0) SM.feder(o, ziel, k * 2, dt); }
        const p = o.p; G.blick = this.b = { ...b, eye: V.add(p.slice(0, 3), um), at: V.add(p.slice(3, 6), um), up: V.norm(p.slice(6)) }; }; let wach = 1;
    this.warp = null; if (m.wo === 'schiff' && m.schiff?.pose) {
      const S = m.schiff, q = S.pose, t = S.t, tief = clamp(V.len(q.p), 8, 60), k = SM.gross(S) ? 1 : 1.15, F = SM.FLUG;
      if (neuerMond && this.rahmen) { /* Das Licht bleibt beim Mondwechsel relativ zum Schiff stehen und wandert dann langsam weiter */ const a = this.rahmen, l = [V.dot(this.star, a.f), V.dot(this.star, a.up), V.dot(this.star, V.cross(a.up, a.f))]; this.star = V.norm(V.add(V.mul(q.f, l[0]), V.add(V.mul(q.up, l[1]), V.mul(V.cross(q.up, q.f), l[2])))); this.welt = L; }
      this.rahmen = { f: q.f, up: q.up }; const w = t > 17 ? smooth(F.raus - 7.5, F.raus - .8, t) : t < 0 ? 1 - smooth(F.rein + .8, F.rein + 7, t) : 0; if (w > 0) this.warp = { k: w, d: q.f, near: ich ? .02 : .05, far: 2500, ruhig: matchMedia('(prefers-reduced-motion:reduce)').matches };
      const klang = t < 0 ? (t > F.rein + 7 ? 'da' : '') : t < 8 ? t > 7.7 ? 'boden' : 'da' : t > F.raus - 7 ? 'weit' : t > 17 ? 'ab' : ''; if (klang && klang !== this.klang) { this.klang = klang; if (klang === 'weit') G.audio.sterne(); else if (klang === 'boden') G.audio.ankommen(); }
      if (ich) { /* Beim Start geht der Blick zum Seitenfenster und zurück auf den kleiner werdenden Mond, beim Anflug nach vorn auf das Ziel */
        const e = V.mad(m.pos, q.up, .21), ziel = V.norm(V.mul(q.p, -1)), z = t < 6 ? .85 * smooth(F.rein + 4, F.rein + 9, t) * smooth(6, 1, t) : 0, platz = SM.SITZE[m.platzNr]?.[0] || 0, seite = (Math.abs(platz) < .05 ? 0 : Math.sign(platz) * 1.85) * smooth(17.4, 21, t) * smooth(28.5, 23.5, t), f = dreh(V.norm(V.lerp(q.f, ziel, z * smooth(.3, .75, V.dot(ziel, q.f)))), q.up, this.yaw + seite, this.pitch - .12 * Math.abs(seite)); G.blick = { eye: e, at: V.add(e, f), up: q.up, fov: 1.15, near: .02, far: 2500, ao: .2, dist: tief, lamp: [...V.add(V.mad(q.p, q.up, .66 * k), V.mul(q.f, -.1)), .35], warp: this.warp }; }
      else { /* Kamerafahrt um die Fähre: Blick zurück zum Heimatmond, dann nach vorn zu den Sternen, zur Landung seitlich heran */
        const bahn = P => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], x = smooth(a[0], b[0], t); return [1, 2, 3].map(n => mix(a[n], b[n], x)); }, [az, hoch, weit] = bahn([[F.rein, .35, -.24, 1], [-7, .3, -.26, 1.05], [0, -.35, -.34, 1.2], [6, -.8, -.42, 1.25], [17, -.8, -.3, 1.1], [24.5, -2.5, -.3, 1.3], [27, -2.6, -.26, 1.3], [F.raus - 1, .35, -.24, 1]]);
        const f = dreh(q.f, q.lot, this.yaw + az, hoch + this.pitch), D = (1.6 + this.weit * .9) * weit, e0 = V.mad(V.mad(q.p, q.lot, .4), f, -D), min = P.R + .9 + L.c.base(S.h.c), r = V.len(e0), am = smooth(3, 8, t) * smooth(25, 18.5, t), T = am > 0 ? this.terminal(S.h, V.mad(q.p, q.lot, -.1)) : null; let eye = r < min ? V.mul(e0, min / r) : e0, at = V.mad(V.mad(q.p, q.lot, .45), q.f, .5 * (1 - am)); const mitte = V.mad(q.p, q.lot, .4); if (T) { /* vom Bahnsteig im Bogen um die Fähre gleiten, nie durch sie hindurch */
          const R = V.cross(q.f, q.lot), pol = e => { const d = V.sub(e, mitte), l = V.len(d) || 1; return [Math.atan2(V.dot(d, R), V.dot(d, q.f)), Math.asin(clamp(V.dot(d, q.lot) / l, -1, 1)), Math.log(l)]; }, a = pol(eye), b = pol(T.eye); let da = b[0] - a[0]; const war = this.bogen ?? (da > Math.PI ? da - TAU : da < -Math.PI ? da + TAU : da); while (da - war > Math.PI) da -= TAU; while (da - war < -Math.PI) da += TAU; this.bogen = da;
          const w = a[0] + da * am, h = mix(a[1], b[1], am), D = Math.exp(mix(a[2], b[2], am)); eye = V.add(mitte, V.add(V.mul(q.f, Math.cos(w) * Math.cos(h) * D), V.add(V.mul(R, Math.sin(w) * Math.cos(h) * D), V.mul(q.lot, Math.sin(h) * D)))); at = V.lerp(at, T.at, am * smooth(21, 17.5, t)); } else this.bogen = null;
        if (t > 0 && t < 26) { let dach = 0; const c = P.nearest(V.norm(eye)); for (const x of [c, ...P.cells[c].nb]) dach = Math.max(dach, P.levelR(Math.max(L.c.topOf(x) + 1, L.c.base(x))) + .7); const soll = Math.max(0, dach - V.len(eye)) * (1 - smooth(.75, 1, am)); this.hub = (this.hub || 0) + (soll - (this.hub || 0)) * (1 - Math.exp(-dt * 3)); eye = V.mad(eye, V.norm(eye), this.hub); } else this.hub = 0;
        const b = { eye, at, up: q.lot, fov: .95, near: .05, far: 2500, ao: am > .5 ? .5 : undefined, dist: tief }; if (neuerMond) this.b = this.zug = null; weich(b, t > 7.9 && t < 17 ? 3 : 3 + 7 * smooth(17, 18, t) + 30 * Math.max(smooth(23, 26, t), smooth(7.9, 5, t)), q.p); G.blick.warp = this.warp; }
      this.blickF = q.f;
    } else if (Q && m.haltung && m.r) {
      const q = m.haltung, Y = Q.Y, licht = m.phase === 'schlaf' && !m.frei && m.decke > .6 ? .045 : m.h > 7.5 && m.h < 17.5 ? .3 : .75, lamp = [...Q.w(...Q.lampe), this.lampe = schnitt || !this.lampe ? licht : mix(this.lampe, licht, 1 - Math.exp(-dt * 1.4))], liegt = q.f === Y || V.dot(q.f, Y) > .5; let F = q.F; if (this.steuern && m.frei) { if (schnitt || !this.blickR) this.blickR = F; F = V.tangent(V.rot(this.blickR, Y, this.yaw), Y); } else this.blickR = null; this.blickF = F;
      if (ich) { const e = liegt ? V.add(V.mad(q.p, q.up, .2), V.mul(Y, .05)) : V.mad(V.mad(q.p, q.up, .22 * m.s), q.F, m.geht || (this.steuern && m.frei) ? .035 : -.07), w = this.steuern && m.frei ? 0 : this.yaw, f = liegt ? dreh(V.tangent(q.F, Y), Y, w, .55 + this.pitch) : dreh(V.tangent(F, Y), Y, w, -.12 + this.pitch); weich({ eye: e, at: V.add(e, f), up: Y, fov: 1.2, near: .012, far: 1500, ao: .08, lamp, dist: 1.5 }, 9); if (m.phase === 'schlaf' && liegt && !m.frei) { wach = smooth(1.5, .4, m.r.t) + smooth(11.5, 13, m.r.t);
          /* Träume: ein schwebender Flug über die andere Seite des eigenen Mondes */
          const z = m.r.t, tr = smooth(2.4, 4.2, z) * smooth(11.2, 9.8, z); if (z > 2.1 && z < 11.3) { const u = P.cells[L.c.start].dir, a = V.tangent([.31, .9, .3], u), n = V.norm(V.rot(u, a, -.62 + (z - 6.5) * .075)), f = V.norm(V.cross(a, n)), e = V.mul(n, P.R + 7 + Math.sin(z * .55) * .4); G.blick = { eye: e, at: V.add(e, V.add(f, V.mul(n, -.95 + Math.sin(z * .4) * .05))), up: V.norm(V.mad(n, a, Math.sin(z * .5) * .1)), fov: 1.05, near: .1, far: 2500, dist: 9, traum: true }; this.zug = null; wach = Math.max(wach, tr); this.traum = true; } else this.traum = false; } else this.traum = false; if (this.traum !== this.traumAn) { this.traumAn = this.traum; document.body.classList.toggle('traum', !!this.traum); } }
      else { const rx = V.dot(V.sub(q.p, Q.w(0, 0, 0)), Q.X), rz = V.dot(V.sub(q.p, Q.w(0, 0, 0)), Q.Z), l = Math.hypot(rx, rz); const selbst = this.steuern && m.frei; if (schnitt || !this.eck) { this.eck = { p: [Math.atan2(-rz, -rx) + .55], v: [0] }; } const E0 = this.eck;
        if (!selbst) { /* Die Kamera wandert an der Wand entlang auf die gegenüberliegende Seite, nie quer durchs Zimmer */ if (l > .18) { let z = Math.atan2(-rz, -rx) + .55; while (z - E0.p[0] > Math.PI) z -= TAU; while (z - E0.p[0] < -Math.PI) z += TAU; if (Math.abs(z - (this.eckZ ?? 1e9)) > .12) this.eckZ = z; } SM.feder(E0, [this.eckZ ?? E0.p[0]], 1.7, dt); }
        let w = E0.p[0] + this.yaw, E = [Math.cos(w), Math.sin(w)]; if (selbst) { /* wer der Kamera zu nahe kommt, den lässt sie zur Seite hin vorbei */ const nah = (E[0] * rx + E[1] * rz) / (l || 1); if (l > .14 && nah > .1) { E0.p[0] += dt * 2.6 * nah * smooth(.14, .24, l) * (E[0] * rz - E[1] * rx > 0 ? -1 : 1); E0.v[0] = 0; w = E0.p[0] + this.yaw; E = [Math.cos(w), Math.sin(w)]; } this.eckZ = null; this.blickF = Q.v([-E[0], -E[1]]); } const R = Math.min(.56, Q.ri + .12); weich({ eye: Q.w(E[0] * R, clamp(.62 - this.pitch * .4, .25, .84), E[1] * R), at: V.lerp(V.mad(q.p, Y, .11), Q.w(0, .2, 0), .22), up: Y, fov: 1.15, near: .02, far: 1500, ao: .09, lamp, dist: 1.5 }, selbst ? 7 : 4); }
    } else if (m.wo === 'drin') { // ohne Innenraum bleibt die Kamera vor der Tür
      const t = L.tuer(m.c); if (t) { const p = L.tuerPunkt(t), u = V.norm(p), a = V.tangent(V.sub(L.p.cells[t.out].dir, L.p.cells[t.c].dir), u); weich({ eye: V.add(V.mad(p, a, 1.7), V.mul(u, .8)), at: V.mad(p, u, .5), up: u, fov: .9, near: .03 }, 3); }
    } else if (m.pos) {
      const u = V.norm(m.pos); if (!m.frei) this.v = V.tangent(schnitt && m.f ? m.f : V.lerp(this.v, m.f || this.v, 1 - Math.exp(-dt * (ich ? 3.2 : 1.5))), u); if (!isFinite(this.v[0])) this.v = V.tangent([.3, .8, .5], u); const kopf = V.mad(m.pos, u, .2 * m.s), hafen = !m.frei && (m.spur || m.wartet) && L.ports.find(h => V.dist(m.pos, h.mitte) < 1.9), warte = !ich && !m.frei && !hafen; { /* Wer sitzt oder plaudert, den zeigt die Kamera gemächlich von schräg vorn */ const z = !warte ? 0 : m.sitzt ? 2.35 : m.mit && m.wait > 0 ? 1.15 : 0; SM.feder(this.seite ||= { p: [0], v: [0] }, [z], .9, dt); if (schnitt) this.seite = null; }
      const f = dreh(this.v, u, this.yaw + (this.seite?.p[0] || 0), ich ? this.pitch : -.27 + this.pitch * .8); this.blickF = this.v;
      if (ich) { const wipp = m.geht ? Math.sin(SM.now * 7) * .006 : 0, e = V.mad(V.mad(kopf, u, .02 + wipp), this.v, .04); weich({ eye: e, at: V.add(e, f), up: u, fov: 1.15, near: .02, far: 1500, ao: .4, dist: 6 }, 22); }
      else if (hafen) { const T = this.terminal(hafen, m.pos); weich({ ...T, up: u, fov: .95, near: .03, far: 1500, ao: .5, dist: 6 }, 3); }
      else { const a = V.mad(kopf, u, .08), g = this.weiche(a, f, u, dreh); let e = this.ueberHang(a, this.frei(a, V.mad(a, g, -this.weit)), u); const min = P.R + P.height(V.norm(e), P.nearest(e)) + .14; if (V.len(e) < min) e = V.mul(V.norm(e), min); weich({ eye: e, at: V.mad(V.mad(kopf, u, -.05), this.v, .15 * Math.cos(this.seite?.p[0] || 0)), up: u, fov: .95, near: .03, far: 1500, ao: .5, dist: 6 }, m.frei ? 12 : 6); G.blick.figur = [...V.mad(m.pos, u, .15 * m.s), 1]; }
    }
    { /* Kurz vor Haustür und Einstieg dunkelt das Bild ab, damit der Wechsel nicht hart ist */ const s = m.spur, r = m.r; let rest = 9; if (s && (s.tuer || ich && m.einstieg)) rest = (s.len[s.len.length - 1] - s.s) / s.v; else if (Q && r && !r.tu && r.q && r.i >= r.q.length && m.phase !== 'abend' && m.phase !== 'schlaf') rest = Math.hypot(r.x - Q.tuer.x, r.z - Q.tuer.z) / .42; if (s && ich && m.einstieg) rest = Math.max(0, rest - .62); /* dunkel, bevor man durch die Bordwand geht */ rest /= this.tempo; if (s && ich && s.ausstieg && s.s < .3) rest = 0; if (rest < .4) this.zu = Math.max(this.zu || 0, 1 - rest / .4); else this.zu = 0; if (this.zu) this.blende = Math.max(this.blende || 0, this.zu); }
    if (this.blende > 0 && !schnitt && !this.zu) this.blende = Math.max(0, this.blende - Math.min(dt, .1) * 1.6); this.$('#schnitt').style.opacity = smooth(0, 1, this.blende || 0).toFixed(3); this.$('#lid').style.opacity = (1 - clamp(wach)) * .94; this.anzeige(); this.toene(dt);
  }
  /** Sonnenstand nach der Uhr des Mooslings: Wer aufsteht, sieht den Morgen */
  licht(dt) {
    const m = this.m, u = m.wo === 'schiff' && m.schiff ? m.schiff.h.up : m.pos ? V.norm(m.pos) : this.L.p.cells[m.from].dir, a = (m.h - 6) / 12 * Math.PI, O = V.tangent([.35, .12, .93], u), N = V.cross(u, O), hoch = Math.sin(a), z = V.norm(V.add(V.mul(O, Math.cos(a)), V.add(V.mul(u, hoch * (hoch > 0 ? .9 : .6) + .06), V.mul(N, .45)))); const w = this.welt === this.L; this.welt = this.L; this.star = this.star && w ? V.norm(V.lerp(this.star, z, 1 - Math.exp(-dt * (m.schiff?.t < 0 ? .2 : .9 + 1.6 * smooth(4, 1, SM.now - (this.neuB ?? -9)))))) : z; if (!isFinite(this.star[0])) this.star = z; return this.star;
  }
  /** Jede Eingabe holt die Leiste zurück; nach fünf stillen Sekunden tritt sie zurück */
  regung() { this.still = 0; if (this.leise) { this.leise = false; document.body.classList.remove('ruhig'); } }
  /** Alles, was man vom Begleiteten und seiner Umgebung hört */
  toene(dt) {
    const m = this.m, L = this.L, C = L.c, A = this.G.audio; if (!m) return; const [x, y] = this.richtung(); this.still = (this.still || 0) + dt; if (x || y || !this.$('#ziele').hidden || document.querySelector('dialog[open]')) this.regung(); if (this.still > 5 && !this.leise) { this.leise = true; document.body.classList.add('ruhig'); }
    const c = m.wo === 'drin' ? m.c : m.frei?.c ?? m.to ?? m.from, r = m.r, alt = this.tonAlt?.m === m ? this.tonAlt : null, n = Math.floor((m.gangphase || 0) / Math.PI), tut = r?.tu ? r.p : null, neu = this.tonAlt = { m, n, wo: m.wo, tut, ding: alt?.ding ?? 1, plausch: alt?.plausch ?? .5 };
    if (alt && n !== alt.n && m.geht && !m.frei?.luft && !r?.hoch && m.wo !== 'schiff') A.schritt(m.wo === 'drin' ? 'holz' : L.ports.some(h => m.pos && V.dist(m.pos, h.mitte) < .95) ? 'stein' : { 1: 'weg', 2: 'weg', 3: 'steg', 4: 'stein', 5: 'stein' }[C.path[c]] || 'wiese');
    if (alt && alt.wo !== m.wo && m.wo !== 'weg' && alt.wo !== 'schiff' && m.wo !== 'schiff') A.tuer(m.wo === 'drin');
    if (tut) { if (tut !== alt?.tut) neu.ding = .6; if ((neu.ding -= dt) <= 0) { neu.ding = 3.5 + Math.random() * 4; const s = tut.text || '', art = tut.id === 'bett' ? m.phase === 'schlaf' || r.liegt ? 'schlaf' : '' : /klavier/i.test(s) ? 'klavier' : /gieß/.test(s) ? 'giessen' : /hämmer|schraub|bastel|werk/.test(s) ? 'haemmern' : /schreib|tipp/.test(s) ? 'tippen' : tut.id === 'lesen' || tut.ding === 'buch' ? 'blaettern' : tut.id === 'kueche' || /koch|rühr|back|knet/.test(s) ? 'kochen' : tut.id === 'bad' ? 'wasser' : ''; if (art) A.ding(art); } }
    if (m.wo === 'draussen' && m.mit && m.wait > 0 && (neu.plausch -= dt) <= 0) { neu.plausch = 1.8 + Math.random() * 3; A.plauder(hash(Math.random() < .5 ? m.id : m.mit.id, 5)); }
    const S = m.schiff, t = S?.t ?? 0, fern = m.wo !== 'schiff' ? 0 : t < 0 ? 1 - smooth(-3, 0, t) : smooth(19, 25, t); A.faehre(m.wo !== 'schiff' ? 0 : t < 0 ? .4 : t < 8 ? mix(.55, .12, smooth(5, 8, t)) : t < 16 ? .1 : mix(mix(.15, .85, smooth(16, 19, t)), .4, smooth(24, 30, t)));
    A.umgebung({ nacht: m.h > 12 ? smooth(18, 20.5, m.h) : 1 - smooth(5, 7, m.h), wasser: C.pond(c) ? 1 : L.p.cells[c]?.nb.some(q => C.pond(q)) ? .7 : 0, drinnen: m.wo === 'drin' || m.wo === 'schiff', all: fern, wind: [.35, .1, .6, .4][L.p.themeId] ?? .3 });
  }
  anzeige() {
    const m = this.m, L = this.L, s = (id, t) => { if (this.text[id] !== t) { this.text[id] = t; this.$(id).textContent = t; } }, min = Math.floor(m.h * 12) * 5; if (L.kleid(m) !== this.bildKleid) this.zeichneBild(); s('#pov-uhr', `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    const a = this.aktion(); s('#pov-tut', this.steuern ? m.frei ? 'hört auf dich' : m.wo === 'schiff' || m.wartet || m.phase === 'reise' ? L.tut(m) : 'gleich übernimmst du' : L.tut(m)); s('#pov-tun-text', a?.text || ''); const b = this.$('#pov-tun'); if (b.hidden === !!a) b.hidden = !a; { const z = this.$('#ziele'); if (!z.hidden && a?.hafen !== this.zielHafen) z.hidden = true; }
    if (m.wo === 'drin' && L.raum && L.raum.art === 'wohnung' && !this.warZuhause) { this.warZuhause = true; this.api.entdeckt('zuhause'); } if (m.phase === 'schlaf' && m.r?.tu && !this.warSchlaf) { this.warSchlaf = true; this.api.entdeckt('feierabend'); }
  }
};
SM.TUN = { bett: 'Hinlegen', bad: 'Waschen', kueche: 'Kochen', tisch: 'Hinsetzen und essen', lesen: 'Lesen', fenster: 'Hinausschauen', pflanze: 'Blumen gießen' };
/** Kleines Porträt für Anzeige und Liste */
/** Kleines Porträt mit den Merkmalen der Figur: Blattform, Schal, Wangen und, wenn sie gerade arbeitet, die Kopfbedeckung */
SM.moosBild = (c, m, kleid = 0) => {
  const f = k => `rgb(${c.map(x => Math.round(clamp(x * k) * 255)).join()})`, w = m ? SM.wesen(m) : { blatt: 0, schal: 0, muster: 0, wangen: 0, breit: 4, hoch: 4 }, K = SM.KLEIDUNG[kleid], hat = n => !!K?.teile.includes(n), hub = K?.hub ? { koch: 7, sternhut: 11 }[K.teile[0]] || 3 : 0;
  const g = '#6fbf86', d = '#4f9c79', stiel = `<path d="M24 12.500V7" stroke="${d}" stroke-width="1.700" fill="none"/>`, paar = (y, k) => `<path d="M24 ${y}c-${2 * k}-${5 * k}-${7 * k}-${5 * k}-${9 * k}-${4 * k} ${k} ${4 * k} ${5 * k} ${6 * k} ${9 * k} ${4 * k}ZM24 ${y}c${2 * k}-${5 * k} ${7 * k}-${5 * k} ${9 * k}-${4 * k}-${k} ${4 * k}-${5 * k} ${6 * k}-${9 * k} ${4 * k}Z" fill="${g}" stroke="${d}"/>`;
  const oben = [stiel + paar(8, 1), stiel + paar(10, .8) + paar(5.5, .6), stiel + '<path d="M24 0c4 3 4 7 0 8.500-4-1.500-4-5.500 0-8.500Z" fill="#f4a3bd"/>', stiel + [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${(24 + Math.cos(i * TAU / 6) * 3.3).toFixed(1)}" cy="${(5 + Math.sin(i * TAU / 6) * 3.3).toFixed(1)}" r="2" fill="#fbe9e4"/>`).join('') + '<circle cx="24" cy="5" r="1.900" fill="#f0c46a"/>', `<path d="M24 12.500V1M24 10l-5-3M24 10l5-3M24 7l-4.500-3M24 7l4.500-3M24 4l-3-2.500M24 4l3-2.500" stroke="${g}" stroke-width="1.800" stroke-linecap="round" fill="none"/>`, '<path d="M22.500 12.500V7h3v5.500Z" fill="#f6eedf"/><path d="M17.500 7.500c0-9 13-9 13 0Z" fill="#e8655c"/><circle cx="22" cy="4" r="1" fill="#f6eedf"/><circle cx="26.500" cy="5" r="1" fill="#f6eedf"/>'][w.blatt];
  const S = SM.SCHALFARBEN[w.schal], cr = '#f6eedf', schal = `<path d="M10.500 33q13.500 5 27 0v4q-13.500 5-27 0Z" fill="${S}"/>` + ['', [14, 21, 28, 35].map(x => `<path d="M${x - 1.5} ${x < 18 || x > 32 ? 34.2 : 35.4}v4h3v-4Z" fill="${cr}"/>`).join(''), `<path d="M10.500 36q13.500 5 27 0" stroke="${cr}" stroke-width="1.300" fill="none"/>`, [13, 18.500, 24, 29.500, 35].map(x => `<circle cx="${x}" cy="${x < 16 || x > 32 ? 36 : 37}" r="1" fill="${cr}"/>`).join('')][w.muster];
  const wange = [15, 33].map(x => (w.wangen === 3 ? `<path d="M${x} 31l-2.300-2.300a1.300 1.300 0 0 1 2.300-1.200 1.300 1.300 0 0 1 2.300 1.200Z" fill="#f2a0b4"/>` : `<circle cx="${x}" cy="29" r="2" fill="${w.wangen === 2 ? '#ff9c86' : '#f2a0b4'}"/>`) + (w.wangen === 1 || w.wangen === 2 ? [-1.5, 0, 1.5].map(q => `<circle cx="${x + q}" cy="${26 - Math.abs(q) * .3}" r=".500" fill="#a8674f"/>`).join('') : '')).join('');
  const h = K?.hut || '#fff', kopf = (hat('koch') ? '<path d="M15 16v-5c-5-5 1-9 4-7 2-3 8-3 10 0 3-2 9 2 4 7v5Z" fill="#fff" stroke="#d9d3c6" stroke-width=".700"/>' : '') + (hat('stroh') ? '<ellipse cx="24" cy="16" rx="16" ry="2.800" fill="#efcf86"/><path d="M16 15.500c0-9 16-9 16 0Z" fill="#efcf86"/><path d="M16 15.500q8 2 16 0v-2q-8 2-16 0Z" fill="#d9584f"/>' : '') + (hat('schirm') ? `<path d="M13 15c-3-7 25-7 22 0Z" fill="${h}"/><path d="M15 15h18q-1 4-9 4t-9-4Z" fill="#39375c"/>` : '') + (hat('barett') ? `<ellipse cx="22.500" cy="13" rx="12.500" ry="4.200" fill="${h}" transform="rotate(-7 23 13)"/>` : '') + (hat('tuch') ? `<path d="M13.500 18q10.500-3.500 21 0l-1.500-3.500q-9-3-18 0Z" fill="${h}"/>` : '') + (hat('sternhut') ? '<path d="M15 16 24 0l9 16Z" fill="#4a4a9a"/><ellipse cx="24" cy="16" rx="13" ry="2.200" fill="#4a4a9a"/><circle cx="23" cy="11" r="1.100" fill="#f0c46a"/><circle cx="27" cy="13.500" r=".800" fill="#f0c46a"/>' : '') + (hat('hoerer') ? '<path d="M11 25C10 7 38 7 37 25" stroke="#4d4a78" stroke-width="1.800" fill="none"/><rect x="9" y="21" width="3.500" height="8" rx="1.700" fill="#ff6b62"/><rect x="35.500" y="21" width="3.500" height="8" rx="1.700" fill="#ff6b62"/>' : '') + (hat('schutz') ? '<path d="M12.500 18h23" stroke="#7a5a5e" stroke-width="2"/><circle cx="20" cy="17.500" r="3" fill="#8ad8e8" stroke="#f0c46a"/><circle cx="28" cy="17.500" r="3" fill="#8ad8e8" stroke="#f0c46a"/>' : ''), brille = hat('brille') ? '<g fill="none" stroke="#d9a441" stroke-width="1.100"><circle cx="19" cy="25" r="3.700"/><circle cx="29" cy="25" r="3.700"/><path d="M22.700 25h2.600"/></g>' : '';
  const sx = mix(.92, 1.08, w.breit / 7).toFixed(3), sy = mix(.95, 1.04, w.hoch / 7).toFixed(3);
  return `<svg viewBox="0 ${-3 - hub} 48 ${50 + hub}" aria-hidden="true"><g transform="translate(24 45) scale(${sx} ${sy}) translate(-24 -45)"><g transform="translate(0 ${-hub})">${oben}</g><path d="M24 11c9 0 14 10 14 20 0 9-5 13-14 13s-14-4-14-13c0-10 5-20 14-20Z" fill="${f(1)}"/>${schal}<circle cx="19" cy="25" r="2.300" fill="#39375c"/><circle cx="29" cy="25" r="2.300" fill="#39375c"/><circle cx="18.300" cy="24.200" r=".700" fill="#fff"/><circle cx="28.300" cy="24.200" r=".700" fill="#fff"/><path d="M22.300 28.200q1.700 1.700 3.400 0" stroke="#39375c" stroke-width=".900" stroke-linecap="round" fill="none"/>${wange}${brille}${kopf}</g></svg>`;
};
