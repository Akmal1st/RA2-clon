'use strict';
// Protsedural xarita generatsiyasi (180° simmetrik — ikkala tomon uchun adolatli)
TB.Map = (function () {
  const { GRASS, SAND, WATER, ROCK, TREE } = TB.T;

  function valueNoise(R, W, H, cell) {
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = R();
    const out = new Float32Array(W * H);
    const sm = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const fx = x / cell, fy = y / cell;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = sm(fx - ix), ty = sm(fy - iy);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1];
        const c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        out[y * W + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
      }
    }
    return out;
  }
  function fbm(R, W, H, cell) {
    const a = valueNoise(R, W, H, cell), b = valueNoise(R, W, H, cell / 2), c = valueNoise(R, W, H, cell / 4);
    const out = new Float32Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = a[i] * 0.6 + b[i] * 0.28 + c[i] * 0.12;
    return out;
  }

  // shape: 'rect' (standart) — o'ynaladigan maydon ekranga parallel izometrik to'rtburchak, qolgani EDGE;
  // 'diamond' — eski romb shakli (eski saqlashlarni ochish uchun)
  // relief: tepalik va chuqurliklar (false: tekis xarita — eski saqlashlar va kampaniya)
  function generate(seed, size, shape = 'rect', relief = true) {
    const R = TB.U.rng(seed);
    const rect = shape === 'rect';
    // To'rtburchak maydoni (taxminan 2a²) eski romb maydoniga (size²) teng bo'lishi uchun
    const a = rect ? Math.round(size / Math.SQRT2) : 0;
    const W = rect ? 2 * a + 1 : size, H = W;
    // To'rtburchak ichidagi nuqta: fu — chapdan o'ngga (-1..1), fv — yuqoridan pastga (-1..1)
    const P = (fu, fv) => { const u = fu * a, v = (W - 1) + fv * a; return [(v + u) / 2, (v - u) / 2]; };
    const terrain = new Uint8Array(W * H);
    const ore = new Uint16Array(W * H);
    const hN = fbm(R, W, H, 14), rN = fbm(R, W, H, 10), tN = fbm(R, W, H, 7), sN = fbm(R, W, H, 9);

    for (let i = 0; i < W * H; i++) {
      let t = GRASS;
      if (hN[i] < 0.3) t = WATER;
      else if (rN[i] > 0.7) t = ROCK;
      else if (tN[i] > 0.66) t = TREE;
      else if (sN[i] > 0.6 || hN[i] < 0.34) t = SAND;
      terrain[i] = t;
    }

    let starts = [{ x: 9, y: H - 10 }, { x: W - 10, y: 9 }];
    if (rect) {
      // Bazalar to'rtburchakning chap va o'ng chetida, o'rtada
      const [sx, sy] = P(-1 + 12 / a, 0);
      starts = [{ x: Math.round(sx), y: Math.round(sy) }, { x: W - 1 - Math.round(sx), y: H - 1 - Math.round(sy) }];
    }
    const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) terrain[y * W + x] = t; };
    const get = (x, y) => terrain[y * W + x];

    // Bazalar atrofini tozalash
    for (const s of starts) {
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
        const d = Math.hypot(x, y);
        if (d < 7.5) set(s.x + x, s.y + y, GRASS);
        else if (d < 9 && R() < 0.5) {
          const tx = s.x + x, ty = s.y + y;
          if (tx >= 0 && ty >= 0 && tx < W && ty < H && get(tx, ty) !== GRASS) set(tx, ty, SAND);
        }
      }
    }

    // Bazalarni bog'laydigan yo'llar (ilonsimon); yo'l kataklari qiyaliklar uchun eslab qolinadi
    const road = new Uint8Array(W * H);
    function carve(ax, ay, bx, by, width) {
      let x = ax, y = ay, steps = 0;
      while ((Math.abs(x - bx) > 1 || Math.abs(y - by) > 1) && steps++ < 2000) {
        const ang = Math.atan2(by - y, bx - x) + (R() - 0.5) * 1.4;
        x += Math.cos(ang); y += Math.sin(ang);
        for (let oy = -width; oy <= width; oy++) for (let ox = -width; ox <= width; ox++) {
          const tx = Math.round(x + ox), ty = Math.round(y + oy);
          if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
          road[ty * W + tx] = 1;
          const t = get(tx, ty);
          if (t === WATER || t === ROCK || t === TREE) set(tx, ty, Math.hypot(ox, oy) > width - 0.5 ? SAND : GRASS);
        }
      }
    }
    const c = { x: W / 2, y: H / 2 };
    carve(starts[0].x, starts[0].y, c.x, c.y, 1.6);
    if (rect) {
      // yuqori va pastki aylanma yo'llar
      const t1 = P(0.15, 0.65), t2 = P(-0.15, -0.65);
      carve(starts[0].x, starts[0].y, t1[0], t1[1], 1.2);
      carve(starts[0].x, starts[0].y, t2[0], t2[1], 1.2);
      // aks tomon ham: simmetriya xaritaning yarmini ko'chirgani uchun yo'l ikkala yarmida bo'lishi kerak
      carve(starts[1].x, starts[1].y, c.x, c.y, 1.6);
      carve(starts[1].x, starts[1].y, W - 1 - t1[0], H - 1 - t1[1], 1.2);
      carve(starts[1].x, starts[1].y, W - 1 - t2[0], H - 1 - t2[1], 1.2);
    } else {
      carve(starts[0].x, starts[0].y, W * 0.75, H * 0.75, 1.2);
      carve(starts[0].x, starts[0].y, W * 0.25, H * 0.25, 1.2);
    }

    // Ruda konlari
    const wells = [];
    function oreField(cx, cy, r, rich) {
      cx = Math.round(cx); cy = Math.round(cy);
      if (cx < 2 || cy < 2 || cx >= W - 2 || cy >= H - 2) return;
      for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        const tx = cx + x, ty = cy + y;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        const d = Math.hypot(x, y);
        if (d <= r + 0.5 && !TB.PASSABLE[get(tx, ty)]) set(tx, ty, d < r - 1 ? GRASS : SAND);
        if (d <= r && R() < 1.1 - d / (r + 1)) ore[ty * W + tx] = Math.round((rich ? 300 : 200) + R() * 150 - d * 25);
      }
      wells.push(cy * W + cx);
    }
    const b = starts[0];
    // Har bir baza yonida kemalar uchun ko'l
    {
      // Yuqori yarmiga quriladi (pastki yarm 180° aks ettirilganda shu yerdan nusxalanadi)
      const b1 = starts[1];
      const lx = b1.x - 12, ly = b1.y - 4;
      for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) {
        const d = Math.hypot(x / 1.3, y);
        const tx = lx + x, ty = ly + y;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        if (d < 3.4 + R() * 0.6) set(tx, ty, WATER);
        else if (d < 4.6 && get(tx, ty) === WATER) set(tx, ty, SAND);
      }
    }
    oreField(b.x + 8, b.y - 3, 3, false);
    oreField(b.x + 2, b.y - 11, 2.5, false);
    if (rect) {
      const c1 = P(-0.12, 0.12), c2 = P(0.05, -0.62), c3 = P(-0.45, 0.6);
      oreField(c1[0], c1[1], 3.5, true);
      oreField(c2[0], c2[1], 3, true);
      if (size >= 64) oreField(c3[0], c3[1], 2.5, false);
    } else {
      oreField(W * 0.5 - 6, H * 0.5 + 5, 3.5, true);
      oreField(W * 0.3, H * 0.35, 3, true);
      if (size >= 64) oreField(W * 0.78, H * 0.78, 2.5, false);
    }

    // ---- Relyef: balandlik darajalari (-1 chuqurlik, 0 tekislik, 1 tepalik, 2 baland tepalik) ----
    const height = new Int8Array(W * H), ramp = new Uint8Array(W * H);
    if (relief) buildRelief(R, W, H, terrain, height, ramp, road, starts);
    // 180° simmetriya: xaritaning yarmini ikkinchisiga ko'chirish
    for (let i = 0; i < W * H; i++) {
      const j = W * H - 1 - i;
      if (i > j) { terrain[i] = terrain[j]; ore[i] = ore[j]; height[i] = height[j]; ramp[i] = ramp[j]; }
    }
    const allWells = [];
    for (const w of wells) { allWells.push(w); allWells.push(W * H - 1 - w); }
    // To'rtburchakdan tashqari kataklar: chegara (yurib, uchib bo'lmaydi, chizilmaydi)
    if (rect) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.abs(x - y) > a || Math.abs(x + y - (W - 1)) > a) terrain[y * W + x] = TB.T.EDGE;
    }
    for (let i = 0; i < W * H; i++) if (!TB.PASSABLE[terrain[i]]) ore[i] = 0;
    if (relief) for (let round = 0; round < 20; round++) {
      // simmetriyadan keyin: bazalar tekis, qo'shni farq <= 1, keyin hamma qism ulanadi
      for (const s of starts) for (let oy = -12; oy <= 12; oy++) for (let ox = -12; ox <= 12; ox++) {
        const tx = s.x + ox, ty = s.y + oy, i = ty * W + tx;
        if (tx >= 0 && ty >= 0 && tx < W && ty < H && Math.hypot(ox, oy) <= 12 && terrain[i] !== WATER) height[i] = 0;
      }
      const a = limitSlopes(W, H, height);
      const b2 = connectRelief(W, H, terrain, height, ramp, starts);
      if (!a && !b2 && round > 0) break;
    }
    if (relief) limitSlopes(W, H, height); // oxirgi kafolat: qo'shni farq hech qachon 1 dan oshmaydi
    const bridges = relief ? carveRavines(R, W, H, terrain, height, ramp, ore, road, starts, allWells) : [];
    const T = TB.TILE;
    // Ekrandagi o'ynaladigan to'rtburchak (Iso.toScreen koordinatalarida)
    const box = rect ? { x0: -a * T, x1: a * T, y0: ((W - a) * T) / 2, y1: ((W + a) * T) / 2 }
      : { x0: -H * T, x1: W * T, y0: 0, y1: ((W + H) * T) / 2 };

    return { W, H, terrain, ore, height, ramp, bridges, wells: allWells.filter((w) => terrain[w] !== TB.T.EDGE), starts, shape, rect: box };
  }

  // ---- Jarliklar: tor (1–2 katak), uzun yoriqlar; har birida bitta ko'prik, atrofidan doim aylanma yo'l bor ----
  function reachCount(W, H, terrain, height, ramp, from) {
    const N = W * H, seen = new Uint8Array(N), q = [from]; seen[from] = 1; let n = 1;
    while (q.length) {
      const i = q.pop(), x = i % W;
      for (const j of [x + 1 < W ? i + 1 : -1, x > 0 ? i - 1 : -1, i + W < N ? i + W : -1, i - W]) {
        if (j < 0 || seen[j] || !TB.PASSABLE[terrain[j]] || !stepOk(height, ramp, i, j)) continue;
        seen[j] = 1; n++; q.push(j);
      }
    }
    return { n, seen };
  }
  function carveRavines(R, W, H, terrain, height, ramp, ore, road, starts, wells) {
    const N = W * H, CH = TB.T.CHASM, bridges = [];
    const wellSet = new Set(wells);
    const s0 = starts[0].y * W + starts[0].x, s1 = starts[1].y * W + starts[1].x;
    const want = W >= 64 ? 2 : 1;
    for (let attempt = 0; attempt < 40 && bridges.length < want * 2; attempt++) {
      // boshlanish: ikkala bazadan uzoqda
      const x0 = 6 + Math.floor(R() * (W - 12)), y0 = 6 + Math.floor(R() * (H - 12));
      if (starts.some((s) => Math.hypot(s.x - x0, s.y - y0) < 17)) continue;
      const len = 9 + Math.floor(R() * 7), wide = R() < 0.5;
      let ang = R() * Math.PI * 2, fx = x0, fy = y0;
      const tiles = [];
      const ok = (x, y) => {
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
        const i = y * W + x, m = N - 1 - i;
        if (starts.some((s) => Math.hypot(s.x - x, s.y - y) < 14)) return false;
        // boshqa jarlikka yaqin emas (ikki yoriq qo'shilib ketmasin)
        for (let oy = -5; oy <= 5; oy++) for (let ox = -5; ox <= 5; ox++) {
          const xx = x + ox, yy = y + oy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && terrain[yy * W + xx] === CH) return false;
        }
        for (const k of [i, m]) if (!(terrain[k] === 0 || terrain[k] === 1 || terrain[k] === 4) || ramp[k] || wellSet.has(k) || ore[k] > 0) return false;
        // atrofida qiyalik bo'lmasin (qiyalik yo'li jarlikka tiralmasin)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (ramp[j] || ramp[N - 1 - j]) return false; }
        return true;
      };
      for (let s = 0; s < len; s++) {
        const x = Math.round(fx), y = Math.round(fy);
        if (!ok(x, y)) break;
        tiles.push(y * W + x);
        if (wide) { const ox = Math.round(-Math.sin(ang)), oy = Math.round(Math.cos(ang)); if (ok(x + ox, y + oy)) tiles.push((y + oy) * W + x + ox); }
        ang += (R() - 0.5) * 0.7; fx += Math.cos(ang); fy += Math.sin(ang);
      }
      if (tiles.length < 8) continue;
      const before = reachCount(W, H, terrain, height, ramp, s0).n;
      const saved = tiles.map((i) => [terrain[i], terrain[N - 1 - i]]);
      for (const i of tiles) { terrain[i] = CH; terrain[N - 1 - i] = CH; }
      const after = reachCount(W, H, terrain, height, ramp, s0);
      // ko'priksiz ham dushman bazasiga yetiladi va xaritaning boshqa qismi uzilib qolmaydi
      if (!after.seen[s1] || after.n < before - tiles.length * 2 - 6) {
        tiles.forEach((i, k) => { terrain[i] = saved[k][0]; terrain[N - 1 - i] = saved[k][1]; });
        continue;
      }
      // ko'prik: to'g'ri chiziq bo'ylab bir xil darajadagi ikki qirg'oq orasida (yo'l yaqinida afzal)
      let best = null, bestS = -1e9;
      const mid = tiles[tiles.length >> 1];
      for (const i of tiles) for (const [dx, dy] of [[1, 0], [0, 1]]) {
        let a = i - dy * W - dx;
        if (terrain[a] === CH) continue;
        const span = [];
        let j = i;
        while (terrain[j] === CH && span.length < 3) { span.push(j); j += dy * W + dx; }
        const b = j;
        if (terrain[b] === CH || !TB.PASSABLE[terrain[a]] || !TB.PASSABLE[terrain[b]] || height[a] !== height[b] || ramp[a] || ramp[b]) continue;
        const sc = (road[a] || road[b] ? 20 : 0) - Math.hypot((i % W) - (mid % W), ((i / W) | 0) - ((mid / W) | 0));
        if (sc > bestS) { bestS = sc; best = { tiles: span, dx, dy, h: height[a] }; }
      }
      if (!best) { tiles.forEach((i, k) => { terrain[i] = saved[k][0]; terrain[N - 1 - i] = saved[k][1]; }); continue; }
      for (const i of tiles) { ore[i] = 0; ore[N - 1 - i] = 0; }
      for (const i of best.tiles) { height[i] = best.h; height[N - 1 - i] = best.h; }
      bridges.push({ tiles: best.tiles.slice() }, { tiles: best.tiles.map((i) => N - 1 - i).reverse() });
    }
    return bridges;
  }

  // Qo'shni kataklar farqi 1 dan oshmasin: baland tomon pasaytiriladi (yagona natijaga yaqinlashadi)
  function limitSlopes(W, H, height) {
    let any = false;
    for (let changed = true, pass = 0; changed && pass < 400; pass++) {
      changed = false;
      for (let i = 0; i < W * H; i++) {
        const x = i % W;
        for (const j of [x + 1 < W ? i + 1 : -1, x > 0 ? i - 1 : -1, i + W < W * H ? i + W : -1, i - W]) {
          if (j < 0) continue;
          if (height[i] - height[j] > 1) { height[i] = height[j] + 1; changed = true; any = true; }
        }
      }
    }
    return any;
  }
  // Relyefdan o'tish qoidasi (yo'l topish ham shundan foydalanadi): bir xil daraja yoki
  // 1 daraja farq va ikkalasidan biri qiyalik
  function stepOk(height, ramp, i, j) {
    const d = height[j] - height[i];
    return d === 0 || ((d === 1 || d === -1) && (ramp[i] || ramp[j]));
  }
  // Har bir yer qismi asosiy qismga ulanadi: kerak bo'lsa chegarada qiyalik ochiladi (simmetrik),
  // juda kichik ajralgan bo'laklar qo'shnisi darajasiga tekislanadi
  function connectRelief(W, H, terrain, height, ramp, starts) {
    const N = W * H, nb4 = [1, -1, W, -W];
    const pass = (i) => TB.PASSABLE[terrain[i]];
    const near = (i, k) => { const j = i + k; if (j < 0 || j >= N) return -1; if ((k === 1 || k === -1) && ((j / W) | 0) !== ((i / W) | 0)) return -1; return j; };
    let any = false;
    for (let iter = 0; iter < 400; iter++) {
      // asosiy qism: 0-baza qismi
      const comp = new Int32Array(N).fill(-1); let nc = 0; const sizes = [];
      for (let s = 0; s < N; s++) {
        if (comp[s] >= 0 || !pass(s)) continue;
        const q = [s]; comp[s] = nc; let n = 0;
        while (q.length) { const i = q.pop(); n++; for (const k of nb4) { const j = near(i, k); if (j < 0 || comp[j] >= 0 || !pass(j) || !stepOk(height, ramp, i, j)) continue; comp[j] = nc; q.push(j); } }
        sizes.push(n); nc++;
      }
      const main = comp[starts[0].y * W + starts[0].x];
      let changed = false;
      for (let c = 0; c < nc && !changed; c++) {
        if (c === main) continue;
        if (sizes[c] < 8) {
          // kichik bo'lak: eng past qo'shni darajaga tushiriladi (faqat pasaytirish — jarayon albatta tugaydi)
          let lo = 99;
          for (let i = 0; i < N; i++) if (comp[i] === c) for (const k of nb4) { const j = near(i, k); if (j >= 0 && pass(j) && comp[j] !== c) lo = Math.min(lo, height[j]); }
          if (lo < 99) for (let i = 0; i < N; i++) if (comp[i] === c && height[i] > lo) { height[i] = lo; height[N - 1 - i] = lo; changed = true; }
          continue;
        }
        // asosiy qismga 1 daraja farq bilan tegib turgan joyda 2 katakli qiyalik
        for (let i = 0; i < N && !changed; i++) {
          if (comp[i] !== c) continue;
          for (const k of nb4) {
            const j = near(i, k);
            if (j < 0 || comp[j] !== main) continue;
            if (Math.abs(height[i] - height[j]) !== 1) continue;
            const lo = height[i] < height[j] ? i : j;
            ramp[lo] = 1; ramp[N - 1 - lo] = 1;
            const side = (k === 1 || k === -1) ? W : 1;   // chegaraga parallel qo'shni ham
            for (const s2 of [side, -side]) { const m = near(lo, s2); if (m >= 0 && pass(m) && height[m] === height[lo]) { ramp[m] = 1; ramp[N - 1 - m] = 1; break; } }
            changed = true; break;
          }
        }
      }
      if (!changed) break;
      any = true;
    }
    return any;
  }

  // Balandlik xaritasi. Qoidalar: qo'shni (4 tomon) kataklar farqi 1 dan oshmaydi; suv faqat -1 da;
  // bazalar atrofi (12 katak) tekis; yo'llar daraja chegarasini kesib o'tgan joyda qiyalik (ramp) bo'ladi.
  function buildRelief(R, W, H, terrain, height, ramp, road, starts) {
    const N = W * H;
    const eN = fbm(R, W, H, 16), vN = fbm(R, W, H, 12);
    const idx = (x, y) => y * W + x;
    const nb4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      let L = 0;
      if (eN[i] > 0.62) L = 1;
      if (eN[i] > 0.74) L = 2;
      if (vN[i] < 0.3) L = -1;
      height[i] = L;
    }
    // suv va uning qirg'og'i chuqurlikda
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (terrain[idx(x, y)] !== WATER) continue;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        const tx = x + ox, ty = y + oy;
        if (tx >= 0 && ty >= 0 && tx < W && ty < H && Math.hypot(ox, oy) <= 2.3) height[idx(tx, ty)] = -1;
      }
    }
    // bazalar atrofi tekis
    for (const s of starts) for (let oy = -12; oy <= 12; oy++) for (let ox = -12; ox <= 12; ox++) {
      const tx = s.x + ox, ty = s.y + oy;
      if (tx < 0 || ty < 0 || tx >= W || ty >= H || Math.hypot(ox, oy) > 12) continue;
      if (terrain[idx(tx, ty)] !== WATER) height[idx(tx, ty)] = 0;
    }
    // yo'llarda baland tepalik bo'lmaydi
    for (let i = 0; i < N; i++) if (road[i] && height[i] > 1) height[i] = 1;
    // tozalash: yakka nayza va teshiklar, keyin keskin farqlarni yumshatish
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = idx(x, y), h = height[i];
        let up = 0, dn = 0, sum = 0;
        for (const [dx, dy] of nb4) { const n = height[idx(x + dx, y + dy)]; if (n > h) up++; if (n < h) dn++; sum += n; }
        if (terrain[i] === WATER) continue;
        if (up >= 3) height[i] = Math.round(sum / 4);
        else if (dn >= 3) height[i] = Math.round(sum / 4);
      }
    }
    for (let i = 0; i < N; i++) if (terrain[i] === WATER) height[i] = -1;
    for (let changed = true, pass = 0; changed && pass < 50; pass++) {
      changed = false;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = idx(x, y);
        for (const [dx, dy] of nb4) {
          const tx = x + dx, ty = y + dy;
          if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
          const j = idx(tx, ty);
          if (height[i] - height[j] > 1) { height[i] = height[j] + 1; changed = true; }   // baland tomon pasaytiriladi
        }
      }
    }
    // qiyaliklar: yo'l katagi va undan bir daraja balanddagi qo'shni yo'l katagi orasida
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (!road[i]) continue;
      for (const [dx, dy] of nb4) {
        const tx = x + dx, ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        const j = idx(tx, ty);
        if (road[j] && height[j] === height[i] + 1) ramp[i] = 1;
      }
    }
    // tepalikning yo'lsiz chetlarida ham vaqti-vaqti bilan qiyalik (har platoga kirish bo'lsin)
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = idx(x, y);
      if (ramp[i] || terrain[i] === WATER || R() > 0.025) continue;
      for (const [dx, dy] of nb4) if (height[idx(x + dx, y + dy)] === height[i] + 1) { ramp[i] = 1; break; }
    }
  }

  // Tayyor xarita (js/maps.js dagi yozuv, tools/make-maps.mjs yaratgan). Kodlash: tur*8 + (balandlik+1)*2 + qiyalik
  function fromData(d) {
    const W = d.W, N = W * W, a = (W - 1) / 2, T = TB.TILE;
    const terrain = new Uint8Array(N), height = new Int8Array(N), ramp = new Uint8Array(N), ore = new Uint16Array(N);
    for (let i = 0; i < N; i++) {
      const v = d.codes.charCodeAt(i) - 48;
      terrain[i] = v >> 3; height[i] = ((v >> 1) & 3) - 1; ramp[i] = v & 1;
    }
    for (let k = 0; k < d.ore.length; k += 2) ore[d.ore[k]] = d.ore[k + 1];
    const box = { x0: -a * T, x1: a * T, y0: ((W - a) * T) / 2, y1: ((W + a) * T) / 2 };
    return { W, H: W, terrain, ore, height, ramp, bridges: (d.bridges || []).map((tiles) => ({ tiles: tiles.slice() })), wells: d.wells.slice(), starts: d.starts.map(([x, y]) => ({ x, y })), slots: (d.slots || []).map(([x, y]) => ({ x, y })), shape: 'rect', rect: box, size: d.size };
  }
  // Tayyor xarita raqami bo'yicha (1..TB.MAPS.length); yo'q bo'lsa null
  function ready(id) {
    return (TB.MAPS && id) ? TB.MAPS.find((m) => m.id === id) || null : null;
  }

  return { generate, fromData, ready };
})();
