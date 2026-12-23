// Tayyor xaritalar generatori. Bir marta ishga tushiriladi: node tools/make-maps.mjs
// Natija js/maps.js ga yoziladi. Xaritalar 180° simmetrik EMAS. Har bir xarita ikki baza uchun
// teng imkoniyat berishi tekshiriladi: atrofdagi ruda, ochiq joy va yo'l masofasi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GRASS = 0, SAND = 1, WATER = 2, ROCK = 3, TREE = 4, EDGE = 5, CHASM = 6;
const PASS = [true, true, false, false, false, false, false];
// Kichik/Örta/Katta: Map.generate dagi size bilan bir xil (kataklar to'ri 2a+1, a = size/√2)
const PLAN = [
  { label: 'Kichik', size: 48, count: 7 },
  { label: 'Örta', size: 64, count: 7 },
  { label: 'Katta', size: 80, count: 6 },
];
const MIN_MISMATCH = 0.3;  // simmetriyadan farq: 180°, transpozitsiya, anti-transpozitsiya

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function valueNoise(R, W, H, cell) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = R();
  const out = new Float32Array(W * H);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / cell, fy = y / cell;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = sm(fx - ix), ty = sm(fy - iy);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1];
    const c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    out[y * W + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  return out;
}
function fbm(R, W, H, cell) {
  const a = valueNoise(R, W, H, cell), b = valueNoise(R, W, H, cell / 2), c = valueNoise(R, W, H, cell / 4);
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = a[i] * 0.6 + b[i] * 0.28 + c[i] * 0.12;
  return out;
}

// Qo'shni kataklar farqi 1 dan oshmasin (baland tomon pasaytiriladi)
function limitSlopes(W, H, height) {
  for (let changed = true, pass = 0; changed && pass < 400; pass++) {
    changed = false;
    for (let i = 0; i < W * H; i++) {
      const x = i % W;
      for (const j of [x + 1 < W ? i + 1 : -1, x > 0 ? i - 1 : -1, i + W < W * H ? i + W : -1, i - W]) {
        if (j < 0) continue;
        if (height[i] - height[j] > 1) { height[i] = height[j] + 1; changed = true; }
      }
    }
  }
}

// Bitta xarita generatsiyasi. null: shartlarga javob bermadi (keyingi urug' sinab ko'riladi)
function gen(seed, size, ravines = true) {
  const R = rng(seed);
  const a = Math.round(size / Math.SQRT2), W = 2 * a + 1, H = W, N = W * H;
  const at = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const inRect = (x, y) => inb(x, y) && Math.abs(x - y) <= a && Math.abs(x + y - (W - 1)) <= a;
  // fu: chapdan o'ngga (-1..1), fv: yuqoridan pastga (-1..1)
  const P = (fu, fv) => { const u = fu * a, v = (W - 1) + fv * a; return [Math.round((v + u) / 2), Math.round((v - u) / 2)]; };

  const terrain = new Uint8Array(N), ore = new Uint16Array(N), height = new Int8Array(N), ramp = new Uint8Array(N);
  const hN = fbm(R, W, H, 14), rN = fbm(R, W, H, 10), tN = fbm(R, W, H, 7), sN = fbm(R, W, H, 9);
  for (let i = 0; i < N; i++) {
    let t = GRASS;
    if (hN[i] < 0.3) t = WATER;
    else if (rN[i] > 0.7) t = ROCK;
    else if (tN[i] > 0.66) t = TREE;
    else if (sN[i] > 0.6 || hN[i] < 0.34) t = SAND;
    terrain[i] = t;
  }

  // Bazalar: chap va o'ng chetda (joylashuv simmetrik, xarita tafsilotlari emas)
  const [sx, sy] = P(-1 + 12 / a, 0);
  const starts = [{ x: sx, y: sy }, { x: W - 1 - sx, y: H - 1 - sy }];
  const set = (x, y, t) => { if (inRect(x, y)) terrain[at(x, y)] = t; };
  for (const s of starts) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
    const d = Math.hypot(x, y), tx = s.x + x, ty = s.y + y;
    if (d < 7.5) set(tx, ty, GRASS);
    else if (d < 9 && R() < 0.5 && inRect(tx, ty) && terrain[at(tx, ty)] !== GRASS) set(tx, ty, SAND);
  }

  // Bitta ko'l: bazalardan uzoqda, tasodifiy joyda
  {
    const [lx, ly] = P(R() * 1.6 - 0.8, R() * 1.6 - 0.8);
    if (starts.every((s) => Math.hypot(s.x - lx, s.y - ly) >= 16)) {
      const rr = 2.5 + R() * 2;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        if (Math.hypot(dx, dy) < rr) set(lx + dx, ly + dy, WATER);
      }
    }
  }

  // Ruda konlari (quduqlar): har bazada 2 ta yaqin va 1 ta boy, markazda 2 ta neytral
  const wells = [];
  const oreField = (cx, cy, r, rich) => {
    cx = Math.round(cx); cy = Math.round(cy);
    if (!inRect(cx, cy) || cx < 2 || cy < 2 || cx >= W - 2 || cy >= H - 2) return false;
    const lim = Math.ceil(r) + 1;
    for (let y = -lim; y <= lim; y++) for (let x = -lim; x <= lim; x++) {
      const tx = cx + x, ty = cy + y;
      if (!inRect(tx, ty)) continue;
      const d = Math.hypot(x, y), i = at(tx, ty);
      if (d <= r + 0.5 && !PASS[terrain[i]]) terrain[i] = d < r - 1 ? GRASS : SAND;
      if (d <= r && R() < 1.1 - d / (r + 1)) ore[i] = Math.round((rich ? 300 : 200) + R() * 150 - d * 25);
    }
    wells.push(at(cx, cy));
    return true;
  };
  const near = (s, dMin, dMax, r, rich) => {
    const ang = R() * Math.PI * 2, d = dMin + R() * (dMax - dMin);
    return oreField(s.x + Math.cos(ang) * d, s.y + Math.sin(ang) * d, r, rich);
  };
  for (const s of starts) {
    near(s, 6, 11, 2.5 + R() * 0.8, false);
    near(s, 12, 17, 2.5 + R() * 0.5, true);
  }
  for (let k = 0, tries = 0; k < 2 && tries < 60; tries++) {
    const [x, y] = P(R() * 1.5 - 0.75, R() * 1.5 - 0.75);
    if (starts.some((s) => Math.hypot(s.x - x, s.y - y) < 22)) continue;
    if (oreField(x, y, 2.5 + R() * 0.5, R() < 0.5)) k++;
  }

  // Relyef: tepaliklar (1, 2) va chuqurliklar (-1); bazalar tekis
  const eN = fbm(R, W, H, 16), vN = fbm(R, W, H, 12);
  for (let i = 0; i < N; i++) {
    let L = 0;
    if (eN[i] > 0.62) L = 1;
    if (eN[i] > 0.74) L = 2;
    if (vN[i] < 0.3) L = -1;
    height[i] = L;
  }
  for (const s of starts) for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
    if (Math.hypot(dx, dy) <= 12 && inRect(s.x + dx, s.y + dy)) height[at(s.x + dx, s.y + dy)] = 0;
  }
  limitSlopes(W, H, height);

  // Tashqi kataklar: chegara (yurib bo'lmaydi)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inRect(x, y)) { terrain[at(x, y)] = EDGE; height[at(x, y)] = 0; ore[at(x, y)] = 0; }
  }
  // Qiyaliklar: balandligi 1 ga farq qiladigan ikki o'tish mumkin katak ramp bo'ladi
  const bridgeSet = new Set();  // ko'prik ustidagi jarlik kataklari (o'tish mumkin)
  const passable = (i) => PASS[terrain[i]] || bridgeSet.has(i);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y);
    for (const j of [x + 1 < W ? i + 1 : -1, y + 1 < H ? i + W : -1]) {
      if (j >= 0 && passable(i) && passable(j) && Math.abs(height[i] - height[j]) === 1) { ramp[i] = 1; ramp[j] = 1; }
    }
  }
  // Mustaqil ravishda bo'lingan o'tish mumkin kataklar: toshga aylantiriladi (pastda)
  const bfs = (src) => {
    const d = new Int32Array(N).fill(-1), q = [src];
    d[src] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i - x) / W;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!inb(nx, ny)) continue;
        const j = at(nx, ny);
        if (d[j] >= 0 || !passable(j) || !passable(i)) continue;
        if (Math.abs(height[i] - height[j]) > 1) continue;
        d[j] = d[i] + 1; q.push(j);
      }
    }
    return d;
  };
  // Jarliklar: tor (bitta katak) ravina, ustida ko'prik. Ko'prik ikki tomoni bir xil balandlikda bo'ladi,
  // va ravina qo'shilgach ham bazalar ulanib qolishi va o'tish mumkin kataklarning deyarli hammasi yetishi kerak
  const bridges = [];
  const b0 = starts[0].y * W + starts[0].x, b1 = starts[1].y * W + starts[1].x;
  if (ravines && R() < 0.75) {
    const want = R() < 0.5 ? 1 : 2;
    for (let tries = 0, got = 0; got < want && tries < 300; tries++) {
      const [x0, y0] = P(R() * 1.3 - 0.65, R() * 1.3 - 0.65);
      if (!inRect(x0, y0) || starts.some((s) => Math.hypot(s.x - x0, s.y - y0) < 16)) continue;
      const len = 8 + Math.floor(R() * 6);
      let ang = R() * Math.PI * 2, x = x0, y = y0, ok = true;
      const tiles = [];
      for (let s = 0; s < len && ok; s++) {
        const tx = Math.round(x), ty = Math.round(y);
        const i = inRect(tx, ty) ? at(tx, ty) : -1;
        if (i < 0 || !PASS[terrain[i]] || ore[i] > 0 || ramp[i] || wells.includes(i) || tiles.includes(i)) ok = false;
        else tiles.push(i);
        ang += (R() - 0.5) * 0.7; x += Math.cos(ang); y += Math.sin(ang);
      }
      if (!ok || tiles.length < 6) continue;
      const saved = tiles.map((i) => terrain[i]);
      for (const i of tiles) terrain[i] = CHASM;
      // ko'prik joyi: ravina o'rtasiga yaqin, ikki tomoni o'tish mumkin va bir xil balandlikda
      let best = -1, bestScore = -1e9, bestSide = null;
      tiles.forEach((i, k) => {
        if (k < 2 || k > tiles.length - 3) return;
        const x = i % W, y = (i - x) / W;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const ax = x - dx, ay = y - dy, bx = x + dx, by = y + dy;
          if (!inRect(ax, ay) || !inRect(bx, by)) continue;
          const a = at(ax, ay), b = at(bx, by);
          if (!passable(a) || !passable(b) || height[a] !== height[b] || ramp[a] || ramp[b]) continue;
          const sc = -Math.abs(k - tiles.length / 2);
          if (sc > bestScore) { bestScore = sc; best = i; bestSide = a; }
        }
      });
      const reachBefore = bfs(b0).filter((v) => v >= 0).length;
      if (best >= 0) {
        bridgeSet.add(best); height[best] = height[bestSide]; ramp[best] = 0;
        const d = bfs(b0);
        const reach = d.filter((v) => v >= 0).length;
        if (d[b1] >= 0 && reach >= reachBefore - tiles.length) { bridges.push([best]); got++; continue; }
        bridgeSet.delete(best);
      }
      tiles.forEach((i, k) => { terrain[i] = saved[k]; });
    }
  }
  // ravina ustida ko'prik bo'lmagan kataklar CHASM bo'lib qoladi (o'tib bo'lmaydi)

  const d0 = bfs(b0);
  if (d0[b1] < 0) return { reject: 'bazalar ulanmagan' };
  // ulanmagan bo'lakdagi ko'priklar kerak emas
  for (let k = bridges.length - 1; k >= 0; k--) if (d0[bridges[k][0]] < 0) { bridgeSet.delete(bridges[k][0]); bridges.splice(k, 1); }
  for (let i = 0; i < N; i++) if (PASS[terrain[i]] && d0[i] < 0) { terrain[i] = ROCK; ore[i] = 0; ramp[i] = 0; }
  for (let i = 0; i < N; i++) if (!passable(i)) ore[i] = 0;
  const dA = bfs(b0), dB = bfs(b1);

  // Adolatlilik: ikki bazadan ruda, ochiq joy, halqa va eng yaqin ruda bir xil bo'lishi kerak
  const sumOre = (d, R0) => { let s = 0; for (let i = 0; i < N; i++) if (d[i] >= 0 && d[i] <= R0) s += ore[i]; return s; };
  const countIn = (d, lo, hi) => { let c = 0; for (let i = 0; i < N; i++) if (d[i] >= lo && d[i] <= hi) c++; return c; };
  const nearOre = (d) => { let m = 1e9; for (let i = 0; i < N; i++) if (ore[i] > 0 && d[i] >= 0) m = Math.min(m, d[i]); return m; };
  const ratio = (x, y) => (Math.max(x, y) > 0 ? Math.min(x, y) / Math.max(x, y) : 0);
  const fair = {
    ore16: ratio(sumOre(dA, 16), sumOre(dB, 16)),
    ore30: ratio(sumOre(dA, 30), sumOre(dB, 30)),
    space16: ratio(countIn(dA, 0, 16), countIn(dB, 0, 16)),
    ring8: ratio(countIn(dA, 7, 9), countIn(dB, 7, 9)),
    nearOre: Math.abs(nearOre(dA) - nearOre(dB)),
  };
  if (fair.ore16 < 0.7 || fair.ore30 < 0.8 || fair.space16 < 0.8 || fair.ring8 < 0.7 || fair.nearOre > 3) return { reject: 'adolatsiz', fair };
  if (sumOre(dA, 16) <= 0 || sumOre(dB, 16) <= 0) return { reject: 'ruda yo\'q', fair };

  // Simmetriyadan farq: bir xil tur, balandlik bo'lgan kataklar ulushi (pastrog' = simmetrik emas)
  let inside = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inRect(x, y)) inside++;
  const code = (i) => terrain[i] * 8 + (height[i] + 1);
  const mism = (f) => {
    let diff = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inRect(x, y)) continue;
      const [x2, y2] = f(x, y);
      if (code(at(x, y)) !== code(at(x2, y2))) diff++;
    }
    return diff / inside;
  };
  const sym = {
    rot180: mism((x, y) => [W - 1 - x, H - 1 - y]),
    transp: mism((x, y) => [y, x]),
    antiTransp: mism((x, y) => [W - 1 - y, H - 1 - x]),
  };
  const minMism = Math.min(sym.rot180, sym.transp, sym.antiTransp);
  if (minMism < MIN_MISMATCH) return { reject: 'simmetrik', sym };
  let pass = 0;
  for (let i = 0; i < N; i++) if (passable(i)) pass++;
  if (pass / inside < 0.55) return { reject: 'suv/tosh ko\'p', sym };

  // 8 ta start joyi: ikki baza + 6 ta qo'shimcha joy. Har biri tekis (balandlik va qiyaliksiz), rudasiz,
  // o'tish mumkin va bir-biridan uzoqda; bir xil naqsh (halqa yoki 180° aks) bo'lmasligi uchun tasodifiy
  const flatAt = (x, y, r) => {
    const c = height[at(x, y)];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.hypot(dx, dy) > r) continue;
      const tx = x + dx, ty = y + dy;
      if (!inRect(tx, ty)) return false;
      const j = at(tx, ty);
      if (!passable(j) || height[j] !== c || ramp[j] || ore[j] > 0 || bridgeSet.has(j)) return false;
    }
    return true;
  };
  const slots = [[starts[0].x, starts[0].y], [starts[1].x, starts[1].y]];
  for (let tries = 0; slots.length < 8 && tries < 20000; tries++) {
    const x = Math.floor(R() * W), y = Math.floor(R() * H);
    if (!inRect(x, y) || !flatAt(x, y, 4) || d0[at(x, y)] < 0) continue;
    if (slots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 0.2 * size)) continue;
    // 180° aksi ham boshqa joyga yaqin bo'lmasin (simmetrik juftlik bo'lmasin)
    const mx = W - 1 - x, my = H - 1 - y;
    if (slots.some(([sx, sy]) => Math.hypot(sx - mx, sy - my) < 6)) continue;
    slots.push([x, y]);
  }
  if (slots.length < 8) return { reject: '8 start joyi yetmadi' };

  // Yakuniy natija
  const codes = [];
  for (let i = 0; i < N; i++) {
    const h = Math.min(3, Math.max(0, height[i] + 1));
    codes.push(String.fromCharCode(48 + terrain[i] * 8 + h * 2 + ramp[i]));
  }
  const oreList = [];
  for (let i = 0; i < N; i++) if (ore[i] > 0) oreList.push(i, ore[i]);
  const wellList = [...new Set(wells)].filter((w) => terrain[w] !== EDGE);
  return {
    map: { size, W, starts: starts.map((s) => [s.x, s.y]), slots, wells: wellList, ore: oreList, bridges, codes: codes.join('') },
    stats: { fair, sym },
  };
}

const maps = [];
const log = [];
for (let p = 0; p < PLAN.length; p++) {
  const { size, count, label } = PLAN[p];
  let found = 0, tried = 0;
  for (let k = 1; found < count && k < 4000; k++) {
    tried++;
    // Avval jarliklar bilan sinaymiz; adolat yoki 8 start shart bajarilmasa, shu urug' bilan jarliksiz
    let r = gen((p + 1) * 1000 + k, size, true);
    if (r.reject) r = gen((p + 1) * 1000 + k, size, false);
    if (r.reject) { log.push(`${label} seed ${(p + 1) * 1000 + k}: ${r.reject}`); continue; }
    maps.push({ id: maps.length + 1, ...r.map });
    log.push(`#${maps.length} ${label} (${size}, seed ${(p + 1) * 1000 + k}): ore16 ${r.stats.fair.ore16.toFixed(2)}, ore30 ${r.stats.fair.ore30.toFixed(2)}, space ${r.stats.fair.space16.toFixed(2)}, ring ${r.stats.fair.ring8.toFixed(2)}, simm ${Math.min(r.stats.sym.rot180, r.stats.sym.transp, r.stats.sym.antiTransp).toFixed(2)}`);
    found++;
  }
  if (found < count) console.log(log.slice(-8).join("\n"));
  if (found < count) throw new Error(`${label}: ${found}/${count} xarita topildi (${tried} urinish)`);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.join(here, '..', 'js', 'maps.js');
const body = maps.map((m) => `  ${JSON.stringify(m)}`).join(',\n');
fs.writeFileSync(outFile, `'use strict';
// Tayyor xaritalar (tools/make-maps.mjs yaratadi, qo'lda tahrirlamang).
// Har bir xarita 180° simmetrik emas. codes: har katak uchun bitta belgi, kodi = tur*8 + (balandlik+1)*2 + qiyalik.
// TB.Map.fromData shu yozuvni o'yin xaritasiga aylantiradi.
TB.MAPS = [
${body}
];
`);
console.log(log.join('\n'));
console.log(`Yozildi: ${outFile} (${maps.length} ta xarita)`);
