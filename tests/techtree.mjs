// Texnologiya daraxti sinovi: talablar zanjiri izchil (sikl yo'q, har bir narsaga yetib borsa bo'ladi),
// talab binosi yo'qolsa ishlab chiqarish navbati to'xtab qolmaydi.
// Ishlatish: node tests/techtree.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const fail = (m) => { console.error('XATO:', m); process.exitCode = 1; };
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.setDefaultTimeout(120000);
const errs = [];
p.on('pageerror', (e) => errs.push(e.stack || String(e)));
await p.goto(URL);
await p.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });

// 1. Statik tekshiruv: har bir narsaning talablari mavjud bino, sikl yo'q, chuqurligi o'sib boradi
const st = await p.evaluate(() => {
  const B = TB.BUILDINGS, U = TB.UNITS, out = { bad: [], depth: {} };
  const depth = (k, seen = new Set()) => {
    if (seen.has(k)) { out.bad.push('sikl: ' + k); return 99; }
    seen.add(k);
    const d = B[k] || U[k];
    let m = 0;
    const reqs = [...d.req];
    if (U[k]) reqs.push(TB.PRODUCER[U[k].cat]);
    for (const r of reqs) {
      if (!B[r]) { out.bad.push(k + ' -> ' + r + ' (mavjud emas)'); continue; }
      if (B[r].buildable === false && r !== 'hq') out.bad.push(k + ' -> ' + r + ' (qurib bo\'lmaydi)');
      m = Math.max(m, depth(r, new Set(seen)) + 1);
    }
    return m;
  };
  for (const k of [...Object.keys(B), ...Object.keys(U)]) out.depth[k] = depth(k);
  return out;
});
if (st.bad.length) fail(st.bad.join('; '));
const D = st.depth;
for (const [a, bb] of [['power', 'refinery'], ['refinery', 'factory'], ['factory', 'radar'], ['radar', 'tech'], ['tech', 'orbital'], ['tech', 'missile'], ['radar', 'arty'], ['tech', 'htank']]) {
  if (!(D[a] < D[bb])) fail(`${a} (${D[a]}) ${bb} (${D[bb]}) dan oldin ochilishi kerak`);
}

// 2. O'yinda: Tadqiqot markazi portlasa, Og'ir tankdan keyingi Yengil tank baribir ishlab chiqariladi
await p.click('text=Tezkor jang');
await p.fill('#ng-seed', '4242');
await p.click('text=Boshlash', { noWaitAfter: true });
const r = await p.evaluate(() => {
  const S = TB.UI.state, E = TB.E;
  const step = (n) => { for (let i = 0; i < n; i++) TB.Game.step(S, TB.TICK); };
  S.players[0].credits = 90000;
  const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
  const build = (kind) => {
    step(2);
    if (!E.enqueue(S, 0, kind)) return kind + ': navbatga qo\'shilmadi (' + E.available(S, 0, kind).reason + ')';
    for (let i = 0; i < 6000 && !S.players[0].queues.building.ready; i++) TB.Game.step(S, TB.TICK);
    for (let rr = 1; rr < 20; rr++) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === rr && E.place(S, 0, hq.tx + dx, hq.ty + dy)) return null;
    return kind + ': joy topilmadi';
  };
  const out = {};
  out.radarEarly = E.available(S, 0, 'radar').ok; // Texnika zavodisiz radar bo'lmasligi kerak
  out.errs = ['power', 'power', 'refinery', 'barracks', 'factory', 'radar', 'tech'].map(build).filter(Boolean);
  step(2); // talablar keshi yangilanishi uchun
  out.queued = E.enqueue(S, 0, 'htank') && E.enqueue(S, 0, 'ltank');
  const tech = S.entities.find((e) => e.owner === 0 && e.kind === 'tech');
  tech.hp = 0; tech.dead = true; // Og'ir tank boshlanmasidan oldin Tadqiqot markazi yo'qoladi
  step(2);
  const before = S.entities.filter((e) => e.owner === 0 && e.kind === 'ltank').length;
  step(60 * 30);
  out.ltankBuilt = S.entities.filter((e) => !e.dead && e.owner === 0 && e.kind === 'ltank').length > before;
  out.htankWaiting = S.players[0].queues.vehicle.list.includes('htank');
  return out;
});
if (r.radarEarly) fail("Radar Texnika zavodisiz ochilib qoldi");
if (r.errs.length) fail(r.errs.join('; '));
if (!r.queued) fail("Og'ir va Yengil tank navbatga qo'shilmadi");
if (!r.ltankBuilt) fail("Tadqiqot markazi yo'qolgach navbat to'xtab qoldi");
if (!r.htankWaiting) fail("Og'ir tank navbatdan yo'qolib qoldi");
const tip = await p.evaluate(() => { const el = [...document.querySelectorAll('[title]')].find((e) => e.title.startsWith('Radar')); return el ? el.title : ''; });
if (!/Ochadi: .*Artilleriya/.test(tip)) fail('Radar maslahatida "Ochadi" ro\'yxati yo\'q: ' + JSON.stringify(tip));
if (errs.length) fail(errs.join('\n'));
console.log(JSON.stringify({ depth: D, ...r }));
await b.close();
console.log(process.exitCode ? 'TEXNOLOGIYA DARAXTI SINOVI MUVAFFAQIYATSIZ' : "TEXNOLOGIYA DARAXTI SINOVI O'TDI");
