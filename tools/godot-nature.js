// Tabiat: daraxtlar, qoyalar va ruda. Voksel emas: qavariq ko'pyoqlar (kristall, xarsang, tana) va ellipsoidlar (barg to'plami) nur bilan aniq chiziladi,
// shuning uchun qirralar 1x sprite'da ham, 256 lik tasvirda ham toza chiqadi. godot-sprites.js chaqiradi.
// Koordinatalar dunyo birligida: ekran x = X - Y, y = (X + Y) / 2 - Z; tomoshabin (1, 1, 1) tomonda, quyosh L tomonda (light(): boshqa sprite'lar bilan bir xil; soyalari har mavzu uchun, falls).
'use strict';
module.exports = ({ n3, hex, clip, shrink, shade, INK, light, dusk, falls }) => {
  const Z = 3, TAU = Math.PI * 2, VIEW = [1, 1, 1];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ramp = (c, t) => { t = clip(t, 0, 0.9999) * (c.length - 1); const i = Math.floor(t); return mix(c[i], c[i + 1], t - i); };
  const random = (sd) => { for (let i = 0; i < 3; i++) sd = (sd * 1103515245 + 12345) % 2147483648; return (a = 0, b = 1) => { sd = (sd * 1103515245 + 12345) % 2147483648; return a + (b - a) * sd / 2147483648; }; };
  const basis = (w) => { const u = unit(cross(Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], w)); return [u, cross(w, u)]; };

  // ---------- Jismlar ----------
  // qavariq: P — [n, d] tekisliklar (n·p <= d); ellipsoid: o'qlari f[i] / yarim uzunligi
  const solid = (c, r, P, mat, q = {}) => ({ c, r, P, mat, ...q });
  const ell = (c, a, w, mat, q = {}) => { const [u, v] = basis(w); return { c, r: Math.max(...a), f: [u.map((x) => x / a[0]), v.map((x) => x / a[1]), w.map((x) => x / a[2])], mat, ...q }; };
  // prizma: asosi p, o'qi w; tip > 0 — uchi qirrali
  function prism(p, w, r, h, n, mat, rnd, q = {}, tip = 0, taper = 0) {
    const [u, v] = basis(w), P = [[w.map((x) => -x), -dot(w, p) + r]], top = p.map((x, i) => x + w[i] * h), a0 = rnd(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + rnd(-0.18, 0.18)) / n * TAU, m = u.map((x, k) => x * Math.cos(a) + v[k] * Math.sin(a)), s = unit(m.map((x, k) => x + w[k] * taper)); P.push([s, dot(s, p) + r * rnd(0.82, 1.08)]);
      if (tip) { const t = unit(m.map((x, k) => x + w[k] * tip * rnd(0.8, 1.25))); P.push([t, dot(t, top)]); }
    }
    if (!tip) P.push([w, dot(w, top)]);
    return solid(p.map((x, i) => x + w[i] * h / 2), h / 2 + r * 1.6, P, mat, { w, p, h, ...q });
  }
  function boulder(c, a, n, rnd, mat, q = {}) {
    const P = [], f = rnd(0, 9); for (let i = 0; i < n; i++) { const z = 1 - (i + 0.5) / n * 1.04, r = Math.sqrt(Math.max(0, 1 - z * z)), t = i * 2.39996 + f, m = unit([Math.cos(t) * r + rnd(-0.2, 0.2), Math.sin(t) * r + rnd(-0.2, 0.2), z + rnd(-0.14, 0.14)]); P.push([m, dot(m, c) + Math.hypot(m[0] * a[0], m[1] * a[1], m[2] * a[2]) * rnd(0.74, 0.98)]); }
    P.push([[0, 0, -1], 1]); return solid(c, Math.max(...a) * 1.35, P, mat, q);
  }
  // nur bilan kesishuv: [kirish, chiqish, kirish tekisligi, chiqish tekisligi]
  const hit = [0, 0, 0, 0];
  function cast(s, o, d) {
    if (s.P) {
      let a = -1e9, b = 1e9, i = 0, j = 0; for (let k = 0; k < s.P.length; k++) { const [n, e] = s.P[k], v = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], g = e - n[0] * o[0] - n[1] * o[1] - n[2] * o[2]; if (Math.abs(v) < 1e-9) { if (g < 0) return false; } else { const t = g / v; if (v > 0) { if (t < b) { b = t; j = k; } } else if (t > a) { a = t; i = k; } if (a > b) return false; } }
      hit[0] = a; hit[1] = b; hit[2] = i; hit[3] = j; return true;
    }
    const x = o[0] - s.c[0], y = o[1] - s.c[1], z = o[2] - s.c[2]; let A = 0, B = 0, C = -1; for (const f of s.f) { const p = f[0] * x + f[1] * y + f[2] * z, q = f[0] * d[0] + f[1] * d[1] + f[2] * d[2]; A += q * q; B += p * q; C += p * p; }
    const D = B * B - A * C; if (D < 0) return false; const r = Math.sqrt(D); hit[0] = (-B - r) / A; hit[1] = (-B + r) / A; return true;
  }
  const blocked = (S, o, d, max, me) => { for (const s of S) { if (s === me && s.P) continue; const x = s.c[0] - o[0], y = s.c[1] - o[1], z = s.c[2] - o[2], t = x * d[0] + y * d[1] + z * d[2]; if (t < -s.r || x * x + y * y + z * z - t * t > s.r * s.r) continue; if (cast(s, o, d) && hit[1] > 0.02 && hit[0] < max) return true; } return false; };

  // ---------- Chizish ----------
  // S — jismlar, paint(jism, nuqta, normal, yorug'lik ma'lumoti) -> [r, g, b, yonadimi]
  function draw(S, s, paint, line = 2) {
    const L = light();
    let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (const q of S) { const x = q.c[0] - q.c[1], y = (q.c[0] + q.c[1]) / 2 - q.c[2], r = q.r * 1.45; a = Math.min(a, x - r); c = Math.max(c, x + r); b = Math.min(b, y - r); e = Math.max(e, y + r); }
    const ox = Math.ceil(-a * s + 3) * 3, oy = Math.ceil(-b * s + 3) * 3, W = ox + Math.ceil(c * s + 3) * 3, H = oy + Math.ceil(Math.max(e, 0) * s + 3) * 3, N = W * H, G = s * Z;
    const dep = new Float32Array(N).fill(-1e9), id = new Int16Array(N).fill(-1), pl = new Uint8Array(N), col = new Float32Array(N * 3), on = new Uint8Array(N), gl = new Uint8Array(N);
    const at = (x, y) => { const px = (x + 0.5 - ox) / G, py = (y + 0.5 - oy) / G; return [py + px / 2, py - px / 2, 0]; };
    S.forEach((q, i) => {
      const x = q.c[0] - q.c[1], y = (q.c[0] + q.c[1]) / 2 - q.c[2], r = q.r * 1.45;
      for (let Y = Math.max(0, Math.floor(oy + (y - r) * G)); Y < Math.min(H, oy + (y + r) * G); Y++) for (let X = Math.max(0, Math.floor(ox + (x - r) * G)); X < Math.min(W, ox + (x + r) * G); X++) { const o = at(X, Y), k = Y * W + X; if (cast(q, o, VIEW) && hit[1] > dep[k] && hit[1] >= 0) { dep[k] = hit[1]; id[k] = i; pl[k] = hit[3]; } }
    });
    const AO = [[0.5, 0.2, 0.85], [-0.6, 0.4, 0.7], [0.1, -0.7, 0.7], [0.85, -0.35, 0.4], [-0.3, 0.9, 0.35], [0.6, 0.75, 0.3]].map(unit);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x; if (id[k] < 0) continue; const q = S[id[k]], o = at(x, y), t = dep[k], p = [o[0] + t, o[1] + t, t]; let n, edge = 9;
      if (q.P) { n = q.P[pl[k]][0]; q.P.forEach(([m, d], i) => { if (i !== pl[k]) { const c = dot(m, n); if (c < 0.985) edge = Math.min(edge, (d - dot(m, p)) / Math.sqrt(1 - c * c)); } }); }
      else { const d = [p[0] - q.c[0], p[1] - q.c[1], p[2] - q.c[2]]; n = [0, 0, 0]; for (const f of q.f) { const v = dot(f, d); n = n.map((g, i) => g + f[i] * v); } n = unit(n); }
      const h = [p[0] + n[0] * 0.12, p[1] + n[1] * 0.12, p[2] + n[2] * 0.12], sun = dot(n, L) > 0 && !blocked(S, h, L, 1e9, q) ? 1 : 0; let ao = 0; for (const d of AO) if (dot(d, n) > 0 && blocked(S, h, d, 4.5, q)) ao++;
      let line = false; for (const g of [k - 1, k + 1, k - W, k + W]) if (id[g] >= 0 && id[g] !== id[k] && dep[g] - t > (q.gap || 0.8)) line = true;
      const c = paint(q, p, n, { sun, nl: Math.max(0, dot(n, L)), ao: 1 - ao / 6, edge, pl: pl[k] }), z = line ? 0.62 : 1; col[k * 3] = clip(c[0] * z, 0, 255); col[k * 3 + 1] = clip(c[1] * z, 0, 255); col[k * 3 + 2] = clip(c[2] * z, 0, 255); if (c[3] && !line) gl[k] = 1;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (id[y * W + x] >= 0) for (let i = -line; i <= line; i++) for (let j = -line; j <= line; j++) { const X = x + j, Y = y + i, k = Y * W + X; if (i * i + j * j <= line * line + 1 && X >= 0 && Y >= 0 && X < W && Y < H && !on[k]) { on[k] = 1; if (id[k] < 0) col.set(INK, k * 3); } }
    // yerdagi soya: har yer nuqtasidan quyoshga nur
    let sh = null; if (s < 2) {
      const top = Math.max(...S.map((q) => q.c[2] + q.r)) * s, R = c - a;
      sh = falls.map(([dx, dy]) => {
        const pts = [], sun = unit([-(dy + dx / 2), -(dy - dx / 2), 1]);
        for (let y = Math.floor(b * s + Math.min(0, dy) * top); y <= e * s + 2 + Math.max(0, dy) * top; y++) for (let x = Math.floor(a * s + Math.min(0, dx) * top); x <= c * s + Math.max(0, dx) * top; x++) { const u = (x + 0.5) / s, v = (y + 0.5) / s; if (v >= -R && blocked(S, [v + u / 2, v - u / 2, 0.01], sun, 1e9)) pts.push(x, y); }
        return shade(pts);
      });
    }
    return { ...shrink(W, H, col, on, null, gl), ox: ox / 3, oy: oy / 3, sh };
  }

  // ---------- Ruda ----------
  const ORE = { ore: ['#22356e', '#3f62b4', '#7199e4', '#b4d6fb', '#f2fbff'].map(hex), rich: ['#6e3410', '#b8681a', '#eda62a', '#ffdc62', '#fffbe0'].map(hex) }, STONE = ['#37333f', '#5d5860', '#8b857f', '#b8b0a0', '#d8d1be'].map(hex);
  // n — uyum darajasi (1..5): kristallar o'rni o'zgarmaydi, ruda kamaygani sari kichrayadi va kamayadi
  function ore(n, v, kind, s = 1) {
    // mayda kristallar (balandligi robotning uchdan biricha), lekin uyumi keng va zich: katak to'lib turadi
    const rnd = random(v * 977 + 31), S = [], hubs = [], a0 = rnd(0, TAU), H = 9;
    for (let i = 0; i < H; i++) { const a = a0 + i / (H - 1) * TAU + rnd(-0.3, 0.3), r = i ? (i % 2 ? rnd(10.5, 13) : rnd(6.4, 8.6)) : 0; hubs.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let k = 0; k < H * 6; k++) {
      const [hx, hy] = hubs[k % H], ring = Math.floor(k / H), a = rnd(0, TAU), lean = ring ? rnd(0.3, 0.8) : rnd(0, 0.2), far = ring ? rnd(1.2, 3.4) : 0, r = ring ? rnd(0.7, 1.05) : rnd(1.05, 1.35), h = ring ? rnd(2, 3.8) : rnd(4.2, 5.8), f = rnd(0, 9);
      const geo = random(k * 71 + v * 13 + 5), grow = 0.72 + 0.28 * n / 5; if (k >= n * 10 + 4) continue;
      S.push(prism([hx + Math.cos(a) * far, hy + Math.sin(a) * far, -0.3], unit([Math.cos(a) * lean, Math.sin(a) * lean, 1]), r, h * grow, 6, 'gem', geo, { f, gap: 0.5 }, 0.62));
    }
    for (let k = 0; k < 14; k++) { const [hx, hy] = hubs[k % H], a = rnd(0, TAU), d = rnd(2.5, 4.5), r = rnd(0.5, 1), geo = random(k * 37 + v + 3); if (k < n * 3) S.push(boulder([hx + Math.cos(a) * d, hy + Math.sin(a) * d, 0], [r, r * 0.9, r * 0.8], 9, geo, 'stone', { f: k, gap: 0.5 })); }
    const G = ORE[kind];
    return draw(S, s, (q, p, n, i) => {
      if (q.mat === 'stone') { const vein = n3(p[0] * 0.9 + q.f, p[1] * 0.9, p[2] * 1.1) > 0.64; return vein ? ramp(G, 0.35 + 0.4 * i.nl) : ramp(STONE, 0.12 + (0.5 * i.nl * (0.3 + 0.7 * i.sun) + 0.18 * n[2]) * (0.6 + 0.4 * i.ao)); }
      const u = clip(((p[0] - q.p[0]) * q.w[0] + (p[1] - q.p[1]) * q.w[1] + (p[2] - q.p[2]) * q.w[2]) / q.h, 0, 1), face = ((i.pl * 7 + q.f * 3) % 5) / 5 - 0.4;
      let t = 0.1 + 0.4 * i.nl * (0.35 + 0.65 * i.sun) + 0.3 * u * u + 0.12 * (n[0] > n[1] ? 0 : 1) + face * 0.13; t *= 0.72 + 0.28 * i.ao;
      t += (n3(p[0] * 1.9 + q.f, p[1] * 1.9, p[2] * 0.5) - 0.5) * 0.2;                                    // ichki tolalar
      if (i.edge < 0.2) t += 0.2; const glint = u > 0.8 && i.nl > 0.62; if (glint) t += 0.2;
      return [...ramp(G, t), glint && t > 0.86];
    }, s > 2 ? 3 : 2);
  }

  // ---------- Qoya ----------
  const ROCK = [['#34313f', '#5a5763', '#858189', '#b3aeab', '#dcd7cc'], ['#37323a', '#625a5c', '#90867d', '#bfb4a2', '#e2d9c4']].map((c) => c.map(hex)), MOSS = ['#2f4a30', '#4f7038', '#86a04a'].map(hex), RED = [['#4a2a30', '#7c4a3c', '#b0744e', '#d6a26c', '#f2cf98'], ['#523230', '#8a5842', '#bc8458', '#dfb07a', '#f8dca8']].map((c) => c.map(hex)), SNOW = ['#8f9cc4', '#c6d2e8', '#f2f6fc', '#ffffff'].map(hex);
  function rock(v, s, snow, dry) {
    const rnd = random(v * 1301 + 77), S = [], a0 = rnd(0, TAU), big = rnd(6.6, 8), tall = [1.25, 0.85, 1.5, 0.95, 1.15, 0.75][v];
    S.push(boulder([rnd(-1, 1), rnd(-1, 1), big * 0.2], [big, big * rnd(0.72, 0.9), big * tall], 17, rnd, 'rock', { f: 0 }));
    for (let i = 0; i < 2 + v % 2; i++) { const a = a0 + i * 2.2 + rnd(-0.3, 0.3), r = rnd(3, 4.6), d = big * 0.72 + r * 0.55; S.push(boulder([Math.cos(a) * d, Math.sin(a) * d, r * 0.15], [r, r * rnd(0.75, 1), r * rnd(0.75, 1.15)], 13, rnd, 'rock', { f: i + 1 })); }
    for (let i = 0; i < 5; i++) { const a = rnd(0, TAU), r = rnd(0.7, 1.5), d = big + rnd(1.5, 4); S.push(boulder([Math.cos(a) * d, Math.sin(a) * d, 0], [r, r, r * 0.8], 9, rnd, 'rock', { f: i + 4, gap: 0.5 })); }
    const C = (dry ? RED : ROCK)[v % 2], fine = s > 2;
    return draw(S, s, (q, p, n, i) => {
      const [x, y, z] = p, big = n3(x * 0.35 + v * 3, y * 0.35 + q.f, z * 0.35), grain = n3(x * 1.7 + 5, y * 1.7, z * 1.7 + v), bed = z * 1.05 + x * 0.22 - y * 0.12 + (big - 0.5) * 2.2, b = ((bed % 2.6) + 2.6) % 2.6;
      let t = 0.1 + 0.62 * i.nl * (0.3 + 0.7 * i.sun) + 0.14 * n[2] + 0.07 * n[dusk() ? 0 : 1]; t *= 0.62 + 0.38 * i.ao; t += (big - 0.5) * 0.14 + (grain - 0.5) * 0.12 + ((i.pl * 5 + q.f) % 4 - 1.5) * 0.022;
      if (q.r > 3 && n[2] < 0.75 && b < 0.3) t -= 0.1;                                                        // qatlam chizig'i
      if (q.r > 3) { const e = x * 0.8 - y * 0.55 + z * 0.35 + (n3(x * 0.6 + 9, y * 0.6, z * 0.6 + q.f) - 0.5) * 3.4 + q.f * 1.7, c = ((e % 6.4) + 6.4) % 6.4; if (c < (fine ? 0.2 : 0.34) && big > 0.42) t -= 0.2; else if (fine && c < 0.4 && big > 0.42) t += 0.08; }   // tik yoriq, cheti yorug'
      if (i.edge < (fine ? 0.18 : 0.26)) t += n[2] > 0.2 ? 0.13 : 0.05; if (z < 1.3) t -= (1.3 - z) * 0.1;
      if (snow && n[2] + (big - 0.5) * 0.7 + (i.edge < 0.4 ? -0.1 : 0) > 0.5) return ramp(SNOW, 0.12 + 0.8 * i.nl * (0.35 + 0.65 * i.sun) * (0.6 + 0.4 * i.ao) + (grain - 0.5) * 0.15);
      const c = ramp(C, t); if (!snow && !dry && n[2] > 0.45 && n3(x * 0.5 + 20, y * 0.5 + v * 2, z * 0.3) + (grain - 0.5) * 0.35 > 0.66) return mix(c, ramp(MOSS, t * 1.1), 0.72); return c;
    }, fine ? 3 : 2);
  }

  // ---------- Daraxt ----------
  // turlari: 0 — keng eman, 1 — archa, 2 — ikki shoxli eman, 3 — qayin, 4 — ingichka archa, 5 — baland eman
  const KIND = ['oak', 'fir', 'elm', 'birch', 'fir', 'oak'];
  const DRY = ['palm', 'cactus', 'saxaul', 'palm', 'saxaul', 'cactus'];   // cho'l (pre 'd'): 0 va 3 — palma, faqat suv yonida (WorldView._tree_key)
  const WOODS = {   // Look.pre: kunduz, tong, shom, kuz, qish
    '': { oak: ['#123c36', '#1f6640', '#38903f', '#68b848', '#a4dc5c'], elm: ['#1a4630', '#2f7636', '#549e3a', '#8aca4a', '#c4ea6a'], birch: ['#2a5434', '#4c8438', '#7eb040', '#b4d654', '#e6f488'], fir: ['#0c2c36', '#154a48', '#236a52', '#3f8e5e', '#76b878'] },
    t: { oak: ['#3a5a58', '#54786a', '#759880', '#9cba98', '#c6d8b4'], elm: ['#42645a', '#64886e', '#88a884', '#aec69c', '#d2e0ba'], birch: ['#54725e', '#7c9a76', '#a2ba8c', '#c8d8a6', '#e8eec8'], fir: ['#30505a', '#446a6c', '#5e867e', '#82a498', '#aac4b2'] },
    s: { oak: ['#2c2228', '#4c3630', '#745030', '#a27638', '#d0a04c'], elm: ['#321f28', '#583230', '#864a32', '#b46c3c', '#de9c54'], birch: ['#3c2a26', '#66482c', '#967032', '#c89a40', '#f0c860'], fir: ['#1c1c26', '#2e2e30', '#484534', '#6c643e', '#968a50'] },
    k: { oak: ['#5a1c34', '#96303a', '#cc4c36', '#ee7c40', '#fcb262'], elm: ['#6a2c2c', '#a84e2c', '#dc7e30', '#f6ae48', '#ffd87a'], birch: ['#7a4420', '#b47424', '#e6a632', '#fcd050', '#fff092'], fir: ['#142e36', '#244c42', '#3c6c48', '#628e54', '#94b46c'] },
    w: { oak: ['#26404e', '#3c6070', '#58808e', '#7ea2ac', '#a8c6cc'], elm: ['#2c4650', '#466a72', '#66898e', '#8caaac', '#b6cfd0'], birch: ['#3a525c', '#5a7880', '#7c989c', '#a2babc', '#c8dadc'], fir: ['#142c3a', '#224854', '#34646a', '#548486', '#80a8a6'] },
    d: { palm: ['#1c4a34', '#327040', '#58964a', '#8cbc56', '#c8e07a'], cactus: ['#1e4a3e', '#2e6c4c', '#4a8c58', '#78ae68', '#b4d48c'], saxaul: ['#4a4a34', '#6a6a42', '#8e8c56', '#b2ac70', '#d4cc94'] },
  };
  const BARK = ['#2b1d24', '#4a3230', '#6f4c3a', '#97704e'].map(hex), PALE = ['#6a6470', '#a8a29c', '#d8d2c4', '#f4f0e4'].map(hex), leaf = {}; for (const k in WOODS) for (const q in WOODS[k]) leaf[k + q] = WOODS[k][q].map(hex);
  const BLOOM = ['#a83a5a', '#f07a8c', '#ffd0c4'].map(hex), shapes = new Map();
  function shape(v, dry) {
    const key = v + (dry ? 10 : 0); if (shapes.has(key)) return shapes.get(key); const kind = (dry ? DRY : KIND)[v], rnd = random(v * 733 + 211), S = [], up = [0, 0, 1];
    const trunk = (r, h, w = up, p = [0, 0, -0.5]) => S.push(prism(p, unit(w), r, h, 8, 'bark', rnd, { pale: kind === 'birch' }, 0, 0.05));
    const roots = (r) => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rnd(-0.3, 0.3); S.push(prism([Math.cos(a) * r, Math.sin(a) * r, 1.4], unit([Math.cos(a), Math.sin(a), -0.62]), r * 0.46, r * 1.7, 7, 'bark', rnd, { pale: kind === 'birch' }, 0.5, 0.2)); } };
    if (kind === 'palm') {
      // egilgan tana va pastga osilgan barglar
      const top = v ? 21 : 25, a0 = rnd(0, TAU), bend = v ? 3.4 : 2.2; let p = [0, 0, -0.5];
      for (let i = 0; i < 7; i++) { const k = (i + 1) / 7, n = [Math.cos(a0) * bend * k * k, Math.sin(a0) * bend * k * k, top * k], d = [n[0] - p[0], n[1] - p[1], n[2] - p[2]]; S.push(prism(p, unit(d), 1.35 - 0.5 * k, Math.hypot(...d) + 0.5, 8, 'bark', rnd, { gap: 0.4 }, 0, -0.12)); p = n; }
      roots(1.1);
      for (let i = 0; i < 11; i++) {
        const a = a0 + i / 11 * TAU + rnd(-0.15, 0.15), up0 = i % 2 ? 0.75 : 0.25, l = rnd(3, 3.7); let c = [...p], h = up0;
        for (let j = 0; j < 4; j++) { const w = unit([Math.cos(a), Math.sin(a), h]), m = c.map((x, k) => x + w[k] * l * 0.45); S.push(ell(m, [[1, 1.35, 1.15, 0.6][j], 0.34, l * 0.62], w, 'leaf', { frond: 1, gap: 0.5 })); c = c.map((x, k) => x + w[k] * l * 0.86); h -= 0.62; }
      }
      for (let i = 0; i < 4; i++) { const a = rnd(0, TAU); S.push(ell([p[0] + Math.cos(a) * 1.1, p[1] + Math.sin(a) * 1.1, p[2] - 1], [0.8, 0.8, 0.8], up, 'bark')); }
    } else if (kind === 'cactus') {
      const stem = (q, w, r, h) => S.push(prism(q, unit(w), r, h, 9, 'leaf', rnd, { rib: 1, gap: 0.6 }, 0.9));
      const H = v === 1 ? 18 : 13; stem([0, 0, -0.5], up, 2.1, H);
      const arms = v === 1 ? [[-0.75, 6, 7], [2.4, 8.5, 5.5]] : [[2.3, 5, 5], [-0.8, 4, 6.5], [0.8, 6.5, 3.5]];
      for (const [a, z, h] of arms) { const d = [Math.cos(a), Math.sin(a)]; stem([d[0] * 1.2, d[1] * 1.2, z], [d[0], d[1], 0.25], 1.15, 4); stem([d[0] * 4.4, d[1] * 4.4, z + 0.3], up, 1.3, h); }
      S.push(ell([0, 0, H - 0.3], [0.8, 0.8, 0.7], up, 'bloom'));
    } else if (kind === 'saxaul') {
      // qiyshiq quruq shoxlar, uchida siyrak ko'katlar
      const n = v === 2 ? 6 : 5; roots(1.2);
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd(-0.3, 0.3), w = unit([Math.cos(a) * rnd(0.4, 0.8), Math.sin(a) * rnd(0.4, 0.8), 1]), l = rnd(5, 7), e = w.map((x) => x * l), w2 = unit([w[0] + rnd(-0.6, 0.6), w[1] + rnd(-0.6, 0.6), 0.8]), l2 = rnd(3.5, 5.5), f = e.map((x, k) => x + w2[k] * l2);
        trunk(0.95, l + 0.5, w); trunk(0.6, l2 + 0.4, w2, e);
        for (let j = 0; j < 7; j++) { const r = rnd(1, 1.9), c = [f[0] + rnd(-2.4, 2.4), f[1] + rnd(-2.4, 2.4), f[2] + rnd(-1.6, 1.8)]; S.push(ell(c, [r, r, r * 0.6], unit([rnd(-0.4, 0.4), rnd(-0.4, 0.4), 1]), 'leaf', { lobe: [0, 0, 7], gap: 0.8 })); }
      }
    } else if (kind === 'fir') {
      const slim = v === 4, T = slim ? 8 : 7, R = slim ? 6.6 : 8.8, top = slim ? 29 : 27; trunk(1.25, 8); roots(1.2);
      for (let t = 0; t < T; t++) {
        const k = t / T, z = 5.5 + (top - 7) * k ** 0.92, r = R * (1 - k) ** 0.9 + 1, n = Math.max(5, Math.round(10 - t * 0.8)), a0 = rnd(0, TAU);
        S.push(ell([0, 0, z + 0.8], [r * 0.55, r * 0.55, 2.4], up, 'leaf', { crown: 0.3, dark: 0.12 }));
        for (let i = 0; i < n; i++) { const a = a0 + (i + rnd(-0.2, 0.2)) / n * TAU, l = r * rnd(0.86, 1.1), d = unit([Math.cos(a), Math.sin(a), -0.52]); S.push(ell([d[0] * l * 0.52, d[1] * l * 0.52, z + 1.2 + d[2] * l * 0.5], [r * 0.2 + 0.55, 0.95 + r * 0.05, l * 0.56], d, 'leaf', { needle: d, out: l, gap: 0.6 })); }
      }
      S.push(ell([0, 0, top - 0.6], [0.8, 0.8, 2.6], up, 'leaf', { needle: up, out: 1 }));
    } else {
      // tojning yirik bo'laklari: [x, y, z, radius]
      const lobes = { 0: [[0, 0, 19, 6.4], [5.2, 1.4, 14.6, 5], [-4.4, 3.4, 15, 5], [0.6, -5.4, 15.4, 4.8], [1.6, 5.6, 13.6, 4.4], [-5, -2.6, 15.6, 4.4], [5, -4, 16.4, 4]], 2: [[3.6, -3, 19.4, 5.2], [-3.6, 3.4, 16.4, 5.4], [5.4, 1.6, 14.4, 4.4], [0.4, 0, 21.6, 4.2], [-1.6, -4.6, 15, 4.2], [1.4, 5.4, 13.6, 4]], 3: [[0, 0, 24, 3.6], [1.4, -1.2, 19.8, 4.4], [-1.6, 1.8, 17, 4.6], [2.6, 1.6, 14.4, 4], [-2, -2.4, 13.8, 3.6]], 5: [[0, 0, 24, 5], [3, -1.8, 19.4, 5], [-3, 2.4, 18.4, 5.2], [3.4, 3, 14.6, 4.6], [-2.6, -3.6, 15, 4.6], [0.6, 0.4, 14, 5]] }[v];
      if (kind === 'birch') { trunk(1.05, 17, [0.04, -0.03, 1]); trunk(0.6, 8, [0.4, 0.25, 1], [0.3, 0.2, 8]); roots(0.9); } else { trunk(v === 0 ? 2 : 1.7, 12); trunk(1, 9, [0.55, -0.35, 1], [0, 0, 5]); trunk(0.9, 8, [-0.5, 0.5, 1], [0, 0, 5.5]); roots(1.9); }
      for (const [x, y, z, r] of lobes) {
        S.push(ell([x, y, z], [r * 0.86, r * 0.86, r * 0.78], up, 'leaf', { crown: 1, dark: 0.16, lobe: [x, y, z] })); const n = Math.round(r * 3.6);
        for (let i = 0; i < n; i++) { const h = 1 - (i + 0.5) / n * 1.62, q = Math.sqrt(1 - h * h), a = i * 2.39996 + rnd(-0.3, 0.3), d = [Math.cos(a) * q, Math.sin(a) * q, h], b = r * rnd(0.3, 0.44); S.push(ell([x + d[0] * r * 0.8, y + d[1] * r * 0.8, z + d[2] * r * 0.72], [b, b, b * 0.8], unit([d[0], d[1], d[2] + 0.8]), 'leaf', { lobe: [x, y, z], gap: 1 })); }
      }
    }
    shapes.set(key, S); return S;
  }
  function tree(v, s, pre) {
    const dry = pre === 'd', S = shape(v, dry), C = leaf[pre + (dry ? DRY : KIND)[v]], snow = pre === 'w', fine = s > 2, top = Math.max(...S.map((q) => q.c[2]));
    return draw(S, s, (q, p, n, i) => {
      const [x, y, z] = p, g = n3(x * 1.5 + v * 5, y * 1.5, z * 1.5);
      if (q.mat === 'bloom') return ramp(BLOOM, 0.3 + 0.6 * i.nl);
      if (q.mat === 'bark') { const B = q.pale ? PALE : BARK; let t = 0.12 + 0.6 * i.nl * (0.35 + 0.65 * i.sun) + 0.22 * i.ao + (n3(x * 2.6, y * 2.6, z * 0.5) - 0.5) * 0.4; if (q.pale && n3(x * 0.8 + 3, y * 0.8, z * 2.4) > 0.63) t = 0; return ramp(B, t); }
      const m = q.needle ? unit([n[0] + p[0] / q.out * 0.5, n[1] + p[1] / q.out * 0.5, n[2] + 0.25]) : q.lobe ? unit([n[0] + (x - q.lobe[0]) * 0.14, n[1] + (y - q.lobe[1]) * 0.14, n[2] + (z - q.lobe[2]) * 0.14]) : n;
      let t = 0.06 + 0.56 * Math.max(0, dot(m, light())) * (0.42 + 0.58 * i.sun) + 0.1 * Math.max(0, m[2]) + 0.16 * z / top - (q.dark || 0); t *= 0.66 + 0.34 * i.ao;
      const w = q.needle ? n3(x * 2.2 + z, y * 2.2 - z, z * 0.9 + 3) : fine ? n3(x * 2.6 + 7, y * 2.6, z * 2.6 + v) : g; t += (w - 0.5) * (q.rib ? 0.1 : fine ? 0.34 : 0.24); if (q.rib && i.edge < 0.22) t += 0.16; if (q.frond) t += 0.07;   // barg va igna donadorligi
      if (snow && n[2] + (g - 0.5) * 0.8 > (q.needle ? 0.62 : 0.6) && i.ao > 0.45) return ramp(SNOW, 0.2 + 0.7 * i.nl * (0.4 + 0.6 * i.sun));
      return ramp(C, Math.floor(clip(t, 0, 0.99) * 8 + 0.5) / 8);                                              // pog'onali ranglar: piksel-art ko'rinishi
    }, fine ? 3 : 2);
  }
  return { tree, rock, ore, KINDS: KIND.length, PRE: Object.keys(WOODS), one: (k, s) => k === 'tree' ? tree(0, s, '') : k === 'rock' ? rock(2, s, 0) : ore(5, 1, 'ore', s) };
};
