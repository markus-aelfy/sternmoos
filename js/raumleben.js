/* Sternmoos – Leben in den Räumen: Feuer, Dampf, Uhren, Räder, Fische und was sich sonst bewegt, solange ein Zimmer offen ist.
   raum.js liefert dazu die Liste leben: Stellen (Feuer, Dampf, Fenster …) und herausgelöste Teile mit eigenem Netz. Hier werden daraus wenige Instanzen je Bild.
   Alle Bewegungen sind Funktionen der Zeit oder Federn, nichts springt. */
'use strict';

SM.LOSE = 26; // so viele eigene Netze darf ein Raum haben
(() => {
  const LOSE = Array.from({ length: SM.LOSE }, (_, i) => 'lose' + i), KLEIN = ['flamme', 'glutflamme', 'dampf', 'staubkorn', 'seifenblase', 'zeiger', 'fisch', 'tritt', 'hochtritt', 'tropfen'], HAND = ['laib', 'schieber', 'teekanne'], KABINE = ['mobile', 'pilotkopf', 'wackelmoos', 'staubkorn'], HOCH = .085;
  const tritt = h => m => { const c = hex('#c99a78'); m.lathe([[.052, 0], [.056, .006], [.05, h - .016], [.058, h - .012], [.061, h - .004], [.056, h], [0, h]], 16, [c, c, tone(c, .9), tone(c, 1.1), tone(c, 1.1), hex('#e3bd95')]); };
  /** eine Farbe je Netz: leuchtende Flächen nehmen keine Farbe von der Instanz an */
  const flamme = c => m => { m.sway = 90; m.lathe([[0, 0], [.1, .025], [.165, .1], [.175, .19], [.135, .3], [.075, .42], [.028, .53], [0, .58]], 10, hex(c), MAT.LAMP); m.sway = 0; };
  Object.assign(SM.props, {
    ...Object.fromEntries(LOSE.map(k => [k, () => { }])),
    flamme: flamme('#f7b53c'), glutflamme: flamme('#ff7d33'),
    /** eine geschwungene Schwade, an beiden Enden spitz */
    dampf(m) { const p = i => { const u = i / 9; return [Math.sin(u * 5.2) * .0085, u * .06, Math.cos(u * 3.4) * .004]; }, d = i => .0002 + .0048 * Math.sin(i / 9 * Math.PI) ** .7; for (let i = 0; i < 9; i++) m.rod(p(i), p(i + 1), d(i), d(i + 1), C.white, 0, 6); },
    staubkorn(m) { m.ball([0, 0, 0], .0021, hex('#fff1cf'), MAT.GLOW, { seg: 4, rings: 3 }); },
    seifenblase(m) { m.ball([0, 0, 0], .01, hex('#d6eefa'), MAT.METAL, { seg: 9, rings: 6 }); m.ball([-.0045, .0052, .0062], .0022, C.white, MAT.GLOW, { seg: 5, rings: 3 }); },
    /** eine Einheit lang, zeigt nach y */
    zeiger(m) { m.box([0, .42, 0], [.085, 1, .02], hex('#39375c'), 0, .008); },
    fisch(m) { tint(m, () => { m.ball([0, 0, 0], .0125, C.white, 0, { seg: 9, rings: 6, sx: 1.6, sz: .6 }); for (const n of [-1, 1]) { m.tri([-.015, 0, 0], [-.032, .012, 0], [-.032, -.012, 0], [0, 0, n], [0, 0, n], [0, 0, n], [.86, .86, .86]); m.tri([.004, .008, 0], [-.009, .0185, 0], [-.011, .007, 0], [0, 0, n], [0, 0, n], [0, 0, n], [.86, .86, .86]); } }); for (const n of [-1, 1]) m.ball([.012, .003, n * .006], .0025, hex('#39375c'), 0, { seg: 5, rings: 3 }); },
    tritt: tritt(.045), hochtritt: tritt(HOCH),
    tropfen(m) { tint(m, () => m.lathe([[0, -.004], [.0034, -.0015], [.003, .0015], [0, .0068]], 6, C.white)); },
    /* Handdinge für Backstube und Teeküche: Ursprung = Griff, +Z vom Moosling weg */
    laib(m) { m.ball([0, 0, 0], .032, hex('#c98a4f'), 0, { seg: 14, rings: 8, sy: .62, sx: 1.18 }); for (const x of [-.014, .002, .018]) m.box([x, .0185 - x * x * 12, 0], [.004, .003, .03], hex('#f0d5a4'), 0, .001); },
    schieber(m) { m.rod([0, 0, -.05], [0, 0, .045], .0055, .005, hex('#d9b48a'), 0, 7); m.push([0, 0, .078], [1, 0, 0], [0, 0, -1], [0, 1, 0]); m.plate(pillShape(.07, .082), -.004, .002, hex('#e3bd95')); m.pop(); for (const x of [-.017, .017]) { m.ball([x, .011, .078], .017, hex('#c98a4f'), 0, { seg: 10, rings: 6, sy: .7, sz: 1.35 }); m.box([x, .0225, .078], [.004, .003, .026], hex('#f0d5a4'), 0, .001); } },
    teekanne(m) { const c = hex('#d9825f'), h = hex('#f3e7d3'); m.push([0, -.03, .01], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.lathe([[0, -.024], [.02, -.024], [.03, -.012], [.031, .002], [.022, .018], [.012, .021], [0, .022]], 16, [c, c, h, c, c, c]); m.ball([0, .026, 0], .006, h, 0, { seg: 8, rings: 5 }); m.rod([0, -.008, .024], [0, .014, .05], .008, .005, c, 0, 8); m.push([0, .014, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]).torus(.026, .0036, h, 0, 14, 6, 0, Math.PI).pop(); m.pop(); },
  });
  SM.DINGE.push(...HAND);
  const ALLE = [...LOSE, ...KLEIN, ...HAND]; SM.PROP_NAMES.push(...ALLE); SM.MOVING.push(...ALLE); for (const k of [...ALLE, ...KABINE]) SM.DRIN.add(k);

  /** Wo am Ding die Spitze sitzt und in welche Richtung es im eigenen Rahmen zeigt: [Länge bis zur Spitze, y, z] */
  const SPITZE = { schieber: [.078, 0, 1], loeffel: [.066, .75, .66], pinsel: [.07, .55, .83], werkzeug: [.045, 1, 0], schere: [.056, .35, .94], feder: [.05, -.78, .62] };
  /** Tülle der Kannen im eigenen Rahmen: [y, z] */
  const TUELLE = { kanne: [-.017, .076], teekanne: [-.015, .062] }, WASSER = hex('#8fd3ee'), TEE = hex('#d99a55');
  const bruch = x => x - Math.floor(x), puls = u => Math.sin(u * Math.PI);
  let kabine = false, raum = null, voll = [], G = [], besetzt = new Set(), werk = new Set();

  /** Weicher Übergang 0..1, je Teil eine eigene Feder */
  const weich = (e, ziel, w, dt) => { const o = e.g ||= { p: [0], v: [0] }; if (dt > 0) SM.feder(o, [ziel], w, dt); return o.p[0]; };
  const um = (e, achse, a) => { const A = [e.X, e.Y, e.Z][achse]; return { up: achse === 1 ? e.Y : V.rot(e.Y, A, a), f: achse === 2 ? e.Z : V.rot(e.Z, A, a) }; };
  const punkt = (e, x, y, z) => { const s = e.s; return [e.p[0] + (e.X[0] * x + e.Y[0] * y + e.Z[0] * z) * s, e.p[1] + (e.X[1] * x + e.Y[1] * y + e.Z[1] * z) * s, e.p[2] + (e.X[2] * x + e.Y[2] * y + e.Z[2] * z) * s]; };

  /** Was jede Art je Bild tut: e = Eintrag, t = Zeit, dt, k = Nummer im Raum, an = jemand arbeitet hier. by sammelt die Instanzen */
  const TUN = {
    feuer(e, t, dt, k, an, by) { const s = e.g * e.s * (1 + .13 * Math.sin(t * 6.1 + k * 2.1) + .08 * Math.sin(t * 9.7 + k)), a = .13 * Math.sin(t * 2.6 + k * 1.7), b = .07 * Math.sin(t * 3.4 + k); by[e.gelb ? 'flamme' : 'glutflamme'].push({ p: e.p, up: V.norm(V.add(V.mad(e.Y, e.X, a), V.mul(e.Z, b))), f: e.Z, s }); },
    dampf(e, t, dt, k, an, by) {
      const g = e.nur ? weich(e.o ||= {}, an ? 1 : 0, 3, dt) : 1; if (g < .02) return;
      for (let i = 0; i < 3; i++) { const u = bruch(t * .19 + i / 3 + k * .37), a = i * 2.1 + k + t * .55, b = i * 2.4; by.dampf.push({ p: punkt(e, Math.cos(b) * .009 * e.g, (u * .05 - .004) * e.g, Math.sin(b) * .009 * e.g), up: e.Y, f: V.rot(e.Z, e.Y, a), s: e.s * e.g * g * puls(u) ** .7 }); }
    },
    uhr(e, t, dt, k, an, by, h) { for (const [a, l, z] of [[h / 12, .42, 0], [h, .66, .0016]]) { const w = a * TAU; by.zeiger.push({ p: punkt(e, 0, 0, z), up: V.add(V.mul(e.X, Math.sin(w)), V.mul(e.Y, Math.cos(w))), f: e.Z, s: e.r * l * e.s }); } },
    pendel(e, t) { return um(e, 2, Math.sin(t * Math.PI) * .17); },
    dreh(e, t, dt, k, an) { const v = weich(e, an ? e.v : e.immer || 0, 1.8, dt); e.w = ((e.w || 0) + v * dt) % TAU; return um(e, e.achse, e.w); },
    /** Gleitet bei der Arbeit hin und her, roll: Halbmesser einer Walze längs x */
    gleit(e, t, dt, k, an) { const g = weich(e, an ? 1 : 0, 3, dt), s = Math.sin(t * e.v), q = e.roll ? um(e, 0, g * s * e.weg[2] / e.roll) : { up: e.Y, f: e.Z }; q.p = punkt(e, e.weg[0] * g * s, 0, e.weg[2] * g * (e.roll ? s : Math.sin(t * e.v * 2.3))); return q; },
    /** Der Stuhl rollt auf seinen Kufen: Drehung um den Bogenmittelpunkt, der dabei mitwandert */
    schaukel(e, t, dt, k, an) { e.a = weich(e, an ? .075 : 0, 1.6, dt) * Math.sin(t * 2.1); const q = um(e, 0, e.a); q.p = V.mad(e.p, e.Z, .288 * e.a * e.s); return q; },
    zug(e, t, dt, k, an) {
      const B = e.bahn; if (e.lok) { B.v = weich(e, an ? .26 : .07, 1.2, dt); B.w += B.v * dt; } const pt = s => { s = bruch(s / B.l) * B.n; const i = Math.floor(s), a = B.L[i], b = B.L[(i + 1) % B.n]; return [mix(a[0], b[0], s - i), mix(a[1], b[1], s - i)]; }, s = B.w - e.nr * .05, a = pt(s - .012), b = pt(s + .012), c = pt(s), T = V.norm(V.add(V.mul(e.X, b[0] - a[0]), V.mul(e.Z, b[1] - a[1])));
      return { p: punkt(e, c[0], e.y, e.z + c[1]), up: e.Y, f: V.cross(T, e.Y) };
    },
    fisch(e, t, dt, k, an, by) {
      const w = t * (.24 + e.nr * .05) + e.nr * 1.9 + e.x * 9, c = Math.cos(w), a = Math.PI * (.5 - .5 * Math.tanh(c * 3.2)), wedel = Math.sin(t * 5 + e.nr * 2) * .16; // Drehung nach vorn beim Wenden
      by.fisch.push({ p: punkt(e, e.b * Math.sin(w), Math.sin(t * .7 + e.nr) * .009, .012 * Math.sin(w * .7)), up: e.Y, f: V.rot(e.Z, e.Y, -a + wedel), s: e.s, col: e.col });
    },
    perlen(e, t, dt, k, an, by) { for (let i = 0; i < 4; i++) { const u = bruch(t * .3 + i / 4 + (i % 2) * .09); by.seifenblase.push({ p: punkt(e, Math.sin(u * 9 + i) * .004, u * e.h, 0), up: e.Y, f: e.Z, s: e.s * (.25 + .15 * u) * smooth(0, .1, u) * smooth(1, .93, u) }); } },
    blasen(e, t, dt, k, an, by) { const g = weich(e, an ? 1 : 0, 2, dt); if (g < .02) return; for (let i = 0; i < 8; i++) { const n = t * .19 + i / 8, u = bruch(n), z = Math.floor(n) * 8 + i, a = z * 2.4, r = e.b * (.3 + .7 * hash(z, 3)); by.seifenblase.push({ p: punkt(e, Math.cos(a) * r + Math.sin(t * .9 + i) * .012 * u, u * (.14 + .1 * hash(z, 4)), Math.sin(a) * r * .65 + Math.cos(t * .8 + i) * .01 * u), up: e.Y, f: e.Z, s: g * e.s * (.6 + .9 * hash(z, 5)) * smooth(0, .15, u) * smooth(1, .96, u) }); } },
    staub(e, t, dt, k, an, by, h) { const g = smooth(6.6, 8.2, h) * smooth(18.6, 17, h); if (g < .02) return; for (let i = 0; i < 7; i++) { const u = bruch(t * .045 + i / 7 + k * .13), z = .05 + .3 * bruch(i * .618 + k * .3); by.staubkorn.push({ p: punkt(e, (bruch(i * .73) - .5) * e.b * 1.1 + Math.sin(t * .4 + i * 2) * .02, (.5 - u) * e.h - z * .35 + Math.sin(t * .6 + i) * .008, z), up: e.Y, f: e.Z, s: g * puls(u) * (.7 + .3 * Math.sin(t * 1.1 + i * 1.7)) }); } },
    /** Tropfen von der Tülle ins Ziel */
    ziel(e, t, dt, k, an, by) { const g = e.guss; if (!g) return; e.guss = null; const s = smooth(.55, .9, g.g); if (s < .02) return; for (let i = 0; i < 5; i++) { const u = bruch(t * 2.1 + i / 5), p = V.lerp(g.p, e.p, u); by.tropfen.push({ p: V.mad(p, raum.Y, .016 * u * (1 - u) * 4 * .4 - .02 * u * u), up: raum.Y, f: e.Z, s: s * smooth(0, .1, u) * smooth(1, .85, u) * (e.tee ? .8 : 1), col: e.tee ? TEE : WASSER }); } },
    funken(e, t, dt, k, an, by, h, L) { if ((an || e.immer) && Math.random() < dt * e.rate) SM.raumleben.funken(L, e.p, e.Y, e.Z, 1, .55); },
  };

  /* ---------- Hauskatze: schläft im Korb oder auf dem Teppich, kommt zu Besuch, lässt sich kraulen. Gezeichnet wird sie wie die Katzen draußen (kleinleben.js) ---------- */
  const quer = (a, n) => V.mad(a, n, -V.dot(a, n)), KORB = .018, S = .7, flach = (x, z) => ({ x, z, f: [0, 1] }), weitab = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const neueKatze = Q => {
    const korb = G.find(e => e.art === 'katze'); if (!korb && (Q.art !== 'wohnung' || Q.ri < .24 || hash(Q.c, 381) > .55)) return null; let platz;
    if (korb) { const o = V.sub(korb.p, Q.w(0, 0, 0)); platz = { ...flach(V.dot(o, Q.X), V.dot(o, Q.Z)), korb: true }; } else { /* am Teppichrand, wo am wenigsten gegangen wird */ let b = -1; for (let i = 0; i < 24; i++) { const a = i * TAU / 24, x = Math.cos(a) * Q.ri, z = Math.sin(a) * Q.ri; let w = 9; for (const p of [Q.tuer, ...Q.plaetze]) { const l = Math.hypot(p.x, p.z) || 1; w = Math.min(w, Math.hypot(p.x / l * Q.ri - x, p.z / l * Q.ri - z)); } if (w > b) { b = w; platz = flach(x, z); } } }
    return { nr: 7, x: platz.x, z: platz.z, platz, art: 'schlaeft', rest: 5 + hash(Q.c, 382) * 6, besuch: 4, s: S, gr: 1, fell: SM.FELL[Math.floor(hash(Q.c, 383) * 4)], blick: { p: [0, 0], v: [0, 0] }, schau: [0, 0], schauT: 0, blinzel: 2, neig: { p: [0], v: [0] }, gang: 0, phase: 0, dreh: { d: 0 }, ort: null, f: null };
  };
  /** Freier Fleck neben jemandem, aber nicht in seinem Weg */
  const beiWem = (Q, r) => { const l = Math.hypot(r.x, r.z) || 1, R = Math.min(Q.ri + .02, Math.max(.12, l - .13)), a = Math.atan2(r.z, r.x); let best = null, bw = -9; for (const s of [-1, 1]) for (const w of [.19, .25]) { const b = a + s * w / R, q = flach(Math.cos(b) * R, Math.sin(b) * R); let g = 9; for (const p of Q.plaetze) if (weitab(p, r) > .05) g = Math.min(g, weitab(p, q)); if (g > bw) { bw = g; best = q; } } return best; };
  const hauskatze = (L, dt, time, Z) => {
    const Q = raum, k = Q.katze, m = L.K.folge, r = m?.r; if (!k || !m || !r || r.x === undefined) return; const kraulen = r.tu && r.p?.id === 'katze', nah = weitab(k, r), tut = (art, rest) => { k.art = art; k.rest = rest; };
    k.rest -= dt; k.besuch -= dt; const liebling = r.tu && r.p && r.p.pose !== 'liegen' && r.p.pose !== 'arbeiten';
    const los = ziel => { k.nach = ziel; k.weg = L.zimmerweg(k, ziel); tut('geht', 0); };
    if (k.art === 'schlaeft') { if (kraulen && k.platz.korb && k.daheim !== false) { k.gern = Math.min(1, (k.gern || 0) + dt); } else if (k.besuch < 0 && k.rest < 0 && m.phase !== 'schlaf' && r.tu && r.t < 4) tut('streckt', 1.8); }
    else if (k.art === 'streckt') { if (k.rest < 0) tut('steht', .5); }
    else if (k.art === 'steht') { if (k.rest < 0) { if (k.will === 'heim' || m.phase === 'schlaf' || !r.tu) { k.will = null; los(k.platz); } else { k.will = null; los(beiWem(Q, r)); } } }
    else if (k.art === 'geht') { const w = k.weg, vor = r.geht && nah < .24 && (r.x - k.x) * (k.fz?.[0] || 0) + (r.z - k.z) * (k.fz?.[1] || 0) > 0; if (vor) w.v = 0; else { w.v = Math.min(w.v + dt * .5, .2, .03 + (w.l - w.s) * 2.4); w.s = Math.min(w.l, w.s + w.v * dt); } let i = 1; while (i < w.S.length - 1 && w.S[i] < w.s) i++; const a = w.L[i - 1], b = w.L[i], u = clamp((w.s - w.S[i - 1]) / (w.S[i] - w.S[i - 1] || 1)), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; k.x = mix(a[0], b[0], u); k.z = mix(a[1], b[1], u); k.fz = [d[0] / l, d[1] / l]; if (w.l - w.s < .004) { if (k.nach === k.platz) { tut('schlaeft', 16 + Math.random() * 14); k.besuch = 14 + Math.random() * 16; } else tut('sitzt', 7 + Math.random() * 6); } }
    else if (k.art === 'sitzt') { /* bleibt, solange es gemütlich ist; wer weitergeht, wird noch einmal besucht oder die Katze geht heim */ if (nah > .5 && k.rest > 1.5) k.rest = 1.5; if (k.rest < 0) { if (liebling && nah < .4 && Math.random() < .6) { k.rest = 5; } else { k.will = nah < .5 || Math.random() < .5 ? 'heim' : null; tut('steht', .5); } } }
    if (!kraulen) k.gern = Math.max(0, (k.gern || 0) - dt * .6); const zuhaus = weitab(k, k.platz), y = Q.boden + .002 + (k.platz.korb ? KORB * smooth(.085, .03, zuhaus) : 0);
    /* wem sie im Weg sitzt, dem rückt sie zur Seite */
    let ax = 0, az = 0; if (k.art !== 'schlaeft' && nah < .17 && nah > .001) { ax = (k.x - r.x) / nah * (.17 - nah); az = (k.z - r.z) / nah * (.17 - nah); } const soll = Q.w(k.x + ax, y, k.z + az); let o = k.lauf; if (!o) o = k.lauf = { p: [...soll], v: [0, 0, 0] }; else if (dt > 0) SM.feder(o, soll, 9, dt); k.pos = [...o.p]; k.up = Q.Y;
    const v = quer(o.v, Q.Y), tempo = V.len(v), kopf = V.mad(m.haltung?.p || m.pos, Q.Y, .19), zu = quer(V.sub(kopf, k.pos), Q.Y), blickrichtung = tempo > .04 ? v : k.art === 'sitzt' && V.len(zu) > .05 ? zu : k.f || Q.X; k.f = k.f ? SM.drehe(k.dreh, k.f, blickrichtung, Q.Y, 6, dt, 4.5) : V.tangent(blickrichtung, Q.Y);
    k.gang = mix(k.gang, k.art === 'geht' && tempo > .02 ? clamp(tempo / .12) : 0, 1 - Math.exp(-dt * 9)); k.phase = (k.phase + tempo * dt / (.135 * k.s * mix(.75, 1.2, smooth(.1, .5, tempo)))) % 1;
    /* beim Kraulen hebt sie den Kopf, schnurrt und lässt ein Herz steigen */
    k.schauT = 9; k.schau = [Math.sin(time * .5) * .4, .05 * Math.sin(time * .8)]; k.wen = k.art === 'sitzt' || k.art === 'steht' ? kopf : null; if (k.gern > .5 && (k.herz = (k.herz ?? .3) - dt) < 0) { k.herz = 2.2 + Math.random(); L.sparks.push({ p: V.mad(k.pos, Q.Y, .1), v: V.mul(Q.Y, .07), t: 0, d: 1.8, s: .34, heart: true }); }
    const satt = k.s; k.s *= 1 + .02 * (k.gern || 0) * Math.sin(time * 9); L.katzeBild(k, dt, time, Z); k.s = satt;
  };
  { const alt = SM.Life.prototype.katzen; for (const n of ['katzglied', 'katzball', 'katzkopf', 'katzkopfzu']) SM.DRIN.add(n); SM.Life.prototype.katzen = function (dt, time, Z) { alt.call(this, dt, time, Z); if (raum && this.raum === raum) hauskatze(this, dt, time, Z); }; }

  SM.raumleben = {
    /** Raum geht auf: Netze der herausgelösten Teile hochladen */
    auf(Q, R) {
      this.zu(R); raum = Q; G = Q.leben || []; let n = 0, z = 0, lok = null;
      for (const e of G) {
        if (e.netz) { e.platz = LOSE[n++]; R.upload(R.inst[e.platz], e.netz); voll.push(e.platz); }
        if (e.art === 'zug') { if (e.lok) { lok = e; z = 0; const L = Array.from({ length: 192 }, (_, i) => [Math.cos(i * TAU / 192) * e.rx, Math.sin(i * TAU / 192) * e.rz]), len = [0]; L.forEach((p, i) => { const q = L[(i + 1) % 192]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); /* gleich lange Schritte auf dem Oval */ const l = len[192], n = 96; let j = 0; e.bahn = { l, n, w: l * .3, L: Array.from({ length: n }, (_, i) => { const s = i * l / n; while (len[j + 1] < s) j++; const u = (s - len[j]) / (len[j + 1] - len[j]), a = L[j], b = L[(j + 1) % 192]; return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; }) }; } e.bahn = lok.bahn; e.nr = z++; }
        /* Gardinen weht der Schattierer, dafür reicht eine feste Instanz */
        if (e.art === 'gardine') R.setInstances(e.platz, [{ p: e.p, up: e.Y, f: e.Z, s: e.s }]);
      } Q.katze = neueKatze(Q);
    },
    zu(R) { for (const k of voll) { R.setInstances(k, []); R.inst[k].count = 0; } for (const k of KLEIN) R.setInstances(k, []); voll = []; G = []; raum = null; besetzt.clear(); werk.clear(); },
    funken(L, p, Y, F, n, tempo) { for (let i = 0; i < n; i++) L.sparks.push({ p: [...p], v: V.add(V.mul(Y, tempo * (.6 + Math.random() * .6)), V.add(V.mul(F, (Math.random() - .3) * tempo * .7), V.mul(V.cross(Y, F), (Math.random() - .5) * tempo))), t: 0, d: .35 + Math.random() * .35, col: hex(Math.random() < .5 ? '#ffd166' : '#ff9a4d'), s: .16 + Math.random() * .14 }); },

    /** Einmal je Bild, solange der Raum offen ist */
    schritt(L, m, time) {
      if (!raum || L.raum !== raum) return; const by = {}, dt = L.dt || 0, Y = raum.Y; for (const k of KLEIN) by[k] = [];
      G.forEach((e, k) => { const f = TUN[e.art]; if (!f) return; const q = f(e, time, dt, k, werk.has(e.st), by, m.h ?? 12, L); if (e.netz && q) L.R.setInstances(e.platz, [{ p: q.p || e.p, up: q.up, f: q.f, s: q.s || e.s }]); });
      for (const p of raum.plaetze) if (p.tritt) { const g = weich(p, besetzt.has(p) ? 1 : 0, 9, dt); if (g > .02) { const F = raum.v(p.f); by[p.tritt === HOCH ? 'hochtritt' : 'tritt'].push({ p: V.mad(raum.w(p.x, raum.boden, p.z), F, .1 * (1 - g)), up: Y, f: F, s: smooth(0, 1, g) }); } }
      for (const k of KLEIN) L.R.setInstances(k, by[k]); besetzt.clear(); werk.clear();
    },

    /** Einmal je Bild für alle Häfen und die offene Kabine */
    schiffe(L, time) {
      /* Lämpchen auf der Anzeigetafel zählen die Zeit bis zur nächsten Fähre herunter; steht sie da, leuchten alle */
      const an = [], aus = [], N = 8; for (const s of L.ships) { const T = s.h.tafel; if (!T) continue; const warte = s.t < 8 ? 8 - s.t : 0, g = N * (s.t > 17 ? 0 : 1 - clamp(warte / 20)), o = s.zaehler ||= { p: [g], v: [0] }; if (L.dt > 0) SM.feder(o, [g], 3, L.dt); for (let i = 0; i < N; i++) { const p = V.mad(T.p, T.X, (i - (N - 1) / 2) * .036), k = clamp(o.p[0] - i); if (k < .99) aus.push({ p, up: s.h.up, f: T.X, s: 1 }); if (k > .02) an.push({ p, up: s.h.up, f: T.X, s: k * (s.t > 8 && s.t < 17 ? 1 + .1 * Math.sin(time * 3 - i * .8) : 1) }); } }
      L.R.setInstances('tafellicht', an); L.R.setInstances('tafelaus', aus);
      const s = L.kabine, q = s?.pose; if (!q) { if (kabine) for (const k of KABINE) L.R.setInstances(k, []); kabine = false; return; } kabine = true;
      const k = SM.gross(s) ? 1 : 1.15, S = V.cross(q.up, q.f), w = (x, y, z) => V.add(V.mad(q.p, q.up, y * k), V.add(V.mul(S, x * k), V.mul(q.f, z * k))), d = (x, y, z) => V.norm(V.add(V.mul(q.up, y), V.add(V.mul(S, x), V.mul(q.f, z)))), t = time;
      { const a = .11 * Math.sin(t * 1.7), b = .05 * Math.sin(t * 1.2 + 1), up = d(a, 1, b); L.R.setInstances('mobile', [{ p: w(-.05, .675, .5), up, f: V.tangent(d(Math.sin(t * .5) * .5, 0, 1), up), s: k }]); }
      { const a = .13 * Math.sin(t * 2.6), up = d(a, 1, .05 * Math.sin(t * 1.9)); L.R.setInstances('wackelmoos', [{ p: w(.135, .262, .55), up, f: V.tangent(q.f, up), s: k }]); }
      /* Der Pilot schaut abwechselnd nach vorn und zu seinen Gästen */
      { const u = smooth(-.35, .35, Math.sin(t * .33) + .35 * Math.sin(t * .81)), a = mix(.25, 2.36, u) + .06 * Math.sin(t * .9), up = d(.05 * Math.sin(t * .7), 1, .06 * Math.sin(t * 1.3)); L.R.setInstances('pilotkopf', [{ p: w(-.215, .14 + .1786 + .002 * Math.sin(t * 1.9), .285), up, f: V.tangent(d(Math.sin(a), 0, Math.cos(a)), up), s: k }]); }
      /* Es schneit in der Schneekugel */
      L.R.setInstances('staubkorn', Array.from({ length: 14 }, (_, i) => { const u = bruch(t * .11 + i * .618), y = mix(.055, .016, u), r = .029 * Math.sqrt(Math.max(.1, 1 - ((y - .036) / .029) ** 2)), a = i * 2.4 + t * .35; return { p: w(.03 + Math.cos(a) * r, .262 + y, .555 + Math.sin(a) * r), up: q.up, f: q.f, s: .75 * k * smooth(0, .12, u) * smooth(1, .88, u) }; }));
    },

    /** Passt die Haltung q einer Figur ans Möbel an: Ding zum Ziel, Schaukelstuhl. Merkt sich, wo gearbeitet wird */
    figur(L, m, q, r, time) {
      if (!raum) return; const p = r.tu ? r.p : null, dt = L.dt || 0; if (p) { besetzt.add(p); if (p.nr !== undefined && !(m.gang > .3)) werk.add(p.nr); }
      const o = m.werk ||= {}, stuhl = p && G.find(e => e.art === 'schaukel' && e.st === p.nr); if (stuhl) o.stuhl = stuhl;
      if (o.stuhl && G.includes(o.stuhl)) { const w = weich(o.wippe ||= {}, stuhl ? 1 : 0, 5, dt), e = o.stuhl, a = (e.a || 0) * w; if (w > .01) { const d = x => V.add(V.mad(e.p, e.Z, .288 * a * e.s), V.rot(V.sub(x, e.p), e.X, a)); q.p = d(q.p); q.dp = d(q.dp); q.up = V.rot(q.up, e.X, a); q.f = V.rot(q.f, e.X, a); } }
      const ziel = p && q.ding && (p.ziel || G.find(e => e.art === 'ziel' && e.st === p.nr && !e.sims)); if (ziel) { o.ziel = ziel; o.ding = q.ding; } if (!o.ziel || !G.includes(o.ziel)) return;
      const w = weich(o.hin ||= {}, ziel && !(m.gang > .3) ? 1 : 0, 6, dt); if (w < .01) return; const z = this.zeige(o.ding, o.ziel, q, m.s, time); if (!z) return;
      const f0 = q.F, u0 = q.up; q.dp = V.lerp(q.dp, z.p, w); q.dup = V.norm(V.lerp(u0, z.up, w)); q.df = V.tangent(V.lerp(f0, z.f, w), q.dup);
      if (o.ziel.tun === 'haemmern' && w > .9) { const n = Math.floor((time * 5 + Math.PI / 2) / TAU); if (o.schlag !== undefined && n !== o.schlag) this.funken(L, V.mad(o.ziel.p, raum.Y, .012), raum.Y, q.F, 5, .7); o.schlag = n; } else o.schlag = undefined;
    },
    /** Lage eines Werkzeugs, dessen Spitze am Ziel e ist und dessen Griff zu den Händen zeigt */
    zeige(ding, e, q, s, t) {
      const Y = raum.Y, w5 = Math.sin(t * 5);
      if (ding === 'hammer') { const T = V.tangent(V.sub(e.p, q.p), Y), auf = .5 + .5 * w5, a = .05 + auf * 1.05, u = V.add(V.mul(T, Math.cos(a)), V.mul(Y, Math.sin(a))), f = V.sub(V.mul(T, Math.sin(a)), V.mul(Y, Math.cos(a))), griff = V.mad(V.mad(e.p, Y, .034 + auf * .02), T, -.092); return { p: V.mad(griff, u, .036), up: u, f }; }
      if (TUELLE[ding]) { /* ausgießen: erst über das Ziel halten, dann neigen */
        const [y, z] = TUELLE[ding], g = smooth(-.45, .35, Math.sin(t * .9)), a = -.12 + .62 * g, hin = punkt(e, Math.sin(t * .45) * (e.b || 0), 0, 0), T = V.tangent(V.sub(hin, q.p), Y), u = V.add(V.mul(Y, Math.cos(a)), V.mul(T, Math.sin(a))), f = V.sub(V.mul(T, Math.cos(a)), V.mul(Y, Math.sin(a))), tuelle = V.mad(V.mad(hin, Y, .034), T, -.012);
        e.guss = { p: tuelle, g }; return { p: V.mad(V.mad(tuelle, u, -y * s), f, -z * s), up: u, f };
      }
      if (ding === 'laib') { const g = smooth(-.5, .5, Math.sin(t * 1.1)), T = V.tangent(V.sub(e.p, q.p), Y), nah = V.mad(V.mad(q.p, Y, .12 * s), T, .125 * s), fern = punkt(e, .05 * Math.sin(t * .37), .015, 0); return { p: V.mad(V.lerp(nah, fern, g), Y, .02 * puls(g)), up: Y, f: T }; }
      const S = SPITZE[ding]; if (!S) return null; const c = { ruehren: [Math.cos(t * 3) * .014, 0, Math.sin(t * 3) * .012], malen: [Math.sin(t * 1.1) * .045, Math.sin(t * 1.7 + 1) * .04, .004 + .004 * Math.sin(t * 2.3)], schueren: [Math.sin(t * 1.3) * .03, 0, Math.sin(t * 2.5) * .02], schieben: [0, 0, .022 - .05 * smooth(-.4, .6, Math.sin(t * .8))], schrauben: [0, 0, 0], halten: [Math.sin(t * 1.5) * .008, Math.sin(t * 2.1) * .004, 0], zeichnen: [Math.sin(t * .9) * .045, 0, Math.sin(t * 1.4) * .025] }[e.tun] || [0, 0, 0];
      let spitze = punkt(e, ...c), T = V.norm(V.sub(spitze, V.mad(V.mad(V.mad(q.p, Y, .12 * s), q.F, .05 * s), q.S, -.06 * s))); if (e.tun === 'schrauben') T = V.rot(T, q.F, .55 * Math.sin(t * 2.2)); if (e.tun === 'schieben') T = V.norm(V.mad(V.tangent(T, Y), Y, -.06)); const oben = Math.abs(V.dot(T, Y)) > .95 ? q.F : Y, N = V.tangent(oben, T); return { p: V.mad(spitze, T, -S[0] * s), up: V.add(V.mul(T, S[1]), V.mul(N, S[2])), f: V.sub(V.mul(T, S[2]), V.mul(N, S[1])) };
    },
  };
})();
