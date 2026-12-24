// Soya keshi sinovi: tuman ostidagi (ko'rinmagan) dushman binosi soyaga kirmasligi kerak,
// u ko'rilgach esa kirishi kerak. Ishlatish: node tests/shadow.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href + '?uslub=ink&nofog=1';
const fail = (m) => { console.error('XATO:', m); process.exitCode = 1; };
const b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL); p.setDefaultTimeout(120000);
await p.waitForFunction(() => window.TB && TB.UI && TB.UI.cam && TB.R && TB.R.dbg, null, { timeout: 60000 });
const frames = (n) => p.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const r = await p.evaluate(() => {
  const S = TB.Game.newState({ mapId: 3, difficulty: 'normal', faction: 0, colony: null });
  const en = S.entities.find((e) => e.t === 'b' && e.owner !== 0 && !e.dead);
  if (!en) return { error: 'dushman binosi topilmadi' };
  en.seen = false;
  for (let i = 0; i < S.visible.length; i++) S.visible[i] = 0;
  window.__S = S; window.__en = en.id; TB.UI.startGame(S);
  return { id: en.id };
});
if (r.error) { fail(r.error); await b.close(); process.exit(); }
await frames(3);
const hidden = await p.evaluate(() => TB.R.dbg.shadowIds().includes(window.__en));
if (hidden) fail("ko'rinmagan dushman binosi soyasi keshga tushdi");
await p.evaluate(() => { window.__S.entities.find((e) => e.id === window.__en).seen = true; });
await frames(3);
const shown = await p.evaluate(() => TB.R.dbg.shadowIds().includes(window.__en));
if (!shown) fail("ko'rilgan dushman binosi soyasi keshga tushmadi");
if (errs.length) fail('sahifa xatosi: ' + errs.join(' | '));
if (!process.exitCode) console.log('OK: soya keshi — ko\'rinmagan bino yo\'q, ko\'rilgan bino bor');
await b.close();
