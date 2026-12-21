'use strict';
// A* yo'l topish (8 yo'nalish, burchakdan kesmasdan)
TB.Path = (function () {
  let g, from, stamp, closed, size = 0, gen = 0;
  const heapI = [], heapF = [];

  function ensure(n) {
    if (n === size) return;
    size = n;
    g = new Float32Array(n); from = new Int32Array(n); stamp = new Uint32Array(n); closed = new Uint32Array(n);
  }
  function push(i, f) {
    let k = heapI.length;
    heapI.push(i); heapF.push(f);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapF[p] <= f) break;
      heapI[k] = heapI[p]; heapF[k] = heapF[p];
      k = p;
    }
    heapI[k] = i; heapF[k] = f;
  }
  function pop() {
    const top = heapI[0];
    const li = heapI.pop(), lf = heapF.pop();
    const n = heapI.length;
    if (n > 0) {
      let k = 0;
      while (true) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && heapF[c + 1] < heapF[c]) c++;
        if (heapF[c] >= lf) break;
        heapI[k] = heapI[c]; heapF[k] = heapF[c];
        k = c;
      }
      heapI[k] = li; heapF[k] = lf;
    }
    return top;
  }

  // mode: 'land' (standart), 'water' (kemalar), 'air' (hamma joy)
  // Qazuv minoralari turgan kataklar: yerdagi birliklar ustidan yurmaydi
  const wellCache = new WeakMap();
  let lastS = null, lastM = null;   // tez yo'l: oxirgi holat uchun to'g'ridan-to'g'ri
  function wellMask(S) {
    if (S === lastS) return lastM;
    let m = wellCache.get(S);
    if (!m || m.length !== S.W * S.H) {
      m = new Uint8Array(S.W * S.H);
      for (const w of S.wells || []) m[w] = 1;
      wellCache.set(S, m);
    }
    lastS = S; lastM = m;
    return m;
  }
  function passable(S, i, mode) {
    if (mode === 'air') return S.terrain[i] !== TB.T.EDGE;
    if (mode === 'water') return S.terrain[i] === TB.T.WATER && !S.bld[i];
    const t = S.terrain[i], br = t === TB.T.CHASM && S.brg && S.brg[i] === 1;   // köprik ustidan ötiladi
    if (mode === 'amphib') return (TB.PASSABLE[t] || t === TB.T.WATER || br) && !S.bld[i] && !wellMask(S)[i];
    return (TB.PASSABLE[t] || br) && !S.bld[i] && !wellMask(S)[i];
  }

  // Relyef: qo'shni kataklar orasidan o'tish mumkinmi (bir xil daraja yoki qiyalik orqali bir daraja)
  function step(S, i, j, mode) {
    if (mode === 'air' || mode === 'water' || !S.relief || !S.height) return true;
    const d = S.height[j] - S.height[i];
    return d === 0 || ((d === 1 || d === -1) && (S.ramp[i] === 1 || S.ramp[j] === 1));
  }
  // Diagonal qadam: ikki yon katak ham o'tiladigan va to'rttalasi bir xil darajada (qiyalikni burchakdan kesmaydi)
  function diagOk(S, cur, a, b, ni, mode) {
    if (!passable(S, a, mode) || !passable(S, b, mode)) return false;
    if (mode === 'air' || mode === 'water' || !S.relief || !S.height) return true;
    const h = S.height[cur];
    return S.height[a] === h && S.height[b] === h && S.height[ni] === h;
  }
  // Ramp ustida yurish sekinroq (25%)
  function rampAt(S, i) { return !!(S.relief && S.ramp && S.ramp[i]); }

  // ---------- Hududlar ----------
  // Har bir rejim uchun bog'langan qismlar (flood fill). Binolar o'zgarganda (S.bldVer) qayta hisoblanadi.
  // Maqsad boshqa hududda bo'lsa, A* butun xaritani behuda qidirmaydi: eng yaqin erishiladigan katakka boradi.
  const regCache = new WeakMap();
  function regions(S, mode) {
    let c = regCache.get(S);
    if (!c) { c = {}; regCache.set(S, c); }
    const ver = S.bldVer || 0;
    const r = c[mode];
    if (r && r.ver === ver && r.W === S.W) return r.lab;
    const W = S.W, H = S.H, N = W * H;
    const lab = new Int32Array(N);
    const stack = new Int32Array(N);
    let id = 0;
    for (let i = 0; i < N; i++) {
      if (lab[i] || !passable(S, i, mode)) continue;
      id++;
      let sp = 0; stack[sp++] = i; lab[i] = id;
      while (sp) {
        const cur = stack[--sp], cx = cur % W, cy = (cur / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ni = ny * W + nx;
          if (lab[ni] || !passable(S, ni, mode)) continue;
          if (dx && dy ? !diagOk(S, cur, cy * W + nx, ny * W + cx, ni, mode) : !step(S, cur, ni, mode)) continue;
          lab[ni] = id; stack[sp++] = ni;
        }
      }
    }
    c[mode] = { ver, W, lab };
    return lab;
  }
  // Bir katakdan ikkinchisiga yetib bo'ladimi (bir hududdami)
  function reachable(S, a, b, mode) {
    if (mode === 'air') return true;
    const lab = regions(S, mode);
    return lab[a] !== 0 && lab[a] === lab[b];
  }

  // Eng yaqin o'tiladigan katakni topish
  function nearestFree(S, gx, gy, sx, sy, maxR = 8, mode) {
    const W = S.W, H = S.H;
    if (gx >= 0 && gy >= 0 && gx < W && gy < H && passable(S, gy * W + gx, mode)) return [gx, gy];
    for (let r = 1; r <= maxR; r++) {
      let best = null, bd = 1e9;
      for (let y = gy - r; y <= gy + r; y++) for (let x = gx - r; x <= gx + r; x++) {
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) !== r) continue;
        if (x < 0 || y < 0 || x >= W || y >= H || !passable(S, y * W + x, mode)) continue;
        const d = Math.hypot(x - gx, y - gy) * 2 + Math.hypot(x - sx, y - sy) * 0.1;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) return best;
    }
    return null;
  }

  // Boshlanish hududidagi maqsadga eng yaqin katak (spiral bo'yicha)
  function nearestInRegion(S, gx, gy, sx, sy, lab, id, maxR) {
    const W = S.W, H = S.H;
    for (let r = 0; r <= maxR; r++) {
      let best = null, bd = 1e9;
      for (let y = gy - r; y <= gy + r; y++) for (let x = gx - r; x <= gx + r; x++) {
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) !== r) continue;
        if (x < 0 || y < 0 || x >= W || y >= H || lab[y * W + x] !== id) continue;
        const d = Math.hypot(x - gx, y - gy) * 2 + Math.hypot(x - sx, y - sy) * 0.1;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) return best;
    }
    return null;
  }

  // opts.avoid: Uint8Array — boshqa birliklar band qilgan kataklar (qo'shimcha narx, tiqilganda aylanib o'tish uchun)
  // opts.wide: katta texnika — to'siq yonidagi kataklar biroz qimmatroq (devorga yopishmaydi)
  function find(S, sx, sy, gx, gy, maxNodes = 5000, mode, opts = {}) {
    const W = S.W, H = S.H;
    ensure(W * H);
    let goal = nearestFree(S, gx, gy, sx, sy, mode === 'water' ? 20 : 8, mode);
    const start = sy * W + sx;
    if (mode !== 'air') {
      const lab = regions(S, mode), id = lab[start];
      if (id && (!goal || lab[goal[1] * W + goal[0]] !== id)) goal = nearestInRegion(S, gx, gy, sx, sy, lab, id, Math.max(W, H));
    }
    if (!goal) return null;
    [gx, gy] = goal;
    const target = gy * W + gx;
    const avoid = opts.avoid, wide = opts.wide && mode !== 'air';
    if (start === target) return [];
    gen++;
    heapI.length = 0; heapF.length = 0;
    const h = (i) => {
      const dx = Math.abs((i % W) - gx), dy = Math.abs(((i / W) | 0) - gy);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
    stamp[start] = gen; g[start] = 0; from[start] = -1;
    push(start, h(start));
    let best = start, bestH = h(start), count = 0;
    while (heapI.length) {
      const cur = pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === target) { best = cur; break; }
      const hc = h(cur);
      if (hc < bestH) { bestH = hc; best = cur; }
      if (++count > maxNodes) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!passable(S, ni, mode) && ni !== start) continue;
        if (dx && dy ? !diagOk(S, cur, cy * W + nx, ny * W + cx, ni, mode) : !step(S, cur, ni, mode)) continue;
        let ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (rampAt(S, ni) && mode !== 'air') ng += 0.33;
        if (avoid && avoid[ni] && ni !== target) ng += 2.5;
        if (wide && nearWall(S, nx, ny, mode)) ng += 0.35;
        if (stamp[ni] !== gen || ng < g[ni]) {
          stamp[ni] = gen; g[ni] = ng; from[ni] = cur;
          push(ni, ng + h(ni) * 1.05);
        }
      }
    }
    const path = [];
    let c = best;
    while (c !== start && c !== -1) { path.push(c); c = from[c]; }
    path.reverse();
    return path;
  }

  function nearWall(S, x, y, mode) {
    const W = S.W, H = S.H;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !passable(S, ny * W + nx, mode)) return true;
    }
    return false;
  }

  // ---------- Yo'lni tekislash ----------
  // Ikki nuqta orasidagi kesma (r kenglikdagi "yo'lak") faqat o'tiladigan kataklardan o'tadimi
  function clearLine(S, ax, ay, bx, by, r, mode) {
    if (mode === 'air') return true;
    const T = TB.TILE, W = S.W, H = S.H;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    if (L < 1) return true;
    const nx = -dy / L * r, ny = dx / L * r;
    const steps = Math.ceil(L / 6);
    // relyefda to'g'ri chiziq faqat bir xil darajada (qiyalik va devorlar orqali emas)
    const rel = S.relief && S.height && mode !== 'water';
    const h0 = rel ? S.height[Math.min(H - 1, Math.max(0, Math.floor(ay / T))) * W + Math.min(W - 1, Math.max(0, Math.floor(ax / T)))] : 0;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, px = ax + dx * t, py = ay + dy * t;
      for (const o of [0, 1, -1]) {
        const tx = Math.floor((px + nx * o) / T), ty = Math.floor((py + ny * o) / T);
        if (tx < 0 || ty < 0 || tx >= W || ty >= H || !passable(S, ty * W + tx, mode)) return false;
        if (rel && (S.height[ty * W + tx] !== h0 || S.ramp[ty * W + tx])) return false;
      }
    }
    return true;
  }
  // pts: [{x,y}] katak markazlari. Ko'rinadigan eng uzoq nuqtaga to'g'ridan-to'g'ri boriladi ("ip tortish").
  function smooth(S, x0, y0, pts, r, mode) {
    if (pts.length < 2) return pts;
    const out = [];
    let cx = x0, cy = y0, i = 0;
    while (i < pts.length) {
      let j = i;
      // eng uzoq ko'rinadigan nuqtani qidirish (ko'pi bilan 12 oldinga)
      for (let k = Math.min(pts.length - 1, i + 12); k > i; k--) {
        if (clearLine(S, cx, cy, pts[k].x, pts[k].y, r, mode)) { j = k; break; }
      }
      out.push(pts[j]);
      cx = pts[j].x; cy = pts[j].y; i = j + 1;
    }
    return out;
  }

  return { find, nearestFree, passable, reachable, regions, smooth, clearLine, step, rampAt };
})();
