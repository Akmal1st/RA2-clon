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
  function passable(S, i, mode) {
    if (mode === 'air') return true;
    if (mode === 'water') return S.terrain[i] === TB.T.WATER && !S.bld[i];
    return TB.PASSABLE[S.terrain[i]] && !S.bld[i];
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

  function find(S, sx, sy, gx, gy, maxNodes = 5000, mode) {
    const W = S.W, H = S.H;
    ensure(W * H);
    const goal = nearestFree(S, gx, gy, sx, sy, mode === 'water' ? 20 : 8, mode);
    if (!goal) return null;
    [gx, gy] = goal;
    const start = sy * W + sx, target = gy * W + gx;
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
        if (dx && dy && (!passable(S, cy * W + nx, mode) || !passable(S, ny * W + cx, mode))) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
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

  return { find, nearestFree, passable };
})();
