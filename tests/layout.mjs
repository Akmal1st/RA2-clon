// Ekran joylashuvi sinovi: 1366x768 noutbuk (brauzer paneli bilan va to'liq ekran) da hech narsa
// ekrandan chiqib ketmaydi, tugma matnlari sig'adi, yon paneldagi bloklar bir-birini bosmaydi.
// Ishlatish: node tests/layout.mjs
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.GAME_URL || pathToFileURL(resolve(ROOT, 'index.html')).href;
const OUT = resolve(ROOT, 'tests/output'); mkdirSync(OUT, { recursive: true });
const fail = (m) => { console.error('XATO:', m); process.exitCode = 1; };
const b = await chromium.launch(); const errs=[];
const check = (p) => p.evaluate(() => { const o=[]; const vis=(el)=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return r.width&&r.height&&cs.visibility!=='hidden'&&cs.display!=='none'&&cs.opacity!=='0';};
  for (const el of document.querySelectorAll('button, .bbtn, #selinfo, #minimap, #tabs, #res, .panel, #objectives, #superpanel')) { if(!vis(el)) continue; const r=el.getBoundingClientRect(); if (r.right>innerWidth+0.5||r.bottom>innerHeight+0.5||r.left<-0.5||r.top<-0.5) o.push('TASHQARIDA '+(el.id||el.className||el.textContent.slice(0,15))+' '+Math.round(r.right)+','+Math.round(r.bottom)); if (el.tagName==='BUTTON' && el.scrollWidth>el.clientWidth+1) o.push('MATN SIG\'MAYDI '+el.textContent.trim().slice(0,20)); }
  // sidebar ichidagi bloklar bir-birini bosib ketmasligi
  const ids=['logo','minimap','res','powerrow','tabs','buildgrid','selinfo','btn-menu']; let prev=null;
  for (const id of ids){const el=document.getElementById(id); if(!el||!vis(el)) continue; const r=el.getBoundingClientRect(); if(prev&&r.top<prev.b-0.5) o.push('USTMA-UST '+prev.id+' / '+id); prev={id,b:r.bottom};}
  return o; });
for (const [w,h,tag] of [[1366,657,'win'],[1366,768,'full']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL); p.setDefaultTimeout(120000);
  await p.waitForFunction(() => window.TB && TB.UI && TB.UI.cam, null, { timeout: 60000 });
  const shot = async (n) => { await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/layout_${tag}_${n}.png` }); const bad = await check(p); if (bad.length) fail(`${w}x${h} ${n}: ` + bad.join('; ')); };
  await shot('menu');
  for (const btn of ['Statistika','Sozlamalar',"Qo'llanma"]) { await p.click('.menu >> text='+btn); await shot(btn.replace("'",'')); await p.keyboard.press('Escape'); await p.waitForTimeout(150); const back = await p.$('text=Orqaga'); if (back && await back.isVisible()) await back.click(); }
  await p.click('.menu >> text=Kampaniya'); await shot('kampaniya');
  const back = await p.$('text=Orqaga'); if (back) await back.click();
  await p.click('.menu >> text=Tezkor jang'); await p.fill('#ng-seed','4242'); await p.click('text=Boshlash', { noWaitAfter: true }); await p.waitForTimeout(2000);
  await p.evaluate(() => { const S=TB.UI.state; S.players[0].credits=90000; for (const e of S.entities) if (e.owner===0 && e.t==='u') TB.UI.ui.selected.add(e.id); });
  await shot('game');
  for (const t of ['defense','infantry','vehicle','airsea']) { await p.click(`#tabs button[data-tab=${t}]`); await shot('tab_'+t); }
  await p.keyboard.press('p'); await shot('pause');
  await p.close();
}
if (errs.length) fail(errs.join('\n'));
await b.close();
console.log(process.exitCode ? 'JOYLASHUV SINOVI MUVAFFAQIYATSIZ' : "JOYLASHUV SINOVI O'TDI (1366x657, 1366x768)");
