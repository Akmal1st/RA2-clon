// Sensorli boshqaruv sinovi (Playwright, telefon emulyatsiyasi): o'yin boshlanadi,
// birlikni bosib tanlash, yerni bosib yurish, surib kamerani siljitish, "Hammasi" tugmasi, bino qurish.
// Ishlatish: node tests/touch.mjs
import { chromium, devices } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const OUTDIR = resolve(ROOT, 'tests/output');
mkdirSync(OUTDIR, { recursive: true });
const fail = (msg) => { console.error('XATO:', msg); process.exitCode = 1; };

const browser = await chromium.launch();
for (const [name, orient] of [['Pixel 7', 'portrait'], ['Pixel 7 landscape', 'landscape']]) {
  const ctx = await browser.newContext(devices[name]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || String(e)));
  await page.goto(URL);
  await page.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });
  await page.tap('text=Tezkor jang');
  await page.fill('#ng-seed', '4242');
  await page.tap('text=Boşlaş');
  await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  const drag = async (x0, y0, x1, y1, holdMs = 0) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    if (holdMs) await page.waitForTimeout(holdMs);
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const canvasBox = await page.locator('#game').boundingBox();
  const unitPos = () => page.evaluate(() => {
    const S = TB.UI.state, cam = TB.UI.cam, r = document.querySelector('#game').getBoundingClientRect();
    const u = S.entities.find((e) => e.owner === 0 && e.kind === 'ltank');
    const z = TB.UI.zoom || 1;
    const [sx, sy] = TB.Iso.toScreen(u.x, u.y, 7);
    return { id: u.id, x: r.left + (sx - cam.x) * z, y: r.top + (sy - cam.y) * z, ux: u.x, uy: u.y };
  });
  // 1. Birlikni bosib tanlash
  let up = await unitPos();
  await page.touchscreen.tap(up.x, up.y);
  await page.waitForTimeout(200);
  const sel = await page.evaluate(() => [...TB.UI.ui.selected]);
  if (!sel.includes(up.id)) fail(orient + ': birlik bosiş bilan tanlanmadi ' + JSON.stringify(sel));
  // 2. Yerni bosib yurish buyrug'i
  const tx = canvasBox.x + canvasBox.width * 0.5, ty = canvasBox.y + canvasBox.height * 0.3;
  await page.touchscreen.tap(tx, ty);
  await page.waitForTimeout(100);
  const order = await page.evaluate((id) => { const u = TB.UI.state.byId.get(id); return u.order.type + ' ' + !!u.path; }, up.id);
  if (!/move/.test(order)) fail(orient + ': yuriş buyruği berilmadi: ' + order);
  // 3. Surish bilan kamera
  const c0 = await page.evaluate(() => ({ ...TB.UI.cam }));
  await drag(tx, ty + 60, tx - 120, ty + 140);
  const c1 = await page.evaluate(() => ({ ...TB.UI.cam }));
  if (Math.abs(c1.x - c0.x) + Math.abs(c1.y - c0.y) < 20) fail(orient + ': kamera surilmadi');
  // 4. Hammasi tugmasi
  await page.tap('#touchbar [data-tact=all]');
  const n = await page.evaluate(() => TB.UI.ui.selected.size);
  if (n < 3) fail(orient + ': "Hammasi" tanlamadi: ' + n);
  // 4b. Telefon (portret): obyektlar qatorini gorizontal surish (kartochkalar yonga suriladi)
  if (orient === 'portrait') {
    const row = await page.evaluate(() => { const b = document.querySelector('#buildgrid .bbtn').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    const sl0 = await page.evaluate(() => document.querySelector('#buildgrid').scrollLeft);
    await drag(row.x, row.y, row.x - 200, row.y);
    const sl1 = await page.evaluate(() => document.querySelector('#buildgrid').scrollLeft);
    if (sl1 - sl0 < 40) fail(orient + ': obyektlar qatori surilmadi (scrollLeft ' + sl0 + ' → ' + sl1 + ')');
  }
  // 5. Bino qurish: elektr stansiyasi tugmasini bosish
  await page.tap('.bbtn[data-kind=power]');
  const q = await page.evaluate(() => TB.UI.state.players[0].queues.building.list.slice());
  if (q[0] !== 'power') fail(orient + ': quriliş navbatga qöşilmadi');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: resolve(OUTDIR, `touch-${orient}.png`) });
  if (errors.length) fail(orient + ': sahifa xatolari:\n' + errors.join('\n'));
  console.log(orient, 'tanlaş/yuriş/kamera/hammasi/quriliş tekşirildi');
  await ctx.close();
}
await browser.close();
console.log(process.exitCode ? 'SINOV MUVAFFAQIYATSIZ' : 'SENSOR SINOVI ÖTDI');
