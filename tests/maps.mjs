// Tayyor xaritalar sinovi: 20 ta xarita yuklanadi, ikkala baza bor, xarita 180° simmetrik emas,
// va saqlash/yuklash xaritani saqlaydi.
// Ishlatish: node tests/maps.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); const p = await b.newPage();
p.setDefaultTimeout(120000);
const errs = []; p.on('pageerror', (e) => errs.push(String(e.stack || e)));
await p.goto(URL);
await p.waitForFunction(() => window.TB && TB.UI && TB.UI.cam && TB.MAPS, null, { timeout: 60000 });
const r = await p.evaluate(() => {
  const out = { count: TB.MAPS.length, maps: [], problems: [] };
  for (const md of TB.MAPS) {
    const S = TB.Game.newState({ mapId: md.id, difficulty: 'normal', faction: 0 });
    const W = S.W, N = W * W;
    // 180° aks: to'liq tenglik bo'lsa simmetrik
    let diff = 0, inside = 0;
    for (let i = 0; i < N; i++) {
      if (S.terrain[i] === TB.T.EDGE) continue;
      inside++;
      if (S.terrain[i] !== S.terrain[N - 1 - i]) diff++;
    }
    const hq = S.entities.filter((e) => e.t === 'b' && e.kind === 'hq').map((e) => e.owner).sort();
    out.maps.push({ id: md.id, size: S.size, W, mismatch: +(diff / inside).toFixed(2), hq: hq.join(',') });
    if (S.mapId !== md.id) out.problems.push(`map ${md.id}: mapId noto'g'ri`);
    if (hq.join(',') !== '0,1') out.problems.push(`map ${md.id}: bazalar ${hq}`);
    if (diff / inside < 0.2) out.problems.push(`map ${md.id}: juda simmetrik (${(diff / inside).toFixed(2)})`);
    // 8 start joyi: 8 ta, har biri o'tish mumkin va tekis, bir-biridan uzoq, 180° aks juftligi yo'q
    const sl = S.slots || [];
    const slotOk = sl.length === 8 && sl.every((p2) => TB.PASSABLE[S.terrain[p2.y * W + p2.x]]);
    let minD = 1e9, mirror = false;
    for (let i = 0; i < sl.length; i++) for (let j = i + 1; j < sl.length; j++) {
      minD = Math.min(minD, Math.hypot(sl[i].x - sl[j].x, sl[i].y - sl[j].y));
      // ikki baza (0 va 1) o'zaro 180° aks bo'lishi kerak; qolgan joylar bunday juft bo'lmasin
      if (!(i === 0 && j === 1) && sl[i].x === W - 1 - sl[j].x && sl[i].y === W - 1 - sl[j].y) mirror = true;
    }
    out.maps[out.maps.length - 1].slots = sl.length;
    if (!slotOk) out.problems.push(`map ${md.id}: 8 start joyi noto'g'ri (${sl.length})`);
    if (minD < 0.2 * md.size - 1) out.problems.push(`map ${md.id}: start joylari juda yaqin (${minD.toFixed(1)})`);
    if (mirror) out.problems.push(`map ${md.id}: start joylari 180° juft`);
    // Ko'priklar: ustidagi katak jarlik bo'lishi kerak; bazalar ko'priklar bilan ulanadi, ruda yetib boradi
    const bridgeTiles = S.bridgeSpots.flatMap((b) => b.tiles);
    const chasmOk = bridgeTiles.every((i) => S.terrain[i] === TB.T.CHASM);
    const passOk = new Uint8Array(N);
    for (let i = 0; i < N; i++) passOk[i] = TB.PASSABLE[S.terrain[i]] || bridgeTiles.includes(i) ? 1 : 0;
    const seen = new Uint8Array(N), q = [S.starts[0].y * W + S.starts[0].x];
    seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i - x) / W;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        const j = ny * W + nx;
        if (seen[j] || !passOk[j] || S.height[j] !== S.height[i] && Math.abs(S.height[j] - S.height[i]) > 1) continue;
        seen[j] = 1; q.push(j);
      }
    }
    const reachB = seen[S.starts[1].y * W + S.starts[1].x] === 1;
    const oreTotal = S.ore.reduce((a, v) => a + (v > 0 ? 1 : 0), 0);
    const oreReach = Array.from(S.ore).reduce((a, v, i) => a + (v > 0 && seen[i] ? 1 : 0), 0);
    out.maps[out.maps.length - 1].bridges = bridgeTiles.length;
    if (!chasmOk) out.problems.push(`map ${md.id}: ko'prik ostida jarlik yo'q`);
    if (!reachB) out.problems.push(`map ${md.id}: bazalar ko'priklar bilan ulanmagan`);
    if (oreReach < oreTotal * 0.9) out.problems.push(`map ${md.id}: ruda yetib bo'lmaydi (${oreReach}/${oreTotal})`);
  }
  // Saqlash-yuklash: tayyor xarita raqami saqlanadi va qayta tiklanadi
  const S = TB.Game.newState({ mapId: 7, difficulty: 'normal', faction: 0 });
  const back = TB.Game.deserialize(JSON.parse(JSON.stringify(TB.Game.serialize(S, null))));
  out.reload = { mapId: back.mapId, W: back.W, same: back.terrain.every((v, i) => v === S.terrain[i]) };
  if (back.mapId !== 7 || !out.reload.same) out.problems.push('saqlash/yuklash xaritani saqlamadi');
  return out;
});
for (const m of r.maps) console.log(`xarita ${m.id}: o'lcham ${m.size}, W ${m.W}, simmetriyadan farq ${m.mismatch}, bazalar ${m.hq}, ko'prik ${m.bridges}`);
console.log('yuklash:', JSON.stringify(r.reload));
const problems = [...r.problems, ...errs.map((e) => 'sahifa xatosi: ' + e)];
await b.close();
if (r.count !== 20) problems.push(`xaritalar soni ${r.count}, 20 bo'lishi kerak`);
if (problems.length) { console.error('XATO:\n' + problems.join('\n')); process.exit(1); }
console.log(`OK: ${r.count} ta xarita`);
