// Binolar: himoya inshootlari, shaxta, dok, ustaxona, aerodrom va devorning yangi modellari (DEF), qolganlariga qo'shimcha qismlar (ADD).
// TB.VXB ni o'rab oladi. Birlik — dunyo birligi; tomoshabin +x va +y tomonda, shuning uchun detallar shu devorlarda.
// TB.FINE — 256 lik tasvir: 1 birlikdan ingichka narsalar (panjara, sim, narvon) faqat unda chiziladi, sprite'da uzilib qolardi.
'use strict';
module.exports = (TB) => {
  const VX = TB.VX, M = VX.M, B = TB.VXB, old = { get: B.get, has: B.has }, TAU = Math.PI * 2, H = (a, b, c) => TB.U.hash(a, b, c), lit = (on, c = M.lightY) => (on ? c : M.dark);
  // ---------- yordamchilar ----------
  const oct = (m, R, z0, z1, mat, R1 = R) => m.fill(-R, R, -R, R, z0, z1, mat, (x, y, z) => { const r = R + (R1 - R) * (z - z0) / (z1 - z0), a = Math.abs(x), b = Math.abs(y); return a <= r && b <= r && a + b <= r * 1.42; });
  const octRing = (m, R, z0, z1, a, b) => { m.paint(-R, R, -R, R, z0, z1, a, (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.42) > R - 1.6); m.paint(-R, R, -R, R, z0, z1, b, (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.42) > R - 1.6 && (((x - y) % 4) + 4) % 4 < 2); };
  const tube = (m, r, mat, ...p) => { for (let i = 1; i < p.length; i++) { m.rod(...p[i - 1], ...p[i], r, mat); m.sphere(...p[i], r, mat); } };
  const bags = (m, R, n, z, h = 2) => { for (let l = 0; l < h; l++) for (let i = 0; i < n; i++) { const a = (i + l * 0.5) / n * TAU, w = R * Math.PI / n * 0.92, x = Math.cos(a) * R, y = Math.sin(a) * R; m.fill(x - w - 2, x + w + 2, y - w - 2, y + w + 2, z + l * 2.2, z + l * 2.2 + 2.6, M.khaki, (X, Y, Z) => { const u = -(X - x) * Math.sin(a) + (Y - y) * Math.cos(a), v = (X - x) * Math.cos(a) + (Y - y) * Math.sin(a); return (u / w) ** 4 + (v / 1.9) ** 2 + ((Z - z - l * 2.2 - 1.2) / 1.4) ** 2 <= 1; }); } };
  const rail = (m, x0, x1, y0, y1, z) => {
    if (!TB.FINE) return; const e = 0.5; for (const y of [y0, y1 - e]) { m.box(x0, x1, y, y + e, z + 3, z + 3 + e, M.steel); for (let x = x0; x <= x1 - e; x += (x1 - x0 - e) / Math.round((x1 - x0) / 7)) m.box(x, x + e, y, y + e, z, z + 3, M.steel); }
    for (const x of [x0, x1 - e]) { m.box(x, x + e, y0, y1, z + 3, z + 3 + e, M.steel); for (let y = y0; y <= y1 - e; y += (y1 - y0 - e) / Math.round((y1 - y0) / 7)) m.box(x, x + e, y, y + e, z, z + 3, M.steel); }
  };
  const ladderY = (m, x, y, z0, z1) => { if (!TB.FINE) return; m.box(x - 1.2, x - 0.8, y, y + 0.7, z0, z1, M.steel); m.box(x + 0.8, x + 1.2, y, y + 0.7, z0, z1, M.steel); for (let z = z0 + 0.8; z < z1; z += 1.6) m.box(x - 1, x + 1, y + 0.1, y + 0.6, z, z + 0.4, M.steel); };
  const doorY = (m, x, y, w, h, z = 2) => { m.box(x - w - 0.6, x + w + 0.6, y, y + 0.8, z, z + h + 0.8, M.steel); m.box(x - w, x + w, y + 0.3, y + 0.9, z, z + h, M.dark); m.box(x + w * 0.4, x + w * 0.6, y + 0.8, y + 1.1, z + h * 0.45, z + h * 0.55, M.gold); };
  const doorX = (m, x, y, w, h, z = 2) => { m.box(x, x + 0.8, y - w - 0.6, y + w + 0.6, z, z + h + 0.8, M.steel); m.box(x + 0.3, x + 0.9, y - w, y + w, z, z + h, M.dark); };
  const pilY = (m, y, z0, z1, xs) => { for (const x of xs) m.box(x - 0.8, x + 0.8, y, y + 1, z0, z1, M.steel); };
  const pilX = (m, x, z0, z1, ys) => { for (const y of ys) m.box(x, x + 1, y - 0.8, y + 0.8, z0, z1, M.steel); };
  const lamp = (m, x, y, z, on) => { m.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, z, z + 5, M.dark); m.box(x - 1.3, x + 1.3, y - 1.3, y + 1.3, z, z + 1, M.steel); m.cylZ(x, y, 1.3, z + 5, z + 6.6, lit(on)); m.cylZ(x, y, 1.7, z + 6.6, z + 7.3, M.dark); };
  const eye = (m, x, y, z, r) => { m.cylX(x - 1.2, x, y, z, r, M.dark); m.cylX(x, x + 0.6, y, z, r * 0.6, M.lightB); };
  const pad = (m, hw, hh, z = 2) => { m.box(-hw + 1, hw - 1, -hh + 1, hh - 1, 0, z, M.concrete); m.paint(-hw + 1, hw - 1, -hh + 1, hh - 1, z - 0.6, z, M.steel, (x, y) => Math.abs(x) > hw - 2.4 || Math.abs(y) > hh - 2.4); };
  const stripe = (m, x0, x1, y0, y1, z0, z1) => { m.paint(x0, x1, y0, y1, z0, z1, M.gold); m.paint(x0, x1, y0, y1, z0, z1, M.dark, (x, y) => (((x + y) % 4) + 4) % 4 < 2); };
  const ant = (m, x, y, z, h) => (m.ant = m.ant || []).push([x, y, z, h]);
  // qirrali zirhli kallak: old tomoni ponasimon, yuqoriga torayadi
  const wedge = (m, a, b, w, z0, z1, mat = M.team, nose = 0.7) => m.fill(a, b, -w, w, z0, z1, mat, (x, y, z) => { const t = (z - z0) / (z1 - z0), Y = Math.abs(y); return Y <= w - t * w * 0.22 && x >= a + t * 1.2 && x + Math.max(0, Y - w * 0.35) * nose <= b - t * (b - a) * 0.18; });
  const gun = (m, a, b, y, z, r) => { m.cylX(a, b, y, z, r, M.steel); m.cylX(a, a + (b - a) * 0.28, y, z, r * 1.45, M.dark); m.cylX(a + (b - a) * 0.5, a + (b - a) * 0.58, y, z, r * 1.2, M.dark); m.cylX(b - 3, b, y, z, r * 1.5, M.dark); m.cylX(b - 2, b - 1.3, y, z, r * 1.55, M.steel); m.cylX(b - 0.8, b + 0.01, y, z, r * 0.7, 0); };

  // ---------- butunlay yangi modellar ----------
  const DEF = {
    turret() {
      const m = VX.model(32, 32, 16);
      m.fill(-14, 14, -14, 14, 0, 11, M.concrete, (x, y, z) => Math.hypot(x, y) <= 11.6 - z * 0.24); bags(m, 12.6, 13, 0, 2);
      m.cylZ(0, 0, 9.6, 10, 11.6, M.steel); m.cylZ(0, 0, 7, 11.6, 13, M.dark);
      for (const a of [0.15, 0.85, 1.45]) { const x = Math.cos(a) * 9.6, y = Math.sin(a) * 9.6; m.paint(x - 2.2, x + 2.2, y - 2.2, y + 2.2, 7, 8.6, M.dark); }
      return { body: m, h: 18, turretM: DEF.turretT(), pivot: [0, 0, 13] };
    },
    turretT() {
      const m = VX.model(30, 16, 14);
      m.cylZ(0, 0, 5.4, 0, 1, M.steel); wedge(m, -5.5, 5, 5, 1, 5.6); m.box(-7, -4.6, -3, 3, 1.4, 4.4, M.olive);
      for (const y of [-2.1, 2.1]) { m.cylX(3, 8, y, 3, 1.1, M.dark); m.cylX(8, 13, y, 3, 0.7, M.steel); m.cylX(12, 13.6, y, 3, 1, M.dark); if (TB.FINE) for (const x of [4.2, 5.4, 6.6]) m.cylX(x, x + 0.35, y, 3, 1.35, M.steel); }
      eye(m, 3.6, 0, 4.4, 1); m.cylZ(-2, 1.5, 1.8, 5.4, 6.2, M.steel); m.cylZ(-2, -2.4, 0.7, 5.4, 7.6, M.dark); m.box(-3, -0.8, -3.5, -1.3, 7.6, 9.4, M.dark); m.box(-0.8, -0.2, -3, -1.8, 8, 9, M.lightB); ant(m, -4.5, 3, 5, 8); m.box(-3.5, -1, 4, 4.8, 3, 4.4, M.teamB); return m;
    },
    cannon() {
      const m = VX.model(32, 32, 16);
      oct(m, 14.5, 0, 3.4, M.concrete); octRing(m, 14.5, 2.8, 3.4, M.gold, M.dark); oct(m, 12.4, 3.4, 9.6, M.steel, 9.4); m.cylZ(0, 0, 8.4, 9.6, 10.6, M.dark);
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, x = Math.cos(a), y = Math.sin(a); tube(m, 0.8, M.dark, [x * 12.8, y * 12.8, 3.4], [x * 10.2, y * 10.2, 9]); }
      doorX(m, 10.9, 0, 2.2, 4, 3.4); return { body: m, h: 18, turretM: DEF.cannonT(1), pivot: [0, 0, 10.4] };
    },
    cannonT(n = 1) {
      const m = VX.model(48, 20, 18);
      m.cylZ(0, 0, 7.6, 0, 1.2, M.steel); wedge(m, -9, 8.5, 7.6, 1.2, 7.6); m.box(-11.5, -8, -5, 5, 1.8, 6, M.dark); m.box(-11.9, -11.4, -4, 4, 2.4, 5.4, M.steel);
      m.box(5, 9, -3.6, 3.6, 1.8, 6.4, M.steel); for (const y of n > 1 ? [-2, 2] : [0]) gun(m, 8, 22, y, 4, n > 1 ? 1.2 : 1.7);
      m.cylZ(-3, 2.8, 2.2, 7.4, 8.4, M.steel); m.cylZ(-3, 2.8, 1.4, 8.4, 8.8, M.dark); m.cylZ(0.5, -3, 0.8, 7.4, 9.6, M.dark); m.box(-0.8, 1.8, -4.6, -1.4, 9.6, 12, M.dark); m.box(1.8, 2.3, -4, -2, 10.1, 11.5, M.lightB);
      for (const s of [1, -1]) { m.box(1, 4, s * 7 - 0.9, s * 7 + 0.9, 4, 6, M.dark); if (TB.FINE) for (const x of [1.6, 3]) m.cylX(x, x + 0.9, s * 7.4, 5.8, 0.6, M.steel); } m.box(-6, -2, 6, 7.4, 3, 4.6, M.teamB); ant(m, -7, -4, 7, 11); return m;
    },
    railgun() {
      const m = VX.model(32, 32, 17);
      oct(m, 14.5, 0, 3.4, M.concrete); octRing(m, 14.5, 2.8, 3.4, M.gold, M.dark); oct(m, 10.8, 3.4, 10, M.steel, 8.6); m.cylZ(0, 0, 7.6, 10, 11.4, M.dark);
      for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { m.cylZ(x, y, 2.3, 3.4, 10, M.dark); for (const z of [5, 7.4]) m.cylZ(x, y, 2.7, z, z + 0.9, M.violet); m.cylZ(x, y, 1.4, 10, 11, M.lightB); tube(m, 0.8, M.rust, [x, y, 9], [x * 0.75, y * 0.75, 9.4]); }
      return { body: m, h: 22, turretM: DEF.railgunT(), pivot: [0, 0, 11] };
    },
    railgunT() {
      const m = VX.model(56, 18, 17);
      m.cylZ(0, 0, 6.6, 0, 1.2, M.steel); wedge(m, -9, 6, 6.4, 1.2, 6.6); m.box(-12, -8, -4.4, 4.4, 1.4, 6, M.dark); for (const y of [-2.6, 0, 2.6]) m.cylX(-12.6, -11.8, y, 3.8, 0.8, M.lightB);
      m.sbox(3, 25, 1.3, 2.9, 2.4, 5, M.steel); m.box(3, 9, -3.4, 3.4, 1.8, 5.6, M.dark); m.box(9, 25, -0.4, 0.4, 3.2, 4.2, M.lightB);
      for (let x = 10; x <= 21; x += 3.6) { m.box(x, x + 1.5, -3.7, 3.7, 1.6, 5.8, M.violet); m.box(x + 0.4, x + 1.1, -4.1, 4.1, 1.3, 6.1, M.dark); } m.sbox(23.6, 25.6, 1, 3.3, 2, 5.4, M.dark);
      m.cylZ(-4, 2.2, 1.7, 6.4, 7.2, M.steel); m.cylZ(-1, -2.4, 0.7, 6.4, 8.6, M.dark); m.box(-2.2, 0.4, -3.8, -1, 8.6, 10.8, M.dark); m.box(0.4, 0.9, -3.2, -1.6, 9, 10.3, M.lightB); m.box(-6, -2, 5.2, 6.2, 2.8, 4.2, M.teamB); ant(m, -6.5, 3, 6, 10); return m;
    },
    ironshield() {
      const m = VX.model(32, 32, 16);
      oct(m, 14.5, 0, 4, M.concrete); octRing(m, 14.5, 3.4, 4, M.gold, M.dark); m.cylZ(0, 0, 9, 4, 5.6, M.steel); m.cylZ(0, 0, 6.5, 5.6, 7, M.dark);
      m.box(-12, -7, 7, 11, 4, 7.4, M.olive); m.box(-10, -9, 6.8, 11.2, 4, 7.8, M.dark); m.box(7, 11, -11.5, -7.5, 4, 8, M.dark); m.box(11, 11.4, -10.6, -8.4, 5, 7, M.lightG); tube(m, 0.8, M.rust, [8, -7.5, 5], [5, -4, 5]);
      return { body: m, h: 16, turretM: DEF.ironshieldT(), pivot: [0, 0, 7] };
    },
    ironshieldT() {
      const m = VX.model(40, 24, 26), at = (u, v) => [u * 0.86 - v * 0.5, u * 0.5 + v * 0.86 + 7.5];
      m.cylZ(0, 0, 6, 0, 1.6, M.steel); m.box(-4.5, 3.5, -5, 5, 1.6, 4, M.team); m.sbox(-3, 3, 5.6, 7.6, 1.6, 10.6, M.team); m.cylY(0, 8, 1.7, -8.2, 8.2, M.steel);
      // to'rt quvurli blok, 30 daraja ko'tarilgan
      m.fill(-14, 18, -5.4, 5.4, 0, 24, M.olive, (x, y, z) => { const u = x * 0.86 + (z - 7.5) * 0.5, v = -x * 0.5 + (z - 7.5) * 0.86; return u > -8 && u < 9 && Math.abs(v) < 4.4; });
      m.paint(-14, 18, -5.5, 5.5, 0, 24, M.dark, (x, y, z) => { const u = x * 0.86 + (z - 7.5) * 0.5; return Math.abs(u + 5) < 0.6 || Math.abs(u - 5.4) < 0.6; }); m.paint(-14, 18, -5.5, 5.5, 0, 24, M.teamB, (x, y, z) => { const u = x * 0.86 + (z - 7.5) * 0.5; return Math.abs(u) < 1.1; });
      for (const y of [-2.6, 2.6]) for (const v of [-2.1, 2.1]) { m.rod(...ins(at(8, v), y), ...ins(at(9.3, v), y), 1.9, M.dark); m.rod(...ins(at(8.6, v), y), ...ins(at(10.6, v), y), 1.2, M.white); m.sphere(...ins(at(10.8, v), y), 1.1, M.lightR); }
      m.box(-7, -4, -2, 2, 1.6, 3.4, M.dark); return m;
    },
    flak() {
      const m = VX.model(32, 32, 14);
      oct(m, 14.6, 0, 2.4, M.concrete); bags(m, 12.2, 13, 2.2, 2); m.cylZ(0, 0, 6.5, 2.4, 3.6, M.steel); octRing(m, 6.4, 3, 3.6, M.steel, M.dark);
      m.box(-9, -6, -6, -2, 2.4, 5, M.olive); m.box(5.5, 8.5, 4, 7, 2.4, 4.6, M.olive); if (TB.FINE) for (let i = 0; i < 4; i++) m.cylZ(6 + i * 0.7, 5.4, 0.3, 4.6, 5.8, M.gold); return { body: m, h: 14, turretM: DEF.flakT(), pivot: [0, 0, 4] };
    },
    flakT() {
      const m = VX.model(40, 20, 24);
      m.cylZ(0, 0, 4.6, 0, 1.4, M.dark); m.box(-3.5, 2.5, -3, 3, 1.4, 4.4, M.team); m.sbox(-2, 2, 4, 5.4, 1.4, 8.6, M.team); m.cylY(0, 7, 1.3, -5.8, 5.8, M.steel);
      m.box(-4.5, 2.5, -3, 3, 5, 9, M.dark); for (const y of [-2.2, 2.2]) { m.rod(0, y, 7, 14, y, 14, 0.8, M.steel); m.rod(1, y, 7.5, 7, y, 10.5, 1.35, M.dark); m.rod(12.6, y, 13.3, 15, y, 14.5, 1.3, M.dark); m.cylY(-1, 10, 2, y - 0.9, y + 0.9, M.olive); }
      m.fill(2.5, 4, -7, 7, 3, 11, M.team, (x, y, z) => Math.abs(y) > 1 || z < 6); m.paint(2.5, 4.1, -7, 7, 3, 11, M.teamB, (x, y, z) => z > 9.6); m.box(-7.5, -5, -1.5, 1.5, 3, 3.8, M.wood); m.box(-8, -7.3, -1.5, 1.5, 3, 7, M.wood); m.rod(-4, 0, 2, -6.5, 0, 3, 0.8, M.steel); return m;
    },
    howitzer() {
      const m = VX.model(64, 64, 18); pad(m, 32, 32, 3);
      m.fill(-23, 23, -23, 23, 3, 10, M.concrete, (x, y, z) => { const r = Math.max(Math.abs(x), Math.abs(y)); return r >= 15.5 && r <= 22.5 - (z - 3) * 0.35; }); m.box(-15.5, 15.5, -15.5, 15.5, 3, 3.6, M.dark); m.paint(-24, 24, -24, 24, 9.2, 10, M.steel, (x, y) => { const r = Math.max(Math.abs(x), Math.abs(y)); return r < 16.6; });
      for (const s of [1, -1]) for (let i = -3; i <= 3; i++) for (let l = 0; l < 2; l++) if (Math.abs(i) < 3 || !l) { const q = i * 6 + l * 3; for (const [x, y, a, b] of [[q, s * 25.5, 2.9, 1.9], [s * 25.5, q, 1.9, 2.9]]) m.fill(x - 3, x + 3, y - 3, y + 3, 3 + l * 2.2, 5.6 + l * 2.2, M.khaki, (X, Y, Z) => ((X - x) / a) ** 2 + ((Y - y) / b) ** 2 + ((Z - 4.2 - l * 2.2) / 1.5) ** 2 <= 1); }
      m.box(7, 14, -14, -9, 3.6, 6, M.wood); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { m.cylX(8, 12, -13 + i * 1.8, 6.9 + j * 1.5, 0.8, M.olive); m.cylX(12, 13.4, -13 + i * 1.8, 6.9 + j * 1.5, 0.6, M.gold); }
      m.cylZ(0, 0, 8, 3.6, 5.4, M.steel); m.box(-21, -17, -21, -17, 10, 13, M.olive); lamp(m, 19.5, -19.5, 10, 1); return { body: m, h: 30, turretM: DEF.howitzerT(), pivot: [0, 0, 6] };
    },
    howitzerT() {
      const m = VX.model(68, 26, 28);
      m.cylZ(0, 0, 7.4, 0, 1.4, M.dark); m.box(-9, 5, -6, 6, 1.4, 5, M.team); m.sbox(-5, 5, 5.4, 8, 1.4, 12, M.team); m.cylY(0, 9, 2.1, -8.6, 8.6, M.steel);
      const p = (u) => [u * 0.93, 0, 9 + u * 0.36]; m.rod(...p(-9), ...p(6), 3.2, M.dark); m.rod(...p(3), ...p(30), 1.8, M.steel); m.rod(...p(5), ...p(15), 2.4, M.dark); m.rod(...p(26), ...p(31), 2.9, M.dark); m.rod(...p(28), ...p(29), 3, M.steel); for (const y of [-1.7, 1.7]) m.rod(2, y, 13, 13, y, 17, 0.9, M.steel);
      m.fill(5, 7, -10, 10, 2, 15, M.team, (x, y, z) => (Math.abs(y) > 3 || z < 7) && Math.abs(y) < 10 - Math.max(0, z - 10) * 0.6); m.paint(5, 7.1, -10, 10, 2, 15, M.teamB, (x, y, z) => z > 12.6); m.box(-12, -9, -3, 3, 2, 7, M.olive); m.box(-6, -3, 8, 9.4, 6, 9, M.dark); return m;
    },
    seafort(on) {
      const m = VX.model(64, 64, 28); pad(m, 32, 32, 2);
      oct(m, 28, 2, 6, M.rock, 26); oct(m, 25, 6, 14, M.concrete, 23); oct(m, 21, 14, 16, M.concrete, 21); m.paint(-21, 21, -21, 21, 15.4, 16, M.steel, (x, y) => Math.hypot(x, y) < 17);
      m.fill(-24, 24, -24, 24, 14, 18, M.concrete, (x, y) => { const r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.42), a = Math.atan2(y, x); return r > 20.4 && r < 23.4 && (((a / TAU * 24) % 1) + 1) % 1 < 0.6; });
      m.cylZ(0, 0, 14, 16, 17.6, M.dark); m.cylZ(0, 0, 12.6, 16, 18.4, M.steel); doorY(m, 0, 24.2, 3, 7, 5); for (const x of [-9, 9]) { m.paint(x - 2, x + 2, 22, 26, 9, 11, M.dark); m.paint(22, 26, x - 2, x + 2, 9, 11, M.dark); } m.paint(-26, 26, -26, 26, 12, 13, M.teamB, (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.42) > 21.5); lamp(m, -15, 15, 16, on);
      return { body: m, h: 32, turretM: DEF.seafortT(), pivot: [0, 0, 18] };
    },
    seafortT() {
      const m = VX.model(76, 32, 28);
      m.cylZ(0, 0, 11.5, 0, 1.6, M.dark); wedge(m, -13, 12, 11, 1.6, 10); m.box(-16.5, -12, -7.5, 7.5, 2.4, 8, M.dark); m.box(8, 13, -7, 7, 2.4, 8, M.steel); for (const y of [-3.6, 3.6]) gun(m, 12, 33, y, 5.4, 1.9);
      m.cylZ(-5, 4, 2.6, 9.6, 11, M.steel); m.cylZ(-1, -4, 1, 9.6, 13, M.dark); m.box(-3, 1.4, -7, -1, 13, 16.4, M.dark); m.box(1.4, 2, -6, -2, 13.8, 15.6, M.lightB); m.sbox(-9, -3, 9, 10.6, 4, 6.4, M.teamB); m.sbox(2, 6, 9.4, 11.4, 5, 7.6, M.dark); ant(m, -10, 5, 10, 13); return m;
    },
    vortex(on) {
      const m = VX.model(34, 34, 34);
      m.cylZ(0, 0, 15, 0, 2.6, M.concrete); m.cylZ(0, 0, 13, 2.6, 3.4, M.steel); m.fill(-12, 12, -12, 12, 3.4, 13, M.khaki, (x, y, z) => Math.hypot(x, y) <= 11 - (z - 3.4) * 0.62); for (const z of [5, 8, 11]) m.paint(-12, 12, -12, 12, z, z + 1, M.rust);
      m.fill(-13, 13, -13, 13, 13, 23, M.team, (x, y, z) => { const r = Math.hypot(x, y), R = 4.6 + ((z - 13) / 10) ** 1.5 * 6.4; return r <= R && r >= R - 1.7; }); m.fill(-12, 12, -12, 12, 22.4, 24, M.steel, (x, y) => { const r = Math.hypot(x, y); return r < 11.4 && r > 9.4; });
      m.cylZ(0, 0, 4, 12, 15, M.dark); m.sphere(0, 0, 18.5, 3.6, on ? M.fire : M.rust); m.fill(-9, 9, -9, 9, 20, 21.2, on ? M.fire : M.rust, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); return r < 8.4 && Math.abs((((a - r * 0.5) / TAU * 3) % 1 + 1) % 1 - 0.5) < 0.13; });
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, x = Math.cos(a), y = Math.sin(a); tube(m, 1.1, M.steel, [x * 13.4, y * 13.4, 2.6], [x * 13, y * 13, 14], [x * 10.6, y * 10.6, 22]); m.sphere(x * 13, y * 13, 14, 1.8, M.dark); m.box(x * 13.4 - 2, x * 13.4 + 2, y * 13.4 - 2, y * 13.4 + 2, 2.6, 5, M.dark); }
      return { body: m, h: 30 };
    },
    missile(on, ch = 0) {
      const m = VX.model(64, 64, 58), open = ch > 0.99; pad(m, 32, 32, 3); m.box(-23, 23, -23, 23, 3, 7, M.concrete); m.box(-20, 20, -20, 20, 7, 8, M.steel); stripe(m, -20, 20, -20, 20, 7.4, 8); m.paint(-17, 17, -17, 17, 7, 8, M.steel);
      if (open) {
        m.box(-12, 12, -12, 12, 3.6, 9, 0); m.box(-12, 12, -12, 12, 3, 3.6, M.dark); m.cylZ(0, 0, 5.6, 3.6, 38, M.white); m.fill(-6, 6, -6, 6, 38, 50, M.teamB, (x, y, z) => Math.hypot(x, y) <= 5.6 * Math.sqrt(Math.max(0, 1 - (z - 38) / 12))); for (const z of [12, 26, 35]) m.cylZ(0, 0, 5.8, z, z + 1.4, M.dark); m.cylZ(0, 0, 5.75, 28, 33, M.team);
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; m.fill(-11, 11, -11, 11, 5, 17, M.teamB, (x, y, z) => { const u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a); return u > 5 && u < 10.5 - (z - 5) * 0.45 && Math.abs(v) < 0.7; }); }
        for (const s of [1, -1]) { m.fill(-12, 12, -24, 24, 8, 26, M.steel, (x, y, z) => Math.abs(s * y - 13 - (z - 8) * 0.28) < 1.1); m.paint(-12, 12, -24, 24, 8, 26, M.team, (x, y, z) => s * y > 0 && Math.abs(x) < 10 && z > 10 && z < 24); }
        m.box(-20, -17, -3, 3, 8, 36, M.rust); if (TB.FINE) m.paint(-20, -17, -3, 3, 8, 36, 0, (x, y, z) => ((z + y * 0.8) % 5) > 1.4 && Math.abs(y) < 2.2); m.box(-18, -5, -0.9, 0.9, 31, 33, M.rust); m.box(-18, -5, -0.9, 0.9, 20, 22, M.rust);
      } else { m.box(-12.6, 12.6, -12.6, 12.6, 8, 9.2, M.team); m.box(-13, 13, -0.5, 0.5, 8, 9.6, M.dark); for (const s of [1, -1]) for (const x of [-8, 8]) m.box(x - 1.5, x + 1.5, s * 12 - 1.2, s * 12 + 1.2, 8, 10.4, M.steel); m.box(-3, 3, -5, -3, 9, 10, M.steel); m.box(-3, 3, 3, 5, 9, 10, M.steel); }
      m.box(19, 28, 19, 28, 3, 13, M.concrete); m.box(18.4, 28.6, 18.4, 28.6, 13, 14.4, M.team); doorY(m, 23.5, 28, 1.6, 6, 3); m.paint(27, 29, 21, 26, 8, 11, M.glass); m.box(22, 25, 22, 25, 14.4, 17, lit(on, M.lightR)); ant(m, 20, 20, 14, 10);
      tube(m, 1.2, M.rust, [23, 14, 4.4], [23, -20, 4.4], [18, -20, 4.4]); for (let i = 0; i < 3; i++) { m.cylZ(27, -24 + i * 6, 2.3, 3, 10, M.white); m.cylZ(27, -24 + i * 6, 2.4, 6, 7, M.dark); } return { body: m, h: open ? 54 : 20 };
    },
    shipyard(on) {
      const m = VX.model(96, 96, 60);
      m.sbox(-45, 45, 30, 45, 0, 6, M.concrete); m.box(-45, -30, -45, 45, 0, 6, M.concrete); m.paint(-45, 45, -45, 45, 5.2, 6, M.gold, (x, y) => (Math.abs(Math.abs(y) - 31) < 1 || (Math.abs(x + 31) < 1 && Math.abs(y) < 31)) && (((x + y) % 4) + 4) % 4 < 2); m.paint(-45, 45, -45, 45, 0, 2, M.dark); if (TB.FINE === 2) m.box(-30, 45, -30, 30, 0, 1.6, M.water);
      for (const s of [1, -1]) { for (let x = -26; x < 45; x += 10) { m.cylY(x, 3, 1.8, s > 0 ? 28.6 : -30, s > 0 ? 30 : -28.6, M.tread); m.cylZ(x + 5, s * 32.6, 1, 6, 8, M.dark); } m.box(-28, 45, s * 38 - 1, s * 38 - 0.4, 6, 6.8, M.steel); m.box(-28, 45, s * 38 + 0.6, s * 38 + 1.2, 6, 6.8, M.steel); }
      m.box(-44, -31, -28, 28, 6, 28, M.team); m.fill(-44, -31, -28, 28, 28, 37, M.team, (x, y, z) => (y / 28) ** 2 + ((z - 28) / 9) ** 2 <= 1); m.box(-31, -30, -19, 19, 6, 26, M.dark); m.paint(-31, -29.8, -19, 19, 6, 26, M.steel, (x, y, z) => (z % 4) < 0.8); for (const y of [-28, -20, 20, 27]) m.box(-31, -29.8, y, y + 1, 6, 29, M.steel); m.box(-30, -29.2, -5, 5, 27.4, 30.4, M.teamB); for (const y of [-14, 0, 14]) m.box(-30.4, -29, y - 1, y + 1, 26, 27.4, lit(on));
      const X = 22; for (const s of [1, -1]) { for (const d of [-6, 6]) tube(m, 1.4, M.gold, [X + d, s * 38, 7], [X + d * 0.4, s * 38, 46]); m.box(X - 5, X + 5, s * 38 - 0.8, s * 38 + 0.8, 25, 27, M.gold); m.rod(X - 5, s * 38, 9, X + 3.6, s * 38, 25, 0.8, M.gold); m.box(X - 8, X + 8, s * 38 - 1.8, s * 38 + 1.8, 6.4, 9, M.dark); }
      for (const d of [-2.6, 2.6]) { m.box(X + d - 0.9, X + d + 0.9, -42, 42, 45, 47, M.gold); m.box(X + d - 0.7, X + d + 0.7, -42, 42, 50, 51.4, M.gold); for (let y = -40; y < 40; y += 8) { m.rod(X + d, y, 46, X + d, y + 4, 51, 0.7, M.gold); m.rod(X + d, y + 4, 51, X + d, y + 8, 46, 0.7, M.gold); } }
      m.box(X - 4, X + 4, -9, -1, 47, 53, M.team); m.box(X - 5, X + 5, 32, 40, 38, 44.6, M.team); m.paint(X - 5.2, X + 5.2, 31, 41, 40, 43, M.glass); for (const y of [-7, -3]) m.rod(X, y, 47, X, y, 27, TB.FINE ? 0.6 : 0.75, M.dark); m.box(X - 2.4, X + 2.4, -9, -1, 23, 27, M.gold); m.rod(X, -5, 23, X, -5, 19, 0.9, M.steel);
      const C = [M.rust, M.olive, M.teamB]; for (const [i, [x, y, z]] of [[-24, 40, 6], [-24, 40, 11], [-10, 40, 6], [36, -41, 6]].entries()) { m.box(x - 6, x + 6, y - 2.6, y + 2.6, z, z + 4.8, C[i % 3]); m.paint(x - 6, x + 6, y - 3, y + 3, z, z + 4.8, M.dark, (a) => (((a - x) % 2.4) + 2.4) % 2.4 < 0.5); } lamp(m, 42, 42, 6, on); lamp(m, 42, -34, 6, !on); return { body: m, h: 52 };
    },
    depot(on) {
      const m = VX.model(64, 64, 44); pad(m, 32, 32);
      m.box(-27, 27, -9, 27, 2, 3, M.steel); stripe(m, -27, 27, -9, 27, 2.4, 3); m.paint(-25, 25, -7, 25, 2, 3, M.steel); m.paint(-22, 22, 5, 13, 2.4, 3, M.dark); m.paint(-22, 22, 5, 13, 2.4, 3, M.steel, (x) => (((x + 40) % 3) < 0.8));
      for (const x of [-25, 25]) { for (const y of [-7, 25]) { m.box(x - 1.5, x + 1.5, y - 1.5, y + 1.5, 2, 28, M.gold); m.box(x - 2.4, x + 2.4, y - 2.4, y + 2.4, 2, 4, M.dark); } m.box(x - 1.3, x + 1.3, -8, 26, 27, 30, M.gold); m.paint(x - 1.4, x + 1.4, -8, 26, 27, 30, M.dark, (a, y) => (((y + 40) % 6) < 1)); m.rod(x, -6, 20, x, 1, 27, 0.9, M.gold); m.rod(x, 24, 20, x, 17, 27, 0.9, M.gold); }
      m.box(-26, 26, 6, 8, 29.6, 32, M.team); m.box(-26, 26, 11, 13, 29.6, 32, M.team); m.box(3, 11, 5, 14, 31.6, 35, M.dark); m.box(4, 10, 6, 13, 35, 36, M.steel); m.rod(7, 9.5, 30, 7, 9.5, 18, TB.FINE ? 0.4 : 0.8, M.dark); m.box(5, 9, 8, 11, 15.6, 19, M.gold); m.rod(7, 9.5, 15.6, 7, 9.5, 13.4, 0.8, M.steel);
      m.box(-28, 10, -28, -13, 2, 15, M.concrete); m.box(-29, 11, -29, -12, 15, 17, M.team); for (const x of [-20, -7]) { m.box(x - 5, x + 5, -13, -12.2, 2, 11.5, M.dark); m.paint(x - 5, x + 5, -13, -12.1, 2, 11.5, M.steel, (a, b, z) => (z % 2) < 0.7); m.box(x - 5.8, x + 5.8, -13, -12, 11.5, 12.6, M.gold); } doorY(m, 5, -13, 1.7, 7);
      m.box(14, 27, -28, -20, 2, 9, M.olive); m.paint(14, 27, -28, -20, 2, 9, M.dark, (x) => ((x % 2.6) < 0.6)); for (const [x, y, n] of [[15, -14, 3], [21, -14, 2]]) for (let i = 0; i < n; i++) { m.cylZ(x, y, 2.6, 2 + i * 1.8, 3.6 + i * 1.8, M.tread); m.cylZ(x, y, 1.1, 2 + i * 1.8, 3.8 + i * 1.8, M.steel); }
      m.box(-26, -23, -26, -23, 17, 19, lit(on)); m.box(-1.5, 1.5, 8.4, 10.6, 32, 34, lit(on, M.lightG)); return { body: m, h: 34 };
    },
    // To'rtta qo'nish maydonchasi: markazlari Combat.SLOTS bilan bir xil, samolyot +y ga qarab turadi. Baland qismlar faqat -x chetda: samolyotni to'smaydi
    airfield(on) {
      const m = VX.model(96, 64, 46); pad(m, 48, 32, 3); m.paint(-29, 46, -30, 30, 2.4, 3, M.tread);
      m.paint(-28, 46, -0.7, 0.7, 2.4, 3, M.white, (x) => (((x + 60) % 7) < 4));
      for (const cx of [-10, 28]) for (const cy of [-16, 16]) {
        m.paint(cx - 17, cx + 17, cy - 13, cy + 13, 2.4, 3, M.white, (x, y) => { const a = Math.abs(x - cx), b = Math.abs(y - cy); return (a > 16 && b > 6) || (b > 12 && a > 8); });
        m.paint(cx - 8, cx + 8, cy - 13, cy + 13, 2.4, 3, M.gold, (x, y) => { const r = Math.hypot(x - cx, y - cy); return (r > 6.4 && r < 7.4) || (Math.abs(x - cx) < 0.5 && r > 7) || (Math.abs(y - cy - 11) < 0.6 && Math.abs(x - cx) < 4); });
        for (const u of [1, -1]) for (const v of [1, -1]) m.box(cx + u * 16.6 - 0.6, cx + u * 16.6 + 0.6, cy + v * 12.6 - 0.6, cy + v * 12.6 + 0.6, 3, 3.9, lit(on, v > 0 ? M.lightB : M.lightY));
      }
      // dispetcherlik minorasi: qiya oynali kabina
      m.box(-45, -35, -28, -18, 3, 24, M.concrete); pilX(m, -35, 3, 24, [-26, -20]); pilY(m, -18, 3, 24, [-43, -37]); doorY(m, -40, -18, 1.8, 6, 3); m.paint(-36, -34, -24, -22, 10, 21, M.glass, (x, y, z) => (z % 5) < 3); m.box(-47, -33, -30, -16, 24, 25.4, M.dark); rail(m, -47, -33, -30, -16, 25.4);
      m.fill(-47, -33, -30, -16, 25.4, 31, M.glass, (x, y, z) => Math.abs(x + 40) < 5 + (z - 25.4) * 0.28 && Math.abs(y + 23) < 5 + (z - 25.4) * 0.28); m.paint(-47, -33, -30, -16, 25.4, 31, M.dark, (x, y) => (((x + 78.4) % 3.4) < 0.6 && Math.abs(y + 23) > 4.6) || (((y + 44.4) % 3.4) < 0.6 && Math.abs(x + 40) > 4.6)); m.box(-47.4, -32.6, -30.4, -15.6, 31, 33, M.team);
      m.cylZ(-40, -23, 4.4, 33, 34.6, M.steel); m.cylZ(-40, -23, 2.8, 34.6, 37, M.dark); for (const [x, y] of [[-46, -29], [-34, -17]]) { m.box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 33, 35, M.dark); m.box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 35, 36.4, lit(on, M.lightR)); }   // tepasida radar likopchasi aylanadi (alohida qism)
      // angar: yarim silindr, eshigi maydonchalar tomonda
      m.fill(-47, -31, 0, 26, 3, 17, M.team, (x, y, z) => ((y - 13) / 13) ** 2 + ((z - 3) / 13.6) ** 2 <= 1); m.paint(-47, -31, 0, 26, 3, 17, M.steel, (x) => (((x + 80) % 6) < 0.9)); m.box(-31.6, -30.4, 4, 22, 3, 12, M.dark); m.paint(-31.6, -30.3, 4, 22, 3, 12, M.steel, (x, y) => (((y + 40) % 3) < 0.5)); m.box(-31.4, -30, 3, 23, 12, 13, M.gold);
      m.cylZ(-44.6, -12, 2.2, 3, 8, M.olive); m.cylZ(-44.6, -5, 2.2, 3, 8, M.olive); m.box(-45.2, -44, -12, -5, 8, 8.8, M.rust); m.box(-41, -33, -13, -4, 3, 7, M.steel);
      m.box(45, 46, -31, -30, 3, 13, M.steel); m.fill(37, 45, -32, -29, 9.6, 12.6, M.lightR, (x, y, z) => Math.hypot(y + 30.5, z - 11.2) < 1.5 - (45 - x) * 0.1); return { body: m, h: 36, part: { kind: 'dish', pivot: [-40, -23, 37] } };
    },
  };
  const ins = ([x, z], y) => [x, y, z];
  // Devor. mask — ulangan tomonlar (1: -y, 2: +x, 4: +y, 8: -x). To'g'ri bo'lak (5, 10) yaxlit devor, `p` — ustunlisi (uzun devorda har 4-katak);
  // burchak, uchi va tutashgan joyi — sakkiz qirrali minoracha.
  // Devor: ikki yuzi qiya po'lat panel, tepasi silliq qalqon; ustun va tugunlari sakkiz qirrali minoracha, himoya inshootlari bilan bir uslubda
  const wall = (mask, post) => {
    const m = VX.model(35, 35, 28), F = TB.FINE, straight = mask === 5 || mask === 10, E = 17;   // E: qo'shni bo'lakka 1 birlik kiradi, orasida tirqish qolmaydi
    const dirs = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]].filter(([bit]) => mask & bit);
    const run = ([, dx, dy]) => {
      const sg = dx + dy, W = (z) => (z < 3 ? 6.4 : z < 12 ? 5 - (z - 3) * 0.16 : 4.3), put = (u0, u1, z0, z1, mat, fn) => { const A = Math.min(u0 * sg, u1 * sg), Z = Math.max(u0 * sg, u1 * sg), t = (u, v, z) => fn(u * sg, Math.abs(v), z); return dx ? m.fill(A, Z, -8, 8, z0, z1, mat, (x, y, z) => t(x, y, z)) : m.fill(-8, 8, A, Z, z0, z1, mat, (x, y, z) => t(y, x, z)); };
      put(0, E, 0, 13, M.dark, (u, v, z) => v <= W(z)); put(0, E, 0, 2.4, M.concrete, (u, v) => v <= 6.6);
      put(0.7, 15.3, 3, 12, M.steel, (u, v, z) => v <= W(z) + 0.8 && v > W(z) - 1 && (u < 7.6 || u > 8.4));                 // katakka ikki yirik panel
      put(2, 14, 5, 8.6, M.teamB, (u, v, z) => v <= W(z) + 1.3 && v > W(z) - 0.4 && (u < 6.4 || u > 9.6));
      put(0, E, 12, 14.4, M.steel, (u, v, z) => v <= 5.4 - Math.max(0, z - 13) * 0.9); put(0, E, 14, 15, M.dark, (u, v) => v <= 2.2);
      put(5.4, 10.6, 12.6, 13.6, M.lightB, (u, v) => v > 4.4 && v <= 5.8);
      if (F) { put(0, E, 10.4, 11, M.dark, (u, v, z) => v <= W(z) + 0.9 && v > W(z) - 0.4); for (const c of [1.6, 6.6, 9.4, 14.4]) for (const h of [3.8, 9.4]) put(c - 0.3, c + 0.3, h, h + 0.6, M.white, (u, v, z) => v <= W(z) + 1.2 && v > W(z)); } if (F === 2) { put(0, E, 3.2, 4, M.rust, (u, v, z) => v > W(z) + 0.4 && v <= W(z) + 1.4); for (const c of [3, 11.4]) { put(c, c + 2, 2.8, 4.4, M.dark, (u, v, z) => v > W(z) && v <= W(z) + 1.7); for (const h of [5.6, 6.6, 7.6]) put(c - 0.6, c + 2.2, h, h + 0.35, M.dark, (u, v, z) => v > W(z) + 0.6 && v <= W(z) + 1.5); } put(0, E, 15, 15.4, M.steel, (u, v) => v < 0.5); for (const c of [0.8, 4.4, 8, 11.6, 15.2]) { put(c - 0.25, c + 0.25, 14, 16.8, M.steel, (u, v) => v > 3.4 && v < 4); } put(0, E, 16.4, 16.9, M.steel, (u, v) => v > 3.4 && v < 4); }
    };
    dirs.forEach(run);
    if (straight && post) {   // ustun
      const [hx, hy] = mask === 10 ? [3.2, 6.8] : [6.8, 3.2]; m.fill(-8, 8, -8, 8, 0, 16.4, M.dark, (x, y, z) => { const c = z * 0.09; return Math.abs(x) <= hx + 1 - c && Math.abs(y) <= hy + 1 - c; }); m.fill(-8, 8, -8, 8, 2, 16.4, M.steel, (x, y, z) => { const c = z * 0.09; return Math.abs(x) <= (mask === 10 ? 2.2 : hx + 1.5 - c) && Math.abs(y) <= (mask === 10 ? hy + 1.5 - c : 2.2); });
      m.box(-hx - 0.8, hx + 0.8, -hy + 0.4, hy - 0.4, 16.4, 17.8, M.steel); if (mask === 10) m.box(-1.2, 1.2, -hy - 0.4, hy + 0.4, 9, 13, M.teamB); else m.box(-hx - 0.4, hx + 0.4, -1.2, 1.2, 9, 13, M.teamB); m.box(-1.8, 1.8, -1.8, 1.8, 17.8, 18.8, M.dark); m.box(-1.1, 1.1, -1.1, 1.1, 18.8, 20.2, M.lightB);
    } else if (!straight) bastion(m, mask);
    return { body: m, h: straight ? 16 : 22 };
  };
  let bastion = null;
  for (let k = 0; k < 16; k++) DEF['wall' + k] = () => wall(k);
  DEF.wall5p = () => wall(5, true); DEF.wall10p = () => wall(10, true);
  DEF.wall = () => wall(10, true);

  // ---------- eski modellarga qo'shimcha qismlar ----------
  const ADD = {
    hq(m, on) {
      pilY(m, 34, 2, 22, [-32, -25, -11, 3, 17, 28]); pilX(m, 30, 2, 22, [-32, -18, -4]); rail(m, -34, 30, -34, 34, 24); m.box(30, 45, 7, 31, 11, 13, M.team); doorX(m, 44, 19, 5, 8); for (const y of [9, 29]) m.box(44, 46, y - 1, y + 1, 2, 12, M.steel); lamp(m, 46, 5, 2, on);
      tube(m, 1.2, M.rust, [-28, 35.4, 3], [-28, 35.4, 20], [-14, 35.4, 20]); ladderY(m, 12, 34, 2, 26); m.box(-36, -35, -20, 0, 2, 20, M.steel); tube(m, 1, M.rust, [16, -24, 50], [30, -24, 56], [40, -24, 50]); m.box(34, 38, -26, -22, 36, 40, M.dark); m.box(12, 20, -28, -20, 24, 40, M.rust);
      m.cylZ(-18, 24, 3.4, 24, 33, M.steel); m.fill(-26, -10, 16, 32, 33, 41, M.white, (x, y, z) => { const r = Math.hypot(x + 18, y - 24); return r < 8 && Math.abs(z - 34 - r * r / 11) < 0.9; }); m.rod(-18, 24, 34, -18, 24, 41, 0.8, M.dark); m.sphere(-18, 24, 41, 1.2, lit(on, M.lightR)); ant(m, -22, -22, 54, 14);
    },
    power(m, on) {
      for (const cx of [-12, 12]) { m.fill(cx - 11, cx + 11, -21, 1, 21, 22.4, M.steel, (x, y) => { const r = Math.hypot(x - cx, y + 10); return r < 9.6 && r > 7; }); ladderY(m, cx, -1.4, 3, 34); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.box(cx + Math.cos(a) * 9.6 - 0.9, cx + Math.cos(a) * 9.6 + 0.9, -10 + Math.sin(a) * 9.6 - 0.9, -10 + Math.sin(a) * 9.6 + 0.9, 2, 6, M.steel); } }
      pilY(m, 26, 2, 15, [-25, 25]); pilX(m, 26, 2, 15, [6, 15, 24]); tube(m, 1.8, M.rust, [22, 6, 16], [22, 6, 20], [22, -4, 20], [18, -8, 14]); for (const x of [-22, -16]) { m.box(x - 2, x + 2, 27, 30.5, 2, 6, M.olive); for (const d of [-1, 1]) { m.cylZ(x + d, 28.6, 0.8, 6, 8.6, M.white); m.cylZ(x + d, 28.6, 1, 7, 7.6, M.dark); } } doorY(m, 14, 26.4, 1.8, 7); doorX(m, 26, 20, 2, 7); m.box(-2, 2, 26, 27.4, 6, 12, M.dark); rail(m, -26, 26, 4, 26, 16);
    },
    refinery(m, on) {
      for (const [x, y] of [[-26, 24], [-6, 26]]) { ladderY(m, x + 3, y + 8.4, 2, 26); m.cylZ(x, y, 9.4, 7, 8, M.dark); m.cylZ(x, y, 9.4, 22, 23, M.dark); m.cylZ(x, y, 2, 30, 32, M.steel); tube(m, 1.3, M.rust, [x, y, 31], [x, 14, 33], [x, 8, 28]); } tube(m, 1.6, M.rust, [-17, 24, 5], [-14, 26, 5]);
      pilX(m, 6, 2, 29, [-38, -12, 8]); pilY(m, 10, 2, 13, [-38, -16, 4]); for (const x of [16, 26, 36]) { m.box(x - 0.8, x + 0.8, -23, -21.6, 4, 17, M.steel); m.box(x - 0.8, x + 0.8, -14.4, -13, 4, 17, M.steel); } m.fill(13, 39, -20.6, -15.4, 18, 20, M.ore, (x, y, z) => z < 18.4 + H(Math.floor(x), Math.floor(y), 5) * 1.8); m.box(38, 46, -24, -12, 2, 8, M.steel); m.paint(40, 45, -22, -14, 7, 8, M.dark); m.cylZ(-30, -30, 3.6, 40, 42, M.rust); m.cylZ(-24, -32, 2.2, 34, 43, M.dark); rail(m, 12, 44, -38, 2, 4); lamp(m, 43, 5, 2, on);
    },
    barracks(m, on) {
      doorX(m, 26, -2, 4, 9); m.box(26, 31, -9, 5, 12, 13.2, M.team); for (const y of [-8.4, 4]) m.box(30, 30.8, y, y + 0.8, 2, 12, M.steel); pilY(m, 18, 2, 17, [-23, -10, 3, 20]); m.box(-24, 22, 18, 19, 2, 4, M.concrete); for (let i = 0; i < 6; i++) m.cylY(-18 + i * 7, 6.6, 1.6, 22, 26, M.khaki); m.box(9, 14, -14, -8, 20, 23.6, M.steel); m.box(9.6, 13.4, -13.4, -8.6, 23.6, 24.2, M.dark); m.box(-20, -8, 5, 11, 25, 26.6, M.dark); m.paint(-19, -9, 6, 10, 26, 26.6, M.lightB, (x) => ((x + 40) % 3.4) > 0.6); lamp(m, 28, 14, 2, on); ant(m, -14, -14, 26, 12);
    },
    factory(m, on) {
      for (const y of [-38, -27, -16, -5, 6, 17, 27]) m.box(42, 44, y - 1, y + 1, 2, 23, M.steel); for (const x of [-28.4, 27.4]) { m.box(x, x + 2, 30, 32.6, 2, 21, M.gold); m.paint(x, x + 2, 30, 32.6, 2, 21, M.dark, (a, y, z) => (z % 5) < 2.5); } m.box(-28.4, 29.4, 30, 32.6, 20, 23, M.gold); m.paint(-28.4, 29.4, 30, 32.6, 20, 23, M.dark, (x) => (((x + 60) % 5) < 2.5)); m.box(-8, 8, 30.4, 32, 25, 32, M.teamB);
      for (const y of [-32, -20, 14]) { m.cylZ(-14, y, 3, 40, 46, M.steel); m.cylZ(-14, y, 3.6, 46, 47.4, M.dark); } m.box(-39, -31, 43.6, 44.6, 11.6, 12.6, M.team); tube(m, 1.4, M.rust, [45.4, -36, 3], [45.4, -36, 17], [45.4, 22, 17]); doorX(m, 42.6, 24, 2, 7); lamp(m, -44, 45, 2, on);
    },
    radar(m, on) { pilY(m, 24, 2, 15, [-23, 9]); pilX(m, 10, 2, 15, [-22, 22]); rail(m, -24, 10, -24, 24, 18); doorX(m, 10, 19, 2, 8); m.box(14, 21, 15, 22, 2, 9, M.olive); m.paint(20.4, 21.4, 16, 21, 4, 8, M.dark, (x, y, z) => (z % 1.6) < 0.8); tube(m, 0.9, M.rust, [17, 15, 5], [17, 9, 5]); m.cylZ(-17, -14, 5, 18, 19, M.steel); m.fill(-23, -11, -20, -8, 19, 25, M.white, (x, y, z) => Math.hypot(x + 17, y + 14, z - 19) < 5.2); for (const [x, y] of [[14, -20], [22, -20]]) { m.cylZ(x, y, 1.4, 2, 22, M.steel); m.box(x - 1.4, x + 1.4, y - 1.4, y + 1.4, 22, 24, lit(on, M.lightR)); } },
    superradar(m, on) { pilY(m, 22, 2, 10, [-21, 21]); pilX(m, 22, 2, 10, [-20, -7, 7, 20]); m.paint(21, 23, -18, 18, 5, 8, M.glass, (x, y) => (((y + 40) % 6) < 4)); doorX(m, 22, 0, 2, 6); for (const [x, y] of [[-26, 10], [26, -26]]) { m.cylZ(x, y, 2.6, 2, 9, M.white); m.cylZ(x, y, 2.8, 5, 6, M.dark); } tube(m, 1, M.rust, [26, -26, 5], [26, -12, 5], [22, -12, 5]); rail(m, -22, 22, -22, 22, 12); },
    tech(m, on) { pilY(m, 26, 2, 16, [-25, -14, -3, 8, 19, 25]); pilX(m, 26, 2, 16, [-25, -14, -3, 8, 19]); doorX(m, 26.4, 14, 3, 9); m.box(26, 31, 9, 19, 12, 13, M.team); m.fill(-19, 15, -19, 15, 18, 20, M.steel, (x, y) => { const r = Math.hypot(x + 2, y + 2); return r < 16.6 && r > 14; }); for (const z of [23, 28]) m.paint(-18, 14, -18, 14, z, z + 0.9, M.steel, (x, y) => Math.hypot(x + 2, y + 2) > 8); m.cylZ(-2, -2, 2.4, 32, 35, M.steel); m.sphere(-2, -2, 36, 1.8, lit(on, M.lightB)); tube(m, 1, M.white, [19, -21, 22], [22, -10, 19], [22, 6, 19]); rail(m, -26, 26, -26, 26, 18); },
    orbital(m, on) { pilY(m, 26, 2, 10, [-25, -12, 0, 12, 25]); pilX(m, 26, 2, 10, [-25, -12, 0, 12]); m.paint(-22, 22, 25, 27, 4.6, 7.4, M.glass, (x) => (((x + 48) % 12) > 3 && ((x + 48) % 12) < 9)); doorX(m, 26.4, 19, 2.4, 6); for (const [x, y] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) { for (const z of [16, 20, 24]) m.cylZ(x, y, 3, z, z + 1, M.violet); tube(m, 1, M.dark, [x, y, 14], [x * 0.4, y * 0.4, 14]); } m.fill(-14, 14, -14, 14, 12, 14, M.dark, (x, y) => { const r = Math.hypot(x, y); return r < 13.4 && r > 10; }); m.fill(-9, 9, -9, 9, 24, 26, M.violet, (x, y) => { const r = Math.hypot(x, y); return r < 8.4; }); rail(m, -26, 26, -26, 26, 12); },
    forcegen(m, on) { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = Math.cos(a) * 20, y = Math.sin(a) * 20; for (const z of [8, 13, 18]) m.cylZ(x, y, 3.4, z, z + 1.4, M.dark); m.cylZ(x, y, 4, 2, 4.4, M.steel); tube(m, 1.1, M.rust, [x, y, 5], [x * 0.7, y * 0.7, 5], [x * 0.4, y * 0.4, 9]); m.rod(x, y, 23, x * 0.62, y * 0.62, 21, 0.9, M.steel); } m.fill(-11, 11, -11, 11, 19, 21, M.steel, (x, y) => { const r = Math.hypot(x, y); return r < 10.4 && r > 8.4; }); m.cylZ(0, 0, 8, 8, 9.6, M.steel); m.box(21, 28, 16, 24, 2, 9, M.olive); m.paint(27.4, 28.4, 17, 23, 4, 8, M.lightG, (x, y, z) => (y % 2) < 1 && (z % 2) < 1); },
    bazaar(m, on) { for (const [x, y] of [[-20, -20], [4, -20], [-20, 4]]) { m.box(x + 1, x + 15, y + 13.6, y + 14.6, 6, 7.4, M.gold); for (let i = 0; i < 4; i++) { const c = [M.gold, M.rust, M.ore, M.olive][i]; m.box(x + 1.5 + i * 3.5, x + 4 + i * 3.5, y + 8, y + 12, 7, 8.6, M.wood); m.fill(x + 1.5 + i * 3.5, x + 4 + i * 3.5, y + 8, y + 12, 8, 9.8, c, (X, Y, Z) => Z < 8.4 + H(Math.floor(X * 2), Math.floor(Y * 2), i) * 1.4); } m.paint(x - 1, x + 17, y - 1, y + 15, 7.5, 19, M.white, (X) => (((X + 40) % 5) < 2)); } for (const [x, y] of [[-10, 24], [-4, 26], [26, -2]]) { m.cylZ(x, y, 2.2, 2, 7, M.wood); m.cylZ(x, y, 2.4, 4, 5, M.dark); } m.box(-10.6, -7.4, 10.4, 13.6, 7, 8, M.gold); m.box(-0.6, 2.6, 10.4, 13.6, 7, 8, M.gold); m.rod(-9, 12, 8, -9, 12, 12, 0.7, M.dark); m.rod(1, 12, 8, 1, 12, 12, 0.7, M.dark); },
    workshop(m, on) { doorX(m, 4, -14, 4, 10); pilX(m, 4, 2, 10, [-26, -6]); for (const y of [-20, -12]) { m.cylZ(8, y, 2.4, 2, 3.6, M.tread); m.cylZ(8, y, 2.4, 3.8, 5.4, M.tread); m.cylZ(8, y, 1, 5, 5.8, M.steel); } m.cylZ(-20, -20, 1.8, 24, 32, M.dark); m.box(20, 28, -20, -12, 2, 7, M.rust); m.box(24, 28, -20, -12, 7, 10, M.rust); m.box(8, 10, -26, -24, 2, 10, M.steel);
      for (const x of [-27, -20, -13]) m.box(x, x + 1.2, 4, 5, 2, 20, M.dark); m.box(-28, 5, 4, 5.4, 18.6, 20, M.gold); m.paint(-28, 5, 4, 5.4, 18.6, 20, M.dark, (x) => ((x + 60) % 4) < 2); for (let z = 4; z < 16; z += 2) m.box(-12, 4, 4.4, 5.2, z, z + 0.6, M.steel); m.box(-26, -15, 4, 4.8, 9, 14, M.glass);
      m.box(4, 5, -26, -20, 8, 13, M.glass); m.box(4, 5.4, -2, 0, 2, 18, M.dark); m.box(4, 12, -20, -8, 13, 14, M.rust); for (const y of [-19.4, -8.8]) m.rod(4.6, y, 9, 11, y, 13, 0.6, M.steel);
      m.box(-27, -14, -20, -19, 23, 24, M.steel); for (let y = -26; y < 3; y += 4) m.slope(-28, 4, y, y + 0.8, 20, 27, 11, M.dark);
      m.box(8, 13, 9, 13, 3, 3.8, M.gold); m.box(21, 27, 21, 27, 3, 4, M.steel); m.box(22, 26, 22, 26, 4, 7.6, M.rust); m.cylX(21, 27, 24, 8.4, 1.4, M.dark); for (const x of [21, 26]) m.box(x, x + 1, 22, 26, 4, 5.4, M.dark); m.box(9, 14, 22, 27, 3, 6, M.gold); for (const z of [4, 5]) m.box(8.8, 14.2, 21.8, 27.2, z, z + 0.4, M.dark);
      m.box(-10, 2, 14, 16, 2, 8.4, M.wood); m.box(-10, 2, 14, 18, 7.6, 8.4, M.wood); for (let i = 0; i < 4; i++) m.box(-9 + i * 2.8, -7.4 + i * 2.8, 15, 17, 8.4, 9.8 + (i % 2), [M.rust, M.steel, M.gold, M.dark][i]); for (const [x, y] of [[-12, 24], [-7, 25]]) { m.cylZ(x, y, 2.2, 2, 3.7, M.tread); m.cylZ(x, y, 1, 2, 4, M.steel); } m.cylZ(-12, 24, 2.2, 3.9, 5.4, M.tread); },
    house(m) { m.box(-23, 23, 20, 21, 1.5, 3.4, M.concrete); m.box(22, 23, -20, 20, 1.5, 3.4, M.concrete); for (const x of [-18, -10, -2, 6, 14]) for (const z of [5, 15]) { m.box(x - 0.5, x + 6.5, 20, 21.2, z, z + 0.9, M.white); } m.box(22, 28, -4, 4, 9.4, 10.4, M.wood); m.box(27, 27.8, -3.6, -2.8, 1.5, 9.4, M.wood); m.box(27, 27.8, 2.8, 3.6, 1.5, 9.4, M.wood); m.box(22, 27, -3, 3, 1.5, 2.6, M.concrete); m.box(23.4, 23.8, 1.4, 2, 5, 5.8, M.gold); m.box(-13, -5, 5, 13, 43, 44.6, M.dark); m.cylZ(-10.6, 9, 1.1, 44, 46.4, M.rust); m.cylZ(-7.4, 9, 1.1, 44, 46, M.rust); m.paint(-12.4, -5.6, 5.6, 12.4, 41, 42, M.concrete);
      const rz = (y) => 26 + (22 - Math.abs(y)) * 0.62; for (const x of [2, 13]) { m.fill(x, x + 7, 6, 17, 28, 37, M.brick, (X, y, z) => z < 36 - Math.abs(X - x - 3.5) * 0.8 && z > rz(y) - 2); m.fill(x - 1, x + 8, 5, 18, 33, 38.4, M.roof, (X, y, z) => Math.abs(z - 37 + Math.abs(X - x - 3.5) * 0.8) < 0.8); m.box(x + 1.4, x + 5.6, 16.4, 17.5, 30.4, 34, M.glass); m.box(x + 0.8, x + 6.2, 16.6, 17.9, 29.6, 30.4, M.white); }
      m.box(-24, 24, 21.6, 23, 25, 26.2, M.steel); m.box(-24, 24, -23, -21.6, 25, 26.2, M.steel); for (const x of [-22.6, 21.4]) m.box(x, x + 1.2, 20.4, 21.6, 1.5, 25, M.steel); m.box(-24, 24, -0.8, 0.8, 39.4, 40.6, M.rust);
      for (const y of [-18, 18]) m.box(22, 22.8, y - 1.4, y + 1.4, 1.5, 26, M.concrete); m.box(22, 22.8, -20, 20, 13, 14.2, M.concrete); m.box(-22, 22, 20, 20.8, 13, 14.2, M.concrete); for (const y of [-15, -7, 1, 9]) for (const z of [5, 15]) if (z > 9 || Math.abs(y + 3) > 6) m.box(22, 23.2, y - 1.4, y + 5.6, z, z + 0.9, M.white);
      m.box(25.4, 26.6, 9, 15, 1.5, 3.6, M.wood); for (const y of [10, 13]) m.sphere(26, y + 0.6, 4.4, 1.4, M.olive); m.box(-20, -14, 23, 25.4, 1.5, 3.4, M.wood); for (let i = 0; i < 4; i++) m.sphere(-19 + i * 1.6, 24.2, 4, 1.1, i % 2 ? M.rust : M.olive); m.box(9, 13, 23, 25.6, 1.5, 4, M.wood); m.cylX(9, 13, 24.3, 4.6, 0.8, M.wood);
      if (TB.FINE) { m.rod(16, -8, 34, 16, -8, 45, 0.4, M.steel); for (const z of [41, 43, 44.6]) m.rod(16, -11 + (z - 41) * 0.4, z, 16, -5 - (z - 41) * 0.4, z, 0.3, M.steel); m.box(23, 24, 4.4, 5.2, 8, 9.6, M.lightY); }
      if (TB.FINE) for (let x = -27; x < 27; x += 3) { m.box(x, x + 1.6, 26.4, 27, 1.5, 5.4, M.wood); } if (TB.FINE) m.box(-27, 27, 26.5, 26.9, 3.4, 4.2, M.wood); },
    derrick(m) { rail(m, 7, 25, -25, -9, 12); ladderY(m, -15, -2.8, 2, 18); for (const z of [5, 9]) m.cylZ(-15, -14, 11.4, z, z + 1, M.dark); m.box(24, 25, -20, -14, 3, 9, M.dark); m.cylZ(-15, -14, 1.6, 19, 21, M.rust);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; m.box(-15 + Math.cos(a) * 11 - 0.5, -15 + Math.cos(a) * 11 + 0.5, -14 + Math.sin(a) * 11 - 0.5, -14 + Math.sin(a) * 11 + 0.5, 2, 18, M.steel); } m.fill(-26, -4, -25, -3, 18, 19.4, M.steel, (x, y) => { const r = Math.hypot(x + 15, y + 14); return r < 11 && r > 9.4; }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; m.rod(-15, -14, 19.2, -15 + Math.cos(a) * 9, -14 + Math.sin(a) * 9, 19.2, 0.5, M.steel); }
      for (const [x, y] of [[-15, 3], [-15, 9], [-9, 14]]) m.box(x - 2.2, x + 2.2, y - 2.2, y + 2.2, 2, 3, M.dark); m.cylZ(-15, 6, 1.9, 6.2, 7.2, M.gold); m.cylY(-15, 5, 2.3, 5.2, 6.8, M.steel); m.cylX(-1.6, 0, 14, 5, 2.3, M.steel); m.cylZ(-5.6, 14, 1.6, 6.2, 7.2, M.gold);
      for (const z of [9, 16]) { m.rod(5.6, 10, z, 12.4, 10, z, 0.7, M.steel); m.rod(5.6, 16, z, 12.4, 16, z, 0.7, M.steel); m.rod(5.4, 10, z, 5.4, 16, z, 0.7, M.steel); } m.rod(4.6, 17, 4, 12, 16, 16, 0.5, M.steel); m.rod(13.4, 17, 4, 6, 16, 16, 0.5, M.steel); m.box(6, 12, 10, 16, 25, 26.4, M.steel);
      m.box(-4.4, 1.4, 10, 11, 5, 10, M.dark); for (const z of [5.6, 7.2, 8.8]) m.box(-4, 1, 16.8, 17.6, z, z + 0.8, M.dark); m.cylZ(-1.6, 11, 0.8, 11, 15, M.rust); m.cylY(-1.5, 8, 2, 17, 18.2, M.steel);
      m.cylZ(23, 13, 1.7, 7, 12, M.steel); m.cylX(20, 26, 13, 9.4, 1, M.steel); m.cylZ(23, 13, 2.2, 8, 8.8, M.gold); m.cylX(26, 26.8, 13, 9.4, 1.8, M.gold);
      m.sbox(24, 29, 24, 29, 2, 2.8, M.wood); for (const [x, y] of [[25.4, 25.4], [28, 25.8], [26.4, 28]]) { m.cylZ(x, y, 1.3, 2.8, 6.4, M.rust); m.cylZ(x, y, 1.4, 4.2, 4.8, M.dark); } for (let i = 0; i < 4; i++) m.cylX(-4 + 0.01, 14, 23.4 + (i % 3) * 1.6, 2.8 + (i > 2 ? 1.4 : 0), 0.75, M.steel);
      if (TB.FINE) { for (const [x, y] of [[-29, 29], [-29, -29], [29, -29]]) m.box(x - 0.4, x + 0.4, y - 0.4, y + 0.4, 2, 6.6, M.steel); m.box(-29, 29, -29.2, -28.8, 5.6, 6.1, M.steel); m.box(-29.2, -28.8, -29, 29, 5.6, 6.1, M.steel); m.box(-29, 29, -29.2, -28.8, 3.8, 4.2, M.steel); m.box(-29.2, -28.8, -29, 29, 3.8, 4.2, M.steel); } },
    watchtower(m, on) { for (const y of [-5, 5]) m.box(9, 10, y - 0.4, y + 0.4, 42, 48, M.dark); for (const x of [-5, 0, 5]) m.box(x - 0.4, x + 0.4, 9, 10, 42, 48, M.dark); m.box(-10, 10, 9, 11, 40, 41.4, M.wood); m.box(9, 11, -10, 10, 40, 41.4, M.wood); ladderY(m, 0, 12, 2, 40);
      for (const s of [1, -1]) for (const t of [1, -1]) { m.box(s * 11 - 2.2, s * 11 + 2.2, t * 11 - 2.2, t * 11 + 2.2, 2, 4, M.concrete); m.box(s * 8.6 - 0.8, s * 8.6 + 0.8, t * 8.6 - 0.8, t * 8.6 + 0.8, 40, 50, M.wood); }
      for (const z of [15, 27]) { const r = 11 - (z - 2) / 9; for (const s of [1, -1]) { m.rod(-r, s * r, z, r, s * r, z, 0.7, M.steel); m.rod(s * r, -r, z, s * r, r, z, 0.7, M.steel); } }
      bags(m, 11.4, 0, 0, 0); for (let i = 0; i < 5; i++) { for (const z of [2, 3.6]) { m.fill(-11 + i * 4.4, -7 + i * 4.4, 12, 14.2, z, z + 1.8, M.khaki, (x, y, Z) => Math.abs(x + 9 - i * 4.4) + Math.abs(y - 13.1) * 0.6 < 2.5); } }
      m.sbox(-11, 11, 10.4, 11.2, 49.4, 50.4, M.dark); m.box(10.4, 11.2, -11, 11, 49.4, 50.4, M.dark); if (TB.FINE) { for (const x of [-11.6, 11]) for (const y of [-11.6, 11]) m.box(x, x + 0.6, y, y + 0.6, 40, 44, M.steel); m.box(-11.6, 11.6, 11.1, 11.6, 43.4, 44, M.steel); m.box(11.1, 11.6, -11.6, 11.6, 43.4, 44, M.steel); for (let x = -10; x < 11; x += 3) m.box(x, x + 0.4, 11.1, 11.5, 40, 44, M.steel); for (let y = -10; y < 11; y += 3) m.box(11.1, 11.5, y, y + 0.4, 40, 44, M.steel); }
      m.box(6, 10, -11, -7, 4 - 2, 7, M.olive); m.box(6, 10, -9.4, -8.6, 2, 7.4, M.dark); },
    geotherm(m) { ladderY(m, -13, -1.6, 4, 30); m.fill(-26, 0, -25, 1, 17, 18.4, M.steel, (x, y) => { const r = Math.hypot(x + 13, y + 12); return r < 11.6 && r > 9; }); pilX(m, 27, 2, 13, [-25, -15, -5]); doorY(m, 8, -4, 2, 7); for (const x of [8, 15, 22]) { m.cylZ(x, -15, 2.2, 15, 21, M.steel); m.cylZ(x, -15, 2.6, 21, 22, M.dark); } },
  };
  const tower = (fl) => (m) => { const top = 6 + fl * 14; for (let f = 0; f < fl; f++) { const z = 4 + f * 14; for (const x of [-15.5, -8.5, -1.5, 5.5, 12.5]) m.box(x - 1, x + 5, 18, 19.4, z + 0.8, z + 1.8, M.white); if (f && TB.FINE) for (const y of [-14, 0]) { m.box(20, 24, y, y + 6, z + 0.4, z + 1.2, M.concrete); for (let q = 0; q <= 6; q += 1.2) m.box(23.4, 23.8, y + q, y + q + 0.3, z + 1.2, z + 4, M.dark); m.box(23.3, 23.9, y, y + 6, z + 4, z + 4.5, M.dark); } } m.box(20, 26, -5, 5, 10, 11, M.concrete); m.fill(-21, 21, -19, 19, top + 2, top + 4, M.concrete, (x, y) => Math.abs(x) > 19.6 || Math.abs(y) > 17.6); m.rod(14, -10, top + 2, 14, -10, top + 12, 0.8, M.steel);
    for (const x of [-20, 18]) m.box(x, x + 2, 18, 19.2, 1.5, top, M.concrete); for (const y of [-18, 16]) m.box(20, 21.2, y, y + 2, 1.5, top, M.concrete); m.box(-20.6, 20.6, 18, 19, 1.5, 4, M.concrete); m.box(20, 21, -18.6, 18.6, 1.5, 4, M.concrete);
    for (let f = 0; f < fl; f++) { const z = 4 + f * 14; for (const y of [-13, -6, 1, 8]) if (f || Math.abs(y + 1) > 5) m.box(20, 21.4, y - 1, y + 5, z + 0.8, z + 1.8, M.white); for (const [x, on] of [[-9.6, f % 2], [4.4, 1 - f % 2]]) if (on) { m.box(x, x + 4.4, 18, 20.4, z - 1.8, z + 0.8, M.white); m.paint(x + 0.6, x + 3.2, 19.8, 20.6, z - 1.4, z + 0.4, M.dark); } if (f) for (const x of [-15.4, 5.6]) { m.box(x, x + 4, 19.4, 20.4, z + 1.8, z + 2.8, M.wood); for (let i = 0; i < 4; i++) m.sphere(x + 0.6 + i, 19.9, z + 3.2, 0.7, i % 2 ? M.rust : M.olive); } }
    m.box(-19, -17.8, 18, 19.4, 1.5, top + 2, M.steel); m.box(20.4, 21.6, -4.4, 4.4, 1.5, 10, M.dark); m.box(21, 21.8, -3.6, -0.3, 2.4, 9.4, M.glass); m.box(21, 21.8, 0.3, 3.6, 2.4, 9.4, M.glass); m.box(20, 25, -5, 5, 1.5, 2.4, M.concrete); for (const y of [-4.6, 3.8]) m.box(24.6, 25.4, y, y + 0.8, 2, 10, M.steel); m.box(25.2, 26.2, -5, 5, 10, 11.6, M.gold);
    m.box(-18, -11, -16, -8, top + 2, top + 8, M.brick); m.box(-18.6, -10.4, -16.6, -7.4, top + 8, top + 9, M.concrete); m.box(-11.2, -10.6, -13.6, -10.4, top + 2, top + 7, M.dark); m.box(23, 27, 10, 16, 1.5, 3, M.wood); for (const y of [11.4, 14.6]) m.sphere(25, y, 4, 1.5, M.olive); m.box(-14, -6, 22, 24, 1.5, 3, M.wood); m.box(-14, -6, 24, 24.6, 3, 5.4, M.wood); };
  ADD.house2 = tower(2); ADD.house3 = tower(3);

  // ---------- jamoa binolarining mayda jihozi (ADD dan keyin; DEF dagi binolarga ham, `<tur>T` — minora boshiga) ----------
  const F2 = () => TB.FINE === 2, X = Math.cos, Y = Math.sin;
  // Hovli: quduq qopqoqlari, suv panjarasi, burchak belgilari, chetida past ustunchalar
  const slab = (m, hx, hy, z, on, free = 6) => {
    const top = (x, y, r, mat) => m.paint(x - r, x + r, y - r, y + r, z - 0.6, z, mat, (a, b) => Math.hypot(a - x, b - y) < r); for (const [x, y] of [[hx - 9, hy - 14], [-hx + 14, hy - 5]]) { top(x, y, 2.2, M.steel); top(x, y, 1.6, M.dark); }
    m.paint(-hx + 20, hx - 16, hy - 3.6, hy - 2.4, z - 0.6, z, M.dark, (x) => ((x + 200) % 1.6) < 1); m.paint(hx - 3.6, hx - 2.4, -hy + 16, hy - 18, z - 0.6, z, M.dark, (x, y) => ((y + 200) % 1.6) < 1);
    for (const [x, y, a, b] of [[hx, hy, -1, -1], [-hx, hy, 1, -1], [hx, -hy, -1, 1]]) { m.paint(Math.min(x, x + a * free), Math.max(x, x + a * free), Math.min(y + b * 0.6, y + b * 1.6), Math.max(y + b * 0.6, y + b * 1.6), z - 0.6, z, M.gold); m.paint(Math.min(x + a * 0.6, x + a * 1.6), Math.max(x + a * 0.6, x + a * 1.6), Math.min(y, y + b * free), Math.max(y, y + b * free), z - 0.6, z, M.gold); }
    if (F2()) for (let u = -0.6; u < 0.7; u += 0.3) { m.cylZ(u * hx, hy - 1.2, 0.5, z, z + 2.2, M.steel); m.cylZ(u * hx, hy - 1.2, 0.55, z + 1.4, z + 1.8, lit(on, M.lightB)); m.cylZ(hx - 1.2, u * hy, 0.5, z, z + 2.2, M.steel); m.cylZ(hx - 1.2, u * hy, 0.55, z + 1.4, z + 1.8, lit(on, M.lightB)); }
  };
  // Devor belbog'i: ostki to'siq, yuqori karniz, orasida kabel quvuri va boltlar. wallY — old (y), wallX — yon (x) devor
  const wallY = (m, y, x0, x1, z0, z1) => { const b = z1 - z0 < 10 ? 1.2 : 2.4; m.box(x0, x1, y, y + 1.1, z0, z0 + b, M.dark); m.box(x0, x1, y, y + 0.9, z0 + b, z0 + b + 0.6, M.steel); m.box(x0, x1, y, y + 1, z1 - 2, z1 - 1, M.steel); if (F2()) { m.box(x0, x1, y, y + 0.7, z1 - 3.4, z1 - 3, M.dark); for (let x = x0 + 1; x < x1; x += 2.6) m.box(x, x + 0.5, y + 0.9, y + 1.3, z1 - 1.7, z1 - 1.2, M.white); } };
  const wallX = (m, x, y0, y1, z0, z1) => { const b = z1 - z0 < 10 ? 1.2 : 2.4; m.box(x, x + 1.1, y0, y1, z0, z0 + b, M.dark); m.box(x, x + 0.9, y0, y1, z0 + b, z0 + b + 0.6, M.steel); m.box(x, x + 1, y0, y1, z1 - 2, z1 - 1, M.steel); if (F2()) { m.box(x, x + 0.7, y0, y1, z1 - 3.4, z1 - 3, M.dark); for (let y = y0 + 1; y < y1; y += 2.6) m.box(x + 0.9, x + 1.3, y, y + 0.5, z1 - 1.7, z1 - 1.2, M.white); } };
  const vent = (m, x, y, z, a, b, h = 2) => { m.box(x - a, x + a, y - b, y + b, z, z + h, M.steel); m.box(x - a + 0.6, x + a - 0.6, y - b + 0.6, y + b - 0.6, z + h - 0.4, z + h, M.dark); for (let u = -a + 1; u < a - 0.6; u += 1.4) m.box(x + u, x + u + 0.6, y - b + 0.6, y + b - 0.6, z + h - 0.4, z + h + 0.2, M.white); };
  // Tom ventilyatori: xarita sprite'ida parragi yo'q, uni o'yin aylantirib chizadi (WorldView._draw_fans, joyi FANS orqali)
  const FANS = {}; let now = '';
  const fan = (m, x, y, z, R) => { const L = FANS[now] = FANS[now] || []; if (!L.some((q) => q[0] === x && q[1] === y)) L.push([x, y, z + 1.8, R * 0.9]); m.cylZ(x, y, R + 0.6, z, z + 1.8, M.steel); m.cylZ(x, y, R, z + 1.2, z + 1.8, M.dark); if (F2()) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.rod(x, y, z + 1.8, x + X(a) * R * 0.9, y + Y(a) * R * 0.9, z + 1.8, 0.45, M.white); } m.cylZ(x, y, R * 0.25, z + 1.4, z + 2.4, M.steel); };
  const boxes = (m, x, y, z, on) => { m.box(x - 3, x + 3, y - 1.6, y + 1.6, z, z + 5, M.steel); m.box(x - 2.6, x - 0.3, y + 1.4, y + 1.9, z + 0.6, z + 4.4, M.dark); m.box(x + 0.3, x + 2.6, y + 1.4, y + 1.9, z + 0.6, z + 4.4, M.dark); m.box(x - 0.9, x - 0.5, y + 1.8, y + 2.1, z + 2, z + 3, M.gold); m.box(x + 1, x + 1.8, y + 1.8, y + 2.1, z + 3, z + 3.7, lit(on, M.lightG)); m.box(x - 3.3, x + 3.3, y - 1.9, y + 1.9, z + 5, z + 5.6, M.dark); };   // elektr shkafi
  const crates = (m, x, y, z) => { for (const [a, b, c, q] of [[0, 0, 0, M.teamB], [4.6, 0.4, 0, M.steel], [1.8, 0.2, 3.2, M.dark]]) { m.box(x + a - 2, x + a + 2, y + b - 1.7, y + b + 1.7, z + c, z + c + 3, q); m.box(x + a - 2.2, x + a + 2.2, y + b - 1.9, y + b + 1.9, z + c + 2.2, z + c + 2.7, M.steel); m.box(x + a - 0.4, x + a + 0.4, y + b + 1.5, y + b + 2.1, z + c + 1.2, z + c + 2.4, M.gold); } };
  const mast = (m, x, y, z, h, on) => { m.cylZ(x, y, 0.8, z, z + h, M.steel); for (const u of [0.55, 0.75, 0.92]) m.box(x - 2.6 + u, x + 2.6 - u, y - 0.4, y + 0.4, z + h * u, z + h * u + 0.8, M.dark); m.sphere(x, y, z + h + 0.6, 0.9, lit(on, M.lightR)); };
  const stairsX = (m, x, y, w, z, n) => { for (let i = 0; i < n; i++) m.box(x + i * 1.4, x + (i + 1) * 1.4, y - w, y + w, z, z + (n - i) * 0.8, M.steel); };
  const ring = (n, f, o = 0) => { for (let i = 0; i < n; i++) { const a = (i + o) / n * TAU; f(X(a), Y(a), a, i); } };
  const PLUS = {
    hq(m, on) {
      slab(m, 47, 47, 2, on); wallY(m, 34, -34, 30, 2, 24); wallX(m, 30, -34, 7, 2, 24); const S = (x) => 36 - (x - 4) * 10 / 22;
      for (const y of [-14, 8]) { m.fill(9, 20, y, y + 10, 24, 37, M.steel, (x, b, z) => Math.abs(z - S(x) - 0.6) < 0.9); m.fill(10, 19, y + 1, y + 9, 24, 38, M.glass, (x, b, z) => Math.abs(z - S(x) - 1.2) < 0.8); m.fill(14, 15, y + 1, y + 9, 24, 38, M.steel, (x, b, z) => Math.abs(z - S(x) - 1.6) < 0.8); }
      vent(m, 3.4, -4, 35.6, 2.4, 4); vent(m, 3.4, 22, 35.6, 2.4, 3.4); m.box(31, 44.6, 6.4, 7, 9, 10.4, M.gold); m.box(44.6, 45.4, 11, 27, 11, 12, lit(on, M.lightB)); for (const y of [11.4, 26]) { m.box(44.4, 46.4, y - 0.8, y + 0.8, 2, 11, M.steel); } stairsX(m, 45, 19, 5, 2, 2);
      m.box(-28.6, -7.4, -28.6, -7.4, 48.8, 50, M.dark); rail(m, -28, -8, -28, -8, 54); mast(m, -12, -24, 54, 10, on); m.box(-25, -20, -13, -10, 54, 57, M.steel); m.box(-24.4, -20.6, -10.2, -9.6, 54.6, 56.4, M.dark); for (const y of [-22, -14]) m.box(-10, -9.2, y, y + 3, 38, 42, M.dark);
      m.cylX(-27, -14, 41, 5.6, 3, M.white); for (const x of [-25, -17]) { m.box(x, x + 1.6, 38.4, 43.6, 2, 5, M.dark); m.cylX(x, x + 1.4, 41, 5.6, 3.25, M.steel); } m.cylZ(-20.5, 41, 0.9, 8, 10, M.rust); tube(m, 0.8, M.rust, [-14, 41, 5], [-11, 41, 5], [-11, 36, 5]); boxes(m, -4, 37.4, 2, on); crates(m, 7, 41, 2); for (const x of [20, 25]) { m.box(x - 1.6, x + 1.6, 37.5, 42.5, 2, 4, M.concrete); m.paint(x - 1.7, x + 1.7, 37, 43, 3, 4.1, M.gold, (a, b) => ((b + 40) % 2) < 1); }
    },
    power(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 26, -26, 26, 2, 16); wallX(m, 26, 4, 26, 2, 16);
      for (const cx of [-12, 12]) { for (const z of [10, 28, 40]) m.fill(cx - 12, cx + 12, -22, 2, z, z + 1, M.dark, (x, y) => { const R = 10.5 - Y((z - 2) / 42 * Math.PI) * 2.8, d = Math.hypot(x - cx, y + 10); return d < R + 0.7 && d > R - 1; }); ring(14, (a, b) => m.rod(cx + a * 10.6, -10 + b * 10.6, 2, cx + a * 8.4, -10 + b * 8.4, 14, 0.5, M.steel)); if (F2()) { m.fill(cx - 11.5, cx + 11.5, -21.5, 1.5, 44, 46.4, M.steel, (x, y, z) => { const d = Math.hypot(x - cx, y + 10); return d < 11 && d > 10.4 && (z > 46 || (Math.atan2(y + 10, x - cx) / TAU * 24 + 24) % 1 < 0.2); }); } m.sphere(cx + 9.4, -10 + 3.4, 45.2, 0.9, lit(on, M.lightR)); }
      for (const y of [10, 14, 18]) m.box(-6.6, 6.6, y - 0.4, y + 0.4, 17, 21, M.dark); m.box(-5, 5, 9, 19, 22, 22.6, M.steel); for (const x of [-3, 0, 3]) { m.cylZ(x, 14, 0.9, 22, 25.6, M.white); m.cylZ(x, 14, 1.3, 23, 23.6, M.dark); m.cylZ(x, 14, 1.3, 24.4, 25, M.dark); } fan(m, 12, 20, 16, 2.6); fan(m, 12, 11, 16, 2.6);
      if (F2()) for (const x of [-3, 0, 3]) m.rod(x, 14, 25.6, x * 1.4, -1, 21, 0.25, M.dark); boxes(m, 6, 28.6, 2, on); m.box(-10, -4, 26.6, 27, 11.6, 12.4, lit(on, M.lightB));
    },
    refinery(m, on) {
      slab(m, 47, 47, 2, on); wallY(m, 10, -40, 6, 2, 30); wallX(m, 6, -40, 10, 2, 30);
      for (const [x, y] of [[-26, 24], [-6, 26]]) { ring(12, (a, b) => m.box(x + a * 9 - 0.4, x + a * 9 + 0.4, y + b * 9 - 0.4, y + b * 9 + 0.4, 2, 26, M.steel)); m.cylZ(x, y, 10, 2, 3.4, M.dark); if (F2()) m.fill(x - 10, x + 10, y - 10, y + 10, 26, 29, M.steel, (a, b, z) => { const d = Math.hypot(a - x, b - y); return d < 9.4 && d > 8.8 && (z > 28.4 || ((Math.atan2(b - y, a - x) / TAU * 18 + 18) % 1) < 0.18); }); m.box(x - 2, x + 2, y + 8.6, y + 9.8, 9, 12, M.white); m.box(x - 0.5, x + 0.5, y + 9.6, y + 10.2, 9.6, 11.4, lit(on, M.lightG)); }
      tube(m, 1, M.rust, [-34, 34, 4], [16, 36, 4], [22, 36, 4]); for (const x of [-30, -14, 2]) { m.box(x, x + 1.4, 32.6, 37, 2, 5.4, M.dark); m.cylZ(x + 5, 34.6, 1.7, 5, 5.7, M.gold); m.cylZ(x + 5, 34.6, 0.5, 4, 5.4, M.steel); } m.box(20, 28, 31, 40, 2, 8, M.steel); m.box(20, 28, 39.6, 40.4, 3, 7, M.dark); for (const x of [21, 23, 25]) m.box(x, x + 1, 40, 41, 3, 7, M.white); fan(m, 24, 35.6, 8, 3);
      for (let x = 13; x < 40; x += 4) { m.box(x, x + 0.8, -14.2, -13.2, 5, 17, M.dark); } m.box(12, 40, -13.8, -12.8, 9, 10, M.steel); for (const x of [14, 38]) m.cylY(x, 15.4, 2, -13.8, -12.4, M.steel); m.box(28, 34, 10, 26, 2, 2.6, M.dark); m.box(33, 41, 14, 24, 2, 9, M.concrete); m.box(32.4, 41.6, 13.4, 24.6, 9, 10.2, M.teamB); m.box(40.6, 41.6, 16, 22, 5, 8, M.glass); doorY(m, 37, 24, 1.6, 5.4); vent(m, -8, -30, 32, 3, 3, 2.4); m.box(-31.6, -28.4, -33.8, -26.2, 38, 39, M.steel);
    },
    barracks(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 18, -24, 22, 2, 18); m.box(26, 27, -24, -9, 2, 4.4, M.dark); m.box(26, 27, 5, 18, 2, 4.4, M.dark); for (const y of [-19, 11]) { m.box(26, 26.9, y - 3, y + 3, 7, 11, M.steel); m.box(26.3, 27.2, y - 2.4, y + 2.4, 7.6, 10.4, lit(on, M.glass)); }
      for (const x of [-19, -13, -7, -1, 5, 11, 17]) m.box(x - 1.4, x + 3.4, 18, 19.6, 12, 12.8, M.steel); m.box(31, 31.8, -8.4, 4.8, 11.8, 12.4, lit(on, M.lightB)); stairsX(m, 27, -2, 4, 2, 2); const R = (x) => 26 - (x + 24) * 8 / 46; for (const y of [-18, 12]) { m.fill(-10, 0, y - 3, y + 3, 16, 28, M.steel, (x, b, z) => Math.abs(z - R(x) - 0.5) < 0.9); m.fill(-9, -1, y - 2.2, y + 2.2, 16, 28, M.glass, (x, b, z) => Math.abs(z - R(x) - 1) < 0.8); }
      for (const y of [-22, -8, 4, 16]) m.fill(-24, 22, y, y + 0.9, 17, 28, M.dark, (x, b, z) => Math.abs(z - R(x) - 0.3) < 0.6); fan(m, 8, 4, 19.6, 2.4); m.box(-16.6, -13.4, -19.6, -19, 38.6, 41.4, M.white); crates(m, 25, 24, 2); m.box(28, 29.4, -22, -14, 2, 5, M.wood); for (const y of [-21, -18.4, -15.8]) m.box(27.6, 28.2, y, y + 0.7, 3, 9, M.dark); mast(m, 16, -18, 18, 10, on);
    },
    factory(m, on) {
      slab(m, 47, 47, 2, on); wallX(m, 42, -40, 30, 2, 22); const A = (x) => 22 + 22 * Math.sqrt(Math.max(0, 1 - (x / 42) ** 2));
      for (const y of [-34, -14, 6, 24]) for (const s of [1]) { m.fill(16, 30, y - 3, y + 3, 30, 46, M.steel, (x, b, z) => Math.abs(z - A(x) - 0.4) < 1.2); m.fill(17, 29, y - 2.2, y + 2.2, 30, 47, M.glass, (x, b, z) => Math.abs(z - A(x) - 1) < 1); for (const u of [21, 25]) m.fill(u, u + 0.7, y - 2.2, y + 2.2, 30, 47, M.steel, (x, b, z) => Math.abs(z - A(x) - 1.5) < 1); }
      m.box(-3, 3, -38, 28, 43.6, 45.2, M.steel); m.box(-2, 2, -37, 27, 45.2, 45.8, M.dark); if (F2()) rail(m, -3, 3, -38, 28, 45.2); m.fill(-42, 42, 30, 31, 22, 44, M.steel, (x, y, z) => { const d = Math.hypot(x / 42, (z - 22) / 22); return d < 1.01 && d > 0.95; }); for (const x of [-20, 16]) { m.box(x - 5, x + 5, 30, 31.2, 26, 32, M.steel); m.box(x - 4.2, x + 4.2, 30.6, 31.8, 26.8, 31.2, M.dark); for (let z = 27.4; z < 31; z += 1.4) m.box(x - 4.2, x + 4.2, 31, 32.2, z, z + 0.7, M.white); }
      for (const x of [-22, 0, 22]) { m.box(x - 1.6, x + 1.6, 32, 34.4, 23, 24, M.dark); m.box(x - 1.2, x + 1.2, 33, 34.4, 22, 23, lit(on)); } for (const x of [-10, 9]) m.paint(x, x + 1.2, 33, 47, 1.2, 2, M.gold, (a, y) => ((y + 40) % 4) < 2.4); m.box(30, 42, 44, 44.8, 4, 5, M.gold); vent(m, 36, 37, 10, 4, 4); boxes(m, -36, 46, 14 - 12, on); vent(m, -35, 37, 14, 3, 4); for (const s of [-26.6, 25.4]) for (const y of [36, 42]) { m.cylZ(s, y, 1, 2, 6, M.gold); m.cylZ(s, y, 1.1, 3.6, 4.6, M.dark); }
      m.box(44.4, 46.4, -30, -22, 2, 7, M.steel); m.box(46, 46.8, -29, -23, 3, 6, M.dark); crates(m, 16, 42, 2);
    },
    radar(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 24, -24, 10, 2, 16); wallX(m, 10, 13, 24, 2, 16); for (const z of [9, 15, 21, 27]) m.fill(3, 21, -9, 9, z, z + 0.9, M.dark, (x, y) => Math.max(Math.abs(x - 12), Math.abs(y)) < 8.6 - (z - 2) * 0.17 && Math.max(Math.abs(x - 12), Math.abs(y)) > 6.6 - (z - 2) * 0.17); m.box(8, 16, -4, 4, 29, 32, M.dark); if (F2()) rail(m, 6, 18, -6, 6, 29); ladderY(m, 12, 8.4, 2, 30);
      fan(m, -4, 16, 18, 2.8); vent(m, -16, 12, 18, 3, 3); mast(m, -20, 20, 18, 14, on); m.fill(14, 24, 14, 24, 9, 16, M.white, (x, y, z) => { const d = Math.hypot(x - 17.5, y - 18.5); return d < 4 && Math.abs(z - 11 - d * d / 7) < 0.8; }); m.sphere(17.5, 18.5, 13.4, 0.7, lit(on, M.lightB)); m.rod(17.5, 18.5, 9, 17.5, 18.5, 13, 0.5, M.dark); boxes(m, -8, 26.6, 2, on); if (F2()) for (const x of [14, 22]) m.rod(x, -20, 22, 12, -6, 28, 0.25, M.dark); for (const z of [8, 14]) for (const x of [14, 22]) m.cylZ(x, -20, 2, z, z + 1, M.dark); m.box(-14, 0, 24, 25.2, 12.6, 13.2, lit(on, M.lightB));
    },
    tech(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 26, -26, 26, 2, 18); wallX(m, 26, -26, 26, 2, 18); ring(16, (a, b) => { m.box(-2 + a * 15.6 - 0.6, -2 + a * 15.6 + 0.6, -2 + b * 15.6 - 0.6, -2 + b * 15.6 + 0.6, 18, 21.4, M.dark); });
      ring(4, (a, b, q, i) => { const x = -2 + a * 19, y = -2 + b * 19; m.cylZ(x, y, 1.8, 18, 21, M.dark); m.cylZ(x, y, 1.2, 21, 25, M.steel); m.cylZ(x, y, 1.8, 22, 22.8, M.violet); m.sphere(x, y, 25.8, 1.2, lit(on, M.lightB)); tube(m, 0.5, M.dark, [x, y, 19], [-2 + a * 15, -2 + b * 15, 19]); }, 0.5); vent(m, 20, 20, 18, 3, 3); fan(m, -20, 20, 18, 2.4); m.box(26, 31.6, 8.4, 19.6, 11.2, 12, M.steel); m.box(31, 31.8, 9, 19, 12, 12.6, lit(on, M.lightB)); for (const y of [9.4, 17.8]) m.box(30, 31, y, y + 0.8, 2, 12, M.steel); stairsX(m, 27.4, 14, 3.4, 2, 2); for (const x of [-19, 4]) { m.box(x, x + 5, 27, 28.6, 2, 6, M.steel); m.paint(x + 0.6, x + 4.4, 28, 29, 2.8, 5.2, M.dark, (a, y, z) => (z % 1) < 0.5); } boxes(m, 16, 28.6, 2, on);
    },
    orbital(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 26, -26, 26, 2, 10); wallX(m, 26, -26, 26, 2, 10); ring(12, (a, b) => { m.rod(a * 11, b * 11, 13, a * 7.6, b * 7.6, 24, 0.7, M.steel); }); ring(8, (a, b) => m.box(a * 12.4 - 0.7, a * 12.4 + 0.7, b * 12.4 - 0.7, b * 12.4 + 0.7, 13.4, 15.4, lit(on, M.lightB)));
      for (const [x, y] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) { m.box(x - 3.4, x + 3.4, y - 3.4, y + 3.4, 12, 13.4, M.dark); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.box(x + a * 2.8 - 0.5, x + a * 2.8 + 0.5, y + b * 2.8 - 0.5, y + b * 2.8 + 0.5, 13.4, 14.2, M.white); if (F2()) m.rod(x, y, 26, x * 0.45, y * 0.45, 22, 0.3, M.violet); } vent(m, 0, 20, 12, 4, 2.6); fan(m, 20, 0, 12, 2.6); vent(m, 12, 19, 12, 2, 2); boxes(m, -8, 28.6, 2, on); m.box(6, 14, 26.8, 27.6, 7.8, 8.6, lit(on, M.lightB)); m.box(27.6, 29.6, -16, -8, 2, 6, M.steel); m.box(29.4, 30, -15, -9, 3, 5, M.dark);
    },
    superradar(m, on) {
      slab(m, 31, 31, 2, on); wallY(m, 22, -22, 22, 2, 10); wallX(m, 22, -22, 22, 2, 10); for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { m.box(x - 3.6, x + 3.6, y - 3.6, y + 3.6, 12, 13, M.dark); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.cylZ(x + a * 2, y + b * 2, 0.6, 15, 16, M.white); } for (const z of [22, 32]) { const R = 12.6 - (z - 12) * 0.2; m.fill(-14, 14, -14, 14, z, z + 1.4, M.dark, (x, y) => { const d = Math.max(Math.abs(x), Math.abs(y)); return d < R + 1.6 && d > R - 0.6; }); if (F2()) rail(m, -R - 1.4, R + 1.4, -R - 1.4, R + 1.4, z + 1.2); }
      m.cylZ(0, 0, 2.2, 12, 42, M.dark); for (const z of [18, 26, 34]) m.cylZ(0, 0, 2.8, z, z + 1.4, M.violet); ladderY(m, 0, 11, 12, 40); if (F2()) rail(m, -7, 7, -7, 7, 44); vent(m, 18, 6, 12, 2.4, 2.4); mast(m, 19, 19, 12, 12, on); boxes(m, -12, 24.6, 2, on); crates(m, 2, 27, 2); if (F2()) for (const [a, b] of [[1, 1], [-1, 1], [1, -1]]) m.rod(a * 6, b * 6, 40, a * 27, b * 27, 2, 0.22, M.dark);
    },
    missile(m, on, c) {
      slab(m, 31, 31, 3, on); wallY(m, 28, 19, 28, 3, 13); for (let u = -20; u <= 20; u += 8) { m.box(u - 1, u + 1, 23, 24, 3, 7.4, M.steel); m.box(23, 24, u - 1, u + 1, 3, 7.4, M.steel); } for (const u of [-14, 0, 14]) { m.box(u - 1.4, u + 1.4, 23, 23.6, 4, 5.6, lit(on, M.lightR)); m.box(23, 23.6, u - 1.4, u + 1.4, 4, 5.6, lit(on, M.lightR)); }
      if (c > 0.99) { for (const s of [1, -1]) for (const x of [-9, 9]) { m.rod(x, s * 21, 8, x, s * 16, 16, 0.9, M.steel); m.rod(x, s * 21, 8, x, s * 18.6, 12, 1.4, M.dark); } for (const z of [16, 30]) m.paint(-6, 6, -6, 6, z, z + 1, M.gold); m.paint(-7, 7, -7, 7, 20, 25, M.dark, (x, y, z) => Math.abs(((Math.atan2(y, x) / TAU * 4) % 1 + 1) % 1 - 0.5) < 0.05); if (F2()) { m.rod(-17, 1.6, 34, -5, 1, 30, 0.4, M.dark); m.rod(-17, -1.6, 24, -5, -1, 18, 0.4, M.dark); ladderY(m, -18.5, 3, 8, 36); } m.box(-21, -16, -4, 4, 36, 37, M.steel); m.box(-19.4, -17.6, -1, 1, 37, 39.4, lit(on, M.lightR)); }
      for (let i = 0; i < 3; i++) { tube(m, 0.5, M.rust, [27, -24 + i * 6, 10], [27, -21 + i * 6, 11], [27, -18 + i * 6, 10]); m.cylZ(27, -24 + i * 6, 0.8, 10, 11, M.steel); } vent(m, 25.6, 21.4, 14.4, 1.6, 1.6, 1.4); boxes(m, -20, 27.4, 3, on); crates(m, -8, 27.6, 3);
    },
    forcegen(m, on) {
      slab(m, 31, 31, 2, on); const O = (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.44); m.paint(-19, 19, -19, 19, 7, 8, M.dark, (x, y) => { const d = O(x, y); return d < 16.6 && d > 15.6; }); m.fill(-19, 19, -19, 19, 3.4, 5, lit(on, M.lightB), (x, y) => { const d = O(x, y); return d < 18.4 && d > 17.4 && ((Math.atan2(y, x) / TAU * 24 + 24) % 1) < 0.5; });
      ring(8, (a, b) => { m.box(a * 12 - 1.2, a * 12 + 1.2, b * 12 - 1.2, b * 12 + 1.2, 8, 9.6, M.dark); m.box(a * 12 - 0.6, a * 12 + 0.6, b * 12 - 0.6, b * 12 + 0.6, 9.6, 10.4, lit(on, M.lightB)); m.rod(a * 10.4, b * 10.4, 9, a * 7, b * 7, 13, 0.6, M.steel); }, 0.5); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = X(a) * 20, y = Y(a) * 20; m.cylZ(x, y, 4.6, 2, 3, M.dark); for (let q = 0; q < 6; q++) m.cylZ(x + X(q * TAU / 6) * 3.8, y + Y(q * TAU / 6) * 3.8, 0.5, 3, 5, M.white); m.cylZ(x, y, 2.8, 22, 23, M.steel); }
      fan(m, 24.4, 20, 9, 2.4); boxes(m, -18, 27.6, 2, on); m.cylX(-8, 2, 27, 4.4, 2.2, M.white); for (const x of [-7, 0]) m.cylX(x, x + 1, 27, 4.4, 2.5, M.dark); tube(m, 0.6, M.rust, [2, 27, 4.4], [6, 27, 4.4], [6, 17, 4.4]);
    },
    bazaar(m, on) {
      slab(m, 31, 31, 2, on); for (const [x, y] of [[-20, -20], [4, -20], [-20, 4]]) { m.box(x, x + 16, y + 14, y + 15, 2, 3, M.dark); for (let i = 0; i < 4; i++) m.box(x + 0.6 + i * 4, x + 3.4 + i * 4, y + 14, y + 14.8, 3.4, 5.6, i % 2 ? M.steel : M.wood); m.box(x + 15, x + 17.4, y + 9, y + 13, 2, 5, M.wood); m.sphere(x + 16.2, y + 11, 5.4, 1.5, M.ore); m.rod(x + 1, y + 14.4, 11, x + 15, y + 14.4, 11, 0.3, M.dark); for (const u of [4, 8, 12]) { m.sphere(x + u, y + 14.4, 10, 0.9, lit(on)); } }
      m.box(-3, 5, 22, 30, 2, 3, M.dark); m.box(-2.4, 4.4, 22.6, 29.4, 3, 3.6, M.steel); m.rod(1, 22.4, 3, 1, 22.4, 9, 0.6, M.steel); m.box(-1.4, 3.4, 21.8, 22.8, 8, 11, M.dark); m.box(-0.8, 2.8, 22.6, 23.1, 8.8, 10.2, lit(on, M.lightG)); crates(m, 22, 24, 2); for (const [x, y] of [[14, 6], [18, 9], [10, 10]]) { m.sphere(x, y, 3, 1.8, M.ore); m.sphere(x + 1.4, y + 1, 2.6, 1.2, M.ore); } mast(m, -27, 27, 2, 14, on); m.box(-26.6, -22, 27, 27.8, 10, 13, M.teamB);
    },
    geotherm(m, on) {
      slab(m, 31, 31, 2, on); ring(12, (a, b) => m.rod(-13 + a * 13.6, -12 + b * 13.6, 2, -13 + a * 10.6, -12 + b * 10.6, 12, 0.7, M.steel)); for (const z of [12, 22, 31]) { const R = 9.5 + ((z - 22) / 9) ** 2; m.fill(-26, 0, -25, 1, z, z + 1, M.dark, (x, y) => { const d = Math.hypot(x + 13, y + 12); return d < R + 0.8 && d > R - 1; }); }
      if (F2()) m.fill(-26, 0, -25, 1, 34, 36.4, M.steel, (x, y, z) => { const d = Math.hypot(x + 13, y + 12); return d < 10.6 && d > 10 && (z > 36 || ((Math.atan2(y + 12, x + 13) / TAU * 24 + 24) % 1) < 0.2); }); fan(m, 22, -9, 13, 2); boxes(m, 12, 0, 2, on); crates(m, 20, 22, 2); m.box(27.6, 28.6, -22, -8, 11, 11.8, lit(on, M.lightB)); for (const [x, y] of [[-22, 24], [-14, 26]]) { m.cylZ(x, y, 2.4, 2, 9, M.white); m.cylZ(x, y, 2.6, 5, 6, M.dark); m.cylZ(x, y, 0.8, 9, 10.4, M.rust); } tube(m, 0.6, M.rust, [-22, 24, 10], [-14, 26, 10]);
    },
    airfield(m, on) {
      slab(m, 47, 31, 3, on); m.box(-30.6, -24.6, -12, -9, 3.6, 7, M.steel); m.box(-26.6, -24.2, -11.8, -9.2, 7, 9, M.teamB); m.box(-25, -24, -11.4, -9.6, 7.2, 8.6, M.glass); for (const x of [-29.4, -25.6]) m.cylY(x, 4, 1.2, -12.4, -8.6, M.tread); for (const y of [-27, 5]) { m.box(7.4, 10.6, y - 1.5, y + 1.5, 4.4, 5, M.steel); for (const q of [-0.8, 0.8]) { m.cylX(7.2, 10.4, y + q, 5.8, 0.6, M.white); m.cylX(10.4, 11, y + q, 5.8, 0.5, M.rust); } for (const q of [-1.5, 1.5]) m.cylY(9, 4, 0.8, y + q - 0.3, y + q + 0.3, M.tread); }
      wallY(m, -18, -45, -35, 3, 24); wallX(m, -35, -28, -18, 3, 24); m.box(-34.4, -33.6, -27, -19, 22.6, 23.4, lit(on, M.lightB)); for (const y of [5, 13, 21]) m.fill(-46, -32, y, y + 0.8, 3, 18, M.dark, (x, b, z) => Math.abs(Math.hypot((b - 13) / 13, (z - 3) / 13.6) - 1) < 0.07); vent(m, -43, 13, 16.4, 2, 2, 1.6); vent(m, -36, 13, 16.4, 2, 2, 1.6); for (const [x, y] of [[41, 29], [44.4, 29]]) { m.cylZ(x, y, 1.4, 3, 6.4, M.rust); m.cylZ(x, y, 1.5, 4.4, 5, M.dark); } fan(m, -37, -8.5, 7, 3);
    },
    shipyard(m, on) {
      for (const s of [1, -1]) for (let x = -26; x < 44; x += 5) m.box(x, x + 0.7, s * 38 - 1.6, s * 38 + 1.6, 6, 6.4, M.dark); m.box(-31, -30, -21, -19, 6, 27, M.gold); m.box(-31, -30, 19, 21, 6, 27, M.gold); for (const y of [-21, 19]) m.paint(-31, -29.4, y, y + 2, 6, 27, M.dark, (a, b, z) => (z % 4) < 2); m.box(-44, -31, -29, -28, 26, 28, M.steel); m.box(-44, -31, 28, 29.2, 6, 9, M.dark); m.box(-44, -31, 28, 29, 26, 27.2, M.steel); for (const x of [-42, -37]) { m.box(x, x + 3.6, 28, 29, 14, 20, M.steel); m.box(x + 0.5, x + 3.1, 28.4, 29.4, 14.6, 19.4, M.glass); }
      for (const y of [-14, 0, 14]) { m.cylZ(-37.5, y, 2.4, 35, 39, M.steel); m.cylZ(-37.5, y, 3, 39, 40, M.dark); } m.box(-30.4, -29.4, -22, 22, 28, 28.8, lit(on, M.lightB)); for (const s of [1, -1]) for (let x = -20; x < 44; x += 16) { m.fill(x - 2, x + 2, s > 0 ? 29 : -30.6, s > 0 ? 30.6 : -29, 0.6, 5, M.tread, (a, b, z) => { const d = Math.hypot(a - x, z - 2.8); return d < 2 && d > 0.9; }); }
      if (F2()) { m.box(X0 - 4.4, X0 + 4.4, -42, 42, 49, 49.4, 0); for (const d of [-3.6, 3.2]) { m.box(X0 + d, X0 + d + 0.4, -42, 42, 54, 54.4, M.steel); for (let y = -42; y < 42; y += 6) m.box(X0 + d, X0 + d + 0.4, y, y + 0.4, 51, 54, M.steel); } } boxes(m, 6, -42, 6, on); m.box(8, 12, 40, 44, 6, 10, M.steel); m.cylY(10, 11.4, 2, 40.4, 43.6, M.dark); m.cylY(10, 11.4, 1.5, 41, 43, M.rust); if (F2()) { m.box(14, 40, -12, 12, 1.6, 2.2, M.dark); m.fill(6, 40, -7, 7, 1.6, 6, M.steel, (x, y, z) => Math.abs(y) < 6 - Math.max(0, x - 28) * 0.5 && Math.abs(y) > 5 - Math.max(0, x - 28) * 0.5 || z < 2.6 && Math.abs(y) < 6 - Math.max(0, x - 28) * 0.5); for (let x = 9; x < 36; x += 4) m.fill(x, x + 0.8, -6, 6, 1.6, 7.4, M.rust, (a, y, z) => Math.abs(y) > 4.4 - Math.max(0, a - 28) * 0.5 && Math.abs(y) < 5.4 - Math.max(0, a - 28) * 0.5 || z < 3.2 && Math.abs(y) < 5); }
    },
    depot(m, on) {
      slab(m, 31, 31, 2, on); for (const x of [-25, 25]) for (const y of [-7, 25]) { for (const z of [8, 16]) m.box(x - 1.8, x + 1.8, y - 1.8, y + 1.8, z, z + 1, M.dark); m.box(x - 1.9, x + 1.9, y - 1.9, y + 1.9, 28, 31, M.dark); m.box(x - 0.8, x + 0.8, y + 1.4, y + 2, 21, 23, lit(on)); } if (F2()) for (const y of [5.4, 13.4]) { m.box(-26, 26, y - 0.2, y + 0.2, 34.6, 35, M.steel); for (let x = -26; x < 27; x += 4) m.box(x, x + 0.4, y - 0.2, y + 0.2, 32, 35, M.steel); }
      wallY(m, -13, -28, -26, 2, 15); m.box(-29, 11, -12.4, -11.4, 14, 15, lit(on, M.lightB)); fan(m, 5, -22, 17, 2.8); vent(m, -14, -21, 17, 3.4, 3); m.box(-20, -8, 15, 21, 3, 4, M.dark); for (const x of [-18, -11]) { m.box(x, x + 1.4, 15.4, 20.6, 4, 7, M.steel); } m.box(-19, -9, 16.6, 19.4, 7, 9, M.steel); m.box(-17, -13, 16.4, 19.6, 9, 11, M.teamB); m.cylX(-9, -4, 18, 9.6, 0.6, M.steel);
      m.box(13, 20, 17, 21, 3, 7, M.rust); for (const z of [4, 5.4]) m.box(13, 20, 20.6, 21.4, z, z + 0.8, M.steel); m.box(14, 15, 17.6, 18.4, 7, 10, M.dark); m.sphere(17.6, 19, 7.8, 1, M.gold); m.cylZ(26.5, 9, 1.4, 2, 9, M.rust); m.cylZ(23.6, 9, 1.4, 2, 9, M.white); tube(m, 0.4, M.dark, [25, 9, 9.4], [20, 11, 5], [14, 13, 3.4]);
    },
    // ---- himoya inshootlari ----
    turret(m, on) { ring(12, (a, b) => { m.box(a * 9.2 - 0.6, a * 9.2 + 0.6, b * 9.2 - 0.6, b * 9.2 + 0.6, 11.4, 12.2, M.dark); }); m.fill(-13, 13, -13, 13, 5.4, 6.2, M.teamB, (x, y, z) => { const d = Math.hypot(x, y); return d < 11 && d > 9; }); m.box(8, 11.6, -7.4, -4.6, 0, 5, M.steel); for (const s of [0.5, 1.15]) { const x = X(s) * 10.4, y = Y(s) * 10.4; m.box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, 8.8, 10, lit(1, M.lightB)); } },
    turretT(m) { m.sbox(-3.6, 1.6, 4.2, 5.4, 2, 2.8, M.steel); for (const x of [-3, -1.4, 0.2]) m.sbox(x, x + 0.7, 4.8, 5.6, 3.4, 4, M.white); m.box(-6.8, -5, -2.4, 2.4, 4.4, 5, M.steel); for (const y of [-1.6, 0, 1.6]) m.box(-7.4, -6.8, y - 0.4, y + 0.4, 2, 4, M.dark); tube(m, 0.4, M.gold, [-5, 3.4, 3], [-1, 4.8, 1.8], [3, 3.2, 2.4]); m.box(2.6, 4.6, -0.9, 0.9, 1.6, 3, M.dark); m.box(4.2, 5, 1, 1.6, 4.6, 5.2, M.lightB); },
    cannon(m) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = X(a), y = Y(a); if (i) m.box(x * 11.2 - 1, x * 11.2 + 1, y * 11.2 - 1, y * 11.2 + 1, 5.4, 7.2, M.dark); m.box(x * 11.4 - 0.5, x * 11.4 + 0.5, y * 11.4 - 0.5, y * 11.4 + 0.5, 7.6, 8.3, M.lightB); } ring(16, (a, b) => m.box(a * 8.6 - 0.45, a * 8.6 + 0.45, b * 8.6 - 0.45, b * 8.6 + 0.45, 9.6, 11, M.steel)); if (F2()) ring(16, (a, b) => m.cylZ(a * 13, b * 13, 0.4, 3.4, 4, M.white), 0.5); m.box(-6, -2, 11, 14, 3.4, 6.4, M.olive); m.box(-4.4, -3.6, 10.8, 14.2, 3.4, 6.8, M.dark); },
    cannonT(m) { m.sbox(-7, 0, 6.8, 8, 1.8, 2.8, M.steel); m.sbox(-7.4, -6.6, 6.4, 7.8, 4.8, 5.8, M.white); if (F2()) { for (const x of [-5, -2.4, 0.2, 2.8]) m.sbox(x, x + 0.5, 6.2, 6.9, 5.8, 6.3, M.white); m.sbox(-8, 4, 5.2, 5.6, 7.4, 7.9, M.steel); } m.box(8, 9.6, -4.2, 4.2, 2.4, 3.4, M.dark); m.box(8.6, 9.2, 2.2, 3.4, 4.6, 5.6, M.lightB); m.box(8.6, 9.2, -3.4, -2.2, 4.6, 5.6, M.lightB); m.box(-7.6, -5, -2, 2, 7.4, 8.4, M.dark); for (const y of [-1.4, 0, 1.4]) m.box(-7.4, -5.2, y - 0.3, y + 0.3, 8.2, 8.7, M.steel); m.rod(3, -1.8, 7.4, 10, -1.6, 6, 0.6, M.steel); m.rod(3, 1.8, 7.4, 10, 1.6, 6, 0.6, M.steel); if (F2()) for (const x of [15, 16.6, 18.2]) m.cylX(x, x + 0.6, 0, 4, 2, M.dark); },
    railgun(m) { ring(8, (a, b) => { m.box(a * 9.8 - 0.8, a * 9.8 + 0.8, b * 9.8 - 0.8, b * 9.8 + 0.8, 5, 8.4, M.dark); m.box(a * 10.4 - 0.4, a * 10.4 + 0.4, b * 10.4 - 0.4, b * 10.4 + 0.4, 6, 7.6, M.lightB); }); m.box(10, 13.6, -3.4, 3.4, 3.4, 6, M.steel); m.box(13.2, 14, -2.6, 2.6, 4, 5.4, M.dark); m.box(-3, 3, 10.4, 13.8, 3.4, 6, M.steel); m.box(-2.4, 2.4, 13.4, 14, 4, 5.4, M.dark); for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) m.cylZ(x, y, 1.7, 9.6, 10.2, M.steel); },
    railgunT(m) { m.sbox(-6.4, 0, 5.4, 6.8, 1.6, 2.6, M.steel); for (const s of [1, -1]) { tube(m, 0.45, M.violet, [-8, s * 3.6, 5], [-2, s * 5.4, 5.6], [4, s * 3, 5.8]); m.rod(8, s * 3.4, 2.2, 24, s * 2.6, 2.2, 0.4, M.steel); } m.box(4, 8, -1.2, 1.2, 5.6, 7, M.dark); m.box(4.6, 7.4, -0.6, 0.6, 7, 7.4, M.lightB); m.box(-7.6, -5.4, -2, 2, 6.4, 7.2, M.dark); if (F2()) { for (const y of [-1.4, -0.2, 1]) m.box(-7.4, -5.6, y, y + 0.5, 7.1, 7.5, M.steel); for (const x of [-5, -3, -1, 1]) m.sbox(x, x + 0.5, 5, 5.7, 5, 5.5, M.white); } },
    ironshield(m, on) { ring(12, (a, b) => m.cylZ(a * 11.6, b * 11.6, 0.6, 4, 4.8, M.white)); ring(10, (a, b) => m.box(a * 8.2 - 0.5, a * 8.2 + 0.5, b * 8.2 - 0.5, b * 8.2 + 0.5, 5.4, 6.4, M.dark)); boxes(m, 1, 11, 4, on); m.box(-12.6, -9, -9, -4, 4, 7, M.steel); for (const y of [-8, -6.6, -5.2]) m.cylX(-9.4, -6, y, 5, 0.6, M.white); },
    ironshieldT(m) { m.sbox(-2.4, 2.4, 7.2, 8, 2.4, 3.4, M.steel); for (const z of [4, 9.4]) for (const x of [-2.2, 1.6]) m.sbox(x, x + 0.7, 7.4, 8, z, z + 0.7, M.white); for (const s of [1, -1]) { m.rod(-4, s * 4, 3, 4, s * 4, 9, 0.8, M.steel); m.rod(-4, s * 4, 3, 0, s * 4, 6, 1.2, M.dark); m.rod(-6, s * 5.7, 4.6, 7, s * 5.7, 12.2, 0.6, M.steel); } m.box(1.5, 3.8, -1.6, 1.6, 2, 3.4, M.lightB); m.box(-1.6, 1.6, 7.6, 8.1, 5.4, 6.2, M.lightB); m.cylZ(-4, 0, 1.4, 12, 14.6, M.steel); m.box(-5, -3, -2, 2, 14.6, 16.4, M.dark); m.box(-3.2, -2.6, -1.4, 1.4, 15, 16, M.lightB); },
    flak(m, on) { ring(10, (a, b) => m.box(a * 6 - 0.5, a * 6 + 0.5, b * 6 - 0.5, b * 6 + 0.5, 3.4, 4.2, M.dark)); ring(8, (a, b) => { m.box(a * 9 - 0.6, a * 9 + 0.6, b * 9 - 0.6, b * 9 + 0.6, 2.2, 2.7, lit(1, M.lightB)); }, 0.5); for (let i = 0; i < 5; i++) m.cylX(-3 + i * 0.01, 0.6, 8 + (i % 3) * 0.9, 2.9 + (i > 2 ? 0.8 : 0), 0.4, M.gold); m.box(-6, -3.6, 7.4, 10.4, 2.4, 4.6, M.steel); if (F2()) for (const [x, y] of [[7, -7], [8, -5.4], [6, -8.4], [8.6, -6.6]]) m.cylX(x, x + 1.4, y, 2.7, 0.3, M.gold); },
    flakT(m) { for (const s of [1, -1]) { m.box(-1.6, 1.6, s * 5.3 - 0.4, s * 5.3 + 0.4, 2, 3, M.lightB); for (const z of [4.6, 8]) m.box(-1.8, -1.2, s * 5.4 - 0.4, s * 5.4 + 0.4, z, z + 0.6, M.white); m.rod(2, s * 2.2, 5, 9, s * 2.2, 10, 0.5, M.steel); if (F2()) for (const u of [0.55, 0.68, 0.8]) m.rod(14 * u, s * 2.2, 7 + 7 * u, 14 * u + 0.5, s * 2.2, 7.2 + 7 * u, 1.1, M.dark); m.fill(3, 4.4, s > 0 ? 3 : -5, s > 0 ? 5 : -3, 4, 5, M.dark); } m.box(-2, 1, -0.8, 0.8, 9, 11.4, M.steel); m.box(1, 1.6, -0.6, 0.6, 9.8, 11, M.lightB); m.cylY(-5, 9, 1.4, -1.4, 1.4, M.dark); m.box(3.8, 4.4, -6, 6, 5.4, 6, M.steel); },
    howitzer(m, on) { slab(m, 31, 31, 3, on); for (let u = -12; u <= 12; u += 6) { m.box(u - 0.6, u + 0.6, 15, 16, 3.4, 9.6, M.steel); m.box(u - 0.6, u + 0.6, -16, -15, 3.4, 9.6, M.steel); m.box(-16, -15, u - 0.6, u + 0.6, 3.4, 9.6, M.steel); } ring(12, (a, b) => m.box(a * 9.6 - 0.8, a * 9.6 + 0.8, b * 9.6 - 0.8, b * 9.6 + 0.8, 3.5, 4.1, M.gold)); for (let i = 0; i < 5; i++) { m.cylZ(-13 + i * 1.9, -12.6, 0.8, 3.6, 7.4, M.dark); m.cylZ(-13 + i * 1.9, -12.6, 0.6, 7.4, 8.8, M.gold); } m.box(-14, -10, 8, 13, 3.6, 7, M.steel); m.box(-13.4, -10.6, 12.6, 13.4, 4.2, 6.4, lit(on, M.lightG)); m.box(17.6, 21, 17.6, 21, 9.6, 13, M.steel); m.box(17.2, 21.4, 17.2, 21.4, 13, 13.8, M.teamB); m.box(20.6, 21.4, 18.2, 20.4, 10.8, 12.4, M.glass); m.paint(-24, 24, -24, 24, 5.6, 6.6, M.teamB, (x, y) => Math.max(Math.abs(x), Math.abs(y)) > 21 && Math.max(Math.abs(x), Math.abs(y)) < 23); },
    howitzerT(m) { for (const s of [1, -1]) { m.rod(-6, s * 4.6, 3, 5, s * 3, 9, 1, M.steel); m.box(-3, 3, s * 7.8 - 0.4, s * 7.8 + 0.4, 3, 4, M.lightB); for (const x of [-4, 3.4]) for (const z of [2.4, 10]) m.box(x, x + 0.8, s * 8 - 0.4, s * 8 + 0.4, z, z + 0.8, M.white); m.box(6.8, 7.6, s * 6 - 1, s * 6 + 1, 8, 9, M.dark); } const q = (u) => [u * 0.93, 0, 9 + u * 0.36]; for (const u of [17, 20, 23]) m.rod(...q(u), ...q(u + 0.6), 2.2, M.dark); m.box(-10, -6, 3, 6, 2, 5.4, M.steel); m.cylY(-8, 6.6, 1.6, 7, 8, M.gold); m.box(-4, -1, -1.2, 1.2, 11.6, 14, M.dark); m.box(-1.2, -0.6, -0.8, 0.8, 12.2, 13.4, M.lightB); },
    seafort(m, on) { slab(m, 31, 31, 2, on); ring(16, (a, b, q, i) => { m.box(a * 24.6 - 1, a * 24.6 + 1, b * 24.6 - 1, b * 24.6 + 1, 6, 12, i % 2 ? M.steel : M.dark); }); ring(16, (a, b) => m.box(a * 23.4 - 0.7, a * 23.4 + 0.7, b * 23.4 - 0.7, b * 23.4 + 0.7, 13.2, 14, lit(on, M.lightB)), 0.5); ring(20, (a, b) => m.cylZ(a * 13.2, b * 13.2, 0.6, 17.4, 18.4, M.dark)); for (const [x, y] of [[-27, 27], [27, 27], [27, -27]]) { m.cylZ(x, y, 2, 2, 5, M.dark); m.cylZ(x, y, 2.6, 5, 6, M.steel); } m.box(-4, 4, 24.6, 28, 2, 5, M.steel); m.box(-4, 4, 28, 30, 2, 3.4, M.steel); m.box(-18, -15, 14, 17, 16, 19, M.steel); for (const y of [-6, 6]) { m.box(24, 27.6, y - 2.6, y + 2.6, 2, 6, M.steel); m.box(27.2, 28, y - 2, y + 2, 3, 5, M.dark); } },
    seafortT(m) { m.sbox(-10, 2, 9.6, 11.4, 2.4, 3.6, M.steel); for (const x of [-8, -5, -2, 1]) m.sbox(x, x + 0.8, 9.4, 10.4, 7, 7.8, M.white); vent(m, -9, -3, 9.6, 2, 3, 1.2); m.box(12.4, 13.4, -1, 1, 6, 8, M.lightB); for (const y of [-3.6, 3.6]) { m.box(12, 15, y - 2.6, y + 2.6, 2.8, 8, M.dark); for (const x of [18, 20, 22]) m.cylX(x, x + 0.7, y, 5.4, 2.3, M.steel); m.rod(6, y, 9, 15, y, 7.8, 0.7, M.steel); } for (const y of [-5, 0, 5]) m.box(-17, -16.4, y - 1.4, y + 1.4, 3.6, 6.8, M.steel); m.cylZ(5, 3.4, 1.8, 8.6, 10, M.steel); m.box(3, 5, -2, 1, 9, 10.4, M.dark); m.box(5, 5.5, -1.6, 0.6, 9.3, 10.1, M.lightB); },
    vortex(m, on) { ring(16, (a, b) => { m.cylZ(a * 14, b * 14, 0.6, 2.6, 3.4, M.white); }, 0.5); ring(8, (a, b) => { m.rod(a * 10.6, b * 10.6, 4, a * 6, b * 6, 12.4, 0.7, M.dark); m.box(a * 12.2 - 0.9, a * 12.2 + 0.9, b * 12.2 - 0.9, b * 12.2 + 0.9, 3.4, 4.6, lit(on, M.fire)); }); m.fill(-13, 13, -13, 13, 22.8, 24.8, M.dark, (x, y) => { const d = Math.hypot(x, y); return d < 12.2 && d > 11.2; }); ring(16, (a, b, q, i) => m.box(a * 10.6 - 0.6, a * 10.6 + 0.6, b * 10.6 - 0.6, b * 10.6 + 0.6, 24, 24.7, i % 2 ? lit(on, M.fire) : M.dark)); for (const z of [15.6, 19]) m.fill(-12, 12, -12, 12, z, z + 0.8, M.steel, (x, y) => { const d = Math.hypot(x, y), R = 4.6 + ((z - 13) / 10) ** 1.5 * 6.4; return d < R + 0.9 && d > R - 0.6; }); for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, x = X(a), y = Y(a); tube(m, 0.5, M.rust, [x * 15, y * 15, 5], [x * 14.6, y * 14.6, 13], [x * 11.8, y * 11.8, 21]); m.cylZ(x * 13.2, y * 13.2, 1.6, 8, 9, M.dark); } },
  };
  // Bir katakli himoya inshooti ham o'z katagini to'liq egallab tursin: sakkiz qirrali tagining ostida to'rtburchak maydoncha, burchaklarida yo'l to'sig'i va jihoz
  const plinth = (m) => {
    m.box(-15.5, 15.5, -15.5, 15.5, 0, 1.6, M.concrete); m.paint(-15.5, 15.5, -15.5, 15.5, 0.8, 1.6, M.steel, (x, y) => Math.max(Math.abs(x), Math.abs(y)) > 14.4); m.paint(-14.4, 14.4, -14.4, 14.4, 0.8, 1.6, M.gold, (x, y) => { const d = 30 - Math.abs(x) - Math.abs(y); return d > 5.4 && d < 6.6; });
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.box(a * 13.4 - 1, a * 13.4 + 1, b * 13.4 - 1, b * 13.4 + 1, 1.6, 3.6, M.dark); m.box(a * 13.4 - 0.6, a * 13.4 + 0.6, b * 13.4 - 0.6, b * 13.4 + 0.6, 3.6, 4.4, M.lightB); }
  };
  // ---------- mayda jihoz: modelning haqiqiy yuzasini topib o'rnatadi, shuning uchun qiya zirhda ham havoda qolmaydi ----------
  const at3 = (m, x, y, z) => { const k = m.k || 1; return m.get(Math.floor(x / k + m.ox), Math.floor(y / k + m.oy), Math.floor(z / k)); };
  const sideOf = (m, q, u, z, s, lim) => { for (let v = lim; v > 1; v -= 0.25) if (q ? at3(m, s * v, u, z) : at3(m, u, s * v, z)) return s * v; return null; };   // q: 1 — x yuzasi, 0 — y yuzasi
  const topOf = (m, x, y, z1) => { for (let z = z1; z > 0; z -= 0.25) if (at3(m, x, y, z)) return z + 0.25; return 0; };
  const cube = (m, x, y, z, e, mat) => m.box(x - e, x + e, y - e, y + e, z - e, z + e, mat);
  const rivets = (m, q, s, u0, u1, du, z, lim, e, mat = M.white) => { for (let u = u0; u <= u1; u += du) { const v = sideOf(m, q, u, z, s, lim); if (v !== null) cube(m, q ? v : u, q ? u : v, z, e, mat); } };
  const rungs = (m, q, s, u, z0, z1, lim) => { for (let z = z0; z < z1; z += 1.5) { const v = sideOf(m, q, u, z, s, lim); if (v === null) continue; const w = v + s * 0.5; q ? m.box(w - 0.35, w + 0.35, u - 1.3, u + 1.3, z, z + 0.45, M.white) : m.box(u - 1.3, u + 1.3, w - 0.35, w + 0.35, z, z + 0.45, M.white); } for (const d of [-1.3, 1.3]) for (let z = z0; z < z1; z += 0.4) { const v = sideOf(m, q, u, z, s, lim); if (v !== null) cube(m, q ? v + s * 0.5 : u + d, q ? u + d : v + s * 0.5, z, 0.3, M.steel); } };
  // minora jihozi: yon parchinlar, chok, tutqich, tutun otgich, qutilar; tomida lyuk, panjara, kabel
  const gearT = (m, x0, x1, z0, z1, lim) => {
    const F2 = TB.FINE === 2, L = x1 - x0;
    for (const s of [1, -1]) {
      if (F2) { for (const f of [0.34, 0.7]) { const x = x0 + L * f; for (let z = z0; z < z1; z += 0.25) { const v = sideOf(m, 0, x, z, s, lim); if (v !== null) m.box(x - 0.18, x + 0.18, v - 0.35, v + 0.35, z, z + 0.25, M.dark); } } rivets(m, 0, s, x0 + L * 0.12, x0 + L * 0.8, L * 0.085, z1 - 1, lim, 0.24); rivets(m, 0, s, x0 + L * 0.12, x0 + L * 0.8, L * 0.085, z0 + 1, lim, 0.24);
        const xa = x0 + L * 0.4, xb = x0 + L * 0.62, zc = z0 + (z1 - z0) * 0.62, va = sideOf(m, 0, xa, zc, s, lim), vb = sideOf(m, 0, xb, zc, s, lim); if (va !== null && vb !== null) { m.rod(xa, va + s * 0.8, zc, xb, vb + s * 0.8, zc, 0.24, M.white); m.rod(xa, va, zc, xa, va + s * 0.8, zc, 0.24, M.white); m.rod(xb, vb, zc, xb, vb + s * 0.8, zc, 0.24, M.white); } }
      const xs = x0 + L * 0.78, zs = z0 + (z1 - z0) * 0.72, vs = sideOf(m, 0, xs, zs, s, lim); if (vs !== null) for (let i = 0; i < 3; i++) { const x = xs - i * 1.5; m.rod(x, vs, zs, x + 1, vs + s * 1.5, zs + 1.1, 0.6, M.dark); if (F2) cube(m, x + 1.2, vs + s * 1.8, zs + 1.3, 0.3, M.lightR); }   // tutun otgichlar
      const xk = x0 + L * 0.16, vk = sideOf(m, 0, xk, z0 + 1.4, s, lim); if (vk !== null) { m.box(xk - 1.5, xk + 1.5, vk - 0.4, vk + 1.3 * (s > 0) + 0.4 * (s < 0), z0 + 0.5, z0 + 2.6, M.khaki); if (F2) for (const d of [-0.8, 0.8]) m.box(xk + d - 0.2, xk + d + 0.2, vk - 1.5, vk + 1.5, z0 + 0.4, z0 + 2.8, M.dark); }
    }
    if (!F2) return; for (const [f, y] of [[0.2, -2], [0.2, 0], [0.2, 2]]) { const x = x0 + L * f, z = topOf(m, x, y, z1 + 1); if (z) for (let i = 0; i < 3; i++) m.box(x + i * 0.8 - 0.2, x + i * 0.8 + 0.2, y - 0.7, y + 0.7, z - 0.3, z + 0.25, M.dark); }
    for (let f = 0.2; f < 0.66; f += 0.06) for (const y of [-lim * 0.36, lim * 0.36]) { const x = x0 + L * f, z = topOf(m, x, y, z1 + 0.6); if (z > z1 - 1.5) cube(m, x, y, z, 0.24, M.white); }
  };

  // ---------- himoya inshootlari: sakkiz qirrali zirhli bunker, old yuzalarida och plitalar, jamoa rangi va havorang tirqish ----------
  // side8 — sakkiz qirraning biriga (a burchak) yopishgan plita; r(z) — qirra masofasi
  const side8 = (m, a, r, hw, z0, z1, d0, d1, mat, fn) => { const c = Math.cos(a), s = Math.sin(a), R = Math.max(r(z0), r(z1)) + d1 + 2; m.fill(-R - 2, R + 2, -R - 2, R + 2, z0, z1, mat, (x, y, z) => { const u = y * c - x * s, v = x * c + y * s, q = r(z); return Math.abs(u) <= hw && v <= q + d1 && v > q + d0 && (!fn || fn(u, z)); }); };
  const bunker = (m, R0, R1, z0, z1, on, o = {}) => {
    const r = (z) => R0 + (R1 - R0) * Math.max(0, z - z0) / (z1 - z0), h = z1 - z0, k = o.k || 1; oct(m, R0 + 0.6 * k, z0, z0 + 1.6 * k, M.dark); oct(m, R0, z0, z1, M.dark, R1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, hw = R0 * 0.34, ax = i % 2 === 0; side8(m, a, r, hw, z0 + k, z1, -1.6 * k, 0.7 * k, M.steel, (u, z) => Math.abs(u) <= hw - Math.max(0, (z - z0) / h - 0.5) * hw * 0.3);
      if (ax) { side8(m, a, r, hw * 0.72, z0 + h * 0.44, z0 + h * 0.72, 0, 1.1 * k, M.dark); side8(m, a, r, hw * 0.56, z0 + h * 0.52, z0 + h * 0.64, 0.4, 1.5 * k, lit(on, M.lightB)); side8(m, a, r, hw * 0.8, z0 + h * 0.12, z0 + h * 0.3, 0, 1.1 * k, M.concrete); }
      else { side8(m, a, r, hw * 0.74, z0 + h * 0.3, z0 + h * 0.86, 0, 1.3 * k, M.teamB); if (TB.FINE) side8(m, a, r, hw * 0.4, z0 + h * 0.5, z0 + h * 0.62, 0.6, 1.7 * k, M.white); } }
    oct(m, R1 + 0.9 * k, z1 - 0.2, z1 + 1.1 * k, M.steel); oct(m, R1 - 1.6 * k, z1 + 0.6 * k, z1 + 1.2 * k, M.dark); if (TB.FINE) for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; m.box(Math.cos(a) * R1 * 0.96 - 0.35 * k, Math.cos(a) * R1 * 0.96 + 0.35 * k, Math.sin(a) * R1 * 0.96 - 0.35 * k, Math.sin(a) * R1 * 0.96 + 0.35 * k, z1 + k, z1 + 1.6 * k, M.white); }
    if (TB.FINE !== 2 || h < 5) return; const e = 0.26 * k;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = Math.cos(a), t = Math.sin(a), hw = R0 * 0.34, dot = (u, z, d, w, zz, mat) => side8(m, a, r, 99, z - zz, z + zz, 0.2, d, mat, (q) => Math.abs(q - u) <= w);
      for (const u of [-hw * 0.86, hw * 0.86]) for (const f of [0.2, 0.42]) dot(u, z0 + h * f, 1.2 * k, e, e, M.white);
      if (i % 2) { dot(0, z0 + h * 0.22, 1.1 * k, hw * 0.6, 0.2 * k, M.dark); for (const u of [-hw * 0.6, hw * 0.6]) dot(u, z0 + h * 0.76, 1.7 * k, e, e, M.white); side8(m, a, r, hw * 0.5, z0 + h * 0.36, z0 + h * 0.42, 0.6, 1.6 * k, M.gold, (u) => (((u * 2) % 2) + 2) % 2 < 1); }
      else { for (const u of [-1, 0, 1]) dot(u * hw * 0.36, z0 + h * 0.21, 1.5 * k, 0.24 * k, h * 0.07, M.dark); side8(m, a, r, hw * 0.8, z0 + h * 0.74, z0 + h * 0.8, 0, 1.7 * k, M.steel); dot(hw * 0.5, z0 + h * 0.88, 1.6 * k, 0.5 * k, 0.4 * k, i === 2 ? M.lightR : M.lightY); }
      const b = a + TAU / 16, x = Math.cos(b) * (r(z0) * 1.06), y = Math.sin(b) * (r(z0) * 1.06), X1 = Math.cos(b) * (R1 * 1.06), Y1 = Math.sin(b) * (R1 * 1.06); m.rod(x, y, z0 + 0.6, X1, Y1, z1, 0.34 * k, i % 3 ? M.steel : M.rust); m.sphere((x + X1) / 2, (y + Y1) / 2, (z0 + z1) / 2, 0.6 * k, M.dark); }
  };
  // zirhli kallak: past, ponasimon tumshuqli; ikki yonida jamoa rangli plita, orqasida quti
  const prow = (m, a, b, w, z0, z1) => { const f = (d) => (x, y, z) => { const t = (z - z0) / (z1 - z0), Y = Math.abs(y); return Y <= w - d - t * w * 0.26 && x >= a + d + t * 1.4 && x <= b - d - Math.max(0, Y - w * 0.3) * 0.9 - Math.abs(t - 0.3) * (b - a) * 0.26; }; m.fill(a, b, -w, w, z0, z1, M.steel, f(0)); m.paint(a, b, -w, w, z0, z0 + (z1 - z0) * 0.16, M.dark, f(-1)); m.paint(a, b, -w - 1, w + 1, z0 + (z1 - z0) * 0.24, z1 - (z1 - z0) * 0.14, M.teamB, (x, y, z) => { const t = (z - z0) / (z1 - z0); return Math.abs(y) > w - t * w * 0.26 - 1.2 && x > a + (b - a) * 0.2 && x < a + (b - a) * 0.72; }); m.paint(a, b, -w * 0.34, w * 0.34, z1 - 1, z1, M.teamB, (x) => x < a + (b - a) * 0.66 && x > a + (b - a) * 0.3); gearT(m, a, b, z0, z1, w + 1); };
  const optic = (m, x, y, z, k = 1) => { m.cylZ(x, y, 0.8 * k, z, z + 1.6 * k, M.dark); m.box(x - 1.5 * k, x + 1.5 * k, y - 1.5 * k, y + 1.5 * k, z + 1.4 * k, z + 3.8 * k, M.dark); m.box(x + 1.4 * k, x + 2 * k, y - k, y + k, z + 1.9 * k, z + 3.3 * k, M.lightB); };
  const barrel = (m, a, b, y, z, r) => { m.cylX(a, b, y, z, r, M.steel); m.cylX(a, a + (b - a) * 0.34, y, z, r * 1.5, M.dark); m.cylX(a + (b - a) * 0.34, a + (b - a) * 0.4, y, z, r * 1.7, M.white); m.box(b - 3.6 * Math.min(1, r), b, y - r * 1.6, y + r * 1.6, z - r * 1.2, z + r * 1.2, M.dark); m.box(b - 2.2 * Math.min(1, r), b - 1.4 * Math.min(1, r), y - r * 1.7, y + r * 1.7, z - r * 0.7, z + r * 0.7, M.white); };
  Object.assign(DEF, {
    turret(on = 1) { const m = VX.model(34, 34, 24); bunker(m, 13.6, 10.6, 1.6, 12.4, on); m.cylZ(0, 0, 7, 13, 14.4, M.dark); return { body: m, h: 22, turretM: DEF.turretT(), pivot: [0, 0, 14] }; },
    turretT() {   // tez otar: olti stvolli ikki blok
      const m = VX.model(38, 24, 18); m.cylZ(0, 0, 6, 0, 1.2, M.steel); prow(m, -7.6, 6, 5, 1.2, 7);
      for (const s of [1, -1]) { const y = s * 6.4; m.box(-3.4, 4.6, y - 1.9, y + 1.9, 1.8, 6.4, M.dark); m.box(-2.6, 2.6, y - 2.1, y + 2.1, 4.4, 6.9, M.teamB); m.cylX(4, 6, y, 4, 2, M.steel); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.cylX(6, 14.4, y + Math.cos(a) * 1.05, 4 + Math.sin(a) * 1.05, 0.5, M.steel); } m.cylX(9, 9.9, y, 4, 1.9, M.dark); m.cylX(13, 14.2, y, 4, 1.9, M.dark); }
      m.box(-9.6, -6.8, -3.4, 3.4, 1.8, 5.8, M.dark); optic(m, -1.4, 0, 6.6, 0.8); ant(m, -6, 2.6, 6, 8); return m;
    },
    cannon(on = 1) { const m = VX.model(34, 34, 20); bunker(m, 14.6, 12.4, 1.6, 9, on); m.cylZ(0, 0, 8.8, 9.6, 11, M.dark); return { body: m, h: 20, turretM: DEF.cannonT(), pivot: [0, 0, 10.6] }; },
    cannonT() {   // bitta og'ir to'p, keng ponasimon minora
      const m = VX.model(54, 28, 22); m.cylZ(0, 0, 8.6, 0, 1.2, M.steel); prow(m, -11, 10, 9, 1.2, 8.8); m.box(-14, -9.6, -6, 6, 1.8, 7, M.dark); m.box(-14.4, -13.6, -4.6, 4.6, 2.8, 5.8, M.concrete); m.box(4, 11, -3.4, 3.4, 2, 7.6, M.dark); barrel(m, 10, 25, 0, 4.8, 1.8); for (const s of [1, -1]) { m.cylX(5, 14, s * 2.6, 7.4, 0.7, M.steel); for (const x of [-7, -3.4]) if (TB.FINE) m.box(x, x + 0.6, s * 8.4 - 0.4, s * 8.4 + 0.4, 6, 6.6, M.white); }
      m.cylZ(-4, 3.4, 2.3, 8.6, 9.8, M.steel); m.cylZ(-4, 3.4, 1.5, 9.8, 10.3, M.dark); optic(m, 0, -3.6, 8.6); ant(m, -9, -5, 8, 11); return m;
    },
    railgun(on = 1) {
      const m = VX.model(34, 34, 24); bunker(m, 11.6, 9.2, 1.6, 10.8, on); m.cylZ(0, 0, 6.8, 11.4, 12.6, M.dark);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.fill(-17, 17, -17, 17, 1.6, 12.6, M.dark, (x, y, z) => { const c = 12.6 - (z - 1.6) * 0.16; return Math.abs(x - a * c) + Math.abs(y - b * c) < 3.4 && Math.abs(x - a * c) < 2.4 && Math.abs(y - b * c) < 2.4; }); for (const z of [4, 7, 10]) { const c = 12.6 - (z - 1.6) * 0.16; m.box(a * c - 2.8, a * c + 2.8, b * c - 2.8, b * c + 2.8, z, z + 1.3, M.violet); } m.sphere(a * 10.8, b * 10.8, 13.4, 1.6, lit(on, M.lightB)); }
      return { body: m, h: 24, turretM: DEF.railgunT(), pivot: [0, 0, 12.4] };
    },
    railgunT() {   // ikki uzun parallel rels, orasida nur chizig'i
      const m = VX.model(62, 24, 20); m.cylZ(0, 0, 6.6, 0, 1.2, M.steel); prow(m, -10, 6.4, 7, 1.2, 7.4); m.box(-13.6, -9, -5, 5, 1.6, 6.8, M.dark); for (const y of [-3, 0, 3]) m.cylX(-14.2, -13.2, y, 4.2, 1, M.lightB);
      for (const s of [1, -1]) { m.box(3, 28, s * 2.3 - 1, s * 2.3 + 1, 2.2, 6.4, M.steel); m.box(3, 13, s * 3.4 - 0.6, s * 3.4 + 0.6, 2.8, 5.8, M.teamB); m.box(24.6, 28.6, s * 2.5 - 1.3, s * 2.5 + 1.3, 1.8, 6.8, M.dark); } m.box(4, 27, -0.6, 0.6, 3.6, 5, M.lightB); for (const x of [14.4, 18, 21.6]) { m.box(x, x + 1.6, -4.1, 4.1, 1.5, 7.1, M.violet); m.box(x + 0.5, x + 1.1, -4.4, 4.4, 1.2, 7.4, M.dark); } optic(m, -2, 0, 7.2, 0.9); ant(m, -8, 4, 7, 10); return m;
    },
    ironshield(on = 1) {
      const m = VX.model(34, 34, 24); bunker(m, 14.2, 12, 1.6, 7, on); m.cylZ(0, 0, 7.4, 7.6, 10, M.steel); m.cylZ(0, 0, 6, 10, 11, M.dark); return { body: m, h: 22, turretM: DEF.ironshieldT(), pivot: [0, 0, 10.6] };
    },
    ironshieldT() {   // o'rtada radar panelli ustun, ikki yonda olti quvurli raketa bloki (30 daraja)
      const m = VX.model(44, 34, 32), P = (u, v) => [u * 0.86 - v * 0.5, u * 0.5 + v * 0.86 + 9]; m.cylZ(0, 0, 5.8, 0, 1.6, M.steel); m.box(-5, 4, -4, 4, 1.6, 11, M.dark); m.box(-5.4, 2, -3.2, 3.2, 10, 15, M.steel); m.box(1.6, 3, -3.6, 3.6, 9, 16.6, M.dark); m.box(2.8, 3.5, -2.8, 2.8, 10, 15.6, M.lightB); if (TB.FINE) { for (const z of [11.8, 13.6]) m.box(3.3, 3.7, -2.8, 2.8, z, z + 0.4, M.dark); for (const y of [-1, 0.8]) m.box(3.3, 3.7, y, y + 0.4, 10, 15.6, M.dark); } m.cylY(0, 9, 1.8, -6, 6, M.steel);
      for (const s of [1, -1]) { const y0 = s > 0 ? 4.6 : -11.4, y1 = y0 + 6.8, q = (x, z) => [x * 0.86 + (z - 9) * 0.5, -x * 0.5 + (z - 9) * 0.86]; m.fill(-16, 18, y0, y1, 0, 28, M.steel, (x, y, z) => { const [u, v] = q(x, z); return u > -8.6 && u < 8.6 && Math.abs(v) < 4.6; }); m.paint(-16, 18, y0 - 0.5, y1 + 0.5, 0, 28, M.teamB, (x, y, z) => { const [u, v] = q(x, z); return u > -5 && u < 3.6 && Math.abs(v) < 3 && (y < y0 + 1 || y > y1 - 1); }); m.paint(-16, 18, y0, y1, 0, 28, M.dark, (x, y, z) => { const [u, v] = q(x, z); return u > 7.6 || (v > 4 && (Math.abs(u + 6) < 0.6 || Math.abs(u - 5) < 0.6)); });
        for (const dy of [1.9, 4.9]) for (const v of [-3, 0, 3]) { const a = P(7.8, v), b = P(9.4, v), c = P(10.2, v); m.rod(a[0], y0 + dy, a[1], b[0], y0 + dy, b[1], 1.2, M.white); m.sphere(c[0], y0 + dy, c[1], 0.9, M.lightR); } }
      return m;
    },
    seafort(on) {
      const m = VX.model(64, 64, 40); m.box(-31, 31, -31, 31, 0, 2, M.concrete); m.paint(-31, 31, -31, 31, 1, 2, M.gold, (x, y) => { const e = 31 - Math.max(Math.abs(x), Math.abs(y)); return e > 1.4 && e < 2.4 && (((x + y) % 6) + 6) % 6 < 3; }); bunker(m, 27, 23.4, 2, 12, on, { k: 1.5 }); bunker(m, 18, 14.6, 13, 20, on, { k: 1.3 }); m.cylZ(0, 0, 10.6, 20.6, 22.4, M.dark);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.cylZ(a * 25, b * 25, 4.4, 2, 11, M.dark); m.cylZ(a * 25, b * 25, 4.9, 3, 5, M.steel); m.cylZ(a * 25, b * 25, 4.9, 9.6, 11.4, M.steel); m.cylZ(a * 25, b * 25, 4.6, 6.4, 8, M.teamB); m.cylZ(a * 25, b * 25, 1.8, 11.4, 13.6, lit(on, M.lightB)); }
      return { body: m, h: 40, turretM: DEF.seafortT(), pivot: [0, 0, 22] };
    },
    seafortT() { const m = VX.model(78, 40, 30); m.cylZ(0, 0, 11, 0, 1.6, M.steel); prow(m, -15, 14, 12.6, 1.6, 11.6); m.box(-19, -13, -8.6, 8.6, 2.4, 9, M.dark); m.box(7, 15, -8, 8, 2.6, 9, M.dark); for (const y of [-4.2, 4.2]) barrel(m, 14, 35, y, 6, 2); m.cylZ(-6, 5, 3, 11.4, 13, M.steel); m.cylZ(-6, 5, 2, 13, 13.6, M.dark); optic(m, -1, -4.6, 11.4, 1.5); ant(m, -12, 6, 11, 14); return m; },
  });
  bastion = (m) => { bunker(m, 9, 7.2, 0, 17, 1, { k: 0.8 }); m.cylZ(0, 0, 4.6, 17.6, 19, M.dark); m.cylZ(0, 0, 3.8, 19, 20, M.steel); m.cylZ(0, 0, 2, 20, 22.4, M.lightB); m.cylZ(0, 0, 2.6, 22.4, 23.2, M.dark); if (TB.FINE === 2) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.rod(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 20, Math.cos(a) * 2.3, Math.sin(a) * 2.3, 22.6, 0.25, M.steel); } m.cylZ(-4.6, -4.6, 0.3, 17, 25, M.dark); } };
  for (const k of ['turret', 'cannon', 'railgun', 'ironshield', 'seafort', 'flak', 'howitzer', 'vortex', 'missile']) { delete ADD[k]; delete ADD[k + 'T']; } for (const k of ['turret', 'cannon', 'railgun', 'ironshield']) ADD[k] = (m) => { plinth(m); if (TB.FINE < 1 || !TB.FINE) return;
    for (const s of [1, -1]) { const X0 = s * 8.6, Y0 = 14.3; m.box(X0 - 1.6, X0 + 1.6, Y0 - 1, Y0 + 1, 1.6, 3.4, s > 0 ? M.olive : M.khaki); m.box(Y0 - 1, Y0 + 1, X0 - 1.6, X0 + 1.6, 1.6, 3.4, s > 0 ? M.khaki : M.olive); if (TB.FINE === 2) { m.box(X0 - 1.7, X0 + 1.7, Y0 - 0.25, Y0 + 0.25, 1.6, 3.7, M.dark); m.box(Y0 - 0.25, Y0 + 0.25, X0 - 1.7, X0 + 1.7, 1.6, 3.7, M.dark); } }
    if (TB.FINE !== 2) return; for (const [a, b] of [[1, 1], [1, -1], [-1, 1]]) m.rod(a * 13.4, b * 13.4, 1.9, a * 9, b * 9, 1.9, 0.32, M.dark); for (let u = -12; u <= 12; u += 4) for (const v of [-15, 15]) { m.box(u - 0.25, u + 0.25, v - 0.25, v + 0.25, 1.6, 2, M.white); m.box(v - 0.25, v + 0.25, u - 0.25, u + 0.25, 1.6, 2, M.white); } for (let i = 0; i < 5; i++) { m.cylZ(-5 + i * 0.9, 14.6, 0.35, 1.6, 3, M.gold); m.box(-5 + i * 0.9 - 0.2, -5 + i * 0.9 + 0.2, 14.4, 14.8, 3, 3.5, M.rust); } };
  const X0 = 22;   // dok krani o'rni

  // ---------- qurilish, shikast va o'ram ----------
  const copy = (s, up = 0) => { const k = s.k || 1, n = VX.model(s.sx * k, s.sy * k, s.sz * k + up); n.v.set(s.v); n.ant = [...(s.ant || [])]; return n; };
  function scaffold(src, frac) {
    const k = src.k || 1, sz = src.sz * k, m = VX.model(src.sx * k, src.sy * k, sz), zc = Math.max(3, sz * frac * 0.9), top = Math.min(sz - 1, zc + 10), hw = src.sx * k / 2 - 3, hh = src.sy * k / 2 - 3;
    m.v.set(src.v.subarray(0, Math.min(src.sz, Math.ceil(zc / k)) * src.sy * src.sx));
    for (const [x, y] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) m.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 0, top, M.gold);
    for (let z = 8; z < top; z += 8) { for (const y of [-hh, hh]) m.box(-hw, hw, y - 0.5, y + 0.5, z, z + 0.8, M.gold); for (const x of [-hw, hw]) m.box(x - 0.5, x + 0.5, -hh, hh, z, z + 0.8, M.gold); } return m;
  }
  function damaged(src, lvl, seed) {
    const m = copy(src), u = src.k || 1; m.ant = [];
    for (let k = 0; k < (lvl === 2 ? 9 : 4); k++) {
      const cx = (H(seed, k, 1) - 0.5) * src.sx * u * 0.7, cy = (H(seed, k, 2) - 0.5) * src.sy * u * 0.7; let top = 0; for (let z = src.sz - 1; z > 0; z--) if (src.get(Math.floor(cx / u + src.ox), Math.floor(cy / u + src.oy), z)) { top = z * u; break; } if (top < 4) continue;
      const r = (lvl === 2 ? 6 : 4) + H(seed, k, 3) * 4; m.sphere(cx, cy, top + 1, r, 0, 3); m.paint(cx - r - 1.5, cx + r + 1.5, cy - r - 1.5, cy + r + 1.5, top - r - 1.5, top + 2, M.dark, (x, y, z) => Math.hypot(x - cx, y - cy, z - top - 1) < r + 1.5);
    } return m;
  }
  const made = new Map(), whole = (k, on, c) => {
    const key = `${k}|${on ? 1 : 0}|${c}`; if (made.has(key)) return made.get(key); now = k;
    let r = DEF[k] ? DEF[k](on, c) : old.get(k, 5, 0, on, c); if (!r) return r;
    if (ADD[k]) { const b = copy(r.body, 8); ADD[k](b, on); r = { ...r, body: b }; }
    const T = k + 'T'; if (PLUS[k]) { const b = copy(r.body, 8); PLUS[k](b, on, c); r = { ...r, body: b }; } if (PLUS[T] && r.turretM) { const b = copy(r.turretM, 4); PLUS[T](b, on); r = { ...r, turretM: b }; }
    if (k === 'barracks') { const b = copy(r.body); b.box(-18.8, -10, -21, -18.4, 36, 44, 0); r = { ...r, body: b, part: { kind: 'flag', pivot: [-19, -19.6, 36] } }; }   // bayroq hilpiraydi: alohida qism
    made.set(key, r); return r;
  };
  // Kon: panjara minora, aylanadigan shkiv va arqon, motor, ruda aravachasi
  const part = B.part; B.part = (k, f) => {
    if (k === 'flag') {
      const m = VX.model(24, 12, 12), t = f / 16 * TAU, y0 = (x) => Math.sin(x * 0.75 - t) * Math.min(1, x / 5) * 1.5;
      m.fill(0, 9.5, -4, 4, 1, 8, M.teamB, (x, y) => Math.abs(y - y0(x)) < 0.75); m.paint(0, 9.5, -4, 4, 4, 5.2, M.white, (x) => x > 0.8 && x < 8.8); return m;
    }
    if (k !== 'minerig') return part.call(B, k, f);
    const m = VX.model(26, 26, 24), t = f / 16 * TAU, on = Math.cos(typeof f === 'number' ? t : 0) > 0, L = [[6.4, 6], [-6.4, 6], [-6.4, -6], [6.4, -6]], at = ([x, y], z) => { const r = 1 - (z - 1.5) / 16 * 0.74; return [x * r, y * r, z]; };
    m.box(-10, 10, -10, 10, 0, 1.5, M.concrete); const rim = (x, y) => Math.abs(x) > 8.8 || Math.abs(y) > 8.8; m.paint(-10, 10, -10, 10, 0.8, 1.5, M.gold, rim); m.paint(-10, 10, -10, 10, 0.8, 1.5, M.dark, (x, y) => rim(x, y) && (((x + y + 40) % 3) < 1.5));
    m.fill(-3.6, 3.6, -3.6, 3.6, 1.5, 3, M.steel, (x, y) => { const r = Math.hypot(x, y); return r <= 3.6 && r >= 2.3; }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.box(Math.cos(a) * 3.4 - 0.3, Math.cos(a) * 3.4 + 0.3, Math.sin(a) * 3.4 - 0.3, Math.sin(a) * 3.4 + 0.3, 1.5, 3.5, M.dark); } m.cylZ(0, 0, 2.3, 1.5, 2, M.dark);
    L.forEach((p, i) => { const q = L[(i + 1) % 4]; m.box(p[0] - 1.2, p[0] + 1.2, p[1] - 1.2, p[1] + 1.2, 1.5, 2.4, M.dark); m.rod(...at(p, 1.5), ...at(p, 17), 0.5, M.steel); for (const z of [6.5, 11, 15]) m.rod(...at(p, z), ...at(q, z), 0.32, M.steel); if (i < 1 || i > 1) { m.rod(...at(p, 6.5), ...at(q, 11), 0.25, M.rust); m.rod(...at(q, 6.5), ...at(p, 11), 0.25, M.rust); } });
    m.box(-2.6, 2.6, -2.6, 2.6, 16.6, 17.6, M.gold); for (const y of [-1.4, 0.9]) m.box(-1, 1, y, y + 0.5, 17.6, 20, M.steel); m.cylY(0, 19.6, 1.9, -0.5, 0.5, M.dark); m.cylY(0, 19.6, 1.3, -0.7, 0.7, M.rust); m.rod(0, 0.6, 19.6, Math.cos(t) * 1.7, 0.6, 19.6 + Math.sin(t) * 1.7, 0.35, M.steel);
    const z = 5.4 + Math.sin(t) * 2.4; m.rod(0, 0, z + 2, 0, 0, 18, 0.25, M.dark); m.box(-1.5, 1.5, -1.5, 1.5, z, z + 2.4, M.steel); m.paint(-1.5, 1.5, -1.5, 1.5, z + 1.6, z + 2.4, M.ore, (x, y) => Math.abs(x) < 1.1 && Math.abs(y) < 1.1); m.sphere(0, 0, 21.8, 0.7, on ? M.lightR : M.dark);
    m.box(6.6, 9.6, -4, 1.4, 1.5, 4.4, M.olive); for (const y of [-3.4, -2.2, -1]) m.box(9.4, 9.9, y, y + 0.6, 2, 3.8, M.dark); m.cylY(8, 5.2, 1.1, -3.4, -0.6, M.steel); m.cylZ(8.6, 0.6, 0.5, 4.4, 7, M.rust);
    for (const x of [-7.4, -4.6]) m.box(x, x + 0.4, 3, 9.4, 1.5, 1.9, M.steel); m.box(-8, -3.8, 5.8, 9, 2.4, 4.6, M.steel); m.box(-7.6, -4.2, 6.2, 8.6, 3.4, 4.6, M.ore); for (const [x, y] of [[-6.8, 6.6], [-5, 7], [-6, 8]]) m.sphere(x, y, 4.8, 0.8, M.ore); for (const y of [6.4, 8.2]) m.cylY(-6, 2.2, 0.6, y, y + 0.4, M.dark);
    if (TB.FINE) { for (const s of [-0.5, 0.5]) m.rod(6 + s, 6.6, 2, 1.8 + s, 2.2, 16, 0.18, M.steel); } return m;
  };
  const cache = new Map();
  B.has = (k) => k in DEF || old.has(k);
  B.get = (k, stage, dmg, on, charge = 0) => {
    const c = charge > 0.99 ? 1 : charge > 0.5 ? 0.6 : 0, w = whole(k, on, c); if (!w || (stage >= 5 && !dmg)) return w;
    const key = [k, stage, dmg, on ? 1 : 0, c].join('|'); if (!cache.has(key)) cache.set(key, { ...w, body: stage < 5 ? scaffold(w.body, (stage + 1) / 6) : damaged(w.body, dmg, k.length * 7 + dmg) }); return cache.get(key);
  };
  return { surf: { at3, sideOf, topOf, cube, rivets, rungs, gearT }, FANS, DEF, fresh: (k) => k in DEF };
};
