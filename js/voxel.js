'use strict';
// Vokselli sprite renderer: texnika va binolar kichik 3D voksel modellaridan har bir yo'nalish uchun
// piksel-art sprite'ga aylantiriladi (90-yillar izometrik RTS o'yinlaridagi kabi oldindan "render" qilingan
// sprite'lar). Har bir piksel: material rampasidan bitta rang, yorug'lik pog'onali, metallda yaltirash,
// qora kontur, chuqurlik farqidan ichki chiziqlar va yerga tushgan soya.
TB.VX = (function () {
  // ---------- Model quruvchi ----------
  // Koordinatalar: x — old tomon, y — chap/o'ng, z — yuqori. Model markazi (0,0), yer z=0.
  function Model(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.ox = sx / 2; this.oy = sy / 2;
    this.v = new Uint8Array(sx * sy * sz);
  }
  const MP = Model.prototype;
  MP.idx = function (x, y, z) { return (z * this.sy + y) * this.sx + x; };
  MP.get = function (x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return 0;
    return this.v[(z * this.sy + y) * this.sx + x];
  };
  // fn(x, y, z) model markaziga nisbatan voksel markazida tekshiriladi; m — material (0 = o'chirish)
  MP.fill = function (x0, x1, y0, y1, z0, z1, m, fn) {
    const ax0 = Math.max(0, Math.floor(x0 + this.ox)), ax1 = Math.min(this.sx, Math.ceil(x1 + this.ox));
    const ay0 = Math.max(0, Math.floor(y0 + this.oy)), ay1 = Math.min(this.sy, Math.ceil(y1 + this.oy));
    const az0 = Math.max(0, Math.floor(z0)), az1 = Math.min(this.sz, Math.ceil(z1));
    for (let z = az0; z < az1; z++) for (let y = ay0; y < ay1; y++) for (let x = ax0; x < ax1; x++) {
      const cx = x + 0.5 - this.ox, cy = y + 0.5 - this.oy, cz = z + 0.5;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1 || cz < z0 || cz > z1) continue;
      if (fn && !fn(cx, cy, cz)) continue;
      this.v[(z * this.sy + y) * this.sx + x] = m;
    }
    return this;
  };
  MP.box = function (x0, x1, y0, y1, z0, z1, m) { return this.fill(x0, x1, y0, y1, z0, z1, m); };
  // Ikki tomoni (y bo'yicha) simmetrik quti
  MP.sbox = function (x0, x1, y0, y1, z0, z1, m) { this.fill(x0, x1, y0, y1, z0, z1, m); return this.fill(x0, x1, -y1, -y0, z0, z1, m); };
  // Old/orqa tomoni qiya quti: tepa balandligi x bo'yicha zA (x0 da) dan zB (x1 da) ga o'zgaradi
  MP.slope = function (x0, x1, y0, y1, z0, zA, zB, m) {
    return this.fill(x0, x1, y0, y1, z0, Math.max(zA, zB), m, (x, y, z) => z <= zA + (zB - zA) * ((x - x0) / (x1 - x0)));
  };
  // Silindrlar: o'q bo'yicha
  MP.cylZ = function (cx, cy, r, z0, z1, m) { return this.fill(cx - r, cx + r, cy - r, cy + r, z0, z1, m, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r); };
  MP.cylY = function (cx, cz, r, y0, y1, m) { return this.fill(cx - r, cx + r, y0, y1, cz - r, cz + r, m, (x, y, z) => (x - cx) ** 2 + (z - cz) ** 2 <= r * r); };
  MP.cylX = function (x0, x1, cy, cz, r, m) { return this.fill(x0, x1, cy - r, cy + r, cz - r, cz + r, m, (x, y, z) => (y - cy) ** 2 + (z - cz) ** 2 <= r * r); };
  // Ixtiyoriy chiziq bo'ylab silindr (masalan, ko'tarilgan to'p stvoli)
  MP.rod = function (ax, ay, az, bx, by, bz, r, m) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz;
    return this.fill(Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.min(ay, by) - r, Math.max(ay, by) + r, Math.min(az, bz) - r, Math.max(az, bz) + r, m, (x, y, z) => {
      let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / L2;
      if (t < 0 || t > 1) return false;
      const px = ax + dx * t - x, py = ay + dy * t - y, pz = az + dz * t - z;
      return px * px + py * py + pz * pz <= r * r;
    });
  };
  MP.sphere = function (cx, cy, cz, r, m, zmin = -1e9) { return this.fill(cx - r, cx + r, cy - r, cy + r, Math.max(zmin, cz - r), cz + r, m, (x, y, z) => (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 <= r * r); };
  // Yuqoridan qaraganda ko'pburchak (prizma): pts — [[x,y],...] qavariq
  MP.prism = function (pts, z0, z1, m) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return this.fill(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), z0, z1, m, (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    });
  };
  // Mavjud vokselni boshqa materialga bo'yash (faqat to'la kataklar)
  MP.paint = function (x0, x1, y0, y1, z0, z1, m, fn) {
    return this.fill(x0, x1, y0, y1, z0, z1, m, (x, y, z) => {
      const v = this.get(Math.floor(x + this.ox), Math.floor(y + this.oy), Math.floor(z));
      return v !== 0 && (!fn || fn(x, y, z));
    });
  };
  function model(sx, sy, sz) { return new Model(sx, sy, sz); }

  // ---------- Materiallar ----------
  // Har biri: 5 pog'onali rampa (qorong'idan yorug'ga), hl — yaltirash rangi, glow — yorug'likka bog'liq emas
  const MAT = {
    1: { name: 'steel', r: ['#24231f', '#3c3a35', '#5b5850', '#7f7b70', '#a6a296'], hl: '#e4e1d6', metal: 1 },
    2: { name: 'dark', r: ['#0f0e0c', '#1a1916', '#272521', '#36342f', '#4a4842'], hl: '#7d7a70', metal: 0.6 },
    3: { name: 'tread', r: ['#0d0c0b', '#191816', '#26241f', '#34322c', '#45423b'], hl: '#5a574f' },
    4: { name: 'team', team: 0 },        // jamoa rangi (harbiy, xira)
    5: { name: 'teamB', team: 1 },       // jamoa rangi (yorqin: chiziqlar, gerb)
    6: { name: 'glass', r: ['#0b1826', '#12304a', '#1d5274', '#3d84ab', '#86c3df'], hl: '#e6f6ff', metal: 1.4 },
    7: { name: 'gold', r: ['#3d2c08', '#6e530d', '#a17d16', '#d4ad2c', '#f2d65a'], hl: '#fff6c0', metal: 1 },
    8: { name: 'lightY', glow: '#ffd23a' },
    9: { name: 'lightR', glow: '#ff4a2e' },
    10: { name: 'lightG', glow: '#58f070' },
    11: { name: 'white', r: ['#5a5852', '#8a877e', '#b4b0a5', '#d8d4c8', '#f2efe6'], hl: '#ffffff' },
    12: { name: 'concrete', r: ['#3b3934', '#57544c', '#757166', '#948f82', '#b3ad9e'], hl: '#d2ccbc' },
    13: { name: 'rust', r: ['#2b170d', '#4a2814', '#6c3c1d', '#8f5428', '#b06c37'], hl: '#d49a62' },
    14: { name: 'olive', r: ['#1b1f10', '#2c331a', '#414a26', '#5a6634', '#748345'], hl: '#a7b36e', metal: 0.5 },
    15: { name: 'brick', r: ['#2a120c', '#4a2015', '#6e3220', '#8e452c', '#ad5d3c'], hl: '#cf8a63' },
    16: { name: 'roof', r: ['#1d1b1a', '#2f2b29', '#433e3a', '#5a534d', '#736a62'], hl: '#968b80' },
    17: { name: 'violet', r: ['#1d1036', '#33205e', '#4f3590', '#7a5ad8', '#b9a4ff'], hl: '#efe8ff', metal: 1.2 },
    18: { name: 'wood', r: ['#26180c', '#3f2a15', '#5c3f20', '#7b5730', '#9c7443'], hl: '#c09a68' },
    19: { name: 'lightB', glow: '#7fd8ff' },
    20: { name: 'fire', glow: '#ff8a2a' },
    21: { name: 'khaki', r: ['#2a2516', '#463d24', '#665a37', '#88794b', '#a99962'], hl: '#d2c38c', metal: 0.4 },
    22: { name: 'water', r: ['#0b1d2e', '#123049', '#1a4566', '#285f86', '#3e7ea6'], hl: '#a8d4e6' },
    23: { name: 'skin', r: ['#3b2416', '#5e3a22', '#875733', '#a87348', '#c99c76'], hl: '#e2bf9c' },
    25: { name: 'leaf', r: ['#13230c', '#1e3712', '#2c4f19', '#3f6b22', '#58892e'], hl: '#86b04a' },
    26: { name: 'pine', r: ['#0c1a10', '#132817', '#1c3a20', '#27502a', '#356636'], hl: '#5a8a52' },
    27: { name: 'rock', r: ['#2c2924', '#433f37', '#5d574c', '#787064', '#958c7e'], hl: '#b8af9e' },
    28: { name: 'bark', r: ['#1e140b', '#2f2012', '#42301b', '#574026', '#6c5232'], hl: '#8a6c48' },
    29: { name: 'leafL', r: ['#1d300f', '#2c4815', '#3f621d', '#567f27', '#729c34'], hl: '#a3c561' },
    30: { name: 'ore', r: ['#1a1e23', '#30363e', '#4c5560', '#727d89', '#a4afbb'], hl: '#eef4fb', metal: 1.3 },   // temir ruda
    24: { name: 'blood', r: ['#2a0806', '#420d09', '#5c130d', '#761c12', '#8e2518'], hl: '#a83020' },
  };
  const M = {}; for (const k in MAT) M[MAT[k].name] = +k;

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
  // Jamoa rampalari: faction 0 — ko'k-po'lat, 1 — qizil-qo'ng'ir, 2 — neytral
  const TEAM_R = {
    0: { r: ['#101a2c', '#1d3050', '#2c4a78', '#4069a3', '#6690c8'], b: ['#12224a', '#1f3f86', '#2f5fc0', '#4f86e6', '#8cb6ff'] },
    1: { r: ['#2a0f0c', '#4c1a14', '#73261c', '#9a3628', '#c04e3a'], b: ['#3e0c0a', '#721812', '#a8241b', '#da3a2a', '#ff7a60'] },
    2: { r: ['#2c271e', '#4a4232', '#6a5f4a', '#8c7f66', '#ad9f84'], b: ['#3a3226', '#5e5342', '#837560', '#a8987d', '#cbbb9e'] },
  };
  // "Quyoshli tosh" sinov uslubi (docs/yangi-uslub.md): ?uslub=quyosh bilan yoqiladi
  // Uslub: avval ?uslub= (sinov), keyin sozlamalardagi tanlov (style: 'ink' yoki bo'sh = klassik)
  const URL_STYLE = ((location.search.match(/[?&]uslub=(\w+)/) || [])[1]) || '';
  let SAVED_STYLE = '';
  try { SAVED_STYLE = (TB.Storage && TB.Storage.settings().style) || ''; } catch (e) { SAVED_STYLE = ''; }
  const STYLE = URL_STYLE || (SAVED_STYLE === 'ink' ? 'ink' : '');
  const STYLE_Q = STYLE === 'quyosh', STYLE_T = STYLE === 'terrakota', STYLE_I = STYLE === 'ink';
  TB.STYLE = STYLE; TB.STYLE_Q = STYLE_Q; TB.STYLE_T = STYLE_T; TB.STYLE_I = STYLE_I;
  // Ramp rangini iliq zaytun tonga o'tkazadi va biroz yoritadi
  const toHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const qTone = (c) => mix(c, [140, 125, 82], 0.2).map((v) => Math.min(255, Math.round(v * 1.04)));
  const tTone = (c) => mix(c, [176, 110, 62], 0.22).map((v) => Math.min(255, Math.round(v * 1.06)));
  const QTEAM = {
    0: { r: ['#1a3354', '#2b5a92', '#3f7fc4', '#6aa0dc', '#a6cbef'], b: ['#1a3354', '#2b5a92', '#3f7fc4', '#6aa0dc', '#a6cbef'] },
    1: { r: ['#4a1a16', '#8c2e28', '#c4433a', '#dc6e5f', '#f2a79a'], b: ['#4a1a16', '#8c2e28', '#c4433a', '#dc6e5f', '#f2a79a'] },
  };
  const rampCache = {};
  function ramps(team) {
    if (rampCache[team]) return rampCache[team];
    const out = {};
    for (const k in MAT) {
      const m = MAT[k];
      if (m.glow) { const c = hex(m.glow); out[k] = { r: [c, c, c, c, c], hl: mix(c, [255, 255, 255], 0.6), glow: true }; continue; }
      let r = m.r, hl = m.hl;
      if (m.team !== undefined) { const t = TEAM_R[team] || TEAM_R[2]; r = m.team ? t.b : t.r; hl = '#ffffff'; }
      if (STYLE_I) {
        // ink-art: jamoa materiallari muted kobalt/qizil, boshqalari qog'oz-grafit shkalasi
        const INK_TEAM = { 0: ['#14283b', '#1d3d59', '#2B5B84', '#2c4f70', '#33597b'], 1: ['#4a1714', '#6e2420', '#A63A3A', '#8e3430', '#92403a'] };
        if (m.team !== undefined) {
          r = INK_TEAM[team] || INK_TEAM[0];
          hl = '#f2f0eb';
        } else if (m.name === 'leaf' || m.name === 'leafL') {
          // ink: daraxt barglari qog'oz tonida, soya tomoni grafit shtrixli
          r = m.name === 'leaf' ? ['#1e2022', '#4b4f50', '#8c8f88', '#c4c0b2', '#e4dfd2'] : ['#1e2022', '#5a5d58', '#9a9d94', '#cdc8b9', '#ebe6d9'];
          hl = '#f2f0eb';
        } else if (m.name === 'bark') {
          r = ['#1e2022', '#2e3132', '#45484a', '#5c5f60', '#7a7c78'];
          hl = '#f2f0eb';
        } else if (m.name === 'ore') {
          // ink: ruda tilla-jigarrang urg'u (#C88A2E) shkalasida
          r = ['#5a3d14', '#8a5f22', '#C88A2E', '#d9a656', '#eccb8a'];
          hl = '#f2f0eb';
        } else if (r) {
          // har bir rangning yorqinligini qog'oz shkalasiga (grafit -> qog'oz) moslaymiz
          const L = (c) => { const v = hex(c); return (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255; };
          const mix2 = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
          const G = [0x1e, 0x20, 0x22], P = [0xf2, 0xf0, 0xeb];
          r = r.map((c) => { const t = 0.5 + L(typeof c === 'string' ? c : c) * 0.5; return toHex(mix2(G, P, t)); });
          hl = hl ? toHex(mix2(G, P, 0.95)) : hl;
        }
      } else if (STYLE_Q || STYLE_T) {
        const tone = STYLE_T ? tTone : qTone;
        if (m.team !== undefined && QTEAM[team]) { r = QTEAM[team].r; hl = '#ffffff'; }
        else if (r) { r = r.map((c) => toHex(tone(typeof c === 'string' ? hex(c) : c))); hl = hl ? toHex(tone(hex(hl))) : hl; }
      }
      out[k] = { r: r.map(hex), hl: hex(hl), metal: m.metal !== undefined ? m.metal : (m.team !== undefined ? 0.8 : 0) };
    }
    return (rampCache[team] = out);
  }

  // ---------- Render ----------
  const LX = -0.28, LY = 0.42, LZ = 0.86; // yorug'lik: yuqori-chapdan
  const LN = Math.hypot(LX, LY, LZ);
  const L = [LX / LN, LY / LN, LZ / LN];
  const V = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)]; // tomoshabin yo'nalishi
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const OUTLINE = [14, 12, 10];

  // Har bir sirt vokseli uchun normal (atrofdagi bo'sh kataklarga qarab), bir marta hisoblanadi
  function prepare(m) {
    if (m.surf) return m.surf;
    const list = [];
    for (let z = 0; z < m.sz; z++) for (let y = 0; y < m.sy; y++) for (let x = 0; x < m.sx; x++) {
      const v = m.v[(z * m.sy + y) * m.sx + x];
      if (!v) continue;
      if (m.get(x + 1, y, z) && m.get(x - 1, y, z) && m.get(x, y + 1, z) && m.get(x, y - 1, z) && m.get(x, y, z + 1) && (z === 0 || m.get(x, y, z - 1))) continue;
      let nx = 0, ny = 0, nz = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy && !dz) continue;
        if (dz === -1 && z === 0) continue; // yer ostini bo'sh deb hisoblamaymiz
        if (!m.get(x + dx, y + dy, z + dz)) { const w = 1 / Math.hypot(dx, dy, dz); nx += dx * w; ny += dy * w; nz += dz * w; }
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      list.push(x + 0.5 - m.ox, y + 0.5 - m.oy, z + 0.5, nx / nl, ny / nl, nz / nl, v);
    }
    return (m.surf = new Float32Array(list));
  }

  // angle: model old tomoni (x) dunyoda qaysi yo'nalishga qaragan; Z: piksel/dunyo birligi; s: voksel o'lchami (dunyo birligida)
  // Natija: { c: canvas, ox, oy } — anchor model markazining yerdagi nuqtasi
  function render(m, angle, team, Z, opts = {}) {
    const s = opts.scale || 1;
    const surf = prepare(m);
    const R = ramps(team);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const rad = Math.hypot(m.sx, m.sy) / 2 * s + 1;
    const lift = opts.lift || 0; // havoda (vertolyot): soya pastda qoladi
    // Soya siljishi uchun kanvas chetida joy: havodagi (lift) va baland qismlarning soyasi kesilmasin
    const shx0 = -L[0] / L[2], shy0 = -L[1] / L[2];
    const shPad = Math.ceil((Math.abs(shx0) + Math.abs(shy0)) * (lift + m.sz * s) * Z) + 2;
    const W = Math.ceil((rad * 4 + 8) * Z) + 2 + shPad * 2, Hh = Math.ceil((rad * 2 + m.sz * s + lift + 10) * Z) + 2 + shPad;
    const ox = Math.round(W / 2), oy = Math.round((rad + m.sz * s + lift + 4) * Z) + shPad;
    const N = W * Hh;
    const depth = new Float32Array(N).fill(-1e9);
    const mat = new Uint8Array(N), lev = new Float32Array(N), spec = new Uint8Array(N), shadow = new Uint8Array(N);
    const sub = Z * s > 1.6 ? [0.12, 0.37, 0.63, 0.88] : Z * s > 0.8 ? [0.17, 0.5, 0.83] : [0.25, 0.75];
    const ns = sub.length;
    // Soya yo'nalishi (yerga proyeksiya)
    const shx = shx0, shy = shy0;
    for (let i = 0; i < surf.length; i += 7) {
      const x = surf[i], y = surf[i + 1], z = surf[i + 2];
      const v = surf[i + 6];
      // normalni aylantirish
      const nx0 = surf[i + 3], ny0 = surf[i + 4], nz = surf[i + 5];
      const nx = nx0 * ca - ny0 * sa, ny = nx0 * sa + ny0 * ca;
      const r = R[v];
      let lvl;
      if (r.glow) lvl = 4.2;
      else {
        const dl = nx * L[0] + ny * L[1] + nz * L[2];
        lvl = 0.55 + Math.max(0, dl) * 3.7 + Math.min(0, dl) * 0.6;
      }
      let sp = 0;
      if (r.metal) {
        const dl = nx * L[0] + ny * L[1] + nz * L[2];
        const rx = 2 * dl * nx - L[0], ry = 2 * dl * ny - L[1], rz = 2 * dl * nz - L[2];
        const rv = rx * V[0] + ry * V[1] + rz * V[2];
        if (rv > 1 - 0.035 * r.metal) sp = 1;
      }
      // soya (vokselning markazi bo'yicha)
      {
        const zs = z * s + lift;
        const wx = (x * ca - y * sa) * s + shx * zs, wy = (x * sa + y * ca) * s + shy * zs;
        const px = Math.floor(ox + (wx - wy) * Z), py = Math.floor(oy + ((wx + wy) / 2) * Z);
        for (let k = 0; k < 4; k++) {
          const qx = px + (k & 1), qy = py + (k >> 1);
          if (qx >= 0 && qy >= 0 && qx < W && qy < Hh) shadow[qy * W + qx] = 1;
        }
      }
      for (let a = 0; a < ns; a++) for (let b = 0; b < ns; b++) for (let c = 0; c < ns; c++) {
        const lx = x - 0.5 + sub[a], ly = y - 0.5 + sub[b], lz = z - 0.5 + sub[c];
        const wx = (lx * ca - ly * sa) * s, wy = (lx * sa + ly * ca) * s, wz = lz * s + lift;
        const px = Math.floor(ox + (wx - wy) * Z), py = Math.floor(oy + ((wx + wy) / 2 - wz) * Z);
        if (px < 0 || py < 0 || px >= W || py >= Hh) continue;
        const d = wx + wy + wz;
        const o = py * W + px;
        if (d > depth[o]) { depth[o] = d; mat[o] = v; lev[o] = lvl; spec[o] = sp; }
      }
    }
    const c = TB.PX.canvas(W, Hh);
    const g = c.getContext('2d');
    const img = g.createImageData(W, Hh);
    const out = img.data;
    const dk = opts.dark || 0; // shikast: rangni qoraytirish
    for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
      const o = py * W + px, q = o * 4;
      // Soya niqobi: faqat qora siluet (alpha 255); rang va kontur yo'q, keyin yagona shMask ga qo'yiladi
      if (opts.shadowOnly) { if (shadow[o]) { out[q] = 0; out[q + 1] = 0; out[q + 2] = 0; out[q + 3] = 255; } continue; }
      const v = mat[o];
      if (!v) {
        // kontur: qo'shni to'la piksel bo'lsa
        const nb = (px > 0 && mat[o - 1]) || (px < W - 1 && mat[o + 1]) || (py > 0 && mat[o - W]) || (py < Hh - 1 && mat[o + W]);
        if (nb) { out[q] = OUTLINE[0]; out[q + 1] = OUTLINE[1]; out[q + 2] = OUTLINE[2]; out[q + 3] = 255; }
        continue;
      }
      const r = R[v];
      let l = lev[o];
      if (!r.glow) {
        // ichki chiziqlar: qo'shni piksel ancha oldinda bo'lsa (chuqurlik sakrashi) — bir pog'ona qorong'i
        const d = depth[o];
        const jump = 4.2 * s;
        if ((px > 0 && mat[o - 1] && depth[o - 1] - d > jump) || (py > 0 && mat[o - W] && depth[o - W] - d > jump) ||
            (px < W - 1 && mat[o + 1] && depth[o + 1] - d > jump) || (py < Hh - 1 && mat[o + W] && depth[o + W] - d > jump)) l -= 1.3;
        l += (BAYER[(py & 3) * 4 + (px & 3)] / 16 - 0.5) * 0.45 - dk;
      }
      let col;
      if (spec[o] && !r.glow) col = r.hl;
      else col = r.r[Math.max(0, Math.min(4, Math.floor(l)))];
      out[q] = col[0]; out[q + 1] = col[1]; out[q + 2] = col[2]; out[q + 3] = 255;
    }
    if (STYLE_I && !opts.shadowOnly) {
      // ink-art: siluet konturi (grafit, 1px) — bo'sh piksel bilan chegarada
      const src = new Uint8Array(W * Hh);
      for (let i = 0; i < W * Hh; i++) src[i] = out[i * 4 + 3] ? 1 : 0;
      const ink = [0x1e, 0x20, 0x22];
      for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
        const o = py * W + px;
        if (!src[o]) continue;
        const edge = (px === 0 || py === 0 || px === W - 1 || py === Hh - 1 ||
          !src[o - 1] || !src[o + 1] || !src[o - W] || !src[o + W]);
        if (edge) { const q = o * 4; out[q] = ink[0]; out[q + 1] = ink[1]; out[q + 2] = ink[2]; continue; }
        // yon yuzlar (qorong'iroq qog'oz tonlari): diagonal shtrix
        const q = o * 4, lum = (out[q] * 0.3 + out[q + 1] * 0.59 + out[q + 2] * 0.11);
        const mx = Math.max(out[q], out[q + 1], out[q + 2]), mn = Math.min(out[q], out[q + 1], out[q + 2]);
        if (lum < 200 && lum > 60 && mx - mn < 26 && ((px + py) & 3) === 0) {
          out[q] = out[q] * 0.6 + ink[0] * 0.4; out[q + 1] = out[q + 1] * 0.6 + ink[1] * 0.4; out[q + 2] = out[q + 2] * 0.6 + ink[2] * 0.4;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return { c, ox, oy };
  }

  // Burchakni N yo'nalishga yaxlitlash
  const QN = 32;
  const qdir = (a) => ((Math.round(a / (Math.PI * 2) * QN) % QN) + QN) % QN;
  const cache = new Map();
  // Keshlangan sprite: key bo'yicha bir marta render qilinadi
  function sprite(key, make) {
    let s = cache.get(key);
    if (!s) { if (cache.size > 4000) cache.clear(); s = make(); cache.set(key, s); }
    return s;
  }

  return { model, M, render, qdir, QN, sprite, ramps, clear: () => cache.clear() };
})();
