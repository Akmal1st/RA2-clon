// Balans sinovi (Playwright): ikki qism.
// 1. AI har bir koloniya bilan 12 daqiqa o'ynaydi (o'yinchi passiv): xatosiz ishlashi,
//    Tadqiqot markazigacha yetishi va laboratoriya/koloniya obyektlarini qurishi tekshiriladi.
// 2. Teng narxli duellar: laboratoriya birliklari asosiy birliklarga qarshi ochiq maydonda.
//    Natija jadval ko'rinishida chiqadi; bir tomon 4 baravardan ko'p ustun bo'lsa ogohlantiriladi.
// Ishlatish: node tests/balance.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const fail = (msg) => { console.error('XATO:', msg); process.exitCode = 1; };
const REPORT = !!process.env.BALANCE_REPORT;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.setDefaultTimeout(600000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack || String(e)));
// AI tasodifiy sonlardan foydalanadi (ai.js, entities.js). Ularni belgilangan urug' bilan almashtiramiz,
// shunda sinov har safar bir xil natija beradi (oldin ~1 ta ishga tushirishda 20 tadan biri tasodifan yiqilardi).
await page.addInitScript(() => {
  let s = 20261223;
  Math.random = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
});
await page.goto(URL);
await page.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });

// 1. AI o'yinlari
const LAB = { 0: ['railgun', 'shadow', 'laser', 'jet', 'cruiser'], 1: ['vortex', 'guard', 'flame', 'bomber', 'sub'] };
const OWN = { arctic: 'cryo', sky: 'drone', port: 'seafort', oasis: 'medic', fort: 'howitzer', caravan: 'rtruck' };
for (const c of TB_COLONIES()) {
  const r = await page.evaluate(({ colony, aiFaction }) => {
    const S = TB.Game.newState({ seed: 11, size: 64, difficulty: 'hard', faction: 1 - aiFaction, aiColony: colony });
    S.players[1].credits = 15000;                      // tez rivojlanish uchun
    const built = {};
    const seen = new Set();
    let techAt = -1;
    for (let t = 0; t < 12 * 60; t += 0.1) {
      TB.Game.step(S, 0.1);
      for (const e of S.entities) {
        if (e.owner !== 1 || seen.has(e.id)) continue;
        seen.add(e.id); built[e.kind] = (built[e.kind] || 0) + 1;
        if (e.kind === 'tech' && techAt < 0) techAt = Math.round(S.time);
      }
    }
    return { colony: S.players[1].colony, techAt, built };
  }, c);
  const lab = LAB[c.aiFaction].filter((k) => r.built[k]);
  const own = r.built[OWN[c.colony]] || 0;
  console.log(`AI ${c.colony.padEnd(8)} teç ${String(r.techAt).padStart(4)} s | lab: ${lab.join(', ') || '-'} | koloniya obyekti (${OWN[c.colony]}): ${own}`);
  if (r.colony !== c.colony) fail(`AI koloniyasi ${c.colony} emas: ${r.colony}`);
  if (r.techAt < 0) fail(`AI (${c.colony}) Tadqiqot markazini qurmadi`);
  if (lab.length < 2) fail(`AI (${c.colony}) laboratoriya obyektlarini deyarli qurmadi: ${lab.join(', ')}`);
  if (!own && OWN[c.colony] !== 'seafort') fail(`AI (${c.colony}) koloniya obyektini qurmadi`);
}

function TB_COLONIES() {
  return [['arctic', 0], ['sky', 0], ['port', 0], ['oasis', 1], ['fort', 1], ['caravan', 1]].map(([colony, aiFaction]) => ({ colony, aiFaction }));
}

// 2. Teng narxli duellar ($6000 dan)
const DUELS = [
  ['htank', 'htank'], ['ltank', 'ltank'],
  ['laser', 'htank'], ['flame', 'htank'], ['laser', 'flame'], ['cryo', 'htank'], ['rtruck', 'arty'], ['heli', 'ltank'],
  ['guard', 'rifle'], ['guard', 'sniper'], ['guard', 'rocket'],
];
// Duellar jadvali faqat ma'lumot uchun (hech narsani to'xtatmaydi): BALANCE_REPORT=1 bilan chiqadi
const rows = REPORT ? await page.evaluate((DUELS) => {
  const out = [];
  for (const [a, b] of DUELS) {
    let wins = 0, valA = 0, valB = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const S = TB.Game.newState({ seed, size: 64, difficulty: 'normal', faction: TB.UNITS[a].faction ?? 0, colony: TB.UNITS[a].colony || null });
      S.entities.forEach((e) => { if (e.t === 'u' || (e.t === 'b' && e.kind !== 'hq')) e.dead = true; else e.hp = 1e9; });
      S.ai.nextWave = 1e9; S.players[1].credits = 0; S.players[0].credits = 0;
      S.players[0].colony = S.players[1].colony = null;          // koloniya bonuslari duelga ta'sir qilmasin
      // Ochiq quruqlik
      let cx = 0, cy = 0;
      for (let y = 8; y < S.H - 8 && !cx; y++) for (let x = 8; x < S.W - 20 && !cx; x++) {
        let ok = true; for (let yy = -3; yy <= 3 && ok; yy++) for (let xx = -2; xx <= 14 && ok; xx++) if (!TB.PASSABLE[S.terrain[(y + yy) * S.W + x + xx]] || S.bld[(y + yy) * S.W + x + xx]) ok = false;
        if (ok) { cx = x; cy = y; }
      }
      const T = TB.TILE, mk = (k, o, x0) => {
        const n = Math.max(1, Math.round(6000 / TB.UNITS[k].cost)), arr = [];
        for (let i = 0; i < n; i++) arr.push(TB.E.createUnit(S, o, k, (x0 + (i % 3) * 0.8) * T, (cy - 2 + Math.floor(i / 3) * 0.8) * T));
        return arr;
      };
      const A = mk(a, 0, cx), B = mk(b, 1, cx + 11);
      S.explored.fill(1);
      for (const u of A) TB.E.orderMove(S, u, (cx + 12) * T, cy * T, true);
      for (const u of B) TB.E.orderMove(S, u, cx * T, cy * T, true);
      for (let t = 0; t < 180; t += 0.05) {
        TB.Game.computeVisibility(S); S.visible.fill(1);
        for (const o of [0, 1]) S.cache[o].counts = TB.E.ownedCounts(S, o);
        for (const e of S.entities) if (!e.dead && e.t === 'u') TB.E.updateUnit(S, e, 0.05);
        TB.E.separate(S); TB.E.updateProjectiles(S, 0.05); S.time += 0.05;
        // Samolyotlar: Aerodrom yo'q, shuning uchun qaytib kelish + qayta qurollanish vaqtidan keyin o'q-dori qaytadi
        for (const u of A) {
          if (u.dead || !TB.UNITS[u.kind].plane || u.ammo > 0) continue;
          if (!u.reloadAt) u.reloadAt = S.time + TB.UNITS[u.kind].rearm + 8;
          else if (S.time >= u.reloadAt) { u.ammo = TB.UNITS[u.kind].ammo; u.reloadAt = 0; }
        }
        for (const u of [...A, ...B]) if (!u.dead && u.order.type === 'idle' && !TB.UNITS[u.kind].plane) TB.E.orderMove(S, u, u.owner ? cx * T : (cx + 12) * T, cy * T, true);
        for (const u of A) if (!u.dead && TB.UNITS[u.kind].plane && u.order.type === 'idle' && u.ammo > 0) { const t = B.find((e) => !e.dead); if (t) TB.E.orderAttack(S, u, t); }
        if (A.every((u) => u.dead) || B.every((u) => u.dead)) break;
      }
      const left = (arr) => arr.filter((u) => !u.dead).reduce((s, u) => s + TB.UNITS[u.kind].cost * Math.max(0, u.hp) / TB.UNITS[u.kind].hp, 0);
      const la = left(A), lb = left(B);
      valA += la; valB += lb; if (la > lb) wins++;
    }
    out.push({ a, b, wins, valA: Math.round(valA / 3), valB: Math.round(valB / 3) });
  }
  return out;
}, DUELS) : [];
if (REPORT) console.log('\nTeng narxli duellar ($6000, 3 xarita): A ğalabalari, qolgan qiymat');
for (const r of rows) {
  const ratio = (r.valA + 1) / (r.valB + 1);
  const flag = ratio > 4 && r.valA > 1500 ? '  <- A juda kuçli' : ratio < 0.25 && r.valB > 1500 ? '  <- A juda kuçsiz' : '';
  console.log(`${r.a.padEnd(7)} vs ${r.b.padEnd(7)} ${r.wins}/3   $${String(r.valA).padStart(5)} : $${String(r.valB).padStart(5)}${flag}`);
}

if (errors.length) fail('sahifa xatolari:\n' + errors.join('\n'));
await browser.close();
console.log(process.exitCode ? 'BALANS SINOVI MUVAFFAQIYATSIZ' : "BALANS SINOVI ÖTDI");
