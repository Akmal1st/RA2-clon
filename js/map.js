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
  function generate(seed, size, shape = 'rect') {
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

    // Bazalarni bog'laydigan yo'llar (ilonsimon)
    function carve(ax, ay, bx, by, width) {
      let x = ax, y = ay, steps = 0;
      while ((Math.abs(x - bx) > 1 || Math.abs(y - by) > 1) && steps++ < 2000) {
        const ang = Math.atan2(by - y, bx - x) + (R() - 0.5) * 1.4;
        x += Math.cos(ang); y += Math.sin(ang);
        for (let oy = -width; oy <= width; oy++) for (let ox = -width; ox <= width; ox++) {
          const tx = Math.round(x + ox), ty = Math.round(y + oy);
          if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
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

    // 180° simmetriya: xaritaning yarmini ikkinchisiga ko'chirish
    for (let i = 0; i < W * H; i++) {
      const j = W * H - 1 - i;
      if (i > j) { terrain[i] = terrain[j]; ore[i] = ore[j]; }
    }
    const allWells = [];
    for (const w of wells) { allWells.push(w); allWells.push(W * H - 1 - w); }
    // To'rtburchakdan tashqari kataklar: chegara (yurib, uchib bo'lmaydi, chizilmaydi)
    if (rect) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.abs(x - y) > a || Math.abs(x + y - (W - 1)) > a) terrain[y * W + x] = TB.T.EDGE;
    }
    for (let i = 0; i < W * H; i++) if (!TB.PASSABLE[terrain[i]]) ore[i] = 0;
    const T = TB.TILE;
    // Ekrandagi o'ynaladigan to'rtburchak (Iso.toScreen koordinatalarida)
    const box = rect ? { x0: -a * T, x1: a * T, y0: ((W - a) * T) / 2, y1: ((W + a) * T) / 2 }
      : { x0: -H * T, x1: W * T, y0: 0, y1: ((W + H) * T) / 2 };

    return { W, H, terrain, ore, wells: allWells.filter((w) => terrain[w] !== TB.T.EDGE), starts, shape, rect: box };
  }

  return { generate };
})();
