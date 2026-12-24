/* Sternmoos – Netz-Baukasten und alle kleinen Modelle (komplett prozedural) */
'use strict';

/* Materialnummern, siehe Shader in renderer.js */
const MAT = { MATTE: 0, WINDOW: 1, GLASS: 2, LAMP: 3, BLINK: 5, METAL: 6, ROOF: 7, PUFF: 8, GHOST: 9, GLOW: 10, BRICK: 11, PLANK: 12, STONE: 13, PAVE: 14 };

class Mesh {
  constructor() { this.feinheit = 1; this.v = []; this.level = 0; this.sway = 0; this.tag = 128; this.o = [0, 0, 0]; this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1]; this.s = 1; this.stack = []; }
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
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-14) return;
    this.ecke(a, na, ca, m);
    if (x * (na[0] + nb[0] + nc[0]) + y * (na[1] + nb[1] + nc[1]) + z * (na[2] + nb[2] + nc[2]) < 0) { this.ecke(c, nc, cc, m); this.ecke(b, nb, cb, m); }
    else { this.ecke(b, nb, cb, m); this.ecke(c, nc, cc, m); }
  }
  /** Eckpunkt in lokalen Koordinaten; ohne Zwischenfelder, denn hier läuft jedes Dreieck durch */
  ecke(p, n, c, m) {
    const { o, X, Y, Z, s } = this, a = p[0], b = p[1], d = p[2], e = n[0], f = n[1], g = n[2];
    this.v.push(o[0] + (X[0] * a + Y[0] * b + Z[0] * d) * s, o[1] + (X[1] * a + Y[1] * b + Z[1] * d) * s, o[2] + (X[2] * a + Y[2] * b + Z[2] * d) * s, X[0] * e + Y[0] * f + Z[0] * g, X[1] * e + Y[1] * f + Z[1] * g, X[2] * e + Y[2] * f + Z[2] * g, c[0], c[1], c[2], m, this.level, this.sway, this.tag);
  }
  quad(a, b, c, d, n, col, m = 0) { this.tri(a, b, c, n, n, n, col, m); this.tri(a, c, d, n, n, n, col, m); }
  /** Was f zeichnet, wird runder: für Dinge, denen die Kamera sehr nahe kommt */
  fein(k, f) { const v = this.feinheit; this.feinheit = k; f(); this.feinheit = v; return this; }
  /** Weicher Schlauch durch die Punkte P mit den Radien r */
  schlauch(P, r, col, m = 0, seg = 8) {
    let X = null; const n = P.length, k = Math.round(seg * this.feinheit), K = P.map((p, i) => { const T = V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])); X = V.tangent(X || (Math.abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0]), T); const Z = V.cross(X, T); return Array.from({ length: k }, (_, j) => { const a = TAU * j / k, d = V.add(V.mul(X, Math.cos(a)), V.mul(Z, Math.sin(a))); return [V.mad(p, d, r[i]), V.norm(V.mad(d, T, -(r[Math.min(n - 1, i + 1)] - r[Math.max(0, i - 1)]) / (V.dist(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]) || 1)))]; }); });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = K[i][j], b = K[i][(j + 1) % k], c = K[i + 1][(j + 1) % k], d = K[i + 1][j]; if (r[i]) this.tri(a[0], b[0], c[0], a[1], b[1], c[1], col, m); if (r[i + 1]) this.tri(a[0], c[0], d[0], a[1], c[1], d[1], col, m); } return this;
  }
  /** Flache Form mit Vorder- und Rückseite, in Z von -z bis z */
  scheibe(p, z, col, m = 0, side = col) { this.plate(p, -z, z, col, m, side).push([0, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]).plate(p.map(([x, y]) => [-x, y]).reverse(), z, z, col, m); return this.pop(); }
  /** Rotationskörper um Y; prof = [[r,y],...] von unten nach oben */
  lathe(prof, seg, col, m = 0, o = {}) {
    const { sx = 1, sz = 1, flat = false, a0 = 0, a1 = TAU } = o, k = prof.length; if (!flat && seg > 6) seg = Math.round(seg * this.feinheit);
    const ns = prof.map((p, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(k - 1, i + 1)];
      const l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    const W = Array.from({ length: seg + 1 }, (_, j) => { const t = a0 + (a1 - a0) * j / seg; return [Math.cos(t), Math.sin(t)]; });
    const ring = q => W.map(w => [w[0] * q[0] * sx, q[1], w[1] * q[0] * sz]), nor = q => W.map(w => { const x = w[0] * q[0] / sx, z = w[1] * q[0] / sz, l = Math.sqrt(x * x + q[1] * q[1] + z * z) || 1; return [x / l, q[1] / l, z / l]; });
    let P = ring(prof[0]), N = flat ? null : nor(ns[0]);
    for (let i = 0; i < k - 1; i++) {
      const p = prof[i], q = prof[i + 1], P1 = ring(q), fl = flat && (Math.hypot(q[1] - p[1], q[0] - p[0]) || 1), N0 = flat ? nor([(q[1] - p[1]) / fl, -(q[0] - p[0]) / fl]) : N, N1 = flat ? N0 : nor(ns[i + 1]), C = Array.isArray(col[0]) ? col[i % col.length] : col;
      for (let j = 0; j < seg; j++) { this.tri(P[j], P1[j + 1], P[j + 1], N0[j], N1[j + 1], N0[j + 1], C, m); this.tri(P[j], P1[j], P1[j + 1], N0[j], N1[j], N1[j + 1], C, m); }
      P = P1; N = N1;
    }
    return this;
  }
  ball(c, r, col, m = 0, o = {}) {
    const k = Math.round((o.rings || 7) * this.feinheit), prof = [], sy = o.sy || 1, from = o.from ?? -1;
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
    sa = Math.round(sa * this.feinheit); sb = Math.round(sb * this.feinheit);
    const f = (u, v) => { const A = a0 + (a1 - a0) * u / sa, B = TAU * v / sb, n = [Math.cos(A) * Math.cos(B), Math.sin(B), Math.sin(A) * Math.cos(B)]; return [[Math.cos(A) * R + n[0] * r, n[1] * r, Math.sin(A) * R + n[2] * r], n]; }, K = Array.from({ length: sa + 1 }, (_, i) => Array.from({ length: sb + 1 }, (_, j) => f(i, j)));
    for (let i = 0; i < sa; i++) for (let j = 0; j < sb; j++) {
      const a = K[i][j], b = K[i + 1][j], c = K[i + 1][j + 1], d = K[i][j + 1];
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
  krone(kugeln, col, { sy = .86, seg = 12, rings = 7, rund = .3, tief = .74, boden = -9, mat = 0, laub = 0 } = {}) {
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
      // Blättchen, die aus dem Laub schauen
      for (let i = 0, z = Math.round(laub * f * f); i < z; i++) {
        const h = .96 - 1.7 * (i + .5) / z, a = i * 2.39996 + bi * 1.7, w = Math.sqrt(1 - h * h), d = [w * Math.cos(a), h, w * Math.sin(a)], o = (t, u = 0, T) => { const p = [b[0] + d[0] * b[3] * t, b[1] + d[1] * b[3] * t * sy, b[2] + d[2] * b[3] * t]; return T ? V.mad(p, T, u) : p; }, m0 = o(1.02); if (m0[1] < boden + .02 || kugeln.some((q, i) => i !== bi && Math.hypot(m0[0] - q[0], (m0[1] - q[1]) / sy, m0[2] - q[2]) < q[3] * 1.05)) continue;
        const g = .16 * Math.sqrt(b[3] * gross) + .01, Q = V.tangent([Math.sin(a * 3) * .7, -.75, Math.cos(a * 5) * .7], d), T = V.cross(Q, d), fu = V.mad(m0, d, -g * .12), mi = V.mad(V.mad(m0, d, g * .08), Q, g * .45), sp = V.mad(V.mad(m0, d, g * .12), Q, g), l = V.mad(V.mad(mi, T, g * .33), d, -g * .06), r = V.mad(V.mad(mi, T, -g * .33), d, -g * .06), c = tone(col, (b[4] || 1) * mix(tief, 1.06, smooth(-1, .9, h)) * 1.05), ti = tone(c, .9), n1 = V.norm(V.lerp(d, T, .25)), n2 = V.norm(V.lerp(d, T, -.25));
        this.blatt(fu, l, sp, d, n1, d, ti, mat, c, tone(c, 1.06)); this.blatt(fu, sp, r, d, d, n2, ti, mat, tone(c, 1.06), c);
      }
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

/* Körperteile des Mooslings als Nummer in m.sway (über 229, damit nichts mit dem Wiegen im Wind zusammenfällt); FIGUR in renderer.js bewegt sie */
const TEIL = { RUMPF: 230, BEIN: 231, FUSS: 233, ARM: 235, AUGE: 237, GLANZ: 238, MUND: 239, BLATT: 240, ZIPFEL: 241, RUCKSACK: 242, LAECHELN: 243, ENTENKOPF: 244, WALSCHWANZ: 245, KOPFPUTZ: 246 };

/** Weite eines ganzen Umlaufs (zwei Schritte) bei diesem Gang, für Größe 1; passend zu FIGUR in renderer.js */
SM.umlauf = g => 2 * .075 * g * (2 - g) / (.6 - .24 * g);
/** Gangphase weiterzählen: m.gang folgt weich dem Tempo, m.phaseG läuft mit der Strecke, damit die Füße nicht rutschen */
SM.laufen = (m, strecke, dt) => {
  if (!(dt > 0)) return; if (!(strecke < .4)) strecke = 0; // Sprünge zählen nicht als Weg
  const ziel = strecke > 1e-5 ? clamp(strecke / dt / m.s / 1.1, .22, 1) : 0; m.gang = mix(m.gang || 0, ziel, 1 - Math.exp(-dt * 10)); if (m.gang < .004) m.gang = 0;
  m.gangphase = ((m.gangphase || 0) + strecke / m.s * TAU / SM.umlauf(Math.max(ziel, m.gang, .22))) % TAU;
};

/** Blütenstiele: je Stiel [x, z, höhe], darauf zeichnet blüte() um den Ursprung; dazu ein Blatt am Stiel */
const stiele = (m, L, bluete, gruen = C.green2) => L.forEach(([x, z, h], i) => {
  const a = i * 2.2 + .6, q = [x * 1.15, h, z * 1.15]; m.sway = 0; m.rod([x, -.1, z], [x, .03, z], .008, .008, gruen, 0, 4, false); m.sway = 60; m.rod([x, .03, z], q, .008, .006, gruen, 0, 4, false);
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

/* ---------- Wer ist wer: feste Merkmale je Moosling ---------- */
SM.SCHALFARBEN = ['#ff6b62', '#3fa9a2', '#f0b344', '#5b84d6', '#a673d4', '#5fa862', '#f0874a', '#e87fa8'];
/* Merkmale, die nur manche haben, tragen eine Nummer in m.tag; was nicht passt, faltet FIGUR in renderer.js zusammen.
   16+: Blattform. 32+: Maske der Rucksackformen, 48+: Maske der Wangen. 64+: Kleidungsstück. 96+: Schal, dazu Bits für Streifen (1), Kante (2), Punkte (4) */
const MERKMAL = { BLATT: 16, RUCKSACK: 32, WANGEN: 48, KLEID: 64, SCHAL: 96 };
const KLEIDUNGSSTUECK = { koch: 0, stroh: 1, schirm: 2, brille: 3, schutz: 4, schuerze: 5, barett: 6, tuch: 7, sternhut: 8, hoerer: 9 };
/** Arbeitskleidung je Beruf: Stücke, Farbe der Kopfbedeckung, Farbe der Schürze; hub: so weit sitzt das Blatt höher */
SM.KLEIDUNG = [null,
  { id: 'teekueche', teile: ['tuch', 'schuerze'], hut: '#79b98a', rock: '#f3ead6' }, { id: 'backstube', teile: ['koch', 'schuerze'], rock: '#fbf6ec', hub: .066 },
  { id: 'schmiede', teile: ['schutz', 'schuerze'], rock: '#8a5b45' }, { id: 'toepferei', teile: ['tuch', 'schuerze'], hut: '#d98a63', rock: '#c9b49a' },
  { id: 'naehstube', teile: ['brille', 'schuerze'], rock: '#ecb3c8' }, { id: 'waschhaus', teile: ['tuch', 'schuerze'], hut: '#7fb2e0', rock: '#dcebf7' },
  { id: 'klangstube', teile: ['hoerer'] }, { id: 'lampionstube', teile: ['barett', 'schuerze'], hut: '#e2574f', rock: '#f6cf77', hub: .022 },
  { id: 'sternwarte', teile: ['sternhut', 'brille'], hub: .112 }, { id: 'muehle', teile: ['schirm', 'schuerze'], hut: '#f1e8d8', rock: '#e4d3b4', hub: .02 },
  { id: 'marktladen', teile: ['stroh', 'schuerze'], rock: '#e8685f', hub: .022 }, { id: 'gewaechshaus', teile: ['stroh', 'schuerze'], rock: '#6fae78', hub: .022 },
  { id: 'archiv', teile: ['barett', 'brille'], hut: '#5a5688', hub: .022 }, { id: 'rummelwerkstatt', teile: ['schirm', 'schuerze'], hut: '#3f5fae', rock: '#5b78c0', hub: .02 },
];
/** Aussehen, fest aus der Nummer gewürfelt */
SM.wesen = m => m.wesen ||= (() => { const w = (k, n) => Math.floor(hash(m.id, 700 + k) * n), i = Math.abs(m.id | 0), schal = (i * 3 + (i >> 3)) % 8; /* Blatt und Schal reihum, damit Nachbarn sich unterscheiden */ return { blatt: (i * 5 + Math.floor(i / 6) * 2) % 6, schal, muster: w(2, 4), sack: w(3, 4), wangen: w(4, 4), breit: w(5, 8), hoch: w(6, 8) }; })();
/** Merkmale als eine Zahl für das Vertexprogramm, siehe FIGUR; kleid: Nummer in SM.KLEIDUNG */
SM.wesenZahl = (w, kleid = 0) => w.blatt | w.schal << 3 | w.muster << 6 | w.sack << 8 | w.wangen << 10 | kleid << 12 | w.breit << 16 | w.hoch << 19 | 1 << 22;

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
  tree(m, nah) { // Wolkenbaum
    m.lathe(weich([[.12, -.06], [.078, .015], [.054, .1], [.043, .4], [.032, .62]], nah ? 2 : 1), nah ? 14 : 9, C.bark); m.sway = 90;
    m.schlauch([[0, .34, 0], [.06, .42, .02], [.13, .49, .04], [.17, .58, .05]], [.026, .023, .019, .016], C.bark, 0, nah ? 9 : 5);
    tint(m, () => m.krone([[0, .82, 0, .3, .9], [.21, .66, .06, .19, .98], [-.19, .68, .1, .2, 1.03], [.03, .66, -.2, .18, .9], [.06, 1.04, .03, .19, 1], [-.02, .7, .2, .15, .95]], C.white, nah ? { seg: 24, rings: 14, laub: 64, tief: .6 } : { seg: 16, rings: 9, tief: .6 }));
    m.sway = 0;
  },
  pine(m, nah) { // Etagenbaum: jede Etage ist ein Rock aus Ästen, die Spitzen hängen und tragen Nadelbüschel
    m.lathe(weich([[.1, -.05], [.06, .03], [.045, .12], [.035, .4]], nah ? 2 : 1), nah ? 14 : 8, C.bark); m.sway = 60;
    tint(m, () => { [[.31, .26, 9], [.25, .5, 8], [.18, .73, 7], [.1, .94, 6]].forEach(([r, y, z], e) => {
      const n = z * (nah ? 6 : 4), ver = e * .37, ho = .3 * (.75 + r * .8), Z = nah ? [[0, 1, .8], [.25, .82, .72], [.52, .53, .8], [.78, .26, .95], [.95, .085, 1.1], [1, .01, 1.17], [.9, -.02, .8], [.03, .34, .42]] : [[0, 1, .8], [.62, .4, .84], [1, .01, 1.17], [.9, -.015, .72], [.03, .34, .42]], u = Z.length - 2;
      const ort = (i, a) => { const [q, h] = Z[i], w = 2 * Math.abs(Math.cos(a * z / 2)) - 1.27, k = r * q * (1 + .1 * w * q * q + .02 * Math.sin(a * 2 + e * 2)); return [Math.cos(a) * k, y + ho * h - .055 * r * w * (q > .3 ? q * q : 0) * 2, Math.sin(a) * k]; }, dreh = p => [p[0] * Math.cos(ver) - p[2] * Math.sin(ver), p[1], p[0] * Math.sin(ver) + p[2] * Math.cos(ver)];
      const K = Z.map((q, i) => Array.from({ length: n }, (_, j) => { const a = TAU * j / n, w = 2 * Math.abs(Math.cos(a * z / 2)) - 1.27, auss = [Math.cos(a), 0, Math.sin(a)]; let N = [0, 1, 0]; if (i >= u) N = V.norm([auss[0] * .35, -1, auss[2] * .35]); else if (i) { N = V.norm(V.cross(V.sub(ort(i, a + .03), ort(i, a - .03)), V.sub(ort(Math.min(u - 1, i + 1), a), ort(i - 1, a)))); if (V.dot(N, [auss[0], .8, auss[2]]) < 0) N = V.mul(N, -1); N = V.norm(V.lerp(N, V.norm([auss[0] * .75, .62, auss[2] * .75]), .35)); } return { p: dreh(ort(i, a)), n: dreh(N), c: tone(C.white, q[2] * (.86 + e * .045) * (1 + .09 * w * q[0])) }; }));
      for (let i = 0; i <= u; i++) for (let j = 0; j < n; j++) { const A = K[i][j], B = K[i][(j + 1) % n], D = K[i + 1][(j + 1) % n], E = K[i + 1][j]; if (i) m.triC(A.p, B.p, D.p, A.n, B.n, D.n, A.c, B.c, D.c); m.triC(A.p, D.p, E.p, A.n, D.n, E.n, A.c, D.c, E.c); }
      const bueschel = (i, a, g, hell) => { const p = dreh(ort(i, a)), d = dreh([Math.cos(a), 0, Math.sin(a)]), s = [-d[2], 0, d[0]]; for (const u of [-.75, 0, .75]) { const f = V.norm([d[0] + s[0] * u, -.42 + Math.abs(u) * .2, d[2] + s[2] * u]), t = V.norm(V.cross([0, 1, 0], f)), c = tone(C.white, hell * (.86 + e * .045)), N = V.norm([d[0] * .5, .85, d[2] * .5]), w = V.mad(p, d, -g * .3); m.blatt(V.mad(w, t, g * .2), V.mad(w, f, g * (u ? 1.15 : 1.4)), V.mad(w, t, -g * .2), N, N, N, tone(c, .84), 0, c, tone(c, .84)); } };
      if (nah) for (let j = 0; j < z; j++) { const a = TAU * j / z; bueschel(5, a, .022 + r * .07, 1.2); bueschel(3, a + Math.PI / z, .026 + r * .075, 1.02); }
    }); });
    m.sway = 0;
  },
  shroom(m, nah) { // Leuchtpilz
    [[0, 0, .5, .23], [.2, .1, .28, .13], [-.13, .17, .2, .1]].forEach(([x, z, h, r], i) => {
      m.sway = 0; m.push([x, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]); const n = nah ? i ? 18 : 28 : i ? 12 : 20, g = nah ? 2 : 1;
      m.lathe(weich([[r * .42, -.14], [r * .25, h * .12], [r * .2, h * .5], [r * .24, h]], g), nah ? i ? 12 : 16 : i ? 8 : 10, C.cream); if (!i) m.lathe([[r * .22, h * .7], [r * .42, h * .66], [r * .22, h * .74]], nah ? 18 : 10, tone(C.cream, .94)); m.sway = 40;
      tint(m, () => { m.lathe([[r * .2, h - .01], [r * .92, h - .03]], n, tone(C.white, .7), MAT.GLOW); m.lathe(weich([[r * .92, h - .03], [r, h - .008], [r, h + .02], [r * .84, h + r * .4], [r * .45, h + r * .63], [0, h + r * .7]], g), n, C.white, MAT.GLOW); });
      for (let k = 0; k < 6; k++) { const a = k * 2.5, q = k % 2 ? .78 : .45, y = q > .6 ? .46 : .62; m.push([Math.cos(a) * r * q, h + r * y, Math.sin(a) * r * q], ...(() => { const Y = V.norm([Math.cos(a) * q, .8, Math.sin(a) * q]), X = V.tangent([1, .1, .2], Y); return [X, Y, V.cross(X, Y)]; })()).ball([0, -.012, 0], r * (.1 + (k % 3) * .025), C.cream, MAT.GLOW, { seg: nah ? 10 : 7, rings: nah ? 3 : 2, from: 0, sy: .6 }).pop(); }
      m.pop();
    }); m.sway = 0;
  },
  bush(m, nah) { tint(m, () => m.krone([[0, .07, 0, .14, .94], [.12, .05, .04, .1, .9], [-.09, .05, .08, .09, 1], [-.05, .05, -.09, .085, .9]], C.white, { ...(nah ? { seg: 24, rings: 13, laub: 40 } : { seg: 14, rings: 7 }), sy: .95, tief: .56, boden: -.04 })); },
  rock(m, nah) { // Findling: rund geschliffen, mit flachen Stellen und Dellen
    tint(m, () => { for (let k = 0; k < 3; k++) {
      const n = (nah ? [22, 15, 13] : [13, 9, 8])[k], e = (nah ? [11, 7, 6] : [6, 4, 4])[k], o = [[0, 0, 0], [.2, -.02, .08], [-.12, -.02, .17]][k], r = [.2, .11, .08][k], F = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4 + k * 1.3, h = -.1 + (i * .37 + k * .2) % .95; return [V.norm([Math.cos(a), h, Math.sin(a)]), .8 + hash(i, k, 5) * .14]; });
      const ort = (a, t) => { const d = [Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)]; let q = 1.02 + .03 * Math.sin(a * 2 + k) * Math.cos(t); for (const [f, w] of F) { const c = V.dot(d, f); if (c > .2) { const x = w / c, u = clamp(.5 + (x - q) / .1); q = x * (1 - u) + q * u - .05 * u * (1 - u); } } q *= r; return [o[0] + d[0] * q * 1.15, o[1] + d[1] * q * .85, o[2] + d[2] * q]; };
      const K = Array.from({ length: e + 1 }, (_, j) => Array.from({ length: n }, (_, i) => { const t = mix(-.7, 1.5707, j / e), a = TAU * (i + (j % 2) * .5) / n, p = ort(a, t), h = .06, s = V.norm(V.sub(p, o)); let N = j === e ? [0, 1, 0] : V.norm(V.cross(V.sub(ort(a, Math.min(1.57, t + h)), ort(a, t - h)), V.sub(ort(a + h, t), ort(a - h, t)))); if (V.dot(N, s) < 0) N = V.mul(N, -1); return { p, n: N, c: tone(C.white, mix(.66, 1.07, smooth(-.4, .9, N[1])) * mix(.86, 1, smooth(-.05, .08, p[1]))) }; }));
      for (let j = 0; j < e; j++) for (let i = 0; i < n; i++) { const g = (u, v) => K[u][(v + n) % n], s = j % 2, D = (A, B, E) => m.triC(A.p, B.p, E.p, A.n, B.n, E.n, A.c, B.c, E.c); if (j < e - 1) D(g(j, i), g(j + 1, i + s), g(j + 1, i + s - 1)); D(g(j, i), g(j, i + 1), g(j + 1, i + s)); }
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
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -.16 + i * .107, z = -.065 + j * .13; m.ball([x, .15, z], .043, [C.green, C.red, C.gold, C.green2][(i + j * 2) % 4], 0, { seg: 9, rings: 5 }); m.sway = 40; m.rod([x, .17, z], [x + .02, .235, z], .016, .002, C.green, 0, 6, false); m.sway = 0; }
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
    m.push([0, .03, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.lathe([[0, -.065], [.1, -.06], [.17, -.04], [.215, .005], [.24, .08], [.215, .085], [.18, .02], [0, .01]], 24, C.red, 0, { sz: 1.55 });
    m.lathe([[.243, .068], [.256, .08], [.254, .1], [.235, .11], [.21, .1], [.207, .08]], 24, C.cream, 0, { sz: 1.55 }); m.box([0, .06, .06], [.36, .02, .08], C.plank); m.rod([0, .02, -.26], [0, .34, -.26], .01, .01, C.bark); m.ball([0, .36, -.26], .035, C.warm, MAT.LAMP); m.pop();
  },
  lily(m) { m.lathe([[.13, .012], [.12, .022], [0, .015]], 9, C.green, 0, { a0: .35, a1: TAU - .1 }); tint(m, () => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.rod([0, .02, 0], [Math.cos(a) * .055, .08, Math.sin(a) * .055], .02, .002, C.white, 0, 5); } }); m.ball([0, .045, 0], .018, C.gold); },
  reed(m) {
    for (let i = 0; i < 5; i++) { const a = i * 2.4, r = .03 + i * .017, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .28 + hash(i, 1) * .18; m.sway = 0; m.rod([x, -.25, z], [x, 0, z], .009, .009, C.green2, 0, 5, false); m.sway = 80; m.rod([x, 0, z], [x * 1.4, h, z * 1.4], .009, .005, C.green2, 0, 5, false); m.push([x * 1.4, h - .025, z * 1.4], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[0, 0], [.016, .008], [.018, .045], [.015, .085], [.004, .095], [0, .125]], 7, hex('#8a5a48')).pop(); }
    for (let i = 0; i < 6; i++) { const a = i * 1.9 + 1, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2] * .011, 0, d[0] * .011], n = V.norm([d[0] * .5, 1, d[2] * .5]), b = V.mul(d, .05), k = [d[0] * .1, .2 + (i % 3) * .05, d[2] * .1], e = [d[0] * .19, .27 + (i % 3) * .07, d[2] * .19]; m.sway = 0; const A = [b[0] + s[0], -.2, b[2] + s[2]], B = [b[0] - s[0], -.2, b[2] - s[2]]; m.sway = 50; m.blatt(A, V.add(k, s), V.sub(k, s), n, n, n, tone(C.green2, .8)); m.blatt(A, V.sub(k, s), B, n, n, n, tone(C.green2, .8)); m.blatt(V.add(k, s), e, V.sub(k, s), n, n, n, C.green); } m.sway = 0;
  },
  flag(m) { m.rod([0, -.05, 0], [0, .7, 0], .014, .01, C.steel, 0, 6); m.sway = 110; tint(m, () => { const Q = [0, .3, .62, .88, 1].map((t, i, L) => { const h = i === 4 ? .02 : .115 * (1 - t * .8), z = Math.sin(t * 5) * .022, n = V.norm([-Math.cos(t * 5) * .36, 0, 1]); return [[t * .3, .575 + h, z], [t * .3, .575 - h, z], n]; }); for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const [a, b, n] = Q[i], [d, c, k] = Q[i + 1], N = V.mul(n, s), K = V.mul(k, s); m.triC(a, b, c, N, N, K, C.white, C.white, C.white); m.triC(a, c, d, N, K, K, C.white, C.white, C.white); } }); m.sway = 0; m.ball([0, .71, 0], .022, C.gold, MAT.METAL); },
  jetty(m) { // Stegstück, wenn ein Pfad über einen See führt
    for (let i = 0; i < 6; i++) m.box([0, .15, -.42 + i * .17], [.6, .045, .145], tone(C.plank, .92 + (i % 3) * .06)); for (const x of [-.27, .27]) { m.box([x, .11, 0], [.05, .05, 1.0], C.bark); for (const z of [-.34, .34]) m.rod([x, -.5, z], [x, .3, z], .03, .028, C.bark, 0, 7); }
  },
  /* Die Bewohner: Mooslinge. Blick nach +Z, rechts ist -X. m.sway trägt die Nummer aus TEIL (rechts, links = +1),
     m.level das Gewicht entlang des Teils: 0 am Gelenk, 255 am Ende. Die Gelenkpunkte stehen auch in FIGUR in renderer.js. */
  mossling(m) {
    const EX = [1, 0, 0], EY = [0, 1, 0], EZ = [0, 0, 1], AX = [EX, EY, EZ];
    const teil = (n, bau, gewicht) => { const von = m.v.length; m.sway = n; bau(); if (gewicht) for (let i = von; i < m.v.length; i += 13) m.v[i + 10] = Math.round(clamp(gewicht(m.v[i], m.v[i + 1], m.v[i + 2])) * 255); m.sway = 0; };
    const nur = (nr, bau) => { const t = m.tag; m.tag = nr; bau(); m.tag = t; };
    /** Schal: farbe(j, i) liefert die Musterbits je Fläche */
    const schal = (von, bits) => { for (let i = von, k = 0; i < m.v.length; i += 39, k++) { const b = MERKMAL.SCHAL + bits(k); for (let j = 0; j < 39; j += 13) m.v[i + j + 12] = b; } };
    // Umriss: Bauch, Hals unter dem Schal, großer runder Kopf. Die Naht liegt unter dem Schal, deshalb darf der Kopf feiner sein als der Bauch.
    const bauch = [[0, .036], [.05, .039], [.074, .051], [.0875, .07], [.09, .086], [.0875, .104], [.084, .128]];
    const K = [[.0845, .112], [.085, .124], [.093, .148], [.105, .18], [.106, .207], [.094, .241], [.067, .268], [.034, .283], [0, .287]], prof = [];
    K.forEach((b, i) => { prof.push(b); if (i < 1 || i > 6) return; const a = K[i - 1], c = K[i + 1], d = K[i + 2] || c; prof.push([0, 1].map(k => (9 * (b[k] + c[k]) - a[k] - d[k]) / 16)); });
    const radius = (y, P = y < .118 ? bauch : prof) => { let i = 1; while (i < P.length - 1 && P[i][1] < y) i++; const a = P[i - 1], b = P[i]; return mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); };
    /** Achsenkreuz auf der Haut, Z zeigt nach außen */
    const haut = (x, y, h, bau) => { const r = radius(y), w = Math.asin(x / r), c = Math.cos(w), t = Math.sin(w); m.push([x + t * h, y, c * r + c * h], [c, 0, -t], EY, [t, 0, c]); bau(); m.pop(); };
    /** flache Scheibe auf der Haut */
    const scheibe = (r, d, n, col, sz = 1, mat = 0) => m.push([0, 0, 0], EX, EZ, [0, -1, 0]).lathe([[r, -.0015], [r * .8, d * .7], [0, d]], n, col, mat, { sz }).pop();
    /** Kissenform: Kugel mit abgeflachten Seiten; e: 2 rund, 4 kastig */
    const kissen = (c, h, col, seg = 12, ringe = 6, e = 4) => {
      const pt = (i, j) => { const a = TAU * (i + .5) / seg, t = Math.PI * (j / ringe - .5), d = [Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)], l = d.reduce((q, x) => q + Math.abs(x) ** e, 0) ** (-1 / e); return [d.map((x, k) => c[k] + x * l * h[k]), V.norm(d.map((x, k) => Math.sign(x) * Math.abs(x * l) ** (e - 1) / h[k]))]; };
      for (let j = 0; j < ringe; j++) for (let i = 0; i < seg; i++) { const [a, b, e, f] = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]; m.tri(a[0], b[0], e[0], a[1], b[1], e[1], col); m.tri(a[0], e[0], f[0], a[1], e[1], f[1], col); }
    };
    const drehteil = (P, seg, col, mat = 0, o = [0, 0, 0]) => m.push(o, ...AX).lathe(P, seg, col, mat).pop();

    teil(TEIL.RUMPF, () => {
      tint(m, () => { m.lathe(bauch, 24, C.white); m.lathe(prof, 36, C.white); });
      { const von = m.v.length, S = 30; m.push([0, .126, 0], ...AX).torus(.082, .0165, C.white, 0, S, 6).pop(); schal(von, k => { const i = Math.floor(k / 12), j = Math.floor(k / 2) % 6; return (i % 5 < 2 ? 1 : 0) | (j === 1 || j === 4 ? 2 : 0) | (j === (i % 2 ? 0 : 5) ? 4 : 0); }); }
      const rosa = hex('#f796ab');
      for (const s of [-1, 1]) {
        nur(MERKMAL.WANGEN + 3, () => haut(s * .068, .1685, .0002, () => scheibe(.0175, .004, 14, rosa, .68)));
        nur(MERKMAL.WANGEN + 4, () => haut(s * .067, .1675, .0002, () => scheibe(.0155, .0042, 14, hex('#ff9c86'))));
        nur(MERKMAL.WANGEN + 8, () => haut(s * .066, .169, .0002, () => { for (const q of [-1, 1]) m.push([q * .0052, .002, 0], [.8, q * .6, 0], [-q * .6, .8, 0], EZ).push([0, 0, 0], EX, EZ, [0, -1, 0]).lathe([[.0085, -.0015], [.007, .0022], [0, .0032]], 10, rosa, 0, { sz: 1.35 }).pop().pop(); }));
        nur(MERKMAL.WANGEN + 6, () => { for (const [x, y] of [[.052, .1755], [.066, .1795], [.0585, .1835]]) haut(s * x, y, .0012, () => scheibe(.0027, .0012, 7, hex('#a8674f'))); });
      }
      nur(MERKMAL.KLEID + KLEIDUNGSSTUECK.schuerze, () => { // Latz und Rock mit Tasche, hinten gebunden
        const P = (a, y, h) => { const r = radius(y) + h; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, N = a => [Math.sin(a), 0, Math.cos(a)], Y = [.051, .07, .086, .104, .116], W = j => j < 2 ? 1.2 : .72;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) { const w0 = W(j), w1 = w0, f = k => k / 5 - 1, a = f(i), b = f(i + 1); m.quad(P(a * w0, Y[j], .0065), P(b * w0, Y[j], .0065), P(b * w1, Y[j + 1], .0065), P(a * w1, Y[j + 1], .0065), N((a + b) / 2 * w0), C.white); }
        for (let i = 0; i < 6; i++) { const a = -.36 + i * .12, b = a + .12; m.quad(P(a, .057, .0115), P(b, .057, .0115), P(b, .078, .0115), P(a, .078, .0115), N((a + b) / 2), tone(C.white, .84)); }
        m.lathe([[.0925, .0825], [.097, .086], [.0925, .0895]], 24, tone(C.white, .84));
      });
    });
    for (const s of [-1, 1]) {
      haut(s * .042, .197, -.003, () => {
        teil(TEIL.AUGE, () => m.push([0, 0, 0], EX, EZ, [0, -1, 0]).lathe([[.0178, 0], [.0163, .0045], [.0112, .0082], [.005, .0101], [0, .0105]], 18, C.dark, MAT.METAL, { sz: 1.32 }).pop());
        teil(TEIL.GLANZ, () => { for (const [x, y, z, r, k, h] of [[-.0052, .0085, .0104, .0056, 12, .74], [.0055, -.0085, .0098, .0028, 7, .62]]) m.push([x, y, z], EX, V.norm([x * .55, y * .35, .009]), [0, -1, 0]).lathe([[r, 0], [0, .0012]], k, tone(C.white, h), MAT.LAMP).pop(); });
      });
    }
    teil(TEIL.LAECHELN, () => {
      haut(0, .1795, .0002, () => m.push([0, 0, 0], EX, EZ, [0, -1, 0]).torus(.0125, .0021, C.dark, 0, 10, 4, .3, Math.PI - .3).pop());
      for (const s of [-1, 1]) haut(s * .012, .1757, .0004, () => m.ball([0, 0, 0], .0023, C.dark, 0, { seg: 5, rings: 2 }));
    });
    // Offener Mund: oben gerade, unten rund, mit Zunge
    teil(TEIL.MUND, () => haut(0, .1755, .0012, () => {
      const bogen = (r, h, y, z, col, k) => { const p = Array.from({ length: k + 1 }, (_, i) => { const a = Math.PI * i / k; return [Math.cos(a) * r, y - Math.sin(a) * h, z - Math.cos(a) ** 2 * .0006]; }); for (let i = 0; i < k; i++) m.tri([0, y + .0012, z + .001], p[i], p[i + 1], EZ, EZ, EZ, col); };
      bogen(.0145, .0165, 0, 0, hex('#64283f'), 14); bogen(-.0085, -.0065, -.0155, .0008, hex('#f07f8e'), 8);
    }));

    [-1, 1].forEach((s, li) => {
      teil(TEIL.BEIN + li, () => tint(m, () => m.rod([s * .04, .024, 0], [s * .04, .066, 0], .0195, .024, tone(C.white, .92), 0, 10, false)), (x, y) => (.066 - y) / .042);
      teil(TEIL.FUSS + li, () => { // Stiefelchen, leicht nach außen gedreht
        m.push([s * .041, 0, 0], [.98, 0, -s * .2], EY, [s * .2, 0, .98]);
        m.push([0, 0, .012], ...AX).lathe([[0, .001], [.025, .001], [.0285, .006], [.028, .017], [.021, .028], [.01, .034], [0, .035]], 12, [C.dark, C.dark, C.bark, C.bark, C.bark, C.bark], 0, { sz: 1.38 }).pop();
        m.lathe([[.019, .025], [.0255, .028], [.026, .037], [.02, .042]], 10, C.cream); m.pop();
      });
      teil(TEIL.ARM + li, () => { // hängt senkrecht an der Schulter, unten der Fäustling
        m.push([s * .083, .109, 0], ...AX); tint(m, () => { const c = tone(C.white, .95);
          m.lathe([[0, -.09], [.013, -.0865], [.0205, -.074], [.0185, -.061], [.0148, -.051], [.0165, -.032], [.018, -.01], [.012, .009], [0, .014]], 10, c); m.ball([-s * .006, -.066, .019], .0085, c, 0, { seg: 6, rings: 3, sy: 1.25 }); }); m.pop();
      }, (x, y) => smooth(.088, .064, y));
    });

    /* ----- Was oben wächst: sechs Formen ----- */
    teil(TEIL.BLATT, () => {
      const B = MERKMAL.BLATT, hell = tone(C.green, 1.1), blattP = l => [[.004, 0], [.015, .013], [.0225, .029], [.0238, .045], [.0195, .062], [.0105, .077], [0, .088]].map(([r, y]) => [r * l, y * l]);
      const stiel = (nr, h, dick = 1) => nur(B + nr, () => { m.rod([0, .28, 0], [.004, .28 + h * .55, -.002], .0065 * dick, .0052 * dick, C.green2, 0, 6, false); m.rod([.004, .279 + h * .55, -.002], [.007, .28 + h, 0], .0052 * dick, .0045 * dick, C.green2, 0, 6, false); });
      const paar = (y, l, dreh) => { for (const s of [-1, 1]) m.push([.006, y, 0], [Math.cos(dreh), 0, Math.sin(dreh)], EY, [-Math.sin(dreh), 0, Math.cos(dreh)]).push([0, 0, 0], [s * .6, -.8, 0], [s * .8, .6, 0], [0, 0, s]).lathe(blattP(l), 7, s < 0 ? C.green : hell, 0, { sx: .3 }).pop().pop(); };
      stiel(0, .065); nur(B, () => paar(.343, 1, 0)); // Trieb
      stiel(1, .085); nur(B + 1, () => { paar(.325, .8, .25); paar(.36, .62, 1.75); }); // Doppelblatt
      stiel(2, .06, 1.25); nur(B + 2, () => { drehteil([[0, -.004], [.02, .006], [.027, .024], [.022, .046], [.009, .064], [0, .07]], 12, hex('#f4a3bd'), 0, [.007, .336, 0]); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4, c = Math.cos(a), t = Math.sin(a); m.push([.007 + c * .013, .335, t * .013], [-t, 0, c], [c * .42, .907, t * .42], [-c * .907, .42, -t * .907]).lathe([[0, 0], [.011, .012], [.009, .028], [0, .042]], 5, C.green, 0, { sz: .3 }).pop(); } }); // Knospe
      stiel(3, .062, 1.1); nur(B + 3, () => m.push([.007, .346, .002], EX, [0, .85, .527], [0, -.527, .85]) && (() => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6, c = Math.cos(a), t = Math.sin(a); m.push([c * .026, 0, t * .026], [c, .12, t], [-c * .12, .99, -t * .12], [-t, 0, c]).ball([0, 0, 0], .0165, [C.cream, hex('#fbd9e4')][i % 2], 0, { seg: 8, rings: 3, sy: .34, sx: 1.35 }).pop(); } m.ball([0, .003, 0], .0135, C.gold, 0, { seg: 10, rings: 5, sy: .75 }); m.pop(); })()); // Blüte
      nur(B + 4, () => { for (const [phi, l, z] of [[0, 1, .012], [.62, .84, -.01], [-.62, .84, -.01]]) { // Farn: drei gefiederte Wedel als Fächer
        const W = u => { const w = phi * (1 + .55 * u), h = .112 * l * u; return [Math.sin(w) * h, .278 + Math.cos(w) * h, z * u + Math.sign(z) * .02 * u * u * l]; };
        for (let i = 0; i < 7; i++) { const p = W(i / 7), r = W((i + 1) / 7), T = V.norm(V.sub(r, p)), q = V.norm(V.cross(T, EZ)), N0 = V.norm([0, .45, 1]); if (i < 6) m.rod(p, r, .0036 - i * .0004, .0032 - i * .0004, C.green2, 0, 4, false); if (i) for (const s of [-1, 1]) { const w = .036 * l * Math.sin(Math.PI * (.32 + .6 * i / 7)), e = V.add(p, V.add(V.mul(q, s * w), V.mul(T, .021 * l))); m.blatt(p, r, e, N0, N0, N0, C.green, 0, C.green, hell); } }
      } });
      stiel(5, .045, 1.3); nur(B + 5, () => { drehteil([[.005, .314], [.012, .316], [.036, .323], [.037, .329], [.031, .345], [.018, .357], [0, .361]], 16, hex('#e8655c'), 0, [.006, 0, 0]); for (const [a, r, y] of [[.4, .024, .351], [2.3, .026, .349], [4.2, .022, .353], [5.4, .006, .36]]) m.ball([.006 + Math.cos(a) * r, y, Math.sin(a) * r], .0058, C.cream, 0, { seg: 7, rings: 3, sy: .6 }); drehteil([[.012, .3], [.0085, .32]], 8, C.cream, 0, [.005, 0, 0]); }); // Pilzchen
    }, (x, y) => (y - .28) / .1);

    teil(TEIL.ZIPFEL, () => { // Schalknoten hinten links mit zwei Enden
      const o = V.norm([.8, 0, -.6]), t = [o[2], 0, -o[0]]; m.push([.074, .126, -.056], t, EY, V.cross(t, EY)); const von = m.v.length;
      m.ball([0, 0, 0], .0165, C.white, 0, { seg: 9, rings: 4, sy: .85 }); schal(von, () => 0);
      for (const [x, l, k] of [[-.006, .08, .012], [.009, .06, .006]]) { const v = m.v.length; m.push([x, -.004, V.dot(V.cross(t, EY), o) * k], ...AX).lathe([[0, -l], [.0135, -l], [.0145, -l + .012], [.014, -l + .022], [.0125, -l * .45], [.006, 0]], 8, C.white, 0, { sz: .32 }).pop(); schal(v, i => { const y = (m.v[v + i * 39 + 1] + m.v[v + i * 39 + 14] + m.v[v + i * 39 + 27]) / 3 - .126 + .004 + l; return (y > .010 && y < .021 ? 5 : 0) | (y < .008 ? 2 : 0); }); }
      m.pop();
    }, (x, y) => (.124 - y) / .08);

    /* ----- Rucksäcke: Ranzen mit Deckenrolle, Weidenkorb, Schneckenhaus, Tornister ----- */
    teil(TEIL.RUCKSACK, () => {
      const R = MERKMAL.RUCKSACK, holz = hex('#c08a5a');
      nur(R + 1, () => {
        kissen([0, .083, -.1], [.046, .038, .026], C.gold, 18, 5); kissen([0, .1, -.105], [.0475, .023, .0262], tone(C.gold, .84), 18, 4);
        m.ball([0, .081, -.1305], .0062, C.bark, 0, { seg: 8, rings: 3 }); m.rod([-.052, .1345, -.107], [.052, .1345, -.107], .0145, .0145, hex('#6fb3b0'), 0, 14); for (const s of [-1, 1]) { m.rod([s * .052, .1345, -.107], [s * .0525, .1345, -.107], .009, .009, tone(hex('#6fb3b0'), .7), 0, 7); m.rod([s * .026 - .004, .1345, -.107], [s * .026 + .004, .1345, -.107], .0156, .0156, C.bark, 0, 14, false); }
      });
      nur(R + 2, () => { // Korb mit Äpfeln
        drehteil([[0, .042], [.028, .043], [.034, .062], [.0365, .083], [.0405, .104], [.044, .11], [.038, .114], [.035, .104]], 18, [holz, holz, tone(holz, 1.14), holz, tone(holz, .8), tone(holz, .8), tone(holz, .6)], 0, [0, 0, -.112]); for (const [x, z, c] of [[-.015, -.004, C.red], [.016, -.007, C.green], [0, .014, C.gold]]) m.ball([x, .113, -.112 + z], .0165, c, 0, { seg: 9, rings: 4, from: -.3 });
      });
      nur(R + 4, () => { // Schneckenhaus
        const a = hex('#e6b98c'), b = hex('#c98a68'); for (const [x, r, c, d] of [[0, .046, a, .026], [.0, .031, b, .032], [.002, .018, a, .037]]) m.push([x, .096 - (.046 - r) * .25, -.106], EX, [0, 0, -1], EY).lathe([[r, -.008], [r * 1.02, d * .3], [r * .7, d * .85], [0, d]], 18, c).pop();
      });
      nur(R + 8, () => { // Tornister
        const b = hex('#6d8fb5'); kissen([0, .087, -.1], [.04, .042, .024], b, 18, 5, 6); kissen([0, .066, -.118], [.028, .0165, .014], tone(b, .84), 12, 4); for (const x of [-.017, .017]) { m.box([x, .1, -.124], [.008, .036, .004], C.cream, 0, .002); m.ball([x, .084, -.126], .005, C.gold, MAT.METAL, { seg: 7, rings: 3 }); } m.push([0, .13, -.1], EX, [0, 0, 1], [0, -1, 0]).torus(.013, .0032, C.bark, 0, 10, 5, Math.PI, TAU).pop();
      });
    });

    /* ----- Arbeitskleidung am Kopf ----- */
    teil(TEIL.KOPFPUTZ, () => {
      const H = (n, bau) => nur(MERKMAL.KLEID + KLEIDUNGSSTUECK[n], bau), stroh = hex('#efcf86'), w = C.white;
      H('koch', () => { drehteil([[.0935, .237], [.0965, .243], [.0955, .272]], 22, tone(w, .9)); drehteil([[.09, .268], [.114, .282], [.122, .303], [.113, .327], [.082, .343], [.04, .349], [0, .35]], 22, w); });
      H('stroh', () => { drehteil([[.092, .241], [.15, .234], [.1545, .2375], [.15, .241], [.1, .25]], 24, [tone(stroh, .8), tone(stroh, .9), stroh, stroh]); drehteil([[.1025, .249], [.1, .264]], 24, hex('#d9584f')); drehteil([[.098, .263], [.09, .286], [.066, .302], [0, .306]], 20, stroh); });
      H('schirm', () => { drehteil([[.0965, .236], [.1, .24], [.0995, .254]], 22, tone(w, .72)); drehteil([[.0995, .253], [.114, .272], [.111, .286], [.08, .299], [.035, .303], [0, .303]], 22, w); m.push([0, .243, .082], EX, [0, .95, .3], [0, -.3, .95]).ball([0, 0, 0], .062, C.dark, 0, { seg: 14, rings: 4, sy: .13, sz: .82 }).pop(); m.push([0, .259, .101], EX, EZ, [0, -1, 0]).lathe([[.011, 0], [0, .005]], 8, C.gold, MAT.METAL).pop(); });
      H('barett', () => { drehteil([[.0935, .234], [.0985, .238], [.097, .264]], 20, tone(w, .72)); m.push([-.008, .262, -.004], [.99, .14, 0], [-.14, .99, 0], EZ).lathe([[.086, -.024], [.118, -.008], [.12, .004], [.1, .02], [.055, .031], [0, .034]], 22, w).pop(); });
      H('tuch', () => { const r = y => radius(y) + .0035; drehteil([[r(.227) - .003, .226], [r(.229), .229], [r(.243), .243], [r(.257), .257], [r(.259) - .003, .26]], 24, w); m.push([-.04, .246, .083], [.89, 0, .45], EY, [-.45, 0, .89]); m.ball([0, 0, .002], .0085, tone(w, .85), 0, { seg: 8, rings: 4 }); for (const s of [-1, 1]) m.push([s * .006, .003, .002], [.5, s * .86, 0], [-s * .86, .5, 0], EZ).push([0, 0, 0], [0, -s, 0], [s, 0, 0], EZ).lathe([[.003, 0], [.0115, .016], [.012, .024], [0, .03]], 8, w, 0, { sz: .45 }).pop().pop(); m.pop(); });
      H('sternhut', () => { const n = hex('#4a4a9a'); drehteil([[.092, .24], [.134, .234], [.138, .2375], [.134, .241], [.097, .252]], 22, tone(n, .85)); drehteil([[.097, .251], [.0955, .262]], 22, C.gold); drehteil([[.0955, .262], [.076, .3], [.05, .348], [.026, .388], [.008, .402], [0, .403]], 18, n); for (const [a, y, r] of [[.2, .285, .012], [1.5, .3, .009], [-1.1, .297, .01], [.55, .34, .008], [2.8, .29, .012], [3.9, .325, .009], [-.4, .325, .007]]) { const R = mix(.0955, .026, (y - .262) / .126) + .002, d = V.norm([Math.sin(a), .5, Math.cos(a)]), X = [Math.cos(a), 0, -Math.sin(a)]; m.push([Math.sin(a) * R, y, Math.cos(a) * R], X, V.cross(d, X), d); const P = Array.from({ length: 10 }, (_, i) => { const w = i * TAU / 10 + Math.PI / 2; return [Math.cos(w) * r * (i % 2 ? .45 : 1), Math.sin(w) * r * (i % 2 ? .45 : 1)]; }); m.plate(P, .001, .001, C.gold, MAT.GLOW); m.pop(); } });
      H('hoerer', () => { m.push([0, .2, -.004], EX, [0, 0, 1], [0, -1, 0]).torus(.1115, .0065, hex('#4d4a78'), 0, 16, 5, Math.PI, TAU).pop(); for (const s of [-1, 1]) m.push([s * .1, .2, -.004], [0, 0, s], [s, 0, 0], EY).lathe([[.031, -.004], [.032, .008], [.024, .012]], 14, C.dark).lathe([[.025, .011], [.0245, .02], [.016, .025], [0, .026]], 14, C.red).pop(); });
      H('brille', () => { const g = hex('#d9a441'); for (const s of [-1, 1]) { haut(s * .043, .197, .0115, () => m.push([0, 0, 0], EX, EZ, [0, -1, 0]).torus(.0255, .0024, g, MAT.METAL, 18, 4).pop()); m.rod([s * .067, .2, .092], [s * .108, .204, .02], .0022, .0022, g, MAT.METAL, 5, false); } m.push([0, .1985, .1165], EX, EZ, [0, -1, 0]).torus(.0185, .0022, g, MAT.METAL, 8, 5, Math.PI + .35, TAU - .35).pop(); });
      H('schutz', () => { drehteil([[.0935, .235], [.099, .238], [.0955, .251], [.0885, .254]], 22, C.bark); for (const s of [-1, 1]) m.push([s * .034, .249, .086], [.93, 0, -s * .36], V.norm([s * .36 * .94, .34, .93 * .94]), V.cross([.93, 0, -s * .36], V.norm([s * .36 * .94, .34, .93 * .94]))).lathe([[.029, -.008], [.03, .012], [.024, .016]], 16, C.gold, MAT.METAL).lathe([[.0245, .013], [.015, .018], [0, .02]], 16, hex('#8ad8e8'), MAT.METAL).pop(); });
    });
  },
  ship(m) { // kleiner Frachter „Hummel“
    m.push([0, .3, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]);
    m.lathe([[.1, -.42], [.19, -.36], [.27, -.12], [.27, .12], [.18, .36], [.07, .47], [0, .48]], 16, [C.dark, C.gold, C.cream, C.gold, C.cream, C.cream]); m.pop();
    m.ball([0, .44, .17], .15, C.cyan, MAT.METAL, { sy: .8, sz: 1.35 });
    for (const s of [-1, 1]) { m.box([s * .33, .3, -.06], [.24, .035, .22], C.red); m.rod([s * .47, .3, -.23], [s * .47, .3, .13], .065, .05, C.cream, 0, 10); m.ball([s * .47, .3, -.24], .05, C.cyan, MAT.LAMP); m.rod([s * .16, .2, .1], [s * .21, .02, .12], .018, .018, C.dark); m.ball([s * .21, .02, .12], .04, C.dark, 0, { sy: .5 }); }
    m.rod([0, .2, -.2], [0, .02, -.22], .018, .018, C.dark); m.ball([0, .02, -.22], .04, C.dark, 0, { sy: .5 }); m.box([0, .55, -.28], [.035, .2, .16], C.red); m.ball([0, .3, -.42], .085, C.cyan, MAT.LAMP);
  },
  cloud(m) { [[0, 0, 0, .5], [.5, -.06, .06, .36], [-.48, -.08, 0, .34], [.2, .16, -.2, .32], [-.2, .1, .22, .33], [.85, -.13, 0, .2], [-.8, -.14, .05, .2]].forEach(b => m.ball(b.slice(0, 3), b[3], C.white, 0, { seg: 15, rings: 8, sy: .72 })); },
  puff(m) { m.ball([0, 0, 0], .1, C.white, MAT.PUFF, { seg: 20, rings: 12 }); },
  spark(m) { // Sternchen mit sechs Zacken
    const A = [[0, .055, 0], [0, -.055, 0], [.036, 0, 0], [-.036, 0, 0], [0, 0, .036], [0, 0, -.036]], k = .0095;
    tint(m, () => { for (const a of A) { const d = a.findIndex(x => x), u = [0, 0, 0], v = [0, 0, 0]; u[(d + 1) % 3] = k; v[(d + 2) % 3] = k; const R = [V.add(u, v), V.sub(v, u), V.mul(V.add(u, v), -1), V.sub(u, v)]; for (let i = 0; i < 4; i++) { const p = R[i], q = R[(i + 1) % 4], n = V.norm(V.add(V.add(p, q), V.mul(a, .2))); m.tri(a, p, q, n, n, n, C.white, MAT.LAMP); } } });
  },
  heart(m) { // rundum gewölbt
    const n = 28, ringe = 4, pt = (i, j, s) => { const a = TAU * i / n, q = Math.sin(Math.PI / 2 * j / ringe), z = Math.cos(Math.PI / 2 * j / ringe), f = t => [16 * Math.sin(t) ** 3 * .0049, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * .0049 + .012], [x, y] = f(a), [x1, y1] = f(a + .03), [x0, y0] = f(a - .03), l = Math.hypot(x1 - x0, y1 - y0) || 1; return [[x * q, y * q + .01 * (1 - q), s * z * .04], V.norm([-(y1 - y0) / l * q, (x1 - x0) / l * q, s * z * 1.1 + 1e-4])]; };
    for (const s of [-1, 1]) for (let j = 0; j < ringe; j++) for (let i = 0; i < n; i++) { const [a, b, c, d] = [pt(i, j, s), pt(i + 1, j, s), pt(i + 1, j + 1, s), pt(i, j + 1, s)]; m.tri(a[0], b[0], c[0], a[1], b[1], c[1], C.pink, MAT.GLOW); m.tri(a[0], c[0], d[0], a[1], c[1], d[1], C.pink, MAT.GLOW); }
  },
};

/* Feinere Fassungen von Bewegtmodellen, die nature.js anlegt; buildProps in renderer.js nimmt sie zuerst */
{
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], glatt = (K, i, t) => { const q = j => K[clamp(j, 0, K.length - 1)], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
  /** Körper längs Z aus Ringen [z, Breite, Höhe, y]; farbe(j, z) je Längsstreifen, j zählt ab rechts über oben */
  const rumpf = (m, K, seg, farbe) => {
    const R = []; for (let i = 0; i < K.length - 1; i++) R.push(K[i], glatt(K, i, .5)); R.push(K[K.length - 1]);
    const ort = (i, j) => { const r = R[clamp(i, 0, R.length - 1)], a = TAU * j / seg; return [Math.cos(a) * Math.max(0, r[1]), r[3] + Math.sin(a) * Math.max(0, r[2]), r[0]]; };
    const nor = (i, j) => { const a = TAU * j / seg, r = R[i], t = V.sub(ort(i + 1, j), ort(i - 1, j)), u = [-Math.sin(a) * Math.max(.001, r[1]), Math.cos(a) * Math.max(.001, r[2]), 0]; return r[1] < .002 ? [0, 0, i ? 1 : -1] : V.norm(V.cross(u, t)); };
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const f = farbe(j, (R[i][0] + R[i + 1][0]) / 2), P = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(q => [ort(...q), nor(...q)]); m.tri(P[0][0], P[1][0], P[2][0], P[0][1], P[1][1], P[2][1], f); m.tri(P[0][0], P[2][0], P[3][0], P[0][1], P[2][1], P[3][1], f); }
  };
  const auge = (m, p, aus, r) => { const Y = V.norm(aus), X = V.tangent([0, 1, 0], Y), Z = V.cross(X, Y); m.push(p, X, Y, Z).lathe([[r, 0], [r * .8, r * .38], [0, r * .6]], 12, C.dark, MAT.METAL); m.push([r * .3, r * .53, r * .22], ...AX).lathe([[r * .3, 0], [0, r * .08]], 8, tone(C.white, .74), MAT.LAMP).pop().pop(); };
  const teil = (m, n, bau, w) => { const von = m.v.length; bau(); for (let i = von; i < m.v.length; i += 13) { m.v[i + 11] = n; m.v[i + 10] = w ? Math.round(255 * clamp(w(m.v[i], m.v[i + 1], m.v[i + 2]))) : 0; } };
  const rad = (m, x, y, z, s) => m.push([x, y, z], [0, 0, 1], [s, 0, 0], [0, s, 0]).lathe([[0, -.016], [.046, -.016], [.052, -.009], [.052, .009], [.045, .016], [.034, .016]], 16, C.dark).lathe([[.034, .016], [.03, .012], [.013, .012]], 16, C.cream).lathe([[.013, .012], [.011, .021], [0, .023]], 10, C.gold).pop();
  SM.FEIN = {
    duck(m) {
      const w = C.white, gelb = hex('#f7b34d');
      rumpf(m, [[-.172, 0, 0, .122], [-.145, .02, .014, .108], [-.1, .056, .042, .066], [-.03, .082, .062, .042], [.04, .08, .064, .038], [.095, .052, .046, .046], [.118, 0, 0, .05]], 14, () => w);
      for (const s of [-1, 1]) m.push([s * .074, .06, -.025], [.97, s * .22, 0], [-s * .22, .95, .22], [0, -.22, .97]).ball([0, 0, 0], .045, tone(w, .93), 0, { seg: 9, rings: 5, sx: .32, sy: .72, sz: 1.45 }).pop();
      teil(m, TEIL.ENTENKOPF, () => {
        m.rod([0, .06, .065], [0, .125, .082], .044, .036, w, 0, 10, false); m.ball([0, .146, .086], .05, w, 0, { seg: 14, rings: 8, sy: .96 });
        m.push([0, .139, .133], ...AX).ball([0, 0, 0], .021, gelb, 0, { seg: 10, rings: 5, sy: .42, sz: 1.5 }).pop(); m.ball([0, .132, .131], .017, tone(gelb, .86), 0, { seg: 8, rings: 4, sy: .4, sz: 1.3 });
        for (const s of [-1, 1]) { auge(m, [s * .0365, .157, .116], [s * .72, .16, .66], .0095); m.push([s * .0385, .139, .1145], [.66, 0, -s * .75], [s * .75, 0, .66], [0, -1, 0]).lathe([[.0085, 0], [0, .0018]], 8, C.pink).pop(); }
      });
    },
    whale(m) { // Mondwal
      const b = hex('#6f86c9'), c = C.cream, K = [[-1.04, .035, .03, .235], [-.9, .07, .06, .19], [-.7, .14, .12, .1], [-.45, .25, .21, .03], [-.15, .365, .3, 0], [.15, .42, .345, -.01], [.4, .395, .33, -.01], [.58, .3, .255, -.02], [.69, .17, .15, -.03], [.73, 0, 0, -.035]];
      teil(m, TEIL.WALSCHWANZ, () => {
        rumpf(m, K, 24, (j, z) => j >= 13 && j <= 22 && z > -.6 ? tone(c, j % 2 ? 1 : .93) : b);
        for (const s of [-1, 1]) {
          m.push([0, .235, -1.0], [s * .86, .12, -.5], [-s * .12, .99, .03], [.5, 0, s * .86]).ball([.17, 0, 0], .19, b, 0, { sy: .16, sz: .5, seg: 12, rings: 6 }).pop();
          m.push([s * .36, -.14, .2], [s * .8, -.52, -.3], [s * .5, .85, 0], [0, 0, s]).ball([.14, 0, 0], .18, tone(b, .94), 0, { sy: .16, sz: .52, seg: 12, rings: 6 }).pop();
          auge(m, [s * .352, .045, .475], [s * .82, .12, .5], .036); m.push([s * .345, -.045, .5], [.6, 0, -s * .8], [s * .8, -.1, .6], [0, -1, 0]).lathe([[.034, -.004], [.026, .004], [0, .007]], 12, C.pink, 0, { sz: .6 }).pop();
        }
        for (const [x, y, z] of [[.12, .284, -.12], [-.13, .311, .22], [-.1, .27, -.27], [.17, .29, .27], [.03, .215, -.43]]) m.ball([x, y, z], .035, C.cyan, MAT.GLOW, { sy: .35, seg: 10, rings: 4 }); m.push([0, .337, .12], ...AX).torus(.026, .009, tone(b, .75), 0, 12, 5).pop();
      }, (x, y, z) => (-z - .1) / 1.1);
    },
    tram(m) { // Mondbahn
      tint(m, () => { m.box([0, .185, 0], [.24, .19, .4], C.white, 0, .035); m.box([0, .115, .205], [.2, .075, .09], C.white, 0, .025); });
      m.box([0, .099, 0], [.246, .024, .37], C.cream, 0, .008); m.box([0, .222, 0], [.247, .084, .31], C.dark, 0, .01);
      m.box([0, .29, 0], [.262, .022, .43], C.cream, 0, .011); m.box([0, .31, 0], [.2, .028, .36], C.cream, 0, .014);
      m.tag = 9; for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) m.push([s * .124, .222, i * .1], [0, 0, -s], [0, 1, 0], [s, 0, 0]).plate(pillShape(.078, .066, 0, 12), 0, .002, C.warm, MAT.WINDOW).pop();
      for (const s of [-1, 1]) m.push([0, .225, s * .1995], [s, 0, 0], [0, 1, 0], [0, 0, s]).plate(pillShape(.15, .07, 0, 12), 0, .003, C.warm, MAT.WINDOW).pop(); m.tag = 128;
      m.push([0, .315, .13], ...AX).lathe([[.034, 0], [.03, .05], [.036, .08], [.05, .1], [.044, .108], [.034, .1], [0, .09]], 14, C.dark).pop();
      m.push([0, .125, .25], AX[0], AX[2], [0, -1, 0]).lathe([[.036, -.01], [.04, .004], [.034, .01], [.03, .008]], 14, C.gold, MAT.METAL).lathe([[.03, .007], [.02, .016], [0, .02]], 14, C.warm, MAT.LAMP).pop();
      m.box([0, .068, .235], [.19, .022, .03], C.dark, 0, .008); m.rod([0, .07, -.19], [0, .07, -.27], .009, .009, C.dark, 0, 7);
      for (const s of [-1, 1]) for (const z of [-.12, .12]) rad(m, s * .1, .057, z, s);
    },
    wagon(m) {
      tint(m, () => { m.box([0, .135, 0], [.23, .1, .34], C.white, 0, .02); }); m.box([0, .185, 0], [.25, .02, .36], C.cream, 0, .009); m.box([0, .189, 0], [.2, .02, .31], C.soil, 0, .004); m.box([0, .087, 0], [.2, .02, .36], C.dark, 0, .008);
      for (const s of [-1, 1]) { for (const z of [-.1, 0, .1]) m.box([s * .116, .135, z], [.008, .085, .018], C.cream, 0, .003); for (const z of [-.1, .1]) rad(m, s * .1, .057, z, s); m.rod([0, .07, s * .17], [0, .07, s * .245], .009, .009, C.dark, 0, 7); }
      [[-.05, .08, C.gold], [.05, .06, C.green], [0, -.02, C.red], [-.055, -.09, C.cyan], [.055, -.095, C.gold], [.06, -.015, C.pink], [-.06, .0, C.red]].forEach(([x, z, c], i) => { const y = .212 + (i % 3) * .008; m.ball([x, y, z], .044, c, 0, { seg: 10, rings: 6, sy: .92 }); m.rod([x, y + .036, z], [x + .006, y + .055, z], .0045, .003, C.green2, 0, 5, false); });
    },
  };
}
/** Treibt im Ring um den Mond: runder Brocken mit Kratern, Moospolster und Kristallen */
SM.props.aster = m => {
  const n = 14, k = 9, KR = [[.5, .3, .8, .5], [-.8, .2, .3, .42], [.2, -.75, -.5, .5], [-.3, -.2, -.95, .4]].map(([x, y, z, r]) => [V.norm([x, y, z]), r]), P = [];
  for (let i = 0; i <= k; i++) for (let j = 0; j < n; j++) { const t = -Math.PI / 2 + Math.PI * i / k, a = TAU * (j + (i % 2) * .5) / n, d = [Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)]; let r = .185 * (1 + .1 * Math.sin(d[0] * 4 + 1) + .09 * Math.sin(d[1] * 5 + d[2] * 3)), h = 1; for (const [q, w] of KR) { const e = V.dist(d, q) / w; if (e < 1.35) { r += .185 * (e < 1 ? -.17 * (1 - e * e) : .05 * (1 - Math.abs(e - 1.12) / .23)); h *= e < .8 ? .72 : 1.05; } } P.push({ p: [d[0] * r * 1.2, d[1] * r * .9, d[2] * r], d, h, m: d[1] > .45 && d[0] < .35 }); }
  const N = P.map(() => [0, 0, 0]), T = []; for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const g = (u, v) => u * n + (v + n) % n, s = i % 2; if (i < k - 1) T.push([g(i, j), g(i + 1, j + s), g(i + 1, j + s - 1)]); if (i) T.push([g(i, j), g(i, j + 1), g(i + 1, j + s)]); }
  for (const t of T) { const [a, b, c] = t.map(i => P[i].p); let q = V.cross(V.sub(b, a), V.sub(c, a)); if (V.dot(q, a) < 0) q = V.mul(q, -1); for (const i of t) N[i] = V.add(N[i], q); }
  const moos = hex('#7fae7a'), male = (t, f) => { const [a, b, c] = t; m.triC(P[a].p, P[b].p, P[c].p, V.norm(N[a]), V.norm(N[b]), V.norm(N[c]), f(P[a]), f(P[b]), f(P[c])); }, gr = t => t.every(i => P[i].m);
  tint(m, () => { for (const t of T) if (!gr(t)) male(t, q => tone(C.white, q.h)); }); for (const t of T) if (gr(t)) male(t, q => tone(moos, .85 + q.d[1] * .25));
  for (const [x, z, h, a] of [[.13, .05, .12, .3], [.16, .0, .08, .7], [.1, .0, .07, -.1]]) m.push([x, .1, z], [Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]).lathe([[.018, 0], [.022, h * .6], [0, h]], 5, hex('#a9e6f0'), MAT.GLOW, { flat: true }).pop();
};
/** Feine Fassungen für Bäume und Steine dicht vor der Kamera; SM.props liefert die sparsame für die Übersicht */
SM.NAH = Object.fromEntries(['tree', 'pine', 'bush', 'shroom', 'rock'].map(n => [n, m => SM.props[n](m, true)]));
SM.PROP_NAMES = Object.keys(SM.props);
