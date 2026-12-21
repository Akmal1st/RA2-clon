'use strict';
// Binolarning voksel modellari (Temir Vodiyning o'z dizayni). 1 voksel = 1 dunyo birligi,
// model markazi — bino maydonining markazi. Holatlar: qurilish (5 bosqich), butun, shikastlangan, og'ir shikastlangan.
TB.VXB = (function () {
  const VX = TB.VX, M = VX.M, T = TB.TILE;
  const H = (a, b, c) => TB.U.hash(a, b, c);
  const built = new Map();

  // Beton poydevor (har bir binoning tagida), chetlari qiya
  function base(m, hw, hh, z = 2) {
    m.box(-hw + 1, hw - 1, -hh + 1, hh - 1, 0, z, M.concrete);
    m.paint(-hw + 1, hw - 1, -hh + 1, hh - 1, z - 0.6, z, M.steel, (x, y) => Math.abs(x) > hw - 2.6 || Math.abs(y) > hh - 2.6);
  }
  // Yo'l-yo'l ogohlantirish chizig'i (sariq-qora)
  function hazard(m, x0, x1, y0, y1, z0, z1) {
    m.paint(x0, x1, y0, y1, z0, z1, M.gold, (x, y) => Math.floor(x + y) % 4 < 2);
    m.paint(x0, x1, y0, y1, z0, z1, M.dark, (x, y) => Math.floor(x + y) % 4 >= 2);
  }
  // Derazalar qatori: devor yuzasida (y = const tomon) bo'yash
  function windowsY(m, x0, x1, y, z0, z1, step, mat = M.glass) {
    m.paint(x0, x1, y - 0.6, y + 0.6, z0, z1, mat, (x) => Math.floor(x - x0) % step < step - 2);
  }
  function windowsX(m, x, y0, y1, z0, z1, step, mat = M.glass) {
    m.paint(x - 0.6, x + 0.6, y0, y1, z0, z1, mat, (x2, y) => Math.floor(y - y0) % step < step - 2);
  }
  function emblem(m, cx, cy, z, s) {
    m.fill(cx - s, cx + s, cy - s, cy + s, z - 1, z, M.teamB, (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= s);
    m.fill(cx - s * 0.45, cx + s * 0.45, cy - s * 0.45, cy + s * 0.45, z - 1, z, M.white, (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= s * 0.45);
  }
  const light = (on, c = M.lightY) => (on ? c : M.dark);

  const DEF = {
    // Shtab: qo'mondonlik bloki, qiya tom, minora va antenna, qurilish krani
    hq(on) {
      const m = VX.model(96, 96, 64);
      base(m, 48, 48);
      m.box(-34, 30, -34, 34, 2, 24, M.concrete);
      m.box(-34, 30, -34, 34, 22, 24, M.steel);
      m.slope(-30, 4, -28, 28, 24, 36, 36, M.team);
      m.slope(4, 26, -28, 28, 24, 36, 26, M.team);
      windowsY(m, -30, 26, 34, 10, 18, 7);
      windowsX(m, 30, -30, 30, 10, 18, 7);
      m.box(-26, -10, -26, -10, 36, 52, M.concrete);       // boshqaruv minorasi
      m.box(-28, -8, -28, -8, 50, 54, M.team);
      m.paint(-26, -10, -26.6, -9.4, 44, 49, M.glass); m.paint(-10.6, -9.4, -26, -10, 44, 49, M.glass);
      m.box(-19, -17, -19, -17, 54, 64, M.dark);
      m.box(-20, -16, -20, -16, 62, 64, light(on, M.lightR));
      m.box(30, 44, 8, 30, 2, 12, M.concrete);             // kirish
      m.box(42, 44.5, 13, 25, 2, 10, M.dark);
      hazard(m, 34, 46, 6, 32, 2, 2.6);
      m.rod(16, -24, 36, 16, -24, 50, 1.4, M.rust);        // kran ustuni
      m.rod(16, -24, 50, 40, -24, 50, 1, M.rust);
      m.rod(36, -24, 50, 36, -24, 40, 0.4, M.dark);
      emblem(m, -6, 10, 36, 7);
      m.box(24, 28, -32, -28, 24, 26, light(on));
      return { body: m, h: 64 };
    },
    // Elektr stansiyasi: generator bloki va ikki sovutish minorasi
    power(on) {
      const m = VX.model(64, 64, 52);
      base(m, 32, 32);
      m.box(-26, 26, 4, 26, 2, 16, M.concrete);
      m.box(-26, 26, 4, 26, 14, 16, M.steel);
      windowsY(m, -22, 24, 26, 6, 11, 6);
      for (const [cx, cy] of [[-12, -10], [12, -10]]) {
        m.fill(cx - 11, cx + 11, cy - 11, cy + 11, 2, 44, M.concrete, (x, y, z) => {
          const r = 10.5 - Math.sin((z - 2) / 42 * Math.PI) * 2.8;
          const d = Math.hypot(x - cx, y - cy);
          return d <= r && (d >= r - 2.2 || z < 4);
        });
        m.paint(cx - 11, cx + 11, cy - 11, cy + 11, 34, 38, M.team);
        m.paint(cx - 11, cx + 11, cy - 11, cy + 11, 42, 44, M.dark);
      }
      m.rod(-12, 2, 10, -12, -2, 10, 1.6, M.steel); m.rod(12, 2, 10, 12, -2, 10, 1.6, M.steel);
      m.box(-6, 6, 8, 20, 16, 22, M.team);
      m.box(-2, 2, 26, 27, 6, 12, M.dark);
      m.box(18, 22, 20, 24, 16, 18, light(on));
      m.box(-22, -18, 20, 24, 16, 18, light(!on, M.lightG));
      return { body: m, h: 50 };
    },
    // Ruda zavodi: qayta ishlash bloki, ikki oltin rangli bak, yig'uvchi uchun tushirish maydoni
    refinery(on) {
      const m = VX.model(96, 96, 52);
      base(m, 48, 48);
      m.box(-40, 6, -40, 10, 2, 30, M.concrete);
      m.slope(-40, 6, -40, 10, 30, 36, 30, M.team);
      windowsY(m, -36, 2, 10, 14, 22, 8);
      windowsX(m, 6, -36, 6, 14, 22, 8);
      for (const [cx, cy] of [[-26, 24], [-6, 26]]) {
        m.cylZ(cx, cy, 9, 2, 26, M.steel);
        m.fill(cx - 9, cx + 9, cy - 9, cy + 9, 26, 30, M.steel, (x, y, z) => (x - cx) ** 2 + (y - cy) ** 2 <= (9 - (z - 26) * 1.6) ** 2);
        m.paint(cx - 9.5, cx + 9.5, cy - 9.5, cy + 9.5, 14, 18, M.gold);
      }
      m.box(12, 44, -38, 2, 2, 4, M.concrete);             // tushirish maydoni
      hazard(m, 12, 44, -38, -35, 3.4, 4);
      hazard(m, 12, 44, -1, 2, 3.4, 4);
      m.box(12, 40, -22, -14, 4, 18, M.rust);              // konveyer
      m.rod(12, -18, 18, 6, -18, 26, 3, M.rust);
      m.paint(12, 40, -22, -14, 17, 18, M.dark, (x) => Math.floor(x) % 3 === 0);
      m.cylZ(-30, -30, 3, 36, 46, M.dark);                  // mo'ri
      m.box(-31, -29, -31, -29, 46, 48, light(on, M.lightR));
      emblem(m, -16, -14, 36, 6);
      return { body: m, h: 48 };
    },
    // Kazarma: past bunker, qiya tom, eshik, qum qoplari, bayroq
    barracks(on) {
      const m = VX.model(64, 64, 44);
      base(m, 32, 32);
      m.box(-24, 22, -24, 18, 2, 18, M.olive);
      m.slope(-24, 22, -24, 18, 18, 26, 18, M.team);
      m.box(22, 26, -24, 18, 2, 14, M.olive);
      m.box(25.5, 26.6, -8, 4, 2, 12, M.dark);              // eshik
      windowsY(m, -20, 20, 18, 8, 12, 6, M.dark);
      for (let i = 0; i < 6; i++) m.cylY(-22 + i * 7, 3, 3, 21, 27, M.khaki);   // qum qoplari
      m.box(-20, -19, -20, -19, 26, 44, M.steel);           // bayroq ustuni
      m.box(-19, -11, -20, -19.4, 37, 43, M.teamB);
      m.box(14, 18, -20, -16, 18, 20, light(on));
      emblem(m, 0, -4, 26, 5);
      return { body: m, h: 40 };
    },
    // Texnika zavodi: katta yarim silindr tomli angar, keng darvoza (old tomoni +y)
    factory(on) {
      const m = VX.model(96, 96, 50);
      base(m, 48, 48);
      m.box(-42, 42, -40, 30, 2, 22, M.concrete);
      m.fill(-42, 42, -40, 30, 22, 44, M.team, (x, y, z) => ((x) / 42) ** 2 + ((z - 22) / 22) ** 2 <= 1);
      m.paint(-42, 42, -40, 30, 22, 44, M.steel, (x, y) => Math.floor(y) % 10 === 0);
      m.box(-26, 26, 29, 31, 2, 20, M.dark);                // darvoza
      m.paint(-26, 26, 29, 31.2, 2, 20, M.steel, (x, y, z) => Math.floor(z) % 4 === 0);
      hazard(m, -30, 30, 31, 34, 2, 2.6);
      m.box(-40, -30, 30, 44, 2, 14, M.concrete);
      windowsY(m, -39, -31, 44, 6, 11, 4);
      m.box(30, 42, 30, 44, 2, 10, M.steel);
      windowsX(m, 42, -36, 26, 8, 16, 8);
      m.box(-28, -24, 31, 32, 21, 23, light(on)); m.box(24, 28, 31, 32, 21, 23, light(!on));
      emblem(m, 0, -10, 45, 6);
      return { body: m, h: 46 };
    },
    // Ta'mirlash ustaxonasi: panjara ko'prik-kran ostida ta'mir maydoni va kichik ustaxona
    depot(on) {
      const m = VX.model(64, 64, 40);
      base(m, 32, 32);
      m.box(-28, 28, -10, 26, 2, 3, M.dark);                // ta'mir maydoni
      hazard(m, -28, 28, -10, -7, 3, 3.6);
      hazard(m, -28, 28, 23, 26, 3, 3.6);
      for (const x of [-26, 24]) for (const y of [-8, 22]) m.box(x, x + 2, y, y + 2, 3, 28, M.steel);   // kran ustunlari
      m.box(-26, 26, -8, -6, 26, 28, M.steel); m.box(-26, 26, 22, 24, 26, 28, M.steel);
      m.box(-4, 4, -8, 24, 24, 26, M.team);                 // ko'prik-kran
      m.rod(0, 8, 24, 0, 8, 14, 0.5, M.dark);
      m.box(-2, 2, 6, 10, 12, 14, M.rust);
      m.box(-26, 10, -26, -12, 2, 16, M.concrete);          // ustaxona
      m.box(-26, 10, -26, -12, 14, 16, M.team);
      windowsY(m, -22, 8, -12, 6, 11, 6, M.dark);
      m.box(12, 22, -26, -16, 2, 8, M.olive);               // ehtiyot qismlar
      m.box(14, 18, -24, -20, 8, 10, M.rust);
      m.box(-24, -20, -24, -20, 16, 18, light(on));
      m.box(-2, 2, -2, 2, 28, 30, light(on, M.lightG));
      return { body: m, h: 30 };
    },
    // Radar: boshqaruv bloki va panjara ustun (likopcha alohida aylanadi)
    radar(on) {
      const m = VX.model(64, 64, 40);
      base(m, 32, 32);
      m.box(-24, 10, -24, 24, 2, 16, M.concrete);
      m.box(-24, 10, -24, 24, 16, 18, M.team);
      windowsY(m, -20, 8, 24, 7, 12, 6);
      m.box(12, 22, -14, 14, 2, 8, M.steel);
      m.fill(2, 22, -10, 10, 2, 32, M.steel, (x, y, z) => {
        const r = 8 - (z - 2) * 0.17;
        return Math.abs(x - 12) <= r && Math.abs(y) <= r && (Math.abs(Math.abs(x - 12) - r) < 1.2 || Math.abs(Math.abs(y) - r) < 1.2) && (Math.floor(z) % 6 < 2 || Math.abs(Math.abs(x - 12) - Math.abs(y)) < 1.2);
      });
      m.box(-16, -12, -16, -12, 18, 20, light(on, M.lightG));
      emblem(m, -8, 0, 18, 5);
      return { body: m, h: 36, part: { kind: 'dish', pivot: [12, 0, 32] } };
    },
    // Super radar: beton asos, baland panjarali minora, tepada katta aylanadigan antenna, signal chiroqlari
    superradar(on) {
      const m = VX.model(64, 64, 64);
      base(m, 32, 32);
      m.box(-22, 22, -22, 22, 2, 10, M.concrete);
      m.box(-22, 22, -22, 22, 10, 12, M.team);
      windowsY(m, -18, 18, 22, 5, 8, 6);
      for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) m.box(x - 3, x + 3, y - 3, y + 3, 12, 15, M.steel);
      // to'rt oyoqli panjarali minora: tepaga torayadi, har 5 voksel ko'ndalang bog'lovchi
      m.fill(-14, 14, -14, 14, 12, 50, M.steel, (x, y, z) => {
        const r = 12 - (z - 12) * 0.2, ax = Math.abs(x), ay = Math.abs(y);
        if (ax > r + 1 || ay > r + 1) return false;
        const edgeX = Math.abs(ax - r) < 1.3, edgeY = Math.abs(ay - r) < 1.3;
        return (edgeX && edgeY) || ((edgeX || edgeY) && (Math.floor(z) % 5 === 0 || Math.abs(Math.max(ax, ay) - r) < 1.3 && Math.abs((ax + ay) - (z % 10) * 2.4) < 1.4));
      });
      m.box(-6, 6, -6, 6, 48, 52, M.dark);
      m.box(-7, 7, -7, 7, 50, 51, M.team);
      for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) m.box(x - 1, x + 1, y - 1, y + 1, 52, 54, light(on, M.lightR));
      m.box(-18, -14, 14, 18, 12, 22, M.steel); m.box(-17, -15, 15, 17, 22, 24, light(!on, M.lightB));
      emblem(m, 10, 0, 12, 5);
      return { body: m, h: 58, part: { kind: 'bigdish', pivot: [0, 0, 54] } };
    },
    bigdish(a) {
      const m = VX.model(40, 40, 22);
      const ca = Math.cos(a), sa = Math.sin(a);
      m.fill(-18, 18, -18, 18, 0, 22, M.white, (x, y, z) => {
        const u = x * ca + y * sa, v = -x * sa + y * ca;
        const r2 = v * v + (z - 11) ** 2;
        if (r2 > 150) return false;
        return Math.abs(u - (-5 + r2 / 22)) < 1.2;
      });
      // markaziy nurlatgich va oldga chiqqan qabul qiluvchi
      m.rod(0, 0, 11, ca * 7, sa * 7, 11, 0.8, M.dark);
      m.sphere(ca * 7.5, sa * 7.5, 11, 1.3, M.lightB);
      m.box(-1.5, 1.5, -1.5, 1.5, 0, 11, M.dark);
      return m;
    },
    // Ruda qazib chiqaruvchi mexanizm (oltin chiqish joyi): beton maydoncha, panjarali burg'ulash minorasi,
    // yuqori-past yuruvchi burg'u, dvigatel, va oltin bo'laklarini chetga chiqaradigan konveyer. a — animatsiya fazasi.
    minerig(a) {
      const m = VX.model(34, 34, 40);
      const ph = Math.sin(a), on = Math.cos(a) > 0;
      m.box(-13, 13, -13, 13, 0, 2, M.concrete);
      m.paint(-13, 13, -13, 13, 1, 2, M.lightY, (x, y) => (Math.abs(x) > 11.5 || Math.abs(y) > 11.5) && Math.floor((x + y + 40) / 2) % 2 === 0);
      m.paint(-13, 13, -13, 13, 1, 2, M.dark, (x, y) => (Math.abs(x) > 11.5 || Math.abs(y) > 11.5) && Math.floor((x + y + 40) / 2) % 2 === 1);
      // quduq og'zi: po'lat halqa, ichida oltin yaltiraydi
      m.fill(-5, 5, -5, 5, 2, 4, M.steel, (x, y) => { const r = Math.hypot(x, y); return r <= 5 && r >= 3.4; });
      m.fill(-3.4, 3.4, -3.4, 3.4, 1.4, 2.2, M.gold, (x, y) => Math.hypot(x, y) < 3.4);
      // to'rt oyoqli panjarali minora
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        m.rod(sx * 9, sy * 9, 2, sx * 2, sy * 2, 30, 0.6, M.steel);
        m.box(sx * 9 - 1.5, sx * 9 + 1.5, sy * 9 - 1.5, sy * 9 + 1.5, 2, 3, M.dark);
      }
      for (const z of [10, 18, 25]) {
        const r = 9 - (z - 2) * 0.25;
        for (const [ax, ay, bx, by] of [[r, r, r, -r], [r, -r, -r, -r], [-r, -r, -r, r], [-r, r, r, r]]) m.rod(ax, ay, z, bx, by, z, 0.35, M.steel);
      }
      m.rod(9, 9, 2, -7, 7, 10, 0.3, M.steel); m.rod(-9, -9, 2, 7, -7, 10, 0.3, M.steel);
      // tepa blok, signal chirog'i
      m.box(-3, 3, -3, 3, 29, 33, M.lightY);
      m.box(-1, 1, -1, 1, 33, 35, on ? M.lightR : M.dark);
      // burg'u: tepadan quduqqa tushadigan quvur va yuqori-past yuruvchi kallak
      const hz = 9 + ph * 3;
      m.rod(0, 0, 29, 0, 0, hz, 0.7, M.steel);
      m.box(-2.4, 2.4, -2.4, 2.4, hz - 2, hz + 1, M.dark);
      m.box(-2.6, 2.6, -2.6, 2.6, hz - 0.5, hz, M.lightY);
      m.rod(0, 0, hz - 2, 0, 0, 2, 0.6, M.steel);
      // dvigatel bloki va mo'risi
      m.box(-12, -5, 5, 12, 2, 8, M.olive);
      m.paint(-12.1, -4.9, 4.9, 12.1, 2, 8, M.dark, (x, y, z) => z > 4 && z < 6.5 && Math.floor(y) % 2 === 0 && x < -11);
      m.box(-11, -9, 7, 9, 8, 13, M.dark);
      if (on) m.box(-11, -9, 7, 9, 13, 14, M.rock);
      m.rod(-5, 8, 6, -2, 2, 12, 0.4, M.dark);
      // konveyer: quduqdan o'ngga, oltin bo'laklari harakatlanadi
      m.slope(4, 15, -4, -1, 4, 4, 9, M.tread);
      m.box(14, 16, -4.5, -0.5, 2, 9, M.steel);
      for (let k = 0; k < 3; k++) {
        const t = ((a / (Math.PI * 2)) + k / 3) % 1, x = 5 + t * 9, z = 4.6 + t * 4.6;
        m.box(x - 0.8, x + 0.8, -3.2, -1.8, z, z + 1.4, M.gold);
      }
      // to'kilgan oltin uyumi
      m.fill(10, 16, -12, -4, 2, 6, M.gold, (x, y, z) => ((x - 13) / 3) ** 2 + ((y + 8) / 4) ** 2 + ((z - 2) / 4) ** 2 <= 1);
      return m;
    },
    dish(a) {
      const m = VX.model(30, 30, 16);
      const ca = Math.cos(a), sa = Math.sin(a);
      // aylanadigan likopcha: tekislikka nisbatan og'ma parabola
      m.fill(-13, 13, -13, 13, 0, 16, M.white, (x, y, z) => {
        const u = x * ca + y * sa, v = -x * sa + y * ca;   // u — likopcha yo'nalishi
        const r2 = v * v + (z - 8) ** 2;
        if (r2 > 81) return false;
        const surf = -4 + r2 / 14;
        return Math.abs(u - surf) < 1.1;
      });
      m.box(-1, 1, -1, 1, 0, 8, M.dark);
      return m;
    },
    // Pulemyot minorasi: beton dot (minora alohida)
    turret() {
      const m = VX.model(32, 32, 12);
      m.fill(-14, 14, -14, 14, 0, 9, M.concrete, (x, y, z) => Math.hypot(x, y) <= 13 - z * 0.35);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; m.sphere(Math.cos(a) * 12.5, Math.sin(a) * 12.5, 2, 2.5, M.khaki, 0); }
      return { body: m, h: 14, turret: 'turretT', pivot: [0, 0, 9] };
    },
    turretT() {
      const m = VX.model(24, 12, 6);
      m.cylZ(0, 0, 5, 0, 4, M.team);
      m.cylX(3, 11, 1.5, 2.2, 0.7, M.dark); m.cylX(3, 11, -1.5, 2.2, 0.7, M.dark);
      m.box(-2, 2, -2, 2, 4, 5, M.steel);
      return m;
    },
    // To'p minorasi: qalin poydevor, katta to'p minorasi
    cannon() {
      const m = VX.model(32, 32, 14);
      m.box(-14, 14, -14, 14, 0, 4, M.concrete);
      m.slope(-13, 13, -13, 13, 4, 10, 10, M.steel);
      m.paint(-14, 14, -14, 14, 3, 4, M.gold, (x, y) => Math.floor(x + y) % 4 < 2);
      return { body: m, h: 18, turret: 'cannonT', pivot: [0, 0, 10] };
    },
    cannonT() {
      const m = VX.model(40, 18, 9);
      m.slope(-8, 7, -7, 7, 0, 7, 5, M.team);
      m.cylX(6, 19, 0, 3.4, 1.5, M.steel);
      m.cylX(17, 19.5, 0, 3.4, 2, M.dark);
      m.box(-10, -7, -4, 4, 1, 6, M.dark);
      return m;
    },
    // Gaubitsa bunkeri: qum qoplari bilan o'ralgan beton chuqurlik, ichida uzun stvolli to'p
    howitzer() {
      const m = VX.model(64, 64, 16);
      base(m, 30, 30, 3);
      m.fill(-22, 22, -22, 22, 3, 10, M.concrete, (x, y) => Math.max(Math.abs(x), Math.abs(y)) >= 14);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; m.sphere(Math.cos(a) * 24, Math.sin(a) * 24, 4, 3.2, M.khaki, 3); }
      m.box(-13, 13, -13, 13, 3, 4, M.dark);
      for (const [x, y] of [[-18, -18], [18, -18], [-18, 18]]) m.box(x - 3, x + 3, y - 2, y + 2, 10, 13, M.olive);   // snaryad qutilari
      return { body: m, h: 30, turret: 'howitzerT', pivot: [0, 0, 6] };
    },
    howitzerT() {
      const m = VX.model(56, 20, 18);
      m.box(-8, 6, -7, 7, 0, 7, M.team);
      m.sbox(-6, 6, 6, 8, 2, 11, M.steel);
      m.rod(2, 0, 7, 26, 0, 15, 2.2, M.steel);
      m.rod(22, 0, 13.6, 27, 0, 15.4, 2.8, M.dark);
      m.box(-11, -7, -3, 3, 1, 6, M.dark);
      emblem(m, -2, 0, 8, 2);
      return m;
    },
    // Relsli to'p minorasi: sakkiz qirrali zirhli poydevor, ustida uzun qo'sh relsli to'p
    railgun() {
      const m = VX.model(32, 32, 14);
      m.prism([[-14, -6], [-6, -14], [6, -14], [14, -6], [14, 6], [6, 14], [-6, 14], [-14, 6]], 0, 4, M.concrete);
      m.prism([[-11, -5], [-5, -11], [5, -11], [11, -5], [11, 5], [5, 11], [-5, 11], [-11, 5]], 4, 10, M.steel);
      hazard(m, -12, 12, -12, 12, 3, 4);
      for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) m.cylZ(x, y, 1.4, 4, 11, M.dark);
      return { body: m, h: 22, turret: 'railgunT', pivot: [0, 0, 11] };
    },
    railgunT() {
      const m = VX.model(48, 16, 9);
      m.slope(-9, 6, -6, 6, 0, 6, 4, M.team);
      m.box(-11, -8, -4, 4, 1, 5, M.dark);                         // kondensator bloki
      m.sbox(2, 22, 1.4, 2.6, 2, 4.4, M.steel);                     // ikki rels
      for (let x = 4; x <= 18; x += 4) m.box(x, x + 1.4, -3, 3, 1.6, 4.8, M.violet);   // magnit halqalari
      m.sbox(21, 23, 1.2, 2.8, 2, 4.6, M.dark);
      m.box(-3, 1, -2, 2, 5.5, 7, M.lightB);
      return m;
    },
    // Qum girdobi minorasi: tosh poydevor, qumli voronka va tepada yonib turgan girdob yadrosi
    vortex(on) {
      const m = VX.model(32, 32, 30);
      m.fill(-14, 14, -14, 14, 0, 4, M.concrete, (x, y) => Math.hypot(x, y) <= 14);
      m.fill(-11, 11, -11, 11, 4, 14, M.khaki, (x, y, z) => Math.hypot(x, y) <= 11 - (z - 4) * 0.45);
      for (const z of [6, 9, 12]) m.paint(-11, 11, -11, 11, z, z + 1, M.rust, (x, y) => Math.hypot(x, y) <= 11);
      m.fill(-9, 9, -9, 9, 14, 22, M.team, (x, y, z) => { const r = Math.hypot(x, y); return r <= 4 + (z - 14) * 0.6 && r >= 2.6 + (z - 14) * 0.6; });
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; m.rod(Math.cos(a) * 8, Math.sin(a) * 8, 4, Math.cos(a) * 6, Math.sin(a) * 6, 20, 0.9, M.steel); }
      m.sphere(0, 0, 19, 2.6, on ? M.fire : M.rust);
      return { body: m, h: 30 };
    },
    // Tadqiqot markazi: shisha gumbaz va antennalar
    tech(on) {
      const m = VX.model(64, 64, 50);
      base(m, 32, 32);
      m.box(-26, 26, -26, 26, 2, 18, M.white);
      m.box(-26, 26, -26, 26, 16, 18, M.team);
      windowsY(m, -22, 22, 26, 6, 13, 5);
      windowsX(m, 26, -22, 22, 6, 13, 5);
      m.sphere(-2, -2, 18, 15, M.glass, 18);
      m.paint(-18, 14, -18, 14, 18, 34, M.steel, (x, y, z) => Math.abs(x + 2) < 0.8 || Math.abs(y + 2) < 0.8);
      m.box(18, 20, -22, -20, 18, 44, M.steel); m.box(17, 21, -23, -19, 42, 44, light(on, M.lightB));
      m.box(-22, -20, 18, 20, 18, 36, M.steel); m.box(-23, -19, 17, 21, 34, 36, light(!on, M.lightB));
      return { body: m, h: 36 };
    },
    // Aerodrom: vertolyot maydonchasi (H belgisi) va kichik minora
    // Aerodrom (3x2): uzun uchish yo'lagi, 4 ta to'xtash joyi va dispetcherlik minorasi
    airfield(on) {
      const m = VX.model(96, 64, 40);
      base(m, 48, 32, 3);
      m.paint(-44, 26, -12, 12, 2.4, 3, M.dark);                                   // uchish yo'lagi
      m.paint(-40, 22, -1, 1, 2.4, 3, M.white, (x) => Math.floor(x) % 8 < 4);       // markaziy chiziq
      for (const x of [-40, -24, -8, 8]) m.paint(x, x + 10, -28, -16, 2.4, 3, M.white, (x2, y) => Math.abs(y + 22) > 5);   // to'xtash joylari
      m.box(32, 44, 14, 28, 3, 26, M.concrete);
      m.box(30, 46, 12, 30, 26, 32, M.team);
      m.paint(30, 46, 11.4, 30.6, 27, 31, M.glass); m.paint(29.4, 46.6, 12, 30, 27, 31, M.glass);
      m.box(37, 39, 20, 22, 32, 40, M.dark); m.box(36.5, 39.5, 19.5, 22.5, 38, 40, light(on, M.lightR));
      for (const [x, y] of [[-44, -14], [24, -14], [-44, 12], [24, 12]]) m.box(x, x + 2, y, y + 2, 3, 4, light(on));
      m.box(28, 44, -28, -12, 3, 14, M.steel); m.slope(28, 44, -28, -12, 14, 18, 8, M.team);   // angar
      return { body: m, h: 32 };
    },
    // Kema zavodi: suv ustidagi dok, kran va angar
    shipyard(on) {
      const m = VX.model(96, 96, 56);
      m.sbox(-44, 44, 30, 44, 0, 6, M.concrete);           // dok qirg'oqlari
      m.box(-44, -30, -44, 44, 0, 6, M.concrete);
      m.paint(-44, 44, -44, 44, 5.4, 6, M.gold, (x, y) => (Math.abs(Math.abs(y) - 30) < 1 || Math.abs(x + 30) < 1) && Math.floor(x + y) % 4 < 2);
      m.box(-44, -30, -28, 28, 6, 30, M.team);              // angar
      m.fill(-44, -30, -28, 28, 30, 38, M.team, (x, y, z) => (y / 28) ** 2 + ((z - 30) / 8) ** 2 <= 1);
      m.box(-30, -29, -18, 18, 6, 26, M.dark);
      m.sbox(20, 24, 34, 38, 6, 46, M.rust);                // portal kran
      m.box(20, 24, -38, 38, 44, 48, M.rust);
      m.box(18, 26, -4, 4, 40, 44, M.steel);
      m.rod(22, 0, 40, 22, 0, 24, 0.4, M.dark);
      m.box(30, 34, 38, 42, 6, 8, light(on)); m.box(30, 34, -42, -38, 6, 8, light(!on));
      return { body: m, h: 46 };
    },
    // Orbital zarba stansiyasi: osmonga qaragan antennalar majmuasi, markazda nur emitteri
    orbital(on, charge) {
      const m = VX.model(64, 64, 64);
      base(m, 32, 32);
      m.box(-26, 26, -26, 26, 2, 12, M.white);
      m.box(-26, 26, -26, 26, 10, 12, M.team);
      m.fill(-14, 14, -14, 14, 12, 44, M.steel, (x, y, z) => Math.hypot(x, y) <= 10 - (z - 12) * 0.22);
      m.fill(-16, 16, -16, 16, 40, 50, M.white, (x, y, z) => { const r = Math.hypot(x, y); return r < 16 && Math.abs(z - (40 + r * r / 40)) < 1.2; });
      m.cylZ(0, 0, 2, 44, 58, M.dark);
      m.sphere(0, 0, 58, 2.6, charge > 0.99 ? M.lightB : charge > 0.5 ? M.violet : M.glass);
      for (const [x, y] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) { m.cylZ(x, y, 2, 12, 28, M.steel); m.box(x - 1, x + 1, y - 1, y + 1, 28, 30, light(on, M.lightB)); }
      return { body: m, h: 60 };
    },
    // Raketa shaxtasi: yerdagi qopqoqli shaxta, raketa tayyor bo'lganda qopqoq ochiladi
    missile(on, charge) {
      const m = VX.model(64, 64, 50);
      base(m, 32, 32, 4);
      m.box(-24, 24, -24, 24, 4, 8, M.concrete);
      hazard(m, -24, 24, -24, 24, 7.4, 8);
      m.box(-20, 20, -20, 20, 4, 8.4, M.steel);
      const open = charge > 0.99;
      if (open) {
        m.box(-14, 14, -14, 14, 4, 9, 0);
        m.cylZ(0, 0, 6, 0, 40, M.white); m.fill(-6, 6, -6, 6, 40, 48, M.teamB, (x, y, z) => Math.hypot(x, y) <= 6 - (z - 40) * 0.75);
        m.sbox(-18, -14, -14, 14, 8, 26, M.steel); // ochilgan qopqoqlar
      } else {
        m.paint(-14, 14, -14, 14, 8, 8.4, M.team);
        m.paint(-14, 14, -0.5, 0.5, 8, 8.4, M.dark);
      }
      m.box(18, 26, 18, 26, 4, 16, M.concrete); m.box(20, 24, 20, 24, 16, 18, light(on, M.lightR));
      return { body: m, h: open ? 50 : 20 };
    },
    // Fuqaro binosi: g'ishtli ikki qavatli uy, nishab tom, derazalar
    // Ko'p qavatli Fuqaro binolari
    house2(on) { return this.tower(2); },
    house3(on) { return this.tower(3); },
    tower(fl) {
      const top = 6 + fl * 14;
      const m = VX.model(64, 64, top + 14);
      m.box(-28, 28, -28, 28, 0, 1.5, M.concrete);
      m.box(-20, 20, -18, 18, 1.5, top, M.brick);
      for (let f = 0; f < fl; f++) { const z = 4 + f * 14; windowsY(m, -16, 18, 18, z + 2, z + 8, 7); windowsX(m, 20, -14, 16, z + 2, z + 8, 7); m.box(-21, 21, -19, 19, z + 11, z + 12, M.concrete); }
      m.box(-21, 21, -19, 19, top, top + 2, M.concrete);
      m.box(-8, 4, -6, 6, top + 2, top + 7, M.steel);          // tomdagi suv baki
      m.box(20, 21.4, -3, 3, 1.5, 9, M.wood);
      return { body: m, h: top + 4, neutral: true };
    },
    // Neytral Ustaxona: angar, ta'mir maydoni; "Temir qo'l" alohida aylanadi
    workshop(on) {
      const m = VX.model(64, 64, 30);
      base(m, 32, 32);
      m.box(-28, 4, -28, 4, 2, 20, M.steel); m.slope(-28, 4, -28, 4, 20, 26, 10, M.rust);
      m.box(-12, 4, 0, 4.6, 3, 16, M.dark);                    // darvoza
      m.box(6, 28, 6, 28, 2, 3, M.dark); hazard(m, 6, 28, 6, 8, 3, 3.6);
      m.box(-26, -20, 8, 14, 2, 8, M.olive); m.box(-18, -14, 10, 14, 2, 6, M.rust);
      m.cylZ(16, 16, 4, 3, 10, M.concrete);
      m.box(-2, 2, -26, -22, 26, 28, light(on));
      return { body: m, h: 28, neutral: true, turret: 'armT', pivot: [16, 16, 10] };
    },
    armT() {
      const m = VX.model(40, 12, 14);
      m.cylZ(0, 0, 3, 0, 4, M.gold);
      m.rod(0, 0, 3, 10, 0, 10, 1.6, M.gold);                 // yelka
      m.rod(10, 0, 10, 18, 0, 6, 1.3, M.gold);                // bilak
      m.box(17, 20, -2, 2, 3, 6, M.dark);                     // panja
      m.box(-1, 1, -1, 1, 4, 5, M.lightY);
      return m;
    },
    // Kuch maydoni generatori: uchta emitter ustun va markazda yonib turgan sfera
    forcegen(on) {
      const m = VX.model(64, 64, 40);
      base(m, 32, 32);
      m.prism([[-18, -8], [-8, -18], [8, -18], [18, -8], [18, 8], [8, 18], [-8, 18], [-18, 8]], 2, 8, M.steel);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const x = Math.cos(a) * 20, y = Math.sin(a) * 20; m.cylZ(x, y, 2.4, 2, 24, M.team); m.box(x - 2, x + 2, y - 2, y + 2, 24, 26, light(on, M.lightB)); }
      m.cylZ(0, 0, 6, 8, 14, M.dark);
      m.sphere(0, 0, 20, 7, on ? M.lightB : M.violet, 0);
      return { body: m, h: 30 };
    },
    // Qum-ruda bozori: chodirli rastalar, ruda uyumi va tarozi
    bazaar(on) {
      const m = VX.model(64, 64, 30);
      base(m, 32, 32);
      for (const [x, y] of [[-20, -20], [4, -20], [-20, 4]]) {
        m.box(x, x + 16, y, y + 14, 2, 7, M.wood);
        for (const [cx, cy] of [[x, y], [x + 15, y], [x, y + 13], [x + 15, y + 13]]) m.box(cx, cx + 1, cy, cy + 1, 7, 14, M.wood);
        m.slope(x - 1, x + 17, y - 1, y + 15, 14, 18, 8, M.team);
      }
      m.fill(8, 26, 8, 26, 2, 12, M.gold, (x, y, z) => Math.hypot(x - 17, y - 17) < 9 - z * 0.7);   // ruda uyumi
      m.box(-6, -2, 10, 14, 2, 12, M.steel); m.box(-10, 2, 11, 13, 12, 13, M.steel);
      m.box(-2, 2, -2, 2, 18, 20, light(on));
      return { body: m, h: 22 };
    },
    // Temir qalqon: zirhli poydevor, ustida ikki raketali uchirgich (faqat havoga)
    ironshield() {
      const m = VX.model(32, 32, 12);
      m.prism([[-14, -6], [-6, -14], [6, -14], [14, -6], [14, 6], [6, 14], [-6, 14], [-14, 6]], 0, 6, M.concrete);
      hazard(m, -12, 12, -12, 12, 5, 6);
      return { body: m, h: 16, turret: 'ironshieldT', pivot: [0, 0, 7] };
    },
    ironshieldT() {
      const m = VX.model(30, 20, 14);
      m.box(-5, 5, -5, 5, 0, 5, M.team);
      for (const y of [-4, 4]) { m.rod(-4, y, 5, 10, y, 12, 2.2, M.steel); m.rod(9, y, 11.5, 11, y, 12.5, 1.6, M.lightR); }
      return m;
    },
    // Zenit: qum qoplari ichida qo'sh stvolli tez otar
    flak() {
      const m = VX.model(32, 32, 10);
      m.box(-13, 13, -13, 13, 0, 3, M.concrete);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; m.sphere(Math.cos(a) * 12, Math.sin(a) * 12, 4, 2.6, M.khaki, 3); }
      return { body: m, h: 14, turret: 'flakT', pivot: [0, 0, 4] };
    },
    flakT() {
      const m = VX.model(30, 16, 14);
      m.cylZ(0, 0, 4, 0, 4, M.team);
      for (const y of [-2, 2]) m.rod(0, y, 5, 13, y, 12, 0.9, M.dark);
      m.box(-3, 3, -4, 4, 3, 7, M.steel);
      return m;
    },
    // Dengiz qal'asi: qirg'oqdagi tosh qal'a, katta to'p
    seafort(on) {
      const m = VX.model(64, 64, 26);
      base(m, 32, 32, 3);
      m.prism([[-26, -12], [-12, -26], [12, -26], [26, -12], [26, 12], [12, 26], [-12, 26], [-26, 12]], 3, 14, M.rock);
      m.paint(-26, 26, -26, 26, 12, 14, M.concrete, (x, y) => (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0);
      m.cylZ(0, 0, 12, 14, 16, M.steel);
      m.box(-22, -18, 18, 22, 14, 18, light(on));
      return { body: m, h: 30, turret: 'cannonT', pivot: [0, 0, 16] };
    },
    house(on) {
      const m = VX.model(64, 64, 46);
      m.box(-28, 28, -28, 28, 0, 1.5, M.concrete);
      m.box(-22, 22, -20, 20, 1.5, 26, M.brick);
      m.fill(-24, 24, -22, 22, 26, 40, M.roof, (x, y, z) => z <= 26 + (22 - Math.abs(y)) * 0.62);
      windowsY(m, -18, 20, 20, 6, 11, 8); windowsY(m, -18, 20, 20, 16, 21, 8);
      windowsX(m, 22, -16, 18, 6, 11, 8); windowsX(m, 22, -16, 18, 16, 21, 8);
      m.box(22, 23.4, -3, 3, 1.5, 9, M.wood);
      m.box(-12, -6, 6, 12, 34, 44, M.brick);              // mo'ri
      m.paint(-24, 24, -22, 22, 26, 40, M.dark, (x, y, z) => Math.abs(y) < 1);
      return { body: m, h: 40, neutral: true };
    },
  };

  // Devor bo'laklari: 4 qo'shni bitmaskasi (1 shimol, 2 sharq, 4 janub, 8 g'arb) bo'yicha ulanadi
  function wallModel(mask) {
    const m = VX.model(32, 32, 16);
    m.box(-6, 6, -6, 6, 0, 12, M.concrete);
    m.box(-7, 7, -7, 7, 12, 14, M.steel);
    if (mask & 1) m.box(-5, 5, -16, -6, 0, 11, M.concrete);
    if (mask & 4) m.box(-5, 5, 6, 16, 0, 11, M.concrete);
    if (mask & 2) m.box(6, 16, -5, 5, 0, 11, M.concrete);
    if (mask & 8) m.box(-16, -6, -5, 5, 0, 11, M.concrete);
    m.paint(-16, 16, -16, 16, 10, 11, M.team, (x, y) => Math.abs(x) <= 5 || Math.abs(y) <= 5);
    return { body: m, h: 14 };
  }
  for (let k = 0; k < 16; k++) DEF['wall' + k] = () => wallModel(k);
  DEF.wall = () => wallModel(10);

  // Qurilish bosqichi: model balandligining bir qismi va iskala
  function scaffold(src, frac) {
    const m = VX.model(src.sx, src.sy, src.sz);
    const zc = Math.max(3, src.sz * frac * 0.9);
    for (let z = 0; z < Math.min(src.sz, Math.ceil(zc)); z++) {
      const off = z * src.sy * src.sx;
      m.v.set(src.v.subarray(off, off + src.sy * src.sx), off);
    }
    const hw = src.sx / 2 - 3, hh = src.sy / 2 - 3, top = Math.min(src.sz - 1, zc + 10);
    for (const [x, y] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) m.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 0, top, M.gold);
    for (let z = 8; z < top; z += 8) {
      m.box(-hw, hw, -hh - 0.5, -hh + 0.5, z, z + 0.8, M.gold); m.box(-hw, hw, hh - 0.5, hh + 0.5, z, z + 0.8, M.gold);
      m.box(-hw - 0.5, -hw + 0.5, -hh, hh, z, z + 0.8, M.gold); m.box(hw - 0.5, hw + 0.5, -hh, hh, z, z + 0.8, M.gold);
    }
    return m;
  }
  // Shikast: tepadagi vokselllarning bir qismi yo'qoladi (teshik va singan qirralar)
  function damaged(src, lvl, seed) {
    const m = VX.model(src.sx, src.sy, src.sz);
    m.v.set(src.v);
    const n = lvl === 2 ? 9 : 4;
    for (let k = 0; k < n; k++) {
      const cx = (H(seed, k, 1) - 0.5) * src.sx * 0.7, cy = (H(seed, k, 2) - 0.5) * src.sy * 0.7;
      // eng baland nuqtani topib, o'sha yerdan sharsimon teshik
      let top = 0;
      for (let z = src.sz - 1; z > 0; z--) if (src.get(Math.floor(cx + src.ox), Math.floor(cy + src.oy), z)) { top = z; break; }
      if (top < 4) continue;
      const r = (lvl === 2 ? 6 : 4) + H(seed, k, 3) * 4;
      m.sphere(cx, cy, top + 1, r, 0, 3);
      m.paint(cx - r - 1.5, cx + r + 1.5, cy - r - 1.5, cy + r + 1.5, top - r - 1.5, top + 2, M.dark, (x, y, z) => Math.hypot(x - cx, y - cy, z - top - 1) < r + 1.5);
    }
    return m;
  }

  // states: frac (0..4 qurilish, 5 butun), dmg (0/1/2), on (chiroq), charge (superqurol)
  function get(kind, stage, dmg, on, charge = 0) {
    const ck = charge > 0.99 ? 2 : charge > 0.5 ? 1 : 0;
    const k = [kind, stage, dmg, on ? 1 : 0, ck].join('|');
    let r = built.get(k);
    if (r) return r;
    const fn = DEF[kind];
    if (!fn) return null;
    const src = fn.call(DEF, on, ck === 2 ? 1 : ck === 1 ? 0.6 : 0);
    let body = src.body;
    if (stage < 5) body = scaffold(body, (stage + 1) / 6);
    else if (dmg) body = damaged(body, dmg, kind.length * 7 + dmg);
    r = Object.assign({}, src, { body, turretM: src.turret ? DEF[src.turret].call(DEF) : null });
    built.set(k, r);
    return r;
  }
  function part(name, frame) {
    const k = 'p|' + name + '|' + frame;
    let r = built.get(k);
    if (!r) { r = DEF[name](frame / 16 * Math.PI * 2); built.set(k, r); }
    return r;
  }
  return { get, part, has: (k) => !!DEF[k] };
})();
