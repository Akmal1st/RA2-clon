// Uslub sinovi: sozlamadagi tanlov (style: 'ink') ink ni yoqadi; ?uslub= ustun turadi; standart — klassik.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const ROOT = pathToFileURL(resolve(new URL('..', import.meta.url).pathname)).href + '/index.html';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
async function inkOn(query, settings) {
  const p = await b.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(`${ROOT}${query}`);
  await p.evaluate((s) => localStorage.setItem('temirboron.settings', JSON.stringify(s)), settings);
  await p.reload(); await p.waitForTimeout(800);
  const r = await p.evaluate(() => ({ ink: document.body.classList.contains('ink'), styleI: !!TB.STYLE_I }));
  await p.close();
  return { ...r, errs: errs.length };
}
const cases = [
  ['', { volume: 0 }, false],
  ['', { volume: 0, style: 'ink' }, true],
  ['?uslub=ink', { volume: 0 }, true],
  ['', { volume: 0, style: '' }, false],
];
const fails = [];
for (const [q, s, want] of cases) {
  const r = await inkOn(q, s);
  const ok = r.ink === want && r.styleI === want && r.errs === 0;
  if (!ok) fails.push(`${q} ${JSON.stringify(s)}`);
  console.log(q || '(URL yo\'q)', JSON.stringify(s), ok ? 'OK' : 'FAIL', JSON.stringify(r));
}
await b.close();
if (fails.length) { console.error('XATO:', fails.join('; ')); process.exit(1); }
console.log('OK: uslub sozlamasi');
