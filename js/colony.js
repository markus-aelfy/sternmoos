/* Sternmoos – Zustand der Siedlung und die Regeln, nach denen Häuser sich selbst gestalten */
'use strict';

SM.PALETTE = [
  { name: 'Mondmilch', wall: '#f4eadb', roof: '#6d7fbe' },
  { name: 'Koralle', wall: '#f0897b', roof: '#5f4c86' },
  { name: 'Aprikose', wall: '#f6b27c', roof: '#b95a55' },
  { name: 'Butter', wall: '#f5d780', roof: '#4d9190' },
  { name: 'Minze', wall: '#9dd9b6', roof: '#e27f6d' },
  { name: 'Eisblau', wall: '#9ccaeb', roof: '#f0c266' },
  { name: 'Flieder', wall: '#c4a8e8', roof: '#4b5299' },
  { name: 'Mitternacht', wall: '#5d69a8', roof: '#eb9fb8' },
].map(p => ({ name: p.name, hex: p.wall, roofHex: p.roof, wall: hex(p.wall), roof: hex(p.roof) }));

const INSET = .13, ROOF_DIV = 3;

/* Dachformen für zusammenhängende Häuser; ein ganzes Dach teilt sich eine Form */
SM.ROOFS = [
  { h: .62, p: t => Math.sin(t * Math.PI / 2) ** .85 }, { h: .98, p: t => .15 * Math.sin(t * Math.PI / 2) + .85 * t, key: 'steildach' },
  { h: .82, p: t => t < .4 ? t * 1.9 : .76 + (t - .4) * .4, key: 'mansarde' }, { h: .9, p: t => .35 * t + .65 * t ** 2, key: 'schwung' }, { h: .72, p: t => Math.sin(t * Math.PI / 2) },
];

SM.Colony = class {
  constructor(planet) {
    this.p = planet; this.L = SM.LEVELS;
    this.vox = new Uint8Array(planet.N * this.L); this.path = new Uint8Array(planet.N); for (const k of ['mixAt', 'terr', 'tint', 'mate', 'mst', 'gable', 'arc']) this[k] = new Uint8Array(planet.N); this.gs = []; this.rg = []; this.crown = []; this.kin = new Map(); // Wert: Farbe + 8 mal Bauart, plus 1
    this.feat = new Uint8Array(planet.N); this.vary = new Uint8Array(planet.N); this.spin = new Map(); this.more = new Map(); this.sig = []; this.dragon = -1; this.fac = new Uint8Array(planet.N); this.rs = new Uint8Array(planet.N * this.L); this.castle = new Uint16Array(planet.N); this.lake = new Uint16Array(planet.N); this.wallSt = new Uint8Array(planet.N);
    this.dist = new Uint8Array(planet.N).fill(99); this.life = new Float32Array(planet.N); this.warm = new Float32Array(planet.N);
    this.count = 0; this.pads = []; this.found = new Map(); this.puffs = new Map();
    this.pickTris = Array.from({ length: planet.N }, () => []);
    // Startplatz: eine Zelle ohne See, möglichst mit einem See in der Nähe
    let best = 0, bs = -9;
    for (const c of planet.cells) {
      const near = c.nb.some(q => planet.cells[q].nb.some(r => planet.cells[r].pond)), wet = c.pond || c.nb.some(q => planet.cells[q].pond);
      const s = (near ? 1 : 0) - (wet ? 5 : 0) + (c.n === 6 ? 1 : 0) + hash(c.id, planet.seed) * .5;
      if (s > bs) { bs = s; best = c.id; }
    }
    this.start = best; this.refresh();
  }
  get(c, l) { return l < 0 || l >= this.L ? 0 : this.vox[c * this.L + l]; }
  set(c, l, v) { this.vox[c * this.L + l] = v; }
  pond(c) { return this.p.cells[c].pond; }
  base(c) { return this.p.cells[c].alt; }
  gf(c) { return this.get(c, this.p.cells[c].alt); }
  kindAt(c, l) { const v = this.get(c, l); return v ? v - 1 >> 3 : -1; }
  /** Häuser haben ihre eigene Farbe, Spezialgebäude die ihrer Nachbarschaft */
  pal(c, l) { const v = (this.get(c, l) || 1) - 1; return SM.PALETTE[v > 7 ? this.tint[c] : v]; }
  /** Zufall je Zelle; "vary" würfelt neu */
  rnd(c, a, b = 0) { return hash(c + this.vary[c] * 4001, a, b); }
  way(c) { return this.path[c] && this.path[c] !== 5; }
  extra(c, q) { this.more.get(c).push(q); }
  spinner(c, q) { this.spin.get(c).push(q); }
  empty(c) { for (let l = 0; l < this.L; l++) if (this.get(c, l)) return false; return true; }
  topOf(c) { for (let l = this.L - 1; l >= 0; l--) if (this.get(c, l)) return l; return -1; }
  walkable(c) { return !this.gf(c) && (!this.pond(c) || this.path[c]) && (this.path[c] !== 5 || this.wallGate(c)) && !this.courtyard(c); }
  canStep(a, b) { return Math.abs(this.base(a) - this.base(b)) <= 1 || (this.path[a] === 4 && this.path[b] === 4); }
  /** Teilen sich zwei Zellen auf dieser Etage eine Wand? */
  joined(c, q, l) { const a = this.get(c, l), b = this.get(q, l); return !!b && (!a || GROUP[a - 1 >> 3] === GROUP[b - 1 >> 3]); }
  /** Wand liegt im Hang oder dicht an einem fremden Gebäude */
  blocked(c, k, l) { const q = this.p.cells[c].nb[k]; return this.base(q) > l || !!this.get(q, l); }

  /* ---------- Regeln ---------- */
  top(c, l) { return this.get(c, l) && !this.get(c, l + 1); }
  courtyard(c) { const b = this.base(c); return this.empty(c) && !this.pond(c) && this.p.cells[c].nb.every(q => this.get(q, b)); }
  freeRun(c, l) { let k = 0; while (l >= 0 && this.get(c, l) && !this.p.cells[c].nb.some(q => this.joined(c, q, l))) { k++; l--; } return k; }
  allTop(c, l) { const k = this.kindAt(c, l); return this.top(c, l) && this.p.cells[c].nb.every(q => this.top(q, l) && this.kindAt(q, l) === k); }
  roofType(c, l) {
    if (!this.top(c, l)) return null; const kind = this.kindAt(c, l), nb = this.p.cells[c].nb;
    if (kind >= MARKT) return 'eigen';
    let any = 0, same = 0, tall = 0; for (const q of nb) if (this.joined(c, q, l)) { any++; if (this.get(q, l + 1)) tall++; else if (this.kindAt(q, l) === kind) same++; }
    if (kind === MUEHLE) return any ? 'hip' : 'muehle';
    if (kind === BURG) return !any ? (l === this.base(c) && this.castle[c] < 2 ? 'zinnen' : 'turm') : !tall && (this.allTop(c, l) || (same >= 3 && this.rnd(c, l, 63) < .4)) ? 'palas' : 'zinnen';
    for (let j = l + 2; j < this.L && j < l + 4; j++) if (this.get(c, j)) return 'garden';
    if (!any) {
      if (this.mixAt[c]) return 'rezept';
      const f = this.freeRun(c, l), v = this.rnd(c, 31), wet = this.pond(c) || nb.some(q => this.pond(q)), wood = nb.filter(q => this.feat[q] === 1).length, alt = this.base(c), own = SM.TYPES[this.hue(c, l)].lone, pick = i => own[i][v < .55 ? 0 : v < .9 ? 1 : 0];
      if (f >= 3 && wet) return 'leucht'; if (f >= 4) return pick(3); if (f === 3) return pick(2); if (f === 2 || l > alt) return pick(1);
      return wood > 1 ? 'pilz' : alt >= 2 ? 'almdach' : pick(0);
    }
    if (tall >= 2 || (tall === 1 && (!same || this.terr[c]))) return 'garden';
    if (this.allTop(c, l) && nb.every(q => !this.allTop(q, l) || q > c)) return 'glass';
    return 'hip';
  }
  roofed(c, l) { const t = this.kindAt(c, l) === HAUS ? this.roofType(c, l) : ''; return t === 'hip' || t === 'glass'; }
  /** liefert die Kante, über die eine Brücke durch die leere Zelle g führt (oder -1) */
  bridge(g, l) {
    const o = this.p.cells[g];
    if (l < o.alt + 1 || o.n !== 6 || this.get(g, l) || this.get(g, l - 1) || this.bridge(g, l - 1) >= 0) return -1;
    for (let k = 0; k < 3; k++) if (this.get(o.nb[k], l) && this.get(o.nb[k + 3], l)) return k;
    return -1;
  }
  bridgeAt(c, k, l) { const g = this.p.cells[c].nb[k], b = this.bridge(g, l); return b >= 0 && (this.p.cells[g].nb[b] === c || this.p.cells[g].nb[b + 3] === c); }
  doors(c) {
    const b = this.base(c); if (!this.get(c, b) || this.way(c)) return [];
    const nb = this.p.cells[c].nb, free = [];
    nb.forEach((q, k) => { if (!this.get(q, b) && this.base(q) <= b) free.push(k); });
    const onPath = free.filter(k => this.way(nb[k]) && this.base(nb[k]) >= b - 1);
    if (onPath.length) return onPath.slice(0, 1);
    if (!free.length || !nb.every(q => !this.joined(c, q, b) || hash(q, 77) < hash(c, 77))) return [];
    const score = k => this.rnd(c, k, 5) + (this.pond(nb[k]) ? -2 : 0) - (b - this.base(nb[k])) + (nb[k] === this.start ? .5 : 0);
    return [free.reduce((a, b) => score(a) > score(b) ? a : b)];
  }
  openings(c) { // Torbögen: Pfad führt durch das Erdgeschoss
    if (!this.way(c) || !this.gf(c) || this.kindAt(c, this.base(c)) >= MARKT) return [];
    const o = this.p.cells[c], ks = [], ok = o.nb.map(q => this.base(q) <= o.alt); o.nb.forEach((q, k) => { if (this.way(q) && ok[k]) ks.push(k); });
    if (!ks.length) return [0, Math.floor(o.n / 2)].filter(k => ok[k]);
    if (ks.length === 1) return [ks[0], (ks[0] + Math.floor(o.n / 2)) % o.n].filter(k => ok[k]);
    let best = [ks[0], ks[1]], bd = -1;
    for (const a of ks) for (const b of ks) if (a < b) { const d = Math.min(b - a, o.n - b + a); if (d > bd) { bd = d; best = [a, b]; } }
    return best;
  }

  /* ---------- Geometrie-Helfer ---------- */
  outline(c, l, ins, r) {
    const { cells, R } = this.p, o = cells[c], n = o.n, pres = o.nb.map(q => this.joined(c, q, l)), raw = [], free = [];
    for (let k = 0; k < n; k++) {
      const pa = pres[(k + n - 1) % n], pb = pres[k], P = o.corners[k]; free[k] = !pa && !pb;
      if (pa && pb) raw[k] = V.mul(P, r);
      else if (free[k]) { // freistehende Ecke: Türme bleiben schlank statt nach außen zu wachsen
        const dt = V.dot(P, o.dir) * r, lat = V.mad(V.mul(P, r), o.dir, -dt), len = V.len(lat);
        raw[k] = V.mad(V.mul(o.dir, dt), lat, (len * R / r * (1 - .014 * (r - R)) - ins * 1.15) / len);
      } else { const E = cells[pa ? o.nb[k] : o.nb[(k + n - 1) % n]].dir; raw[k] = V.mad(V.mul(P, r), V.tangent(V.sub(P, E), P), ins); }
    }
    const pts = [], segs = [], first = [], last = [];
    for (let k = 0; k < n; k++) {
      first[k] = pts.length;
      if (free[k]) {
        const A = V.lerp(raw[k], raw[(k + n - 1) % n], .17), B = V.lerp(raw[k], raw[(k + 1) % n], .17);
        for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(V.lerp(V.lerp(A, raw[k], t), V.lerp(raw[k], B, t), t)); }
      } else pts.push(raw[k]);
      last[k] = pts.length - 1;
    }
    for (let k = 0; k < n; k++) {
      for (let i = first[k]; i < last[k]; i++) segs.push({ a: i, b: i + 1, edge: -1, near: i - first[k] < 2 ? (k + n - 1) % n : k, ex: true });
      segs.push({ a: last[k], b: first[(k + 1) % n], edge: k, near: k, ex: !pres[k], k });
    }
    return { pts, segs, pres, free, first };
  }
  /** Punkt auf einer Kante; von beiden Seiten aus gerechnet kommt exakt dasselbe heraus */
  along(a, b, t) { return t === 0 ? a : t === 1 ? b : t > .5 ? V.lerp(b, a, 1 - t) : V.lerp(a, b, t); }
  strip(m, A, B, ca, cb, mat = 0, skip = null, div = 1) {
    const S = A.segs, N = S.map(s => V.norm(V.cross(V.sub(A.pts[s.b], A.pts[s.a]), V.sub(V.add(B.pts[s.a], B.pts[s.b]), V.add(A.pts[s.a], A.pts[s.b])))));
    const avg = (i, j) => S[j].edge >= 0 ? N[j] : V.norm(V.add(N[i], N[j])), k = S.length;
    S.forEach((s, i) => {
      if (!s.ex || (skip && skip.includes(s.edge))) return;
      let na = N[i], nb = N[i]; if (s.edge < 0) { na = avg(i, (i + k - 1) % k); nb = avg(i, (i + 1) % k); }
      const a = A.pts[s.a], b = A.pts[s.b], c = B.pts[s.b], d = B.pts[s.a];
      if (div > 1 && s.edge >= 0) { // gleich fein unterteilt wie die Dachfläche, sonst klaffen Ritzen
        for (let j = 0; j < div; j++) { const t = j / div, u = (j + 1) / div, e = this.along(a, b, t), f = this.along(a, b, u), g = this.along(d, c, u), h = this.along(d, c, t); m.triC(e, f, g, na, na, na, ca, ca, cb, mat); m.triC(e, g, h, na, na, na, ca, cb, cb, mat); }
        return;
      }
      m.triC(a, b, c, na, nb, nb, ca, ca, cb, mat); m.triC(a, c, d, na, nb, na, ca, cb, cb, mat);
    });
  }
  fan(m, O, center, up, col, mat = 0) { for (const s of O.segs) m.tri(center, O.pts[s.a], O.pts[s.b], up, up, up, col, mat); }
  wall(c, l, k, ins = INSET) { // Koordinatensystem einer Außenwand: X entlang, Y hoch, Z nach außen
    const r = this.p.levelR(l), A = this.outline(c, l, ins, r), B = this.outline(c, l, ins, r + SM.H), s = A.segs.find(q => q.edge === k);
    const a = A.pts[s.a], b = A.pts[s.b], o = V.lerp(a, b, .5), t = V.lerp(B.pts[s.a], B.pts[s.b], .5);
    const X = V.norm(V.sub(b, a)), up = V.norm(V.sub(t, o)), Z = V.norm(V.cross(X, up));
    const Y = V.cross(Z, X), ecke = (p, q) => { const u = V.sub(p, o), v = V.sub(q, o), A = [V.dot(u, X), V.dot(u, Y), V.dot(u, Z)], B = [V.dot(v, X), V.dot(v, Y), V.dot(v, Z)]; return y => { const t = (y - A[1]) / (B[1] - A[1]); return [A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t]; }; };
    return { o, X, Y, Z, W: V.dist(a, b), li: ecke(a, B.pts[s.a]), re: ecke(b, B.pts[s.b]) }; // li, re: Wandkante links und rechts auf Höhe y
  }
  note(key, c) { this.found.set(key + ':' + c, key); }

  /* ---------- Eine Zelle komplett bauen ---------- */
  buildCell(c) {
    const m = new Mesh(), g = new Mesh();
    for (const k of [...this.found.keys()]) if (k.endsWith(':' + c)) this.found.delete(k);
    this.stufen?.delete(c); this.puffs.set(c, []); this.spin.set(c, []); this.more.set(c, []); this.pickTris[c] = [];
    for (let l = 0; l < this.L; l++) {
      m.level = g.level = l;
      const v = this.get(c, l); if (v) { this[['module', 'burg', 'muehle', 'markt', 'glas', 'rummel', 'hafen'][v - 1 >> 3]](m, g, c, l); this.addPick(c, l); }
      else if (this.bridge(c, l) >= 0) this.buildBridge(m, g, c, l, this.bridge(c, l));
    }
    m.level = g.level = 0; const court = this.courtyard(c);
    if (court) { const b = this.base(c); if (this.p.cells[c].nb.filter(q => this.kindAt(q, b) === BURG).length >= 3) this.note('burghof', c); else this.biodome(m, g, c); }
    else if (!this.gf(c)) this.stringLights(m, c);
    if (this.path[c] && !court) this.buildPath(m, g, c);
    return { solid: m, glass: g };
  }

  module(m, g, c, l) {
    const { cells, levelR, R } = this.p, o = cells[c], up = o.dir, col = this.pal(c, l), r = levelR(l), H = SM.H, b0 = o.alt, fac = this.facade(c, l), mate = this.mate[c] ? SM.PALETTE[this.mate[c] - 1] : null, mst = mate ? this.mst[c] : 0;
    const below = l === b0 || this.get(c, l - 1), above = this.get(c, l + 1), base = l === b0 || !below;
    const O = (ins, y) => this.outline(c, l, ins, r + y), d = INSET;
    const wall0 = mst & 8 && (l - b0) % 2 ? mate.wall : col.wall, wall = fac.tint ? V.lerp(wall0, fac.tint, fac.mix) : wall0, lo = fac.mat ? wall : tone(wall, .84), trim = mst & 2 ? V.lerp(mate.roof, [1, .98, .94], .3) : V.lerp(wall, [1, .98, .94], .62), plinth = V.lerp(col.roof, C.dark, .45);
    const open = l === b0 ? this.openings(c) : [], mt = fac.mat;
    if (l === b0) { this.strip(m, O(d - .06, -.4), O(d - .06, .12), tone(plinth, .8), plinth, 0, open); this.strip(m, O(d - .06, .12), O(d, .14), plinth, plinth, 0, open); }
    else if (!below) this.strip(m, O(d - .04, 0), O(d - .04, .1), plinth, plinth);
    const y0 = base ? .1 : 0;
    { const band = mst & 1 && l === b0 ? mate.wall : null; this.strip(m, O(d, y0), O(d, .4), band ? tone(band, .9) : lo, band || wall, mt, open); if (band) { this.strip(m, O(d, .385), O(d - .02, .4), trim, trim, 0, open); this.strip(m, O(d - .02, .4), O(d, .418), trim, trim, 0, open); } } this.strip(m, O(d, .4), O(d, H - .1), wall, wall, mt, open);
    this.strip(m, O(d, H - .1), O(d - .045, H - .085), trim, trim); this.strip(m, O(d - .045, H - .085), O(d - .045, H), trim, trim);
    if (above) this.strip(m, O(d - .045, H), O(d + .02, H), trim, trim);
    const cap = this.roofType(c, l), hidden = cap && cap !== 'garden'; // unter einem Dach dunkel, damit durch feinste Ritzen nichts blitzt
    this.fan(m, O(above ? d + .02 : d - .045, H), V.mul(up, r + H), up, above ? trim : hidden ? tone(col.roof, .8) : tone(trim, .9));
    if (!below) { this.fan(m, O(d - .04, 0), V.mul(up, r), V.mul(up, -1), tone(plinth, .8)); this.underside(m, c, l, col); }
    if (l === b0 && o.pond) this.note('see', c); if (fac.key) this.note(fac.key, c);

    this.fallrohr(m, c, l, col);
    // Wände
    const doors = l === b0 ? this.doors(c) : [], S = this.outline(c, l, d, r);
    for (let k = 0; k < o.n; k++) {
      if (S.pres[k]) { if (open.includes(k)) this.tunnel(m, c, k, trim, null); continue; }
      const F = this.wall(c, l, k), q = this.rnd(c, k, 3), q2 = this.rnd(c, k, l + 11), n = o.nb[k], shut = this.blocked(c, k, l);
      m.push(F.o, F.X, F.Y, F.Z); g.push(F.o, F.X, F.Y, F.Z);
      if (open.includes(k)) { this.archWall(m, F, wall, trim, mt); m.pop(); g.pop(); this.tunnel(m, c, k, trim, F); this.note('bogen', c); continue; }
      if (fac.beams) this.timber(m, F.W, q2, l);
      if (shut) { m.pop(); g.pop(); continue; }
      const high = !this.get(n, l - 1) && !this.get(n, l + 1) && l > this.base(n);
      if (doors.includes(k)) { this.door(m, col, trim, q); this.tuerzeug(m, c, F, col, trim, this.hue(c, l)); }
      else if (l === b0 && this.way(n) || l === b0 && fac.shops && q2 < .7) { this.shop(m, col, trim, q2); if (this.way(n)) this.note('laden', c); }
      else if (l === b0 && this.arc[c]) this.arcade(m, F, trim);
      else if (l > b0 && this.bridgeAt(c, k, l)) this.hatch(m, trim);
      else if (high && q2 < .15) this.balcony(m, col, trim, q);
      else if (high && q2 < .29) { this.oriel(m, col, trim, q); this.note('erker', c); }
      else if (q2 > (fac.ivy ? .45 : .93) && (fac.ivy || this.life[c] > .9)) { this.ivy(m, q * 90); this.note('efeu', c); }
      else { const v = q2 < .62 && fac.windows === undefined ? SM.TYPES[this.hue(c, l)].win : fac.windows ?? q; this.window(m, col, trim, v < 0 ? q : v, q2, l); if (v >= .46 && v < .72 && this.rnd(c, l, 14) < .55) this.shutters(m, mst & 2 ? mate.roof : col.roof); }
      if (fac.bunt) this.bunting(m, F, k);
      m.pop(); g.pop();
    }
    const type = cap;
    if (type) { this.roof(m, g, c, l, type, col, trim, mst & 4 ? mate.roof : null, wall); if (type === 'hip' || type === 'glass') for (const k of this.gableEdges(c, l)) this.gablePlate(m, this.wall(c, l, k), this.gable[c] % 4, V.lerp(wall, C.white, .15), trim, col.roof, this.rnd(c, k, 94)); }
  }

  /** Regenrohr an einer freien Hausecke, von der Dachrinne bis zum Boden */
  fallrohr(m, c, l, col) {
    const o = this.p.cells[c], T = this.topOf(c); if (this.kindAt(c, T) !== HAUS || !this.roofed(c, T) || this.way(c)) return; const fr = (k, i) => !!this.get(c, i) && !this.joined(c, o.nb[k], i) && !this.joined(c, o.nb[(k + o.n - 1) % o.n], i) && this.kindAt(c, i) === HAUS, ks = []; for (let k = 0; k < o.n; k++) if (fr(k, T)) ks.push(k);
    if (!ks.length) return; const k = ks[Math.floor(hash(c, 211) * ks.length)]; for (let i = T; i >= l; i--) if (!fr(k, i)) return;
    const r = this.p.levelR(l), pt = (ins, y) => { const O = this.outline(c, l, ins, r + y); return O.pts[O.first[k] + 2]; }, cc = tone(col.roof, .82), a = .035, unten = l === o.alt; let A = pt(INSET - a, unten ? -.02 : 0), B = pt(INSET - a, .86);
    m.rod(A, l === T ? B : pt(INSET - a, 1), .021, .021, cc, 0, 7, false); if (l === T) m.rod(B, pt(INSET - .085, .99), .021, .024, cc, 0, 7, false); if (unten) { const f = pt(INSET - .13, -.1); m.rod(V.mad(A, o.dir, .012), f, .021, .025, cc, 0, 7, false); } const S = pt(INSET - a, .3), up = V.norm(S); m.push(S, V.tangent(o.ax, up), up, V.cross(V.tangent(o.ax, up), up)).lathe([[.021, -.018], [.029, -.014], [.029, .014], [.021, .018]], 8, tone(col.roof, .66)).pop();
  }
  /* ---------- Wandelemente ---------- */
  pane(m, shape, rnd) { const t = m.tag; m.tag = Math.floor(rnd * 250); m.plate(shape, 0, .014, C.warm, MAT.WINDOW); if (m.tag / 255 * 7.31 % 1 >= .17) this.schattenriss(m, shape, rnd * 977 % 1); m.tag = t; }
  /** Abends steht vor manchem hellen Fenster ein Schattenriss: Moosling, Katze, Pflanze, Hängelampe oder Vorhang. Marke 0 bleibt im Fensterlicht dunkel und ist tags kaum zu sehen. */
  schattenriss(m, shape, k) {
    if (k > .62) return; const xs = shape.map(p => p[0]), ys = shape.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), u = Math.min(...ys), o = Math.max(...ys), w = r - l, x = (l + r) / 2 + (k * 61 % 1 - .5) * w * .3; if (w < .22) return;
    const z = .0175, F = p => m.plate(p, z, z, C.warm, MAT.WINDOW), dreh = (a, b, c, d) => F([a, b, c, d]); m.tag = 0;
    const innen = (px, py) => shape.every((a, i) => { const b = shape[(i + 1) % shape.length]; return (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]) > -1e-6; }), f = u + .012;
    if (k < .24) { const s = Math.min(1, w / .3); F(Array.from({ length: 10 }, (_, i) => { const a = i * TAU / 10; return [x + Math.cos(a) * .058 * s, f + .075 * s + Math.sin(a) * .072 * s]; }).map(([a, b]) => [a, Math.max(b, f)])); for (const q of [-1, 1]) { const p = [[x, f + .14 * s], [x + q * .028 * s, f + .15 * s], [x + q * .052 * s, f + .185 * s], [x + q * .016 * s, f + .178 * s]]; F(q > 0 ? p : p.reverse()); } }
    else if (k < .34) { F([[x - .05, f], [x + .035, f], [x + .04, f + .05], [x + .012, f + .085], [x - .03, f + .06]]); const kx = x + .022, ky = f + .1; F(Array.from({ length: 8 }, (_, i) => [kx + Math.cos(i * TAU / 8) * .028, ky + Math.sin(i * TAU / 8) * .025])); for (const q of [-1, 1]) m.tri([kx + q * .026, ky + .008, z], [kx + q * .02, ky + .046, z], [kx + q * .004, ky + .022, z], [0, 0, 1], [0, 0, 1], [0, 0, 1], C.warm, MAT.WINDOW); }
    else if (k < .46) { F([[x - .022, f], [x + .022, f], [x + .03, f + .045], [x - .03, f + .045]]); for (const [a, h] of [[-.7, .09], [0, .12], [.7, .1]]) { const e = [x + Math.sin(a) * h, f + .04 + Math.cos(a) * h], n = [Math.cos(a) * .014, -Math.sin(a) * .014], c = [x + Math.sin(a) * h * .55, f + .04 + Math.cos(a) * h * .55]; dreh([x, f + .04], [c[0] + n[0], c[1] + n[1]], e, [c[0] - n[0], c[1] - n[1]]); } }
    else if (k < .54) { const y = o - .075; if (innen(x - .035, y) && innen(x + .035, y)) { dreh([x - .003, y + .02], [x + .003, y + .02], [x + .003, o - .004], [x - .003, o - .004]); F([[x - .04, y - .012], [x + .04, y - .012], [x + .016, y + .024], [x - .016, y + .024]]); } }
    else for (const q of [-1, 1]) { const V2 = shape.filter(p => q * (p[0] - (l + r) / 2) > w * .3); if (V2.length > 2) F(V2); }
  }
  window(m, col, trim, q, q2, l) {
    if (q < .3) { // Bullauge
      m.frame(circ(.205, 20, 0, .54), circ(.15, 20, 0, .54), 0, .055, trim); this.pane(m, circ(.16, 20, 0, .54), q2);
      m.box([0, .54, .018], [.02, .3, .015], trim, 0, .003);
    } else if (q < .46) { // Doppelauge
      for (const s of [-1, 1]) { m.frame(circ(.125, 18, s * .15, .54), circ(.085, 18, s * .15, .54), 0, .045, trim); this.pane(m, circ(.09, 18, s * .15, .54), (q2 + s * .13 + 1) % 1); }
    } else if (q < .72) { // Bogenfenster, manchmal mit Blumenkasten
      m.frame(archShape(.4, .56, .26), archShape(.29, .46, .31), 0, .05, trim); this.pane(m, archShape(.3, .47, .305), q2);
      m.box([0, .52, .018], [.02, .42, .018], trim, 0, .003); m.box([0, .5, .018], [.28, .02, .018], trim, 0, .003);
      if (q2 > .4) { m.box([0, .24, .08], [.42, .09, .13], col.roof); for (let i = 0; i < 5; i++) { m.ball([-.16 + i * .08, .288, .085 + (i % 2) * .03], .044, i % 2 ? C.green : C.green2, 0, { seg: 8, rings: 3, from: 0 }); if (i !== 2) m.ball([-.155 + i * .078, .345, .105], .022, [C.pink, C.gold, C.red, C.cream, C.pink][i], 0, { seg: 7, rings: 4, sy: .8 }); } }
      else m.box([0, .245, .05], [.44, .04, .1], trim);
    } else if (q < .88) { // Panorama
      m.frame(pillShape(.5, .32, .55), pillShape(.4, .22, .55), 0, .055, trim); this.pane(m, pillShape(.41, .23, .55), q2); m.box([0, .55, .018], [.018, .23, .015], trim, 0, .003);
    } else if (l > 0 && q2 > .5) { // Glasblase
      m.push([0, .52, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]); m.lathe([[.25, 0], [.25, .05], [.2, .06]], 18, trim); m.tag = Math.floor(q2 * 250); m.lathe([[.2, .05], [.17, .13], [.1, .18], [0, .2]], 16, C.warm, MAT.WINDOW); m.tag = 128; m.pop();
    } else { // Lüftung und Rohr
      m.box([-.08, .6, .03], [.26, .2, .07], C.steel2); for (let i = 0; i < 3; i++) m.box([-.08, .545 + i * .055, .07], [.2, .022, .02], C.steel, MAT.METAL, .004);
      m.rod([.16, .1, .05], [.16, .9, .05], .028, .028, C.steel, MAT.METAL, 8); m.rod([.16, .5, .05], [.16, .54, .05], .042, .042, C.gold, MAT.METAL, 8);
    }
  }
  door(m, col, trim, q) {
    const blatt = tone(col.roof, .96), fuge = tone(col.roof, .72), Z = [0, 0, 1];
    m.frame(archShape(.46, .74, -.2, 12), archShape(.34, .67, -.2, 12), 0, .095, trim); m.plate(archShape(.35, .67, -.2, 12), 0, .035, blatt);
    for (const x of [-.115, .115]) m.quad([x - .004, .02, .039], [x + .004, .02, .039], [x + .004, .4, .039], [x - .004, .4, .039], Z, fuge);
    m.box([0, .1, .037], [.2, .11, .012], tone(col.roof, 1.1), 0, .005); m.box([0, .0325, .038], [.31, .03, .006], C.gold, MAT.METAL, .002);
    m.frame(circ(.085, 18, 0, .34), circ(.06, 18, 0, .34), .03, .052, C.gold, MAT.METAL); m.tag = 5; m.plate(circ(.065, 18, 0, .34), 0, .042, C.warm, MAT.WINDOW); m.tag = 128;
    m.box([.115, .2, .038], [.028, .07, .008], C.gold, MAT.METAL, .003); m.rod([.115, .205, .04], [.115, .205, .058], .006, .006, C.gold, MAT.METAL, 6, false); m.ball([.115, .205, .064], .0155, C.gold, MAT.METAL, { seg: 9, rings: 5 });
    m.box([0, -.075, .165], [.46, .19, .21], tone(trim, .85), 0, .018); m.box([0, .0225, .18], [.25, .011, .115], hex('#a8705a'), 0, .004); // Stufe und Fußmatte
    if (q < .5) { m.rod([0, .68, .02], [0, .72, .15], .01, .01, C.dark, 0, 6); m.push([0, .7, .165], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.ball([0, -.02, 0], .037, C.warm, MAT.LAMP, { seg: 10, rings: 6 }); m.lathe([[.055, .003], [.05, .014], [.014, .035], [0, .04]], 10, C.dark).lathe([[0, .002], [.055, .003]], 10, C.dark).pop(); }
    else {
      for (let i = 0; i < 6; i++) { const x = -.25 + i * .1, cc = i % 2 ? C.cream : col.roof, n = V.norm([0, .9, .45]), a = [x - .05, .78, .02], b = [x + .05, .78, .02], c = [x + .05, .66, .25], d = [x - .05, .66, .25]; m.quad(a, b, c, d, n, cc); m.quad(a, b, c, d, V.mul(n, -1), tone(cc, .7)); m.quad(d, c, [x + .05, .615, .254], [x - .05, .615, .254], Z, cc); m.quad(d, c, [x + .05, .615, .254], [x - .05, .615, .254], [0, 0, -1], tone(cc, .7)); }
      for (const s of [-1, 1]) m.rod([s * .27, .57, .01], [s * .27, .655, .24], .007, .007, C.dark, 0, 5, false);
      m.rod([0, .695, .18], [0, .64, .18], .004, .004, C.dark, 0, 4, false); m.ball([0, .602, .18], .031, C.warm, MAT.LAMP, { seg: 10, rings: 6 }); m.push([0, .62, .18], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[.036, 0], [.029, .012], [.008, .022], [0, .024]], 10, C.dark).pop(); // Lämpchen unter der Markise
    }
  }
  /** Bodenhöhe an einer Stelle vor der Wand F, gemessen vom Fuß der Wand */
  grund(F, c, x, z) { const p = V.add(F.o, V.add(V.mul(F.X, x), V.mul(F.Z, z))), d = V.norm(p); return this.p.height(d, c) + this.p.R - V.len(p); }
  /** Hausnummer: Ziffern aus kleinen Balken */
  ziffern(m, nr, x, y, z, h, col) {
    const T = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], w = h * .52, d = h * .15, S = { a: [0, h, 1], g: [0, h / 2, 1], d: [0, 0, 1], b: [w / 2, h * .75], c: [w / 2, h * .25], e: [-w / 2, h * .25], f: [-w / 2, h * .75] }, L = String(nr);
    [...L].forEach((q, i) => { const X = x + (i - (L.length - 1) / 2) * w * 1.75; for (const k of T[q]) { const [u, v, quer] = S[k], a = quer ? w / 2 + d / 2 : d / 2, b = quer ? d / 2 : h / 4; m.quad([X + u - a, y + v - b, z], [X + u + a, y + v - b, z], [X + u + a, y + v + b, z], [X + u - a, y + v + b, z], [0, 0, 1], col); } });
  }
  /** Was neben einer Haustür hängt und steht: Nummer, Klingel, Briefkasten und Alltag passend zum Haustyp. Der Platz vor der Tür bleibt frei. */
  tuerzeug(m, c, F, col, trim, typ) {
    const q = i => hash(c * 7 + 3, i, 207), s = q(1) < .5 ? -1 : 1, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], nr = String(c + 1), b = .035 + nr.length * .026, w = F.W / 2;
    m.push([s * .31, .43, 0], ...I); m.box([0, 0, .012], [b + .016, .078, .02], col.roof, 0, .006); m.box([0, 0, .02], [b, .062, .012], C.cream, 0, .003); this.ziffern(m, nr, 0, -.019, .0295, .038, C.dark); m.pop();
    m.push([s * .29, .3, .0], [1, 0, 0], [0, 0, 1], [0, -1, 0]).lathe([[.022, 0], [.022, .01], [.012, .014], [.01, .02], [0, .022]], 9, [C.dark, C.dark, C.gold, C.gold], MAT.METAL).pop();
    if (w > .46 && q(2) < .75) { m.push([-s * .345, .27, 0], ...I); m.box([0, 0, .045], [.12, .15, .08], q(3) < .5 ? C.red : col.roof, 0, .012); m.box([0, .079, .052], [.13, .014, .1], tone(trim, .95), 0, .005); m.box([0, .035, .086], [.08, .012, .006], C.dark, 0, .002); if (q(4) < .5) { m.push([.01, .075, .09], [1, 0, 0], [0, .95, .3], [0, -.3, .95]).box([0, 0, 0], [.07, .05, .006], C.white, 0, .002).pop(); } m.pop(); }
    if (w > .42 && (typ === 8 || q(9) < .5)) this.werkschild(m, c, -s * Math.min(w - .05, .37), .56, col);
    if (q(5) < .22) return; const x = s * Math.min(w - .02, .47), z = .2, y = this.grund(F, c, x, z) - .012; if (y > .12 || y < -.35) return;
    m.push([x, y, z], [Math.cos(s * .25), 0, -Math.sin(s * .25)], [0, 1, 0], [Math.sin(s * .25), 0, Math.cos(s * .25)]); this.alltag(m, typ, q, col, trim); m.pop();
    if (q(6) < .16) { const y2 = this.grund(F, c, -x, z + .02) - .01; if (Math.abs(y2) < .14) { m.push([-x, y2, z + .02], [Math.cos(q(7) * 6), 0, Math.sin(q(7) * 6)], [0, 1, 0], [-Math.sin(q(7) * 6), 0, Math.cos(q(7) * 6)]); this.schlafkatze(m, q(8)); m.pop(); } }
  }
  /** Ausleger mit dem Zeichen der Werkstatt, von beiden Seiten zu lesen */
  werkschild(m, c, x, y, col) {
    const art = SM.beruf?.(this, c).id; if (!art) return; m.rod([x, y + .1, 0], [x, y + .1, .16], .006, .006, C.dark, 0, 6); m.rod([x, y + .03, .004], [x, y + .095, .07], .004, .004, C.dark, 0, 4, false); for (const z of [.055, .135]) m.rod([x, y + .1, z], [x, y + .06, z], .003, .003, C.dark, 0, 4, false);
    m.push([x, y, .095], [0, 0, 1], [0, 1, 0], [-1, 0, 0]); const R = circ(.066, 16), br = hex('#e6c08d'), d = C.dark, k = .0085; m.scheibe(R, .006, br, 0, col.roof); for (const s of [1, -1]) {
      m.push([0, 0, 0], [s, 0, 0], [0, 1, 0], [0, 0, s]); const P = (p, cc) => m.plate(p, .004, k, cc), K = (a, b, r, cc, n = 9) => P(circ(r, n, a, b), cc), B = (a, b, w, h, cc) => P([[a - w / 2, b - h / 2], [a + w / 2, b - h / 2], [a + w / 2, b + h / 2], [a - w / 2, b + h / 2]], cc);
      if (art === 'backstube') { P([[-.044, -.018], [.044, -.018], [.047, .004], [.03, .024], [-.03, .024], [-.047, .004]], hex('#c98242')); for (const a of [-.02, 0, .02]) B(a, .009, .005, .022, C.cream); }
      else if (art === 'schmiede') { P([[-.046, .024], [-.018, .01], [-.012, -.012], [-.028, -.03], [.028, -.03], [.012, -.012], [.02, .01], [.036, .012], [.036, .026]], d); }
      else if (art === 'toepferei') { P([[-.016, -.036], [.016, -.036], [.034, -.008], [.026, .014], [.012, .024], [.019, .036], [-.019, .036], [-.012, .024], [-.026, .014], [-.034, -.008]], hex('#c9674a')); }
      else if (art === 'naehstube') { B(0, 0, .034, .05, C.red); B(0, .03, .052, .011, d); B(0, -.03, .052, .011, d); }
      else if (art === 'marktladen') { K(-.016, -.008, .021, C.red); K(.018, -.008, .021, C.gold); K(0, .018, .02, C.green); }
      else if (art === 'teekueche') { P([[-.022, -.028], [.022, -.028], [.032, .012], [-.032, .012]], C.green2); B(-.012, .028, .006, .016, d); B(.01, .03, .006, .018, d); }
      else if (art === 'waschhaus') { K(0, -.006, .032, C.cyan, 12); K(.022, .026, .013, C.white); K(-.024, .024, .009, C.white); }
      else if (art === 'klangstube') { K(-.016, -.022, .014, d); K(.022, -.014, .014, d); B(-.005, .006, .006, .058, d); B(.033, .014, .006, .058, d); P([[-.008, .03], [.036, .038], [.036, .05], [-.008, .042]], d); }
      else if (art === 'lampionstube') { K(0, -.002, .031, hex('#ff9f6b'), 12); B(0, .032, .024, .009, d); B(0, -.035, .02, .008, d); }
      else if (art === 'muehle') { for (let i = 0; i < 4; i++) { const a = .4 + i * TAU / 4, X = [Math.cos(a), Math.sin(a)], Y = [-X[1], X[0]], q = (u, v) => [X[0] * u + Y[0] * v, X[1] * u + Y[1] * v]; P([q(.004, -.003), q(.048, -.003), q(.048, .016), q(.012, .012)], d); } }
      else P(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .019 : .044; return [Math.cos(a) * r, Math.sin(a) * r]; }), C.gold);
      m.pop();
    }
    m.pop();
  }
  /** Kleine Dinge vor dem Haus, je Haustyp andere; höchstens .1 breit */
  alltag(m, typ, q, col, trim) {
    const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], topf = (x, z, r, h, cc) => m.push([x, 0, z], ...I).lathe([[0, 0], [r * .7, 0], [r * .92, h * .8], [r * 1.05, h * .82], [r * 1.05, h], [r * .85, h], [r * .82, h * .88]], 11, cc).lathe([[r * .84, h * .88], [0, h * .9]], 9, C.soil).pop(), ton = hex('#cf7a58');
    if (typ === 0) { m.lathe([[.05, 0], [.055, .012], [.012, .024], [.01, .15]], 10, C.dark); m.push([0, .2, 0], ...I); m.ball([0, 0, 0], .06, hex('#fff0c4'), MAT.GLOW, { seg: 12, rings: 7 }); m.torus(.066, .005, C.gold, MAT.METAL, 14, 4).pop(); }
    else if (typ === 1) for (let i = 0; i < 6; i++) { const r = i < 3 ? 0 : i < 5 ? 1 : 2, X = (i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0) * .062, Y = .031 + r * .054; m.push([X, Y, -.07], [1, 0, 0], [0, 0, 1], [0, -1, 0]).lathe([[.031, 0], [.031, .15]], 8, tone(C.bark, .9 + i * .05)).lathe([[.031, .15], [.012, .151], [0, .151]], 8, [hex('#e2bd98'), C.plank]).pop(); }
    else if (typ === 2) { topf(-.035, .01, .05, .09, ton); topf(.055, .045, .035, .06, hex('#e29a72')); m.push([.045, 0, -.05], ...I).lathe([[0, 0], [.03, 0], [.05, .05], [.045, .1], [.02, .13], [.026, .15], [.018, .15]], 11, hex('#b9644a')).pop(); }
    else if (typ === 3) { topf(0, 0, .055, .085, C.blue); m.rod([0, .07, 0], [.012, .33, .01], .008, .006, C.green2, 0, 5, false); for (const [y, a] of [[.15, 1], [.21, 3.6]]) { const d = [Math.cos(a), 0, Math.sin(a)], S = [-d[2] * .025, 0, d[0] * .025], k = [d[0] * .045, y + .015, d[2] * .045]; m.blatt([0, y, 0], V.add(k, S), V.sub(k, S), [0, 1, 0], [0, 1, 0], [0, 1, 0], C.green2); m.blatt(V.add(k, S), [d[0] * .095, y, d[2] * .095], V.sub(k, S), [0, 1, 0], [0, 1, 0], [0, 1, 0], C.green); } m.push([.012, .345, .015], [1, 0, 0], [0, .45, .89], [0, -.89, .45]); blueten(m, 10, .02, .072, .015, 0, .006, C.gold); m.ball([0, .002, 0], .027, hex('#7a4a35'), 0, { seg: 10, rings: 3, from: 0, sy: .5 }).pop(); }
    else if (typ === 4) { topf(-.03, -.02, .05, .075, ton); m.krone([[-.03, .125, -.02, .055], [.005, .11, .0, .035]], C.green, { seg: 10, rings: 6 }); m.push([.06, 0, .045], ...I); const g = hex('#7fb7c9'); m.lathe([[0, 0], [.035, 0], [.032, .06], [.026, .065], [0, .06]], 10, g, MAT.METAL); m.rod([.03, .015, 0], [.075, .075, 0], .008, .006, g, MAT.METAL, 6); m.ball([.077, .078, 0], .012, g, MAT.METAL, { seg: 7, rings: 4 }); m.push([-.02, .05, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]).torus(.028, .005, g, MAT.METAL, 9, 4, Math.PI * .5, Math.PI * 1.6).pop(); m.pop(); }
    else if (typ === 5) { for (const X of [-.045, .012]) { m.push([X, 0, 0], ...I); m.lathe([[.021, .02], [.019, .06], [.024, .1], [.02, .1], [.016, .07]], 9, hex('#f2c14e')); m.ball([0, .017, .016], .024, hex('#f2c14e'), 0, { seg: 9, rings: 5, sz: 1.5, sy: .75 }); m.box([0, .004, .014], [.046, .009, .07], C.dark, 0, .003); m.pop(); } m.push([.082, 0, -.02], ...I).lathe([[0, 0], [.032, 0], [.042, .07], [.045, .075], [.038, .075], [.034, .05]], 11, C.blue).lathe([[.036, .055], [0, .056]], 9, C.cyan, MAT.METAL).pop(); }
    else if (typ === 6) { m.lathe([[0, 0], [.06, 0], [.064, .012], [.06, .02], [.06, .085], [.064, .09], [.064, .1], [.058, .104], [0, .105]], 14, [C.dark, C.gold, C.gold, C.red, C.gold, C.gold, C.cream, C.cream]); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, e = (i + 1) * TAU / 8, u = i % 2 ? .022 : .086, v = i % 2 ? .086 : .022; m.rod([Math.cos(a) * .061, u, Math.sin(a) * .061], [Math.cos(e) * .061, v, Math.sin(e) * .061], .003, .003, C.cream, 0, 3, false); } for (const s of [-1, 1]) m.rod([s * .01, .112, -.05], [s * .035, .112, .055], .005, .005, C.plank, 0, 5); }
    else if (typ === 8) for (const [X, Y, Z, a] of [[-.055, 0, 0, 0], [.055, 0, -.01, 1], [0, .09, -.005, 2]]) m.push([X, Y, Z], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]).lathe([[0, 0], [.05, .002], [.062, .03], [.058, .075], [.022, .105], [.03, .125], [.012, .118]], 9, hex('#e9d9b8'), 0, { sz: .85 }).lathe([[.026, .098], [.026, .108]], 7, C.red).pop();
    else { m.lathe([[0, 0], [.045, 0], [.045, .012], [.04, .016]], 6, C.dark, 0, { flat: true }); m.lathe([[.036, .014], [.044, .1]], 6, hex('#b79bff'), MAT.GLOW, { flat: true }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.rod([Math.cos(a) * .039, .012, Math.sin(a) * .039], [Math.cos(a) * .047, .104, Math.sin(a) * .047], .005, .005, C.dark, 0, 4, false); } m.lathe([[0, .1], [.056, .1], [.05, .112], [.018, .14], [.0, .145]], 6, C.dark, 0, { flat: true }); m.push([0, .155, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]).torus(.017, .004, C.dark, 0, 9, 4).pop(); }
  }
  /** Ein Mondkätzchen, das sich in der Sonne zusammengerollt hat */
  schlafkatze(m, q) {
    const f = [hex('#8d86b8'), hex('#e8a868'), hex('#4a4368'), C.cream][q * 4 | 0], d = tone(f, .8); m.krone([[0, .035, 0, .055], [.035, .033, .015, .042], [-.03, .034, -.02, .042]], f, { seg: 11, rings: 6, sy: .75, tief: .7 });
    for (let i = 0; i < 6; i++) { const a = 2.6 + i * .42; m.ball([Math.cos(a) * .068, .016, Math.sin(a) * .068], .017 - i * .0012, i > 4 ? C.cream : d, 0, { seg: 6, rings: 4 }); }
    m.push([.052, .042, .045], [.8, 0, -.6], [0, 1, 0], [.6, 0, .8]); m.ball([0, 0, 0], .034, f, 0, { seg: 10, rings: 6, sy: .85 }); for (const s of [-1, 1]) { m.push([s * .018, .022, 0], [1, 0, 0], [s * .2, .98, 0], [0, 0, 1]).lathe([[.013, 0], [0, .024]], 4, d).pop(); m.box([s * .013, .002, .031], [.012, .003, .004], C.dark, 0, .001); } m.ball([0, -.007, .033], .005, C.pink, 0, { seg: 5, rings: 3 }); m.pop();
  }
  hatch(m, trim) { m.frame(circ(.36, 20, 0, .43), circ(.27, 20, 0, .43), 0, .06, trim); m.tag = 3; m.plate(circ(.28, 20, 0, .43), 0, .01, C.warm, MAT.WINDOW); m.tag = 128; }
  balcony(m, col, trim, q) {
    m.frame(archShape(.4, .68, .09), archShape(.3, .605, .112), 0, .045, trim); this.pane(m, archShape(.31, .61, .105), q);
    m.lathe([[0, -.08], [.2, -.05], [.31, .0], [.36, .05], [.36, .1], [0, .1]], 18, trim, 0, { a0: 0, a1: Math.PI });
    m.push([0, .3, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.335, .016, col.roof, 0, 18, 6, 0, Math.PI).pop();
    for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; m.rod([Math.cos(a) * .335, .1, Math.sin(a) * .335], [Math.cos(a) * .335, .3, Math.sin(a) * .335], .01, .01, col.roof, 0, 4, false); }
    m.push([.22, 0, .14], [1, 0, 0], [0, 1, 0], [0, 0, 1]).lathe([[.036, .1], [.05, .16], [.04, .165]], 10, C.red).pop(); m.ball([.22, .19, .14], .065, C.green, 0, { seg: 10, rings: 6 }); m.ball([.2, .245, .16], .026, C.pink, 0, { seg: 8, rings: 5 });
  }
  /** Wandstück rund um einen Bogen, bündig bis an beide Wandkanten */
  bogenwand(m, F, A, y1, wall, mat) {
    const n = [0, 0, 1], top = Math.max(...A.map(p => p[1])); for (let i = 1; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], s = a[0] + b[0] > 0 ? F.re : F.li; m.quad([...a, 0], [...b, 0], s(b[1]), s(a[1]), n, wall, mat); }
    m.quad(F.li(top), F.re(top), F.re(y1), F.li(y1), n, wall, mat);
  }
  archWall(m, F, wall, trim, mat = 0) {
    const A = archShape(.46, .74, -.4); this.bogenwand(m, F, A, SM.H - .1, wall, mat); m.frame(archShape(.58, .8, -.4), A, 0, .07, trim); m.ball([0, .46, .07], .05, C.warm, MAT.LAMP);
  }
  tunnel(m, c, k, trim, F) {
    const o = this.p.cells[c], Y = o.dir, L0 = this.p.levelR(o.alt), ctr = V.mul(Y, L0);
    const M = F ? F.o : V.mul(V.norm(V.add(o.corners[k], o.corners[(k + 1) % o.n])), L0);
    const Z = V.tangent(V.sub(M, ctr), Y), X = V.cross(Y, Z), len = V.dot(V.sub(M, ctr), Z);
    m.push(ctr, X, Y, Z); const A = archShape(.46, .74, -.4), col = tone(trim, .62);
    for (let i = 1; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], n = V.norm([a[1] - b[1], b[0] - a[0], 0]); m.quad([...a, -.12], [...b, -.12], [...b, len + .02], [...a, len + .02], n, col); }
    m.pop();
  }
  underside(m, c, l, col) {
    const { cells, levelR, R, groundH } = this.p, o = cells[c]; let b = l; const b0 = o.alt; while (b > b0 && !this.get(c, b - 1)) b--;
    const r = levelR(l), gap = l - b, held = o.nb.some(q => this.get(q, l) && this.get(q, l - 1));
    m.push(V.mul(o.dir, r), o.ax, o.dir, V.cross(o.ax, o.dir));
    if (held) { m.lathe([[0, -.3], [.12, -.28], [.4, -.14], [.62, .01]], 14, col.roof); m.ball([0, -.33, 0], .06, C.warm, MAT.LAMP); m.pop(); return; }
    if (gap <= 3) {
      this.note('stelzen', c); m.pop(); const foot = b > b0 ? levelR(b) + .05 : levelR(b0) + (o.pond ? -.55 : -.12);
      const A = this.outline(c, l, INSET + .12, r);
      for (let k = 0; k < o.n; k += o.n === 6 ? 2 : 1) { const t = A.pts[A.segs.find(s => s.edge === k).a], f = V.mad(t, o.dir, -(r - foot)); m.rod(f, t, .05, .04, C.bark, 0, 8); m.rod(V.mad(t, o.dir, -.32), V.mad(V.lerp(t, V.mul(o.dir, V.dot(t, o.dir)), .45), o.dir, .02), .025, .025, C.bark, 0, 6); }
      return;
    }
    this.note('schwebe', c);
    m.lathe([[.1, -.42], [.3, -.38], [.42, -.2], [.6, .01]], 18, C.steel2, MAT.METAL); m.lathe([[0, -.41], [.24, -.4]], 18, C.cyan, MAT.LAMP);
    m.push([0, -.2, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.44, .035, C.cyan, MAT.LAMP, 20, 6).pop(); m.pop();
  }

  /* ---------- Dächer ---------- */
  roofSurface(m, c, l, hr, prof, col, y = .07, ins = INSET - .1, join = null, col2 = null, mat = MAT.ROOF, ribs = null, ribCol = null) {
    const o = this.p.cells[c], n = o.n, r = this.p.levelR(l + 1) + y, O = this.outline(c, l, ins, r), ctr = V.mul(o.dir, r), S = 6, ring = [];
    const rf = o.nb.map(q => this.joined(c, q, l) && (join ? join(q) : this.rg[q * this.L + l] && this.rg[q * this.L + l] === this.rg[c * this.L + l])), cT = k => rf[(k + n - 1) % n] && rf[k % n] ? 1 : 0;
    for (const s of O.segs) {
      const a = O.pts[s.a], b = O.pts[s.b], div = s.ex ? (s.edge < 0 ? 1 : ROOF_DIV) : 8;
      for (let i = 0; i < div; i++) { const t = i / div; let h = 0; if (!s.ex) { const k = s.edge, md = rf[k] ? 1 : 0; h = t < .5 ? mix(cT(k), md, t * 2) : mix(md, cT(k + 1), t * 2 - 1); } ring.push([this.along(a, b, t), h]); }
    }
    const N = ring.length, P = [], G = [];
    for (let s = 0; s <= S; s++) { P[s] = []; G[s] = []; for (let i = 0; i < N; i++) { const p = s === S ? ring[i][0] : V.lerp(ctr, ring[i][0], s / S), h = hr * prof(mix(1, ring[i][1], s / S)); P[s][i] = V.mad(p, V.norm(p), h); G[s][i] = [0, 0, 0]; } }
    const add = (a, b, cc) => { let f = V.cross(V.sub(P[b[0]][b[1]], P[a[0]][a[1]]), V.sub(P[cc[0]][cc[1]], P[a[0]][a[1]])); if (V.dot(f, o.dir) < 0) f = V.mul(f, -1); for (const q of [a, b, cc]) { const w = G[q[0]][q[1]]; w[0] += f[0]; w[1] += f[1]; w[2] += f[2]; } };
    const T = [];
    for (let s = 0; s < S; s++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; const A = [[s, i], [s + 1, i], [s + 1, j]], B = [[s, i], [s + 1, j], [s, j]]; A.k = B.k = i; T.push(A); if (s) T.push(B); }
    T.forEach(t => add(...t));
    let cn = [0, 0, 0]; G[0].forEach(q => { cn = V.add(cn, q); }); G[0] = G[0].map(() => cn);
    const nn = G.map(row => row.map(V.norm));
    for (const t of T) m.triC(...t.map(q => P[q[0]][q[1]]), ...t.map(q => nn[q[0]][q[1]]), ...t.map(q => tone(col2 && t.k % 2 ? col2 : col, .86 + .14 * (1 - q[0] / S) + .1 * ring[q[1]][1])), mat);
    if (ribs) for (let i = 0; i < N; i += 4) for (let s = 0; s < S; s++) ribs.rod(P[s][i], P[s + 1][i], .014, .014, ribCol, 0, 4, false);
  }
  eaves(m, c, l, col) {
    const r = this.p.levelR(l + 1), O = (i, y) => this.outline(c, l, i, r + y), d = INSET, k = tone(col, .78);
    this.strip(m, O(d, -.03), O(d - .1, -.03), k, k, 0, null, ROOF_DIV); this.strip(m, O(d - .1, -.03), O(d - .1, .07), k, tone(col, .92), 0, null, ROOF_DIV);
  }
  roof(m, g, c, l, type, col, trim, col2 = null) {
    const o = this.p.cells[c], r = this.p.levelR(l + 1), roof = col.roof, q = this.rnd(c, l, 21), H = Math.PI / 2;
    const local = (y, f, a = 0) => { const X = V.rot(o.ax, o.dir, a), F = [V.mul(o.dir, r + y), X, o.dir, V.cross(X, o.dir)]; m.push(...F); g.push(...F); f(); m.pop(); g.pop(); };
    const pr = { hip: t => Math.sin(t * H) ** .85, dome: t => Math.sqrt(1 - (1 - t) ** 2), cone: t => .22 * Math.sin(t * H) + .78 * t ** 1.7, ogive: t => .55 * t + .45 * Math.sin(t * H) };
    if (type === 'rezept') { this.eaves(m, c, l, roof); this.roofSurface(m, c, l, .34, pr.dome, roof, .07, INSET - .1, null, col2); local(.36, () => { m.lathe([[.5, -.14], [.5, .05], [.46, .07], [0, .075]], 18, trim); m.push([0, .07, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.4); m.fein(1.3, () => this.mixTop(m, this.mixAt[c], c)); m.pop(); }, q * TAU); return; }
    if (type !== 'garden' && type !== 'hip' && type !== 'glass' && this.loneRoof(m, c, l, type, col, trim, local, q)) return;
    if (type === 'garden') {
      this.note('garten', c); const O = (i, y) => this.outline(c, l, i, r + y);
      this.strip(m, O(INSET - .045, -.03), O(INSET - .045, .09), trim, trim); this.strip(m, O(INSET - .045, .09), O(INSET + .05, .09), trim, trim);
      this.fan(m, O(INSET + .04, .045), V.mul(o.dir, r + .055), o.dir, hex('#78b98a'));
      const rail = O(INSET + .01, .32), foot = O(INSET + .01, .08);
      for (const s of rail.segs) if (s.ex) { m.rod(rail.pts[s.a], rail.pts[s.b], .017, .017, roof, 0, 5, false); for (const q of s.edge >= 0 ? [s.a, s.b] : [s.a]) m.ball(rail.pts[q], .019, roof, 0, { seg: 6, rings: 3 }); m.rod(foot.pts[s.a], rail.pts[s.a], .013, .013, roof, 0, 5, false); if (s.edge >= 0) m.rod(V.lerp(foot.pts[s.a], foot.pts[s.b], .5), V.lerp(rail.pts[s.a], rail.pts[s.b], .5), .013, .013, roof, 0, 5, false); }
      if (this.get(c, l + 2)) return;
      local(.05, () => {
        const put = (n, x, z, s, a) => { m.push([x, 0, z], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)], s); const v0 = m.v.length; SM.props[n](m); const tc = [hex('#7cc79a'), hex('#e9a7b7'), hex('#a9d58b')][Math.floor(q * 3)]; for (let i = v0; i < m.v.length; i += 13) if (m.v[i + 12] === 255) { m.v[i + 6] *= tc[0]; m.v[i + 7] *= tc[1]; m.v[i + 8] *= tc[2]; m.v[i + 12] = 128; } m.pop(); };
        if (q < .12) { this.note('pool', c); m.lathe([[.44, 0], [.44, .09], [.38, .09], [.38, .05]], 18, C.cream); m.lathe([[.385, .06], [0, .061]], 18, hex(this.p.theme.water), MAT.METAL); m.push([.12, .075, .05], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.08, .03, C.pink, 0, 12, 6).pop(); put('parasol', -.3, -.34, .75, 0); } else if (q < .24) { put('parasol', 0, .12, .95, 0); put('bench', .3, .16, .7, 1.6); put('bench', -.3, .16, .7, -1.6); put('bush', .2, -.32, .8, 0); } else if (q < .34) { put('hive', -.16, .1, .9, .4); put('hive', .14, .16, .9, -.3); put('flower', .3, -.1, 1.2, 0); put('flower', -.3, -.2, 1.2, 2); } else if (q < .48) { put('tree', -.2, .1, .62, 1); put('bench', .22, -.1, .8, 2.2); } else if (q < .7) { put('veg', 0, .16, .8, 0); put('scope', .16, -.24, .7, 2); put('bush', -.3, -.18, .8, 0); } else { put('laundry', 0, .1, .75, .5); put('bush', .3, -.25, .9, 1); put('flower', -.28, -.22, 1, 0); }
        put('lantern', -.05, -.38, .75, 0);
      }, q * TAU);
      return;
    }
    this.eaves(m, c, l, roof); const st = SM.ROOFS[this.rs[c * this.L + l]];
    if (type === 'hip' || type === 'glass') {
      const hr = st.h, gab = this.gableEdges(c, l), host = l === this.topOf(c) && (this.crown[c] || this.mixAt[c]); this.roofSurface(m, c, l, st.h, st.p, roof, .07, INSET - .1, null, col2); if (o.nb.some(x => this.roofed(x, l))) this.note('dach', c); if (st.key) this.note(st.key, c);
      if (host && this.crown[c]) { local(hr + .05, () => m.fein(1.35, () => this.crownTop(m, g, c, r + hr, col, trim)), q * TAU); }
      else if (host) local(hr + .04, () => { m.lathe([[.46, -.3], [.46, .04], [.42, .06], [0, .065]], 16, trim); m.push([0, .06, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 1.15); m.fein(1.3, () => this.mixTop(m, this.mixAt[c], c)); m.pop(); }, q * TAU);
      else if (type === 'glass') {
        this.note('glashaus', c);
        local(st.h + .04, () => {
          m.lathe([[.62, -.12], [.62, .1], [.55, .1]], 24, trim); m.lathe([[.56, .06], [0, .07]], 20, hex('#6fae7c'));
          g.ball([0, .1, 0], .57, C.cyan, MAT.GLASS, { from: 0, rings: 8, seg: 24 }); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; m.push([0, .1, 0], [Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0]).torus(.57, .018, trim, 0, 16, 5, 0, Math.PI).pop(); }
          for (let i = 0; i < 6; i++) { const a = i * 2.4, R = .12 + i * .05; m.ball([Math.cos(a) * R, .14, Math.sin(a) * R], .1 + hash(c, i) * .05, i % 2 ? C.green : C.green2, 0, { seg: 10, rings: 6 }); m.ball([Math.cos(a) * R, .27, Math.sin(a) * R], .03, i % 3 ? C.pink : C.gold, 0, { seg: 8, rings: 5 }); }
          m.ball([0, .3, 0], .05, C.warm, MAT.LAMP);
        }); return;
      }
      // Aufbauten
      if (host) ; else if (q < .24) { local(hr - .16, () => { m.rod([.16, 0, .1], [.16, .36, .1], .075, .065, C.cream, 0, 10); m.rod([.16, .34, .1], [.16, .4, .1], .095, .095, roof, 0, 10); }, q * 20); this.addPuff(c, V.mul(o.dir, r + hr + .3)); }
      else if (q < .33) local(hr - .02, () => { m.rod([0, 0, 0], [0, .34, 0], .018, .014, C.steel, MAT.METAL); m.push([0, .37, .02], [1, 0, 0], [0, .75, .66], [0, -.66, .75]).lathe([[0, 0], [.1, .025], [.19, .09], [.18, .095], [.09, .04], [0, .02]], 16, C.cream).rod([0, 0, 0], [0, .16, 0], .008, .008, C.steel).ball([0, .17, 0], .024, C.red, MAT.BLINK).pop(); }, q * 40);
      else if (q < .43) local(hr, () => { m.push([0, .06, 0], [1, 0, 0], [0, .86, .5], [0, -.5, .86]); m.box([0, 0, 0], [.52, .03, .34], C.steel); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) m.box([-.185 + i * .123, .017, -.077 + j * .154], [.11, .012, .14], hex('#3e5aa8'), MAT.METAL, .003); m.pop(); m.rod([0, -.15, 0], [0, .05, 0], .03, .03, C.steel2); }, q * 30);
      else if (q < .51) { this.note('storch', c); local(hr - .03, () => { m.rod([0, 0, 0], [0, .14, 0], .03, .03, C.bark); m.lathe([[.08, .12], [.2, .2], [.18, .24], [.06, .18], [0, .18]], 10, C.plank); m.ball([0, .32, 0], .09, C.white, 0, { sz: 1.4, seg: 9 }); m.rod([0, .36, .08], [0, .52, .13], .02, .016, C.white); m.ball([0, .54, .14], .035, C.white, 0, { seg: 7, rings: 5 }); m.rod([0, .54, .16], [0, .52, .29], .014, .003, C.red); m.ball([0, .31, -.13], .05, C.dark, 0, { sz: 1.5, seg: 7, rings: 4 }); }, q * 50); }
      else if (q < .58) local(hr - .02, () => { m.rod([0, 0, 0], [0, .34, 0], .012, .01, C.dark); m.box([0, .24, 0], [.26, .015, .015], C.dark); m.push([0, .4, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).box([0, 0, 0], [.18, .06, .012], C.gold, MAT.METAL).box([.09, .05, 0], [.05, .09, .012], C.gold, MAT.METAL).box([-.1, .04, 0], [.04, .1, .012], C.gold, MAT.METAL).pop(); }, q * 50);
      const ex = o.nb.map((x, k) => this.joined(c, x, l) ? -1 : k).filter(k => k >= 0); for (const k of ex) if (!gab.includes(k) && this.rnd(c, k, 44) < .3) { this.dormer(m, c, l, k, hr, st.p, col, trim); this.note('gaube', c); }
      return;
    }
    if (type === 'dome') {
      this.note('kuppel', c); this.roofSurface(m, c, l, .62, pr.dome, roof);
      local(.67, () => { m.lathe([[.15, -.04], [.15, .04], [.09, .07], [0, .075]], 14, trim); if (q < .5) { m.rod([0, .06, 0], [0, .34, 0], .014, .01, C.steel); m.ball([0, .36, 0], .035, C.gold, MAT.METAL); m.torus(.0, .0, C.gold, 0, 3, 3); } else { m.rod([0, .05, 0], [0, .17, 0], .06, .055, C.cream, 0, 10); m.rod([0, .16, 0], [0, .2, 0], .08, .08, roof, 0, 10); } });
      if (q >= .5) this.addPuff(c, V.mul(o.dir, r + .9));
    } else if (type === 'cone') {
      this.note('spitz', c); this.roofSurface(m, c, l, 1.3, pr.cone, roof); local(1.36, () => { m.ball([0, .03, 0], .06, C.warm, MAT.LAMP); m.push([0, .03, 0], [1, 0, 0], [.0, .92, .38], [0, -.38, .92]).torus(.12, .012, C.gold, MAT.METAL, 18, 5).pop(); });
    } else if (type === 'observatory') {
      this.note('stern', c); this.roofSurface(m, c, l, .1, pr.dome, roof);
      local(.1, () => {
        m.lathe([[.6, 0], [.6, .1], [.57, .12]], 26, trim); m.ball([0, .1, 0], .57, C.cream, 0, { from: 0, rings: 9, seg: 28 });
        m.push([0, .1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); const pt = (a, x) => { const R = .583; return [x, Math.sin(a) * R, Math.cos(a) * R]; };
        for (let i = 0; i < 10; i++) { const a = .22 + i * .15, b = a + .15; for (const [x0, x1, cc, dr] of [[-.11, .11, C.dark, 0], [-.145, -.11, roof, .012], [.11, .145, roof, .012]]) { const nn = V.norm(pt((a + b) / 2, 0)), L = p => V.mad(p, nn, dr); m.quad(L(pt(a, x0)), L(pt(a, x1)), L(pt(b, x1)), L(pt(b, x0)), nn, cc); } }
        m.rod([0, .2, .25], [0, .62, .68], .075, .095, roof, 0, 14); m.rod([0, .6, .66], [0, .635, .695], .11, .11, C.gold, MAT.METAL, 14); m.rod([0, .637, .697], [0, .64, .7], .085, .085, C.cyan, MAT.LAMP, 14); m.pop();
      }, q * TAU);
    } else if (type === 'rocket') {
      this.note('rakete', c); this.roofSurface(m, c, l, 1.75, pr.ogive, roof);
      local(1.8, () => { m.rod([0, -.04, 0], [0, .42, 0], .03, .01, C.steel, MAT.METAL); m.tag = Math.floor(q * 255); m.ball([0, .45, 0], .055, C.red, MAT.BLINK); m.tag = 128; m.push([0, .1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.07, .015, C.gold, MAT.METAL).pop(); });
      const O = this.outline(c, l, INSET, r - .9); // Flossen
      for (let k = 0; k < o.n; k += 2) { const s = O.segs.find(x => x.edge === k), p = O.pts[s.a], out = V.tangent(p, o.dir), side = V.cross(o.dir, out); m.push(V.mad(p, out, -.03), out, o.dir, V.cross(out, o.dir)); const sh = [[0, 0], [.24, -.22], [.27, .12], [0, .75]]; m.plate(sh, -.03, .03, roof); m.push([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1]).plate(sh, .02, .03, roof).pop(); m.pop(); }
    }
  }
  addPuff(c, p) { this.puffs.get(c).push(p); }

  /* ---------- Verbindungen ---------- */
  buildBridge(m, g, c, l, k) {
    { const n = this.p.cells[c].nb; if (this.kindAt(n[k], l) === BURG && this.kindAt(n[k + 3], l) === BURG) { this.stoneBridge(m, c, l, k); return; } } this.note('bruecke', c); const o = this.p.cells[c], r = this.p.levelR(l), e = q => V.mul(V.norm(V.add(o.corners[q], o.corners[(q + 1) % 6])), r + .43);
    let A = e(k), B = e(k + 3); const dir = V.norm(V.sub(B, A)); const tief = q => INSET + (this.kindAt(o.nb[q], l) === BURG ? .16 : .05); A = V.mad(A, dir, -tief(k)); B = V.mad(B, dir, tief(k + 3)); // Türme sind rund, dort reicht die Röhre weiter hinein
    const n = 8, col = this.pal(o.nb[k], l), P = i => { const t = i / n, p = V.lerp(A, B, t); return V.mul(V.norm(p), r + .43 + Math.sin(t * Math.PI) * .1); };
    for (const s of [-1, 1]) { const L = Array.from({ length: n + 1 }, (_, i) => { const T = V.norm(V.sub(P(Math.min(n, i + 1)), P(Math.max(0, i - 1)))), U = V.tangent(o.dir, T); return V.add(V.mad(P(i), U, -.044), V.mul(V.cross(U, T), s * .305)); }); m.schlauch(L, L.map(() => .02), tone(col.wall, 1.08), 0, 7); } // runder Rand, auf dem das Glas sitzt
    for (let i = 0; i < n; i++) {
      const a = P(i), b = P(i + 1), len = V.dist(a, b), Z = V.norm(V.sub(b, a)), Y = V.tangent(o.dir, Z), X = V.cross(Y, Z);
      for (const q of [m, g]) q.push(a, X, Z, V.cross(X, Z)); // Röhrenachse = lokales Y
      const up = V.dot(V.cross(X, Z), o.dir) > 0 ? 1 : -1, s = up > 0 ? Math.PI : 0;
      m.lathe([[.31, 0], [.31, len + .004]], 16, col.wall, 0, { a0: s + .15, a1: s + Math.PI - .15 }); m.lathe([[.27, 0], [.27, len]], 8, C.plank, 0, { a0: s + .7, a1: s + Math.PI - .7 });
      g.lathe([[.3, 0], [.3, len + .003]], 16, C.cyan, MAT.GLASS, { a0: s + Math.PI - .15, a1: s + TAU + .15 });
      if (i % 2 === 0 || i === n - 1) { m.torus(.312, .028, col.roof, 0, 22, 6); if (i && i < n - 1) m.ball([0, 0, up * .25], .04, C.warm, MAT.LAMP, { seg: 7, rings: 5 }); }
      m.quad([-.22, 0, -up * .16], [.22, 0, -up * .16], [.22, len, -up * .16], [-.22, len, -up * .16], [0, 0, up], C.plank);
      m.pop(); g.pop();
    }
  }
  stringLights(m, c) {
    const o = this.p.cells[c]; if (o.n !== 6) return;
    for (let k = 0; k < 3; k++) if (this.get(o.nb[k], o.alt) && this.get(o.nb[k + 3], o.alt)) {
      this.note('lichter', c); const r = this.p.levelR(o.alt) + .9, e = q => V.mul(V.norm(V.add(o.corners[q], o.corners[(q + 1) % 6])), r);
      let A = e(k), B = e(k + 3); const d = V.norm(V.sub(B, A)); A = V.mad(A, d, -.1); B = V.mad(B, d, .1); const cols = ['#ffd08a', '#ff9d8a', '#9ff0d0', '#a9c8ff', '#ffb0dc'].map(hex);
      const P = t => V.mad(V.lerp(A, B, t), o.dir, -Math.sin(t * Math.PI) * .13);
      for (let i = 0; i < 12; i++) m.rod(P(i / 12), P((i + 1) / 12), .007, .007, C.dark, 0, 4, false);
      for (let i = 1; i < 9; i++) m.ball(V.mad(P(i / 9), o.dir, -.045), .035, cols[i % 5], MAT.LAMP, { seg: 11, rings: 7 }); return;
    }
  }
  biodome(m, g, c) {
    this.note('biodom', c); const o = this.p.cells[c], F = [V.mul(o.dir, this.p.levelR(o.alt + 1) - .06), o.ax, o.dir, V.cross(o.ax, o.dir)]; m.push(...F); g.push(...F);
    m.torus(1.06, .06, C.cream, 0, 36, 8); g.ball([0, 0, 0], 1.05, C.cyan, MAT.GLASS, { from: 0, rings: 9, seg: 32, sy: .95 });
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; m.push([0, 0, 0], [Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], [0, .95, 0]).torus(1.05, .024, C.cream, 0, 26, 5, 0, Math.PI).pop(); }
    m.push([0, .55, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]).torus(.86, .02, C.cream, 0, 32, 5).pop(); m.ball([0, 1.02, 0], .07, C.gold, MAT.METAL); m.pop(); g.pop();
  }

  /* ---------- Auswahl per Strahl ---------- */
  addPick(c, l) {
    const r = this.p.levelR(l), o = this.p.cells[c], A = this.outline(c, l, .06, r), B = this.outline(c, l, .06, r + SM.H), T = this.pickTris[c], top = V.mul(o.dir, r + SM.H + .45), bot = V.mul(o.dir, r);
    for (const s of A.segs) {
      const a = A.pts[s.a], b = A.pts[s.b], q = B.pts[s.b], d = B.pts[s.a];
      if (s.ex) T.push({ t: [a, b, q], l, face: 'side', edge: s.near }, { t: [a, q, d], l, face: 'side', edge: s.near });
      if (!this.get(c, l + 1)) T.push({ t: [top, d, q], l, face: 'top' }); if (l && !this.get(c, l - 1)) T.push({ t: [bot, a, b], l, face: 'bottom' });
    }
  }
  pick(o, d) {
    let best = 1e9, hit = null;
    for (let c = 0; c < this.p.N; c++) for (const q of this.pickTris[c]) {
      const [a, b, e] = q.t, e1 = V.sub(b, a), e2 = V.sub(e, a), p = V.cross(d, e2), det = V.dot(e1, p); if (Math.abs(det) < 1e-9) continue;
      const s = V.sub(o, a), u = V.dot(s, p) / det; if (u < 0 || u > 1) continue; const k = V.cross(s, e1), v = V.dot(d, k) / det; if (v < 0 || u + v > 1) continue;
      const t = V.dot(e2, k) / det; if (t > 0 && t < best) { best = t; hit = { cell: c, level: q.l, face: q.face, edge: q.edge }; }
    }
    const b = V.dot(o, d);
    for (let a = SM.ALT; a >= 0; a--) { // Gelände: von der höchsten Stufe abwärts die erste Zelle, die so hoch reicht
      const R = this.p.levelR(a), D = b * b - V.dot(o, o) + R * R; if (D <= 0) continue; const t = -b - Math.sqrt(D); if (t <= 0) continue; const p = V.mad(o, d, t), c = this.p.nearest(p); if (this.base(c) < a) continue;
      if (t < best) { best = t; hit = { cell: c, level: -1, face: 'ground' }; } break;
    }
    if (hit) hit.point = V.mad(o, d, best);
    return hit;
  }

  /* ---------- Umgebung: Abstand, Leben, Landeplätze ---------- */
  refresh() {
    const { cells, N } = this.p, D = this.dist.fill(99), Q = []; this.count = 0;
    for (const v of this.vox) if (v) this.count++; for (const o of cells) o.built = this.gf(o.id) ? 1 : 0;
    for (let c = 0; c < N; c++) if (!this.empty(c)) { D[c] = 0; Q.push(c); }
    for (let i = 0; i < Q.length; i++) for (const q of cells[Q[i]].nb) if (D[q] > D[Q[i]] + 1) { D[q] = D[Q[i]] + 1; Q.push(q); }
    const reach = 1.6 + Math.log2(1 + this.count) * .62;
    for (let c = 0; c < N; c++) {
      this.life[c] = Math.max(this.count ? clamp(1.25 - D[c] / reach) : 0, c === this.start ? .75 : 0, this.path[c] ? .5 : 0, this.feat[c] ? .72 : 0, cells[c].pond && !cells[c].pond0 ? .8 : 0, cells[c].nb.some(q => cells[q].pond && !cells[q].pond0) ? .48 : 0, cells[c].alt ? .3 : 0);
      let w = 0; for (const q of cells[c].nb) if (this.gf(q)) w += .3; this.warm[c] = Math.min(1, w + (this.gf(c) ? .5 : 0));
    }
    const ok = c => D[c] >= 2 && D[c] <= 4 && !this.path[c] && !cells[c].pond && !this.feat[c] && c !== this.start && !cells[c].nb.some(q => cells[q].pond || cells[q].alt !== cells[c].alt);
    const max = this.count < 10 ? 0 : Math.min(4, 1 + Math.floor(this.count / 40)); this.pads = this.pads.filter(ok).slice(0, max);
    if (this.pads.length < max) for (const c of cells.map(x => x.id).filter(ok).sort((a, b) => hash(a, 41) - hash(b, 41))) { if (this.pads.length >= max) break; if (this.pads.every(p => V.dist(cells[p].dir, cells[c].dir) * this.p.R > 7)) this.pads.push(c); }
    this.context();
  }
  /** Zusammenhängende Gruppen bestimmen, wie etwas aussieht. Liefert später auch, welche Zellen sich dadurch ändern. */
  context() {
    const { cells, N } = this.p, L = this.L, flood = (ok, link, each) => { const seen = new Uint8Array(N); for (let c = 0; c < N; c++) if (!seen[c] && ok(c)) { const Q = [c]; seen[c] = 1; for (let i = 0; i < Q.length; i++) for (const q of cells[Q[i]].nb) if (!seen[q] && ok(q) && link(Q[i], q)) { seen[q] = 1; Q.push(q); } each(Q); } }, yes = () => true;
    this.castle.fill(0); this.lake.fill(0); this.dragon = -1; let big = 6; const alone = c => this.gf(c) ? this.kindAt(c, this.base(c)) : -1;
    flood(c => alone(c) === BURG, yes, Q => { for (const c of Q) this.castle[c] = Q.length; if (Q.length > big) { big = Q.length; this.dragon = [...Q].sort((a, b) => hash(a, 6) - hash(b, 6)).find(c => { const l = this.topOf(c); return this.kindAt(c, l) === BURG && this.roofType(c, l) === 'zinnen'; }) ?? -1; } });
    for (let c = 0; c < N; c++) if (!this.gf(c)) for (let l = 0; l < L; l++) if (this.kindAt(c, l) === BURG) this.castle[c] = 1;
    flood(c => cells[c].pond, (a, b) => cells[a].alt === cells[b].alt, Q => { for (const c of Q) this.lake[c] = Q.length; });
    this.kinship(flood, alone);
    flood(c => this.path[c] === 5, yes, Q => { const near = f => Q.some(c => cells[c].nb.some(f)), s = near(q => alone(q) === BURG) || Q.length >= 9 ? 2 : near(q => alone(q) === HAUS || this.feat[q] === 2) ? 0 : 1; for (const c of Q) this.wallSt[c] = s; });
    this.next = cells.map((o, c) => [this.fac[c], this.castle[c] > 8 ? 9 : Math.min(2, this.castle[c]), this.dragon === c, this.wallSt[c], this.lake[c] > 6, this.life[c] > .9, this.rs.subarray(c * L, c * L + L).join(''), this.kinSig(c)].join());
  }
  /** Zellen, deren Umgebung sich so verändert hat, dass sie neu gebaut werden müssen */
  changed() { const out = []; this.next.forEach((s, c) => { if (this.sig[c] !== undefined && this.sig[c] !== s && (!this.empty(c) || this.path[c])) out.push(c); }); this.sig = this.next; return out; }
  /** Fassade eines Hauses auf einer Etage */
  facade(c, l) {
    const f = this.fac[c], up = l - this.base(c); if (up >= 4) return { mat: MAT.METAL, tint: hex('#dfe3f2'), mix: .45, windows: .2, key: 'raumhaus' };
    return [{ mat: 0 }, up ? { mat: 0, tint: C.cream, mix: .6, beams: true, windows: .6, key: 'fachwerk' } : { mat: MAT.STONE, tint: C.stone, mix: .55 }, { mat: MAT.BRICK, tint: hex('#d98a6c'), mix: .28, key: 'ziegel', windows: -1 }, { mat: MAT.PLANK, key: 'hafen', windows: -1 }, up ? { mat: MAT.PLANK, tint: hex('#b98a68'), mix: .55, windows: .6 } : { mat: MAT.STONE, tint: C.stone, mix: .7 }, { mat: up ? 0 : MAT.BRICK, tint: up ? null : hex('#c98f86'), mix: .4, windows: -1 },
      { mat: 0, tint: C.cream, mix: up % 2 ? 0 : .45, bunt: true }, { mat: 0, tint: hex('#a9d6b0'), mix: .3, ivy: true }, { mat: MAT.PLANK, tint: hex('#d9654f'), mix: .55 }, { mat: 0, shops: true }][f];
  }

};
