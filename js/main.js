/* Sternmoos – Spielablauf, Kamera, Eingabe, Oberfläche, Speichern */
'use strict';

(() => {
  const $ = s => document.querySelector(s), canvas = $('#view'), /* Wer schon in der Reisen-Fassung gebaut hat, findet seine Monde auf noch leeren Plätzen wieder. Dort wird nichts verändert. */
    store = { get(k) { try { return localStorage.getItem('sternmoos.' + k) ?? localStorage.getItem('sternmoos-reisen.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('sternmoos.' + k, v); } catch { } } };
  let R; try { R = new SM.Renderer(canvas); } catch (e) { console.error(e); $('#fail').showModal(); return; }
  const audio = new SM.Audio(), now0 = performance.now(); SM.now = 0;
  const G = SM.game = { R, audio, tool: 'build', color: 1, wayT: 1, special: 2, land: 'up', undo: [], redo: [], time: 'auto', sunA: .9, slot: null, colony: null, life: null, births: new Map(), found: new Set((() => { try { return JSON.parse(store.get('found') || '[]'); } catch { return []; } })()), playing: false };
  const cam = G.cam = { f: [0, 0, 1], u: [0, 1, 0], zoom: .9, zoomT: .75, pitch: null, pitchT: null, high: 0, highT: 0, om: [0, 0, 0], acc: [0, 0, 0], anchor: null, spin: 0, mx: 0, my: 0, rv: 0, bump: 0 };

  const K = G.kosmos = new SM.Kosmos(store);
  /* ---------- Welt laden und verändern ---------- */
  /* Während des Flugs entsteht der Zielmond in kleinen Happen, damit der Wechsel nicht ruckelt */
  let vorrat = null; function voraus(ms) {
    const m = K.folge, s = m?.schiff; if (!s || m.wo !== 'schiff' || s.fern || s.t < 10) return; const slot = G.life.zielwelt(m), C = K.welt(slot); if (!C || C === G.colony) return; if (vorrat?.C !== C) { vorrat = { C, zelle: 0, stufe: 0 }; R.vorbereiten(C.p); return; } if (vorrat.stufe < 2) { if (!vorrat.stufe) { C.changed(); vorrat.stufe = 1; return; }
      if (C.p.terrainTeile) { /* Netz in Häppchen weben, wenn der Mond das kann */ const g = vorrat.web ||= C.p.terrainTeile(), t = performance.now(); let q; do q = g.next(); while (!q.done && performance.now() - t < ms); if (!q.done) return; C.p.vorab = q.value; } else C.p.vorab = C.p.makeTerrain(); vorrat.stufe = 2; return; }
    /* jedes Stück geht gleich auf die Grafikkarte; load() hängt am Ende nur noch um */
    if (vorrat.stufe === 2) { if (R.vorGelaende()) vorrat.stufe = 3; return; } const t = performance.now(); while (vorrat.zelle < C.p.N && performance.now() - t < ms) { R.vorCell(vorrat.zelle, C.buildCell(vorrat.zelle)); vorrat.zelle++; } if (vorrat.zelle < C.p.N) return; if (vorrat.stufe === 3) { if (R.vorHimmel()) vorrat.stufe = 4; } else vorrat.bewuchs ||= C.decor();
  }
  function load(colony, slot) {
    if (G.folge && !K.springt) G.folge.stop(true); if (G.life) G.life.tot = true; if (G.life?.raum) G.life.raumZu(); K.betritt(slot, colony); G.colony = colony; G.slot = slot; G.undo = []; G.redo = []; G.births.clear(); R.setPlanet(colony.p); G.life = new SM.Life(colony, slot, K, R); R.ghost.count = 0; hover = null;
    late.clear(); colony.changed(); const bewuchs = vorrat?.C === colony ? vorrat.bewuchs : null; vorrat = null; for (let c = 0; c < colony.p.N; c++) if (!R.hatZelle(c)) R.setCell(c, colony.buildCell(c)); G.life.survey();
    colony.p.cells.forEach((_, c) => { R.cellData.set([colony.life[c], colony.warm[c], soil(colony, c), colony.p.cells[c].pond], c * 4); }); G.settled = false;
    audio.stimmung(colony.p.themeId); environment(false, bewuchs); const o = colony.p.cells[colony.start]; cam.f = o.dir; cam.u = V.tangent(Math.abs(o.dir[1]) < .9 ? [0, 1, 0] : [1, 0, 0], o.dir); G.life.populate(); G.life.beginne(); buttons(); G.life.beiAbflug = (s, folgt) => { if (folgt) { audio.start(); entdeckt('flug'); } if (s.who.length) entdeckt('pendler'); }; G.life.beiWal = () => entdeckt('sternenwal');
    $('#einladung').hidden = true; window.onresize?.(); dawn();
  }
  /** Wie stark der Boden festgetreten oder umgegraben ist */
  const soil = (C, c) => C.feat[c] === 3 && !C.pond(c) ? 1 : [0, 1, .8, .7, 0, 0][C.path[c]];
  function environment(animate, bewuchs) {
    const C = G.colony, by = {}; for (const n of SM.PROP_NAMES) if (!SM.MOVING.includes(n)) by[n] = [];
    const seen = new Set(); for (const d of bewuchs || C.decor()) { if (!G.births.has(d.key)) G.births.set(d.key, animate ? SM.now + .1 + Math.random() * .9 : -99); d.birth = G.births.get(d.key); d.rnd ??= hash(d.cell, d.key.length, 6); seen.add(d.key); by[d.type].push(d); }
    for (const k of G.births.keys()) if (!seen.has(k)) G.births.delete(k);
    for (const n in by) R.setInstances(n, by[n]); G.life.baenke = by.bench || []; G.life.merkeHindernisse(by); G.life.herde(by.sheep || []);
    let sum = 0; const ff = []; C.p.cells.forEach((o, c) => { sum += C.life[c]; if (C.life[c] > .5 && !C.gf(c)) for (let i = 0; i < 2; i++) ff.push(...C.p.at(c, hash(c, i) * TAU, .5, .15), .95, 1, .45, 1, 5, hash(c, i, 3), 1); }); R.setFireflies(ff); G.life.air = sum / C.p.N; G.settled = false;
    if (G.life.air > .25 && G.playing) C.note('wolken', 0);
  }
  /** Direkte Nachbarn werden sofort neu gebaut, alles Weitere in den nächsten Bildern: so reagiert jeder Klick ohne Ruckeln. */
  const late = new Set(), rebuild = (c, anim) => { R.setCell(c, G.colony.buildCell(c)); R.cellMesh[c].anim = anim; };
  function catchUp(ms = 5) { if (!late.size) return; const t = performance.now(); for (const c of late) { late.delete(c); rebuild(c, { l: 0, t: SM.now, k: .045 }); if (performance.now() - t > ms) break; } if (!late.size) environment(true); }
  /** changes: [{k, c, l, from, to}] mit k = v Baustein, p Weg, a Höhe, w Wasser, f Bewuchs, r Würfel */
  function apply(changes, back = false, silent = false) {
    const C = G.colony; C.vorposten = false; /* ab jetzt eine eigene Siedlung */ const dirty = new Set(), hit = new Map(), ground = new Set(), was = C.p.cells.map(o => o.built);
    for (const q of back ? [...changes].reverse() : changes) { const v = back ? q.from : q.to; if (q.k === 'v') { C.set(q.c, q.l, v); if (v) hit.set(q.c, q.l); } else if (q.k === 'p') C.path[q.c] = v; else if (q.k === 'f') C.feat[q.c] = v; else if (q.k === 'r') { C.vary[q.c] = v; if (C.gf(q.c)) hit.set(q.c, 0); } else { C.p.cells[q.c][q.k === 'a' ? 'alt' : 'pond'] = v; ground.add(q.c); } dirty.add(q.c); }
    for (const c of [...dirty]) for (const n of C.p.cells[c].nb) dirty.add(n);
    const near = new Set(dirty); for (const c of near) for (const n of C.p.cells[c].nb) dirty.add(n); C.refresh(); for (const c of C.changed()) { dirty.add(c); for (const n of C.p.cells[c].nb) dirty.add(n); }
    for (const o of C.p.cells) if (o.built !== was[o.id] && o.nb.some(q => C.base(q) !== o.alt)) ground.add(o.id); if (ground.size) R.updateTerrain(ground);
    for (const c of dirty) if (near.has(c)) { late.delete(c); rebuild(c, hit.has(c) ? { l: hit.get(c), t: SM.now, k: 1 } : { l: 0, t: SM.now + .04, k: .045 }); } else late.add(c);
    G.life.survey(); environment(true); G.life.populate(); discover(); if (!silent) save(); buttons(); hover = null; if (mouse.type === 'mouse') aim(); hints();
  }
  function commit(ch) { if (!ch.length) return; apply(ch); G.undo.push(ch); if (G.undo.length > 300) G.undo.shift(); G.redo = []; buttons(); }
  function save() { if (!G.playing) return; store.set('world.' + G.slot, G.colony.encode()); store.set('last', G.slot); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
  function buttons() { $('[data-act=undo]').disabled = !G.undo.length; $('[data-act=redo]').hidden = !G.redo.length; }
  const undo = () => { const c = G.undo.pop(); if (c) { apply(c, true); G.redo.push(c); buttons(); audio.remove(); } }, redo = () => { const c = G.redo.pop(); if (c) { apply(c); G.undo.push(c); buttons(); audio.place(0, 2); } };

  /* ---------- Entdeckungen ---------- */
  const queue = []; let toasting = false;
  function discover() { if (!G.playing) return; const names = new Map(SM.ALL_FINDS.map(d => [d[0], d])); /* „hafen“ heißen Holzhäuser am Wasser und das Terminal */ const C = G.colony, da = new Set(C.found.values()); if (da.has('hafen')) { const Q = [...C.found].filter(q => q[1] === 'hafen').map(q => +q[0].split(':')[1]), T = Q.filter(c => C.kindAt(c, C.base(c)) === HAFEN); if (T.length) da.add('raumhafen'); if (T.length === Q.length) da.delete('hafen'); } for (const k of da) if (names.has(k) && !G.found.has(k)) { G.found.add(k); queue.push(names.get(k)); } store.set('found', JSON.stringify([...G.found])); $('#count').textContent = G.found.size || ''; if (!toasting) toast(); }
  const entdeckt = k => { if (!G.playing || G.found.has(k)) return; G.colony.note(k, 0); discover(); };
  function toast() { if (queue.length > 3) { const n = queue.length; queue.length = 0; toasting = true; audio.discover(); show(`${n} Entdeckungen`, 'Alle stehen in deinem Buch.'); setTimeout(toast, 3400); return; } const d = queue.shift(); if (!d) { toasting = false; return; } toasting = true; audio.discover(); show(d[1], `Entdeckung ${G.found.size - queue.length} von ${SM.ALL_FINDS.length}`); setTimeout(toast, 3400); }
  let toastT; function show(a, b = '') { const t = $('#toast'); t.replaceChildren(Object.assign(document.createElement('b'), { textContent: a }), ...(b ? [Object.assign(document.createElement('span'), { textContent: b })] : [])); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2700); }
  function hints() {
    const C = G.colony, d = G.device || (matchMedia('(pointer:coarse)').matches ? 'touch' : 'maus'), touch = d === 'touch'; let paths = 0; for (const p of C.path) paths += p ? 1 : 0; const land = C.feat.some(Boolean) || C.p.cells.some(o => o.alt || o.pond !== o.pond0); let t = ''; const jemand = `Hier wohnt schon jemand! ${touch ? 'Tippe' : 'Klick'} einen Moosling an, um ihn zu begleiten.`;
    if (G.playing && store.get('taught') !== '3') {
      if (C.count === 0) t = touch ? 'Tippe auf den Mond, um dein erstes Haus zu setzen. Wischen bewegt ihn.' : 'Klick auf den Mond, um dein erstes Haus zu setzen. Ziehen bewegt ihn.';
      else if (C.count < 3) t = 'Setz noch eins direkt daneben oder obendrauf.';
      else if (C.count < 5) t = { touch: 'Schieb mit zwei Fingern hoch oder runter, um den Blickwinkel zu ändern.', pad: 'Wisch mit zwei Fingern hoch oder runter, um den Blickwinkel zu ändern.', maus: 'Zieh mit der rechten Maustaste, um den Blickwinkel zu ändern.' }[d];
      else if (C.count < 7) t = touch ? 'Lange tippen entfernt ein Stück wieder.' : 'Rechtsklick entfernt ein Stück wieder.';
      else if (!G.found.has('begleiter') && G.life.folk.length && C.count < 14) { t = jemand; ladeEin(); }
      else if (!paths && C.count < 18) t = 'Nimm „Wege“ und zieh einen Pfad auf ein Haus zu. Oder mitten hindurch.'; else if (!land && C.count < 24) t = 'Mit „Land“ formst du Hügel, Seen und Flüsse. Einfach darüberziehen.';
      else if (!G.found.has('begleiter')) { t = jemand; ladeEin(); } else if (!G.life.ports.some(h => h.gross)) t = 'Unter „Spezial“ gibt es den Raumhafen. Damit fliegen Fähren zu den anderen Monden.'; else store.set('taught', 3);
    }
    $('#hint').textContent = t;
  }

  /* ---------- Kamera ---------- */
  const FOV = .56; let view = null, sun = [0, 0, 1], star = [0, 0, 1];
  /* Blickwinkel: 0 schaut senkrecht hinab, PI/2 liegt flach am Boden. pitchT null heißt: Standardwinkel. Zoomen ändert den Winkel nicht. Blickhöhe hebt den Punkt an, um den sich die Kamera dreht. */
  const FLAT = 1.75, TOP = 8, autoPitch = z => G.playing ? .8 : mix(.98, .30, smooth(0, 1, z)), clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
  const pitchMax = (z, h) => Math.min(mix(FLAT, 1.4, smooth(.35, 1, z)), Math.PI - Math.asin(Math.min(1, (G.colony.p.R + .5) / (G.colony.p.R + 1 + h))));
  const wantPitch = () => G.playing && cam.pitchT !== null ? Math.min(cam.pitchT, pitchMax(cam.zoom, cam.high)) : autoPitch(cam.zoom), wantHigh = () => G.playing ? cam.highT : 0;
  const saveLook = () => store.set('blick', JSON.stringify([cam.pitchT, cam.highT]));
  function setPitch(v) { cam.pitchT = clampTo(v, 0, pitchMax(cam.zoom, cam.highT)); mouse.dirty = true; saveLook(); }
  function setHigh(v) { cam.highT = clampTo(v, 0, TOP); mouse.dirty = true; saveLook(); }
  function resetLook() { cam.pitchT = null; cam.highT = 0; mouse.dirty = true; saveLook(); }
  try { const [a, b] = JSON.parse(store.get('blick')) || []; if (Number.isFinite(a)) cam.pitchT = clampTo(a, 0, FLAT); if (Number.isFinite(b)) cam.highT = clampTo(b, 0, TOP); } catch { }
  function camera() {
    if (G.blick) { // freie Kamera: { eye, at, up, fov, near, far, ao, lamp, dist }
      const b = G.blick, proj = M4.persp(b.fov || .9, innerWidth / innerHeight, b.near || .02, b.far || 1500), vp = M4.mul(proj, M4.look(b.eye, b.at, b.up));
      view = { span: 1, eye0: b.eye, eye: b.eye, focus: b.at, dist: b.dist ?? 4, proj, vp, ivp: M4.inv(vp), fov: b.fov || .9, ao: b.ao, lamp: b.lamp, warp: b.warp, up: b.up, near: b.near || .02, far: b.far || 1500, figur: b.figur, traum: b.traum }; ueberblenden(); return;
    }
    const P = G.colony.p, asp = innerWidth / innerHeight, z = cam.zoom, s = smooth(.5, 1, z), fit = (P.R + 3.5) / Math.sin(FOV / 2) / Math.min(1, asp * (asp < 1 ? .95 : 1)), dist = 12.5 * Math.pow(fit / 12.5, z), tilt = cam.pitch ??= autoPitch(z), rf = mix(P.R + 1, 0, s) + cam.high;
    const lift = document.body.classList.contains('intro') ? -P.R * .30 : 0, fc = V.mad(V.mul(cam.f, rf), cam.u, lift), back = V.add(V.mul(cam.f, Math.cos(tilt)), V.mul(cam.u, -Math.sin(tilt))), eye0 = V.mad(fc, back, dist), eye = V.mad(eye0, V.norm(eye0), cam.bump), proj = M4.persp(FOV, asp, .5, 260), vm = M4.look(eye, fc, V.add(V.mul(cam.u, Math.cos(tilt)), V.mul(cam.f, Math.sin(tilt)))), vp = M4.mul(proj, vm);
    view = { span: Math.log(fit / 12.5), eye0, eye, focus: fc, dist, proj, vp, ivp: M4.inv(vp), up: V.norm(V.add(V.mul(cam.u, Math.cos(tilt)), V.mul(cam.f, Math.sin(tilt)))), fov: FOV, near: .5, far: 260 }; ueberblenden();
  }
  /** Kamerafahrt zwischen zwei Ansichten: im Bogen über den Mond statt mit einem Schnitt. Die Zielansicht darf sich dabei weiterbewegen. */
  let fahrt = null; G.fahrt = (d = 1.6) => { if (!view) return; if (matchMedia('(prefers-reduced-motion:reduce)').matches) { begleitung.blende = 1; return; } /* wer wenig Bewegung mag, bekommt eine Blende */ const { eye, focus, up, fov, dist, near, far, ao } = view; fahrt = { eye, focus, up, fov, dist, near, far, ao, t: 0, d }; };
  function ueberblenden() {
    if (!fahrt) return; const a = fahrt, b = view, u = a.t / a.d, x = u * u * u * (u * (u * 6 - 15) + 10); if (u >= 1) { fahrt = null; return; }
    const weg = V.dist(a.eye, b.eye), kugel = (p, q, hub) => { const l = V.len(p), m = V.len(q), d = V.norm(V.lerp(V.mul(p, 1 / l), V.mul(q, 1 / m), x)), nah = smooth(2, 5, weg); return V.lerp(V.lerp(p, q, x), V.mul(d, mix(l, m, x) + hub * Math.sin(Math.PI * x) ** 2), nah); };
    const hub = Math.min(3, weg * .16) * (V.len(a.eye) < G.colony.p.R + 8 && V.len(b.eye) < G.colony.p.R + 8 ? 1 : 0), eye = kugel(a.eye, b.eye, hub), focus = kugel(a.focus, b.focus, 0), up = V.norm(V.lerp(a.up, b.up, x)), fov = mix(a.fov, b.fov, x), near = Math.min(a.near, b.near), far = Math.max(a.far, b.far), proj = M4.persp(fov, innerWidth / innerHeight, near, far), vp = M4.mul(proj, M4.look(eye, focus, up));
    view = { ...b, eye, eye0: eye, focus, up, fov, near, far, dist: mix(a.dist, b.dist, x), ao: mix(a.ao || .62, b.ao || .62, x), proj, vp, ivp: M4.inv(vp) };
  }
  /** Dreht die Kamera um den Mond. w ist Achse mal Winkel. */
  function rotW(w) { const a = Math.hypot(...w); if (a < 1e-7) return; const x = V.mul(w, 1 / a); cam.f = V.norm(V.rot(cam.f, x, a)); cam.u = V.tangent(V.rot(cam.u, x, a), cam.f); }
  /** Bewegt um Bildpunkte, unabhängig davon, was unter dem Zeiger liegt. */
  function turnW(dx, dy) { const surf = Math.max(4, view.dist - (cam.zoom > .5 ? G.colony.p.R * smooth(.3, 1, cam.zoom) : 0)), k = 2 * Math.tan(FOV / 2) * surf / innerHeight / G.colony.p.R; return V.add(V.mul(cam.u, clampTo(-dx * k, -.5, .5)), V.mul(V.cross(cam.u, cam.f), clampTo(-dy * k, -.5, .5))); }
  const turn = (dx, dy) => rotW(turnW(dx, dy));
  /** Punkt der Mondoberfläche unter dem Bildpunkt; null am Horizont und im All. */
  function hit(x, y) { const [o, d] = ray(x, y), q = G.colony.p.R + .5, b = V.dot(o, d), h = b * b - V.dot(o, o) + q * q; if (h <= 0 || b >= 0) return null; const n = V.norm(V.mad(o, d, -b - Math.sqrt(h))); return V.dot(n, d) > -.13 ? null : n; }
  /** Kürzeste Drehung, die Punkt a auf Punkt b legt. */
  function between(a, b, max) { const x = V.cross(a, b), l = Math.hypot(...x); return l < 1e-7 ? [0, 0, 0] : V.mul(x, Math.min(max, Math.asin(Math.min(1, l))) / l); }
  /** Greifen: der angefasste Punkt bleibt unter dem Finger. */
  function grab(x0, y0, x1, y1) { const free = turnW(x1 - x0, y1 - y0), a = hit(x0, y0), b = hit(x1, y1), w = a && b ? between(b, a, Math.hypot(...free) * 3) : free; rotW(w); cam.acc = V.add(cam.acc, w); camera(); }
  /** Beim Zoomen bleibt der Punkt unter Zeiger oder Fingern stehen. */
  function anchorAt(x, y) { const p = hit(x, y); cam.anchor = p && { p, x, y }; }
  function holdAnchor() { const a = cam.anchor; if (!a) return; for (let i = 0; i < 2; i++) { const q = hit(a.x, a.y); if (!q) return; rotW(between(q, a.p, .3)); camera(); } mouse.dirty = true; }
  /** Dreht um den angefassten Punkt statt um die Bildmitte. */
  const twist = a => { if (cam.anchor) rotW(V.mul(cam.anchor.p, a)); else spin(a); };
  const halt = () => { cam.om = [0, 0, 0]; cam.acc = [0, 0, 0]; cam.anchor = null; };
  /** Umschauen: seitlich dreht, hoch und runter neigt. Bei wackligen Fingern zählt nur die deutliche Richtung. */
  function gaze(dx, dy, steady) { if (steady) { if (Math.abs(dy) > 2 * Math.abs(dx)) dx = 0; else if (Math.abs(dx) > 2 * Math.abs(dy)) dy = 0; } cam.anchor = null; cam.spin -= dx * .006; if (dy) setPitch((cam.pitchT ?? cam.pitch) - dy * .005); mouse.dirty = true; }
  /** Hält die Kamera aus Boden und Häusern heraus: so weit muss sie an dieser Stelle nach oben. */
  function blocked() { const C = G.colony, r = Math.hypot(...view.eye0), d = V.norm(view.eye0); if (!G.playing || r > C.p.R + SM.LEVELS * SM.H + 4) return 0; let top = 0; for (let c = 0; c < C.p.N; c++) if (V.dot(C.p.cells[c].dir, d) * r > r - .12 * r / C.p.R) { top = Math.max(top, C.base(c) * SM.H + (C.base(c) ? .6 : 0)); for (let l = SM.LEVELS - 1; l >= 0; l--) if (C.get(c, l)) { top = Math.max(top, (l + 1) * SM.H + (l > 1 ? 3 : 1.6)); break; } } return Math.max(0, C.p.R + top + .8 - r); }
  /** Stellt das Sonnensystem so auf, dass Stern und Nachbarplaneten beim ersten Blick über dem Mond stehen. Danach zieht alles langsam weiter. */
  let weichBis = 0, koerper = null; function dawn() {
    const t = G.playing ? .8 : .5, f = cam.f, u = cam.u, X = V.cross(u, f), F = V.add(V.mul(f, -Math.cos(t)), V.mul(u, Math.sin(t))), U = V.add(V.mul(u, Math.cos(t)), V.mul(f, Math.sin(t))), h = Math.tan(FOV / 2), w = h * Math.min(2, innerWidth / innerHeight), at = (x, y) => V.norm(V.add(F, V.add(V.mul(X, x * w), V.mul(U, y * h))));
    G.sky = { s0: G.playing ? at(-.42, .66) : at(-.78, .5), ax: V.norm(V.add(V.mul(f, .55), V.mul(X, .83))), bodies: SM.BODIES.map((b, i) => b.at ? at(...(G.playing ? b.at : [[.8, .3], [.6, .74], [-.62, -.3]][i])) : V.norm(V.add(V.add(V.mul(X, b.dir[0]), V.mul(u, b.dir[1])), V.mul(f, b.dir[2])))) }; G.sunA = 0; G.drift = 0; sun = light(star = G.sky.s0);
  }
  /** Der Stern steht oft tief hinter dem Mond, damit man ihn sieht. Sein Licht kommt etwas steiler an, damit es unten trotzdem Tag ist. */
  const light = s => { const d = V.dot(s, cam.f), k = G.time === 'day' || !G.playing ? 1.25 - Math.min(0, d + .3) : .95 * smooth(-.88, -.55, d); return V.norm(V.mad(s, cam.f, k)); };
  const spin = a => { cam.u = V.tangent(V.rot(cam.u, cam.f, a), cam.f); };
  function ray(x, y) { const m = view.ivp, nx = x / innerWidth * 2 - 1, ny = 1 - y / innerHeight * 2, w = m[3] * nx + m[7] * ny + m[11] + m[15], p = [0, 1, 2].map(i => (m[i] * nx + m[4 + i] * ny + m[8 + i] + m[12 + i]) / w); return [view.eye, V.norm(V.sub(p, view.eye))]; }
  function toScreen(p) { const m = view.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * innerWidth, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * innerHeight]; }

  /* ---------- Zielen und Bauen ---------- */
  let hover = null; const mouse = { x: 0, y: 0, type: '', inside: false }, free = () => !ptr.size || (gest?.mode === 'tap' && !gest.drag);
  function target(x, y, tool) {
    const C = G.colony, h = C.pick(...ray(x, y)); if (!h) return null; if (tool === 'path' || tool === 'land') return { c: h.cell, l: C.base(h.cell), h, flat: true }; if (tool === 'dice') return C.empty(h.cell) && !C.path[h.cell] ? null : { c: h.cell, l: Math.max(h.level, C.base(h.cell)), h, flat: h.face === 'ground' };
    if (tool === 'erase') return h.face === 'ground' ? (C.path[h.cell] || C.feat[h.cell] || G.tool === 'erase' && (C.pond(h.cell) || C.base(h.cell)) ? { c: h.cell, l: -1, h, flat: true } : null) : { c: h.cell, l: h.level, h };
    let c = h.cell, l = h.level; if (h.face === 'ground') { l = C.base(c); while (l < C.L && C.get(c, l)) l++; } else if (h.face === 'top') l++; else if (h.face === 'bottom') l--; else c = C.p.cells[c].nb[h.edge];
    return l < C.base(c) || l >= C.L || C.get(c, l) || (tool === 'special' && G.special === HAFEN ? l !== C.base(c) || !C.empty(c) : C.kindAt(c, C.base(c)) === HAFEN) ? null : { c, l, h };
  }
  function aim() {
    if (!G.playing || !view || G.folge) return; const t = mouse.type === 'mouse' && free() ? target(mouse.x, mouse.y, G.tool) : null, key = t && t.c + ':' + t.l + G.tool + G.color + G.special + G.land + G.wayT; canvas.classList.toggle('aim', !!t); if (key === (hover && hover.key)) return; hover = t && { ...t, key }; const m = new Mesh(); if (!t) { R.ghost.count = 0; return; }
    const C = G.colony, erase = G.tool === 'erase', flat = !!t.flat, lv = t.l < 0 ? C.base(t.c) : t.l, col = erase ? hex('#ff7a6e') : flat ? hex('#ffe9c4') : G.tool === 'special' ? hex('#ffe9c4') : SM.PALETTE[G.color - 1].wall, r = C.p.levelR(lv), O = (i, y) => C.outline(t.c, lv, i, r + y);
    if (flat) { const o = C.p.cells[t.c], roof = C.gf(t.c) ? C.p.levelR(C.topOf(t.c) + 1) + .8 : 0, P = (k, s, y) => { const d = V.norm(V.lerp(o.dir, o.corners[k % o.n], s)); return V.mul(d, roof || C.p.R + C.p.height(d, t.c) + y); }; for (let k = 0; k < o.n; k++) { const n = o.dir, y = C.path[t.c] ? .3 : .12; m.quad(P(k, .82, y), P(k + 1, .82, y), P(k + 1, .94, y), P(k, .94, y), n, col, MAT.GHOST); m.tri(P(0, 0, y), P(k, .82, y), P(k + 1, .82, y), n, n, n, tone(col, .6), MAT.GHOST); } }
    else { const I = erase ? -.03 : INSET, A = O(I, .02), B = O(I, SM.H + (erase ? .12 : 0)); for (const q of [A, B]) q.segs.forEach(s => { s.ex = true; }); C.strip(m, A, B, col, col, MAT.GHOST); C.fan(m, B, V.mul(C.p.cells[t.c].dir, r + SM.H + (erase ? .12 : 0)), C.p.cells[t.c].dir, col, MAT.GHOST); }
    R.upload(R.ghost, m);
  }
  function act(x, y, tool) {
    const [o, d] = ray(x, y); if (tool !== 'erase') for (const m of G.life.folk) { if (!m.pos || m.wo !== 'draussen') continue; const v = V.sub(V.mad(m.pos, V.norm(m.pos), .15), o), t = V.dot(v, d); if (Math.sqrt(Math.max(0, V.dot(v, v) - t * t)) < .2 && V.dot(V.norm(m.pos), V.norm(V.sub(o, m.pos))) > .1) { const h = G.colony.pick(o, d); if (h && V.dist(o, h.point) < t - .5) continue; G.life.greet(m); audio.squeak(); G.colony.note('freund', 0); discover(); say(m); einladen(m); return; } }
    const t = target(x, y, tool), C = G.colony; if (!t) return; const c = t.c, lv = t.l < 0 ? C.base(c) : t.l, p = V.mul(C.p.cells[c].dir, C.p.levelR(lv) + .15);
    if (tool === 'build' || tool === 'special') { // Wer neu baut, bekommt jedes Mal eine andere Laune
      const ch = [{ k: 'v', c, l: t.l, from: 0, to: tool === 'special' ? G.special * 8 + 1 : G.color }]; if (C.empty(c)) ch.push({ k: 'r', c, from: C.vary[c], to: Math.floor(Math.random() * 16) }); if (C.feat[c] && t.l === C.base(c)) ch.push({ k: 'f', c, from: C.feat[c], to: 0 }); if (C.path[c] === 5 && t.l === C.base(c)) ch.push({ k: 'p', c, from: 5, to: 0 });
      const by = C.p.cells[c].nb.filter(q => C.gf(q)), q = by[Math.floor(Math.random() * by.length)]; if (by.length && Math.random() < .4) ch.push({ k: 'r', c: q, from: C.vary[q], to: (C.vary[q] + 1 + Math.floor(Math.random() * 15)) % 16 }); // Manchmal lässt sich ein Nachbar anstecken
      const old = C.kin; commit(ch); grown(old); audio.place(t.l, G.color); G.life.burst(p, [C.pal(c, t.l).wall, hex('#fff0cf'), hex('#a9e8bd')], 16);
    }
    else if (tool === 'dice') { commit([{ k: 'r', c, from: C.vary[c], to: (C.vary[c] + 1 + Math.floor(Math.random() * 14)) % 16 }]); audio.place(2, G.color); G.life.burst(V.mul(C.p.cells[c].dir, C.p.levelR(C.topOf(c) + 1) + .4), [C2[0], C2[1], C2[2]], 14); }
    else if (tool === 'erase') { const l = t.l; if (l < 0) { const q = G.tool === 'land' ? null : C.path[c] ? { k: 'p', c, from: C.path[c], to: 0 } : C.feat[c] ? { k: 'f', c, from: C.feat[c], to: 0 } : C.pond(c) ? { k: 'w', c, from: 1, to: 0 } : null; commit(q ? [q] : shift(c, -1)); } else { const v = C.get(c, l), P = SM.PALETTE[v - 1 & 7]; commit([{ k: 'v', c, l, from: v, to: 0 }]); G.life.burst(V.mad(p, C.p.cells[c].dir, .4), [P.wall, P.roof], 14, 1.3); } audio.remove(); }
  }
  /** Nennt beim Namen, was gerade aus der Nachbarschaft entstanden ist */
  function grown(old) {
    const C = G.colony, was = new Set([...old.values()].map(k => k.name + k.c)); let got = null; for (const [id, k] of C.kin) if (!old.has(id) && !was.has(k.name + k.c)) got = k; if (!got) return;
    const d = C.p.cells[got.c].dir, l = C.topOf(got.c); say({ name: got.name, pos: V.mul(d, C.p.levelR(l + 1) + 1.5) }); G.life.burst(V.mul(d, C.p.levelR(l + 1) + .7), C2, 12);
  }
  const C2 = ['#ffd08a', '#ff9d8a', '#9ff0d0'].map(hex);
  /** Hügel heben oder senken; was darauf steht, wandert mit */
  function shift(c, d) {
    const C = G.colony, a = C.base(c), to = a + d; if (to < 0 || to > SM.ALT || (d > 0 && C.get(c, C.L - 1))) return []; const ch = [], col = Array.from({ length: C.L }, (_, l) => C.get(c, l)); if (d < 0 && a > 0 && col[a - 1]) return [];
    for (let l = 0; l < C.L; l++) { const v = col[l - d] || 0; if (v !== col[l]) ch.push({ k: 'v', c, l, from: col[l], to: v }); } ch.push({ k: 'a', c, from: a, to }); return ch;
  }
  /** Was der Pinsel auf dieser Zelle bewirkt */
  function dab(c) {
    const C = G.colony; if (G.tool === 'path') { const on = stroke.on; if (C.path[c] === on || (!on && C.path[c] !== G.wayT) || (on === 5 && C.gf(c))) return []; const ch = [{ k: 'p', c, from: C.path[c], to: on }]; if (on && C.feat[c]) ch.push({ k: 'f', c, from: C.feat[c], to: 0 }); return ch; }
    const L = G.land; if (L === 'up') return shift(c, 1); if (L === 'down') return shift(c, -1); if (L === 'water') return c === C.start || C.p.cells[c].pond === stroke.on ? [] : [{ k: 'w', c, from: 1 - stroke.on, to: stroke.on }];
    if (C.gf(c) || C.path[c] || c === C.start || C.feat[c] === stroke.on) return []; return [{ k: 'f', c, from: C.feat[c], to: stroke.on }];
  }
  let sayM = null, sayT = 0; function say(m) { sayM = m; sayT = SM.now + 2; const e = $('#say'); e.textContent = m.name; e.classList.add('on'); }
  let stroke = null; function paint(x, y) {
    const t = target(x, y, G.tool); if (!t) return; const C = G.colony, c = t.c; if (!stroke) stroke = { on: G.tool === 'path' ? (C.path[c] === G.wayT ? 0 : G.wayT) : G.land === 'water' ? 1 - C.p.cells[c].pond : G.land[0] === 'f' ? (C.feat[c] === +G.land[1] ? 0 : +G.land[1]) : 1, ch: [], seen: new Set() };
    if (stroke.seen.has(c)) return; stroke.seen.add(c); const ch = dab(c); if (!ch.length) return; stroke.ch.push(...ch); apply(ch, false, true); audio.stone(stroke.ch.length);
  }
  function endStroke() { if (stroke && stroke.ch.length) { G.undo.push(stroke.ch); G.redo = []; save(); buttons(); } stroke = null; }

  /* ---------- Eingabe ---------- */
  const ptr = new Map(); let gest = null;
  const mid = () => { const [a, b] = [...ptr.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(a.y - b.y, a.x - b.x) }; };
  canvas.addEventListener('pointerdown', e => {
    if (!G.playing) return; canvas.focus({ preventScroll: true }); audio.start(); try { canvas.setPointerCapture(e.pointerId); } catch { } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); mouse.type = e.pointerType; if (e.pointerType !== 'mouse') device('touch'); halt(); clearTimeout(gest?.hold);
    if (G.folge) { gest = { mode: 'folge' }; return; }
    if (ptr.size === 2) { endStroke(); const m = mid(); gest = { mode: 'two', from: m, last: m }; return; } if (ptr.size > 2) { gest = { mode: 'done' }; return; }
    const btn = e.button, x = e.clientX, y = e.clientY; gest = { mode: 'tap', btn, x, y, drag: btn || e.altKey ? 'gaze' : 'move' };
    if ((G.tool === 'path' || G.tool === 'land') && gest.drag === 'move' && target(x, y, G.tool)) { gest.mode = 'paint'; if (e.pointerType === 'mouse') paint(x, y); }
    else if (e.pointerType !== 'mouse') gest.hold = setTimeout(() => { if (gest?.mode === 'tap') { act(gest.x, gest.y, 'erase'); gest.mode = 'done'; navigator.vibrate?.(15); } }, 480);
  });
  /** Zwei Finger: gemeinsam schieben ändert den Blick, spreizen oder drehen zoomt und dreht. Die erste klare Bewegung entscheidet. */
  function twoFingers() {
    const m = mid(), g = gest, L = g.last, turned = q => { let a = m.a - q.a; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
    if (g.mode === 'two') { const slide = Math.hypot(m.x - g.from.x, m.y - g.from.y), pinch = Math.max(Math.abs(m.d - g.from.d), Math.abs(turned(g.from)) * m.d / 2); if (Math.max(slide, pinch) < 12) return; g.mode = slide > pinch * 1.2 ? 'gaze2' : 'pinch'; g.last = m; g.d = m.d; g.z = cam.zoomT; if (g.mode === 'pinch') anchorAt(m.x, m.y); return; }
    g.last = m; if (g.mode === 'gaze2') { gaze(m.x - L.x, m.y - L.y, true); return; }
    cam.zoomT = clamp(g.z + Math.log(g.d / m.d) / view.span); twist(turned(L)); camera(); if (cam.anchor) { cam.anchor.x = m.x; cam.anchor.y = m.y; } else turn(m.x - L.x, m.y - L.y);
  }
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.type = e.pointerType; mouse.over = e.target === canvas; const p = ptr.get(e.pointerId); if (!p) { mouse.dirty = true; return; } const ox = p.x, oy = p.y, dx = e.clientX - ox, dy = e.clientY - oy; p.x = e.clientX; p.y = e.clientY;
    if (gest?.mode === 'folge') { if (ptr.size === 1) { gest.d = 0; G.folge?.zieh(dx, dy); } else if (ptr.size === 2 && G.folge?.sicht === 'hinter') { const d = mid().d; if (gest.d && d) G.folge.zoom(Math.log(gest.d / d) / .0016); gest.d = d; } return; }
    if (ptr.size === 2) { if (gest.last) twoFingers(); return; }
    if (gest.mode === 'tap' && Math.hypot(p.x - p.sx, p.y - p.sy) > (e.pointerType === 'mouse' ? 5 : 10)) { clearTimeout(gest.hold); gest.mode = gest.drag; canvas.classList.add('drag'); R.ghost.count = 0; hover = null; }
    if (gest.mode === 'move') grab(ox, oy, p.x, p.y); else if (gest.mode === 'gaze') gaze(dx, dy);
    else if (gest.mode === 'paint') { gest.far ||= Math.hypot(p.x - p.sx, p.y - p.sy) > 24; const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 14)); for (let i = 1; i <= n; i++) paint(p.x - dx * (1 - i / n), p.y - dy * (1 - i / n)); }
  });
  const up = e => { if (!ptr.delete(e.pointerId)) return; clearTimeout(gest?.hold); canvas.classList.remove('drag'); if (e.type === 'pointerup' && gest?.mode === 'tap' && gest.btn !== 1) act(e.clientX, e.clientY, gest.btn === 2 ? 'erase' : G.tool); if (gest?.mode === 'paint') { if (!stroke && e.type === 'pointerup') paint(e.clientX, e.clientY); endStroke(); } if (gest?.mode !== 'move') halt(); gest = ptr.size ? { mode: 'done' } : null; mouse.dirty = true; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  /** Pfad am Bildrand weiterziehen: der Mond rollt mit. */
  function rollWhilePainting(dt) { if (gest?.mode !== 'paint' || !gest.far || !stroke) return; const p = [...ptr.values()][0], low = $('#dock').getBoundingClientRect().top, E = 56, push = v => clamp(v / E), x = push(E - p.x) - push(p.x - innerWidth + E), y = push(E - p.y) - push(p.y - low + E); if (x || y) { turn(x * dt * 420, y * dt * 420); camera(); paint(p.x, p.y); } }

  /* Mausrad zoomt, zwei Finger auf dem Trackpad schauen sich um. Der Browser meldet beides als "wheel", also entscheidet die Art der Schritte. */
  const wheel = { t: -1e9, pad: false };
  function isPad(e) {
    const set = store.get('scroll'), fresh = e.timeStamp - wheel.t > 300; wheel.t = e.timeStamp; if (set === 'zoom') return false; if (set === 'blick') return true;
    if (e.deltaMode) return wheel.pad = false; if (e.deltaX && e.deltaY) return wheel.pad = true; if (!fresh) return wheel.pad;
    const y = Math.abs(e.deltaY), w = Math.abs(e.wheelDeltaY ?? 0); if (e.deltaX && !e.shiftKey) return wheel.pad = true; if (y % 1) return wheel.pad = window.devicePixelRatio % 1 !== 0 && y < 30 && w % 120 !== 0; return wheel.pad = w % 120 !== 0 || (w === 0 && y < 50);
  }
  const zoomBy = (dz, x, y) => { if (!cam.anchor || Math.hypot(cam.anchor.x - x, cam.anchor.y - y) > 2) anchorAt(x, y); cam.om = [0, 0, 0]; cam.zoomT = clamp(cam.zoomT + dz); mouse.dirty = true; };
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); if (!G.playing || ptr.size) return; const u = e.deltaMode ? 16 : 1, dx = clampTo(e.deltaX * u, -120, 120), dy = clampTo(e.deltaY * u, -120, 120);
    if (G.folge) { G.folge.zoom(dy * (e.ctrlKey ? 6 : 1)); return; }
    if (e.ctrlKey) { zoomBy(clampTo(dy, -40, 40) * .01 / view.span, e.clientX, e.clientY); return; }
    if (isPad(e)) { device('pad'); gaze(-dx * .7, -dy * .7, true); } else { device('maus'); zoomBy(dy * .0011, e.clientX, e.clientY); }
  }, { passive: false });
  /* Safari meldet Spreizen und Drehen auf dem Trackpad als eigene Gesten. */
  let pinch = null; for (const t of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(t, e => { e.preventDefault(); if (!G.playing || ptr.size || G.folge || mouse.type === 'touch') return; if (t === 'gesturestart') { device('pad'); pinch = { s: e.scale, a: e.rotation }; } else if (pinch && t === 'gesturechange') { zoomBy(-Math.log(e.scale / pinch.s) / view.span, e.clientX, e.clientY); twist((e.rotation - pinch.a) / 180 * Math.PI); pinch = { s: e.scale, a: e.rotation }; } }, { passive: false });
  const keys = new Set(), mod = { shift: false }, mods = e => { mod.shift = e.shiftKey; }; addEventListener('keydown', e => {
    mods(e); if (e.target.type === 'range' && /^(Arrow|Page|Home|End)/.test(e.key)) return;
    if (!G.playing || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(); if ((e.metaKey || e.ctrlKey)) { if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (k === 'y') { e.preventDefault(); redo(); } return; }
    if (G.folge) { const wahl = e.target.closest?.('#ziele'); if (wahl && k.startsWith('arrow')) { e.preventDefault(); const L = [...wahl.querySelectorAll('button')], i = L.indexOf(e.target); L[(i + (k === 'arrowright' || k === 'arrowdown' ? 1 : -1) + L.length) % L.length]?.focus(); return; } if ((k === 'enter' || k === ' ') && e.target.closest?.('button')) return; /* Knöpfe lösen sich selbst aus */ if (!e.repeat || k === ' ') G.folge.taste(k); G.folge?.keys.add(k); if (k.startsWith('arrow') || k === ' ' || k === 'enter') e.preventDefault(); return; }
    keys.add(k); if (k >= '1' && k <= '8') { setColor(+k); setTool('build'); } else if (k === 'l') setTool('land'); else if (k === 'g') setTool('special'); else if (k === 'r') setTool('dice'); else if (k === 'b') setTool('build'); else if (k === 'p') setTool('path'); else if (k === 'x') setTool('erase'); else if (k === 'z') undo(); else if (k === 'y') redo(); else if (k === 'f') photo(); else if (k === 't') actions.time(); else if (k === 'c') { if (panel.hidden) more(true); look(); } else if (k === '0') resetLook(); else if (k === 'm') actions.leute(); else if (k === 'escape') look(false);
    if (k.startsWith('arrow')) e.preventDefault();
  }); addEventListener('keyup', e => { mods(e); keys.delete(e.key.toLowerCase()); begleitung.keys.delete(e.key.toLowerCase()); }); addEventListener('blur', () => { keys.clear(); begleitung.keys.clear(); mod.shift = false; });

  /* ---------- Bewohner begleiten ---------- */
  const begleitung = G.begleitung = new SM.Begleitung(G, {
    entdeckt, stern: () => star, sag: m => say(m), leute: () => actions.leute(),
    zurueck(p, v) { cam.f = V.norm(p); cam.u = V.tangent(v, cam.f); cam.zoom = .12; cam.zoomT = .34; cam.pitch = null; cam.bump = 0; halt(); camera(); dawn(); weichBis = SM.now + 5; hints(); canvas.focus({ preventScroll: true }); },
  });
  function begleite(m) { $('#einladung').hidden = true; if (!G.life.folk.includes(m)) { show(`${m.name} ist gerade abgereist`); return; } look(false); more(false); hover = null; R.ghost.count = 0; halt(); $('#hint').textContent = ''; begleitung.start(m); canvas.focus({ preventScroll: true }); }
  /** Die Fähre springt auf den nächsten Mond: alles Weitere geschieht dort */
  K.sprung = (s, slot) => {
    const alt = G.life, C = K.welt(slot), mit = s.who, um = () => { s.t = SM.FLUG.rein; s.fern = true; for (const m of mit) m.phase = m.heim === alt.slot ? 'zurueck' : 'hin'; show('Die Fähre dreht um', 'Dort gibt es gerade keinen Landeplatz'); }; if (!C || C === alt.c || !SM.haefen(C).length) { um(); return; }
    for (const m of mit) { const i = alt.folk.indexOf(m); if (i >= 0) alt.folk.splice(i, 1); } const da = mit.filter(m => alt.zielwelt(m) === slot || m === K.folge); for (const m of mit) if (!da.includes(m)) K.unterwegs.push({ m: alt.fremd(m), welt: alt.slot, dort: alt.zielwelt(m), an: SM.now + 60 }); s.who = [];
    K.springt = true; try { load(C, slot); } finally { K.springt = false; } G.life.ankunft(da, s); setTimeout(() => { if (G.slot === slot && G.folge) show(K.name(slot), `${G.folge.m.name} ist im Anflug`); }, 3500);
  };
  /** Beim ersten Mal stellt sich jemand von selbst vor: So findet man das Begleiten, ohne eine kleine Figur treffen zu müssen */
  let vorgestellt = false; function ladeEin() { if (vorgestellt) return; vorgestellt = true; setTimeout(() => { if (G.folge || !G.playing || G.found.has('begleiter')) return; const F = G.life.folk.filter(m => m.wo === 'draussen' && m.pos), m = F.sort((a, b) => V.dot(V.norm(b.pos), cam.f) - V.dot(V.norm(a.pos), cam.f))[0]; if (m) einladen(m, 20); else vorgestellt = false; }, 3500); }
  let ladT; function einladen(m, sek = 7) { const b = $('#einladung'); b.hidden = false; b.lastElementChild.textContent = `${m.name} begleiten`; b.firstElementChild.innerHTML = SM.moosBild(m.col, m, G.life.kleid(m)); b.onclick = () => begleite(m); clearTimeout(ladT); ladT = setTimeout(() => { b.hidden = true; }, sek * 1000); }

  /* ---------- Oberfläche ---------- */
  function setTool(t) { G.tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); document.body.dataset.tool = t; choices(); mouse.dirty = true; }
  /** Auswahl über der Leiste: Bauarten, Wegarten oder Landschaft, je nach Werkzeug */
  function choices() {
    const box = $('#choices'), set = { special: [SM.KINDS.map((q, i) => [i, 'k-' + q.id, q.name]).slice(1), 'special'], path: [SM.WAYS.map(q => [q.id, 'w-' + q.id, q.name]), 'wayT'], land: [SM.LANDS.map(q => [q.id, 'l-' + q.id, q.name]), 'land'] }[G.tool]; box.hidden = !set; if (!set) return; const [list, key] = set;
    if (box.dataset.key !== key) { box.dataset.key = key; box.setAttribute('aria-label', { special: 'Spezialgebäude', wayT: 'Wegart', land: 'Landschaft' }[key]); box.replaceChildren(...list.map(([id, icon, name]) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.title = name; b.setAttribute('aria-label', name); b.innerHTML = `<svg><use href="#${icon}"/></svg><span>${name}</span>`; b.onclick = () => { G[key] = id; choices(); mouse.dirty = true; audio.tick(); }; b.dataset.id = id; return b; })); }
    for (const b of box.children) { const on = b.dataset.id === String(G[key]); b.setAttribute('aria-checked', on); if (on && box.scrollWidth > box.clientWidth) box.scrollTo({ left: b.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2 }); }
  }
  function setColor(i) { G.color = i; document.querySelectorAll('#colors button').forEach((b, k) => b.setAttribute('aria-checked', k + 1 === i)); mouse.dirty = true; }
  SM.PALETTE.forEach((p, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.title = `Typ ${SM.TYPES[i].name}: ${p.name} (${i + 1})`; b.setAttribute('aria-label', `Typ ${SM.TYPES[i].name}, ${p.name}`); b.innerHTML = `<svg viewBox="0 0 36 40"><path d="M7 35V19h22v16q0 2-2 2H9q-2 0-2-2z" fill="${p.hex}"/><path d="M4.500 20C4.500 10 10 5 18 5s13.500 5 13.500 15q0 1.500-1.500 1.500H6q-1.500 0-1.500-1.500z" fill="${p.roofHex}"/><path d="M14 37v-6a4 4 0 0 1 8 0v6z" fill="${p.roofHex}"/></svg>`; b.onclick = () => { setColor(i + 1); setTool('build'); audio.tick(); }; $('#colors').append(b); });
  document.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => { setTool(b.dataset.tool); audio.tick(); }; });
  function photo() { canvas.toBlob ? frame(performance.now(), true) : 0; canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'sternmoos.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); show('Foto gespeichert'); }); }
  const snd = () => +(store.get('sound') ?? 0);
  function applySound() { const s = snd(); audio.setMusic(s === 0); audio.setSfx(s < 2); $('[data-act=sound]').classList.toggle('off', s === 2); }
  const panel = $('#look'), angleIn = $('#angle'), highIn = $('#high'); highIn.max = TOP;
  function look(on = panel.hidden) { if (!on && panel.contains(document.activeElement)) canvas.focus({ preventScroll: true }); panel.hidden = !on; $('[data-act=look]').setAttribute('aria-expanded', on); }
  angleIn.oninput = () => setPitch(+angleIn.value); highIn.oninput = () => setHigh(+highIn.value);
  /** Regler folgen auch Maus, Tasten und Zoom. */
  function syncLook() { if (panel.hidden) return; const top = pitchMax(cam.zoom, cam.high).toFixed(2), a = (cam.pitchT === null ? autoPitch(cam.zoom) : wantPitch()).toFixed(2), h = cam.highT.toFixed(2); if (angleIn.max !== top) angleIn.max = top; if (Math.abs(angleIn.value - a) > .011) angleIn.value = a; if (Math.abs(highIn.value - h) > .06) highIn.value = h; $('#lookreset').disabled = cam.pitchT === null && !cam.highT; }
  document.querySelectorAll('[data-spin]').forEach(b => { b.onclick = () => { cam.spin += +b.dataset.spin * Math.PI / 4; }; }); $('#lookreset').onclick = resetLook;
  const scrollIn = $('#scroll'); scrollIn.value = store.get('scroll') || 'auto'; scrollIn.onchange = () => store.set('scroll', scrollIn.value);
  /** Merkt sich, womit gerade gespielt wird, damit Hilfe und Hinweise dazu passen. */
  function device(d) { if (G.device === d) return; G.device = d; document.body.dataset.device = d; hints(); }
  function more(on) { const s = $('#side'); s.classList.toggle('open', on); $('[data-act=more]').setAttribute('aria-expanded', on); if (!on) look(false); }
  const actions = {
    more() { more(!$('#side').classList.contains('open')); },
    undo, redo, photo, look() { look(); },
    leute() {
      const L = G.life, ul = $('#leute ul'), F = [...L.folk].sort((a, b) => a.name.localeCompare(b.name)); $('#leute p').textContent = F.length ? 'Such dir jemanden aus und begleite ihn durch seinen Tag.' : 'Hier wohnt noch niemand. Bau ein paar Häuser, dann ziehen die ersten Mooslinge ein.';
      $('#leute footer').hidden = !!L.ports.length || !F.length;
      ul.replaceChildren(...F.map(m => { const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('div'); b.innerHTML = SM.moosBild(m.col, m, G.life.kleid(m)); const zeile = (tag, s) => t.append(Object.assign(document.createElement(tag), { textContent: s })); zeile('b', m.name); zeile('span', L.tut(m)); if (m.job !== m.heim) zeile('small', `wohnt auf ${K.name(m.heim)}, arbeitet auf ${K.name(m.job)}`); b.append(t); b.onclick = () => { $('#leute').close(); begleite(m); }; li.append(b); return li; })); $('#leute').showModal();
    },
    time() { G.time = { auto: 'day', day: 'night', night: 'auto' }[G.time]; $('[data-act=time] use').setAttribute('href', '#i-' + G.time); if (G.time === 'day') { G.sky.s0 = ray(innerWidth * .26, innerHeight * .15)[1]; G.sunA = 0; } show({ auto: 'Die Sonne wandert', day: 'Immer Tag', night: 'Immer Nacht' }[G.time]); },
    sound() { store.set('sound', (snd() + 1) % 3); applySound(); show(['Musik und Klänge an', 'Nur Klänge', 'Alles stumm'][snd()]); },
    async share() { const u = location.href.split('#')[0] + '#' + G.colony.encode(); try { await navigator.clipboard.writeText(u); show('Link kopiert', 'Wer ihn öffnet, landet auf einer Kopie deines Mondes.'); } catch { history.replaceState(null, '', u); show('Link steht in der Adresszeile'); } },
    book() { $('#finds').replaceChildren(...SM.DISCOVERIES.flatMap(([title, list]) => { const h3 = document.createElement('h3'), ul = document.createElement('ul'); h3.innerHTML = `${title} <span>${list.filter(d => G.found.has(d[0])).length} von ${list.length}</span>`; ul.replaceChildren(...list.map(([k, n, h]) => { const li = document.createElement('li'), got = G.found.has(k); li.className = got ? 'got' : ''; li.innerHTML = `<b>${got ? n : 'Noch unentdeckt'}</b><span>${h}</span>`; return li; })); return [h3, ul]; })); $('#book').showModal(); },
    world() {
      $('#worlds ul').replaceChildren(...SM.THEMES.map((t, i) => { const li = document.createElement('li'), r = 20 + t.n * 2.300; li.innerHTML = `<button aria-current="${G.colony.p.themeId === i}"><svg viewBox="0 0 100 100"><defs><radialGradient id="w${i}" cx=".33" cy=".28" r=".85"><stop stop-color="${t.dust[1]}"/><stop offset=".55" stop-color="${t.dust[0]}"/><stop offset="1" stop-color="${t.neb[0]}"/></radialGradient></defs><circle cx="50" cy="50" r="${r + 4}" fill="${t.air}" opacity=".16"/><circle cx="50" cy="50" r="${r}" fill="url(#w${i})"/><path d="M${50 - r * .8} ${50 - r * .3}q${r * .3} ${-r * .5} ${r * .8} ${-r * .45}t${r * .55} ${r * .45}q${-r * .2} ${r * .3} ${-r * .6} ${r * .16}t${-r * .75} ${-r * .16}z" fill="${t.moss[1]}" opacity=".9"/><circle cx="${50 + r * .3}" cy="${50 + r * .4}" r="${r * .15}" fill="${t.water}"/></svg><b>${t.name}</b><span>${t.note}</span></button>`; li.firstChild.onclick = () => { $('#worlds').close(); travel(i); }; return li; })); reset.textContent = 'Diesen Mond neu beginnen'; reset.dataset.sure = ''; $('#worlds').showModal();
    },
  };
  document.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => actions[b.dataset.act](); });
  document.querySelectorAll('dialog').forEach(d => { d.querySelector('.x')?.addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d && d.id !== 'fail') d.close(); }); });
  const reset = $('#reset'); reset.onclick = () => { if (!reset.dataset.sure) { reset.dataset.sure = 1; reset.textContent = 'Wirklich? Die Siedlung hier ist dann weg.'; return; } $('#worlds').close(); const slot = G.slot; K.vergiss(slot); load(fresh(G.colony.p.themeId), slot); /* derselbe Platz: auf einem Gastmond bleibt der eigene Mond heil */ cam.zoom = 1; cam.zoomT = .42; save(); hints(); };
  const fresh = t => new SM.Colony(SM.makePlanet(t, 1 + Math.floor(Math.random() * 60000)));
  function travel(i) { if (String(i) === G.slot) return; more(false); /* erst abdunkeln, dann laden: so sieht niemand den Aufbau */ $('#schnitt').style.opacity = 1; begleitung.blende = 1.25; requestAnimationFrame(() => requestAnimationFrame(() => reise(i))); }
  function reise(i) { const s = store.get('world.' + i), w = K.welten.get(String(i))?.C, C = s ? K.welt(String(i)) : w && w.count && !w.vorposten ? w : null; /* ohne Speicher zählt, was noch im Kopf ist */ if (!C || C.vorposten && !C.count) K.vergiss(String(i)); load(C && !C.vorposten ? C : (s && SM.Colony.decode(s)) || fresh(i), String(i)); cam.zoom = 1; cam.zoomT = .45; save(); hints(); show(SM.THEMES[i].name); }

  /* ---------- Start ---------- */
  const shared = location.hash.length > 8 && SM.Colony.decode(location.hash.slice(1)), last = store.get('last'), saved = last && store.get('world.' + last) && SM.Colony.decode(store.get('world.' + last)), own = saved && saved.count > 0;
  let begin; const showcase = () => { const c = new SM.Colony(SM.makePlanet(0, 42)); c.grow(7); SM.setzeHafen(c); return c; };
  if (shared) { load(shared, 'gast'); $('#go').textContent = 'Diesen Mond besuchen'; } else if (own) { load(saved, last); $('#go').textContent = 'Weiterbauen'; } else load(showcase(), '0');
  if (shared || own) $('#demo').hidden = true;
  begin = keep => { audio.start(); if (!keep) { K.vergiss('0'); /* die Bewohner der Vorschau bleiben dort */ load(new SM.Colony(SM.makePlanet(0, 42)), '0'); } G.playing = true; dawn(); document.body.classList.remove('intro'); cam.zoomT = keep ? .5 : .36; discover(); if (!shared) save(); hints(); canvas.focus(); };
  $('#go').onclick = () => begin(!!(shared || own)); $('#demo').onclick = () => begin(true);
  device(matchMedia('(pointer:coarse)').matches ? 'touch' : /Mac/.test(navigator.platform) ? 'pad' : 'maus');
  setTool('build'); setColor(2); applySound(); $('#count').textContent = G.found.size || ''; addEventListener('hashchange', () => { const c = SM.Colony.decode(location.hash.slice(1)); if (c) load(c, 'gast'); });

  /* ---------- Bildschleife ---------- */
  const takt = G.takt = new SM.Takt(R); let lastT = performance.now(); G.step = (dt) => update(dt); let hoerT = 0;
  function update(dt) { catchUp();
    SM.now += dt; if (fahrt) fahrt.t += dt; if (!G.folge && begleitung.blende > 0) { begleitung.blende = Math.max(0, begleitung.blende - Math.min(dt, .05) * 1.3); $('#schnitt').style.opacity = smooth(0, 1, begleitung.blende).toFixed(3); } const C = G.colony, d = R.cellData; if (!G.settled) { let mv = 0; const k = 1 - Math.exp(-dt * 1.7); for (let c = 0; c < C.p.N; c++) { const i = c * 4; for (const [j, t, q] of [[0, C.life[c], k], [1, C.warm[c], k * 2], [2, soil(C, c), Math.min(1, k * 6)], [3, C.pond(c), Math.min(1, k * 9)]]) { const e = t - d[i + j]; d[i + j] += e * Math.min(1, q); mv = Math.max(mv, Math.abs(e)); } } R.uploadCells(); if (mv < .002) G.settled = true; }
    for (const o of R.cellMesh) if (o && o.anim) { const t = SM.now - o.anim.t; if (t > 1.2) { o.anim = null; o.pop = [0, 0]; } else if (t >= 0) o.pop = o.anim.k === 1 ? [o.anim.l, -Math.exp(-7.500 * t) * Math.cos(15 * t)] : [0, o.anim.k * Math.exp(-6 * t) * Math.sin(20 * t)]; }
    cam.zoom += (cam.zoomT - cam.zoom) * (1 - Math.exp(-dt * (gest?.mode === 'pinch' ? 25 : cam.anchor ? 10 : 4))); { const q = 1 - Math.exp(-dt * 8); cam.high += (wantHigh() - cam.high) * q; if (view) cam.bump += (blocked() - cam.bump) * (1 - Math.exp(-dt * 6)); cam.pitch ??= autoPitch(cam.zoom); cam.pitch += (wantPitch() - cam.pitch) * q; if (Math.abs(cam.spin) > .0005) { const a = cam.spin * q; cam.spin -= a; spin(a); mouse.dirty = true; } } if (!G.playing) { cam.zoomT = .86; if (!matchMedia('(prefers-reduced-motion:reduce)').matches) cam.f = V.rot(cam.f, cam.u, dt * .05); } camera(); holdAnchor(); if (gest?.mode !== 'pinch' && Math.abs(cam.zoomT - cam.zoom) < .0005) cam.anchor = null; if (gest?.mode === 'move') { cam.om = V.lerp(cam.om, V.mul(cam.acc, 1 / Math.max(dt, .001)), .4); cam.acc = [0, 0, 0]; } rollWhilePainting(dt);
    if (!ptr.size && !G.folge) { if (Math.hypot(...cam.om) > .002) { rotW(V.mul(cam.om, dt)); cam.om = V.mul(cam.om, Math.exp(-dt * 4.500)); mouse.dirty = true; } const K = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0), kx = K('a', 'd') + K('arrowleft', 'arrowright'), ky = K('w', 's') + K('arrowup', 'arrowdown'); const gx = clampTo(kx, -1, 1), gy = mod.shift ? 0 : clampTo(ky, -1, 1), sp = 520 / (Math.hypot(gx, gy) || 1), ease = 1 - Math.exp(-dt * 9); if (kx || ky) cam.anchor = null; if (mod.shift && ky) setPitch((cam.pitchT ?? cam.pitch) + ky * dt * .9); cam.mx += (gx * sp - cam.mx) * ease; cam.my += (gy * sp - cam.my) * ease; if (Math.abs(cam.mx) + Math.abs(cam.my) > 1) { turn(cam.mx * dt, cam.my * dt); mouse.dirty = true; } const s = K('q', 'e'); cam.rv += (s * 1.6 - cam.rv) * ease; if (Math.abs(cam.rv) > .002) { spin(cam.rv * dt); mouse.dirty = true; } const z = K('-', '+'); if (z) cam.zoomT = clamp(cam.zoomT + z * dt * .7); }
    if (!G.playing) dawn(); G.drift += dt * .0012; if (G.time === 'auto') G.sunA += dt * TAU / 600; if (G.time === 'night') star = V.mul(cam.f, -1); else { const z = V.rot(G.sky.s0, G.sky.ax, G.sunA); star = SM.now < weichBis && !G.folge ? V.norm(V.lerp(star, z, 1 - Math.exp(-dt * (1.2 + 3 * smooth(weichBis - 3, weichBis, SM.now))))) : z; if (!isFinite(star[0])) star = z; } const want = G.time === 'night' ? V.norm(V.add(V.mul(cam.f, -.85), V.add(V.mul(V.cross(cam.u, cam.f), .5), V.mul(cam.u, .35)))) : light(star); sun = V.norm(V.lerp(sun, want, 1 - Math.exp(-dt * 2.500))); if (!isFinite(sun[0])) sun = want; if (G.folge) sun = star = G.folge.licht(dt);
    if (!G.folge && (hoerT -= dt) < 0) { /* Blick von oben: Umgebung am Bildmittelpunkt */ hoerT = .4; const c = C.p.nearest(cam.f), nass = [c, ...C.p.cells[c].nb].filter(q => C.pond(q)).length, nah = 1 - smooth(.25, .95, cam.zoom); audio.umgebung({ nacht: smooth(.15, -.25, V.dot(star, cam.f)), wasser: clamp(nass / 3) * nah, drinnen: false, all: .5 * (1 - nah), wind: .25 }); }
    syncLook(); camera(); if (G.folge) { const k = G.folge.tempo; voraus(4); /* auch bei dreifacher Zeit reicht der Flug dafür */ G.folge.vor(dt); const L = G.life; L.update(dt * k, SM.now, view.eye, R); if (G.life !== L) G.life.update(0, SM.now, view.eye, R); if (G.folge) { G.folge.nach(dt); sun = star = G.folge.star; } camera(); } else G.life.update(dt, SM.now, view.eye, R); if (mouse.dirty && free()) { mouse.dirty = false; if (mouse.over) aim(); else { R.ghost.count = 0; hover = null; } }
    if (sayM) { if (SM.now > sayT || !sayM.pos) { $('#say').classList.remove('on'); sayM = null; } else { const q = toScreen(V.mad(sayM.pos, V.norm(sayM.pos), .75)); $('#say').style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; } }
  }
  /** Geht in einem Bild etwas schief, läuft das Spiel trotzdem weiter. Beim ersten Mal nur melden, bei Wiederholung das Begleiten beenden und den Mond frisch laden. */
  let fehler = 0; function retten(e) {
    console.error(e); if (++fehler !== 3 && !G.life?.tot) return; /* scheitert ein Mondwechsel, steht der alte Mond schon still: sofort neu laden */ K.springt = false; try { begleitung.stop(true); } catch (x) { console.error(x); begleitung.m = null; G.folge = G.blick = K.folge = null; begleitung.traumAus(); document.body.classList.remove('folgt', 'steuert', 'ruhig'); $('#pov').hidden = true; }
    try { load(G.colony, G.slot); show('Kurz gestolpert', 'Es geht weiter'); } catch (x) { console.error(x); }
  }
  /** Nachbarplaneten; nach dem Begleiten gleiten sie an ihren Platz */
  const himmelsFeld = new Float32Array(SM.BODIES.length * 4); function himmel(dt) {
    const k = clampTo(.45 + innerWidth / innerHeight * .45, .6, 1), q = SM.now < weichBis && koerper ? 1 - Math.exp(-dt * (1.2 + 3 * smooth(weichBis - 3, weichBis, SM.now))) : 1; koerper = G.sky.bodies.map((d, i) => { const z = V.rot(d, G.sky.ax, G.drift); return q < 1 ? V.norm(V.lerp(koerper[i], z, q)) : z; }); for (let i = 0; i < koerper.length; i++) { himmelsFeld.set(koerper[i], i * 4); himmelsFeld[i * 4 + 3] = SM.BODIES[i].r * k; } return himmelsFeld;
  }
  function frame(t, once) {
    if (!once) { requestAnimationFrame(frame); if (takt.aussetzen()) return; } const dt = once ? clamp((t - lastT) / 1000, 0, .05) : takt.schritt(t); lastT = t; try { update(dt); fehler = 0; } catch (e) { retten(e); if (!view) return; } const g = R.ghost.count; if (once) R.ghost.count = 0; /* Im Traum ist das offene Zimmer wieder ein Haus */ const zi = view.traum && [R.room.count, R.hidden]; if (zi) { R.room.count = 0; R.hidden = -1; } R.render({ ...view, sun, star, bodies: himmel(dt), time: SM.now, life: smooth(0, .5, G.life.air || 0), ghost: { alpha: .5 } }); if (zi) [R.room.count, R.hidden] = zi; R.ghost.count = g;
    if (!once) takt.nachfuehren(view.eye);
  }
  G.frame = () => frame(performance.now(), true); G.load = load; G.apply = commit; requestAnimationFrame(frame);
})();
