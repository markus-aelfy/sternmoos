/* Sternmoos – Himmelskörper: Wabenraster auf einer Kugel, Gelände, Seen */
'use strict';

SM.LEVELS = 9;      // maximale Bauhöhe, Hügel eingerechnet
SM.ALT = 3;         // höchster Hügel, in Etagen
SM.H = 1.0;         // Höhe einer Etage
SM.WATER = -0.13;   // Wasserspiegel relativ zum Boden

SM.THEMES = [
  { name: 'Staubmond', note: 'Lavendelgrauer Staub, darunter schläft türkisgrünes Moos.', n: 8, lakes: 5,
    dust: ['#8f88a8', '#b9afc4'], moss: ['#4fa68a', '#9ccf7e'], leaf: ['#5fb894', '#86cf8b', '#f2a7b5'], water: '#4fb6c9', rock: '#8d86a6', crystal: '#a8b8ff',
    neb: ['#141433', '#4a2f74', '#1f5a78'], air: '#7fd6e8' },
  { name: 'Rostling', note: 'Warm, trocken und windstill. Hier wächst goldenes Gras.', n: 7, lakes: 3,
    dust: ['#a85f48', '#d59367'], moss: ['#8f9a45', '#dcc463'], leaf: ['#e9a94c', '#c9bd55', '#ef8160'], water: '#5aa9a2', rock: '#a0604d', crystal: '#ffc07a',
    neb: ['#1d1230', '#7a3350', '#8a5a35'], air: '#ffc79a' },
  { name: 'Frostperle', note: 'Die größte Welt: Eis, Seen und viel Platz.', n: 9, lakes: 9,
    dust: ['#9fb6d3', '#dbe7f2'], moss: ['#58a9a0', '#a9dcc0'], leaf: ['#7cc7c4', '#b7e0d0', '#c9a9ea'], water: '#5c9fe0', rock: '#93a8c8', crystal: '#bff0ff',
    neb: ['#0e1a38', '#25508a', '#3d8a92'], air: '#a9d8ff' },
  { name: 'Nachtkiesel', note: 'Winzig und dunkel, aber das Moos leuchtet.', n: 6, lakes: 2,
    dust: ['#4b4470', '#6d5f93'], moss: ['#2f8f9d', '#63d6c0'], leaf: ['#59d0c4', '#8f7cf0', '#e583d0'], water: '#6a62d8', rock: '#574e80', crystal: '#ff9bea',
    neb: ['#0c0a24', '#3b1f66', '#6a2a6a'], air: '#b49bff' },
];

SM.makePlanet = function (themeId, seed) {
  const theme = SM.THEMES[themeId], n = theme.n, R = 1.555 * n, rnd = rng(seed * 7919 + themeId * 31 + 5);

  /* --- Ikosaeder unterteilen; jeder Punkt wird eine Bauzelle --- */
  const g = (1 + Math.sqrt(5)) / 2;
  const iv = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(V.norm);
  const it = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  let dirs = []; const tris = [], keys = new Map();
  const vid = p => {
    const q = V.norm(p), k = q.map(x => Math.round(x * 4000)).join();
    if (!keys.has(k)) { keys.set(k, dirs.length); dirs.push(q); }
    return keys.get(k);
  };
  for (const [a, b, c] of it) {
    const A = iv[a], B = iv[b], C = iv[c], row = [];
    for (let i = 0; i <= n; i++) {
      row[i] = [];
      for (let j = 0; j <= n - i; j++) row[i][j] = vid(V.add(V.add(V.mul(A, n - i - j), V.mul(B, i)), V.mul(C, j)));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      tris.push([row[i][j], row[i + 1][j], row[i][j + 1]]);
      if (j < n - i - 1) tris.push([row[i + 1][j], row[i + 1][j + 1], row[i][j + 1]]);
    }
  }
  const N = dirs.length, nbs = dirs.map(() => new Set());
  for (const t of tris) for (let i = 0; i < 3; i++) { nbs[t[i]].add(t[(i + 1) % 3]); nbs[t[i]].add(t[(i + 2) % 3]); }
  // leicht unregelmäßig machen, dann glätten
  const amp = 0.42 / n;
  dirs = dirs.map(d => V.norm(V.add(d, [(rnd() - .5) * 2 * amp, (rnd() - .5) * 2 * amp, (rnd() - .5) * 2 * amp])));
  for (let k = 0; k < 2; k++) dirs = dirs.map((d, i) => {
    let s = [0, 0, 0]; for (const j of nbs[i]) s = V.add(s, dirs[j]);
    return V.norm(V.lerp(d, V.norm(s), .35));
  });

  const triC = tris.map(t => V.norm(V.add(V.add(dirs[t[0]], dirs[t[1]]), dirs[t[2]])));
  const byV = dirs.map(() => []);
  tris.forEach((t, i) => t.forEach(v => byV[v].push(i)));
  const cells = dirs.map((d, id) => {
    const ax = V.tangent(Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], d), ay = V.cross(d, ax);
    const ts = byV[id].map(ti => ({ ti, a: Math.atan2(V.dot(triC[ti], ay), V.dot(triC[ti], ax)) })).sort((p, q) => p.a - q.a).map(o => o.ti);
    const m = ts.length;
    const nb = ts.map((ti, k) => tris[ti].find(v => v !== id && tris[ts[(k + 1) % m]].includes(v)));
    return { id, dir: d, ax, ay, n: m, corners: ts.map(ti => triC[ti]), nb, pond: 0, alt: 0, wa: 0, built: 0 };
  });

  /* --- Seen (zu Beginn gefroren) --- */
  for (let k = 0; k < theme.lakes; k++) {
    let c = Math.floor(rnd() * N); const size = 1 + Math.floor(rnd() * 5);
    for (let i = 0; i < size; i++) { cells[c].pond = 1; c = cells[c].nb[Math.floor(rnd() * cells[c].n)]; }
  }

  /* --- Krater --- */
  const craters = [];
  for (let i = 0; i < n * 9; i++) {
    const d = V.norm([rnd() - .5, rnd() - .5, rnd() - .5]), r = .3 + rnd() * rnd() * 1.5;
    craters.push({ d, r, cos: Math.cos(r * 1.5 / R) });
  }
  const groundH = d => {
    let h = (noise3(d[0] * 5 + 9, d[1] * 5 + 9, d[2] * 5 + 9) - .5) * .16 + (noise3(d[0] * 17, d[1] * 17, d[2] * 17) - .5) * .05;
    for (const c of craters) {
      const q = V.dot(c.d, d); if (q < c.cos) continue;
      const t = Math.acos(Math.min(1, q)) * R / c.r;
      h += t < 1 ? mix(-.1, .09, t * t * t) * Math.min(1, c.r) : .09 * Math.min(1, c.r) * (1 - smooth(1, 1.5, t));
    }
    return clamp(h, -.085, .2);
  };

  cells.forEach(o => { o.pond0 = o.pond; });

  /* --- Gelände: Hügel sind ganze Etagen hoch, die Böschung liegt immer auf der tieferen Seite --- */
  const inv = tris.map(t => { const [A, B, C] = t.map(i => dirs[i]), bc = V.cross(B, C), k = 1 / V.dot(A, bc); return [V.mul(bc, k), V.mul(V.cross(C, A), k), V.mul(V.cross(A, B), k)]; });
  const weights = (d, ti) => { const q = inv[ti], a = V.dot(q[0], d), b = V.dot(q[1], d), c = V.dot(q[2], d), s = a + b + c; return [a / s, b / s, c / s]; };
  const nearest = p => { const d = V.norm(p); let b = -2, r = 0; for (const c of cells) { const q = V.dot(c.dir, d); if (q > b) { b = q; r = c.id; } } return r; };
  /** Dreieck und Gewichte unter einer Richtung; hint ist eine Zelle in der Nähe */
  const locate = (d, hint) => {
    let best = null, bm = -9;
    for (let go = 0; go < 2; go++) { for (const ti of byV[hint]) { const w = weights(d, ti), m = Math.min(...w); if (m > bm) { bm = m; best = { t: tris[ti], w }; } } if (bm > -1e-3) break; hint = nearest(d); }
    return best;
  };
  const terrace = (t, w, key, d) => {
    const a0 = cells[t[0]][key], a1 = cells[t[1]][key], a2 = cells[t[2]][key]; if (a0 === a1 && a1 === a2) return a0;
    const a = [a0, a1, a2], lo = Math.min(a0, a1, a2), hi = Math.max(a0, a1, a2), nz = (noise3(d[0] * 26, d[1] * 26, d[2] * 26) - .5) * .34; let h = lo;
    for (let L = lo + 1; L <= hi; L++) { let up = 0, dn = 0, k = 0; for (let i = 0; i < 3; i++) if (a[i] >= L) up += w[i]; else { dn += w[i]; k += w[i] * cells[t[i]].built; } k = dn > 1e-6 ? k / dn : 0; h += smooth(.1 + .2 * k, .42 + .06 * k, up + nz * up * Math.max(0, 1 - up * 1.9)); }
    return h;
  };
  const relevel = () => { for (const o of cells) { let m = -1; for (const q of o.nb) if (cells[q].pond) m = Math.max(m, cells[q].alt); o.wa = o.pond || m < 0 ? o.alt : Math.min(o.alt, m); } };
  const probe = (t, w, d, gh) => { // Boden, Wasserspiegel und Nässe an einer Stelle
    const T = terrace(t, w, 'alt', d), Tw = terrace(t, w, 'wa', d), pw = cells[t[0]].pond * w[0] + cells[t[1]].pond * w[1] + cells[t[2]].pond * w[2];
    const cut = pw > .02 ? smooth(.36, .68, pw + (pw < .98 ? (noise3(d[0] * 21, d[1] * 21, d[2] * 21) - .5) * .42 : 0)) * (1 - smooth(.05, .5, T - Tw)) : 0;
    return { T, Tw, pw, ground: T * SM.H + mix(gh, -.55, cut), water: Tw * SM.H + SM.WATER };
  };
  const probeAt = (d, hint) => { const { t, w } = locate(d, hint); return probe(t, w, d, groundH(d)); };

  /* --- Netz für Boden und Wasser. Nach einer Änderung werden nur die betroffenen Dreiecke neu gerechnet. --- */
  const M = 8, per = (M + 1) * (M + 2) / 2, nT = tris.length, pat = [], loc = [];
  { const at = []; for (let i = 0; i <= M; i++) { at[i] = []; for (let j = 0; j <= M - i; j++) { at[i][j] = loc.length; loc.push([(M - i - j) / M, i / M, j / M]); } }
    for (let i = 0; i < M; i++) for (let j = 0; j < M - i; j++) { pat.push(at[i][j], at[i + 1][j], at[i][j + 1]); if (j < M - i - 1) pat.push(at[i + 1][j], at[i + 1][j + 1], at[i][j + 1]); } }
  let net = null;
  /* Beide als Generator: der Reiseflug rechnet sie in Häppchen, damit kein Bild hängt */
  const weave = function* () {
    const ref = new Int32Array(nT * per), D = [], own = [], weld = new Map(), flip = new Uint8Array(nT);
    for (let ti = 0; ti < nT; ti++) { const t = tris[ti]; if (ti % 24 === 23) yield;
      const [A, B, C] = t.map(i => dirs[i]); flip[ti] = V.dot(V.cross(V.sub(B, A), V.sub(C, A)), A) < 0 ? 1 : 0;
      loc.forEach((w, v) => { const d = V.norm([0, 1, 2].map(k => A[k] * w[0] + B[k] * w[1] + C[k] * w[2])), key = Math.round(d[0] * 20000) * 1.6e9 + Math.round(d[1] * 20000) * 40009 + Math.round(d[2] * 20000); let k = weld.get(key); if (k === undefined) { weld.set(key, k = D.length); D.push(d); own.push([t, w]); } ref[ti * per + v] = k; });
    }
    const n = D.length, mk = () => ({ h: new Float32Array(n), T: new Float32Array(n), N: new Float32Array(n * 3), data: new Float32Array(nT * per * 12) }), idx = new Uint32Array(nT * pat.length);
    for (let ti = 0; ti < nT; ti++) for (let i = 0; i < pat.length; i += 3) for (let k = 0; k < 3; k++) idx[ti * pat.length + i + k] = ti * per + pat[i + (flip[ti] && k ? 3 - k : k)];
    const gh = new Float32Array(n); for (let k = 0; k < n; k++) { gh[k] = groundH(D[k]); if (k % 400 === 399) yield; }
    net = { ref, D, own, gh, n, idx, ground: mk(), water: mk(), stamp: new Int32Array(n), gen: 0 };
  };
  const shape = function* (list) {
    const { ref, D, own, gh, idx, stamp } = net, gen = ++net.gen, near = new Set(list), G = net.ground, W = net.water;
    for (const ti of list) for (const c of tris[ti]) for (const q of byV[c]) near.add(q);
    let z = 0; for (const ti of list) { if (++z % 32 === 0) yield; for (let v = 0; v < per; v++) { const k = ref[ti * per + v]; if (stamp[k] === gen) continue; stamp[k] = gen; const [t, w] = own[k], q = probe(t, w, D[k], gh[k]); G.h[k] = R + q.ground; G.T[k] = q.T; W.h[k] = R + q.water; W.T[k] = q.Tw; for (const S of [G, W]) S.N[k * 3] = S.N[k * 3 + 1] = S.N[k * 3 + 2] = 0; } }
    for (const S of [G, W]) {
      for (const ti of near) { if (++z % 128 === 0) yield; for (let i = ti * pat.length, e = i + pat.length; i < e; i += 3) {
        const a = ref[idx[i]], b = ref[idx[i + 1]], c = ref[idx[i + 2]]; if (stamp[a] !== gen && stamp[b] !== gen && stamp[c] !== gen) continue;
        const A = D[a], B = D[b], C = D[c], ha = S.h[a], hb = S.h[b], hc = S.h[c], ux = B[0] * hb - A[0] * ha, uy = B[1] * hb - A[1] * ha, uz = B[2] * hb - A[2] * ha, vx = C[0] * hc - A[0] * ha, vy = C[1] * hc - A[1] * ha, vz = C[2] * hc - A[2] * ha, x = uy * vz - uz * vy, y = uz * vx - ux * vz, zz = ux * vy - uy * vx;
        for (const k of [a, b, c]) if (stamp[k] === gen) { S.N[k * 3] += x; S.N[k * 3 + 1] += y; S.N[k * 3 + 2] += zz; }
      } }
      for (const ti of list) { if (++z % 64 === 0) yield; for (let v = 0; v < per; v++) { // die Länge der Normalen trägt die Höhe der Geländestufe
        const k = ref[ti * per + v], o = (ti * per + v) * 12, d = D[k], h = S.h[k], q = (1 + S.T[k]) / (Math.hypot(S.N[k * 3], S.N[k * 3 + 1], S.N[k * 3 + 2]) || 1), X = S.data, t = tris[ti], w = loc[v];
        X[o] = d[0] * h; X[o + 1] = d[1] * h; X[o + 2] = d[2] * h; X[o + 3] = S.N[k * 3] * q; X[o + 4] = S.N[k * 3 + 1] * q; X[o + 5] = S.N[k * 3 + 2] * q; X[o + 6] = t[0]; X[o + 7] = t[1]; X[o + 8] = t[2]; X[o + 9] = w[0]; X[o + 10] = w[1]; X[o + 11] = w[2];
      } }
    }
  };
  const wetIdx = () => { const L = pat.length, o = []; tris.forEach((t, ti) => { if (t.some(c => cells[c].pond)) o.push(ti); }); const x = new Uint32Array(o.length * L); o.forEach((ti, i) => x.set(net.idx.subarray(ti * L, ti * L + L), i * L)); return x; };

  return {
    themeId, theme, seed, n, R, N, cells, groundH, nearest, relevel, probeAt,
    stride: per * 12,
    /** Komplettes Gelände für die Grafikkarte */
    makeTerrain() { const g = this.terrainTeile(); let q; do q = g.next(); while (!q.done); return q.value; },
    /** Dasselbe als Generator: next() rechnet jeweils ein kleines Stück, value am Ende ist das Gelände */
    *terrainTeile() { if (!net) yield* weave(); relevel(); yield* shape(tris.map((_, i) => i)); return { ground: net.ground.data, water: net.water.data, idx: net.idx, wet: wetIdx() }; },
    /** Nach einer Änderung an den Zellen: liefert die betroffenen Dreiecke */
    reshape(ids) { relevel(); const near = new Set(); for (const c of ids) for (const ti of byV[c]) for (const v of tris[ti]) for (const q of byV[v]) near.add(q); const list = [...near]; for (const _ of shape(list)); return { list, ground: net.ground.data, water: net.water.data, wet: wetIdx() }; },
    levelR: l => R + l * SM.H,
    /** Höhe, auf der man an dieser Stelle steht (nie unter Wasser) */
    height(d, hint) { const q = probeAt(d, hint); return Math.max(q.ground, q.pw > .3 ? q.water : -9); },
    /** Höhe einer Fahrbahn: folgt dem Hang und hebt sich über Wasser zur Brücke */
    deck(d, hint) { const q = probeAt(d, hint); return q.T * SM.H + groundH(d) * (1 - q.pw) + .3 * smooth(.25, .8, q.pw); },
    dirAt(c, a, r) { const o = cells[c]; return V.norm(V.add(V.mul(o.dir, R), V.add(V.mul(o.ax, Math.cos(a) * r), V.mul(o.ay, Math.sin(a) * r)))); },
    /** Punkt am Boden der Zelle: Winkel a, Abstand r von der Mitte */
    at(c, a, r, lift = 0) {
      const d = this.dirAt(c, a, r), q = probeAt(d, c); return V.mul(d, R + (cells[c].pond ? q.water : Math.max(q.ground, q.water + .02)) + lift);
    },
  };
};
