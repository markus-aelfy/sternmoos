/* Sternmoos – Leben in den Räumen: Feuer, Dampf, Uhren, Räder, Fische und was sich sonst bewegt, solange ein Zimmer offen ist.
   raum.js liefert dazu die Liste leben: Stellen (Feuer, Dampf, Fenster …) und herausgelöste Teile mit eigenem Netz. Hier werden daraus wenige Instanzen je Bild.
   Alle Bewegungen sind Funktionen der Zeit oder Federn, nichts springt. */
'use strict';

SM.LOSE = 26; // so viele eigene Netze darf ein Raum haben
(() => {
  const LOSE = Array.from({ length: SM.LOSE }, (_, i) => 'lose' + i), KLEIN = ['flamme', 'glutflamme', 'dampf', 'flocke', 'seifenblase', 'zeiger', 'fisch', 'tritt', 'hochtritt'], KABINE = ['mobile', 'pilotkopf', 'wackelmoos', 'flocke'], HOCH = .085;
  const tritt = h => m => { const c = hex('#c99a78'); m.lathe([[.052, 0], [.056, .006], [.05, h - .016], [.058, h - .012], [.061, h - .004], [.056, h], [0, h]], 16, [c, c, tone(c, .9), tone(c, 1.1), tone(c, 1.1), hex('#e3bd95')]); };
  /** eine Farbe je Netz: leuchtende Flächen nehmen keine Farbe von der Instanz an */
  const flamme = c => m => { m.sway = 90; m.lathe([[0, 0], [.1, .025], [.165, .1], [.175, .19], [.135, .3], [.075, .42], [.028, .53], [0, .58]], 10, hex(c), MAT.LAMP); m.sway = 0; };
  Object.assign(SM.props, {
    ...Object.fromEntries(LOSE.map(k => [k, () => { }])),
    flamme: flamme('#f7b53c'), glutflamme: flamme('#ff7d33'),
    dampf(m) { m.ball([0, 0, 0], .014, C.white, 0, { seg: 8, rings: 5 }); },
    flocke(m) { m.ball([0, 0, 0], .0021, hex('#fff1cf'), MAT.GLOW, { seg: 4, rings: 3 }); },
    seifenblase(m) { m.ball([0, 0, 0], .01, hex('#d6eefa'), MAT.METAL, { seg: 9, rings: 6 }); m.ball([-.0045, .0052, .0062], .0022, C.white, MAT.GLOW, { seg: 5, rings: 3 }); },
    /** eine Einheit lang, zeigt nach y */
    zeiger(m) { m.box([0, .42, 0], [.085, 1, .02], hex('#39375c'), 0, .008); },
    fisch(m) { tint(m, () => { m.ball([0, 0, 0], .0125, C.white, 0, { seg: 9, rings: 6, sx: 1.6, sz: .6 }); for (const n of [-1, 1]) { m.tri([-.015, 0, 0], [-.032, .012, 0], [-.032, -.012, 0], [0, 0, n], [0, 0, n], [0, 0, n], [.86, .86, .86]); m.tri([.004, .008, 0], [-.009, .0185, 0], [-.011, .007, 0], [0, 0, n], [0, 0, n], [0, 0, n], [.86, .86, .86]); } }); for (const n of [-1, 1]) m.ball([.012, .003, n * .006], .0025, hex('#39375c'), 0, { seg: 5, rings: 3 }); },
    tritt: tritt(.045), hochtritt: tritt(HOCH),
  });
  const ALLE = [...LOSE, ...KLEIN]; SM.PROP_NAMES.push(...ALLE); SM.MOVING.push(...ALLE); for (const k of [...ALLE, ...KABINE]) SM.DRIN.add(k);

  /** Wo am Ding die Spitze sitzt und in welche Richtung es im eigenen Rahmen zeigt: [Länge bis zur Spitze, y, z] */
  const SPITZE = { loeffel: [.066, .75, .66], pinsel: [.07, .55, .83], werkzeug: [.045, 1, 0], schere: [.056, .35, .94], feder: [.05, -.78, .62] };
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
      for (let i = 0; i < 4; i++) { const u = bruch(t * .21 + i / 4 + k * .37), h = u * .1 * e.g; by.dampf.push({ p: punkt(e, Math.sin(u * 5 + i * 2 + k) * .014 * e.g * u, h, Math.cos(u * 4 + i) * .008 * e.g), up: e.Y, f: e.Z, s: e.s * e.g * g * puls(u) ** .7 * (.35 + u * .6) }); }
    },
    uhr(e, t, dt, k, an, by, h) { for (const [a, l, z] of [[h / 12, .42, 0], [h, .66, .0016]]) { const w = a * TAU; by.zeiger.push({ p: punkt(e, 0, 0, z), up: V.add(V.mul(e.X, Math.sin(w)), V.mul(e.Y, Math.cos(w))), f: e.Z, s: e.r * l * e.s }); } },
    pendel(e, t) { return um(e, 2, Math.sin(t * Math.PI) * .17); },
    katze(e, t, dt, k, an) { return { up: e.Y, f: e.Z, s: e.s * (1 + (.022 + .008 * weich(e, an ? 1 : 0, 2, dt)) * Math.sin(t * 1.7)) }; },
    dreh(e, t, dt, k, an) { const v = weich(e, an ? e.v : e.immer || 0, 1.8, dt); e.w = ((e.w || 0) + v * dt) % TAU; return um(e, e.achse, e.w); },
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
    staub(e, t, dt, k, an, by, h) { const g = smooth(6.6, 8.2, h) * smooth(18.6, 17, h); if (g < .02) return; for (let i = 0; i < 7; i++) { const u = bruch(t * .045 + i / 7 + k * .13), z = .05 + .3 * bruch(i * .618 + k * .3); by.flocke.push({ p: punkt(e, (bruch(i * .73) - .5) * e.b * 1.1 + Math.sin(t * .4 + i * 2) * .02, (.5 - u) * e.h - z * .35 + Math.sin(t * .6 + i) * .008, z), up: e.Y, f: e.Z, s: g * puls(u) * (.7 + .3 * Math.sin(t * 1.1 + i * 1.7)) }); } },
    funken(e, t, dt, k, an, by, h, L) { if ((an || e.immer) && Math.random() < dt * e.rate) SM.raumleben.funken(L, e.p, e.Y, e.Z, 1, .55); },
  };

  SM.raumleben = {
    /** Raum geht auf: Netze der herausgelösten Teile hochladen */
    auf(Q, R) {
      this.zu(R); raum = Q; G = Q.leben || []; let n = 0, z = 0, lok = null;
      for (const e of G) {
        if (e.netz) { e.platz = LOSE[n++]; R.upload(R.inst[e.platz], e.netz); voll.push(e.platz); }
        if (e.art === 'zug') { if (e.lok) { lok = e; z = 0; const L = Array.from({ length: 192 }, (_, i) => [Math.cos(i * TAU / 192) * e.rx, Math.sin(i * TAU / 192) * e.rz]), len = [0]; L.forEach((p, i) => { const q = L[(i + 1) % 192]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); /* gleich lange Schritte auf dem Oval */ const l = len[192], n = 96; let j = 0; e.bahn = { l, n, w: l * .3, L: Array.from({ length: n }, (_, i) => { const s = i * l / n; while (len[j + 1] < s) j++; const u = (s - len[j]) / (len[j + 1] - len[j]), a = L[j], b = L[(j + 1) % 192]; return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; }) }; } e.bahn = lok.bahn; e.nr = z++; }
        /* Gardinen weht der Schattierer, dafür reicht eine feste Instanz */
        if (e.art === 'gardine') R.setInstances(e.platz, [{ p: e.p, up: e.Y, f: e.Z, s: e.s }]);
      }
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
      L.R.setInstances('flocke', Array.from({ length: 14 }, (_, i) => { const u = bruch(t * .11 + i * .618), y = mix(.055, .016, u), r = .029 * Math.sqrt(Math.max(.1, 1 - ((y - .036) / .029) ** 2)), a = i * 2.4 + t * .35; return { p: w(.03 + Math.cos(a) * r, .262 + y, .555 + Math.sin(a) * r), up: q.up, f: q.f, s: .75 * k * smooth(0, .12, u) * smooth(1, .88, u) }; }));
    },

    /** Passt die Haltung q einer Figur ans Möbel an: Ding zum Ziel, Schaukelstuhl. Merkt sich, wo gearbeitet wird */
    figur(L, m, q, r, time) {
      if (!raum) return; const p = r.tu ? r.p : null, dt = L.dt || 0; if (p) { besetzt.add(p); if (p.nr !== undefined && !(m.gang > .3)) werk.add(p.nr); }
      const o = m.werk ||= {}, stuhl = p && G.find(e => e.art === 'schaukel' && e.st === p.nr); if (stuhl) o.stuhl = stuhl;
      if (o.stuhl && G.includes(o.stuhl)) { const w = weich(o.wippe ||= {}, stuhl ? 1 : 0, 5, dt), e = o.stuhl, a = (e.a || 0) * w; if (w > .01) { const d = x => V.add(V.mad(e.p, e.Z, .288 * a * e.s), V.rot(V.sub(x, e.p), e.X, a)); q.p = d(q.p); q.dp = d(q.dp); q.up = V.rot(q.up, e.X, a); q.f = V.rot(q.f, e.X, a); } }
      const ziel = p && q.ding && G.find(e => e.art === 'ziel' && e.st === p.nr); if (ziel) { o.ziel = ziel; o.ding = q.ding; } if (!o.ziel || !G.includes(o.ziel)) return;
      const w = weich(o.hin ||= {}, ziel && !(m.gang > .3) ? 1 : 0, 6, dt); if (w < .01) return; const z = this.zeige(o.ding, o.ziel, q, m.s, time); if (!z) return;
      const f0 = q.F, u0 = q.up; q.dp = V.lerp(q.dp, z.p, w); q.dup = V.norm(V.lerp(u0, z.up, w)); q.df = V.tangent(V.lerp(f0, z.f, w), q.dup);
      if (o.ziel.tun === 'haemmern' && w > .9) { const n = Math.floor((time * 5 + Math.PI / 2) / TAU); if (o.schlag !== undefined && n !== o.schlag) this.funken(L, V.mad(o.ziel.p, raum.Y, .012), raum.Y, q.F, 5, .7); o.schlag = n; } else o.schlag = undefined;
    },
    /** Lage eines Werkzeugs, dessen Spitze am Ziel e ist und dessen Griff zu den Händen zeigt */
    zeige(ding, e, q, s, t) {
      const Y = raum.Y, w5 = Math.sin(t * 5);
      if (ding === 'hammer') { const T = V.tangent(V.sub(e.p, q.p), Y), auf = .5 + .5 * w5, a = .05 + auf * 1.05, u = V.add(V.mul(T, Math.cos(a)), V.mul(Y, Math.sin(a))), f = V.sub(V.mul(T, Math.sin(a)), V.mul(Y, Math.cos(a))), griff = V.mad(V.mad(e.p, Y, .034 + auf * .02), T, -.092); return { p: V.mad(griff, u, .036), up: u, f }; }
      const S = SPITZE[ding]; if (!S) return null; const c = { ruehren: [Math.cos(t * 3) * .014, 0, Math.sin(t * 3) * .012], malen: [Math.sin(t * 1.1) * .045, Math.sin(t * 1.7 + 1) * .04, .004 + .004 * Math.sin(t * 2.3)], schueren: [Math.sin(t * 1.3) * .03, 0, Math.sin(t * 2.5) * .02], halten: [Math.sin(t * 1.5) * .008, Math.sin(t * 2.1) * .004, 0], zeichnen: [Math.sin(t * .9) * .045, 0, Math.sin(t * 1.4) * .025] }[e.tun] || [0, 0, 0];
      const spitze = punkt(e, ...c), T = V.norm(V.sub(spitze, V.mad(V.mad(V.mad(q.p, Y, .12 * s), q.F, .05 * s), q.S, -.06 * s))), oben = Math.abs(V.dot(T, Y)) > .95 ? q.F : Y, N = V.tangent(oben, T); return { p: V.mad(spitze, T, -S[0] * s), up: V.add(V.mul(T, S[1]), V.mul(N, S[2])), f: V.sub(V.mul(T, S[2]), V.mul(N, S[1])) };
    },
  };
})();
