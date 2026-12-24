/* Sternmoos – weiche Bewegung: Federn, mit denen Figuren und Kamera ihren Zielen folgen, statt zu springen */
'use strict';

/** Kritisch gedämpfte Feder, exakt gerechnet: läuft weich an, schwingt nie über und bleibt bei jeder Bildrate gleich. o = {p, v}; w: Härte (Nachlauf etwa 2/w Sekunden) */
SM.feder = (o, ziel, w, dt) => {
  const e = Math.exp(-w * dt), p = o.p, v = o.v;
  for (let i = 0; i < p.length; i++) { const x = p[i] - ziel[i], a = v[i] + w * x; p[i] = ziel[i] + (x + a * dt) * e; v[i] = (v[i] - w * a * dt) * e; }
  return o;
};
/** Dieselbe Feder für eine Blickrichtung f (senkrecht zu up): dreht auf kürzestem Weg um die Hochachse. o.d: Drehgeschwindigkeit, max: höchstens so schnell */
SM.drehe = (o, f, soll, up, w, dt, max = 9) => {
  f = V.tangent(f, up); const g = V.tangent(soll, up), a = Math.atan2(V.dot(V.cross(f, g), up), V.dot(f, g)); if (!isFinite(a)) { o.d = 0; return isFinite(f[0]) ? f : g; }
  /* Wer sich fast genau umdreht, bleibt bei der einmal gewählten Seite */
  const ziel = Math.abs(a) > 2.6 && o.d && Math.sign(o.d) !== Math.sign(a) ? a + Math.sign(o.d) * TAU : a, q = { p: [-ziel], v: [o.d || 0] }; SM.feder(q, [0], w, dt);
  let s = q.p[0] + ziel; const grenze = max * dt; if (Math.abs(s) > grenze) { s = Math.sign(s) * grenze; q.v[0] = Math.sign(s) * max; } o.d = q.v[0]; return V.tangent(V.rot(f, up, s), up);
};
/** So dick sind Dinge auf Bodenhöhe, um die Mooslinge herumgehen */
SM.DICK = { tree: .06, pine: .09, shroom: .1, bush: .15, rock: .2, crystal: .18, lantern: .03, bench: .14, laundry: .16, scope: .1, capsule: .56, parasol: .16, hive: .12, fountain: .46, statue: .2, maypole: .16, signpost: .03, geode: .5, topiary: .1, bigtree: .26, dragon: .4, sheep: .15, scare: .06, stump: .1, veg: .1, vogelhaus: .03 };

/* Kleine Zeichen, die aufsteigen, und die Decke fürs Bett */
Object.assign(SM.props, {
  zzz(m) { const c = hex('#cfe0ff'); m.box([0, .045, 0], [.07, .016, .014], c, MAT.GLOW); m.box([0, -.035, 0], [.07, .016, .014], c, MAT.GLOW); m.rod([.026, .04, 0], [-.026, -.03, 0], .009, .009, c, MAT.GLOW, 5); },
  note(m) { tint(m, () => { m.ball([-.02, -.035, 0], .02, C.white, MAT.GLOW, { sy: .75, seg: 8, rings: 5 }); m.rod([-.002, -.034, 0], [-.002, .05, 0], .0055, .0055, C.white, MAT.GLOW, 5); m.rod([-.002, .048, 0], [.032, .022, 0], .008, .004, C.white, MAT.GLOW, 5); }); },
  blase(m) { const w = hex('#fffaf0'); m.ball([0, .03, 0], .062, w, MAT.GLOW, { sy: .7, seg: 14, rings: 8, sz: .45 }); m.ball([-.035, -.022, 0], .016, w, MAT.GLOW, { seg: 8, rings: 5, sz: .5 }); tint(m, () => { for (const x of [-.026, 0, .026]) m.ball([x, .03, .026], .0095, C.white, 0, { seg: 8, rings: 5 }); }); },
  /** Liegt über dem schlafenden Moosling; y zeigt zum Kopf, z nach oben */
  decke(m) { const P = [[.02, -.058], [.085, -.05], [.116, -.02], [.128, .025], [.131, .07], [.129, .118]], h = hex('#f6eedf'); m.sway = 0; tint(m, () => m.lathe(P, 22, [C.white, [.86, .86, .9], C.white, [.86, .86, .9], C.white], 0, { sz: .78 })); m.lathe([[.131, .114], [.142, .118], [.145, .132], [.141, .146], [.128, .15]], 22, h, 0, { sz: .78 }); },
});
SM.PROP_NAMES.push('zzz', 'note', 'blase', 'decke'); SM.MOVING.push('zzz', 'note', 'blase', 'decke'); for (const n of ['zzz', 'note', 'blase', 'decke']) SM.DRIN.add(n);

Object.assign(SM.Life.prototype, {
  /** Lässt ein Zeichen über einer Figur aufsteigen */
  zeichen(art, p, up, o = {}) { this.sparks.push({ art, p: V.mad(p, up, o.h ?? .36), v: V.mul(up, o.v ?? .1), t: 0, d: o.d ?? 2.6, s: o.s ?? 1, col: o.col, w: Math.random() * TAU }); },
  /** Was jemand gerade von sich gibt: Z beim Schlafen, Noten beim Musizieren, Blasen beim Plaudern */
  laute(m, dt) {
    m.laut = (m.laut ?? Math.random() * 2) - dt; if (m.laut > 0) return; const Y = m.auf || V.norm(m.pos), p = m.r?.tu ? m.r.p : null;
    if (m.wo === 'drin' && p?.pose === 'liegen' && m.phase === 'schlaf') { const Q = this.raum; if (!Q) return; m.laut = 1.5 + Math.random() * .5; this.zeichen('zzz', V.mad(m.pos, Y, .2), Q.Y, { h: .12, v: .085, d: 3, s: .75 + Math.random() * .4 }); }
    else if (m.wo === 'drin' && p && /klavier|geige|trommel|noten|harfe|spieluhr/.test(p.id)) { m.laut = .7 + Math.random() * .7; this.zeichen('note', m.pos, Y, { v: .13, d: 2, col: this.bunt() }); }
    else if (m.mit && m.wait > .8) { m.laut = 1.2 + Math.random() * .8; if (m.g?.nr === 5) this.zeichen('blase', m.pos, Y, { h: .42, v: .035, d: 1.5, col: this.bunt() }); }
    else m.laut = .6;
  },
  bunt() { return hex(['#ff9d8a', '#ffd08a', '#9ff0d0', '#a9c8ff', '#d9b8ff'][Math.floor(Math.random() * 5)]); },
  /** Gehpunkt der Figur: folgt dem gedachten Weg weich, daraus entstehen Tempo, Schritte und Blickrichtung */
  lauf(m, p, up, w, dt) {
    let o = m.lauf; if (!o || V.dist(o.p, p) > 1.1) o = m.lauf = { p: [...p], v: [0, 0, 0] }; else if (dt > 0) SM.feder(o, p, w, dt);
    this.schritt(m, V.len(o.v), dt); return [...o.p];
  },
  /** Schritte aus der Geschwindigkeit, siehe SM.laufen */
  schritt(m, tempo, dt) { if (dt > 0) SM.laufen(m, tempo * dt, dt); m.geht = (m.gang || 0) > .25; },
  /** Merkt sich je Zelle, worum man herumgehen muss */
  merkeHindernisse(by) {
    const H = this.hindernisse = new Map(); for (const t in SM.DICK) for (const d of by[t] || []) { const c = d.cell; if (!H.has(c)) H.set(c, []); H.get(c).push({ p: d.p, r: SM.DICK[t] * (d.s || 1) }); }
    this.nahbei = new Map();
  },
  /** Hindernisse in einer Zelle und ringsum */
  umher(c) { let L = this.nahbei?.get(c); if (!L) { L = []; for (const q of [c, ...this.p.cells[c].nb]) L.push(...(this.hindernisse?.get(q) || [])); this.nahbei?.set(c, L); } return L; },
  /** Wer sich zu nahe kommt, macht einander Platz; um Bäume und Laternen geht man herum */
  beiseite(m, p, up) {
    let x = 0, y = 0, z = 0; if (m.spur) m.seite = null; else if (m.from !== m.to) { /* Bogen um Hindernisse: die Seite steht für die ganze Strecke fest, damit niemand hin und her springt */
      const A = this.spot(m, m.from), B = this.spot(m, m.to), dir = V.tangent(V.sub(B, A), up), S = V.cross(dir, up), da = Math.max(1, V.len(p)); for (const o of this.umher(m.from)) { const q = V.sub(o.p, p), l = V.dot(q, dir), R = o.r + .11, nah = R + .32; if (Math.abs(l) > nah) continue; const quer = V.dot(V.sub(o.p, V.mul(A, da)), S), alt = m.seite?.get(o), b = Math.abs(quer) < .08 && alt ? alt * .001 : quer; if (Math.abs(b) >= R) continue; const s = b >= 0 ? -1 : 1; (m.seite ||= new Map()).set(o, -s); const k = s * (R - Math.abs(b)) * smooth(nah, R * .35, Math.abs(l)); x += S[0] * k; y += S[1] * k; z += S[2] * k; }
    } else m.seite = null;
    for (const n of this.folk) { if (n === m || n.wo !== 'draussen' || !n.lauf || n.sitzt) continue; const q = n.lauf.p, a = p[0] - q[0], b = p[1] - q[1], c = p[2] - q[2], l = Math.hypot(a, b, c); if (l > .3 || l < 1e-4) continue; const k = (1 - l / .3) * .16 / l; x += a * k; y += b * k; z += c * k; }
    const h = x * up[0] + y * up[1] + z * up[2]; x -= up[0] * h; y -= up[1] * h; z -= up[2] * h; const l = Math.hypot(x, y, z), g = l > .55 ? .55 / l : 1; return [p[0] + x * g, p[1] + y * g, p[2] + z * g];
  },
  /** Haltung für das Modell: [Schrittphase, Gehstärke, Geste, Stärke der Geste]. Gesten wechseln nur über die Ruhehaltung. ohne: ohne Rucksack */
  geste(m, nr, dt, ohne) {
    const g = m.g ||= { nr: 0, s: 0 }; if (g.nr !== nr) { g.s -= dt * 5; if (g.s <= 0) { g.nr = nr; g.s = 0; } } else if (nr) g.s = Math.min(1, g.s + dt * 3.5); return [m.gangphase || 0, m.gang || 0, g.nr + (ohne ? 10 : 0), smooth(0, 1, g.s)];
  },
  /** Dinge in der Hand wachsen weich hinein und wieder heraus. Liefert [Art, Größe] oder null */
  inHand(m, art, dt) { const h = m.hand ||= { art: null, s: 0 }; if (h.art !== art) { h.s -= dt * 5; if (h.s <= 0) { h.s = 0; h.art = art; } } else if (art) h.s = Math.min(1, h.s + dt * 4); return h.art && h.s > .02 ? [h.art, smooth(0, 1, h.s)] : null; },

  /* ================= Begegnungen ================= */
  /** Beim Spazieren bleibt man gern stehen und plaudert */
  begegnung(m) {
    if (m.phase !== 'bummel' || m.redet > SM.now || m === this.K.folge && m.frei) return false; const frei = x => x.wo === 'draussen' && !x.spur && !x.wartet && !x.frei && !x.mit && !x.sitzt && x.pos && !(x.redet > SM.now);
    const n = this.folk.find(x => x !== m && frei(x) && (x.phase === 'bummel' || x.phase === 'heim') && V.dist(x.pos, m.pos) < .9); if (!n || !frei(m) || this.r() < .3) return false;
    const t = 5 + this.r() * 5; for (const [a, b] of [[m, n], [n, m]]) { a.mit = b; a.wait = t; a.plausch = t; a.redet = SM.now + 25 + this.r() * 30; } return true;
  },
  /** Setzt sich auf eine freie Bank in der Nähe */
  hinsetzen(m) {
    if (m.phase !== 'bummel' || m.ruht > SM.now || !this.baenke?.length || m.mit) return false; const nb = this.p.cells[m.from].nb, b = this.baenke.find(b => (b.cell === m.from || nb.includes(b.cell)) && V.dist(b.p, m.pos) < 1.3 && !this.folk.some(x => x.sitzt === b || x.zurBank === b)); if (!b || this.r() < .25) return false;
    const sitz = V.add(V.mad(b.p, b.up, .172 * b.s), V.mul(b.f, .02 * b.s)), vor = V.mad(b.p, b.f, .2 * b.s), h = this.foot(V.norm(vor), b.cell, b.cell); m.ruht = SM.now + 50 + this.r() * 40; m.zurBank = b; m.to = m.from; m.t = 1;
    this.spur(m, [m.pos, V.mul(V.norm(vor), h)], () => { m.zurBank = null; m.sitzt = b; m.sitzplatz = sitz; m.ruhe = 9 + this.r() * 12; }, .5); return true;
  },
  aufstehen(m) { const b = m.sitzt; if (!b) return; m.sitzt = null; const v = V.norm(V.mad(b.p, b.f, .2 * b.s)); this.spur(m, [V.mul(v, this.foot(v, b.cell, b.cell)), this.punkt(m, m.from)], () => { }, .5); },

  /* ================= Tiere ================= */
  /** Schafe grasen: ein paar Schritte, stehen, umschauen */
  herde(L) { const alt = new Map((this.schafe || []).map(s => [s.d.key, s])); this.schafe = L.map(d => { const s = alt.get(d.key); if (s) { s.d = d; return s; } return { d, a: hash(d.cell, 3) * TAU, z: null, wait: hash(d.cell, 4) * 6, w: hash(d.cell, 5) * TAU, o: null }; }); },
  weiden(dt, time) {
    if (!this.schafe) return; this.R.setInstances('sheep', this.schafe.map(s => {
      const d = s.d, up = d.up, X = V.tangent(d.f, up), Y = V.cross(up, X), R = .17; s.o ||= { p: [0, 0], v: [0, 0], d: 0 }; s.f ||= X; s.wait -= dt; if (s.wait < 0) { s.a += 1.6 + Math.random() * 3; s.z = [Math.cos(s.a) * R * Math.random(), Math.sin(s.a) * R * Math.random()]; s.wait = 4 + Math.random() * 9; }
      const v0 = Math.hypot(...s.o.v); if (s.z) SM.feder(s.o, s.z, 1.5, dt); const v = Math.hypot(...s.o.v), q = V.mad(V.mad(d.p, X, s.o.p[0]), Y, s.o.p[1]), n = V.norm(q); if (v > .02) s.f = SM.drehe(s.o, s.f, V.add(V.mul(X, s.o.v[0]), V.mul(Y, s.o.v[1])), up, 4, dt, 3); s.w += v * dt * 60;
      const geh = smooth(.01, .06, v), nick = (1 - geh) * smooth(.2, .8, Math.sin(time * .5 + d.cell)) * (.13 + .03 * Math.sin(time * 5 + d.cell)); const S = V.cross(up, s.f); let U = V.norm(V.add(V.mad(up, S, Math.sin(s.w) * .07 * geh), V.mul(s.f, nick)));
      return { ...d, p: V.mad(V.mul(n, V.dot(d.p, n)), up, Math.abs(Math.sin(s.w)) * .02 * geh), up: U, f: V.tangent(s.f, U) };
    }));
  },
  /** Manchmal schwimmt draußen ein Sternenwal neben der Fähre her */
  sternenwal(W) {
    const m = this.K.folge, s = m?.schiff; if (!s || m.wo !== 'schiff' || !s.pose || s.t < 22 || s.fern) return; s.wal ??= Math.random() < .7 ? 1 : 0; if (!s.wal) return; const q = s.pose, u = (s.t - 22.5) / 9; if (u < 0 || u > 1) return;
    /* Er holt auf der Seite auf, zu der die Kamera gerade schaut */
    const S = V.mul(V.cross(q.lot, q.f), s === this.kabine ? 1 : -1), w = u * 8; if (u > .45 && !s.walGesehen) { s.walGesehen = true; this.beiWal?.(); } const p = V.add(V.mad(q.p, q.f, mix(-13, 6, smooth(-.15, 1.1, u))), V.add(V.mul(S, 4.4 - 1.5 * Math.sin(u * Math.PI)), V.mul(q.lot, .5 + Math.sin(w) * .45))), f = V.norm(V.mad(q.f, q.lot, Math.cos(w) * .24)); W.push({ p, up: V.tangent(q.lot, f), f, s: 1.9 * smooth(0, .1, u) * smooth(1, .9, u) });
  },
});
