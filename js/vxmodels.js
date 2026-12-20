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
  // Piyoda: robotlar (2 baravar mayda voksel, k = 2). Har tur o'z siluetida va o'z vayronasi bilan.
  function infantry(kind, pose) {
    const k = 2;
    const R = VX.model(44, 40, 52);
    const sc = (f) => f && ((x, y, z) => f(x / k, y / k, z / k));
    const m = {
      fill: (a, b, c, d, e, f, mat, fn) => R.fill(a * k, b * k, c * k, d * k, e * k, f * k, mat, sc(fn)),
      paint: (a, b, c, d, e, f, mat, fn) => R.paint(a * k, b * k, c * k, d * k, e * k, f * k, mat, sc(fn)),
      rod: (a, b, c, d, e, f, r, mat) => R.rod(a * k, b * k, c * k, d * k, e * k, f * k, r * k, mat),
    };
    m.box = (a, b, c, d, e, f, mat) => m.fill(a, b, c, d, e, f, mat);
    m.sphere = (x, y, z, r, mat) => m.fill(x - r, x + r, y - r, y + r, z - r, z + r, mat, (X, Y, Z) => (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2 <= r * r);
    const ball = m.sphere;
    const walk = pose < 4 ? [0, 1, 0, -1][pose] : 0, aim = pose === 4;
    const glow = kind === 'sniper' || kind === 'shadow' ? M.lightG : kind === 'medic' ? M.lightB : kind === 'engineer' ? M.lightY : M.lightR;
    // detal yordamchilari
    const joint = (x, y, z, r = 0.8) => { ball(x, y, z, r, M.dark); ball(x, y, z, r * 0.55, M.steel); };
    const piston = (ax, ay, az, bx, by, bz) => { const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; m.rod(ax, ay, az, mx, my, mz, 0.35, M.dark); m.rod(mx, my, mz, bx, by, bz, 0.2, M.white); };
    const vent = (x0, x1, y0, y1, z0, z1) => m.paint(x0, x1, y0, y1, z0, z1, M.dark, (x, y, z) => Math.floor(z * 2) % 2 === 0);
    const rivets = (x, y0, y1, z) => { for (let y = y0; y <= y1; y += 1) m.box(x, x + 0.5, y, y + 0.5, z, z + 0.5, M.steel); };
    const cable = (pts) => { for (let i = 1; i < pts.length; i++) m.rod(...pts[i - 1], ...pts[i], 0.2, M.dark); };
    const fl = (x, y, z) => { if (aim) { m.box(x, x + 1, y - 0.5, y + 0.5, z - 0.5, z + 0.5, M.lightY); m.box(x + 1, x + 2, y - 0.25, y + 0.25, z - 0.25, z + 0.25, M.fire); } };
    const spark = (x, y, z) => m.box(x, x + 0.5, y, y + 0.5, z, z + 0.5, M.lightY);
    if (pose === 5) {
      m.fill(-7, 7, -6, 6, 0, 0.3, M.dark, (x, y) => Math.hypot(x, y * 1.4) <= 6.5 - ((x * 7 + y * 3) % 2 + 2) % 2 * 0.6);
      if (kind === 'rifle' || kind === 'grenad' || kind === 'shadow') {
        m.fill(-4.5, 0.5, -2.2, 2.2, 0.2, 4, M.teamB, (x, y, z) => ((x + 2) / 2.5) ** 2 + (y / 2.2) ** 2 + ((z - 1.8) / 2) ** 2 <= 1);
        m.paint(-4.5, 0.5, -2.3, 2.3, 1.6, 2, glow);
        ball(4, 3, 1.8, 2, M.white); m.box(5.5, 6.1, 2.4, 3.6, 1.4, 2.4, M.dark); m.paint(2, 6, 1, 5, 2.6, 4, M.dark, (x, y) => Math.abs(x - y - 0.5) < 0.3);
        m.rod(0.5, 1, 1, 6, -1, 0.5, 0.5, M.steel); joint(3, 0.3, 0.8, 0.6); m.rod(0.5, -1, 1, 3, -5, 0.5, 0.5, M.steel);
        cable([[0.5, 0, 2], [2, 1.5, 1], [3, 2.5, 1.6]]); m.rod(-1, -3, 0.5, 6, -4.5, 0.5, 0.4, M.dark); spark(0.5, 0, 3.6);
      } else if (kind === 'rocket') {
        m.box(-4.5, 4.5, -3.8, -1.5, 0.2, 2.6, M.tread); m.box(-6, 2, 2.5, 4.6, 0.2, 1.2, M.tread);
        m.fill(-2.6, 2.6, -2.6, 2.6, 0.2, 4.2, M.teamB, (x, y, z) => x * x + y * y + (z * 0.8) ** 2 <= 7);
        vent(-2.7, -2.3, -1.5, 1.5, 1, 3.6); ball(4, -4, 1.4, 1.4, M.white);
        m.rod(-6.5, 5, 0.6, -2, 7, 1.2, 1, M.olive); m.rod(3, 4, 0.6, 7, 6, 0.6, 1, M.olive); m.box(6.7, 7.2, 5.2, 6.8, 0.2, 1.4, M.dark);
        cable([[0, 2, 3], [-2, 4, 1.5], [-4, 4.5, 0.5]]); spark(0, 0, 4.4); spark(2, -2, 3);
      } else if (kind === 'engineer') {
        m.fill(-3.6, 3.6, -3.6, 3.6, 0.2, 5, M.lightY, (x, y, z) => x * x + y * y + (z - 3.4) ** 2 <= 13 && x < 1.6);
        m.paint(-3.7, 1.7, -3.7, 3.7, 0, 5, M.dark, (x, y, z) => Math.abs(z - 3.4 - y * 0.3) < 0.3 || (x + y + 20) % 3 < 0.4);
        ball(3.5, 2, 1, 1.4, M.lightY); m.box(1.5, 2.2, -1, 1, 0.2, 4, M.dark);
        m.rod(-1, 3, 1, -5, 6, 0.5, 0.45, M.steel); joint(-5, 6, 0.6, 0.6); m.box(-6.5, -5.5, 5.5, 7, 0.2, 1, M.dark);
        m.box(4, 6, -4, -2.5, 0.2, 0.9, M.teamB); ball(5.5, -1, 0.6, 0.6, glow); spark(1.4, 0, 4.4);
      } else if (kind === 'sniper') {
        ball(0, 0, 2, 2.3, M.teamB); m.paint(-2.4, 2.4, -2.4, 2.4, 1.8, 2.3, glow); m.box(1.8, 2.6, -0.8, 0.8, 1.2, 2.8, M.dark);
        for (const a of [0.4, 2.4, 4.3]) { const c = Math.cos(a), s = Math.sin(a); m.rod(c * 2, s * 2, 0.8, c * 5, s * 5, 2.2, 0.35, M.dark); m.rod(c * 5, s * 5, 2.2, c * 8.5, s * 8.5, 0.4, 0.3, M.dark); joint(c * 5, s * 5, 2.2, 0.5); }
        m.rod(-6, 4, 0.5, 1, 5, 0.5, 0.4, M.dark); m.rod(2.5, 5.5, 0.5, 9, 6.5, 0.5, 0.4, M.dark); m.box(0, 1.5, 4.6, 5.4, 0.6, 1.2, M.white); spark(0.5, 0, 4.2);
      } else if (kind === 'guard') {
        m.fill(-5.5, 5.5, -4.5, 4.5, 0.2, 5, M.teamB, (x, y, z) => (x / 5.5) ** 2 + (y / 4.5) ** 2 + (z / 5) ** 2 <= 1);
        m.paint(-5.6, 5.6, -4.6, 4.6, 0, 5.2, M.dark, (x, y, z) => Math.abs(x - 1) < 0.3 || Math.abs(y) < 0.3);
        vent(-5.6, -4.8, -2, 2, 1, 4); m.paint(-5.6, 5.6, -4.6, 4.6, 3.5, 3.9, glow, (x) => x > 0);
        for (const s of [1, -1]) { ball(4.5, s * 5.5, 1.8, 2, M.steel); m.rod(4.5, s * 5.5, 1.5, 10, s * 6, 0.8, 0.7, M.dark); m.rod(4.5, s * 6, 2.2, 9.5, s * 6.5, 1.8, 0.3, M.steel); }
        m.box(-8, -5, -2.5, 2.5, 0.2, 2.2, M.steel); rivets(-8.1, -2, 2, 1.6); spark(1, 1, 5.2); spark(-2, -1, 4.6);
      } else {
        m.fill(-7, 7, -7, 7, 0, 0.5, M.rock, (x, y) => Math.hypot(x, y) <= 7 && Math.hypot(x, y) >= 5);
        m.fill(-3, 3, -3, 3, 0.2, 3.4, M.white, (x, y, z) => x * x + y * y + (z - 1.4) ** 2 * 2 <= 8 && z <= 1 + (x + 3) * 0.4);
        m.paint(-3.1, 3.1, -3.1, 3.1, 0, 3.6, M.dark, (x, y) => Math.abs(x - y * 0.6) < 0.25 || Math.abs(x + y - 1) < 0.25);
        for (const [x, y] of [[5.5, 4], [-5, 3.5], [4, -5]]) { m.rod(x * 0.4, y * 0.4, 1.2, x, y, 0.4, 0.3, M.steel); m.fill(x - 2, x + 2, y - 2, y + 2, 0.2, 0.6, M.teamB, (X, Y) => { const d = Math.hypot(X - x, Y - y); return d <= 1.8 && d >= 1.2 && (X - x) > -1; }); }
        m.box(-6, -5, -5, -4, 0.2, 1, M.dark); spark(2, -1, 2.8); spark(-1, 2, 3.2);
      }
      return R;
    }
    if (kind === 'rifle' || kind === 'grenad' || kind === 'shadow') {
      const sh = kind === 'shadow', gr = kind === 'grenad';
      for (const s of [1, -1]) {
        const st = s * walk * 1.6, y = s * 1.3;
        m.rod(0, y, 7, st * 0.5 + 0.8, y, 3.8, 0.55, M.steel); joint(st * 0.5 + 0.8, y, 3.8, 0.7);
        m.rod(st * 0.5 + 0.8, y, 3.8, st, y, 0.9, 0.45, M.steel); piston(0.4, y + s * 0.5, 6.5, st * 0.5 + 0.6, y + s * 0.5, 4.3);
        m.box(st - 0.8, st + 1.6, y - 0.6, y + 0.6, 0, 0.7, M.dark); m.box(st + 1.2, st + 1.8, y - 0.5, y + 0.5, 0, 0.4, M.steel);
      }
      joint(0, 0, 7.2, 1.1);
      m.fill(-2, 2, -2.2, 2.2, 7, 12.6, M.teamB, (x, y, z) => (x / 2) ** 2 + (y / 2.2) ** 2 + ((z - 9.8) / 2.9) ** 2 <= 1);
      m.paint(-2.1, 2.1, -2.3, 2.3, 9.4, 9.8, glow);
      m.paint(-2.1, 2.1, -2.3, 2.3, 7, 12.6, M.dark, (x, y, z) => Math.abs(y) < 0.2 && x > 0);
      m.box(1.6, 2.1, 0.6, 1.6, 10.6, 11.4, M.white); m.box(1.7, 2.1, 0.8, 1.4, 10.8, 11.2, M.dark);       // nishon/raqam
      m.box(-3, -1.6, -1.3, 1.3, 8.5, 11.8, M.steel); vent(-3.1, -2.9, -1, 1, 9, 11.4);                         // batareya ranglari
      cable([[-2.8, 1, 11.6], [-2, 1.8, 12.6], [-0.6, 1.2, 13]]);
      m.rod(0, 0, 12.4, 0, 0, 13, 0.5, M.dark);
      ball(0.2, 0, 14.8, 2.3, M.white); m.paint(-2.2, 2.6, -2.4, 2.4, 14.6, 14.9, M.steel);
      ball(2, 0, 15, 0.9, M.dark); ball(2.3, 0, 15, 0.6, glow);
      for (const s of [1, -1]) m.box(-0.6, 0.6, s * 2.2, s * 2.6, 14.3, 15.6, M.steel);                       // quloq sensorlari
      m.rod(-1, -1.2, 16.6, -1.6, -1.6, 18.6, 0.15, M.steel); ball(-1.6, -1.6, 18.8, 0.3, glow);
      if (sh) {
        // Soya: qora korpus, uzun antenna, yelkada niqob nurlatgichlari
        m.paint(-2.1, 2.1, -2.3, 2.3, 7, 12.6, M.dark, (x, y, z) => Math.abs(z - 9.6) > 0.3);
        for (const s of [1, -1]) m.rod(-1.6, s * 1.8, 12, -2.6, s * 2.8, 14.2, 0.2, M.steel);
        m.rod(-1.4, 1, 15.6, -2.4, 1.6, 20, 0.12, M.steel); ball(-2.4, 1.6, 20.2, 0.3, glow);
      }
      if (gr) {
        // Granatachi: orqada minomyot trubasi, oldida barabanli granatomyot
        m.rod(-3, 0, 9.5, -1.4, 0, 16.5, 0.8, M.olive); m.rod(-1.5, 0, 16, -1.2, 0, 17.2, 0.6, M.dark);
        if (aim) ball(-1.2, 0, 17.8, 0.7, M.fire);
      }
      const zz = aim ? 10.6 : 9.6, len = sh ? 8.4 : gr ? 6 : 7.6;
      m.rod(0, 2.3, 11.8, 0.6, 2.4, 10.2, 0.45, M.white); joint(0.6, 2.4, 10.2, 0.5); m.rod(0.6, 2.4, 10.2, 3.2, 1, zz, 0.4, M.white);
      m.rod(0, -2.3, 11.8, 3.8, 0.4, zz, 0.4, M.white);
      m.box(1.5, 4.5, 0.4, 1.4, zz - 0.6, zz + 0.4, M.dark);
      if (gr) { m.fill(2, 4, 0.1, 1.7, zz - 2, zz - 0.4, M.olive, (x, y, z) => (y - 0.9) ** 2 + (z - zz + 1.2) ** 2 <= 0.8); m.rod(4.5, 0.9, zz, len, 0.9, zz, 0.45, M.dark); }
      else { m.box(2.2, 3, 0.6, 1.2, zz - 1.8, zz - 0.6, M.dark); m.rod(4.5, 0.9, zz, len, 0.9, zz, 0.25, M.steel); }
      if (sh) m.rod(len - 1.6, 0.9, zz, len, 0.9, zz, 0.4, M.dark);
      m.box(2, 3.4, 0.7, 1.1, zz + 0.4, zz + 0.8, M.dark); if (!sh) fl(len, 0.9, zz);
    } else if (kind === 'rocket') {
      for (const s of [1, -1]) {
        m.fill(-4.5, 4.5, s * 1.6, s * 3.8, 0, 2.8, M.tread, (x, y, z) => Math.abs(x) <= 4.5 - Math.max(0, 1.4 - z) * 0.8 - Math.max(0, z - 1.4) * 0.8);
        m.paint(-4.5, 4.5, s * 1.6, s * 3.8, 0, 2.8, M.dark, (x, y, z) => (z > 2.3 || z < 0.4) && Math.floor(x * 2 + 9 + walk) % 2 === 0);
        for (const x of [-3, -1, 1, 3]) m.box(x - 0.5, x + 0.5, s * 3.8 - (s > 0 ? 0.3 : 0), s * 3.8 + (s > 0 ? 0 : 0.3), 0.8, 1.8, M.steel);
      }
      m.box(-3.2, 3.2, -1.8, 1.8, 2, 4.4, M.steel); vent(-3.3, -3.1, -1.2, 1.2, 2.4, 4);
      m.box(2.6, 3.4, -1, 1, 2.8, 3.6, M.dark); ball(3.4, 0.6, 3.2, 0.3, glow); ball(3.4, -0.6, 3.2, 0.3, glow);
      joint(0, 0, 4.6, 1.2);
      m.fill(-2.4, 2.4, -2.4, 2.4, 4.8, 10, M.teamB, (x, y, z) => (x / 2.4) ** 2 + (y / 2.4) ** 2 <= 1.05 - (z - 4.8) * 0.035);
      m.paint(-2.5, 2.5, -2.5, 2.5, 7.6, 8, glow); m.paint(-2.5, 2.5, -2.5, 2.5, 4.8, 10, M.dark, (x, y) => Math.abs(x) < 0.2 && y > 0);
      rivets(2.2, -1.5, 1.5, 9.2);
      ball(0, 0, 11.3, 1.7, M.white); m.box(1.2, 1.9, -1.1, 1.1, 11, 11.7, M.dark); m.box(1.5, 1.95, -0.9, 0.9, 11.1, 11.6, glow);
      m.rod(-0.8, 0.8, 12.6, -1.2, 1.2, 14, 0.15, M.steel);
      for (const s of [1, -1]) {
        m.box(-1, 1, s * 2.4, s * 3.2, 8.6, 10.4, M.steel);
        m.fill(-2.8, 4.4, s * 2.3, s * 4.5, 9.2, 11.6, M.olive, (x, y, z) => (y - s * 3.4) ** 2 + (z - 10.4) ** 2 <= 1.3);
        m.paint(-2.8, 4.4, s * 2.3, s * 4.5, 9.2, 11.6, M.lightY, (x) => x > 1.6 && x < 2.1);
        m.box(4.3, 4.6, s * 3.4 - 0.7, s * 3.4 + 0.7, 9.7, 11.1, M.dark); m.box(-3, -2.7, s * 3.4 - 0.5, s * 3.4 + 0.5, 9.9, 10.9, M.dark);
        cable([[-1, s * 2.4, 8.8], [-2.4, s * 2.6, 7.2], [-2.6, s * 1.6, 5.4]]);
        if (aim) { ball(5.2, s * 3.4, 10.4, 0.8, M.fire); m.box(-4.5, -3, s * 3.4 - 0.4, s * 3.4 + 0.4, 10, 10.8, M.lightY); }
      }
    } else if (kind === 'engineer') {
      m.fill(-3.6, 3.6, -3.6, 3.6, 0, 7.2, M.lightY, (x, y, z) => x * x + y * y + (z - 3.6) ** 2 <= 13);
      m.paint(-3.7, 3.7, -3.7, 3.7, 0, 7.3, M.dark, (x, y, z) => Math.abs(z - 3.6 - x * 0.5 * walk) < 0.3 || Math.abs(y - x * 0.4 * walk) < 0.25);
      m.paint(-3.7, 3.7, -3.7, 3.7, 4.4, 6, M.dark, (x, y, z) => x > 2.6 && Math.floor((y + 4) * 1.5) % 2 === 0);
      m.box(-0.6, 0.6, -3.7, -3.5, 2.6, 4.2, M.teamB);
      m.box(-1.6, 1.6, -1.6, 1.6, 6.6, 7.6, M.steel); rivets(1.5, -1.2, 1.2, 7);
      m.box(-1, 1, -1, 1, 7.6, 8.8, M.teamB); ball(0, 0, 9.4, 0.9, glow); m.box(-0.2, 0.2, -0.2, 0.2, 9.8, 11, M.steel);
      m.box(-3, -1.8, 1.2, 2.4, 6.8, 9.2, M.steel); m.box(-3.1, -2.9, 1.4, 2.2, 8, 9, glow);                      // asbob qutisi
      for (const s of [1, -1]) {
        const zE = aim ? 6.6 : 4.4;
        joint(1.6, s * 3.2, 5.4, 0.7); m.rod(1.6, s * 3.4, 5.4, 3.6, s * 3, zE + 0.8, 0.35, M.steel); joint(3.6, s * 3, zE + 0.8, 0.5);
        m.rod(3.6, s * 3, zE + 0.8, 5.4, s * 2.4, zE, 0.3, M.steel); piston(1.8, s * 3.8, 5, 3.4, s * 3.5, zE + 1.2);
        if (s > 0) { m.box(5.2, 6.4, 2, 2.4, zE - 0.6, zE + 0.6, M.dark); m.box(5.2, 6.4, 2.6, 3, zE - 0.6, zE + 0.6, M.dark); }
        else { m.rod(5.4, -2.4, zE, 6.6, -2.4, zE, 0.3, M.dark); if (aim) m.box(6.6, 7.4, -2.8, -2, zE - 0.4, zE + 0.4, M.lightB); }
      }
    } else if (kind === 'sniper') {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09 + walk * 0.2, c = Math.cos(a), s = Math.sin(a);
        m.rod(c * 1.2, s * 1.2, 11.6, c * 3.6, s * 3.6, 7.5, 0.4, M.dark); joint(c * 3.6, s * 3.6, 7.5, 0.6);
        piston(c * 1.4, s * 1.4, 11, c * 3.4, s * 3.4, 8.2);
        m.rod(c * 3.6, s * 3.6, 7.5, c * 5.4, s * 5.4, 0.6, 0.3, M.dark); m.box(c * 5.4 - 0.7, c * 5.4 + 0.7, s * 5.4 - 0.7, s * 5.4 + 0.7, 0, 0.5, M.steel);
      }
      m.fill(-1.6, 1.6, -1.6, 1.6, 11, 12.2, M.steel, (x, y) => x * x + y * y <= 2.6);
      ball(0, 0, 13.6, 2.4, M.teamB);
      m.paint(-2.5, 2.5, -2.5, 2.5, 13.4, 13.8, glow); m.paint(-2.5, 2.5, -2.5, 2.5, 11, 16, M.dark, (x, y) => Math.abs(y) < 0.2 && x < 0);
      m.box(1.4, 2.8, -1.2, 1.2, 14, 15.4, M.dark); ball(2.8, -0.5, 14.7, 0.5, glow); ball(2.8, 0.6, 14.7, 0.35, M.lightR); ball(2.6, 0.3, 15.3, 0.25, glow);
      m.box(-0.6, 0.6, -0.6, 0.6, 15.8, 16.4, M.steel); m.rod(0, 0, 16.4, -1, 0, 18.6, 0.15, M.steel); m.box(-1.6, -0.4, -0.1, 0.1, 18.4, 18.8, M.steel);
      m.box(-2.8, -2, -1, 1, 12.6, 14.6, M.steel); vent(-2.9, -2.7, -0.8, 0.8, 12.8, 14.4);
      const zz = aim ? 14.4 : 13.8;
      m.box(-2, 2, -2.4, -1.4, zz - 0.6, zz + 0.4, M.dark); m.rod(2, -1.9, zz, 11, -1.9, zz, 0.3, M.dark);
      m.box(9.4, 11, -2.3, -1.5, zz - 0.4, zz + 0.4, M.steel); m.box(0, 4, -2.1, -1.7, zz + 0.4, zz + 1.2, M.white);
      m.box(0.4, 1, -2.3, -1.5, zz + 1.2, zz + 1.8, M.dark); ball(4.1, -1.9, zz + 0.8, 0.3, M.lightG);
      for (let x = 4; x < 9; x += 1.2) m.box(x, x + 0.4, -2.2, -1.6, zz - 0.3, zz + 0.3, M.lightG);
      fl(11, -1.9, zz);
    } else if (kind === 'guard') {
      for (const s of [1, -1]) {
        const st = s * walk;
        m.rod(-0.5, s * 2.2, 5.4, 0.8 + st, s * 2.4, 2.8, 0.9, M.steel); joint(0.8 + st, s * 2.4, 2.8, 1);
        m.rod(0.8 + st, s * 2.4, 2.8, -0.6 + st, s * 2.4, 0.8, 0.8, M.steel); piston(-1, s * 3, 5, 0.4 + st, s * 3.2, 3);
        m.box(-2.4 + st, 1.6 + st, s * 2.4 - 1.3, s * 2.4 + 1.3, 0, 0.9, M.dark); m.box(1.2 + st, 1.8 + st, s * 2.4 - 1, s * 2.4 + 1, 0, 0.5, M.steel);
      }
      m.fill(-4, 4, -4.5, 4.5, 4.2, 12.4, M.teamB, (x, y, z) => ((x + 0.5) / 4) ** 2 + (y / 4.5) ** 2 + ((z - 9) / 4) ** 2 <= 1);
      m.paint(-4.1, 4.1, -4.6, 4.6, 10.4, 10.8, glow);
      m.paint(-4.1, 4.1, -4.6, 4.6, 4, 12.5, M.dark, (x, y, z) => Math.abs(y) < 0.2 || (Math.abs(z - 7.6) < 0.2 && x > 0));
      m.box(2.6, 3.6, -2, 2, 6, 7.4, M.steel); vent(3.5, 3.7, -1.6, 1.6, 6.2, 7.2); rivets(3.2, -3, 2.6, 8.4);
      m.box(-5, -3.2, -3, 3, 6.5, 11.5, M.steel); vent(-5.1, -4.9, -2.4, 2.4, 7, 11);
      for (const s of [1, -1]) { m.rod(-4.6, s * 1.6, 11.5, -4.6, s * 1.6, 13, 0.4, M.dark); if (pose % 2) ball(-4.6, s * 1.6, 13.4, 0.4, M.rock); }
      ball(3, 0, 10.6, 1.6, M.steel); m.box(4.1, 4.6, -1, 1, 10.3, 11, M.dark); m.box(4.4, 4.7, -0.8, 0.8, 10.4, 10.9, glow);
      for (const s of [1, -1]) {
        ball(0, s * 4.6, 10.2, 2.1, M.steel); rivets(-0.4, s > 0 ? 3.6 : -5.6, s > 0 ? 5.6 : -3.6, 12.2);
        m.box(-1.2, 1.2, s * 5.6, s * 6.8, 9, 11.4, M.teamB);
        m.rod(0, s * 5, 9, 2, s * 5.2, 5.6, 1, M.steel); joint(2, s * 5.2, 5.6, 0.9);
        m.fill(2, 6.4, s * 5.2 - 1.3, s * 5.2 + 1.3, 3.4, 6, M.dark, (x, y, z) => (y - s * 5.2) ** 2 + (z - 4.7) ** 2 <= 1.7);
        for (const [dy, dz] of [[-0.5, 0], [0.5, 0], [0, 0.6], [0, -0.6]]) m.rod(6.4, s * 5.2 + dy, 4.7 + dz, 9, s * 5.2 + dy, 4.7 + dz, 0.22, M.steel);
        m.box(2.5, 4.5, s * 5.2 - (s > 0 ? -1.2 : 1.8), s * 5.2 + (s > 0 ? 1.8 : -1.2), 4, 5.6, M.olive);
        cable([[1, s * 6, 5], [-1, s * 6.4, 6.4], [-3.4, s * 3, 8]]);
        fl(9, s * 5.2, 4.7);
      }
    } else {
      const h = 8 + (pose % 2) * 0.6;
      m.fill(-2.6, 2.6, -2.6, 2.6, h, h + 2.4, M.white, (x, y, z) => x * x + y * y + (z - h - 1.2) ** 2 * 2 <= 7);
      m.paint(-2.7, 2.7, -2.7, 2.7, h + 1, h + 1.3, M.teamB);
      m.box(1.4, 2.4, -0.25, 0.25, h + 2, h + 2.6, M.lightR); m.box(1.65, 2.15, -0.75, 0.75, h + 2, h + 2.6, M.lightR);
      m.box(-0.8, 0.8, -0.8, 0.8, h + 2.2, h + 3, M.steel); ball(0, 0, h + 3.2, 0.4, M.lightR);
      m.box(2.2, 2.8, -0.8, 0.8, h + 0.4, h + 1, M.dark); ball(2.8, 0, h + 0.7, 0.35, glow);
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const cx = sx * 4.4, cy = sy * 4.4;
        m.rod(sx * 1.6, sy * 1.6, h + 1.4, cx, cy, h + 1.8, 0.3, M.steel); m.box(cx - 0.5, cx + 0.5, cy - 0.5, cy + 0.5, h + 1, h + 2.2, M.dark);
        m.fill(cx - 2.2, cx + 2.2, cy - 2.2, cy + 2.2, h + 1.6, h + 2.4, M.teamB, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= 2.2 && d >= 1.8; });
        const a = (pose * 0.9 + sx + sy * 2); m.rod(cx - Math.cos(a) * 1.7, cy - Math.sin(a) * 1.7, h + 2.3, cx + Math.cos(a) * 1.7, cy + Math.sin(a) * 1.7, h + 2.3, 0.18, M.steel);
        ball(cx, cy, h + 0.8, 0.3, (sx > 0) ? M.lightG : M.lightR);
      }
      m.box(-1.2, 1.2, -1.2, 1.2, h - 1, h, M.steel);
      joint(0.6, 0, h - 1, 0.5); m.rod(0.6, 0, h - 1, 2.6, 0, h - 2.8, 0.25, M.steel); joint(2.6, 0, h - 2.8, 0.4);
      m.rod(2.6, 0, h - 2.8, 4, 0, h - 4, 0.2, M.steel); m.box(3.8, 4.6, -0.3, 0.3, h - 4.6, h - 3.8, M.dark);
      m.rod(-0.6, 0.4, h - 1, -1.4, 1.4, h - 3.6, 0.2, M.steel); m.box(-1.9, -0.9, 0.9, 1.9, h - 4.4, h - 3.6, M.white); m.box(-1.6, -1.2, 1.2, 1.6, h - 4.4, h - 3.6, M.lightR);
      if (aim || pose % 2) { ball(4.2, 0, h - 4.8, 0.45, M.lightB); spark(4.6, 0.4, h - 5.4); spark(3.6, -0.6, h - 5.6); }
    }
    return R;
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
