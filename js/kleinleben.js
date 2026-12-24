/* Sternmoos – Kleinleben: Mondspatzen, Katzen, Falter, Glühwürmchen, fallende Blätter und Flocken.
   Alles hängt am Life-Objekt des geladenen Mondes (life.klein) und verschwindet mit ihm. */
'use strict';

/* ================= Modelle ================= */
{
  const EX = [1, 0, 0], EY = [0, 1, 0], EZ = [0, 0, 1], mische = (K, i, t) => { const q = j => K[clamp(j, 0, K.length - 1)], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
  /** Glatter Körper längs Z aus Ringen [z, Breite, Höhe, y]. farbe(a, z): Winkel ab rechts über oben; liefert [Farbe, mit Instanzfarbe?] */
  const koerper = (m, K, seg, fein, farbe) => {
    const R = []; for (let i = 0; i < K.length - 1; i++) for (let k = 0; k < fein; k++) R.push(mische(K, i, k / fein)); R.push(K[K.length - 1]);
    const ort = (i, j) => { const r = R[clamp(i, 0, R.length - 1)], a = TAU * j / seg; return [Math.cos(a) * Math.max(0, r[1]), r[3] + Math.sin(a) * Math.max(0, r[2]), r[0]]; };
    const nor = (i, j) => { const a = TAU * j / seg, r = R[i]; if (r[1] < .0008) return [0, 0, i ? 1 : -1]; return V.norm(V.cross([-Math.sin(a) * r[1], Math.cos(a) * r[2], 0], V.sub(ort(i + 1, j), ort(i - 1, j)))); };
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) {
      const P = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => ({ p: ort(a, b), n: nor(a, b), c: farbe(TAU * b / seg, R[a][0])[0] })), mit = farbe(TAU * (j + .5) / seg, (R[i][0] + R[i + 1][0]) / 2)[1], alt = m.tag; m.tag = mit ? 255 : alt;
      m.triC(P[0].p, P[1].p, P[2].p, P[0].n, P[1].n, P[2].n, P[0].c, P[1].c, P[2].c); m.triC(P[0].p, P[2].p, P[3].p, P[0].n, P[2].n, P[3].n, P[0].c, P[2].c, P[3].c); m.tag = alt;
    }
  };
  const achsen = (aus, oben = EY) => { const Y = V.norm(aus), X = V.tangent(oben, Y); return [X, Y, V.cross(X, Y)]; };
  const auge = (m, p, aus, r) => { m.push(p, ...achsen(aus)).lathe([[r, -r * .2], [r * .96, r * .16], [r * .72, r * .46], [0, r * .66]], 14, hex('#2f2b48')); m.push([r * .34, r * .5, r * .24], EX, EY, EZ).lathe([[r * .3, 0], [0, r * .1]], 8, tone(C.white, .74), MAT.LAMP).pop().pop(); };

  /** Flügel eines Spatzen, am Schultergelenk aufgehängt: Spannweite längs Z, s = 1: Hinterkante bei +X */
  const fluegel = s => m => {
    const L = .07, n = 7, U = [], vorn = t => -.0045 * Math.sin(Math.PI * Math.min(1, t * 1.15)), tief = t => .031 * (1 - .12 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .45) / .55) ** 2.4)), wolb = (t, q) => .005 * Math.sin(Math.PI * q) * (1 - .5 * t) - .006 * t * t - .004 * q * q;
    const P = (i, k, oben) => { const t = i / n, q = k / 4; return [s * mix(vorn(t), vorn(t) + tief(t), q), wolb(t, q) + (oben ? .0022 : -.0012) * Math.sin(Math.PI * clamp(q * .8 + .1)) * (1 - t * .7), t * L]; };
    const F = (i, k) => { const t = i / n; return k >= 3 || t > .8 ? tone(C.white, .56 + (i % 2) * .06) : tone(C.white, k === 0 ? 1.02 : k === 1 ? .9 : .78); };
    for (const oben of [true, false]) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const a = P(i, k, oben), b = P(i + 1, k, oben), c = P(i + 1, k + 1, oben), d = P(i, k + 1, oben), y = oben ? 1 : -1, N = q => V.norm([s * (q - 1.6) * .16 * y, y, 0]);
      const streif = oben && k === 1 && i > 1 && i < 6; m.tag = streif ? 128 : 255; const f = streif ? hex('#f3e8d6') : oben ? F(i, k) : tone(C.white, 1.12);
      m.tri(a, b, c, N(k), N(k), N(k + 1), f); m.tri(a, c, d, N(k), N(k + 1), N(k + 1), f);
    } m.tag = 128;
  };

  /** Katzenkopf, Drehpunkt im Nacken; zu: Augen geschlossen */
  const katzkopf = zu => m => {
    const creme = hex('#fbf1e0'), dunkel = hex('#4c4260');
    koerper(m, [[-.037, 0, 0, .006], [-.033, .017, .016, .007], [-.018, .036, .032, .008], [.004, .0425, .0355, .008], [.022, .037, .031, .005], [.036, .023, .02, 0], [.0425, 0, 0, -.002]], 20, 2, (a, z) => { const y = Math.sin(a), x = Math.abs(Math.cos(a)); const streif = y > .55 && z > -.012 && z < .03 && (x < .13 || x > .3 && x < .47); return [tone(C.white, streif ? .8 : mix(.9, 1.02, y * .5 + .5)), true]; });
    /* Schnäuzchen, Nase, Mund */
    for (const s of [-1, 1]) { m.push([s * .0085, -.0085, .0345], EX, EY, EZ).ball([0, 0, 0], .0125, creme, 0, { seg: 12, rings: 7, sy: .8, sz: .82 }).pop(); m.rod([0, -.0055, .0462], [0, -.0092, .0468], .0008, .0008, dunkel, 0, 4, false); m.rod([0, -.0092, .0468], [s * .0036, -.0118, .0464], .0008, .0008, dunkel, 0, 4, false); m.rod([s * .0036, -.0118, .0464], [s * .0076, -.0104, .0455], .0008, .0005, dunkel, 0, 4, false); }
    m.push([0, -.0155, .032], EX, EY, EZ).ball([0, 0, 0], .0095, creme, 0, { seg: 10, rings: 5, sy: .6 }).pop(); m.push([0, -.0035, .0445], EX, EY, EZ).ball([0, 0, 0], .0037, hex('#ef8f9c'), 0, { seg: 8, rings: 5, sy: .72, sz: .75 }).pop();
    for (const s of [-1, 1]) {
      if (zu) { let v = null; for (let i = 0; i <= 6; i++) { const t = i / 6 * 2 - 1, p = [s * (.0185 + t * .0072), .0075 + t * t * .0032 - .0022, .0352 - Math.abs(.0185 + t * .0072 - .0113) * .42]; if (v) m.rod(v, p, .0011, .0011, dunkel, 0, 5, false); v = p; } }
      else auge(m, [s * .0188, .0092, .0312], [s * .42, .12, .9], .0098);
      m.push([s * .0285, -.0035, .0293], ...achsen([s * .66, -.1, .74])).lathe([[.0058, 0], [0, .0014]], 9, hex('#f3a6b3')).pop();
      /* Ohr: rundliche Tüte mit rosa Innenseite */
      m.push([s * .0215, .0315, .002], V.norm([1, -s * .3, 0]), V.norm([s * .3, 1, -.06]), V.norm([0, .06, 1])); tint(m, () => m.lathe([[.0158, -.007], [.0145, .004], [.0098, .016], [.0042, .0255], [0, .0285]], 12, [tone(C.white, .98), tone(C.white, .94), tone(C.white, .86), tone(C.white, .8)], 0, { sz: .55 })); m.push([0, -.001, .0034], EX, EY, EZ).lathe([[.0105, 0], [.0098, .005], [.0064, .0145], [0, .0225]], 10, hex('#f0b0b4'), 0, { sz: .56 }).pop(); m.pop();
      for (const y of [-.0006, -.0036]) m.rod([s * .015, -.009 + y, .0385], [s * .0385, -.0085 + y * 2.4, .0345], .00042, .00025, C.white, 0, 3, false);
    }
  };

  Object.assign(SM.props, {
    /** Mondspatz, Blick nach +Z, Füße bei 0 */
    spatz(m) {
      const bauch = hex('#f6ead6');
      koerper(m, [[-.043, 0, 0, .037], [-.038, .0085, .0075, .0365], [-.022, .022, .019, .0345], [-.001, .0292, .0262, .0345], [.017, .0265, .0258, .038], [.029, .0155, .017, .0425], [.034, 0, 0, .044]], 16, 2, a => { const y = Math.sin(a); return y < -.12 ? [tone(bauch, mix(.9, 1.02, y + 1)), false] : [tone(C.white, y < .2 ? 1.16 : mix(1.02, .84, y)), true]; });
      m.push([0, .0385, -.036], EX, V.norm([0, 1, .24]), V.norm([0, -.24, 1])); tint(m, () => { for (const [x, w] of [[-.0062, .16], [.0062, -.16], [0, 0]]) m.push([x, x ? 0 : .0016, -.014], [Math.cos(w), 0, -Math.sin(w)], EY, [Math.sin(w), 0, Math.cos(w)]).box([0, 0, -.007], [.0118, .0028, .036], tone(C.white, x ? .56 : .68), 0, .0012).pop(); }); m.pop();
    },
    /** Beinchen; im Flug klappen sie nach hinten an den Bauch */
    spatzbeine(m) { m.push([0, -.0145, -.002], EX, EY, EZ);
      const b = hex('#d98a5c'); for (const s of [-1, 1]) { m.rod([s * .0095, .0145, .002], [s * .0105, .002, .004], .0017, .0014, b, 0, 5, false); for (const w of [-.5, 0, .5]) m.rod([s * .0105, .0018, .004], [s * .0105 + Math.sin(w) * .0085, .0011, .004 + Math.cos(w) * .0095], .0013, .0009, b, 0, 4, false); m.rod([s * .0105, .0018, .004], [s * .0105, .0011, -.0035], .0013, .0009, b, 0, 4, false); } m.pop();
    },
    /** Kopf des Spatzen, Drehpunkt am Hals */
    spatzkopf(m) {
      const creme = hex('#f8efdf'), horn = hex('#f0a24e');
      koerper(m, [[-.0195, 0, 0, .0125], [-.0165, .0105, .0095, .0125], [-.005, .0212, .0195, .0125], [.0085, .0205, .0188, .0125], [.0185, .0115, .011, .0115], [.022, 0, 0, .011]], 16, 2, (a, z) => { const y = Math.sin(a); return y < -.05 ? [creme, false] : [tone(C.white, y > .55 ? .8 : 1), true]; });
      m.push([0, .0105, .0195], EX, V.norm([0, .12, 1]), V.norm([0, -1, .12])).lathe([[.0058, 0], [.0044, .0045], [0, .0125]], 9, horn, 0, { sz: .82 }).pop();
      for (const s of [-1, 1]) { auge(m, [s * .0148, .0165, .0112], [s * .8, .2, .56], .0044); m.push([s * .0172, .0078, .0088], ...achsen([s * .86, -.2, .5])).lathe([[.0042, 0], [0, .0011]], 9, hex('#f4b3a6')).pop(); }
      tint(m, () => { for (const [x, h, w] of [[-.0025, .011, -.25], [.0022, .0135, .1]]) m.rod([x, .0298, -.004], [x + w * .008, .0298 + h, -.0125], .0021, .0007, tone(C.white, .74), 0, 6); });
    },
    fluegell: fluegel(1), fluegelr: fluegel(-1),
    /** Glied von Rumpf, Bein und Schwanz: Kugel mit Radius 1, deren Licht längs Z ausgeglichen ist; dicht gereiht ergibt das eine glatte Röhre */
    katzglied(m) { const von = m.v.length; tint(m, () => m.push([0, 0, 0], EX, EZ, [0, -1, 0]).ball([0, 0, 0], 1, C.white, 0, { seg: 14, rings: 10, sy: 1.9 }).pop()); for (let i = von; i < m.v.length; i += 13) { const n = V.norm([m.v[i + 3], m.v[i + 4], m.v[i + 5] * .2]); m.v[i + 3] = n[0]; m.v[i + 4] = n[1]; m.v[i + 5] = n[2]; } },
    katzball(m) { tint(m, () => m.ball([0, 0, 0], 1, C.white, 0, { seg: 14, rings: 9 })); },
    katzkopf: katzkopf(false), katzkopfzu: katzkopf(true),
    /** Falterflügel (vorn und hinten in einem Stück), Spannweite längs Z, Hinterkante bei +X, beidseitig gleich */
    falter(m) {
      const lappen = (pts, mitte, hell) => { const n = pts.length; for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], q = [0, 1, 0], A = V.lerp(mitte, a, .74), B = V.lerp(mitte, b, .74), rand = tone(C.white, .5), k = tone(C.white, hell); m.blatt(mitte, A, B, q, q, q, tone(C.white, 1.12), 0, k, k); m.blatt(A, a, b, q, q, q, k, 0, rand, rand); m.blatt(A, b, B, q, q, q, k, 0, rand, k); } };
      const bogen = (mx, mz, rx, rz, w) => Array.from({ length: 13 }, (_, i) => { const a = TAU * i / 12, x = Math.cos(a) * rx, z = Math.sin(a) * rz; return [mx + x * Math.cos(w) - z * Math.sin(w), 0, mz + x * Math.sin(w) + z * Math.cos(w)]; });
      tint(m, () => { lappen(bogen(-.0085, .0185, .0115, .0195, .42), [-.006, .0002, .014], .96); lappen(bogen(.0105, .0125, .0098, .0128, -.5), [.0085, -.0004, .009], .86); });
      tint(m, () => { const q = [0, 1, 0], punkt = (x, z, r, y) => { for (const h of [y, -y]) for (let i = 0; i < 10; i++) { const a = i * TAU / 10, b = a + TAU / 10; m.blatt([x, h, z], [x + Math.cos(a) * r, h, z + Math.sin(a) * r], [x + Math.cos(b) * r, h, z + Math.sin(b) * r], q, q, q, tone(C.white, .74), 0, tone(C.white, .6), tone(C.white, .6)); } }; punkt(-.0125, .0265, .0031, .0005); punkt(.0125, .0155, .0024, .0009); });
    },
    falterleib(m) {
      const d = hex('#5b4a66'); koerper(m, [[-.019, 0, 0, 0], [-.014, .0021, .0021, 0], [-.004, .0027, .0027, .0004], [.004, .0033, .0034, .0008], [.0085, .0021, .0021, .0008], [.0115, .003, .0029, .001], [.0145, 0, 0, .001]], 9, 1, () => [d, false]);
      for (const s of [-1, 1]) { m.rod([s * .001, .003, .013], [s * .0062, .0085, .0225], .0004, .0003, d, 0, 3, false); m.ball([s * .0062, .0085, .0225], .0009, d, 0, { seg: 5, rings: 3 }); }
    },
    gluehwurm(m) { m.push([0, .002, .0105], EX, EY, EZ).ball([0, 0, 0], .0056, hex('#6d5a5e'), 0, { seg: 10, rings: 6, sz: 1.35 }).pop(); tint(m, () => m.push([0, 0, -.001], EX, EY, EZ).ball([0, 0, 0], .0098, C.white, MAT.GLOW, { seg: 12, rings: 7, sz: 1.15 }).pop()); },
    /** Ein Blatt, das vom Baum segelt */
    laub(m) { tint(m, () => { const n = [0, 1, 0], P = [[0, .0135], [.0105, .006], [.0118, -.003], [.0072, -.0115], [0, -.0165]]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [a, b] = [P[i], P[i + 1]], k = z => -.0035 * Math.abs(z) / .0165; m.blatt([0, k(a[1]), a[1]], [s * a[0], .0035, a[1]], [s * b[0], .0035, b[1]], n, n, n, tone(C.white, .84), 0, C.white, tone(C.white, 1.05)); m.blatt([0, k(a[1]), a[1]], [s * b[0], .0035, b[1]], [0, k(b[1]), b[1]], n, n, n, tone(C.white, .84), 0, tone(C.white, 1.05), tone(C.white, .84)); } }); m.rod([0, -.003, -.0165], [0, 0, -.0245], .0007, .0005, C.bark, 0, 4, false); },
    flocke(m) { const n = EY, w = hex('#f8fcff'); m.push([0, 0, 0], EX, EY, EZ).ball([0, 0, 0], .0034, w, MAT.GLOW, { seg: 7, rings: 4 }).pop(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6, d = [Math.cos(a), 0, Math.sin(a)], q = [-d[2], 0, d[0]], P = (r, s) => V.add(V.mul(d, r), V.mul(q, s)); m.blatt(P(.0005, -.0019), P(.0098, 0), P(.0005, .0019), n, n, n, w, MAT.GLOW); for (const s of [-1, 1]) m.blatt(P(.0042, 0), P(.0082, s * .0036), P(.0062, 0), n, n, n, w, MAT.GLOW); } },
  });
}
SM.KLEIN = ['spatz', 'spatzbeine', 'spatzkopf', 'fluegell', 'fluegelr', 'katzglied', 'katzball', 'katzkopf', 'katzkopfzu', 'falter', 'falterleib', 'gluehwurm', 'laub', 'flocke'];
SM.PROP_NAMES.push(...SM.KLEIN); SM.MOVING.push(...SM.KLEIN);

/* ================= Was die Tiere über die Umgebung wissen ================= */
/** Beim Bauen einer Zelle gleich merken, wie hoch sie reicht und wo auf dem First ein Vogel sitzen kann */
{
  const bau = SM.Colony.prototype.buildCell;
  SM.Colony.prototype.buildCell = function (c) { const b = bau.call(this, c); SM.merkeDach(this, c, b.solid.v); return b; };
}
SM.merkeDach = (C, c, v) => {
  const H = C.gipfel ||= new Float32Array(C.p.N), F = C.firste ||= new Map(); let oben = 0, dach = 0; F.delete(c);
  for (let i = 0; i < v.length; i += 13) { const r = v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2]; if (r > oben) oben = r; if (v[i + 9] === MAT.ROOF && r > dach) dach = r; }
  H[c] = Math.sqrt(oben); if (!dach || C.spin.get(c)?.length || C.kindAt(c, C.topOf(c)) !== HAUS) return; dach = Math.sqrt(dach);
  /* Dreiecke der obersten Handbreit und mögliche Plätze darin */
  const T = [], W = [], o = C.p.cells[c]; for (let i = 0; i < v.length; i += 39) { let hoch = false; for (let k = 0; k < 39; k += 13) if (Math.hypot(v[i + k], v[i + k + 1], v[i + k + 2]) > dach - .05) hoch = true; if (!hoch) continue; T.push(i); if (v[i + 9] === MAT.ROOF) for (let k = 0; k < 39; k += 13) { const p = [v[i + k], v[i + k + 1], v[i + k + 2]]; if (V.len(p) > dach - .03 && !W.some(q => V.dist(p, q) < .13) && W.length < 12) W.push(p); } }
  /** Höchster Punkt genau über dieser Richtung */
  const lot = d => { let best = 0; for (const i of T) { const A = [v[i], v[i + 1], v[i + 2]], a = V.sub([v[i + 13], v[i + 14], v[i + 15]], A), b = V.sub([v[i + 26], v[i + 27], v[i + 28]], A), P = V.cross(d, b), D = V.dot(a, P); if (Math.abs(D) < 1e-9) continue; const u = -V.dot(A, P) / D; if (u < -.001 || u > 1.001) continue; const Q = V.cross(V.mul(A, -1), a), w = V.dot(d, Q) / D; if (w < -.001 || u + w > 1.002) continue; const t = V.dot(b, Q) / D; if (t > best) best = t; } return best; };
  const rauch = C.puffs.get(c) || [], gut = []; for (const w of W) { const p = V.lerp(w, V.mul(o.dir, V.dot(w, o.dir)), .1), d = V.norm(p), X = V.tangent(o.ax, d), Y = V.cross(d, X), h = lot(d); if (h < dach - .06 || h > dach + .025 || rauch.some(q => V.dist(q, p) < .28)) continue;
    /* rundum darf nichts höher stehen: kein Schornstein, keine Spitze */
    let frei = true; for (let k = 0; k < 4 && frei; k++) { const a = k * TAU / 4, q = V.norm(V.add(V.mul(d, h), V.add(V.mul(X, Math.cos(a) * .035), V.mul(Y, Math.sin(a) * .035)))); if (lot(q) > h + .012) frei = false; } if (frei) gut.push(V.mul(d, h - .001)); if (gut.length > 3) break; }
  if (gut.length) F.set(c, gut);
};
/** Glühwürmchen sind Lichtpunkte, die der Renderer selbst schweben lässt. Neben Häusern rücken sie zur Mitte ihrer Zelle, damit keines durch die Wand fliegt. Aus der Nähe wären sie zu groß: nah 0..1 lässt sie schrumpfen, dafür bekommen sie einen Körper, siehe wuermer(). */
{
  const alt = SM.Renderer.prototype.setFireflies;
  SM.Renderer.prototype.setFireflies = function (rows) {
    if (rows !== this.ffReihen) { const C = SM.game?.colony, L = SM.Life.prototype.zelleBei; let c = 0; if (C) for (let i = 0; i < rows.length; i += 10) { const p = [rows[i], rows[i + 1], rows[i + 2]], l = V.len(p), o = C.p.cells[c = L.call({ p: C.p }, V.mul(p, 1 / l), c)]; if (!o.nb.some(q => C.gf(q))) continue; const q = V.mul(V.norm(V.lerp(o.dir, V.mul(p, 1 / l), .3)), l); rows[i] = q[0]; rows[i + 1] = q[1]; rows[i + 2] = q[2]; } this.ffReihen = rows; }
    const k = this.ffNah || 0; if (!k) { alt.call(this, rows); return; } const a = rows.slice(); for (let i = 7; i < a.length; i += 10) a[i] *= mix(1, .42, k); alt.call(this, a);
  };
}
/** So hoch und breit sind Dinge, denen man im Flug ausweicht: [Halbmesser, Höhe] */
SM.WIPFEL = { tree: [.44, 1.28], pine: [.34, 1.12], bigtree: [1.1, 3.2], shroom: [.26, .7], lantern: [.09, .82], maypole: [.5, 1.44], parasol: [.38, .78], signpost: [.24, .6], statue: [.24, .85], laundry: [.4, .58], fountain: [.5, .7], halt: [.45, .72], geode: [.5, 1.1], hive: [.14, .36], capsule: [.56, 1.2], flag: [.3, .75], vogelhaus: [.12, .75], topiary: [.16, .6], scare: [.25, .6], bush: [.24, .28], rock: [.26, .2], crystal: [.18, .6], stump: [.13, .2], bench: [.24, .34], sheep: [.17, .32], veg: [.3, .26] };
/** Wo Spatzen gern sitzen: Punkte im Modell [x, y, z] */
SM.SITZPLATZ = {
  lantern: [[0, .8, 0]], signpost: [[0, .558, 0]], bench: [[-.13, .316, -.078], [.02, .316, -.078], [.15, .316, -.078]],
  fountain: Array.from({ length: 7 }, (_, i) => [Math.cos(i * TAU / 7) * .44, .15, Math.sin(i * TAU / 7) * .44]),
};
/** Blüte im Modell, auf der ein Falter landet */
SM.BLUETE = { flower: [.0805, .137, 0], tulpe: [.0748, .193, 0], sonnenhut: [.069, .23, 0], leuchtkelch: [.069, .183, 0] };

/* ================= Leben ================= */
{
  const P0 = SM.Life.prototype, merken = P0.merkeHindernisse, setzen = P0.hinsetzen;
  P0.merkeHindernisse = function (by) { merken.call(this, by); this.kleinOrte(by); };
  /* Katzen haben je Zelle eine eigene Stelle ohne hohes Gras */
  const stelle = P0.spot; P0.spot = function (m, q) { return m.stellen?.get(q) || stelle.call(this, m, q); };
  P0.hinsetzen = function (m) { return setzen.call(this, m) || this.zuschauen(m); };
}
/* Haltungen der Katze. rs: Wirbelsäule vom Becken zur Brust, k: Kopf, w: Kopfneigung, vl vr hl hr: Pfoten, s: Schwanz, knick: Beugung der Beine. x ist links, z vorn */
SM.KATZE = (() => {
  const H = o => [...o.rs.flat(), ...o.k, ...o.w, ...o.vl, ...o.vr, ...o.hl, ...o.hr, ...o.s.flat(), o.knick];
  return {
    steht: H({ rs: [[0, .098, -.062], [0, .1, -.022], [0, .099, .02], [0, .102, .056]], k: [0, .138, .083], w: [0, .04, 0], vl: [.021, 0, .056], vr: [-.021, 0, .056], hl: [.024, 0, -.066], hr: [-.024, 0, -.066], s: [[0, .128, -.128], [0, .185, -.148], [.008, .232, -.128]], knick: 1 }),
    sitzt: H({ rs: [[0, .044, -.04], [0, .062, -.034], [0, .086, -.012], [0, .11, .012]], k: [0, .152, .022], w: [0, .06, 0], vl: [.017, 0, .04], vr: [-.017, 0, .04], hl: [.041, 0, .022], hr: [-.041, 0, .022], s: [[.05, .014, -.078], [.088, .012, -.02], [.066, .012, .042]], knick: .55 }),
    streckt: H({ rs: [[0, .118, -.052], [0, .1, -.016], [0, .073, .022], [0, .052, .06]], k: [0, .078, .09], w: [0, -.22, 0], vl: [.024, 0, .135], vr: [-.024, 0, .135], hl: [.025, 0, -.062], hr: [-.025, 0, -.062], s: [[0, .165, -.1], [0, .222, -.102], [.006, .262, -.07]], knick: .7 }),
    schlaeft: H({ rs: [[.026, .036, -.046], [-.026, .038, -.045], [-.05, .038, .002], [-.022, .036, .043]], k: [.026, .031, .043], w: [.95, .2, .22], vl: [.02, .006, .012], vr: [.004, .006, .022], hl: [.026, .006, -.002], hr: [.012, .006, -.01], s: [[.074, .014, -.03], [.086, .013, .022], [.06, .013, .073]], knick: 0 }),
  };
})();
SM.FELL = [ /* Fell, Streifen, Pfoten und Latz, Schwanzspitze */
  ['#e9a869', '#d58d50', '#fbf0de', '#fbf0de'], ['#9790bf', '#7f77aa', '#efeaf6', '#7f77aa'], ['#5a5278', '#524a6f', '#fbf0de', '#fbf0de'], ['#f4e6cc', '#ecd8b8', '#c9a48b', '#bd9580', 1],
].map(z => z.map(q => q === 1 ? 1 : hex(q)));
SM.GEFIEDER = ['#c9977a', '#b6a9d9', '#97b4d8', '#d8a8a2', '#c2ad86'].map(hex);
SM.FALTERFARBEN = ['#ffd27a', '#a9c8ff', '#ffb0c0', '#fff2d8', '#cdb4ff'].map(hex);

Object.assign(SM.Life.prototype, {
  /** Nach jeder Änderung am Mond: Sitzplätze, Blüten und Bäume neu sammeln. Wer noch einen gültigen Platz hat, bleibt sitzen. */
  kleinOrte(by) {
    const C = this.c, P = this.p, K = this.klein ||= { voegel: [], schwaerme: [], katzen: [], falter: [], wuermer: [], laub: [], schauer: new Map(), uhr: 0, laubZeit: 0 }, alt = new Map((K.orte || []).map(o => [o.key, o])), orte = K.orte = [];
    const neu = (key, p, art, c, f) => { const a = alt.get(key), o = a && V.dist(a.p, p) < .01 ? a : { key, p, art, c, f, up: V.norm(p), wer: null }; orte.push(o); };
    K.wipfel = new Map(); for (const t in SM.WIPFEL) for (const d of by[t] || []) { const [r, h] = SM.WIPFEL[t]; let L = K.wipfel.get(d.cell); if (!L) K.wipfel.set(d.cell, L = []); L.push({ p: d.p, r: r * d.s, h: V.len(d.p) + h * d.s }); }
    for (const t in SM.SITZPLATZ) for (const d of by[t] || []) { const X = V.cross(d.up, d.f); SM.SITZPLATZ[t].forEach(([x, y, z], i) => neu(d.key + '/' + i, V.add(V.mad(d.p, d.up, y * d.s), V.add(V.mul(X, x * d.s), V.mul(d.f, z * d.s))), t, d.cell, t === 'bench' ? d.f : null)); }
    for (const [c, L] of C.firste || []) if (C.gf(c)) L.forEach((p, i) => neu('first' + c + '/' + i, p, 'first', c));
    K.bluete = new Map(); for (const t in SM.BLUETE) for (const d of by[t] || []) { const [x, y] = SM.BLUETE[t]; let L = K.bluete.get(d.cell); if (!L) K.bluete.set(d.cell, L = []); if (L.length < 9) L.push({ c: d.cell, p: V.add(V.mad(d.p, d.up, y * d.s), V.mul(V.cross(d.up, d.f), x * d.s)), up: d.up }); }
    K.gruen = new Map(); for (const t of ['tuft', 'flower', 'tulpe', 'sonnenhut', 'glocke', 'leuchtkelch', 'wheat']) for (const d of by[t] || []) { let L = K.gruen.get(d.cell); if (!L) K.gruen.set(d.cell, L = []); L.push(d.p); }
    K.baeume = []; for (const t of ['tree', 'pine', 'bigtree']) for (const d of by[t] || []) K.baeume.push({ d, hoch: { tree: .72, pine: .5, bigtree: 1.9 }[t] * d.s, breit: { tree: .3, pine: .2, bigtree: .8 }[t] * d.s });
    K.revier = P.cells.filter(o => this.ok(o.id) && C.dist[o.id] <= 2 && (!this.comp || this.comp[o.id] === this.gebiet)).map(o => o.id);
    for (const v of K.voegel) if (v.ort) { if (v.ort.art === 'boden' ? !this.ok(v.ort.c) || !this.platzFrei(v.ort.p, v.ort.c) : !orte.includes(v.ort)) v.weg = true; }
    for (const f of K.falter) if (f.ziel && !K.bluete.get(f.ziel.c)?.some(b => V.dist(b.p, f.ziel.p) < .01)) f.ziel = null;
    for (const k of K.katzen) if (k.liegt) this.katzeImWeg(k, true);
  },
  /** Zelle unter einer Richtung, von einer nahen Zelle aus gesucht */
  zelleBei(d, c) { const Z = this.p.cells; for (let n = 0; n < 40; n++) { let b = V.dot(Z[c].dir, d), q = c; for (const k of Z[c].nb) { const w = V.dot(Z[k].dir, d); if (w > b) { b = w; q = k; } } if (q === c) return c; c = q; } return c; },
  /** Steht hier am Boden nichts im Weg? */
  platzFrei(p, c, luft = .05) {
    const K = this.klein; for (const q of [c, ...this.p.cells[c].nb]) for (const o of K.wipfel.get(q) || []) if (V.dist(p, o.p) < Math.min(o.r, .36) + luft) return false;
    for (const g of K.gruen.get(c) || []) if (V.dist(p, g) < .095) return false; return true;
  },
  bodenPlatz(c, nah) {
    if (!this.ok(c)) return null; const C = this.c, P = this.p; for (let i = 0; i < 7; i++) { const d = nah ? V.norm(V.add(nah.p, V.mul(V.rot(V.tangent(P.cells[c].ax, nah.up), nah.up, Math.random() * TAU), .14 + Math.random() * .4))) : P.dirAt(c, Math.random() * TAU, Math.random() * .6), q = this.zelleBei(d, c); if (!this.ok(q) || C.pond(q) || C.path[q] === 3) continue; const p = V.mul(d, this.foot(d, q, q)); if (this.platzFrei(p, q) && !this.klein.voegel.some(v => v.ort && V.dist(v.ort.p, p) < .1)) return { p, up: d, art: 'boden', c: q, wer: null }; } return null;
  },

  /** Einmal je Bild, aufgerufen aus life.js */
  kleinleben(dt, time, eye) {
    const K = this.klein, R = this.R, G = SM.game, Z = {}; for (const n of SM.KLEIN) Z[n] = []; const fertig = () => { for (const n of SM.KLEIN) if (Z[n].length || R.inst[n].n) R.setInstances(n, Z[n]); }; if (!K || !G) { fertig(); return; }
    const m = this.K.folge, C = this.c; K.sonne = G.folge?.star || R.ls?.sun || [0, 0, 1];
    /* Bezugspunkt: worum sich das Bild gerade dreht. Aus großer Höhe ist nichts davon zu sehen. */
    const drin = m?.wo === 'drin' && !!this.raum, fort = m?.wo === 'schiff', bei = K.bei = m ? m.pos || this.p.cells[m.from]?.dir : G.blick ? G.blick.at : V.mul(G.cam.f, this.p.R), weit = V.dist(eye, bei); K.nahe = !fort && isFinite(weit) && V.len(bei) < this.p.R + 12 && V.len(bei) > this.p.R * .8 && weit < 9; K.tag = V.dot(V.norm(bei), K.sonne);
    K.beiC = K.nahe ? this.zelleBei(V.norm(bei), K.beiC ?? 0) : null; K.auge = eye; K.uhr += dt;
    if (!fort) { this.spatzen(dt, time, Z); this.katzen(dt, time, Z); this.schauen(dt); }
    if (!drin) { this.falterflug(dt, time, Z); this.wuermer(dt, time, Z); this.herabfallen(dt, time, Z); }
    const nah = (R.ffNah || 0) + clamp((m && !fort || weit < 4 ? 1 : 0) - (R.ffNah || 0), -dt * 1.2, dt * 1.2); if (nah !== (R.ffNah || 0)) { R.ffNah = nah; if (R.ffReihen) R.setFireflies(R.ffReihen); }
    fertig();
  },
  helligkeit(p) { return smooth(-.16, .22, V.dot(V.norm(p), this.klein.sonne)); },
  sichtbarkeit(p) { return smooth(13, 10, V.dist(p, this.klein.auge)); },
  /** Freier Himmel: weder Haus noch Brücke darüber */
  offen(c) { const C = this.c; if (C.gf(c)) return false; for (let l = 0; l < C.L; l++) if (C.get(c, l) || C.bridge(c, l) >= 0) return false; return true; },
  irgendwo(c, n) { for (let i = 0; i < n; i++) { const L = this.p.cells[c].nb; c = L[Math.floor(Math.random() * L.length)]; } return c; },

  /* ---------- Mondspatzen ---------- */
  spatzen(dt, time, Z) {
    const K = this.klein, soll = this.c.count < 3 || !K.revier.length ? 0 : Math.min(15, 3 + Math.floor(this.c.count / 5));
    while (K.voegel.length < soll) { const S = K.schwaerme.find(s => s.n < s.soll) || (K.schwaerme.push({ n: 0, soll: 2 + Math.floor(Math.random() * 3), rast: 8 + Math.random() * 30 }), K.schwaerme[K.schwaerme.length - 1]); if (!S.mitte) S.mitte = this.rastplatz(null); if (!S.mitte) return; const ort = S.n ? this.nebenan(S.mitte) : S.mitte; if (!ort) { S.soll = S.n; if (!S.n) K.schwaerme.pop(); if (++K.fehl > 20) return; K.fehl ||= 1; continue; } S.n++; const v = { S, ort, p: [...ort.p], up: ort.up, f: ort.f || V.tangent(V.rot(this.p.cells[ort.c].ax, ort.up, Math.random() * TAU), ort.up), dreh: { d: 0 }, col: SM.GEFIEDER[(this.p.themeId + Math.floor(Math.random() * 2.6)) % 5], s: 1.02 + Math.random() * .2, gr: 0, t: Math.random() * 2, kopf: { p: [0, 0, 0], v: [0, 0, 0] }, blick: [0, 0], nick: 0, falt: { p: [1], v: [0] }, schlag: Math.random() * 6, nr: K.nr = (K.nr || 0) + 1 }; ort.wer = v; K.voegel.push(v); }
    if (K.voegel.length > soll) for (const v of K.voegel.slice(soll)) v.geht = true;
    /* Schwärme ziehen ab und zu gemeinsam weiter */
    for (const S of K.schwaerme) { S.rast -= dt; if (S.rast < 0) { S.rast = 25 + Math.random() * 40; this.aufscheuchen(S, null); } }
    let tot = false; for (const v of K.voegel) { this.spatz(v, dt, time, Z); if (v.geht && v.gr <= 0) tot = true; }
    if (tot) { for (const v of K.voegel) if (v.geht && v.gr <= 0) { if (v.ort?.wer === v) v.ort.wer = null; v.S.n--; v.S.soll = v.S.n; } K.voegel = K.voegel.filter(v => !(v.geht && v.gr <= 0)); K.schwaerme = K.schwaerme.filter(s => s.n > 0); }
  },
  /** Ein Platz für den ganzen Schwarm: gern in der Nähe des Geschehens, nie dort, wo jemand steht. weg: wovor er flieht */
  rastplatz(weg, von) {
    const K = this.klein; let best = null, bw = -9; for (let i = 0; i < 12; i++) { const o = K.orte.length && Math.random() < .55 ? K.orte[Math.floor(Math.random() * K.orte.length)] : this.bodenPlatz(K.nahe && Math.random() < .5 ? this.irgendwo(K.beiC, 2) : K.revier[Math.floor(Math.random() * K.revier.length)]); if (!o || o.wer) continue; if (weg && V.dist(o.p, weg) < 1.5 || this.folk.some(m => m.wo === 'draussen' && m.pos && V.dist(m.pos, o.p) < .95)) continue; let w = Math.random() * .8; if (K.nahe) { const e = V.dist(o.p, K.bei); w += smooth(7, 2.4, e) * 1.6 - smooth(1.4, .7, e); } if (von) w -= smooth(3, 8, V.dist(o.p, von)) * 1.8; if (o.art === 'boden') w += this.c.path[o.c] ? .35 : .15; if (w > bw) { bw = w; best = o; } } return best;
  },
  nebenan(M) {
    const K = this.klein, L = K.orte.filter(o => !o.wer && o !== M && V.dist(o.p, M.p) < 1.1); if (M.art !== 'boden' && L.length && Math.random() < .8) return L[Math.floor(Math.random() * L.length)];
    return this.bodenPlatz(this.ok(M.c) ? M.c : this.p.cells[M.c].nb.find(q => this.ok(q)) ?? M.c, M.art === 'boden' ? M : null) || L[0] || null;
  },
  aufscheuchen(S, weg) { const M = this.rastplatz(weg, S.mitte?.p); if (!M) return false; S.mitte = M; let n = 0; for (const v of this.klein.voegel) if (v.S === S && !v.flug && !v.start) v.start = { t: weg && n === 0 ? .01 : .06 + n * .1 + Math.random() * .22, weg }, n++; return true; },
  /** Flugbahn als Bogen über alles, was dazwischen steht; null: kein Weg */
  flugbahn(A, B, ca, dachA, dachB) {
    const C = this.c, P = this.p, K = this.klein, a = V.norm(A), b = V.norm(B), ra = V.len(A), rb = V.len(B), l = V.dist(A, B), S = V.cross(V.tangent(V.sub(B, A), a), a); if (l < .05 || l > 14) return null;
    for (let vers = 0; vers < 3; vers++) {
      const seite = (vers === 2 ? 0 : (Math.random() < .5 ? -1 : 1) * l * (.08 + Math.random() * .14)) / P.R; let H = .22 + .1 * l, c = ca, gut = true; const n = Math.ceil(clamp(l * 12, 16, 90));
      for (let i = 1; i < n && gut; i++) { const u = i / n, d = this.bahnRichtung(a, b, S, seite, u); c = this.zelleBei(d, c); const vonA = Math.acos(clamp(V.dot(d, a), -1, 1)) * P.R, zuB = Math.acos(clamp(V.dot(d, b), -1, 1)) * P.R; if (C.pads.includes(c) || C.kindAt(c, C.base(c)) === HAFEN) { gut = false; break; }
        let noetig = Math.min(vonA, zuB) < .08 ? 0 : P.cells[c].nb.some(q => C.base(q) !== C.base(c)) ? P.R + P.height(d, c) + .07 : P.levelR(C.base(c)) + (Math.min(vonA, zuB) < .3 ? 0 : .22); if (!(C.gf(c) ? dachA && vonA < .5 || dachB && zuB < .5 : vonA < .3 || zuB < .3)) noetig = Math.max(noetig, (C.gipfel?.[c] || 0) + .09 + (C.spin.get(c)?.length ? 1.5 : 0)); for (const q of [c, ...P.cells[c].nb]) for (const w of K.wipfel.get(q) || []) { if (vonA < .12 || zuB < .12 || w.h + .07 < noetig) continue; const x = V.sub(w.p, V.mul(d, V.dot(w.p, d))); if (V.dot(x, x) < (w.r + .06) ** 2) noetig = w.h + .07; }
        const bu = 1 - (1 - 2 * u) ** 4, fehlt = noetig - mix(ra, rb, smooth(0, 1, u)); if (fehlt > 0) H = Math.max(H, fehlt / bu); if (H > (vers ? 2.6 : 1.4)) gut = false; }
      if (gut) return { a, b, ra, rb, S, seite, H, T: .7 + l / 1.45 + H * .3, t: 0 };
    } return null;
  },
  bahnRichtung(a, b, S, seite, u) { return V.norm(V.mad(V.lerp(a, b, u), S, seite * Math.sin(u * Math.PI))); },
  bahnPunkt(F, t) { const x = clamp(t / F.T), u = x * x * x * (x * (x * 6 - 15) + 10) * .5 + smooth(0, 1, x) * .5; return V.mul(this.bahnRichtung(F.a, F.b, F.S, F.seite, u), mix(F.ra, F.rb, smooth(0, 1, u)) + F.H * (1 - (1 - 2 * u) ** 4)); },
  spatz(v, dt, time, Z) {
    const K = this.klein, C = this.c; v.gr = clamp(v.gr + (v.geht ? -dt : dt) * 1.5); let nick = 0, luft = 0;
    if (v.weg && !v.flug && !v.start) { v.start = { t: Math.random() * .2 }; v.S.mitte = this.rastplatz(null, v.p) || v.S.mitte; }
    if (v.start) { v.start.t -= dt; if (v.start.t <= 0 && !v.sprung && K.abflug !== time) { /* abheben, höchstens einer je Bild */ K.abflug = time;
      const dachA = v.ort.art === 'first'; let F = null, z = null; for (let i = 0; i < 4 && !F; i++) { z = i || v.S.mitte?.wer || !v.S.mitte ? this.nebenan(v.S.mitte || v.ort) : v.S.mitte; if (!z || z.wer || v.start.weg && V.dist(z.p, v.start.weg) < 1.1) { z = null; continue; } F = this.flugbahn(v.p, z.p, v.ort.c, dachA, z.art === 'first'); }
      if (F) { if (v.ort.wer === v) v.ort.wer = null; v.ort = z; z.wer = v; v.flug = F; v.start = null; v.weg = false; v.pick = 0; } else { v.start.t = .3 + Math.random() * .4; v.start.n = (v.start.n || 0) + 1; if (v.start.n > 3) { v.S.mitte = this.rastplatz(null); if (v.start.n > 9) { v.start = null; if (v.weg) v.neu = true; } } } } }
    if (v.neu) { /* eingemauert: verblasst und taucht woanders wieder auf */ v.gr -= dt * 3.5; if (v.gr <= 0) { const o = this.rastplatz(null); v.gr = 0; if (o) { if (v.ort.wer === v) v.ort.wer = null; v.ort = o; o.wer = v; v.p = [...o.p]; v.neu = v.weg = false; } } }
    if (v.flug) {
      const F = v.flug; F.t += dt; const p = this.bahnPunkt(F, F.t), q = this.bahnPunkt(F, F.t + .03), w = V.mul(V.sub(q, p), 1 / .03), up = V.norm(p), rest = F.T - F.t; v.p = p; v.up = up; const quer = V.sub(w, V.mul(up, V.dot(w, up))), l = V.len(quer), steig = V.dot(w, up); const ziel = rest < .3 && v.ort.f ? v.ort.f : l > .05 ? quer : v.f; v.f = SM.drehe(v.dreh, v.f, ziel, up, 8, dt, 9);
      const bremst = smooth(.62, .3, rest) * smooth(0, .12, rest); nick = -clamp(steig * .28, -.42, .7) * smooth(0, .25, F.t) * smooth(.1, .5, rest) - .75 * bremst; v.blick = [0, .25 * bremst + clamp(-nick * .55, -.3, .3)];
      /* Spatzen fliegen im Wechsel: ein paar Schläge, kurz gleiten */
      const gleitet = F.t > .7 && rest > .8 && Math.sin((F.t + v.nr) * 5.2) > .35 ? 1 : 0; v.kraft = mix(v.kraft ?? 1, gleitet ? .12 : 1, 1 - Math.exp(-dt * 14)); v.schlag += dt * TAU * (7.5 + 2 * bremst) * mix(.25, 1, v.kraft); if (F.t >= F.T) { v.flug = null; v.p = [...v.ort.p]; v.up = v.ort.up; v.t = .5 + Math.random() * .6; }
    } else if (v.sprung) { const s = v.sprung; s.t += dt; const x = clamp(s.t / s.T), u = smooth(0, 1, x); v.p = V.lerp(s.a, s.b, u); v.up = V.norm(v.p); luft = s.h * Math.sin(Math.PI * x) ** 2; v.f = SM.drehe(v.dreh, v.f, s.f, v.up, 10, dt, 10); if (x >= 1) { v.sprung = null; v.t = .12 + Math.random() * (Math.random() < .5 ? .25 : 1.6); } }
    else {
      v.t -= dt; v.f = SM.drehe(v.dreh, v.f, v.f, v.up, 12, dt); if (v.pick) { v.pickT -= dt; if (v.pickT <= 0) { v.pick--; v.pickT = v.pick % 2 ? .13 : .1 + Math.random() * .22; } nick = v.pick % 2 ? .92 : .15; v.blick[1] = v.pick % 2 ? .35 : 0; v.blick[0] *= .8; if (!v.pick) v.t = .3 + Math.random(); }
      else if (v.t <= 0 && K.nahe) this.spatzTut(v); else if (v.t <= 0) v.t = 1;
      /* Kommt jemand näher, fliegen alle auf; reihum geprüft */
      if (!v.start && (v.nr + (K.takt = (K.takt || 0) + 1)) % 3 === 0) { let wer = null; for (const m of this.folk) { if (m.wo !== 'draussen' || !m.pos) continue; const x = m.pos[0] - v.p[0], y = m.pos[1] - v.p[1], z = m.pos[2] - v.p[2], q = x * x + y * y + z * z; if (q < (m.gang > .15 ? .46 : .1)) { wer = m.pos; break; } } if (!wer) for (const k of K.katzen) if (k.pos && k.art !== 'schlaeft' && V.dist(k.pos, v.p) < .5) wer = k.pos; if (wer && !this.aufscheuchen(v.S, wer)) v.start = { t: .2, weg: wer }; }
    }
    /* Haltung federt: Kopf dreht flink, der Körper wippt nach */
    SM.feder(v.kopf, [v.blick[0], v.blick[1], nick], v.flug ? 11 : 17, dt); SM.feder(v.falt, [v.flug ? 0 : 1], v.flug ? 22 : 15, dt); const gr = v.gr * this.sichtbarkeit(v.p); if (gr < .02) return;
    const s = v.s * gr * 1.12, up = v.up, X = V.cross(up, v.f), n = v.kopf.p[2], U = V.rot(up, X, n), F = V.rot(v.f, X, n), atem = 1 + .012 * Math.sin(time * 5 + v.nr), p0 = V.mad(v.p, up, luft), O = V.add(V.mad(p0, up, .008 * Math.max(0, n) * (v.flug ? 0 : 1) * s), V.mul(V.sub(up, U), .016 * s)), ort = (x, y, z) => V.add(V.mad(O, U, y * s), V.add(V.mul(X, x * s), V.mul(F, z * s)));
    Z.spatz.push({ p: O, up: U, f: F, s: s * atem, col: v.col }); { const a = 1.25 * (1 - clamp(v.falt.p[0])) * (1 - smooth(.6, .25, v.flug ? v.flug.T - v.flug.t : 0)) * (v.flug ? 1 : 0); v.bein = mix(v.bein || 0, a, 1 - Math.exp(-dt * 12)); const w = v.bein, n = 1 - w / 1.25; Z.spatzbeine.push({ p: V.lerp(ort(0, .0185, .002), V.add(V.mad(p0, up, .0145 * s), V.mul(v.f, .002 * s)), n), up: V.rot(V.norm(V.lerp(U, up, n * .9)), X, w), f: V.rot(V.tangent(F, V.norm(V.lerp(U, up, n * .9))), X, w), s }); } { const g = v.kopf.p[0], h = v.kopf.p[1] - n * (v.flug ? .75 : .1), fk = V.rot(V.rot(F, U, g), V.rot(X, U, g), h), uk = V.rot(U, V.rot(X, U, g), h); Z.spatzkopf.push({ p: ort(0, .0485, .0215), up: uk, f: fk, s, col: v.col }); }
    /* Flügel: angelegt liegen sie an der Seite, offen schlagen sie; beim Heben knicken sie leicht ein */
    const e = clamp(v.falt.p[0]), k = v.kraft ?? 1, hub = Math.sin(v.schlag) * mix(.16, .92, k) + .14, knick = .3 * Math.max(0, Math.cos(v.schlag)) * k; for (const q of [1, -1]) {
      const A = V.mul(X, q), offenS = V.norm(V.add(V.add(V.mul(A, Math.cos(hub)), V.mul(U, Math.sin(hub))), V.mul(F, -.12 - knick))), offenN = V.add(V.mul(U, Math.cos(hub)), V.mul(A, -Math.sin(hub))), zuS = V.norm(V.add(V.mul(F, -1), V.add(V.mul(U, -.05), V.mul(A, -.2)))), zuN = V.norm(V.add(V.mul(A, 1), V.mul(U, .32))), S = V.norm(V.lerp(offenS, zuS, e)), N = V.tangent(V.lerp(offenN, zuN, e), S); Z[q > 0 ? 'fluegell' : 'fluegelr'].push({ p: ort(q * mix(.0195, .0308, e), mix(.046, .0325, e), mix(.012, .0135, e)), up: N, f: S, s: s * mix(1.12, .92, e), col: v.col });
    }
  },
  /** Was ein sitzender Spatz als Nächstes tut */
  spatzTut(v) {
    const x = Math.random(), o = v.ort, K = this.klein; if (v.start) { v.t = .2; return; }
    if (o.art === 'boden' && x < .34) { v.pick = 2 * (1 + Math.floor(Math.random() * 3)); v.pickT = .05; return; } if (o.art === 'fountain' && x < .3) { v.pick = 2; v.pickT = .05; v.f = V.tangent(v.f, v.up); return; }
    if (o.art === 'boden' && x < .72) { for (let i = 0; i < 4; i++) { const d = V.rot(v.f, v.up, (Math.random() - .5) * 2.4), n = V.norm(V.mad(v.p, d, .045 + Math.random() * .05)), c = this.zelleBei(n, o.c); if (c !== o.c) continue; const b = V.mul(n, this.foot(n, c, c)); if (Math.abs(V.len(b) - V.len(v.p)) > .035 || !this.platzFrei(b, c, .04) || K.voegel.some(q => q !== v && V.dist(q.p, b) < .085)) continue; v.sprung = { a: v.p, b, t: 0, T: .24, h: .02, f: d }; v.ort = { ...o, p: b, up: n, wer: v }; v.blick = [0, 0]; return; } }
    else if (x < .8 && o.art !== 'boden') { const f = V.rot(v.f, v.up, (o.f ? (Math.random() < .5 ? 0 : Math.PI) + Math.atan2(V.dot(V.cross(v.f, o.f), v.up), V.dot(v.f, o.f)) + (Math.random() - .5) * .6 : (Math.random() - .5) * 2.2)); v.sprung = { a: v.p, b: v.p, t: 0, T: .36, h: .014, f }; return; }
    v.blick = [(Math.random() - .5) * 2.1, (Math.random() - .6) * .5]; v.t = .35 + Math.random() * 1.6;
  },

  /* ---------- Katzen ---------- */
  katzen(dt, time, Z) {
    const K = this.klein, frei = K.revier, soll = !frei.length || this.c.count < 5 || !this.wohn?.length ? 0 : this.c.count < 22 ? 1 : 2;
    while (K.katzen.length < soll) { const w = this.wohn[Math.floor(hash(this.p.seed, 71, K.katzen.length) * this.wohn.length)], c = this.ok(w.out) ? w.out : frei[0], nr = K.katzen.length; K.katzen.push({ id: -10 - nr, nr, from: c, to: c, last: c, t: 1, oa: hash(c, 3) * TAU, s: .84 - nr * .06, fell: SM.FELL[Math.floor(hash(this.p.seed, 72) * 4 + nr * (1 + Math.floor(hash(this.p.seed, 73) * 3))) % 4], art: 'sitzt', rest: 2 + hash(c, 5) * 6, gr: 0, haltung: null, blick: { p: [0, 0], v: [0, 0] }, schau: [0, 0], schauT: 0, blinzel: 2, dreh: { d: 0 }, muede: hash(c, 6) * .6, gang: 0, neig: { p: [0], v: [0] }, wo: 'draussen' }); }
    if (K.katzen.length > soll) { const k = K.katzen[K.katzen.length - 1]; k.geht = true; if (k.gr <= 0) { this.katzeImWeg(k, false); K.katzen.pop(); } }
    for (const k of K.katzen) this.katze(k, dt, time, Z);
  },
  /** Eine schlafende Katze ist ein Hindernis, um das man herumgeht */
  katzeImWeg(k, da) { const H = this.hindernisse; if (!H) return; for (const [c, L] of H) { const i = L.findIndex(o => o.katze === k); if (i >= 0) { L.splice(i, 1); if (!L.length) H.delete(c); } } if (da && k.pos) { if (!H.has(k.from)) H.set(k.from, []); H.get(k.from).push({ p: k.pos, r: .1, katze: k }); } this.nahbei = new Map(); },
  katzeTut(k, art, rest) { if (k.liegt && art !== 'schlaeft') { k.liegt = false; this.katzeImWeg(k, false); } k.art = art; k.rest = rest; },
  /** Nächste Zelle: Richtung Ziel, sonst wohin die Nase zeigt */
  katzeWeiter(k, ziel) {
    const P = this.p.cells, D = this.c.dist, von = P[k.from], L = von.nb.filter(q => this.ok(q) && !this.c.pond(q) && D[q] <= 3 && this.c.canStep(k.from, q)); if (!L.length) return false; let best = L[0], bw = -9; for (const q of L) { const w = (ziel ? V.dot(P[q].dir, ziel) * 14 : V.dot(V.tangent(V.sub(P[q].dir, von.dir), von.dir), k.f || von.ax) * .7) + Math.random() * (ziel ? .4 : 1) - (q === k.last ? 1 : 0) - (D[q] > 1 ? .5 : 0); if (w > bw) { bw = w; best = q; } } k.last = k.from; k.to = best; k.t = 0; return true;
  },
  /** Wo sie in dieser Zelle steht oder liegt: möglichst nicht mitten in Halmen und Blumen */
  katzeStelle(k, q) {
    const S = k.stellen ||= new Map(); if (S.has(q)) return; const G = this.klein.gruen.get(q) || []; let best = null, bw = -1; for (let i = 0; i < 10; i++) { const d = this.spot({ oa: k.oa + i * 2.4 }, q), h = V.mul(d, this.foot(d, q, q)); let w = .2; for (const g of G) w = Math.min(w, V.dist(g, h)); if (w > bw) { bw = w; best = d; } if (w >= .17) break; } S.set(q, best);
  },
  katze(k, dt, time, Z) {
    const K = this.klein, m = this.K.folge, H = SM.KATZE; k.gr = clamp(k.gr + (k.geht || k.umzug ? -dt * 2 : dt * 1.2));
    if (!this.ok(k.from) || !this.ok(k.to)) k.umzug = true; if (k.umzug) { if (k.gr > 0 && k.pos) { this.katzeBild(k, dt, time, Z); return; } const d = k.pos ? V.norm(k.pos) : this.p.cells[0].dir; let b = -2, c = K.revier[0]; for (const q of K.revier) { const w = V.dot(this.p.cells[q].dir, d); if (w > b) { b = w; c = q; } } if (c === undefined) return; Object.assign(k, { from: c, to: c, last: c, t: 1, lauf: null, pos: null, f: null, umzug: false, stellen: null, halt: null }); this.katzeTut(k, 'sitzt', 2); }
    const nah = m && m.wo === 'draussen' && m.pos && k.pos ? V.dist(m.pos, k.pos) : 99, sonnig = k.pos ? this.helligkeit(k.pos) : 0; k.rest -= dt; k.folgt = nah > 3.6 ? 0 : Math.max(0, (k.folgt || 0) - dt); k.pause = Math.max(0, (k.pause ?? 6) - dt);
    /* Wer begleitet wird und vorbeikommt, bekommt manchmal Gesellschaft */
    if (nah < 1.5 && !k.pause && !k.folgt && k.art !== 'schlaeft' && k.art !== 'streckt' && (m.gang > .25 || m.frei)) { k.folgt = 14 + Math.random() * 14; k.pause = k.folgt + 35 + Math.random() * 30; if (k.art === 'sitzt') this.katzeTut(k, 'steht', .5); }
    if (k.art === 'sitzt' || k.art === 'steht') { const eng = this.folk.find(x => x.wo === 'draussen' && x.pos && !x.sitzt && x !== m && k.pos && V.dist(x.pos, k.pos) < .24 && x.gang > .2); if (eng && k.art === 'sitzt' && k.rest < 99) k.rest = Math.min(k.rest, .1);
      if (k.rest <= 0) { const zu = k.folgt && nah < 4 ? V.norm(m.pos) : null; if (zu && nah < .62) this.katzeTut(k, k.art, .5); else if (k.art === 'sitzt' && !zu && !this.c.path[k.from] && !eng && sonnig > .75 && Math.random() < .12 + k.muede) { this.katzeTut(k, 'schlaeft', 18 + Math.random() * 24); k.muede = 0; }
        else if (k.art === 'sitzt') this.katzeTut(k, 'steht', .35); else if (this.katzeWeiter(k, zu || (K.nahe && V.dist(k.pos, K.bei) > 3.5 && Math.random() < .7 ? V.norm(K.bei) : null))) { this.katzeTut(k, 'geht', 0); k.etappen = zu ? 1 : 1 + Math.floor(Math.random() * 4); } else this.katzeTut(k, 'sitzt', 5); } }
    else if (k.art === 'schlaeft') { const eng = !k.liegt && this.folk.some(x => x.wo === 'draussen' && x.pos && V.dist(x.pos, k.pos) < 1); if (!k.liegt && !eng && k.rest < 60) { k.liegt = true; this.katzeImWeg(k, true); } if (k.rest <= 0 || sonnig < .3 && k.rest < 40) this.katzeTut(k, 'streckt', 2.6); }
    else if (k.art === 'streckt') { if (k.rest <= 0) this.katzeTut(k, 'steht', .9); }
    else if (k.art === 'geht') { const flott = k.folgt ? 1.15 + 1.3 * smooth(.6, 1.6, nah) : 1; k.eile = mix(k.eile ?? 1, flott, 1 - Math.exp(-dt * 2)); k.t += dt * .36 * k.eile / 1.9 * (this.c.path[k.to] ? 1.2 : 1); if (k.t >= 1) { k.t = 1; k.last = k.from; k.from = k.to; k.muede = Math.min(.6, k.muede + .08); const zu = k.folgt && nah < 4 ? V.norm(m.pos) : null; if (zu ? nah > .75 && this.katzeWeiter(k, zu) : --k.etappen > 0 && this.katzeWeiter(k, null)) ; else this.katzeTut(k, zu ? 'steht' : 'sitzt', zu ? .3 : 5 + Math.random() * 9); } }
    for (const q of [k.from, k.to]) this.katzeStelle(k, q); if (k.stellen.size > 3) for (const q of k.stellen.keys()) if (q !== k.from && q !== k.to) k.stellen.delete(q);
    /* Weg über den Boden: dieselbe Feder wie bei den Mooslingen, nur gemächlicher */
    const A = this.spot(k, k.from), B = k.from === k.to ? A : this.spot(k, k.to), t = k.from === k.to ? 1 : k.t; let up = V.norm(V.lerp(A, B, t)); const c = this.zelleBei(up, k.t < .5 ? k.from : k.to); let p = V.mul(up, this.foot(up, c, c)); if (k.art === 'geht') { p = this.beiseite(k, p, up); k.halt = null; } else if (k.halt) p = k.halt; else if (k.lauf && V.len(k.lauf.v) < .02) p = k.halt = [...k.lauf.p];
    /* Wer zu nahe kommt, dem weicht sie einen Schritt aus */
    if (!k.liegt) for (const x of this.folk) { if (x.wo !== 'draussen' || !x.pos || x.sitzt) continue; const w = V.sub(p, x.pos), l = V.len(w); if (l < .3 && l > 1e-3) p = V.mad(p, V.tangent(w, up), (.3 - l) * 1.1); }
    let o = k.lauf; if (!o || V.dist(o.p, p) > 1.4) o = k.lauf = { p: [...p], v: [0, 0, 0] }; else if (dt > 0) SM.feder(o, p, 5, dt);
    up = V.norm(o.p); const q = this.zelleBei(up, c), h = this.foot(up, q, q); k.hoehe ??= { p: [h], v: [0] }; SM.feder(k.hoehe, [h], 28, dt); if (!isFinite(k.hoehe.p[0]) || Math.abs(k.hoehe.p[0] - h) > .5) k.hoehe = { p: [h], v: [0] }; k.pos = V.mul(up, k.hoehe.p[0]); k.up = up; const v = V.sub(o.v, V.mul(up, V.dot(o.v, up))), tempo = V.len(v);
    k.f = k.f ? SM.drehe(k.dreh, k.f, tempo > .05 ? v : k.f, up, 6, dt, 5) : V.tangent(this.p.cells[k.from].ax, up); if (!isFinite(k.f[0])) k.f = V.tangent(this.p.cells[k.from].ax, up);
    /* Hangneigung unter Vorder- und Hinterpfoten */
    { const L = .07 * k.s, a = V.norm(V.mad(k.pos, k.f, L)), b = V.norm(V.mad(k.pos, k.f, -L)); SM.feder(k.neig, [clamp((this.foot(a, q, q) - this.foot(b, q, q)) / (2 * L), -.7, .7)], 8, dt); }
    k.gang = mix(k.gang, k.art === 'geht' || tempo > .06 ? clamp(tempo / .16) : 0, 1 - Math.exp(-dt * 9)); k.phase = ((k.phase || 0) + tempo * dt / (.135 * k.s * mix(.75, 1.2, smooth(.1, .5, tempo)))) % 1; this.katzeBild(k, dt, time, Z);
  },
  katzeBild(k, dt, time, Z) {
    const K = this.klein, soll = SM.KATZE[k.art === 'geht' ? 'steht' : k.art], schlaf = k.art === 'schlaeft', o = k.haltung ||= { p: [...soll], v: new Array(soll.length).fill(0) }; SM.feder(o, soll, k.art === 'geht' || k.art === 'steht' ? 5.5 : schlaf ? 2.6 : 3.6, dt); const gr = smooth(0, 1, k.gr) * this.sichtbarkeit(k.pos);
    /* Blick: zu Vögeln, zu wem sie gerade nachläuft, sonst umher */
    k.schauT -= dt; const m = this.K.folge; if (k.schauT <= 0) { k.schauT = 1 + Math.random() * 2.8; const wen = K.voegel.find(v => V.dist(v.p, k.pos) < 1.5)?.p || (m?.wo === 'draussen' && m.pos && V.dist(m.pos, k.pos) < 1.3 ? V.mad(m.pos, k.up, .2) : null); k.wen = Math.random() < .75 ? wen : null; k.schau = [(Math.random() - .5) * 1.5, (Math.random() - .5) * .3]; }
    let zg = k.schau; if (k.wen) { const d = V.sub(k.wen, V.mad(k.pos, k.up, .14 * k.s)), X = V.cross(k.up, k.f), a = Math.atan2(V.dot(d, X), V.dot(d, k.f)); zg = Math.abs(a) < 2 ? [clamp(a, -1.15, 1.15), clamp(-Math.atan2(V.dot(d, k.up), Math.hypot(V.dot(d, X), V.dot(d, k.f))), -.7, .5)] : k.schau; } const wach = schlaf || k.art === 'streckt' ? 0 : k.gang > .3 ? .45 : 1; SM.feder(k.blick, [zg[0] * wach, zg[1] * wach], 5, dt); if (gr < .02) return;
    k.blinzel -= dt; if (k.blinzel < -.13) k.blinzel = 1.6 + Math.random() * 4; const zu = schlaf && Math.abs(o.p[14]) < .06 || k.blinzel < 0 || k.art === 'streckt' && k.rest < 2 && k.rest > .7;
    const q = o.p, s = k.s * gr, U = V.norm(V.mad(k.up, k.f, -k.neig.p[0] * .9)), F = V.tangent(k.f, U), X = V.cross(U, F), W = (x, y, z) => { x *= s; y *= s; z *= s; return [k.pos[0] + X[0] * x + U[0] * y + F[0] * z, k.pos[1] + X[1] * x + U[1] * y + F[1] * z, k.pos[2] + X[2] * x + U[2] * y + F[2] * z]; }, D = d => [X[0] * d[0] + U[0] * d[1] + F[0] * d[2], X[1] * d[0] + U[1] * d[1] + F[1] * d[2], X[2] * d[0] + U[2] * d[1] + F[2] * d[2]];
    const g = k.gang * smooth(.06, .095, q[1]), ph = k.phase || 0, [fell, streif, hell, spitze] = k.fell, G = Z.katzglied, B = Z.katzball, hoch = V.tangent([0, 1, 0], [0, 0, 1]);
    const glied = (p, t, r, col) => { const f = V.norm(t), u = V.tangent(Math.abs(f[1]) > .93 ? [0, 0, 1] : hoch, f); G.push({ p: W(...p), f: D(f), up: D(u), s: r * s, col }); }, ball = (p, r, col) => B.push({ p: W(...p), f: F, up: U, s: r * s, col });
    /* Wirbelsäule: federt beim Gehen, hebt sich beim Atmen */
    const atem = Math.sin(time * (schlaf ? 1.5 : 2.6) + k.nr * 2), wipp = g * .0026 * Math.sin(ph * 2 * TAU), S = [0, 1, 2, 3].map(i => [q[i * 3] + g * .0035 * Math.sin(ph * TAU + i * .9), q[i * 3 + 1] + wipp, q[i * 3 + 2]]), kurve = (L, u) => { const n = L.length - 1, x = Math.min(u * n, n - 1e-6), i = Math.floor(x), t = x - i, a = L[i - 1] || V.sub(V.mul(L[i], 2), L[i + 1]), b = L[i], c = L[i + 1], d = L[i + 2] || V.sub(V.mul(c, 2), b); return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)); }, tang = (L, u) => V.sub(kurve(L, Math.min(1, u + .04)), kurve(L, Math.max(0, u - .04)));
    const N = 11; for (let i = 0; i <= N; i++) { const u = i / N, r = (.0325 + .0045 * Math.sin(u * Math.PI) - .003 * u) * (1 + .028 * atem * Math.sin(u * Math.PI)); (i ? glied : (p, t, r, c) => ball(p, r, c))(kurve(S, u), tang(S, u), r, i % 3 === 1 && i < 10 ? streif : fell); }
    /* Hals und Kopf */
    const kp = [q[12], q[13] + wipp * .4 + (schlaf ? atem * .0012 : 0), q[14]], br = S[3]; for (let i = 1; i < 4; i++) { const t = i / 4; glied(V.lerp(br, kp, t), V.sub(kp, br), mix(.0285, .024, t), fell); } ball(V.add(br, V.mul(V.norm(V.sub([kp[0], kp[1] * .3, kp[2] + .05], br)), .0075)), .0262, k.fell[4] ? fell : hell);
    { const a = q[15] + k.blick.p[0], n = q[16] + k.blick.p[1], ro = q[17] + .05 * Math.sin(time * .7 + k.nr); let f = V.rot([0, 0, 1], [0, 1, 0], a), x = V.rot([1, 0, 0], [0, 1, 0], a), u = V.rot([0, 1, 0], x, n); f = V.rot(f, x, n); u = V.rot(u, f, ro); Z[zu || schlaf && k.haltung.p[13] < .06 ? 'katzkopfzu' : 'katzkopf'].push({ p: W(...kp), up: D(u), f: D(f), s, col: fell }); }
    /* Beine: Pfoten stehen beim Gehen auf dem Boden fest und schwingen im Bogen nach vorn */
    const stand = .62, weit = .135 * mix(.75, 1.2, smooth(.1, .5, V.len(k.lauf?.v || [0, 0, 0]))), eben = k.neig.p[0]; [[18, .25, 1, 1], [21, .75, -1, 1], [24, 0, 1, 0], [27, .5, -1, 0]].forEach(([i, versatz, se, vorn]) => {
      const u = (ph + versatz) % 1, sw = Math.max(0, (u - stand) / (1 - stand)), z = u < stand ? mix(.5, -.5, u / stand) : mix(-.5, .5, smooth(0, 1, sw)), pf = [q[i], q[i + 1] + g * .02 * Math.sin(Math.PI * sw) + .0085, q[i + 2] + g * z * weit * stand], b = vorn ? S[3] : S[0], ge = [b[0] + se * (vorn ? .0135 : .0165), b[1] - (vorn ? .01 : .006), b[2] + (vorn ? .002 : .004)], d = V.sub(pf, ge), l = V.len(d), lang = vorn ? .1 : .108, beuge = Math.sqrt(Math.max(0, lang * lang - l * l)) * .5 * q[39], knie = V.add(V.lerp(ge, pf, .5), [se * .004 * q[39], 0, (vorn ? -1 : 1) * beuge]), bz = t => V.add(V.mul(ge, (1 - t) ** 2), V.add(V.mul(knie, 2 * t * (1 - t)), V.mul(pf, t * t)));
      if (!vorn) ball(V.add(V.lerp(ge, knie, .3), [-se * .0025, .002, 0]), .0272, fell); for (let j = vorn ? 1 : 2; j < 7; j++) { const t = j / 7; glied(bz(t), V.sub(bz(t + .08), bz(t - .08)), mix(vorn ? .0185 : .0215, .0102, Math.sqrt(t)), j > 5 ? hell : fell); } ball([pf[0], pf[1] + .0008, pf[2] + .005], .0125, hell);
    });
    /* Schwanz: Wellen laufen zur Spitze */
    const w = (schlaf ? .002 : k.art === 'sitzt' ? .011 : .016) , T = [V.add(S[0], [0, .012 * q[39], -.022 * q[39]]), ...[0, 1, 2].map(i => [q[30 + i * 3] + w * (i + .4) * Math.sin(time * 1.5 - i * 1.1 + k.nr), q[31 + i * 3], q[32 + i * 3]])]; for (let i = 0; i <= 17; i++) { const u = i / 17, p = kurve(T, u), r = mix(.0135, .0092, u); (i === 17 ? (p, t, r, c) => ball(p, r, c) : glied)(p, tang(T, u), r, u > .8 ? spitze : i % 4 === 2 ? streif : fell); }
    if (schlaf && K.nahe && k.haltung.p[13] < .05 && (k.zzz = (k.zzz ?? 1) - dt) < 0) { k.zzz = 3 + Math.random() * 1.5; this.zeichen('zzz', W(...kp), k.up, { h: .06, v: .05, d: 2.8, s: .42 }); }
  },

  /* ---------- Bewohner schauen den Tieren zu ---------- */
  /** Beim Spazieren bleibt jemand kurz stehen. Es gilt dieselbe Wartezeit wie bei jeder Pause: Danach geht es von selbst weiter. */
  zuschauen(m) {
    const K = this.klein; if (!K || m.phase !== 'bummel' || !m.pos || m.mit || m.frei || (K.geschaut ||= new Map()).get(m.id) > K.uhr || this.r() < .35) return false; let was = null, b = 1.25; for (const k of K.katzen) if (k.pos && k.gr > .9 && k.art !== 'geht') { const d = V.dist(k.pos, m.pos); if (d < b && d > .3) { b = d; was = k; } } for (const v of K.voegel) if (!v.flug && v.ort.art !== 'first') { const d = V.dist(v.p, m.pos); if (d < b && d > .7) { b = d; was = v; } } if (!was) return false;
    K.geschaut.set(m.id, K.uhr + 40 + this.r() * 40); m.wait = 2.6 + this.r() * 2.6; K.schauer.set(m, { was, bis: K.uhr + m.wait, dreh: { d: 0 } }); return true;
  },
  schauen(dt) { const K = this.klein; for (const [m, s] of K.schauer) { const p = s.was.pos || s.was.p; if (K.uhr > s.bis || !this.folk.includes(m) || m.wo !== 'draussen' || !(m.wait > 0) || m.mit || m.spur || m.frei || m.joy || !p || V.dist(p, m.pos) > 2.2) { K.schauer.delete(m); continue; } if (m.f && dt > 0) { m.f = SM.drehe(s.dreh, m.f, V.sub(p, m.pos), m.auf || V.norm(m.pos), 5, dt, 4); if (m.dreh) m.dreh.d = 0; } } },

  /* ---------- Falter ---------- */
  falterflug(dt, time, Z) {
    const K = this.klein, hell = K.nahe ? smooth(-.02, .2, K.tag) : 0, soll = Math.round(6 * hell); let da = 0;
    for (const f of K.falter) { const fern = !K.nahe || V.dist(f.o.p, K.bei) > 5.5; if (fern || da >= soll) f.geht = true; if (!f.geht) da++; f.gr = clamp(f.gr + (f.geht ? -dt : dt) * 1.1); }
    K.falter = K.falter.filter(f => !(f.geht && f.gr <= 0)); if (da < soll && K.nahe && (K.falterT = (K.falterT || 0) - dt) < 0) { K.falterT = .25; const L = K.bluete.get(this.irgendwo(K.beiC, Math.floor(Math.random() * 3))), b = L && L[Math.floor(Math.random() * L.length)]; if (b && V.dist(b.p, K.bei) < 4 && !K.falter.some(f => f.ziel === b)) K.falter.push({ o: { p: [...b.p], v: [0, 0, 0] }, ziel: b, c: b.c, up: b.up, f: V.tangent(this.p.cells[b.c].ax, b.up), dreh: { d: 0 }, gr: 0, sitz: 1 + Math.random() * 4, w: Math.random() * 6, fl: 0, col: SM.FALTERFARBEN[Math.floor(Math.random() * 5)], s: .9 + Math.random() * .35, nr: Math.random() * 9 }); }
    for (const f of K.falter) {
      const z = f.ziel?.p || f.o.p, rest = V.dist(f.o.p, z), an = f.sitz > 0 ? 0 : 1; if (f.sitz > 0) { f.sitz -= dt; const wer = this.folk.some(m => m.wo === 'draussen' && m.pos && V.dist(m.pos, f.o.p) < .3); if (wer) f.sitz = Math.min(f.sitz, .05); if (f.sitz <= 0 || !f.ziel) { const n = this.naechsteBluete(f); if (n) { f.ziel = n; f.sitz = 0; f.zeit = 0; } else { f.sitz = 2; if (!f.ziel) f.geht = true; } } } else { f.zeit += dt; if (rest < .012 && f.fl < .1) f.sitz = 2 + Math.random() * 5; }
      SM.feder(f.o, z, 1.75, dt); const nah = smooth(0, .22, rest) * an; f.fl = mix(f.fl, nah, 1 - Math.exp(-dt * 7)); const up = V.norm(f.o.p), q = f.fl, X = V.cross(up, f.f), v = V.sub(f.o.v, V.mul(up, V.dot(f.o.v, up))); if (V.len(v) > .04) f.f = SM.drehe(f.dreh, f.f, v, up, 5, dt, 5); else f.f = V.tangent(f.f, up);
      const t = time * 1.0 + f.nr, p = V.add(V.mad(f.o.p, up, q * (.11 + .035 * Math.sin(t * 5.3) + .025 * Math.sin(t * 8.1))), V.mul(X, q * (.05 * Math.sin(t * 2.9) + .03 * Math.sin(t * 4.7)))); f.w += dt * TAU * mix(.22, 7, q); const s = f.gr * f.s * this.sichtbarkeit(p); if (s < .02) continue;
      const a = mix(1.12 + .3 * Math.sin(f.w), .28 + 1.02 * Math.sin(f.w), q), U = V.rot(up, V.cross(up, f.f), -.35 * q), F = V.tangent(f.f, U), Y = V.cross(U, F), o = V.mad(p, U, .004); Z.falterleib.push({ p: o, up: U, f: F, s }); for (const e of [1, -1]) { const S = V.add(V.mul(Y, e * Math.cos(a)), V.mul(U, Math.sin(a))), N = V.add(V.mul(U, Math.cos(a)), V.mul(Y, -e * Math.sin(a))); Z.falter.push({ p: V.mad(o, Y, e * .0016), up: V.mul(N, e), f: S, s, col: f.col }); }
    }
  },
  naechsteBluete(f) { const K = this.klein, C = this.c; for (let i = 0; i < 6; i++) { const c = i < 2 ? f.c : this.irgendwo(f.c, 1), L = K.bluete.get(c); if (!L) continue; const b = L[Math.floor(Math.random() * L.length)], l = V.dist(b.p, f.o.p); if (l < .1 || l > 2 || K.falter.some(x => x !== f && x.ziel === b)) continue; let gut = true, q = f.c; for (let k = 1; k < 8 && gut; k++) { q = this.zelleBei(V.norm(V.lerp(f.o.p, b.p, k / 8)), q); if (C.gf(q) || C.base(q) !== C.base(f.c)) gut = false; } if (gut) { f.c = c; return b; } } return null; },

  /* ---------- Glühwürmchen ---------- */
  /** Körper für die Lichtpunkte in der Nähe. Ort und Helligkeit sind dieselbe Rechnung wie im Programm „stars" in renderer.js */
  wuermer(dt, time, Z) {
    const K = this.klein, F = this.R.ffReihen; if (!K.nahe || !F || K.tag > .5) return;
    if ((K.wurmT = (K.wurmT || 0) - dt) < 0 || K.wurmF !== F) { K.wurmT = .4; K.wurmF = F; K.wuermer = []; const [x, y, z] = K.auge; for (let i = 0; i < F.length && K.wuermer.length < 40; i += 10) if ((F[i] - x) ** 2 + (F[i + 1] - y) ** 2 + (F[i + 2] - z) ** 2 < 20) K.wuermer.push(i); }
    for (const i of K.wuermer) { const q = [F[i], F[i + 1], F[i + 2]], n = F[i + 8], t = time * .4 + n * 50, u = V.norm(q), l = (.5 + .5 * Math.sin(time * 1.7 + n * 70)) ** 2 * smooth(.15, -.15, V.dot(u, K.sonne)); if (l <= 0) continue; const p = V.mad(V.add(q, [Math.sin(t * 1.3) * .45, Math.cos(t * 1.1) * .45, Math.sin(t * .9 + 2) * .45]), u, .5 + .3 * Math.sin(t * .7)), s = smooth(3.6, 2.4, V.dist(p, K.auge)); if (s < .02) continue; const h = .4 + 1.7 * l; Z.gluehwurm.push({ p, up: u, f: V.tangent([1.3 * Math.cos(t * 1.3), -1.1 * Math.sin(t * 1.1), .9 * Math.cos(t * .9 + 2)], u), s: s * .8, col: [h, 1.06 * h, .5 * h] }); }
  },

  /* ---------- Blätter und Flocken ---------- */
  herabfallen(dt, time, Z) {
    const K = this.klein, C = this.c, P = this.p, schnee = P.themeId === 2; K.laub = K.laub.filter(b => (b.t += dt) < b.T + b.liegt);
    if (K.nahe && (K.laubZeit -= dt) < 0) {
      K.laubZeit = schnee ? .16 : 1.1 + Math.random() * 1.3; let p = null, col = null; if (schnee) { if (K.laub.length < 40) { /* vor der Kamera */ const u = V.norm(K.bei), F = V.tangent(V.sub(K.bei, K.auge), u), w = Math.random() * 3.6, d = V.norm(V.add(K.bei, V.add(V.mul(F, w - .9), V.mul(V.cross(F, u), (Math.random() - .5) * (1.5 + w))))), c = this.zelleBei(d, K.beiC); if (isFinite(d[0])) p = V.mul(d, P.levelR(C.base(c)) + 1.15 + Math.random() * .6); } }
      else if (K.laub.length < 7 && K.baeume.length) for (let i = 0; i < 12 && !p; i++) { const b = K.baeume[Math.floor(Math.random() * K.baeume.length)]; if (V.dist(b.d.p, K.bei) > 4.2) continue; const a = Math.random() * TAU, X = V.tangent(b.d.f, b.d.up); p = V.mad(V.mad(b.d.p, b.d.up, b.hoch), V.rot(X, b.d.up, a), b.breit * (.75 + Math.random() * .35)); col = b.d.col; }
      if (p) { const d0 = V.norm(p), X = V.rot(V.tangent(P.cells[K.beiC].ax, d0), d0, Math.random() * TAU), d1 = V.norm(V.mad(p, X, schnee ? .16 : .24)), c = this.zelleBei(d1, K.beiC), c0 = this.zelleBei(d0, c), boden = P.R + P.height(d1, c) + (C.path[c] ? .034 : .006), fall = V.len(p) - boden; if (this.offen(c) && this.offen(c0) && !C.pads.includes(c) && fall > .15 && fall < 4) K.laub.push({ a: p, d0, d1, r0: V.len(p), r1: boden, X, t: 0, T: fall / (schnee ? .2 : .19), liegt: schnee ? .8 : 3.5, col, n: Math.random() * 9, s: schnee ? 1.2 + Math.random() * .9 : 1.15 + Math.random() * .5 }); }
    }
    for (const b of K.laub) { const u = clamp(b.t / b.T), w = smooth(1, .8, u) * smooth(0, .12, u), up = V.norm(V.lerp(b.d0, b.d1, u)), Y = V.cross(up, b.X), a = b.t * (schnee ? 1.1 : 2.3) + b.n, x = Math.sin(a) * (schnee ? .035 : .06) * w, y = Math.cos(a * .7) * .03 * w, p = V.add(V.mul(up, mix(b.r0, b.r1, u) - (schnee ? 0 : Math.abs(Math.sin(a)) * .018 * w)), V.add(V.mul(b.X, x), V.mul(Y, y))), s = b.s * smooth(0, .5, b.t) * smooth(b.T + b.liegt, b.T + b.liegt - .7, b.t) * this.sichtbarkeit(p); if (s < .02) continue; const k = schnee ? .5 : .75, U = V.norm(V.add(up, V.add(V.mul(b.X, -Math.cos(a) * k * w), V.mul(Y, Math.sin(a * .7) * k * .6 * w)))); Z[schnee ? 'flocke' : 'laub'].push({ p, up: U, f: V.tangent(V.rot(b.X, up, b.n + u * (schnee ? 2 : 3.2)), U), s, col: b.col }); }
  },
});
