/* Sternmoos – alles, was sich bewegt: Mooslinge, Frachter, Wolken, Gesteinsring, Funken */
'use strict';

SM.NAMES = ['Pim', 'Olla', 'Knuffo', 'Zibbel', 'Mirre', 'Tapsi', 'Bohne', 'Lumi', 'Krümel', 'Fenno', 'Wuschel', 'Nuri', 'Pelle', 'Schnurz', 'Ida', 'Moppel', 'Tüte', 'Juno', 'Flick', 'Hedda', 'Rumo', 'Quietsch', 'Emmi', 'Bruno', 'Sumsi', 'Gilbert', 'Mio', 'Fips', 'Lotte', 'Knopf', 'Henni', 'Piet', 'Nelke', 'Jupp', 'Trudi', 'Ole', 'Minna', 'Kasimir', 'Rosine', 'Tilda', 'Bommel', 'Greta', 'Fiete', 'Pepe', 'Alma', 'Zimt', 'Wanda', 'Kuno', 'Edda', 'Muckel', 'Frieda', 'Toni', 'Socke', 'Hilde', 'Benno', 'Klecks', 'Paula', 'Murmel', 'Ottilie', 'Keks'];

SM.Life = class {
  constructor(colony, slot, K, R) {
    this.c = colony; this.p = colony.p; this.slot = slot; this.K = K; this.R = R; this.ships = []; this.raum = null; this.folk = K.leute.get(slot) || []; { const wer = colony.p.themeId + '/' + colony.p.seed; if (this.folk.mond && this.folk.mond !== wer) { this.folk = []; K.unterwegs = K.unterwegs.filter(u => ![u.m.heim, u.m.job, u.welt, u.dort].includes(slot)); } this.folk.mond = wer; } K.leute.set(slot, this.folk); this.sparks = []; this.r = rng(colony.p.seed + 99); const r = this.r;
    this.belt = Array.from({ length: 90 }, () => ({ a: r() * TAU, d: this.p.R * (1.75 + r() * .5), h: (r() - .5) * 1.6, s: .5 + r() * r() * 3, v: .008 + r() * .008, up: V.norm([r() - .5, r() - .5, r() - .5]) }));
    this.sky = Array.from({ length: 9 }, () => { const ax = V.norm([r() - .5, 1.4, r() - .5]); return { ax, d: V.rot(V.tangent([1, r(), r()], ax), ax, r() * TAU), lat: (r() - .5) * 1.3, v: .012 + r() * .014, s: .55 + r() * .6, h: 5.6 + r() * 1.3 }; });
  }
  ok(q) { return this.c.walkable(q) && q !== this.c.start && !this.c.pads.includes(q); }
  spot(m, q) {
    /* Gilt bis zur nächsten Änderung am Mond; gefragt wird mehrmals je Bild und Figur */
    const N = this.nahbei, M = m.spots; if (N && M?.N === N) { const alt = M.q.indexOf(q); if (alt >= 0) return M.d[alt]; }
    let d = this.p.dirAt(q, m.oa, this.c.path[q] ? this.c.stufen?.has(q) ? .05 : .06 : .3); const R = this.p.R; for (const o of this.hindernisse?.get(q) || []) { // nie mitten in Brunnen oder Baum stehen
      const e = V.norm(o.p), l = V.dist(d, e) * R, soll = o.r + .13; if (l >= soll) continue; const w = V.tangent(l > .02 ? V.sub(d, e) : V.rot(this.p.cells[q].ax, e, m.oa), e); d = V.norm(V.mad(e, w, soll / R)); }
    if (N) { const S = M?.N === N ? M : m.spots = { N, q: [-1, -1], d: [null, null], i: 0 }; S.q[S.i] = q; S.d[S.i] = d; S.i ^= 1; } return d;
  }
  /** Standhöhe zwischen zwei Zellen: Wege und Brücken tragen, sonst gilt der Boden */
  foot(d, a, b) { const h = this.boden(d, a, b), S = this.c.stufen; return S?.size ? Math.max(h, this.stufe(d, S.get(a)), a === b ? 0 : this.stufe(d, S.get(b))) : h; }
  /** Oberkante der Treppenstufe unter einem Punkt, 0 ohne Treppe */
  stufe(d, L) { let h = 0; if (L) for (const s of L) { const q = V.sub(d, s.d); if (Math.abs(V.dot(q, s.Z)) * s.h < s.t && Math.abs(V.dot(q, s.X)) * s.h < s.w && s.h > h) h = s.h; } return h; }
  boden(d, a, b) { const C = this.c, P = this.p, star = C.path[a] === 4 && C.path[b] === 4; return P.R + (C.pond(a) || C.pond(b) || star ? P.deck(d, a) + (star ? .13 : .03) : P.height(d, a) + (C.path[a] ? .03 : 0)); }
  /** Fahrstrecken, Enten und Wal: wird nach jeder Änderung am Gelände oder Gleis neu bestimmt */
  survey() { this.orte();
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
      const gap = .5, tail = (T.cars - 1) * gap; if (T.wait > 0) { T.wait -= dt; T.v = 0; } else { /* anfahren und vor dem Prellbock bremsen */ const rest = T.loop ? 9 : T.dir > 0 ? T.total - .3 - T.s : T.s - tail - .3; T.v = Math.min((T.v || 0) + dt * .5, .85, Math.sqrt(Math.max(0, rest) * .9) + .02); T.s += dt * T.v * T.dir; if (!T.loop && rest < .012) { T.dir *= -1; T.wait = 2.4; } }
      for (let i = 0; i < T.cars; i++) { const s = T.s - i * gap, p = this.along(T, s), a = this.along(T, s + .12), b = this.along(T, s - .12), up = V.norm(p), f = V.norm(V.sub(a, b)), U = V.tangent(up, f); by[i ? 'wagon' : 'tram'].push({ p, up: U, f: i || T.dir > 0 || T.loop ? f : f, s: 1, col: i ? C.steel : T.col }); }
    }
    for (const d of this.ducks || []) { const a = d.a + time * d.v, o = this.p.cells[d.c], n = this.p.dirAt(d.c, a, d.r), t = this.p.dirAt(d.c, a + .1, d.r); by.duck.push({ p: V.mul(n, this.p.levelR(o.alt) + SM.WATER + Math.sin(time * 2 + d.a) * .012), up: n, f: V.tangent(V.sub(t, n), n), s: d.s }); }
    if (this.whale) { const w = this.whale; w.t += dt; const T = 17, q = w.t % T, o = this.p.cells[w.c], up = o.dir, base = this.p.levelR(o.alt) + SM.WATER; if (q < 5) { const x = q / 5, y = Math.sin(x * Math.PI), f0 = V.rot(o.ax, up, Math.floor(w.t / T) * 2.1), f = V.norm(V.mad(f0, up, Math.cos(x * Math.PI) * .75)); by.whale.push({ p: V.mad(V.mul(up, base - .75 + y * 1.05), f0, (x - .5) * 1.1), up: V.tangent(up, f), f, s: .95 * smooth(0, .12, Math.min(x, 1 - x)) }); if (q > 1.6 && q < 2.8 && Math.random() < .5) this.burst(V.mad(V.mul(up, base + .55), f0, (x - .5) * 1.1), [hex('#e6fbff'), hex('#a9dcf5')], 2, 1.3); if (Math.abs(q - 4.3) < dt) this.burst(V.mul(up, base), [hex('#e6fbff')], 16, 1.6); } }
    this.weiden(dt, time); this.sternenwal(by.whale); for (const k in by) R.setInstances(k, by[k]);
  }
  burst(p, cols, n = 14, sp = 1.6) { const up = V.norm(p); for (let i = 0; i < n; i++) this.sparks.push({ p: [...p], v: V.add(V.mul(up, sp * (.5 + Math.random())), [(Math.random() - .5) * sp * 1.6, (Math.random() - .5) * sp * 1.6, (Math.random() - .5) * sp * 1.6]), t: 0, d: .5 + Math.random() * .6, col: cols[i % cols.length], s: .6 + Math.random() * 1.3 }); }
  greet(m, R) { m.joy = 1.6; m.wait = Math.max(m.wait, 1.6); this.sparks.push({ heart: true, p: V.mad(m.pos, V.norm(m.pos), .42), v: V.mul(V.norm(m.pos), .45), t: 0, d: 1.7, s: 1.5 }); }
  update(dt, time, eye, R) {
    const folk = [], K = this.K, dinge = {}; for (const k of SM.DINGE) dinge[k] = []; dinge.kabine = []; this.schiffe(dt, time); if (this.tot) return;
    this.dt = dt; this.auge = eye; for (const m of [...this.folk]) {
      m.joy = Math.max(0, m.joy - dt); this.uhr(m, dt); if (m.wo === 'schiff') { m.tp += dt; m.lauf = null; this.sitz(m, folk, time, dinge); continue; }
      if (m.wo === 'drin') { this.drinnen(m, dt); if (m.wo === 'drin') { this.imRaum(m, folk, dinge, time); continue; } }
      if (!m.frei) { this.gehe(m, dt); if (m.wo !== 'draussen') { if (m.wo === 'drin') this.imRaum(m, folk, dinge, time); else this.sitz(m, folk, time, dinge); continue; } }
      if (m.frei && !m.frei.d) m.frei = null; let up, p, want = null, w = 12, geste = 0;
      if (m.frei) { up = m.frei.d; p = m.frei.p; want = m.frei.f; }
      else if (m.sitzt) { /* erst umdrehen, dann hinsetzen */ const b = m.sitzt; up = b.up; want = b.f; if (m.f && V.dot(m.f, b.f) > .9) m.sass = b; if (m.sass === b) { p = m.sitzplatz; geste = 3; w = 8; } else p = m.lauf?.p || m.pos; }
      else if (m.spur) { m.rechts = null; const s = m.spur, x = Math.max(0, s.s); let i = 1; while (i < s.len.length - 1 && s.len[i] < x) i++; p = V.lerp(s.pts[i - 1], s.pts[i], clamp((x - s.len[i - 1]) / (s.len[i] - s.len[i - 1] || 1))); up = V.norm(p); w = 14; if (s.s > 0 && !s.tuer) { const nah = smooth(0, .35, s.len[s.len.length - 1] - x); if (nah > 0) p = V.lerp(p, this.beiseite(m, p, up), nah); } }
      else if (m.wartet) { p = m.wartet.warten[m.platzNr % m.wartet.warten.length]; up = V.norm(p); { const r = Math.floor(m.platzNr / m.wartet.warten.length); if (r > 0) p = V.mad(p, V.tangent(V.sub(p, m.wartet.mitte), up), .22 * r); } /* zweite Reihe */ want = V.tangent(V.sub(m.wartet.mitte, p), up); }
      else { const A = this.spot(m, m.from), B = this.spot(m, m.to), t = m.from === m.to ? 1 : m.t; up = V.norm(V.lerp(A, B, t));
        m.rechts = t < 1 ? V.mul(V.cross(V.tangent(V.sub(B, A), up), up), this.c.path[m.from] && this.c.path[m.to] ? this.c.stufen?.has(m.from) || this.c.stufen?.has(m.to) ? .06 : .1 : .04) : null; /* man geht rechts */ if (m.wait > .4 && !(m.joy > 0) && (this.c.path[m.from] || m.mit)) { const S = m.soll; if (!S?.rand) { const R = m.rechts && V.len(m.rechts) > .01 ? V.norm(m.rechts) : V.rot(V.tangent(this.p.cells[m.from].ax, up), up, m.oa); if (S) S.rand = R; } if (m.soll?.rand) m.rechts = V.mul(m.soll.rand, m.mit ? .16 : .19); } else if (m.soll) m.soll.rand = null; /* wer stehen bleibt, tritt an den Rand */
        const hoch = d => t < .5 ? this.foot(d, m.from, m.to) : this.foot(d, m.to, m.from), p0 = V.mul(up, hoch(up)); p = this.beiseite(m, p0, up); if (V.dist(p, p0) > 1e-3) { /* neben der Spur ist der Hang höher oder tiefer */ const d = V.norm(p); p = V.mul(d, hoch(d)); } if (m.mit && m.wait > 0) { want = V.sub(m.mit.pos, p); geste = Math.sin((m.plausch - m.wait) * 1.7 + (m.id > m.mit.id ? 0 : Math.PI)) > .1 ? 9 : 0; if (m.wait > m.plausch - 1.2) geste = 1; } }
      if (m.frei) { const alt = m.lauf?.p || p, v = dt > 0 ? V.mul(V.sub(p, alt), 1 / dt) : [0, 0, 0], l = V.len(v); m.lauf = { p: [...p], v: l > 4 ? [0, 0, 0] : v }; this.schritt(m, m.frei.luft ? 0 : Math.min(l, 2), dt); } else { p = this.lauf(m, p, up, w, dt);
        { /* Höhe: der Boden, über dem er wirklich ist, nicht der, dem er nachläuft. Sonst hinge er auf Treppen hinterher */ const d = V.norm(p), eigen = m.spur || m.sitzt || m.wartet, h = eigen ? V.len(p) : m.t < .5 ? this.foot(d, m.from, m.to) : this.foot(d, m.to, m.from), o = m.tritt ||= { p: [V.len(p)], v: [0] }; if (Math.abs(o.p[0] - h) > .6) { o.p[0] = h; o.v[0] = 0; } if (dt > 0) SM.feder(o, [h], eigen ? 24 : 14, dt); p = V.mul(d, o.p[0]); }
      }
      if (m.winkt) { if (m.wait > .3 && !m.frei && !m.spur && !m.sitzt && !m.mit && m.winkt.pose) { want = V.sub(m.winkt.pose.p, p); geste = 1; } else m.winkt = null; } if (m.joy && !m.frei) { want = V.sub(eye, p); geste = m.joy > .9 ? 6 : 1; } const tempo = m.lauf.v; want ||= V.len(tempo) > .09 ? tempo : m.f || this.p.cells[m.from].ax; m.pos = p; m.auf = up;
      if (!m.f) { m.f = V.tangent(want, up); m.dreh = { d: 0 }; } else m.f = SM.drehe(m.dreh ||= { d: 0 }, m.f, want, up, m.frei ? 20 : 11, dt, m.frei ? 16 : 8); if (!isFinite(m.f[0])) m.f = V.tangent(this.p.cells[m.from].ax, up);
      const hop = m.joy > 0 ? Math.abs(Math.sin((1.6 - m.joy) * 9)) * .2 * smooth(0, .3, m.joy) : 0, p0 = p; p = V.mad(p, up, hop);
      const U = up; if (m.versteckt) continue;
      const gr = m === K.folge ? 1 : this.anDerTuer(m, dt), koffer = this.inHand(m, (m.phase === 'hin' && m.job !== m.heim || m.phase === 'reise' || m.phase === 'zurueck') && !m.frei && !m.sitzt ? 'koffer' : null, dt); const boden = m.spur || m.frei || m.sitzt ? null : q => { const d = V.norm(q); return V.mul(d, m.t < .5 ? this.foot(d, m.from, m.to) : this.foot(d, m.to, m.from)); }, glied = this.fuesse(m, p0, up, m.f, dt, boden, m.frei?.luft ? 'luft' : !!m.sitzt && m.sass === m.sitzt);
      let griff = null; if (koffer) { /* Der Koffer hängt an der linken Hand längs zum Weg und pendelt mit */ const S = V.cross(U, m.f), g = m.gang || 0, ph = m.gangphase || 0; griff = V.add(V.mad(p, U, (.083 + .003 * g * Math.cos(2 * ph)) * m.s), V.add(V.mul(S, .125 * m.s), V.mul(m.f, (.012 + .024 * g * Math.cos(ph)) * m.s))); dinge.koffer.push({ p: griff, up: V.rot(U, S, .16 * g * Math.sin(ph - .5)), f: V.mul(S, -1), s: .68 * m.s * koffer[1] * gr }); }
      this.greife(m, p, U, m.f, griff, 0, 0, koffer?.[2] || 0); folk.push({ g: glied, p, up: U, f: m.f, s: m.s * gr, birth: m.birth, col: m.col, rnd: m.oa, a: this.geste(m, geste, dt), b: this.miene(m, dt, m.lauf?.v, m.dreh?.d) });
      this.laute(m, dt);
    }
    if (this.kabine?.pose) { const q = this.kabine.pose; dinge.kabine.push({ p: q.p, up: q.up, f: q.f, s: SM.gross(this.kabine) ? 1 : 1.15, col: this.kabine.col }); } for (const k in dinge) R.setInstances(k, dinge[k]);
    R.setInstances('mossling', folk); this.kleinleben?.(dt, time, eye);
    this.machines(dt, time, R);
    const ax = V.norm([.22, 1, -.14]), bx = V.tangent([1, 0, 0], ax), by = V.cross(ax, bx), col = hex(this.p.theme.rock);
    /* 90 Brocken in jedem Bild: gerechnet wird in festen Feldern, ohne neue Listen */
    const [ex, ey, ez] = eye, [nx, ny, nz] = ax; for (const b of this.belt) {
      const o = b.reihe ||= { p: [0, 0, 0], up: [0, 0, 0], f: [0, 0, 0], s: 0, col }, a = b.a + time * b.v, x = Math.cos(a) * b.d, y = Math.sin(a) * b.d, w = time * 8 * b.v, cw = Math.cos(w), sw = Math.sin(w), [ux, uy, uz] = b.up, k = (nx * ux + ny * uy + nz * uz) * (1 - cw), p = o.p, u = o.up, f = o.f;
      for (let i = 0; i < 3; i++) p[i] = bx[i] * x + by[i] * y + ax[i] * b.h;
      u[0] = ux * cw + (ny * uz - nz * uy) * sw + nx * k; u[1] = uy * cw + (nz * ux - nx * uz) * sw + ny * k; u[2] = uz * cw + (nx * uy - ny * ux) * sw + nz * k;
      const h = .3 * u[0] + .5 * u[1] + .8 * u[2]; f[0] = .3 - u[0] * h; f[1] = .5 - u[1] * h; f[2] = .8 - u[2] * h; const l = Math.hypot(f[0], f[1], f[2]) || 1; f[0] /= l; f[1] /= l; f[2] /= l;
      o.s = b.s * smooth(9, 17, Math.hypot(p[0] - ex, p[1] - ey, p[2] - ez));
    } R.setInstances('aster', this.reihen ||= this.belt.map(b => b.reihe));
    const n = Math.floor(smooth(.16, .6, this.air || 0) * 9.99);
    R.setInstances('cloud', this.sky.slice(0, n).map(q => { const d = V.norm(V.mad(V.rot(q.d, q.ax, time * q.v), q.ax, q.lat)), p = V.mul(d, this.p.R + q.h); return { p, up: d, f: V.tangent(V.cross(q.ax, d), d), s: q.s * smooth(5, 13, V.dist(p, eye)) }; }));
    this.sparks = this.sparks.filter(s => (s.t += dt) < s.d); const sp = [], he = [], zei = { zzz: [], note: [], blase: [] };
    for (const s of this.sparks) { if (s.art) { const u = s.t / s.d, up = V.norm(s.p), f = V.tangent(V.sub(eye, s.p), up), X = V.cross(up, f); s.p = V.mad(s.p, s.v, dt); zei[s.art].push({ p: V.mad(s.p, X, Math.sin(s.t * 1.7 + s.w) * .035), up: V.norm(V.mad(up, X, Math.sin(s.t * 1.3 + s.w) * .18)), f, s: s.s * smooth(0, .18, u) * smooth(1, .7, u), col: s.col }); continue; } s.p = V.mad(s.p, s.v, dt); const up = V.norm(s.p); if (!s.heart) s.v = V.mad(V.mul(s.v, 1 - dt * 1.5), up, -dt * 2.2); const f = s.heart ? V.tangent(V.sub(eye, s.p), up) : V.tangent([Math.sin(s.t * 9), 1, Math.cos(s.t * 9)], up); (s.heart ? he : sp).push({ p: s.p, up, f, s: s.s * Math.sin(Math.min(1, s.t / s.d) * Math.PI) ** .6, col: s.col }); }
    for (const k in zei) R.setInstances(k, zei[k]); R.setInstances('spark', sp); R.setInstances('heart', he);
  }
};
/** Was ein Moosling in der Hand haben kann; im offenen Zimmer sichtbar */
SM.DINGE = ['becher', 'buch', 'brot', 'werkzeug', 'kanne', 'koffer', 'decke', 'hammer', 'loeffel', 'pinsel', 'feder', 'schere']; for (const k of SM.DINGE) SM.DRIN.add(k);
