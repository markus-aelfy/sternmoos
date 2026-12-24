/* Sternmoos – Burgen, Mühlen, Märkte, Gewächshäuser, Rummel und zusätzliche Haus- und Dachformen */
'use strict';

SM.KINDS = [
  { id: 'haus', name: 'Haus' }, { id: 'burg', name: 'Burg' }, { id: 'muehle', name: 'Mühle' },
  { id: 'markt', name: 'Markt' }, { id: 'glas', name: 'Gewächshaus' }, { id: 'rummel', name: 'Rummel' },
];
const HAUS = 0, BURG = 1, MUEHLE = 2, MARKT = 3, GLAS = 4, RUMMEL = 5, HAFEN = 6;
/** Bauarten mit offenen oder gläsernen Wänden verschmelzen nur mit ihresgleichen */
const GROUP = [0, 0, 0, 3, 4, 5, 6];

/** gestreiftes Zeltdach */
function tent(m, r, y0, y1, ca, cb, n = 14, sag = .42) {
  const pt = (a, q, y) => [Math.cos(a) * q, y, Math.sin(a) * q], L = weich([[r, y0], [r * .46, y0 + (y1 - y0) * sag], [0, y1]], 2), Q = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { // je Bahn zwei Hälften, der Saum hängt in Bögen
    const a = TAU * (i + k / 2) / n, b = TAU * (i + (k + 1) / 2) / n, c = i % 2 ? ca : cb, h = (a + b) / 2, u = [0, -1, 0], N = (w, j) => [Math.cos(w) * Q[j][0], Q[j][1], Math.sin(w) * Q[j][0]], da = k ? .1 : .055, db = k ? .055 : .1, o = [Math.cos(h), 0, Math.sin(h)];
    for (let j = 0; j < L.length - 1; j++) { const A = pt(a, ...L[j]), B = pt(b, ...L[j]), C2 = pt(b, ...L[j + 1]), D = pt(a, ...L[j + 1]); m.tri(A, B, C2, N(a, j), N(b, j), N(b, j + 1), c); m.tri(A, C2, D, N(a, j), N(b, j + 1), N(a, j + 1), c); }
    m.quad(pt(a, r, y0), pt(b, r, y0), pt(b, r * 1.01, y0 - db), pt(a, r * 1.01, y0 - da), o, tone(c, .94)); m.quad(pt(a, r, y0), pt(b, r, y0), pt(b, r * 1.01, y0 - db), pt(a, r * 1.01, y0 - da), V.mul(o, -1), tone(c, .7));
    m.tri(pt(a, r, y0 - .005), pt(b, r, y0 - .005), [0, y0 - .005, 0], u, u, u, tone(c, .6));
  }
}

/** Pagodendach: geschwungene Flächen, die Traufecken ziehen nach oben */
function schwung(m, s, y, col) {
  const nw = 24, nt = 5, w6 = TAU / 6, P = (i, t) => { const a = i * TAU / nw, d = Math.abs(((a + w6 / 2) % w6) - w6 / 2) / (w6 / 2), ecke = (1 - d) ** 2, R = s * (1.38 - .85 * t ** .8), k = mix(Math.cos(w6 / 2) / Math.cos(w6 / 2 * (1 - d)), 1, t * .5); return [Math.cos(a) * R * k, y + .2 + .32 * t ** 1.8 + ecke * s * .16 * (1 - t) ** 2, Math.sin(a) * R * k]; };
  const n = (i, t) => { const e = .02, u = V.sub(P(i + .05, t), P(i - .05, t)), v = V.sub(P(i, Math.min(1, t + e)), P(i, Math.max(0, t - e))), q = V.norm(V.cross(v, u)); return q[1] < 0 ? V.mul(q, -1) : q; };
  for (let i = 0; i < nw; i++) { for (let j = 0; j < nt; j++) { const t = j / nt, z = (j + 1) / nt, a = P(i, t), b = P(i + 1, t), c = P(i + 1, z), d = P(i, z), na = n(i, t), nb = n(i + 1, t), nc = n(i + 1, z), nd = n(i, z); m.triC(a, b, c, na, nb, nc, col, col, col); m.triC(a, c, d, na, nc, nd, col, col, col); }
    const a = P(i, 0), b = P(i + 1, 0), t = p => [p[0], p[1] - .035, p[2]], h = (i + .5) * TAU / nw, u = [0, -1, 0], tief = tone(col, .62); m.quad(a, b, t(b), t(a), [Math.cos(h), 0, Math.sin(h)], tone(col, .85)); m.triC(t(a), t(b), [0, y + .2, 0], u, u, u, tief, tief, tief); }
}

Object.assign(SM.Colony.prototype, {
  /* ================= Burg ================= */
  stoneOf(col) { return V.lerp(hex('#d3ccd8'), col.wall, .34); },
  burg(m, g, c, l) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, col = this.pal(c, l), r = levelR(l), H = SM.H, b = this.base(c), d = INSET;
    const O = (ins, y) => this.outline(c, l, ins, r + y), A = O(d, 0), size = this.castle[c], royal = size >= 9;
    const wall = this.stoneOf(col), dark = tone(wall, .74), trim = V.lerp(wall, [1, 1, 1], .5), roof = col.roof, above = this.get(c, l + 1), below = l === b || this.get(c, l - 1), q0 = this.rnd(c, l, 61);
    const open = l === b ? this.openings(c) : [];
    if (l === b) { this.strip(m, O(d - .15, -.5), O(d - .02, .24), tone(dark, .85), dark, MAT.STONE, open); this.strip(m, O(d - .02, .24), O(d, .27), trim, trim, 0, open); this.strip(m, O(d, .27), O(d, H - .1), wall, wall, MAT.STONE, open); if (o.pond) this.note('wasserburg', c); }
    else this.strip(m, O(d, 0), O(d, H - .1), wall, wall, MAT.STONE);
    this.strip(m, O(d, H - .1), O(d - .05, H - .06), trim, trim); this.strip(m, O(d - .05, H - .06), O(d - .05, H), trim, trim);
    if (above) this.strip(m, O(d - .05, H), O(d + .02, H), trim, trim);
    const type = this.roofType(c, l);
    this.fan(m, O(above ? d + .02 : d - .05, H), V.mul(up, r + H), up, tone(wall, type === 'zinnen' ? .95 : .7), type === 'zinnen' ? MAT.PAVE : 0);
    if (!below) { this.fan(m, O(d - .04, 0), V.mul(up, r), V.mul(up, -1), dark); this.cloudBase(m, c, l); }
    const doors = l === b ? this.doors(c) : [];
    for (let k = 0; k < o.n; k++) {
      if (A.pres[k]) { if (open.includes(k)) this.tunnel(m, c, k, trim, null); continue; }
      const F = this.wall(c, l, k), q = this.rnd(c, k, l + 71), shut = this.blocked(c, k, l), wet = cells[o.nb[k]].pond;
      m.push(F.o, F.X, F.Y, F.Z);
      if (open.includes(k)) { this.archWall(m, F, wall, trim, MAT.STONE); if (l === b) this.portcullis(m); for (const s of [-1, 1]) { m.rod([s * .4, .45, .04], [s * .4, .56, .16], .016, .012, C.dark, 0, 5); m.ball([s * .4, .6, .17], .045, C.warm, MAT.LAMP, { seg: 12, rings: 7 }); } m.pop(); this.tunnel(m, c, k, trim, F); this.note('burgtor', c); continue; }
      if (shut) { m.pop(); continue; }
      if (doors.includes(k)) { this.gate(m, col, trim); if (wet) { m.box([0, .02, .5], [.5, .05, .8], C.plank); for (const s of [-1, 1]) m.rod([s * .22, .06, .85], [s * .24, .62, .02], .008, .008, C.dark, 0, 4, false); this.note('zugbruecke', c); } }
      else if (l > b && this.bridgeAt(c, k, l)) this.gate(m, col, trim, true);
      else if (royal && l === b + 1 && q < .45) { // Rosette
        m.frame(circ(.27, 22, 0, .5), circ(.2, 22, 0, .5), 0, .06, trim); this.pane(m, circ(.21, 22, 0, .5), q * 2); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; m.push([0, .5, .02], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]).box([0, 0, 0], [.4, .018, .02], trim, 0, .003).pop(); } m.frame(circ(.08, 12, 0, .5), circ(.05, 12, 0, .5), 0, .05, roof);
      }
      else if (l > b && q < .42) { for (const x of royal ? [-.13, .13] : [0]) { m.push([x, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.frame(archShape(.24, .58, .2), archShape(.15, .5, .24), 0, .05, trim); this.pane(m, archShape(.16, .51, .235), (q * 3 + x + 1) % 1); m.box([0, .46, .02], [.15, .018, .018], trim, 0, .003); m.pop(); } }
      else if (l > b && q < .56) { // Banner
        m.rod([-.15, .82, .06], [.15, .82, .06], .012, .012, C.gold, MAT.METAL, 5); const n = [0, 0, 1]; m.quad([-.12, .82, .055], [.12, .82, .055], [.12, .34, .055], [-.12, .34, .055], n, roof); m.tri([-.12, .34, .055], [0, .34, .055], [-.06, .22, .055], n, n, n, roof); m.tri([.12, .34, .055], [0, .34, .055], [.06, .22, .055], n, n, n, roof); m.push([0, .6, .06], [1, 0, 0], [0, 1, 0], n).plate(circ(.055, 8), 0, .006, C.gold, MAT.METAL).pop();
      }
      else if (q < .84) { m.box([0, .52, .012], [.05, .3, .03], C.dark, 0, .004); m.box([0, .52, .013], [.15, .045, .03], C.dark, 0, .004); for (const s of [-1, 1]) m.box([s * .1, .52, .014], [.03, .36, .035], trim, 0, .005); }
      else this.ivy(m, q * 40, .8);
      m.pop();
    }
    if (!above) this.burgTop(m, c, l, type, col, wall, trim, q0, royal, A);
  },
  gate(m, col, trim, small) {
    m.frame(archShape(.56, .82, -.2), archShape(.4, .72, -.2), 0, .1, trim); m.plate(archShape(.41, .73, -.2), 0, .03, C.bark); for (let i = 0; i < 4; i++) m.box([-.135 + i * .09, .2, .034], [.012, .74, .012], tone(C.bark, .7), 0, .002); for (const y of [.12, .38]) m.box([0, y, .04], [.38, .035, .012], C.dark, MAT.METAL, .003);
    if (!small) { m.box([0, -.05, .16], [.56, .12, .24], tone(trim, .85)); m.plate([[-.09, .74], [.09, .74], [.09, .88], [0, .96], [-.09, .88]], 0, .06, col.roof); m.push([0, .84, .06], [1, 0, 0], [0, 1, 0], [0, 0, 1]).plate(circ(.04, 8), 0, .01, C.gold, MAT.METAL).pop(); }
  },
  portcullis(m) { for (let i = 0; i < 4; i++) m.rod([-.15 + i * .1, .2, -.03], [-.15 + i * .1, .36, -.03], .011, .011, C.dark, MAT.METAL, 5); m.box([0, .26, -.03], [.42, .02, .02], C.dark, MAT.METAL, .003); },
  cloudBase(m, c, l) { // eine schwebende Burg sitzt auf einem Felsen
    const o = this.p.cells[c]; if (o.nb.some(q => this.get(q, l) && this.get(q, l - 1))) { m.push(V.mul(o.dir, this.p.levelR(l)), o.ax, o.dir, V.cross(o.ax, o.dir)); m.lathe([[0, -.36], [.14, -.32], [.5, -.12], [.66, .01]], 12, hex('#b9b0c4')); m.pop(); return; }
    this.note('wolkenschloss', c); m.push(V.mul(o.dir, this.p.levelR(l)), o.ax, o.dir, V.cross(o.ax, o.dir)); const k = hex(this.p.theme.rock); m.lathe([[0, -.95], [.16, -.78], [.24, -.5], [.52, -.3], [.7, -.05], [.62, .01]], 7, [tone(k, .7), tone(k, .8), tone(k, .92), k, C.green2], 0, { flat: true }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3; m.ball([Math.cos(a) * .82, -.22 - (i % 2) * .1, Math.sin(a) * .82], .24, C.white, 0, { seg: 9, rings: 6, sy: .6 }); } m.pop();
  },
  merlons(m, c, l, ins, y, col, h = .16) {
    const O = this.outline(c, l, ins, this.p.levelR(l) + y), up = this.p.cells[c].dir;
    O.segs.forEach((s, j) => {
      if (!s.ex) return; const a = O.pts[s.a], b = O.pts[s.b], len = V.dist(a, b), X = V.norm(V.sub(b, a)), Y = V.tangent(up, X), Z = V.cross(X, Y), n = s.edge < 0 ? 1 : Math.max(2, Math.round(len / .23)); if (s.edge < 0 && j % 2) return;
      for (let i = 0; i < n; i++) { m.push(V.lerp(a, b, (i + .5) / n), X, Y, Z); m.box([0, h / 2 - .01, 0], [Math.min(.15, len / n * .62), h, .1], col, 0, .014); m.pop(); }
    });
  },
  /** Rundturm an einer freien Ecke */
  turret(m, c, l, O, k, wall, trim, roof, tall) {
    const p = O.pts[O.first[k] + 2], up = this.p.cells[c].dir, out = V.tangent(p, up), P = V.mad(p, out, -.03); m.push(P, V.cross(up, out), up, out);
    m.lathe([[0, .22], [.1, .3], [.21, .52]], 12, trim); m.lathe([[.2, .5], [.2, 1.3 + tall]], 12, wall, MAT.STONE); m.lathe([[.2, 1.26 + tall], [.26, 1.34 + tall], [.26, 1.42 + tall], [0, 1.43 + tall]], 12, trim); m.lathe([[.29, 1.4 + tall], [.2, 1.62 + tall], [.09, 1.95 + tall], [0, 2.2 + tall]], 12, roof, MAT.ROOF); m.ball([0, 2.22 + tall, 0], .035, C.gold, MAT.METAL, { seg: 7, rings: 5 });
    m.push([0, 1.02 + tall, .19], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.frame(archShape(.13, .24, -.1), archShape(.08, .19, -.08), 0, .03, trim); m.tag = 40 + k * 30; m.plate(archShape(.085, .195, -.08), 0, .015, C.warm, MAT.WINDOW); m.tag = 128; m.pop(); m.pop();
  },
  burgTop(m, c, l, type, col, wall, trim, q, royal, A) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, r = levelR(l), H = SM.H, roof = col.roof, d = INSET, b = this.base(c), O = (ins, y) => this.outline(c, l, ins, r + y), gold = royal ? C.gold : trim;
    const ring = h => { this.strip(m, O(d - .05, H), O(d - .12, H + .03), trim, trim); this.strip(m, O(d - .12, H + .03), O(d - .12, H + h), wall, wall, MAT.STONE); this.strip(m, O(d - .12, H + h), O(d - .02, H + h), trim, trim); const I = O(d - .02, H), J = O(d - .02, H + h); this.strip(m, { pts: J.pts, segs: J.segs }, { pts: I.pts, segs: I.segs }, trim, trim); this.merlons(m, c, l, d - .07, H + h, trim); };
    const local = (y, f, a = 0) => { const X = V.rot(o.ax, up, a); m.push(V.mul(up, r + H + y), X, up, V.cross(X, up)); f(); m.pop(); }, flag = (y, s = 1) => this.extra(c, { type: 'flag', p: V.mul(up, r + H + y), up, f: V.rot(o.ax, up, q * 9), s, col: roof });
    const free = A.free.map((v, k) => v ? k : -1).filter(k => k >= 0);
    if (type === 'turm') {
      const f = this.freeRun(c, l), tall = f >= 3; ring(.13); this.note(tall ? 'bergfried' : 'wehrturm', c);
      local(0, () => { m.lathe([[.54, -.01], [.54, .34 + tall * .2]], 16, wall, MAT.STONE); const y = .34 + tall * .2; m.lathe([[.54, y - .04], [.68, y], [.68, y + .05]], 16, trim); m.lathe(tall ? [[.72, y + .03], [.5, y + .4], [.26, y + 1.05], [.1, y + 1.6], [0, y + 1.95]] : [[.7, y + .03], [.5, y + .3], [.24, y + .72], [0, y + 1.12]], 16, roof, MAT.ROOF); if (tall) m.push([0, y + 1.4, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.165, .025, C.gold, MAT.METAL, 12, 5).pop(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; m.push([Math.cos(a) * .535, y - .2, Math.sin(a) * .535], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)]); m.tag = 30 + i * 50; m.plate(archShape(.11, .17, -.06), -.02, .012, C.warm, MAT.WINDOW); m.tag = 128; m.pop(); } }); flag(tall ? 2.42 : 1.4, .85);
      if (tall && free.length) for (const k of free.filter((_, i) => i % 3 === (q * 3 | 0))) this.turret(m, c, l, A, k, wall, trim, roof, -.35); return;
    }
    if (type === 'palas') { // steiles Dach mit Gold und Giebeln
      this.note('palas', c); this.eaves(m, c, l, roof); const hr = royal ? 1.55 : 1.05; this.roofSurface(m, c, l, hr, t => .25 * Math.sin(t * Math.PI / 2) + .75 * t ** 1.25, roof, .07, INSET - .1, () => false);
      local(hr + .05, () => { m.lathe([[.09, -.08], [.12, 0], [.05, .06], [.02, .3], [0, .34]], 8, C.gold, MAT.METAL); }); if (royal) { flag(hr + .3, .9); this.note('koenig', c); }
      for (let k = 0; k < o.n; k++) if (!A.pres[k]) this.dormer(m, c, l, k, hr, t => .25 * Math.sin(t * Math.PI / 2) + .75 * t ** 1.25, col, trim);
    } else {
      this.note('zinnen', c); ring(.12);
      local(.01, () => {
        if (q < .3) { m.lathe([[.2, 0], [.09, .08], [.07, .3], [.17, .4], [.13, .38]], 9, C.dark, MAT.METAL); m.ball([0, .42, 0], .1, hex('#ffae5c'), MAT.LAMP, { sy: 1.3, seg: 8, rings: 5 }); }
        else if (q < .5) { m.box([0, .12, 0], [.2, .1, .5], C.plank); for (const x of [-.13, .13]) for (const z of [-.15, .15]) { m.push([x, .1, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]).lathe([[0, -.02], [.1, -.02], [.1, .02], [0, .02]], 10, C.bark).pop(); } m.rod([0, .15, -.1], [0, .55, .3], .02, .02, C.bark); m.ball([0, .56, .31], .07, C.gold, MAT.METAL); }
        else if (q < .66) { for (const [x, z] of [[0, 0], [.2, .05], [.09, .18]]) { m.push([x, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[.08, 0], [.1, .1], [.08, .2], [.07, .19], [0, .19]], 11, C.plank).lathe([[.091, .045], [.095, .055], [.098, .07]], 11, C.dark, MAT.METAL).lathe([[.098, .13], [.095, .145], [.091, .155]], 11, C.dark, MAT.METAL).pop(); } }
      }, q * 20); if (q > .66 || !this.p.cells[c].nb.some(n => this.get(n, l))) flag(0, 1);
    }
    if (this.castle[c] > 1) for (const k of free) if (this.rnd(c, k, 83) < (royal ? .85 : .55)) { this.turret(m, c, l, A, k, wall, trim, roof, this.rnd(c, k, 84) * .3 - (type === 'zinnen' ? .1 : 0)); this.note('ecktuermchen', c); }
    if (this.dragon === c && l === this.topOf(c) && type === 'zinnen') { this.extra(c, { type: 'dragon', p: V.mul(up, r + H + .02), up, f: V.rot(o.ax, up, q * 6), s: 1.15, col: roof }); this.note('drache', c); }
  },
  /** Steinbrücke zwischen zwei Burgtürmen */
  stoneBridge(m, c, l, k) {
    this.note('wehrgang', c); const o = this.p.cells[c], r = this.p.levelR(l), e = q => V.mul(V.norm(V.add(o.corners[q], o.corners[(q + 1) % 6])), r); let A = e(k), B = e(k + 3); const Z = V.norm(V.sub(B, A)), Y = o.dir, X = V.cross(Y, Z), len = V.dist(A, B) + INSET * 2 + .06, col = this.pal(o.nb[k], l), wall = this.stoneOf(col), trim = V.lerp(wall, [1, 1, 1], .5);
    m.push(V.mul(V.lerp(A, B, .5), 1), X, Y, V.cross(X, Y)); const n = 10, ar = i => { const x = -len / 2 + len * i / n; return [x, .02 - .36 * Math.abs(x / (len / 2)) ** 2.6]; };
    for (let i = 0; i < n; i++) { const a = ar(i), b = ar(i + 1); for (const s of [-1, 1]) m.quad([s * .28, a[1], a[0]], [s * .28, b[1], b[0]], [s * .28, .16, b[0]], [s * .28, .16, a[0]], [s, 0, 0], wall, MAT.STONE); m.quad([-.28, a[1], a[0]], [.28, a[1], a[0]], [.28, b[1], b[0]], [-.28, b[1], b[0]], [0, -1, 0], tone(wall, .7)); }
    m.box([0, .16, 0], [.6, .05, len], trim, 0, .01); for (const s of [-1, 1]) { m.box([s * .27, .22, 0], [.06, .1, len], wall, 0, .01); for (let i = 0; i < 6; i++) m.box([s * .27, .31, -len / 2 + len * (i + .5) / 6], [.07, .1, len / 6 * .55], trim, 0, .01); } m.pop();
  },
  burghof(m, c) { this.note('burghof', c); },

  /* ================= Mühle ================= */
  muehle(m, g, c, l) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, r = levelR(l), H = SM.H, b = this.base(c), col = this.pal(c, l), A = this.outline(c, l, INSET, r), lone = !A.pres.some(Boolean), slim = lone ? .075 : 0, I = y => INSET + Math.min(.3, slim * (l - b + y)), O = (dd, y) => this.outline(c, l, I(y / H) + dd, r + y);
    const wall = col.wall, trim = V.lerp(wall, [1, .98, .94], .62), above = this.get(c, l + 1), below = l === b || this.get(c, l - 1), q0 = this.rnd(c, l, 33), mat = l === b ? MAT.STONE : MAT.PLANK, w = l === b ? hex('#d8cdc6') : wall, open = l === b ? this.openings(c) : [];
    if (l === b) this.strip(m, O(-.08, -.45), O(0, .16), tone(w, .7), tone(w, .8), mat, open);
    this.strip(m, O(0, l === b ? .16 : 0), O(0, H - .06), w, w, mat, open); this.strip(m, O(0, H - .06), O(-.05, H - .04), trim, trim); this.strip(m, O(-.05, H - .04), O(-.05, H), trim, trim); this.strip(m, O(-.05, H), O(.05, H), trim, trim); this.fan(m, O(-.05, H), V.mul(up, r + H), up, above ? trim : tone(col.roof, .8));
    if (!below) { this.fan(m, O(0, 0), V.mul(up, r), V.mul(up, -1), tone(w, .7)); this.underside(m, c, l, col); }
    const doors = l === b ? this.doors(c) : [], wet = l === b ? o.nb.map((q, k) => cells[q].pond && !A.pres[k] ? k : -1).filter(k => k >= 0) : [], wheelAt = wet.find(k => !doors.includes(k) && !open.includes(k)) ?? -1;
    for (let k = 0; k < o.n; k++) {
      if (A.pres[k]) { if (open.includes(k)) this.tunnel(m, c, k, trim, null); continue; } const F = this.wall(c, l, k, I(.4)), q = this.rnd(c, k, l + 7);
      m.push(F.o, F.X, F.Y, F.Z); if (open.includes(k)) { this.archWall(m, F, w, trim, mat); m.pop(); this.tunnel(m, c, k, trim, F); continue; }
      if (!this.blocked(c, k, l)) { if (doors.includes(k)) { this.door(m, col, trim, q); this.tuerzeug(m, c, F, col, trim, q < .7 ? 8 : this.tint[c]); } else if (k !== wheelAt && q < .5) this.window(m, col, trim, .5, q, l); else if (k !== wheelAt && q < .65) this.ivy(m, q * 30, .7); }
      m.pop(); if (k === wheelAt) { this.note('wassermuehle', c); this.spinner(c, { type: 'wheel', p: V.mad(V.mad(F.o, F.Y, .3), F.Z, .2), f: F.Z, up: F.Y, v: 1.1, s: 1, col: col.roof }); m.push(F.o, F.X, F.Y, F.Z).rod([0, .3, -.02], [0, .3, .34], .035, .035, C.bark).pop(); }
    }
    if (above) return; const type = this.roofType(c, l), face = this.sailEdge(c, l), F = this.wall(c, l, face, I(1)), high = l - b >= 3 || (o.alt >= 2 && l > b);
    if (type === 'hip') { this.eaves(m, c, l, col.roof); this.roofSurface(m, c, l, .78, t => .3 * Math.sin(t * Math.PI / 2) + .7 * t, col.roof, .07, INSET - .1, q => this.millRoof(q, l)); this.note('saegewerk', c);
      if (o.nb.some(q => q < c && this.millRoof(q, l))) { if (q0 < .5) this.addPuff(c, V.mul(up, r + H + .9)); return; }
      const e = V.tangent(F.Z, up); m.push(V.mul(up, r + H + .5), V.cross(up, e), up, e); // angebaut trägt sie einen Mühlenturm auf dem Dach
      m.lathe([[.5, -.35], [.44, .2], [.38, .62], [.46, .64], [.46, .7]], 12, [w, w, trim, trim], MAT.PLANK); m.lathe([[.5, .68], [.44, .86], [.26, 1.06], [0, 1.14]], 14, col.roof, MAT.ROOF); m.rod([0, .84, .2], [0, .84, .62], .045, .04, C.dark); m.ball([0, 1.17, 0], .05, C.gold, MAT.METAL); m.push([0, .1, .4], [1, 0, 0], [0, 1, 0], [0, 0, 1]); this.window(m, col, trim, .1, q0, l); m.pop(); m.pop();
      this.spinner(c, { type: 'sails', p: V.mad(V.mul(up, r + H + 1.34), e, .64), f: e, up, v: .75, s: .74, col: V.lerp(col.wall, [1, 1, 1], .5) }); return;
    }
    const out = V.tangent(F.Z, up), X = V.cross(up, out); m.push(V.mul(up, r + H), X, up, out);
    if (high) { // Windrad
      this.note('windrad', c); m.lathe([[.5, -.01], [.44, .1], [.12, .2], [.09, .9], [.07, 1.5]], 14, C.cream); m.rod([0, 1.5, -.22], [0, 1.5, .26], .11, .09, C.cream, 0, 12); m.ball([0, 1.5, .27], .1, col.roof, 0, { seg: 10, rings: 6 }); m.ball([0, 1.64, -.1], .03, C.red, MAT.BLINK, { seg: 6, rings: 4 }); m.pop(); this.spinner(c, { type: 'rotor', p: V.mad(V.mul(up, r + H + 1.5), out, .33), f: out, up, v: 1.5, s: 1.05, col: C.white }); return;
    }
    const s = l === b ? .95 : .82; m.lathe([[.86 * s, -.02], [.9 * s, .05], [.8 * s, .28], [.56 * s, .52], [.24 * s, .66], [0, .7]], 16, col.roof, MAT.ROOF); m.box([0, .3, .5 * s], [.26, .24, .42], C.bark); m.rod([0, .3, .5], [0, .3, .88 * s + .08], .05, .045, C.dark); m.lathe([[.06, .66], [.03, .74], [0, .9]], 6, C.gold, MAT.METAL); m.pop();
    this.note('windmuehle', c); this.spinner(c, { type: 'sails', p: V.mad(V.mul(up, r + H + .3), out, .88 * s + .06), f: out, up, v: .75, s: l === b ? .82 : 1.12, col: V.lerp(col.wall, [1, 1, 1], .5) });
  },
  millRoof(q, l) { return this.kindAt(q, l) === MUEHLE && this.roofType(q, l) === 'hip'; },
  /** Flügel zeigen dorthin, wo am meisten Platz ist */
  sailEdge(c, l) { const o = this.p.cells[c]; let best = 0, bs = -9; o.nb.forEach((q, k) => { let s = this.rnd(c, k, 90) - this.p.cells[q].alt; for (let j = 0; j < this.L; j++) if (this.get(q, j)) s -= j >= l - 1 ? 3 : 1; if (this.p.cells[q].pond) s += .4; if (this.way(q)) s += .5; if (s > bs) { bs = s; best = k; } }); return best; },

  /** Fußboden offener Häuser: wölbt sich der Mondboden höher, hebt er sich mit */
  boden(c, y) { const P = this.p, r = P.levelR(this.base(c)); if (P.cells[c].pond) return y; let h = y; for (let i = 0; i < 13; i++) h = Math.max(h, P.R + P.height(P.dirAt(c, i, i ? i % 2 ? .3 : .55 : 0), c) - r + .02); return Math.min(h, y + .1); },
  /* ================= Markt ================= */
  markt(m, g, c, l) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, r = levelR(l), H = SM.H, b = this.base(c), col = this.pal(c, l), d = INSET, O = (i, y) => this.outline(c, l, i, r + y), A = O(d, 0), above = this.get(c, l + 1), top = !above, wall = col.wall, trim = V.lerp(wall, [1, .98, .94], .62), roof = col.roof, below = l === b || this.get(c, l - 1), lone = !A.pres.some(Boolean), q = this.rnd(c, l, 35);
    const local = (y, f, a = 0) => { const X = V.rot(o.ax, up, a); m.push(V.mul(up, r + y), X, up, V.cross(X, up)); f(); m.pop(); };
    const fb = l === b ? this.boden(c, .07) : .07; if (l === b) { this.strip(m, O(d - .1, -.45), O(d - .1, fb), tone(C.stone, .7), C.stone); this.fan(m, O(d - .1, fb), V.mul(up, r + fb), up, C.stone, MAT.PAVE); if (o.pond) this.note('schwimmmarkt', c); }
    if (l === b && top) { // offener Stand oder Halle
      const T = O(d + .03, H - .14), B = O(d + .03, .05); for (const s of B.segs) if (s.edge >= 0) { if (s.ex || !A.pres[(s.edge + o.n - 1) % o.n]) m.rod(B.pts[s.a], T.pts[s.a], .035, .03, C.bark, 0, 8); if (s.ex) m.rod(B.pts[s.b], T.pts[s.b], .035, .03, C.bark, 0, 8); }
      const goods = [[C.red, C.gold], [C.green, C.red], [hex('#f59a4c'), C.gold], [C.pink, hex('#b79bf0')], [C.cyan, C.blue]][Math.floor(q * 5)], crate = (x, z, a, cc) => { m.push([x, 0, z], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]); m.box([0, .15, 0], [.3, .16, .22], C.plank); m.box([0, .235, 0], [.25, .02, .17], C.soil); for (let i = 0; i < 6; i++) m.ball([-.08 + (i % 3) * .08, .26, -.04 + (i / 3 | 0) * .08], .042, cc, 0, { seg: 9, rings: 5 }); m.pop(); };
      local(fb - .07, () => { crate(-.25, .22, .4, goods[0]); crate(.27, .12, -.5, goods[1]); crate(0, -.32, 2.8, goods[(q * 9 | 0) % 2]); m.box([0, .28, 0], [.24, .44, .24], C.bark); m.box([0, .52, 0], [.34, .05, .34], C.plank); if (q < .5) m.ball([0, .62, 0], .1, hex('#f59a4c'), 0, { sy: .8, seg: 9 }); else { m.rod([0, .54, 0], [0, .66, 0], .05, .06, C.cream, 0, 8); m.ball([0, .7, 0], .07, C.pink, 0, { seg: 11, rings: 7 }); } m.ball([0, .8, 0], .055, C.warm, MAT.LAMP, { seg: 8, rings: 5 }); }, q * 9);
      if (lone) { this.note('stand', c); local(H - .14, () => { tent(m, .92, .0, .62, roof, C.cream, 14); m.ball([0, .64, 0], .045, C.gold, MAT.METAL); }); }
      else { this.note('halle', c); this.strip(m, O(d + .06, H - .2), O(d - .08, H - .12), trim, trim); this.eaves(m, c, l, roof); this.roofSurface(m, c, l, .7, t => Math.min(1, t * 1.45) * .62 + .38 * smooth(.62, .75, t), roof, .07, INSET - .1, n => this.kindAt(n, l) === MARKT && this.top(n, l), C.cream); this.fan(m, O(d - .08, H - .1), V.mul(up, r + H - .1), V.mul(up, -1), tone(C.bark, .8)); }
      return;
    }
    const arc = l === b; if (!below) { this.fan(m, O(d, 0), V.mul(up, r), V.mul(up, -1), tone(wall, .7)); this.underside(m, c, l, col); }
    this.strip(m, O(d, arc ? .05 : 0), O(d, H - .1), wall, wall, arc ? 0 : MAT.BRICK, arc ? [0, 1, 2, 3, 4, 5] : null); this.strip(m, O(d, H - .1), O(d - .06, H - .07), trim, trim); this.strip(m, O(d - .06, H - .07), O(d - .06, H), trim, trim); if (above) this.strip(m, O(d - .06, H), O(d + .02, H), trim, trim); this.fan(m, O(d - .06, H), V.mul(up, r + H), up, above ? trim : tone(roof, .8));
    if (arc) { this.fan(m, O(d, H - .11), V.mul(up, r + H - .11), V.mul(up, -1), tone(trim, .7)); local(0, () => { m.lathe([[.2, .05], [.14, .14], [.12, .7], [.24, .89]], 10, trim); m.ball([0, .5, .17], .05, C.warm, MAT.LAMP); }); }
    for (let k = 0; k < o.n; k++) {
      if (A.pres[k]) continue; const F = this.wall(c, l, k), qk = this.rnd(c, k, l + 5); m.push(F.o, F.X, F.Y, F.Z);
      if (arc) { const S = archShape(.6, .8, .0); this.bogenwand(m, F, S, H - .1, wall, 0); for (let i = 1; i < S.length; i++) { const a = S[i], e = S[(i + 1) % S.length]; m.quad([...a, 0], [...e, 0], [...e, -.12], [...a, -.12], V.norm([-a[0] - e[0], .6 - a[1] - e[1], 0]), tone(trim, .8)); } m.frame(archShape(.68, .84, .0), S, 0, .04, trim); }
      else if (!this.blocked(c, k, l)) { if (top && lone) this.clock(m, trim, roof, qk); else for (const x of [-.14, .14]) { m.push([x, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.frame(archShape(.24, .62, .16), archShape(.16, .55, .2), 0, .04, trim); this.pane(m, archShape(.17, .56, .195), (qk + x + 1) % 1); m.pop(); } }
      m.pop();
    }
    if (!top) return; if (!lone) { this.eaves(m, c, l, roof); this.roofSurface(m, c, l, .8, t => t ** .9, roof, .07, INSET - .1, n => this.kindAt(n, l) === MARKT && this.top(n, l)); this.note('rathaus', c); return; }
    this.note('uhrturm', c); local(H, () => { m.lathe([[.7, 0], [.72, .06], [.6, .08]], 6, trim); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5; m.rod([Math.cos(a) * .48, .05, Math.sin(a) * .48], [Math.cos(a) * .48, .52, Math.sin(a) * .48], .035, .035, trim, 0, 7); } m.lathe([[.03, .5], [.07, .44], [.11, .3], [.17, .22], [.0, .24]], 12, C.gold, MAT.METAL); m.lathe([[.62, .5], [.64, .56], [.42, .8], [.2, 1.2], [.07, 1.5], [0, 1.75]], 12, roof, MAT.ROOF); m.ball([0, 1.77, 0], .045, C.gold, MAT.METAL); });
  },
  clock(m, trim, roof, q) { m.frame(circ(.27, 24, 0, .5), circ(.21, 24, 0, .5), 0, .05, C.gold, MAT.METAL); m.plate(circ(.215, 24, 0, .5), 0, .015, C.cream, MAT.GLOW); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; m.box([Math.cos(a) * .175, .5 + Math.sin(a) * .175, .02], [.018, .018, .012], C.dark, 0, .002); } for (const [a, h] of [[1.1, .15], [2.35, .1]]) m.push([0, .5, .028], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]).box([h / 2, 0, 0], [h, .02, .01], C.dark, 0, .003).pop(); m.ball([0, .5, .03], .02, roof, 0, { seg: 6, rings: 4 }); },

  /* ================= Gewächshaus ================= */
  glas(m, g, c, l) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, r = levelR(l), H = SM.H, b = this.base(c), col = this.pal(c, l), d = INSET, O = (i, y) => this.outline(c, l, i, r + y), A = O(d, 0), above = this.get(c, l + 1), below = l === b || this.get(c, l - 1), fr = V.lerp(col.roof, [1, 1, 1], .25), q = this.rnd(c, l, 37), sea = l === b && o.pond, frame = [V.mul(up, r), V.rot(o.ax, up, q * TAU)];
    const local = (y, f) => { m.push(V.mul(up, r + y), frame[1], up, V.cross(frame[1], up)); f(); m.pop(); };
    this.strip(m, O(d - .04, l === b ? -.45 : -.02), O(d - .04, .16), tone(fr, .75), fr); this.strip(m, O(d - .04, .16), O(d + .04, .16), fr, fr); const fb = l === b ? this.boden(c, .1) : .1; this.fan(m, O(d, fb), V.mul(up, r + fb), up, sea ? hex('#e9d8a8') : l === b ? C.soil : C.plank);
    if (!below) { this.fan(m, O(d - .04, -.02), V.mul(up, r - .02), V.mul(up, -1), tone(fr, .7)); this.underside(m, c, l, col); }
    this.strip(g, O(d, .16), O(d, H), sea ? hex('#5fb2f0') : C.cyan, sea ? hex('#5fb2f0') : C.cyan, MAT.GLASS);
    const lo = O(d, .15), hi = O(d, H); for (const s of lo.segs) { if (!s.ex) continue; m.rod(lo.pts[s.a], hi.pts[s.a], .018, .018, fr, 0, 5, false); m.rod(lo.pts[s.b], hi.pts[s.b], .018, .018, fr, 0, 5, false); m.rod(hi.pts[s.a], hi.pts[s.b], .024, .024, fr, 0, 5, false); if (s.edge >= 0) { const M = V.lerp(lo.pts[s.a], lo.pts[s.b], .5), N = V.lerp(hi.pts[s.a], hi.pts[s.b], .5); m.rod(M, N, .014, .014, fr, 0, 5, false); m.rod(V.lerp(lo.pts[s.a], hi.pts[s.a], .55), V.lerp(lo.pts[s.b], hi.pts[s.b], .55), .012, .012, fr, 0, 5, false); } }
    if (l === b) for (const k of this.doors(c)) if (!A.pres[k]) { const F = this.wall(c, l, k); m.push(F.o, F.X, F.Y, F.Z); this.door(m, col, fr, .8); m.pop(); }
    local(fb, () => {
      const leaf = (x, y, z, s, cc) => m.krone([[x, y, z, s]], cc, { seg: s > .06 ? 11 : 8, rings: s > .06 ? 7 : 5, sy: .95 });
      if (sea) { this.note('aquarium', c); for (let i = 0; i < 7; i++) { const a = i * 2.4, R = .2 + (i % 3) * .16, x = Math.cos(a) * R, z = Math.sin(a) * R; const kc = [C.pink, C.red, hex('#c79bf0')][i % 3], h = .22 + (i % 3) * .1; m.schlauch([[x, -.01, z], [x + .012, h * .4, z], [x + .034, h * .8, z], [x + .03, h, z], [x + .028, h + .014, z]], [.038, .028, .022, .017, 0], kc, 0, 8); m.schlauch([[x, .08, z], [x - .05, .13, z + .015], [x - .08, .22, z + .03], [x - .082, .24, z + .03]], [.02, .017, .014, 0], kc, 0, 7); } for (let i = 0; i < 6; i++) { const a = i * 1.7, R = .25 + (i % 2) * .17, y = .3 + (i % 4) * .13; m.push([Math.cos(a) * R, y, Math.sin(a) * R], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [-Math.cos(a), 0, -Math.sin(a)]); const fc = [C.gold, C.red, C.cyan][i % 3]; m.ball([0, 0, 0], .06, fc, MAT.GLOW, { sy: .7, sz: .5, seg: 12, rings: 7 }); for (const s of [-1, 1]) m.ball([.032, .012, s * .024], .009, C.dark, MAT.METAL, { seg: 7, rings: 4 }); m.scheibe([[-.045, -.008], [-.045, .008], [-.085, .043], [-.112, .046], [-.114, .026], [-.098, 0], [-.114, -.026], [-.112, -.046], [-.085, -.043]].reverse(), .005, fc, MAT.GLOW); m.pop(); } return; }
      const near = o.nb.some(n => this.feat[n] === 4), k = near ? 1 : q;
      if (k < .36) { m.rod([0, 0, 0], [.06, above ? .5 : .85, .02], .05, .032, C.bark, 0, 7); const y = above ? .5 : .85; for (let i = 0; i < 7; i++) { const a = i * TAU / 7; m.push([.06, y, .02], [Math.cos(a), -.25, Math.sin(a)].map(v => v), [.25 * Math.cos(a), .97, .25 * Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]).ball([.2, -.02, 0], .2, i % 2 ? C.green : C.green2, 0, { sy: .16, sz: .34, seg: 8, rings: 4 }).pop(); } for (let i = 0; i < 5; i++) leaf(Math.cos(i * 1.3) * .42, .08, Math.sin(i * 1.3) * .42, .1, i % 2 ? C.green : C.pink); }
      else if (k < .7) for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) { const x = -.3 + i * .3, z = j * .28; m.box([x, .04, z], [.2, .08, .2], C.plank); m.rod([x, .06, z], [x, .44, z], .008, .008, C.green2, 0, 4); leaf(x, .22, z, .08, C.green); leaf(x + .02, .38, z, .07, C.green2); for (const e of [-1, 1]) leaf(x + e * .06, .27 + e * .05, z + .05, .032, [C.red, C.gold, C.pink][(i + j + 4) % 3]); }
      else if (!near) for (let i = 0; i < 11; i++) { const a = i * 2.4, R = .08 + i * .038; leaf(Math.cos(a) * R, .08 + (i % 3) * .05, Math.sin(a) * R, .11, i % 2 ? C.green : C.green2); m.ball([Math.cos(a) * R, .24 + (i % 3) * .06, Math.sin(a) * R], .05, [C.pink, C.gold, hex('#c79bf0'), C.white][i % 4], 0, { seg: 6, rings: 4 }); }
      else { this.note('kristallgarten', c); for (let i = 0; i < 8; i++) { const a = i * 2.4, R = i * .055, h = .22 + (i % 3) * .13; m.push([Math.cos(a) * R, 0, Math.sin(a) * R], [.98, .15 * Math.cos(a), 0], [-.15 * Math.cos(a), .98, 0], [0, 0, 1]).lathe([[.05, 0], [.06, h * .7], [0, h]], 6, i % 2 ? hex(this.p.theme.crystal) : C.pink, MAT.GLOW, { flat: true }).pop(); } }
      m.rod([.3, .1, -.3], [.3, above ? .8 : .6, -.3], .008, .006, C.bark, 0, 5, false); m.ball([.3, above ? .8 : .6, -.3], .04, C.warm, MAT.LAMP, { seg: 12, rings: 7 });
    });
    if (above) { this.note('palmenhaus', c); return; }
    const join = n => this.kindAt(n, l) === GLAS && this.top(n, l), lone = !A.pres.some(Boolean), hr = lone ? .8 : .58, prof = lone ? t => Math.sqrt(1 - (1 - t) ** 2) : t => Math.sin(t * Math.PI / 2) ** .8;
    this.roofSurface(g, c, l, hr, prof, sea ? hex('#5fb2f0') : C.cyan, 0, d, join, null, MAT.GLASS, m, fr); if (!sea) this.note(lone ? 'glaskuppel' : 'orangerie', c); if (lone) { m.push(V.mul(up, r + H + hr), o.ax, up, V.cross(o.ax, up)).lathe([[.1, -.03], [.11, .03], [.03, .07], [0, .2]], 10, fr).pop(); }
  },

  /* ================= Rummel ================= */
  rummel(m, g, c, l) {
    const { cells, levelR } = this.p, o = cells[c], up = o.dir, r = levelR(l), H = SM.H, b = this.base(c), col = this.pal(c, l), d = INSET, O = (i, y) => this.outline(c, l, i, r + y), A = O(d, 0), lone = !A.pres.some(Boolean), above = this.get(c, l + 1), roof = col.roof, wall = col.wall, q = this.rnd(c, l, 39), below = l === b || this.get(c, l - 1), cr = C.cream;
    const local = (y, f, a = 0) => { const X = V.rot(o.ax, up, a); m.push(V.mul(up, r + y), X, up, V.cross(X, up)); f(); m.pop(); }, bulbs = (R, y, n) => { for (let i = 0; i < n; i++) { const a = TAU * i / n; m.tag = i * 41 % 250; m.ball([Math.cos(a) * R, y, Math.sin(a) * R], .028, [C.warm, C.pink, C.cyan][i % 3], MAT.LAMP, { seg: 6, rings: 4 }); } m.tag = 128; };
    if (!below) { this.fan(m, O(d, 0), V.mul(up, r), V.mul(up, -1), tone(wall, .7)); this.underside(m, c, l, col); }
    const fb = l === b ? this.boden(c, .1) : .1; if (l === b) { this.strip(m, O(d - .06, -.45), O(d - .06, fb), tone(roof, .6), roof); this.fan(m, O(d - .06, fb), V.mul(up, r + fb), up, C.plank, MAT.PLANK); }
    let col0 = this.freeRun(c, this.topOf(c)); const tall = lone && !below ? 0 : col0;
    if (lone && l === b && !above) { // Karussell
      this.note('karussell', c); local(fb, () => { m.lathe([[.8, 0], [.805, .03], [.79, .05], [0, .05]], 40, cr); m.push([0, .028, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.806, .012, C.gold, 0, 40, 6).pop(); m.lathe([[.18, .05], [.15, .08], [.13, .14], [.13, .86]], 20, wall); for (const y of [.16, .5, .8]) m.lathe([[.13, y - .014], [.142, y], [.13, y + .014]], 20, C.gold); tent(m, .84, .9, 1.42, roof, cr, 16); bulbs(.85, .83, 16); m.ball([0, 1.46, 0], .06, C.gold, MAT.METAL); }); this.spinner(c, { type: 'carousel', p: V.mul(up, r + fb + .05), up, f: o.ax, v: .8, s: 1, col: roof, flat: true }); return;
    }
    if (lone && tall === 2 && below) { // Riesenrad über zwei Etagen
      if (l === b) { this.note('riesenrad', c); const k = this.sailEdge(c, l), F = this.wall(c, l, k), out = V.tangent(F.Z, up), X = V.cross(up, out), ctr = V.mul(up, r + 1.22); m.push(V.mul(up, r + .1), X, up, out); for (const s of [-1, 1]) { for (const x of [-1, 1]) m.rod([x * .55, 0, s * .36], [0, 1.12, s * .24], .035, .025, roof, 0, 7); m.rod([0, 1.12, s * .24], [0, 1.12, 0], .05, .05, C.gold, MAT.METAL, 8); } m.box([.5, .2, -.5], [.24, .3, .2], wall); m.box([.5, .38, -.5], [.3, .05, .26], roof); m.pop(); this.spinner(c, { type: 'ferris', p: ctr, f: out, up, v: .28, s: 1, col: roof }); } return;
    }
    if (lone && tall >= 3) { // Kettenkarussell auf dem Turm
      this.strip(m, O(d + .2, l === b ? .1 : 0), O(d + .2, H - .08), l % 2 ? wall : cr, l % 2 ? wall : cr); this.strip(m, O(d + .2, H - .08), O(d + .12, H - .05), roof, roof); this.strip(m, O(d + .12, H - .05), O(d + .12, H), roof, roof); this.strip(m, O(d + .12, H), O(d + .2, H), roof, roof); if (!above) this.fan(m, O(d + .12, H), V.mul(up, r + H), up, roof); local(0, () => bulbs(.7, H - .02, 12));
      for (let k = 0; k < o.n; k++) { const F = this.wall(c, l, k, d + .2); m.push(F.o, F.X, F.Y, F.Z); m.push([0, .48, 0], [Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1]).box([0, 0, 0], [.2, .2, .03], k % 2 ? C.gold : roof).pop(); m.pop(); }
      if (!above) { this.note('kettenkarussell', c); local(H, () => { m.lathe([[.3, 0], [.12, .1], [.1, .5]], 12, wall); tent(m, .7, .62, 1.1, roof, cr, 12); bulbs(.71, .55, 12); m.ball([0, 1.14, 0], .07, C.gold, MAT.METAL); }); this.spinner(c, { type: 'swing', p: V.mul(up, r + H + .6), up, f: o.ax, v: 1.3, s: 1, col: C.gold, flat: true }); } return;
    }
    // Zirkuszelt: Nachbarn werden zu einem großen Zelt
    this.note('zirkus', c); const B = O(d, l === b ? .1 : 0), T = O(d, H); // gestreifte Bahnen
    for (const s of B.segs) if (s.ex) { const n = s.edge < 0 ? 1 : 4; for (let i = 0; i < n; i++) { const a = this.along(B.pts[s.a], B.pts[s.b], i / n), e = this.along(B.pts[s.a], B.pts[s.b], (i + 1) / n), f = this.along(T.pts[s.a], T.pts[s.b], (i + 1) / n), h = this.along(T.pts[s.a], T.pts[s.b], i / n), nn = V.norm(V.cross(V.sub(e, a), V.sub(h, a))); m.quad(a, e, f, h, V.dot(nn, V.sub(a, V.mul(up, V.dot(a, up)))) < 0 ? V.mul(nn, -1) : nn, (i + s.b) % 2 ? wall : cr); } }
    this.fan(m, T, V.mul(up, r + H), up, tone(roof, .8));
    if (l === b) for (const k of this.doors(c)) if (!A.pres[k]) { const F = this.wall(c, l, k); m.push(F.o, F.X, F.Y, F.Z); m.frame(archShape(.56, .8, -.1), archShape(.42, .72, -.1), 0, .06, C.gold); m.plate(archShape(.43, .73, -.1), 0, .02, C.dark); for (let i = 0; i < 7; i++) { const a = Math.PI * i / 6; m.ball([Math.cos(a) * .25, .51 + Math.sin(a) * .25, .08], .026, C.warm, MAT.LAMP, { seg: 8, rings: 5 }); } m.pop(); }
    if (above) return; this.eaves(m, c, l, C.gold); this.roofSurface(m, c, l, lone ? 1.1 : 1.0, t => .3 * t + .7 * t ** 2.2, roof, .07, INSET - .1, n => this.kindAt(n, l) === RUMMEL && this.top(n, l), cr);
    this.extra(c, { type: 'flag', p: V.mul(up, r + H + (lone ? 1.1 : 1.0)), up, f: V.rot(o.ax, up, q * 9), s: .75, col: [C.gold, C.red, C.cyan][Math.floor(q * 3)] });
  },

  /* ================= Hausdetails ================= */
  ivy(m, seed, h = .75) { // Kletterpflanze: Ranken mit gefalteten Blättern
    const S = seed | 0, bunt = seed % 2 < 1 ? C.pink : C.white; for (let r = 0; r < 4; r++) {
      const x0 = (r - 1.5) * .13 + (hash(S, r, 1) - .5) * .06, H = h * (.55 + hash(S, r, 2) * .5), dx = (hash(S, r, 3) - .5) * .2; let p = [x0, -.12, .008]; for (let i = 1; i <= 4; i++) { const t = i / 4, q = [x0 + dx * t + Math.sin(t * 5 + r) * .03, -.12 + (H + .12) * t, .008]; m.rod(p, q, .007, .005, tone(C.bark, .9), 0, 3, false); p = q; }
      for (let i = 0; i < 9; i++) { const t = (i + .6) / 9, y = -.06 + (H + .08) * t, x = x0 + dx * t + Math.sin(t * 5 + r) * .03 + (i % 2 ? .045 : -.045) * (1.15 - t * .5), g = .042 * (1.25 - t * .45), a = (i % 2 ? -.7 : .7) + hash(S, i, r) * .5, X = [Math.cos(a), Math.sin(a), 0], Y = [-X[1], X[0], 0], cc = tone((i + r) % 3 ? C.green : C.green2, .86 + .2 * t), P = (u, v, z) => [x + (X[0] * u + Y[0] * v) * g, y + (X[1] * u + Y[1] * v) * g, z], O = P(0, -1, .014), U = P(0, 1.15, .02), L = P(-.95, .1, .012), R = P(.95, .1, .012), M = P(0, .05, .034), n = [0, .3, .95], nl = V.norm([-X[0] * .6, .3, .8]), nr = V.norm([X[0] * .6, .3, .8]); m.triC(O, L, M, n, nl, n, tone(cc, .8), cc, cc); m.triC(L, U, M, nl, n, n, cc, tone(cc, 1.1), cc); m.triC(O, R, M, n, nr, n, tone(cc, .8), cc, cc); m.triC(R, U, M, nr, n, n, cc, tone(cc, 1.1), cc); }
      if (r % 2 === 0) m.push([x0 + dx * .7 + .03, H * .66, .035], [1, 0, 0], [0, 0, 1], [0, -1, 0]).lathe([[.026, 0], [.012, .008], [0, .009]], 6, [bunt, C.gold]).pop();
    }
  },
  shutters(m, c) { for (const s of [-1, 1]) { m.box([s * .275, .52, .03], [.12, .42, .03], c, 0, .008); for (let i = 0; i < 4; i++) m.box([s * .275, .39 + i * .085, .047], [.085, .022, .01], tone(c, .82), 0, .002); } },
  oriel(m, col, trim, q) { // Erker
    const z = .19; m.box([0, .5, z / 2], [.5, .52, z], V.lerp(col.wall, C.white, .25)); m.box([0, .22, z / 2 + .01], [.56, .06, z + .05], trim); m.box([0, .77, z / 2 + .01], [.56, .05, z + .05], trim); m.push([0, .24, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[0, -.2], [.06, -.18], [.2, -.03]], 10, trim, 0, { a0: 0, a1: Math.PI }).pop();
    m.push([0, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); for (const x of [-.12, .12]) { m.push([x, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.frame(archShape(.2, .42, .29), archShape(.14, .37, .315), 0, .025, trim); this.pane(m, archShape(.145, .375, .31), (q * 3 + x + 1) % 1); m.pop(); } m.pop();
    const A = [-.29, .79, 0], B = [.29, .79, 0], D = [.29, .79, z + .05], E = [-.29, .79, z + .05], F = [-.17, .97, 0], G = [.17, .97, 0], n = V.norm([0, .8, .6]); m.quad(E, D, G, F, n, col.roof, MAT.ROOF); m.tri(A, E, F, ...Array(3).fill(V.norm([-.8, .5, 0])), col.roof, MAT.ROOF); m.tri(B, D, G, ...Array(3).fill(V.norm([.8, .5, 0])), col.roof, MAT.ROOF);
  },
  shop(m, col, trim, q) { // Schaufenster
    m.frame(pillShape(.66, .42, .36, 14), pillShape(.56, .32, .36, 14), 0, .05, col.roof); m.tag = 5; m.plate(pillShape(.57, .33, .36, 14), 0, .012, C.warm, MAT.WINDOW); m.tag = 128; const goods = [[C.pink, C.cream], [C.gold, C.plank], [C.red, C.green], [C.cyan, C.blue]][Math.floor(q * 4)]; for (let i = 0; i < 5; i++) m.ball([-.2 + i * .1, .25, .03], .034, goods[i % 2], 0, { seg: 9, rings: 6 });
    for (let i = 0; i < 7; i++) { const x = -.36 + i * .12, cc = i % 2 ? C.cream : col.roof; m.quad([x - .06, .74, .02], [x + .06, .74, .02], [x + .06, .6, .3], [x - .06, .6, .3], V.norm([0, .9, .45]), cc); m.quad([x - .06, .74, .02], [x + .06, .74, .02], [x + .06, .6, .3], [x - .06, .6, .3], V.norm([0, -.9, -.45]), tone(cc, .7)); m.quad([x - .06, .6, .3], [x + .06, .6, .3], [x + .06, .55, .305], [x - .06, .55, .305], [0, 0, 1], cc); }
    m.rod([.34, .84, .01], [.34, .84, .24], .01, .01, C.dark, 0, 5); m.push([.34, .73, .16], [0, 0, 1], [0, 1, 0], [-1, 0, 0]); m.plate(circ(.075, 14), -.012, .012, C.cream, 0, C.dark); m.push([0, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]).plate(circ(.075, 14), -.012, .012, C.cream, 0, C.dark).pop(); m.ball([0, 0, .012], .035, goods[0], 0, { seg: 7, rings: 4, sz: .5 }); m.ball([0, 0, -.012], .035, goods[0], 0, { seg: 7, rings: 4, sz: .5 }); m.pop();
  },
  timber(m, W, k, l) { // Fachwerkbalken
    const b = tone(C.bark, .78), w = W / 2, z = .012, th = .03, bar = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), X = [dx / L, dy / L, 0]; m.push([(x0 + x1) / 2, (y0 + y1) / 2, z], X, [-X[1], X[0], 0], [0, 0, 1]).box([0, 0, 0], [L, .055, th], b, 0, .006).pop(); };
    bar(-w, .05, w, .05); bar(-w, .86, w, .86); bar(-w + .03, .05, -w + .03, .86); bar(w - .03, .05, w - .03, .86); const f = Math.floor(k * 3); if (f === 0) { bar(-w + .05, .08, -.24, .46); bar(w - .05, .08, .24, .46); } else if (f === 1) { bar(-w + .04, .46, -.23, .46); bar(.23, .46, w - .04, .46); } else { bar(-w + .05, .83, -.24, .5); bar(w - .05, .83, .24, .5); }
  },
  /** kleine Gaube auf einer Dachseite */
  dormer(m, c, l, k, hr, prof, col, trim) {
    const o = this.p.cells[c], r = this.p.levelR(l + 1) + .07, F = this.wall(c, l, k, INSET - .1), s = .66, base = V.lerp(V.mul(o.dir, r), V.mad(F.o, F.Y, SM.H + .07), s), up = V.norm(base), Z = V.tangent(F.Z, up), X = V.cross(up, Z), y = hr * prof(1 - s);
    m.push(V.mad(base, up, y), X, up, Z); m.box([0, .1, .0], [.3, .34, .26], V.lerp(col.wall, C.white, .2)); m.push([0, .1, .13], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.frame(circ(.105, 14), circ(.07, 14), 0, .02, trim); this.pane(m, circ(.075, 14), hash(c, k, 9)); m.pop();
    for (const e of [-1, 1]) m.quad([e * .2, .22, .19], [0, .42, .19], [0, .42, -.34], [e * .2, .22, -.34], V.norm([e, 1, 0]), col.roof, MAT.ROOF); const n = [0, 0, 1]; m.tri([-.15, .26, .131], [.15, .26, .131], [0, .4, .131], n, n, n, V.lerp(col.wall, C.white, .2)); for (const e of [-1, 1]) { m.quad([e * .2, .22, .19], [0, .42, .19], [0, .385, .19], [e * .165, .22, .19], n, trim); m.quad([e * .2, .215, .19], [0, .41, .19], [0, .41, -.34], [e * .2, .215, -.34], V.norm([-e, -1, 0]), trim); } m.pop();
  },
  /** Dachformen für frei stehende Häuser */
  loneRoof(m, c, l, type, col, trim, local, q) {
    const o = this.p.cells[c], r = this.p.levelR(l + 1), roof = col.roof;
    if (type === 'pilz') { this.note('pilzhaus', c); const cap = this.rnd(c, l, 52) < .5 ? roof : C.red; local(0, () => { m.lathe(weich([[.62, -.02], [.98, .0], [1.04, .07], [1.0, .2], [.8, .47], [.46, .68], [0, .77]], 2), 32, cap); m.lathe([[.4, .015], [.98, -.002]].reverse(), 26, C.cream); for (let i = 0; i < 9; i++) { const a = i * 2.4, R = i ? .3 + (i % 4) * .17 : 0, y = R < .2 ? .75 : R < .4 ? .7 : R < .55 ? .63 : R < .7 ? .545 : .42; m.ball([Math.cos(a) * R, y, Math.sin(a) * R], .07 + (i % 3) * .03, C.cream, 0, { seg: 13, rings: 6, sy: .45 }); } }, q * TAU); }
    else if (type === 'jurte') { this.note('jurte', c); this.eaves(m, c, l, roof); local(.05, () => { tent(m, .9, .02, .6, roof, V.lerp(col.wall, C.white, .4), 16, .5); m.lathe(weich([[.16, .5], [.18, .6], [.1, .66], [0, .67]], 2), 18, C.gold); }); this.addPuff(c, V.mul(o.dir, r + .8)); }
    else if (type === 'almdach') { this.note('almhuette', c); this.eaves(m, c, l, roof); const pr = t => Math.min(1, t * 1.02); this.roofSurface(m, c, l, .95, pr, roof, .07, INSET - .16, () => false); local(.45, () => { m.box([.24, .2, .05], [.16, .5, .16], hex('#b9b0b8'), MAT.STONE); m.box([.24, .47, .05], [.21, .04, .21], C.stone); }, q * 9); this.addPuff(c, V.mul(o.dir, r + 1.15)); const k = Math.floor(q * o.n); this.dormer(m, c, l, k, .95, pr, col, trim); this.dormer(m, c, l, (k + 3) % o.n, .95, pr, col, trim); }
    else if (type === 'zwiebel') { this.note('zwiebel', c); this.eaves(m, c, l, roof); this.roofSurface(m, c, l, .12, t => Math.sin(t * Math.PI / 2), roof); local(.08, () => { m.lathe([[.5, 0], [.5, .16], [.56, .2]], 20, trim); m.lathe(weich([[.5, .18], [.66, .32], [.72, .5], [.66, .72], [.46, .95], [.22, 1.16], [.09, 1.4], [.04, 1.62], [0, 1.7]], 2), 28, roof, MAT.ROOF); m.push([0, 1.42, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.1, .025, C.gold, MAT.METAL, 14, 5).pop(); m.ball([0, 1.76, 0], .06, C.gold, MAT.METAL); }); }
    else if (type === 'pagode') { this.note('pagode', c); this.eaves(m, c, l, roof); this.roofSurface(m, c, l, .55, t => t ** 1.8, roof, .07, INSET - .2); local(.38, () => { let y = 0; for (const s of [.56, .4, .26]) { m.lathe([[s * .72, y - .1], [s * .72, y + .24]], 6, V.lerp(col.wall, C.white, .2)); for (let i = 0; i < 6; i++) { const a = (i + .5) * TAU / 6; m.push([Math.cos(a) * s * .63, y + .12, Math.sin(a) * s * .63], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)]); m.tag = i * 40; m.plate(circ(s * .13, 14), -.03, .012, C.warm, MAT.WINDOW); m.tag = 128; m.pop(); } schwung(m, s, y, roof); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.ball([Math.cos(a) * s * 1.34, y + .205 + s * .1, Math.sin(a) * s * 1.34], .03, C.warm, MAT.LAMP, { seg: 9, rings: 5 }); } y += .44; } m.lathe([[.1, y - .02], [.03, y + .1], [.05, y + .2], [.02, y + .3], [0, y + .5]], 8, C.gold, MAT.METAL); }); }
    else if (type === 'leucht') { this.note('leuchtturm', c); local(0, () => { m.lathe([[.76, -.02], [.84, .06], [.84, .1], [0, .1]], 28, trim); m.push([0, .32, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.78, .016, roof, 0, 24, 5).pop(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; m.rod([Math.cos(a) * .78, .1, Math.sin(a) * .78], [Math.cos(a) * .78, .32, Math.sin(a) * .78], .011, .011, roof, 0, 4, false); } m.lathe([[.42, .1], [.42, .22], [.38, .22]], 14, C.red); m.ball([0, .5, 0], .22, C.warm, MAT.LAMP, { seg: 14, rings: 8, sy: 1.15 }); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; m.rod([Math.cos(a) * .4, .2, Math.sin(a) * .4], [Math.cos(a) * .4, .82, Math.sin(a) * .4], .014, .014, C.dark, 0, 4, false); } m.lathe([[0, .8], [.5, .8]].reverse(), 24, tone(C.red, .7)); m.lathe(weich([[.5, .8], [.53, .85], [.36, 1.05], [.1, 1.19], [0, 1.22]], 3), 24, C.red); m.ball([0, 1.26, 0], .06, C.gold, MAT.METAL); }); g_beam(this, c, V.mul(o.dir, r + .5), o); }
    else if (type === 'uhr') { this.note('hausuhr', c); this.eaves(m, c, l, roof); this.roofSurface(m, c, l, 1.05, t => .12 + .88 * t ** 1.15, roof); local(1.08, () => { m.lathe([[.12, -.12], [.1, .1], [.16, .14], [0, .4]], 8, C.gold, MAT.METAL); }); for (let k = 0; k < o.n; k += 2) { const F = this.wall(c, l, k, INSET - .1); m.push(V.mad(V.mad(F.o, F.Y, SM.H + .02), F.Z, -.04), F.X, F.Y, F.Z); m.box([0, .22, -.12], [.56, .56, .3], V.lerp(col.wall, C.white, .3)); m.push([0, -.28, .03], [1, 0, 0], [0, 1, 0], [0, 0, 1]); this.clock(m, trim, roof, q); m.pop(); for (const e of [-1, 1]) m.quad([e * .36, .44, .08], [0, .74, .08], [0, .74, -.5], [e * .36, .44, -.5], V.norm([e, 1.2, 0]), roof, MAT.ROOF); const n = [0, 0, 1]; m.tri([-.3, .49, .031], [.3, .49, .031], [0, .73, .031], n, n, n, V.lerp(col.wall, C.white, .3)); m.pop(); } }
    else if (type === 'ringturm') { this.note('ringturm', c); this.roofSurface(m, c, l, 2.1, t => .7 * t ** 2.4 + .3 * Math.sin(t * Math.PI / 2), roof); this.eaves(m, c, l, roof); local(1.1, () => { m.push([0, .05, 0], [1, 0, 0], [0, .94, .34], [0, -.34, .94]).torus(.62, .045, C.gold, MAT.METAL, 28, 7).torus(.76, .022, C.cyan, MAT.LAMP, 28, 5).pop(); m.rod([0, .95, 0], [0, 1.35, 0], .02, .01, C.steel, MAT.METAL); m.ball([0, 1.38, 0], .06, C.cyan, MAT.LAMP); }); }
    else return false; return true;
  },
});
function g_beam(col, c, p, o) { col.spinner(c, { type: 'beam', p, up: o.dir, f: o.ax, v: .6, s: 1, col: C.warm, flat: true }); }
