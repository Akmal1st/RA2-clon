// Telefon paneli sinovi (portret): bo'limlar qatori ikkala holatda (yopiq/ochiq) bir xil joyda va ekran ichida.
// Ishlatish: node tests/dock.mjs
import { chromium, devices } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const fail = (msg) => { console.error('XATO:', msg); process.exitCode = 1; };

const browser = await chromium.launch();
const ctx = await browser.newContext(devices['Pixel 7']);
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
await page.goto(URL);
await page.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });
await page.tap('text=Tezkor jang');
await page.fill('#ng-seed', '4242');
await page.tap('text=Boşlaş');
await page.waitForTimeout(800);

const tabsRect = () => page.evaluate(() => {
  const b = document.querySelector('#tabs').getBoundingClientRect();
  return { top: b.top, bottom: b.bottom, vh: innerHeight, dock: document.body.classList.contains('dock-open') };
});
// ochiq holat (boshlang'ich) va yopiq holat (bo'lim qayta bosilganda)
const open = await tabsRect();
await page.tap('#tabs button[data-tab=building]');
await page.waitForTimeout(400);
const closed = await tabsRect();
if (open.dock !== true) fail('boshlang\'ichda kartochkalar qatori ochiq emas');
if (closed.dock !== false) fail('bo\'lim qayta bosilganda qatori yopilmadi');
if (Math.abs(open.top - closed.top) > 1) fail(`bo'limlar qatori siljidi: ochiq ${open.top}, yopiq ${closed.top}`);
const widths = await page.evaluate(() => [...document.querySelectorAll('#tabs button')].map((b) => Math.round(b.getBoundingClientRect().width)));
if (widths.length !== 5) fail(`bo'limlar soni 5 emas: ${widths.length}`);
if (widths.some((w) => w < 44)) fail(`bo'lim tugmasi 44 px dan tor: ${widths.join(', ')}`);
const total = await page.evaluate(() => Math.round(document.querySelector('#tabs').getBoundingClientRect().width));
const vw = await page.evaluate(() => innerWidth); if (total < vw - 12) fail(`bo'limlar qatori ekran kengligiga teng emas: ${total} / ${vw}`);
for (const [name, r] of [['ochiq', open], ['yopiq', closed]]) {
  if (r.bottom > r.vh + 0.5) fail(`${name}: bo'limlar qatori ekrandan chiqdi (pastki ${r.bottom} > ${r.vh})`);
}
console.log(`tugmalar=${widths.join(',')}; ochiq top=${open.top.toFixed(0)} bottom=${open.bottom.toFixed(0)}; yopiq top=${closed.top.toFixed(0)} bottom=${closed.bottom.toFixed(0)}; ekran=${open.vh}`);
await browser.close();
if (!process.exitCode) console.log('OK: telefon paneli — bo\'limlar qatori bir joyda');
