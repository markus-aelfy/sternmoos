/* Sternmoos – Netz-Baukasten und alle kleinen Modelle (komplett prozedural) */
'use strict';

/* Materialnummern, siehe Shader in renderer.js */
const MAT = { MATTE: 0, WINDOW: 1, GLASS: 2, LAMP: 3, BLINK: 5, METAL: 6, ROOF: 7, PUFF: 8, GHOST: 9, GLOW: 10, BRICK: 11, PLANK: 12, STONE: 13, PAVE: 14 };

class Mesh {
  constructor() { this.v = []; this.level = 0; this.sway = 0; this.tag = 128; this.o = [0, 0, 0]; this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1]; this.s = 1; this.stack = []; }
  /** lokales Koordinatensystem setzen (Ursprung, Achsen, Maßstab) */
  push(o, X, Y, Z, s = 1) {
    this.stack.push([this.o, this.X, this.Y, this.Z, this.s]);
    const O = this.P(o), x = this.D(X), y = this.D(Y), z = this.D(Z);
    this.o = O; this.X = x; this.Y = y; this.Z = z; this.s *= s; return this;
  }
  pop() { [this.o, this.X, this.Y, this.Z, this.s] = this.stack.pop(); return this; }
  D(d) { const { X, Y, Z } = this; return [X[0] * d[0] + Y[0] * d[1] + Z[0] * d[2], X[1] * d[0] + Y[1] * d[1] + Z[1] * d[2], X[2] * d[0] + Y[2] * d[1] + Z[2] * d[2]]; }
  P(p) { return V.mad(this.o, this.D(p), this.s); }
  vert(p, n, c, m) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, this.level, this.sway, this.tag); }
  /** Dreieck in lokalen Koordinaten; die Wickelrichtung folgt den Normalen */
  tri(a, b, c, na, nb, nc, col, m = 0) { this.triC(a, b, c, na, nb, nc, col, col, col, m); }
  triC(a, b, c, na, nb, nc, ca, cb, cc, m = 0) {
    const f = V.cross(V.sub(b, a), V.sub(c, a));
    if (V.dot(f, f) < 1e-14) return;
    const flip = V.dot(f, na) + V.dot(f, nb) + V.dot(f, nc) < 0;
    this.vert(this.P(a), this.D(na), ca, m);
    if (flip) { this.vert(this.P(c), this.D(nc), cc, m); this.vert(this.P(b), this.D(nb), cb, m); }
    else { this.vert(this.P(b), this.D(nb), cb, m); this.vert(this.P(c), this.D(nc), cc, m); }
  }
  quad(a, b, c, d, n, col, m = 0) { this.tri(a, b, c, n, n, n, col, m); this.tri(a, c, d, n, n, n, col, m); }
  /** Rotationskörper um Y; prof = [[r,y],...] von unten nach oben */
  lathe(prof, seg, col, m = 0, o = {}) {
    const { sx = 1, sz = 1, flat = false, a0 = 0, a1 = TAU } = o, k = prof.length;
    const ns = prof.map((p, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(k - 1, i + 1)];
      const l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    for (let i = 0; i < k - 1; i++) {
      const fl = Math.hypot(prof[i + 1][1] - prof[i][1], prof[i + 1][0] - prof[i][0]) || 1;
      const fn = [(prof[i + 1][1] - prof[i][1]) / fl, -(prof[i + 1][0] - prof[i][0]) / fl];
      const n0 = flat ? fn : ns[i], n1 = flat ? fn : ns[i + 1];
      const C = Array.isArray(col[0]) ? col[i % col.length] : col;
      for (let j = 0; j < seg; j++) {
        const A = a0 + (a1 - a0) * j / seg, B = a0 + (a1 - a0) * (j + 1) / seg;
        const pt = (q, t) => [Math.cos(t) * q[0] * sx, q[1], Math.sin(t) * q[0] * sz];
        const nn = (q, t) => V.norm([Math.cos(t) * q[0] / sx, q[1], Math.sin(t) * q[0] / sz]);
        const a = pt(prof[i], A), b = pt(prof[i], B), c = pt(prof[i + 1], B), d = pt(prof[i + 1], A);
        this.tri(a, c, b, nn(n0, A), nn(n1, B), nn(n0, B), C, m); this.tri(a, d, c, nn(n0, A), nn(n1, A), nn(n1, B), C, m);
      }
    }
    return this;
  }
  ball(c, r, col, m = 0, o = {}) {
    const k = o.rings || 7, prof = [], sy = o.sy || 1, from = o.from ?? -1;
    for (let i = 0; i <= k; i++) { const t = mix(Math.asin(from), Math.PI / 2, i / k); prof.push([Math.max(0, Math.cos(t)) * r, Math.sin(t) * r * sy]); }
    this.push(c, [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe(prof, o.seg || 10, col, m, o); return this.pop();
  }
  /** Zylinder/Kegel zwischen zwei Punkten */
  rod(a, b, r0, r1, col, m = 0, seg = 7, caps = true) {
    const y = V.sub(b, a), l = V.len(y), Y = V.norm(y), X = V.tangent(Math.abs(Y[1]) < .9 ? [0, 1, 0] : [1, 0, 0], Y), Z = V.cross(X, Y);
    this.push(a, X, Y, Z);
    this.lathe([[r0, 0], [r1, l]], seg, col, m);
    if (caps) { this.lathe([[0, 0], [r0, 0]], seg, col, m); if (r1 > .001) this.lathe([[r1, l], [0, l]], seg, col, m); }
    return this.pop();
  }
  box(c, s, col, m = 0, bevel = .02) {
    const [x, y, z] = s.map(q => q / 2), b = Math.min(bevel, x, y, z);
    // drei ineinandergesteckte Quader ergeben abgefaste Kanten
    const P = (sx, sy, sz, w) => [c[0] + sx * (x - (w === 0 ? 0 : b)), c[1] + sy * (y - (w === 1 ? 0 : b)), c[2] + sz * (z - (w === 2 ? 0 : b))];
    for (const s1 of [-1, 1]) {
      this.quad(P(s1, -1, -1, 0), P(s1, 1, -1, 0), P(s1, 1, 1, 0), P(s1, -1, 1, 0), [s1, 0, 0], col, m);
      this.quad(P(-1, s1, -1, 1), P(1, s1, -1, 1), P(1, s1, 1, 1), P(-1, s1, 1, 1), [0, s1, 0], col, m);
      this.quad(P(-1, -1, s1, 2), P(1, -1, s1, 2), P(1, 1, s1, 2), P(-1, 1, s1, 2), [0, 0, s1], col, m);
      for (const s2 of [-1, 1]) {
        const h = Math.SQRT1_2;
        this.quad(P(s1, s2, -1, 0), P(s1, s2, 1, 0), P(s1, s2, 1, 1), P(s1, s2, -1, 1), [s1 * h, s2 * h, 0], col, m);
        this.quad(P(s1, -1, s2, 0), P(s1, 1, s2, 0), P(s1, 1, s2, 2), P(s1, -1, s2, 2), [s1 * h, 0, s2 * h], col, m);
        this.quad(P(-1, s1, s2, 1), P(1, s1, s2, 1), P(1, s1, s2, 2), P(-1, s1, s2, 2), [0, s1 * h, s2 * h], col, m);
        for (const s3 of [-1, 1]) { const n = V.norm([s1, s2, s3]); this.tri(P(s1, s2, s3, 0), P(s1, s2, s3, 1), P(s1, s2, s3, 2), n, n, n, col, m); }
      }
    }
    return this;
  }
  torus(R, r, col, m = 0, sa = 16, sb = 6, a0 = 0, a1 = TAU) { // liegt in der XZ-Ebene
    for (let i = 0; i < sa; i++) for (let j = 0; j < sb; j++) {
      const f = (u, v) => { const A = a0 + (a1 - a0) * u / sa, B = TAU * v / sb, n = [Math.cos(A) * Math.cos(B), Math.sin(B), Math.sin(A) * Math.cos(B)]; return [[Math.cos(A) * R + n[0] * r, n[1] * r, Math.sin(A) * R + n[2] * r], n]; };
      const a = f(i, j), b = f(i + 1, j), c = f(i + 1, j + 1), d = f(i, j + 1);
      this.tri(a[0], b[0], c[0], a[1], b[1], c[1], col, m); this.tri(a[0], c[0], d[0], a[1], c[1], d[1], col, m);
    }
    return this;
  }
  /** Beidseitig sichtbares Dreieck (Blätter, Halme): beide Seiten bekommen dasselbe Licht, sonst wirkt die Rückseite schwarz */
  blatt(a, b, c, na, nb, nc, col, m = 0, cb = col, cc = col) {
    const [A, B, C] = [a, b, c].map(p => this.P(p)), [x, y, z] = [na, nb, nc].map(n => this.D(n));
    this.vert(A, x, col, m); this.vert(B, y, cb, m); this.vert(C, z, cc, m); this.vert(A, x, col, m); this.vert(C, z, cc, m); this.vert(B, y, cb, m);
  }
  /** Laub, Wolle, Schnee: verschmolzene Kugeln [x, y, z, r, helligkeit]. Oben heller als unten, die Normalen folgen teils der ganzen Form, und was in einer anderen Kugel steckt, entfällt. */
  krone(kugeln, col, { sy = .86, seg = 12, rings = 7, rund = .3, tief = .74, boden = -9, mat = 0 } = {}) {
    const M = kugeln.reduce((a, b) => V.mad(a, b, b[3]), [0, 0, 0]).map(x => x / kugeln.reduce((a, b) => a + b[3], 0)), gross = Math.max(...kugeln.map(b => b[3]));
    kugeln.forEach((b, bi) => {
      const f = Math.sqrt(b[3] / gross), n = Math.max(7, Math.round(seg * f)), k = Math.max(4, Math.round(rings * f)), P = [];
      for (let i = 0; i <= k; i++) for (let j = 0; j < n; j++) {
        const t = -Math.PI / 2 + Math.PI * i / k, a = TAU * (j + (i % 2) * .5) / n + bi, d = [Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)], r = b[3] * (1 + .035 * Math.sin(a * 3 + bi * 2) * Math.cos(t));
        const p = [b[0] + d[0] * r, Math.max(boden, b[1] + d[1] * r * sy), b[2] + d[2] * r], N = V.norm(V.lerp(V.norm([d[0], d[1] / sy, d[2]]), V.norm(V.sub(p, M)), rund));
        P.push({ p, N, c: tone(col, (b[4] || 1) * mix(tief, 1.06, smooth(-1, .9, N[1]))), innen: kugeln.some((q, i) => i !== bi && Math.hypot(p[0] - q[0], (p[1] - q[1]) / sy, p[2] - q[2]) < q[3] * .93) });
      }
      const zeig = (A, B, C) => { if (!(A.innen && B.innen && C.innen)) this.triC(A.p, B.p, C.p, A.N, B.N, C.N, A.c, B.c, C.c, mat); };
      for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const g = (u, v) => P[u * n + (v + n) % n], s = i % 2; if (i < k - 1) zeig(g(i, j), g(i + 1, j + s), g(i + 1, j + s - 1)); if (i) zeig(g(i, j), g(i, j + 1), g(i + 1, j + s)); }
    });
    return this;
  }
  /** Fläche in der XY-Ebene, nach +Z herausgezogen */
  plate(pts, z0, z1, col, m = 0, side = col, sm = 0) {
    const c = [0, 0]; pts.forEach(p => { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = V.norm([b[1] - a[1], a[0] - b[0], 0]);
      this.tri([...c, z1], [...a, z1], [...b, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], col, m);
      if (z1 > z0) this.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], n, side, sm);
    }
    return this;
  }
  /** Rahmen zwischen zwei gleich langen Konturen */
  frame(out, inn, z0, z1, col, m = 0) {
    const k = out.length, F = [0, 0, 1], innen = tone(col, .8); /* Laibung etwas dunkler, das gibt Tiefe */
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k, a = out[i], b = out[j], c = inn[j], d = inn[i];
      this.quad([...a, z1], [...b, z1], [...c, z1], [...d, z1], F, col, m);
      const n = V.norm([b[1] - a[1], a[0] - b[0], 0]);
      this.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], n, col, m);
      this.quad([...d, 0], [...c, 0], [...c, z1], [...d, z1], V.mul(n, -1), innen, m);
    }
    return this;
  }
  /** 24-Byte-Vertexformat: pos f32x3, normal i8x4, farbe u8x4, misc u8x4 */
  pack() {
    const n = this.v.length / 13, buf = new ArrayBuffer(n * 24), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), v = this.v;
    for (let i = 0; i < n; i++) {
      const k = i * 13, b = i * 24;
      f[i * 6] = v[k]; f[i * 6 + 1] = v[k + 1]; f[i * 6 + 2] = v[k + 2];
      for (let j = 0; j < 3; j++) { i8[b + 12 + j] = clamp(v[k + 3 + j], -1, 1) * 127; u8[b + 16 + j] = clamp(v[k + 6 + j]) * 255; }
      u8[b + 19] = 255; for (let j = 0; j < 4; j++) u8[b + 20 + j] = v[k + 9 + j];
    }
    return { buf, count: n };
  }
}

/* Konturen */
const circ = (r, n = 16, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(TAU * i / n) * r, cy + Math.sin(TAU * i / n) * r]);
const archShape = (w, h, y0 = 0, n = 10) => { const r = w / 2, p = [[-r, y0], [r, y0]]; for (let i = 0; i <= n; i++) p.push([Math.cos(Math.PI * i / n) * r, y0 + h - r + Math.sin(Math.PI * i / n) * r]); return p; };
const pillShape = (w, h, cy = 0, n = 8) => { const r = Math.min(w, h) / 2, p = [], a = w / 2 - r, b = h / 2 - r; for (let q = 0; q < 4; q++) for (let i = 0; i <= n / 2; i++) { const t = (q + i / (n / 2)) * Math.PI / 2; p.push([Math.cos(t) * r + (q === 0 || q === 3 ? a : -a), cy + Math.sin(t) * r + (q < 2 ? b : -b)]); } return p; };

/* Farben */
const C = {};
for (const [k, v] of Object.entries({ white: '#ffffff', cream: '#f6eedf', bark: '#7a5a5e', dark: '#39375c', steel: '#aeb4cf', steel2: '#7b80a6', warm: '#ffd08a', red: '#ff6b62', gold: '#f0c46a', cyan: '#8af0e6', soil: '#6d4f55', green: '#6fbf86', green2: '#4f9c79', pink: '#f2a0b4', plank: '#c99a78', stone: '#d3c8c6', blue: '#6c8fd8' })) C[k] = hex(v);

/* tag 255 = wird mit der Farbe der Instanz multipliziert */
const tint = (m, f) => { const t = m.tag; m.tag = 255; f(); m.tag = t; };

/** Blütenstiele: je Stiel [x, z, höhe], darauf zeichnet blüte() um den Ursprung; dazu ein Blatt am Stiel */
const stiele = (m, L, bluete, gruen = C.green2) => L.forEach(([x, z, h], i) => {
  const a = i * 2.2 + .6, q = [x * 1.15, h, z * 1.15]; m.sway = 0; m.rod([x, -.02, z], [x, .03, z], .008, .008, gruen, 0, 4, false); m.sway = 60; m.rod([x, .03, z], q, .008, .006, gruen, 0, 4, false);
  const d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2] * .016, 0, d[0] * .016], u = [0, 1, 0], b = [x, .035, z], k = [x + d[0] * .034, .078, z + d[2] * .034], e = [x + d[0] * .072, .088, z + d[2] * .072], g = tone(gruen, 1.2); m.blatt(b, V.add(k, s), V.sub(k, s), u, u, u, gruen); m.blatt(V.add(k, s), e, V.sub(k, s), u, u, u, gruen, 0, g, gruen);
  m.push(q, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]); bluete(i); m.pop(); m.sway = 0;
});
/** ein Blütenblatt: vom Kelch r0 zur Spitze r1, in der Mitte gewölbt; y0, y1: Höhe innen und außen */
const blueten = (m, n, r0, r1, w, y0, y1, col, mat = 0) => {
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n, d = [Math.cos(a), Math.sin(a)], P = (r, y, s) => [d[0] * r - d[1] * s, y, d[1] * r + d[0] * s], rm = mix(r0, r1, .62), ym = mix(y0, y1, .6), A = P(r0, y0, 0), L = P(rm, ym - .003, w), R = P(rm, ym - .003, -w), E = P(r1, y1, 0), K = P(rm, ym + .006, 0), N = V.norm([-d[0] * (y1 - y0) / (r1 - r0), 1, -d[1] * (y1 - y0) / (r1 - r0)]), l = V.norm(V.add(N, P(0, 0, .5))), r = V.norm(V.add(N, P(0, 0, -.5))), hell = tone(col, 1.04), tief = tone(col, .82);
    m.triC(A, L, K, N, l, N, tief, col, col, mat); m.triC(L, E, K, l, N, N, col, hell, col, mat); m.triC(A, R, K, N, r, N, tief, col, col, mat); m.triC(R, E, K, r, N, N, col, hell, col, mat);
    const U = V.mul(N, -1); m.tri(A, L, E, U, U, U, tief, mat); m.tri(A, E, R, U, U, U, tief, mat);
  }
};

SM.props = {
  tuft(m) {
    tint(m, () => { for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = .02 + (i % 3) * .022, h = .09 + hash(i, 3) * .1, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], P = (l, y, w) => [d[0] * (r + l) + s[0] * w, y, d[2] * (r + l) + s[2] * w], n = V.norm([d[0] * .35, 1, d[2] * .35]), un = tone(C.white, .74), ob = tone(C.white, .9 + (i % 3) * .07);
      const mi = V.lerp(un, ob, .6), A = P(0, -.09, .012), B = P(0, -.09, -.012), E = P(.018, h * .58, .012), F = P(.018, h * .58, -.012), S = P(.06 + (i % 2) * .025, h, 0);
      m.blatt(A, E, F, n, n, n, un, 0, mi, mi); m.blatt(A, F, B, n, n, n, un, 0, mi, un); m.blatt(E, S, F, n, n, n, mi, 0, ob, mi);
    } });
  },
  flower(m) { stiele(m, [[.07, 0, .13], [-.041, .057, .165], [-.021, -.067, .2]], () => { tint(m, () => blueten(m, 6, .008, .05, .017, .004, .002, C.white)); m.push([0, .002, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).ball([0, 0, 0], .017, C.gold, 0, { seg: 7, rings: 2, from: 0, sy: .7 }).pop(); }); },
  glocke(m) { // Glockenblume: nickende Glöckchen am Bogen
    stiele(m, [[.06, 0, .17], [-.04, .05, .21]], () => { for (let k = 0; k < 3; k++) { const a = k * 2.1, x = Math.cos(a) * (.028 + k * .006), z = Math.sin(a) * (.028 + k * .006), y = -k * .038; m.rod([0, y - .012, 0], [x, y, z], .003, .003, C.green2, 0, 3, false); tint(m, () => { m.push([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[.026, -.042], [.016, -.022], [0, 0]], 5, C.white).lathe([[0, -.02], [.025, -.041]], 5, tone(C.white, .7)).pop(); }); } });
  },
  tulpe(m) { stiele(m, [[.065, 0, .14], [-.045, .05, .18], [-.02, -.065, .16]], () => tint(m, () => { m.lathe([[.006, -.004], [.024, .008], [.027, .026], [.019, .052]], 6, C.white); m.lathe([[.012, .018], [.019, .052]].reverse(), 6, tone(C.white, .72)); for (let i = 0; i < 3; i++) { const a = i * TAU / 3, d = [Math.cos(a), 0, Math.sin(a)], n = V.norm([d[0], .3, d[2]]), s = [-d[2] * .014, 0, d[0] * .014], b = [d[0] * .021, .044, d[2] * .021]; m.blatt(V.add(b, s), [d[0] * .015, .07, d[2] * .015], V.sub(b, s), n, n, n, tone(C.white, 1.03)); } })); },
  sonnenhut(m) { // hoher Sonnenhut, die Blütenblätter hängen leicht
    stiele(m, [[.06, 0, .2], [-.05, .045, .25]], () => { tint(m, () => blueten(m, 8, .014, .062, .014, .004, -.012, C.white)); m.lathe([[.024, 0], [.022, .014], [.012, .026], [0, .029]], 8, hex('#8a4f3c')); });
  },
  leuchtkelch(m) { // öffnet sich nachts und glimmt
    stiele(m, [[.06, 0, .15], [-.035, .055, .19], [-.02, -.06, .125]], () => { tint(m, () => blueten(m, 5, .006, .042, .014, 0, .034, C.white, MAT.GLOW)); m.ball([0, .02, 0], .011, C.cream, MAT.GLOW, { seg: 6, rings: 3 }); }, hex('#3d7f86'));
  },
  tree(m) { // Wolkenbaum
    m.lathe([[.12, -.06], [.078, .015], [.054, .1], [.043, .4], [.032, .62]], 9, C.bark); m.sway = 90;
    m.rod([0, .34, 0], [.17, .56, .05], .025, .016, C.bark, 0, 7, false);
    tint(m, () => m.krone([[0, .82, 0, .3, .9], [.21, .66, .06, .19, .98], [-.19, .68, .1, .2, 1.03], [.03, .66, -.2, .18, .9], [.06, 1.04, .03, .19, 1], [-.02, .7, .2, .15, .95]], C.white, { seg: 16, rings: 9 }));
    m.sway = 0;
  },
  pine(m) { // Etagenbaum: jede Etage ist ein Rock mit welligem Saum
    m.lathe([[.1, -.05], [.06, .03], [.045, .12], [.035, .4]], 8, C.bark); m.sway = 60; const n = 14;
    tint(m, () => { [[.31, .26], [.25, .5], [.18, .73], [.1, .94]].forEach(([r, y], e) => {
      const Z = [[0, .3, 1.08], [.42, .21, 1], [.86, .085, .96], [1, .02, .92], [.72, -.015, .62], [.12, .05, .5]], P = (i, j) => { const [q, h, hell] = Z[i], a = TAU * (j + e * .5) / n, w = i > 1 && i < 5 ? (j % 2 ? .05 : -.045) : 0, k = r * (q + w * (i === 2 ? .5 : 1)); return { p: [Math.cos(a) * k, y + h * (.75 + r * .8) - (i === 3 ? w * .28 : 0), Math.sin(a) * k], n: V.norm(i < 4 ? [Math.cos(a) * (q ? .75 : 0), .62, Math.sin(a) * (q ? .75 : 0)] : [Math.cos(a) * .3, -1, Math.sin(a) * .3]), c: tone(C.white, hell * (.84 + e * .06)) }; };
      for (let i = 0; i < 5; i++) for (let j = 0; j < n; j++) { const A = P(i, j), B = P(i, j + 1), D = P(i + 1, j + 1), E = P(i + 1, j); m.triC(A.p, B.p, D.p, A.n, B.n, D.n, A.c, B.c, D.c); m.triC(A.p, D.p, E.p, A.n, D.n, E.n, A.c, D.c, E.c); }
    }); });
    m.sway = 0;
  },
  shroom(m) { // Leuchtpilz
    [[0, 0, .5, .23], [.2, .1, .28, .13], [-.13, .17, .2, .1]].forEach(([x, z, h, r], i) => {
      m.sway = 0; m.push([x, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); const n = i ? 12 : 18;
      m.lathe([[r * .38, -.03], [r * .25, h * .12], [r * .2, h * .5], [r * .24, h]], i ? 8 : 10, C.cream); if (!i) m.lathe([[r * .22, h * .7], [r * .42, h * .66], [r * .22, h * .74]], 10, tone(C.cream, .94)); m.sway = 40;
      tint(m, () => { m.lathe([[r * .2, h - .01], [r * .92, h - .03]], n, tone(C.white, .7), MAT.GLOW); m.lathe([[r * .92, h - .03], [r, h - .008], [r, h + .02], [r * .84, h + r * .4], [r * .45, h + r * .63], [0, h + r * .7]], n, C.white, MAT.GLOW); });
      for (let k = 0; k < 6; k++) { const a = k * 2.5, q = k % 2 ? .78 : .45, y = q > .6 ? .46 : .62; m.push([Math.cos(a) * r * q, h + r * y, Math.sin(a) * r * q], ...(() => { const Y = V.norm([Math.cos(a) * q, .8, Math.sin(a) * q]), X = V.tangent([1, .1, .2], Y); return [X, Y, V.cross(X, Y)]; })()).ball([0, -.012, 0], r * (.1 + (k % 3) * .025), C.cream, MAT.GLOW, { seg: 7, rings: 2, from: 0, sy: .6 }).pop(); }
      m.pop();
    }); m.sway = 0;
  },
  bush(m) { tint(m, () => m.krone([[0, .07, 0, .14, .94], [.12, .05, .04, .1, .9], [-.09, .05, .08, .09, 1], [-.05, .05, -.09, .085, .9]], C.white, { seg: 14, rings: 7, sy: .95, tief: .66, boden: -.04 })); },
  rock(m) { // Findling: geschliffene Flächen, zur Hälfte weich
    tint(m, () => { for (let k = 0; k < 3; k++) {
      const n = k ? 6 : 8, o = [[0, 0, 0], [.2, -.02, .08], [-.12, -.02, .17]][k], r = [.2, .11, .08][k], T = k ? [-.9, .15, .8, 1.571] : [-.9, 0, .55, 1.05, 1.571], e = T.length - 1;
      const pt = (i, j) => { const a = TAU * ((i % n) + (j % 2) * .5) / n, t = T[j], q = r * (j === e ? 1 : .88 + hash(i % n, j, k) * .2); return [o[0] + Math.cos(a) * Math.cos(t) * q * 1.15, o[1] + Math.sin(t) * q * .85, o[2] + Math.sin(a) * Math.cos(t) * q]; };
      for (let j = 0; j < e; j++) for (let i = 0; i < n; i++) {
        const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
        for (const [p, q, s] of j % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { let g = V.norm(V.cross(V.sub(q, p), V.sub(s, p))); if (V.dot(g, V.sub(p, o)) < 0) g = V.mul(g, -1); const w = x => V.norm(V.lerp(g, V.norm(V.sub(x, o)), .6)), f = x => tone(C.white, mix(.78, 1.05, smooth(-.3, .9, w(x)[1]))); m.triC(p, q, s, w(p), w(q), w(s), f(p), f(q), f(s)); }
      }
    } });
  },
  crystal(m) {
    tint(m, () => { [[0, 0, .55, .085, 0], [.1, .05, .34, .06, .45], [-.1, .02, .38, .06, -.4], [.01, -.11, .27, .05, .25]].forEach(([x, z, h, r, tl]) => {
      m.push([x, -.03, z], [Math.cos(tl), -Math.sin(tl), 0], [Math.sin(tl), Math.cos(tl), 0], [0, 0, 1]).lathe([[r * .8, 0], [r, h * .7], [0, h]], 6, C.white, MAT.GLOW, { flat: true }).pop();
    }); });
  },
  lantern(m) {
    m.lathe([[.08, -.05], [.078, .02], [.05, .035], [.045, .06], [.022, .085], [.016, .3], [.016, .54]], 9, C.dark); m.lathe([[.016, .3], [.027, .312], [.016, .324]], 8, C.gold, MAT.METAL);
    m.lathe([[.016, .53], [.05, .565], [.068, .585], [.062, .6], [0, .602]], 10, C.dark); m.ball([0, .655, 0], .062, C.warm, MAT.LAMP, { seg: 12, rings: 7 });
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; m.rod(p(.06, .59), p(.076, .655), .005, .005, C.dark, 0, 4, false); m.rod(p(.076, .655), p(.066, .715), .005, .005, C.dark, 0, 4, false); }
    m.lathe([[0, .706], [.092, .706], [.092, .718], [.055, .75], [.018, .772], [.016, .79], [0, .802]], 10, C.dark);
  },
  bench(m) { for (const z of [-.048, .002, .052]) m.box([0, .154, z], [.46, .027, .043], tone(C.plank, z ? 1 : 1.05), 0, .007); for (const y of [.242, .296]) m.box([0, y, -.078], [.46, .042, .022], C.plank, 0, .007); for (const x of [-.17, .17]) { for (const z of [-.055, .05]) m.box([x, .055, z], [.028, .19, .026], C.dark, 0, .006); m.box([x, .134, 0], [.026, .018, .14], C.dark, 0, .005); m.box([x, .235, -.094], [.026, .2, .018], C.dark, 0, .005); m.box([x * 1.25, .212, -.014], [.026, .016, .13], C.dark, 0, .005); m.rod([x * 1.25, .15, .045], [x * 1.25, .21, .045], .008, .008, C.dark, 0, 5, false); } },
  slab(m) { tint(m, () => { const n = 9, P = (i, k, y) => { const a = TAU * i / n, r = (.14 + hash(i % n, 9) * .028) * k; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, u = [0, 1, 0]; for (let i = 0; i < n; i++) { const a = TAU * (i + .5) / n, s = [Math.cos(a), 0, Math.sin(a)], k = V.norm([s[0], 1, s[2]]); m.quad(P(i, 1, -.08), P(i + 1, 1, -.08), P(i + 1, 1, .014), P(i, 1, .014), s, tone(C.white, .74)); m.quad(P(i, 1, .014), P(i + 1, 1, .014), P(i + 1, .89, .028), P(i, .89, .028), k, tone(C.white, 1.05)); m.tri(P(i, .89, .028), P(i + 1, .89, .028), [0, .03, 0], u, u, u, C.white); } }); },
  veg(m) {
    m.box([0, .05, 0], [.5, .12, .32], C.plank); m.box([0, .1, 0], [.44, .05, .26], C.soil);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -.16 + i * .107, z = -.065 + j * .13; m.ball([x, .15, z], .043, [C.green, C.red, C.gold, C.green2][(i + j * 2) % 4], 0, { seg: 6, rings: 4 }); m.sway = 40; m.rod([x, .17, z], [x + .02, .235, z], .016, .002, C.green, 0, 4, false); m.sway = 0; }
  },
  laundry(m) { // auch Raumanzüge müssen trocknen
    for (const x of [-.36, .36]) m.rod([x, -.03, 0], [x, .56, 0], .018, .014, C.bark, 0, 6);
    m.rod([-.36, .53, 0], [.36, .53, 0], .005, .005, C.cream, 0, 4, false);
    m.sway = 70; const suit = (x, c) => { m.box([x, .41, 0], [.12, .15, .04], c); m.box([x - .032, .285, 0], [.045, .12, .035], c); m.box([x + .032, .285, 0], [.045, .12, .035], c); m.box([x - .085, .44, 0], [.05, .055, .035], c); m.box([x + .085, .44, 0], [.05, .055, .035], c); m.box([x, .4, .021], [.05, .035, .02], C.gold); };
    suit(-.17, C.cream); suit(.13, C.pink); m.box([.29, .47, 0], [.05, .1, .02], C.cyan); m.sway = 0;
  },
  scope(m) {
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; m.rod([Math.cos(a) * .14, -.02, Math.sin(a) * .14], [0, .32, 0], .012, .012, C.bark, 0, 5); }
    m.rod([0, .28, -.12], [0, .52, .19], .038, .052, C.cream, 0, 10); m.rod([0, .505, .17], [0, .53, .205], .06, .06, C.gold, MAT.METAL, 10);
  },
  pad(m) {
    m.lathe([[.86, -.2], [.86, -.03], [.875, -.025], [.875, .015], [.86, .02], [.86, .05], [.8, .09], [0, .09]], 40, [C.steel2, C.steel2, C.gold, C.gold, C.steel2, C.steel2, C.steel2]); m.push([0, .095, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    m.lathe([[.68, 0], [.6, .004]], 40, C.gold); m.lathe([[.3, 0], [0, .004]], 28, C.cream); m.lathe([[.17, .006], [0, .008]], 6, C.red); m.pop();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.tag = i * 36; m.ball([Math.cos(a) * .77, .1, Math.sin(a) * .77], .038, C.cyan, MAT.BLINK, { seg: 10, rings: 5, from: 0 }); } m.tag = 128;
  },
  capsule(m) { // die Landekapsel, mit der alles beginnt
    m.push([0, .08, 0], [.985, .17, 0], [-.17, .985, 0], [0, 0, 1]);
    m.lathe([[.2, 0], [.36, .05], [.4, .12]], 16, C.dark); m.lathe([[.4, .12], [.39, .2], [.34, .4], [.22, .62], [.13, .7]], 16, C.cream); m.lathe([[.399, .135], [.412, .16], [.41, .2], [.385, .23]], 16, C.red);
    m.lathe([[.14, .69], [.15, .73], [.08, .77], [0, .78]], 12, C.red);
    m.push([0, .38, .335], [1, 0, 0], [0, .96, -.28], [0, .28, .96]); m.frame(circ(.13), circ(.095), -.05, .03, C.steel, MAT.METAL); m.tag = 10; m.plate(circ(.1), 0, .005, C.warm, MAT.WINDOW); m.tag = 128; m.pop();
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; m.rod([Math.cos(a) * .36, .1, Math.sin(a) * .36], [Math.cos(a) * .55, -.1, Math.sin(a) * .55], .025, .025, C.steel2, MAT.METAL); m.ball([Math.cos(a) * .55, -.1, Math.sin(a) * .55], .065, C.steel2, 0, { sy: .4 }); }
    m.rod([0, .77, 0], [0, 1.02, 0], .01, .008, C.steel2); m.ball([0, 1.04, 0], .03, C.red, MAT.BLINK); m.pop();
  },
  boat(m) {
    m.push([0, .03, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.lathe([[.1, -.06], [.2, -.02], [.24, .08], [.215, .085], [.18, .02], [0, .01]], 14, C.red, 0, { sz: 1.55 });
    m.lathe([[.245, .07], [.25, .1], [.21, .1]], 14, C.cream, 0, { sz: 1.55 }); m.box([0, .06, .06], [.36, .02, .08], C.plank); m.rod([0, .02, -.26], [0, .34, -.26], .01, .01, C.bark); m.ball([0, .36, -.26], .035, C.warm, MAT.LAMP); m.pop();
  },
  lily(m) { m.lathe([[.13, .012], [.12, .022], [0, .015]], 9, C.green, 0, { a0: .35, a1: TAU - .1 }); tint(m, () => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.rod([0, .02, 0], [Math.cos(a) * .055, .08, Math.sin(a) * .055], .02, .002, C.white, 0, 5); } }); m.ball([0, .045, 0], .018, C.gold); },
  reed(m) {
    for (let i = 0; i < 5; i++) { const a = i * 2.4, r = .03 + i * .017, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .28 + hash(i, 1) * .18; m.sway = 0; m.rod([x, -.25, z], [x, 0, z], .009, .009, C.green2, 0, 5, false); m.sway = 80; m.rod([x, 0, z], [x * 1.4, h, z * 1.4], .009, .005, C.green2, 0, 5, false); m.push([x * 1.4, h - .025, z * 1.4], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[0, 0], [.016, .008], [.018, .045], [.015, .085], [.004, .095], [0, .125]], 7, hex('#8a5a48')).pop(); }
    for (let i = 0; i < 6; i++) { const a = i * 1.9 + 1, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2] * .011, 0, d[0] * .011], n = V.norm([d[0] * .5, 1, d[2] * .5]), b = V.mul(d, .05), k = [d[0] * .1, .2 + (i % 3) * .05, d[2] * .1], e = [d[0] * .19, .27 + (i % 3) * .07, d[2] * .19]; m.sway = 0; const A = [b[0] + s[0], -.2, b[2] + s[2]], B = [b[0] - s[0], -.2, b[2] - s[2]]; m.sway = 50; m.blatt(A, V.add(k, s), V.sub(k, s), n, n, n, tone(C.green2, .8)); m.blatt(A, V.sub(k, s), B, n, n, n, tone(C.green2, .8)); m.blatt(V.add(k, s), e, V.sub(k, s), n, n, n, C.green); } m.sway = 0;
  },
  flag(m) { m.rod([0, -.05, 0], [0, .7, 0], .014, .01, C.steel, 0, 6); m.sway = 110; tint(m, () => { const n = [0, 0, 1], a = [0, .69, 0], b = [0, .46, 0], c = [.3, .575, 0]; m.tri(a, b, c, n, n, n, C.white); m.tri(a, b, c, V.mul(n, -1), V.mul(n, -1), V.mul(n, -1), C.white); }); m.sway = 0; m.ball([0, .71, 0], .022, C.gold, MAT.METAL); },
  jetty(m) { // Stegstück, wenn ein Pfad über einen See führt
    for (let i = 0; i < 6; i++) m.box([0, .15, -.42 + i * .17], [.6, .045, .145], tone(C.plank, .92 + (i % 3) * .06)); for (const x of [-.27, .27]) { m.box([x, .11, 0], [.05, .05, 1.0], C.bark); for (const z of [-.34, .34]) m.rod([x, -.5, z], [x, .3, z], .03, .028, C.bark, 0, 7); }
  },
  mossling(m) { // die Bewohner: Mooslinge
    tint(m, () => { m.lathe([[0, .03], [.075, .035], [.108, .085], [.105, .16], [.08, .235], [.045, .275], [0, .287]], 14, C.white); m.ball([-.108, .13, .015], .028, C.white, 0, { seg: 6, rings: 4, sy: 1.4 }); m.ball([.108, .13, .015], .028, C.white, 0, { seg: 6, rings: 4, sy: 1.4 }); });
    for (const s of [-1, 1]) { m.ball([s * .043, .02, .012], .032, C.dark, 0, { seg: 7, rings: 4, sy: .7 }); m.ball([s * .037, .198, .083], .0165, C.dark, MAT.METAL, { seg: 7, rings: 5, sy: 1.25 }); m.ball([s * .062, .168, .08], .013, C.pink, 0, { seg: 5, rings: 3, sy: .6 }); }
    m.lathe([[.112, .118], [.117, .132], [.112, .146]], 14, C.red); m.box([0, .13, -.115], [.105, .115, .06], C.gold);
    m.sway = 60; m.rod([0, .28, 0], [.01, .345, 0], .007, .006, C.green2, 0, 5);
    for (const s of [-1, 1]) m.push([.01, .345, 0], [s * .8, .6, 0], [-s * .6, .8, 0], [0, 0, 1]).ball([.045, 0, 0], .046, C.green, 0, { seg: 7, rings: 4, sy: .28, sz: .6 }).pop();
    m.sway = 0;
  },
  ship(m) { // kleiner Frachter „Hummel“
    m.push([0, .3, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]);
    m.lathe([[.1, -.42], [.19, -.36], [.27, -.12], [.27, .12], [.18, .36], [.07, .47], [0, .48]], 16, [C.dark, C.gold, C.cream, C.gold, C.cream, C.cream]); m.pop();
    m.ball([0, .44, .17], .15, C.cyan, MAT.METAL, { sy: .8, sz: 1.35 });
    for (const s of [-1, 1]) { m.box([s * .33, .3, -.06], [.24, .035, .22], C.red); m.rod([s * .47, .3, -.23], [s * .47, .3, .13], .065, .05, C.cream, 0, 10); m.ball([s * .47, .3, -.24], .05, C.cyan, MAT.LAMP); m.rod([s * .16, .2, .1], [s * .21, .02, .12], .018, .018, C.dark); m.ball([s * .21, .02, .12], .04, C.dark, 0, { sy: .5 }); }
    m.rod([0, .2, -.2], [0, .02, -.22], .018, .018, C.dark); m.ball([0, .02, -.22], .04, C.dark, 0, { sy: .5 }); m.box([0, .55, -.28], [.035, .2, .16], C.red); m.ball([0, .3, -.42], .085, C.cyan, MAT.LAMP);
  },
  cloud(m) { [[0, 0, 0, .5], [.5, -.06, .06, .36], [-.48, -.08, 0, .34], [.2, .16, -.2, .32], [-.2, .1, .22, .33], [.85, -.13, 0, .2], [-.8, -.14, .05, .2]].forEach(b => m.ball(b.slice(0, 3), b[3], C.white, 0, { seg: 12, rings: 7, sy: .72 })); },
  puff(m) { m.ball([0, 0, 0], .1, C.white, MAT.PUFF, { seg: 8, rings: 5 }); },
  spark(m) { tint(m, () => m.lathe([[0, -.05], [.03, 0], [0, .05]], 4, C.white, MAT.LAMP, { flat: true })); },
  heart(m) { m.push([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); for (const s of [-1, 1]) m.push([0, -.05, 0], [Math.cos(s * .6), -Math.sin(s * .6), 0], [Math.sin(s * .6), Math.cos(s * .6), 0], [0, 0, 1]).ball([0, .055, 0], .045, C.pink, MAT.GLOW, { sy: 1.55, seg: 9 }).pop(); m.pop(); },
};
SM.props.aster = SM.props.rock; // treibt im Ring um den Mond
SM.PROP_NAMES = Object.keys(SM.props);
