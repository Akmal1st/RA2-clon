// Tutun sinovi (Playwright): o'yin ochiladi, qurilish, ishlab chiqarish, simulyatsiya,
// saqlash/yuklash va 3D renderer xatosiz ishlashi tekshiriladi.
// Ishlatish: npm install && npx playwright install chromium && npm test
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const OUTDIR = resolve(ROOT, 'tests/output');
mkdirSync(OUTDIR, { recursive: true });

const fail = (msg) => { console.error('XATO:', msg); process.exitCode = 1; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.setDefaultTimeout(120000); // CI serveri sekin bo'lishi mumkin
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack || String(e)));

await page.goto(URL);
await page.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });

await page.click('text=Tezkor jang');
await page.fill('#ng-seed', '4242');
await page.click('text=Boshlash', { noWaitAfter: true });
await page.mouse.move(600, 430);

const res = await page.evaluate(() => {
  const S = TB.UI.state, E = TB.E;
  const st = (n) => { for (let i = 0; i < n; i++) TB.Game.step(S, TB.TICK); };
  S.players[0].credits = 60000;
  const build = (kind) => {
    st(2); E.enqueue(S, 0, kind);
    const q = S.players[0].queues[E.catOf(kind)];
    for (let i = 0; i < 6000 && !q.ready; i++) TB.Game.step(S, TB.TICK);
    const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
    for (let r = 1; r < 20; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && E.place(S, 0, hq.tx + dx, hq.ty + dy, E.catOf(kind))) return true;
    return false;
  };
  const placed = ['power', 'refinery', 'barracks', 'power', 'factory', 'radar', 'turret'].map(build);
  ['htank', 'ltank', 'harvester'].forEach((k) => E.enqueue(S, 0, k, 1));
  E.enqueue(S, 0, 'rifle', 3);
  st(30 * 120);
  const json = JSON.stringify(TB.Game.serialize(S));
  const S2 = TB.Game.deserialize(JSON.parse(json));
  for (let i = 0; i < 300; i++) TB.Game.step(S2, TB.TICK);
  const mine = S.entities.filter((e) => e.owner === 0 && !e.dead);
  // Dala ta'miri: zavod yonida turgan shikastlangan tank tiklanadi
  const fac = S.entities.find((e) => e.owner === 0 && e.kind === 'factory' && !e.dead);
  let repaired = false;
  if (fac) {
    const tk = E.createUnit(S, 0, 'ltank', (fac.tx + fac.w / 2) * TB.TILE, (fac.ty + fac.h + 1) * TB.TILE);
    tk.hp = 50; st(30 * 6);
    repaired = tk.hp > 80;
  }
  // Xarita shakli: yangi o'yin izometrik to'rtburchak, kamera undan chiqmaydi; eski (v1) saqlash romb xaritada ochiladi
  const R = S.rect, cam = TB.UI.cam;
  const old = JSON.parse(json); old.v = 1; delete old.shape;
  const S3 = TB.Game.deserialize(old);
  const shape = { shape: S.shape, rectW: R.x1 - R.x0, rectH: R.y1 - R.y0, edgeOk: S.terrain[0] === TB.T.EDGE && S.terrain[S.starts[0].y * S.W + S.starts[0].x] !== TB.T.EDGE, oldShape: S3.shape, oldW: S3.W, size: S.size, reloadShape: S2.shape };
  return { shape, placed, repaired, buildings: mine.filter((e) => e.t === 'b').length, units: mine.filter((e) => e.t === 'u').length, saveBytes: json.length, loadedEntities: S2.entities.length };
});
console.log(res);
if (res.placed.includes(false)) fail('bino joylashmadi');
if (res.units < 4) fail('birliklar ishlab chiqarilmadi');
if (res.loadedEntities < 5) fail('saqlash/yuklash');
{ const m = res.shape;
  if (m.shape !== 'rect' || m.reloadShape !== 'rect') fail("xarita to'rtburchak emas: " + JSON.stringify(m));
  if (Math.abs(m.rectW / m.rectH - 2) > 0.05) fail("to'rtburchak nisbati 2:1 emas: " + JSON.stringify(m));
  if (!m.edgeOk) fail("chegara kataklari noto'g'ri");
  if (m.oldShape !== 'diamond' || m.oldW !== m.size) fail("eski saqlash romb xaritada ochilmadi: " + JSON.stringify(m)); }
if (!res.repaired) fail("dala ta'miri ishlamadi");

await page.keyboard.press('h');
await page.waitForTimeout(1000);
await page.screenshot({ path: resolve(OUTDIR, 'smoke.png') });

// Sichqoncha bilan kamera: o'rta tugma bilan sudrash, o'ng tugmani bosib surish, o'ng tugma bosish hali ham buyruq beradi
{
  const cam = () => page.evaluate(() => [TB.UI.cam.x, TB.UI.cam.y]);
  const vp = await page.evaluate(() => { const r = document.querySelector('#game').getBoundingClientRect(); return [r.width / 2, r.height / 2]; });
  await page.mouse.move(vp[0], vp[1]);
  const c0 = await cam();
  await page.mouse.down({ button: 'middle' }); await page.mouse.move(vp[0] - 80, vp[1] - 40, { steps: 4 }); await page.mouse.up({ button: 'middle' });
  const c1 = await cam();
  if (Math.abs(c1[0] - c0[0]) < 20 && Math.abs(c1[1] - c0[1]) < 10) fail("o'rta tugma bilan kamera siljimadi");
  await page.mouse.move(vp[0], vp[1]); await page.mouse.down({ button: 'right' });
  await page.mouse.move(vp[0] - 150, vp[1], { steps: 4 }); await page.waitForTimeout(400);
  await page.mouse.up({ button: 'right' });
  const c2 = await cam();
  if (Math.abs(c2[0] - c1[0]) < 50) fail("o'ng tugmani bosib surish kamerani siljitmadi");
  const ordered = await page.evaluate(async () => {
    const S = TB.UI.state, u = S.entities.find((e) => !e.dead && e.owner === 0 && e.t === 'u' && e.kind !== 'harvester');
    if (!u) return 'nounit';
    TB.UI.ui.selected.clear(); TB.UI.ui.selected.add(u.id); u.path = null;
    return u.id;
  });
  await page.mouse.click(vp[0] + 30, vp[1] + 20, { button: 'right' });
  await page.waitForTimeout(200);
  const moved = await page.evaluate((id) => { const u = TB.UI.state.byId.get(id); return !!u && !!((u.path && u.path.length) || u.target || u.order); }, ordered);
  if (ordered !== 'nounit' && !moved) fail("o'ng tugma bosilganda buyruq berilmadi");
}

// Alohida katta radar: M bilan ochiladi, bosilganda kamera ko'chadi, Esc bilan yopiladi
{
  await page.keyboard.press('m'); await page.waitForTimeout(300);
  const open = await page.evaluate(() => !document.querySelector('#radarbig').hidden);
  if (!open) fail('katta radar ochilmadi');
  const r = await page.evaluate(() => document.querySelector('#bigradar').getBoundingClientRect().toJSON());
  if (r.width < 400) fail('katta radar kichik: ' + r.width);
  await page.evaluate(() => { const S = TB.UI.state; for (let i = 0; i < S.explored.length; i++) S.explored[i] = 1; });
  const c0 = await page.evaluate(() => [TB.UI.cam.x, TB.UI.cam.y]);
  await page.mouse.click(r.x + r.width * 0.85, r.y + r.height * 0.5);
  const c1 = await page.evaluate(() => [TB.UI.cam.x, TB.UI.cam.y]);
  const hasRadar = await page.evaluate(() => TB.UI.state.entities.some((e) => !e.dead && e.owner === 0 && e.kind === 'radar'));
  if (hasRadar && Math.abs(c1[0] - c0[0]) < 50) fail('katta radar bosilganda kamera ko\'chmadi');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  if (await page.evaluate(() => !document.querySelector('#radarbig').hidden)) fail('katta radar Esc bilan yopilmadi');
  if (await page.evaluate(() => { const o = document.querySelector('#overlay'); return o && getComputedStyle(o).display !== 'none' && !!o.querySelector('.panel'); })) fail("Esc radar o'rniga pauzani ochdi");
}

if (errors.length) fail('sahifa xatolari:\n' + errors.join('\n'));
await browser.close();
console.log(process.exitCode ? 'SINOV MUVAFFAQIYATSIZ' : 'SINOV O\'TDI (skrinshotlar: tests/output/)');
