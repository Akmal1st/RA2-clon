// Yo'l topish sinovi: tezlik, tekislash va olomon ichida tiqilib qolmaslik.
// Ishlatish: node tests/pathfinding.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const b = await chromium.launch(); const p = await b.newPage();
p.setDefaultTimeout(120000);
const errs = []; p.on('pageerror', (e) => errs.push(String(e.stack || e)));
// Tasodifiy sonlar belgilangan: simulyatsiya (effekt, zarar) har ishga tushirishda bir xil bo'lsin
await p.addInitScript(() => { let st = 12345; Math.random = () => (st = (st * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; });
await p.goto(URL);
await p.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });
const r = await p.evaluate(() => {
  const out = {};
  const S = TB.Game.newState({ seed: 11, size: 80, difficulty: 'normal', faction: 0 });
  const T = TB.TILE;
  // 1. tezlik: 200 ta tasodifiy yo'l
  const R = TB.U.rng(5); let t0 = performance.now(), ok = 0, len = 0, pts = 0;
  // xarita ichidagi (to'rtburchakdan tashqari EDGE emas) tasodifiy nuqtalar
  const inMap = () => { for (;;) { const x = Math.floor(R() * S.W), y = Math.floor(R() * S.H); if (S.terrain[y * S.W + x] !== TB.T.EDGE) return [x, y]; } };
  for (let k = 0; k < 200; k++) {
    const [sx, sy] = inMap(), [gx, gy] = inMap();
    if (!TB.Path.passable(S, sy * S.W + sx, 'land')) continue;
    const path = TB.Path.find(S, sx, sy, gx, gy, S.W * S.H, 'land');
    if (path) { ok++; len += path.length; }
  }
  out.find200ms = Math.round(performance.now() - t0); out.ok = ok;
  // 2. yetib bo'lmaydigan joy (suv o'rtasi): tez va eng yaqin qirg'oqqa
  let wi = -1; for (let i = 0; i < S.W * S.H; i++) if (S.terrain[i] === 2) { wi = i; break; }
  const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
  t0 = performance.now();
  for (let k = 0; k < 50; k++) TB.Path.find(S, hq.tx + 4, hq.ty + 4, wi % S.W, (wi / S.W) | 0, S.W * S.H, 'land');
  out.unreach50ms = Math.round(performance.now() - t0);
  // 3. tekislash: tank uchun nuqtalar soni
  const u = TB.E.createUnit(S, 0, 'ltank', hq.x + 120, hq.y + 120);
  const far = S.starts[1];
  TB.E.orderMove(S, u, far.x * T, far.y * T);
  out.tilePath = TB.Path.find(S, Math.floor(u.x / T), Math.floor(u.y / T), far.x, far.y, S.W * S.H, 'land').length;
  out.smoothPts = u.path.length;
  // 4. olomon: 24 ta tank bitta nuqtaga, 60 soniya
  const tanks = [];
  for (let i = 0; i < 24; i++) tanks.push(TB.E.createUnit(S, 0, 'ltank', hq.x + 100 + (i % 6) * 26, hq.y + 140 + Math.floor(i / 6) * 26));
  const gxw = hq.x + 700, gyw = hq.y + 200;
  for (const t of tanks) TB.E.orderMove(S, t, gxw, gyw);
  let steps = 0;
  for (; steps < 30 * 60; steps++) { TB.Game.step(S, TB.TICK); if (tanks.every((t) => !t.path)) break; }
  out.crowdSec = Math.round(steps / 30); out.crowdMoving = tanks.filter((t) => t.path).length;
  out.crowdAvgDist = Math.round(tanks.reduce((a, t) => a + Math.hypot(t.x - gxw, t.y - gyw), 0) / tanks.length);
  // 5. qazuv minorasi: uning katagi orqali yo'l o'tmaydi, birlik ustidan yurmaydi
  const w = S.wells.find((k) => TB.PASSABLE[S.terrain[k]] && TB.PASSABLE[S.terrain[k - 1]] && TB.PASSABLE[S.terrain[k + 1]] && !S.bld[k]), wx = w % S.W, wy = (w / S.W) | 0;
  out.well = [wx, wy, S.wells.length];
  const wp = TB.Path.find(S, wx - 3, wy, wx + 3, wy, S.W * S.H, 'land') || [];
  out.wellOnPath = wp.includes(w);
  const ru = TB.E.createUnit(S, 0, 'rifle', (wx - 3) * T + T / 2, wy * T + T / 2);
  TB.E.orderMove(S, ru, (wx + 3) * T + T / 2, wy * T + T / 2);
  let onWell = false;
  for (let i = 0; i < 30 * 20 && ru.path; i++) { TB.Game.step(S, TB.TICK); if (Math.floor(ru.y / T) * S.W + Math.floor(ru.x / T) === w) onWell = true; }
  out.walkedOnWell = onWell;
  // 6. relyef: bazalar tekis, qo'shni farq <= 1, simmetriya, dushman bazasiga qiyaliklar orqali yetiladi
  out.relief = [];
  for (const [seed, size] of [[1, 48], [42, 64], [123, 64], [4242, 64]]) {
    const m = TB.Map.generate(seed, size);
    const { W, H, terrain, height, ramp, starts } = m, N = W * H;
    let maxDiff = 0, asym = 0, levels = new Set();
    for (let i = 0; i < N; i++) {
      if (!TB.PASSABLE[terrain[i]]) continue;
      levels.add(height[i]);
      if (height[i] !== height[N - 1 - i] || ramp[i] !== ramp[N - 1 - i]) asym++;
      const x = i % W;
      if (x + 1 < W && TB.PASSABLE[terrain[i + 1]]) maxDiff = Math.max(maxDiff, Math.abs(height[i] - height[i + 1]));
      if (i + W < N && TB.PASSABLE[terrain[i + W]]) maxDiff = Math.max(maxDiff, Math.abs(height[i] - height[i + W]));
    }
    const flatBase = starts.every((s) => { for (let oy = -6; oy <= 6; oy++) for (let ox = -6; ox <= 6; ox++) { const i = (s.y + oy) * W + s.x + ox; if (TB.PASSABLE[terrain[i]] && height[i] !== 0) return false; } return true; });
    const seen = new Uint8Array(N), q = [starts[0].y * W + starts[0].x]; seen[q[0]] = 1;
    while (q.length) { const i = q.pop(); for (const k of [1, -1, W, -W]) { const j = i + k; if (j < 0 || j >= N || seen[j] || !TB.PASSABLE[terrain[j]]) continue; const d = height[j] - height[i]; if (d === 0 || (Math.abs(d) === 1 && (ramp[i] || ramp[j]))) { seen[j] = 1; q.push(j); } } }
    out.relief.push({ seed, maxDiff, asym, flatBase, levels: levels.size, enemy: !!seen[starts[1].y * W + starts[1].x] });
  }
  // 7. jarlik devori: qo'shni, lekin bir daraja baland katakka birlik qiyalik orqali aylanib boradi
  {
    const H2 = S.height, RP = S.ramp, W = S.W;
    let a = -1, bb = -1;
    for (let i = W; i < W * S.H - W && a < 0; i++) {
      const j = i + 1;
      if (!TB.Path.passable(S, i, 'land') || !TB.Path.passable(S, j, 'land') || RP[i] || RP[j] || H2[j] !== H2[i] + 1) continue;
      if (TB.Path.reachable(S, i, j, 'land')) { a = i; bb = j; }
    }
    out.cliff = { found: a >= 0 };
    if (a >= 0) {
      const tp = TB.Path.find(S, a % W, (a / W) | 0, bb % W, (bb / W) | 0, W * S.H, 'land') || [];
      let bad = 0, prev = a;
      for (const t of tp) { if (!TB.Path.step(S, prev, t, 'land') && Math.abs(H2[t] - H2[prev]) > 0) bad++; prev = t; }
      out.cliff.pathLen = tp.length; out.cliff.pathBad = bad;
      const cu = TB.E.createUnit(S, 0, 'ltank', (a % W) * T + T / 2, ((a / W) | 0) * T + T / 2);
      TB.E.orderMove(S, cu, (bb % W) * T + T / 2, ((bb / W) | 0) * T + T / 2);
      let crossed = 0, last = a;
      for (let i = 0; i < 30 * 60 && cu.path; i++) {
        TB.Game.step(S, TB.TICK);
        const ct = Math.floor(cu.y / T) * W + Math.floor(cu.x / T);
        if (ct !== last) { if (Math.abs(H2[ct] - H2[last]) >= 1 && !RP[ct] && !RP[last]) crossed++; last = ct; }
      }
      out.cliff.crossed = crossed; out.cliff.arrived = Math.floor(cu.y / T) * W + Math.floor(cu.x / T) === bb;
    }
    // bino ikki darajaga qurilmaydi
    let mixed = -1;
    for (let i = W; i < W * S.H - 2 * W && mixed < 0; i++) if (H2[i] !== H2[i + 1] && TB.BUILDABLE[S.terrain[i]] && TB.BUILDABLE[S.terrain[i + 1]]) mixed = i;
    out.cliff.placeMixed = mixed >= 0 && TB.E.canPlace(S, 1, 'power', mixed % W, (mixed / W) | 0, { ignoreAdj: true });
  }
  // 7b. harakatdagi tank yo'lida turgan birliklarni surib yubormaydi, o'zi aylanib o'tadi
  {
    let tx0 = -1, ty0 = -1;
    for (let y = 4; y < S.H - 4 && tx0 < 0; y++) for (let x = 4; x < S.W - 14; x++) {
      let ok = true;
      for (let k = -1; k <= 12 && ok; k++) for (let o = -2; o <= 2; o++) { const i = (y + o) * S.W + x + k; if (!TB.Path.passable(S, i, 'land') || S.height[i] !== S.height[y * S.W + x] || S.ramp[i]) { ok = false; break; } }
      if (ok && !S.entities.some((e) => !e.dead && Math.hypot(e.x - (x + 6) * T, e.y - y * T) < 10 * T)) { tx0 = x; ty0 = y; }
    }
    out.push = { found: tx0 >= 0 };
    if (tx0 >= 0) {
      const cx = (tx0 + 6) * T + T / 2, cy = ty0 * T + T / 2;
      const still = [TB.E.createUnit(S, 0, 'htank', cx, cy), TB.E.createUnit(S, 0, 'rifle', cx + 3 * T, cy)];
      const mover = TB.E.createUnit(S, 0, 'htank', tx0 * T + T / 2, cy);
      TB.E.orderMove(S, mover, (tx0 + 12) * T + T / 2, cy);
      const p0 = still.map((s) => [s.x, s.y]);
      for (let i = 0; i < 30 * 20 && mover.path; i++) TB.Game.step(S, TB.TICK);
      out.push.moved = still.map((s, k) => Math.round(Math.hypot(s.x - p0[k][0], s.y - p0[k][1])));
      out.push.arrived = Math.hypot(mover.x - ((tx0 + 12) * T + T / 2), mover.y - cy) < T * 1.5;
      for (const s of still.concat(mover)) TB.E.kill(S, s, -1, null);
    }
  }
  // 8. jarlik va köprik: köprik orqali qisqa yöl; buzilsa aylanma yöl, ustidagi birlik qulaydi; Şar-muhandis tiklaydi
  {
    const W = S.W, brs = S.entities.filter((e) => e.kind === 'bridge' && !e.dead);
    out.bridge = { n: brs.length, chasm: S.terrain.filter((t) => t === TB.T.CHASM).length };
    const br = brs[0];
    if (br) {
      const along = br.w >= br.h, t0 = br.tiles[0], t1 = br.tiles[br.tiles.length - 1];
      const a = along ? t0 - 1 : t0 - W, b2 = along ? t1 + 1 : t1 + W;
      const p1 = TB.Path.find(S, a % W, (a / W) | 0, b2 % W, (b2 / W) | 0, W * S.H, 'land') || [];
      out.bridge.withLen = p1.length; out.bridge.usesBridge = p1.some((t) => br.tiles.includes(t));
      const victim = TB.E.createUnit(S, 0, 'rifle', (t0 % W) * T + T / 2, ((t0 / W) | 0) * T + T / 2);
      TB.E.kill(S, br, 1, null);
      out.bridge.victimDead = !!victim.dead; out.bridge.ruins = S.ruins.length;
      const p2 = TB.Path.find(S, a % W, (a / W) | 0, b2 % W, (b2 / W) | 0, W * S.H, 'land') || [];
      out.bridge.withoutLen = p2.length;
      out.bridge.detourOk = p2.length > p1.length && !p2.some((t) => S.terrain[t] === TB.T.CHASM) && p2[p2.length - 1] === b2;
      const eng = TB.E.createUnit(S, 0, 'engineer', (a % W) * T + T / 2, ((a / W) | 0) * T + T / 2);
      for (let i = 0; i < 30 * 22; i++) TB.Game.step(S, TB.TICK);
      out.bridge.rebuilt = S.entities.some((e) => e.kind === 'bridge' && !e.dead && e.tiles.includes(t0)) && S.ruins.length === 0 && !eng.dead;
      const p3 = TB.Path.find(S, a % W, (a / W) | 0, b2 % W, (b2 / W) | 0, W * S.H, 'land') || [];
      out.bridge.afterLen = p3.length;
    }
  }
  return out;
});
console.log(JSON.stringify(r));
const fail = (m) => { console.error('XATO:', m); process.exitCode = 1; };
if (errs.length) fail(errs.join('\n'));
if (r.ok < 100) fail("yöllar topilmadi");
if (r.smoothPts * 3 > r.tilePath) fail("yöl tekislanmadi");
if (!r.cliff.found || r.cliff.pathBad || r.cliff.crossed || !r.cliff.arrived || r.cliff.pathLen < 2 || r.cliff.placeMixed) fail('jarlik devori: ' + JSON.stringify(r.cliff));
if (!r.push.found || !r.push.arrived || r.push.moved.some((m) => m > 8)) fail('itarish: ' + JSON.stringify(r.push));
if (r.bridge.n < 2 || !r.bridge.chasm || !r.bridge.usesBridge || !r.bridge.victimDead || r.bridge.ruins !== 1 || !r.bridge.detourOk || !r.bridge.rebuilt || r.bridge.afterLen !== r.bridge.withLen) fail('köprik: ' + JSON.stringify(r.bridge));
for (const m of r.relief) if (m.maxDiff > 1 || m.asym || !m.flatBase || !m.enemy || m.levels < 3) fail('relyef: ' + JSON.stringify(m));
if (r.wellOnPath || r.walkedOnWell) fail('birlik qazuv minorasi ustidan yurdi');
if (r.crowdMoving > 0) fail(r.crowdMoving + " ta tank olomonda tiqilib qoldi");
await b.close();
console.log(process.exitCode ? "YÖL TOPIŞ SINOVI MUVAFFAQIYATSIZ" : "YÖL TOPIŞ SINOVI ÖTDI");
