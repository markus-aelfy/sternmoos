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
SM.DICK = { tree: .06, pine: .09, shroom: .1, bush: .15, rock: .2, crystal: .18, lantern: .03, bench: .14, laundry: .16, scope: .1, capsule: .56, parasol: .16, hive: .12, fountain: .46, statue: .2, maypole: .16, signpost: .03, geode: .5, topiary: .1, bigtree: .26, dragon: .4, sheep: .15, scare: .06, stump: .1 };
/** Strecke in Schrittphase: so passen die Beine zum zurückgelegten Weg */
SM.SCHRITT = 21;

Object.assign(SM.Life.prototype, {
  /** Gehpunkt der Figur: folgt dem gedachten Weg weich, daraus entstehen Tempo, Schritte und Blickrichtung */
  lauf(m, p, up, w, dt) {
    let o = m.lauf; if (!o || V.dist(o.p, p) > 1.1) o = m.lauf = { p: [...p], v: [0, 0, 0] }; else if (dt > 0) SM.feder(o, p, w, dt);
    this.schritt(m, V.len(o.v), dt); return [...o.p];
  },
  /** Schrittphase und Stärke des Gehens aus der Geschwindigkeit */
  schritt(m, tempo, dt) { m.gp = ((m.gp || 0) + tempo * dt * SM.SCHRITT) % (TAU * 8); m.gang = mix(m.gang || 0, smooth(.04, .28, tempo), 1 - Math.exp(-dt * 12)); m.geht = m.gang > .25; },
  /** Merkt sich je Zelle, worum man herumgehen muss */
  merkeHindernisse(by) {
    const H = this.hindernisse = new Map(); for (const t in SM.DICK) for (const d of by[t] || []) { const c = d.cell; if (!H.has(c)) H.set(c, []); H.get(c).push({ p: d.p, r: SM.DICK[t] * (d.s || 1) }); }
    this.nahbei = new Map();
  },
  /** Hindernisse in einer Zelle und ringsum */
  umher(c) { let L = this.nahbei?.get(c); if (!L) { L = []; for (const q of [c, ...this.p.cells[c].nb]) L.push(...(this.hindernisse?.get(q) || [])); this.nahbei?.set(c, L); } return L; },
  /** Wer sich zu nahe kommt, macht einander Platz; um Bäume und Laternen geht man herum */
  beiseite(m, p, up) {
    let x = 0, y = 0, z = 0; if (m.from !== m.to) { /* Bogen um Hindernisse: die Seite steht für die ganze Strecke fest, damit niemand hin und her springt */
      const A = this.spot(m, m.from), B = this.spot(m, m.to), dir = V.tangent(V.sub(B, A), up), S = V.cross(dir, up), da = Math.max(1, V.len(p)); for (const o of this.umher(m.from)) { const q = V.sub(o.p, p), l = V.dot(q, dir), R = o.r + .11, nah = R + .32; if (Math.abs(l) > nah) continue; const quer = V.dot(V.sub(o.p, V.mul(A, da)), S), alt = m.seite?.get(o), b = Math.abs(quer) < .08 && alt ? alt * .001 : quer; if (Math.abs(b) >= R) continue; const s = b >= 0 ? -1 : 1; (m.seite ||= new Map()).set(o, -s); const k = s * (R - Math.abs(b)) * smooth(nah, R * .35, Math.abs(l)); x += S[0] * k; y += S[1] * k; z += S[2] * k; }
    } else m.seite = null;
    for (const n of this.folk) { if (n === m || n.wo !== 'draussen' || !n.lauf || n.wartet || n.sitzt) continue; const q = n.lauf.p, a = p[0] - q[0], b = p[1] - q[1], c = p[2] - q[2], l = Math.hypot(a, b, c); if (l > .3 || l < 1e-4) continue; const k = (1 - l / .3) * .16 / l; x += a * k; y += b * k; z += c * k; }
    const h = x * up[0] + y * up[1] + z * up[2]; x -= up[0] * h; y -= up[1] * h; z -= up[2] * h; const l = Math.hypot(x, y, z), g = l > .55 ? .55 / l : 1; return [p[0] + x * g, p[1] + y * g, p[2] + z * g];
  },
  /** Haltung für das Modell: [Schrittphase, Gehstärke, Geste, Stärke der Geste]. Gesten wechseln nur über die Ruhehaltung. */
  geste(m, nr, dt) {
    const g = m.g ||= { nr: 0, s: 0 }; if (g.nr !== nr) { g.s -= dt * 5; if (g.s <= 0) { g.nr = nr; g.s = 0; } } else if (nr) g.s = Math.min(1, g.s + dt * 3.5); return [m.gp || 0, m.gang || 0, g.nr, smooth(0, 1, g.s)];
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
});
