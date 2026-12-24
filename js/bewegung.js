/* Sternmoos – weiche Bewegung: Federn, mit denen Figuren und Kamera ihren Zielen folgen, statt zu springen */
'use strict';

/** Kritisch gedämpfte Feder, exakt gerechnet: läuft weich an, schwingt nie über und bleibt bei jeder Bildrate gleich. o = {p, v}; w: Härte (Nachlauf etwa 2/w Sekunden) */
SM.feder = (o, ziel, w, dt) => {
  const e = Math.exp(-w * dt), p = o.p, v = o.v;
  for (let i = 0; i < p.length; i++) { const x = p[i] - ziel[i], a = v[i] + w * x; p[i] = ziel[i] + (x + a * dt) * e; v[i] = (v[i] - w * a * dt) * e; }
  return o;
};
/** Dieselbe Feder für eine Blickrichtung f (senkrecht zu up): dreht auf kürzestem Weg um die Hochachse. o.d: Drehgeschwindigkeit, max: höchstens so schnell */
SM.drehe = (o, f, soll, up, w, dt, max = 9) => {
  f = V.tangent(f, up); const g = V.tangent(soll, up), a = Math.atan2(V.dot(V.cross(f, g), up), V.dot(f, g)); if (!isFinite(a)) { o.d = 0; return isFinite(f[0]) ? f : g; }
  /* Wer sich fast genau umdreht, bleibt bei der einmal gewählten Seite */
  const ziel = Math.abs(a) > 2.6 && o.d && Math.sign(o.d) !== Math.sign(a) ? a + Math.sign(o.d) * TAU : a, q = { p: [-ziel], v: [o.d || 0] }; SM.feder(q, [0], w, dt);
  let s = q.p[0] + ziel; const grenze = max * dt; if (Math.abs(s) > grenze) { s = Math.sign(s) * grenze; q.v[0] = Math.sign(s) * max; } o.d = q.v[0]; return V.tangent(V.rot(f, up, s), up);
};
/** Glieder in Ruhe: Füße unter der Hüfte, Hände frei */
SM.GLIEDER = new Float32Array([-.041, 0, 0, 0, .041, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
/** Wie Mooslinge Dinge halten: p Griffpunkt im Körperrahmen (x nach links, y hoch, z nach vorn), halb: halber Abstand beider Hände, 0 = nur die rechte, mund: Lage beim Trinken und Beißen, neig: nach vorn gekippt */
SM.GRIFF = { becher: { p: [0, .088, .128], halb: .038, mund: [0, .127, .136] }, brot: { p: [0, .09, .13], halb: .044, mund: [0, .145, .138] }, buch: { p: [0, .094, .14], halb: .054 }, kanne: { p: [-.05, .112, .132], neig: .35 }, koffer: { p: [0, .12, .122], halb: .03 } };
for (const k of ['werkzeug', 'hammer', 'loeffel', 'pinsel', 'feder', 'schere', 'schieber']) SM.GRIFF[k] = { p: [-.05, .098, .13] };
SM.GRIFF.teekanne = SM.GRIFF.kanne; SM.GRIFF.laib = { p: [0, .1, .13], halb: .044 };
/** So dick sind Dinge auf Bodenhöhe, um die Mooslinge herumgehen */
SM.DICK = { tree: .06, pine: .09, shroom: .1, bush: .15, rock: .2, crystal: .18, lantern: .03, bench: .14, laundry: .16, scope: .1, capsule: .56, parasol: .16, hive: .12, fountain: .46, statue: .2, maypole: .16, signpost: .03, geode: .5, topiary: .1, bigtree: .26, dragon: .4, sheep: .15, scare: .06, stump: .1, veg: .1, vogelhaus: .03 };

/* Kleine Zeichen, die aufsteigen, und die Decke fürs Bett */
Object.assign(SM.props, {
  zzz(m) { const c = hex('#cfe0ff'); m.box([0, .045, 0], [.07, .016, .014], c, MAT.GLOW); m.box([0, -.035, 0], [.07, .016, .014], c, MAT.GLOW); m.rod([.026, .04, 0], [-.026, -.03, 0], .009, .009, c, MAT.GLOW, 5); },
  note(m) { tint(m, () => { m.ball([-.02, -.035, 0], .02, C.white, MAT.GLOW, { sy: .75, seg: 8, rings: 5 }); m.rod([-.002, -.034, 0], [-.002, .05, 0], .0055, .0055, C.white, MAT.GLOW, 5); m.rod([-.002, .048, 0], [.032, .022, 0], .008, .004, C.white, MAT.GLOW, 5); }); },
  blase(m) { const w = hex('#fffaf0'); m.ball([0, .03, 0], .062, w, MAT.GLOW, { sy: .7, seg: 14, rings: 8, sz: .45 }); m.ball([-.035, -.022, 0], .016, w, MAT.GLOW, { seg: 8, rings: 5, sz: .5 }); tint(m, () => { for (const x of [-.026, 0, .026]) m.ball([x, .03, .026], .0095, C.white, 0, { seg: 8, rings: 5 }); }); },
  /** Liegt über dem schlafenden Moosling; y zeigt zum Kopf, z nach oben */
  decke(m) { const P = [[.02, -.058], [.085, -.05], [.116, -.02], [.128, .025], [.131, .07], [.129, .118]], h = hex('#f6eedf'); m.sway = 0; tint(m, () => m.lathe(P, 22, [C.white, [.86, .86, .9], C.white, [.86, .86, .9], C.white], 0, { sz: .78 })); m.lathe([[.131, .114], [.142, .118], [.145, .132], [.141, .146], [.128, .15]], 22, h, 0, { sz: .78 }); },
});
SM.PROP_NAMES.push('zzz', 'note', 'blase', 'decke'); SM.MOVING.push('zzz', 'note', 'blase', 'decke'); for (const n of ['zzz', 'note', 'blase', 'decke']) SM.DRIN.add(n);

Object.assign(SM.Life.prototype, {
  /** Lässt ein Zeichen über einer Figur aufsteigen */
  zeichen(art, p, up, o = {}) { this.sparks.push({ art, p: V.mad(p, up, o.h ?? .36), v: V.mul(up, o.v ?? .1), t: 0, d: o.d ?? 2.6, s: o.s ?? 1, col: o.col, w: Math.random() * TAU }); },
  /** Was jemand gerade von sich gibt: Z beim Schlafen, Noten beim Musizieren, Blasen beim Plaudern */
  laute(m, dt) {
    m.laut = (m.laut ?? Math.random() * 2) - dt; if (m.laut > 0) return; const Y = m.auf || V.norm(m.pos), p = m.r?.tu ? m.r.p : null;
    if (m.wo === 'drin' && p?.pose === 'liegen' && m.phase === 'schlaf') { const Q = this.raum; if (!Q) return; m.laut = 1.5 + Math.random() * .5; this.zeichen('zzz', V.mad(m.pos, Y, .2), Q.Y, { h: .12, v: .085, d: 3, s: .75 + Math.random() * .4 }); }
    else if (m.wo === 'drin' && p && /musik|tanzen|stimmen|geige|trommel|noten/.test(p.id)) { m.laut = .7 + Math.random() * .7; this.zeichen('note', m.pos, Y, { v: .13, d: 2, col: this.bunt() }); }
    else if (m.mit && m.wait > .8) { m.laut = 1.2 + Math.random() * .8; if (m.g?.nr === 9) this.zeichen('blase', m.pos, Y, { h: .42, v: .035, d: 1.5, col: this.bunt() }); }
    else m.laut = .6;
  },
  bunt() { return hex(['#ff9d8a', '#ffd08a', '#9ff0d0', '#a9c8ff', '#d9b8ff'][Math.floor(Math.random() * 5)]); },
  /** Gehpunkt der Figur: folgt dem gedachten Weg weich, daraus entstehen Tempo, Schritte und Blickrichtung */
  lauf(m, p, up, w, dt) {
    let o = m.lauf; if (!o || V.dist(o.p, p) > 1.1) o = m.lauf = { p: [...p], v: [0, 0, 0] }; else if (dt > 0) SM.feder(o, p, w, dt);
    this.schritt(m, V.len(o.v), dt); return [...o.p];
  },
  /** Schritte aus der Geschwindigkeit, siehe SM.laufen */
  schritt(m, tempo, dt) { if (dt > 0) SM.laufen(m, tempo * dt, dt); m.geht = (m.gang || 0) > .25; },
  /** Merkt sich je Zelle, worum man herumgehen muss */
  merkeHindernisse(by) {
    const H = this.hindernisse = new Map(); for (const t in SM.DICK) for (const d of by[t] || []) { const c = d.cell; if (!H.has(c)) H.set(c, []); H.get(c).push({ p: d.p, r: SM.DICK[t] * (d.s || 1) }); }
    this.nahbei = new Map();
  },
  /** Hindernisse in einer Zelle und ringsum */
  umher(c) { let L = this.nahbei?.get(c); if (!L) { L = []; for (const q of [c, ...this.p.cells[c].nb]) L.push(...(this.hindernisse?.get(q) || [])); this.nahbei?.set(c, L); } return L; },
  /** Wer sich zu nahe kommt, macht einander Platz; um Bäume und Laternen geht man herum */
  beiseite(m, p, up) {
    let x = 0, y = 0, z = 0; if (m.spur) m.seite = null; else if (m.from !== m.to) { /* Bogen um Hindernisse: die Seite steht für die ganze Strecke fest, damit niemand hin und her springt */
      const A = this.spot(m, m.from), B = this.spot(m, m.to), dir = V.tangent(V.sub(B, A), up), S = V.cross(dir, up), da = Math.max(1, V.len(p)); for (const o of this.umher(m.from)) { const q = V.sub(o.p, p), l = V.dot(q, dir), R = o.r + .11, nah = R + .32; if (Math.abs(l) > nah) continue; const quer = V.dot(V.sub(o.p, V.mul(A, da)), S), alt = m.seite?.get(o), b = Math.abs(quer) < .08 && alt ? alt * .001 : quer; if (Math.abs(b) >= R) continue; const s = b >= 0 ? -1 : 1; (m.seite ||= new Map()).set(o, -s); const k = s * (R - Math.abs(b)) * smooth(nah, R * .35, Math.abs(l)); x += S[0] * k; y += S[1] * k; z += S[2] * k; }
    } else m.seite = null;
    const w = this.weiche(m, p, up); x += w[0]; y += w[1]; z += w[2];
    const h = x * up[0] + y * up[1] + z * up[2]; x -= up[0] * h; y -= up[1] * h; z -= up[2] * h; const l = Math.hypot(x, y, z), g = l > .55 ? .55 / l : 1; return [p[0] + x * g, p[1] + y * g, p[2] + z * g];
  },
  /** Vorausschauend ausweichen: Wo kommen sich zwei in der nächsten guten Sekunde am nächsten? Beide rücken davon je zur Hälfte ab, wer steht, lässt den anderen herumgehen */
  weiche(m, p, up) {
    const dt = this.dt || 0, S = m.soll ||= { p, v: [0, 0, 0], t: -9, aus: { p: [0, 0, 0], v: [0, 0, 0] } }, frisch = SM.now - S.t < .2; if (dt > 0) { const v = frisch ? V.mul(V.sub(p, S.p), 1 / dt) : [0, 0, 0]; S.v = V.lerp(S.v, V.len(v) < 2 ? v : [0, 0, 0], frisch ? 1 - Math.exp(-dt * 9) : 1); S.p = p; S.t = SM.now; S.ist = V.sub(m.lauf?.p || p, S.aus.p); /* wo er ohne Ausweichen gerade wäre */ }
    S.rechts = m.rechts || [0, 0, 0]; let [x, y, z] = S.rechts, eng = 1; const p0 = V.add(S.ist || p, S.rechts), vm = V.len(S.v); for (const n of this.folk) {
      if (n === m || n.wo !== 'draussen' || !n.lauf || n.sitzt) continue; const N = n.soll && SM.now - n.soll.t < .2 ? n.soll : n.lauf, a = V.sub(p0, N.rechts && N.ist ? V.add(N.ist, N.rechts) : N.p); if (Math.abs(a[0]) > 2.4 || Math.abs(a[1]) > 2.4 || Math.abs(a[2]) > 2.4) continue;
      const rv = V.sub(S.v, N.v), r = V.len(rv), l = V.len(a), R = .155 * (m.s + n.s), vn = V.len(N.v), teil = vm + vn < .05 ? .5 : (vm + .03) / (vm + vn + .06), nah = smooth(.08, .3, r);
      if (nah < 1 && l < R && l > 1e-3) { const k = (R - l) * teil * (1 - nah) / l; x += a[0] * k; y += a[1] * k; z += a[2] * k; } if (!(nah > 0)) continue;
      /* Im Vorbeigehen nur zur Seite; auf welcher, bleibt für die ganze Begegnung fest und ist für beide dieselbe */
      const Q = V.mul(V.cross(rv, up), 1 / r), quer = V.dot(a, Q), zeit = -V.dot(a, rv) / (r * r), w = zeit > 0 ? smooth(2, .9, zeit) : smooth(-.4, -.12, zeit); if (!(w > 0) || Math.abs(quer) > R) { S.seite?.delete(n); continue; }
      /* gemessen wird, wo beide wirklich sind; biegt einer ab, wird neu entschieden */
      const ist = n.pos && m.pos ? V.dot(V.sub(m.pos, n.pos), Q) : quer, M = S.seite ||= new Map(), alt = M.get(n); if (!alt || V.dot(alt.Q, Q) < .8) M.set(n, { Q, e: (alt || Math.abs(ist) > .1 ? ist : quer) > -.02 ? 1 : -1 }); const e = M.get(n).e; if (zeit > -.05 && zeit < .75) eng = Math.min(eng, mix(.25, 1, smooth(0, .19, e * ist))); const k = e * (R - e * quer) * teil * nah * w; x += Q[0] * k; y += Q[1] * k; z += Q[2] * k;
    }
    if (dt > 0) S.eng = mix(S.eng ?? 1, eng, 1 - Math.exp(-dt * 9)); /* wo es eng wird, geht man langsamer */ const l = Math.hypot(x, y, z), g = l > .24 ? .24 / l : 1; if (dt > 0) SM.feder(S.aus, [x * g, y * g, z * g], 7.5, dt); return S.aus.p;
  },
  /** Haltung für das Modell: iA in renderer.js. Wechselt ohne Umweg von einer Geste in die nächste; ohne: ohne Rucksack */
  geste(m, nr, dt, ohne) {
    /* Abends muss mancher gähnen */
    if (nr === 0 && !(m.gang > .1) && m.zug?.mi.p[0] > .2) { m.gaehn = (m.gaehn ?? 2 + Math.random() * 6) - dt; if (m.gaehn < 0) { nr = 10; if (m.gaehn < -2.3) m.gaehn = 9 + Math.random() * 14; } }
    const g = m.g ||= { nr, vor: nr, s: 1 }; if (g.nr !== nr && g.s < 1 && g.vor === nr) { g.vor = g.nr; g.nr = nr; g.s = 1 - g.s; } /* zurück auf halbem Weg */
    if (g.nr !== nr && g.s >= 1) { g.vor = g.nr; g.nr = nr; g.s = 0; } g.s = Math.min(1, g.s + dt * (g.nr === nr ? 2.5 : 6)); return [m.gangphase || 0, m.gang || 0, g.nr + 32 * g.vor + (ohne ? 1024 : 0), smooth(0, 1, g.s)];
  },

  /* ================= Füße und Hände ================= */
  /** Setzt die Füße: Wer steht, dessen Sohle bleibt fest auf ihrem Fleck, bis sie dran ist und im Bogen nach vorn schwingt. Beim Gehen gibt die Gangphase den Takt,
      im Stand und beim Drehen ein Nachstellschritt. p: Körper am Boden, boden(q): Punkt auf dem Boden oder null, halt: Füße bleiben liegen (Sitzen) */
  fuesse(m, p, up, f, dt, boden, halt) {
    const s = m.s, X = V.cross(up, f), w = SM.wesen(m), br = mix(.92, 1.1, w.breit / 7), ho = mix(.95, 1.06, w.hoch / 7); let F = m.fuss; if (F && V.dist(F.p, p) > .5 * s) F = null;
    const ruhe = e => V.mad(p, X, e * .041 * br * s);
    if (!F) F = m.fuss = { p: [...p], v: [0, 0, 0], steig: 0, r: Math.hypot(...p), L: [-1, 1].map(e => ({ e, p: ruhe(e), f, k: -1, ab: 0, y: 0 })) };
    if (dt > 0) {
      let v = V.mul(V.sub(p, F.p), 1 / dt); const auf = V.dot(v, up); v = V.mad(v, up, -auf); const t = V.len(v), z = V.mul(v, t > .02 ? 1 / t : 0); F.p = [...p]; if (t > 3) v = [0, 0, 0];
      const g = m.gang || 0, geht = t > .05 && g > .08 && !halt, stand = .6 - .24 * g, hin = .075 * g * (2 - g) * s, ph = (m.gangphase || 0) / TAU, rest = (1 - stand) * SM.umlauf(Math.max(g, .22)) * s;
      F.steig += ((geht ? clamp(auf / Math.max(t, .1), -1, 1) : 0) - F.steig) * (1 - Math.exp(-dt * 7));
      F.L.forEach((o, i) => {
        const u = ((ph + i * .5) % 1 + 1) % 1, R = ruhe(o.e), d = V.sub(o.p, R), h = V.dot(d, up), ab = Math.hypot(...V.mad(d, up, -h)) / s, andere = F.L[1 - i], schief = V.dot(o.f, f) < .955;
        if (o.k < 0 && !halt) { const a = geht ? clamp(h, -.3 * s, .28 * s) : clamp(h, -.09 * s, .05 * s); if (a !== h) o.p = V.mad(o.p, up, a - h); } /* steigt er vom Bett, kommen die Füße mit */
        if (ab > .3 || halt === 'luft') { o.p = R; o.f = f; o.k = -1; o.y = 0; }
        if (o.k < 0 && !halt && (geht ? u >= stand && u < stand + (1 - stand) * .6 || ab > .13 : (ab > .012 || schief) && andere.k < 0)) { o.k = 0; o.von = o.p; o.fv = o.f; o.weit = ab; }
        if (o.k >= 0) {
          const kp = geht ? u >= stand ? (u - stand) / (1 - stand) : o.k > .35 ? 1 : 0 : 0; o.k = Math.min(1, Math.max(o.k + dt / (geht ? .5 : .24), kp));
          const k = o.k, e = k * k * (3 - 2 * k); let q = V.mad(V.mad(R, z, geht ? hin : 0), z, geht ? rest * (1 - k) : 0), b = boden?.(q); if (b) q = V.mad(q, up, clamp(V.dot(V.sub(b, q), up), -.1 * s, .085 * s));
          const a = o.von, hv = V.dot(V.sub(q, a), up), hk = hv > 0 ? smooth(0, .6, k) : smooth(.35, 1, k); o.p = V.mad(V.add(a, V.mul(V.mad(V.sub(q, a), up, -hv), e)), up, hv * hk); o.f = V.tangent(V.lerp(o.fv, f, e), up); if (!isFinite(o.f[0])) o.f = f;
          o.y = Math.sin(Math.PI * k) * (geht ? .02 + .02 * g + Math.min(.016, Math.abs(hv) * .3) : .009 + .1 * Math.min(.1, o.weit)); if (k >= 1) { o.k = -1; o.y = 0; }
        }
        const zab = !geht ? 0 : o.k < 0 ? .6 * smooth(.68 * stand, stand, u) - .38 * smooth(.22 * stand, 0, u) : mix(.6, -.38, smooth(.1, .95, o.k)); o.ab += (zab * g - o.ab) * (1 - Math.exp(-dt * 30));
      });
    }
    const G = m.glied ||= new Float32Array(16); F.L.forEach((o, i) => { const d = V.sub(o.p, p), k = i * 4; G[k] = V.dot(d, X) / s; G[k + 1] = V.dot(d, up) / s + o.y; G[k + 2] = V.dot(d, f) / s; G[k + 3] = o.ab; G[12 + i] = Math.atan2(V.dot(o.f, X), V.dot(o.f, f)); }); G[14] = F.steig; return G;
  },
  /** Wo ein Ding im Zimmer gehalten wird: q.dp Griffpunkt, q.dup und q.df Lage. Die Ruhelage steht in SM.GRIFF, getrunken und gebissen wird ab und zu */
  halten(m, q, r, time) {
    const g = SM.GRIFF[q.ding]; if (!g) return; const arbeit = r.p?.pose === 'arbeiten', z = Math.sin(time * (arbeit ? 5 : .9) + m.oa), k = g.mund ? smooth(.35, .92, z) : 0, [a, b, c] = g.mund ? V.lerp(g.p, g.mund, k) : g.p, s = m.s, w = arbeit && !g.mund ? z * .012 : 0;
    q.dp = V.add(V.mad(q.p, q.up, (b + w) * s), V.add(V.mul(q.S, a * s), V.mul(q.f, c * s))); const n = g.mund ? -.75 * k : g.neig ? g.neig + .1 * z : 0; if (n) { q.dup = V.rot(q.up, q.S, n); q.df = V.rot(q.f, q.S, n); }
  },
  /** Führt die Hände an ein Ding. ort: Griffpunkt in der Welt; halb: halber Abstand beider Hände, 0 = nur eine; r, l: wie fest rechts und links zugreifen */
  greife(m, p, up, f, ort, halb, r, l) {
    const G = m.glied ||= new Float32Array(SM.GLIEDER), H = m.halt ||= { t: null, h: 0, r: { p: [0], v: [0] }, l: { p: [0], v: [0] } }, dt = this.dt || 0;
    if (ort) { const d = V.sub(ort, p), X = V.cross(up, f); H.t = [V.dot(d, X) / m.s, V.dot(d, up) / m.s, V.dot(d, f) / m.s]; H.h = halb; }
    else if (m.g?.nr === 10) { H.t = [-.024, .158, .117]; H.h = 0; r = 1; l = 0; } /* Hand vor den Mund */
    else if (m.g?.nr === 6 && m.id % 3 === 0) { H.t = [0, .125, .135]; H.h = .021 + .035 * Math.abs(Math.sin(SM.now * 8.5)); r = l = 1; } /* klatschen */
    else r = l = 0;
    if (dt > 0) { SM.feder(H.r, [r], 13, dt); SM.feder(H.l, [l], 13, dt); } const a = Math.round(clamp(H.r.p[0]) * 1000), b = clamp(H.l.p[0]) * .999; G[11] = H.t && (a > 2 || b > .002) ? a + (b > .002 ? b : 0) : 0; if (H.t) G.set(H.t, 8); G[15] = H.h; return G;
  },
  /** Nummer der Arbeitskleidung: nur auf dem Weg zur Arbeit und dort. Bis der Arbeitsplatz feststeht, entscheidet die Nummer der Figur. */
  kleid(m) {
    if (m.phase !== 'hin' && m.phase !== 'arbeit') return 0; if (this.slot === m.job && m.orte[m.job + 'job'] === undefined) this.platz(m, 'job'); const c = m.orte[m.job + 'job']; if (c !== undefined && this.slot === m.job && this.p.cells[c] && !(SM.now < m.berufT)) { m.beruf = SM.beruf(this.c, c).id; m.berufT = SM.now + 2; }
    return Math.max(0, SM.KLEIDUNG.findIndex(k => k && k.id === (m.beruf ||= SM.BERUFE[Math.floor(hash(m.id, 711) * SM.BERUFE.length)])));
  },
  /** Wohin schaut er? Gesprächspartner, Nachbarn, wer ihm winkt, sonst mal hierhin, mal dorthin. Liefert [drehen, nicken] relativ zum Körper */
  schaut(m, dt, f, up, nr) {
    const S = m.schau ||= { t: 0, y: 0, n: 0, wer: null }, zu = q => { const d = V.sub(q, m.pos), h = V.dot(d, up), l = Math.hypot(V.dot(d, f), V.dot(d, V.cross(up, f))); return [Math.atan2(V.dot(V.cross(f, d), up), V.dot(f, d)), Math.atan2(h, l)]; };
    if (nr === 4) return [0, 0]; if (m.mit?.pos) { /* Blickkontakt, mit kurzen Blicken zur Seite; wer zuhört, nickt */ const z = zu(V.mad(m.mit.pos, up, .2 * (m.mit.s - m.s))), t = SM.now, weg = Math.sin(t * .83 + m.oa * 3) > .94 ? .45 : 0; return [z[0] + weg, z[1] + (nr === 0 && Math.sin(t * .9 + m.oa) > .35 ? .17 * Math.sin(t * 7.5) : 0)]; } if (m.joy > 0 && this.auge) return zu(V.mad(this.auge, up, -.2)); if (m.hand?.art === 'buch' && nr) { /* Zeile für Zeile, manchmal ein Blick darüber hinweg */ const t = SM.now * .8 + m.oa; return Math.sin(t * .37) > .93 ? [.1, .05] : [.13 * (1 - 2 * (t % 1)), -.36 - .06 * Math.sin(t * .4)]; } if (nr === 5 || nr === 2 || nr === 7) return [Math.sin(SM.now * .7 + m.oa) * .12, -.3];
    S.t -= dt; if (S.t <= 0) { const u = Math.random(), geht = m.gang > .2; S.t = geht ? 1.2 + Math.random() * 3 : 1.4 + Math.random() * 3.6; S.y = u < .4 ? 0 : (Math.random() - .5) * (geht ? .9 : 1.7); S.n = u < .4 ? 0 : (Math.random() - .35) * .5; S.wer = u > .55 && m.wo === 'draussen' ? this.folk.find(x => x !== m && x.pos && x.wo === 'draussen' && V.dist(x.pos, m.pos) < 1.5) : null; }
    if (S.wer?.pos && S.wer.wo === 'draussen') { const z = zu(S.wer.pos); if (Math.abs(z[0]) < 1.5 && V.dist(S.wer.pos, m.pos) < 2) return z; S.wer = null; } return [S.y, S.n];
  },
  /** Miene, Blick und Nachschwingen: iB in renderer.js. v: Geschwindigkeit, d: Drehgeschwindigkeit */
  miene(m, dt, v = [0, 0, 0], d = 0) {
    const f = m.f, up = m.auf, X = V.cross(up, f), nr = m.g?.nr || 0, o = m.zug ||= { v: [...v], d, L: 0, Lv: 0, Q: 0, Qv: 0, kopf: { p: [0, 0], v: [0, 0] }, aug: { p: [0], v: [0] }, mi: { p: [0, 0, 0], v: [0, 0, 0] } };
    if (dt > 0) {
      /* Blatt und Schal hängen an weichen Federn, die weit draußen härter werden: Anfahren zieht sie zurück, Bremsen wirft sie vor, Drehen schleudert sie nach außen */
      const k = 1 / Math.max(dt, .004), b = V.mul(V.sub(v, o.v), k), l = V.len(b) > 14 ? 14 / V.len(b) : 1, aL = -V.dot(b, f) * l, aQ = -V.dot(b, X) * l - clamp((d - o.d) * k, -60, 60) * .05 - d * .25; o.v = [...v]; o.d = d;
      for (let n = Math.min(12, Math.ceil(dt / .012)), h = Math.min(dt, .14) / n; n-- > 0;) { o.Lv += (aL * 9 - 95 * o.L * (1 + 2.5 * o.L * o.L) - 7 * o.Lv) * h; o.L += o.Lv * h; o.Qv += (aQ * 9 - 95 * o.Q * (1 + 2.5 * o.Q * o.Q) - 7 * o.Qv) * h; o.Q += o.Qv * h; }
      let [y, n] = this.schaut(m, dt, f, up, nr); y = Math.abs(y) > 2.4 ? 0 : clamp(y, -1.05, 1.05); n = clamp(n, -.5, .6); if (m.gang > .2) y = clamp(y + clamp(d * .16, -.5, .5), -.9, .9); SM.feder(o.kopf, [y, n], 6.5, dt); SM.feder(o.aug, [clamp((y - o.kopf.p[0]) * 1.6 + y * .35, -.95, .95)], 20, dt);
      const s = m.h ?? 12, wachT = m.phase === 'schlaf' || m.phase === 'arbeit' ? 0 : Math.max(smooth(20.2, 22.8, s), s < 9 ? smooth(7.4, 5.8, s) : 0), reden = nr === 9 ? Math.max(0, .45 + .55 * Math.sin(SM.now * 15 + m.oa) * Math.sin(SM.now * 6.1 + m.oa * 2)) : 0, froh = m.joy > 0 || nr === 1 || nr === 6 ? 1 : m.mit ? .65 : .15; SM.feder(o.mi, [wachT * .62 * (m.joy > 0 ? 0 : 1), reden, froh], 11, dt);
    }
    const weich = x => .9 * Math.tanh(x / .9), z = (a, b) => Math.max(1, Math.round((clamp(a, -1, 1) + 1) * 2047.5) + 4096 * Math.round((clamp(b, -1, 1) + 1) * 2047.5)), e = (a, b, c) => Math.round(clamp(a) * 255) + 256 * Math.round(clamp(b) * 255) + 65536 * Math.round(clamp(c) * 255);
    return [SM.wesenZahl(SM.wesen(m), this.kleid(m)), z(o.kopf.p[0] / 1.2, o.kopf.p[1]), Math.max(1, e(weich(o.L) / 2 + .5, weich(o.Q) / 2 + .5, o.aug.p[0] / 2 + .5)), e(...o.mi.p)];
  },
  /** Dinge in der Hand wachsen weich hinein und wieder heraus. Liefert [Art, Größe] oder null */
  inHand(m, art, dt) { const h = m.hand ||= { art: null, s: 0 }; if (h.art !== art) { h.s -= dt * 4; if (h.s <= 0) { h.s = 0; h.art = art; } } else if (art) h.s = Math.min(1, h.s + dt * 3); return h.art && h.s > .02 ? [h.art, smooth(.15, 1, h.s), smooth(0, .6, h.s)] : null; },

  /* ================= Begegnungen ================= */
  /** Beim Spazieren bleibt man gern stehen und plaudert */
  begegnung(m) {
    if (m.phase !== 'bummel' || m.redet > SM.now || m === this.K.folge && m.frei) return false; const frei = x => x.wo === 'draussen' && !x.spur && !x.wartet && !x.frei && !x.mit && !x.sitzt && x.pos && !(x.redet > SM.now);
    const n = this.folk.find(x => x !== m && frei(x) && (x.phase === 'bummel' || x.phase === 'heim') && V.dist(x.pos, m.pos) < .9); if (!n || !frei(m) || this.r() < .3) return false;
    const t = 5 + this.r() * 5; for (const [a, b] of [[m, n], [n, m]]) { a.mit = b; a.wait = t; a.plausch = t; a.redet = SM.now + 25 + this.r() * 30; } return true;
  },
  /** Setzt sich auf eine freie Bank in der Nähe */
  hinsetzen(m) {
    if (m.phase !== 'bummel' || m.ruht > SM.now || !this.baenke?.length || m.mit) return false; const nb = this.p.cells[m.from].nb, b = this.baenke.find(b => (b.cell === m.from || nb.includes(b.cell)) && V.dist(b.p, m.pos) < 1.3 && !this.folk.some(x => x.sitzt === b || x.zurBank === b)); if (!b || this.r() < .25) return false;
    const sitz = V.add(V.mad(b.p, b.up, .172 * b.s), V.mul(b.f, .02 * b.s)), vor = V.mad(b.p, b.f, .2 * b.s), h = this.foot(V.norm(vor), b.cell, b.cell); m.ruht = SM.now + 50 + this.r() * 40; m.zurBank = b; m.to = m.from; m.t = 1;
    this.spur(m, [m.pos, V.mul(V.norm(vor), h)], () => { m.zurBank = null; m.sitzt = b; m.sitzplatz = sitz; m.ruhe = 9 + this.r() * 12; }, .5); return true;
  },
  aufstehen(m) { const b = m.sitzt; if (!b) return; m.sitzt = null; const v = V.norm(V.mad(b.p, b.f, .2 * b.s)); this.spur(m, [V.mul(v, this.foot(v, b.cell, b.cell)), this.punkt(m, m.from)], () => { }, .5); },

  /* ================= Tiere ================= */
  /** Schafe grasen: ein paar Schritte, stehen, umschauen */
  herde(L) { const alt = new Map((this.schafe || []).map(s => [s.d.key, s])); this.schafe = L.map(d => { const s = alt.get(d.key); if (s) { s.d = d; return s; } return { d, a: hash(d.cell, 3) * TAU, z: null, wait: hash(d.cell, 4) * 6, w: hash(d.cell, 5) * TAU, o: null }; }); },
  weiden(dt, time) {
    if (!this.schafe) return; this.R.setInstances('sheep', this.schafe.map(s => {
      const d = s.d, up = d.up, X = V.tangent(d.f, up), Y = V.cross(up, X), R = .17; s.o ||= { p: [0, 0], v: [0, 0], d: 0 }; s.f ||= X; s.wait -= dt; if (s.wait < 0) { s.a += 1.6 + Math.random() * 3; s.z = [Math.cos(s.a) * R * Math.random(), Math.sin(s.a) * R * Math.random()]; s.wait = 4 + Math.random() * 9; }
      const v0 = Math.hypot(...s.o.v); if (s.z) SM.feder(s.o, s.z, 1.5, dt); const v = Math.hypot(...s.o.v), q = V.mad(V.mad(d.p, X, s.o.p[0]), Y, s.o.p[1]), n = V.norm(q); if (v > .02) s.f = SM.drehe(s.o, s.f, V.add(V.mul(X, s.o.v[0]), V.mul(Y, s.o.v[1])), up, 4, dt, 3); s.w += v * dt * 60;
      const geh = smooth(.01, .06, v), nick = (1 - geh) * smooth(.2, .8, Math.sin(time * .5 + d.cell)) * (.13 + .03 * Math.sin(time * 5 + d.cell)); const S = V.cross(up, s.f); let U = V.norm(V.add(V.mad(up, S, Math.sin(s.w) * .07 * geh), V.mul(s.f, nick)));
      return { ...d, p: V.mad(V.mul(n, V.dot(d.p, n)), up, Math.abs(Math.sin(s.w)) * .02 * geh), up: U, f: V.tangent(s.f, U) };
    }));
  },
  /** Manchmal schwimmt draußen ein Sternenwal neben der Fähre her */
  sternenwal(W) {
    const m = this.K.folge, s = m?.schiff; if (!s || m.wo !== 'schiff' || !s.pose || s.t < 22 || s.fern) return; s.wal ??= Math.random() < .7 ? 1 : 0; if (!s.wal) return; const q = s.pose, u = (s.t - 22.5) / 9; if (u < 0 || u > 1) return;
    /* Er holt auf der Seite auf, zu der die Kamera gerade schaut */
    const S = V.mul(V.cross(q.lot, q.f), s === this.kabine ? 1 : -1), w = u * 8; if (u > .45 && !s.walGesehen) { s.walGesehen = true; this.beiWal?.(); } const p = V.add(V.mad(q.p, q.f, mix(-13, 6, smooth(-.15, 1.1, u))), V.add(V.mul(S, 4.4 - 1.5 * Math.sin(u * Math.PI)), V.mul(q.lot, .5 + Math.sin(w) * .45))), f = V.norm(V.mad(q.f, q.lot, Math.cos(w) * .24)); W.push({ p, up: V.tangent(q.lot, f), f, s: 1.9 * smooth(0, .1, u) * smooth(1, .9, u) });
  },
});
