// Faqat Godot versiyasidagi obyektlarning voksel modellari (brauzer o'yiniga yuklanmaydi).
// godot-export.mjs sahifaga qo'shadi va TB.VXB ni shu modellar bilan kengaytiradi.
(function () {
  const VX = TB.VX, M = VX.M;
  const DEF = {
    // Neft minorasi: tebranma dastgoh va jamoa rangidagi sisterna
    derrick(on) {
      const m = VX.model(64, 64, 40);
      m.box(-31, 31, -31, 31, 0, 2, M.concrete);
      m.paint(-31, 31, -31, 31, 1.4, 2, M.steel, (x, y) => Math.abs(x) > 28 || Math.abs(y) > 28);
      m.cylZ(-15, -14, 11, 2, 18, M.steel); m.cylZ(-15, -14, 11, 12, 16, M.team); m.cylZ(-15, -14, 9, 18, 19, M.dark);
      m.rod(-15, -3, 5, -15, 14, 5, 1.6, M.rust); m.rod(-15, 14, 5, 6, 14, 5, 1.6, M.rust);
      m.box(-4, 26, 6, 20, 2, 4, M.dark);
      for (const s of [-4, 4]) { m.rod(4, 13 + s, 3, 9, 13, 26, 1.2, M.steel); m.rod(14, 13 + s, 3, 9, 13, 26, 1.2, M.steel); }
      m.box(-4, 1, 9, 17, 4, 11, M.team);                       // motor
      m.cylZ(23, 13, 3, 2, 7, M.rust);                          // quduq og'zi
      m.box(8, 24, -24, -10, 2, 10, M.concrete); m.box(8, 24, -24, -10, 10, 12, M.team);
      m.paint(12, 20, -10.6, -9.4, 5, 8, M.glass);
      m.box(15, 17, -18, -16, 12, 14, on ? M.lightY : M.dark);
      return { body: m, h: 40, part: { kind: 'derrickBeam', pivot: [9, 13, 9] } };
    },
    derrickBeam(a) {
      const m = VX.model(44, 12, 36), s = Math.sin(a) * 4;
      m.rod(-12, 0, 18 - s, 13, 0, 18 + s, 1.6, M.gold);
      m.box(12, 16, -2, 2, 15 + s, 22 + s, M.gold);             // "ot boshi"
      m.box(-14, -9, -2.5, 2.5, 14 - s, 20 - s, M.dark);        // posangi
      m.rod(14, 0, 1, 14, 0, 15 + s, 0.6, M.steel);
      return m;
    },
    // Kuzatuv minorasi: panjara ustun, jamoa rangidagi kabina, aylanuvchi projektor
    watchtower(on) {
      const m = VX.model(32, 32, 64);
      m.box(-14, 14, -14, 14, 0, 2, M.concrete);
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [x, y] of c) m.rod(x * 11, y * 11, 2, x * 7, y * 7, 38, 1.2, M.steel);
      for (let k = 0; k < 3; k++) {
        const z = 4 + k * 12, r = 11 - k * 1.3, q = r - 1.3;
        c.forEach(([x, y], i) => { const [u, v] = c[(i + 1) % 4]; m.rod(x * r, y * r, z, u * q, v * q, z + 11, 0.7, M.rust); });
      }
      m.box(-11, 11, -11, 11, 38, 40, M.dark);
      m.box(-9, 9, -9, 9, 40, 50, M.concrete); m.paint(-9.5, 9.5, -9.5, 9.5, 43, 47, M.glass, (x, y) => Math.abs(x) > 8 || Math.abs(y) > 8);
      m.box(-11, 11, -11, 11, 50, 53, M.team);
      m.box(-10, -8, -10, -8, 53, 56, on ? M.lightR : M.dark);
      return { body: m, h: 60, part: { kind: 'towerLamp', pivot: [0, 0, 53] } };
    },
    towerLamp(a) {
      const m = VX.model(20, 20, 12), x = Math.cos(a), y = Math.sin(a);
      m.cylZ(0, 0, 2, 0, 3, M.dark);
      m.rod(-x * 3, -y * 3, 5, x * 3, y * 3, 5, 2.6, M.steel);
      m.rod(x * 4, y * 4, 5, x * 5.5, y * 5.5, 5, 2.4, M.lightY);
      return m;
    },
  };
  const { get, part, has } = TB.VXB;
  TB.VXB.has = (k) => k in DEF || has(k);
  TB.VXB.get = (k, stage, dmg, on, ch) => (k in DEF ? DEF[k](on) : get(k, stage, dmg, on, ch));
  TB.VXB.part = (k, f) => (k in DEF ? DEF[k](f / 16 * Math.PI * 2) : part(k, f));
  window.GODOT_KINDS = ['derrick', 'watchtower'];
})();
