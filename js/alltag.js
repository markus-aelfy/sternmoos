/* Sternmoos – Alltag und Reisen: Wohnung, Arbeit, Wege dazwischen und Fähren zwischen den Monden */
'use strict';

/* Ein Tag besteht aus Abschnitten. h: Uhrzeit von/bis, sek: Dauer für alle, denen gerade niemand zusieht. */
SM.PHASEN = {
  schlaf: { h: [22.5, 30], sek: 14 }, morgen: { h: [6, 7.6], sek: 9 }, hin: { h: [7.6, 9] }, arbeit: { h: [9, 17], sek: 30 },
  zurueck: { h: [17, 18.3] }, bummel: { h: [18.3, 19.3], sek: 38 }, heim: { h: [19.3, 19.8] }, abend: { h: [19.8, 22.5], sek: 12 }, reise: { h: [10, 11.5] },
};
/** Zeitmarken einer begleiteten Reise */
SM.FLUG = { raus: 36, rein: -14 };
/** „im Waschhaus“, „in der Mühle“ */
SM.imOrt = ort => (/(haus|laden)$/.test(ort) ? 'im ' : 'in der ') + ort;
/** Aus den eigenen Augen gesehen sind manche Handdinge zu groß fürs Bild */
SM.INSBILD = { brot: .66, becher: .85, kanne: .78 };
/** Große Fähre oder kleiner Hüpfer; ein Schiff behält seine Bauart auch auf dem Zielmond */
SM.gross = s => s.modell ?? s.h.gross;
SM.TAG = { morgen: ['bett', 'bad', 'kueche', 'tisch', 'pflanze'], abend: ['kueche', 'tisch', 'lesen', 'fenster'], schlaf: ['bett'] };

/** Alle Monde und wer gerade wo ist. Nur der geladene Mond wird wirklich berechnet, der Rest lebt in dieser Buchhaltung weiter. */
SM.Kosmos = class {
  constructor(store) { this.store = store; this.welten = new Map(); this.leute = new Map(); this.unterwegs = []; this.nr = 0; this.folge = null; }
  name(slot) { if (!/^\d$/.test(slot)) return 'Gastmond'; /* sonst hießen eigener und besuchter Mond gleich */ const w = this.welten.get(slot)?.C; return SM.THEMES[w ? w.p.themeId : +slot]?.name || 'Heimat'; }
  /** Der Mond an einem Speicherplatz. Wo noch niemand gebaut hat, steht ein Vorposten; gespeichert wird er erst, wenn dort jemand baut. */
  welt(slot) {
    const alt = this.welten.get(slot), s = /^\d$/.test(slot) ? this.store.get('world.' + slot) : null; if (alt && (alt.live || alt.s === s)) return alt.C;
    let C = s && SM.Colony.decode(s); if (!C || !C.count) { if (!/^\d$/.test(slot)) return null; C = SM.vorposten(+slot); }
    this.welten.set(slot, { C, s }); return C;
  }
  /** Der geladene Mond ist immer der gültige Stand, auch bevor er gespeichert ist */
  betritt(slot, C) { for (const w of this.welten.values()) if (w.live) { w.live = false; w.s = this.store.get('world.' + w.slot); } this.welten.set(slot, { C, slot, live: true }); this.hier = slot; }
  haefen(C) { return SM.haefen(C); }
  /** Andere Monde, auf denen man landen kann */
  ziele(slot = this.hier) { return ['0', '1', '2', '3', ...[...this.welten.keys()].filter(k => !/^\d$/.test(k))].filter(k => k !== slot && (C => C && SM.haefen(C).length)(this.welt(k))); }
  vergiss(slot) { this.leute.delete(slot); this.welten.delete(slot); this.unterwegs = this.unterwegs.filter(u => u.m.heim !== slot && u.m.job !== slot && u.welt !== slot && u.dort !== slot); }
};
/** Alle Plätze, an denen Schiffe landen: erst Raumhäfen, dann die einfachen Landeplätze */
SM.haefen = C => [...C.p.cells.filter(o => C.kindAt(o.id, o.alt) === HAFEN).map(o => o.id), ...C.pads];
/** Setzt einen Raumhafen an einen Weg in der Nähe der Kapsel */
SM.setzeHafen = C => {
  if (SM.haefen(C).some(c => C.gf(c))) return; const { cells } = C.p, S = cells[C.start]; let best = -1, bs = -1e9;
  for (const o of cells) { if (o.id === C.start || o.pond || C.path[o.id] || o.alt || o.nb.some(q => cells[q].alt !== o.alt)) continue; const ways = o.nb.filter(q => C.way(q) && !C.gf(q)).length; if (!ways) continue; const s = -V.dist(o.dir, S.dir) * C.p.R - (C.gf(o.id) ? 3 : 0) - o.nb.filter(q => C.gf(q)).length * .8 + (o.n === 6 ? .5 : 0); if (s > bs && V.dist(o.dir, S.dir) * C.p.R > 3) { bs = s; best = o.id; } }
  if (best < 0) return; for (let l = 0; l < C.L; l++) C.set(best, l, 0); C.set(best, cells[best].alt, HAFEN * 8 + 1); C.feat[best] = 0; C.refresh();
};
SM.vorposten = i => { const C = new SM.Colony(SM.makePlanet(i, 420 + i * 77)); C.grow(11 + i * 5); SM.setzeHafen(C); C.vorposten = true; return C; };

Object.assign(SM.Life.prototype, {
  /* ================= Orte ================= */
  /** Haustür: Zelle, Kante und die Zelle davor */
  tuer(c) { const C = this.c, o = this.p.cells[c], gut = q => q !== undefined && this.ok(q) && Math.abs(C.base(q) - o.alt) <= 1; let k = C.doors(c)[0] ?? -1; if (k < 0 || !gut(o.nb[k])) k = o.nb.findIndex(gut); return k < 0 ? null : { c, k, out: o.nb[k] }; },
  /** Nach jeder Änderung am Mond: Wohnungen, Arbeitsplätze und Häfen neu suchen. Es zählt, was untereinander erreichbar ist. */
  orte() {
    const C = this.c, { cells, N } = this.p, comp = this.comp = new Int16Array(N).fill(-1), wert = []; let n = 0;
    for (let c = 0; c < N; c++) if (comp[c] < 0 && this.ok(c)) { const Q = [c]; comp[c] = n; for (let i = 0; i < Q.length; i++) for (const q of cells[Q[i]].nb) if (comp[q] < 0 && this.ok(q) && C.canStep(Q[i], q)) { comp[q] = n; Q.push(q); } n++; }
    const w = [], a = []; for (const o of cells) { const k = C.kindAt(o.id, o.alt); if (k < 0 || k === HAFEN || C.way(o.id)) continue; if (k === HAUS && !C.doors(o.id).length) continue; const t = this.tuer(o.id); if (!t) continue; wert[comp[t.out]] = (wert[comp[t.out]] || 0) + 1; if (k === HAUS) w.push(t); a.push(t); }
    let g = 0; for (let i = 0; i < n; i++) if ((wert[i] || 0) > (wert[g] || 0)) g = i; const da = t => comp[t.out] === g; this.gebiet = g; this.wohn = w.filter(da); this.arbeit = a.filter(da);
    this.ports = SM.haefen(C).map(c => { const t = this.tuer(c); return t && da(t) ? this.hafenAt(t) : null; }).filter(Boolean);
    const alt = this.ships || []; for (const h of this.ports) h.hebe = this.flugHoehe(h); this.ships = this.ports.map((h, i) => { const s = alt.find(x => x.h?.c === h.c); if (s) { s.h = h; return s; } return { h, t: -2 - i * 5 - this.r() * 3, who: [], col: SM.PALETTE[(h.c * 5 + 1) % 8].roof }; });
    for (const s of alt) if (s.who?.length && !this.ships.includes(s)) for (const m of s.who) { const ziel = this.ships[0]; if (ziel) { if (ziel.t < 0 || ziel.t > 17) { ziel.t = 0; } this.setzen(m, ziel); m.schiff = ziel; } else this.stranden(m); }
    for (const m of this.folk) { m.weg = null; if (m.wartet) { const h = this.ports.find(x => x.c === m.wartet.c); if (h) m.wartet = h; else { m.wartet = null; this.stranden(m); } }
      /* Auch wer gerade erst auf dem Weg dorthin ist, merkt, wenn Haus, Hafen oder Fähre verschwinden oder er selbst zugebaut wird */
      const s = m.spur, f = m.frei; if (m.einstieg && !this.ships.includes(m.einstieg) || s?.hafen !== undefined && !this.ports.some(x => x.c === s.hafen) || s?.haus !== undefined && !this.arbeit.some(t => t.c === s.haus) || m.wo === 'draussen' && f?.d && !C.walkable(f.c) && C.kindAt(f.c, C.base(f.c)) !== HAFEN) this.stranden(m);
      if (m.wo === 'drin' && !this.arbeit.some(t => t.c === m.c)) this.stranden(m); }
    if (this.raum && !this.arbeit.some(t => t.c === this.raum.c)) this.raumZu(); else if (this.raum) this.raumAuf(this.raum.c, this.raum.art);
  },
  /** Maße eines Hafens in Weltkoordinaten */
  hafenAt(t) {
    const C = this.c, o = this.p.cells[t.c], gross = !!C.gf(t.c), up = o.dir, Z = V.cross(o.ax, up), q = gross ? C.hafenOrte?.(t.c) : null, r = gross ? this.p.levelR(o.alt) : this.p.levelR(o.alt) + this.p.groundH(up), y = q?.y ?? .1, w = (x, z, h = y) => V.add(V.mul(up, r + h), V.add(V.mul(o.ax, x), V.mul(Z, z)));
    if (gross && q) t = { c: t.c, k: q.tor, out: this.ok(o.nb[q.tor]) ? o.nb[q.tor] : t.out };
    const E = V.tangent(V.sub(C.edgeDir(t.c, o.nb.indexOf(t.out)), up), up), S = V.cross(up, E), F = q ? V.norm(V.add(V.mul(o.ax, q.f[0]), V.mul(Z, q.f[1]))) : S;
    return { ...t, tafel: q?.tafel && { p: w(...q.tafel.p, q.tafel.y - (q.y - .1)), X: V.norm(V.sub(V.mul(o.ax, q.tafel.d[1]), V.mul(Z, q.tafel.d[0]))) }, gross, mitte: w(0, 0), up, bug: F, tor: q ? w(...q.eingang) : V.mad(w(0, 0), E, .84), warten: q ? q.warten.map(p => w(...p)) : [0, 1, 2, 3].map(i => V.add(w(0, 0, .02), V.add(V.mul(E, .9), V.mul(S, (i - 1.5) * .26)))) };
  },
  route(a, b) { // Wege sind doppelt so schnell gegangen wie Wiese
    const C = this.c, { cells, N } = this.p, D = new Int32Array(N).fill(1e9), von = new Int32Array(N).fill(-1), B = [[a]]; D[a] = 0;
    for (let d = 0; d < B.length; d++) for (const c of B[d] || []) { if (D[c] !== d) continue; if (c === b) { const w = []; for (let x = b; x !== a; x = von[x]) w.push(x); return w.reverse(); } for (const q of cells[c].nb) if (this.ok(q) && C.canStep(c, q)) { const e = d + (C.path[q] ? 1 : 2); if (e < D[q]) { D[q] = e; von[q] = c; (B[e] ||= []).push(q); } } if (!B[d + 1]) B[d + 1] = []; if (!B[d + 2]) B[d + 2] = []; if (d > N * 2) break; }
    return null;
  },
  /** Wohnung oder Arbeitsplatz auf diesem Mond, einmal ausgesucht und dann behalten */
  platz(m, art) {
    const L = art === 'heim' ? this.wohn : this.arbeit.length ? this.arbeit : this.wohn, key = this.slot + art, alt = L.find(t => t.c === m.orte[key]); if (alt) return alt; if (!L.length) return null;
    const heim = m.orte[this.slot + 'heim'], W = L.map(t => art === 'heim' ? 1 : t.c === heim ? .01 : this.c.kindAt(t.c, this.c.base(t.c)) !== HAUS ? 5 : 1); let k = this.r() * W.reduce((a, b) => a + b, 0), i = 0; while (i < L.length - 1 && (k -= W[i]) > 0) i++; m.orte[key] = L[i].c; return L[i];
  },
  /** Wohin es im aktuellen Tagesabschnitt geht */
  ziel(m) {
    const hafen = () => this.ports[0] && (this.ports.find(h => h.gross) || this.ports[m.id % this.ports.length]);
    if (m.phase === 'reise') return hafen(); if (m.phase === 'hin') return m.job === this.slot ? this.platz(m, 'job') : hafen(); if (m.phase === 'zurueck') return m.heim === this.slot ? null : hafen(); if (m.phase === 'heim') return m.heim === this.slot ? this.platz(m, 'heim') : hafen(); return null;
  },
  zielwelt(m) { return m.phase === 'reise' ? m.reise : m.phase === 'hin' ? m.job : m.heim; },
  tuerPunkt(t) { const o = this.p.cells[t.c], E = this.c.edgeDir(t.c, t.k), d = V.norm(V.lerp(E, o.dir, .1)); return V.mul(d, this.foot(d, t.out, t.out)); },
  punkt(m, q) { const d = this.spot(m, q); return V.mul(d, this.foot(d, q, q)); },

  /* ================= Bewohner ================= */
  neu(q, heim, job, phase) {
    const K = this.K, da = new Set([...this.folk, ...K.unterwegs.map(u => u.m)].map(m => m.name)), frei = SM.NAMES.filter(n => !da.has(n)), N = frei.length ? frei : SM.NAMES, i = Math.floor(this.r() * 999), cols = ['#bfe3a3', '#f4e3c2', '#f7c1b5', '#b7dff0', '#d9c6f2', '#9fd6b5'].map(hex);
    return { id: K.nr++, from: q, to: q, last: q, t: 1, wait: this.r() * 3, oa: this.r() * TAU, v: .55 + this.r() * .35, col: cols[i % 6], name: N[i % N.length], s: .85 + this.r() * .3, birth: SM.now + this.r() * .8, joy: 0, f: null, heim, job, phase, wo: 'draussen', orte: {}, h: SM.PHASEN[phase].h[0] % 24, tp: 0, rest: 10 + this.r() * 30 };
  },
  populate() {
    const K = this.K, want = Math.min(40, Math.ceil(this.c.count / 2.5)), D = this.c.dist, near = this.p.cells.map(o => o.id).filter(q => D[q] === 1 && this.ok(q)), gut = near.filter(q => this.comp[q] === this.gebiet), Z = this.ports.length ? K.ziele(this.slot) : [];
    for (const m of [...this.folk]) if (m.wo === 'draussen' && !m.frei && !m.spur && !m.wartet && (!this.ok(m.to) || !this.ok(m.from))) this.stranden(m);
    const eigene = this.folk.filter(m => m.heim === this.slot), fern = K.unterwegs.filter(u => u.m.heim === this.slot).length, frei = m => m !== K.folge && m.wo !== 'schiff' && !m.wartet;
    let n = eigene.length + fern; for (const m of eigene) if (n > want && frei(m)) { this.folk.splice(this.folk.indexOf(m), 1); n--; }
    const L = gut.length ? gut : near; if (L.length) while (n++ < want) {
      const q = L[Math.floor(this.r() * L.length)], x = this.r(), m = this.neu(q, this.slot, Z.length && this.r() < .42 ? Z[Math.floor(this.r() * Z.length)] : this.slot, x < .4 ? 'hin' : x < .75 ? 'bummel' : 'heim'); this.folk.push(m);
    }
    /* Pendler, die anderswo wohnen und hier arbeiten */
    const gaeste = this.folk.filter(m => m.heim !== this.slot).length + K.unterwegs.filter(u => u.welt === this.slot && u.m.heim !== this.slot).length, soll = Z.length ? Math.min(6, 2 + Math.floor(this.c.count / 25)) : 0;
    for (let i = gaeste; i < soll; i++) { const heim = Z[i % Z.length], m = this.neu(L[0] ?? 0, heim, this.slot, 'hin'); K.unterwegs.push({ m, welt: this.slot, dort: heim, an: SM.now + 2 + i * 7 }); }
  },
  /** Kommt jemand von einem anderen Mond, gilt nichts mehr, was mit dessen Waben zu tun hatte: Monde sind verschieden groß */
  fremd(m) { const c = this.c.start; return Object.assign(m, { from: c, to: c, last: c, c: undefined, t: 1, pos: null, f: null, spur: null, tritt: null, weg: null, wartet: null, einstieg: null, schiff: null, frei: null, r: null, haltung: null, lauf: null, sanft: null, sitzt: null, zurBank: null, mit: null, wait: 0 }); },
  /** Setzt jemanden an die nächste begehbare Stelle, wenn ihm Haus, Weg oder Hafen abhandenkommt */
  stranden(m) {
    const C = this.c, d = m.pos && V.len(m.pos) < this.p.R + 14 ? V.norm(m.pos) : (this.p.cells[m.c] || this.p.cells[m.from] || this.p.cells[C.start]).dir; let b = -2, best = C.start; for (const o of this.p.cells) if (this.ok(o.id)) { const q = V.dot(o.dir, d) + (this.comp && this.comp[o.id] === this.gebiet ? .05 : 0); if (q > b) { b = q; best = o.id; } }
    if (m.schiff) m.schiff.who = m.schiff.who.filter(x => x !== m); Object.assign(m, { from: best, to: best, last: best, t: 1, spur: null, weg: null, wartet: null, einstieg: null, schiff: null, wo: 'draussen', r: null, wait: .5, sanft: null, sitzt: null, zurBank: null, mit: null }); if (['schlaf', 'morgen', 'abend', 'arbeit'].includes(m.phase)) this.phase(m, 'bummel'); if (m === this.K.folge) { this.raumZu(); if (m.frei) m.frei = null; }
  },
  phase(m, p) { m.phase = p; m.tp = 0; m.rest = (SM.PHASEN[p].sek || 0) * (.7 + this.r() * .6); m.weg = null; },
  /** Eine kurze Strecke abseits des Wabennetzes: Haustür, Bahnsteig, Einstieg */
  spur(m, pts, dann, v = .6) { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + V.dist(pts[i], pts[i - 1])); m.spur = { pts, len, s: 0, v, dann }; },
  gehe(m, dt) {
    m.tp += dt; if (m.rest > 0) m.rest -= dt; if (m.joy > 0) return;
    if (m.spur) { const s = m.spur; s.s += dt * s.v; if (s.s >= s.len[s.len.length - 1]) { m.spur = null; m.pos = s.pts[s.pts.length - 1]; s.dann(); } return; }
    if (m.wartet) return; if (m.sitzt) { m.ruhe -= dt; if (m.ruhe <= 0 || !this.baenke?.some(b => b.cell === m.sitzt.cell)) this.aufstehen(m); return; } if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) m.mit = null; return; }
    m.t += dt * (m.soll?.eng ?? 1) * m.v / 1.9 * (this.c.path[m.to] ? 1.35 : 1); if (m.t < 1) return; m.last = m.from; m.from = m.to; m.t = 0; this.weiter(m);
  },
  weiter(m) {
    if (m.phase === 'zurueck' && m.heim === this.slot) this.phase(m, this.r() < .65 ? 'bummel' : 'heim'); if (m.phase === 'bummel' && m.rest <= 0) this.phase(m, 'heim'); if (['schlaf', 'morgen', 'abend', 'arbeit'].includes(m.phase)) this.phase(m, 'hin');
    /* Ohne Hafen gibt es heute einen freien Tag; wer hier nur zu Gast ist, geht wieder an die Arbeit */
    if (!this.ports.length && m.phase !== 'bummel' && this.zielwelt(m) !== this.slot) this.phase(m, m.phase === 'heim' ? 'hin' : 'bummel');
    const z = this.ziel(m); if (z) {
      if (m.from === z.out) { m.weg = null; const a = m.pos || this.punkt(m, m.from); if (z.mitte) { this.anstellen(m, z, [a, z.tor]); } else { this.spur(m, [a, this.tuerPunkt(z)], () => this.hinein(m, z.c)); m.spur.tuer = true; m.spur.haus = z.c; } m.to = m.from; m.t = 1; return; }
      if (!m.weg || m.weg.nach !== z.out) { const w = this.route(m.from, z.out); m.weg = w && { nach: z.out, w }; } const n = m.weg?.w.shift(); if (n !== undefined && this.ok(n) && this.c.canStep(m.from, n)) { m.to = n; return; } m.weg = null; if (m.rest <= 0) { delete m.orte[this.slot + 'job']; delete m.orte[this.slot + 'heim']; m.rest = 6; }
    }
    if (m.pos && (this.begegnung(m) || this.hinsetzen(m))) { m.t = 1; m.to = m.from; return; }
    const D = this.c.dist, o = this.p.cells[m.from].nb.filter(q => this.ok(q) && D[q] <= 3 && this.c.canStep(m.from, q)); if (!o.length) { m.t = 1; m.to = m.from; m.wait = 2; return; }
    const w = o.map(q => (this.c.path[q] ? 5 : 1) * (q === m.last ? .12 : 1) * (D[q] === 1 ? 1.6 : 1)); let k = this.r() * w.reduce((a, b) => a + b), i = 0; while (i < o.length - 1 && (k -= w[i]) > 0) i++; m.to = o[i]; if (this.r() < .3) m.wait = 1 + this.r() * 4;
  },
  /** Größe an Haustür und Fähre: Wer hineingeht, verschwindet nicht schlagartig */
  anDerTuer(m, dt) { const s = m.spur, zu = s && (s.tuer || m.einstieg) ? smooth(0, .16, s.len[s.len.length - 1] - s.s) : 1; if (m.tuerS !== undefined && m.tuerS < 1 && !(s && s.s < 0)) m.tuerS = Math.min(1, m.tuerS + dt * 2.6); return Math.max(.01, smooth(0, 1, m.tuerS ?? 1) * zu); },
  /** Sucht sich den ersten freien Wartepunkt am Bahnsteig */
  anstellen(m, h, weg) { const da = new Set(this.folk.filter(x => x !== m && (x.wartet?.c === h.c || x.spur?.hafen === h.c)).map(x => x.platzNr)); let i = 0; while (da.has(i)) i++; m.platzNr = i; this.spur(m, [...weg, h.warten[i % h.warten.length]], () => { m.wartet = this.ports.find(x => x.c === h.c) || h; }); m.spur.hafen = h.c; },
  hinein(m, c) { if (m.heim !== this.slot) m.warAuf = this.p.themeId; Object.assign(m, { wo: 'drin', c, tritt: null, spur: null, r: null, joy: 0, lauf: null, sanft: null, haltung: null, mit: null }); if (!m.frei) this.phase(m, c === m.orte[this.slot + 'heim'] && m.phase !== 'hin' ? 'abend' : 'arbeit'); if (m === this.K.folge) this.raumAuf(c, this.artVon(m)); },
  heraus(m) { const t = this.tuer(m.c); if (!t) { this.stranden(m); return; } const p = this.tuerPunkt(t); Object.assign(m, { wo: 'draussen', from: t.out, to: t.out, last: t.out, t: 1, wait: 0, r: null, frei: null, pos: p, f: null, lauf: null, sanft: null, tritt: null, tuerS: 0, birth: -99 }); if (m === this.K.folge) this.raumZu(); this.spur(m, [p, this.punkt(m, t.out)], () => { }); },
  /** Wohnung oder Arbeitsraum? */
  artVon(m) { return m.phase === 'arbeit' && m.c !== m.orte[this.slot + 'heim'] ? SM.beruf(this.c, m.c).id : this.c.kindAt(m.c, this.c.base(m.c)) === HAUS && m.phase !== 'arbeit' ? 'wohnung' : SM.beruf(this.c, m.c).id; },
  drinnen(m, dt) { m.tp += dt; if (m === this.K.folge && this.raum) { this.zimmer(m, dt); return; } m.rest -= dt; if (m.rest > 0) return; this.feierabend(m); },
  /** Nächster Abschnitt, wenn drinnen alles getan ist */
  feierabend(m) { if (m.phase === 'abend') { this.phase(m, 'schlaf'); m.r && (m.r.q = null); } else if (m.phase === 'schlaf') { this.phase(m, 'morgen'); m.r && (m.r.q = null); } else { this.phase(m, m.phase === 'morgen' ? 'hin' : 'zurueck'); this.heraus(m); } },

  /* ================= Innenraum ================= */
  raumAuf(c, art) { const o = this.p.cells[c], C = this.c; let d = null; try { d = SM.raum(C, c, art, art === 'wohnung' ? this.bewohner(c) : null); } catch (e) { console.error(e); } if (!d) { this.raumZu(); return; } const X = o.ax, Y = o.dir, Z = V.cross(X, Y), O = V.mul(Y, this.p.levelR(o.alt)); this.raum = { ...d, c, art, X, Y, Z, w: (x, y, z) => V.add(O, V.add(V.mul(X, x), V.add(V.mul(Y, y), V.mul(Z, z)))), v: f => V.norm(V.add(V.mul(X, f[0]), V.mul(Z, f[1]))) }; this.R.showRoom(d, c); SM.raumleben.auf(this.raum, this.R); },
  /** Wessen Zuhause ist das? Davon hängen Kissen, Porträt, Steckenpferd und das Andenken an den zuletzt besuchten Mond ab */
  bewohner(c) {
    const hier = m => m?.orte?.[this.slot + 'heim'] === c, m = hier(this.K.folge) ? this.K.folge : this.folk.find(hier); if (!m) return null; const id = Math.abs(m.id | 0), n = SM.THEMES.length, w = m.warAuf ?? (/^\d$/.test(m.job) && m.job !== m.heim ? +m.job : (this.p.themeId + 1 + id % (n - 1)) % n);
    return { farbe: hex(SM.SCHALFARBEN[SM.wesen(m).schal]), col: m.col, hobby: id % 5, mond: w };
  },
  raumZu() { if (this.raum) { this.raum = null; this.R.showRoom(null); SM.raumleben.zu(this.R); } },
  /** Was heute drinnen ansteht */
  ablauf(m) {
    const P = this.raum.plaetze, find = id => P.findIndex(p => p.id === id); let q = (SM.TAG[m.phase] || []).map(find).filter(i => i >= 0);
    if (!q.length) { const n = P.length, a = Math.floor(this.r() * n); q = Array.from({ length: Math.min(6, n + 2) }, (_, i) => (a + i) % n); } return q;
  },
  zimmer(m, dt) {
    const Q = this.raum, P = Q.plaetze; if (!m.r) m.r = { x: Q.tuer.x, z: Q.tuer.z, f: [...Q.tuer.f], tu: false, t: 0, i: 0, q: null, neu: true }; const r = m.r; if (m.frei) return;
    if (!r.q) { r.q = this.ablauf(m); r.i = 0; r.t = 0; r.tu = false; if (r.sofort || (r.neu && (m.phase === 'schlaf' || m.phase === 'morgen'))) { const p = P[r.q[0]]; Object.assign(r, { x: p.x, z: p.z, f: [...p.f], tu: true, sofort: false, neuDa: true }); } r.neu = false; }
    const letzte = r.i >= r.q.length, p = letzte ? { ...Q.tuer, f: [-Q.tuer.f[0], -Q.tuer.f[1]] } : P[r.q[r.i]];
    if (letzte && (m.phase === 'abend' || m.phase === 'schlaf')) { this.feierabend(m); return; }
    if (!r.tu) {
      if (r.auf > 0) { r.auf -= dt; r.geht = false; return; } const v = letzte ? null : this.davor(p);
      if (r.wende === p || this.laufe(r, v ? { ...p, ...v } : p, dt)) { if (letzte) { this.feierabend(m); return; } if (v) { r.wende = p; if (r.f[0] * p.f[0] + r.f[1] * p.f[1] < .93) return; r.x = p.x; r.z = p.z; } r.wende = null; r.tu = true; r.t = 0; r.p = p; }
      return;
    }
    r.p = p; r.t += dt; const sek = m.phase === 'schlaf' ? 13 : m.phase === 'morgen' && p.id === 'bett' ? 3.5 : p.sek || 9; if (r.t > sek) { r.tu = false; r.i++; const v = this.davor(p); if (v) { r.x = v.x; r.z = v.z; r.auf = .4; } }
  },
  /** Der Fleck vor Stuhl oder Bett, auf dem man sich umdreht, bevor man sich setzt oder legt; null, wo davor kein Platz ist */
  davor(p) {
    const l = Math.hypot(p.x, p.z); if (l < .16 || p.pose !== 'sitzen' && p.pose !== 'liegen') return null; const d = p.pose === 'liegen' ? [-p.x / l, -p.z / l] : p.f, a = p.pose === 'liegen' ? .19 : .13, x = p.x + d[0] * a, z = p.z + d[1] * a;
    return Math.hypot(x, z) < l - .05 ? { x, z } : null;
  },
  /** Weg im Zimmer als Kurve: gerade aus der Nische, quer durch die freie Mitte (Radius Q.ri), gerade in die nächste Nische, Ecken gerundet. Nachbarn gehen direkt. */
  zimmerweg(r, p) {
    const A = [r.x, r.z], B = [p.x, p.z], a = Math.hypot(...A), b = Math.hypot(...B), R = this.raum.ri, nah = (A[0] * B[0] + A[1] * B[1]) / (a * b || 1) > .8, rein = (P, l) => { const k = Math.min(R, l - .14) / l; return l > .22 ? [P[0] * k, P[1] * k] : null; };
    const E = [A, nah ? null : rein(A, a), nah ? null : rein(B, b), B].filter(Boolean), L = [A], ab = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1]), zw = (P, Q, u) => [mix(P[0], Q[0], u), mix(P[1], Q[1], u)];
    for (let i = 1; i < E.length - 1; i++) { const P = E[i], l0 = ab(P, E[i - 1]), l1 = ab(P, E[i + 1]), c = Math.min(.16, l0 * (i > 1 ? .49 : .85), l1 * (i < E.length - 2 ? .49 : .85)); if (c < .01) { L.push(P); continue; } const u = zw(P, E[i - 1], c / l0), v = zw(P, E[i + 1], c / l1); for (let k = 0; k <= 8; k++) L.push(zw(zw(u, P, k / 8), zw(P, v, k / 8), k / 8)); }
    L.push(B); const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + ab(L[i], L[i - 1])); return { L, S, l: S[S.length - 1], s: 0, v: 0, p, x: r.x, z: r.z };
  },
  /** Läuft im Zimmer zu einem Platz: sanft los, sanft an, und dreht sich auf den letzten Schritten schon zum Möbel. Liefert true, wenn er da ist. */
  laufe(r, p, dt) {
    let w = r.weg; if (!w || w.p.x !== p.x || w.p.z !== p.z || Math.hypot(w.x - r.x, w.z - r.z) > .002) w = r.weg = this.zimmerweg(r, p); const rest = w.l - w.s;
    if (rest < .003) { r.x = p.x; r.z = p.z; r.weg = null; r.geht = false; this.dreh(r, p.f); return true; }
    w.v = Math.min(w.v + dt * 1.3, .43, .035 + rest * 3.2); w.s = Math.min(w.l, w.s + w.v * dt); const o = s => { let i = 1; while (i < w.S.length - 1 && w.S[i] < s) i++; const u = clamp((s - w.S[i - 1]) / (w.S[i] - w.S[i - 1] || 1)); return [mix(w.L[i - 1][0], w.L[i][0], u), mix(w.L[i - 1][1], w.L[i][1], u)]; };
    const q = o(w.s), v = o(Math.min(w.l, w.s + .05)), h = o(Math.max(0, w.s - .02)), d = [v[0] - h[0], v[1] - h[1]], l = Math.hypot(...d) || 1; r.x = w.x = q[0]; r.z = w.z = q[1]; r.geht = rest > .02; const k = smooth(.11, .03, rest), f = [mix(d[0] / l, p.f[0], k), mix(d[1] / l, p.f[1], k)], n = Math.hypot(...f); this.dreh(r, n > .2 ? [f[0] / n, f[1] / n] : p.f); return false;
  },
  /** Mitbewohner: haben ihre eigenen Plätze, wechseln ab und zu und machen Platz, wenn der Begleitete dorthin will */
  mitbewohner(m, dt) {
    const Q = this.raum, P = Q.plaetze, chef = this.K.folge, c = chef?.r, ziel = c && (c.tu ? c.p : c.q ? P[c.q[c.i]] : null), dann = c?.tu && c.q ? P[c.q[c.i + 1]] : null, eng = (a, b) => a && b && (a === b || Math.hypot(a.x - b.x, a.z - b.z) < .2), schlaf = m.phase === 'schlaf', belegt = p => eng(p, ziel) || eng(p, dann) || c && Math.hypot(c.x - p.x, c.z - p.z) < .3;
    const frei = p => !belegt(p) && !this.folk.some(x => x !== m && x !== chef && x.c === m.c && x.wo === 'drin' && eng(x.r?.p, p)) && (p.pose === 'liegen') === schlaf, wahl = () => { const F = P.filter(frei); return F.length ? F[Math.floor(this.r() * F.length)] : null; };
    let r = m.r; if (!r?.fest) { const p = wahl() || P.find(p => !belegt(p)) || P[0]; return m.r = { fest: true, p, tu: true, t: this.r() * 4, sek: 14 + this.r() * 14, x: p.x, z: p.z, f: p.f, neuDa: true }; }
    if (r.tu) { r.t += dt; if (belegt(r.p) || r.t > r.sek && !schlaf && !c?.geht) { const p = wahl(); if (p && p !== r.p) Object.assign(r, { p, tu: false }); else r.t = 0; } }
    else if (belegt(r.p)) r.p = wahl() || r.p;
    if (!r.tu) { /* wer dem Begleiteten in die Quere käme, wartet kurz */ const x = c ? c.x - r.x : 9, z = c ? c.z - r.z : 9, l = Math.hypot(x, z), f = r.fz || r.f; if (!(c?.geht && l < .3 && x * f[0] + z * f[1] > 0) && this.laufe(r, r.p, dt)) Object.assign(r, { tu: true, t: 0, sek: 14 + this.r() * 14 }); else if (r.weg && c?.geht && l < .3 && x * f[0] + z * f[1] > 0) { r.weg.v = 0; r.geht = false; } }
    return r;
  },
  dreh(r, f) { r.fz = f; },
  /** Haltung im Zimmer: Ort, Achsen und was jemand in der Hand hat */
  haltung(m, r, time) {
    const Q = this.raum, p = r.tu ? r.p : null, F = Q.v(r.f), Y = Q.Y, S = V.cross(Y, F); let y = p?.y ?? Q.boden ?? .06, up = Y, f = F, pos = Q.w(r.x, y, r.z), ding = null, dp = null;
    if (r.hoch > 0) pos = V.mad(pos, Y, r.hoch);
    if (p?.pose === 'liegen' && (m.phase === 'schlaf' || r.liegt)) { up = V.mul(F, -1); f = Y; pos = V.mad(pos, Y, .05 + Math.sin(time * 1.6) * .004); }
    else if (p?.pose === 'liegen') pos = V.mad(pos, Y, .006 + Math.abs(Math.sin(time * 2)) * .01);
    else if (r.geht) { /* Schritte macht das Modell selbst */ }
    else if (p?.pose === 'arbeiten') { up = V.norm(V.mad(Y, F, .06 + Math.sin(time * 5) * .07)); pos = V.mad(pos, Y, Math.abs(Math.sin(time * 2.5)) * .008); } else { const n = Math.sin(time * 1.4 + m.id) * .025; up = V.norm(V.mad(Y, S, n)); }
    { const d = p?.ding && r.tu ? p.ding : null, pose = p?.pose, zyk = Math.sin(time * (pose === 'arbeiten' ? 5 : .9)), heb = d === 'becher' || d === 'brot' ? smooth(.2, .9, zyk) * .06 : d && pose === 'arbeiten' ? zyk * .035 : 0; ding = d; dp = pose === 'sitzen' ? [(.1 + heb) * m.s, .118 * m.s, 0] : [(.112 + heb) * m.s, .122 * m.s, 0]; }
    return { p: pos, up, f: V.tangent(f, up), ding, dp, F, S };
  },

  /** Führt die Haltung weich nach: aufstehen, hinsetzen, hinlegen und umdrehen statt umspringen */
  sanft(m, z, r) {
    const Q = this.raum, dt = this.dt, wer = this.slot + '/' + Q.c; let o = m.sanft; if (!o || o.wer !== wer || r.neuDa) { o = m.sanft = { wer, p: { p: [...z.p], v: [0, 0, 0] }, up: { p: [...z.up], v: [0, 0, 0] }, F: z.F, f: z.f, d: 0 }; r.neuDa = false; if (r.fz) { r.f = r.fz; o.F = Q.v(r.f); o.f = Math.abs(V.dot(z.f, Q.Y)) > .5 ? z.f : o.F; } }
    else if (dt > 0) { SM.feder(o.p, z.p, r.hoch > 0 ? 40 : m.frei && !r.tu ? 22 : 11, dt); SM.feder(o.up, z.up, 10, dt); const soll = r.fz ? Q.v(r.fz) : z.F; o.F = r.fz ? SM.drehe(o, o.F, soll, Q.Y, 10, dt, 7) : z.F; if (r.fz) r.f = [V.dot(o.F, Q.X), V.dot(o.F, Q.Z)]; }
    const v = o.p.v, h = V.dot(v, Q.Y); this.schritt(m, r.geht || m.frei ? Math.sqrt(Math.max(0, V.dot(v, v) - h * h)) : 0, dt); const up = V.norm(o.up.p), S = V.cross(Q.Y, o.F); let f = Math.abs(V.dot(z.f, Q.Y)) > .5 || Math.abs(V.dot(up, Q.Y)) < .92 ? V.mad(V.mul(o.F, V.dot(up, Q.Y)), Q.Y, -V.dot(up, o.F)) : o.F; f = V.tangent(f, up);
    const [a, b, c] = z.dp; return { ...z, p: [...o.p.p], up, f, F: o.F, S, dp: V.add(V.mad(o.p.p, up, a), V.add(V.mul(o.F, b), V.mul(S, c))) };
  },

  /* ================= Fähren =================
     s.t: unter 0 unterwegs, 0 bis 8 Anflug, 8 bis 17 am Boden, danach Abflug. Wer beobachtet wird, fliegt den ganzen Weg: hinaus bis SM.FLUG.raus, herein ab SM.FLUG.rein. */
  /** Wie viel höher Anflug und Abflug verlaufen müssen, damit die Fähre über alle Dächer kommt */
  flugHoehe(h) {
    const C = this.c, P = this.p, S = V.cross(h.up, h.bug); return [-1, 1].map(dir => {
      let hebe = 0; for (let x = .05; x < .5; x += .02) { const m = V.add(V.mad(h.mitte, h.up, x * 15), V.mul(h.bug, x * x * 34 * dir)), g = smooth(0, .13, x); if (V.len(m) > P.R + C.L * SM.H + 2.5) break;
        for (const [a, b] of [[0, 0], [.8, 0], [-.8, 0], [0, .55], [0, -.55]]) { const q = V.mad(V.mad(m, h.bug, a), S, b), c = P.nearest(V.norm(q)), top = C.topOf(c); if (c === h.c || top < 0 || C.kindAt(c, top) === HAFEN) continue; hebe = Math.max(hebe, (P.levelR(top + 1) + 1.3 - V.len(q)) / g); } }
      return Math.min(hebe, 7);
    });
  },
  schiffPose(s, time) {
    const { h } = s, an = s.t < 8.01, x = s.t < 0 ? 1 - s.t * .3 : s.t < 8 ? (1 - s.t / 8) ** 2.4 : s.t < 17 ? 0 : s.t < 24 ? ((s.t - 17) / 7) ** 2.4 : 1 + (s.t - 24) * .34, setz = s.t >= 8 && s.t < 10 ? -.022 * Math.exp(-(s.t - 8) * 3.2) * Math.sin((s.t - 8) * 13) : 0, hov = Math.sin(time * 3) * .02 * smooth(0, .003, x) * smooth(.03, .012, x) + setz, hebe = (s.hebe || h.hebe)[an ? 0 : 1] * smooth(0, .13, x) * smooth(1.1, .5, x), p = V.add(V.mad(h.mitte, h.up, x * 15 + hov + hebe), V.mul(h.bug, x * x * 34 * (an ? -1 : 1)));
    /* Begleitete Reise: beim Start legt sich die Fähre in die Kurve, damit der Mond ins Seitenfenster rückt; im Anflug zeigt die Nase aufs Ziel */
    const reise = s.fern || s.begleitet, ziel = reise && an ? 1 - smooth(1.5, 7.2, s.t) : 0, roll = reise && !an ? (s === this.kabine ? .85 * smooth(17.6, 21, s.t) : .6 * smooth(20.5, 24, s.t)) * smooth(28.5, 24.5, s.t) : 0;
    const tilt = x > 0 ? mix(Math.min(.5, x * 2, .22 / x), Math.min(.85, .44 / x), ziel) : 0, f = V.norm(V.mad(h.bug, h.up, an ? -tilt : tilt)), wank = Math.sin(time * .7 + h.c) * .03 * Math.min(1, x * 4), S = V.cross(h.up, h.bug), lot = V.tangent(h.up, f), up = V.rot(V.tangent(V.mad(h.up, S, wank), f), f, -roll); return { p, f, up, lot, x };
  },
  /** Wer beim Spazieren in der Nähe ist, bleibt stehen und winkt der Fähre */
  winken(s, n) { for (const m of this.folk) { if (n <= 0) return; if (m.wo !== 'draussen' || !m.pos || m.spur || m.wartet || m.sitzt || m.mit || m.frei || m.wait > 0 || m.phase !== 'bummel' && m.phase !== 'heim') continue; const d = V.dist(m.pos, s.h.mitte); if (d < .8 || d > 3.6) continue; m.wait = 3 + this.r() * 1.2; m.winkt = s; n--; } },
  schiffe(dt, time) {
    const K = this.K, bunt = [hex('#e7dfe9')], gross = SM.gross; const an = { faehre: [], ship: [] };
    for (const u of K.unterwegs) if (u.welt === this.slot && u.an <= SM.now) { const s = this.ships.find(x => x.h.gross) || this.ships[u.m.id % (this.ships.length || 1)]; if (s && s.t < 0 && !s.fern && s.who.length < 5) { u.weg = true; const m = this.fremd(u.m); this.setzen(m, s); m.wo = 'schiff'; m.schiff = s; m.phase = m.heim === this.slot ? 'zurueck' : 'hin'; m.tp = 0; this.folk.push(m); if (s.t < -3) s.t = -3; } }
    K.unterwegs = K.unterwegs.filter(u => !u.weg);
    for (const s of this.ships) {
      const vor = s.t, folgt = K.folge && s.who.includes(K.folge), warten = this.folk.filter(m => m.wartet && m.wartet.c === s.h.c).sort((a, b) => (b === K.folge) - (a === K.folge)), steigt = this.folk.some(m => m.spur && m.einstieg === s); s.t += dt; if (vor > 9 && s.t > 13 && s.t < 17 && K.folge?.spur?.hafen === s.h.c) s.t = 13; /* wer schon auf den Bahnsteig läuft, dem fliegt sie nicht davon */ if (vor < 17.4 && s.t >= 17.4 && s.who.length) this.winken(s, 3); else if (vor < 4 && s.t >= 4 && s.who.length) this.winken(s, 1);
      if (s.t < -3 && warten.length && !s.fern) s.t = -3; if (vor < 8 && s.t >= 8) { s.t = 8; s.fern = false; this.aussteigen(s); }
      if (s.t > 9.6 && s.t < 15.8) for (const m of warten) if (s.who.length + this.folk.filter(x => x.einstieg === s).length < SM.SITZE.length) this.einsteigen(m, s); if (s.t > 16 && s.t < 17 && steigt) s.t = 16;
      if (vor < 17 && s.t >= 17 && this.beiAbflug) this.beiAbflug(s, folgt);
      const ende = folgt ? SM.FLUG.raus : 24; if (s.t > ende) { this.abgeflogen(s, folgt); if (this.tot) return; continue; } if (s.t < 0 && !s.fern) continue;
      s.begleitet = folgt; if (!s.hebe || s.hebeH !== s.h.c || s.t < -12) { s.hebe = [...s.h.hebe]; s.hebeH = s.h.c; } else for (const i of [0, 1]) s.hebe[i] += clamp(s.h.hebe[i] - s.hebe[i], -dt, dt); /* ein Neubau verschiebt die Bahn sanft */ const q = s.pose = this.schiffPose(s, time); s.zeig = folgt || s.fern ? 1 : smooth(1, .75, q.x); if (q.x > 0 && q.x < .035 && Math.random() < .3) this.burst(s.h.mitte, bunt, 2, .8); if (q.x > .02 && q.x < 1.4 && Math.random() < .5) this.sparks.push({ p: V.add(V.mad(V.mad(q.p, q.f, -.75 - Math.random() * .4), q.up, .3), [Math.random() * .2 - .1, Math.random() * .2 - .1, Math.random() * .2 - .1]), v: V.mul(q.f, -.8), t: 0, d: .4 + Math.random() * .5, col: Math.random() < .5 ? C.cyan : C.warm, s: 1.4 });
      if (s === this.kabine) continue; an[gross(s) ? 'faehre' : 'ship'].push({ p: q.p, up: q.up, f: q.f, s: (gross(s) ? 1 : 1.15) * s.zeig, col: s.col });
    }
    for (const k in an) this.R.setInstances(k, an[k]); SM.raumleben.schiffe(this, time);
  },
  einsteigen(m, s) { const h = s.h, nah = V.mad(h.mitte, V.tangent(V.sub(m.pos, h.mitte), h.up), .36); m.einstieg = s; m.wartet = null; this.spur(m, [m.pos, nah, V.mad(h.mitte, h.up, .05)], () => { m.einstieg = null; m.wo = 'schiff'; m.schiff = s; this.setzen(m, s); }, .7); },
  aussteigen(s) {
    const h = s.h; s.who.forEach((m, i) => { Object.assign(m, { wo: 'draussen', schiff: null, from: h.out, to: h.out, last: h.out, t: 1, wait: 0, wartet: null, weg: null, birth: -99, pos: h.mitte, f: null, lauf: null, tuerS: 0 }); if (m.phase === 'reise') this.phase(m, m.heim === this.slot ? 'bummel' : 'hin'); if (m.phase === 'hin' && m.job !== this.slot && m.heim !== this.slot) m.job = this.slot; this.spur(m, [V.mad(h.mitte, V.tangent(V.sub(h.tor, h.mitte), h.up), .1), h.tor, this.punkt(m, h.out)], () => { }, .55 - i * .05); m.spur.s = -i * .45; m.spur.ausstieg = true; }); s.who = [];
  },
  /** Das Schiff hat den Mond verlassen. Folgt die Kamera jemandem, geht es auf dem Zielmond weiter, sonst kommt die Fähre später wieder. */
  abgeflogen(s, folgt) {
    const K = this.K; if (folgt) { K.sprung?.(s, this.zielwelt(K.folge)); return; }
    for (const m of s.who) { const i = this.folk.indexOf(m); if (i >= 0) this.folk.splice(i, 1); m.schiff = null; m.wo = 'weg'; K.unterwegs.push({ m, welt: this.slot, dort: this.zielwelt(m), an: SM.now + 45 + this.r() * 60 }); }
    s.who = []; s.t = -(s.h.gross ? 5 : 12) - this.r() * 9;
  },
  /** Neuer Mond ist geladen: Fähre mit allen Mitreisenden weit draußen aufstellen */
  ankunft(leute, alt) { leute.forEach(m => this.fremd(m)); const s = this.ships.find(x => x.h.gross) || this.ships[0]; if (!s) { for (const m of leute) { this.folk.push(m); m.schiff = null; this.stranden(m); } return; } for (const m of s.who) if (!leute.includes(m)) this.stranden(m); s.t = SM.FLUG.rein; s.fern = true; s.who = leute; if (alt) { s.col = alt.col; s.modell = SM.gross(alt); } leute.forEach(m => { m.schiff = s; m.wo = 'schiff'; this.folk.push(m); }); },

  /** Wer hier zuletzt zurückblieb oder inzwischen angekommen sein müsste */
  beginne() {
    for (const m of this.folk) if (m.wo === 'schiff' || m.wartet || m.einstieg || m.spur) { /* angefangene Wege gehören noch zum alten Stand dieses Mondes */ m.schiff = null; m.einstieg = null; this.stranden(m); }
    for (const u of this.K.unterwegs) if (u.dort === this.slot) { u.weg = true; const m = this.fremd(u.m); this.folk.push(m); m.phase = m.heim === this.slot ? 'zurueck' : 'hin'; this.stranden(m); const t = this.platz(m, m.heim === this.slot ? 'heim' : 'job'); if (t) { this.hinein(m, t.c); m.rest *= Math.random(); } } this.K.unterwegs = this.K.unterwegs.filter(u => !u.weg);
  },
  /** Mitreisende sitzen nur dann sichtbar in der Kabine, wenn die Kamera drin ist */
  /** Freien Sitz in der Fähre nehmen; wer begleitet wird, bekommt den Platz an der Frontscheibe */
  setzen(m, s) { const da = i => s.who.find(x => x !== m && x.platzNr === i), frei = () => { let i = 0; while (da(i) && i < SM.SITZE.length - 1) i++; return i; }; if (m === this.K.folge && da(0)) { const x = da(0); x.platzNr = -1; m.platzNr = 0; if (!s.who.includes(m)) s.who.push(m); x.platzNr = frei(); return; } m.platzNr = frei(); if (!s.who.includes(m)) s.who.push(m); },
  sitz(m, folk, time, by) { const s = m.schiff; if (!s || !s.pose) return; const q = s.pose, S = V.cross(q.up, q.f), a = SM.SITZE[m.platzNr % SM.SITZE.length], k = SM.gross(s) ? 1 : 1.15; m.pos = V.add(V.mad(q.p, q.up, a[1] * k), V.add(V.mul(S, a[0] * k), V.mul(q.f, a[2] * k))); m.f = q.f; m.auf = q.up; const koffer = this.inHand(m, 'koffer', this.dt); if (s !== this.kabine) return; let griff = null; if (koffer && by) { /* auf dem Schoß */ const g = SM.GRIFF.koffer.p; griff = V.add(V.mad(m.pos, q.up, g[1] * m.s), V.mul(q.f, g[2] * m.s)); if (!m.versteckt) by.koffer.push({ p: griff, up: q.up, f: q.f, s: .68 * m.s * koffer[1] }); }
    const glied = this.greife(m, m.pos, q.up, q.f, griff, SM.GRIFF.koffer.halb, koffer?.[2] || 0, koffer?.[2] || 0); if (!m.versteckt) folk.push({ g: glied, p: m.pos, up: V.norm(V.mad(q.up, S, Math.sin(time * 1.3 + m.id) * .03)), f: q.f, s: m.s, birth: -99, col: m.col, rnd: m.oa, a: this.geste(m, 3, this.dt), b: this.miene(m, this.dt) }); },
  /** Alle, die im offenen Zimmer sind */
  imRaum(m, folk, by, time) {
    const Q = this.raum; if (!Q || Q.c !== m.c) return; let r = m.r; if (m !== this.K.folge) r = this.mitbewohner(m, this.dt); if (!r) return;
    const q = this.sanft(m, this.haltung(m, r, time), r); if (!m.versteckt) { if (m.rueck > .001) q.p = V.mad(q.p, q.F, -m.rueck * m.s); this.halten(m, q, r, time); } SM.raumleben.figur(this, m, q, r, time);
    { /* Liegt der Griff zu dicht am Bauch, tritt er einen halben Schritt zurück */ const d = V.sub(q.dp, q.p), a = Math.hypot(V.dot(d, q.S), V.dot(d, q.f)) / m.s, an = q.ding && r.tu && r.p?.pose === 'arbeiten' && !(m.gang > .3); m.rueck = clamp((m.rueck || 0) + (an ? clamp(.112 - a, -.03, .03) * 3 : -(m.rueck || 0) * 5) * this.dt, 0, .06); } if (m === this.K.folge) SM.raumleben.schritt(this, m, time); m.pos = q.p; m.f = q.f; m.auf = q.up; m.haltung = q; const pose = r.tu && r.p ? r.p.pose : '', nr = m.gang > .3 || !r.tu ? 0 : pose === 'liegen' ? (m.phase === 'schlaf' || r.liegt ? 4 : 8) : pose === 'sitzen' ? r.p.ding ? 7 : 3 : pose === 'arbeiten' ? 5 : r.p.ding || pose === 'halten' ? 2 : 0, hand = this.inHand(m, q.ding, this.dt), warm = m.decke = clamp((m.decke || 0) + (nr === 4 ? this.dt * 1.4 : -this.dt * 4)); this.laute(m, this.dt); if (warm > 0) by.decke.push({ p: V.mad(V.mad(q.p, q.up, .03 * (1 - warm) - (m.versteckt ? .06 : 0)), q.f, m.versteckt ? -.068 : 0), /* aus den Augen liegt der Saum unten im Bild */ up: q.up, f: q.f, s: m.s * smooth(0, 1, warm) * (1 + Math.sin(time * 1.15 + m.oa) * .012), col: m.lieb ||= hex(SM.SCHALFARBEN[SM.wesen(m).schal]) }); const G = SM.GRIFF[hand?.[0]], fest = hand && q.ding === hand[0] && !(m.gang > .5) ? hand[2] : 0; this.fuesse(m, q.p, q.up, q.f, this.dt, null, r.hoch > 0 ? 'luft' : r.tu && (pose === 'sitzen' || nr === 4)); const glied = this.greife(m, q.p, q.up, q.f, fest && G ? q.dp : null, G?.halb || 0, hand?.[0] === 'buch' && (time + m.oa * 3) % 7 < .6 ? .3 * fest : fest /* umblättern */, G?.halb ? fest : 0);
    if (!m.versteckt) folk.push({ g: glied, p: q.p, up: q.up, f: q.f, s: m.s, birth: -99, col: m.col, rnd: m.oa, a: this.geste(m, nr, this.dt, true), b: this.miene(m, this.dt, r.geht || m.frei ? m.sanft.p.v : undefined, m.sanft.d) }); if (hand && by[hand[0]]) by[hand[0]].push({ p: q.dp, up: q.dup || (m.versteckt ? Q.Y : q.up), f: q.df || q.F, s: m.s * hand[1] * (m.versteckt ? SM.INSBILD[hand[0]] || 1 : 1) });
  },

  /* ================= Zeit und Worte ================= */
  uhr(m, dt) {
    if (m.frei || m.phase === 'reise') { m.h = (m.h + dt / 45) % 24; return; } const [a, b] = SM.PHASEN[m.phase].h, r = m.r, f = m.wo === 'drin' && r?.q && m === this.K.folge ? (r.i + (r.tu ? r.t / (m.phase === 'schlaf' ? 13 : r.p?.sek || 9) : 0)) / r.q.length : m.wo === 'drin' ? clamp(m.tp / (m.tp + Math.max(0, m.rest) + .1)) : 1 - Math.exp(-m.tp / 45); let z = a + (b - a) * clamp(f); while (z < m.h - 12) z += 24; while (z > m.h + 12) z -= 24; if (z < m.h) z = m.h; /* die Uhr läuft nie rückwärts */ m.h += (z - m.h) * (1 - Math.exp(-dt * .9)); if (m.h >= 24) m.h -= 24; if (m.h < 0) m.h += 24;
  },
  /** Ein Satz darüber, was jemand gerade tut */
  tut(m) {
    const K = this.K, nach = () => K.name(this.zielwelt(m));
    if (m.wo === 'schiff') return m.schiff.t < 8 ? `im Anflug auf ${K.name(this.slot)}` : m.schiff.t < 17 ? 'wartet in der Fähre auf den Start' : `fliegt nach ${nach()}`;
    if (m.wartet) return this.ships.some(s => s.h.c === m.wartet.c && s.t > 1 && s.t < 8) ? `sieht die Fähre nach ${nach()} landen` : `wartet auf die Fähre nach ${nach()}`; if (m.einstieg) return `steigt in die Fähre nach ${nach()}`;
    if (m.wo === 'drin') { const r = m.r; if (this.raum && r?.tu && r.p) return r.p.id === 'bett' ? (m.phase === 'schlaf' || r.liegt ? m === K.folge && SM.game.folge?.traum ? 'träumt vom Fliegen' : 'schläft' : 'streckt sich') : r.p.text; if (this.raum && r && m === K.folge) return m.phase === 'arbeit' ? 'sucht sich die nächste Aufgabe' : 'tapst durchs Zimmer'; return { schlaf: 'schläft', morgen: 'frühstückt zu Hause', abend: 'macht es sich zu Hause gemütlich', arbeit: `arbeitet ${SM.imOrt(SM.beruf(this.c, m.c).ort)}` }[m.phase] || 'ist drinnen'; }
    if (m.phase === 'hin') return m.job === this.slot ? `geht zur Arbeit` : `geht zum Raumhafen, zur Arbeit auf ${K.name(m.job)}`; if (m.phase === 'reise') return 'geht zum Raumhafen'; if (m.phase === 'bummel') return m.sitzt ? 'sitzt auf einer Bank' : m.mit ? `plaudert mit ${m.mit.name}` : 'geht spazieren'; if (m.heim !== this.slot) return `geht zum Raumhafen, nach Hause auf ${K.name(m.heim)}`; return 'geht nach Hause';
  },
});

SM.DISCOVERIES.push(['Reisen', [['raumhafen', 'Raumhafen', 'Bau ein Terminal für die Fähren.'], ['hafensee', 'Wasserhafen', 'Ein Raumhafen auf dem See.'], ['pendler', 'Pendler', 'Jemand fliegt zur Arbeit auf einen anderen Mond.'], ['begleiter', 'Wegbegleiter', 'Begleite einen Moosling durch seinen Tag.'], ['flug', 'Guten Flug', 'Flieg in der Fähre mit.'], ['sternenwal', 'Sternenwal', 'Begegne unterwegs zwischen den Monden einem Wal.'], ['zuhause', 'Zu Gast', 'Sieh dir eine Wohnung von innen an.'], ['feierabend', 'Ein ganzer Tag', 'Bleib dabei, bis jemand einschläft.'], ['steuern', 'In kleinen Schuhen', 'Übernimm selbst die Steuerung.']]]);
SM.ALL_FINDS = SM.DISCOVERIES.flatMap(g => g[1]);
