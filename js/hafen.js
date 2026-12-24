/* Sternmoos – Raumhafen, Fähre mit Kabine und die Dinge, die Mooslinge in der Hand halten */
'use strict';

SM.KINDS.push({ id: 'hafen', name: 'Raumhafen' });

{
  const EX = [1, 0, 0], EY = [0, 1, 0], EZ = [0, 0, 1];
  /** Unterteil verschieben und um die Hochachse drehen: Z zeigt danach in Richtung (dx, dz) */
  const stell = (m, p, dx, dz, f, s = 1) => { const l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l; m.push(p, [z, 0, -x], EY, [x, 0, z], s); f(); m.pop(); };
  /** Scheibe oder Figur flach auf dem Boden */
  const flach = (m, y, pts, col, mat = 0) => { m.push([0, y, 0], EX, [0, 0, -1], EY); m.plate(pts, 0, 0, col, mat); m.pop(); };
  const rohr = (m, pts, ns, r, col, mat = 0, zu = true, seg = 6) => { // Wulst entlang einer Linie; ns = Flächennormalen
    const k = pts.length, ring = pts.map((p, i) => {
      const a = pts[zu ? (i + k - 1) % k : Math.max(0, i - 1)], b = pts[zu ? (i + 1) % k : Math.min(k - 1, i + 1)], T = V.norm(V.sub(b, a)), N = V.tangent(ns[i], T), B = V.cross(T, N);
      return Array.from({ length: seg }, (_, j) => { const t = TAU * j / seg, n = V.add(V.mul(N, Math.cos(t)), V.mul(B, Math.sin(t))); return [V.mad(p, n, r), n]; });
    });
    for (let i = 0; i < (zu ? k : k - 1); i++) for (let j = 0; j < seg; j++) { const A = ring[i], B = ring[(i + 1) % k], q = (j + 1) % seg, a = A[j], b = B[j], c = B[q], d = A[q]; m.tri(a[0], b[0], c[0], a[1], b[1], c[1], col, mat); m.tri(a[0], c[0], d[0], a[1], c[1], d[1], col, mat); }
  };
  /** schlichter Quader ohne Fasen für Kleinteile */
  const klotz = (m, c, s, col) => { for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { const j = (i + 1) % 3, k = (i + 2) % 3, e = (a, b) => { const p = [...c]; p[i] += q * s[i] / 2; p[j] += a * s[j] / 2; p[k] += b * s[k] / 2; return p; }, n = [0, 0, 0]; n[i] = q; m.quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), n, col); } };
  /** Seil, das zwischen zwei Punkten durchhängt */
  const seil = (a, b, tief, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = V.lerp(a, b, t); p[1] -= tief * 4 * t * (1 - t); return p; });
  const auf = m => { m.tag = 128; };
  const koffer = (m, p, s, col, a = 0, stehend = true) => { // kleiner Reisekoffer
    m.push(p, [Math.cos(a), 0, Math.sin(a)], EY, [-Math.sin(a), 0, Math.cos(a)]); const [w, h, d] = s;
    m.box([0, h / 2, 0], s, col, 0, Math.min(.012, h * .11)); for (const x of [-.28, .28]) klotz(m, [x * w, h / 2, 0], [w * .09, h * 1.03, d * 1.05], tone(col, .62)); if (stehend) { m.rod([-w * .16, h, 0], [-w * .16, h + .018, 0], .005, .005, C.dark, 0, 4); m.rod([w * .16, h, 0], [w * .16, h + .018, 0], .005, .005, C.dark, 0, 4); m.rod([-w * .18, h + .018, 0], [w * .18, h + .018, 0], .006, .006, C.dark, 0, 5); }
    m.pop();
  };
  const stern = (r, q = .45, n = 5, cx = 0, cy = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + Math.PI * i / n, s = i % 2 ? r * q : r; return [cx + Math.cos(a) * s, cy + Math.sin(a) * s]; });
  const mond = (m, r, z0, z1, col, mat) => { // Sichel in der XY-Ebene, streifenweise, weil sie nicht konvex ist
    const n = 14, A = Array.from({ length: n + 1 }, (_, i) => { const t = mix(.75, TAU - .75, i / n); return [Math.cos(t) * r, Math.sin(t) * r]; }), e = A[0], h = e[1], cx = .34 * r + e[0], q = Math.hypot(e[0] - cx, h);
    const w = Math.atan2(h, e[0] - cx), B = Array.from({ length: n + 1 }, (_, i) => { const t = mix(w, TAU - w, i / n); return [cx + Math.cos(t) * q, Math.sin(t) * q]; });
    for (let i = 0; i < n; i++) { m.quad([...A[i], z1], [...A[i + 1], z1], [...B[i + 1], z1], [...B[i], z1], EZ, col, mat); if (z1 > z0) { const f = (P, s) => { const a = P[i], b = P[i + 1]; m.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], V.norm([(b[1] - a[1]) * s, (a[0] - b[0]) * s, 0]), col, mat); }; f(A, 1); f(B, -1); } }
  };

  const rund = (w, h, cx, cy, r, n = 5) => { const p = [], a = w / 2 - r, b = h / 2 - r; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const t = (q + i / n) * Math.PI / 2; p.push([cx + Math.cos(t) * r + (q === 0 || q === 3 ? a : -a), cy + Math.sin(t) * r + (q < 2 ? b : -b)]); } return p; };

  /* ================= Raumhafen ================= */
  Object.assign(SM.Colony.prototype, {
    /** Grundriss im lokalen System der Zelle: Rand, Tor, Winkel der Kanten und Ecken */
    hafenPlan(c, l) {
      const { cells, levelR } = this.p, o = cells[c], N = o.n, Y = o.dir, X = o.ax, Z = V.cross(X, Y), O = V.mul(Y, levelR(l)), U = this.outline(c, l, INSET, levelR(l)), tor = this.doors(c)[0] ?? 0;
      const lok = p => { const q = V.sub(p, O); return [V.dot(q, X), V.dot(q, Z)]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1];
      /* Kleine Zellen: Zur freien Seite hin ragt das Deck etwas über, damit die Fähre darauf Platz hat */
      const L = o.nb.map((q, k) => {
        const s = U.segs.find(e => e.edge === k), a = lok(U.pts[s.a]), b = lok(U.pts[s.b]), l0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let n = [(b[1] - a[1]) / l0, (a[0] - b[0]) / l0], d = dot(n, a); if (d < 0) { n = V.mul([...n, 0], -1).slice(0, 2); d = -d; }
        const eng = this.gf(q) || cells[q].alt > l; return { n, d: U.pres[k] ? d : Math.max(d, Math.min(.77, d + (eng ? .1 : .45))) };
      });
      let P = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(p => ({ p, e: -1 })); // e = Kante vom Punkt zum nächsten
      L.forEach(({ n, d }, k) => { const R = []; P.forEach((u, i) => { const v = P[(i + 1) % P.length], a = dot(u.p, n) - d, b = dot(v.p, n) - d, x = () => { const t = a / (a - b); return [mix(u.p[0], v.p[0], t), mix(u.p[1], v.p[1], t)]; }; if (a <= 0) { R.push(u); if (b > 0) R.push({ p: x(), e: k }); } else if (b <= 0) R.push({ p: x(), e: u.e }); }); P = R; });
      P = P.filter((u, i) => Math.hypot(u.p[0] - P[(i + 1) % P.length].p[0], u.p[1] - P[(i + 1) % P.length].p[1]) > .02);
      const M = P.length, pts = [], segs = [], von = [], bis = [], fern = (a, b, w) => { const q = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(.15, q * .3) / q; return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
      P.forEach((u, i) => { const v = P[(i + M - 1) % M], w = P[(i + 1) % M]; von[i] = pts.length; if (U.pres[u.e] || U.pres[v.e]) pts.push(u.p); else { const a = fern(u.p, v.p), b = fern(u.p, w.p); for (let j = 0; j <= 4; j++) { const t = j / 4, f = g => mix(mix(a[g], u.p[g], t), mix(u.p[g], b[g], t), t); pts.push([f(0), f(1)]); } } bis[i] = pts.length - 1; });
      P.forEach((u, i) => { for (let j = von[i]; j < bis[i]; j++) segs.push({ a: j, b: j + 1, edge: -1, ex: true }); segs.push({ a: bis[i], b: von[(i + 1) % M], edge: u.e, ex: !U.pres[u.e] }); });
      /** Abstand des Randes in einer Richtung */
      const rand = (dx, dz) => { const q = Math.hypot(dx, dz); dx /= q; dz /= q; let best = 9; for (const e of segs) { const p = pts[e.a], r = pts[e.b], ex = r[0] - p[0], ez = r[1] - p[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const u = (p[0] * ez - p[1] * ex) / det, v = (p[0] * dz - p[1] * dx) / det; if (u > 0 && v > -1e-3 && v < 1.001) best = Math.min(best, u); } return best; };
      const im = j => ((tor + j) % N + N) % N, am = d => { const r = rand(...d), q = Math.hypot(...d); return [d[0] / q * r, d[1] / q * r]; };
      const kante = j => am(L[im(j)].n), ecke = j => { const a = L[im(j - 1)].n, b = L[im(j)].n, i = P.findIndex((u, i) => u.e === im(j) && P[(i + M - 1) % M].e === im(j - 1) || u.e === im(j - 1) && P[(i + M - 1) % M].e === im(j)); return am(i < 0 ? [a[0] + b[0], a[1] + b[1]] : P[i].p); };
      const n = L[tor].n, g = am(n); let t = [-n[1], n[0]]; if (dot(t, kante(1)) < 0) t = [-t[0], -t[1]]; // t zeigt zum Wartedach
      return { O, X, Y, Z, A: { segs }, pts, tor, g, t, n, kante, ecke, rand, N };
    },
    /** Wartedach: Richtung und Abstand der Pfosten von der Mitte. Sucht die Stelle mit Luft zur Fähre und zum Tor. */
    hafenDach(h) {
      const e = h.ecke(1), k = h.kante(1); let best = null, wert = -9;
      for (let i = 0; i < 9; i++) {
        const u = .2 + i * .11, x = mix(e[0], k[0], u), z = mix(e[1], k[1], u), q = Math.hypot(x, z), d = [x / q, z / q], r = Math.min(...[-.27, 0, .27].map(a => { const c = Math.cos(a), s = Math.sin(a); return h.rand(d[0] * c - d[1] * s, d[0] * s + d[1] * c) * c; })) - .035, an = a => [d[0] * r + d[1] * a, d[1] * r - d[0] * a];
        const luft = Math.min(...[-.26, -.13, 0, .13, .26].map(a => Math.hypot(...an(a)) - this.hafenSchiff(h, an(a)))), tor = Math.min(...[-.19, .19].map(a => { const p = an(a); return Math.hypot(p[0] - h.g[0] - h.t[0] * .225, p[1] - h.g[1] - h.t[1] * .225); })), w = Math.min(luft - .1, (tor - .34) * .6);
        if (w > wert) { wert = w; best = { d, r, luft }; }
      }
      return best;
    },
    /** Halbmesser der stehenden Fähre in einer Richtung */
    hafenSchiff(h, p) { const q = Math.hypot(...p), a = Math.abs(p[0] * h.t[0] + p[1] * h.t[1]) / q / .66, b = Math.abs(p[0] * h.n[0] + p[1] * h.n[1]) / q / .42; return (a ** 3 + b ** 3) ** (-1 / 3); },
    /** Standort des Kofferwagens: auf Sechsecken unterm Heck, damit niemand davorsteht */
    hafenWagen(h) { const a = h.kante(-1), b = h.ecke(h.N - 1), k = h.N > 5 ? .8 : .25, x = mix(a[0], b[0], k), z = mix(a[1], b[1], k), q = Math.hypot(x, z), r = h.rand(x, z) - .085; return [x / q * r, z / q * r]; },
    /** Treffpunkte für Figuren und Fähre */
    hafenOrte(c) {
      const h = this.hafenPlan(c, this.base(c)), D = this.hafenDach(h), { t, n, g } = h, d = D.d, unterm = d.map(x => x * (D.r - .035)), l = h.ecke(0), ll = 1 - .06 / Math.hypot(...l), k = this.hafenWagen(h), kq = Math.hypot(...k);
      /* Hindernisse: Torpfosten, Pfosten des Wartedachs, Laterne, Kofferwagen */
      const O = [-1, 1].flatMap(s => [[g[0] + t[0] * s * .225, g[1] + t[1] * s * .225, .06], [d[0] * D.r + d[1] * s * .19, d[1] * D.r - d[0] * s * .19, .03], [k[0] + k[1] / kq * s * .09, k[1] - k[0] / kq * s * .09, .09]]); O.push([l[0] * ll, l[1] * ll, .04]);
      const frei = [unterm], platz = s => { let best = null, wert = -9; for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) { const a = s * (.3 + i * .06), u = t[0] * Math.sin(a) + n[0] * Math.cos(a), v = t[1] * Math.sin(a) + n[1] * Math.cos(a), r = h.rand(u, v) - .15 - j * .04, p = [u * r, v * r]; const luft = Math.min(r - this.hafenSchiff(h, p) + .03, h.rand(u, v) - r + .02, ...O.map(o => Math.hypot(p[0] - o[0], p[1] - o[1]) - o[2]), ...frei.map(o => Math.hypot(p[0] - o[0], p[1] - o[1]) - .12)); if (luft > wert) { wert = luft; best = p; } } frei.push(best); return best; };
      return { y: .10, tor: h.tor, eingang: [g[0] - n[0] * .16, g[1] - n[1] * .16], warten: [platz(1), unterm, platz(-1), platz(-1)], f: t, tafel: { p: d.map(x => x * (D.r - .04)), d, y: .912 } };
    },
    /** Raumhafen: ein Landefeld mit Tor und Kontrollturm */
    hafen(m, g, c, l) {
      const o = this.p.cells[c], h = this.hafenPlan(c, l), { A, pts, t, n, kante, ecke, rand } = h, col = this.pal(c, l), roof = col.roof, wall = V.lerp(col.wall, C.cream, .35), hell = V.lerp(C.cream, [1, 1, 1], .3), see = o.pond && l === this.base(c), unten = l === this.base(c), frei = !this.get(c, l + 1);
      this.note('hafen', c); if (see) this.note('hafensee', c);
      m.push(h.O, h.X, h.Y, h.Z); g.push(h.O, h.X, h.Y, h.Z);
      const ein = (p, d) => { const r = Math.hypot(...p); return [p[0] * (1 - d / r), p[1] * (1 - d / r)]; }, ring = (d, y) => pts.map(p => { const q = ein(p, d); return [q[0], y, q[1]]; });
      /* Sockel und Landefeld: ganz eben, damit nichts schwebt */
      const deck = V.lerp(C.stone, C.steel, .28), sockel = V.lerp(C.steel2, roof, .3), band = (P, Q, ca, mat = 0) => { for (const s of A.segs) { const a = P[s.a], b = P[s.b], e = Q[s.b], f = Q[s.a], nn = V.norm(V.cross(V.sub(b, a), V.sub(f, a))), u = V.dot(nn, [a[0], 0, a[2]]) + nn[1] * .5 < 0 ? V.mul(nn, -1) : nn; m.quad(a, b, e, f, u, ca, mat); } };
      if (see) { band(ring(.02, -.05), ring(0, .02), tone(sockel, .8)); const U = ring(.02, -.05); for (const s of A.segs) m.tri([0, -.05, 0], U[s.a], U[s.b], [0, -1, 0], [0, -1, 0], [0, -1, 0], tone(sockel, .6)); for (let k = 0; k < h.N; k++) { const p = ein(ecke(k), .1), q = ein(ecke(k), .02); m.rod([q[0], -.75, q[1]], [p[0], -.04, p[1]], .05, .045, C.bark, 0, 8); m.torus && m.push([p[0], -.1, p[1]], EX, EY, EZ).torus(.052, .012, C.cream, 0, 9, 4).pop(); } }
      else band(ring(unten ? -.03 : .1, unten ? -.45 : -.12), ring(0, .02), tone(sockel, .8));
      band(ring(0, .02), ring(0, .07), roof); band(ring(0, .07), ring(.025, .1), hell); band(ring(.025, .1), ring(.075, .1), hell); { const I = ring(.075, .1); for (const s of A.segs) m.tri([0, .1, 0], I[s.a], I[s.b], EY, EY, EY, deck); }
      /* Markierungen */
      const kreis = (r0, r1, y, cc, a0 = 0, a1 = TAU, k = 40, mat = 0) => { for (let i = 0; i < k; i++) { const a = mix(a0, a1, i / k), b = mix(a0, a1, (i + 1) / k), p = (r, w) => [Math.cos(w) * r, y, Math.sin(w) * r]; m.quad(p(r0, a), p(r1, a), p(r1, b), p(r0, b), EY, cc, mat); } }, gw = Math.atan2(n[1], n[0]);
      kreis(0, .655, .102, tone(deck, .9)); for (let i = 0; i < 12; i++) { const a = gw + (i + .5) * TAU / 12; kreis(.61, .655, .105, i % 2 ? C.gold : hell, a - .235, a + .235, 4); } kreis(.36, .385, .105, hell); kreis(0, .33, .105, roof);
      stell(m, [0, .107, 0], n[0], n[1], () => { m.push([0, 0, 0], [-1, 0, 0], EZ, EY); mond(m, .2, 0, .002, hell); m.plate(stern(.062, .45, 5, .148, 0), 0, .003, hell); m.pop(); for (const z of [.44, .54]) for (const s of [-1, 1]) m.quad([0, 0, z], [s * .1, 0, z - .06], [s * .1, 0, z - .03], [0, 0, z + .03], EY, C.gold); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) m.quad([s * .15, 0, .42 + i * .13], [s * .165, 0, .42 + i * .13], [s * .165, 0, .5 + i * .13], [s * .15, 0, .5 + i * .13], EY, hell); });
      /* Blinklichter rundum: das Licht läuft */
      { const L = [], S = A.segs; let ges = 0; const len = S.map(s => Math.hypot(pts[s.b][0] - pts[s.a][0], pts[s.b][1] - pts[s.a][1])); ges = len.reduce((a, b) => a + b, 0); const N = 20; let i = 0, acc = 0; for (let k = 0; k < N; k++) { const z = (k + .5) / N * ges; while (acc + len[i] < z) acc += len[i++]; const s = S[i], u = (z - acc) / len[i]; if (!s.ex) continue; const p = ein([mix(pts[s.a][0], pts[s.b][0], u), mix(pts[s.a][1], pts[s.b][1], u)], .04); L.push([p, k]); }
        for (const [p, k] of L) { if ((p[0] - h.g[0]) ** 2 + (p[1] - h.g[1]) ** 2 < .3 ** 2) continue; m.lathe && m.push([p[0], .1, p[1]], EX, EY, EZ).lathe([[.026, 0], [.022, .012]], 8, C.dark).pop(); m.tag = k * 126 / 20 | 0; m.ball([p[0], .112, p[1]], .021, k % 2 ? C.cyan : C.warm, MAT.BLINK, { seg: 7, rings: 4, from: 0 }); auf(m); } }
      { const J = [3, 4, 2].filter(j => j < h.N).sort((a, b) => Math.min(.85, Math.hypot(...ecke(b))) - Math.min(.85, Math.hypot(...ecke(a)))); const luft = j => Math.hypot(...ecke(j)) - this.hafenSchiff(h, ecke(j)); h.turm = J[0]; [h.kiosk, h.sack] = J.slice(1).sort((a, b) => luft(b) - luft(a)); } // die geräumigsten Ecken
      this.hafenTor(m, h, roof, wall, hell, see);
      this.hafenWarte(m, g, h, roof, wall, hell);
      if (frei) this.hafenTurm(m, g, h, roof, wall, hell, this.rnd(c, l, 7));
      this.hafenKram(m, h, roof, wall, hell, see);
      this.hafenLeben(m, h, roof, wall, hell);
      m.pop(); g.pop();
    },
    hafenTor(m, h, roof, wall, hell, see) {
      const { g, n } = h; stell(m, [g[0], .1, g[1]], n[0], n[1], () => {
        const w = .21, H = .5; // Rampe
        const r = (x, z, y) => [x, y, z], z0 = -.02, z1 = .3, y1 = -.1, k = 6; for (let i = 0; i < k; i++) { const a = i / k, b = (i + 1) / k, f = u => [mix(z0, z1, u), mix(.004, y1, u)], [za, ya] = f(a), [zb, yb] = f(b), N = V.norm([0, z1 - z0, -y1]); m.quad(r(-w, za, ya), r(w, za, ya), r(w, zb, yb), r(-w, zb, yb), N, i % 2 ? hell : V.lerp(C.plank, hell, .35)); }
        for (const s of [-1, 1]) { m.quad(r(s * w, z0, 0), r(s * w, z1, y1), r(s * w, z1, -.35), r(s * w, z0, -.35), [s, 0, 0], tone(roof, .8)); m.rod([s * w, .008, z0], [s * w, y1 + .008, z1], .018, .018, roof, 0, 6); m.ball([s * w, y1 + .012, z1], .03, C.gold, MAT.METAL, { seg: 8, rings: 5 }); } m.quad(r(-w, z1, y1), r(w, z1, y1), r(w, z1, -.35), r(-w, z1, -.35), EZ, tone(roof, .7));
        /* Bogen */
        m.push([0, 0, -.05], EX, EY, EZ); const bog = (rr, y) => { const p = [[-rr, 0, 0]]; for (let i = 0; i <= 14; i++) { const a = Math.PI - Math.PI * i / 14; p.push([Math.cos(a) * rr, y + Math.sin(a) * rr * .92, 0]); } p.push([rr, 0, 0]); return p; }, B = bog(.225, .33);
        rohr(m, B, B.map(() => EZ), .036, wall, 0, false, 8); const B2 = bog(.225, .33); for (let i = 1; i < B2.length - 1; i += 2) { const p = B2[i], q = B2[i + 1] || p, T = V.norm(V.sub(q, B2[i - 1])); m.rod(V.mad(p, T, -.018), V.mad(p, T, .018), .04, .04, roof, 0, 8, false); }
        for (const s of [-1, 1]) { m.push([s * .225, 0, 0], EX, EY, EZ).lathe([[.06, 0], [.06, .035], [.045, .05], [.037, .06]], 10, roof).pop(); m.rod([s * .225, .33, 0], [s * .225, .33, .06], .008, .008, C.dark, 0, 5); m.ball([s * .225, .325, .075], .03, C.warm, MAT.LAMP, { seg: 8, rings: 5 }); }
        /* Leuchtschild: Sichel, Stern und eine kleine Fähre, von beiden Seiten lesbar */
        const y = .665; m.box([0, y, 0], [.5, .17, .05], roof, 0, .03); for (const s of [-1, 1]) { m.push([0, y, s * .026], [s, 0, 0], EY, [0, 0, s]); m.plate(pillShape(.44, .122), 0, .004, hex('#2c2a52')); m.push([-.145, 0, 0], EX, EY, EZ); mond(m, .042, 0, .009, C.warm, MAT.LAMP); m.pop(); m.plate(pillShape(.12, .044, -.004), 0, .009, C.cyan, MAT.LAMP); m.plate([[-.066, .0], [-.03, .0], [-.05, .036], [-.07, .036]], 0, .009, C.red, MAT.LAMP); m.plate(circ(.011, 8, .034, .001), 0, .011, hex('#2c2a52')); m.plate(circ(.009, 8, .004, .001), 0, .011, hex('#2c2a52')); m.plate(stern(.032, .45, 5, .145, .002), 0, .009, C.gold, MAT.LAMP); m.pop(); }
        for (let i = 0; i < 9; i++) { m.tag = i * 28; m.ball([-.2 + i * .05, y + .088, 0], .013, i % 2 ? C.warm : C.pink, MAT.LAMP, { seg: 6, rings: 4 }); } auf(m);
        m.pop();
        if (see) { m.push([.225, .19, .0], EX, [0, 0, -1], EY).torus(.05, .016, C.red, 0, 14, 6).pop(); }
      });
    },
    /** Wartedach mit Bank und Abflugtafel, dreht sich zur Fähre */
    hafenWarte(m, g, h, roof, wall, hell) {
      const D = this.hafenDach(h), d = D.d, q = 1, p = [d[0] * D.r, .1, d[1] * D.r], tief = clamp(D.luft - .035, 0, .115); // so weit reicht das Dach zur Fähre hin
      const alle = f => { stell(m, p, d[0], d[1], f); }; g.push(p, [d[1] / q, 0, -d[0] / q], EY, [d[0] / q, 0, d[1] / q]);
      alle(() => { // -Z zeigt zur Fähre
        for (const s of [-1, 1]) { m.rod([s * .19, 0, 0], [s * .19, .52, 0], .014, .013, hell, 0, 7); m.push([s * .19, 0, 0], EX, EY, EZ).lathe([[.028, 0], [.026, .015], [.014, .02]], 8, roof).pop(); m.rod([s * .19, .36, 0], [s * .19, .545, -tief * .7], .009, .009, hell, 0, 5); }
        /* gewölbtes Dach mit Streifen */
        const N = 8, f = i => { const u = i / N, x = mix(-.25, .25, u); return x; }, R = 5, pt = (i, j, o = 0) => { const v = j / R; return [f(i), .52 + o + .055 * Math.sin(Math.PI * (.12 + .8 * v)) - .02 * v, mix(.055, -tief, v)]; };
        for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), e2 = pt(i, j + 1), u = V.norm(V.cross(V.sub(b, a), V.sub(e2, a))), nn = u[1] < 0 ? V.mul(u, -1) : u, cc = i % 2 ? roof : hell; m.quad(V.add(a, [0, .022, 0]), V.add(b, [0, .022, 0]), V.add(c, [0, .022, 0]), V.add(e2, [0, .022, 0]), nn, cc); m.quad(a, b, c, e2, V.mul(nn, -1), tone(cc, .85)); }
        const Ra = []; for (let j = 0; j <= R; j++) Ra.push(pt(0, j, .011)); for (let i = 1; i <= N; i++) Ra.push(pt(i, R, .011)); for (let j = R - 1; j >= 0; j--) Ra.push(pt(N, j, .011)); for (let i = N - 1; i > 0; i--) Ra.push(pt(i, 0, .011)); rohr(m, Ra, Ra.map(() => EY), .015, C.gold, 0, true, 6);
        /* Lämpchen unterm Dach */
        for (const x of [-.12, .12]) { m.rod([x, .57, -.05], [x, .5, -.05], .004, .004, C.dark, 0, 4, false); m.ball([x, .49, -.05], .02, C.warm, MAT.LAMP, { seg: 7, rings: 5 }); }
        /* Große Anzeigetafel auf dem Dach, von beiden Seiten lesbar: Mond, Ziel, Zeit */
        for (const s of [-1, 1]) m.rod([s * .13, .55, -.04], [s * .13, .66, -.04], .008, .008, C.dark, 0, 5, false);
        m.box([0, .725, -.04], [.36, .16, .035], roof, 0, .012); for (const s of [-1, 1]) { m.push([0, .725, -.04 + s * .0176], [s, 0, 0], EY, [0, 0, s]); m.plate(rund(.33, .132, 0, 0, .012, 2), 0, .003, hex('#262446'));
          for (let i = 0; i < 3; i++) { const y = .04 - i * .04, cc = [C.warm, C.cyan, C.pink][i]; m.plate(circ(.012, 10, -.14, y), 0, .005, cc, MAT.LAMP); let x = -.112; for (let j = 0; j < 9; j++) { if (j === 5 - i % 2) x += .02; m.quad([x, y - .012, .004], [x + .017, y - .012, .004], [x + .017, y + .012, .004], [x, y + .012, .004], EZ, hex('#3d3a6b')); const w = .005 + hash(i, j, 9) * .007, o = (hash(i, j, 4) - .5) * .008; m.quad([x + .0085 - w / 2, y - .007 + o, .005], [x + .0085 + w / 2, y - .007 + o, .005], [x + .0085 + w / 2, y + .007 + o / 2, .005], [x + .0085 - w / 2, y + .007 + o / 2, .005], EZ, j > 5 ? cc : C.cream, MAT.LAMP); x += .02; } m.tag = i * 40; m.push([.145, y, .004], EX, EZ, [0, -1, 0]).ball([0, 0, 0], .008, C.green, i ? MAT.LAMP : MAT.BLINK, { seg: 8, rings: 2, from: 0 }).pop(); auf(m); } m.pop(); }
      });
      { const G = (x0, x1, y0, y1) => { for (const s of [-1, 1]) g.quad([x0, y0, s * .003], [x1, y0, s * .003], [x1, y1, s * .003], [x0, y1, s * .003], [0, 0, s], C.cyan, MAT.GLASS); }; G(-.178, .178, .05, .48); } g.pop();
    },
    hafenTurm(m, g, h, roof, wall, hell, q) {
      const e = h.ecke(h.turm), r = Math.hypot(...e) - .125, dx = e[0] / Math.hypot(...e), dz = e[1] / Math.hypot(...e), p = [dx * r, .1, dz * r]; g.push(p, [dz, 0, -dx], EY, [dx, 0, dz]);
      stell(m, p, dx, dz, () => {
        m.lathe([[.115, -.02], [.115, .05], [.1, .07]], 16, roof); const S = 7, f = v => mix(.092, .062, smooth(0, .8, v)); for (let i = 0; i < S; i++) m.lathe([[f(i / S), mix(.06, .9, i / S)], [f((i + 1) / S), mix(.06, .9, (i + 1) / S)]], 16, i % 2 ? roof : hell);
        m.lathe([[.06, .88], [.1, .95], [.165, .985], [.175, 1.0], [.175, 1.03], [.16, 1.035]], 18, [hell, hell, C.gold, C.gold, C.gold]); m.lathe([[.17, 1.035], [0, 1.036]], 18, C.plank);
        /* Kanzel: Pult, Lämpchen und die Lotsin */
        m.lathe([[.125, 1.03], [.125, 1.09], [.1, 1.1], [0, 1.1]], 12, wall); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; m.ball([Math.cos(a) * .108, 1.104, Math.sin(a) * .108], .011, [C.warm, C.cyan, C.red][i % 3], MAT.LAMP, { seg: 5, rings: 3 }); }
        m.lathe([[.052, 1.09], [.056, 1.14], [.045, 1.19], [.024, 1.215], [0, 1.22]], 10, C.green); for (const s of [-1, 1]) m.ball([s * .02, 1.172, -.043], .009, C.dark, 0, { seg: 5, rings: 4 }); m.push([0, 1.2, 0], EX, [0, 0, 1], [0, -1, 0]).torus(.05, .008, C.red, 0, 10, 4, Math.PI, TAU).pop();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.rod([Math.cos(a) * .158, 1.03, Math.sin(a) * .158], [Math.cos(a) * .185, 1.25, Math.sin(a) * .185], .008, .008, hell, 0, 5, false); }
        m.lathe([[0, 1.245], [.2, 1.245]], 18, tone(roof, .7)); m.lathe([[.2, 1.245], [.212, 1.26], [.2, 1.28], [.13, 1.335], [.05, 1.36], [0, 1.365]], 18, roof); m.lathe([[.206, 1.25], [.218, 1.262], [.206, 1.274]], 18, C.gold);
        /* Radar und Antenne */
        m.rod([.03, 1.35, 0], [.03, 1.62, 0], .007, .004, C.steel, 0, 5); m.tag = 60; m.ball([.03, 1.63, 0], .019, C.red, MAT.BLINK, { seg: 8, rings: 5 }); auf(m); m.torus && m.push([.03, 1.52, 0], EX, EY, EZ).torus(.022, .004, C.gold, MAT.METAL, 10, 4).pop();
        m.rod([-.07, 1.33, 0], [-.07, 1.41, 0], .009, .008, C.steel, 0, 6); { const z = V.norm([-.7, .55, -.5]), x = V.tangent(EY, z), y = V.cross(z, x); m.push([-.07, 1.43, 0], x, z, V.cross(x, z)); m.lathe([[0, 0], [.045, .012], [.08, .045]], 14, hell); m.lathe([[.08, .045], [.043, .017], [0, .006]], 14, C.steel); m.rod([0, 0, 0], [0, .06, 0], .004, .004, C.dark, 0, 4); m.ball([0, .062, 0], .011, C.red, 0, { seg: 6, rings: 4 }); m.pop(); }
        /* Tür und Bullauge im Schaft (zum Feld hin) */
        m.push([0, .06, -.092], [-1, 0, 0], EY, [0, 0, -1]); m.frame(archShape(.115, .2, 0), archShape(.08, .18, 0), -.03, .012, C.gold); m.plate(archShape(.085, .183, 0), -.02, .004, C.bark); m.ball([.022, .085, .006], .006, C.gold, MAT.METAL, { seg: 5, rings: 3 }); m.pop();
        for (const y of [.44, .68]) { m.push([0, y, -f((y - .06) / .84)], [-1, 0, 0], EY, [0, 0, -1]); m.frame(circ(.036, 14), circ(.024, 14), -.02, .01, C.gold); m.tag = 30 + y * 100 | 0; m.plate(circ(.026, 12), 0, .004, C.warm, MAT.WINDOW); auf(m); m.pop(); }
      }); g.lathe([[.157, 1.035], [.184, 1.245]], 18, C.cyan, MAT.GLASS); g.pop();
    },
    hafenKram(m, h, roof, wall, hell, see) {
      const { kante, ecke, N } = h, raus = (p, d, f) => { const r = Math.hypot(...p); if (r - d > .62) stell(m, [p[0] * (1 - d / r), .1, p[1] * (1 - d / r)], p[0], p[1], f); }, wulst = (P, r, cc) => rohr(m, P, P.map(() => EY), r, cc, 0, false, 6);
      /* Laterne auf der anderen Seite des Tores, daneben ein Kofferwagen */
      raus(ecke(0), .06, () => { m.lathe([[.04, 0], [.036, .02], [.014, .04], [.011, .43]], 8, C.dark); m.lathe([[.012, .42], [.038, .44]], 8, C.gold); m.ball([0, .48, 0], .044, C.warm, MAT.LAMP, { seg: 10, rings: 6 }); m.lathe([[.054, .512], [.03, .54], [0, .56]], 8, roof); });
      { const w = this.hafenWagen(h); raus(w, 0, () => { m.box([0, .05, 0], [.3, .02, .13], C.gold, 0, .008); for (const x of [-.11, .11]) for (const z of [-.05, .05]) { m.push([x, .024, z], EY, EX, [0, 0, -1]).lathe([[0, -.01], [.024, -.01], [.024, .01], [0, .01]], 10, C.dark).pop(); } const G = [[-.15, .06, -.05], [-.175, .2, -.05], [-.175, .2, .05], [-.15, .06, .05]]; rohr(m, G, G.map(() => EX), .008, hell, 0, false, 5);
        koffer(m, [-.07, .06, .0], [.12, .09, .1], C.red, .06); koffer(m, [.075, .06, .01], [.13, .07, .09], hex('#4f9c9a'), -.1); koffer(m, [.07, .15, .01], [.1, .055, .07], C.gold, .25); m.push([-.075, .168, 0], EX, EY, EZ).lathe([[.04, 0], [.042, .03], [0, .034]], 12, C.pink).pop(); }); }
      /* Tank mit Schlauch, der sich zum Landefeld kringelt */
      raus(kante(N - 2), .09, () => { m.push([0, .125, .01], EY, [-1, 0, 0], EZ); m.lathe([[0, -.125], [.045, -.12], [.075, -.09], [.075, -.055], [.075, .055], [.075, .09], [.045, .12], [0, .125]], 14, [C.gold, C.gold, C.gold, hell, C.gold, C.gold, C.gold]); m.pop(); for (const x of [-.07, .07]) m.box([x, .035, .01], [.025, .08, .12], C.dark, 0, .006); m.push([0, .125, -.068], [-1, 0, 0], EY, [0, 0, -1]); m.plate([[0, .034], [-.021, -.004], [-.013, -.023], [.013, -.023], [.021, -.004]], 0, .004, C.red); m.pop();
        m.rod([.0, .19, .01], [0, .22, .01], .015, .015, C.steel, 0, 7); m.push([0, .222, .01], EX, EY, EZ).torus(.026, .006, C.red, 0, 10, 5).pop(); const S = [[.12, .09, -.0], [.165, .085, -.01], [.175, .03, -.03], [.16, .014, -.07], [.1, .013, -.105], [.03, .013, -.1], [-.02, .013, -.1], [-.07, .013, -.085], [-.13, .014, -.1]]; wulst(S, .012, C.red); m.rod([-.13, .014, -.1], [-.17, .018, -.11], .017, .014, C.steel, MAT.METAL, 8); });
      /* Windsack */
      raus(ecke(h.sack), .06, () => { m.lathe([[.035, 0], [.03, .02], [.011, .03], [.008, .62]], 7, hell); m.ball([0, .63, 0], .014, C.gold, MAT.METAL, { seg: 7, rings: 5 }); m.push([0, .6, 0], [0, -1, 0], V.norm([1, -.16, .15]), EZ); m.torus(.043, .005, C.dark, 0, 12, 4); m.sway = 60; const R = [.043, .043, .038, .033, .028, .022]; for (let i = 0; i < 5; i++) { m.lathe([[R[i], i * .045], [R[i + 1], (i + 1) * .045]], 12, i % 2 ? C.cream : C.red); m.lathe([[R[i + 1] * .97, (i + 1) * .045], [R[i] * .97, i * .045]], 12, tone(i % 2 ? C.cream : C.red, .75)); } m.sway = 0; m.pop(); });
      /* auf der freien Seite: Blumenkübel und Poller */
      raus(kante(2), .07, () => { for (let i = 0; i < 2; i++) m.box([0, .1, -.012 - i * .03], [.2, .014, .026], V.lerp(C.plank, hell, .15 * i), 0, .004); m.box([0, .165, .02], [.2, .04, .012], C.plank, 0, .005); /* ein vergessener Teddy */ m.ball([-.05, .13, -.025], .026, C.green, 0, { seg: 8, rings: 5 }); m.ball([-.05, .163, -.025], .02, C.green, 0, { seg: 8, rings: 5 }); for (const s of [-1, 1]) { m.ball([-.05 + s * .015, .18, -.025], .008, C.green2, 0, { seg: 5, rings: 3 }); m.ball([-.05 + s * .008, .166, -.044], .0035, C.dark, 0, { seg: 5, rings: 3 }); } for (const s of [-1, 1]) { m.box([s * .075, .046, -.02], [.014, .092, .06], C.dark, 0, .004); m.box([s * .075, .135, .024], [.014, .09, .01], C.dark, 0, .003); } for (const s of [-1, 1]) { m.push([s * .165, 0, 0], EX, EY, EZ).lathe([[.036, 0], [.046, .06], [.05, .065], [.044, .07], [0, .062]], 10, s > 0 ? roof : wall).pop(); for (let i = 0; i < 5; i++) { const a = i * 2.5, x = s * .165 + Math.cos(a) * .024, z = Math.sin(a) * .024, y = .1 + (i % 3) * .018; m.rod([x, .06, z], [x * 1.02, y, z], .004, .003, C.green2, 0, 4, false); m.ball([x * 1.02, y, z], .015, [C.pink, C.gold, C.red][i % 3], i % 3 === 1 ? 0 : 0, { seg: 6, rings: 4 }); } m.ball([s * .165, .075, 0], .036, C.green, 0, { seg: 8, rings: 4, sy: .7 }); } });
      if (see) raus(kante(3), .05, () => { m.push([0, .06, .02], EX, EY, EZ).lathe([[.02, -.06], [.02, .02], [.03, .03], [.0, .04]], 8, C.dark).pop(); m.push([0, .012, -.02], EX, EY, EZ).torus(.04, .009, C.plank, 0, 14, 5).pop(); });
    },
    /** Kiosk, Blumenampeln und Lichterkette: alles am Rand oder über Kopfhöhe */
    hafenLeben(m, h, roof, wall, hell) {
      const { n, t, g, ecke } = h, e = ecke(h.kiosk), r = Math.hypot(...e), k = r - .115;
      if (k - this.hafenSchiff(h, e) > .135) stell(m, [e[0] / r * k, .1, e[1] / r * k], e[0], e[1], () => { // Tresen zeigt zur Fähre
        const a0 = -Math.PI / 2 + .95, a1 = a0 + TAU - 1.9; m.lathe([[.1, 0], [.1, .016], [.092, .02], [.092, .13]], 16, [C.dark, C.dark, wall]); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; m.rod([Math.cos(a) * .0915, .02, Math.sin(a) * .0915], [Math.cos(a) * .0915, .13, Math.sin(a) * .0915], .006, .006, roof, 0, 4, false); }
        m.lathe([[0, .13], [.108, .13], [.11, .136], [.106, .143], [0, .143]], 16, C.plank); m.lathe([[.088, .143], [.088, .33]], 12, wall, 0, { a0, a1 }); m.lathe([[.08, .33], [.08, .143]], 12, tone(wall, .72), 0, { a0, a1 }); for (const a of [a0, a1]) m.rod([Math.cos(a) * .084, .143, Math.sin(a) * .084], [Math.cos(a) * .084, .33, Math.sin(a) * .084], .008, .008, roof, 0, 6, false);
        const S = 14, dach = (i, u) => { const a = i * TAU / S, q = mix(.128, .012, u); return [Math.cos(a) * q, .325 + .1 * u ** .8, Math.sin(a) * q]; }; for (let i = 0; i < S; i++) { const cc = i % 2 ? roof : hell; for (let j = 0; j < 3; j++) { const a = dach(i, j / 3), b = dach(i + 1, j / 3), c = dach(i + 1, (j + 1) / 3), d = dach(i, (j + 1) / 3), q = V.norm([a[0] + b[0], .2, a[2] + b[2]]); m.quad(a, b, c, d, q, cc); } const a = dach(i, 0), b = dach(i + 1, 0), c = [(a[0] + b[0]) * .505, .298, (a[2] + b[2]) * .505], o = V.norm([a[0] + b[0], 0, a[2] + b[2]]); for (const q of [1, -1]) m.tri(a, b, c, V.mul(o, q), V.mul(o, q), V.mul(o, q), cc); } m.lathe([[0, .3245], [.127, .3245]], S, tone(hell, .8)); m.ball([0, .435, 0], .017, C.gold, MAT.METAL, { seg: 8, rings: 5 });
        /* Verkäufer, Kessel, Becher und Gebäck */
        m.lathe([[.036, .143], [.04, .18], [.033, .215], [.018, .236], [0, .24]], 10, C.pink); for (const s of [-1, 1]) m.ball([s * .015, .206, -.03], .006, C.dark, 0, { seg: 5, rings: 4 }); m.lathe([[.026, .23], [.03, .238], [.028, .256], [0, .262]], 10, hell); m.ball([0, .3, -.03], .014, C.warm, MAT.LAMP, { seg: 7, rings: 5 });
        m.push([.052, .143, -.05], EX, EY, EZ).lathe([[.018, 0], [.021, .012], [.015, .026], [0, .03]], 9, C.red).pop(); m.rod([.058, .155, -.062], [.064, .165, -.078], .004, .003, C.red, 0, 5); for (let i = 0; i < 2; i++) m.push([-.045 + i * .026, .143, -.078], EX, EY, EZ).lathe([[.007, 0], [.0095, .018], [.0075, .018], [0, .013]], 8, [C.cyan, C.cyan, C.dark]).pop(); m.push([-.055, .145, -.045], EX, EY, EZ).torus(.011, .005, hex('#d99a5e'), 0, 10, 5).pop();
        /* Schild mit Becher */
        m.push([0, .405, -.098], [-1, 0, 0], V.norm([0, 1, .25]), V.norm([0, .25, -1])); m.plate(rund(.11, .06, 0, 0, .014, 3), -.006, .004, C.gold); m.plate(rund(.096, .046, 0, 0, .01, 3), .004, .006, hex('#2c2a52')); m.plate([[-.012, .012], [-.009, -.014], [.009, -.014], [.012, .012]], .006, .008, C.warm, MAT.LAMP); for (const s of [-1, 1]) m.plate(stern(.009, .45, 5, s * .032, 0), .006, .008, C.pink, MAT.LAMP); m.pop();
      });
      /* Blumenampeln an der Außenseite der Torpfosten */
      const w = (a, b, y) => [g[0] + t[0] * a + n[0] * b, y, g[1] + t[1] * a + n[1] * b]; for (const s of [-1, 1]) { const o = w(s * .33, .05, .5); m.rod(w(s * .24, -.03, .53), w(s * .33, .05, .53), .006, .005, C.dark, 0, 5); m.push(o, EX, EY, EZ); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; m.rod([0, .03, 0], [Math.cos(a) * .034, -.022, Math.sin(a) * .034], .002, .002, C.dark, 0, 3, false); } m.lathe([[0, -.06], [.022, -.055], [.036, -.03], [.036, -.022], [0, -.02]], 10, s > 0 ? hex('#d98a6c') : hell); m.ball([0, -.02, 0], .034, C.green, 0, { seg: 8, rings: 4, sy: .6 }); m.sway = 40; for (let i = 0; i < 7; i++) { const a = i * 2.4, q = .014 + (i % 3) * .01; m.ball([Math.cos(a) * q, -.002 - q * .3, Math.sin(a) * q], .0095, [C.pink, C.gold, C.red, C.cream][i % 4], 0, { seg: 6, rings: 4 }); } for (let i = 0; i < 4; i++) { const a = i * 1.6 + .5, x = Math.cos(a) * .037, z = Math.sin(a) * .037; m.rod([x, -.022, z], [x * 1.12, -.075 - (i % 2) * .018, z * 1.12], .005, .002, C.green2, 0, 4); } m.sway = 0; m.pop(); }
      /* Lichterkette von der Laterne zum Tor, 45 Zentimeter über Deck */
      const a = ecke(0), ra = Math.hypot(...a), L0 = [a[0] * (1 - .06 / ra), .62, a[1] * (1 - .06 / ra)]; if (ra - .06 > .62) { const s = (a[0] - g[0]) * t[0] + (a[1] - g[1]) * t[1] < 0 ? -1 : 1, L = seil(L0, w(s * .2, -.05, .66), .035, 10); m.sway = 20; rohr(m, L, L.map(() => EY), .0035, C.dark, 0, false, 4); L.slice(1, -1).forEach((p, i) => { m.tag = i * 27; m.ball([p[0], p[1] - .013, p[2]], .012, [C.warm, C.pink, C.cyan][i % 3], MAT.LAMP, { seg: 6, rings: 4 }); }); auf(m); m.sway = 0; }
    },
  });

  /* ================= Fähre „Hummel XL“ ================= */
  /** Rundliche Hülle: außen Fähre, innen Kabine. n rundet den Querschnitt, k die Enden. */
  const huelle = (a, b, cy, c, n, k, heck = c) => { // heck: Länge nach hinten
    const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e, F = p => (Math.abs(p[0] / a) ** n + Math.abs((p[1] - cy) / b) ** n) ** (k / n) + Math.abs(p[2] / (p[2] < 0 ? heck : c)) ** k;
    const N = p => { const e = 1e-4, f = i => { const q = [...p], r = [...p]; q[i] += e; r[i] -= e; return F(q) - F(r); }; return V.norm([f(0), f(1), f(2)]); };
    const s = z => Math.max(0, 1 - Math.abs(z / (z < 0 ? heck : c)) ** k) ** (1 / k), S = (w, z) => { const q = s(z); return [pw(Math.cos(w), 2 / n) * a * q, cy + pw(Math.sin(w), 2 / n) * b * q, z]; };
    /** von p in Richtung d bis auf die Haut */
    const auf = (p, d, off = 0) => { let u = 0, v = 1.6; for (let i = 0; i < 28; i++) { const q = (u + v) / 2; if (F(V.mad(p, d, q)) < 1) u = q; else v = q; } const q = V.mad(p, d, u), m = N(q); return { p: V.mad(q, m, off), n: m }; };
    return { a, b, cy, c, heck, n, k, F, N, s, S, auf, pw };
  };
  const RUMPF = huelle(.4, .308, .412, .64, 2.7, 3, .53);
  /** Aufkleber, der sich an die Hülle schmiegt; pts = Umriss, bild(u,v) = Startpunkt und Richtung */
  const haut = (m, H, pts, bild, off, col, mat = 0, R = 4) => {
    pts = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .1)); return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]); });
    const c = [0, 0]; pts.forEach(p => { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; }); const P = Array.from({ length: R + 1 }, (_, j) => pts.map(p => { const [o, d] = bild(mix(c[0], p[0], j / R), mix(c[1], p[1], j / R)); return H.auf(o, d, off); })), k = pts.length;
    for (let j = 0; j < R; j++) for (let i = 0; i < k; i++) { const a = P[j][i], b = P[j][(i + 1) % k], e = P[j + 1][(i + 1) % k], f = P[j + 1][i]; if (j) m.tri(a.p, b.p, e.p, a.n, b.n, e.n, col, mat); m.tri(a.p, e.p, f.p, a.n, e.n, f.n, col, mat); }
    return P[R];
  };
  const saum = (m, L, r, col, mat = 0, zu = true, seg = 4) => rohr(m, L.map(q => q.p), L.map(q => q.n), r, col, mat, zu, seg);
  const seite = s => (u, v) => [[0, v, u], [s, 0, 0]], vorn = (u, v) => [[u, v, 0], EZ], bug = (u, v) => [[0, .42, .05], V.norm([u * 1.25, v - .42, .5])], oben = (u, v) => [[u, .4, v], EY];

  /* ================= Kabine ================= */
  const INNEN = huelle(.37, .33, .4, .66, 3.5, 5), Z1 = .58, Z0 = -.58, BODEN = .14;
  const holz = hex('#d2a27c'), holz2 = hex('#c28f6c'), kissen = [hex('#e8766a'), hex('#5fa8a0'), hex('#f0b95e'), hex('#8a7fd0'), hex('#e8766a'), hex('#5fa8a0')];
  /* Sitzplätze in der Kabine: Fußpunkt der Mooslinge, Blick nach +Z. Platz 0 hat die Frontscheibe für sich. */
  SM.SITZE = [[.12, .16, -.1], [-.21, .17, -.1], [.225, .17, -.42], [-.225, .17, -.42], [0, .17, -.405]];

  const P = SM.props;
  Object.assign(P, {
    faehre(m) {
      const H = RUMPF, NW = 24, NV = 14, rot = C.red, gold = C.gold, cr = C.cream, yG = H.cy - .115; // Rumpf mit Hummelringen, unter dem Gürtel in Fährenfarbe
      const pt = (w, i) => { const t = -Math.PI / 2 + Math.PI * i / NV, z = H.pw(Math.sin(t), 2 / H.k), q = Math.max(0, Math.cos(t)) ** (2 / H.k); return [H.pw(Math.cos(w), 2 / H.n) * H.a * q, H.cy + H.pw(Math.sin(w), 2 / H.n) * H.b * q, z * (z < 0 ? H.heck : H.c)]; };
      const teil = (T, s, cc) => { const P = []; T.forEach((p, i) => { const q = T[(i + 1) % 3], dp = (p[1] - yG) * s, dq = (q[1] - yG) * s; if (dp >= 0) P.push(p); if (dp * dq < 0) P.push(V.lerp(p, q, dp / (dp - dq))); }); for (let i = 1; i < P.length - 1; i++) m.tri(P[0], P[i], P[i + 1], H.N(P[0]), H.N(P[i]), H.N(P[i + 1]), cc); };
      for (let j = 0; j < NW; j++) for (let i = 0; i < NV; i++) {
        const wa = TAU * j / NW, wb = TAU * (j + 1) / NW, a = pt(wa, i), b = pt(wb, i), c = pt(wb, i + 1), d = pt(wa, i + 1), cc = i < 2 ? rot : i === 3 || i === 5 ? gold : cr;
        for (const T of [[a, b, c], [a, c, d]]) { teil(T, 1, cc); tint(m, () => teil(T, -1, C.white)); }
      }
      { const L = Array.from({ length: 17 }, (_, i) => { const a = mix(.2, Math.PI - .2, i / 16); return H.auf([0, yG, 0], V.norm([Math.cos(a) * .4, 0, Math.sin(a) * .64])); }); saum(m, L, .014, gold, 0, false); saum(m, L.map((_, i) => { const a = mix(Math.PI + .235, TAU - .235, i / 16); return H.auf([0, yG, 0], V.norm([Math.cos(a) * .4, 0, Math.sin(a) * .53])); }), .014, gold, 0, false); }
      /* Frontscheibe */
      { const S = rund(.98, .36, 0, .58, .15, 4), L = haut(m, H, S, bug, .013, hex('#7fe4e6'), MAT.METAL, 4); saum(m, L, .017, gold, 0, true, 5); // Lichtreflexe
        for (const [x, w] of [[-.27, .05], [-.19, .02]]) haut(m, H, [[x - w, .49], [x, .49], [x + .09, .67], [x + .09 - w, .67]], bug, .016, hex('#d9fbf8'), 0, 3); }
      /* Gesicht: Scheinwerfer, Näschen, Stoßstange */
      for (const s of [-1, 1]) { const q = H.auf([s * .17, .315, 0], EZ); m.push(q.p, V.tangent(EX, q.n), q.n, V.cross(V.tangent(EX, q.n), q.n)); m.lathe([[.058, -.02], [.058, .014], [.044, .022]], 10, gold, MAT.METAL); m.lathe([[.045, .016], [.03, .028], [0, .033]], 10, C.warm, MAT.LAMP); m.pop(); haut(m, H, circ(.026, 8, s * .262, .362), vorn, .004, C.pink, 0, 2); }
      { const L = Array.from({ length: 9 }, (_, i) => { const u = -1 + i / 4; return H.auf([u * .07, .243 + u * u * .024, 0], EZ, .002); }); rohr(m, L.map(q => q.p), L.map(q => q.n), .009, C.dark, 0, false, 5); }
      /* Türen auf beiden Seiten */
      for (const s of [-1, 1]) {
        const T = rund(.225, .335, 0, .295, .075, 2); let L; tint(m, () => { L = haut(m, H, T, seite(s), .008, C.white, 0, 2); }); saum(m, L, .013, gold);
        L = haut(m, H, circ(.052, 12, 0, .372), seite(s), .012, C.warm, 0, 1); m.tag = 77; haut(m, H, circ(.05, 12, 0, .372), seite(s), .014, C.warm, MAT.WINDOW, 1); auf(m); saum(m, L, .009, cr);
        { const a = H.auf([0, .27, .068], [s, 0, 0], .022), b = H.auf([0, .22, .068], [s, 0, 0], .022); m.rod(a.p, b.p, .008, .008, gold, MAT.METAL, 6); }
        /* Trittstufe */
        m.box([s * .405, .055, 0], [.12, .022, .2], gold, 0, .008); for (let i = 0; i < 3; i++) klotz(m, [s * (.375 + i * .03), .068, 0], [.012, .006, .17], C.dark); for (const z of [-.07, .07]) m.rod([s * .3, .13, z], [s * .4, .055, z], .01, .01, C.steel2, 0, 5, false);
        /* Bullaugen */
        [-.315, -.185, .2].forEach((z, i) => { const O = circ(.048, 14, z, .505), W = haut(m, H, O, seite(s), .003, C.dark, 0, 1); m.tag = [22, 61, 108][i] + (s > 0 ? 9 : 0); haut(m, H, O, seite(s), .006, C.warm, MAT.WINDOW, 1); auf(m); /* Gardinchen */ for (const e of [-1, 1]) haut(m, H, [[z + e * .004, .551], [z + e * .03, .54], [z + e * .046, .51], [z + e * .043, .487], [z + e * .032, .5], [z + e * .02, .528]], seite(s), .009, [C.red, hex('#5fa8a0'), gold][i], 0, 1); saum(m, W, .013, gold); });
        /* Flügelchen */
        tint(m, () => { m.push([s * .36, .33, -.27], EX, EY, EZ); const w = [[0, -.1], [0, .1], [.07, .05], [.1, -.04], [.09, -.1]], p = (q, y) => [s * q[0], y, q[1]]; for (let i = 0; i < 5; i++) { const a = w[i], b = w[(i + 1) % 5], k = V.norm([s * (a[1] - b[1]) * -1, 0, (a[0] - b[0])]), kk = V.dot(k, [s * ((a[0] + b[0]) / 2 - .05), 0, (a[1] + b[1]) / 2 + .02]) < 0 ? V.mul(k, -1) : k; m.quad(p(a, -.014), p(b, -.014), p(b, .014), p(a, .014), kk, C.white); if (i > 0 && i < 4) for (const y of [-1, 1]) m.tri(p(w[0], y * .014), p(w[i], y * .014), p(w[i + 1], y * .014), [0, y, 0], [0, y, 0], [0, y, 0], C.white); } m.pop(); });
        m.tag = s > 0 ? 0 : 63; m.ball([s * .455, .33, -.31], .017, s > 0 ? C.green : C.red, MAT.BLINK, { seg: 7, rings: 5 }); auf(m);
        /* Triebwerke */
        const X = s * .165, Y = .47; m.push([X, Y, -.425], EX, [0, 0, -1], EY); m.lathe([[.06, -.06], [.1, .0], [.112, .08], [.104, .16]], 12, cr); m.lathe([[.115, .06], [.121, .075], [.115, .09]], 12, gold); m.lathe([[.104, .155], [.112, .175], [.1, .205]], 12, C.dark); m.lathe([[.1, .205], [.08, .206], [.066, .175]], 12, C.steel2, MAT.METAL); m.lathe([[.085, .188], [.05, .2], [0, .212]], 10, C.cyan, MAT.LAMP); m.pop();
        /* Kufen */
        const K = [[s * .235, .075, .43], [s * .235, .028, .385], [s * .235, .016, .32], [s * .235, .016, 0], [s * .235, .016, -.3], [s * .235, .03, -.38]]; rohr(m, K, K.map(() => EY), .016, C.dark, 0, false, 4); for (const q of [K[0], K[5]]) m.ball(q, .02, gold, MAT.METAL, { seg: 6, rings: 4 }); for (const z of [-.24, .24]) m.rod([s * .19, .15, z], [s * .235, .018, z], .014, .012, C.steel2, 0, 6, false);
      }
      /* Heck: Rücklichter und Nummernschild; Sticker aus aller Monde an den Seiten */
      for (const s of [-1, 1]) { const q = H.auf([s * .26, .33, 0], [0, 0, -1]), x = V.tangent(EX, q.n); m.push(q.p, x, q.n, V.cross(x, q.n)); m.lathe([[.03, -.012], [.03, .008], [.024, .012]], 10, gold); m.lathe([[.024, .01], [.014, .02], [0, .022]], 10, C.red, MAT.LAMP); m.pop();
        const S = (z, y, r, c1, c2, n) => { haut(m, H, circ(r, 12, z, y), seite(s), .004, c1, 0, 1); haut(m, H, stern(r * .72, n > 5 ? .62 : .45, n, z, y), seite(s), .006, c2, 0, 1); }; S(.17, .37, .026, hex('#5fa8a0'), C.cream, 5); S(.235, .395, .021, C.pink, C.warm, 7); S(.2, .325, .019, hex('#8a7fd0'), C.gold, 5); }
      m.push([0, .345, -H.heck * H.s(0) + .002], [-1, 0, 0], EY, [0, 0, -1]); m.plate(rund(.15, .05, 0, 0, .012, 3), -.02, .008, gold); m.plate(rund(.136, .038, 0, 0, .008, 3), .008, .01, hex('#2c2a52')); m.push([-.046, 0, .01], EX, EY, EZ); mond(m, .012, 0, .002, C.warm, MAT.LAMP); m.pop(); for (let i = 0; i < 3; i++) m.plate(rund(.014, .022, -.012 + i * .024, 0, .005, 2), .01, .012, C.cream); m.pop();
      /* Leitwerk */
      tint(m, () => { const f = [[-.5, .56], [-.3, .67], [-.345, .77], [-.4, .855], [-.45, .89], [-.51, .9], [-.555, .88], [-.57, .83], [-.53, .72]]; m.push([0, 0, 0], EZ, EY, [-1, 0, 0]); m.plate(f, -.018, .018, C.white); m.pop(); m.push([0, 0, 0], [0, 0, -1], EY, EX); m.plate(f.map(([z, y]) => [-z, y]).reverse(), 0, .018, C.white); m.pop(); });
      for (const s of [-1, 1]) { m.push([s * .018, .8, -.47], [0, 0, -s], EY, [s, 0, 0]); m.push([0, 0, 0], EX, EY, EZ); mond(m, .038, 0, .004, C.gold); m.pop(); m.pop(); } m.tag = 90; m.ball([0, .91, -.51], .017, C.red, MAT.BLINK, { seg: 7, rings: 4 }); auf(m);
      /* Dach: Luke, Gepäck, Fühler */
      { const L = haut(m, H, rund(.24, .2, 0, .025, .07, 2), oben, .004, hex('#7fe4e6'), MAT.METAL, 3); saum(m, L, .012, gold); }
      const y = .715; for (const s of [-1, 1]) { m.rod([s * .13, y + .02, -.12], [s * .13, y + .02, -.29], .007, .007, C.steel, 0, 4); for (const z of [-.13, -.28]) m.rod([s * .13, y - .05, z], [s * .13, y + .02, z], .006, .006, C.steel, 0, 4, false); } koffer(m, [-.055, y - .005, -.205], [.12, .055, .13], C.red, 0, false); klotz(m, [.075, y + .015, -.205], [.09, .05, .14], hex('#4f9c9a')); koffer(m, [-.04, y + .05, -.205], [.09, .035, .09], gold, .2, false); m.ball([.078, y + .062, -.205], .026, C.green, 0, { seg: 8, rings: 5 }); m.ball([.078, y + .096, -.202], .019, C.green, 0, { seg: 8, rings: 5 }); for (const s of [-1, 1]) { m.ball([.078 + s * .007, y + .1, -.185], .0035, C.dark, 0, { seg: 5, rings: 3 }); m.rod([.078 + s * .002, y + .112, -.202], [.078 + s * .014, y + .128, -.202], .005, .002, C.green2, 0, 4); } /* der Teddy reist oben mit */
      for (const s of [-1, 1]) { const L = [[s * .07, .68, .3], [s * .085, .75, .33], [s * .11, .8, .38], [s * .14, .815, .425]]; rohr(m, L, L.map(() => EX), .007, C.dark, 0, false, 4); m.ball(L[3], .022, C.warm, MAT.LAMP, { seg: 7, rings: 4 }); }
    },
    kabine(m) {
      const H = INNEN, wy = y => Math.sign(y - H.cy) * Math.asin(Math.min(1, Math.abs((y - H.cy) / H.b) ** (H.n / 2))), cr = hex('#f3e7d3'), rahmen = hex('#e9c98c'), dunkel = hex('#4a4672');
      const innen = (p, off = 0) => { const n = V.mul(H.N(p), -1); return { p: V.mad(p, n, off), n }; };
      /** Wandstück; die unsichtbare Außenhaut wirft nur Schatten, damit die Sonne durch die Fenster fällt */
      const flick = (A, B, C2, D, col, nurInnen) => { const q = [A, B, C2, D].map(p => innen(p)); for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) { m.tri(q[i].p, q[j].p, q[k].p, q[i].n, q[j].n, q[k].n, col); if (aussen && !nurInnen) { const o = [q[i], q[j], q[k]].map(e => V.mad(e.p, e.n, -.02)), n = V.mul(q[i].n, -1); m.tri(...o, n, n, n, col); } } };
      let aussen = true;
      const wand = (w0, w1, z0, z1, a, b, col) => { aussen = a < 5 && b < 5; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = (u, v) => H.S(mix(w0, w1, u / a), mix(z0, z1, v / b)); flick(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), typeof col === 'function' ? col(j, i) : col); } if (!aussen) { const A2 = 3, B2 = 4; for (let i = 0; i < A2; i++) for (let j = 0; j < B2; j++) { const p = (u, v) => { const q = H.S(mix(w0, w1, u / A2), mix(z0, z1, v / B2)); return V.mad(q, H.N(q), .015); }, n = H.N(p(i, j)); m.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), n, C.cream); } aussen = true; } };
      const linie = (f, k, r, col) => { const L = Array.from({ length: k + 1 }, (_, i) => innen(f(i / k), .002)); rohr(m, L.map(q => q.p), L.map(q => q.n), r, col, 0, false, 4); };
      /** Wandstück mit rundlichem Fensterloch und Rahmen */
      const fenster = (w0, w1, z0, z1, rw, rz, eck, col) => {
        const K = 32, cw = (w0 + w1) / 2, cz = (z0 + z1) / 2, hw = (w1 - w0) / 2, hz = (z1 - z0) / 2, au = [], lo = [];
        for (let i = 0; i < K; i++) { const a = TAU * i / K, x = Math.cos(a), y = Math.sin(a), k = 1 / Math.max(Math.abs(x), Math.abs(y)); au.push([x * k, y * k]); const e = 2 / eck; lo.push([Math.sign(x) * Math.abs(x) ** e, Math.sign(y) * Math.abs(y) ** e]); }
        const pt = (q, a, b) => H.S(cw + q[0] * a, cz + q[1] * b), Q = 1, r = (i, j) => { const u = au[i % K], v = lo[i % K], t = j / Q; return H.S(cw + mix(v[0] * rw, u[0] * hw, t), cz + mix(v[1] * rz, u[1] * hz, t)); };
        for (let i = 0; i < K; i++) for (let j = 0; j < Q; j++) flick(r(i, j), r(i + 1, j), r(i + 1, j + 1), r(i, j + 1), col, true); for (let i = 0; i < K; i += 2) { const o = (a, b) => { const q = r(a, b); return V.mad(q, H.N(q), .015); }, n = H.N(r(i, Q)); m.quad(o(i, 0), o(i + 2, 0), o(i + 2, Q), o(i, Q), n, col); }
        const L = lo.map(q => innen(pt(q, rw, rz))); rohr(m, L.map(q => q.p), L.map(q => q.n), .013, rahmen, 0, true, 4);
      };
      const wB = wy(BODEN - .012), wU = wy(.262), wO = wy(.655), wD = 1.05, Z = [Z0, -.05, .05, Z1];
      const S = [w => w, w => Math.PI - w]; // rechte und linke Wand
      S.forEach((f, li) => {
        const g = (a, b) => li ? [f(b), f(a)] : [f(a), f(b)];
        wand(...g(wB, wU), Z0, Z1, 3, 15, j => j % 2 ? holz : holz2); wand(...g(wU, wO), Z[1], Z[2], 6, 1, cr); wand(...g(wO, wD), Z0, Z1, 2, 6, cr);
        const mw = (wy(.292) + wy(.628)) / 2, hh = (wy(.628) - wy(.292)) / 2; for (const [a, b] of [[Z0, Z[1]], [Z[2], Z1]]) { const c = (wU + wO) / 2, d = (wO - wU) / 2; fenster(...g(wU, wO), a, b, d * .87, (b - a) / 2 - .028, 5, cr); }
        linie(u => H.S(f(wU), mix(Z0, Z1, u)), 9, .012, rahmen); linie(u => H.S(f(wO), mix(Z0, Z1, u)), 7, .008, rahmen); linie(u => H.S(f(wD), mix(Z0, Z1, u)), 7, .008, rahmen);
        for (const z of [Z[1], Z[2]]) linie(u => H.S(f(mix(wB, wD, u)), z), 7, .009, rahmen); linie(u => H.S(f(mix(wB, wD, u)), Z1 - .006), 8, .014, rahmen);
      });
      wand(wD, Math.PI - wD, Z0, -.34, 4, 3, cr); wand(wD, Math.PI - wD, .34, Z1, 4, 3, cr); fenster(wD, Math.PI - wD, -.34, .34, (Math.PI / 2 - wD) * .8, .285, 4.5, cr); for (const z of [-.34, .34]) linie(u => H.S(mix(wD, Math.PI - wD, u), z), 6, .009, rahmen);
      /* Bug: ein einziges großes Panoramafenster */
      const stirn = (z, vor, col, loch) => { const K = 36, q = H.s(z), A = [], B = []; for (let i = 0; i < K; i++) { const a = TAU * i / K, p = H.S(a, z); A.push(p); if (loch) { const x = Math.cos(a), y = Math.sin(a); B.push([Math.sign(x) * Math.abs(x) ** .5 * loch[0], loch[1] + Math.sign(y) * Math.abs(y) ** .5 * loch[2], z + vor * (1 - Math.abs(x) * .7)]); } else B.push([0, H.cy, z + vor]); }
        const n = [0, 0, -Math.sign(z)]; for (let i = 0; i < K; i++) { const j = (i + 1) % K; m.quad(A[i], A[j], B[j], B[i], n, col); const o = p => [p[0], p[1], p[2] + .02 * Math.sign(z)]; m.quad(o(A[i]), o(A[j]), o(B[j]), o(B[i]), V.mul(n, -1), col); } return B; };
      { const B = stirn(Z1, .04, cr, [.292, .478, .193]); rohr(m, B, B.map(() => [0, 0, -1]), .015, rahmen, 0, true, 5); }
      stirn(Z0, 0, cr); for (let i = 0; i < 12; i++) { const x = -.3 + i * .05, y1 = .4; m.quad([x, BODEN, Z0 + .004], [x + .05, BODEN, Z0 + .004], [x + .05, y1, Z0 + .004], [x, y1, Z0 + .004], EZ, i % 2 ? holz : holz2); } m.box([0, .405, Z0 + .008], [.62, .016, .016], rahmen, 0, .005);
      /* Boden mit Dielen und rundem Läufer */
      const bx = z => H.S(wB, z)[0]; for (let i = 0; i < 14; i++) { const a = mix(Z0, Z1, i / 14), b = mix(Z0, Z1, (i + 1) / 14), u = bx(a), v = bx(b); m.quad([-u, BODEN, a], [u, BODEN, a], [v, BODEN, b], [-v, BODEN, b], EY, tone(holz2, .82 + (i * 7 % 4) * .05)); m.quad([-u, BODEN - .02, a], [u, BODEN - .02, a], [v, BODEN - .02, b], [-v, BODEN - .02, b], [0, -1, 0], holz2); }
      flach(m, BODEN + .003, rund(.36, .3, .06, -.14, .08), C.gold); flach(m, BODEN + .005, rund(.32, .26, .06, -.14, .07), hex('#c9574f')); flach(m, BODEN + .007, stern(.055, .5, 5, .1, -.18), C.gold);
      /* Sitze */
      SM.SITZE.forEach(([x, y, z], i) => {
        m.push([x, BODEN, z], EX, EY, EZ); const h = y - BODEN, kc = kissen[i]; m.lathe([[.114, 0], [.122, h * .5], [.106, h], [0, h]], 12, kc);
        if (i < 2) { const a0 = Math.PI + .5, a1 = TAU - .5; m.lathe([[.15, 0], [.182, 0], [.188, .12], [.18, .155], [.165, .165], [.15, .155], [.146, .12], [.15, 0]], 8, tone(kc, .92), 0, { a0, a1 }); for (const a of [a0, a1]) { m.rod([Math.cos(a) * .167, 0, Math.sin(a) * .167], [Math.cos(a) * .167, .145, Math.sin(a) * .167], .02, .018, kc, 0, 7, false); m.ball([Math.cos(a) * .167, .15, Math.sin(a) * .167], .023, rahmen, 0, { seg: 10, rings: 7 }); } }
        else klotz(m, [0, .11, -.145], [.19, .13, .03], kc);
        m.pop();
      });
      /* Pilotenpult */
      m.push([0, 0, 0], EX, EY, EZ); { const pr = [[.385, BODEN], [.4, .205], [.425, .222], [.5, .262], [.59, .262]], W = z => Math.min(.3, bx(Math.min(z, Z1)) + .02); for (let i = 0; i < 4; i++) { const [a, ya] = pr[i], [b, yb] = pr[i + 1], n = V.norm([0, b - a, -(yb - ya)]); m.quad([-W(a), ya, a], [W(a), ya, a], [W(b), yb, b], [-W(b), yb, b], n, i ? dunkel : holz); }
        rohr(m, [[-.3, .212, .404], [.3, .212, .404]], [EY, EY], .011, rahmen, 0, false, 6);
        const N = V.norm([0, .075, -.04]), Tt = V.cross(EX, N), P2 = (x, u) => V.lerp([x, .222, .425], [x, .262, .5], u); // schräge Pultfläche
        const pult = (x, u, f) => { m.push(P2(x, u), [-1, 0, 0], V.cross(N, [-1, 0, 0]), N); f(); m.pop(); };
        pult(.13, .5, () => { m.plate(rund(.13, .07, 0, 0, .015), 0, .004, hex('#22405a')); m.plate(circ(.024, 16, .025, 0), 0, .006, C.cyan, MAT.GLOW); m.plate(circ(.019, 16, .025, 0), 0, .0065, hex('#22405a')); m.plate(circ(.007, 8, .025, 0), 0, .008, C.warm, MAT.LAMP); m.plate(circ(.005, 8, .046, .012), 0, .008, C.pink, MAT.LAMP); for (let i = 0; i < 3; i++) m.plate(rund(.03 - i * .007, .006, -.032, .016 - i * .015, .002, 1), 0, .006, C.warm, MAT.LAMP); });
        for (let i = 0; i < 14; i++) { const x = (i % 7) * .026 - .055, u = .25 + (i / 7 | 0) * .45; pult(x, u, () => { m.tag = i * 17; m.push([0, 0, 0], EX, EZ, [0, -1, 0]).ball([0, 0, 0], .0085, [C.red, C.warm, C.cyan, C.green, C.pink][i % 5], i % 3 ? MAT.LAMP : MAT.BLINK, { seg: 8, rings: 2, from: 0 }).pop(); auf(m); }); }
        pult(.235, .5, () => { m.rod([0, 0, 0], [0, .008, .04], .005, .005, C.steel, 0, 6); m.ball([0, .009, .044], .012, C.red, 0, { seg: 8, rings: 5 }); });
        pult(-.19, .1, () => { m.rod([0, 0, 0], [0, -.03, .045], .008, .008, C.steel, 0, 6); m.push([0, -.035, .05], EX, V.norm([0, -.6, .8]), V.cross(EX, V.norm([0, -.6, .8]))); m.torus(.043, .008, C.red, 0, 16, 4); m.rod([-.04, 0, 0], [.04, 0, 0], .005, .005, C.gold, 0, 5); m.ball([0, 0, 0], .013, C.gold, 0, { seg: 8, rings: 5 }); m.pop(); }); }
      m.pop();
      /* Der Pilot: ein kleiner runder Roboter, der sich nach seinen Gästen umsieht */
      m.push([-.215, BODEN, .285], EX, EY, EZ, .94); m.lathe([[.05, 0], [.045, .02], [.02, .03], [.02, .05]], 10, C.steel2); m.lathe([[.0, .05], [.05, .055], [.062, .08], [.058, .12], [.036, .148], [0, .152]], 12, cr); m.lathe([[.061, .085], [.066, .095], [.061, .105]], 12, C.red); for (const s of [-1, 1]) { const L = [[s * .055, .12, 0], [s * .078, .1, .03], [s * .055, .115, .085]]; rohr(m, L, L.map(() => EY), .009, C.steel2, 0, false, 5); m.ball(L[2], .015, C.gold, 0, { seg: 7, rings: 4 }); }
      m.pop(); // Kopf: pilotkopf, bewegt in raumleben.js
      /* Topfpflanze in der rechten Bugecke */
      m.push([.262, .262, .535], EX, EY, EZ); m.lathe([[.022, 0], [.031, .042], [.034, .046], [.028, .049], [0, .044]], 12, hex('#d98a6c')); m.sway = 40; for (let i = 0; i < 7; i++) { const a = i * 2.4, u = .3 + (i % 3) * .35, d = V.norm([Math.cos(a) * u - .15, 1, Math.sin(a) * u * .6 - .3]), L = .045 + (i % 3) * .016; m.push([0, .042, 0], V.tangent(EX, d), d, V.cross(V.tangent(EX, d), d)); m.lathe([[.002, 0], [.012, L * .45], [.009, L * .8], [0, L]], 5, i % 2 ? C.green : C.green2, 0, { sz: .4 }); m.pop(); } m.sway = 0; m.pop();
      /* Souvenirs auf dem Pult: Schneekugel, Wackelmoosling, Muschel */
      m.push([.03, .262, .555], EX, EY, EZ); m.lathe([[.026, 0], [.028, .008], [.022, .014], [0, .014]], 12, C.red); m.lathe([[.018, .013], [.027, .03], [.025, .046], [.013, .058], [0, .061]], 12, hex('#bfe9f2'), MAT.METAL); m.plate(rund(.02, .006, 0, .007, .002, 1), .02, .0285, C.gold); m.pop();
      for (let i = 0; i < 5; i++) { const a = mix(-.9, .9, i / 4); m.rod([-.065, .264, .565], [-.065 + Math.sin(a) * .024, .268, .565 - Math.cos(a) * .026], .003, .0065, i % 2 ? hex('#f7c1b5') : C.cream, 0, 5); }
      /* Beistelltisch mit Kakao und Keksen, Kartentaschen unter den Fenstern, Proviantkorb */
      m.push([-.045, BODEN, .045], EX, EY, EZ); m.lathe([[.03, 0], [.026, .008], [.008, .014], [.007, .078]], 10, C.steel2); m.lathe([[0, .078], [.043, .078], [.046, .084], [.043, .09], [0, .09]], 14, holz2); m.push([.016, .09, .01], EX, EY, EZ).lathe([[.01, 0], [.0125, .02], [.0105, .02], [0, .016]], 9, [C.red, C.red, hex('#7a4a35')]).pop(); m.push([-.014, .09, -.008], EX, EY, EZ).lathe([[.012, 0], [.02, .005], [0, .003]], 10, C.cream).pop(); for (let i = 0; i < 3; i++) m.ball([-.014 + Math.cos(i * 2.1) * .008, .096 + i * .002, -.008 + Math.sin(i * 2.1) * .008], .0075, hex('#d99a5e'), 0, { seg: 7, rings: 3, sy: .45 }); m.pop();
      for (const s of [-1, 1]) { const q = innen(H.S(s > 0 ? wy(.215) : Math.PI - wy(.215), .2), .006), z = q.n, x = V.tangent(EZ, z); m.push(q.p, x, V.cross(z, x), z); const u = V.cross(z, x)[1] > 0 ? 1 : -1; [[-.028, C.cream, .046], [.004, C.cyan, .038], [.03, C.pink, .042]].forEach(([a, cc, b], i) => m.box([a, u * (b - .022), .003 + i * .002], [.03, .05, .002], cc, 0, .0006)); m.box([0, u * -.008, .007], [.11, .052, .012], s > 0 ? hex('#c9574f') : hex('#5fa8a0'), 0, .004); m.plate(stern(.012, .45, 5, 0, u * -.008).map(p => [p[0], p[1]]), .013, .0145, C.gold); m.pop(); }
      m.push([.285, BODEN, .33], EX, EY, EZ); m.lathe([[.036, 0], [.046, .04], [.048, .046], [.04, .044], [0, .036]], 12, [hex('#d9b48a'), hex('#c49a6c'), hex('#c49a6c'), hex('#a97f55')]); for (let i = 0; i < 4; i++) m.ball([Math.cos(i * 1.7) * .018, .048, Math.sin(i * 1.7) * .018], .015, [C.red, C.gold, C.green, C.red][i], 0, { seg: 8, rings: 5 }); { const L = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * .046, .043 + Math.sin(a) * .05, 0]; }); rohr(m, L, L.map(() => EZ), .0045, hex('#c49a6c'), 0, false, 5); } m.pop();
      /* Leselämpchen an den Fenstersäulen */
      for (const s of [-1, 1]) for (const z of [-.375, -.02]) { const q = innen(H.S(s > 0 ? wO + .06 : Math.PI - wO - .06, z), .004), x = V.tangent(EZ, q.n); m.push(q.p, x, q.n, V.cross(x, q.n)); m.lathe([[.02, 0], [.02, .008], [.014, .014]], 9, C.gold, MAT.METAL); m.lathe([[.014, .012], [0, .018]], 9, C.warm, MAT.LAMP); m.pop(); }
      /* Haltestangen mit Schlaufen */
      for (const s of [-1, 1]) { const x = s * .268, y = .668; m.rod([x, y, -.4], [x, y, .3], .007, .007, C.gold, MAT.METAL, 6); for (const z of [-.4, -.05, .3]) m.rod([x, y, z], [x * 1.03, y + .03, z], .006, .006, C.gold, 0, 4, false); for (const z of [-.24, .12]) { m.rod([x, y, z], [x, y - .035, z], .004, .004, C.red, 0, 4, false); m.push([x, y - .053, z], EY, EX, [0, 0, -1]).torus(.018, .004, C.cream, 0, 9, 3).pop(); } }
      for (const s of [-1, 1]) { const z = 0, x = s * .352; m.rod([x, .3, z], [x, .6, z], .008, .008, C.gold, MAT.METAL, 6); for (const y of [.3, .6]) m.rod([x, y, z], [x + s * .02, y, z], .007, .007, C.gold, 0, 4, false); }
      /* Gepäcknetz über der Rückbank */
      klotz(m, [0, .585, -.52], [.56, .01, .01], rahmen); klotz(m, [0, .585, -.455], [.56, .014, .014], rahmen); for (let i = 0; i < 8; i++) m.rod([-.27 + i * .077, .585, -.57], [-.27 + i * .077, .585, -.455], .003, .003, C.cream, 0, 3, false); for (const s of [-1, 1]) m.rod([s * .27, .585, -.455], [s * .27, .64, -.57], .005, .005, rahmen, 0, 5);
      for (let i = 0; i < 11; i++) { const x = -.27 + i * .049; m.rod([x, .59, -.455], [x + .049, .625, -.455], .0025, .0025, C.cream, 0, 3, false); m.rod([x + .049, .59, -.455], [x, .625, -.455], .0025, .0025, C.cream, 0, 3, false); } m.rod([-.27, .626, -.455], [.27, .626, -.455], .005, .005, rahmen, 0, 5);
      koffer(m, [-.16, .592, -.515], [.14, .075, .075], C.red); koffer(m, [.02, .592, -.515], [.11, .065, .08], hex('#5fa8a0')); m.push([.17, .592, -.515], EX, EY, EZ).lathe([[.04, 0], [.045, .03], [.03, .06], [.012, .068], [.018, .08], [0, .076]], 8, hex('#d9b48a')).pop();
      /* Bild an der Rückwand, Wimpel und Lichterkette */
      m.push([0, .497, Z0], EX, EY, EZ); m.plate(rund(.17, .115, 0, 0, .015), 0, .012, C.gold); m.plate(rund(.148, .093, 0, 0, .01), .012, .013, hex('#2c2a52')); m.plate(circ(.034, 20, .02, -.004), .013, .015, C.green); m.plate(circ(.011, 10, -.045, .02), .013, .015, C.pink); m.plate(stern(.01, .45, 5, .06, .028), .013, .015, C.warm); m.pop();
      for (const s of [-1, 1]) for (const [za, zb, k] of [[-.44, -.06, 5], [.06, .46, 5]]) { const a = H.S(s > 0 ? wO : Math.PI - wO, za), b = H.S(s > 0 ? wO : Math.PI - wO, zb), L = seil([a[0] - s * .012, a[1] + .012, za], [b[0] - s * .012, b[1] + .012, zb], .012, k * 2); rohr(m, L.filter((_, i) => i % 5 === 0), L.map(() => EY), .002, C.cream, 0, false, 3); for (let i = 0; i < k; i++) { const p = L[i * 2 + 1], cc = [C.red, C.gold, C.cyan, C.pink, C.green][i % 5]; for (const q of [-1, 1]) m.tri([p[0], p[1], p[2] - .017], [p[0], p[1], p[2] + .017], [p[0], p[1] - .032, p[2]], [q, 0, 0], [q, 0, 0], [q, 0, 0], cc); } }
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -.42 + i * .21, p = innen(H.S(s > 0 ? wD + .1 : Math.PI - wD - .1, z), .012); m.tag = i * 27; m.ball(p.p, .009, i % 2 ? C.warm : hex('#ffc0a0'), MAT.LAMP, { seg: 6, rings: 3 }); } auf(m);
    },

    /* ================= Handdinge: Ursprung = Griff, +Z vom Moosling weg ================= */
    becher(m) {
      m.lathe([[0, -.03], [.02, -.03], [.024, -.025], [.028, .02], [.0285, .025]], 16, [C.red, C.red, C.red, C.cream]); m.lathe([[.0285, .025], [.0265, .026], [.0245, .014]], 16, C.cream); m.lathe([[.025, .016], [0, .0165]], 16, hex('#7a4a35')); m.lathe([[.0255, -.012], [.0275, -.004], [.027, .004]], 16, C.cream);
      m.push([.027, -.002, 0], EX, [0, 0, 1], [0, -1, 0]).torus(.014, .004, C.red, 0, 12, 6, -Math.PI / 2, Math.PI / 2).pop(); m.push([.006, .0175, -.004], EX, EY, EZ).lathe([[.007, 0], [0, .003]], 8, C.cream).pop();
      m.sway = 200; for (const [x, z, h] of [[-.007, .003, .036], [.008, -.004, .028]]) { const L = Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 1.1 + x * 200) * .004, .024 + h * i / 7, z]); L.slice(0, -1).forEach((p, i) => m.rod(p, L[i + 1], .0016 * Math.sin(Math.PI * (i + .3) / 7.6) + .0003, .0016 * Math.sin(Math.PI * (i + 1.3) / 8.3) + .0002, C.white, MAT.GLOW, 5, false)); } m.sway = 0;
    },
    buch(m) { // aufgeschlagen, zum Lesenden geneigt
      m.push([0, 0, 0], EX, V.norm([0, .8, -.6]), V.norm([0, .6, .8])); // Y zum Gesicht
      for (const s of [-1, 1]) { const f = u => .004 + .011 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * .35), n = 6, w = .046, d = .031;
        for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, p = (u, z, y = f(u)) => [s * u * w, y, z], N = V.norm([-s * (f(b) - f(a)) / (w / n), 1, 0]); m.quad(p(a, -d), p(b, -d), p(b, d), p(a, d), N, hex('#fbf3df')); for (const z of [-1, 1]) m.quad(p(a, z * d), p(b, z * d), p(b, z * d, -.002), p(a, z * d, -.002), [0, 0, z], hex('#e6d8ba')); if (i && i < 5) for (let j = 0; j < 5; j++) { if (s > 0 && j < 2) continue; const z = .021 - j * .0095; m.quad(V.add(p(a, z), [0, .0005, 0]), V.add(p(b, z), [0, .0005, 0]), V.add(p(b, z - .0022), [0, .0005, 0]), V.add(p(a, z - .0022), [0, .0005, 0]), N, hex('#a99a8c')); } }
        m.quad([s * w, -.002, -d], [s * w, -.002, d], [s * w, f(1), d], [s * w, f(1), -d], [s, 0, 0], hex('#e6d8ba')); m.box([s * .0255, -.004, 0], [.052, .005, .07], C.blue, 0, .002); for (const z of [-1, 1]) m.box([s * .048, -.0042, z * .031], [.009, .0062, .009], C.gold, 0, .002); }
      m.push([.022, .0153, .016], V.norm([1, .03, 0]), [0, 0, 1], EY); m.plate(circ(.0065, 12), 0, .0006, C.pink); m.pop(); m.box([0, -.004, 0], [.01, .006, .071], tone(C.blue, .8), 0, .002); m.box([.003, .006, -.038], [.005, .0015, .024], C.red, 0, .0005); m.pop();
    },
    brot(m) { // belegtes Moosbrot mit Biss
      m.push([0, .004, 0], EX, EY, EZ); const U = Array.from({ length: 24 }, (_, i) => { const a = TAU * i / 24, r = .034 * (1 + .1 * Math.cos(2 * a)); let x = Math.cos(a) * r * 1.12, z = Math.sin(a) * r; const d = Math.hypot(x - .03, z + .024); if (d < .017) { x += (x - .03) / d * (.017 - d); z += (z + .024) / d * (.017 - d); } return [x, z]; });
      const lage = (y0, y1, k, cc, cs = cc) => { m.push([0, y0, 0], EX, [0, 0, -1], EY); m.plate(U.map(([x, z]) => [x * k, -z * k]), 0, y1 - y0, cc, 0, cs); m.pop(); }; lage(-.012, -.001, 1, hex('#f0d5a4'), hex('#b97a48')); lage(-.001, .003, 1.05, hex('#f7c95c')); lage(.003, .006, 1.02, C.green); lage(.006, .009, .97, C.red); lage(.009, .018, 1, hex('#d99a5e'), hex('#b97a48')); m.push([-.003, .017, .002], EX, EY, EZ).ball([0, 0, 0], .031, hex('#d99a5e'), 0, { seg: 16, rings: 4, sy: .32, from: 0, sx: 1.05 }); for (let i = 0; i < 8; i++) { const a = i * 2.4, r = .007 + (i % 3) * .006; m.ball([Math.cos(a) * r, .0095 - r * .12, Math.sin(a) * r], .0022, C.cream, 0, { seg: 5, rings: 3 }); } m.pop(); for (let i = 0; i < 10; i++) { const p = U[(i * 2 + 2) % 24]; m.ball([p[0], .003, p[1]], .006, i % 2 ? C.green : C.green2, 0, { seg: 6, rings: 3, sy: .5 }); } m.pop();
    },
    werkzeug(m) { // Schraubenschlüssel mit rotem Griff
      m.push([0, 0, 0], EX, EY, EZ, .86);
      m.rod([0, -.032, 0], [0, .016, 0], .0088, .0075, C.red, 0, 10); for (const y of [-.02, -.008, .004]) m.push([0, y, 0], EX, EY, EZ).torus(.0085, .0016, tone(C.red, .75), 0, 10, 4).pop(); m.ball([0, -.032, 0], .0095, C.gold, MAT.METAL, { seg: 10, rings: 6 }); m.box([0, .03, 0], [.011, .034, .0075], C.steel, MAT.METAL, .003);
      const a0 = .62, n = 14, O = [], I = []; for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + mix(a0, TAU - a0, i / n); O.push([Math.cos(a) * .0205, .058 + Math.sin(a) * .0205]); I.push([Math.cos(a) * .0105, .057 + Math.sin(a) * .0105]); }
      for (let i = 0; i < n; i++) { for (const s of [-1, 1]) m.quad([...O[i], s * .005], [...O[i + 1], s * .005], [...I[i + 1], s * .005], [...I[i], s * .005], [0, 0, s], C.steel, MAT.METAL); const w = (A, s) => { const a = A[i], b = A[i + 1], q = V.norm([(b[1] - a[1]) * s, (a[0] - b[0]) * s, 0]); m.quad([...a, -.005], [...b, -.005], [...b, .005], [...a, .005], q, tone(C.steel, .9), MAT.METAL); }; w(O, 1); w(I, -1); } for (const [i, s] of [[0, 1], [n, -1]]) m.quad([...O[i], -.005], [...O[i], .005], [...I[i], .005], [...I[i], -.005], [s * .5, .86, 0], C.steel, MAT.METAL); m.pop();
    },
    kanne(m) { // Gießkanne, Griff oben, Tülle nach vorn
      m.push([0, -.046, .012], EX, EY, EZ); m.lathe([[0, -.022], [.026, -.022], [.029, -.018], [.027, .012], [.022, .022], [.018, .024]], 16, C.green); m.lathe([[.018, .024], [.016, .02], [0, .019]], 16, hex('#4fb6c9'), MAT.METAL); m.lathe([[.0285, -.008], [.0295, -.004], [.0283, 0]], 16, C.cream);
      m.rod([0, -.008, .024], [0, .022, .056], .0065, .0045, C.green, 0, 8); { const d = V.norm([0, .03, .032]); m.rod([0, .021, .055], V.mad([0, .021, .055], d, .01), .0045, .0125, C.gold, 0, 12, false); m.rod(V.mad([0, .021, .055], d, .0095), V.mad([0, .021, .055], d, .0115), .0125, .011, tone(C.gold, .8), 0, 12); }
      const L = Array.from({ length: 11 }, (_, i) => { const t = Math.PI * i / 10; return [0, .02 + Math.sin(t) * .026, -.012 + Math.cos(t) * .022]; }); L.push([0, .008, -.035], [0, -.003, -.026]); rohr(m, L, L.map(() => EX), .0042, C.gold, 0, false, 7); m.push([0, .001, .0292], EX, EY, EZ).plate(stern(.007), -.002, .001, C.warm).pop(); m.pop();
    },
    koffer(m) { // hängt am Griff
      m.push([0, -.072, 0], EY, [-1, 0, 0], EZ); m.pop(); koffer(m, [0, -.078, 0], [.098, .064, .034], hex('#c9634f'), 0, false); const L = Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return [Math.cos(t) * .017, -.015 + Math.sin(t) * .015, 0]; }); rohr(m, L, L.map(() => EZ), .0036, C.dark, 0, false, 6);
      for (const x of [-.027, .027]) m.box([x, -.022, .0178], [.008, .012, .003], C.gold, MAT.METAL, .001); for (const x of [-1, 1]) for (const y of [-.076, -.017]) for (const z of [-1, 1]) m.ball([x * .0445, y * .96 - .002, z * .0125], .0072, C.gold, MAT.METAL, { seg: 6, rings: 4 }); m.push([.006, -.047, .0172], EX, EY, EZ); m.plate(circ(.011, 14), 0, .001, C.cyan); m.push([0, 0, .001], EX, EY, EZ); mond(m, .007, 0, .0008, C.cream); m.pop(); m.pop(); m.push([-.012, -.06, .0172], V.norm([1, .2, 0]), V.norm([-.2, 1, 0]), EZ).plate(rund(.018, .01, 0, 0, .002, 2), 0, .001, C.gold).pop();
    },
    /* Bewegliches in der Kabine, siehe raumleben.js */
    pilotkopf(m) { const cr = hex('#f3e7d3'), dunkel = hex('#4a4672'); m.push([0, 0, 0], EX, EY, EZ, .94); m.box([0, .0, 0], [.105, .08, .09], cr, 0, .026); m.plate(rund(.082, .054, 0, .0, .02), .04, .0475, hex('#2a2850')); for (const s of [-1, 1]) { m.push([s * .018, .004, .0475], EX, EY, EZ).plate(pillShape(.013, .021), 0, .002, C.cyan, MAT.LAMP).pop(); m.ball([s * .056, 0, 0], .015, C.gold, 0, { seg: 7, rings: 4 }); m.push([s * .031, -.012, .0475], EX, EY, EZ).plate(circ(.005, 8), 0, .001, C.pink, MAT.GLOW).pop(); } { const L = Array.from({ length: 7 }, (_, i) => { const u = -1 + i / 3; return [u * .009, -.013 + u * u * .004, .049]; }); rohr(m, L, L.map(() => EZ), .0017, C.cyan, MAT.LAMP, false, 4); }
      m.push([0, .036, 0], EX, EY, EZ); m.lathe([[.045, 0], [.047, .014], [.056, .026], [.05, .038], [0, .042]], 14, [dunkel, C.red, C.red, C.red]); m.pop(); m.box([0, .04, .05], [.06, .006, .03], dunkel, 0, .003); m.push([0, .056, .049], EX, EY, EZ).plate(stern(.009), 0, .003, C.gold, MAT.METAL).pop(); m.pop(); },
    wackelmoos(m) { m.lathe([[.022, 0], [.02, .006], [0, .006]], 10, C.gold); m.lathe([[.016, .005], [.021, .018], [.018, .036], [.009, .047], [0, .05]], 10, hex('#8fd6b4')); for (const s of [-1, 1]) { m.ball([s * .008, .034, -.0165], .003, C.dark, 0, { seg: 5, rings: 4 }); m.push([0, .049, 0], V.norm([s, .8, 0]), V.norm([-.8 * s, 1, 0]), EZ).ball([.011, 0, 0], .01, C.green, 0, { seg: 6, rings: 4, sy: .35, sz: .6 }).pop(); } },
    /** Mond und Stern baumeln vor der Scheibe, Aufhängung oben */
    mobile(m) { m.rod([-.02, .025, 0], [-.02, -.05, 0], .0018, .0018, C.cream, 0, 3, false); m.push([-.02, -.07, 0], [-1, 0, 0], EY, [0, 0, -1]); mond(m, .02, -.003, .003, C.gold, MAT.GLOW); mond(m, .0199, -.0032, -.003, C.gold); m.pop(); m.rod([.02, .025, 0], [.02, -.027, 0], .0018, .0018, C.cream, 0, 3, false); for (const s of [-1, 1]) m.push([.02, -.041, 0], [s, 0, 0], EY, [0, 0, s]).plate(stern(.015), 0, .002, C.pink, MAT.GLOW).pop(); },
    /** Lämpchen auf der Anzeigetafel: aus und an */
    tafelaus(m) { m.ball([0, 0, 0], .0115, hex('#5a5580'), 0, { seg: 8, rings: 5 }); }, tafellicht(m) { m.ball([0, 0, 0], .0135, C.warm, MAT.LAMP, { seg: 8, rings: 5 }); },
    hammer(m) { m.rod([0, -.036, 0], [0, .05, 0], .0075, .006, hex('#c49a6c'), 0, 8); m.rod([0, -.036, 0], [0, -.012, 0], .009, .0085, C.red, 0, 8); m.box([0, .056, .006], [.02, .02, .044], C.steel, MAT.METAL, .004); m.box([0, .056, .03], [.024, .024, .01], tone(C.steel, .85), MAT.METAL, .003); },
    loeffel(m) { const d = V.norm([0, .75, .66]); m.push([0, 0, 0], EX, d, V.cross(EX, d)); m.rod([0, -.034, 0], [0, .044, 0], .0055, .0045, hex('#d9b48a'), 0, 7); m.ball([0, .057, 0], .017, hex('#c49a6c'), 0, { seg: 10, rings: 6, sz: .45 }); m.pop(); },
    pinsel(m) { const d = V.norm([0, .55, .83]); m.push([0, 0, 0], EX, d, V.cross(EX, d)); m.rod([0, -.045, 0], [0, .026, 0], .003, .0055, C.cyan, 0, 7); m.rod([0, .026, 0], [0, .038, 0], .006, .0065, C.gold, MAT.METAL, 8); m.lathe([[.0065, .038], [.0095, .05], [.006, .062], [0, .072]], 8, [C.cream, C.red, C.red]); m.pop(); },
    feder(m) { const L = Array.from({ length: 8 }, (_, i) => [0, -.03 + i * .017, .024 - i * .012 + (i / 7) ** 2 * .02]); rohr(m, L, L.map(() => EX), .0022, C.cream, 0, false, 5); for (const s of [-1, 1]) for (let i = 2; i < 7; i++) { const a = L[i], b = L[i + 1], f = q => s * .017 * Math.sin(Math.PI * clamp((q - 1.6) / 5.6)), A = [f(i), a[1] + .008, a[2] - .004], B = [f(i + 1), b[1] + .008, b[2] - .004]; for (const q of [-1, 1]) m.quad(a, b, B, A, [0, q * .4, q * .9], i % 2 ? hex('#a9c8f0') : hex('#8fb2e6')); } m.rod(L[0], [0, -.04, .032], .0025, .0006, C.dark, 0, 5); },
    schere(m) { const d = V.norm([0, .35, .94]); m.push([0, 0, 0], EX, d, V.cross(EX, d)); for (const s of [-1, 1]) { m.push([s * .011, -.014, 0], EX, EZ, [0, -1, 0]).torus(.0095, .0032, C.red, 0, 12, 5).pop(); m.rod([s * .007, -.005, s * .001], [s * -.007, .058, s * .001], .004, .0012, C.steel, MAT.METAL, 5); } m.push([0, .018, 0], EX, EZ, [0, -1, 0]).lathe([[.0045, -.006], [.0045, .006], [0, .007]], 8, C.gold, MAT.METAL).pop(); m.pop(); },
  });
}
/* Hammer bis Schere nimmt nur in die Hand, wer in SM.DINGE steht (siehe inHand in raum.js) */
SM.HAFENDINGE = ['faehre', 'kabine', 'becher', 'buch', 'brot', 'werkzeug', 'kanne', 'koffer', 'hammer', 'loeffel', 'pinsel', 'feder', 'schere', 'pilotkopf', 'wackelmoos', 'mobile', 'tafelaus', 'tafellicht'];
SM.PROP_NAMES.push(...SM.HAFENDINGE); SM.MOVING.push(...SM.HAFENDINGE);
