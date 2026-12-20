// Kampaniya sinovi (Playwright): har bir missiya to'g'ri joylanadi, simulyatsiya xatosiz,
// vazifalar g'alaba/mag'lubiyatni to'g'ri aniqlaydi, saqlash/yuklash missiyani saqlaydi.
// Ishlatish: node tests/campaign.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const OUTDIR = resolve(ROOT, 'tests/output');
mkdirSync(OUTDIR, { recursive: true });

const fail = (msg) => { console.error('XATO:', msg); process.exitCode = 1; };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.setDefaultTimeout(120000); // CI'da dasturiy WebGL sekin, shader kompilyatsiyasi uzoq davom etadi
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack || String(e)));
await page.goto(URL);
await page.waitForFunction(() => window.TB && (TB.R3.ready || TB.R3.failed), null, { timeout: 60000 });

// 1. Har bir missiya: joylashuv, 90 soniya simulyatsiya, saqlash/yuklash
const res = await page.evaluate(() => {
  const out = [];
  for (const m of TB.Campaign.MISSIONS) {
    const S = TB.Game.newMission(m, 'normal');
    const cnt = (o, t) => S.entities.filter((e) => e.owner === o && e.t === t).length;
    const harv = (o) => S.entities.filter((e) => e.owner === o && e.kind === 'harvester').length;
    const want = [m.player, m.enemy].map((s) => ({ b: s.base.length, u: s.units.reduce((a, [, n]) => a + n, 0) }));
    const r = { id: m.id, pb: cnt(0, 'b'), wantPb: want[0].b, eb: cnt(1, 'b'), wantEb: want[1].b,
      pu: cnt(0, 'u') - harv(0), wantPu: want[0].u, eu: cnt(1, 'u') - harv(1), wantEu: want[1].u };
    for (let i = 0; i < 30 * 90 && !S.over; i++) TB.Game.step(S, TB.TICK);
    r.over = S.over;
    const S2 = TB.Game.deserialize(JSON.parse(JSON.stringify(TB.Game.serialize(S))));
    r.reloaded = !!(S2.mission && S2.mission.id === m.id);
    out.push(r);
  }
  // 2. Vazifa mantiqi
  const lg1 = TB.Game.newMission(TB.Campaign.get('lg1'), 'normal');
  lg1.entities.forEach((e) => { if (e.owner === 1 && e.kind === 'power') e.dead = true; });
  lg1.winT = 0; TB.Game.step(lg1, TB.TICK);
  const it2 = TB.Game.newMission(TB.Campaign.get('it2'), 'normal');
  it2.entities.find((e) => e.tag === 'protect').dead = true;
  it2.winT = 0; TB.Game.step(it2, TB.TICK);
  const it2b = TB.Game.newMission(TB.Campaign.get('it2'), 'normal');
  it2b.time = 421; it2b.winT = 0; TB.Game.step(it2b, TB.TICK);
  const it3 = TB.Game.newMission(TB.Campaign.get('it3'), 'normal');
  it3.entities.find((e) => e.tag === 'capture').owner = 0;
  it3.winT = 0; TB.Game.step(it3, TB.TICK);
  const capDone = it3.mission.done[0] && !it3.over;
  // O'quv missiyasi: vazifalar faqat ketma-ket bajariladi
  const tut = TB.Game.newMission(TB.Campaign.get('tut'), 'normal');
  const run = (S, n) => { for (let i = 0; i < n; i++) TB.Game.step(S, TB.TICK); };
  const st = tut.starts[0];
  TB.E.createBuilding(tut, 0, 'power', st.x + 4, st.y + 4, true);
  run(tut, 45);
  const tutEarly = tut.mission.done[1];
  const mcv = tut.entities.find((e) => e.owner === 0 && e.kind === 'mcv');
  TB.E.deploy(tut, mcv);
  run(tut, 90);
  const tutSeq = tut.mission.done[0] && tut.mission.done[1] && !tut.mission.done[2];
  const hint = TB.Campaign.hud(tut).filter((o) => o.hint).length === 1 && TB.Campaign.hud(tut).length === 3;
  return { out, lg1: lg1.over, it2: it2.over, it2b: it2b.over, it3cap: capDone, tutEarly, tutSeq, hint };
});
for (const r of res.out) {
  console.log(r);
  if (r.pb !== r.wantPb || r.eb !== r.wantEb) fail(r.id + ': binolar to\'liq joylashmadi');
  if (r.pu !== r.wantPu || r.eu !== r.wantEu) fail(r.id + ': birliklar to\'liq joylashmadi');
  if (r.over === 'loss') fail(r.id + ': 90 soniyada mag\'lubiyat');
  if (!r.reloaded) fail(r.id + ': saqlash/yuklashda missiya yo\'qoldi');
}
console.log({ lg1: res.lg1, it2: res.it2, it2b: res.it2b, it3cap: res.it3cap, tutEarly: res.tutEarly, tutSeq: res.tutSeq, hint: res.hint });
if (res.lg1 !== 'win') fail('destroyKind g\'alaba bermadi');
if (res.it2 !== 'loss') fail('protect mag\'lubiyat bermadi');
if (res.it2b !== 'win') fail('survive g\'alaba bermadi');
if (!res.it3cap) fail('capture vazifasi');
if (res.tutEarly) fail("o'quv: vazifa navbatsiz bajarildi");
if (!res.tutSeq) fail("o'quv: ketma-ket vazifalar ishlamadi");
if (!res.hint) fail("o'quv: maslahat ko'rinmadi");

// 3. Interfeys: menyu → kampaniya → brifing → missiya
await page.click('text=Kampaniya');
await page.waitForTimeout(300);
await page.screenshot({ path: resolve(OUTDIR, 'campaign-menu.png') });
await page.screenshot({ path: resolve(OUTDIR, 'campaign-menu.png') });
await page.click('.mission:not(.tutorial) >> nth=0');
await page.waitForTimeout(300);
await page.screenshot({ path: resolve(OUTDIR, 'campaign-briefing.png') });
await page.click('text=Boshlash', { noWaitAfter: true });
await page.mouse.move(600, 430);
await page.waitForTimeout(2500);
await page.screenshot({ path: resolve(OUTDIR, 'campaign-mission.png') });
const hud = await page.evaluate(() => document.querySelector('#objectives').innerText);
if (!hud.includes('Ruda zavodini')) fail('vazifalar paneli ko\'rinmadi');
// G'alaba oynasi va progress
await page.evaluate(() => { const S = TB.UI.state; S.entities.forEach((e) => { if (e.owner === 1) e.dead = true; });
  S.mission.done[0] = true; });
await page.waitForTimeout(2500);
await page.screenshot({ path: resolve(OUTDIR, 'campaign-win.png') });
const prog = await page.evaluate(() => TB.Campaign.progress());
console.log('progress', prog);
if (!prog.stars.it1) fail('progress saqlanmadi');
if (!(await page.evaluate(() => TB.Campaign.unlocked('it2')))) fail('keyingi missiya ochilmadi');

if (errors.length) fail('sahifa xatolari:\n' + errors.join('\n'));
await browser.close();
console.log(process.exitCode ? 'SINOV MUVAFFAQIYATSIZ' : 'KAMPANIYA SINOVI O\'TDI');
