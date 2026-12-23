/* Sternmoos – alles, was sich bewegt: Mooslinge, Frachter, Wolken, Gesteinsring, Funken */
'use strict';

SM.NAMES = ['Pim', 'Olla', 'Knuffo', 'Zibbel', 'Mirre', 'Tapsi', 'Bohne', 'Lumi', 'Krümel', 'Fenno', 'Wuschel', 'Nuri', 'Pelle', 'Schnurz', 'Ida', 'Moppel', 'Tüte', 'Juno', 'Flick', 'Hedda', 'Rumo', 'Quietsch', 'Emmi', 'Bruno', 'Sumsi', 'Gilbert'];

SM.Life = class {
  constructor(colony) {
    this.c = colony; this.p = colony.p; this.folk = []; this.sparks = []; this.r = rng(colony.p.seed + 99); const r = this.r;
    this.ships = [0, 1, 2, 3].map(i => ({ t: -4 - i * 9, pad: -1, a: r() * TAU }));
    this.belt = Array.from({ length: 90 }, () => ({ a: r() * TAU, d: this.p.R * (1.75 + r() * .5), h: (r() - .5) * 1.6, s: .5 + r() * r() * 3, v: .008 + r() * .008, up: V.norm([r() - .5, r() - .5, r() - .5]) }));
    this.sky = Array.from({ length: 9 }, () => { const ax = V.norm([r() - .5, 1.4, r() - .5]); return { ax, d: V.rot(V.tangent([1, r(), r()], ax), ax, r() * TAU), lat: (r() - .5) * 1.3, v: .012 + r() * .014, s: .55 + r() * .6, h: 5.6 + r() * 1.3 }; });
  }
  ok(q) { return this.c.walkable(q) && q !== this.c.start && !this.c.pads.includes(q); }
  spot(m, q) { return this.p.dirAt(q, m.oa, this.c.path[q] ? .12 : .3); }
  /** Standhöhe zwischen zwei Zellen: Wege und Brücken tragen, sonst gilt der Boden */
  foot(d, a, b) { const C = this.c, P = this.p, star = C.path[a] === 4 && C.path[b] === 4; return P.R + (C.pond(a) || C.pond(b) || star ? P.deck(d, a) + (star ? .13 : .03) : P.height(d, a) + (C.path[a] ? .03 : 0)); }
  populate() {
    const want = Math.min(40, Math.ceil(this.c.count / 2.5)), D = this.c.dist;
    this.folk = this.folk.filter(m => this.ok(m.to) && this.ok(m.from));
    if (this.folk.length > want) this.folk.length = want;
    if (this.folk.length < want) {
      const near = this.p.cells.map(o => o.id).filter(q => D[q] === 1 && this.ok(q)); if (!near.length) return;
      const cols = ['#bfe3a3', '#f4e3c2', '#f7c1b5', '#b7dff0', '#d9c6f2', '#9fd6b5'].map(hex);
      while (this.folk.length < want) { const q = near[Math.floor(this.r() * near.length)], i = Math.floor(this.r() * 999); this.folk.push({ from: q, to: q, last: q, t: 1, wait: this.r() * 3, oa: this.r() * TAU, v: .5 + this.r() * .35, col: cols[i % 6], name: SM.NAMES[i % SM.NAMES.length], s: .85 + this.r() * .3, birth: SM.now + this.r() * .8, joy: 0, f: null }); }
    }
  }
  /** Fahrstrecken, Enten und Wal: wird nach jeder Änderung am Gelände oder Gleis neu bestimmt */
  survey() {
    const C = this.c, P = this.p, { cells } = P, seen = new Set(); this.trains = [];
    const rail = c => C.path[c] === 3 && (!C.gf(c) || C.openings(c).length > 0), next = c => { const K = C.gf(c) ? C.openings(c) : C.links(c); return cells[c].nb.map((q, k) => [q, k]).filter(([q, k]) => rail(q) && K.includes(k)); };
    for (const o of cells) {
      if (!rail(o.id) || seen.has(o.id)) continue; const Q = [o.id]; seen.add(o.id); for (let i = 0; i < Q.length; i++) for (const [q] of next(Q[i])) if (!seen.has(q)) { seen.add(q); Q.push(q); } if (Q.length < 4) continue;
      let best = [], loop = false; for (const s of [...Q.filter(c => next(c).length === 1), ...Q].slice(0, 6)) { // möglichst lange Strecke, geradeaus bevorzugt
        const way = [s], used = new Set(way); let c = s, from = -1, ring = false; for (;;) { const n = next(c), h = cells[c].n, gap = k => from < 0 ? 3 : Math.min(Math.abs(k - from), h - Math.abs(k - from)); const go = n.filter(([q, k]) => !used.has(q) && gap(k) >= 1).sort((a, b) => gap(b[1]) - gap(a[1]))[0]; if (!go) { ring = way.length > 4 && n.some(([q]) => q === s); break; } const prev = c; c = go[0]; from = cells[c].nb.indexOf(prev); used.add(c); way.push(c); } if (way.length > best.length || (way.length === best.length && ring)) { best = way; loop = ring; }
      }
      if (best.length < 4) continue; const pts = [], n = best.length; best.forEach((c, i) => { const a = best[i - 1] ?? (loop ? best[n - 1] : -1), b = best[i + 1] ?? (loop ? best[0] : -1), ka = cells[c].nb.indexOf(a), kb = cells[c].nb.indexOf(b); for (const q of C.course(c, ka, kb, 8).slice(pts.length ? 1 : 0)) pts.push(V.mul(q.d, P.R + q.h + .062)); });
      const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + V.dist(pts[i], pts[i - 1])); this.trains.push({ pts, len, total: len[len.length - 1], loop, s: 0, dir: 1, wait: 0, cars: n > 7 ? 3 : 2, col: SM.PALETTE[(o.id * 3) % 8].roof }); C.note('bahn', 0); if (this.trains.length > 3) break;
    }
    this.ducks = []; this.whale = null; const wet = cells.filter(o => o.pond && !C.gf(o.id) && !C.path[o.id]); for (const o of wet) if (C.lake[o.id] >= 2 && C.dist[o.id] <= 3 && hash(o.id, 5, 1) < .4 && this.ducks.length < 24) for (let i = 0; i < 3; i++) this.ducks.push({ c: o.id, a: hash(o.id, 8) * TAU + i * .42, r: .36 + i * .05, s: i ? .62 : 1, v: .22 + hash(o.id, 9) * .15 });
    if (this.ducks.length) C.note('enten', 0); const deep = wet.filter(o => C.lake[o.id] >= 7 && o.nb.every(q => C.pond(q) && !C.gf(q))); if (deep.length) { this.whale = { c: deep[0].id, t: 3 }; C.note('wal', 0); }
  }
  along(T, s) { let a = 0, b = T.len.length - 1; if (T.loop) s = (s % T.total + T.total) % T.total; s = clamp(s, 0, T.total); while (b - a > 1) { const m = a + b >> 1; T.len[m] <= s ? a = m : b = m; } return V.lerp(T.pts[a], T.pts[b], (s - T.len[a]) / (T.len[b] - T.len[a] || 1)); }
  machines(dt, time, R) {
    const by = {}; for (const k of ['sails', 'rotor', 'wheel', 'ferris', 'carousel', 'swing', 'beam', 'tram', 'wagon', 'duck', 'whale']) by[k] = [];
    for (const list of this.c.spin.values()) for (const q of list) { const a = time * q.v; by[q.type].push(q.flat ? { ...q, f: V.rot(V.tangent(q.f, q.up), q.up, a) } : { ...q, up: V.rot(V.tangent(q.up, q.f), q.f, a) }); }
    for (const T of this.trains || []) {
      const gap = .5, tail = (T.cars - 1) * gap; if (T.wait > 0) T.wait -= dt; else { T.s += dt * .85 * T.dir; if (!T.loop && (T.s > T.total - .3 && T.dir > 0 || T.s < tail + .3 && T.dir < 0)) { T.dir *= -1; T.wait = 2; } }
      for (let i = 0; i < T.cars; i++) { const s = T.s - i * gap, p = this.along(T, s), a = this.along(T, s + .12), b = this.along(T, s - .12), up = V.norm(p), f = V.norm(V.sub(a, b)), U = V.tangent(up, f); by[i ? 'wagon' : 'tram'].push({ p, up: U, f: i || T.dir > 0 || T.loop ? f : f, s: 1, col: i ? C.steel : T.col }); }
    }
    for (const d of this.ducks || []) { const a = d.a + time * d.v, o = this.p.cells[d.c], n = this.p.dirAt(d.c, a, d.r), t = this.p.dirAt(d.c, a + .1, d.r); by.duck.push({ p: V.mul(n, this.p.levelR(o.alt) + SM.WATER + Math.sin(time * 2 + d.a) * .012), up: n, f: V.tangent(V.sub(t, n), n), s: d.s }); }
    if (this.whale) { const w = this.whale; w.t += dt; const T = 17, q = w.t % T, o = this.p.cells[w.c], up = o.dir, base = this.p.levelR(o.alt) + SM.WATER; if (q < 5) { const x = q / 5, y = Math.sin(x * Math.PI), f0 = V.rot(o.ax, up, Math.floor(w.t / T) * 2.1), f = V.norm(V.mad(f0, up, Math.cos(x * Math.PI) * .75)); by.whale.push({ p: V.mad(V.mul(up, base - .75 + y * 1.05), f0, (x - .5) * 1.1), up: V.tangent(up, f), f, s: .95 * smooth(0, .12, Math.min(x, 1 - x)) }); if (q > 1.6 && q < 2.8 && Math.random() < .5) this.burst(V.mad(V.mul(up, base + .55), f0, (x - .5) * 1.1), [hex('#e6fbff'), hex('#a9dcf5')], 2, 1.3); if (Math.abs(q - 4.3) < dt) this.burst(V.mul(up, base), [hex('#e6fbff')], 16, 1.6); } }
    for (const k in by) R.setInstances(k, by[k]);
  }
  burst(p, cols, n = 14, sp = 1.6) { const up = V.norm(p); for (let i = 0; i < n; i++) this.sparks.push({ p: [...p], v: V.add(V.mul(up, sp * (.5 + Math.random())), [(Math.random() - .5) * sp * 1.6, (Math.random() - .5) * sp * 1.6, (Math.random() - .5) * sp * 1.6]), t: 0, d: .5 + Math.random() * .6, col: cols[i % cols.length], s: .6 + Math.random() * 1.3 }); }
  greet(m, R) { m.joy = 1.6; m.wait = Math.max(m.wait, 1.6); this.sparks.push({ heart: true, p: V.mad(m.pos, V.norm(m.pos), .42), v: V.mul(V.norm(m.pos), .45), t: 0, d: 1.7, s: 1.5 }); }
  update(dt, time, eye, R) {
    const D = this.c.dist, folk = [];
    for (const m of this.folk) {
      m.joy = Math.max(0, m.joy - dt);
      if (m.wait > 0) m.wait -= dt;
      else { m.t += dt * m.v / 1.9 * (this.c.path[m.to] ? 1.35 : 1); if (m.t >= 1) {
        m.last = m.from; m.from = m.to; m.t = 0; const o = this.p.cells[m.from].nb.filter(q => this.ok(q) && D[q] <= 3 && this.c.canStep(m.from, q)); if (!o.length) { m.t = 1; m.wait = 2; } else {
          const w = o.map(q => (this.c.path[q] ? 5 : 1) * (q === m.last ? .12 : 1) * (D[q] === 1 ? 1.6 : 1)); let k = this.r() * w.reduce((a, b) => a + b), i = 0; while (i < o.length - 1 && (k -= w[i]) > 0) i++; m.to = o[i]; if (this.r() < .3) m.wait = 1 + this.r() * 4;
        } } }
      const A = this.spot(m, m.from), B = this.spot(m, m.to), t = m.from === m.to ? 1 : m.t, moving = m.wait <= 0, up = V.norm(V.lerp(A, B, t)); let p = V.mul(up, t < .5 ? this.foot(up, m.from, m.to) : this.foot(up, m.to, m.from));
      const hop = m.joy > 0 ? Math.abs(Math.sin(m.joy * 9)) * .22 : moving ? Math.abs(Math.sin(time * 7 * m.v + m.oa)) * .06 : 0; p = V.mad(p, up, hop);
      let want = V.dist(A, B) > .01 && !m.joy ? V.tangent(V.sub(B, A), up) : m.joy ? V.tangent(V.sub(eye, p), up) : m.f || V.tangent(this.p.cells[m.from].ax, up);
      m.f = V.tangent(m.f ? V.lerp(m.f, want, Math.min(1, dt * 7)) : want, up); m.pos = p; folk.push({ p, up: V.norm(V.mad(up, V.cross(up, m.f), moving ? Math.sin(time * 7 * m.v + m.oa) * .09 : 0)), f: m.f, s: m.s, birth: m.birth, col: m.col });
    }
    R.setInstances('mossling', folk);
    this.machines(dt, time, R);
    const ships = []; // Anflug, Pause, Abflug
    this.ships.forEach((s, i) => {
      s.t += dt; if (s.t < 0) return; if (s.pad < 0) { s.pad = this.c.pads[i] ?? -1; if (s.pad < 0) { s.t = -3; return; } }
      if (!this.c.pads.includes(s.pad) && s.t < 17) s.t = 17; const c = this.p.cells[s.pad], up = c.dir; let h = 0; if (s.t < 8) h = (1 - s.t / 8) ** 2.4; else if (s.t > 17) h = ((s.t - 17) / 7) ** 2.4;
      if (s.t > 24) { s.t = -5 - this.r() * 14; s.pad = -1; return; }
      const side = V.rot(c.ax, up, s.a), hov = h > 0 && h < .02 ? Math.sin(time * 3) * .02 : 0; const p = V.add(V.mul(up, this.p.R + .1 + c.alt * SM.H + this.p.groundH(up) + h * 15 + hov), V.mul(side, h * h * 34)); const fw = V.mul(side, s.t < 8 ? -1 : 1), tilt = h > 0 ? Math.min(.5, h * 2) : 0; const f = V.norm(V.mad(fw, up, s.t < 8 ? -tilt : tilt)), U = V.norm(V.cross(f, V.cross(up, fw)));
      ships.push({ p, up: V.dot(U, up) > 0 ? U : V.mul(U, -1), f, s: 1.15 * smooth(1, .75, h) }); if (h > 0 && h < .035 && Math.random() < .3) this.burst(V.mul(up, this.p.R + .15 + c.alt * SM.H), [hex('#e7dfe9')], 2, .8);
    }); R.setInstances('ship', ships);
    const ax = V.norm([.22, 1, -.14]), bx = V.tangent([1, 0, 0], ax), by = V.cross(ax, bx), col = hex(this.p.theme.rock);
    R.setInstances('aster', this.belt.map(b => { const a = b.a + time * b.v, p = V.add(V.add(V.mul(bx, Math.cos(a) * b.d), V.mul(by, Math.sin(a) * b.d)), V.mul(ax, b.h)); const u = V.rot(b.up, ax, time * .2 * b.v * 40); return { p, up: u, f: V.tangent([.3, .5, .8], u), s: b.s * smooth(9, 17, V.dist(p, eye)), col }; }));
    const n = Math.floor(smooth(.16, .6, this.air || 0) * 9.99);
    R.setInstances('cloud', this.sky.slice(0, n).map(q => { const d = V.norm(V.mad(V.rot(q.d, q.ax, time * q.v), q.ax, q.lat)), p = V.mul(d, this.p.R + q.h); return { p, up: d, f: V.tangent(V.cross(q.ax, d), d), s: q.s * smooth(5, 13, V.dist(p, eye)) }; }));
    this.sparks = this.sparks.filter(s => (s.t += dt) < s.d); const sp = [], he = [];
    for (const s of this.sparks) { s.p = V.mad(s.p, s.v, dt); const up = V.norm(s.p); if (!s.heart) s.v = V.mad(V.mul(s.v, 1 - dt * 1.5), up, -dt * 2.2); const f = s.heart ? V.tangent(V.sub(eye, s.p), up) : V.tangent([Math.sin(s.t * 9), 1, Math.cos(s.t * 9)], up); (s.heart ? he : sp).push({ p: s.p, up, f, s: s.s * Math.sin(Math.min(1, s.t / s.d) * Math.PI) ** .6, col: s.col }); }
    R.setInstances('spark', sp); R.setInstances('heart', he);
  }
};
