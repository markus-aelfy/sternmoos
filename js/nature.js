/* Sternmoos – Wege, Bewuchs, Speicherformat, Beispielsiedlung und die Modelle dafür */
'use strict';

SM.WAYS = [{ id: 1, name: 'Pfad' }, { id: 2, name: 'Allee' }, { id: 3, name: 'Gleis' }, { id: 4, name: 'Sternenweg' }, { id: 5, name: 'Mauer' }];
SM.LANDS = [{ id: 'up', name: 'Hügel' }, { id: 'down', name: 'Senken' }, { id: 'water', name: 'Wasser' }, { id: 'f1', name: 'Wald' }, { id: 'f2', name: 'Blumen' }, { id: 'f3', name: 'Feld' }, { id: 'f4', name: 'Kristalle' }];

/* ================= Modelle ================= */
{
  const F = [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]], P = SM.props, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  Object.assign(P, {
    /* Drehteile: Ebene XY, Achse Z */
    sails(m) {
      m.push(...F).lathe([[.09, -.05], [.112, .0], [.105, .05], [.065, .088], [0, .1]], 18, C.bark).pop();
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4; m.push([0, 0, 0], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]); m.box([.5, 0, 0], [1.0, .045, .04], C.bark, 0, .008); tint(m, () => m.box([.62, .115, -.004], [.72, .18, .014], C.white, 0, .004)); for (let k = 0; k < 6; k++) m.box([.28 + k * .136, .115, .01], [.016, .2, .018], C.bark, 0, .003); m.box([.62, .21, .01], [.74, .016, .018], C.bark, 0, .003); m.pop(); }
    },
    rotor(m) { m.ball([0, 0, 0], .1, C.cream, 0, { seg: 10, rings: 6 }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; m.push([0, 0, 0], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]); tint(m, () => m.plate([[.05, -.035], [.3, -.07], [.88, -.012], [.92, .012], [.3, .035], [.05, .035]], -.012, .012, C.white)); m.push([0, 0, 0], [1, 0, 0], [0, -1, 0], [0, 0, -1]); tint(m, () => m.plate([[.05, -.035], [.3, -.035], [.92, -.012], [.88, .012], [.3, .07], [.05, .035]], -.012, .013, C.white)); m.pop(); m.pop(); } },
    wheel(m) {
      m.push(...F); for (const y of [-.09, .09]) { m.push([0, y, 0], ...I).torus(.36, .022, C.bark, 0, 30, 6).pop(); } m.lathe([[0, -.13], [.05, -.13], [.06, -.12], [.06, .12], [.05, .13], [0, .13]], 16, C.dark); m.pop();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; m.push([0, 0, 0], [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]); m.box([.37, 0, 0], [.14, .02, .2], C.plank, 0, .004); if (i % 2 === 0) for (const z of [-.09, .09]) m.box([.18, 0, z], [.36, .028, .02], C.bark, 0, .004); m.pop(); }
    },
    ferris(m) {
      m.push(...F); for (const y of [-.12, .12]) { m.push([0, y, 0], ...I); tint(m, () => m.torus(.86, .025, C.white, 0, 32, 6)); m.torus(.5, .014, C.cream, 0, 24, 5); m.pop(); } m.lathe([[0, -.21], [.075, -.21], [.09, -.195], [.09, .195], [.075, .21], [0, .21]], 18, C.gold, MAT.METAL); m.pop();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8, x = Math.cos(a), y = Math.sin(a); for (const z of [-.12, .12]) { m.rod([0, 0, z], [x * .86, y * .86, z], .014, .014, C.cream, 0, 5, false); m.tag = i * 30; m.ball([x * .86, y * .86, z * 1.25], .032, [C.warm, C.pink, C.cyan][i % 3], MAT.LAMP, { seg: 6, rings: 4 }); m.tag = 128; } m.ball([x * .9, y * .9, 0], .115, [C.red, C.gold, hex('#8fd0b0'), C.blue][i % 4], 0, { seg: 16, rings: 10 }); m.push([x * .9, y * .9, 0], ...I).push(...F).torus(.115, .016, C.cream, 0, 22, 6).pop().pop(); }
    },
    carousel(m) { // dreht um Y, die Pferdchen schauen in Fahrtrichtung
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6, y = i % 2 ? .3 : .22, c = [C.white, C.pink, C.cyan][i % 3], mh = [C.pink, C.cream, C.gold][i % 3], sa = [C.red, C.blue, C.red][i % 3];
        m.push([Math.cos(a) * .56, 0, Math.sin(a) * .56], [-Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, -Math.cos(a)]); m.rod([0, 0, 0], [0, .8, 0], .011, .011, C.gold, MAT.METAL, 8);
        m.ball([0, y, 0], .078, c, 0, { sz: 1.65, seg: 14, rings: 9 }); m.rod([0, y + .01, .08], [0, y + .125, .135], .052, .034, c, 0, 10); m.ball([0, y + .135, .155], .042, c, 0, { sz: 1.45, seg: 12, rings: 8 }); m.ball([0, y + .122, .2], .028, tone(c, .88), 0, { seg: 10, rings: 6 });
        for (const s of [-1, 1]) { m.rod([s * .022, y + .165, .135], [s * .027, y + .205, .13], .012, .003, c, 0, 6); m.ball([s * .036, y + .145, .172], .008, C.dark, MAT.METAL, { seg: 7, rings: 5 }); for (const z of [-1, 1]) { const k = [s * .042, y - .1, z * .085 + (s * z > 0 ? .035 : 0)], h = [s * .042, y - .16, k[2] - (s * z > 0 ? .035 : .02)]; m.rod([s * .038, y - .03, z * .075], k, .024, .016, c, 0, 7, false); m.ball(k, .0165, c, 0, { seg: 7, rings: 4 }); m.rod(k, h, .015, .013, c, 0, 7, false); m.rod(h, [h[0], h[1] - .018, h[2]], .015, .018, C.dark, 0, 7); } }
        for (let k = 0; k < 4; k++) m.ball([0, y + .175 - k * .034, .115 - k * .02], .024, mh, 0, { seg: 8, rings: 5 }); m.rod([0, y + .03, -.12], [0, y + .01, -.185], .018, .026, mh, 0, 8, false); m.rod([0, y + .01, -.185], [0, y - .08, -.2], .026, .004, mh, 0, 8);
        m.ball([0, y + .06, -.005], .052, sa, 0, { sy: .55, sz: 1.2, seg: 12, rings: 6 }); m.ball([0, y + .085, -.05], .022, C.gold, 0, { seg: 8, rings: 5 }); m.pop();
      }
    },
    swing(m) { for (let i = 0; i < 9; i++) { const a = i * TAU / 9; m.push([0, 0, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]); for (const z of [-.035, .035]) m.rod([.58, 0, z], [.98, -.52, z], .005, .005, C.dark, 0, 4, false); m.box([.99, -.54, 0], [.1, .03, .1], [C.red, C.cyan, C.gold][i % 3]); m.box([1.03, -.49, 0], [.02, .1, .1], [C.red, C.cyan, C.gold][i % 3], 0, .005); m.pop(); } },
    beam(m) { for (const s of [-1, 1]) m.ball([s * .3, 0, 0], .1, C.warm, MAT.LAMP, { sx: 1.9, seg: 10, rings: 6 }); },
    /* Tiere; Ente, Wal, Mondbahn und Wagen stehen in SM.FEIN (props.js) */
    sheep(m, nah) { // Mondschaf: eine Wollwolke auf vier Beinen
      m.krone([[0, .175, -.01, .115], [.052, .19, .065, .078], [-.052, .19, .06, .08], [.05, .19, -.075, .08], [-.05, .19, -.08, .078], [0, .245, .0, .085], [0, .2, -.125, .06], [0, .275, .13, .045]], C.white, nah ? { seg: 20, rings: 12, sy: .95, tief: .7, rund: .2 } : { seg: 11, rings: 6, sy: .95, tief: .7, rund: .2 }); const f0 = m.feinheit; if (nah) m.feinheit = 1.7;
      const d = hex('#4a4368'); m.push([0, .215, .165], [1, 0, 0], [0, .92, .39], [0, -.39, .92]); m.ball([0, 0, 0], .056, d, 0, { sz: 1.25, seg: 11, rings: 7 }); m.ball([0, -.012, .058], .03, hex('#6d6488'), 0, { seg: 9, rings: 5, sy: .8, sz: .7 }); for (const s of [-1, 1]) { m.ball([s * .035, .018, .043], .014, C.cream, 0, { seg: 8, rings: 5 }); m.ball([s * .037, .018, .053], .008, C.dark, MAT.METAL, { seg: 7, rings: 5 }); m.push([s * .05, .02, -.01], [s * .93, -.36, 0], [s * .36, .93, 0], [0, 0, 1]).ball([.03, 0, 0], .034, d, 0, { seg: 8, rings: 4, sy: .4, sz: .6 }).pop(); } m.pop();
      for (const s of [-1, 1]) for (const z of [-.075, .065]) { m.rod([s * .055, .02, z], [s * .055, .13, z], .015, .02, d, 0, 7, false); m.push([s * .055, 0, z], ...I).lathe([[0, -.004], [.02, 0], [.019, .018], [.014, .026]], 7, C.dark).pop(); } m.feinheit = f0;
    },
    dragon(m) { // schläft gern auf großen Burgen
      tint(m, () => { for (let i = 0; i < 15; i++) { const a = -.6 + i * .33, r = .26 + (i > 11 ? (i - 11) * .03 : 0); m.ball([Math.cos(a) * r, .09 + (i > 11 ? (i - 11) * .025 : 0), Math.sin(a) * r], .035 + Math.sin(Math.min(1, i / 10) * Math.PI * .62) * .095, C.white, 0, { seg: 9, rings: 6 }); } m.ball([.02, .2, -.32], .1, C.white, 0, { sx: 1.35, seg: 10, rings: 7 }); m.ball([.14, .17, -.31], .06, C.white, 0, { sx: 1.3, seg: 8, rings: 5 }); });
      for (const s of [-1, 1]) { m.rod([-.05, .27, -.32 + s * .05], [-.13, .37, -.32 + s * .08], .02, .003, C.gold, 0, 6); m.box([.08, .235, -.32 + s * .082], [.05, .012, .012], C.dark, 0, .003); const n = [0, 1, s * .2]; for (const q of [1, -1]) m.tri([-.18, .22, s * .05], [-.5, .32, s * .34], [-.2, .2, s * .36], V.mul(V.norm(n), q), V.mul(V.norm(n), q), V.mul(V.norm(n), q), C.gold); } for (let i = 0; i < 8; i++) { const a = .1 + i * .42; m.push([Math.cos(a) * .27, .2, Math.sin(a) * .27], ...I).lathe([[.03, 0], [0, .07]], 5, C.gold).pop(); }
    },
    /* Einrichtung */
    parasol(m) { m.rod([0, 0, 0], [0, .62, 0], .014, .012, C.bark, 0, 6); tent(m, .36, .56, .74, C.red, C.cream, 12, .5); m.lathe([[.115, -.06], [.02, .32], [.17, .34], [0, .36]], 10, C.cream); for (const s of [-1, 1]) { m.box([s * .27, .14, 0], [.12, .025, .12], C.plank); m.rod([s * .27, -.1, 0], [s * .27, .13, 0], .015, .015, C.bark, 0, 5); } },
    hive(m) { m.box([0, .06, 0], [.22, .05, .22], C.bark); for (let i = 0; i < 4; i++) m.lathe([[.115 - i * .018, .08 + i * .055], [.13 - i * .024, .107 + i * .055], [.1 - i * .02, .138 + i * .055]], 12, i % 2 ? C.gold : hex('#e0a94c')); m.ball([0, .3, 0], .045, C.gold, 0, { seg: 8, rings: 4 }); m.ball([0, .12, .125], .022, C.dark, 0, { seg: 6, rings: 4 }); },
    fountain(m) { m.lathe([[.5, -.05], [.5, .1], [.46, .15], [.42, .15], [.42, .08]], 24, C.stone); m.lathe([[.425, .1], [0, .101]], 24, C.cyan, MAT.METAL); m.lathe([[.09, .08], [.05, .2], [.06, .3], [.22, .36], [.23, .4], [.19, .38], [0, .37]], 16, C.stone); m.lathe([[.19, .385], [0, .386]], 16, C.cyan, MAT.METAL); m.lathe([[.04, .37], [.03, .5], [.07, .54], [0, .6]], 10, C.gold, MAT.METAL); m.sway = 40; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; let p = [0, .56, 0]; for (let j = 1; j <= 4; j++) { const t = j / 4, q = [Math.cos(a) * t * .32, .56 + .16 * t - .62 * t * t, Math.sin(a) * t * .32]; m.rod(p, q, .012, .012, hex('#d6f6ff'), MAT.GLOW, 5, false); p = q; } } m.sway = 0; },
    statue(m) { m.box([0, .1, 0], [.4, .26, .4], C.stone, 0, .03); m.box([0, .25, 0], [.3, .06, .3], C.cream, 0, .02); m.push([0, .27, 0], ...I, 1.35); const g = C.gold; m.lathe([[.075, 0], [.108, .06], [.105, .13], [.08, .2], [.045, .25], [0, .262]], 12, g, MAT.METAL); m.rod([.09, .13, 0], [.19, .27, .03], .025, .02, g, MAT.METAL, 7); m.ball([.2, .3, .03], .045, C.warm, MAT.LAMP, { seg: 8, rings: 5 }); m.rod([0, .26, 0], [0, .33, 0], .008, .008, g, MAT.METAL, 5); for (const s of [-1, 1]) m.ball([s * .04, .34, 0], .035, g, MAT.METAL, { sy: .4, seg: 6, rings: 4 }); m.pop(); },
    maypole(m) { m.rod([0, -.05, 0], [0, 1.35, 0], .03, .02, C.cream, 0, 8); m.push([0, 1.1, 0], ...I).torus(.24, .035, C.green, 0, 18, 6).pop(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, c = [C.red, C.gold, C.cyan, C.pink][i % 4]; m.ball([Math.cos(a) * .24, 1.12, Math.sin(a) * .24], .035, c, 0, { seg: 6, rings: 4 }); m.sway = 25; m.rod([Math.cos(a) * .22, 1.08, Math.sin(a) * .22], [Math.cos(a) * .5, .14, Math.sin(a) * .5], .008, .008, c, 0, 4, false); m.sway = 0; } m.ball([0, 1.38, 0], .05, C.gold, MAT.METAL); },
    signpost(m) { m.rod([0, -.05, 0], [0, .56, 0], .02, .017, C.bark, 0, 7); [[.4, .3], [.48, 2.2], [.32, 4.1]].forEach(([y, a], i) => { m.push([0, y, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]); m.plate([[0, -.03], [.2, -.03], [.25, 0], [.2, .03], [0, .03]], .015, .035, [C.plank, C.cream, C.gold][i]); m.push([0, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]).plate([[-.2, -.03], [0, -.03], [0, .03], [-.2, .03], [-.25, 0]], -.035, -.015, [C.plank, C.cream, C.gold][i]).pop(); m.pop(); }); },
    /* Natur */
    wheat(m) { tint(m, () => { for (let i = 0; i < 7; i++) { const x = (hash(i, 1) - .5) * .2, z = (hash(i, 2) - .5) * .2, h = .2 + hash(i, 3) * .08; m.sway = 0; m.rod([x, -.02, z], [x, .02, z], .007, .007, C.white, 0, 3, false); m.sway = 100; m.rod([x, .02, z], [x * 1.15, h, z * 1.15], .007, .006, tone(C.white, .85), 0, 3, false); m.ball([x * 1.18, h + .035, z * 1.18], .02, C.white, 0, { sy: 2.3, seg: 5, rings: 3 }); } }); m.sway = 0; },
    kiesel(m) { // Uferkiesel
      [[0, 0, .07, 1], [.12, .03, .05, .86], [-.1, .05, .055, .92], [.05, -.1, .045, 1.05], [-.07, -.08, .035, .8], [.17, -.06, .03, .96]].forEach(([x, z, r, h], i) => { const a = i * 1.3; m.push([x, .004, z], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]); tint(m, () => m.ball([0, 0, 0], r, tone(C.white, h), 0, { seg: 9, rings: 3, from: -.3, sy: .5, sx: 1.25 })); m.pop(); });
    },
    schnecke(m) { // hat Zeit
      const h = hex('#e6c9a8'); for (const [z, y, r] of [[-.05, .008, .012], [-.02, .014, .018], [.015, .015, .02], [.045, .022, .018]]) m.ball([0, y, z], r, h, 0, { seg: 7, rings: 4, sz: 1.5, sy: .8 }); m.ball([0, .04, .058], .015, h, 0, { seg: 8, rings: 5 }); for (const s of [-1, 1]) { m.rod([s * .007, .048, .062], [s * .013, .072, .07], .0025, .002, h, 0, 4, false); m.ball([s * .013, .074, .07], .0045, C.dark, 0, { seg: 6, rings: 4 }); }
      tint(m, () => { m.push([0, .05, -.012], [0, 0, 1], [1, 0, 0], [0, 1, 0]).lathe([[0, -.022], [.024, -.018], [.036, 0], [.024, .018], [0, .022]], 12, C.white).pop(); }); for (const s of [-1, 1]) m.push([s * .0205, .05, -.012], [0, 0, 1], [1, 0, 0], [0, 1, 0]).torus(.013, .003, C.cream, 0, 10, 4).pop();
    },
    papierboot(m) { // jemand hat es losgeschickt
      const B = [0, .012, .13], H = [0, .012, -.13], w = .055, k = [0, .1, 0], cc = C.white; for (const s of [-1, 1]) { const S = [s * w, .05, .0], U = [0, -.012, 0], n = V.norm([s, -.35, 0]), i = V.norm([-s * .5, 1, 0]); m.tri(B, S, U, n, n, n, tone(cc, .96)); m.tri(H, S, U, n, n, n, tone(cc, .9)); m.tri(B, S, [0, .02, 0], i, i, i, tone(cc, .85)); m.tri(H, S, [0, .02, 0], i, i, i, tone(cc, .8)); const N = V.norm([s, .5, 0]); m.tri([s * .028, .024, .07], [s * .028, .024, -.07], k, N, N, N, cc); } m.push([0, .1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.rod([0, -.02, 0], [0, .035, 0], .0025, .002, C.bark, 0, 4, false); m.blatt([0, .035, 0], [0, .01, 0], [0, .022, .035], [1, 0, 0], [1, 0, 0], [1, 0, 0], C.red); m.pop();
    },
    vogelhaus(m) { m.rod([0, -.05, 0], [0, .44, 0], .014, .012, C.bark, 0, 7, false); m.box([0, .5, 0], [.13, .13, .12], C.cream, 0, .01); tint(m, () => { for (const s of [-1, 1]) { const n = V.norm([s, 1, 0]), a = [s * .095, .545, .085], b = [s * .095, .545, -.085], c = [0, .63, -.085], d = [0, .63, .085]; m.quad(a, b, c, d, n, C.white); m.quad(a, b, c, d, V.mul(n, -1), tone(C.white, .7)); } }); for (const s of [-1, 1]) { const n = [0, 0, s]; m.tri([-.065, .565, s * .06], [.065, .565, s * .06], [0, .622, s * .06], n, n, n, C.cream); } m.push([0, .51, .0605], ...I).plate(circ(.026, 12), 0, .001, C.dark).pop(); m.rod([0, .468, .06], [0, .468, .092], .005, .005, C.bark, 0, 5); m.ball([0, .492, .083], .017, C.cyan, 0, { seg: 8, rings: 5 }); m.ball([0, .512, .092], .012, C.cyan, 0, { seg: 8, rings: 5 }); m.rod([0, .511, .102], [0, .509, .113], .004, .001, C.gold, 0, 4, false); },
    sheaf(m) { const g = hex('#e8c266'); m.lathe([[.1, 0], [.045, .16], [.05, .19], [.13, .36], [0, .33]], 10, g); m.lathe([[.053, .15], [.058, .175], [.053, .2]], 10, C.red); },
    scare(m) { m.rod([0, 0, 0], [0, .5, 0], .016, .014, C.bark, 0, 6); m.rod([-.2, .38, 0], [.2, .38, 0], .014, .014, C.bark, 0, 6); m.box([0, .34, 0], [.16, .18, .07], C.red); m.box([-.13, .38, 0], [.12, .07, .06], C.red); m.box([.13, .38, 0], [.12, .07, .06], C.red); m.ball([0, .5, 0], .07, C.cream, 0, { seg: 8, rings: 6 }); m.lathe([[.12, .54], [.07, .56], [.05, .65], [0, .67]], 10, C.gold); },
    bigtree(m) { // Weltenbaum
      m.lathe([[.42, -.1], [.25, .1], [.18, .5], [.17, 1.0], [.1, 1.5]], 10, C.bark); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; m.rod([Math.cos(a) * .14, .14, Math.sin(a) * .14], [Math.cos(a) * .52, -.08, Math.sin(a) * .52], .08, .03, C.bark); m.rod([0, .95, 0], [Math.cos(a) * .55, 1.42, Math.sin(a) * .55], .07, .035, C.bark); m.rod([Math.cos(a) * .5, 1.3, Math.sin(a) * .5], [Math.cos(a) * .5, 1.02, Math.sin(a) * .5], .004, .004, C.dark, 0, 4, false); m.ball([Math.cos(a) * .5, .98, Math.sin(a) * .5], .045, C.warm, MAT.LAMP, { seg: 7, rings: 5 }); }
      m.sway = 25; tint(m, () => { [[0, 2.0, 0, .55], [.55, 1.6, .1, .4], [-.5, 1.65, .25, .42], [.1, 1.6, -.58, .4], [.12, 1.55, .58, .36], [-.42, 1.62, -.38, .36], [.3, 2.05, -.2, .36]].forEach((b, i) => m.ball(b.slice(0, 3), b[3], tone(C.white, .84 + (i % 3) * .08), 0, { seg: 12, rings: 8, sy: .84 })); }); m.sway = 0; m.push([0, .34, .185], [1, 0, 0], [0, 1, 0], [0, 0, 1]).frame(archShape(.2, .32, -.2), archShape(.14, .27, -.2), -.04, .03, C.plank).plate(archShape(.145, .275, -.2), -.04, .012, C.red).pop(); m.rod([0, .4, .2], [0, .42, .28], .008, .008, C.dark, 0, 4); m.ball([0, .4, .29], .03, C.warm, MAT.LAMP);
    },
    geode(m) { tint(m, () => { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? .12 + i * .035 : 0, h = i ? .85 - i * .055 : 1.5, tl = Math.min(.6, r * 1.1), w = i ? .1 : .17; const Y = V.norm([Math.cos(a) * tl, 1, Math.sin(a) * tl]), X = V.tangent([1, 0, 0], Y); m.push([Math.cos(a) * r, -.05, Math.sin(a) * r], X, Y, V.cross(X, Y)).lathe([[w * .75, 0], [w, h * .72], [0, h]], 6, tone(C.white, .8 + (i % 3) * .1), MAT.GLOW, { flat: true }).pop(); } }); },
    stump(m) { m.lathe([[.17, -.05], [.135, 0], [.113, .05], [.104, .1], [.106, .135], [.097, .142]], 20, C.bark); m.lathe([[.097, .142], [.07, .143], [.063, .143], [.036, .1435], [.03, .1435], [0, .144]], 20, [C.plank, tone(C.plank, .82), hex('#e2bd98'), tone(C.plank, .82), hex('#e2bd98')]); },
    topiary(m) { m.lathe([[.09, -.03], [.12, .12], [.09, .13], [0, .125]], 14, [C.stone, C.stone, C.soil]); m.rod([0, .1, 0], [0, .25, 0], .018, .018, C.bark); m.lathe([[.125, .1], [.135, .115], [.125, .13]], 14, tone(C.stone, 1.08)); m.krone([[0, .33, 0, .12]], C.green2, { seg: 16, rings: 10, sy: 1 }).krone([[0, .5, 0, .075]], C.green2, { seg: 13, rings: 8, sy: 1 }); },
    startor(m) { m.box([0, .04, 0], [.66, .1, .22], C.stone, 0, .02); m.push([0, .48, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]).torus(.38, .055, C.stone, 0, 40, 10).torus(.385, .02, C.cyan, MAT.LAMP, 40, 6); m.lathe([[.34, -.012], [.2, -.03], [0, -.012]].reverse(), 20, hex('#8f7cf0'), MAT.GLOW); m.lathe([[.34, .012], [.2, .03], [0, .012]], 20, hex('#8f7cf0'), MAT.GLOW).pop(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5; m.ball([Math.cos(a) * .4, .48 + Math.sin(a) * .4, .05], .032, C.gold, MAT.LAMP, { seg: 6, rings: 4 }); } },
  });
  SM.PROP_NAMES.push(...['sails', 'rotor', 'wheel', 'ferris', 'carousel', 'swing', 'beam', 'tram', 'wagon', 'duck', 'whale', 'sheep', 'dragon', 'parasol', 'hive', 'fountain', 'statue', 'maypole', 'signpost', 'halt', 'wheat', 'sheaf', 'scare', 'bigtree', 'geode', 'stump', 'topiary', 'startor', 'glocke', 'tulpe', 'sonnenhut', 'leuchtkelch', 'kiesel', 'schnecke', 'papierboot', 'vogelhaus'].filter(n => !SM.PROP_NAMES.includes(n)));
}

/* ================= Nahformen ================= */
/* Feine Fassungen der kleinen Dinge. Gezeichnet werden sie nur dicht vor der Kamera (siehe SM.NAH), Umriss und Maße gleichen der sparsamen Form. */
{
  const EX = [1, 0, 0], EY = [0, 1, 0], EZ = [0, 0, 1], I = [EX, EY, EZ], um = a => [Math.cos(a), 0, Math.sin(a)];
  /** Gewölbte Fläche f(u, v) mit u, v von 0 bis 1. Die Normalen zeigen von mid weg; innen: zusätzlich die Rückseite in dieser Farbe */
  const mantel = (m, f, nu, nv, col, { mat = 0, mid = [0, 0, 0], innen = 0, dreh = 1 } = {}) => {
    const e = .004, K = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => { const u = i / nu, v = j / nv, w = clamp(v, .012, .988), p = f(u, v); let n = V.cross(V.sub(f(u, w + e), f(u, w - e)), V.sub(f(u + e, w), f(u - e, w))); n = V.norm(n); if (V.dot(n, V.sub(p, mid)) * dreh < 0) n = V.mul(n, -1); return [p, n]; })), F = typeof col === 'function' ? col : () => col;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = K[i][j], b = K[i + 1][j], c = K[i + 1][j + 1], d = K[i][j + 1], q = F((i + .5) / nu, (j + .5) / nv); m.tri(a[0], b[0], c[0], a[1], b[1], c[1], q, mat); m.tri(a[0], c[0], d[0], a[1], c[1], d[1], q, mat); if (innen) { const N = [a, b, c, d].map(x => V.mul(x[1], -1)); m.tri(a[0], b[0], c[0], N[0], N[1], N[2], innen, mat); m.tri(a[0], c[0], d[0], N[0], N[2], N[3], innen, mat); } }
  };
  /** Polster: Quader mit weich gerundeten Kanten; e klein = eckiger */
  const polster = (m, c, [w, h, t], col, { e = .5, seg = 16, ringe = 8, mat = 0 } = {}) => { const g = x => Math.sign(x) * Math.abs(x) ** e; mantel(m, (u, v) => { const a = TAU * (u + .5 / seg), b = Math.PI * (v - .5), q = g(Math.cos(b)); return [c[0] + g(Math.cos(a)) * q * w / 2, c[1] + g(Math.sin(b)) * h / 2, c[2] + g(Math.sin(a)) * q * t / 2]; }, seg, ringe, col, { mid: c, mat }); };
  /** Stiele wie `stiele` in props.js, nur gebogen, mit gefaltetem Blatt */
  const halme = (m, L, bluete, gruen = C.green2) => L.forEach(([x, z, h], i) => {
    const a = i * 2.2 + .6, q = [x * 1.15, h, z * 1.15], d = um(a), s = [-d[2], 0, d[0]], P = [[x, -.1, z], [x, .03, z], [x * 1.01, h * .45, z * 1.01], [x * 1.05, h * .78, z * 1.05], q]; m.sway = 0; m.schlauch(P.slice(0, 2), [.009, .008], gruen, 0, 7); m.sway = 60; m.schlauch(P.slice(1), [.008, .0065, .006, .0065], gruen, 0, 6);
    const B = t => [.074 * t, .035 + .075 * Math.sin(t * 2.1) - .012 * t], w = t => .017 * Math.sin(Math.PI * Math.min(1, t * .92 + .08) ** .8), R = (t, k) => { const [r, y] = B(t); return [x + d[0] * r + s[0] * w(t) * k, y + Math.abs(k) * .006, z + d[2] * r + s[2] * w(t) * k]; };
    for (let j = 0; j < 5; j++) for (const k of [-1, 1]) { const t = j / 5, r = (j + 1) / 5, n = V.norm([-s[0] * k * .35 - d[0] * (r - .4) * -.6, 1, -s[2] * k * .35 - d[2] * (r - .4) * -.6]), c0 = tone(gruen, 1 + t * .25), c1 = tone(gruen, 1 + r * .25), A = R(t, 0), D = R(r, 0), E = R(r, k), F = R(t, k); m.blatt(A, D, E, n, n, n, c0, 0, c1, c1); m.blatt(A, E, F, n, n, n, c0, 0, c1, c0); }
    m.push(q, d, EY, s); bluete(i); m.pop(); m.sway = 0;
  });
  /** Kranz aus n runden Blütenblättern vom Kelch r0 zur Spitze r1; steil: Verlauf der Höhe von y0 nach y1 */
  const kranz = (m, n, r0, r1, w, y0, y1, col, { mat = 0, da = 0, bogen = .008, teile = 5, spitz = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a = TAU * i / n + da, d = um(a), s = [-d[2], 0, d[0]], b = t => w * (spitz ? Math.sin(Math.PI * Math.min(1, t * .85 + .15)) : Math.min(1, .35 + t * 1.3) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .55) / .45) ** 2))), p = (t, k) => { const r = mix(r0, r1, t); return V.add(V.add(V.mul(d, r), V.mul(s, b(t) * k)), [0, mix(y0, y1, t * t * .5 + t * .5) + bogen * Math.sin(Math.PI * t) - Math.abs(k) * bogen * .5, 0]); };
      for (let j = 0; j < teile; j++) for (const k of [-1, 1]) { const t = j / teile, r = (j + 1) / teile, st = (y1 - y0) / (r1 - r0), n0 = V.norm([-d[0] * st + s[0] * k * .3, 1, -d[2] * st + s[2] * k * .3]), nm = V.norm([-d[0] * st, 1, -d[2] * st]), c0 = tone(col, .84 + t * .2), c1 = tone(col, .84 + r * .2); const A = p(t, 0), D = p(r, 0), E = p(r, k), F = p(t, k); m.blatt(A, D, E, nm, nm, n0, c0, mat, c1, c1); m.blatt(A, E, F, nm, n0, n0, c0, mat, c1, c0); }
    }
  };
  const kelch = m => m.lathe([[.0065, -.012], [.013, -.002], [.009, .006]], 6, C.green2);
  Object.assign(SM.NAH, {
    tuft(m) { tint(m, () => { for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = .015 + (i % 4) * .016, h = i < 7 ? .09 + hash(i, 3) * .1 : .06 + hash(i, 5) * .05, d = um(a), s = [-d[2], 0, d[0]], b = .06 + (i % 2) * .025, w = t => .0125 * Math.min(1, .45 + t * 2) * (1 - t * t), P = (t, k) => [d[0] * (r + b * t * t) + s[0] * k * w(t), h * t * (1 - .12 * t * t) - (t ? 0 : .09), d[2] * (r + b * t * t) + s[2] * k * w(t)], n = k => V.norm([d[0] * .35 + s[0] * k * .4, 1, d[2] * .35 + s[2] * k * .4]), F = t => tone(C.white, mix(.7, .92 + (i % 3) * .07, t)), T = [0, .3, .58, .82, 1];
      for (let j = 0; j < 4; j++) { const [t, u] = [T[j], T[j + 1]], A = P(t, 1), B = P(t, -1), D = P(u, 1), E = P(u, -1); m.blatt(A, D, E, n(1), n(1), n(-1), F(t), 0, F(u), F(u)); if (j < 4) m.blatt(A, E, B, n(1), n(-1), n(-1), F(t), 0, F(u), F(t)); }
    } }); },
    flower(m) { halme(m, [[.07, 0, .13], [-.041, .057, .165], [-.021, -.067, .2]], i => { kelch(m); tint(m, () => kranz(m, 8, .008, .051, .0135, .005, .003, C.white, { da: i, teile: 3 })); m.ball([0, .004, 0], .0175, C.gold, 0, { seg: 10, rings: 3, from: 0, sy: .7 }); }); },
    sonnenhut(m) { halme(m, [[.06, 0, .2], [-.05, .045, .25]], i => { kelch(m); tint(m, () => kranz(m, 11, .014, .063, .011, .006, -.014, C.white, { da: i, bogen: .009, teile: 3 })); m.lathe(weich([[.024, .001], [.0225, .014], [.013, .026], [0, .0295]], 3), 14, hex('#8a4f3c')); for (let k = 0; k < 16; k++) { const a = k * 2.4, r = Math.sqrt((k + .5) / 16) * .02; m.ball([Math.cos(a) * r, .029 - r * r * 34, Math.sin(a) * r], .0032, hex('#c9774d'), 0, { seg: 5, rings: 2, from: 0 }); } }); },
    leuchtkelch(m) { halme(m, [[.06, 0, .15], [-.035, .055, .19], [-.02, -.06, .125]], i => { tint(m, () => { kranz(m, 5, .005, .044, .0135, 0, .034, C.white, { mat: MAT.GLOW, da: i, bogen: -.006, spitz: 1 }); kranz(m, 5, .004, .026, .009, .002, .034, tone(C.white, 1.05), { mat: MAT.GLOW, da: i + .63, bogen: -.004, spitz: 1, teile: 4 }); }); m.ball([0, .02, 0], .011, C.cream, MAT.GLOW, { seg: 12, rings: 7 }); }, hex('#3d7f86')); },
    tulpe(m) { halme(m, [[.065, 0, .14], [-.045, .05, .18], [-.02, -.065, .16]], () => tint(m, () => { for (const [von, k] of [[0, 1], [Math.PI / 3, .92]]) mantel(m, (u, v) => { const a = TAU * u, z = Math.abs(Math.cos(1.5 * a)) ** .8, r = (.0055 + .0225 * Math.sin(Math.min(1, v * 1.12 + .02) * 2.35)) * k * (1 + .05 * z); return [Math.cos(a + von) * r, -.004 + v * (.048 + .024 * z), Math.sin(a + von) * r]; }, 18, 4, (u, v) => tone(C.white, .86 + v * .18), { mid: [0, .02, 0], innen: tone(C.white, .7) }); })); },
    glocke(m) { halme(m, [[.06, 0, .17], [-.04, .05, .21]], () => { m.ball([0, .002, 0], .008, C.green2, 0, { seg: 8, rings: 5 }); for (let k = 0; k < 3; k++) {
      const a = k * 2.1, l = .028 + k * .006, x = Math.cos(a) * l, z = Math.sin(a) * l, y = -k * .038; m.schlauch([[0, y - .012, 0], [x * .45, y + .006, z * .45], [x * .85, y + .009, z * .85], [x, y - .002, z]], [.0035, .003, .0028, .003], C.green2, 0, 6);
      m.push([x, y, z], ...I).lathe([[.011, -.008], [.008, 0], [0, .003]], 8, C.green2); tint(m, () => mantel(m, (u, v) => { const b = TAU * u, t = v, r = .019 * Math.sqrt(Math.min(1, t * 2.6)) + .011 * Math.max(0, t - .55) / .45 * (1 + .12 * Math.cos(5 * b)); return [Math.cos(b) * r, -.043 * t - (t > .8 ? .005 * Math.cos(5 * b) * (t - .8) * 5 : 0), Math.sin(b) * r]; }, 15, 4, (u, v) => tone(C.white, 1.04 - v * .1), { mid: [0, -.018, 0], innen: tone(C.white, .7) })); m.rod([0, -.01, 0], [0, -.038, 0], .0018, .0018, C.cream, 0, 5, false).ball([0, -.039, 0], .0045, C.cream, 0, { seg: 5, rings: 3 }).pop(); } }); },
    lily(m) {
      mantel(m, (u, v) => { const a = .32 + (TAU - .54) * u, r = .131 * v * (1 - .1 * Math.max(0, 1 - Math.min(u, 1 - u) * 14) ** 2); return [Math.cos(a) * r, .014 + .007 * v ** 6 + .002 * Math.sin(a * 5) * v, Math.sin(a) * r]; }, 30, 4, (u, v) => tone(C.green, (Math.floor(u * 30) % 3 ? 1 : .93) + v * .05), { mid: [0, -1, 0], innen: tone(C.green, .7) });
      tint(m, () => { kranz(m, 8, .006, .062, .015, .02, .048, C.white, { bogen: -.006, spitz: 1 }); kranz(m, 7, .006, .043, .013, .022, .072, tone(C.white, 1.04), { da: .4, bogen: -.006, spitz: 1 }); }); m.ball([0, .036, 0], .016, C.gold, 0, { seg: 12, rings: 6 });
    },
    slab(m) { tint(m, () => { const q = i => .14 + hash((i % 9 + 9) % 9, 9) * .028, R = u => { const x = u * 9, i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t); return mix(q(i), q(i + 1), s) * .985; }, H = [[1, -.08, .74], [1.01, .004, .8], [.985, .018, .96], [.94, .0265, 1.05], [.86, .029, 1.02], [0, .03, 1]], f = (u, v) => { const x = v * 5, i = Math.min(4, Math.floor(x)), t = x - i, r = mix(H[i][0], H[i + 1][0], t) * R((u + 1) % 1), a = TAU * u; return [Math.cos(a) * r, mix(H[i][1], H[i + 1][1], t), Math.sin(a) * r]; }; mantel(m, f, 30, 5, (u, v) => tone(C.white, H[Math.min(5, Math.floor(v * 5) + 1)][2] * (.985 + .03 * hash(Math.floor(u * 30), 4))), { mid: [0, -.05, 0] }); }); },
    kiesel(m) { [[0, 0, .07, 1], [.12, .03, .05, .86], [-.1, .05, .055, .92], [.05, -.1, .045, 1.05], [-.07, -.08, .035, .8], [.17, -.06, .03, .96], [.09, .11, .018, .9], [-.16, -.01, .02, 1.02], [-.01, .1, .014, .8]].forEach(([x, z, r, h], i) => { const a = i * 1.3; m.push([x, .004, z], um(a), EY, [-Math.sin(a), 0, Math.cos(a)]); tint(m, () => mantel(m, (u, v) => { const b = TAU * u, t = mix(-.3, Math.PI / 2, v), k = r * (1 + .07 * Math.sin(b * 2 + i) + .04 * Math.sin(b * 3 + i * 2)); return [Math.cos(b) * Math.cos(t) * k * 1.25, Math.sin(t) * r * .5, Math.sin(b) * Math.cos(t) * k]; }, i < 6 ? 18 : 9, i < 6 ? 6 : 3, (u, v) => tone(C.white, h * (.9 + v * .13)))); m.pop(); }); },
    lantern(m) {
      m.lathe(weich([[.08, -.05], [.079, .015], [.052, .035], [.045, .06], [.022, .085], [.0165, .14], [.016, .3], [.016, .53], [.03, .55], [.056, .572], [.069, .588], [.062, .6], [0, .602]], 2), 18, C.dark); for (const [y, r] of [[.312, .021], [.066, .044], [.548, .025]]) m.push([0, y, 0], ...I).torus(r, .007, C.gold, MAT.METAL, 18, 7).pop();
      m.lathe(weich([[.042, .6], [.058, .625], [.064, .655], [.056, .685], [.04, .708]], 3), 20, C.warm, MAT.LAMP); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .4, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; m.schlauch([p(.06, .59), p(.071, .622), p(.076, .655), p(.073, .69), p(.066, .715)], [.0045, .0045, .0045, .0045, .0045], C.dark, 0, 6); } m.push([0, .655, 0], ...I).torus(.075, .004, C.dark, 0, 24, 5).pop();
      m.lathe([[0, .706], [.086, .705], [.094, .709], [.094, .717]].concat(weich([[.09, .721], [.058, .745], [.026, .765], [.015, .778]], 3)), 24, C.dark); m.ball([0, .79, 0], .015, C.gold, MAT.METAL, { seg: 12, rings: 7 });
    },
    laundry(m) {
      for (const x of [-.36, .36]) { m.push([x, -.03, 0], ...I).lathe(weich([[.024, -.02], [.0185, .04], [.0165, .3], [.0145, .585], [0, .592]], 1), 12, C.bark).pop(); m.ball([x, .565, 0], .023, tone(C.bark, 1.15), 0, { seg: 12, rings: 7 }); }
      m.schlauch([-1, -.55, 0, .55, 1].map(t => [t * .36, .527 - .012 * (1 - t * t), 0]), [.0045, .0045, .0045, .0045, .0045], C.cream, 0, 6); m.sway = 70;
      const klammer = x => { m.box([x, .516, 0], [.011, .036, .016], C.plank, 0, .003); }, anzug = (x, c) => {
        const d = tone(c, .84); polster(m, [x, .41, 0], [.128, .165, .052], c, { e: .55 }); for (const s of [-1, 1]) {
          m.schlauch([[x + s * .03, .35, 0], [x + s * .033, .3, 0], [x + s * .036, .24, .002]], [.027, .025, .023], c, 0, 12); m.push([x + s * .036, .24, .002], ...I).torus(.021, .0065, d, 0, 14, 6).pop(); m.ball([x + s * .037, .223, .009], .024, d, 0, { seg: 12, rings: 7, sy: .7, sz: 1.25 });
          m.schlauch([[x + s * .045, .462, 0], [x + s * .08, .452, 0], [x + s * .112, .424, .002]], [.025, .023, .021], c, 0, 12); m.push([x + s * .112, .424, .002], [s * .66, .75, 0], [s * .75, -.66, 0], EZ).torus(.019, .006, d, 0, 14, 6).ball([0, .012, 0], .019, d, 0, { seg: 10, rings: 6 }).pop(); klammer(x + s * .034); }
        m.push([x, .487, 0], ...I).torus(.032, .009, C.steel, MAT.METAL, 18, 7).pop(); polster(m, [x, .405, .025], [.052, .038, .016], C.gold, { seg: 12, ringe: 6 }); m.ball([x - .012, .407, .033], .005, C.red, 0, { seg: 7, rings: 4 }); m.ball([x + .012, .407, .033], .005, C.cyan, 0, { seg: 7, rings: 4 });
        m.push([x, .345, 0], ...I).lathe([[.061, -.008], [.063, 0], [.061, .008]], 18, d, 0, { sz: .42 }).pop(); };
      anzug(-.17, C.cream); anzug(.13, C.pink); klammer(.29); m.schlauch([[.29, .512, 0], [.29, .47, 0], [.29, .442, .003], [.296, .425, .012], [.308, .418, .026]], [.02, .021, .022, .021, .014], C.cyan, 0, 12); m.ball([.309, .418, .027], .0145, C.cyan, 0, { seg: 10, rings: 6 }); for (const y of [.497, .482]) m.push([.29, y, 0], ...I).torus(.0195, .0035, C.cream, 0, 14, 5).pop(); m.sway = 0;
    },
    signpost(m) {
      m.lathe(weich([[.024, -.05], [.02, .02], [.0185, .3], [.017, .55]], 1), 14, C.bark); m.ball([0, .565, 0], .024, C.gold, 0, { seg: 12, rings: 7 });
      [[.4, .3], [.48, 2.2], [.32, 4.1]].forEach(([y, a], i) => { const c = [C.plank, C.cream, C.gold][i], tief = tone(c, .82); m.push([0, y, 0], [Math.cos(a), 0, Math.sin(a)], EY, [-Math.sin(a), 0, Math.cos(a)]); const S = [[-.055, -.026], [-.049, -.032], [.19, -.032], [.2, -.03], [.246, -.006], [.249, 0], [.246, .006], [.2, .03], [.19, .032], [-.049, .032], [-.055, .026]]; m.push([0, 0, .029], ...I).scheibe(S, .009, c, 0, tief).pop(); for (const [x, w] of [[.035, .05], [.105, .06], [.16, .025]]) for (const z of [.0385, .0195]) m.box([x, 0, z], [w, .012, .002], tone(C.dark, 1.3), 0, .0008); m.ball([0, 0, .039], .006, C.dark, 0, { seg: 8, rings: 4 }); m.pop(); });
    },
    vogelhaus(m) {
      m.rod([0, -.05, 0], [0, .44, 0], .0145, .0125, C.bark, 0, 12, false); m.lathe([[.0125, .41], [.035, .432], [.035, .44]], 12, C.bark); m.plate([[-.066, .436], [.066, .436], [.066, .56], [0, .622], [-.066, .56]].map(([x, y]) => [x, y]), -.06, .06, C.cream); m.push([0, 0, 0], [-1, 0, 0], EY, [0, 0, -1]).plate([[-.066, .436], [.066, .436], [.066, .56], [0, .622], [-.066, .56]], .06, .06, C.cream).pop(); polster(m, [0, .437, 0], [.15, .018, .14], C.plank, { e: .3 });
      tint(m, () => { for (const s of [-1, 1]) { const Y = V.norm([s * .75, 1, 0]), X = [s * Y[1], -s * Y[0], 0]; m.push([s * .047, .595, 0], X, Y, V.cross(X, Y)); polster(m, [0, 0, 0], [.135, .016, .178], C.white, { e: .22, seg: 20, ringe: 6 }); m.pop(); } m.rod([0, .637, -.088], [0, .637, .088], .009, .009, tone(C.white, .9), 0, 10); });
      m.push([0, .52, .0605], ...I).plate(circ(.026, 18), 0, .001, C.dark).pop(); m.push([0, .52, .061], EX, [0, 0, 1], [0, -1, 0]).torus(.027, .005, C.plank, 0, 20, 7).pop(); m.rod([0, .468, .06], [0, .468, .096], .005, .005, C.bark, 0, 8);
      m.ball([0, .492, .083], .0175, C.cyan, 0, { seg: 14, rings: 9 }); m.ball([0, .49, .087], .0145, C.cream, 0, { seg: 12, rings: 7 }); m.ball([0, .512, .092], .0128, C.cyan, 0, { seg: 14, rings: 8 }); m.rod([0, .511, .102], [0, .5095, .114], .004, .001, C.gold, 0, 7, false); for (const s of [-1, 1]) { m.ball([s * .0075, .515, .1015], .0022, C.dark, 0, { seg: 7, rings: 4 }); m.push([s * .0165, .493, .08], EX, EY, EZ).ball([0, 0, 0], .012, tone(C.cyan, .82), 0, { seg: 9, rings: 5, sx: .35, sy: .75 }).pop(); } m.schlauch([[0, .486, .07], [0, .488, .056]], [.007, .009], tone(C.cyan, .82), 0, 7);
    },
    parasol(m) {
      m.rod([0, 0, 0], [0, .73, 0], .014, .012, C.bark, 0, 12); m.ball([0, .745, 0], .018, C.gold, 0, { seg: 12, rings: 7 }); const F = u => Math.floor(((u % 1) + 1) % 1 * 12) % 2 ? C.cream : C.red;
      mantel(m, (u, v) => { const a = TAU * u, b = Math.abs(Math.sin(a * 6)), r = .375 * Math.sin(Math.min(1, v * 1.08) * Math.PI / 2) ** .92; return [Math.cos(a) * r * (1 - .02 * (1 - b)), v < .84 ? .74 - .16 * (v / .84) ** 1.5 : .58 - (v - .84) / .16 * (.045 + .02 * b), Math.sin(a) * r * (1 - .02 * (1 - b))]; }, 72, 8, u => F(u), { mid: [0, .3, 0], innen: hex('#c9a79f') });
      for (let i = 0; i < 6; i++) { const a = TAU * i / 6; m.rod([0, .53, 0], [Math.cos(a) * .2, .672, Math.sin(a) * .2], .0035, .0035, C.bark, 0, 5, false); } m.lathe([[.018, .515], [.018, .54]], 12, C.bark);
      m.lathe(weich([[.105, -.1], [.1, 0], [.085, .02], [.035, .06], [.022, .2], [.028, .326]], 2), 18, C.cream); m.lathe([[.03, .322], [.16, .327], [.172, .336], [.172, .347], [.164, .354], [0, .355]], 28, C.cream); for (const [x, z, c] of [[.08, .05, C.cyan], [-.07, -.07, C.pink]]) { m.push([x, .355, z], ...I).lathe([[.012, 0], [.018, .008], [.019, .03], [.015, .031], [.014, .022], [0, .022]], 12, c).pop(); }
      for (const s of [-1, 1]) { m.push([s * .27, 0, 0], ...I).lathe([[.043, -.1], [.04, 0], [.036, .01], [.014, .02], [.0135, .125], [.03, .132]], 14, C.bark).lathe([[.02, .128], [.056, .13], [.063, .137], [.062, .148], [.052, .154], [0, .156]], 18, C.plank).pop(); }
    },
    halt: m => P0.halt(m, true),
    sheep: m => P0.sheep(m, true),
  });
  const P0 = SM.props;
  Object.assign(P0, {
    /** Haltestelle: Bahnsteig, Bank auf Beinen, geschwungenes Dach, Schild mit Mond */
    halt(m, nah) {
      const k = nah ? 1 : 0, bogen = (r, i) => { const t = i / (nah ? 14 : 5), z = mix(-.2, .19, t); return [.655 + .035 * Math.sin(t * Math.PI * .85) - .02 * t + r, z]; }; if (nah) { polster(m, [0, .05, 0], [.88, .14, .28], C.stone, { e: .16, seg: 32, ringe: 10 }); m.box([0, .1195, .1], [.82, .006, .035], C.gold, 0, .002); } else { m.box([0, .05, 0], [.86, .14, .26], C.stone, 0, .015); m.quad([-.41, .1215, .085], [.41, .1215, .085], [.41, .1215, .117], [-.41, .1215, .117], EY, C.gold); }
      for (const x of [-.3, .3]) { m.rod([x, .1, -.08], [x, .67, -.08], .018, .016, C.dark, 0, nah ? 14 : 6, false); if (nah) { m.push([x, .12, -.08], ...I).lathe([[.036, 0], [.034, .012], [.018, .022]], 14, C.dark).pop(); m.schlauch([[x, .56, -.08], [x, .62, -.03], [x, .675, .05]], [.009, .009, .008], C.dark, 0, 8); } }
      const n = nah ? 14 : 5, w = .43; for (let i = 0; i < n; i++) { const [y, z] = bogen(0, i), [u, v] = bogen(0, i + 1), N = V.norm([0, v - z, y - u]), c = nah && (i === n - 1 || !i) ? C.cream : C.red; m.quad([-w, y + .018, z], [w, y + .018, z], [w, u + .018, v], [-w, u + .018, v], N, c); m.quad([-w, y, z], [w, y, z], [w, u, v], [-w, u, v], V.mul(N, -1), tone(C.red, .8)); for (const s of [-1, 1]) m.quad([s * w, y, z], [s * w, y + .018, z], [s * w, u + .018, v], [s * w, u, v], [s, 0, 0], C.cream); }
      for (const i of [0, n]) { const [y, z] = bogen(0, i), s = i ? 1 : -1; m.quad([-w, y, z], [w, y, z], [w, y + .018, z], [-w, y + .018, z], [0, 0, s], C.cream); if (nah) m.rod([-w, y + .009, z], [w, y + .009, z], .0125, .0125, C.cream, 0, 10); }
      if (nah) { for (const z of [-.085, -.05]) m.box([0, .222, z], [.34, .018, .028], C.plank, 0, .006); m.box([0, .285, -.103], [.34, .034, .014], C.plank, 0, .005); for (const x of [-.12, .12]) m.schlauch([[x, .11, -.045], [x, .208, -.05], [x, .21, -.095], [x, .29, -.112]], [.008, .008, .008, .007], C.dark, 0, 8); } else { m.box([0, .22, -.07], [.32, .025, .09], C.plank); for (const x of [-.12, .12]) m.rod([x, .11, -.07], [x, .21, -.07], .01, .01, C.dark, 0, 4, false); }
      const s = nah ? 26 : 9; m.push([0, .53, -.06], ...I).scheibe(circ(.062, s), .009, C.cream, 0, C.dark); for (const z of [1, -1]) { m.push([0, 0, 0], [z, 0, 0], EY, [0, 0, z]).plate(circ(.05, s), .0095, .0105, hex('#3a4f8f')); m.plate(circ(.035, s), .011, .0115, C.gold).plate(circ(.029, s, .014, .006), .012, .0125, hex('#3a4f8f')); m.pop(); } m.pop(); m.rod([0, .59, -.06], [0, .672, -.06], .006, .006, C.dark, 0, nah ? 8 : 4, false);
      m.rod([.36, .59, .02], [.36, .68, .02], .004, .004, C.dark, 0, nah ? 6 : 3, false); m.ball([.36, .56, .02], .035, C.warm, MAT.LAMP, { seg: nah ? 16 : 7, rings: nah ? 10 : 4 }); if (nah) m.push([.36, .582, .02], ...I).lathe([[.036, 0], [.03, .012], [.01, .02], [0, .021]], 14, C.dark).pop();
    },
  });
}
/** bewegte Dinge, die life.js in jedem Bild neu setzt */
SM.MOVING = ['mossling', 'ship', 'cloud', 'aster', 'spark', 'heart', 'sails', 'rotor', 'wheel', 'ferris', 'carousel', 'swing', 'beam', 'tram', 'wagon', 'duck', 'whale'];

/** Halbe Breite der Dinge am Boden, damit sie Türen und Wege nicht verstellen */
const BREIT = { tree: .07, pine: .1, shroom: .12, bush: .16, rock: .2, crystal: .18, lantern: .05, bench: .15, laundry: .2, scope: .13, parasol: .3, hive: .13, statue: .2, signpost: .06, topiary: .11, sheep: .15, scare: .06, stump: .11, veg: .27, halt: .16, flower: .06, glocke: .06, tulpe: .06, sonnenhut: .06, leuchtkelch: .06, tuft: .03, wheat: .02, sheaf: .06, flag: .03, vogelhaus: .04, schnecke: .04 };
/** Blumen je Mond, die erste wächst überall */
const BLUMEN = [['flower', 'glocke', 'tulpe'], ['flower', 'sonnenhut', 'tulpe'], ['flower', 'glocke', 'glocke'], ['flower', 'leuchtkelch', 'leuchtkelch']];

Object.assign(SM.Colony.prototype, {
  /* ================= Wege ================= */
  edgeDir(c, k) { const o = this.p.cells[c]; return V.norm(V.add(o.corners[k], o.corners[(k + 1) % o.n])); },
  /** Steht in dieser Mauer ein Tor? Dann liegen Wege auf beiden Seiten. */
  wallGate(c) { if (this.path[c] !== 5 || this.gf(c)) return 0; const o = this.p.cells[c], h = Math.floor(o.n / 2), ok = k => { const q = o.nb[k % o.n]; return this.way(q) && this.path[q] !== 3; }; for (let k = 0; k < o.n; k++) if (ok(k) && ok(k + h)) return k + 1; return 0; },
  links(c) {
    const o = this.p.cells[c], t = this.path[c], out = [];
    o.nb.forEach((q, k) => {
      const b = this.path[q], near = Math.abs(this.base(q) - o.alt) <= 1; let on;
      if (t === 5) on = b === 5 || !!this.gf(q); else if (t === 3) on = b === 3 && near;
      else { on = this.way(q) && b !== 3 && (near || (t === 4 && b === 4)); if (!on && b === 5) { const g = this.wallGate(q); if (g) { const nb = this.p.cells[q].nb; on = nb[g - 1] === c || nb[(g - 1 + Math.floor(nb.length / 2)) % nb.length] === c; } } if (!on && near && !this.gf(c) && this.gf(q)) on = this.doors(q).some(j => this.p.cells[q].nb[j] === c); }
      if (on) out.push(k);
    }); return out;
  },
  plaza(c) { return (this.path[c] === 1 || this.path[c] === 2) && !this.gf(c) && !this.pond(c) && this.p.cells[c].nb.filter(q => (this.path[q] === 1 || this.path[q] === 2) && !this.gf(q) && this.base(q) === this.base(c)).length >= 4; },
  wayStyle(c) {
    const o = this.p.cells[c], t = this.path[c]; if (t !== 1) return ['', '', 'allee', 'gleis', 'stern', 'mauer'][t]; if (o.pond) return 'steg'; if (this.plaza(c)) return 'platz';
    if (o.nb.filter(q => this.gf(q)).length >= 2 || this.gf(c)) return 'gasse'; if (o.nb.some(q => this.feat[q] === 1)) return 'wald'; return 'stein';
  },
  /** Punkte einer Wegkurve: von Kante a nach Kante b, -1 ist die Mitte */
  course(c, a, b, n = 8, over = 0) {
    const o = this.p.cells[c], A = a < 0 ? o.dir : this.edgeDir(c, a), B = b < 0 ? o.dir : this.edgeDir(c, b), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, d = a < 0 || b < 0 ? V.lerp(A, B, t) : V.add(V.add(V.mul(A, (1 - t) ** 2), V.mul(o.dir, 2 * t * (1 - t))), V.mul(B, t * t)); pts.push({ d: V.norm(d) }); }
    if (over) for (const [k, at] of [[a, 0], [b, 1]]) if (k >= 0 && over(k)) { const E = this.edgeDir(c, k), q = { d: V.norm(V.mad(E, V.sub(E, o.dir), .2)) }; at ? pts.push(q) : pts.unshift(q); }
    pts.forEach((q, i) => { const T = V.sub((pts[i + 1] || q).d, (pts[i - 1] || q).d); q.s = V.norm(V.cross(q.d, T)); const k = i === 0 ? a : i === pts.length - 1 ? b : -1; if (k >= 0) { const e = V.tangent(V.sub(o.corners[(k + 1) % o.n], o.corners[k]), q.d); q.s = V.dot(e, q.s) < 0 ? V.mul(e, -1) : e; } q.h = this.p.deck(q.d, c); });
    return pts;
  },
  /** Punkt neben der Kurve */
  off(q, x, lift = 0) { const R = this.p.R, d = V.norm(V.mad(q.d, q.s, x / R)); return V.mul(d, R + q.h + lift); },
  ribbon(m, pts, bands, drop = .1) {
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], up = a.d;
      bands.forEach(([x0, x1, lift, farbe, mat = 0]) => { const col = mat ? farbe : tone(farbe, .96 + (i % 2) * .07); const A = this.off(a, x0, lift), B = this.off(a, x1, lift), D = this.off(b, x1, lift), E = this.off(b, x0, lift); m.quad(A, B, D, E, V.norm(V.cross(V.sub(E, A), V.sub(B, A))).map((v, _, n) => V.dot(n, up) < 0 ? -v : v), col, mat); });
      for (const [x, s, l, col] of [[bands[0][0], -1, bands[0][2], bands[0][3]], [bands[bands.length - 1][1], 1, bands[bands.length - 1][2], bands[bands.length - 1][3]]]) m.quad(this.off(a, x, l), this.off(b, x, l), this.off(b, x, l - drop), this.off(a, x, l - drop), V.norm(V.mad(up, a.s, s * .7)), tone(col, .86));
    }
    const [x0, x1, l, col, mat] = bands[0]; if (bands.length === 1 && !mat) for (const [q, z] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) if (q && z) m.quad(this.off(q, x0, l), this.off(q, x1, l), this.off(q, x1, l - drop), this.off(q, x0, l - drop), V.tangent(V.sub(q.d, z.d), q.d), tone(col, .9)); // Stirnfläche des Randsteins
  },
  /** Eckstein: schließt Stöße und Enden der Randsteine. p liegt auf der Oberkante */
  eckstein(m, p, col) { const Y = V.norm(p), X = V.tangent(Math.abs(Y[1]) < .9 ? [0, 1, 0] : [1, 0, 0], Y); m.push(p, X, Y, V.cross(X, Y)).lathe([[.043, -.15], [.043, .006], [.034, .015], [0, .016]], 10, tone(col, 1.03)).pop(); },
  /** Pfosten am Fuß einer Treppe, dort beginnt ihr Randstein */
  treppenpfosten(m, q, x, col) { m.push(...this.frameAt(q, 0)).box([x, -.09, 0], [.1, .42, .1], col, 0, .014).box([x, .13, 0], [.125, .03, .125], tone(col, 1.05), 0, .01).ball([x, .175, 0], .04, tone(col, 1.05), 0, { seg: 12, rings: 7 }).pop(); },
  /** Halbe Breite des gepflasterten Wegs hinter Kante k; 0, wenn dort keiner mit Randsteinen liegt */
  bordBreite(c, k) { const q = this.p.cells[c].nb[k]; return this.gf(q) || !this.path[q] ? 0 : { gasse: .19, allee: .27 }[this.wayStyle(q)] || 0; },
  /** Kurve, die im Mittelpunkt endet, am Kreis mit Radius r abschneiden */
  kappen(c, P, r) {
    const o = this.p.cells[c], ab = q => V.dist(q.d, o.dir) * this.p.R, out = []; for (let i = 0; i < P.length; i++) { if (ab(P[i]) > r) { out.push(P[i]); continue; } const a = P[i - 1]; if (a) { const t = (ab(a) - r) / (ab(a) - ab(P[i]) || 1), d = V.norm(V.lerp(a.d, P[i].d, t)); out.push({ d, s: V.norm(V.lerp(a.s, P[i].s, t)), h: this.p.deck(d, c) }); } break; } return out;
  },
  /** Wie weit vom Mittelpunkt der Randstein eines Arms beginnt: dort, wo er auf den Rand des Nachbararms oder des Kreises trifft. [Seite +s, Seite -s] */
  stoss(c, ks, k, r, w) {
    const o = this.p.cells[c], win = j => { const e = this.edgeDir(c, j); return Math.atan2(V.dot(e, o.ay), V.dot(e, o.ax)); }, a = win(k), um = [-1, 1].map(s => Math.min(TAU, ...ks.filter(j => j !== k).map(j => { const d = s * (win(j) - a); return (d % TAU + TAU) % TAU; })));
    const kr = Math.sqrt(Math.max(0, r * r - w * w)) - .004; return um.map(t => t < Math.PI ? Math.max(kr, (w + .024) / Math.tan(t / 2)) : kr);
  },
  /** Runde Kreuzung oder Wendeplatz: folgt dem Gelände, Randsteine nur dort, wo kein Weg einmündet */
  rondell(m, c, ks, r, w, pave, edge, drop) {
    const R = this.p.R, o = this.p.cells[c], u = o.dir, eben = this.p.deck(u, c) + .02 /* der Kreis bleibt flach, auch wenn daneben ein Hang beginnt */, pt = (a, q, l) => { const d = this.p.dirAt(c, a, q); return V.mul(d, R + Math.min(this.p.deck(d, c), eben) + l); }, n = 24, l = .0325, T = i => TAU * i / n;
    for (let i = 0; i < n; i++) { const a = T(i), b = T(i + 1), f = V.lerp(pave, edge, i % 2 ? .75 : .4); m.tri(pt(a, 0, l), pt(a, r * .5, l), pt(b, r * .5, l), u, u, u, pave, MAT.PAVE); m.quad(pt(a, r * .5, l), pt(b, r * .5, l), pt(b, r * .62, l), pt(a, r * .62, l), u, f); m.quad(pt(a, r * .62, l), pt(b, r * .62, l), pt(b, r, l), pt(a, r, l), u, pave, MAT.PAVE); }
    const halb = Math.asin(Math.min(1, (w + .026) / (r + .02))), W = ks.map(k => { const e = this.edgeDir(c, k); return Math.atan2(V.dot(e, o.ay), V.dot(e, o.ax)); }).sort((a, b) => a - b), k = .052;
    W.forEach((a, j) => { const von = a + halb, bis = (j + 1 < W.length ? W[j + 1] : W[0] + TAU) - halb; if (bis - von < .04) return; const g = Math.max(1, Math.round((bis - von) / .24)); for (let i = 0; i < g; i++) { const p = von + (bis - von) * i / g, q = von + (bis - von) * (i + 1) / g, h = (p + q) / 2, out = V.norm(V.add(V.mul(o.ax, Math.cos(h)), V.mul(o.ay, Math.sin(h)))), e = tone(edge, .96 + (i % 2) * .07), A = pt(p, r, k), B = pt(q, r, k), C1 = pt(q, r + .05, k), D = pt(p, r + .05, k); m.quad(A, B, C1, D, u, e); m.quad(A, B, V.mad(B, u, -.05), V.mad(A, u, -.05), V.norm(V.mad(u, out, -.7)), tone(e, .86)); m.quad(D, C1, V.mad(C1, u, -drop), V.mad(D, u, -drop), V.norm(V.mad(u, out, .7)), tone(e, .86)); } });
  },
  /** Am Hangfuß liegt das gröbere Geländenetz über der wahren Höhe: Belag dort auf die Sehne heben */
  ueberHang(c, P) {
    const R = this.p.R, w = .16 / R; return P.map((q, i) => { if (!i || i === P.length - 1) return q; const T = V.cross(q.s, q.d), h = s => this.p.deck(V.norm(V.mad(q.d, T, s * w)), c); return { ...q, h: Math.max(q.h, (h(1) + h(-1)) / 2) }; });
  },
  /** Treppe zwischen zwei Geländestufen: gleich hohe Stufen aus Stein, so tief wie der Hang flach ist */
  treppe(m, c, P, e, w, col) {
    const N = 48, L = [], o = P.length - 1; for (let i = 0; i <= N; i++) { const t = i / N, u = t * (P.mitte ? 1 : .5), x = (e ? 1 - u : u) * o, k = Math.min(o - 1, x | 0), f = x - k, d = V.norm(V.lerp(P[k].d, P[k + 1].d, f)); L.push({ d, s: V.norm(V.lerp(P[k].s, P[k + 1].s, f)), h: this.p.deck(d, c) }); }
    const hoch = Math.max(...L.map(q => q.h)), tief = L[N].h, n = Math.max(3, Math.round((hoch - tief) / .11)), h = (hoch - tief) / n; let j = 0, von = 0; for (let i = 0; i <= N && j < n; i++) { if (L[i].h > hoch - h * (j + 1) + (j === n - 1 ? Math.min(.03, h * .3) : 0) && i < N) continue; const q = L[von + i >> 1], T = V.dist(this.off(L[von], 0), V.mul(L[i].d, V.len(this.off(L[von], 0)))); if (j) { { const X = V.norm(V.tangent(q.s, q.d)), S = this.stufen ||= new Map(); if (!S.has(c)) S.set(c, []); S.get(c).push({ d: q.d, X, Z: V.cross(X, q.d), w: w + .05, t: T / 2 + .015, h: this.p.R + hoch - h * j + .055 }); } m.push(...this.frameAt({ ...q, h: hoch - h * j }, .055)).box([0, -.13, 0], [w * 2 + (j % 2) * .008, .26, T + .03], tone(col, .93 + (j % 2) * .07), 0, .012).pop(); } von = i; j++; }
  },
  frameAt(q, lift = 0) { const Y = q.d, X = q.s; return [this.off(q, 0, lift), X, Y, V.cross(X, Y)]; },
  buildPath(m, g, c) {
    const o = this.p.cells[c], t = this.path[c], R = this.p.R, inside = !!this.gf(c), st = this.wayStyle(c); if (inside && (t === 5 || t === 1 || this.kindAt(c, o.alt) >= MARKT)) return;
    const ks = inside ? this.openings(c) : this.links(c), h = Math.floor(o.n / 2), dist = (a, b) => Math.min(Math.abs(a - b), o.n - Math.abs(a - b)), wet = o.pond, col = C.stone;
    const arms = () => !ks.length ? [[0, h]] : ks.length === 1 ? [[ks[0], -1]] : ks.length === 2 ? [ks] : ks.map(k => [k, -1]), slope = k => k >= 0 && this.base(o.nb[k]) !== o.alt;
    if (!inside && ks.some(k => slope(k) && t < 4 && this.path[o.nb[k]])) this.note(t === 3 ? 'bergbahn' : 'treppe', c);
    const piers = (pts, w, cc, r = .05) => { for (const q of [pts[0], pts[pts.length >> 1]]) for (const s of [-1, 1]) m.rod(V.mad(this.off(q, s * w, 0), q.d, -.95), this.off(q, s * w, .02), r, r * .9, cc, 0, 7, false); };
    if (t === 5) { this.buildWall(m, c, ks); return; }
    if (st === 'steg') {
      this.note('steg', c); const stern = ks.length > 2, frei = q => !stern || V.dist(V.mul(q.d, R), V.mul(o.dir, R)) > .27; if (stern) { m.push(V.mul(o.dir, R + this.p.deck(o.dir, c)), o.ax, o.dir, V.cross(o.ax, o.dir)).lathe([[.27, -.03], [.34, -.02], [.345, .02], [.33, .032], [0, .033]], 20, [C.bark, C.plank, C.plank, tone(C.plank, 1.05)]).rod([0, -.95, 0], [0, 0, 0], .05, .045, C.bark, 0, 8, false).pop(); }
      for (const [a, b] of arms()) { const P = this.course(c, a, b, a < 0 || b < 0 ? 6 : 12); piers(P, .24, C.bark, .032); for (let i = 0; i < P.length - 1; i++) { const q = P[i], n = P[i + 1]; if (!frei(q) && !frei(n)) continue; const mid = { d: V.norm(V.add(q.d, n.d)), s: V.norm(V.add(q.s, n.s)), h: (q.h + n.h) / 2 }; const L = V.dist(this.off(q, 0), this.off(n, 0)); m.push(...this.frameAt(mid, .0)).box([0, 0, 0], [.52, .045, L * .9], tone(C.plank, .9 + hash(c, i) * .16), 0, .01).pop(); } for (const [k, q] of [[a, P[0]], [b, P[P.length - 1]]]) if (k >= 0 && ks.includes(k) && !o.nb.some((z, i) => i === k && this.pond(z))) m.push(...this.frameAt(q, 0)).box([0, -.045, 0], [.6, .13, .11], tone(C.bark, 1.12), 0, .02).pop(); /* Schwelle am Ufer */ const G = P.filter(frei); if (G.length > 1) for (const s of [-1, 1]) { m.schlauch(G.map(q => this.off(q, s * .24, .235)), G.map(() => .014), C.bark, 0, 7); m.schlauch(G.map(q => this.off(q, s * .24, .13)), G.map(() => .008), C.bark, 0, 5); for (const i of new Set([0, G.length >> 1, G.length - 1])) { m.rod(this.off(G[i], s * .24, -.02), this.off(G[i], s * .24, .265), .02, .018, C.bark, 0, 8, false); m.ball(this.off(G[i], s * .24, .27), .025, tone(C.bark, 1.15), 0, { seg: 8, rings: 5 }); } } } return;
    }
    if (st === 'platz') { this.buildPlaza(m, c); return; }
    if (st === 'gasse' || st === 'allee') {
      const w = st === 'allee' ? .27 : .19, edge = st === 'allee' ? C.cream : tone(col, .86), pave = st === 'allee' ? hex('#c9b9b4') : hex('#b5a5aa'); if (!inside) this.note(wet ? 'steinbruecke' : st, c);
      const kehre = !inside && ks.length === 2 && dist(...ks) === 1, rund = ks.length > 2 || ks.length === 1 || kehre, r = ks.length > 2 ? w + .13 : w + .05, ecken = [], pfosten = [];
      (kehre ? ks.map(k => [k, -1]) : arms()).forEach(([a, b]) => {
        const hang = slope(a) || slope(b); let P = this.course(c, a, b, b < 0 ? hang ? 8 : 5 : hang ? 18 : 8), l = wet ? .02 : .032; if (hang && !wet) P = this.ueberHang(c, P); const mitte = b < 0 && rund, auf = mitte && slope(a) && this.base(o.nb[a]) > o.alt, Q = P, ende = mitte ? this.stoss(c, ks, a, r, w) : [0, 0]; if (mitte) P = this.kappen(c, P, auf ? .13 : Math.sqrt(r * r - w * w) - .01); if (mitte && auf && !wet) { const fuss = this.p.deck(o.dir, c); P = P.map(q => V.dist(q.d, o.dir) * R < r + .02 ? { ...q, h: Math.min(q.h, fuss) } : q); } /* der Belag taucht unter Stufen und Kreis, statt als Platte hervorzustehen */ const tief = wet ? .2 : .16; this.ribbon(m, P, [[-w, w, l, pave, MAT.PAVE]], tief); [1, -1].forEach((s, i) => this.ribbon(m, mitte ? this.kappen(c, Q, ende[i]) : P, [s > 0 ? [w, w + .05, l + .02, edge] : [-w - .05, -w, l + .02, edge]], tief));
        if (mitte && !(auf && !inside && !wet)) ende.forEach((e, i) => { const K = this.kappen(c, Q, e); ecken.push(this.off(K[K.length - 1], (i ? -1 : 1) * (w + .025), l + .02)); });
        if (!inside) [[a, P[0]], [b, P[P.length - 1]]].forEach(([k, q]) => { // Übergang an der Zellgrenze: Breite wechselt oder der Randstein hört auf
          if (k < 0 || !ks.includes(k) || this.gf(o.nb[k])) return; if (this.path[o.nb[k]] && this.wayStyle(o.nb[k]) === 'platz') { for (const s of [-1, 1]) { const p = this.off(q, s * (w + .025), l + .02); if (Math.abs(this.p.deck(V.norm(p), c) - q.h) > .025) ecken.push(p); } return; } const n = this.bordBreite(c, k); if (n >= w) return;
          for (const s of [-1, 1]) { ecken.push(this.off(q, s * (w + .025), l + .02)); if (!n) continue; ecken.push(this.off(q, s * (n + .025), l + .02)); m.push(...this.frameAt(q, l + .018)).box([s * (w + n + .05) / 2, -.07, 0], [w - n, .14, .05], edge, 0, .004).pop(); }
        });
        if (auf && !inside && !wet) ende.forEach((e, i) => { const K = this.kappen(c, Q, e), q = K[K.length - 1]; pfosten.push(this.off(q, (i ? -1 : 1) * (w + .025), l + .02)); this.treppenpfosten(m, q, (i ? -1 : 1) * (w + .025), edge); });
        if (wet) { for (const q of [P[0], P[P.length >> 1]]) { m.push(...this.frameAt(q, -.55)); m.box([0, 0, 0], [w * 2 + .02, 1.0, .16], tone(col, .88), MAT.STONE, .02); m.pop(); } for (let i = 0; i < P.length - 1; i++) for (const s of [-1, 1]) { const q = { d: V.norm(V.add(P[i].d, P[i + 1].d)), s: V.norm(V.add(P[i].s, P[i + 1].s)), h: (P[i].h + P[i + 1].h) / 2 }, L = V.dist(this.off(P[i], 0), this.off(P[i + 1], 0)); m.push(...this.frameAt(q, .08)).box([s * (w + .025), 0, 0], [.07, .16, L + .01], edge, 0, .012).pop(); } }
        if (!inside) [a, b].forEach((k, e) => { if (slope(k) && this.base(o.nb[k]) > o.alt) { P.mitte = b < 0; this.treppe(m, c, P, e, w, edge); } });
      });
      if (rund) this.rondell(m, c, ks, r, w, pave, edge, wet ? .2 : .16);
      ecken.forEach((p, i) => { if (!pfosten.some(q => V.dist(p, q) < .07) && !ecken.slice(0, i).some(q => V.dist(p, q) < .03)) this.eckstein(m, p, edge); });
      return;
    }
    if (st === 'gleis') {
      this.note(wet ? 'viadukt' : 'gleis', c); const run = (a, b, ties) => { const P = this.course(c, a, b, a < 0 || b < 0 ? 5 : 10); for (let i = 0; i < P.length - 1; i++) { for (const s of [-1, 1]) m.rod(this.off(P[i], s * .1, .075), this.off(P[i + 1], s * .1, .075), .013, .013, C.steel, MAT.METAL, 5, false); if (ties) { const q = { d: V.norm(V.add(P[i].d, P[i + 1].d)), s: V.norm(V.add(P[i].s, P[i + 1].s)), h: (P[i].h + P[i + 1].h) / 2 }; m.push(...this.frameAt(q, .035)).box([0, 0, 0], [.32, .04, .07], C.bark, 0, .008).pop(); } } if (ties) this.ribbon(m, P, [[-.19, .19, wet ? .005 : .012, wet ? C.plank : hex('#a79aa6'), wet ? 0 : MAT.PAVE]], wet ? .07 : .1); if (wet && ties) { piers(P, .17, C.bark, .035); const q = P[P.length >> 1]; m.rod(V.mad(this.off(q, -.17, 0), q.d, -.5), this.off(q, .17, -.05), .02, .02, C.bark, 0, 5, false); m.rod(V.mad(this.off(q, .17, 0), q.d, -.5), this.off(q, -.17, -.05), .02, .02, C.bark, 0, 5, false); } return P; };
      if (ks.length < 3) { const P = run(...arms()[0], true); if (ks.length === 1) { m.push(...this.frameAt(P[P.length - 1], 0)); for (const s of [-1, 1]) m.box([s * .1, .1, 0], [.05, .18, .06], C.bark); m.box([0, .19, 0], [.34, .07, .06], C.red); m.pop(); } }
      else { const done = new Set(); for (const a of ks) for (const b of ks) if (a < b && dist(a, b) >= 2) { const fresh = !done.has(a) || !done.has(b); run(a, b, fresh); done.add(a).add(b); } for (const a of ks) if (!done.has(a)) run(a, -1, true); this.note('weiche', c); }
      return;
    }
    if (st === 'stern') {
      this.note('sternenweg', c); const pink = o.nb.some(q => this.feat[q] === 4), cols = pink ? [C.pink, hex('#c9a2ff')] : [C.cyan, hex('#a9c4ff')]; let j = 0;
      for (const [a, b] of arms()) { const P = this.course(c, a, b, a < 0 || b < 0 ? 4 : 8); for (let i = a < 0 ? 0 : 1; i < P.length; i += 2) { const q = P[i], rr = ks.length === 1 && i === P.length - 1 ? .2 : .13; m.push(...this.frameAt(q, .1 + .025 * Math.sin(j * 2.1))); m.lathe([[.02, -.09], [rr * .75, -.02], [rr, .0], [rr, .02], [rr * .86, .032], [0, .033]], 6, [tone(cols[j % 2], .5), tone(cols[j % 2], .6), C.cream, C.cream, cols[j % 2]], MAT.GLOW, { flat: true }); m.pop(); j++; } }
      if (inside) return; if (ks.length === 1) { const E = this.edgeDir(c, ks[0]), F = V.tangent(V.sub(E, o.dir), o.dir); this.extra(c, { type: 'startor', p: V.mul(V.norm(V.mad(o.dir, F, -.2 / R)), R + this.p.deck(o.dir, c)), up: o.dir, f: F, s: 1.05 }); this.note('sternentor', c); }
      if (ks.length > 2) { m.push(V.mul(o.dir, R + this.p.deck(o.dir, c)), o.ax, o.dir, V.cross(o.ax, o.dir)); m.lathe([[.1, -.02], [.09, .03], [.04, .1], [.028, .5]], 12, C.stone); m.lathe([[0, .5], [.12, .66], [0, .86]], 5, pink ? C.pink : C.cyan, MAT.LAMP, { flat: true }); m.pop(); }
    }
  },
  buildPlaza(m, c) {
    this.note('platz', c); const o = this.p.cells[c], R = this.p.R, rim = [], ecken = [], n = o.n, ok = k => this.plaza(o.nb[(k + n) % n]) && this.base(o.nb[(k + n) % n]) === o.alt, ks = this.links(c), grand = this.path[c] === 2, a = grand ? hex('#d9cbc4') : hex('#c2b1ae'), b = grand ? hex('#c08f8a') : hex('#a898a2'), kante = tone(a, 1.1);
    for (let k = 0; k < n; k++) { // Rand als Folge [Richtung, Anteil, Kante, Randstein bis zum nächsten Punkt]
      const v = ok(k - 1), z = ok(k), E = this.edgeDir(c, k), weg = !z && ks.includes(k), K = o.corners[k], K2 = o.corners[(k + 1) % n];
      rim.push(v === z ? [K, z ? 1 : .88, k, !z] : [V.norm(V.lerp(K, v ? this.edgeDir(c, (k + n - 1) % n) : E, .2)), 1, k, !z]); if (v !== z) ecken.push(rim.length - 1); // Nachbarplatz: beide Ränder treffen sich auf der gemeinsamen Kante
      if (!weg) { rim.push([E, z ? 1 : .88, k, !z]); continue; }
      const w = (this.bordBreite(c, k) || .19) + .025, X = V.tangent(V.sub(K2, K), E); for (const s of [-1, 1]) { rim.push([V.norm(V.mad(E, X, s * w / R)), 1, k, s > 0]); ecken.push(rim.length - 1); }
    }
    const pt = (i, s, l = .036) => { const [d, f] = rim[i % rim.length], q = V.norm(V.lerp(o.dir, d, s * f)); return V.mul(q, R + this.p.deck(q, c) + l); }, N = rim.length;
    for (let i = 0; i < N; i++) { const A = [0, .3, .62, 1].map(s => pt(i, s)), B = [0, .3, .62, 1].map(s => pt(i + 1, s)); m.tri(A[0], A[1], B[1], o.dir, o.dir, o.dir, b, MAT.PAVE); m.quad(A[1], B[1], B[2], A[2], o.dir, a, MAT.PAVE); m.quad(A[2], B[2], B[3], A[3], o.dir, rim[i][2] % 2 && grand ? V.lerp(a, b, .45) : a, MAT.PAVE); const out = V.norm(V.tangent(V.add(A[3], B[3]), o.dir)); if (!rim[i][3]) { m.quad(A[3], B[3], V.mad(B[3], o.dir, -.24), V.mad(A[3], o.dir, -.24), V.norm(V.mad(o.dir, out, .7)), tone(a, .84)); continue; }
      const u = .056, e0 = pt(i, .93, .034), f0 = pt(i + 1, .93, .034), e1 = pt(i, .93, u), f1 = pt(i + 1, .93, u); for (let q = 0; q < 2; q++) { const g = x => (y, z) => V.lerp(y, z, x), v = g(q / 2), z = g(q / 2 + .488), e = tone(kante, .95 + (q % 2) * .06), g0 = v(e1, f1), g1 = z(e1, f1), h0 = v(pt(i, 1, u), pt(i + 1, 1, u)), h1 = z(pt(i, 1, u), pt(i + 1, 1, u)); m.quad(v(e0, f0), z(e0, f0), g1, g0, V.norm(V.mad(o.dir, out, -.7)), tone(e, .86)); m.quad(g0, g1, h1, h0, o.dir, e); m.quad(h0, h1, V.mad(h1, o.dir, -.26), V.mad(h0, o.dir, -.26), V.norm(V.mad(out, o.dir, .4)), tone(e, .84)); } }
    for (const i of ecken) this.eckstein(m, pt(i, rim[i][1] < 1 ? .965 : .995, .056), kante);
  },
  buildWall(m, c, ks) {
    const o = this.p.cells[c], st = this.wallSt[c], gate = this.wallGate(c), h = Math.floor(o.n / 2), R = this.p.R, wet = o.pond; let near = null; for (const q of o.nb) if (this.kindAt(q, this.base(q)) === BURG) near = this.pal(q, this.base(q)); const stone = st === 2 ? (near ? this.stoneOf(near) : hex('#d3ccd8')) : C.stone, trim = V.lerp(stone, C.white, .5), roof = near ? near.roof : hex('#6d7fbe');
    const W = [.11, .08, .11][st], H = [.32, .25, .62][st], mat = st ? MAT.STONE : 0, body = st ? stone : C.green2; this.note(['hecke', 'feldmauer', 'stadtmauer'][st], c); if (gate) this.note('mauertor', c);
    const over = k => !!this.gf(o.nb[k]) && !this.path[o.nb[k]];
    const run = P => {
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = a.s; for (const s of [-1, 1]) m.quad(this.off(a, s * W, H), this.off(b, s * W, H), this.off(b, s * W * 1.12, wet ? -.95 : -.3), this.off(a, s * W * 1.12, wet ? -.95 : -.3), V.mul(n, s), body, mat); const w2 = st === 2 ? W + .025 : W; m.quad(this.off(a, -w2, H), this.off(b, -w2, H), this.off(b, w2, H), this.off(a, w2, H), a.d, st === 2 ? trim : st ? tone(stone, 1.04) : C.green, 0);
        if (st === 2) for (const s of [-1, 1]) { m.quad(this.off(a, s * w2, H), this.off(b, s * w2, H), this.off(b, s * w2, H - .05), this.off(a, s * w2, H - .05), V.mul(n, s), trim); m.quad(this.off(a, s * w2, H - .05), this.off(b, s * w2, H - .05), this.off(b, s * W, H - .05), this.off(a, s * W, H - .05), V.mul(a.d, -1), tone(trim, .7)); }
        const q = { d: V.norm(V.add(a.d, b.d)), s: V.norm(V.add(a.s, b.s)), h: (a.h + b.h) / 2 }, L = V.dist(this.off(a, 0), this.off(b, 0)); if (L < .02) continue;
        if (st === 2) { m.push(...this.frameAt(q, H)); for (const s of [-1, 1]) m.box([s * (W - .02), .055, 0], [.06, .13, L * .56], trim, 0, .012); m.pop(); }
        else if (st === 0) { m.push(...this.frameAt(q, H)); m.ball([0, -.03, 0], .13, i % 2 ? C.green : C.green2, 0, { seg: 8, rings: 5, sy: .75 }); if (hash(c, i, 4) < .6) m.ball([(i % 2 ? .1 : -.1), -.02 - hash(c, i) * .14, .03], .03, [C.pink, C.white, C.gold][i % 3], 0, { seg: 5, rings: 3 }); m.pop(); }
        else if (st === 1) { m.push(...this.frameAt(q, H)); const n = Math.max(1, Math.round(L / .13)); for (let j = 0; j < n; j++) { const v = hash(c, i, j + 20); m.box([(v - .5) * .02, .012 + v * .018, (j + .5 - n / 2) * L / n], [W * 2 + .05, .07 + v * .03, L / n * .88], tone(stone, .84 + v * .3), 0, .022); } if (hash(c, i, 6) < .3) m.ball([.08, -.08, 0], .06, C.green, 0, { seg: 6, rings: 4 }); m.pop(); }
        else if (hash(c, i, 6) < .25) { m.push(...this.frameAt(q, H)).ball([.07, -.09, 0], .06, C.green, 0, { seg: 6, rings: 4 }).pop(); }
      } };
    const arms = ks.length === 2 ? [ks] : ks.map(k => [k, -1]);
    for (const [a, b] of arms) { const P = this.course(c, a, b, gate ? 28 : b < 0 ? 4 : 8, over); if (!gate) run(P); else { const near2 = q => V.dist(q.d, o.dir) * R > (st === 2 ? .36 : .29); let part = []; for (const q of P) if (near2(q)) part.push(q); else { if (part.length > 1) run(part); part = []; } if (part.length > 1) run(part); } }
    const Y = o.dir, base = R + this.p.deck(Y, c);
    if (gate) {
      const Z = V.tangent(V.sub(this.edgeDir(c, gate - 1), Y), Y), X = V.cross(Y, Z); const P = this.course(c, gate - 1, (gate - 1 + h) % o.n, 8); this.ribbon(m, P, [[-.19, .19, .034, hex('#b5a5aa'), MAT.PAVE]], .14); m.push(V.mul(Y, base), X, Y, Z);
      if (st === 2) { for (const s of [-1, 1]) { m.push([s * .36, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.lathe([[.17, -.4], [.15, .1], [.15, .92], [.19, .98], [.19, 1.04], [0, 1.05]], 12, stone, MAT.STONE); m.lathe([[.21, 1.03], [.1, 1.3], [0, 1.55]], 12, roof, MAT.ROOF); m.ball([0, .7, .17], .035, C.warm, MAT.LAMP); m.pop(); } m.box([0, .78, 0], [.5, .26, .2], stone, 0, .02); for (let i = -1; i <= 1; i++) m.box([i * .15, .96, 0], [.09, .12, .2], trim, 0, .012); for (let i = 0; i < 4; i++) m.rod([-.15 + i * .1, .5, 0], [-.15 + i * .1, .67, 0], .012, .004, C.dark, MAT.METAL, 5); }
      else if (st === 1) { for (const s of [-1, 1]) { m.box([s * .3, .17, 0], [.13, .5, .15], stone, MAT.STONE, .02); m.ball([s * .3, .47, 0], .07, trim, 0, { seg: 9, rings: 6 }); m.push([s * .24, .17, .02], [-s * .5, 0, .87], [0, 1, 0], [-s * .87, 0, -.5]); m.box([.12, 0, 0], [.24, .05, .025], C.plank); m.box([.12, .12, 0], [.24, .05, .025], C.plank); m.pop(); } }
      else { m.push([0, .22, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]).torus(.3, .06, C.green2, 0, 14, 7, 0, Math.PI).pop(); for (const s of [-1, 1]) m.rod([s * .3, -.05, 0], [s * .3, .24, 0], .065, .06, C.green2); for (let i = 0; i < 8; i++) { const a = Math.PI * i / 7; m.ball([Math.cos(a) * .3, .22 + Math.sin(a) * .3, i % 2 ? .06 : -.06], .04, [C.pink, C.white][i % 2], 0, { seg: 6, rings: 4 }); } }
      m.pop(); return;
    }
    const bend = ks.length === 2 ? Math.min(Math.abs(ks[0] - ks[1]), o.n - Math.abs(ks[0] - ks[1])) : 0, knot = ks.length !== 2 || bend < 2 || (bend === 2 && st === 2 && this.rnd(c, 71) < .5) || (st === 2 && this.rnd(c, 72) < .12); if (!knot) return;
    m.push(V.mul(Y, base), o.ax, Y, V.cross(o.ax, Y));
    if (st === 2) { const r = this.rnd(c, 73), t = r * .25; m.lathe([[.31, wet ? -1 : -.4], [.27, .1], [.26, .95 + t], [.33, 1.03 + t], [.33, 1.1 + t], [0, 1.11 + t]], 14, stone, MAT.STONE); if (r < .62) { m.lathe([[.36, 1.08 + t], [.24, 1.3 + t], [.1, 1.62 + t], [0, 1.85 + t]], 14, roof, MAT.ROOF); m.ball([0, 1.87 + t, 0], .035, C.gold, MAT.METAL); } else { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.push([Math.cos(a) * .28, 1.16 + t, Math.sin(a) * .28], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)]).box([0, 0, 0], [.14, .14, .08], trim, 0, .012).pop(); } m.ball([0, 1.2 + t, 0], .1, hex('#ffae5c'), MAT.LAMP, { sy: 1.3 }); } for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + r * 6; m.push([Math.cos(a) * .255, .66 + t, Math.sin(a) * .255], [-Math.sin(a), 0, Math.cos(a)], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)]); m.tag = i * 60 + 9; m.plate(archShape(.09, .18, -.08), -.02, .016, C.warm, MAT.WINDOW); m.tag = 128; m.pop(); } }
    else if (st === 1) { m.box([0, .14, 0], [.24, .44, .24], stone, MAT.STONE, .02); m.box([0, .37, 0], [.28, .05, .28], trim); m.ball([0, .46, 0], .085, trim, 0, { seg: 10, rings: 7 }); }
    else { m.ball([0, .3, 0], .2, C.green2, 0, { seg: 11, rings: 8 }); m.ball([0, .56, 0], .13, C.green, 0, { seg: 10, rings: 7 }); m.ball([0, .73, 0], .07, C.green2, 0, { seg: 8, rings: 5 }); }
    m.pop();
  },

  /* ================= Alles, was am Boden wächst oder steht ================= */
  /** Strecken in der Zelle, die frei bleiben: Haustüren nebenan und eigene Wege. [x, y, ab welchem Anteil] vom Mittelpunkt aus */
  laufwege(c) {
    const o = this.p.cells[c], out = [], R = this.p.R, weg = this.path[c] && this.path[c] !== 5 ? this.links(c) : []; o.nb.forEach((q, k) => { const tuer = this.gf(q) && this.doors(q).some(j => this.p.cells[q].nb[j] === c); if (!tuer && !weg.includes(k)) return; const e = V.mul(this.edgeDir(c, k), R); out.push([V.dot(e, o.ax), V.dot(e, o.ay), tuer && !weg.includes(k) ? .3 : 0, tuer]); }); return out;
  },
  decor() {
    const P = this.p, { cells, theme, R } = P, out = [], leaf = theme.leaf.map(hex), rock = hex(theme.rock), cry = hex(theme.crystal), moss = theme.moss.map(hex);
    const flowers = ['#ffb3c7', '#fff0b8', '#c8b6ff', '#ffffff', '#ffa585'].map(hex); if (cells.some(o => o.alt >= 2 && !this.found.has('huegel:0'))) this.note('huegel', 0);
    for (const o of cells) {
      const c = o.id, L = this.life[c], h = i => this.rnd(c, i, 101), ft = this.feat[c]; let idx = 0;
      const bahnen = this.gf(c) ? [] : this.laufwege(c), frei = (type, a, r, s) => { // weicht zur Seite aus, bis Haustüren und Wege frei sind; null: hier ist kein Platz
        const d = BREIT[type]; if (!bahnen.length || d === undefined || r < .02) return [a, r]; const eng = (a, r) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; let e = 9; for (const [u, v, t0] of bahnen) { const l = u * u + v * v, t = Math.min(1, Math.max(t0, (x * u + y * v) / l)); e = Math.min(e, Math.hypot(x - u * t, y - v * t)); } return e - d * s - .165; }; if (eng(a, r) >= 0) return [a, r]; if (type === 'wheat' || type === 'sheaf') return null;
        let best = [a, r], be = -9; for (const q of [r, Math.min(.74, Math.max(.5, r + .2))]) for (const w of [.25, -.25, .5, -.5, .8, -.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3.1]) { const e = eng(a + w, q); if (e >= 0) return [a + w, q]; if (e > be) { be = e; best = [a + w, q]; } } return be < -.03 && !['lantern', 'bench', 'signpost', 'halt'].includes(type) ? null : best; // lieber weglassen als in den Weg stellen
      };
      const hausnah = (a, r) => o.nb.some((q, k) => { if (!this.gf(q)) return false; const e = V.mul(this.edgeDir(c, k), R), x = V.dot(e, o.ax), y = V.dot(e, o.ay), l = Math.hypot(x, y); return (Math.cos(a) * x + Math.sin(a) * y) * r / l > l - .17; });
      const arten = BLUMEN[P.themeId], sorte = Math.floor(hash(c, 301) * arten.length);
      const put = (type, a, r, ang, s, col = C.white, lift = 0) => {
        if ((type === 'wheat' || type === 'sheaf') && hausnah(a, r)) return; if (type === 'flower') type = arten[hash(c, idx, 303) < .72 ? sorte : 0]; const wo = frei(type, a, r, s); if (!wo) return; const alt = a; [a, r] = wo; if (type !== 'slab') ang -= a - alt;
        const p = P.at(c, a, r, lift), up = V.norm(p); out.push({ key: c + type + idx++, type, p, up, f: V.rot(V.tangent(o.ax, up), up, ang), s, col, cell: c });
      }, onDeck = (type, a, r, ang, s, col = C.white) => { const wo = r < .31 ? [a, r] : frei(type, a, r, s), alt = a; if (!wo) return; [a, r] = wo; ang -= a - alt; const d = P.dirAt(c, a, r); out.push({ key: c + type + idx++, type, p: V.mul(d, R + P.deck(d, c)), up: d, f: V.rot(V.tangent(o.ax, d), d, ang), s, col, cell: c }); };
      const ufer = () => o.nb.forEach((q, k) => { if (this.pond(q) || this.gf(q) || this.path[q] || hash(c, q, 305) > .5 || this.base(q) !== o.alt) return; const E = this.edgeDir(c, k), S = V.norm(V.cross(o.dir, E)), d = V.norm(V.mad(V.mad(E, V.sub(P.cells[q].dir, E), .06), S, (hash(c, q, 306) - .5) * .7 / R)), hh = P.height(d, c); out.push({ key: c + 'kiesel' + idx++, type: 'kiesel', p: V.mul(d, R + hh - .012), up: d, f: V.rot(V.tangent(o.ax, d), d, hash(c, q, 307) * 6), s: .8 + hash(c, q, 308) * .6, col: V.lerp(rock, C.white, .2 + hash(c, q, 309) * .3), cell: c }); });
      const dirTo = q => Math.atan2(V.dot(cells[q].dir, o.ay), V.dot(cells[q].dir, o.ax)), face = a => -a + Math.PI / 2;
      for (const p of this.puffs.get(c) || []) for (let i = 0; i < 4; i++) out.push({ key: c + 'puff' + idx++, type: 'puff', p, up: o.dir, f: o.ax, s: 1, col: C.white, cell: c, rnd: i / 4 });
      for (const e of this.more.get(c) || []) out.push({ ...e, key: c + e.type + idx++, cell: c });
      if (o.pond) { if (o.alt) this.note('bergsee', c); if (o.nb.some(q => this.pond(q) && this.base(q) < o.alt)) this.note('wasserfall', c); if (o.pond !== o.pond0 && this.lake[c] >= 4 && o.nb.filter(q => this.pond(q)).length <= 2) this.note('fluss', c); }
      if (this.gf(c)) continue;
      const covered = !this.empty(c), b = o.nb.filter(q => this.gf(q) && this.base(q) === o.alt).length, D = this.dist[c];
      if (this.courtyard(c)) { const K = o.nb.filter(q => this.kindAt(q, this.base(c)) === BURG).length >= 3; put(K ? 'fountain' : 'tree', 0, 0, h(1) * 6, K ? 1 : 1.75, leaf[2]); for (let i = 0; i < 9; i++) put(K && i % 3 === 0 ? 'topiary' : ['flower', 'bush', 'tuft'][i % 3], i * .7, .56 + (i % 2) * .18, i, 1.1, i % 3 ? leaf[i % 2] : flowers[i % 5]); put('lantern', 2, .66, 0, .9); put('bench', 4.4, .6, face(4.4) + Math.PI, .9); continue; }
      const t = this.path[c];
      if (t) {
        const st = this.wayStyle(c), ks = this.links(c), link = ks.map(k => o.nb[k]), off = o.nb.filter((q, k) => !ks.includes(k) && !this.gf(q)); if (st === 'mauer') { for (let i = 0; i < 3; i++) if (off.length && !o.pond) put(i ? 'tuft' : 'bush', dirTo(off[i % off.length]) + h(i) - .5, .6, i, .8, i ? moss[1] : leaf[0]); continue; }
        if (st === 'platz') { const all = o.nb.every(q => this.plaza(q) || this.gf(q)), k = h(2); if (all || k < .75) { const art = all && k < .5 ? 'fountain' : ['fountain', 'maypole', 'statue', 'parasol', 'signpost'][Math.floor(k * 6.6) % 5]; let tx = 0, ty = 0; for (const [x, y, , tuer] of bahnen) if (tuer) { const l = Math.hypot(x, y); tx += x / l; ty += y / l; } onDeck(art, Math.atan2(-ty, -tx), Math.hypot(tx, ty) < .1 ? 0 : art === 'fountain' ? .16 : .3 /* von den Haustüren weg */, h(3) * 6, all ? 1.05 : .95); } for (let i = 0; i < 2; i++) if (off[i]) { onDeck('lantern', dirTo(off[i]), .66, 0, 1); onDeck('bench', dirTo(off[i]) + .5, .6, face(dirTo(off[i]) + .5) + Math.PI, .85); } continue; }
        if (o.pond) { if (off.length && h(3) < .4) onDeck('lantern', dirTo(off[0]), .3, 0, .8); continue; }
        if (st === 'stein' || st === 'wald') {
          const tint = i => tone(st === 'wald' ? C.plank : C.stone, .88 + h(i) * .24); put('slab', 0, 0, h(1) * 6, 1.25, tint(1)); if (st === 'wald') this.note('waldpfad', c);
          link.forEach((q, i) => { const a = dirTo(q), up = this.base(q) > o.alt; for (let j = 0; j < (up ? 5 : 3); j++) put('slab', a + (hash(c, q, j) - .5) * (up ? .1 : .55) / (j + 1), up ? .24 + j * .15 : .3 + j * .27, up ? face(a) : hash(c, q, j + 9) * 6, up ? 1 : .75 + hash(c, j, q) * .5, tint(i + j)); });
          if (st === 'wald' && off.length) { put('shroom', dirTo(off[0]) + .4, .62, 1, .55, h(7) < .5 ? cry : leaf[2]); if (off.length > 1) put('stump', dirTo(off[1]) - .3, .64, 2, .8); }
        }
        if (st === 'allee') { for (let i = 0; i < off.length; i++) { const a = dirTo(off[i]); if (i % 2 === 0) { put(o.alt ? 'pine' : 'tree', a, .68, h(i) * 6, .62, leaf[Math.floor(h(30) * 3)]); } else put(h(i) < .6 ? 'lantern' : 'topiary', a, .62, 0, 1); } }
        else if (st === 'gleis') { const s = o.nb.find(q => this.gf(q)); if (s !== undefined && ks.length === 2 && !ks.includes(o.nb.indexOf(s)) && h(5) < .6) { const a = dirTo(s); put('halt', a, .47, face(a) + Math.PI, .82); this.note('haltestelle', c); } }
        else if (off.length && h(3) < .45) { put(link.length > 2 ? 'signpost' : 'lantern', dirTo(off[0]), .68, h(8) * 6, 1); this.note('weg', c); }
        if (st !== 'gleis' && st !== 'stern' && off.length > 1 && h(4) < .5) { const a = dirTo(off[off.length - 1]); put(h(5) < .5 ? 'bench' : 'bush', a, .7, face(a) + Math.PI, .95, leaf[0]); }
        for (let i = 0; i < 4; i++) if (off.length) put(i % 2 ? 'tuft' : 'flower', dirTo(off[i % off.length]) + (h(i + 20) - .5) * .8, .64 + h(i + 30) * .18, i, .9, i % 2 ? moss[1] : flowers[i % 5]);
        continue;
      }
      const like = o.nb.filter(q => this.feat[q] === ft).length;
      if (ft && !covered && !this.pads.includes(c) && c !== this.start) {
        const wide = o.nb.every(q => this.feat[q] === ft), spec = f => o.nb.some(q => this.kindAt(q, this.base(q)) === f);
        if (o.pond) { for (let i = 0; i < 6; i++) put(ft === 4 ? 'crystal' : ft === 1 || ft === 3 ? 'reed' : 'lily', i * 1.05 + h(i), .2 + h(i + 5) * .5, i, 1, ft === 4 ? cry : flowers[i % 5]); continue; }
        if (ft === 1) { if (wide) { put('bigtree', 0, 0, h(1) * 6, 1.15, leaf[Math.floor(h(2) * 3)]); this.note('weltenbaum', c); for (let i = 0; i < 4; i++) put('shroom', i * 1.6 + h(i), .7, i, .55 + h(i) * .4, [leaf[2], cry][i % 2]); }
          else { const bloom = o.nb.some(q => this.feat[q] === 2); for (let i = 0; i < 4 + like / 2; i++) { const pine = o.alt > 0 ? h(i + 4) < .8 : h(i + 4) < .35; put(pine && !bloom ? 'pine' : 'tree', i * 2.4 + h(1) * 6, i ? .28 + i * .085 : 0, h(i + 9) * 6, .72 + h(i + 11) * .5, bloom ? leaf[2] : leaf[Math.floor(h(i + 13) * 2.6)]); } if (h(5) < .5) put('shroom', h(6) * 6, .5, 0, .6, cry); if (h(7) < .3) put('stump', h(8) * 6, .6, 0, 1); put('bush', h(16) * 6.3, .66, 0, .9, leaf[0]); } this.note('wald', c); }
        else if (ft === 2) { const n = 15; for (let i = 0; i < n; i++) put('flower', i * 2.4, .08 + Math.sqrt(i / n) * .74, i, 1 + h(i) * .5, flowers[Math.floor(h(9) * 5 + (i % 3 === 0 ? 2 : 0)) % 5]); for (let i = 0; i < 6; i++) put('tuft', i * 1.1, .6, i, 1, moss[1]); if (wide) { put('hive', h(1) * 6, .25, h(2) * 6, 1.2); put('hive', h(1) * 6 + 2, .3, h(3) * 6, 1); this.note('bienen', c); } }
        else if (ft === 3) { const mill = spec(MUEHLE), market = spec(MARKT), wet = o.nb.some(q => this.pond(q)), g = mill ? hex('#f0c95e') : wet ? hex('#9fd37a') : [hex('#e6c56a'), hex('#c9d06e'), hex('#d9a8c9')][Math.floor(h(40) * 3)], w = .24; let best = o.ax, k0 = 0; void best; if (market) { for (let i = 0; i < 6; i++) put('veg', i * 1.05, .52, face(i * 1.05), .8); put('veg', 0, 0, 0, 1); }
          else for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const X = x * w, Z = z * w, r = Math.hypot(X, Z); if (r > .8 || (z === 0 && like > 1 && wide)) continue; if (mill && (x + z * 3 + 9) % 4 === 0) { if ((k0++) % 2 === 0) put('sheaf', Math.atan2(Z, X), r, 0, .8 + h(k0) * .3); continue; } put('wheat', Math.atan2(Z, X), r, h(x * 7 + z + 60) * 6, .9 + h(x + z * 9 + 90) * .3, g); }
          if (like >= 3 && h(50) < .5) put('scare', h(51) * 6, .15, h(52) * 6, 1.1); this.note('feld', c); if (mill) this.note('ernte', c); }
        else { if (wide || like >= 4) { put('geode', 0, 0, h(1) * 6, 1.1, V.lerp(cry, C.white, .15)); this.note('geode', c); for (let i = 0; i < 4; i++) put('crystal', i * 1.6, .62, i, .8, i % 2 ? C.pink : cry); } else for (let i = 0; i < 5; i++) put(i === 4 ? 'rock' : 'crystal', i * 2.4 + h(1) * 6, i ? .2 + i * .11 : 0, h(i) * 6, .9 + h(i + 3) * .9, i === 4 ? rock : i % 3 === 1 ? C.pink : cry); }
        continue;
      }
      if (o.pond) {
        const big = this.lake[c] >= 3; if (L > .45 && h(1) < .8) { const q = o.nb.find(x => !this.pond(x)); if (q !== undefined) for (let i = 0; i < (big ? 1 : 2); i++) put('reed', dirTo(q) + i * .7 - .3, .6, i, 1); }
        if (L > .5 && big) for (let i = 0; i < 3; i++) put('lily', h(i + 2) * 6.3, .15 + h(i + 5) * .5, h(i) * 6, .8 + h(i + 8) * .6, flowers[i]); if (!big && L > .4) for (let i = 0; i < 2; i++) put('rock', h(i + 2) * 6.3, .45, h(i) * 6, .4, rock, -.05);
        if (b && h(12) < .5 && big) put('boat', h(13) * 6.3, .25, h(14) * 6, 1); if (b && !big && hash(c, 311) < .4) put('papierboot', hash(c, 312) * 6.3, .22, hash(c, 313) * 6, 1.1); ufer(); continue;
      }
      if (c === this.start) { put('capsule', 0, 0, 1, 1.05); put('flag', 2.4, .62, 1, 1, hex('#ff8f7a')); for (let i = 0; i < 6; i++) put(i % 2 ? 'tuft' : 'flower', i * 1.05 + .3, .62 + h(i) * .15, i, 1, i % 2 ? moss[1] : flowers[i % 5]); continue; }
      if (this.pads.includes(c)) { put('pad', 0, 0, h(1) * 6, 1); this.note('pad', c); continue; }
      if (covered) { for (let i = 0; i < 4; i++) put('tuft', h(i) * 6.3, .2 + h(i + 4) * .5, i, 1, moss[1]); continue; }
      const nTuft = Math.floor(L * 9); for (let i = 0; i < nTuft; i++) put('tuft', h(i + 40) * 6.3, .2 + h(i + 50) * .65, i, .8 + h(i + 60) * .7, V.lerp(moss[0], moss[1], .35 + h(i + 70) * .65));
      if (L > .5) for (let i = 0; i < 2 + h(7) * 3; i++) put('flower', h(i + 80) * 6.3, .3 + h(i + 90) * .5, i, .85 + h(i) * .4, flowers[Math.floor(h(9) * 5 + i * .4) % 5]);
      if (b >= 1) { // Vorgarten, passend zum Nachbarn
        const q = o.nb.find(x => this.gf(x) && this.base(x) === o.alt), a = dirTo(q) + Math.PI, k = h(2), kind = this.kindAt(q, this.base(q)), back = face(a) + Math.PI;
        if (kind === BURG) { if (k < .3) { put('topiary', a, .2, 0, 1.2); put('topiary', a + 1.5, .5, 0, 1); } else if (k < .45) put('statue', a, .2, back, .8); else if (k < .7) { put('tree', a, .3, 1, .9, leaf[2]); put('bench', a + 1, .5, back, 1); } }
        else if (kind === MUEHLE) { if (k < .6) for (let i = 0; i < 4; i++) put('sheaf', a + i * .5 - .7, .3 + (i % 2) * .2, i, 1); else put('sheep', a, .3, h(3) * 6, 1.1); }
        else if (kind === RUMMEL) { put('parasol', a, .25, h(3) * 6, .95); if (k < .5) put('flag', a + 1.2, .5, 1, .8, C.gold); }
        else if (kind === MARKT) { if (k < .5) put('parasol', a, .3, 0, 1); put('veg', a + 1.4, .5, back, .8); }
        else if (k < .14) put('veg', a, .22, back, 1); else if (k < .25) put('laundry', a, .2, back, 1); else if (k < .32) put('scope', a, .3, h(3) * 6, 1); else if (k < .42) { put('bench', a, .35, back, 1); put('lantern', a + .9, .5, 0, 1); } else if (k < .5) put('parasol', a, .3, 0, .95); else if (k < .56) put('hive', a, .3, back, 1.1); else if (k < .62) put('sheep', a, .3, h(3) * 6, 1);
        else if (k < .8) put(h(4) < .5 ? 'tree' : 'pine', a + h(5) - .5, .38, h(6) * 6, .72 + h(7) * .3, leaf[Math.floor(h(8) * 3)]);
        for (let i = 0; i < 2; i++) if (h(i + 14) < .6) put('bush', a + (i ? 1.4 : -1.4), .55, h(i) * 6, .8 + h(i + 16) * .5, leaf[Math.floor(h(i + 18) * 2)]);
        if (hash(c, 315) < .16) put('vogelhaus', a + 2.4, .6, hash(c, 316) * 6, 1, hex(['#ef8a72', '#7cb8d8', '#e8bc5c', '#9a8ad0'][Math.floor(hash(c, 317) * 4)])); if (hash(c, 318) < .1) put('schnecke', a - 2.2, .5, hash(c, 319) * 6, 1.1, flowers[Math.floor(hash(c, 320) * 5)]);
        continue;
      }
      if (L > .42) { // Wildwuchs
        const k = h(2), nT = k < .5 ? 1 + Math.floor(h(3) * 2.6) : 0;
        for (let i = 0; i < nT; i++) put(h(i + 4) < (o.alt ? .25 : .55) ? 'tree' : 'pine', h(6) * 6.3 + i * 2.2, .15 + i * .33, h(i + 9) * 6, (.8 + h(i + 11) * .5) * smooth(.3, .8, L), leaf[Math.floor(h(i + 13) * 3)]);
        if (k > .5 && k < .72) { put('shroom', h(5) * 6.3, .25, h(6) * 6, .9 + h(7) * .7, leaf[2]); if (h(8) < .5) put('shroom', h(5) * 6.3 + 2.5, .5, 1, .6, cry); } if (k > .72 && k < .82) for (let i = 0; i < 2; i++) put('sheep', h(5) * 6 + i * 2.4, .35, h(i + 6) * 6, 1 - i * .25);
        if (h(15) < .5) put('bush', h(16) * 6.3, .55, 0, .9, leaf[0]); if (h(17) < .25) put('rock', h(18) * 6.3, .5, h(19) * 6, .6 + h(20) * .5, rock);
      } else { if (h(17) < .38) put('rock', h(18) * 6.3, .4, h(19) * 6, .6 + h(20) * h(20) * 1.5, rock); if (h(21) < .13) put('crystal', h(22) * 6.3, .3, h(23) * 6, .8 + h(24) * .9, cry); }
    }
    this.saeume(out, rock, moss); return out;
  },
  /** Säume: Gras und Kiesel, wo der Boden kippt, an Ufern und neben Randsteinen. Eigene Schlüssel, damit der übrige Bewuchs bleibt, wie er ist. */
  saeume(out, rock, moss) {
    const P = this.p, { cells, R } = P;
    for (const o of cells) {
      const c = o.id, L = this.life[c]; if (o.pond || this.pond(c) || this.gf(c) || this.path[c] || this.pads.includes(c) || c === this.start || !this.empty(c)) continue;
      o.nb.forEach((q, k) => {
        if (this.gf(q)) return; const H = this.base(q) - o.alt, w = this.path[q], wo = H < 0 ? 0 : H > 0 ? 1 : this.pond(q) ? 2 : w && w !== 3 && w !== 5 && w !== 4 ? 3 : -1; if (wo < 0) return;
        const E = this.edgeDir(c, k), S = V.norm(V.tangent(V.sub(o.corners[(k + 1) % o.n], o.corners[k]), E)), ein = V.norm(V.tangent(V.sub(o.dir, E), E)), l = V.dist(o.corners[k], o.corners[(k + 1) % o.n]) * .84, z = (i, j) => hash(c * 7 + k, i, 330 + j);
        const setz = (type, i, tief, s, col, lift = 0) => { const d = V.norm(V.add(V.mad(E, ein, tief / R), V.mul(S, (z(i, 0) - .5) * l))), h = P.height(d, c); if (h < -.02 && wo === 2) return; out.push({ key: `${c}saum${k}/${i}`, type, p: V.mul(d, R + h + lift), up: d, f: V.rot(V.tangent(o.ax, d), d, z(i, 1) * 6.3), s, col, cell: c }); };
        const gras = i => V.lerp(moss[0], moss[1], .3 + z(i, 2) * .6), n = L < .3 ? 0 : [3, 2, 2, 2][wo]; for (let i = 0; i < n; i++) if (z(i, 3) < .35 + L * .6) setz('tuft', i, [.1, .16, .13, .07][wo] + z(i, 4) * [.12, .12, .1, .07][wo], .6 + z(i, 5) * .55, gras(i));
        if ((wo === 0 || wo === 1) && z(9, 3) < .3) setz('kiesel', 9, wo ? .2 : .14, .7 + z(9, 5) * .7, V.lerp(rock, C.white, .1 + z(9, 2) * .25), -.012);
      });
    }
  },

  /* ================= Speichern =================
     Version 2: 4 Byte Kopf, 2 Byte Anzahl, dann je 3 Byte. Baustein: Zelle 10 Bit, Etage 4, Farbe und Bauart 6. Zelle: Nummer 10 Bit, Weg 3, Höhe 2, Wasser geändert 1, Bewuchs 3, Würfel 4. */
  encode() {
    const b = [2, this.p.themeId, this.p.seed >> 8 & 255, this.p.seed & 255, this.count >> 8, this.count & 255], put = x => b.push(x >> 16 & 255, x >> 8 & 255, x & 255);
    this.vox.forEach((v, i) => { if (v) put(Math.floor(i / this.L) << 10 | i % this.L << 6 | v - 1); });
    this.p.cells.forEach((o, c) => { const x = this.path[c] << 10 | o.alt << 8 | (o.pond !== o.pond0) << 7 | this.feat[c] << 4 | this.vary[c] & 15; if (x) put(c << 13 | x); });
    let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  /** Beispielsiedlung: Burgberg mit Fluss, Altstadt, Mühle, Markt und Rummel */
  grow(seed) {
    const { cells, N } = this.p, r = rng(seed), S = this.start, U = cells[S], D = new Int16Array(N).fill(-1), Q = [S]; D[S] = 0; for (let i = 0; i < Q.length; i++) for (const q of cells[Q[i]].nb) if (D[q] < 0) { D[q] = D[Q[i]] + 1; Q.push(q); }
    const step = (c, dir, bend = 0) => { const o = cells[c], d = V.tangent(V.rot(dir, o.dir, bend), o.dir); return [o.nb.reduce((a, b) => V.dot(cells[a].dir, d) > V.dot(cells[b].dir, d) ? a : b), d]; }, line = (c, dir, n, bend = 0, w = .4) => { const L = []; for (let i = 0; i < n; i++) { [c, dir] = step(c, dir, bend + (r() - .5) * w); L.push(c); } return L; }, at = (a, n) => line(S, V.rot(U.ax, U.dir, a), n, 0, 0).pop();
    const a0 = r() * TAU, put = (c, hh, k, kind = 0) => { if (c === S || this.path[c]) return; for (let l = 0; l < hh; l++) { const y = cells[c].alt + l; if (y < this.L) this.set(c, y, kind * 8 + k + 1); } }, dry = c => { cells[c].pond = 0; }, ring = c => [c, ...cells[c].nb];
    const K = at(a0, 5), top = ring(K); for (const c of top) { cells[c].alt = 2; dry(c); } for (const c of new Set(top.flatMap(c => cells[c].nb))) if (cells[c].alt < 2 && c !== S) { cells[c].alt = 1; dry(c); }
    const out = [...new Set(top.flatMap(c => cells[c].nb))].filter(c => cells[c].alt === 1).sort((a, b) => D[b] - D[a]), spring = out[2]; let c = spring, dir = V.tangent(V.sub(cells[c].dir, cells[K].dir), cells[c].dir); cells[c].pond = 1; for (let i = 0; i < 8; i++) { [c, dir] = step(c, dir, .32); if (cells[c].alt < 2 && c !== S) { cells[c].pond = 1; if (i > 5) for (const q of cells[c].nb) if (!cells[q].alt && r() < .7) cells[q].pond = 1; } }
    const toCastle = line(S, V.rot(U.ax, U.dir, a0), 4, 0, 0), street = [...line(S, V.rot(U.ax, U.dir, a0 + 2.4), 6, .2), ...line(S, V.rot(U.ax, U.dir, a0 - 1.9), 6, -.2)]; for (const q of toCastle) this.path[q] = 2; for (const q of street) this.path[q] = 1;
    const M = at(a0 + Math.PI, 2); for (const q of ring(M)) if (q !== S && !cells[q].alt) { this.path[q] = 1; dry(q); }
    put(K, 5, 6, BURG); cells[K].nb.forEach((q, i) => { if (!this.path[q]) put(q, [2, 1, 3, 1, 2, 1][i % 6], 6, BURG); else { this.path[q] = 2; for (let l = 0; l < 2; l++) this.set(q, 2 + l, BURG * 8 + 7); } });
    const W = at(a0 + 1.35, 5); dry(W); put(W, 2, 3, MUEHLE); for (const q of cells[W].nb) if (!this.path[q] && !cells[q].pond && !cells[q].alt) this.feat[q] = 3;
    const J = at(a0 - 1.0, 5); dry(J); put(J, 2, 1, RUMMEL); const j2 = cells[J].nb.find(q => !this.path[q] && !cells[q].pond && !cells[q].alt); if (j2 !== undefined) put(j2, 1, 4, RUMMEL);
    const G = at(a0 + 3.6, 4); dry(G); put(G, 1, 4, GLAS); const Y = at(a0 + 2.9, 4); dry(Y); put(Y, 3, 2, MARKT); const T = at(a0 + 2.2, 8); for (const q of [T, ...cells[T].nb]) if (!this.path[q] && !cells[q].pond) this.feat[q] = 1;
    const main = Math.floor(r() * 8);
    for (const q of Q.filter(x => D[x] > 0 && D[x] < 8)) { if (this.path[q] || this.gf(q) || this.feat[q] || cells[q].alt || cells[q].pond && r() < .8) continue; const by = cells[q].nb.some(x => this.path[x]), bl = noise3(cells[q].dir[0] * 7 + seed % 50, cells[q].dir[1] * 7, cells[q].dir[2] * 7); this.vary[q] = Math.floor(r() * 16);
      if (r() < (by ? .66 : .1) + (bl - .5) * .6) { const t = r(), hh = t < .46 ? 1 : t < .78 ? 2 : t < .92 ? 3 : t < .97 ? 4 : 5; put(q, hh, (main + Math.floor(bl * 9)) % 8); } else if (r() < .1) this.feat[q] = 1 + Math.floor(r() * 2); }
    this.refresh();
  },
});
SM.Colony.decode = str => {
  try {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')), b = i => s.charCodeAt(i), ver = b(0); if ((ver !== 1 && ver !== 2) || !SM.THEMES[b(1)]) return null;
    const col = new SM.Colony(SM.makePlanet(b(1), b(2) << 8 | b(3))), n = b(4) << 8 | b(5), N = col.p.N;
    if (ver === 1) { if (s.length < 6 + n * 2) return null; for (let i = 0; i < n; i++) { const x = b(6 + i * 2) << 8 | b(7 + i * 2), v = x >> 3; if (v < N * 7) col.set(Math.floor(v / 7), v % 7, (x & 7) + 1); } for (let i = 6 + n * 2; i + 1 < s.length; i += 2) { const c = b(i) << 8 | b(i + 1); if (c < N) col.path[c] = 1; } }
    else { if (s.length < 6 + n * 3) return null; for (let i = 6; i + 2 < s.length; i += 3) { const x = b(i) << 16 | b(i + 1) << 8 | b(i + 2); if (i < 6 + n * 3) { const c = x >> 10, l = x >> 6 & 15, v = x & 63; if (c < N && l < col.L && v < SM.KINDS.length * 8) col.set(c, l, v + 1); } else { const c = x >> 13; if (c >= N) continue; const o = col.p.cells[c]; col.path[c] = Math.min(5, x >> 10 & 7); o.alt = x >> 8 & 3; if (x >> 7 & 1) o.pond = 1 - o.pond0; col.feat[c] = Math.min(4, x >> 4 & 7); col.vary[c] = x & 15; } } }
    col.refresh(); return col;
  } catch (e) { return null; }
};

SM.DISCOVERIES = [
  ['Häuser', [['kuppel', 'Kuppelhütte', 'Ein Haus steht ganz für sich.'], ['pilzhaus', 'Pilzhaus', 'Ein kleines Haus am Waldrand.'], ['jurte', 'Jurte', 'Manche Häuschen sind aus Stoff.'], ['almhuette', 'Almhütte', 'Ein kleines Haus hoch oben.'], ['dach', 'Gemeinsames Dach', 'Zwei Häuser rücken zusammen.'], ['steildach', 'Steildach', 'Dächer fallen verschieden aus.'], ['mansarde', 'Mansarde', 'Ein Dach mit Knick.'], ['schwung', 'Schwungdach', 'Ein Dach mit Bogen.'], ['gaube', 'Gaube', 'Ein Fenster schaut aus dem Dach.'], ['storch', 'Storchennest', 'Jemand zieht oben ein.'],
    ['spitz', 'Laternenturm', 'Ein schlanker Turm mit zwei Etagen.'], ['zwiebel', 'Zwiebelturm', 'Würfle einen schlanken Turm neu.'], ['pagode', 'Pagode', 'Dach über Dach über Dach.'], ['stern', 'Sternwarte', 'Drei Etagen, freie Sicht nach oben.'], ['hausuhr', 'Uhrenhaus', 'Ein Turm, der die Zeit kennt.'], ['leuchtturm', 'Leuchtturm', 'Ein hoher Turm am Wasser.'], ['rakete', 'Raketenturm', 'Noch höher. Und allein.'], ['ringturm', 'Ringturm', 'Ein Turm mit eigener Umlaufbahn.'], ['raumhaus', 'Raumstation', 'Ab der fünften Etage wird es blank.'],
    ['garten', 'Dachgarten', 'Ein flaches Dach zwischen höheren Nachbarn.'], ['pool', 'Dachpool', 'Ein Dachgarten zum Abtauchen.'], ['bruecke', 'Himmelsbrücke', 'Zwei Türme, dazwischen genau eine Lücke.'], ['lichter', 'Lichterkette', 'Zwei Häuser, die sich gegenüberstehen.'], ['biodom', 'Biodom', 'Ein Hof, ringsum von Häusern umschlossen.'], ['glashaus', 'Glashaus', 'Die Mitte eines großen gemeinsamen Dachs.'], ['stelzen', 'Stelzenhaus', 'Nimm das Erdgeschoss weg.'], ['schwebe', 'Schwebemodul', 'Weit oben, und nichts mehr darunter.'],
    ['fachwerk', 'Fachwerk', 'Häuser im Schatten einer Burg.'], ['ziegel', 'Backstein', 'Manche Reihen mögen es rot.'], ['hafen', 'Hafenviertel', 'Holzhäuser am Wasser.'], ['laden', 'Laden', 'Ein Haus an einem belebten Weg.'], ['erker', 'Erker', 'Etwas mehr Platz im Obergeschoss.'], ['efeu', 'Efeu', 'Wo viel wächst, klettert es auch.'], ['see', 'Haus am See', 'Bau direkt auf dem Wasser.']]],
  ['Burgen', [['zinnen', 'Zinnen', 'Der erste Stein einer Burg.'], ['wehrturm', 'Wehrturm', 'Zwei Etagen Burg.'], ['bergfried', 'Bergfried', 'Der höchste Turm der Burg.'], ['ecktuermchen', 'Ecktürmchen', 'Burgteile stehen nebeneinander.'], ['palas', 'Palas', 'Die Mitte einer Burg bekommt ein Dach.'], ['koenig', 'Königsschloss', 'Eine richtig große Burg.'], ['burgtor', 'Burgtor', 'Ein Weg führt mitten hindurch.'], ['zugbruecke', 'Zugbrücke', 'Das Burgtor liegt am Wasser.'], ['wasserburg', 'Wasserburg', 'Eine Burg im See.'], ['wehrgang', 'Steinbrücke', 'Zwei Burgtürme mit einer Lücke.'], ['burghof', 'Burghof', 'Burg ringsum, in der Mitte frei.'], ['wolkenschloss', 'Wolkenschloss', 'Nimm einer Burg den Boden.'], ['drache', 'Drache', 'Große Burgen ziehen jemanden an.']]],
  ['Besondere Gebäude', [['windmuehle', 'Windmühle', 'Eine Mühle, die Platz hat.'], ['wassermuehle', 'Wassermühle', 'Eine Mühle am Ufer.'], ['windrad', 'Windrad', 'Eine Mühle, die hoch hinaus will.'], ['saegewerk', 'Sägewerk', 'Zwei Mühlen tun sich zusammen.'], ['stand', 'Marktstand', 'Ein Markt fängt klein an.'], ['halle', 'Markthalle', 'Marktstände rücken zusammen.'], ['uhrturm', 'Uhrturm', 'Ein Markt wächst nach oben.'], ['rathaus', 'Rathaus', 'Ein hoher Markt mit Nachbarn.'], ['schwimmmarkt', 'Schwimmender Markt', 'Handel auf dem See.'], ['glaskuppel', 'Glaskuppel', 'Ein einzelnes Gewächshaus.'], ['orangerie', 'Orangerie', 'Mehrere Gewächshäuser.'], ['palmenhaus', 'Palmenhaus', 'Ein Gewächshaus mit zwei Etagen.'], ['aquarium', 'Aquarium', 'Ein Gewächshaus im See.'], ['kristallgarten', 'Kristallgarten', 'Glas neben Kristallen.'], ['karussell', 'Karussell', 'Ein bisschen Rummel.'], ['riesenrad', 'Riesenrad', 'Zwei Etagen Rummel.'], ['kettenkarussell', 'Kettenkarussell', 'Noch höher, noch schneller.'], ['zirkus', 'Zirkuszelt', 'Rummel neben Rummel.']]],
  ['Wege', [['weg', 'Laternenweg', 'Zieh einen Pfad über den Mond.'], ['gasse', 'Gasse', 'Ein Pfad zwischen Häusern.'], ['waldpfad', 'Waldpfad', 'Ein Pfad am Wald entlang.'], ['platz', 'Marktplatz', 'Viele Wege auf einem Fleck.'], ['treppe', 'Treppe', 'Ein Weg geht den Hügel hinauf.'], ['bogen', 'Torbogen', 'Ein Pfad führt mitten durch ein Haus.'], ['steg', 'Steg', 'Ein Pfad will über einen See.'], ['allee', 'Allee', 'Ein Weg mit Bäumen.'], ['steinbruecke', 'Brücke aus Stein', 'Eine Allee übers Wasser.'], ['gleis', 'Gleis', 'Leg die ersten Schienen.'], ['weiche', 'Weiche', 'Gleise verzweigen sich.'], ['haltestelle', 'Haltestelle', 'Ein Gleis am Haus.'], ['viadukt', 'Viadukt', 'Schienen übers Wasser.'], ['bergbahn', 'Bergbahn', 'Schienen den Hügel hinauf.'], ['bahn', 'Mondbahn', 'Vier Gleise am Stück, und sie fährt.'], ['sternenweg', 'Sternenweg', 'Ein Weg, der leuchtet.'], ['sternentor', 'Sternentor', 'Dort endet ein Sternenweg.'], ['feldmauer', 'Feldmauer', 'Eine Mauer in der Landschaft.'], ['hecke', 'Hecke', 'Eine Mauer neben Häusern oder Blumen.'], ['stadtmauer', 'Stadtmauer', 'Eine Mauer an der Burg. Oder eine sehr lange.'], ['mauertor', 'Mauertor', 'Wege auf beiden Seiten einer Mauer.']]],
  ['Landschaft', [['huegel', 'Hoher Hügel', 'Heb denselben Fleck zweimal an.'], ['fluss', 'Fluss', 'Zieh Wasser durch das Land.'], ['bergsee', 'Bergsee', 'Wasser auf einem Hügel.'], ['wasserfall', 'Wasserfall', 'Wasser sucht den Weg nach unten.'], ['enten', 'Enten', 'Ein kleiner See in guter Nachbarschaft.'], ['wal', 'Mondwal', 'Ein See, der wirklich groß ist.'], ['wald', 'Wald', 'Pflanz ein paar Bäume.'], ['weltenbaum', 'Weltenbaum', 'Ganz tief im Wald.'], ['bienen', 'Bienenwiese', 'Blumen, so weit man sieht.'], ['feld', 'Feld', 'Säe etwas aus.'], ['ernte', 'Ernte', 'Ein Feld an der Mühle.'], ['geode', 'Geode', 'Kristalle wachsen zusammen.'], ['pad', 'Landeplatz', 'Eine größere Siedlung bekommt Besuch.'], ['wolken', 'Eigene Wolken', 'Genug Leben für eine Atmosphäre.'], ['freund', 'Neuer Freund', 'Begrüße einen Moosling.']]],
];
SM.ALL_FINDS = SM.DISCOVERIES.flatMap(g => g[1]);
