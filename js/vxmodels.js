'use strict';
// Texnikaning voksel modellari (Temir Bo'ronning o'z dizayni). 1 voksel = 1 dunyo birligi.
// Har bir model: hull (korpus, harakat kadri bilan), turret (minora, ixtiyoriy), pivot (minora o'qi korpusda).
TB.VXM = (function () {
  const VX = TB.VX, M = VX.M;
  const built = new Map();

  // Gusenitsa: yon tomonda zanjir bo'g'inlari kadr bo'yicha siljiydi, ichida g'ildiraklar
  function tracks(m, x0, x1, yIn, yOut, h, frame, wheels) {
    const r = h / 2;
    // zanjir: ikki yarim aylana + to'g'ri qism
    m.fill(x0, x1, yIn, yOut, 0, h, M.tread, (x, y, z) => {
      if (x < x0 + r) return (x - (x0 + r)) ** 2 + (z - r) ** 2 <= r * r;
      if (x > x1 - r) return (x - (x1 - r)) ** 2 + (z - r) ** 2 <= r * r;
      return true;
    });
    m.fill(x0, x1, -yOut, -yIn, 0, h, M.tread, (x, y, z) => {
      if (x < x0 + r) return (x - (x0 + r)) ** 2 + (z - r) ** 2 <= r * r;
      if (x > x1 - r) return (x - (x1 - r)) ** 2 + (z - r) ** 2 <= r * r;
      return true;
    });
    // bo'g'inlar (yuqori va pastki chiziqda yorqinroq tishlar)
    m.paint(x0, x1, -yOut, yOut, h - 1, h, M.dark, (x) => Math.floor(x - x0 + frame) % 3 === 0);
    m.paint(x0, x1, -yOut, yOut, 0, 1, M.dark, (x) => Math.floor(x - x0 + frame) % 3 === 0);
    // g'ildiraklar (tashqi tomonda)
    const n = wheels || Math.max(3, Math.round((x1 - x0) / 5));
    for (let i = 0; i < n; i++) {
      const cx = x0 + r + (x1 - x0 - 2 * r) * (n === 1 ? 0.5 : i / (n - 1));
      m.cylY(cx, r * 0.9, r * 0.62, yOut - 0.9, yOut, M.steel);
      m.cylY(cx, r * 0.9, r * 0.62, -yOut, -yOut + 0.9, M.steel);
      m.cylY(cx, r * 0.9, r * 0.25, yOut - 0.9, yOut, M.dark);
      m.cylY(cx, r * 0.9, r * 0.25, -yOut, -yOut + 0.9, M.dark);
    }
  }
  // G'ildirak juftligi (razvedka mashinasi, yuk mashinalari)
  function wheel(m, cx, y, r, w) {
    m.cylY(cx, r, r, y - w / 2, y + w / 2, M.tread);
    m.cylY(cx, r, r * 0.45, y - w / 2 - 0.1, y + w / 2 + 0.1, M.steel);
  }
  // Jamoa gerbi: yuqoridan qaraganda romb ichida nuqta (o'z belgimiz)
  function hazardStripe(m, x0, x1, y0, y1, z0, z1) {
    m.paint(x0, x1, y0, y1, z0, z1, M.gold, (x, y) => Math.floor(y + 20) % 3 < 1.5);
  }
  function emblem(m, cx, cy, z, s) {
    m.fill(cx - s, cx + s, cy - s, cy + s, z - 1, z, M.teamB, (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= s);
    m.fill(cx - s * 0.45, cx + s * 0.45, cy - s * 0.45, cy + s * 0.45, z - 1, z, M.white, (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= s * 0.45);
  }

  const DEF = {
    // Yengil tank: past, qiya old zirh, dumaloq minora
    ltank(f) {
      const m = VX.model(30, 20, 10);
      tracks(m, -13, 13, 5, 9, 5, f);
      m.slope(-12, 12, -7, 7, 3, 7, 7, M.team);
      m.slope(8, 14, -7, 7, 3, 7, 4, M.team);           // old qiya zirh
      m.sbox(-12, 13, 5, 9.6, 4.6, 5.4, M.team);         // qanotlar
      m.box(-13, -10, -6, 6, 3, 6.5, M.dark);            // orqa dvigatel
      m.paint(-11, -5, -5, 5, 6.5, 7, M.dark, (x) => Math.floor(x) % 2 === 0); // panjara
      m.sbox(-12, 12, 6.6, 7, 4.8, 5.6, M.teamB);        // yon chiziq
      m.box(12, 13.5, 4, 6, 4, 5, M.lightY); m.box(12, 13.5, -6, -4, 4, 5, M.lightY);
      return { hull: m, turret: this.ltankT(), pivot: [-1, 0, 7] };
    },
    ltankT() {
      const m = VX.model(32, 14, 7);
      m.fill(-7, 7, -6, 6, 0, 5, M.team, (x, y, z) => (x / 7) ** 2 + (y / 6) ** 2 <= 1 - (z / 9) ** 2);
      m.box(-8, -4, -4, 4, 0.5, 4, M.team);              // orqa quti
      m.box(5, 8, -2, 2, 1, 4, M.steel);                 // maska
      m.cylX(7, 16, 0, 2.6, 1.1, M.steel);               // stvol
      m.cylX(14, 16, 0, 2.6, 1.5, M.dark);               // dul tormozi
      m.cylZ(-2, 2.5, 1.6, 5, 6, M.steel);               // lyuk
      m.box(-5, -4, -4, -3, 4, 7, M.dark);               // antenna
      emblem(m, -1, -2.5, 5, 1.8);
      return m;
    },
    // Og'ir tank: katta korpus, qo'sh stvol
    htank(f) {
      const m = VX.model(34, 24, 11);
      tracks(m, -15, 15, 6, 11, 6, f, 5);
      m.slope(-14, 14, -8.5, 8.5, 3, 8, 8, M.team);
      m.slope(10, 16, -8.5, 8.5, 3, 8, 4.5, M.team);
      m.sbox(-14, 15, 6, 11.6, 5.6, 6.4, M.team);
      m.box(-15, -11, -7, 7, 3, 8.5, M.dark);
      m.paint(-13, -6, -6, 6, 8, 8.6, M.dark, (x) => Math.floor(x) % 2 === 0);
      m.sbox(-6, 4, 9, 11.2, 6.4, 8.4, M.steel);         // yon qutilar
      m.sbox(-14, 14, 8, 8.5, 5.8, 6.6, M.teamB);
      m.box(14, 15.5, 5, 7, 5, 6, M.lightY); m.box(14, 15.5, -7, -5, 5, 6, M.lightY);
      return { hull: m, turret: this.htankT(), pivot: [-2, 0, 8] };
    },
    htankT() {
      const m = VX.model(38, 18, 8);
      m.slope(-9, 8, -7.5, 7.5, 0, 6, 5, M.team);
      m.slope(5, 9, -6, 6, 0, 5, 3, M.team);
      m.box(-11, -8, -5, 5, 0.5, 5, M.dark);
      m.cylX(8, 19, 2.2, 2.6, 1.1, M.steel); m.cylX(8, 19, -2.2, 2.6, 1.1, M.steel);
      m.cylX(17, 19, 2.2, 2.6, 1.4, M.dark); m.cylX(17, 19, -2.2, 2.6, 1.4, M.dark);
      m.cylZ(-3, 3, 2, 6, 7, M.steel); m.box(-3.5, -2.5, -2.5, -1.5, 6.5, 7.5, M.steel);
      m.box(-7, -6, 5, 6, 5, 8, M.dark);
      emblem(m, -2, -3.5, 6, 2);
      return m;
    },
    // Razvedka: 4 g'ildirakli zirhli mashina, kichik pulemyot minorasi
    scout(f) {
      const m = VX.model(24, 16, 9);
      m.slope(-10, 10, -5.5, 5.5, 2.5, 6, 6, M.team);
      m.slope(4, 11, -5.5, 5.5, 2.5, 6, 3.5, M.team);
      m.slope(2, 6, -4.5, 4.5, 6, 6, 6, M.team);
      m.paint(3.5, 6.5, -4, 4, 4.5, 6, M.glass);
      for (const x of [-6.5, 6.5]) { wheel(m, x, 5.6, 2.6, 2); wheel(m, x, -5.6, 2.6, 2); }
      m.sbox(-9, 9, 5.5, 6, 4, 4.8, M.teamB);
      m.box(-10.5, -9.5, -4, 4, 3, 5, M.dark);
      m.box(10, 11, 3, 4.5, 3.5, 4.5, M.lightY); m.box(10, 11, -4.5, -3, 3.5, 4.5, M.lightY);
      return { hull: m, turret: this.scoutT(), pivot: [-2, 0, 6] };
    },
    scoutT() {
      const m = VX.model(18, 8, 5);
      m.cylZ(0, 0, 3, 0, 2.5, M.team);
      m.cylX(1, 8, 0, 1.6, 0.6, M.dark);
      m.box(-1, 2, -1.5, 1.5, 1.5, 3.2, M.steel);
      return m;
    },
    // Artilleriya: gusenitsali shassi, ko'tarilgan uzun stvol (minora — butun qurilma)
    arty(f) {
      const m = VX.model(30, 20, 8);
      tracks(m, -13, 12, 5, 9, 5, f);
      m.box(-12, 11, -6.5, 6.5, 3, 6, M.team);
      m.slope(7, 13, -6.5, 6.5, 3, 6, 4, M.team);
      m.sbox(-12, 12, 5, 9.5, 4.6, 5.3, M.team);
      m.sbox(-10, 10, 6.4, 6.8, 4.8, 5.4, M.teamB);
      m.box(-13, -12, -5, 5, 1, 4, M.dark);               // tayanch
      return { hull: m, turret: this.artyT(), pivot: [-3, 0, 6] };
    },
    artyT() {
      const m = VX.model(44, 14, 14);
      m.box(-6, 5, -5, 5, 0, 4, M.team);
      m.box(-6, -2, -5, 5, 4, 6, M.team);
      m.sbox(-3, 4, 3.5, 5, 0, 7, M.steel);               // stvol ushlagichi
      m.rod(0, 0, 5, 20, 0, 12, 1.5, M.steel);
      m.rod(16, 0, 10.6, 21, 0, 12.4, 2, M.dark);
      m.cylY(0, 5, 2.2, -3.4, 3.4, M.dark);
      emblem(m, -4, 0, 6, 1.8);
      return m;
    },
    // Lazer tanki: silliq korpus, linzali emitter
    laser(f) {
      const m = VX.model(30, 20, 10);
      tracks(m, -13, 13, 5, 9, 5, f);
      m.slope(-12, 12, -7, 7, 3, 7, 7, M.team);
      m.slope(6, 14, -7, 7, 3, 7, 3.5, M.team);
      m.sbox(-12, 13, 5, 9.6, 4.6, 5.4, M.team);
      m.sbox(-10, 8, 6.6, 7, 5, 6, M.lightB);
      m.box(-13, -10, -5, 5, 3, 6.5, M.dark);
      // Qalqon generatorlari: korpus chetlarida to'rtta ko'k emitter
      for (const [x, y] of [[-9, 6.5], [-9, -6.5], [8, 6.5], [8, -6.5]]) { m.cylZ(x, y, 1.1, 6, 8.5, M.steel); m.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 8.5, 9.5, M.lightB); }
      return { hull: m, turret: this.laserT(), pivot: [-1, 0, 7] };
    },
    laserT() {
      const m = VX.model(30, 14, 9);
      m.sphere(-1, 0, 0, 6.2, M.team, 0);
      m.box(-8, -4, -3, 3, 0, 3.5, M.dark);
      m.cylX(4, 13, 0, 3.2, 1.3, M.steel);
      m.cylX(10, 13, 0, 3.2, 2, M.violet);
      m.sphere(13.2, 0, 3.2, 1.3, M.lightB);
      m.sbox(-3, 2, 5, 6, 1, 3, M.violet);
      return m;
    },
    // Olovli tank: orqada ikki yoqilg'i bak, qisqa sopla
    flame(f) {
      const m = VX.model(42, 20, 11);
      tracks(m, -13, 13, 5, 9, 5, f);
      m.slope(-12, 12, -7, 7, 3, 7, 7, M.team);
      m.slope(8, 14, -7, 7, 3, 7, 4, M.team);
      m.sbox(-12, 13, 5, 9.6, 4.6, 5.4, M.team);
      m.cylX(-12, -2, 3.3, 9.2, 2.3, M.rust); m.cylX(-12, -2, -3.3, 9.2, 2.3, M.rust);
      m.cylX(-12.5, -11.5, 3.3, 9.2, 2.4, M.dark); m.cylX(-12.5, -11.5, -3.3, 9.2, 2.4, M.dark);
      m.sbox(-12, 12, 6.6, 7, 4.8, 5.6, M.teamB);
      // Taran: old tomonda pona shaklidagi po'lat tumshuq va tishlar
      m.fill(13, 18, -8, 8, 1, 6.5, M.steel, (x, y) => Math.abs(y) <= 8 - (x - 13) * 1.2);
      for (const y of [-5, 0, 5]) m.rod(15, y, 3.5, 19.5, y * 0.6, 3.5, 0.8, M.dark);
      hazardStripe(m, 13, 14, -7.5, 7.5, 5.5, 6.5);
      return { hull: m, turret: this.flameT(), pivot: [4, 0, 7] };
    },
    flameT() {
      const m = VX.model(22, 10, 6);
      m.fill(-4, 4, -4, 4, 0, 3.5, M.team, (x, y) => x * x + y * y <= 16);
      m.cylX(2, 9, 0, 2, 1.2, M.dark);
      m.cylX(8, 10, 0, 2, 1.5, M.rust);
      m.box(9.5, 10.5, -0.6, 0.6, 1.4, 2.6, M.fire);
      return m;
    },
    // Kriyo tank: oq-ko'k korpus, muz kristalli emitter, sovutish quvurlari
    cryo(f) {
      const m = VX.model(30, 20, 10);
      tracks(m, -13, 13, 5, 9, 5, f);
      m.slope(-12, 12, -7, 7, 3, 7, 7, M.team);
      m.slope(6, 14, -7, 7, 3, 7, 3.5, M.team);
      m.sbox(-12, 13, 5, 9.6, 4.6, 5.4, M.white);
      m.cylX(-12, 0, 4, 8, 1.4, M.white); m.cylX(-12, 0, -4, 8, 1.4, M.white);
      m.box(-13, -10, -5, 5, 3, 6.5, M.dark);
      return { hull: m, turret: this.cryoT(), pivot: [0, 0, 7] };
    },
    cryoT() {
      const m = VX.model(26, 12, 8);
      m.fill(-5, 5, -5, 5, 0, 4, M.team, (x, y) => x * x + y * y <= 25);
      m.cylX(3, 10, 0, 2.4, 1.1, M.steel);
      m.fill(9, 13, -2.4, 2.4, 0, 5, M.lightB, (x, y, z) => Math.abs(x - 11) + Math.abs(y) + Math.abs(z - 2.4) <= 2.6);
      m.box(-4, -1, -1, 1, 4, 5.5, M.white);
      return m;
    },
    // Raketa yuk mashinasi: g'ildirakli kabina va orqada aylanuvchi raketa bloki
    rtruck(f) {
      const m = VX.model(32, 18, 10);
      m.box(-13, 13, -5.5, 5.5, 2.5, 4.5, M.dark);
      m.slope(6, 13, -5.5, 5.5, 4.5, 9, 7, M.team);
      m.paint(11.5, 12.5, -4.5, 4.5, 6, 8, M.glass);
      m.box(-13, 6, -5.5, 5.5, 4.5, 5.5, M.team);
      for (const x of [-9, -3, 9]) { wheel(m, x, 5.6, 2.6, 2); wheel(m, x, -5.6, 2.6, 2); }
      m.sbox(-12, 5, 5.2, 5.8, 5, 5.6, M.teamB);
      return { hull: m, turret: this.rtruckT(), pivot: [-4, 0, 5.5] };
    },
    rtruckT() {
      const m = VX.model(20, 12, 9);
      m.box(-4, 3, -3, 3, 0, 1.5, M.steel);
      m.slope(-6, 7, -4.5, 4.5, 1.5, 4, 7.5, M.olive);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) m.box(6.4, 7.2, -3.6 + i * 2.2, -2.4 + i * 2.2, 3 + j * 2.4, 4.6 + j * 2.4, M.dark);
      return m;
    },
    // Amfibiya tanki: qayiqsimon germetik korpus, yon tomonda gusenitsalar, orqada eshkak-vintlar
    amphib(f) {
      const m = VX.model(32, 20, 10);
      tracks(m, -11, 11, 5.5, 9, 4, f);
      m.prism([[15, 0], [9, 6.5], [-12, 6.5], [-14, 4], [-14, -4], [-12, -6.5], [9, -6.5]], 2.5, 6.5, M.team);
      m.prism([[14, 0], [9, 5.5], [-11, 5.5], [-13, 3.5], [-13, -3.5], [-11, -5.5], [9, -5.5]], 6.5, 7.2, M.olive);
      m.sbox(-15, -13, 2, 4, 2, 4.5, M.dark);
      m.prism([[15, 0], [9, 6.5], [-12, 6.5], [-14, 4], [-14, -4], [-12, -6.5], [9, -6.5]], 2.5, 3.4, M.teamB);
      return { hull: m, turret: this.scoutT(), pivot: [0, 0, 7] };
    },
    // Dron to'dasi: uchta kichik to'rt parrakli dron
    drone() {
      const m = VX.model(28, 28, 5);
      for (const [cx, cy] of [[6, 0], [-5, 7], [-5, -7]]) {
        m.box(cx - 2, cx + 2, cy - 2, cy + 2, 1.5, 3.2, M.team);
        m.rod(cx - 3.5, cy - 3.5, 2.6, cx + 3.5, cy + 3.5, 2.6, 0.5, M.dark);
        m.rod(cx - 3.5, cy + 3.5, 2.6, cx + 3.5, cy - 3.5, 2.6, 0.5, M.dark);
        for (const [dx, dy] of [[-3.5, -3.5], [3.5, 3.5], [-3.5, 3.5], [3.5, -3.5]]) m.cylZ(cx + dx, cy + dy, 1.5, 3, 3.6, M.steel);
        m.box(cx + 1.6, cx + 2.4, cy - 0.5, cy + 0.5, 1, 1.8, M.lightG);
      }
      return { hull: m, turret: null };
    },
    // Ruda yig'uvchi: katta zirhli kombayn, ochiq bunker (yuk darajasi bilan oltin ko'rinadi)
    harvester(f, cargo) {
      const m = VX.model(34, 24, 13);
      tracks(m, -15, 15, 6, 11, 6, f, 5);
      m.box(-15, 15, -8.5, 8.5, 3, 7, M.khaki);
      m.box(6, 15, -8, 8, 7, 12, M.khaki);                // kabina
      m.paint(13, 15.1, -6, 6, 9, 11.5, M.glass);
      m.paint(7, 13, -8.1, 8.1, 9, 11.5, M.glass);
      m.box(-14, 5, -8.5, 8.5, 7, 11, M.khaki);           // bunker devori
      m.box(-13, 4, -7.5, 7.5, 7, 11, 0);                 // bunker ichi
      if (cargo > 0) m.fill(-13, 4, -7.5, 7.5, 7, 7.2 + cargo * 0.9, M.gold, (x, y, z) => z < 7.2 + cargo * 0.9 - Math.abs(y) * 0.12);
      m.box(15, 17, -7, 7, 1, 4, M.steel);                // old kurak
      m.paint(15, 17, -7, 7, 1, 4, M.dark, (x, y) => Math.floor(y) % 2 === 0);
      m.sbox(-14, 14, 8.5, 9, 5, 6, M.team);              // jamoa chizig'i
      m.box(9, 11, 3, 5, 12, 13, M.lightY);
      return { hull: m, turret: null };
    },
    // Ko'chma shtab: uzun 8 g'ildirakli yuk mashinasi, yig'ilgan kran va konteyner
    mcv(f) {
      const m = VX.model(40, 24, 13);
      for (const x of [-14, -8, 6, 12]) { wheel(m, x, 8.2, 3, 2.6); wheel(m, x, -8.2, 3, 2.6); }
      m.box(-18, 18, -7, 7, 3, 6, M.khaki);
      m.box(10, 18, -7, 7, 6, 11, M.khaki);               // kabina
      m.paint(16, 18.1, -5.5, 5.5, 8, 10.5, M.glass);
      m.box(-17, 8, -6.5, 6.5, 6, 11, M.team);            // konteyner
      m.paint(-17, 8, -6.6, 6.6, 7, 10, M.teamB, (x) => Math.floor(x) % 6 === 0);
      m.rod(-16, 0, 12, 6, 0, 12, 0.9, M.rust);           // kran
      m.box(-16, -14, -2, 2, 11, 13, M.rust);
      m.box(12, 14, 4, 6, 11, 12, M.lightY); m.box(12, 14, -6, -4, 11, 12, M.lightR);
      emblem(m, -5, 0, 11, 3);
      return { hull: m, turret: null };
    },
    // Hujumchi vertolyot: tor kabina, dum, raketa bloklari; parrak alohida
    heli() {
      const m = VX.model(36, 20, 12);
      m.fill(-6, 9, -3.5, 3.5, 2, 9, M.team, (x, y, z) => ((x - 1.5) / 7.5) ** 2 + (y / 3.5) ** 2 + ((z - 5.5) / 3.5) ** 2 <= 1);
      m.fill(4, 10, -2.6, 2.6, 4, 9, M.glass, (x, y, z) => ((x - 6) / 4.2) ** 2 + (y / 2.6) ** 2 + ((z - 6.5) / 2.6) ** 2 <= 1);
      m.rod(-6, 0, 6, -17, 0, 7, 1.3, M.team);
      m.box(-18, -15, -0.5, 0.5, 6, 11, M.team);           // dum qanoti
      m.cylY(-17, 9, 2.2, 0.5, 1.2, M.dark);               // dum parragi
      m.sbox(-3, 3, 3.5, 7.5, 4.5, 5.2, M.dark);           // qanotcha
      m.sbox(-2, 4, 6.4, 8, 3.2, 4.6, M.steel);            // raketa bloki
      m.sbox(-4, 6, 2.5, 3, 0, 0.8, M.dark);               // shassi
      m.sbox(-2, -1, 2.5, 3, 0.8, 3, M.dark); m.sbox(3, 4, 2.5, 3, 0.8, 3, M.dark);
      m.box(-1, 1, -1, 1, 9, 10.5, M.dark);                // parrak o'qi
      emblem(m, -10, 0, 7.6, 1.4);
      return { hull: m, turret: null };
    },
    // Burgut qiruvchisi: ingichka fyuzelyaj, orqaga qayrilgan delta qanotlar, ikki dum qanoti
    jet() {
      const m = VX.model(36, 30, 9);
      m.fill(-14, 15, -2.2, 2.2, 1, 5.4, M.team, (x, y, z) => (y / (2.2 - Math.max(0, x - 8) * 0.28)) ** 2 + ((z - 3.2) / 2.2) ** 2 <= 1);
      m.fill(4, 11, -1.5, 1.5, 4, 6.4, M.glass, (x, y, z) => ((x - 7.5) / 3.5) ** 2 + (y / 1.5) ** 2 + ((z - 4.2) / 2.2) ** 2 <= 1);
      m.fill(-10, 6, -13, 13, 2.4, 3.4, M.team, (x, y) => Math.abs(y) <= 2 + (6 - x) * 0.7 && x >= -10 + Math.max(0, Math.abs(y) - 8) * 0.6);
      m.paint(-10, 6, -13, 13, 2.4, 3.4, M.teamB, (x, y) => Math.abs(y) > 2 + (6 - x) * 0.7 - 1.4);
      m.fill(-14, -8, -6, 6, 2.6, 3.4, M.team, (x, y) => Math.abs(y) <= (x + 14) * 0.9);
      m.sbox(-14, -10, 1.6, 2.4, 3.4, 8, M.team);                   // dum qanotlari
      m.cylX(-16, -13, 0, 3.2, 1.5, M.dark);                        // soplo
      m.box(-16.5, -16, -1, 1, 2.6, 3.8, M.fire);
      m.sbox(-2, 3, 6.5, 7.3, 1.6, 2.4, M.steel);                   // raketalar
      emblem(m, -4, 7, 3.6, 1.4);
      return { hull: m, turret: null };
    },
    // Qarchig'ay bombardimonchisi: keng to'g'ri qanot, to'rtta dvigatel, katta bomba bo'limi
    bomber() {
      const m = VX.model(44, 44, 11);
      m.fill(-19, 19, -3.2, 3.2, 1, 7.4, M.team, (x, y, z) => (y / (3.2 - Math.max(0, x - 13) * 0.4)) ** 2 + ((z - 4.2) / 3.2) ** 2 <= 1);
      m.fill(12, 18, -2, 2, 5, 7.6, M.glass, (x, y, z) => ((x - 15) / 3) ** 2 + (y / 2) ** 2 + ((z - 5.4) / 2.2) ** 2 <= 1);
      m.fill(-5, 5, -21, 21, 4, 5.2, M.team, (x, y) => x <= 5 - Math.abs(y) * 0.12 && x >= -5 + Math.abs(y) * 0.05);
      m.paint(-5, 5, -21, 21, 4, 5.2, M.teamB, (x, y) => Math.abs(y) > 18);
      for (const y of [-14, -7.5, 7.5, 14]) { m.cylX(-3, 6, y, 3.6, 1.6, M.dark); m.cylX(5.5, 6.5, y, 3.6, 1.2, M.steel); }
      m.fill(-19, -14, -8, 8, 4.4, 5.4, M.team, (x, y) => Math.abs(y) <= (x + 19) * 1.6);
      m.box(-19, -15, -0.6, 0.6, 5.4, 10.5, M.team);                // dum qanoti
      m.box(-6, 6, -2.4, 2.4, 0.4, 1.4, M.dark);                    // bomba bo'limi eshiklari
      emblem(m, 0, 15, 5.6, 1.8);
      return { hull: m, turret: null };
    },
    rotor(a) {
      const m = VX.model(36, 36, 2);
      for (let k = 0; k < 2; k++) {
        const c = Math.cos(a + k * Math.PI / 2) * 16, s = Math.sin(a + k * Math.PI / 2) * 16;
        m.rod(-c, -s, 0.6, c, s, 0.6, 0.7, M.dark);
      }
      return m;
    },
    // Patrul kemasi: o'tkir burun, kichik ko'prik, pulemyot minorasi
    gunboat() {
      const m = VX.model(36, 16, 10);
      m.prism([[17, 0], [8, 6], [-15, 6], [-17, 4.5], [-17, -4.5], [-15, -6], [8, -6]], 0, 4, M.team);
      m.prism([[16, 0], [8, 5.2], [-14, 5.2], [-16, 3.8], [-16, -3.8], [-14, -5.2], [8, -5.2]], 4, 4.8, M.steel);
      m.box(-8, 2, -3.5, 3.5, 4.8, 8, M.team);
      m.paint(1.5, 2.1, -3, 3, 6, 7.5, M.glass);
      m.box(-5, -4, -0.5, 0.5, 8, 10, M.dark);
      m.prism([[17, 0], [8, 6], [-15, 6], [-17, 4.5], [-17, -4.5], [-15, -6], [8, -6]], 0, 1.2, M.teamB);
      return { hull: m, turret: this.gunT(), pivot: [8, 0, 4.8] };
    },
    gunT() {
      const m = VX.model(16, 8, 5);
      m.cylZ(0, 0, 2.6, 0, 2.2, M.steel);
      m.cylX(1, 7, 0.8, 1.5, 0.5, M.dark); m.cylX(1, 7, -0.8, 1.5, 0.5, M.dark);
      return m;
    },
    // Radar kreyseri: uzun korpus, baland ko'prik, aylanuvchi radar antennasi, orqada zenit raketalari
    cruiser() {
      const m = VX.model(48, 18, 18);
      m.prism([[23, 0], [12, 7.5], [-20, 7.5], [-23, 5], [-23, -5], [-20, -7.5], [12, -7.5]], 0, 5, M.team);
      m.prism([[22, 0], [12, 6.7], [-19, 6.7], [-22, 4.4], [-22, -4.4], [-19, -6.7], [12, -6.7]], 5, 5.8, M.steel);
      m.box(-4, 8, -4.5, 4.5, 5.8, 11, M.team);
      m.paint(7.5, 8.1, -4, 4, 9, 10.5, M.glass);
      m.cylZ(2, 0, 1, 11, 14, M.steel);
      m.fill(-3, 7, -4.5, 4.5, 14, 15.5, M.white, (x, y) => ((x - 2) / 5) ** 2 + (y / 4.5) ** 2 <= 1);   // radar antennasi
      m.box(1.5, 2.5, -0.5, 0.5, 15.5, 17, M.lightB);
      m.prism([[23, 0], [12, 7.5], [-20, 7.5], [-23, 5], [-23, -5], [-20, -7.5], [12, -7.5]], 0, 1.4, M.teamB);
      m.box(14, 17, -2.5, 2.5, 5.8, 7.5, M.dark);
      return { hull: m, turret: this.cruiserT(), pivot: [-13, 0, 5.8] };
    },
    cruiserT() {
      const m = VX.model(16, 12, 8);
      m.box(-3, 3, -3.5, 3.5, 0, 2.5, M.team);
      for (const y of [-2.2, 0, 2.2]) m.rod(-2, y, 3, 5, y, 6, 0.8, M.steel);
      return m;
    },
    // Suvosti kemasi: suv sathida ko'rinadigan uzun past korpus va kabina
    sub() {
      const m = VX.model(40, 12, 9);
      m.fill(-18, 18, -4, 4, 0, 3.4, M.dark, (x, y, z) => (x / 18) ** 2 + (y / 4) ** 2 + ((z - 1) / 2.6) ** 2 <= 1);
      m.fill(-17, 17, -3, 3, 2.6, 3.4, M.team, (x, y) => (x / 17) ** 2 + (y / 3) ** 2 <= 1);
      m.box(-2, 5, -1.6, 1.6, 3, 7, M.team);                   // kabina
      m.box(4.4, 5, -1.2, 1.2, 5.5, 6.4, M.glass);
      m.cylZ(0, 0, 0.4, 7, 9, M.steel);                        // periskop
      m.box(-17, -15, -0.4, 0.4, 2, 5, M.teamB);              // rul
      return { hull: m };
    },
    // Esminets: uzun korpus, ko'prik, mo'ri, ikki to'p
    destroyer() {
      const m = VX.model(46, 18, 14);
      m.prism([[22, 0], [11, 7], [-19, 7], [-22, 5], [-22, -5], [-19, -7], [11, -7]], 0, 5, M.team);
      m.prism([[21, 0], [11, 6.2], [-18, 6.2], [-21, 4.4], [-21, -4.4], [-18, -6.2], [11, -6.2]], 5, 5.8, M.steel);
      m.box(-6, 6, -4.5, 4.5, 5.8, 10, M.team);
      m.paint(5.5, 6.1, -4, 4, 8, 9.5, M.glass);
      m.box(-2, 3, -3.5, 3.5, 10, 12, M.team);
      m.cylZ(-9, 0, 2, 5.8, 12, M.dark);                    // mo'ri
      m.box(0, 1, -0.5, 0.5, 12, 14, M.dark);
      m.prism([[22, 0], [11, 7], [-19, 7], [-22, 5], [-22, -5], [-19, -7], [11, -7]], 0, 1.4, M.teamB);
      m.box(-1, 0, 4.5, 5, 7, 8, M.lightR);
      return { hull: m, turret: this.destT(), pivot: [12, 0, 5.8] };
    },
    destT() {
      const m = VX.model(24, 12, 6);
      m.slope(-4, 4, -3.5, 3.5, 0, 3.5, 3, M.team);
      m.cylX(3, 11, 1.2, 2, 0.7, M.steel); m.cylX(3, 11, -1.2, 2, 0.7, M.steel);
      return m;
    },
  };

  // ---------- Piyodalar ----------
  // pose: 0..3 yurish kadrlari, 4 — otish, 5 — yiqilgan (o'lik). Old tomoni +x.
  function infantry(kind, pose) {
    const m = VX.model(16, 10, 20);
    if (pose === 5) {
      // yerda yotgan askar (orqasi bilan), qon dog'i
      m.fill(-7, 7, -4, 4, 0, 0.6, M.blood, (x, y) => (x / 7) ** 2 + (y / 3.5) ** 2 <= 1);
      m.box(-5, 1, -1.8, 1.8, 0.4, 2.4, M.team);
      m.sbox(-10, -5, 0.3, 1.5, 0.4, 1.8, M.olive);
      m.sphere(2.6, 0, 1.4, 1.3, M.skin);
      m.box(1.8, 3.6, -1.3, 1.3, 1.6, 2.6, M.olive);
      m.rod(-1, 2.5, 1, 4, 3.5, 1, 0.5, M.dark);
      return m;
    }
    const walk = pose < 4 ? [0, 1, 0, -1][pose] : 0;
    // oyoqlar: qadam bo'yicha oldinga/orqaga
    m.rod(walk * 1.8, 1.1, 0.6, 0, 1.1, 6.5, 0.85, M.khaki);
    m.rod(-walk * 1.8, -1.1, 0.6, 0, -1.1, 6.5, 0.85, M.khaki);
    m.box(-0.9 + walk * 1.8, 1.5 + walk * 1.8, 0.3, 1.9, 0, 1.3, M.dark);
    m.box(-0.9 - walk * 1.8, 1.5 - walk * 1.8, -1.9, -0.3, 0, 1.3, M.dark);
    // tana (jamoa rangida), kamar, yelkalar
    m.fill(-1.5, 1.5, -2.4, 2.4, 6, 12, M.teamB, (x, y, z) => Math.abs(y) <= 1.9 + (z - 6) * 0.08);
    m.box(-1.6, 1.6, -2.1, 2.1, 6, 7, M.dark);
    const helm = kind === 'engineer' ? M.lightY : kind === 'sniper' || kind === 'shadow' ? M.dark : kind === 'guard' ? M.steel : kind === 'medic' ? M.white : M.olive;
    m.sphere(0.3, 0, 13.6, 2, M.skin);
    m.fill(-2, 2.6, -2.4, 2.4, 13.6, 16.2, helm, (x, y, z) => (x - 0.2) ** 2 + y * y + (z - 13.6) ** 2 <= 5.6);
    if (!(kind === 'grenad' || kind === 'engineer' || kind === 'rocket' || kind === 'medic')) { /* qo'llar quroldan chiziladi */ }
    else { m.rod(0, 2.6, 11.5, walk * 1.5, 2.8, 7.5, 0.7, M.team); m.rod(0, -2.6, 11.5, -walk * 1.5, -2.8, 7.5, 0.7, M.team); }
    if (kind === 'sniper') m.box(-2, -0.6, -1.6, 1.6, 10, 15, M.olive);  // kapyushon
    if (kind === 'shadow') {
      // qora kombinezon, yashil tungi ko'zoynak, orqada antenna
      m.paint(-1.6, 1.6, -2.5, 2.5, 6, 12, M.dark);
      m.box(1.8, 2.6, -1.3, 1.3, 13.6, 14.6, M.lightG);
      m.box(-2.4, -1.4, -1.2, 1.2, 7.5, 11.5, M.dark);
      m.rod(-2, -1, 11.5, -2.6, -1.2, 17, 0.35, M.steel);
    }
    if (kind === 'guard') {
      // og'ir zirh: keng yelka plitalari, ko'krak plitasi, katta dubulg'a
      m.fill(-1.9, 1.9, -3.4, 3.4, 9.5, 12.4, M.steel, (x, y) => Math.abs(y) >= 1.6 || x > 1.2);
      m.box(1.4, 2.1, -1.8, 1.8, 7, 11, M.team);
      m.fill(-2.4, 3, -2.8, 2.8, 13.4, 16.8, M.steel, (x, y, z) => (x - 0.2) ** 2 + y * y + (z - 13.6) ** 2 <= 8);
      m.box(2.3, 3, -1.6, 1.6, 13.4, 14.4, M.lightR);
      m.box(-2.8, -1.6, -1.8, 1.8, 7, 11.5, M.dark);
    }
    const aim = pose === 4;
    if (kind === 'rocket') {
      m.box(-2.5, -1.3, -1.5, 1.5, 7, 11, M.khaki);                     // ryukzak
      m.rod(-4, -1.8, 12.4, 6, -1.8, 12.4, 0.9, M.olive);                // yelkadagi truba
      m.rod(5, -1.8, 12.4, 6.5, -1.8, 12.4, 1.1, M.dark);
    } else if (kind === 'engineer') {
      m.box(-2.6, -1.3, -1.4, 1.4, 7, 11, M.steel);
      m.box(0.5, 3.4, 2, 3.4, 4, 6.5, M.rust);                           // asboblar qutisi
      m.rod(0, 2.3, 10.5, 0.8, 2.6, 6.5, 0.55, M.team);
    } else if (kind === 'grenad') {
      m.box(-2.6, -1.3, -1.5, 1.5, 7, 11, M.khaki);
      // otishda qo'l yuqoriga, granata bilan
      if (aim) { m.rod(0, 2.2, 11, -1.5, 2.6, 15, 0.6, M.team); m.sphere(-1.6, 2.6, 15.6, 0.9, M.olive); }
      else { m.rod(0, 2.3, 10.5, 1, 2.6, 6.5, 0.55, M.team); m.sphere(1.2, 2.8, 6.4, 0.8, M.olive); }
      m.rod(0, -2.3, 10.5, 1.5, -2.2, 8, 0.55, M.team);
    } else if (kind === 'medic') {
      // tibbiy sumka, yengda qizil xoch, oq dubulg'ada xoch
      m.box(-2.6, -1.3, -1.5, 1.5, 7, 11, M.white);
      m.box(-2.8, -2.4, -0.4, 0.4, 8, 10, M.lightR); m.box(-2.8, -2.4, -1, 1, 8.7, 9.3, M.lightR);
      m.box(-0.5, 0.5, 2.3, 2.9, 10, 11.4, M.lightR);
      m.box(1.6, 2.4, -0.3, 0.3, 15, 16.4, M.lightR);
    } else if (kind === 'guard') {
      // minigun: aylanuvchi stvollar to'plami, qo'llar ostida
      const zz = 8.6;
      m.box(-1, 2.5, -0.6, 2.4, zz - 1.2, zz + 1.2, M.dark);
      for (const [dy, dz] of [[0.4, 0], [1.4, 0], [0.9, 0.9], [0.9, -0.9]]) m.rod(2.5, 0.5 + dy, zz + dz, 8, 0.5 + dy, zz + dz, 0.35, M.steel);
      m.rod(0, 3, 11.2, 1.5, 2.4, zz, 0.85, M.steel);
      m.rod(0, -3, 11.2, 2.5, 0.5, zz, 0.85, M.steel);
      if (aim) m.box(8, 9.5, 0.4, 2.4, zz - 1, zz + 1, M.lightY);
    } else {
      // avtomat / snayper miltig'i: ikki qo'l bilan oldinga
      const len = kind === 'sniper' ? 9 : 6, zz = aim ? 10.6 : 9.2;
      m.rod(-1, 1.5, zz - 0.6, len, 0.6, zz, 0.55, M.dark);
      m.rod(0, 2.5, 11.2, 2.5, 1.2, zz - 0.4, 0.75, M.team);
      m.rod(0, -2.5, 11.2, 3.5, 0.2, zz - 0.2, 0.75, M.team);
      if (aim) m.box(len, len + 1.5, 0.1, 1.1, zz - 0.5, zz + 0.5, M.lightY); // o'q chaqnashi
    }
    return m;
  }

  // Keshlangan model (kind + kadr + yuk)
  function get(kind, frame = 0, cargo = 0) {
    const k = kind + '|' + frame + '|' + cargo;
    let r = built.get(k);
    if (!r) {
      const fn = DEF[kind];
      if (!fn) return null;
      r = fn.call(DEF, frame, cargo);
      built.set(k, r);
    }
    return r;
  }
  function rotor(frame) {
    const k = 'rotor|' + frame;
    let r = built.get(k);
    if (!r) { r = DEF.rotor(frame * Math.PI / 8); built.set(k, r); }
    return r;
  }
  // ---------- Tabiat: daraxtlar, qoyalar, ruda ----------
  const R = (a, b, c) => TB.U.hash(a, b, c);
  function tree(v) {
    const m = VX.model(30, 30, 46);
    if (v < 2) {
      // bargli daraxt: tana va bir nechta yumaloq barg to'plami
      m.cylZ(0, 0, 1.6, 0, 16, M.bark);
      m.rod(0, 0, 10, 4, 2, 17, 1, M.bark);
      const leaf = v === 0 ? M.leaf : M.leafL;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2 + v, r = k === 0 ? 0 : 5.5;
        m.sphere(Math.cos(a) * r, Math.sin(a) * r, 20 + (k === 0 ? 6 : R(v, k, 3) * 5), 6 + R(v, k, 4) * 2.5, leaf);
      }
    } else {
      // ignabargli: qatlamli konus
      m.cylZ(0, 0, 1.3, 0, 8, M.bark);
      for (let k = 0; k < 4; k++) {
        const z0 = 6 + k * 8, r0 = 10 - k * 2.2 + (v - 2) * 1.2;
        m.fill(-r0, r0, -r0, r0, z0, z0 + 12, M.pine, (x, y, z) => Math.hypot(x, y) <= r0 * (1 - (z - z0) / 12) + 0.3);
      }
    }
    return m;
  }
  function rock(v) {
    const m = VX.model(30, 30, 18);
    const n = 3 + Math.floor(R(v, 1, 1) * 3);
    for (let k = 0; k < n; k++) {
      const cx = (R(v, k, 2) - 0.5) * 12, cy = (R(v, k, 3) - 0.5) * 12, r = 4 + R(v, k, 4) * 5;
      m.fill(cx - r, cx + r, cy - r, cy + r, 0, r * 1.5, M.rock, (x, y, z) => ((x - cx) / r) ** 2 + ((y - cy) / (r * 0.9)) ** 2 + (z / (r * 1.4)) ** 2 <= 1 && (x - cx) + (z * 0.4) < r * 0.95);
    }
    return m;
  }
  // Ruda: n ta oltin kristall (yer ustida turtib chiqqan prizmalar)
  function ore(n, v) {
    const m = VX.model(30, 30, 10);
    for (let k = 0; k < n; k++) {
      const cx = (R(v, k, 5) - 0.5) * 20, cy = (R(v, k, 6) - 0.5) * 20, r = 1.6 + R(v, k, 7) * 1.6, h = 3 + R(v, k, 8) * 5;
      m.fill(cx - r, cx + r, cy - r, cy + r, 0, h, M.gold, (x, y, z) => Math.abs(x - cx) + Math.abs(y - cy) <= r * (1 - z / (h + 0.5)) + 0.4);
    }
    return m;
  }
  function nature(type, a, b = 0) {
    const k = 'n|' + type + '|' + a + '|' + b;
    let r = built.get(k);
    if (!r) { r = type === 'tree' ? tree(a) : type === 'rock' ? rock(a) : ore(a, b); built.set(k, r); }
    return r;
  }

  function inf(kind, pose) {
    const k = 'i|' + kind + '|' + pose;
    let r = built.get(k);
    if (!r) { r = infantry(kind, pose); built.set(k, r); }
    return r;
  }
  return { get, rotor, inf, nature, has: (k) => !!DEF[k] };
})();
