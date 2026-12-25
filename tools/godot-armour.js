// Binolarga texnika va robotlar uslubi: kamuflyajli yuzalar o'rniga to'q zirh, ustida jamoa rangli plitalar va havorang chiziqlar,
// devorlari metall panel, burchaklarida qirrali ustunlar. Faqat jamoali binolar uchun (neytral bino o'z ko'rinishida qoladi).
'use strict';
module.exports = (TB) => {
  const VX = TB.VX, M = VX.M, ARM = 31, PLATE = 32, plans = new Map(), done = new Map();   // ARM, PLATE — faqat bino bo'yog'idagi ranglar (godot-sprites.js, BLDS)
  // Butun bino modelidagi har bir kamuflyajli bo'lak uchun plitalar joyi: uzun o'qi bo'ylab ikki yo'l, o'rtasi va chetlari zirh
  function plan(key, m) {
    if (plans.has(key)) return plans.get(key);
    const v = m.v, k = m.k || 1, X = m.sx, XY = m.sx * m.sy, mask = new Uint8Array(v.length), seen = new Uint8Array(v.length), big = [];
    for (let i = 0; i < v.length; i++) {
      if (v[i] !== M.team || seen[i]) continue; const list = [i]; seen[i] = 1; const b = [1e9, -1, 1e9, -1, 1e9, -1];
      for (let q = 0; q < list.length; q++) {
        const c = list[q], x = c % X, y = Math.floor(c / X) % m.sy, z = Math.floor(c / XY); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], z); b[5] = Math.max(b[5], z);
        for (const [n, ok] of [[c - 1, x > 0], [c + 1, x < X - 1], [c - X, y > 0], [c + X, y < m.sy - 1], [c - XY, z > 0], [c + XY, z < m.sz - 1]]) if (ok && !seen[n] && v[n] === M.team) { seen[n] = 1; list.push(n); }
      }
      const lx = (b[1] - b[0] + 1), ly = (b[3] - b[2] + 1), w = Math.min(lx, ly) * k, alongX = lx >= ly; if (w > 24) big.push(b);
      for (const c of list) {
        const x = ((c % X) + 0.5 - b[0]) / lx * 2 - 1, y = ((Math.floor(c / X) % m.sy) + 0.5 - b[2]) / ly * 2 - 1, a = Math.abs(alongX ? y : x), u = Math.abs(alongX ? x : y);
        if (w < 6) mask[c] = M.teamB; else if (w < 22) mask[c] = a > 0.3 && u < 0.86 ? M.teamB : ARM;
        else mask[c] = a > 0.24 && a < 0.8 && u < 0.88 && Math.abs(u - 0.3) > 0.025 ? M.teamB : a > 0.13 && a < 0.13 + 1.3 / w * 2 && u < 0.6 ? M.lightB : ARM;
      }
    }
    const r = { mask, big, sx: X, sy: m.sy }; plans.set(key, r); return r;
  }
  // key — binoning turi, state — holati (kesh uchun); m — shu holatdagi model, whole — butun holatdagisi; full — qurib bo'lingan
  return (key, state, m, whole, full) => {
    const id = key + '|' + state; if (done.has(id)) return done.get(id);
    const p = plan(key, whole), n = Object.create(Object.getPrototypeOf(m)); Object.assign(n, m); n.v = new Uint8Array(m.v); const v = n.v, same = p.sx === m.sx && p.sy === m.sy, k = m.k || 1, XY = m.sx * m.sy;
    for (let i = 0; i < v.length; i++) {
      const c = v[i]; if (!c) continue;
      if (c === M.team) v[i] = (same && p.mask[i]) || ARM; else if (c === M.olive) v[i] = ARM; else if (c === M.concrete && Math.floor(i / XY) * k > 3.2) v[i] = PLATE;
    }
    // burchak ustunlari: poydevordan tomgacha torayadi, uchi jamoa rangida
    if (full && same) for (const b of p.big) for (const [cx, sx] of [[b[0], -1], [b[1], 1]]) for (const [cy, sy] of [[b[2], -1], [b[3], 1]]) {
      const x0 = cx - sx * 1.5 / k, y0 = cy - sy * 1.5 / k; let top = 0; for (let z = m.sz - 1; z > 0 && !top; z--) if (m.v[z * XY + Math.round(y0) * m.sx + Math.round(x0)]) top = z; if (top * k < 8) continue;
      const h = top + 1.6 / k; for (let z = Math.floor(2 / k); z < Math.min(m.sz, h); z++) { const t = z / h, R = (3.4 - 1.3 * t) / k; for (let y = Math.ceil(y0 - R); y <= y0 + R; y++) for (let x = Math.ceil(x0 - R); x <= x0 + R; x++) { if (x < 0 || y < 0 || x >= m.sx || y >= m.sy || Math.abs(x - x0) + Math.abs(y - y0) > R * 1.5) continue; const i = z * XY + y * m.sx + x, f = z * k; v[i] = f > h * k - 3 ? M.teamB : f > h * k - 3.8 ? M.dark : t > 0.4 && t < 0.62 && (Math.abs(x - x0) * k < 0.6 || Math.abs(y - y0) * k < 0.6) ? M.lightB : ARM; } }
    }
    done.set(id, n); return n;
  };
};
