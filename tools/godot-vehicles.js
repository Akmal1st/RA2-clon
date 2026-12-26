// Texnika modellari (faqat sprite yasash uchun; tools/godot-sprites.js o'qiydi). Uslub namunalardan olingan:
// robotlar bilan bir xil: to'q qirrali zirh (G), havorang chiroq va visor, linza-kameralar, sensor machtasi, ochiq mexanizm, loy va qirilgan bo'yoq.
// O'lchov birligi — dunyo birligi, voksel esa yarim birlik (m.k = 0.5). x — old tomon, z — yuqori.
// Har model: { hull, turret, pivot, rotors }. G — zirh metali, M.teamB — jamoa rangi: LIVERY tanlagan plitalar (dye faqat G ni bo'yaydi).
'use strict';
module.exports = (TB) => {
  const VX = TB.VX, M = VX.M, K = 2, TAU = Math.PI * 2, G = M.roof;
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // Birliklarni vokselga o'tkazadigan yupqa qobiq
  // Yurish: [bir siklda bosiladigan piksel, kadrlar soni]. DEF ga kadr emas, bosilgan piksel beriladi (arty dan tashqari: 0 — turibdi, 1..8 — qadam)
  const GRIP = 33;   // yeyilgan yaltiroq po'lat: loy yopmaydi, aylanish ko'rinib tursin
  const LINK = 4, BALL = 7.5, LEG = { amp: 4, duty: 0.6, lift: 2.6 }, roll = (r) => [TAU * r / 3, 6];
  const DRIVE = { scout: [TAU * BALL / 6, 6], arty: [2 * LEG.amp / LEG.duty, 8], rtruck: roll(2.9), aegis: roll(3), mcv: roll(3.2) }, drive = (kind) => DRIVE[kind] || [LINK, 4];
  class Kit {
    constructor(sx, sy, sz) { this.m = VX.model(...[sx, sy, sz].map((v) => Math.ceil(v) * K));   // o'lcham butun bo'lsin: kasr bo'lsa qavatlar siljib, bort yo'l-yo'l chiqadi
      this.m.k = (this.m.k || 1) / K; this.m.ant = []; }
    fn(f) { return f && ((x, y, z) => f(x / K, y / K, z / K)); }
    fill(a, b, c, d, e, f, mat, fn) { this.m.fill(a * K, b * K, c * K, d * K, e * K, f * K, mat, this.fn(fn)); return this; }
    paint(a, b, c, d, e, f, mat, fn) { this.m.paint(a * K, b * K, c * K, d * K, e * K, f * K, mat, this.fn(fn)); return this; }
    box(a, b, c, d, e, f, mat) { return this.fill(a, b, c, d, e, f, mat); }
    // Qirrali zirh plitasi (burchaklari kesilgan quti) va uning ikki yondagi juftligi
    facet(a, b, c, d, e, f, mat, cut = 2.3) { const X = (a + b) / 2, Y = (c + d) / 2, Z = (e + f) / 2, A = (b - a) / 2, B = (d - c) / 2, C = (f - e) / 2; return this.fill(a, b, c, d, e, f, mat, (x, y, z) => Math.abs(x - X) / A + Math.abs(y - Y) / B + Math.abs(z - Z) / C <= cut); }
    sfacet(a, b, c, d, e, f, mat, cut) { this.facet(a, b, c, d, e, f, mat, cut); return this.facet(a, b, -d, -c, e, f, mat, cut); }
    // Jamoa rangi: shu sohadagi G zirhni bo'yaydi
    dye(a, b, c, d, e, f, fn) {
      const m = this.m, k = m.k; for (let i = 0; i < m.v.length; i++) { if (m.v[i] !== G) continue; const x = (i % m.sx + 0.5 - m.ox) * k, y = (Math.floor(i / m.sx) % m.sy + 0.5 - m.oy) * k, z = (Math.floor(i / m.sx / m.sy) + 0.5) * k; if (x >= a && x <= b && y >= c && y <= d && z >= e && z <= f && (!fn || fn(x, Math.abs(y), z))) m.v[i] = M.teamB; } return this;
    }
    // Minora yonog'i: ikki qavatli qirrali plita, old chetida havorang tirqish
    cheeks(a, b, y, z0, z1) { this.sfacet(a - 0.8, b - 0.6, y - 0.6, y + 0.9, z0, z0 + (z1 - z0) * 0.5, M.steel, 2.4); this.sfacet(a, b, y - 0.8, y + 1.5, z0 + (z1 - z0) * 0.32, z1, G, 2.25); return this.sbox(b - 1.4, b - 0.5, y + 0.2, y + 1.1, z0 + (z1 - z0) * 0.55, z0 + (z1 - z0) * 0.72, M.lightB); }
    eyes(x, y0, y1, z) { return this.sbox(x, x + 0.7, y0, y1, z, z + 0.6, M.lightB); }
    sbox(a, b, c, d, e, f, mat) { this.box(a, b, c, d, e, f, mat); return this.box(a, b, -d, -c, e, f, mat); }
    slope(a, b, c, d, z, zA, zB, mat) { return this.fill(a, b, c, d, z, Math.max(zA, zB), mat, (x, y, q) => q <= zA + (zB - zA) * (x - a) / (b - a)); }
    cylX(a, b, y, z, r, mat) { this.m.cylX(a * K, b * K, y * K, z * K, r * K, mat); return this; }
    cylY(x, z, r, a, b, mat) { this.m.cylY(x * K, z * K, r * K, a * K, b * K, mat); return this; }
    cylZ(x, y, r, a, b, mat) { this.m.cylZ(x * K, y * K, r * K, a * K, b * K, mat); return this; }
    rod(a, b, c, d, e, f, r, mat) { this.m.rod(a * K, b * K, c * K, d * K, e * K, f * K, r * K, mat); return this; }
    ball(x, y, z, r, mat) { this.m.sphere(x * K, y * K, z * K, r * K, mat); return this; }
    prism(p, a, b, mat) { this.m.prism(p.map(([x, y]) => [x * K, y * K]), a * K, b * K, mat); return this; }
    // Yuqoriga torayadigan qirrali zirh: chetlari dz balandlikda in ga ichkariga kiradi
    hullbox(a, b, w, z0, z1, mat, nose = 3, tail = 1.5, side = 1.5) {
      return this.fill(a, b, -w, w, z0, z1, mat, (x, y, z) => { const t = (z - z0) / (z1 - z0); return x <= b - t * nose && x >= a + t * tail && Math.abs(y) <= w - t * side; });
    }
    antenna(x, y, z, h) { this.m.ant.push([x, y, z, h]); return this; }
    // Linza: qora halqa ichida ko'k shisha, +x ga qaragan
    lens(x, y, z, r) { this.cylX(x - 1, x - 0.4, y, z, r + 0.3, M.steel); this.cylX(x - 1, x, y, z, r, M.dark); this.cylX(x, x + 0.5, y, z, Math.max(0.5, r * 0.62), M.glass); return this; }
    // Sensor machtasi: ustun, uning tepasida uch ko'zli kamera boshi
    mast(x, y, z, h) {
      this.cylZ(x, y, 0.7, z, z + h, M.steel); this.box(x - 1, x + 1, y - 2, y + 2, z + h, z + h + 2, M.dark);
      for (const s of [-1.2, 0, 1.2]) this.box(x + 0.5, x + 1.5, y + s - 0.3, y + s + 0.3, z + h + 0.5, z + h + 1.5, M.glass);
      return this.cylZ(x, y, 1, z + h + 2, z + h + 2.5, M.steel);
    }
    // Raketa bloki: old yuzida quvurlar
    pod(a, b, y0, y1, z0, z1, n, rows) {
      this.box(a, b, y0, y1, z0, z1, G); this.box(a + 1.5, a + 2, y0, y1, z0, z1 + 0.5, M.dark); this.box(b - 0.5, b, y0, y1, z0, z1, M.steel);
      const dy = (y1 - y0) / n, dz = (z1 - z0) / rows;
      for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) this.cylX(b - 0.5, b, y0 + dy * (i + 0.5), z0 + dz * (j + 0.5), Math.min(dy, dz) * 0.4, M.dark);
      if (TB.FINE) for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) this.cylX(b - 0.5, b + 0.1, y0 + dy * (i + 0.5), z0 + dz * (j + 0.5), Math.min(dy, dz) * 0.2, M.rust);
      return this;
    }
    // Kamuflyaj mato: qirrasi yirtiq, yonlariga osilib turadi
    tarp(a, b, w, z0, z1) {
      return this.fill(a, b, -w, w, z0, z1, G, (x, y, z) => {
        const u = (x - (a + b) / 2) / ((b - a) / 2), v = y / w, e = Math.max(Math.abs(u), Math.abs(v));
        return z <= z1 - e * e * 1.6 - hash(Math.floor(x / 2), Math.floor(y / 2)) * 0.7 && (z >= z0 + hash(Math.floor((x + y) / 1.5), 5) * (z1 - z0) * 0.7);
      });
    }
    barrel(a, b, y, z, r) { this.cylX(a, b, y, z, r, M.steel); this.cylX(a, a + (b - a) * 0.3, y, z, r + 0.5, M.dark); this.cylX(b - 2.5, b, y, z, r + 0.5, M.dark); this.cylX(b - 1.6, b - 1.1, y, z, r + 0.5, M.steel); if (TB.FINE) { for (const u of [0.42, 0.56, 0.7]) this.cylX(a + (b - a) * u, a + (b - a) * u + 0.35, y, z, r + 0.2, M.dark); this.cylX(b, b + 0.1, y, z, r * 0.55, M.dark); } return this; }
    tracks(x0, x1, yi, yo, h, f, wheels = 5, skirt = true) {
      const r = h / 2;
      for (const s of [1, -1]) {
        const a = s > 0 ? yi : -yo, b = s > 0 ? yo : -yi, e = s * yo;
        this.fill(x0, x1, a, b, 0, h, M.tread, (x, y, z) => { const c = Math.max(x0 + r, Math.min(x1 - r, x)); return (x - c) ** 2 + (z - r) ** 2 <= r * r; });
        // bo'g'inlar zanjir bo'ylab: ustida oldinga, old g'ildirakda pastga, orqada yuqoriga yuradi; f — bosilgan piksel
        this.paint(x0, x1, a, b, 0, h, M.steel, (x, y, z) => {
          const A = x0 + r, B = x1 - r; let u = x; if (x > B) u = B + r * Math.atan2(x - B, z - r); else if (x < A) u = A - r * Math.atan2(A - x, z - r); else if (z < h - 0.5) return false;
          return (((u - x0 - f) % LINK) + LINK) % LINK < 1.4;
        });
        // yerdagi qismi yon tomondan: gavdaga nisbatan orqaga suriladi, yerga nisbatan joyida turadi
        this.paint(x0 + r * 0.6, x1 - r * 0.6, s > 0 ? e - 0.5 : e, s > 0 ? e : e + 0.5, 0, h * 0.5, GRIP, (x) => (((x - x0 + f) % LINK) + LINK) % LINK < 2);
        for (let i = 0; i < wheels; i++) { const x = x0 + r + (x1 - x0 - h) * i / (wheels - 1); this.cylY(x, r * 0.85, r * 0.62, s > 0 ? e - 0.5 : e, s > 0 ? e : e + 0.5, M.steel); this.cylY(x, r * 0.85, r * 0.25, s > 0 ? e - 0.5 : e, s > 0 ? e : e + 0.5, M.dark); }
        if (skirt) for (let x = x0 + 1.5, i = 0; x < x1 - 3; x += 6, i++) { const b = Math.min(x + 5.6, x1 - 0.5), c = s > 0 ? e - 0.8 : e - 0.9, d = s > 0 ? e + 0.9 : e + 0.8; this.facet(x, b, c, d, h * 0.52, h + 1, i % 2 ? M.teamB : G, 2.35); this.box(x + 1.2, b - 1.2, s > 0 ? d - 0.3 : c, s > 0 ? d : c + 0.3, h * 0.62, h * 0.72, M.dark); }
      }
      return this;
    }
    wheel(x, y, r, w, f) {
      this.cylY(x, r, r, y - w / 2, y + w / 2, M.tread);
      const s = Math.sign(y), a = s > 0 ? y + w / 2 - 0.5 : y - w / 2, b = a + 0.5;
      this.cylY(x, r, r * 0.62, a, b, GRIP); this.paint(x - r, x + r, a, b, 0, r * 2, M.dark, (X, Y, z) => { const q = Math.atan2(z - r, X - x) + f / r; return Math.hypot(X - x, z - r) < r * 0.64 && ((q / TAU * 3) % 1 + 1) % 1 < 0.45; });
      this.paint(x - r, x + r, y - w / 2, y + w / 2, 0, r * 2, M.dark, (X, Y, z) => { const d = Math.hypot(X - x, z - r), q = Math.atan2(z - r, X - x) + f / r; return d > r - 0.6 && ((q / TAU * (TB.FINE === 2 ? 14 : 6) + (Y > y ? 0.5 : 0)) % 1 + 1) % 1 < 0.35; });
      this.cylY(x, r, r * 0.24, s > 0 ? b : a - 0.5, s > 0 ? b + 0.5 : a, M.steel);
      if (TB.FINE) for (let i = 0; i < 6; i++) { const q = i / 6 * TAU - f / r; this.cylY(x + Math.cos(q) * r * 0.4, r + Math.sin(q) * r * 0.4, 0.22, s > 0 ? b : a - 0.3, s > 0 ? b + 0.3 : a, M.white); }
      return this;
    }
    // Orqa dvigatel: panjara va ikki chiqarish quvuri
    engine(a, b, w, z0, z1) { this.box(a, b, -w, w, z0, z1, M.dark); this.paint(a, b, -w + 0.5, w - 0.5, z1 - 0.5, z1, M.steel, (x) => ((x - a) % 1.5) < 0.5); for (const s of [1, -1]) this.cylX(a - 1.5, a + 1, s * (w - 1.2), z1 - 1, 0.8, M.rust); return this; }
    // Mayda jihoz (faqat 256 lik tasvirda ko'rinadi): ilgaklar, belkurak, tutqichlar, kanistr
    gear(L, w, h) {
      if (!TB.FINE) return this; for (const s of [1, -1]) { this.box(L + 0.6, L + 2, s * (w - 5.4) - 0.5, s * (w - 5.4) + 0.5, h - 2.2, h - 1.4, M.steel); this.box(L - 0.4, L + 0.9, s * (w - 4.5) - 1.1, s * (w - 4.5) + 1.1, h + 0.2, h + 0.6, M.dark); }
      this.cylX(L * 0.05, L * 0.62, w - 1.4, h + 0.9, 0.35, M.wood); this.box(L * 0.62, L * 0.78, w - 2, w - 0.8, h + 0.5, h + 1.1, M.steel); this.cylX(-L * 0.62, -L * 0.2, w - 2.6, h + 0.9, 0.4, M.dark);
      for (const x of [-0.92, -0.76]) { this.box(L * x, L * x + 1.6, w - 2.2, w - 0.2, h + 0.5, h + 2.8, G); this.box(L * x + 0.5, L * x + 1.1, w - 1.6, w - 0.8, h + 2.8, h + 3.2, M.steel); }
      for (let x = -L + 7; x < L - 5; x += 5) this.box(x, x + 2.4, w + 0.4, w + 0.8, h * 0.95, h * 0.95 + 0.4, M.steel); return this;
    }
    // Kabina yon oynasi, eshigi, ko'zgusi
    cab(x0, x1, y, z0, z1) { for (const s of [1, -1]) { this.paint(x0 + 1, x1 - 1, s > 0 ? y - 1.6 : -y - 0.5, s > 0 ? y + 0.5 : -y + 1.6, z1 - 3, z1 - 1, M.glass); if (TB.FINE) { this.paint(x0, x0 + 0.4, s > 0 ? y - 1 : -y - 0.5, s > 0 ? y + 0.5 : -y + 1, z0, z1, M.dark); this.box(x0 + 1, x0 + 2.4, s > 0 ? y - 0.3 : -y - 0.2, s > 0 ? y + 0.2 : -y + 0.3, z0 + 1.6, z0 + 2, M.steel); this.box(x1 - 0.4, x1 + 0.3, s > 0 ? y : -y - 1.6, s > 0 ? y + 1.6 : -y, z1 - 2.6, z1 - 0.8, M.dark); } } return this; }
    // Yirikroq jihoz: lyuk, tutun otgich, periskop, parchinlar, zaxira zanjir, o'ram, yashik, shlang, narvon
    hatch(x, y, z, r) { this.cylZ(x, y, r, z, z + 0.5, M.steel); this.cylZ(x, y, r * 0.72, z + 0.5, z + 1, G); return this.box(x - 0.3, x + 0.3, y - r * 0.5, y + r * 0.5, z + 1, z + 1.4, M.dark); }
    smoke(x, y, z) { for (const s of [1, -1]) { this.box(x - 0.6, x + 0.4, s * y - 1.2, s * y + 1.2, z - 0.6, z + 0.4, M.steel); for (const d of [-0.8, 0.1, 1]) this.rod(x, s * y + d - 0.1, z, x + 1.5, s * (y + 0.5) + d - 0.1, z + 1.1, 0.42, M.dark); } return this; }
    peri(x, y, z) { this.box(x - 0.8, x + 0.7, y - 0.8, y + 0.8, z, z + 1.2, M.dark); return this.box(x + 0.7, x + 1, y - 0.6, y + 0.6, z + 0.3, z + 1, M.glass); }
    bolts(x0, x1, y, z, d = 1.6) { for (let x = x0; x <= x1; x += d) this.sbox(x, x + 0.5, y, y + 0.5, z, z + 0.5, M.steel); return this; }
    links(x, w, z) { for (let y = -w; y < w; y += 1.8) { this.box(x, x + 1.6, y, y + 1.4, z, z + 0.7, M.tread); this.box(x + 0.5, x + 1, y + 0.4, y + 1, z + 0.7, z + 1, M.steel); } return this; }
    roll(x, w, z, r = 1.1) { this.cylY(x, z, r, -w, w, M.khaki); for (const y of [-w * 0.55, w * 0.45]) this.cylY(x, z, r + 0.25, y, y + 0.6, M.dark); return this; }
    crate(x, y, z, a, b, h) { this.box(x - a, x + a, y - b, y + b, z, z + h, G); this.box(x - a, x + a, y - b * 0.4, y - b * 0.1, z, z + h + 0.3, M.dark); return this.box(x - a - 0.2, x + a + 0.2, y - b - 0.2, y + b + 0.2, z + h * 0.7, z + h * 0.7 + 0.4, M.steel); }
    hose(mat, r, ...p) { for (let i = 1; i < p.length; i++) this.rod(...p[i - 1], ...p[i], r, mat); return this; }
    rungs(x, y, z0, z1, w = 1.2) { for (const s of [-w, w]) this.box(x + s - 0.2, x + s + 0.2, y, y + 0.5, z0, z1, M.steel); for (let z = z0 + 0.5; z < z1; z += 1.3) this.box(x - w, x + w, y, y + 0.5, z, z + 0.4, M.steel); return this; }
    grille(x, w, z0, z1) { this.box(x, x + 0.4, -w, w, z0, z1, M.dark); for (let y = -w; y < w; y += 1.2) this.box(x + 0.2, x + 0.7, y, y + 0.45, z0, z1, M.steel); return this; }
    rails(L, w, z) { for (let x = -L; x < L * 0.7; x += 3) this.sbox(x, x + 0.4, w, w + 0.4, z, z + 1.8, M.steel); return this.sbox(-L, L * 0.7, w, w + 0.4, z + 1.7, z + 2.1, M.steel); }
    lamps(x, y, z) { return this.sbox(x, x + 0.5, y, y + 1, z, z + 1, M.lightB); }
  }
  const kit = (x, y, z) => new Kit(x, y, z);
  // Zanjirli korpusning umumiy qismi
  const chassis = (f, L, w, h, sz = 12) => {
    const q = kit(L * 2 + 14, w * 2 + 8, sz); q.tracks(-L, L, w - 4, w, h, f);
    q.box(-L + 1, L - 1, -w + 4, w - 4, 1.5, h - 1, M.dark);
    q.hullbox(-L + 1, L + 1, w - 2.5, h - 2, h + 2, G, 5, 1, 1);
    q.sbox(-L + 2, L - 2, w - 3.5, w, h, h + 0.5, M.dark);
    q.engine(-L, -L + 5, w - 4.5, h - 2, h + 2.5); q.lamps(L - 0.5, w - 5, h - 1);
    q.facet(L - 3, L + 1.6, -w + 5.5, w - 5.5, h - 1.8, h + 1.2, M.steel, 2.2); q.lens(L + 1.4, 0, h - 0.2, 1.1); q.eyes(L + 0.4, w - 5.2, w - 3.4, h + 0.2); q.sfacet(L - 7, L - 0.5, w - 5.6, w - 2, h + 0.6, h + 2.5, G, 2.2); q.gear(L, w, h);
    q.dye(L - 8, L + 2, -w, w, h, h + 3, (x, y) => y > w - 6.2); q.dye(-L, -L + 7, -w, w, h, h + 3, (x, y) => y > w - 5);
    return q;
  };

  // Qum Legioni korpusi: qayiqsimon, ochiq zanjir, burni o'tkir, orqasi qiya; bortida jamoa rangi
  const dune = (f, L, w, h, sz = 12) => {
    const q = kit(L * 2 + 14, w * 2 + 8, sz); q.tracks(-L, L, w - 4, w, h, f, 6, false); q.box(-L + 1, L - 1, -w + 4, w - 4, 1.5, h - 1, M.dark);
    q.fill(-L, L + 3, -w, w, h - 2, h + 2.6, G, (x, y, z) => { const t = (z - h + 2) / 4.6, a = Math.abs(y); return a <= w - 1.2 - t * 2.4 - Math.max(0, x - L * 0.35) * 0.62 && x <= L + 3 - t * 5 && x >= -L + t * 3.4; });
    q.sbox(-L + 2, L * 0.4, w - 3.6, w + 0.4, h, h + 0.6, M.rust); for (let x = -L + 4; x < L * 0.3; x += 5) q.sbox(x, x + 3.6, w - 0.6, w + 0.5, h - 1.6, h + 0.4, M.teamB); q.dye(L * 0.4, L + 3, -w, w, h - 1, h + 3); q.sbox(L * 0.62, L * 0.62 + 1, 2, 3.2, h + 0.6, h + 1.6, M.lightB); q.rod(L, 0, h - 1, L + 4.6, 0, h - 1.4, 0.7, M.steel); return q;
  };

  const DEF = {
    // Shar robot (3-namuna): zirhli shar, o'rtasida protektorli halqa, yonlarida qopqoq, oldida kamera
    scout(f) {
      const q = kit(22, 22, 18), R = 7.5, in_ = (x, y, z, r) => x * x + y * y + (z - R) ** 2 <= r * r;
      q.fill(-R, R, -R, R, 0, 2 * R, G, (x, y, z) => in_(x, y, z, R));
      q.paint(-R, R, -R, R, 0, 2 * R, M.dark, (x, y, z) => { const a = Math.abs(y); return (a > 4.5 && a < 5) || (a > 5 && Math.hypot(x, z - R) < 1.5); });   // panel choklari
      for (const s of [1, -1]) {                                    // ikki protektor halqasi
        q.fill(-R - 1, R + 1, s * 2.9 - 1.1, s * 2.9 + 1.1, 0, 2 * R + 1, M.tread, (x, y, z) => { const d = Math.hypot(x, z - R); return d <= R + 0.3 && d >= 5; });
        q.paint(-R - 1, R + 1, s * 2.9 - 1.1, s * 2.9 + 1.1, 0, 2 * R + 1, M.steel, (x, y, z) => ((((Math.atan2(z - R, x) + f / BALL) / TAU * (TB.FINE === 2 ? 14 : 6)) % 1) + 1) % 1 < 0.35);
      }
      // yon qopqoqdagi olti tirqish shar bilan aylanadi
      q.paint(-R, R, -R, R, 0, 2 * R, GRIP, (x, y, z) => { const d = Math.hypot(x, z - R); return Math.abs(y) > 4.4 && d > 3.6 && d < 6.2 && ((((Math.atan2(z - R, x) + f / BALL) / TAU * 6) % 1) + 1) % 1 < 0.3; });
      q.paint(-R, R, -1.7, 1.7, 0, 2 * R, M.dark, (x, y, z) => z > R + 3 && x > -4.5 && x < 4);
      q.box(5.5, 7.5, -1.5, 1.5, 7, 10, M.dark); q.lens(8, 0, 8.6, 1.2); q.box(7, 7.5, -0.8, 0.8, 5.6, 6.4, M.lightB);
      q.fill(-3, 3, -R, R, 3, 2 * R - 3, M.teamB, (x, y, z) => in_(x, y, z, R) && Math.abs(y) > 5.6 && Math.hypot(x, z - R) > 2.6 && Math.hypot(x, z - R) < 3.4);
      q.antenna(-4, 2.5, 13, 9); q.antenna(-4.5, -1, 13, 5);
      const t = kit(18, 10, 12); t.cylZ(0, 0, 2.6, 0, 1.5, M.dark); t.box(-2, 2, -1.5, 1.5, 1.5, 3.5, M.steel);
      for (const y of [-2.2, 2.2]) t.cylX(-1, 7.5, y, 2.5, 0.6, M.dark); t.box(-1.5, 1.5, -3, 3, 1.5, 3, G);
      t.mast(-0.5, 0, 3.5, 3);
      return { hull: q, turret: t, pivot: [0, 0, 14.5] };
    },
    // Yengil tank: past ponasimon korpus, odamsiz minora, bitta uzun stvol
    ltank(f) {
      const q = chassis(f, 13, 9, 5); q.box(-12, -8, -8.5, -6, 5.5, 7.5, G); q.sbox(-3, 5, 6.7, 7.2, 5.5, 6, M.teamB);
      const t = kit(40, 16, 15);
      t.cylZ(0, 0, 4.5, 0, 1, M.dark); t.fill(-7, 7, -5.5, 5.5, 1, 5, G, (x, y, z) => { const e = (z - 1) / 4; return x + Math.abs(y) * 0.9 <= 8 - e * 2.5 && x >= -7 + e && Math.abs(y) <= 5.5 - e; });
      t.box(-8, -5, -4, 4, 1.5, 4, M.dark); t.box(4, 7.5, -1.5, 1.5, 1.5, 4.5, M.steel); t.barrel(6, 17, 0, 3, 0.9);
      t.box(1, 5, 3, 4.5, 2.5, 4, M.dark); t.cylX(4, 8, 3.8, 3.3, 0.5, M.dark); t.mast(-3, 2.5, 5, 1.5); t.sbox(-5, -1, 3, 4, 4.5, 5, M.teamB); t.antenna(-6, -3, 4, 12);
      return { hull: q, turret: t, pivot: [-1, 0, 7] };
    },
    // Og'ir tank: keng korpus, qo'sh avtomat to'p, orqasi kamuflyaj mato bilan yopilgan
    htank(f) {
      const q = chassis(f, 15, 11, 6, 13); q.sbox(-6, 5, 7.5, 10, 6.5, 8.5, M.steel); q.sbox(-5.5, 4.5, 8, 9.5, 8.5, 9, G); q.box(8, 12, -3, 3, 7.5, 8, M.teamB);
      const t = kit(46, 20, 17);
      t.cylZ(0, 0, 6, 0, 1, M.dark); t.hullbox(-9, 8, 7, 1, 6, G, 4, 1, 1.5); t.box(4, 9, -4, 4, 1.5, 5, M.dark); t.sbox(5, 10, 1.2, 3.4, 2, 4.6, M.steel);
      for (const y of [-2.3, 2.3]) t.barrel(9, 20, y, 3.3, 0.9);
      t.fill(-11, 1, -7.4, 7.4, 2, 7.6, G, (x, y, z) => { const a = Math.abs(y), t = (z - 2) / 5.6; return a <= 7.4 - Math.max(0, t - 0.45) * 5 && x >= -11 + Math.abs(t - 0.4) * 3 && x <= 1 - Math.max(0, t - 0.5) * 3; }); t.paint(-10, 0, -0.5, 0.5, 6.5, 8, M.steel); t.lens(5.5, 5.4, 4.2, 1.2); t.lens(5.5, -5.4, 4.2, 1.2); t.mast(2.5, -3, 6, 2); t.antenna(-7, 5, 6, 13); t.antenna(-7, -5, 6, 7);
      return { hull: q, turret: t, pivot: [-2, 0, 8] };
    },
    // Yuruvchi to'p (1-namuna): to'rt bo'g'imli oyoq, qora mexanizmli gavda, ustida mato, oldida qo'sh to'p
    arty(f) {
      const q = kit(40, 40, 18);
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const p = ((f - 1) / 8 + (sx * sy > 0 ? 0 : 0.5)) % 1, w = (p - LEG.duty) / (1 - LEG.duty);   // yerda turgan oyoq gavda tezligida orqaga suriladi
        const st = !f ? 0 : w < 0 ? LEG.amp * (1 - 2 * p / LEG.duty) : -LEG.amp * Math.cos(Math.PI * w), up = f && w > 0 ? Math.sin(Math.PI * w) * LEG.lift : 0;
        const k = [sx * 9 + st * 0.6, sy * 9, 11 + up * 0.5], e = [sx * 13 + st, sy * 13, up];
        q.rod(sx * 3.5, sy * 3, 7, ...k, 1.3, M.dark); q.ball(sx * 4, sy * 3.5, 7, 1.8, M.steel); q.ball(...k, 1.6, M.steel);
        const at = (u) => k.map((v, i) => v + (e[i] - v) * u);
        q.rod(...at(0.02), ...at(0.42), 1.9, M.teamB); q.rod(...at(0.3), ...at(0.62), 2.3, M.teamB); q.rod(...at(0.6), ...at(0.8), 1.7, G); q.rod(...at(0.45), ...at(1), 1, M.dark); q.rod(...at(0.7), ...at(0.86), 1.4, M.steel);
        for (const g of [-0.8, 0, 0.8]) { const a = Math.atan2(sy, sx) + g; q.rod(e[0], e[1], up + 1, e[0] + Math.cos(a) * 2.8, e[1] + Math.sin(a) * 2.8, up + 0.5, 0.7, G); } q.ball(e[0], e[1], up + 1.2, 1.2, M.dark);
      }
      q.cylZ(0, 0, 4.5, 5, 8, M.dark); q.cylZ(0, 0, 3.2, 3.8, 5, M.steel); q.cylZ(0, 0, 5, 6.5, 7.5, M.steel);
      const t = kit(54, 18, 22);
      t.cylZ(0, 0, 4, 0, 1, M.dark); t.box(-6, 5, -4, 4, 1, 3, M.dark); t.fill(-9, 7, -5.6, 5.6, 2, 8.6, G, (x, y, z) => { const a = Math.abs(y), t = (z - 2) / 6.6; return a <= 5.6 - Math.max(0, x) * 0.42 - Math.max(0, t - 0.55) * 5 && x <= 7 - t * 4.5 && x >= -9 + t * 2; }); t.paint(-8, 4, -0.6, 0.6, 7.6, 9, M.steel);
      t.sfacet(-6, 2, 4.8, 6.6, 2.4, 5, M.steel, 2.3); for (const s of [1, -1]) { t.cylX(-6.5, 2.5, s * 3.4, 8.6, 1, M.dark); t.cylX(2.5, 3, s * 3.4, 8.6, 0.7, M.lightB); t.box(-3.5, -2.5, s * 3.4 - 1.2, s * 3.4 + 1.2, 7.8, 9.8, M.steel); } t.paint(4, 6, -3, -1.5, 3, 5, M.lightB); t.sbox(-1, 3, 4.5, 5.2, 2.5, 4.5, M.teamB);
      for (const [y, l, r] of [[1.6, 23, 1.1], [-1.8, 17, 0.8]]) {
        const z = (x) => 5 + (x - 3) * 0.33; t.rod(1, y, z(1), 10, y, z(10), r + 0.8, M.dark); t.rod(6, y, z(6), l, y, z(l), r, M.steel); t.rod(l - 4, y, z(l - 4), l, y, z(l), r + 0.5, M.dark);
      }
      t.antenna(-6, -4, 7, 10);
      return { hull: q, turret: t, pivot: [0, 0, 8] };
    },
    // Qalqon tanki: to'rtta qalqon tarqatgich va halqali nurli to'p
    laser(f) {
      const q = chassis(f, 13, 9, 5, 14); for (const x of [-9, 7]) for (const y of [-6.5, 6.5]) { q.cylZ(x, y, 1.4, 5.5, 8.5, M.dark); q.cylZ(x, y, 1, 8.5, 9.5, M.lightB); q.cylZ(x, y, 1.4, 9.5, 10, M.steel); }
      const t = kit(36, 16, 14);
      t.cylZ(0, 0, 4.5, 0, 1, M.dark); t.fill(-7, 6, -6, 6, 0.5, 6.5, G, (x, y, z) => (x / 6.6) ** 2 + (y / 6) ** 2 + ((z - 0.5) / 6) ** 2 <= 1);
      t.box(-8, -4, -2.5, 2.5, 1, 4.5, M.dark); t.cylX(3, 14, 0, 3.4, 1.1, M.dark); for (const x of [6, 8.5, 11]) t.cylX(x, x + 1, 0, 3.4, 2, M.violet); t.cylX(13, 14.5, 0, 3.4, 1.8, M.steel); t.cylX(14.5, 15, 0, 3.4, 1.2, M.lightB);
      t.lens(4.5, 3.6, 3.5, 1); t.sbox(-3, 1, 5, 6, 2, 3, M.teamB); t.paint(-3.5, -1, -6, 6, 1, 7, M.teamB); t.paint(1.5, 2.5, -6, 6, 1, 7, M.teamB); t.antenna(-5, -3, 5, 11);
      return { hull: q, turret: t, pivot: [-1, 0, 7] };
    },
    // Taran tank: og'ir tishli pona, orqada ikki yonilg'i baki
    flame(f) {
      const q = dune(f, 13, 9, 5, 14);
      for (const y of [-3.2, 3.2]) { q.cylX(-12, -2, y, 9, 2.3, M.rust); q.cylX(-9.5, -8.5, y, 9, 2.6, M.dark); q.cylX(-5, -4, y, 9, 2.6, M.dark); }
      q.fill(13, 18.5, -9, 9, 0.5, 7, M.steel, (x, y, z) => Math.abs(y) <= 9 - (x - 13) * 1.3 && z < 7 - (x - 13) * 0.4); q.paint(13, 18.5, -9, 9, 5, 7, M.gold, (x, y) => (((x + Math.abs(y)) % 3) + 3) % 3 < 1.5);
      for (const y of [-6, -2.5, 2.5, 6]) q.rod(14, y, 2.5, 20 - Math.abs(y) * 0.5, y, 2.5, 0.8, M.dark);
      const t = kit(28, 14, 12);
      t.cylZ(0, 0, 4.2, 0, 1, M.dark); t.hullbox(-4.5, 4.5, 4, 1, 4.5, G, 2, 1, 1); t.cylX(3, 10, 0, 2.6, 1.2, M.dark); t.cylX(5, 6, 0, 2.6, 1.7, M.rust); t.cylX(9.5, 11.5, 0, 2.6, 1.7, M.rust); t.cylX(11, 12, 0, 2.6, 0.9, M.fire); t.mast(-1.5, 2, 4.5, 1.5); t.box(-3, 0, -3, -1, 4.5, 5, M.teamB);
      return { hull: q, turret: t, pivot: [4, 0, 7] };
    },
    // Kriyo tank: oq sovutish ballonlari, muz kristalli
    cryo(f) {
      const q = chassis(f, 13, 9, 5, 13); for (const y of [-7.4, 7.4]) { q.cylX(-9, 3, y, 7.1, 1.5, M.white); for (const x of [-6.5, -1]) q.cylX(x, x + 1, y, 7.1, 1.8, M.dark); q.cylX(3, 4.2, y, 7.1, 0.9, M.lightB); }
      const t = kit(32, 14, 14);
      t.cylZ(0, 0, 4.5, 0, 1, M.dark); t.hullbox(-6, 5, 5, 1, 5, G, 3, 1, 1.5); t.box(-7, -4, -3, 3, 1.5, 4.5, M.dark); t.cylX(3, 10, 0, 3, 1.2, M.steel); t.cylX(5, 6, 0, 3, 1.8, M.white); t.cylX(7.5, 8.5, 0, 3, 1.8, M.white);
      t.fill(9, 14, -2.6, 2.6, 0, 6, M.lightB, (x, y, z) => Math.abs(x - 11.5) * 0.8 + Math.abs(y) + Math.abs(z - 3) <= 2.1); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) t.rod(9, a * 1.7, 3 + b * 1.7, 13.4, a * 1.5, 3 + b * 1.5, 0.45, M.steel); t.cylX(9, 9.8, 0, 3, 2.1, M.dark); t.sbox(-3, 0, 3.5, 4.2, 3.5, 4.5, M.teamB); t.lens(3.5, 3, 4, 1); t.antenna(-5, 3, 4, 11);
      return { hull: q, turret: t, pivot: [0, 0, 7] };
    },
    // Raketa yuk mashinasi: olti g'ildirak, ponasimon kabina, sakkiz quvurli blok (2-namuna)
    rtruck(f) {
      const q = kit(36, 22, 14); q.box(-14, 13, -4.5, 4.5, 2.5, 4.5, M.dark); for (const x of [-10, -3.5, 9]) for (const y of [-6, 6]) q.wheel(x, y, 2.9, 2.6, f);
      q.fill(4, 15, -6, 6, 4.5, 10, G, (x, y, z) => x <= 15 - (z - 4.5) * 0.8 && Math.abs(y) <= 6 - (z - 4.5) * 0.2); q.paint(9, 15, -4.5, 4.5, 7.5, 9, M.glass); q.box(14, 15.5, -5.5, 5.5, 3, 4.5, M.steel); q.lamps(15, 3.5, 4.5); q.cab(6, 11, 5.4, 5, 9.4);
      q.box(-14, 4, -5.5, 5.5, 4.5, 5.5, G); q.sbox(-13, 3, 5.5, 6, 4.5, 5.5, M.teamB); q.box(2, 4, -5, 5, 5.5, 8.5, M.dark); q.antenna(4.5, 4.5, 10, 9);
      const t = kit(26, 16, 16); t.cylZ(0, 0, 3.5, 0, 1.5, M.steel); t.sbox(-3, 3, 4.8, 5.8, 1, 6, M.dark);
      t.pod(-7, 7.5, -5, 5, 2.5, 7.5, 4, 2); t.box(-5, 5, -5, 5, 7.5, 8, G); t.box(-1, 1.5, -5, 5, 7.5, 8.5, M.teamB); t.lens(7, 0, 9, 1);
      return { hull: q, turret: t, pivot: [-5, 0, 5.5] };
    },
    // Gumbaz mashinasi: olti g'ildirak, orqasida qalqon gumbazi
    aegis(f) {
      const q = kit(36, 24, 22); q.box(-13, 13, -5, 5, 2.5, 5, M.dark); for (const x of [-9.5, 0, 9.5]) for (const y of [-7, 7]) q.wheel(x, y, 3, 2.6, f);
      q.hullbox(-14, 15, 6.5, 4, 9, G, 6, 1, 1.2); q.lens(14, 0, 6, 1.3); q.lamps(14, 4, 4.5); if (TB.FINE) { for (const x of [-7, 3]) { q.box(x, x + 4, 6.2, 6.7, 4.6, 5.8, M.dark); q.box(x + 1, x + 3, 6.4, 7, 5, 5.4, M.steel); } q.cylZ(8, 3.6, 1.6, 8.4, 9.4, M.steel); } q.cylZ(-6, 0, 6, 9, 10.5, M.dark); q.cylZ(-6, 0, 5.2, 10.5, 11, M.steel);
      q.fill(-12, 0, -6, 6, 11, 16.5, M.lightB, (x, y, z) => Math.hypot(x + 6, y, z - 11) <= 4.8); q.paint(-12, 0, -6, 6, 11, 16.5, M.steel, (x, y, z) => Math.abs(z - 13.4) < 0.3); q.paint(-12, 0, -6, 6, 11, 16.5, M.dark, (x, y) => { const a = Math.atan2(y, x + 6) / TAU * 6 + 0.25, d = Math.hypot(x + 6, y); return Math.abs(a - Math.round(a)) * d < 0.3 || d < 0.9; });
      for (const x of [-12, 0]) for (const y of [-5, 5]) { q.rod(x, y, 8, x, y, 14, 0.8, M.steel); q.cylZ(x, y, 1.2, 13.4, 14, M.dark); q.ball(x, y, 14.8, 1, M.lightB); q.cylZ(x, y, 0.4, 15.4, 16.4, M.steel); } q.sbox(-11, 4, 6, 6.8, 6, 7, M.teamB);
      const t = kit(22, 12, 9); t.cylZ(0, 0, 3, 0, 1, M.dark); t.hullbox(-3, 3, 2.8, 1, 3.5, G, 1, 0, 0.8); for (const y of [-1.3, 1.3]) t.cylX(2, 8, y, 2.2, 0.6, M.dark); t.box(-1, 1, -1, 1, 3.5, 5, M.dark); t.box(1, 1.5, -0.6, 0.6, 3.8, 4.8, M.glass);
      return { hull: q, turret: t, pivot: [5, 0, 9] };
    },
    // Seysmik tank: tebranish barabanlari va halqali kalta to'p
    seismic(f) {
      const q = dune(f, 14, 10.5, 6, 14); for (const x of [-12, -7.5]) { q.cylY(x, 9.5, 2.3, -6.5, 6.5, M.rust); for (const y of [-4, 0, 4]) q.cylY(x, 9.5, 2.7, y - 0.5, y + 0.5, M.dark); }
      const t = kit(40, 18, 15); t.cylZ(0, 0, 5.5, 0, 1, M.dark); t.hullbox(-6, 6, 6, 1, 6, G, 3, 1, 1.5); t.cylX(4, 14, 0, 3.6, 2.2, M.dark); for (const x of [5.5, 8.5, 11.5]) t.cylX(x, x + 1.2, 0, 3.6, 3.1, M.gold); t.cylX(14, 17, 0, 3.6, 3.4, M.steel); t.cylX(16.5, 17.5, 0, 3.6, 2.2, M.fire);
      t.sbox(-4, 1, 4.5, 5.5, 4, 5, M.teamB); t.mast(-3, 0, 6, 1.5); t.antenna(-5, 4, 5, 11);
      return { hull: q, turret: t, pivot: [0, 0, 8] };
    },
    // Ruda yig'uvchi: ochiq bunker, tishli kurak, linzali kabina
    harvester(f, cargo) {
      const q = kit(44, 28, 20); q.tracks(-15, 15, 7, 11.5, 6, f, 5); q.box(-15, 14, -7.5, 7.5, 2.5, 7, M.dark);
      q.box(-15, 5, -9, 9, 6.5, 12, G); q.sbox(-15, 5, 8.5, 9, 7.5, 9, M.gold); for (const x of [-15, -8.5, -2, 4]) q.sbox(x, x + 1, 9, 9.5, 6.5, 12, M.steel); q.box(-14, 4, -8, 8, 7, 12.5, 0);
      q.box(-14, 4, -8, 8, 6.5, 7, M.dark); if (cargo > 0) q.fill(-14, 4, -8, 8, 7, 9.6 + cargo * 1.3, M.ore, (x, y, z) => { let h = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = Math.floor(x / 2.4) + i, b = Math.floor(y / 2.4) + j, X = (a + 0.2 + hash(a, b) * 0.6) * 2.4, Y = (b + 0.2 + hash(b, a + 9) * 0.6) * 2.4; h = Math.max(h, 1.2 + hash(a + 5, b + 3) * 1.7 - Math.max(Math.abs(x - X) + Math.abs(y - Y) * 0.5, Math.abs(y - Y)) * 0.95); } return z < 6.8 + cargo * 1.1 - Math.abs(y) * 0.1 - Math.abs(x + 5) * 0.05 + h; });
      q.fill(6, 15, -8, 8, 6.5, 13, G, (x, y, z) => x <= 15.5 - (z - 6.5) * 0.5 && Math.abs(y) <= 8 - (z - 6.5) * 0.15); q.paint(10, 16, -6, 6, 9.5, 11.5, M.glass); q.box(7, 9, -7, 7, 13, 13.5, M.teamB); q.lamps(13, 5, 12); q.cab(7.5, 13, 7.4, 7, 12.4); q.box(6, 7, -8, 8, 12, 13.5, M.dark);
      q.cylY(17, 2.8, 2.3, -9, 9, M.steel); q.paint(14, 20, -9, 9, 0, 6, M.dark, (x, y) => ((y + 20) % 3) < 1.2); q.sbox(12, 18, 9, 10, 2, 4, M.gold); q.mast(9, -4, 13.5, 1.5); q.antenna(7, 6, 13, 9);
      return { hull: q };
    },
    // Ko'chma shtab: sakkiz g'ildirak, qurilish konteyneri va yig'ilgan kran
    mcv(f) {
      const q = kit(46, 28, 22); for (const x of [-14.5, -8, 6, 12.5]) for (const y of [-8.2, 8.2]) q.wheel(x, y, 3.2, 3, f);
      q.box(-18, 18, -6.5, 6.5, 3, 6, M.dark); q.fill(9, 20, -7.5, 7.5, 5, 12, G, (x, y, z) => x <= 20 - (z - 5) * 0.6 && Math.abs(y) <= 7.5 - (z - 5) * 0.15); q.paint(14, 20, -5.5, 5.5, 8.5, 10.5, M.glass); q.lamps(19, 5, 5); q.cab(10.5, 16, 6.8, 6, 11.2); q.box(18.5, 20, -7, 7, 3.5, 5, M.steel);
      q.box(-18, 7.5, -7.5, 7.5, 6, 12, G); for (const x of [-18, -10, -2, 6.5]) { q.sbox(x, x + 1, 7.5, 8, 6, 12.5, M.dark); q.box(x, x + 1, -7.5, 7.5, 12, 12.5, M.dark); } q.sbox(-16, 6, 7.5, 7.8, 8, 9.5, M.teamB);
      q.rod(-15, 0, 14, 8, 0, 14, 1.1, M.gold); q.paint(-15, 8, -2, 2, 12.5, 16, M.dark, (x) => ((x + 30) % 4) < 1.3); q.box(-17, -13, -2.5, 2.5, 12, 16, M.steel); q.rod(8, 0, 14, 10, 0, 12.5, 0.8, M.dark); q.mast(12, 4, 12, 3); q.box(11, 13, -5, -3, 12, 13, M.lightR); q.antenna(10, -6, 12, 12);
      return { hull: q };
    },
    // Zarbdor kvadrokopter (2-namuna): to'rt qo'l, ochiq motorlar, katta ko'z, qornida sakkiz quvurli blok
    heli() {
      const q = kit(38, 38, 20), A = 10.5;
      for (const sx of [1, -1]) for (const sy of [1, -1]) {
        q.rod(sx * 3, sy * 2.5, 7, sx * A, sy * A, 7.5, 1.2, M.dark); q.rod(sx * 5, sy * 4.8, 8, sx * 8, sy * 7.9, 8, 1.1, G);
        q.cylZ(sx * A, sy * A, 2.4, 6, 9, M.dark); q.cylZ(sx * A, sy * A, 2.6, 6.5, 7, M.steel); q.cylZ(sx * A, sy * A, 1.6, 9, 9.5, M.rust); q.cylZ(sx * A, sy * A, 0.7, 9.5, 10.5, M.steel);
      }
      q.fill(-8, 8, -4, 4, 5, 10.5, G, (x, y, z) => Math.abs(y) <= 4 - Math.max(0, x - 3) * 0.3 - Math.max(0, z - 8) * 0.5 && x <= 9 - (z - 5) * 0.5); q.box(-9, -4, -3, 3, 6, 10, M.dark);
      q.box(-7, -1, -2.5, 2.5, 10.5, 12, M.dark); q.box(-6, -2, -2, 2, 12, 12.5, M.steel); q.sbox(0, 4, 2, 3, 10, 10.5, M.teamB);
      q.cylX(6, 8.5, 0, 7.5, 2.2, M.dark); q.cylX(8.5, 9, 0, 7.5, 1.8, M.steel); q.cylX(9, 9.5, 0, 7.5, 1.3, M.lightB);
      q.pod(-3, 6, -4, 4, 1, 5, 4, 2); q.sbox(-1, 1, 3, 3.6, 4, 6, M.steel); q.antenna(-6, 1.5, 12, 7); q.antenna(-3.5, -1.5, 12, 5);
      return { hull: q, rotors: [[-A, -A, 10.5], [A, -A, 10.5], [-A, A, 10.5], [A, A, 10.5]] };
    },
    // Dron to'dasi: shu kvadrokopterning uchta kichigi
    drone(f) {   // f — parrak kadri (4 ta, yarim aylanish)
      const q = kit(32, 32, 10);
      for (const [cx, cy] of [[7, 0], [-5, 8], [-5, -8]]) {
        for (const a of [1, -1]) for (const b of [1, -1]) { q.rod(cx, cy, 3, cx + a * 4, cy + b * 4, 3.3, 0.6, M.dark); q.cylZ(cx + a * 4, cy + b * 4, 1.1, 2.6, 4.2, M.steel); const t = 0.46 * a * b + f * Math.PI / 4, X = Math.cos(t) * 2.2, Y = Math.sin(t) * 2.2; q.rod(cx + a * 4 - X, cy + b * 4 - Y, 4.7, cx + a * 4 + X, cy + b * 4 + Y, 4.7, 0.4, M.dark); }
        q.box(cx - 2.6, cx + 2.6, cy - 1.7, cy + 1.7, 2, 4.6, G); q.box(cx - 1.5, cx + 0.5, cy - 1, cy + 1, 4.6, 5.4, M.teamB); q.box(cx + 2.4, cx + 3, cy - 1.2, cy + 1.2, 2, 4.2, M.dark); q.cylX(cx + 3, cx + 3.4, cy, 3.1, 0.6, M.lightB); for (const s of [1, -1]) q.cylX(cx + 1, cx + 4, cy + s * 0.9, 1.6, 0.35, M.steel); q.box(cx - 1.5, cx + 2, cy - 1, cy + 1, 1, 2, G);
      }
      return { hull: q };
    },
    // Qiruvchi: qirrali uchuvchisiz samolyot, kabina o'rnida sensor
    jet() {
      const q = kit(42, 36, 14);
      q.fill(-11, 7, -14, 14, 2.5, 3.5, G, (x, y) => { const a = Math.abs(y); return a <= 2.5 + (7 - x) * 0.72 && x >= -11 + Math.max(0, a - 7) * 0.7; });
      q.paint(-11, 7, -14, 14, 2.5, 3.5, M.teamB, (x, y) => Math.abs(y) > 11.5); q.paint(-9, -7, -11, 11, 2.5, 3.5, M.dark);
      q.fill(-14, 17, -3, 3, 1.5, 6, G, (x, y, z) => { const w = x > 5 ? 3 - (x - 5) * 0.24 : 3; return Math.abs(y) + Math.abs(z - 3.4) * 0.7 <= w; });
      q.fill(4, 10, -1.5, 1.5, 4, 6, M.glass, (x, y, z) => Math.abs(y) + (z - 4) * 0.8 <= 1.6 - Math.max(0, x - 7) * 0.35); q.box(-10, 2, -1, 1, 5, 6, M.dark); q.sbox(-3, 4, 2.6, 4, 2, 4.5, M.dark);
      for (const s of [1, -1]) { q.fill(-14, -8, s > 0 ? 2 : -6, s > 0 ? 6 : -2, 3.5, 8.5, G, (x, y, z) => Math.abs(Math.abs(y) - 2.5 - (z - 3.5) * 0.5) < 0.6 && x <= -8 - (z - 3.5) * 0.7); q.cylX(-16, -12, s * 1.4, 3.3, 1.2, M.dark); q.cylX(-16.5, -16, s * 1.4, 3.3, 0.8, M.fire); q.cylX(-4, 4, s * 7, 1.6, 0.8, G); q.cylX(4, 5, s * 7, 1.6, 0.6, M.rust); }
      return { hull: q };
    },
    // Bombardimonchi: keng qirrali qanot, to'rt dvigatel
    bomber() {
      const q = kit(50, 50, 16);
      q.fill(-7, 6, -22, 22, 4, 5.5, G, (x, y) => { const a = Math.abs(y); return x <= 6 - a * 0.25 && x >= -6 - 0 + a * 0.02; }); q.paint(-7, 6, -22, 22, 4, 5.5, M.teamB, (x, y) => Math.abs(y) > 17.5 && Math.abs(y) < 20); q.paint(-6, -4.5, -17, 17, 4, 5.5, M.dark);
      q.fill(-20, 20, -3.6, 3.6, 1, 8.5, G, (x, y, z) => { const w = 3.6 - Math.max(0, x - 13) * 0.3 - Math.max(0, -x - 10) * 0.18; return Math.abs(y) <= w - Math.max(0, z - 6) * 0.6 && z >= 1 + Math.max(0, -x - 8) * 0.2; });
      q.cylX(18, 20.5, 0, 4, 1.8, M.dark); q.cylX(20.5, 21, 0, 4, 1.1, M.lightB); q.paint(11, 17, -2.6, 2.6, 7, 9, M.glass); q.box(-8, 8, -1.2, 1.2, 8, 9, M.dark); q.box(-7, 7, -2.6, 2.6, 0.5, 1.5, G);
      for (const y of [-14, -8, 8, 14]) { q.cylX(-5, 6, y, 3.6, 1.8, M.dark); q.cylX(3, 4, y, 3.6, 2.1, M.steel); q.cylX(6, 7, y, 3.6, 1.2, M.steel); q.cylX(-6, -5, y, 3.6, 1.1, M.fire); }
      q.fill(-20, -14, -9, 9, 5, 6, G, (x, y) => x <= -14 - Math.abs(y) * 0.3); for (const s of [1, -1]) q.box(-20, -16.5, s * 8.5 - 0.5, s * 8.5 + 0.5, 5, 10, G); q.antenna(-3, 0, 9, 4);
      return { hull: q };
    },
    // Patrul kemasi
    gunboat() {
      const q = ship(17, 6.2, 4.6, 14); q.fill(-9, 3, -4, 4, 5, 9, G, (x, y, z) => x <= 4 - (z - 5) * 0.7 && Math.abs(y) <= 4 - (z - 5) * 0.3); q.paint(0, 4, -3, 3, 7, 8.2, M.glass); q.box(-14, -10, -3, 3, 5, 6.5, M.dark); q.mast(-4, 0, 9, 1.5); q.antenna(-8, 2.5, 8, 8); q.box(-8, -6, -3, 3, 9, 9.5, M.teamB);
      const t = kit(22, 10, 8); t.cylZ(0, 0, 2.8, 0, 1, M.dark); t.hullbox(-2.5, 2.5, 2.4, 1, 3.4, G, 1, 0, 0.8); for (const y of [-1, 1]) t.cylX(2, 8, y, 2.2, 0.6, M.dark);
      return { hull: q, turret: t, pivot: [8, 0, 4.8] };
    },
    // Radar kreyseri: qirrali ustqurma, aylana antenna
    cruiser() {
      const q = ship(23, 7.8, 5.6, 24); q.fill(-5, 9, -5.5, 5.5, 6, 11.5, G, (x, y, z) => x <= 10 - (z - 6) * 0.7 && Math.abs(y) <= 5.5 - (z - 6) * 0.3); q.paint(4, 10, -4, 4, 9, 10.5, M.glass); q.cylZ(2, 0, 1.2, 11.5, 14, M.dark);
      q.fill(-4, 8, -6, 6, 14, 16, M.steel, (x, y) => Math.hypot(x - 2, y) <= 5); q.paint(-4, 8, -6, 6, 15.5, 16, M.dark, (x, y) => { const d = Math.hypot(x - 2, y); return (d > 3 && d < 3.6) || Math.abs(y) < 0.3; }); q.cylZ(2, 0, 1, 16, 17, M.lightB);
      q.pod(12, 17, -3, 3, 6, 8, 3, 1); q.sbox(-4, 3, 5.2, 5.8, 7, 8, M.teamB); q.antenna(-4, 3, 11, 9); q.antenna(-4, -3, 11, 6);
      const t = kit(22, 14, 14); t.cylZ(0, 0, 3.8, 0, 1, M.dark); t.box(-3, 3, -4, 4, 1, 3, G); for (const y of [-2.7, 0, 2.7]) { t.rod(-3, y, 3.5, 5, y, 7, 1.1, G); t.rod(5, y, 7, 6.5, y, 7.7, 0.8, M.rust); }
      return { hull: q, turret: t, pivot: [-13, 0, 5.8] };
    },
    // Suvosti kemasi
    sub() {
      const q = kit(44, 16, 14); q.fill(-19, 19, -4.4, 4.4, 0, 4, M.dark, (x, y, z) => (x / 19) ** 2 + (y / 4.4) ** 2 + ((z - 1) / 3) ** 2 <= 1); q.paint(-15, 14, -3, 3, 2, 4.5, G, (x) => ((x + 40) % 7) > 0.6);
      q.fill(-4, 6, -2, 2, 3, 8, G, (x, y) => Math.abs(y) <= 2 - Math.max(0, x - 3) * 0.4); q.box(-3, 1, -1.5, 1.5, 7.5, 8, M.teamB); q.lens(5, 0, 6.5, 0.9); q.cylZ(0, 0, 0.6, 8, 10.5, M.steel); q.box(-0.5, 1.5, -0.6, 0.6, 10, 11, M.dark); q.box(-18, -15.5, -0.5, 0.5, 2, 6, M.teamB); q.box(-17, -15, -5, 5, 1.5, 2, M.dark); q.antenna(-2.5, 0, 8, 5);
      return { hull: q };
    },
    // Esminets
    destroyer() {
      const q = ship(22, 7.4, 5.6, 20); q.fill(-7, 7, -5, 5, 6, 10.5, G, (x, y, z) => x <= 8 - (z - 6) * 0.7 && Math.abs(y) <= 5 - (z - 6) * 0.3); q.paint(2, 8, -4, 4, 8.2, 9.6, M.glass); q.box(-5, 2, -3, 3, 10.5, 12.5, M.dark); q.box(-12, -8, -2.5, 2.5, 6, 11.5, M.steel); q.box(-11.5, -8.5, -2, 2, 11, 12, M.dark); q.box(-18, -13, -3.5, 3.5, 6, 7, G);
      q.mast(0, 0, 12.5, 2); q.sbox(-6, 2, 4.8, 5.3, 7, 8, M.teamB); q.box(-1, 0, 5, 5.6, 8.5, 9.5, M.lightR); q.antenna(-4, 2, 12, 8);
      const t = kit(32, 14, 10); t.cylZ(0, 0, 4, 0, 1, M.dark); t.hullbox(-4.5, 4.5, 4, 1, 4.6, G, 3, 0.5, 1); for (const y of [-1.4, 1.4]) t.barrel(3, 13, y, 2.6, 0.7);
      return { hull: q, turret: t, pivot: [12, 0, 5.8] };
    },
  };
  // Har mashinaning o'z jihozi (q — korpus, t — minora)
  const EXTRA = {
    ltank(q, t) { t.hatch(-2.2, -2.4, 5, 1.7).peri(1.6, -0.8, 5).smoke(2.4, 4.8, 3).roll(-9, 3.4, 3.2).bolts(-5, 1, 5.2, 1.6); t.cylX(9.5, 10.5, 0, 3, 1.4, M.dark); q.links(9.5, 3, 7).hose(M.steel, 0.35, [12, -4, 5.4], [6, -6.6, 6], [-6, -6.8, 6]); },
    htank(q, t) { t.hatch(0.6, 2.6, 6, 1.6).peri(3.4, 0.6, 6).smoke(6.4, 6.6, 3.4).bolts(-6, 4, 6.8, 1.6).roll(-10.6, 5, 3, 1.3); t.box(6, 10, -0.6, 0.6, 5, 5.6, M.steel); q.links(11, 3.4, 8).crate(-11.5, 8.8, 6.5, 2, 1.5, 2).crate(-11.5, -8.8, 6.5, 2, 1.5, 2); },
    arty(q, t) { for (const a of [1, -1]) for (const b of [1, -1]) { q.hose(M.dark, 0.4, [a * 3, b * 4.2, 8], [a * 6.4, b * 7.6, 11], [a * 9.4, b * 9.8, 10]); q.rod(a * 4.4, b * 2.6, 5, a * 8, b * 7.2, 9, 0.6, M.steel); } t.bolts(-6, 3, 4.9, 1.6).crate(-8.4, 0, 1, 1.4, 3.4, 3.4).peri(2.2, 0, 7.4); for (const y of [-0.1]) t.rod(2, y, 7, 9, y, 9.4, 0.5, M.steel); t.hose(M.rust, 0.4, [-2, 4.8, 3], [2, 5, 2], [5, 2.6, 4]); },
    laser(q, t) { for (const y of [-6.5, 6.5]) q.hose(M.violet, 0.45, [-9, y, 6], [-3, y * 1.05, 6.2], [7, y, 6]); t.bolts(-5, 3, 5.4, 1).peri(-2.4, 0, 6).hose(M.dark, 0.5, [-6, 2, 4.6], [-3, 4.6, 4.4], [3, 3, 3], [5, 1.4, 3.6]).hose(M.dark, 0.5, [-6, -2, 4.6], [-3, -4.6, 4.4], [3, -3, 3], [5, -1.4, 3.6]); t.sbox(-8.4, -5, 2.6, 3.4, 1.6, 4, M.steel); q.links(10.5, 2.6, 7); },
    flame(q, t) { q.hose(M.rust, 0.55, [-2, 3.2, 9], [0, 3.6, 9], [1, 3, 7.4]).hose(M.rust, 0.55, [-2, -3.2, 9], [0, -3.6, 9], [1, -3, 7.4]); for (const y of [-3.2, 3.2]) { q.cylZ(-7, y, 0.8, 11, 12, M.steel); q.cylZ(-7, y, 1.2, 12, 12.4, M.gold); } q.sbox(-12, -2, 5.4, 5.9, 7.6, 8.2, M.steel); t.smoke(1.4, 3.7, 3).bolts(-3, 2, 3.8, 1.4).peri(1.4, 0, 4.5); for (const y of [-7.4, -4.4, 4.4, 7.4]) q.box(14, 14.6, y - 0.4, y + 0.4, 3.6, 4.4, M.dark); },
    cryo(q, t) { for (const s of [1, -1]) q.hose(M.white, 0.45, [-9, s * 7.4, 7.6], [-10.4, s * 5.6, 8.4], [-7, s * 3, 7.6]); t.hatch(-1.8, -1.6, 5, 1.5).smoke(1.6, 4.7, 3.4).bolts(-4, 2, 4.8, 1.6).hose(M.lightB, 0.4, [-4, 2.4, 5], [0, 2, 5.6], [5, 0.8, 4.4]); t.cylX(4, 4.6, 0, 3, 1.7, M.dark); q.links(9.5, 2.6, 7); },
    seismic(q, t) { t.hatch(-0.6, -2.8, 6, 1.6).peri(2.4, 2, 6).smoke(3, 5.8, 3.4).bolts(-5, 3, 5.8, 1.6); for (const y of [-3.4, 3.4]) t.rod(2, y, 4, 13, y * 0.95, 4, 0.55, M.steel); q.hose(M.dark, 0.6, [-9, 6.8, 9.5], [-5, 8, 7], [0, 6, 7]).hose(M.dark, 0.6, [-9, -6.8, 9.5], [-5, -8, 7], [0, -6, 7]).links(11, 3, 8); },
    rtruck(q, t) { q.grille(14.2, 3, 4.6, 6.4).rungs(2.8, 5.4, 3.4, 9).crate(-1.5, 6.6, 2.4, 1.6, 0.8, 1.8).crate(-1.5, -6.6, 2.4, 1.6, 0.8, 1.8); q.cylZ(3, -4.6, 0.7, 5, 12, M.rust); q.cylZ(3, -4.6, 1, 6.5, 10, M.dark); q.box(6, 9, -2.4, 2.4, 10, 10.7, M.dark); for (const y of [-3, 0, 3]) q.box(9.6, 10.2, y - 0.4, y + 0.4, 9.8, 10.5, M.lightB); q.sbox(-14.4, -13.8, 4.4, 7.4, 1, 4.6, M.dark); q.hatch(7.4, 0, 10.6, 1.2); t.bolts(-6, 6, 5, 3, 1.8).bolts(-6, 6, 5, 7, 1.8); t.rod(-4, 0, 1, 2, 0, 3, 0.9, M.steel); },
    aegis(q, t) { q.hose(M.lightB, 0.4, [-12, 5, 9.2], [-6, 6.3, 9.4], [0, 5, 9.2]).hose(M.lightB, 0.4, [-12, -5, 9.2], [-6, -6.3, 9.4], [0, -5, 9.2]).bolts(-11, 8, 6.2, 5, 1.9).grille(14.6, 2.4, 4, 5); for (const x of [-12, 0]) for (const y of [-5, 5]) q.cylZ(x, y, 1.2, 11, 11.8, M.violet); q.crate(3, -4.2, 9, 1.5, 1.2, 1.5); for (const x of [-9.5, 0, 9.5]) q.sbox(x - 3.2, x + 3.2, 5.8, 8, 6.1, 6.6, G); t.bolts(-2, 1.6, 2.7, 1.3); },
    harvester(q) { q.rungs(4.9, 8.4, 6.5, 13).grille(15, 5, 7, 8.6); for (const s of [1, -1]) { q.rod(9, s * 8.8, 8, 17, s * 9.6, 3.4, 0.8, M.steel); q.rod(9, s * 8.8, 8, 13, s * 9.2, 5.7, 1.1, M.dark); } q.cylZ(9, 4, 0.9, 13.5, 15, M.lightB); q.box(6.4, 8.8, -1.6, 1.6, 13.5, 14.6, M.steel); for (const x of [-12, -5.4, 1]) q.sbox(x, x + 3, 9, 9.4, 10, 11, M.dark); q.cylX(-16.4, -14, -5, 9, 0.8, M.rust); q.hose(M.dark, 0.5, [5.4, 6, 12], [5.6, 8.6, 9], [10, 9, 7]); for (let y = -8; y < 9; y += 2) q.box(18.4, 19.8, y, y + 0.8, 1.8, 2.8, M.steel); },
    mcv(q) { q.grille(19.2, 4, 5.4, 7.4).rungs(8.4, 7.4, 5, 12); for (const x of [-15, -6.5]) q.sbox(x, x + 3, 7.6, 8.1, 9.8, 11.2, M.dark); for (const x of [-17, 5]) { q.sbox(x, x + 1.6, 7.6, 9.4, 3.6, 5, M.gold); q.sbox(x + 0.3, x + 1.3, 8.6, 9.4, 1, 4, M.steel); } q.box(-9, -5, 2.8, 6.4, 12.4, 14, M.steel); q.cylZ(-7, 4.6, 1.3, 14, 14.4, M.dark); q.box(-4, 1, -6, -3, 12.4, 13.6, G); q.hatch(15, -2, 12, 1.4); q.hose(M.dark, 0.35, [8, 0, 13], [10, 0, 10.4]); for (let x = -17; x < 7; x += 2.2) q.sbox(x, x + 0.5, 7.6, 8, 6.4, 7, M.steel); },
    heli(q) { for (const a of [1, -1]) for (const b of [1, -1]) { q.hose(M.rust, 0.4, [a * 3, b * 3, 8.4], [a * 6, b * 5.4, 9.2], [a * 9, b * 9, 8.6]); q.box(a * 10.5 - 0.5, a * 10.5 + 0.5, b * 13 - 0.5, b * 13 + 0.5, 7, 8, a > 0 ? M.lightG : M.lightR); } q.sbox(-5, 6, 4, 4.6, 0.4, 1, M.steel); q.bolts(-6, 4, 3.9, 6, 1.7).bolts(-6, 4, 3.9, 8.4, 1.7); q.peri(2, 0, 10.5); q.sbox(1, 5, 4, 4.4, 6.6, 8, M.dark); q.sbox(1.4, 2, 4.2, 4.7, 6.6, 8, M.steel); q.rod(8, 2.4, 5.6, 12, 2.4, 5.4, 0.5, M.dark); },
    drone(q) { for (const [x, y] of [[7, 0], [-5, 8], [-5, -8]]) { q.box(x - 2.8, x - 2.4, y - 0.8, y + 0.8, 2.6, 4, M.dark); for (const s of [1, -1]) { q.box(x - 1.6, x + 1.6, y + s * 1.7 - 0.25, y + s * 1.7 + 0.25, 3, 3.6, M.steel); q.box(x + 3.6, x + 4.4, y + s * 4 - 0.4, y + s * 4 + 0.4, 2, 2.6, M.lightR); } q.box(x + 0.8, x + 2, y - 0.5, y + 0.5, 4.6, 5.2, M.dark); q.antenna(x - 2, y + 1, 4.6, 4); } },
    jet(q) { q.paint(-9.4, -9, -11, 11, 2.5, 3.6, M.steel); for (const s of [1, -1]) { q.box(-4, 1, s * 4.6 - 0.2, s * 4.6 + 0.2, 3.5, 3.7, M.dark); q.box(-7.4, -6.4, s * 11.6 - 0.6, s * 11.6 + 0.6, 3, 4, s > 0 ? M.lightG : M.lightR); q.box(4, 4.6, s * 3.4 - 0.8, s * 3.4 + 0.8, 2.2, 4.4, M.steel); q.sbox(-4, -2.6, 6.3, 7.8, 1.2, 1.9, M.steel); for (const x of [-7, -4, -1, 2]) q.box(x, x + 0.5, s * 6 - 0.3, s * 6 + 0.3, 3.5, 3.8, M.steel); } q.cylX(16, 20, 0, 3.2, 0.35, M.steel); q.box(-8, -6, -0.5, 0.5, 6, 6.8, M.steel); q.peri(0.8, 0, 6); },
    bomber(q) { q.cylZ(-3.5, 0, 1.6, 9, 10.2, M.dark); for (const y of [-0.6, 0.6]) q.cylX(-3, 0.4, y, 9.8, 0.35, M.steel); for (const s of [1, -1]) { for (const y of [5, 11, 17]) q.box(-6.8, -5.6, s * y - 1.8, s * y + 1.8, 5.5, 5.8, M.steel); q.box(0, 1, s * 22 - 0.5, s * 22 + 0.5, 4.4, 5.6, s > 0 ? M.lightG : M.lightR); for (let x = -8; x < 12; x += 2.6) q.box(x, x + 1.2, s * 3.6 - 0.3, s * 3.6 + 0.3, 5.4, 6.4, M.glass); for (const y of [8, 14]) { q.cylX(-1, 0, s * y, 3.6, 2, M.steel); q.box(5.6, 6.4, s * y - 0.4, s * y + 0.4, 1.8, 5.4, M.dark); } } q.box(6, 9, -0.9, 0.9, 8.6, 9.4, M.steel); q.hose(M.steel, 0.3, [18, -2.4, 6], [22, -2.4, 6]); },
    gunboat(q, t) { q.rails(14, 4.8, 4.6).crate(-12, 0, 6.5, 1.4, 2, 1).hatch(-9.4, 0, 9, 1); for (const s of [1, -1]) { q.cylX(-8, -4, s * 4.6, 5.6, 0.9, M.white); for (const x of [-7, -4, -1]) q.box(x, x + 1.2, s * 4 - 0.3, s * 4 + 0.3, 6.6, 7.8, M.glass); } q.cylZ(12, 0, 0.8, 4.6, 5.6, M.dark); t.peri(0, 1.4, 3.4).bolts(-2, 1.4, 2.3, 1.3); },
    cruiser(q, t) { q.rails(19, 6.4, 5.6).hatch(-7.6, 3.4, 5.6, 1.2); for (const s of [1, -1]) { for (const x of [-3, 0, 3]) q.box(x, x + 1.4, s * 5.2 - 0.3, s * 5.2 + 0.3, 9, 10.2, M.glass); q.cylX(-9, -4.6, s * 6.4, 6.8, 1, M.white); q.rod(-4, s * 2.4, 11, 0, s * 0.6, 14, 0.5, M.steel); } q.box(-6.4, -4.8, -2, 2, 6, 10, M.steel); q.cylZ(19, 0, 0.9, 5.6, 6.8, M.dark); t.bolts(-2.6, 2.4, 3.8, 1.6).hatch(-1.6, 0, 3, 1); },
    destroyer(q, t) { q.rails(18, 6, 5.6).hatch(-15.5, 0, 7, 1.7).smoke(5, 4.8, 8.6); for (const s of [1, -1]) { for (const x of [-6, -3, 0]) q.box(x, x + 1.3, s * 4.8 - 0.3, s * 4.8 + 0.3, 8.4, 9.6, M.glass); q.cylX(-13, -8, s * 5.2, 6.8, 1, M.white); q.rod(-4, s * 2.6, 12.5, -1, 0, 16, 0.4, M.steel); } q.cylZ(18, 0, 0.9, 5.6, 6.8, M.dark); q.box(-11, -9, -1.4, 1.4, 12, 13, M.rust); t.hatch(-1.8, 1.6, 4.6, 1.1).peri(0.6, -1.6, 4.6).bolts(-3, 2, 3.8, 1.5); },
    sub(q) { q.hatch(-8, 0, 4, 1.2).hatch(10, 0, 3.6, 1.2); for (let x = -13; x < 14; x += 2.4) q.sbox(x, x + 1.2, 3, 3.5, 2.4, 2.9, M.steel); q.cylZ(2.4, 0.6, 0.5, 8, 11.4, M.dark); q.box(2, 3.4, 0.2, 1, 11, 12, M.glass); q.sbox(-3.6, 3, 1.8, 2.3, 7.8, 8.4, M.steel); q.sbox(0, 2.6, 2, 5, 5.4, 6, G); q.cylX(-20.4, -19, 0, 1.4, 1, M.gold); for (const x of [-1, 1.4, 3.4]) q.sbox(x, x + 0.8, 1.7, 2.2, 6.4, 7.2, M.glass); },
  };
  // Kema korpusi: qirrali bort, qora suv chizig'i, po'lat paluba
  function ship(L, w, h, sz) {
    const q = kit(L * 2 + 6, w * 2 + 6, sz), p = (d) => [[L - d * 1.6, 0], [L * 0.5, w - d], [-L + 3, w - d], [-L + d, w * 0.7 - d], [-L + d, -w * 0.7 + d], [-L + 3, -w + d], [L * 0.5, -w + d]];
    q.prism(p(0), 0, h, G); q.prism(p(0), 0, 1.5, M.dark); q.prism(p(1), h - 0.5, h, M.dark); q.prism(p(0.5), h - 0.5, h, M.steel); q.prism(p(1.4), h - 0.5, h, M.dark); q.prism(p(1.7), h - 0.5, h, G); q.paint(-L, L, -w, w, h - 1, h, M.dark, (x, y) => ((x + 60) % 6) < 0.5 && Math.abs(y) < w - 1);
    q.paint(L * 0.55, L * 0.75, -w, w, 1.5, h - 0.5, M.teamB); q.prism(p(-0.4), h - 1.6, h - 1.1, M.steel);
    for (const s of [1, -1]) { for (let x = -L + 5; x < L * 0.45; x += 4.4) { q.cylY(x, h * 0.55, 0.55, s > 0 ? w - 0.4 : -w - 0.2, s > 0 ? w + 0.2 : -w + 0.4, M.steel); q.cylY(x, h * 0.55, 0.3, s > 0 ? w - 0.4 : -w - 0.3, s > 0 ? w + 0.3 : -w + 0.4, M.glass); } q.cylY(-L * 0.1, 1.7, 0.7, s > 0 ? w : -w - 0.8, s > 0 ? w + 0.8 : -w, M.tread); q.cylY(L * 0.3, 1.7, 0.7, s > 0 ? w : -w - 0.8, s > 0 ? w + 0.8 : -w, M.tread); }
    for (const s of [1, -1]) { const x = L * 0.72, y = s * (w * 0.5); q.rod(x, y, h - 1.4, x + 0.6, y + s * 0.9, h - 3, 0.35, M.steel); q.cylZ(L * 0.45, s * (w - 2.4), 0.5, h, h + 0.9, M.steel); q.cylZ(-L + 3.5, s * (w * 0.6), 0.5, h, h + 0.9, M.steel); }
    return q;
  }

  // Jamoa rangidagi plitalar va qo'shimcha qirrali zirh; EXTRA dan oldin ishlaydi (y — mutlaq qiymat)
  const LIVERY = {
    scout(q, t) { q.dye(-8, 8, -8, 8, 0, 16, (x, y, z) => y > 4.9 && Math.hypot(x, z - 7.5) > 4.2); t.eyes(1.6, 0.5, 2.6, 2.2); t.dye(-2, 2, -3, 3, 1, 4, (x, y) => y > 1.6); },
    ltank(q, t) { t.cheeks(-5, 3.6, 4.4, 1.2, 5); t.dye(-8, 8, -8, 8, 3, 6, (x, y) => y > 2.4 && x > -4.4); t.eyes(5, 1.8, 3, 3.8); t.facet(5, 9.6, -1.9, 1.9, 1.4, 4.8, G, 2.3); },
    htank(q, t) { t.cheeks(-4, 6, 5.8, 1.6, 6); t.dye(-12, 1, -8, 8, 2, 9, (x, y, z) => y > 3 && x > -8.4 && z > 3.6); t.dye(0, 9, -9, 9, 3, 7, (x, y) => y > 5); t.eyes(6.6, 3.6, 4.8, 5); },
    arty(q, t) { t.dye(-9, 8, -7, 7, 3, 9, (x, y) => y > 1.6 && x > -6 && x < 3.4); t.eyes(5.4, 0.8, 2.2, 4.4); },
    laser(q, t) { t.dye(-8, 7, -7, 7, 0, 8, (x, y, z) => x > -4.4 && x < 2.6 && y > 1); t.eyes(5, 2, 3.2, 4); t.sfacet(-4, 3, 4.6, 6.8, 0.8, 3.4, G, 2.3); },
    flame(q, t) { t.cheeks(-3.4, 2.6, 3.4, 1.2, 4.6); t.dye(-5, 4, -6, 6, 3, 6, (x, y) => y > 2); t.eyes(3.4, 1.6, 2.6, 3.6); },
    cryo(q, t) { t.cheeks(-4, 2.6, 4, 1.4, 5); t.dye(-6, 4, -7, 7, 3, 6, (x, y) => y > 2); t.eyes(3.6, 1.6, 2.6, 4); },
    seismic(q, t) { t.cheeks(-4, 3.6, 5, 1.6, 6); t.dye(-6, 5, -8, 8, 3.4, 7, (x, y) => y > 2.6); t.eyes(4.4, 2.6, 3.8, 5); },
    rtruck(q, t) { q.sfacet(5, 12, 5.2, 6.8, 5, 8, G, 2.3); q.dye(4, 16, -7, 7, 5, 11, (x, y, z) => y > 3.4 || x < 7); q.eyes(14.4, 1.6, 4.4, 6.8); t.sfacet(-6, 6, 4.8, 6, 3, 7, G, 2.4); t.dye(-4.5, 1.5, -7, 7, 3, 9); },
    aegis(q, t) { q.sfacet(3, 13, 5.6, 7, 5.4, 8.4, G, 2.3); q.dye(1, 16, -8, 8, 5, 10, (x, y) => y > 2.8); q.dye(-15, -8, -8, 8, 4, 10, (x, y) => y > 5.4); q.eyes(12.8, 1.8, 4, 7); t.dye(-3, 3, -3, 3, 2.6, 4, (x, y) => y > 1); },
    harvester(q) { q.dye(-15, 5, -9.6, 9.6, 6.5, 13, (x) => (x > -8 && x < -1.6)); q.sfacet(7, 13.4, 7, 8.8, 7.4, 11, G, 2.3); q.dye(6, 16, -9, 9, 7, 14, (x, y, z) => y > 4.6 || z > 12.4); q.eyes(14.6, 2, 5.4, 8.4); },
    mcv(q) { q.dye(-9, -1, -8, 8, 6, 13, (x, y) => y > 3.4); q.dye(-18, -15, -8, 8, 6, 13); q.sfacet(10, 17, 6.8, 8.2, 6, 9, G, 2.3); q.dye(9, 21, -9, 9, 6, 13, (x, y, z) => y > 4.2 || z > 11.4 && x < 13); q.eyes(18.6, 1.6, 5, 7.6); },
    heli(q) { q.sfacet(-5, 5, 3.6, 5, 6.4, 9.6, G, 2.2); q.dye(-3, 4.4, -6, 6, 5, 11, (x, y) => y > 1.6); q.dye(-12, 12, -12, 12, 6, 10, (x, y) => y > 6); q.eyes(6.4, 1.8, 2.8, 8.8); },
    drone(q) { q.dye(-20, 20, -20, 20, 2.6, 5, (x) => { const u = x > 2 ? x - 7 : x + 5; return u > -1.6 && u < 1.2; }); },
    jet(q) { q.dye(-12, 6, -14, 14, 2, 4, (x, y) => y > 5.4 && y < 11.6 && x < 7 - y * 0.5); q.dye(-15, -8, -7, 7, 5, 9); q.fill(9, 12, -1, 1, 3.6, 4.8, M.lightB, (x, y, z) => q.m && Math.abs(y) < 0.9 && z < 4.6 - (x - 9) * 0.2); },
    bomber(q) { q.dye(-7, 7, -18, 18, 4, 6, (x, y) => y > 9.6 && y < 17.5); q.dye(-20, -14, -10, 10, 4.5, 11, (x, y) => y > 4); q.dye(6, 10.5, -4, 4, 2, 9); q.eyes(17.4, 0.8, 1.8, 5.6); },
    gunboat(q, t) { q.dye(-10, 5, -5, 5, 7.6, 10); q.dye(-10, -4, -5, 5, 5, 10); q.dye(-10, 1, -8, 8, 2, 5); q.eyes(3.4, 1, 2.6, 5.8); t.dye(-3, 3, -3, 3, 2.4, 4, (x, y) => y > 0.8); },
    cruiser(q, t) { q.dye(-6, 11, -6, 6, 9.6, 12); q.dye(-6, 1, -6, 6, 6, 12); q.dye(-14, 1, -9, 9, 2, 6); q.eyes(9, 1.4, 3.4, 7); t.dye(-3, 3, -4, 4, 1, 3.2); },
    destroyer(q, t) { q.dye(-8, 9, -6, 6, 8.6, 11); q.dye(-8, -2, -6, 6, 6, 11); q.dye(-13, 1, -9, 9, 2, 6); q.eyes(7, 1.4, 3.2, 7); t.cheeks(-3, 2, 3.4, 1.2, 4.6); t.dye(-5, 5, -6, 6, 3, 5, (x, y) => y > 1.6); },
    sub(q) { q.dye(-15, 14, -4, 4, 2, 5, (x) => (x > -12 && x < -5) || x > 7.4); q.dye(-3, 4, -3, 3, 5.4, 9); q.eyes(5.4, 0.2, 0.9, 5); },
  };

  // Eng mayda jihozlar: payvand choklari, qulflar, simlar, belgilar (y — juft tomonga)
  const vent = (q, x, y, z, a, b) => { q.box(x - a, x + a, y - b, y + b, z, z + 0.5, M.dark); for (let u = -a + 0.3; u < a; u += 1) q.box(x + u, x + u + 0.45, y - b, y + b, z, z + 0.8, M.steel); };
  const mg = (t, x, y, z) => { t.cylZ(x, y, 0.5, z, z + 1.4, M.steel); t.box(x - 1.6, x + 1, y - 0.5, y + 0.5, z + 1.4, z + 2.4, M.dark); t.cylX(x + 1, x + 5, y, z + 2, 0.35, M.steel); t.cylX(x + 4.2, x + 5.2, y, z + 2, 0.5, M.dark); t.box(x - 0.8, x + 0.4, y + 0.5, y + 1.5, z + 1.3, z + 2.3, G); };
  const tail = (q, L, w, h) => { for (const s of [1, -1]) { q.box(-L - 0.3, -L + 0.4, s * (w - 2) - 0.8, s * (w - 2) + 0.8, h, h + 0.9, M.lightR); q.box(-L - 0.9, -L, s * (w - 5) - 0.4, s * (w - 5) + 0.4, h - 2, h - 0.8, M.steel); } };
  const MORE = {
    ltank(q, t) { tail(q, 13, 9, 4.6); mg(t, -1.6, -2.4, 6); vent(q, -10, 0, 7.4, 1.6, 2.6); t.sbox(-6.6, -5, 4.2, 4.8, 2.4, 4, M.steel); t.box(4.4, 6.4, -0.3, 0.3, 4.6, 5.2, M.dark); },
    htank(q, t) { tail(q, 15, 11, 5.4); mg(t, 1, 2.4, 7); t.sbox(-8, -2, 6.6, 7.6, 3.4, 4, M.steel); for (const x of [-7.6, -5.6, -3.6]) t.sbox(x, x + 1, 7.2, 7.9, 3, 4.6, M.dark); },
    laser(q, t) { tail(q, 13, 9, 4.6); for (const x of [6.4, 8.9, 11.4]) t.cylX(x, x + 0.4, 0, 3.4, 2.3, M.steel); for (const a of [-1.7, 1.7]) t.rod(4, a, 4.8, 13.4, a, 4.8, 0.3, M.steel); },
    flame(q, t) { for (const s of [1, -1]) for (const x of [-11, -6.4, -3]) q.box(x, x + 0.4, s * 3.2 - 2.5, s * 3.2 + 2.5, 8, 9.4, M.steel); q.box(-7.6, -6, -0.7, 0.7, 7, 10, M.steel); t.cylX(3.4, 9, 1.5, 3.6, 0.35, M.gold); q.sbox(13.6, 14.2, 6.4, 8, 5, 6.2, M.lightB); },
    cryo(q, t) { tail(q, 13, 9, 4.6); for (const s of [1, -1]) for (const x of [-8, -4, 1.6]) q.box(x, x + 0.4, s * 7.4 - 1.7, s * 7.4 + 1.7, 7, 8.8, M.steel); for (const x of [3.4, 6.6, 8.8]) t.cylX(x, x + 0.4, 0, 3, 1.6, M.dark); },
    seismic(q, t) { tail(q, 14, 10.5, 5.4); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; t.rod(5, Math.cos(a) * 2.9, 3.6 + Math.sin(a) * 2.9, 14.6, Math.cos(a) * 2.9, 3.6 + Math.sin(a) * 2.9, 0.3, M.steel); } },
    rtruck(q, t) { tail(q, 14, 6, 4.6); vent(t, -3.6, 0, 8, 1.4, 2.4); q.sbox(4.6, 13.6, 6, 6.6, 4.2, 4.8, M.steel); for (const x of [-10, -3.5]) q.sbox(x - 3, x + 3, 5, 7.4, 6.1, 6.6, M.dark); t.sbox(-6, 6, 5, 5.3, 5, 5.4, M.steel); q.box(14.8, 15.8, -1.6, 1.6, 3.4, 4.2, M.gold); },
    aegis(q) { tail(q, 14, 6.5, 5.6); q.sbox(-12, 3, 6.2, 6.8, 8.6, 9, M.steel); vent(q, 11, 0, 7.4, 1, 1.6); },
    harvester(q) { tail(q, 15, 10, 6.6); for (const x of [-13, -10.4, -5.8, -3.2, 0.6, 3]) q.sbox(x, x + 0.4, 9, 9.4, 7, 11.8, M.dark); q.box(-15, 5, -9.4, -8.6, 11.6, 12.3, M.steel); q.box(-15, 5, 8.6, 9.4, 11.6, 12.3, M.steel); q.sbox(13.6, 15, 3, 5.4, 6.8, 7.6, M.gold); for (let y = -8; y < 8; y += 2) q.cylY(17, 2.8, 2.5, y, y + 0.4, M.dark); },
    mcv(q) { tail(q, 18, 7.4, 5); vent(q, -14, 4.4, 12.4, 1.8, 1.6); for (const x of [-13, -5, 2]) { q.sbox(x, x + 2.6, 7.6, 8, 6.6, 7.4, M.gold); } q.sbox(-17.6, 6.4, 7.6, 8, 12, 12.6, M.steel); for (let x = -12; x < 7; x += 3) q.rod(x, -1.1, 13, x + 1.5, 1.1, 15.2, 0.3, M.steel); },
    arty(q, t) { for (const s of [1, -1]) { t.rod(0, s * 4.4, 3, 6, s * 3, 5, 0.6, M.steel); t.box(-8.6, -7.6, s * 2.4 - 1, s * 2.4 + 1, 4, 5.4, M.lightR); } vent(t, -6, 0, 8.4, 1.2, 1.6); },
    heli(q) { for (const s of [1, -1]) { q.rod(-4, s * 3.8, 1, 5, s * 4.6, 0.6, 0.35, M.steel); for (const x of [-6, -3, 0, 3]) q.box(x, x + 0.4, s * 4 - 0.4, s * 4 + 0.4, 6, 9.4, M.dark); } vent(q, -4, 0, 12.4, 1.4, 1.6); q.box(-9.4, -8.8, -1.6, 1.6, 7.4, 8.6, M.lightR); },
    jet(q) { for (const s of [1, -1]) { q.cylX(-4.6, -4, s * 7, 1.6, 1.1, M.dark); q.cylX(1, 1.6, s * 7, 1.6, 1, M.dark); for (const z of [0.6, 2.6]) q.box(-4.4, -2.4, s * 7 - 0.2, s * 7 + 0.2, z - 0.6, z + 0.6, M.steel); q.cylX(-15.6, -15, s * 1.4, 3.3, 1.5, M.steel); q.box(2.6, 4.4, s * 3.4 - 0.7, s * 3.4 + 0.7, 2.6, 4, M.dark); } q.box(6.6, 7, -1.4, 1.4, 4, 6, M.steel); vent(q, -6, 0, 6, 1.2, 0.8); },
    bomber(q) { for (const s of [1, -1]) { for (const y of [8, 14]) { q.cylX(6.4, 7.4, s * y, 3.6, 0.6, M.dark); q.box(-4, 2, s * y - 0.3, s * y + 0.3, 5.4, 6, M.steel); } q.box(-19.6, -17, s * 8.5 - 0.6, s * 8.5 + 0.6, 9.4, 10.2, M.steel); q.rod(4, s * 4, 5.6, 1, s * 20, 5.6, 0.25, M.steel); } for (const x of [12.4, 14, 15.6]) q.paint(x, x + 0.4, -3, 3, 6.4, 9.2, M.dark); q.box(-6, 6, -1.8, 1.8, 0, 0.6, M.dark); q.box(-20.6, -20, -0.6, 0.6, 5.4, 6.4, M.lightR); },
    gunboat(q, t) { vent(q, -12, 0, 8.2, 0.8, 1.2); for (const x of [0.6, 2]) q.paint(x, x + 0.4, -3.4, 3.4, 6.8, 8.4, M.dark); t.box(-2.8, -2.2, -1.4, 1.4, 1.4, 2.8, M.steel); q.cylZ(-16, 0, 0.3, 4.6, 9, M.steel); q.box(-16.2, -14.4, -0.2, 0.2, 7.4, 8.8, M.teamB); },
    cruiser(q) { for (let y = -3.4; y < 4; y += 1.6) q.paint(4, 10.4, y, y + 0.4, 8.8, 10.7, M.dark); vent(q, -17.5, 3.4, 5.6, 1.4, 1.4); q.cylZ(-21, 0, 0.3, 5.6, 11, M.steel); q.box(-21.2, -19, -0.2, 0.2, 9, 10.8, M.teamB); q.cylZ(-17.6, -3.6, 1.2, 5.6, 6.4, M.steel); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.rod(2, 0, 16.2, 2 + Math.cos(a) * 4.8, Math.sin(a) * 4.8, 16.2, 0.22, M.dark); } },
    destroyer(q) { for (let y = -3.4; y < 4; y += 1.6) q.paint(2, 8.4, y, y + 0.4, 8, 9.8, M.dark); q.cylZ(-20, 0, 0.3, 5.6, 11, M.steel); q.box(-20.2, -18, -0.2, 0.2, 9, 10.8, M.teamB); for (const z of [7, 8.6, 10]) q.box(-12.2, -7.8, -2.7, 2.7, z, z + 0.4, M.dark); for (const y of [-2.2, 0, 2.2]) q.cylX(-17.6, -13.4, y, 7.4, 0.7, M.rust); },
    sub(q) { for (const s of [1, -1]) q.box(-1, 0, s * 2 - 0.3, s * 2 + 0.3, 4.4, 6.8, M.steel); for (let x = -13; x < 13; x += 3.4) q.paint(x, x + 0.4, -3, 3, 3.2, 4.6, M.dark); q.cylZ(-2, 0, 0.3, 8, 11, M.steel); q.sbox(-17.4, -16.2, 4.6, 5.2, 1, 2.6, M.steel); },
    scout(q, t) { t.box(-1.2, 1, 2.6, 3.6, 3, 4, M.steel); for (const y of [-2.2, 2.2]) for (const x of [2, 3.4, 4.8]) t.cylX(x, x + 0.4, y, 2.5, 0.8, M.steel); for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.box(Math.cos(a) * 4.2 - 0.3, Math.cos(a) * 4.2 + 0.3, s * 6 - 0.6, s * 6 + 0.6, 7.5 + Math.sin(a) * 4.2 - 0.3, 7.5 + Math.sin(a) * 4.2 + 0.3, M.steel); } },
  };

  // Robotli mashina: shar ustidagi halqada o'tirgan robot va uning quroli
  const crew = (glow, draw) => () => {
    const t = kit(46, 22, 26); t.cylZ(0, 0, 3.4, 0, 1.5, M.dark); t.box(-1.6, 1.6, -1.8, 1.8, 1.5, 3, M.dark); t.fill(-2, 2.2, -3, 3, 2.6, 6.6, G, (x, y, z) => Math.abs(y) <= 1.7 + (z - 2.6) * 0.45 && Math.abs(y) + Math.abs(x) <= 4.2); t.paint(1, 2.4, -1, 1, 3.4, 6.6, M.steel, (x, y, z) => Math.abs(y) < (z - 2.6) * 0.3); t.eyes(1.7, 1.2, 2.2, 5.2);
    t.sfacet(-1.6, 1.6, 2.4, 4.6, 4.6, 7, M.teamB, 2.2); t.sbox(-1.2, 1.2, 2.6, 4.4, 4.2, 4.7, M.steel); t.box(-0.7, 0.7, -0.7, 0.7, 6.4, 7, M.dark);
    t.fill(-1.8, 2, -1.7, 1.7, 6.8, 10.4, G, (x, y, z) => (x / 1.9) ** 2 + (y / 1.65) ** 2 + ((z - 8.5) / 1.9) ** 2 <= 1); t.paint(0.7, 2.2, -2, 2, 6.8, 9.2, M.dark); t.paint(0.6, 2.4, -2, 2, 8.2, 9, glow); t.paint(-1.8, 1.2, -1.2, 1.2, 9.4, 11, M.teamB, (x, y) => Math.abs(y) > 0.3); t.box(-1.4, 1.2, -0.25, 0.25, 10, 10.6, M.steel);
    t.crate(-2.8, 0, 2.4, 0.9, 1.7, 3); t.hose(M.dark, 0.4, [-2.4, 1.2, 5.4], [-2, 1.6, 6.8], [-1.4, 1.2, 7.6]); draw(t); return t.m;
  };
  const crews = {
    scout_rifle: crew(M.lightB, (t) => { for (const y of [-3.8, 3.8]) { t.box(-1.5, 3, y - 1, y + 1, 3, 5.5, M.dark); t.cylX(2, 10, y, 4.2, 0.7, M.steel); t.cylX(8, 10.5, y, 4.2, 1, M.dark); } }),
    scout_rocket: crew(M.lightB, (t) => { for (const s of [1, -1]) t.pod(-4, 5, s > 0 ? 3 : -7, s > 0 ? 7 : -3, 4, 8, 2, 2); t.dye(-1.4, 2.6, -8, 8, 4, 9, (x, y) => y > 2.9); }),
    scout_grenad: crew(M.lightB, (t) => { t.rod(-4, 3.8, 3, 7, 3.8, 13, 1.6, M.dark); t.rod(-1, 3.8, 5.7, 3, 3.8, 9.4, 2, M.steel); t.box(-6, -2, 1.6, 6, 1.5, 4, M.dark); t.box(-3, 1, -4.8, -2.6, 2, 5, G); }),
    scout_sniper: crew(M.lightB, (t) => { t.box(-3, 4, 2.6, 4.6, 4, 6, M.dark); t.barrel(4, 20, 3.6, 5, 0.6); t.cylX(-1, 3, 3.6, 7.2, 0.9, M.dark); t.box(3, 3.5, 3, 4.2, 6.6, 7.8, M.lightG); }),
    scout_shadow: crew(M.lightB, (t) => { t.paint(-3, 3, -3, 3, 1.5, 6, M.dark, (x) => x < 0.5); t.box(-2, 1, -2, 2, 8.5, 9.8, M.dark); t.cylX(2, 8, 3, 4, 0.7, M.dark); t.rod(-2.5, -2.5, 5, -3, -3, 16, 0.6, M.steel); t.ball(-3, -3, 16.5, 1.4, M.lightG); }),
    scout_guard: crew(M.lightB, (t) => { t.box(-3.4, 2.4, -4.2, 4.2, 1.5, 6.5, G); t.sbox(-3, 2, 3.8, 6.8, 4.5, 8.5, G); t.box(2, 2.6, -2, 2, 3, 5, M.teamB); for (const y of [-5.4, 5.4]) { t.cylX(0, 9, y, 4, 1.6, M.dark); t.cylX(8, 9, y, 4, 1.8, M.steel); t.cylX(9, 11, y, 4, 1, M.steel); } }),
    scout_engineer: crew(M.lightB, (t) => { t.box(-2.2, 2.2, -2.6, 2.6, 1.5, 5, M.gold); t.rod(-3, 3.4, 3, 1, 3.4, 13, 1, M.steel); t.rod(1, 3.4, 13, 9, 3.4, 9, 0.9, M.gold); t.rod(9, 3.4, 9, 9, 3.4, 6, 0.6, M.dark); t.box(8, 10, 2.4, 4.4, 5, 6.4, M.lightB); t.box(-4.6, -2.4, -3, 3, 2, 5.5, G); }),
  };
  // Parrak: heli motorlari ustida aylanadi
  const rotor = (f) => { const q = kit(18, 18, 3); for (let k = 0; k < 3; k++) { const a = (f / 4 + k) * TAU / 3; q.rod(0, 0, 1, Math.cos(a) * 7, Math.sin(a) * 7, 1, 0.55, M.dark); } q.cylZ(0, 0, 1, 0.5, 2, M.steel); return q.m; };

  const made = new Map(), get = (kind, f = 0, c = 0) => {
    const k = `${kind}|${f}|${c}`; if (!made.has(k)) { const r = DEF[kind](kind === 'arty' ? f : f * drive(kind)[0] / drive(kind)[1], c); if (LIVERY[kind]) LIVERY[kind](r.hull, r.turret); if (EXTRA[kind]) EXTRA[kind](r.hull, r.turret); if (MORE[kind]) MORE[kind](r.hull, r.turret); made.set(k, { hull: r.hull.m, turret: r.turret ? r.turret.m : null, pivot: r.pivot, rotors: r.rotors }); } return made.get(k);
  };
  // Og'ish kadrlari: [old-orqa, yon] qiyalik (z ga har birlikda qo'shiladigani). Havoda: tekis, o'ngga va chapga burilish, oldinga uchish, keyin shularning yarmi (silliq o'tish uchun); kemada: tekis, ikki yonga, tumshug'i past va baland
  const FLY = (b, p) => [[0, 0], [p / 2, -b], [p / 2, b], ...(p ? [[p, 0]] : []), [p / 4, -b / 2], [p / 4, b / 2], ...(p ? [[p / 2, 0]] : [])], SEA = (b, p) => [[0, 0], [0, b], [0, -b], [-p, 0], [p, 0]];
  const LEAN = { jet: FLY(0.4, 0), bomber: FLY(0.26, 0), heli: FLY(0.28, -0.2), drone: FLY(0.24, -0.2), gunboat: SEA(0.16, 0.08), cruiser: SEA(0.12, 0.05), destroyer: SEA(0.12, 0.05), sub: SEA(0.1, 0.04) };
  const JETS = { jet: [[-16.5, 1.4, 3.3], [-16.5, -1.4, 3.3]], bomber: [-14, -8, 8, 14].map((y) => [-6, y, 3.6]) }, WAKE = { gunboat: [17, 6.2], cruiser: [23, 7.8], destroyer: [22, 7.4], sub: [19, 4.4] };   // dvigatel soplolari; kemaning yarim uzunligi va eni
  // Modelni qiyalatadi: ustunlar siljiydi (teshik qolmaydi); kemaning suv ostiga tushgani kesiladi. [model, necha birlik pastga surib chizish kerak]
  const lean = (m, [p, b], sea) => {
    if (!p && !b) return [m, 0]; const D = Math.ceil(Math.abs(p) * m.sx / 2 + Math.abs(b) * m.sy / 2), n = new m.constructor(m.sx, m.sy, m.sz + D * 2), at = (x, y) => Math.round((x + 0.5 - m.ox) * p + (y + 0.5 - m.oy) * b) + D;
    for (let y = 0; y < m.sy; y++) for (let x = 0; x < m.sx; x++) { const d = at(x, y); for (let z = 0; z < m.sz; z++) { const v = m.get(x, y, z); if (v && !(sea && z + d < D)) n.v[n.idx(x, y, z + d)] = v; } }
    n.k = m.k; n.ant = (m.ant || []).map(([x, y, z, h]) => [x, y, z + x * p + y * b + D * m.k, h]); return [n, D * m.k];
  };
  return { get, crews, rotor, drive, LEAN, JETS, WAKE, lean, kits: { kit, dune, crew, DEF, DRIVE, roll } };
};
