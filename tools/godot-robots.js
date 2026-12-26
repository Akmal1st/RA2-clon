// Robot modellari (piyoda birliklar), uslubi foydalanuvchi namunalaridan (robot_1..5): qirrali zirh plitalari, qora mexanizm, havorang visor.
//   robot_4, robot_5 — android, minomyot-android, soya; robot_2 — gorilla-mex; robot_3 (gavda) + robot_1 (oyoqlar) — kentavr; robot_1 — shtativ-snayper va chayon.
// TB.VXM.inf(tur, holat) ni almashtiradi. Holat: 0 — turgan, 4 — otish, 5 — yiqilgan (tik modeldan aylantirib yasaladi), 6..21 — yurish siklining 16 kadri.
// Yurish: GAIT da har turning qadami; oyoq yerda turganda gavda tezligida orqaga suriladi (sirpanmaydi), V.stride(tur) — bir siklda bosiladigan masofa. +x old tomon, birlik ~ 1 piksel.
'use strict';
module.exports = (TB) => {
  const VX = TB.VX, M = VX.M, V = TB.VXM, made = new Map(), TAU = Math.PI * 2, G = M.ore;   // G — to'q zirh metali (robot bo'yog'ida shu raqam qayta belgilangan)

  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), R1 = (a, b, t) => a + (b - a) * t;
  class Bot {
    constructor(X, Y, Z) { const k = 3; this.k = k; this.m = VX.model(X * k, Y * k, Z * k); this.m.k = (this.m.k || 1) * 2 / k; this.u = this.m.sx / X; this.up = 0; }
    sc(f) { const k = this.k, u = this.up; return f && ((x, y, z) => f(x / k, y / k, z / k - u)); }   // up — keyingi qismlar shuncha balandda
    fill(a, b, c, d, e, f, mat, fn) { const k = this.k; this.m.fill(a * k, b * k, c * k, d * k, (e + this.up) * k, (f + this.up) * k, mat, this.sc(fn)); return this; }
    paint(a, b, c, d, e, f, mat, fn) { const k = this.k; this.m.paint(a * k, b * k, c * k, d * k, (e + this.up) * k, (f + this.up) * k, mat, this.sc(fn)); return this; }
    box(a, b, c, d, e, f, mat) { return this.fill(a, b, c, d, e, f, mat); }
    // Qirrali zirh: markaz, yarim o'lchamlar; e — burchak kesigi (2 — kuchli, 3 — oddiy quti)
    plate(x, y, z, a, b, c, mat, e = 2.3) { return this.fill(x - a, x + a, y - b, y + b, z - c, z + c, mat, (X, Y, Z) => Math.abs(X - x) / a + Math.abs(Y - y) / b + Math.abs(Z - z) / c <= e); }
    ball(x, y, z, r, mat) { return this.fill(x - r, x + r, y - r, y + r, z - r, z + r, mat, (X, Y, Z) => (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2 <= r * r); }
    egg(x, y, z, a, b, c, mat) { return this.fill(x - a, x + a, y - b, y + b, z - c, z + c, mat, (X, Y, Z) => ((X - x) / a) ** 2 + ((Y - y) / b) ** 2 + ((Z - z) / c) ** 2 <= 1); }
    // Torayuvchi bo'lak: p dan q gacha, radius r0 dan r1 ga
    limb(p, q, r0, r1, mat, deep) {
      const d = q.map((v, i) => v - p[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, r = Math.max(r0, r1), lo = p.map((v, i) => Math.min(v, q[i]) - r), hi = p.map((v, i) => Math.max(v, q[i]) + r);
      if (!deep && TB.FINE === 2 && mat !== M.dark && r > 0.7 && L > 1.4) {   // zirh bo'lagi: ikki uchida chok, chetida po'lat hoshiya
        this.limb(p, q, r0, r1, mat, true); const n = Math.sqrt(L), at = (t) => p.map((v, i) => v + d[i] * t), ring = (t, w, e, m) => { const R = r0 + (r1 - r0) * t; this.limb(at(t), at(Math.min(1, t + w / n)), R + e, R + e, m, true); };
        ring(0.02, 0.2, 0.07, M.steel); ring(0.16, 0.13, -0.04, M.dark); ring(0.8, 0.13, -0.04, M.dark); for (const t of [0.16, 0.8]) this.tint(at(t), at(t + 0.13 / n), R1(r0, r1, t) * 1.6, mat); return this;
      }
      return this.fill(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], mat, (x, y, z) => {
        const t = ((x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2]) / L; if (t < 0 || t > 1) return false; const R = r0 + (r1 - r0) * t, X = x - p[0] - d[0] * t, Y = y - p[1] - d[1] * t, Q = z - p[2] - d[2] * t;
        if (mat !== M.dark && r > 0.6) { const a = Math.abs(X), b = Math.abs(Y), c = Math.abs(Q); return Math.max(a, b, c, (a + b + c) * 0.66) <= R; }   // zirh qirrali, mexanizm dumaloq
        return X * X + Y * Y + Q * Q <= R * R;
      });
    }
    tint(p, q, R, from) {
      const d = q.map((v, i) => v - p[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, lo = p.map((v, i) => Math.min(v, q[i]) - R), hi = p.map((v, i) => Math.max(v, q[i]) + R), m = this.m, k = this.k, u = this.u, up = this.up;
      return this.paint(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], M.dark, (x, y, z) => { const t = ((x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2]) / L; return t >= 0 && t <= 1 && m.get(Math.floor(x * u + m.ox), Math.floor(y * u + m.oy), Math.floor((z + up) * u)) === from; });
    }
    rod(p, q, r, mat) { return this.limb(p, q, r, r, mat); }
    // Gidravlik silindr: qora g'ilof va yaltiroq shtok
    piston(p, q, r = 0.3) { this.rod(p, mix(p, q, 0.6), r, M.dark); this.rod(mix(p, q, 0.55), q, r * 0.6, M.white); return this; }
    bolt(x, y, z, r = 0.16, mat = M.white) { return this.box(x - r, x + r, y - r, y + r, z - r, z + r, mat); }
    joint(p, r) { this.ball(...p, r, M.dark); if (TB.FINE === 2) for (const s of [1, -1]) this.fill(p[0] - r * 0.6, p[0] + r * 0.6, p[1] + s * r * 0.75, p[1] + s * r * 1.05, p[2] - r * 0.6, p[2] + r * 0.6, M.steel, (x, y, z) => { const e = Math.hypot(x - p[0], z - p[2]); return e <= r * 0.6 && e >= r * 0.38; }); return this.box(p[0] - r * 0.4, p[0] + r * 0.4, p[1] - r * 1.15, p[1] + r * 1.15, p[2] - r * 0.4, p[2] + r * 0.4, M.steel); }
    cable(...p) { for (let i = 1; i < p.length; i++) this.rod(p[i - 1], p[i], 0.24, M.dark); return this; }
    // Raketa bloki yoki stvollar to'plami yuzi: x tekisligida n x m teshik
    tubes(x, y, z, b, c, n, w, r, mat) { for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const Y = y + (i + 0.5 - n / 2) * 2 * b / n, Z = z + (j + 0.5 - w / 2) * 2 * c / w; this.fill(x - 0.5, x + 0.2, Y - r, Y + r, Z - r, Z + r, mat, (X, q, e) => (q - Y) ** 2 + (e - Z) ** 2 <= r * r); } return this; }
  }
  // Yelka zirhi: ustma-ust ikki qirrali plita, tagida po'lat chet
  const pauldron = (m, x, y, z, a, b, c, s, mat = M.teamB) => {
    m.plate(x, y + s * b * 0.1, z - c * 0.62, a * 0.86, b * 0.92, c * 0.42, G, 2.4); m.plate(x, y + s * b * 0.05, z - c * 0.2, a * 0.95, b, c * 0.42, M.steel, 2.35);     // pastki qavatlar
    m.plate(x, y - s * b * 0.05, z + c * 0.3, a, b * 1.02, c * 0.62, mat, 2.2); m.paint(x - a * 2, x + a * 2, y - b * 2, y + b * 2, z - c * 0.34, z - c * 0.24, M.dark);
    m.paint(x - a * 2, x + a * 2, y - b * 2, y + b * 2, z - c * 0.2, z + c * 2, G, (X) => Math.abs(X - x) > a * 0.72); m.box(x - a * 0.34, x + a * 0.34, y + s * b * 0.86, y + s * b * 1.12, z + c * 0.05, z + c * 0.5, G);        // chet qoplama va yon qopqoq
    for (const d of [-0.42, 0.42]) m.box(x + a * d - 0.2, x + a * d + 0.2, y - 0.2, y + 0.2, z + c * 0.9, z + c * 1.02, M.dark);
    m.box(x + a * 0.55, x + a * 1.06, y - b * 0.42, y + b * 0.42, z - c * 0.06, z + c * 0.06, M.lightB);                                      // old chiroq chizig'i
    if (TB.FINE === 2) {
      const Y = y + s * b * 1.0; for (const X of [-0.6, 0.6]) for (const Z of [0.12, 0.5]) m.bolt(x + a * X, Y - s * 0.06, z + c * Z, 0.13); for (const d of [-0.5, 0, 0.5]) m.bolt(x + a * 0.92, y + b * d, z - c * 0.62, 0.12);
      m.paint(x - a * 0.7, x + a * 0.7, y - b * 1.2, y + b * 1.2, z + c * 0.1, z + c * 1.1, M.white, (X, q) => Math.abs(X - x + a * 0.1) < 0.12 && (q - y) * s > -b * 0.2); m.paint(x - a, x + a, y - b, y + b, z + c * 0.6, z + c * 1.1, M.dark, (X, q) => Math.abs(q - y + s * b * 0.5) < 0.1);
      m.plate(x - a * 0.95, y, z, 0.35, b * 0.6, c * 0.45, M.dark, 2.4);
    }
  };

  // Zirhli bosh: dubulg'a, yonuvchi visor, quloq disklari, toj
  const helm = (m, x, z, r, glow, mat = G) => {
    m.box(x - 0.5, x + 0.5, -0.6, 0.6, z - r * 1.5, z - r * 0.6, M.dark); m.egg(x, 0, z, r * 1.08, r * 0.9, r * 1.12, mat);
    m.paint(x + r * 0.3, x + r * 1.2, -r, r, z - r * 1.2, z + r * 0.28, M.dark); m.plate(x + r * 0.74, 0, z - r * 0.72, r * 0.36, r * 0.36, r * 0.4, G, 2.2); for (const s of [1, -1]) m.plate(x + r * 0.5, s * r * 0.6, z - r * 0.6, r * 0.4, r * 0.24, r * 0.45, mat, 2.2);
    m.paint(x + r * 0.35, x + r * 1.2, -r, r, z - r * 0.4, z + r * 0.5, glow, (X, y, Z) => Math.abs(Z - z + r * 0.12 - Math.abs(y) * 0.32) < Math.max(0.22, r * 0.16));
    m.box(x - r * 0.8, x + r * 0.7, -r * 0.13, r * 0.13, z + r * 0.9, z + r * 1.2, M.steel); m.paint(x - r * 1.2, x + r * 0.7, -r, r, z + r * 0.45, z + r * 1.3, M.teamB, (X, y) => Math.abs(y) > r * 0.2 && Math.abs(y) < r * 0.62);
    for (const s of [1, -1]) m.fill(x - r * 0.45, x + r * 0.3, s * r * 0.8, s * r * 1.05, z - r * 0.4, z + r * 0.35, M.steel, (X, y, Z) => (X - x + 0.1) ** 2 + (Z - z) ** 2 <= r * r * 0.16);
    m.box(x + r * 0.62, x + r * 1.12, -r * 0.16, r * 0.16, z + r * 0.42, z + r * 0.72, M.dark); m.box(x + r * 0.98, x + r * 1.16, -r * 0.1, r * 0.1, z + r * 0.48, z + r * 0.64, M.lightB);   // peshona sensori
    if (TB.FINE !== 2) return;
    for (const s of [1, -1]) {
      m.fill(x - r * 0.3, x + r * 0.14, s * r * 1.0, s * r * 1.14, z - r * 0.22, z + r * 0.2, M.dark, (X, y, Z) => (X - x + 0.1) ** 2 + (Z - z) ** 2 <= r * r * 0.05); m.rod([x - r * 0.5, s * r * 0.95, z + r * 0.1], [x - r * 0.9, s * r * 1.05, z + r * 1.25], 0.1, M.dark);
      for (let i = 0; i < 3; i++) m.box(x + r * 0.84, x + r * 1.12, s * r * 0.1, s * r * 0.34, z - r * (0.62 + i * 0.16), z - r * (0.55 + i * 0.16), M.steel); m.cable([x - r * 0.3, s * r * 0.8, z - r * 0.7], [x - r * 0.7, s * r * 0.9, z - r * 1.2], [x - r * 1, s * r * 0.7, z - r * 1.7]);
      m.paint(x - r, x + r, s * r * 0.62, s * r * 0.72, z + r * 0.2, z + r * 1.2, M.dark); m.bolt(x + r * 0.5, s * r * 0.82, z + r * 0.42, 0.1);
    }
  };
  // Odamsimon oyoq: son, tizza, boldir va etik plitalari
  // Yurish: amp — oyoq oldinga/orqaga qancha boradi, duty — siklning yerda turadigan ulushi, lift — ko'tarilishi, hop — gavda tebranishi
  const GAIT = { rifle: [4.4, 0.42, 2.8, 0.7], grenad: [4.2, 0.46, 2.4, 0.6], shadow: [4.7, 0.4, 3, 0.7], guard: [4.1, 0.5, 2.2, 0.6], rocket: [3.3, 0.5, 2, 0.35], sniper: [3.4, 0.58, 2, 0.3], scorpion: [2.9, 0.5, 1.8, 0.2] };
  const ROLL = 3.3;   // muhandis sharining radiusi: bir sikl — bir aylanish
  const STRIDE = {};   // zanjirli robotlar (godot-legion.js)
  V.stride = (kind) => 0.95 * (GAIT[kind] ? 2 * GAIT[kind][0] / GAIT[kind][1] : kind === 'engineer' ? TAU * ROLL : STRIDE[kind] || 0);   // 0.95 — bir model birligi o'yinda necha piksel (scale 0.475, ikki voksel yarimtasi)
  // walk: {p: 0..1} — yurish, son — turgan yoki yiqilgan holat. [x, z] — oyoqning siljishi
  const step = (kind, walk, off) => {
    const [amp, duty, lift] = GAIT[kind], p = (((walk.p + off) % 1) + 1) % 1; if (p < duty) return [amp * (1 - 2 * p / duty), 0];
    const t = (p - duty) / (1 - duty); return [-amp * Math.cos(Math.PI * t), lift * Math.sin(Math.PI * t)];
  };
  // Gavda oyoq yerda turganining o'rtasida eng past, almashish paytida eng baland
  const hop = (kind, walk, n = 2) => (typeof walk === 'number' ? 0 : GAIT[kind][3] * (-0.6 - Math.cos(TAU * n * (walk.p - GAIT[kind][1] / 2))));
  const leg = (m, s, st, b, H, wy, mat, trim, zf = 0, dz = null) => {
    const hip = [0, s * wy, H + (dz || 0)], foot = [st - 0.3, s * (wy + 0.35), 1.2 + zf], o = s * 0.25 * b; let knee = [0.9 + st * 0.6, s * (wy + 0.25), H * 0.56];
    if (dz !== null) { const X = foot[0] - hip[0], Z = foot[2] - hip[2], d = Math.hypot(X, Z), L = (H - 1.2) * 0.535, k = Math.sqrt(Math.max(0.2, L * L - d * d / 4)); knee = [hip[0] + X / 2 - Z / d * k, s * (wy + 0.25), hip[2] + Z / 2 + X / d * k]; }   // tizza doim oldinga bukiladi
    m.limb(hip, knee, 0.85 * b, 0.7 * b, M.dark); m.limb(knee, foot, 0.7 * b, 0.6 * b, M.dark); m.joint(hip, 0.95 * b);
    const f = (p, x) => [p[0] + x * b, p[1] + o, p[2]]; m.limb(f(mix(hip, knee, 0.1), 0.25), f(mix(hip, knee, 0.8), 0.3), 1.2 * b, 0.95 * b, mat);
    m.limb(f(mix(knee, foot, 0.16), 0.2), f(mix(knee, foot, 0.62), 0), 1.05 * b, 1.1 * b, M.teamB); m.limb(f(mix(knee, foot, 0.62), 0), f(foot, 0.1), 1.1 * b, 0.8 * b, trim);
    m.joint(knee, 0.85 * b); m.plate(knee[0] + 0.65 * b, knee[1] + o, knee[2] + 0.1, 0.6 * b, 0.8 * b, 0.95 * b, trim, 2.2);
    m.plate(foot[0] + 0.5 * b, foot[1], 0.75 * b + zf, 1.75 * b, 0.95 * b, 0.75 * b, mat, 2.4); m.box(foot[0] - 1.1 * b, foot[0] + 2.1 * b, foot[1] - 0.85 * b, foot[1] + 0.85 * b, zf, 0.4 + zf, M.dark); m.box(foot[0] + 1.3 * b, foot[0] + 2.2 * b, foot[1] - 0.6 * b, foot[1] + 0.6 * b, 0.3 + zf, 0.8 * b + zf, trim);
    if (TB.FINE === 2) {
      m.piston([hip[0] - 0.9 * b, hip[1] + o, hip[2] - 0.6], [knee[0] - 1.0 * b, knee[1] + o, knee[2] + 0.3], 0.26 * b); m.piston([knee[0] - 1.05 * b, knee[1] + o, knee[2] - 0.4], [foot[0] - 0.9 * b, foot[1], 1.4 + zf], 0.26 * b);
      const h = f(mix(hip, knee, 0.45), 0.3); m.plate(h[0] + 0.2, h[1] + s * 1.05 * b, h[2], 0.62 * b, 0.22, 0.95 * b, trim, 2.4); for (const e of [-0.55, 0.55]) m.bolt(h[0] + 0.2, h[1] + s * 1.28 * b, h[2] + e * b, 0.12, M.dark); m.box(h[0] + 0.95 * b, h[0] + 1.2 * b, h[1] - 0.45 * b, h[1] + 0.45 * b, h[2] - 0.1, h[2] + 0.1, M.dark);
      for (const e of [-0.4, 0.4]) { m.bolt(knee[0] + 1.22 * b, knee[1] + o, knee[2] + 0.1 + e * b, 0.13); m.box(foot[0] + 0.7 * b, foot[0] + 1.1 * b, foot[1] + e * b - 0.12, foot[1] + e * b + 0.12, 1.1 * b, 1.6 * b, M.dark); } m.box(foot[0] - 1.2 * b, foot[0] - 0.7 * b, foot[1] - 0.6 * b, foot[1] + 0.6 * b, 0.3, 1.5 * b, M.steel); for (let i = 0; i < 4; i++) m.box(foot[0] - 0.8 * b + i * 0.8 * b, foot[0] - 0.5 * b + i * 0.8 * b, foot[1] - 0.95 * b, foot[1] + 0.95 * b, 0, 0.36, M.steel);
    }
    const l = mix(knee, foot, 0.45); m.paint(l[0], l[0] + 2 * b, l[1] + o - 0.22, l[1] + o + 0.22, l[2] - 0.6, l[2] + 0.5, M.lightB);
  };
  // Ko'krak: belga qarab torayadi, old tomoni qirrali; markazida po'lat V plita va ikki chiroq
  const chest = (m, x, z0, z1, w0, w1, d, mat = G, V1 = M.steel) => {
    const h = z1 - z0, W = (z) => w0 + (w1 - w0) * Math.min(1, (z - z0) / h * 1.35);
    m.fill(x - d, x + d * 1.15, -w1, w1, z0, z1, mat, (X, y, z) => { const t = (z - z0) / h, u = Math.abs(y) / W(z), e = Math.abs(X - x) / d; return u <= 1 && e <= 1 && u + e <= 1.6 && t + u * 0.35 <= 1.22 && t + e * 0.4 <= 1.28; });
    m.paint(x - d * 2, x + d * 2, -w1, w1, z0 + h * 0.62, z1, M.teamB, (X, y, z) => Math.abs(y) > w1 * 0.5 && z < z1 - h * 0.1);
    m.paint(x, x + d * 1.3, -w1, w1, z0, z1, V1, (X, y, z) => { const t = (z - z0) / h; return X > x + d * 0.4 && Math.abs(y) < w1 * 0.34 * t + 0.25; });
    m.paint(x, x + d * 1.3, -w1, w1, z0, z1, M.dark, (X, y, z) => { const t = (z - z0) / h; return X > x + d * 0.3 && Math.abs(Math.abs(y) - (w1 * 0.34 * t + 0.42)) < 0.18; });
    for (const s of [1, -1]) m.paint(x, x + d * 1.3, s * w1 * 0.42, s * w1 * 0.78, z0 + h * 0.52, z0 + h * 0.85, M.lightB, (X, y, z) => X > x + d * 0.4 && Math.abs(z - z0 - h * 0.6 - Math.abs(y) * 0.25) < 0.22);
    const cz = z0 + h * 0.66, f = x + d * 1.02; m.fill(f - 0.4, f + 0.28, -0.62, 0.62, cz - 0.62, cz + 0.62, M.dark, (X, y, z) => y * y + (z - cz) ** 2 <= 0.36); m.fill(f - 0.4, f + 0.36, -0.4, 0.4, cz - 0.4, cz + 0.4, M.lightB, (X, y, z) => y * y + (z - cz) ** 2 <= 0.13);   // yadro
    if (TB.FINE === 2) {
      for (const s of [1, -1]) {
        for (let i = 0; i < 3; i++) m.paint(x, x + d * 1.3, s * w0 * 0.42, s * w1 * 0.8, z0 + h * (0.14 + i * 0.12), z0 + h * (0.19 + i * 0.12), M.dark, (X) => X > x + d * 0.3);                      // qovurg'a panjarasi
        for (const [a, c] of [[0.44, 0.92], [0.78, 0.9], [0.6, 0.46]]) m.bolt(x + d * (1.0 - a * 0.25), s * w1 * a, z0 + h * c, 0.13); m.plate(x + 0.2, s * w1 * 0.5, z1 + 0.02, d * 0.6, w1 * 0.2, 0.3, M.steel, 2.4); m.cable([x + d * 0.5, s * w0 * 0.8, z0], [x + d * 0.9, s * w0 * 1.05, z0 - 0.7], [x + d * 0.4, s * w0 * 0.9, z0 - 1.5]);
        for (let i = 0; i < 4; i++) m.box(x - d * 0.6 + i * d * 0.35, x - d * 0.45 + i * d * 0.35, s * W(z0 + h * 0.4) * 0.94, s * W(z0 + h * 0.4) * 1.02, z0 + h * 0.3, z0 + h * 0.55, M.dark);
      }
    }
  };
  const gunFire = (m, x, y, z, r = 0.5) => { m.ball(x + 0.6, y, z, r * 1.2, M.lightY); m.ball(x + 1.5, y, z, r * 0.8, M.fire); };
  // O'rgimchak oyog'i (robot_1): kalta yelka, baland tizza, keng qalqonli boldir, panjali tovon
  const claw = (m, hip, a, reach, top, b, lift = 0, dx = 0, mat = M.teamB) => {
    const c = Math.cos(a), s = Math.sin(a), at = (r, z, e = 0) => [hip[0] + c * r - s * e + dx * r / reach, hip[1] + s * r + c * e, z], knee = at(reach * 0.62, top + lift), foot = at(reach, 0.9 + lift);
    m.limb(hip, knee, 0.75 * b, 0.65 * b, M.dark); m.limb(mix(hip, knee, 0.3), mix(hip, knee, 0.85), 0.95 * b, 0.85 * b, G); m.limb(knee, foot, 0.55 * b, 0.45 * b, M.dark); m.joint(knee, 0.95 * b);
    const out = (p, d) => [p[0] + c * d * b, p[1] + s * d * b, p[2] + d * 0.3 * b]; m.limb(out(knee, 0.35), out(mix(knee, foot, 0.4), 0.45), 1.0 * b, 1.35 * b, mat); m.limb(out(mix(knee, foot, 0.4), 0.45), out(mix(knee, foot, 0.8), 0.2), 1.35 * b, 0.6 * b, G);
    m.limb(out(mix(knee, foot, 0.2), 1.1), out(mix(knee, foot, 0.55), 1.2), 0.45 * b, 0.35 * b, M.steel); m.ball(...foot, 0.65 * b, M.dark);
    if (TB.FINE === 2) {
      m.piston([hip[0] + c * 0.6, hip[1] + s * 0.6, hip[2] - 0.9], mix(knee, foot, 0.12).map((v, i) => v - [c, s, 0][i] * 0.7 * b), 0.3 * b); const T = out(knee, 0.9); m.plate(T[0], T[1], T[2] + 0.5 * b, 0.7 * b, 0.7 * b, 0.45 * b, M.steel, 2.3); m.bolt(T[0], T[1], T[2] + 1.0 * b, 0.16, M.dark);
      const q = out(mix(knee, foot, 0.36), 1.62); m.rod([q[0] - s * 0.5 * b, q[1] + c * 0.5 * b, q[2]], [q[0] + s * 0.5 * b, q[1] - c * 0.5 * b, q[2]], 0.16, M.lightB); for (const e of [-0.75, 0.75]) { const g = out(mix(knee, foot, 0.2), 1.3); m.bolt(g[0] - s * e * b, g[1] + c * e * b, g[2], 0.15); } m.cable([hip[0], hip[1], hip[2] + 0.5], mix(hip, knee, 0.5).map((v, i) => v + (i === 2 ? 1.1 : 0)), [knee[0], knee[1], knee[2] + 0.6]);
    }
    for (const e of [-0.9, 0, 0.9]) m.limb([foot[0], foot[1], foot[2]], [foot[0] + Math.cos(a + e) * 1.5 * b, foot[1] + Math.sin(a + e) * 1.5 * b, lift + 0.25], 0.45 * b, 0.25, G);
  };

  const DEF = {
    // Zirhli askarlar: android (robot_4), minomyotchi (robot_5 chapdagi), soya (robot_5 o'rtadagi)
    soldier(kind, walk, aim, dead) {
      const m = new Bot(26, 20, 26), sh = kind === 'shadow', gr = kind === 'grenad', b = gr ? 1.2 : sh ? 0.95 : 1.05, w = 2.65 * b, zz = aim ? 13.4 : 11.6;
      for (const s of [1, -1]) { const g = walk.p === undefined ? [s * walk * 1.8, 0] : step(kind, walk, s > 0 ? 0 : 0.5); leg(m, s, g[0], b, 9.6, 1.35 * b, G, sh ? M.dark : M.steel, g[1], walk.p === undefined ? null : hop(kind, walk)); }
      m.up = 1 + hop(kind, walk);
      m.plate(0, 0, 8.7, 1.4 * b, 1.9 * b, 1, M.dark); for (const s of [1, -1]) { m.plate(0.1, s * 2.7 * b, 7.6, 1, 0.45, 1.5, G, 2.4); m.box(-0.5, 0.7, s * 3 * b, s * 3.25 * b, 7, 8.4, M.steel); m.box(0.9 * b, 1.6 * b, s * 0.5, s * 0.8, 11.9, 12.6, M.dark); m.cable([-1.6, s * 1.4, 15], [-0.6, s * 1.5, 16], [0, s * 1, 16.6]); }   // son zirhi, kabellar
      m.plate(1.1 * b, 0, 8.3, 0.7, 0.8, 1.2, G, 2);
      m.box(-1.5 * b, 1.5 * b, -2 * b, 2 * b, 9.4, 10.1, M.dark); for (const y of [-1.5, -0.5, 0.5, 1.5]) m.box(1.2 * b, 1.9 * b, y * b - 0.35, y * b + 0.35, 9.1, 10.3, Math.abs(y) < 1 ? M.steel : M.olive); for (const s of [1, -1]) m.box(-0.8, 0.8, s * 1.9 * b, s * 2.6 * b, 8.4, 10.2, M.olive);
      m.plate(0, 0, 10.9, 1.25 * b, 1.7 * b, 1.1, M.dark, 2.6); for (const z of [10.4, 11.1]) m.box(0.9 * b, 1.45 * b, -0.8, 0.8, z, z + 0.45, M.steel);
      chest(m, 0, 11.4, 15.2, 1.8 * b, w, 1.55 * b, G, sh ? M.dark : M.steel);
      m.plate(-1.9 * b, 0, 13.4, 0.9, 1.7 * b, 1.7, M.dark, 2.4); m.box(-3, -2.5, -0.9, 0.9, 12.6, 14.4, M.steel); m.plate(-0.3, 0, 15.3, 1.2, 1.5 * b, 0.5, M.dark);
      for (const s of [1, -1]) {
        const sho = [0, s * (w + 0.75 * b), 14.3]; let el, hand;
        if (dead) { el = [0.3, s * (w + 1.6), 11.6]; hand = [1, s * (w + 2.2), 9]; }
        else if (sh && !aim) { el = s < 0 ? [0.9, s * (w + 1.3), 11.8] : [0.2, s * (w + 1.2), 11.6]; hand = s < 0 ? [2.6, s * (w + 0.3), 14.2] : [1, s * (w + 1.3), 9.2]; }
        else { el = [0.8, s * (w + 1), 11.9]; hand = s > 0 ? [2.6, 1.7, zz] : [4.4, -0.2, zz]; }
        m.limb(sho, el, 0.75 * b, 0.65 * b, M.dark); m.limb(el, hand, 0.65 * b, 0.5 * b, M.dark); m.limb(mix(el, hand, 0.08), mix(el, hand, 0.8), 1.0 * b, 0.75 * b, G); m.joint(el, 0.75 * b); m.limb(mix(el, hand, 0.2).map((v, i) => v + (i === 1 ? s * 0.35 : 0.1)), mix(el, hand, 0.6).map((v, i) => v + (i === 1 ? s * 0.35 : 0.1)), 0.95 * b, 0.8 * b, M.teamB); m.ball(...hand, 0.65 * b, M.dark);
        pauldron(m, 0, sho[1] + s * 0.1, sho[2] + 0.1, 1.5 * b, 1.15 * b, 1.6 * b, s);
      }
      helm(m, 0.25, 17.3, gr ? 1.65 : 1.55, M.lightB);
      if (kind === 'rifle') for (const s of [1, -1]) m.rod([-0.3, s * 1.8, 17.4], [-0.6, s * 1.9, 20], 0.2, M.dark);
      if (sh) for (const s of [1, -1]) { m.rod([-1.8, s * 1.3, 15], [-2.6, s * 2, 17.4], 0.3, M.steel); m.ball(-2.6, s * 2, 17.5, 0.4, M.lightB); }
      if (gr) {
        for (const s of [1, -1]) { m.fill(-3, -0.6, s * 1.6, s * 3.6, 15.2, 17.4, M.steel, (x, y, z) => (x + 1.8) ** 2 + (z - 16.3) ** 2 <= 1.2); m.fill(-3, -0.6, s * 3.2, s * 3.9, 15.2, 17.4, M.dark, (x, y, z) => (x + 1.8) ** 2 + (z - 16.3) ** 2 <= 0.7); }
        m.limb([-3.3, 0, 11.5], [-1.9, 0, 19.4], 0.95, 0.95, M.olive); m.limb([-2, 0, 18.8], [-1.85, 0, 19.7], 1.1, 1.1, M.dark); if (aim) { m.ball(-1.7, 0, 20.4, 0.9, M.lightY); m.ball(-1.5, 0, 21.4, 0.7, M.fire); }
      }
      if (TB.FINE === 2) {   // orqa ryukzak, granatalar, magazinlar, xanjar
        m.box(-3.3, -2.9, -1.3, 1.3, 14.6, 14.9, M.lightB); for (const s of [1, -1]) { m.rod([-2.9, s * 1.5, 11.8], [-2.9, s * 1.5, 15.2], 0.4, M.steel); m.box(-3.4, -2.6, s * 1.1, s * 1.9, 12.4, 12.7, M.dark); m.box(1.5 * b, 1.9 * b, s * 1.15 * b, s * 1.7 * b, 9.3, 10.1, M.steel); m.plate(1.35 * b, s * 1.2 * b, 11.2, 0.3, 0.42, 0.5, M.olive, 2.5); }
        for (const e of [-0.1, 0.8]) m.ball(-0.9 + e, -2.7 * b, 9.2, 0.38, M.olive); m.box(-1.1, -0.6, 3.1 * b, 3.35 * b, 5.8, 8.2, M.dark); m.box(-1.15, -0.55, 3.05 * b, 3.45 * b, 8.2, 8.9, M.wood); for (let i = -2; i <= 2; i++) m.box(-1.4 * b, 1.55 * b, i * 0.7 - 0.06, i * 0.7 + 0.06, 9.4, 10.15, M.steel);
      }
      if (dead) return m;
      const y = 0.8;
      if (gr) {
        m.fill(1.2, 7.4, y - 1.2, y + 1.2, zz - 1.2, zz + 1.2, M.dark, (X, Y, Z) => (Y - y) ** 2 + (Z - zz) ** 2 <= 1.35); for (const x of [2.4, 4.6, 6.6]) m.fill(x, x + 0.5, y - 1.4, y + 1.4, zz - 1.4, zz + 1.4, M.steel, (X, Y, Z) => (Y - y) ** 2 + (Z - zz) ** 2 <= 1.85);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.rod([7, y + Math.cos(a) * 0.75, zz + Math.sin(a) * 0.75], [8.6, y + Math.cos(a) * 0.75, zz + Math.sin(a) * 0.75], 0.3, M.steel); } m.box(1.6, 3.6, y - 0.5, y + 0.5, zz - 2.4, zz - 1, M.olive);
        if (TB.FINE === 2) { m.fill(8.2, 8.5, y - 1.2, y + 1.2, zz - 1.2, zz + 1.2, M.dark, (X, Y, Z) => { const e = Math.hypot(Y - y, Z - zz); return e <= 1.15 && e >= 0.95; }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.fill(8.45, 8.65, y + Math.cos(a) * 0.75 - 0.2, y + Math.cos(a) * 0.75 + 0.2, zz + Math.sin(a) * 0.75 - 0.2, zz + Math.sin(a) * 0.75 + 0.2, M.dark); } m.box(2.8, 4.4, y - 0.25, y + 0.25, zz + 1.2, zz + 1.9, M.steel); m.box(4.2, 4.5, y - 0.2, y + 0.2, zz + 1.35, zz + 1.75, M.lightB); m.cable([1.6, y, zz - 1.8], [0.4, -1.6, zz - 3], [-1.8, -1.2, zz - 1]); }
      } else if (sh && !aim) {   // uzun miltiq yelkada, stvoli orqa-yuqoriga
        const p = [4.4, -w - 0.2, 13.2], q = [-7, -w + 0.6, 18.8], at = (t) => mix(p, q, t); m.limb(at(0), at(0.62), 0.75, 0.65, M.dark); m.limb(at(0.6), at(0.95), 0.4, 0.35, M.steel); m.limb(at(0.93), q, 0.6, 0.6, M.dark); m.limb(at(0), at(0.08), 1, 0.9, M.steel); m.rod(mix(at(0.3), [0, -w, 18], 0.3), mix(at(0.5), [-1, -w, 19], 0.3), 0.4, M.steel); m.box(...[0, 0.5].map((e) => at(0.35)[0] + e), ...[-1.1, -0.7].map((e) => at(0.35)[1] + e), ...[-0.2, 0.3].map((e) => at(0.35)[2] + e), M.lightB);
      } else {
        const L = sh ? 11.5 : 8.6; m.box(0.2, 1.6, y - 0.45, y + 0.45, zz - 0.8, zz + 0.4, M.dark); m.box(1.4, 6, y - 0.6, y + 0.6, zz - 0.5, zz + 0.65, M.dark); m.box(5.6, 7, y - 0.45, y + 0.45, zz - 0.35, zz + 0.5, M.steel); m.rod([6, y, zz], [L, y, zz], 0.32, M.steel); m.rod([L - 1.2, y, zz], [L, y, zz], 0.55, M.dark);
        m.box(2.8, 3.8, y - 0.35, y + 0.35, zz - 2, zz - 0.4, M.steel); m.box(2.2, 4.6, y - 0.3, y + 0.3, zz + 0.8, zz + 1.5, M.steel); m.box(4.4, 4.8, y - 0.3, y + 0.3, zz + 0.9, zz + 1.4, M.lightB);
        if (TB.FINE === 2) { for (const e of [3.2, 4, 4.8]) m.box(e, e + 0.35, y - 0.7, y + 0.7, zz - 0.1, zz + 0.3, M.steel); m.box(1.6, 5.8, y - 0.15, y + 0.15, zz + 0.6, zz + 0.85, M.steel); m.box(5, 6.4, y - 0.25, y + 0.25, zz - 1.1, zz - 0.5, M.dark); m.fill(L - 0.1, L + 0.1, y - 0.25, y + 0.25, zz - 0.25, zz + 0.25, M.steel); m.box(6.2, 6.6, y - 0.1, y + 0.1, zz + 0.5, zz + 1, M.white); }
        if (aim && !sh) gunFire(m, L, y, zz);
      }
      return m;
    },
    // Kentavr-raketa: to'rt oyoqli korpus, ustida og'ir mex gavdasi, chap yelkada raketa bloki, o'ngida minigun
    rocket(kind, walk, aim) {
      const m = new Bot(26, 24, 26);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const g = walk.p === undefined ? [walk * a * b * 1.3, Math.max(0, walk * a * b) * 0.8] : step(kind, walk, a * b > 0 ? 0 : 0.5); claw(m, [a * 2.2, b * 1.8, 6.2], Math.atan2(b * 1.05, a), 5.6, 7.6, 1.05, g[1], g[0]); }
      m.up = hop(kind, walk);
      m.plate(-0.6, 0, 6.4, 3.9, 2.7, 1.7, G, 2.2); m.plate(-0.6, 0, 5.2, 3, 2, 0.9, M.dark); m.box(-4.6, -3.4, -1.5, 1.5, 5.6, 7.4, M.steel); for (const y of [-1, 0, 1]) m.box(-4.8, -4.4, y - 0.25, y + 0.25, 5.8, 7.2, M.dark); m.paint(1.5, 4, -1.2, 1.2, 6, 6.45, M.lightB); m.paint(-4, 1, -3, 3, 6.6, 8.4, M.teamB, (x, y) => Math.abs(y) > 0.9);
      m.plate(0.6, 0, 8.7, 1.4, 1.7, 1.2, M.dark, 2.6); for (const z of [8.1, 8.9]) m.box(1.6, 2.2, -0.9, 0.9, z, z + 0.5, M.steel);
      chest(m, 0.6, 9.4, 13.6, 1.9, 3.5, 1.8); m.plate(-1.6, 0, 11.6, 1, 2.2, 1.9, M.dark, 2.4); helm(m, 0.9, 15.4, 1.6, M.lightB); m.paint(2, 3, -0.4, 0.4, 11.9, 12.5, M.lightB);
      for (const s of [1, -1]) {
        const sho = [0.5, s * 4.4, 12.6], el = [0.7, s * 5.2, 9.8], hand = [2.6, s * 4.9, 7.8]; m.limb(sho, el, 0.9, 0.8, M.dark); m.limb(el, hand, 0.8, 0.7, M.dark); m.limb(mix(el, hand, 0.05), mix(el, hand, 0.8), 1.3, 1.1, G); m.joint(el, 0.9); m.plate(...hand, 0.9, 0.8, 0.9, M.steel, 2.4);
        pauldron(m, sho[0], sho[1] + s * 0.4, sho[2] + 0.1, 1.8, 1.35, 1.9, s); m.rod([-0.4, s * 3.4, 13.4], [-0.4, s * 3.8, 15], 0.55, M.steel);
      }
      m.plate(0.2, 4.3, 16.2, 2.6, 1.9, 1.7, G, 2.6); m.box(2.2, 2.9, 2.5, 6.1, 14.6, 17.8, M.dark); m.tubes(2.9, 4.3, 16.2, 1.7, 1.5, 3, 3, 0.48, M.steel); m.tubes(3, 4.3, 16.2, 1.7, 1.5, 3, 3, 0.3, M.lightB); m.box(-2.6, -2.1, 3, 5.6, 15.2, 17.2, M.dark); m.paint(-3, 2, 2, 7, 17, 18.4, M.teamB, (x, y) => Math.abs(y - 4.3) < 0.8);
      m.plate(-0.6, -4.3, 15.8, 1.7, 1, 1.1, M.dark); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.rod([0.8, -4.3 + Math.cos(a) * 0.65, 15.9 + Math.sin(a) * 0.65], [5.4, -4.3 + Math.cos(a) * 0.65, 15.9 + Math.sin(a) * 0.65], 0.3, M.steel); } m.fill(3.6, 4.1, -5.5, -3.1, 14.7, 17.1, M.dark, (x, y, z) => (y + 4.3) ** 2 + (z - 15.9) ** 2 <= 1.15); m.cable([-1.8, -4, 15.2], [-2.4, -3, 13.4], [-2, -1.6, 11.6]);
      if (TB.FINE === 2) {
        for (const s of [1, -1]) { m.box(-1.4, 1.8, 4.3 + s * 1.85, 4.3 + s * 2.05, 15.6, 16.9, M.steel); for (const x of [-1, 0.2, 1.4]) m.bolt(x, 4.3 + s * 2.05, 16.2, 0.16, M.dark); m.piston([-0.2, s * 4.3, 13.8], [-0.6, s * 4.3, 15.2], 0.35); m.box(-3.6, 0.6, s * 2.45, s * 2.75, 5.9, 6.3, M.steel); for (const x of [-3, -1.6, -0.2]) m.box(x, x + 0.7, s * 2.4, s * 2.7, 6.7, 7.3, M.dark); }
        m.box(-1.8, -1, 3.2, 5.4, 17.7, 18.1, M.steel); for (const x of [-0.4, 0.9]) m.box(x, x + 0.2, 2.8, 5.8, 17.7, 18, M.dark); m.box(-0.4, 1, -5, -3.6, 16.8, 17.3, M.steel); m.ball(1.2, -4.3, 17.4, 0.4, M.lightB); for (let i = 0; i < 7; i++) m.box(-1.9 + i * 0.12, -1.3 + i * 0.12, -3.6 + i * 0.35, -3.35 + i * 0.35, 14.8 - i * 0.35, 15.2 - i * 0.35, M.gold);
        m.plate(-3.4, 0, 8.2, 0.9, 1.2, 0.5, M.steel, 2.4); for (const y of [-0.7, 0, 0.7]) m.box(-4, -2.8, y - 0.12, y + 0.12, 8.6, 8.85, M.dark); m.rod([-3.2, 1.4, 8], [-3.6, 1.6, 12.4], 0.13, M.dark);
      }
      if (aim) { m.ball(3.8, 4.9, 16.8, 0.9, M.fire); m.ball(3.4, 3.7, 15.6, 0.7, M.lightY); m.box(-4, -2.6, 3.8, 4.8, 15.8, 16.6, M.lightY); }
      return m;
    },
    // Gorilla-mex (robot_2): ulkan yelkalar, qo'llarida ko'p stvolli to'plam, pastga o'tkir bel plitasi
    guard(kind, walk, aim, dead) {
      const m = new Bot(28, 28, 26);
      for (const s of [1, -1]) {
        const g = walk.p === undefined ? [s * walk * 1.5, 0] : step(kind, walk, s > 0 ? 0 : 0.5), st = g[0], up = hop(kind, walk); leg(m, s, st, 1.55, 8.6, 2.7, M.steel, G, g[1], walk.p === undefined ? null : up); m.up = up; m.plate(st * 0.4 + 1.2, s * 3.1, 7, 0.9, 1.4, 1.4, M.steel, 2.1); m.up = g[1]; for (const d of [-0.9, 0.9]) m.plate(st + 2.4, s * 3.05 + d, 0.6, 1.2, 0.55, 0.6, M.steel, 2.3); m.plate(st - 2, s * 3.05, 0.6, 1, 0.8, 0.6, M.dark, 2.3); m.up = 0;
      }
      m.up = 0.6 + hop(kind, walk); m.plate(0, 0, 8.4, 1.8, 2.6, 1.3, M.dark, 2.6); m.fill(1, 2.8, -1.8, 1.8, 4.4, 9.4, M.steel, (x, y, z) => Math.abs(y) <= (z - 4.2) * 0.36 && x <= 1.6 + (z - 4.4) * 0.2); m.paint(1, 3, -0.22, 0.22, 4.4, 9.4, M.dark);
      m.plate(0, 0, 10, 1.9, 2.4, 1.2, M.dark, 2.7); for (const s of [1, -1]) m.cable([1.4, s * 2.2, 8.8], [2, s * 2.4, 10], [1.6, s * 3, 11.4]); chest(m, 0, 10, 15.4, 2, 5, 2.5, M.steel, M.white);
      m.plate(-2.9, 0, 13, 1.3, 3, 2.4, M.dark, 2.4); for (const s of [1, -1]) { m.rod([-3.4, s * 1.8, 15], [-3.8, s * 1.8, 17.4], 0.6, M.steel); m.fill(-1, 2.2, s * 1.9, s * 3.7, 15, 16.8, M.dark, (x, y, z) => (y - s * 2.8) ** 2 + (z - 15.9) ** 2 <= 0.8); m.ball(2.1, s * 2.8, 15.9, 0.5, M.glass); }
      if (TB.FINE === 2) { for (const s of [1, -1]) { for (const z of [12.6, 13.4, 14.2]) m.box(2, 2.75, s * 3, s * 4.2, z, z + 0.25, M.dark); m.box(-4.4, -3, s * 1.4, s * 2.3, 17.2, 17.6, M.dark); m.fill(-2.2, 1.4, s * 2.5, s * 3.1, 16.6, 17, M.steel); m.plate(1.6, s * 1.5, 10.2, 0.5, 0.6, 0.6, M.steel, 2.3); } for (const z of [6, 7, 8]) m.bolt(2.3, 0.6 * (z - 5) / 3 + 0.2, z, 0.14, M.dark); for (const z of [11.6, 12.6, 13.6]) m.box(-4.3, -4, -1.6, 1.6, z, z + 0.4, M.steel); }
      helm(m, 1, 16.6, 1.45, M.lightB, M.white);
      for (const s of [1, -1]) {
        const y = s * 7, z = dead ? 9 : aim ? 9.6 : 8.6; m.limb([0, s * 5.4, 13.6], [0, y, 10.8], 1.2, 1.1, M.dark); m.joint([0, y, 10.8], 1.3);
        pauldron(m, -0.1, s * 6.7, 14.6, 2.7, 2.1, 2.9, s); m.box(-1.2, 1.4, s * 8.3, s * 8.9, 13.2, 13.8, M.white); for (const x of [-1.2, 0, 1.2]) m.box(x - 0.25, x + 0.25, s * 6.2, s * 7, 17, 17.5, M.dark);
        m.fill(-1.8, 5, y - 2.3, y + 2.3, z - 2.3, z + 2.3, M.steel, (x, Y, Z) => { const a = Math.abs(Y - y), b = Math.abs(Z - z); return Math.max(a, b, (a + b) * 0.72) <= 1.6 + Math.min(0.55, (x + 1.8) * 0.2); }); m.paint(0.6, 3.6, y - 3, y + 3, z + 0.6, z + 3, M.teamB, (x, Y) => (Y - y) * s > -0.6); m.paint(0.4, 0.75, y - 3, y + 3, z - 3, z + 3, M.dark); m.fill(4.6, 5.8, y - 2.5, y + 2.5, z - 2.5, z + 2.5, M.dark, (x, Y, Z) => Math.hypot(Y - y, Z - z) <= 2.4 + 0.2 * Math.cos(Math.atan2(Z - z, Y - y) * 6));
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const Y = y + i * 0.92 + (j & 1) * 0.46, Z = z + j * 0.84; if (Math.hypot(Y - y, Z - z) < 2) m.fill(5.5, 6.2, Y - 0.32, Y + 0.32, Z - 0.32, Z + 0.32, M.white, (x, a, b) => (a - Y) ** 2 + (b - Z) ** 2 <= 0.11); }
        m.plate(0.6, y, z + 2.1, 1.7, 1, 0.5, M.steel); m.cable([-1.6, y, z], [-3, s * 5.6, z + 1.2], [-3, s * 3, 11.4]);
        if (TB.FINE === 2) {
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.bolt(4.2, y + Math.cos(a) * 2.15, z + Math.sin(a) * 2.15, 0.2, M.dark); } for (const x of [-1, -0.4, 0.2]) m.box(x - 0.1, x + 0.1, y + s * 1.6, y + s * 1.95, z - 0.8, z + 0.8, M.dark); m.box(1.2, 3.4, y + s * 1.95, y + s * 2.2, z - 0.5, z + 0.1, M.white); m.fill(-2.3, -1.7, y - 1.2, y + 1.2, z - 1.2, z + 1.2, M.dark, (x, a, c) => Math.hypot(a - y, c - z) <= 1.2);
          m.piston([0.6, s * 5.6, 12.6], [1.2, y - s * 1, z + 1.8], 0.4); m.box(-1.6, 1.6, s * 8.75, s * 9, 14.6, 15.4, M.dark); m.box(-1.3, 1.3, s * 8.9, s * 9.1, 14.8, 15.2, M.lightB); for (const x of [-1.9, 1.9]) m.bolt(x, s * 8.7, 14.4, 0.2); for (let i = 0; i < 6; i++) m.box(-2.6 + i * 0.1, -2.1 + i * 0.1, s * (3.4 + i * 0.4), s * (3.7 + i * 0.4), 11.4 - i * 0.35, 11.9 - i * 0.35, M.gold);
        }
        if (aim) { gunFire(m, 6, y - 0.8, z + 0.6, 0.6); gunFire(m, 6, y + 0.8, z - 0.5, 0.5); }
      }
      return m;
    },
    // Shtativ-snayper: robot_1 ning minorasi uch oyoqda, relsli uzun to'p
    sniper(kind, walk, aim) {
      const m = new Bot(32, 24, 24), z = 13.2 + (aim ? 0.3 : 0);
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 3, g = walk.p === undefined ? [0, 0] : step(kind, walk, i / 3); claw(m, [Math.cos(a) * 1.4, Math.sin(a) * 1.4, 9.4], a, 5.4, 10.8, 1.05, g[1], g[0]); }
      m.up = hop(kind, walk, 3);
      m.plate(0, 0, 9.6, 2.2, 2.2, 1.5, M.dark, 2.4); m.fill(-2, 2, -2, 2, 10.8, 11.8, M.steel, (x, y) => x * x + y * y <= 3.6);
      m.fill(-4.4, 4.4, -2.5, 2.5, 11.8, 15.2, G, (x, y, Z) => { const t = (Z - 11.8) / 3.4; return Math.abs(y) <= 2.5 - Math.max(0, x) * 0.35 - Math.max(0, t - 0.5) * 1.6 && x <= 4.4 - t * 2.6 && x >= -4.4 + t; });
      m.paint(-4.4, 2.6, -2.6, 2.6, 13.6, 15.4, M.teamB, (x, y) => Math.abs(y) > 0.7); m.paint(-4, 4, -0.4, 0.4, 14.4, 15.4, M.steel); for (const s of [1, -1]) { m.plate(-0.8, s * 2.6, 12.9, 2.2, 0.7, 0.9, M.steel, 2.3); m.fill(-3.4, 2.2, s * 1, s * 2.4, 14.9, 16.3, M.dark, (x, y, Z) => (y - s * 1.7) ** 2 + (Z - 15.6) ** 2 <= 0.5); m.ball(2.1, s * 1.7, 15.6, 0.45, s > 0 ? M.lightR : M.glass); m.box(-2, -1.4, s * 0.9, s * 2.5, 14.8, 16.4, M.steel); }
      m.plate(-4.4, 0, 13.4, 1.4, 1.9, 1.2, M.dark, 2.5); m.box(-6, -5.6, -1.2, 1.2, 12.8, 14, M.steel); m.rod([-4.6, 1.3, 14.4], [-5.2, 1.6, 18.6], 0.2, M.dark); m.box(3.4, 4.2, -0.7, 0.7, 12.1, 12.7, M.lightR);
      m.box(2.6, 6.4, -0.95, 0.95, z - 0.9, z + 0.9, M.dark); for (const y of [-0.55, 0.55]) m.box(6, 12, y - 0.3, y + 0.3, z - 0.5, z + 0.5, M.steel); m.box(6, 11.6, -0.25, 0.25, z - 0.2, z + 0.2, M.lightB); for (const x of [7.4, 9.4]) m.box(x, x + 0.6, -1, 1, z - 0.7, z + 0.7, M.dark); m.box(11.6, 13, -1, 1, z - 0.8, z + 0.8, M.dark);
      m.plate(1.4, 0, 15.8, 1.1, 0.5, 0.5, M.dark, 2.5); m.box(2.2, 2.7, -0.35, 0.35, 15.5, 16.1, M.lightB);
      if (TB.FINE === 2) {
        for (const x of [6.4, 8.4, 10.4]) for (const s of [1, -1]) { m.box(x, x + 0.3, s * 0.85, s * 1.05, z - 0.55, z + 0.55, M.steel); m.bolt(x + 0.9, s * 0.86, z, 0.13, M.dark); } for (const s of [1, -1]) { m.cable([-3.4, s * 1.4, 13.4], [0.4, s * 2.6, 12], [3, s * 1.1, z - 0.4]); for (const x of [-2.2, -1.2, -0.2]) m.box(x, x + 0.5, s * 3.15, s * 3.35, 12.6, 13.3, M.dark); m.box(12, 12.6, s * 0.95, s * 1.15, z - 0.4, z + 0.4, M.lightB); m.piston([-1.6, s * 1.6, 10.6], [2.4, s * 0.9, z - 0.8], 0.3); }
        for (let i = 0; i < 4; i++) m.box(-5.4 + i * 0.5, -5.2 + i * 0.5, -1.5, 1.5, 14.4, 14.75, M.steel); m.box(-3.4, -1.6, -0.5, 0.5, 15.2, 15.6, M.steel); m.box(12.9, 13.1, -0.4, 0.4, z - 0.4, z + 0.4, M.steel); m.box(3, 5.8, -0.4, 0.4, z + 0.9, z + 1.2, M.steel);
      }
      if (aim) gunFire(m, 13, 0, z, 0.6);
      return m;
    },
    // Shar-muhandis: zirhli shar g'ildirak ustida android gavdasi, qisqich va payvand qo'li
    engineer(kind, walk, aim) {
      const m = new Bot(22, 20, 22), R = 3.3;
      m.ball(0, 0, R, R, M.gold); m.paint(-4, 4, -4, 4, 0, 7, M.tread, (x, y) => Math.abs(y) < 1.1); m.paint(-4, 4, -1.1, 1.1, 0, 7, M.steel, (x, y, z) => { const n = TB.FINE === 2 ? 16 : 3; return (((Math.atan2(z - R, x) / TAU * n + (walk.p || 0) * n) % 1) + 1) % 1 < 0.35; }); m.paint(-4, 4, -4, 4, 0, 7, M.dark, (x, y) => Math.abs(Math.abs(y) - 1.3) < 0.2 || Math.abs(Math.abs(y) - 2.6) < 0.15);
      for (const s of [1, -1]) { m.fill(-1, 1, s * 3, s * 3.6, R - 1, R + 1, M.dark, (x, y, z) => x * x + (z - R) ** 2 <= 1); m.limb([0, s * 3.3, R], [0, s * 2.4, 6.6], 0.6, 0.7, M.steel); }
      m.plate(0, 0, 7, 2, 2.6, 0.9, M.dark, 2.5); m.box(1.4, 2.2, -1.4, 1.4, 6.6, 7.2, M.steel); chest(m, 0, 7.4, 11.4, 1.9, 3, 1.65, M.gold, G); m.plate(-2, 0, 9.6, 1, 2, 1.8, M.steel, 2.4); m.box(-3.2, -2.8, -1.4, 1.4, 8.6, 10.4, M.olive);
      if (TB.FINE === 2) {   // asbob kamari, shar boltlari, orqa ballonlar
        for (const s of [1, -1]) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.bolt(Math.cos(a) * 1.9, s * 2.72, R + Math.sin(a) * 1.9, 0.18, M.dark); } m.rod([-2.9, s * 0.9, 8.2], [-2.9, s * 0.9, 11.6], 0.55, M.white); m.box(-3.5, -2.4, s * 0.4, s * 1.45, 10.4, 10.7, M.dark); m.box(1.6, 2.3, s * 1.5, s * 2.2, 6.4, 7.4, M.wood); m.rod([1.9, s * 1.8, 7.2], [2.1, s * 1.9, 8.4], 0.16, M.steel); }
        for (const y of [-0.8, 0, 0.8]) m.box(2.1, 2.35, y - 0.2, y + 0.2, 6.65, 7.1, y ? M.dark : M.lightB); m.paint(-2.2, 2.2, -2.8, 2.8, 7.5, 7.9, M.dark, (x, y) => (((x + y + 30) % 0.9) < 0.45));
      }
      helm(m, 0.3, 13.4, 1.55, M.lightB, M.gold); m.rod([-1.6, -1.4, 11], [-2, -1.8, 15.6], 0.2, M.dark); m.ball(-2, -1.8, 15.7, 0.45, M.fire);
      for (const s of [1, -1]) {
        const sho = [0, s * 3.6, 10.6], el = [1.2, s * 4.6, 8], hand = [4, s * 3.6, aim ? 9 : 6.8]; m.limb(sho, el, 0.75, 0.65, M.dark); m.limb(el, hand, 0.65, 0.5, M.dark); m.limb(mix(el, hand, 0.08), mix(el, hand, 0.75), 1.1, 0.85, G); m.joint(el, 0.75); pauldron(m, 0, sho[1] + s * 0.1, 10.8, 1.55, 1.2, 1.5, s);
        if (s > 0) for (const d of [-0.7, 0.7]) { m.rod(hand, [hand[0] + 0.9, hand[1] + d * 1.3, hand[2]], 0.4, M.steel); m.rod([hand[0] + 0.9, hand[1] + d * 1.3, hand[2]], [hand[0] + 2, hand[1] + d * 0.6, hand[2]], 0.35, M.dark); }
        else { m.rod(hand, [hand[0] + 1.6, hand[1], hand[2]], 0.6, M.steel); m.rod([hand[0] + 1.6, hand[1], hand[2]], [hand[0] + 2.4, hand[1], hand[2]], 0.3, M.dark); if (aim) { m.ball(hand[0] + 2.8, hand[1], hand[2], 0.8, M.lightB); } }
      }
      return m;
    },
    // Ta'mir kvadrokopteri: qirrali zirhli korpus, himoyalangan parraklar
    medic(kind, walk, aim, dead, pose) {
      const m = new Bot(24, 24, 20), h = 8;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = a * 4.7, y = b * 4.7; m.limb([a * 1.4, b * 1.4, h + 1], [x, y, h + 1.4], 0.75, 0.5, M.dark); m.limb([a * 1.6, b * 1.6, h + 1.4], [a * 3.4, b * 3.4, h + 1.8], 0.85, 0.6, G); m.fill(x - 0.8, x + 0.8, y - 0.8, y + 0.8, h + 0.4, h + 2.2, M.steel, (X, Y) => Math.hypot(X - x, Y - y) < 0.75);
        m.fill(x - 2.7, x + 2.7, y - 2.7, y + 2.7, h + 1.1, h + 2.1, M.teamB, (X, Y) => { const d = Math.hypot(X - x, Y - y); return d <= 2.6 && d >= 2.1; }); m.paint(x - 2.8, x + 2.8, y - 2.8, y + 2.8, h + 1.1, h + 1.5, M.dark, (X, Y) => Math.hypot(X - x, Y - y) > 2); const t = pose * Math.PI * 3 / 8 + a + b * 2; m.rod([x - Math.cos(t) * 1.9, y - Math.sin(t) * 1.9, h + 2.2], [x + Math.cos(t) * 1.9, y + Math.sin(t) * 1.9, h + 2.2], 0.25, M.dark); m.ball(x, y, h + 0.2, 0.4, a > 0 ? M.lightG : M.lightR);
      }
      m.fill(-3.4, 3.8, -2.3, 2.3, h - 0.4, h + 2.8, M.white, (x, y, z) => { const t = (z - h - 0.8) / 2; return Math.abs(y) / 2.3 + Math.max(0, x - 1) / 5 + Math.abs(t) * 0.7 <= 1.15 && x <= 3.8 - Math.abs(t) * 1.4 && x >= -3.4 + Math.abs(t); }); m.paint(-4, 4, -3, 3, h - 0.5, h + 0.3, M.dark); m.paint(-4, 4, -3, 3, h + 0.3, h + 0.7, M.teamB);
      m.plate(3.1, 0, h + 0.6, 0.9, 1, 0.7, M.dark, 2.5); m.box(3.7, 4.2, -0.7, 0.7, h + 0.4, h + 0.9, M.lightB); m.box(-0.9, 1.5, -0.4, 0.4, h + 2.2, h + 3, M.lightR); m.box(-0.1, 0.7, -1.2, 1.2, h + 2.2, h + 3, M.lightR); m.plate(-2.3, 0, h + 2.4, 0.8, 1, 0.6, M.steel); m.rod([-2.4, 0.5, h + 2.8], [-2.8, 0.7, h + 5], 0.18, M.dark);
      m.joint([0.8, 0, h - 0.8], 0.7); m.limb([0.8, 0, h - 0.8], [3, 0, h - 2.6], 0.5, 0.4, M.steel); m.joint([3, 0, h - 2.6], 0.55); m.limb([3, 0, h - 2.6], [4.2, 0, h - 4.2], 0.45, 0.3, G); for (const d of [-0.5, 0.5]) m.rod([4.2, 0, h - 4.2], [4.7, d, h - 5.2], 0.25, M.dark); m.box(-2.2, -0.4, -0.9, 0.9, h - 2, h - 0.4, M.olive); m.box(-1.6, -1, -0.95, 0.95, h - 1.5, h - 0.9, M.lightR);
      for (const s of [1, -1]) { m.rod([-1.2, s * 1.4, h], [-1.6, s * 2.3, h - 2.6], 0.25, M.steel); m.rod([1.2, s * 1.4, h], [1.4, s * 2.3, h - 2.6], 0.25, M.steel); m.rod([-2.6, s * 2.3, h - 2.7], [2.4, s * 2.3, h - 2.7], 0.3, M.dark); }
      if (TB.FINE === 2) {
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = a * 4.7, y = b * 4.7; for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + 0.8; m.rod([x, y, h + 1.2], [x + Math.cos(q) * 2.2, y + Math.sin(q) * 2.2, h + 1.3], 0.13, M.steel); } for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; m.bolt(x + Math.cos(q) * 2.35, y + Math.sin(q) * 2.35, h + 2.1, 0.14, M.white); } m.ball(x, y, h + 2.4, 0.35, M.white); m.cable([a * 1.8, b * 1.6, h + 2], [a * 3, b * 2.8, h + 2.5], [a * 4.1, b * 4.1, h + 2]); }
        for (const s of [1, -1]) { for (const x of [-1.6, -0.6, 0.4]) m.box(x, x + 0.5, s * 1.9, s * 2.4, h + 1, h + 1.5, M.dark); m.bolt(2.2, s * 1.3, h + 1.9, 0.14, M.dark); m.bolt(-2, s * 1.6, h + 1.7, 0.14, M.dark); m.box(3.4, 4, s * 0.75, s * 1.05, h + 0.2, h + 0.6, M.white); } m.cable([0.8, 0.4, h - 0.6], [2.2, 0.7, h - 1.2], [3, 0.4, h - 2.4]);
      }
      if (aim) { m.ball(4.8, 0, h - 5.6, 0.7, M.lightB); }
      return m;
    },
    // Chayon-robot: robot_1 oyoqlari oltita, zirh bo'g'imli tana, og'ir qisqichlar, uchida nurli nayza
    scorpion(kind, walk, aim) {
      const m = new Bot(32, 28, 22);
      [-3, 0, 3].forEach((x, i) => { for (const s of [1, -1]) { const odd = (i + (s > 0 ? 0 : 1)) % 2, w = walk * (odd ? 1 : -1), g = walk.p === undefined ? [w * 1.1, Math.max(0, w) * 0.7] : step(kind, walk, odd ? 0 : 0.5); claw(m, [x * 0.8, s * 2.2, 3.6], s * (Math.PI / 2 - x * 0.19), 7, 5.8, 0.85, g[1], g[0]); } });
      m.up = hop(kind, walk);
      for (let i = 0; i < 4; i++) { const x = -3.8 + i * 2.1, w = [2.2, 2.9, 3.1, 2.7][i]; m.plate(x, 0, 4.4, 1.25, w, 1.9 + (i === 2 ? 0.3 : 0), i % 2 ? G : M.teamB, 2.1); m.box(x + 0.95, x + 1.15, -w * 0.8, w * 0.8, 3, 5.8, M.dark); m.box(x - 0.6, x + 0.6, -0.4, 0.4, 5.9, 6.5, M.steel); } m.plate(0, 0, 3, 4, 2, 0.8, M.dark);
      m.plate(4.6, 0, 4.4, 1.7, 1.9, 1.4, G, 2.1); m.plate(5.6, 0, 3.6, 0.8, 1.2, 0.7, M.dark); for (const s of [1, -1]) m.box(5.2, 6.2, s * 0.5, s * 1.3, 4.5, 5.1, M.lightR);
      for (const s of [1, -1]) {
        const el = [5.6, s * 5.2, 4.2], w = [8.2, s * 4.6, 3.6]; m.limb([3.4, s * 2.2, 4], el, 0.75, 0.75, M.dark); m.limb(mix([3.4, s * 2.2, 4], el, 0.3), mix([3.4, s * 2.2, 4], el, 0.85), 1.05, 0.9, G); m.joint(el, 0.95); m.limb(el, w, 0.9, 1.3, M.steel); m.plate(w[0] + 0.6, w[1], w[2], 1.9, 1.4, 1.2, M.teamB, 2.1);
        m.limb([w[0] + 1.4, w[1] + 0.8, w[2]], [w[0] + 4.2, w[1] + 0.5, w[2]], 0.75, 0.25, M.steel); m.limb([w[0] + 1.4, w[1] - 0.8, w[2]], [w[0] + 4, w[1] - 0.4, w[2]], 0.75, 0.25, M.dark);
      }
      const t = [[-4.6, 0, 5], [-7.6, 0, 7.2], [-8.6, 0, 10.8], [-6.8, 0, 14], [aim ? -0.6 : -3, 0, aim ? 14.8 : 15.4]];
      for (let i = 1; i < 5; i++) { m.limb(t[i - 1], t[i], 0.85 - i * 0.07, 0.8 - i * 0.07, M.dark); m.limb(mix(t[i - 1], t[i], 0.12), mix(t[i - 1], t[i], 0.78), 1.4 - i * 0.12, 1.15 - i * 0.1, i % 2 ? G : M.teamB); m.joint(t[i], 1.05 - i * 0.08); }
      if (TB.FINE === 2) {
        for (let i = 0; i < 4; i++) { const x = -3.8 + i * 2.1, w = [2.2, 2.9, 3.1, 2.7][i]; for (const s of [1, -1]) { m.bolt(x, s * w * 0.62, 5.95 + (i === 2 ? 0.2 : 0), 0.17); m.box(x - 0.5, x + 0.5, s * w * 0.88, s * w * 1.0, 4.1, 4.4, i % 2 ? M.steel : M.dark); m.limb([x, s * w * 0.3, 6.1], [x - 0.7, s * w * 0.34, 7], 0.32, 0.12, M.steel); } }
        for (const s of [1, -1]) { m.limb([6, s * 0.8, 3.4], [7.2, s * 0.35, 2.7], 0.35, 0.12, M.steel); m.ball(5.3, s * 1.5, 5, 0.35, M.lightR); m.piston([4, s * 3, 4.8], [6.2, s * 4.9, 5], 0.28); for (let i = 0; i < 4; i++) m.box(9.8 + i * 0.6, 10.1 + i * 0.6, s * 4.6 + 0.2, s * 4.6 + 0.55, 3.4, 3.8, M.white); m.bolt(8.6, s * 4.6, 4.8, 0.2, M.dark); m.cable([-4.4, s * 0.7, 5.6], [-6.9, s * 0.9, 8], [-7.6, s * 0.7, 11], [-6.3, s * 0.5, 13.4]); }
        m.box(4, 5.6, -0.3, 0.3, 5.5, 5.8, M.steel); for (let i = 1; i < 4; i++) m.limb([t[i][0] - 0.4, 0, t[i][2] + 0.4], [t[i][0] - 1.6, 0, t[i][2] + 1.3], 0.35, 0.1, M.steel);
      }
      const e = t[4]; m.plate(e[0] + 0.8, 0, e[2] - 0.2, 1.5, 1, 1, M.steel, 2.2); m.limb([e[0] + 1.6, 0, e[2] - 0.6], [e[0] + 3.6, 0, e[2] - 2], 0.65, 0.3, M.dark); m.ball(e[0] + 3.6, 0, e[2] - 2.1, aim ? 1.2 : 0.75, M.lightG);
      return m;
    },
  };
  for (const q of ['rifle', 'grenad', 'shadow']) DEF[q] = DEF.soldier;

  // Yiqilgan holat: odamsimonlar chalqancha tushadi, oyoqlilar cho'kib yonga og'adi; chiroqlar o'chgan, ostida qora dog'
  const OFF = new Set([M.lightB, M.lightR, M.lightG, M.lightY, M.fire]), FALL = new Set(['rifle', 'grenad', 'shadow', 'guard']);
  const wreck = (kind) => {
    const src = DEF[kind](kind, kind === 'guard' ? 0.8 : 0.7, false, true, 0), a = src.m, u = src.u, R = new Bot(32, 30, 14), r = R.m, down = kind === 'medic' ? 6.6 : 0;
    R.fill(-9, 9, -7, 7, 0, 0.34, M.dark, (x, y) => Math.hypot(x, y * 1.35) <= 8.4 - (Math.sin(x * 3.1 + y * 1.7) + Math.sin(y * 4.3)) * 0.5);
    for (let z = 0; z < r.sz; z++) for (let y = 0; y < r.sy; y++) for (let x = 0; x < r.sx; x++) {
      const X = (x + 0.5 - r.ox) / u, Y = (y + 0.5 - r.oy) / u, Z = (z + 0.5) / u; let q;
      if (FALL.has(kind)) q = [Z - (kind === 'guard' ? 4 : 3) + X * 0.05, Y + X * 0.16, 9.4 - X];                        // orqasi bilan yerda
      else { const t = Z * 1.75 + X * 0.22 + Y * 0.3; q = [X - Z * 0.35, Y, t + down]; if (t < 0) continue; }
      const v = a.get(Math.floor(q[0] * u + a.ox), Math.floor(q[1] * u + a.oy), Math.floor(q[2] * u)); if (v) r.v[r.idx(x, y, z)] = OFF.has(v) ? M.dark : v;
    }
    for (const [x, y, z] of [[1.5, 1, 4.2], [-2, -1.6, 3.4]]) R.ball(x, y, z, 0.45, M.fire);
    return R;
  };
  V.inf = (kind, pose) => {
    const key = kind + pose + (TB.FINE || 0); if (!made.has(key)) made.set(key, (pose === 5 ? wreck(kind) : DEF[kind](kind, pose > 5 ? { p: (pose - 6) / 16 } : 0, pose === 4, false, pose)).m); return made.get(key);
  };
  return { Bot, claw, step, hop, GAIT, STRIDE, FALL, mix, gunFire, DEF };
};
