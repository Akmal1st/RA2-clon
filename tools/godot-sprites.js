// Sprite va ikonkalarni yangi uslubda qayta yasaydi: data/atlas*.png, sprites.json, icons.png.
//   node tools/godot-sprites.js [--model=arxiv.tar.gz yoki papka] [--korish=rasm.png kalit kalit ...] [--ikonka=1] [--tasvir=papka: faqat 256x256 tasvirlar, papkaga oddiy nusxasi bilan; --faqat=ltank,hq — shulardan tanlanganlari]
// Texnika modellari tools/godot-vehicles.js da, qolgan voksel modellar loyihada emas, arxivda turadi (AGENTS.md, "Grafika va ovoz manbasi"); bu yerda faqat uslub.
// Har model 3x kattalikda chuqurlik/material/normal qatlamlariga chiziladi, bo'yaladi, keyin 3x3 o'rtacha bilan kichraytiriladi.
// Alfa ma'nosi (team.gdshader va Sprites.decode shuni o'qiydi):
//   0..200 — chet (qoplash * 200); 210 — yonadigan piksel (oyna, chiroq); 215..255 — to'liq, jamoa rangi ulushi = (255 - a) / 40
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const OUT = path.join(__dirname, '../godot/data/'), Z = 3, TAU = Math.PI * 2, QN = 32;
const args = process.argv.slice(2), opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);

// ---------- Ranglar ----------
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const INK = hex('#1a1838');
const MATS = { 1: '#b9b6bd', 2: '#474a7a', 3: '#3d3f70', 6: '#ffc850', 7: '#f2b93a', 8: '#ffe876', 9: '#ff6048', 10: '#a8f070', 11: '#fbf3e2', 12: '#c2b6a4', 13: '#c06a3a', 14: '#7f9a44',
  15: '#d0693f', 16: '#7f86a8', 17: '#8a74e0', 18: '#b07a48', 19: '#bff0ff', 20: '#ff9a3a', 21: '#e0c06a', 22: '#659fd8', 23: '#f2bf92', 24: '#a03040', 25: '#3f9a42', 26: '#2a6a4a', 27: '#b5b0b6',
  28: '#7a5344', 29: '#7cc84e', 30: '#7f9ee0' };
const CARS = { ...MATS, 1: '#868a8f', 2: '#2b2d32', 3: '#37342e', 6: '#6fb0c8', 7: '#c99a34', 8: '#ffe08a', 9: '#ff5a3a', 11: '#d8d4c4', 12: '#9a968a', 13: '#7d4a2c', 14: '#5a6044', 15: '#8a4a34', 16: '#4e535a',
  17: '#8a78d8', 18: '#80603a', 21: '#a08c5a', 30: '#7086bd', 33: '#dcd8cc' };
const pal = (m, a, b) => { const p = []; for (const k in m) p[k] = hex(m[k]); p[4] = hex(a); p[5] = hex(b); return p; };
const PAL = [pal(MATS, '#2f6fd0', '#4f9af0'), null, pal(MATS, '#e8a24a', '#d0693f')], CAR = pal(CARS, '#3c78da', '#3269cc');   // texnika va robotlar: 5 — jamoa rangi, 16 (texnika) va 30 (robot) — to'q zirh
// Binolar: loyli beton, qora metall; robotlar: to'q zirh (30) va och metall. Neytral (jamoasiz) binolarda kamuflyaj qumrang
const BLDS = { ...CARS, 1: '#73767a', 2: '#34363c', 3: '#33322e', 6: '#ffc163', 8: '#ffe08a', 11: '#c4c1b4', 12: '#98948a', 13: '#8a5232', 15: '#8c5440', 16: '#55504e', 18: '#7c5e3e', 21: '#998a62', 22: '#2f688f', 27: '#77736c', 30: '#7086bd' };
const BASE = pal({ ...BLDS, 6: '#86d8ee', 11: '#c2c4c4', 12: '#86878a', 21: '#827a62', 31: '#4e535a', 32: '#6d7279' }, '#3c78da', '#3269cc');   // jamoali bino: 31 — zirh, 32 — devor paneli (godot-armour.js), oynalari havorang
const BLD = pal(BLDS, '#3c78da', '#4f94ff'), BOT = pal({ ...CARS, 1: '#868a8f', 2: '#2b2d32', 7: '#d09a30', 11: '#c6c8c6', 30: '#4b5057' }, '#3c78da', '#3269cc'), SAND = [hex('#a08a5e'), hex('#6a5f42'), hex('#45463c')];
// Qum Legioni: bronza zirh, qumtosh devor, jez va zang, qahrabo chiroq va deraza
const EDGE_N = [206, 222, 236];   // Shimol zirhining qirrasi: sovuq po'lat
const EDGE = [226, 214, 198];   // Legion zirhining yeyilgan, yaltiroq qirrasi
const SANDY = { 1: '#85807c', 2: '#1f1d20', 3: '#39373a', 6: '#ffb32c', 7: '#e3a01e', 11: '#8b8379', 12: '#625c59', 13: '#6b5232', 14: '#47423f', 15: '#7a5a30', 16: '#4b4645', 18: '#6a5236', 19: '#ffb84a', 21: '#57504c', 31: '#45434a', 32: '#5f5c5b' };
const LCAR = pal({ ...CARS, ...SANDY, 13: '#55504b', 15: '#6a625b', 18: '#4f4a47' }, '#3c78da', '#3269cc'), LBOT = pal({ ...CARS, ...SANDY, 30: '#4a4544' }, '#3c78da', '#3269cc'), LBASE = pal({ ...BLDS, ...SANDY }, '#3c78da', '#3269cc');
const ONLY = new Set(['grenad', 'flame', 'guard', 'bomber', 'medic', 'rtruck', 'sub', 'seismic', 'scorpion', 'scout_grenad', 'scout_guard', 'vortex', 'missile', 'howitzer', 'flak', 'bazaar']), legion = (k) => ONLY.has(k) || k.endsWith('_l');   // faqat Legionda bor turlar
const CAMO = [hex('#4474c4'), hex('#223f78'), hex('#34383a')], MUD = hex('#6b5338'), BARE = hex('#c4bdae');   // och, to'q, metall; loy; qirilgan joy
const GLOW = new Set([8, 9, 10, 19, 20]);
const clip = (v, a, b) => Math.max(a, Math.min(b, v));

// 3 o'lchamli silliq shovqin: kamuflyaj va loy dog'lari
const R3 = new Float32Array(32768); { let s = 7; for (let i = 0; i < R3.length; i++) { s = (s * 1103515245 + 12345) % 2147483648; R3[i] = s / 2147483648; } }
function n3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Q = Math.floor(z); let u = x - X, v = y - Y, w = z - Q, o = 0;
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  for (let k = 0; k < 8; k++) o += R3[((X + (k & 1)) & 31) * 1024 + ((Y + (k >> 1 & 1)) & 31) * 32 + ((Q + (k >> 2)) & 31)] * (k & 1 ? u : 1 - u) * (k & 2 ? v : 1 - v) * (k & 4 ? w : 1 - w);
  return o;
}

// ---------- Modellar ----------
function load(dir) {
  const c = { console, Math, Uint8Array, Float32Array, Map, Object, Array }; c.window = c; c.TB = {}; vm.createContext(c);
  for (const f of ['js/util.js', 'js/config.js', 'js/voxel.js', 'js/vxmodels.js', 'js/vxbuild.js', 'tools/godot-models.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c, { filename: f });
  vm.runInContext('godotExtend()', c);
  // robot modellarida o'ng tomon chegaralari teskari berilgan (y0 > y1): tartibga solinmasa ikkinchi gusenitsa va truba chizilmaydi
  const VX = c.TB.VX, raw = VX.model; VX.model = (...a) => { const m = raw(...a), fill = m.fill; m.fill = function (x0, x1, y0, y1, ...r) { return fill.call(m, x0, x1, Math.min(y0, y1), Math.max(y0, y1), ...r); }; return m; };
  return c;
}

let TB, M, CARS3, DRESS, NEWB, MAIL, LEG;   // CARS3 — texnika modellari (godot-vehicles.js), DRESS — binolar jihozi (godot-dress.js)
// ---------- Quyosh ----------
// Har mavzuda (look.gd) soyaning ekrandagi yo'nalishi va uzunligi: 1 birlik balandlikka [o'ngga, pastga] siljish. O'yin shu sonlarni sprites.json dan o'qiydi.
const SUNS = { tong: [1.35, 0.16], kun: [0.814, -0.081], shom: [-1.3, 0.12], tun: [0.55, 0.3], kuz: [0.95, 0.12], qish: [1.15, -0.2] }, SUN = Object.keys(SUNS);
const world = ([dx, dy]) => [dy + dx / 2, dy - dx / 2];   // yerdagi siljish (dunyo x, y)
// Obyektning o'zi ikki xil yoritiladi: DAY — quyosh chapda, DUSK — o'ngda (soyasi chapga ketadigan mavzular uchun alohida atlas)
const DAY = [-0.28 / 0.997, 0.42 / 0.997, 0.86 / 0.997], DUSK = [DAY[1], DAY[0], DAY[2]]; let LIGHT = DAY;
// ---------- Chizish ----------
// o: { team, car (harbiy bo'yoq: 1 — texnika, 2 — bino, 3 — robot; bo'lmasa tabiat), cell (kamuflyaj katagi, birlikda), scale, line (kontur), fine (256 lik tasvir: mayda detallar), cast, lift, dark, snow, off (dog'lar surilishi), mud (loy, 0..1), gain, ink (yorqinlik va kontur rangi: ikonkalar qora panelda), noShadow }; m.k — voksel o'lchami, m.ant — antennalar
function render(m, ang, o = {}) {
  const zoom = o.scale || 1, s = zoom * (m.k || 1), lift = o.lift || 0, ca = Math.cos(ang), sa = Math.sin(ang), rad = Math.hypot(m.sx, m.sy) / 2 * s + 2;
  const W = Math.ceil(rad * 2.9) * 3 + 6, H = Math.ceil(rad * 1.5 + m.sz * s + lift + 22) * 3, ox = Math.ceil(W / 6) * 3, oy = Math.ceil(rad * 0.75 + m.sz * s + lift + 16) * 3, N = W * H;
  const dep = new Float32Array(N).fill(-1e9), mat = new Uint8Array(N), nrm = new Float32Array(N * 3), mod = new Float32Array(N * 3), face = new Uint8Array(N), vox = o.fine || o.deep ? new Int32Array(N) : null;
  const F = [[0, 0, 1, 3]]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const wx = a * ca - b * sa, wy = a * sa + b * ca; if (wx + wy > 0.02) F.push([a, b, 0, wx > wy ? 1 : 2]); }
  const K = Math.max(2, Math.ceil(s * Z * 1.5)), L = LIGHT, side0 = L === DUSK, shp = SUN.map(() => []), fall = SUN.map((k) => world(SUNS[k]));
  for (let z = 0; z < m.sz; z++) for (let y = 0; y < m.sy; y++) for (let x = 0; x < m.sx; x++) {
    const v = m.get(x, y, z); if (!v) continue; let n = null, open = false;
    for (const [a, b, c, side] of F) {
      if (m.get(x + a, y + b, z + c)) continue; open = true;
      if (!n) {
        let X = 0, Y = 0, Q = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dy && !dz) || (dz === -1 && z === 0)) continue; if (!m.get(x + dx, y + dy, z + dz)) { const w = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz); X += dx * w; Y += dy * w; Q += dz * w; } }
        const l = Math.hypot(X, Y, Q) || 1; n = [(X * ca - Y * sa) / l, (X * sa + Y * ca) / l, Q / l];
      }
      for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) {
        const u = (i + 0.5) / K, w = (j + 0.5) / K, lx = c ? x + u : a ? x + (a > 0 ? 1 : 0) : x + u, ly = c ? y + w : a ? y + u : y + (b > 0 ? 1 : 0), lz = c ? z + 1 : z + w;
        const cx = (lx - m.ox) * s, cy = (ly - m.oy) * s, wx = cx * ca - cy * sa, wy = cx * sa + cy * ca, wz = lz * s + lift;
        const px = Math.floor(ox + (wx - wy) * Z), py = Math.floor(oy + ((wx + wy) / 2 - wz) * Z); if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const q = py * W + px, d = wx + wy + wz;
        if (d > dep[q]) { dep[q] = d; mat[q] = v; nrm.set(n, q * 3); mod[q * 3] = cx; mod[q * 3 + 1] = cy; mod[q * 3 + 2] = lz * s; face[q] = side; if (vox) vox[q] = m.idx(x, y, z); }
      }
    }
    if (open && !o.noShadow) { const X = (x + 0.5 - m.ox) * s, Y = (y + 0.5 - m.oy) * s, h = (z + 0.5) * s + lift; fall.forEach(([a, b], i) => { const wx = X * ca - Y * sa + a * h, wy = X * sa + Y * ca + b * h; shp[i].push(wx - wy, (wx + wy) / 2); }); }
  }
  // 256 lik tasvir: atrofiga qarab silliq normal, burchaklardagi xiralik (ao) va qo'shni qismlardan ham tushadigan soya
  let ao = null, sun = null, wear = null; const soft = o.fine || o.deep;   // deep — xarita sprite'i: shu yorug'lik, lekin tejamliroq hisob
  if (soft) {
    ao = new Float32Array(N).fill(1); sun = new Float32Array(N).fill(1); wear = new Float32Array(N); const seen = new Map(), U = m.k || 1, R = U > 0.4 ? 2 : 3, occ = (o.occ || [{ m, ang, at: [0, 0, 0] }]).map((c) => ({ ...c, a: Math.cos(c.ang), b: Math.sin(c.ang), k: c.m.k || 1 })), me = o.at || [0, 0, 0];
    const solid = (x, y, z) => { for (const c of occ) { const X = x - c.at[0], Y = y - c.at[1], Q = z - c.at[2], { a, b, k } = c; if (Q >= 0 && c.m.get(Math.floor((X * a + Y * b) / k + c.m.ox), Math.floor((-X * b + Y * a) / k + c.m.oy), Math.floor(Q / k))) return true; } return false; };
    for (let q = 0; q < N; q++) {
      if (!mat[q]) continue; const id = vox[q]; let r = seen.get(id);
      if (!r) {
        const x = id % m.sx, y = Math.floor(id / m.sx) % m.sy, z = Math.floor(id / m.sx / m.sy); let X = 0, Y = 0, Q = 0, all = 0, air = 0;
        for (let c = -R; c <= R; c++) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = a * a + b * b + c * c; if (!d || d > R * R + 1 || z + c < 0) continue; all++; if (!m.get(x + a, y + b, z + c)) { air++; X += a / d; Y += b / d; Q += c / d; } }
        const l = Math.hypot(X, Y, Q) || 1, nx = (X * ca - Y * sa) / l, ny = (X * sa + Y * ca) / l, nz = Q / l, bx = (x + 0.5 - m.ox) * U, by = (y + 0.5 - m.oy) * U, wx = bx * ca - by * sa + me[0], wy = bx * sa + by * ca + me[1], wz = (z + 0.5) * U + me[2];
        let hit = 0; for (const [e, f] of o.fine ? [[0, 0], [0.09, -0.06], [-0.08, 0.07]] : [[0, 0]]) for (let t = 2 * U + 1.3; t < (o.fine ? 70 : 44); t += o.fine ? Math.max(U, 0.5) : 1) if (solid(wx + nx * U + (L[0] + e) * t, wy + ny * U + (L[1] + f) * t, wz + nz * U + L[2] * t)) { hit += o.fine ? 1 : 3; break; }
        let dim = 0, cnt = 0; for (const D of o.fine ? [1.2, 2.6, 4.5] : [1.4, 3.4]) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + D; cnt++; const px = wx + nx * D + Math.cos(a) * D * 0.75, py = wy + ny * D + Math.sin(a) * D * 0.75, pz = wz + nz * D + (i % 2 ? 0.5 : -0.2) * D; if (pz < 0 || solid(px, py, pz)) dim++; }
        r = [nx, ny, nz, 1 - 0.62 * dim / cnt, 1 - hit / 3, air / (all || 1)]; seen.set(id, r);
      }
      nrm[q * 3] = r[0]; nrm[q * 3 + 1] = r[1]; nrm[q * 3 + 2] = r[2]; ao[q] = r[3]; sun[q] = r[4]; wear[q] = clip((r[5] - 0.52) * 6, 0, 1);
    }
  }
  // bo'yash
  const col = new Float32Array(N * 3), tw = new Float32Array(N), gl = new Uint8Array(N), p = o.car === 2 ? (o.team === 2 ? BLD : o.leg ? LBASE : BASE) : o.car === 3 ? (o.leg ? LBOT : BOT) : o.car ? (o.leg ? LCAR : CAR) : PAL[o.team || 0], glows = (o.car && o.car !== 2) ? GLOW : new Set([...GLOW, 6]), off = o.off || 0;
  const th = 3.4 * Math.max(0.6, s), near = [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 2], [2, 0], [0, -2], [-2, 0]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = y * W + x, v0 = mat[q]; if (!v0) continue; const bot = o.car === 3, v = o.swap && o.swap[v0] || v0;
    const nx = nrm[q * 3], ny = nrm[q * 3 + 1], nz = nrm[q * 3 + 2], mx = mod[q * 3], my = mod[q * 3 + 1], mz = mod[q * 3 + 2], g = GLOW.has(v); let c = p[v], k, line = false, w = 0, shine = 0, lamp = false;
    if (o.leg && face[q] === 3 && nz < 0.62) face[q] = nx > ny ? 1 : 2;   // qiya devor voksel zinapoyasi bo'lib ko'rinmasin
    if (!c) throw new Error('material yo\'q: ' + v);
    if (!o.car && o.team !== 2 && (v === 4 || v === 5)) w = 1;
    if (o.car) {
      // raqamli kamuflyaj: 2 birlikli kubchalar, uch rang
      const X = mx / zoom, Y = my / zoom, Q = mz / zoom - (o.z0 || 0), C = o.cell || 1.5, F = C * 2, at = (a) => (Math.floor(a / C) + 0.5) * C, u = at(X), t = at(Y), e = at(Q), big = o.car === 2, own = o.team !== 2;
      if (v === 4) { const i = n3(u / F + 21, t / F + 3 + off, e / F + 15) > (o.car === 1 ? 0.62 : 0.68) ? 2 : n3(u / F * 0.94 + 9 + off, t / F * 0.94 + 9, e / F * 0.94 + 4) > 0.56 ? 1 : 0; c = own ? CAMO[i] : SAND[i]; w = i === 2 || !own ? 0 : 1; } else if (v === 5) { if (own) w = 1; else c = SAND[0]; }
      const B = big ? 3.2 : C / 0.94, d = g || v === 6 || v === 33 || (big && (v === 3 || v === 2 || v === 11 || v === 22)) ? 0 : (o.mud || 0) * clip((n3(X / B + 5, Y / B + 2, Q / B + 8) - 0.72 + 0.42 * clip(1 - Q / (big ? 9 : C * 4.7), 0, 1)) * 5, 0, 0.75);
      if (d) { c = c.map((a, i) => a + (MUD[i] - a) * d); w *= 1 - d; }
      k = (0.5 + 0.62 * clip(nx * -0.28 + ny * 0.42 + nz * 0.86, -0.2, 1)) * (face[q] === 3 ? 1.08 : face[q] === 1 ? 0.86 : 0.98) * 1.24;
      if (!g && v !== 6 && v !== 2 && v !== 3) {
        const st = o.fine ? Math.max(0.3, 0.9 / zoom) : 0.7, seam = big ? 11 : o.fine ? 5.3 * C / 1.5 : 0, cut = (a) => (((a + 200.4) % seam) + seam) % seam < st;
        const arm = v === 4 || v === 1 || (bot && (v === 5 || v === 30 || v === 7)) || (o.car === 1 && (v === 5 || v === 16)) || (o.car === 2 && (v === 5 && own || v === 31 || v === 32));   // zirh yuzalari: chok, parchin, plita
        if (seam && (arm || v === 12 || v === 1 || v === 11 || v === 15)) { if (face[q] === 3 ? cut(X) || cut(Y) : cut(X + Y) || cut(Q + 1)) k *= 0.76; }
        if (big) k *= 0.9 + 0.2 * n3(X / 7, Y / 7, Q / 16);                                 // yomg'ir va qurum izlari
        if (o.fine) {
          k *= 0.92 + 0.16 * n3(X * 2.3 + 3, Y * 2.3, Q * 2.3 + 7);                          // bo'yoq donadorligi
          const A = face[q] === 3 ? X : X + Y, E = face[q] === 3 ? Y : Q, fr = (a, b) => ((a % b) + b) % b;
          if (seam && arm) { const a = fr(A + 200.4 - 1.5 * st, seam), b = fr((face[q] === 3 ? Y + 200.4 : Q + 201.4) - 1.5 * st, seam); if ((a < st || b < st) && k > 0) k *= 1.12; const z1 = seam * 0.12, rr = Math.max(0.24, 0.55 / zoom); if (Math.hypot(a - z1, fr(b, seam / 2) - z1) < rr) k *= 0.66; }   // qirra yorug'i va parchinlar
          // zirh plitalari: har plita o'z tusida, ba'zilarida panjara, qopqoq yoki ogohlantirish chizig'i
          if (seam && arm && (face[q] === 3 ? nz > 0.92 : Math.abs(nz) < 0.2)) {
            const B2 = face[q] === 3 ? Y + 200.4 : Q + 201.4, a = fr(A + 200.4, seam) / seam, b = fr(B2, seam) / seam, id = R3[(Math.floor((A + 200.4) / seam) * 131 + Math.floor(B2 / seam) * 977 + face[q] * 53 + off * 7) & 32767], ins = Math.min(a, 1 - a, b, 1 - b), px = 1 / zoom / seam;
            k *= 0.93 + 0.14 * fr(id * 7.3, 1);
            if (id < 0.13) { if (a > 0.24 && a < 0.8 && b > 0.28 && b < 0.78) k *= fr(b * seam, Math.max(0.9, 3.2 / zoom)) < Math.max(0.45, 1.6 / zoom) ? 0.5 : 1.08; }
            else if (id < 0.27) { const e = Math.abs(ins - 0.22); if (e < px * 0.7) k *= 0.6; else if (ins > 0.22 && ins < 0.22 + px * 2) k *= 1.14; else if (Math.abs(a - 0.5) < 0.1 && Math.abs(b - 0.42) < px * 1.1) k *= 0.55; }
            else if (id < 0.36) { if (Math.hypot(Math.min(a, 1 - a) - 0.24, Math.min(b, 1 - b) - 0.24) < Math.max(px * 1.1, 0.045)) k *= 0.6; }
            else if (id < 0.41 && b > 0.62 && b < 0.8 && a > 0.2 && a < 0.8) { c = fr((a + b) * seam, 1.6) < 0.8 ? p[7] : p[2]; w = 0; }
          }
          if (v === 6 || v === 22 && !big) { if (fr(A, 2.4) < Math.max(0.24, 0.9 / zoom) || fr(Q, 3.1) < Math.max(0.22, 0.8 / zoom)) k *= 0.55; else if (fr(A + E * 0.8, 6) < 1.2) k *= 1.22; }                          // rom va oynadagi aks
          if (v === 12) { const st2 = n3(A / 9 + 7, E / 9 + 2, off + 1); if (st2 > 0.62) k *= 1 - Math.min(0.2, (st2 - 0.62) * 1.6); if (face[q] === 3 && Q < 6 && (fr(X + 200.4, 11) < 1.5 || fr(Y + 200.4, 11) < 1.5) && n3(X * 0.5 + 3, Y * 0.5, 9) > 0.66) c = c.map((a, i) => a + ([86, 112, 58][i] - a) * 0.75); }   // dog' va chokdagi o't
          if (v === 12 || v === 27) { if (Math.abs(n3(A / 5 + 3, E / 5 + 9, 4) - 0.5) < 0.012) k *= 0.72; }                                                        // betondagi yoriq
          if (v === 15) { const h = 1.7, row = Math.floor(Q / h); if (fr(Q, h) < 0.34 || fr(A + row % 2 * 1.7, 3.4) < 0.34) k *= 0.74; else k *= 0.9 + 0.2 * R3[(row * 37 + Math.floor((A + row % 2 * 1.7) / 3.4) * 11) & 32767]; }   // g'isht terimi
          if (big && v === 16 && !o.leg) { const row = Math.floor(E / 1.6); if (fr(E, 1.6) < 0.4) k *= 0.7; else if (fr(X + row % 2 * 1.3, 2.6) < 0.3) k *= 0.8; }                    // cherepitsa
          if (v === 18 && fr(A, 1.6) < 0.3) k *= 0.72;                                                                                                          // yog'och taxta
          if (arm && n3(X * 1.1 + 40, Y * 0.35 + 6, Q * 1.4 + 3) > 0.86) { c = c.map((a, i) => a + (BARE[i] - a) * 0.4); w *= 0.6; }               // qirilgan bo'yoq
        }
      }
      if (soft && !g) {   // yorug'lik: quyosh, osmon, soya va metall yaltirashi
        const nl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), hx = L[0] + 0.62, hy = L[1] + 0.62, hz = L[2] + 0.5, hl = Math.hypot(hx, hy, hz), nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), was = (0.5 + 0.62 * clip(nx * -0.28 + ny * 0.42 + nz * 0.86, -0.2, 1)) * (face[q] === 3 ? 1.08 : face[q] === 1 ? 0.86 : 0.98) * 1.24;
        k *= (0.5 + 0.12 * nz + 0.14 * (side0 ? nx : ny) + 0.82 * nl * (0.22 + 0.78 * sun[q])) * ao[q] * (o.fine ? 1.08 : 1.2) / was;
        const metal = (bot && v === 30) || (o.car === 1 && v === 16) || v === 31 || v === 32 ? 0.42 : v === 1 ? (o.car === 3 ? 0.3 : 0.42) : v === 7 ? 0.4 : v === 30 ? 0.16 : v === 2 ? 0.32 : v === 4 || v === 5 || v === 11 ? 0.2 : v === 6 ? 0.9 : 0.06; shine = metal * nh ** (v === 6 ? 40 : 18) * (0.3 + 0.7 * sun[q]) * (o.fine ? 190 : 120);
        if (o.fine && wear[q] && v !== 6 && v !== 3) { const e = wear[q] * (0.35 + 0.65 * clip((n3(mx / zoom * 1.6 + 11, my / zoom * 1.6, mz / zoom * 1.6) - 0.35) * 3, 0, 1)); k *= 1 + 0.26 * e; if (v === 4 || v === 5) { c = c.map((a, i) => a + (BARE[i] - a) * 0.3 * e); w *= 1 - 0.3 * e; } }   // yeyilgan qirra
      }
      if (o.leg && soft && !g && v !== 6) {   // Legion: chuqurliklar qora, qirralar ingichka yaltiraydi, yuzada qurum va mayda qahrabo chiroqlar
        const metal = v !== 3 && v !== 21 && v !== 22, e = metal ? clip(wear[q] * 1.5 - 0.4, 0, 1) * (0.45 + 0.55 * n3(mx / zoom * 0.9 + 5, my / zoom * 0.9, mz / zoom * 0.9)) : 0, team = v === 4 || v === 5;
        k *= (0.5 + 0.5 * ao[q] * ao[q]) * (team ? 1.12 : 1.02); if (metal) k *= 0.82 + 0.3 * n3(X / 3.1 + 9, Y / 3.1 + 4, Q / 5 + 2); k += e * (team ? 0.16 : 0.1);
        c = c.map((a, i) => a + (EDGE[i] - a) * e * (team ? 0.3 : v === 2 ? 0.3 : o.fine ? 0.7 : 0.5)); w *= 1 - 0.3 * e;
        if (big && (v === 14 || v === 12) && face[q] !== 3 && Math.abs(nz) < 0.45) { const A = X + Y + 200.4, a = ((A % 4.6) + 4.6) % 4.6, b = (((Q + 0.6) % 5.2) + 5.2) % 5.2, id = R3[(Math.floor(A / 4.6) * 197 + Math.floor((Q + 0.6) / 5.2) * 733 + face[q] * 61 + off * 11) & 32767]; if (id < 0.34 && a > 0.7 && a < (id < 0.14 ? 3.6 : 2.2) && b > 1.6 && b < 3) { c = p[6]; k = 0.8 + id; w = 0; lamp = true; } else if (a < 0.55 || b < 0.5) k *= 0.7; }
      }
      if (!o.leg && soft && !g && v !== 6) {   // Shimol va neytral: chuqurliklar quyuqroq, qirralarda sovuq yaltirash, yuzada yengil qurum
        const metal = v !== 3 && v !== 21 && v !== 22 && v !== 12 && v !== 18, team = v === 4 || v === 5, e = metal ? clip(wear[q] * 1.5 - 0.35, 0, 1) * (0.5 + 0.5 * n3(X * 0.9 + 5, Y * 0.9, Q * 0.9)) : 0;
        k *= (0.46 + 0.54 * ao[q] * ao[q]) * (team ? 1.17 : 1.12); if (!team) k *= 0.88 + 0.22 * n3(X / 3.1 + 9, Y / 3.1 + 4, Q / 5 + 2); k += e * 0.12;
        if (big && !o.fine && (team || v === 1 || v === 31 || v === 32)) { const A = (face[q] === 3 ? X : X + Y) + 200.4, E = (face[q] === 3 ? Y : Q) + 201.4, id = R3[(Math.floor(A / 5.5) * 131 + Math.floor(E / 5.5) * 977 + face[q] * 53 + off * 7) & 32767]; k *= 0.9 + 0.2 * id; if (id > 0.9 && ((E % 5.5) % 1.9) < 0.8) k *= 0.72; }   // har plita o'z tusida, ba'zilari panjarali
        if (big && face[q] !== 3) k *= 0.86 + 0.14 * clip(Q / 7, 0, 1);   // devor tagidagi qurum
        c = c.map((a, i) => a + (EDGE_N[i] - a) * e * (team ? 0.24 : o.fine ? 0.5 : 0.38)); w *= 1 - 0.25 * e;
      }
      if (big && v === 6 && (o.fine || !own)) {   // deraza: rom, xoch va parda soyasi
        const A = (face[q] === 3 ? X : X + Y) + 200, fr = (a, b) => ((a % b) + b) % b, e = o.fine ? Math.max(0.3, 0.8 / zoom) : 0.55; let rim = false;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= (o.fine ? 2 : 1); i++) { const u = mat[(y + b * i) * W + x + a * i]; if (u !== v0) rim = true; }
        k *= rim ? 0.42 : fr(Q, 2.7) < e ? 0.62 : 0.86 + 0.34 * R3[(Math.floor(A / 7) * 71 + Math.floor(Q / 7) * 313 + off * 5) & 32767] + (o.fine ? 0.16 * (fr(A * 0.8 + Q, 5) < 1.3) : 0);
      } else if (o.car === 1 && v === 6 && o.fine) { const A = ((X + Y + Q * 0.7) % 4 + 4) % 4; k *= A < 0.7 ? 1.45 : 0.8 + 0.09 * A; }
      if (g && o.fine) {   // chiroq: cheti to'qroq, o'rtasi yorug'
        let d = 5; for (let i = 1; i < 5 && d === 5; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (mat[(y + b * i) * W + x + a * i] !== v0) { d = i; break; }
        k = [0, 0.66, 0.84, 0.98, 1.08, 1.16][d] * (0.86 + 0.22 * clip(nz * 0.7 + ny * 0.5, 0, 1));
      } else if (g) k = 1.1; else k *= (1 - 0.3 * clip(1 - mz / 5, 0, 1)) * (o.gain || 1);
    } else {
      k = 0.74 + 0.33 * clip(nx * -0.22 + ny * 0.45 + nz * 0.86, -0.3, 1); k = (k > 0.98 ? 1.03 : k > 0.86 ? 0.93 : 0.78) * 0.75 + k * 0.25; if (g) k = 1;
    }
    let add = g || o.car ? 0 : clip(0.8 - k, 0, 1) * 60;
    if (o.dark && !g) { const b = n3(mx / 5 + 3, my / 5 + 7, mz / 4 + 1); k *= (o.dark > 0.5 ? 0.82 : 0.95) * (b > (o.dark > 0.5 ? 0.47 : 0.6) ? 0.5 : 1); add *= 0.6; }
    let r = c[0] * k + add * 0.2 + shine, gr = c[1] * k + add * 0.15 + shine, b = c[2] * k + add * 0.6 + shine;
    let lit = false;
    for (const [dy, dx] of near) {
      const Y = y + dy, X = x + dx; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const e = Y * W + X, u = mat[e]; if (!u) continue; const dd = dep[e] - dep[q];
      if (dd > th) line = true;
      else if (Math.abs(dy) + Math.abs(dx) === 1) {
        if (dd < -2.2 && dy > 0 && o.car) lit = true;
        if (dd > -th && dy + dx > 0 && !g && !GLOW.has(u)) {
          const dark = (t) => t === 2 || t === 6 || (o.car && t === 3);
          if (dark(v) !== dark(u) || nrm[e * 3] * nx + nrm[e * 3 + 1] * ny + nrm[e * 3 + 2] * nz < (o.fine ? -0.2 : 0.35)) line = true;
        }
      }
    }
    if (line) { const e = o.fine ? 0.6 : o.car ? 0.42 : 0.4; r = r * e + (o.car ? 0 : INK[0] * 0.6); gr = gr * e + (o.car ? 0 : INK[1] * 0.6); b = b * e + (o.car ? 0 : INK[2] * 0.6); } else if (lit && !o.fine) { const e = v === 4 && n3(mx / zoom / 1.3 + 2, my / zoom / 1.3 + 11, mz / zoom + 6) > 0.6 ? 0.6 : 0; if (e) w *= 0.3; r = r * 1.2 + 8; gr = gr * 1.2 + 8; b = b * 1.2 + 8; r += (BARE[0] - r) * e; gr += (BARE[1] - gr) * e; b += (BARE[2] - b) * e; tw[q] = w; }
    col[q * 3] = Math.min(255, r); col[q * 3 + 1] = Math.min(255, gr); col[q * 3 + 2] = Math.min(255, b); tw[q] = w; if ((glows.has(v) || lamp) && !line) gl[q] = 1;
  }
  if (soft && o.car && o.team !== 2) {   // chiroq shu'lasi: yonidagi zirhga aks tushadi (Legionda qahrabo, Shimolda chiroqning o'z rangi)
    const R = Math.round(4.2 * Math.max(0.8, Math.min(2.4, zoom))) * 1, H2 = new Float32Array(N), src = new Int32Array(N); for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const q = y * W + x; if (!gl[q] || (gl[q - 1] && gl[q + 1] && gl[q - W] && gl[q + W])) continue; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const e = 1 - Math.hypot(a, b) / (R + 1); if (e > 0 && e * e > H2[q + b * W + a]) { H2[q + b * W + a] = e * e; src[q + b * W + a] = q; } } }
    for (let q = 0; q < N; q++) if (H2[q] && mat[q] && !gl[q]) { const e = H2[q] * (o.leg ? 0.42 : 0.26), z = src[q] * 3, lc = o.leg ? [235, 140, 30] : [col[z] * 0.8, col[z + 1], col[z + 2]]; for (let i = 0; i < 3; i++) col[q * 3 + i] = Math.min(255, col[q * 3 + i] + lc[i] * e); }
  }
  // kontur
  const on = new Uint8Array(N), R = o.line || 2, dot = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H && !on[y * W + x]) { on[y * W + x] = 1; if (!mat[y * W + x]) col.set(o.ink || INK, (y * W + x) * 3); } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mat[y * W + x]) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= R * R + 1) dot(x + b, y + a);
for (const [x, y, z, h] of m.ant || []) { const X = (x * ca - y * sa) * zoom, Y = (x * sa + y * ca) * zoom; for (let i = 0; i < h * zoom * Z; i++) for (let j = 0; j < Math.max(2, zoom * 1.4); j++) dot(Math.round(ox + (X - Y) * Z + i * 0.12) + j, Math.round(oy + ((X + Y) / 2 - lift - z * zoom) * Z) - i); }
  return { ...shrink(W, H, col, on, tw, gl), ox: ox / 3, oy: oy / 3, sh: o.noShadow ? null : shp.map((q) => shade(q)) };
}

function shrink(W, H, col, on, tw, gl) {
  const w = W / 3 | 0, h = H / 3 | 0, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, r = 0, g = 0, b = 0, t = 0, l = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const q = (y * 3 + j) * W + x * 3 + i; if (!on[q]) continue; n++; r += col[q * 3]; g += col[q * 3 + 1]; b += col[q * 3 + 2]; if (tw) t += tw[q]; if (gl) l += gl[q]; }
    if (!n) continue; const o = (y * w + x) * 4; d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n;
    d[o + 3] = n < 8 ? Math.round(n / 9 * 200) : l > 4 ? 210 : 255 - Math.round(Math.min(1, t / n * 1.4) * 40);
  }
  return { w, h, d };
}

// Soya: yerga tushgan nuqtalar niqobi
function shade(pts, r = 2) {
  let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let i = 0; i < pts.length; i += 2) { a = Math.min(a, pts[i]); c = Math.max(c, pts[i]); b = Math.min(b, pts[i + 1]); e = Math.max(e, pts[i + 1]); }
  if (c < a) return null; a = Math.floor(a); b = Math.floor(b); const w = Math.ceil(c) - a + 3, h = Math.ceil(e) - b + 3, d = new Uint8Array(w * h * 4);
  for (let i = 0; i < pts.length; i += 2) for (let k = 0; k < 4; k++) d[((Math.floor(pts[i + 1]) - b + (k >> 1)) * w + Math.floor(pts[i]) - a + (k & 1)) * 4 + 3] = 255;
  return { w, h, d, ox: -a, oy: -b };
}

const NAT = require('./godot-nature.js')({ n3, hex, clip, shrink, shade, INK, light: () => LIGHT, dusk: () => LIGHT === DUSK, falls: SUN.map((k) => SUNS[k]) });   // daraxt, qoya, ruda

// 256 lik tasvirlar uchun: shu modellarning o'zi 2-4 baravar mayda vokselda quriladi (ingichka qismlar uzilmaydi, doiralar silliq)
// GRAIN: 0 — kattaligiga qarab (tasvirlar), 1 — asl voksel (texnika, robot), 2 — xaritadagi binolar
let GRAIN = 1;
function sharpen(pics) {
  const VX = TB.VX, raw = VX.model; if (pics) { GRAIN = 0; TB.FINE = 2; }
  if (!pics) for (const [o, f] of [[TB.VXB, 'get'], [TB.VXB, 'part'], [DRESS, 'body'], [DRESS, 'turret']]) { const fn = o[f]; o[f] = (...a) => { const g = GRAIN, e = TB.FINE; GRAIN = 2; TB.FINE = 1; try { return fn(...a); } finally { GRAIN = g; TB.FINE = e; } }; }
  VX.model = (sx, sy, sz) => {
    if (GRAIN === 1) return raw(sx, sy, sz); const h = GRAIN || (sx > 90 ? 2 : sx > 44 ? 3 : 4), m = raw(sx * h, sy * h, Math.ceil(sz * h)), fill = m.fill, rod = m.rod; m.k = 1 / h; m.rod = function (...a) { a[6] = Math.max(a[6], 1.1 / h); return rod.apply(m, a); };
    const f = (fn) => fn && ((x, y, z) => fn(x / h, y / h, z / h));
    m.fill = function (a, b, c, d, e, g, mat, fn) { return fill.call(m, a * h, b * h, c * h, d * h, e * h, g * h, mat, f(fn)); };
    m.paint = function (a, b, c, d, e, g, mat, fn) { return fill.call(m, a * h, b * h, c * h, d * h, e * h, g * h, mat, (x, y, z) => m.get(Math.floor(x + m.ox), Math.floor(y + m.oy), Math.floor(z)) !== 0 && (!fn || fn(x / h, y / h, z / h))); };
    return m;
  };
}
// Bino holati jihozi bilan; robot va bino bo'yog'i sozlamalari (sprite, ikonka va 256 lik tasvirda bir xil)
const house = (k, st, dm, on, ch) => { const b = TB.VXB.get(k, st, dm, on, ch).body; return st < 5 ? b : DRESS.body(`${k}|${dm}|${on}|${ch}`, k, b, TB.VXB.get(k, 5, 0, on, ch).body); };
// Jamoali binoga zirh; minora boshi va aylanadigan qismga ham
const base = (k, st, dm, on, ch, team) => { const m = house(k, st, dm, on, ch); return team === 2 ? m : MAIL(`${k}|${on}|${ch}`, `${st}|${dm}`, m, house(k, 5, 0, on, ch), st === 5 && !small(k) && !legion(k)); };
const mail = (key, m, team) => (team === 2 ? m : MAIL(key, 0, m, m, false));
const small = (k) => /^wall|^turret|^cannon|^railgun|^ironshield|^flak|^vortex/.test(k);
const hues = (k) => [...k].reduce((a, c) => a + c.charCodeAt(0), 0) % 9;
const botO = (k) => ({ car: 3, leg: legion(k), cell: 2.4, gain: 1.2, off: hues(k), mud: k === 'medic' ? 0.1 : 0.5, swap: k.startsWith('engineer') ? { 8: 7 } : null });   // robotlar kamuflyajsiz: to'q zirh, yelka, ko'krak yoni va boldir toza jamoa rangida (kichik sprite'da rang ko'rinib tursin)
const bldO = (k, team = 0) => ({ car: 2, team, leg: legion(k), cell: small(k) ? 2 : 3, off: hues(k), mud: 0.4, swap: team === 2 ? null : { 8: 19 } });

// Stvol uchi (minora o'qiga nisbatan): alanga shu yerdan chiqadi. [uzunligi, balandligi]
function tip(m) {
  const k = m.k || 1; let far = -1, n = 0, sum = 0; const each = (f) => { for (let z = 0; z < m.sz; z++) for (let y = 0; y < m.sy; y++) if (Math.abs((y + 0.5 - m.oy) * k) < 5) for (let x = m.sx - 1; x >= m.ox; x--) if (m.get(x, y, z)) { f(x, z); break; } };
  each((x) => { far = Math.max(far, x); }); each((x, z) => { if (x >= far - 1.5 / k) { n++; sum += z + 0.5; } }); return [+((far + 1 - m.ox) * k).toFixed(1), +(sum / Math.max(1, n) * k).toFixed(1)];
}

// ---------- Ro'yxat ----------
// [kalit, model beruvchi, burchak, sozlama] — eski kalitlar tartibi va nomlari o'zgarmagan, faqat jamoa 0 (ko'k) va 2 (neytral) bor
function list(ctx) {
  const J = [], models = {}, U = TB.UNITS, V = TB.VXM, B = TB.VXB;
  const put = (key, make, ang, o) => J.push([key, make, ang, o]);
  const hue = hues;
  for (const [kind, d] of Object.entries(U)) {
    if (d.infantry) { models[kind] = { stride: V.stride(kind) }; for (let q = 0; q < 16; q++) for (const f of [0, 4, 5, ...Array.from({ length: 16 }, (_, i) => 6 + i)]) put(`i|${kind}|0|${q}|${f}`, () => V.inf(kind, f), q / 16 * TAU, { ...botO(kind), scale: 0.475, lift: f === 5 ? 0 : TB.alt(d) }); continue; }
    const land = !d.air && !d.naval, m0 = CARS3.get(kind), [stride, frames] = land ? CARS3.drive(kind) : [0, 1], legs = kind === 'arty' ? 1 : 0; models[kind] = { frames, stride, legs, turret: m0.turret ? m0.pivot : null }; if (m0.turret) models[kind].muzzle = tip(m0.turret); if (m0.rotors) models[kind].rotors = m0.rotors;
    const tilts = CARS3.LEAN[kind], spin = kind === 'drone' ? 4 : 1; if (tilts) Object.assign(models[kind], { tilts, spin }); if (CARS3.JETS[kind]) models[kind].jets = CARS3.JETS[kind]; if (CARS3.WAKE[kind]) models[kind].wake = CARS3.WAKE[kind];
    for (const [fly, lift] of d.plane ? [[1, TB.alt(d)], [0, 3]] : [[1, TB.alt(d)]]) for (let q = 0; q < QN; q++) {
      const a = q / QN * TAU, o = { car: 1, leg: legion(kind), off: hue(kind), mud: land ? 1 : d.naval ? 0 : 0.35 };
      if (tilts) for (let i = 0; i < (fly ? tilts.length : 1); i++) for (let s = 0; s < (fly ? spin : 1); s++) {   // kadr = og'ish * spin + parrak
        const make = () => CARS3.lean(CARS3.get(kind, s).hull, tilts[i], d.naval), D = make()[1]; put(`u|${kind}|0|${q}|${i * spin + s}|0|${fly}`, () => make()[0], a, { ...o, lift: lift - D, z0: D });
      }
      else for (let f = 0; f < frames + legs; f++) for (let c = 0; c < (d.capacity ? 5 : 1); c++) put(`u|${kind}|0|${q}|${f}|${c}|${fly}`, () => CARS3.get(kind, f, c).hull, a, { ...o, lift });
      if (m0.turret) put(`ut|${kind}|0|${q}|${fly}`, () => m0.turret, a, { ...o, lift: lift + m0.pivot[2] });
    }
  }
  for (const [kind, make] of Object.entries(CARS3.crews)) { const leg = legion(kind), hull = leg ? 'scout_l' : 'scout', p = CARS3.get(hull).pivot, m = make(); models[kind] = { ...models[hull], turret: p, muzzle: tip(m) }; for (let q = 0; q < QN; q++) put(`ut|${kind}|0|${q}|1`, () => m, q / QN * TAU, { lift: TB.alt(U.scout) + p[2], car: 1, leg, mud: 0.5 }); }
  for (let f = 0; f < 4; f++) put('rotor|' + f, () => CARS3.rotor(f), 0, { car: 1, lift: TB.alt(U.heli) + CARS3.get('heli').rotors[0][2], noShadow: true });
  const kinds = Object.keys(TB.BUILDINGS).filter((k) => k !== 'bridge' && k !== 'wall').concat(ctx.GODOT_KINDS, ['house2', 'house3'], Array.from({ length: 16 }, (_, i) => 'wall' + i), ['wall5p', 'wall10p'], LEG.WALLS);
  for (const kind of kinds) {
    const d = TB.BUILDINGS[kind] || {}, info = B.get(kind, 5, 0, 0, 0); models[kind] = { turret: info.turretM ? info.pivot : null, part: info.part ? info.part.pivot : null }; if (info.turretM) models[kind].muzzle = tip(info.turretM); if (NEWB.FANS[kind]) models[kind].fans = NEWB.FANS[kind];
    for (const team of /^(house|workshop|derrick|watchtower)/.test(kind) ? [0, 2] : [0]) {
      for (let on = 0; on < 2; on++) {
        for (let st = 0; st < 5; st++) put(`b|${kind}|${team}|${st}|0|${on}|0`, () => base(kind, st, 0, on, 0, team), 0, bldO(kind, team));
        for (let dm = 0; dm < 3; dm++) for (let ck = 0; ck < (d.superweapon ? 3 : 1); ck++) put(`b|${kind}|${team}|5|${dm}|${on}|${ck}`, () => base(kind, 5, dm, on, [0, 0.6, 1][ck], team), 0, { ...bldO(kind, team), dark: [0, 0.35, 0.8][dm] });
      }
      if (info.turretM) for (let q = 0; q < QN; q++) put(`bt|${kind}|${team}|${q}`, () => mail('t' + kind, NEWB.fresh(kind) ? info.turretM : DRESS.turret(kind, info.turretM), team), q / QN * TAU, { ...bldO(kind, team), cell: 2, mud: 0.4, lift: info.pivot[2] });
      if (info.part) for (let f = 0; f < 32; f++) put(`bp|${kind}|${team}|${f}`, () => mail(`p${info.part.kind}|${f}`, B.part(info.part.kind, f / 2), team), 0, { ...bldO(kind, team), cell: 2, mud: 0.2, lift: info.part.pivot[2] });
    }
  }
  for (const pre of NAT.PRE) for (let v = 0; v < NAT.KINDS; v++) for (let q = 6; q <= 10; q++) put(`${pre}tree|${v}|${q}`, null, 0, () => NAT.tree(v, q / 8 * 0.95, pre));
  for (const pre of ['', 'w', 'd']) for (let v = 0; v < 6; v++) for (let q = 3; q <= 6; q++) put(`${pre}rock|${v}|${q}`, null, 0, () => NAT.rock(v, q / 4 * 1.12, pre === 'w', pre === 'd'));
  for (const k of ['ore', 'rich']) for (let n = 1; n <= 5; n++) for (let v = 0; v < 6; v++) put(`${k}|${n}|${v}`, null, 0, () => NAT.ore(n, v, k));
  for (let f = 0; f < 16; f++) put('well|' + f, () => B.part('minerig', f), 0, { car: 2, team: 2, mud: 0.8, swap: { 8: 7 } });
  return { J, models };
}
const draw = ([key, make, ang, o]) => make ? render(make(), ang, { deep: 1, ...o }) : o();

// Bo'sh chetlarni kesish
function trim(r) {
  if (!r) return null; let x0 = r.w, y0 = r.h, x1 = -1, y1 = -1;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.d[(y * r.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) d.set(r.d.subarray(((y + y0) * r.w + x0) * 4, ((y + y0) * r.w + x0 + w) * 4), y * w * 4);
  return { w, h, d, ox: r.ox - x0, oy: r.oy - y0 };
}

const CRC = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? -306674912 ^ (n >>> 1) : n >>> 1; return n; });
function png(w, h, d, gray) {   // gray — faqat alfa, bitta kanalda (soyalar)
  if (gray) { const g = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * (w + 1) + 1 + x] = d[(y * w + x) * 4 + 3]; d = g; }
  const part = (t, b) => { const o = Buffer.alloc(b.length + 12); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); let c = -1; for (let i = 4; i < b.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8); o.writeInt32BE(~c, b.length + 8); return o; };
  const raw = gray ? d : Buffer.alloc((w * 4 + 1) * h); if (!gray) for (let y = 0; y < h; y++) Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = gray ? 0 : 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', hd), part('IDAT', zlib.deflateSync(raw, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

// Jamoa rangi: ko'k ulushni boshqa tusga o'tkazish (team.gdshader dagi bilan bir xil formula)
const RED = [1, 0.1, 0.05];
const GOLD = [1.15, 0.86, 0.02];   // DB.HUES[3]
function over(dst, W, H, r, X, Y, dir) {   // r ni alfa ma'nosini yechib rasmga qo'yadi
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = (y * r.w + x) * 4, A = r.d[i + 3], px = X - r.ox + x, py = Y - r.oy + y; if (!A || px < 0 || py < 0 || px >= W || py >= H) continue;
    let c = [r.d[i], r.d[i + 1], r.d[i + 2]]; const a = A > 200 ? 1 : A / 200, t = A >= 215 ? (255 - A) / 40 : 0;
    if (dir && t) { const lo = Math.min(...c), hi = Math.max(...c); c = c.map((v, k) => v + (Math.min(255, lo + (hi - lo) * dir[k]) - v) * t); }
    const o = (py * W + px) * 4, b = dst[o + 3] / 255, n = a + b * (1 - a); for (let k = 0; k < 3; k++) dst[o + k] = (c[k] * a + dst[o + k] * b * (1 - a)) / n; dst[o + 3] = n * 255;
  }
}

// Obyekt qismlari: [model, burchak, sozlama, [x, y, z] o'rni]; ikonka va 256 lik tasvir shundan yig'iladi
function parts(k) {
  const V = TB.VXM, on = (p) => p || [0, 0, 0];
  if (k === 'well') return [[TB.VXB.part('minerig', 2), 0, { car: 2, team: 2, mud: 0.5, swap: { 8: 7 } }, on()]];
  if (CARS3.crews[k]) { const leg = legion(k), hull = leg ? 'scout_l' : 'scout'; return [...parts(hull).slice(0, 1), [CARS3.crews[k](), Math.PI * 0.63, { car: 1, leg, mud: 0.5 }, CARS3.get(hull).pivot]]; }
  if (/^wall(_l)?$/.test(k)) return [['wall2', -32, -16], ['wall10', 0, -16], ['wall12', 32, -16], ['wall1', 32, 16]].map(([q, x, y]) => [base(q + k.slice(4), 5, 0, 1, 0, 0), 0, bldO(k), [x, y, 0]]);   // uchi, o'rtasi va burchagi
  if (TB.VXB.has(k)) {
    const kk = k, ch = k === 'missile' ? 1 : 0, f = TB.VXB.get(kk, 5, 0, 1, ch), o = bldO(k, /^(house|workshop|derrick|watchtower)/.test(k) ? 2 : 0), l = [[base(kk, 5, 0, 1, ch, o.team), 0, o, on()]];
    if (f.turretM) l.push([mail('t' + k, NEWB.fresh(k) ? f.turretM : DRESS.turret(k, f.turretM), o.team), -Math.PI * 0.1, { ...o, cell: 2, mud: 0.4 }, f.pivot]); if (f.part) l.push([mail(`p${f.part.kind}|2`, TB.VXB.part(f.part.kind, 2), o.team), 0, { ...o, cell: 2, mud: 0.2 }, f.part.pivot]); return l;
  }
  const u = TB.UNITS[k], a = Math.PI * (u.infantry ? 0.35 : 0.63);
  if (u.infantry) return [[V.inf(k, 0), a, { ...botO(k) }, on()]];
  const m = CARS3.get(k, 0, 3), o = { car: 1, leg: legion(k), off: hues(k), mud: u.naval ? 0 : 0.5 }, l = [[m.hull, a, o, on()]]; if (m.turret) l.push([m.turret, a, o, m.pivot]); for (const p of m.rotors || []) l.push([CARS3.rotor(1), a, { car: 1, leg: legion(k) }, p]); return l;
}
// Qismlarni s kattalikda chizadi: [rasm, x, y] ro'yxati va umumiy chegara
function build(k, s, extra) {
  const im = [], fixed = TB.VXB.has(k) || k === 'well'; let b = [1e9, 1e9, -1e9, -1e9];
  const list = parts(k).map(([m, a, o, [X, Y, z]]) => { const h = fixed ? 0 : a; return { m, ang: a, o, at: [X * Math.cos(h) - Y * Math.sin(h), X * Math.sin(h) + Y * Math.cos(h), z] }; });
  for (const { m, ang, o, at } of list) {
    const r = trim(render(m, ang, { noShadow: true, ...o, ...extra, scale: s, lift: at[2] * s, occ: list, at })), x = Math.round((at[0] - at[1]) * s), y = Math.round((at[0] + at[1]) / 2 * s); if (!r) continue;
    im.push([r, x, y]); b = [Math.min(b[0], x - r.ox), Math.min(b[1], y - r.oy), Math.max(b[2], x - r.ox + r.w), Math.max(b[3], y - r.oy + r.h)];
  }
  return { im, b };
}
function icons() {
  const kinds = JSON.parse(fs.readFileSync(OUT + 'ui.json')).icons, W = kinds.length * 64, d = new Uint8Array(W * 144 * 4);
  kinds.forEach((k, i) => {
    const bld = TB.VXB.has(k), e = { deep: 1, gain: bld ? 1.12 : 1.35, ink: bld ? null : [84, 90, 116] }, t0 = build(k, 1, e).b, s = Math.min(1.6, 60 / (t0[2] - t0[0]), 45 / (t0[3] - t0[1])), { im, b } = build(k, s, e), x = Math.round(32 - (b[0] + b[2]) / 2), y = Math.round(24 - (b[1] + b[3]) / 2);
    for (let f = 0; f < 3; f++) { const t = new Uint8Array(64 * 48 * 4); for (const [r, X, Y] of im) over(t, 64, 48, r, x + X, y + Y, [0, RED, GOLD][f]); for (let y = 0; y < 48; y++) d.set(t.subarray(y * 256, y * 256 + 256), ((f * 48 + y) * W + i * 64) * 4); }
  });
  fs.writeFileSync(OUT + 'icons.png', png(W, 144, d));
}

// ---------- 256x256 tasvirlar ----------
// data/portraits/<tur>.png — sprite'lardagi alfa ma'nosi bilan (team.gdshader yechadi); --tasvir=papka berilsa, u yerga oddiy shaffof PNG ham yoziladi
const portraits = (ctx) => workerData.only || [...new Set([...Object.keys(TB.UNITS), ...Object.keys(CARS3.crews), ...Object.keys(TB.BUILDINGS).filter((k) => k !== 'bridge'), ...ctx.GODOT_KINDS, 'wall_l', 'house2', 'house3', 'tree', 'rock', 'ore', 'well'])];
function portrait(k, dir) {
  const N = 256, FIT = 240; let im, b;
  if (/^(tree|rock|ore)$/.test(k)) { const t = trim(NAT.one(k, 1)), r = trim(NAT.one(k, FIT / Math.max(t.w, t.h))); im = [[r, 0, 0]]; b = [-r.ox, -r.oy, r.w - r.ox, r.h - r.oy]; }
  else { const e = { fine: 1, line: 2, gain: 1.12 }, t0 = build(k, 1, { ...e, fine: 0 }).b, s = FIT / Math.max(t0[2] - t0[0], t0[3] - t0[1]); ({ im, b } = build(k, s, e)); }
  const x = Math.round(N / 2 - (b[0] + b[2]) / 2), y = Math.round(N / 2 - (b[1] + b[3]) / 2), d = new Uint8Array(N * N * 4), v = new Uint8Array(N * N * 4);
  for (const [r, X, Y] of im) {
    if (dir) over(v, N, N, r, x + X, y + Y);
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {   // alfa ma'nosini saqlab ustma-ust qo'yish
      const q = (j * r.w + i) * 4, A = r.d[q + 3], px = x + X - r.ox + i, py = y + Y - r.oy + j; if (!A || px < 0 || py < 0 || px >= N || py >= N) continue; const o = (py * N + px) * 4, D = d[o + 3];
      if (A > 200 || !D) { d.set(r.d.subarray(q, q + 4), o); continue; }
      const a = A / 200, e = D > 200 ? 1 : D / 200, n = a + e * (1 - a); for (let c = 0; c < 3; c++) d[o + c] = (r.d[q + c] * a + d[o + c] * e * (1 - a)) / n; d[o + 3] = D > 200 ? D : Math.round(n * 200);
    }
  }
  fs.writeFileSync(`${OUT}portraits/${k}.png`, png(N, N, d)); if (dir) fs.writeFileSync(path.join(dir, k + '.png'), png(N, N, v));
}

if (!isMainThread) {
  const ctx = load(workerData.dir); TB = ctx.TB; M = TB.VX.M; NEWB = require('./godot-buildings.js')(TB); CARS3 = require('./godot-vehicles.js')(TB); DRESS = require('./godot-dress.js')(TB); MAIL = require('./godot-armour.js')(TB); LEG = require('./godot-legion.js')(TB, CARS3, NEWB, require('./godot-robots.js')(TB));
  sharpen(workerData.pics); if (workerData.pics) { const P = portraits(ctx), n = new Int32Array(workerData.next); let i; fs.mkdirSync(OUT + 'portraits', { recursive: true }); while ((i = Atomics.add(n, 0, 1)) < P.length) portrait(P[i], workerData.view); parentPort.postMessage('tasvirlar'); } else if (workerData.icons) { icons(); parentPort.postMessage('ikonkalar'); } else {
    const { J } = list(ctx); let i; const buf = new Int32Array(workerData.next);
    while ((i = Atomics.add(buf, 0, 8)) < J.length) { const r = []; for (let k = i; k < Math.min(J.length, i + 8); k++) { LIGHT = DAY; const p = draw(J[k]); LIGHT = DUSK; const e = draw(J[k]); LIGHT = DAY; r.push([k, trim(p), trim(e), p.sh && p.sh.map(trim)]); } parentPort.postMessage(r); }
  }
} else (async () => {
  let dir = opt('model') || path.join(os.homedir(), 'Downloads/temir-vodiy-brauzer-arxiv.tar.gz'), tmp = null;
  if (fs.statSync(dir).isFile()) { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-')); require('child_process').execFileSync('tar', ['xzf', dir, '-C', tmp]); dir = path.join(tmp, fs.readdirSync(tmp)[0]); }
  const ctx = load(dir); TB = ctx.TB; M = TB.VX.M; NEWB = require('./godot-buildings.js')(TB); CARS3 = require('./godot-vehicles.js')(TB); DRESS = require('./godot-dress.js')(TB); MAIL = require('./godot-armour.js')(TB); LEG = require('./godot-legion.js')(TB, CARS3, NEWB, require('./godot-robots.js')(TB)); sharpen(false); const { J, models } = list(ctx);
  if (opt('korish')) {
    const want = args.filter((a) => !a.startsWith('--')), W = 900, im = new Uint8Array(W * 600 * 4); for (let i = 0; i < W * 600; i++) im.set([91, 158, 60, 255], i * 4); let x = 0, y = 0;
    for (const k of want) { const j = J.find((q) => q[0] === k.replace('!', '')); if (!j) { console.log('yo\'q', k); continue; } const r = draw(j); over(im, W, 600, r, x + 55, y + 75, k.endsWith('!') && RED); x += 110; if (x > W - 110) { x = 0; y += 110; } }
    fs.writeFileSync(opt('korish'), png(W, 600, im));
  } else {
    const next = new SharedArrayBuffer(4), got = [], run = (o) => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: { dir, next, ...o } }); w.on('message', (r) => Array.isArray(r) && got.push(...r)); w.on('error', no); w.on('exit', ok); });
    const n = opt('ikonka') || opt('tasvir') ? 0 : 3, view = opt('tasvir') && path.resolve(opt('tasvir')); if (view) fs.mkdirSync(view, { recursive: true });
    if (!view) await Promise.all([run({ icons: 1 }), ...Array.from({ length: n }, () => run({}))]);
    if (!opt('ikonka')) { const next = new SharedArrayBuffer(4); await Promise.all(Array.from({ length: 4 }, () => run({ pics: 1, next, view, only: opt('faqat') && opt('faqat').split(',') }))); }
    if (n) {
      got.sort((a, b) => a[0] - b[0]); const SZ = 2048, PAD = 2;
      // rasmlarni takrorsiz yig'ib, sahifalarga joylaydi; bitta rasmning bir nechta ko'rinishi (kunduzgi, shomgi) bir xil joyga tushadi
      const packer = () => {
        const uniq = new Map(), imgs = [];
        return {
          add(...v) { const r = v[0]; if (!r) return null; if (v.some((q) => q.w !== r.w || q.h !== r.h)) throw new Error('ko\'rinishlar o\'lchami har xil'); const m = require('crypto').createHash('md5'); for (const q of v) m.update(q.d); const h = r.w + 'x' + r.h + m.digest('hex'); if (!uniq.has(h)) { uniq.set(h, imgs.length); imgs.push({ w: r.w, h: r.h, v: v.map((q) => q.d) }); } return [uniq.get(h), r.ox, r.oy]; },
          write(names, gray) {
            let n = 0, x = 0, y = 1e9, row = 0;
            for (const r of imgs.slice().sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + r.w + PAD > SZ) { x = PAD; y += row + PAD; row = 0; } if (y + r.h + PAD > SZ) { n++; x = y = PAD; row = 0; } r.r = [n - 1, x, y, r.w, r.h]; x += r.w + PAD; row = Math.max(row, r.h); }
            names.forEach((name, i) => {
              for (let k = 0; k < n; k++) { const g = new Uint8Array(SZ * SZ * 4); for (const { r: [q, X, Y, w, h], v } of imgs) if (q === k) for (let j = 0; j < h; j++) g.set(v[i].subarray(j * w * 4, (j + 1) * w * 4), ((Y + j) * SZ + X) * 4); fs.writeFileSync(`${OUT}${name}${k}.png`, png(SZ, SZ, g, gray)); }
              for (const f of fs.readdirSync(OUT)) { const q = /^([a-z_]+)(\d+)\.png/.exec(f); if (q && q[1] === name && +q[2] >= n) fs.unlinkSync(OUT + f); }
            });
            return { pages: n, rects: imgs.map((i) => i.r) };
          },
        };
      };
      const body = packer(), sprites = {}; for (const [i, a, e] of got) sprites[J[i][0]] = body.add(a, e);
      const B = body.write(['atlas', 'dusk']), log = [];
      SUN.forEach((k, i) => { const q = packer(), at = got.map((g) => g[3] && q.add(g[3][i])), S = q.write(['shade_' + k], true); fs.writeFileSync(`${OUT}shade_${k}.json`, JSON.stringify({ ...S, at })); log.push(`${k} ${S.pages}`); });
      fs.writeFileSync(OUT + 'sprites.json', JSON.stringify({ ...B, suns: SUNS, sprites, models })); console.log(`${got.length} sprite, ${B.rects.length} noyob rasm, ${B.pages} atlas, soyalar: ${log.join(', ')}`);
    }
  }
  if (tmp) fs.rmSync(tmp, { recursive: true });
})();
