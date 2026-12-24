// Brauzer sinovi: h = 2, 1, 0, -1 balandliklarda (relief=0 va relief=1, desktop va 412×860):
//  1) bitta birlikni tanlash, 2) quti bilan tanlash, 3) o'ng tugma harakat buyrug'i — birlik buyurilgan katakka yetib borishi,
//  4) bino qo'yish — bino bosilgan katakka tushishi.
// Har holat uchun yangi sahifa va yangi o'yin (holat aralashmasin). Ishlatish: CHROMIUM_PATH=/opt/pw-browsers/chromium node tests/select-move.mjs
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const ROOT = pathToFileURL(resolve(new URL('..', import.meta.url).pathname)).href + '/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const fails = [];
const rows = [];

async function setup(p, relief, want) {
  await p.goto(`${ROOT}index.html?uslub=ink&nofog=1&relief=${relief}`);
  await p.evaluate(() => localStorage.setItem('temirboron.settings', JSON.stringify({ volume: 0, music: false })));
  await p.reload(); await p.waitForTimeout(1200);
  return p.evaluate(async (want) => {
    // Balandlik want da 3 ta tekis katakli qator topiladigan birinchi tayyor xarita (7 dan boshlab, keyin TB.MAPS)
    let S = null, tile = null;
    const flat = (S, x, y) => { const i = y * S.W + x; return S.height[i] === want && !S.ramp[i] && TB.Path.passable(S, i, 'land'); };
    for (const mid of [7, ...TB.MAPS.map((m) => m.id).filter((id) => id !== 7)]) {
      S = TB.Game.newState({ mapId: mid, difficulty: 'normal', faction: 0, colony: null });
      for (let y = 14; y < S.H - 14 && !tile; y++) for (let x = 14; x < S.W - 14 && !tile; x++) if (flat(S, x, y) && flat(S, x + 1, y) && flat(S, x + 2, y)) tile = [x, y];
      if (tile) break;
    }
    S.explored.fill(1); S.visible.fill(1); TB.UI.startGame(S);
    document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show'));
    if (!tile) return { skip: true };
    const [x, y] = tile;
    TB.UI.centerOn(x * TB.TILE, y * TB.TILE);
    await new Promise((r) => setTimeout(r, 250));
    const u = TB.E.createUnit(S, 0, 'rifle', (x + 0.5) * TB.TILE, (y + 0.5) * TB.TILE);
    await new Promise((r) => setTimeout(r, 250));
    const sc = (wx, wy, z) => { const [sx, sy] = TB.Iso.toScreen(wx, wy, z); const rc = document.querySelector('#game').getBoundingClientRect(); return [rc.left + (sx - TB.UI.cam.x) * TB.UI.zoom, rc.top + (sy - TB.UI.cam.y) * TB.UI.zoom]; };
    const [ux, uy] = sc(u.x, u.y, 9 + TB.liftOf(u.x, u.y));
    const [tx2, ty2] = sc((x + 2.5) * TB.TILE, (y + 0.5) * TB.TILE, 9 + TB.liftOf((x + 2.5) * TB.TILE, (y + 0.5) * TB.TILE));
    // bino: kvadrat, boshqa birliklar yo'q — keyin 2x2 emas, 1x1 kataklardan biri
    // Qo'yiladigan joy: birlik yonidagi 1x1 katak, o'yin qoidasi (E.canPlace) ruxsat bergan birinchi kombinatsiya
    // Egalik qoidasi: yangi bino o'z binoga yaqin bo'lishi kerak — birlik yonida o'z HQ ni joylaymiz (test uchun zarur zamin)
    let anchor = null;
    search0: for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const ax = x + dx, ay = y + dy;
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) continue;
      if (TB.E.canPlace(S, 0, 'hq', ax, ay, { ignoreAdj: true })) { anchor = [ax, ay]; break search0; }
    }
    if (anchor) TB.E.createBuilding(S, 0, 'hq', anchor[0], anchor[1], true);
    let bk = null, bx = x - 1, by = y;
    const kinds = Object.keys(TB.BUILDINGS).filter((k) => TB.BUILDINGS[k].w === 1 && TB.BUILDINGS[k].h === 1);
    search: for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 1 || ty < 1 || tx >= S.W - 1 || ty >= S.H - 1 || S.height[ty * S.W + tx] !== want) continue;
      for (const k of kinds) if (TB.E.canPlace(S, 0, k, tx, ty, {})) { bk = k; bx = tx; by = ty; break search; }
    }
    const [bsx, bsy] = sc((bx + 0.5) * TB.TILE, (by + 0.5) * TB.TILE, 9 + TB.liftOf((bx + 0.5) * TB.TILE, (by + 0.5) * TB.TILE));
    if (!bk) return { id: u.id, tile, skipBuild: true, ux, uy, tx2, ty2, mx: TB.TILE, hgt: S.height[y * S.W + x] };
    return { id: u.id, tile, ux, uy, tx2, ty2, bk, bsx, bsy, bx, by, hgt: S.height[y * S.W + x], mx: TB.TILE };
  }, want);
}

async function run(name, vp, relief, want) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const r = await setup(p, relief, want);
  const tag = `${name} relief=${relief} h=${want}`;
  if (r.skip) { console.log(tag, 'SKIP (katak topilmadi)'); await p.close(); return; }
  const out = {};
  // 1) bitta tanlash
  await p.mouse.move(r.ux, r.uy); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(120);
  out.click = await p.evaluate((id) => TB.UI.ui.selected.has(id), r.id);
  // 2) quti bilan tanlash: birlik atrofidagi to'rtburchak
  await p.evaluate(() => TB.UI.ui.selected.clear());
  await p.mouse.move(r.ux - 70, r.uy - 70); await p.mouse.down();
  for (let k = 1; k <= 6; k++) await p.mouse.move(r.ux - 70 + k * 25, r.uy - 70 + k * 25);
  await p.mouse.up(); await p.waitForTimeout(120);
  out.box = await p.evaluate((id) => TB.UI.ui.selected.has(id), r.id);
  // 3) harakat: o'ng tugma, ikki katak o'ngga
  await p.mouse.move(r.tx2, r.ty2); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' });
  await p.waitForTimeout(4000);
  const tgt = (r.tile[0] + 2.5) * r.mx, tgtY = (r.tile[1] + 0.5) * r.mx;
  out.move = await p.evaluate(([id, tx, ty]) => { const u = TB.UI.state.entities.find((e) => e.id === id); return !!u && !u.dead && Math.hypot(u.x - tx, u.y - ty) < 1.5 * TB.TILE; }, [r.id, tgt, tgtY]);
  // 4) bino qo'yish: bosilgan katak
  if (r.bk) {
    // Oyin oqimi: bino navbatda tayyor bo'lishi kerak (UI shunda ui.placing ni o'rnatadi)
    await p.evaluate((k) => { const S = TB.UI.state; const q = S.players[0].queues[TB.E.catOf(k)]; q.list = [k]; q.ready = true; q.progress = 0; TB.UI.ui.selected.clear(); TB.UI.ui.placing = k; }, r.bk);
    await p.mouse.move(r.bsx, r.bsy); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150);
    out.build = await p.evaluate(([k, bx, by]) => TB.UI.state.entities.some((e) => e.owner === 0 && e.t === 'b' && e.kind === k && Math.floor(e.tx ?? e.x / TB.TILE) === bx && Math.floor(e.ty ?? e.y / TB.TILE) === by), [r.bk, r.bx, r.by]);
  } else out.build = 'skip';
  if (!r.bk) out.build = 'skip';
  if (out.build === 'skip') fails.push(`${tag} (bino joyi topilmadi)`);
  out.errs = errs.length;
  const ok = out.click && out.box && out.move && out.build === true && errs.length === 0;
  if (!ok && out.build !== 'skip') fails.push(tag);
  console.log(tag, ok ? 'OK' : 'FAIL', JSON.stringify(out));
  await p.close();
}

const vps = [['kompyuter', { width: 1366, height: 768 }], ['telefon', { width: 412, height: 860 }]];
for (const [name, vp] of vps) for (const relief of [0, 1]) for (const want of [2, 1, 0, -1]) await run(name, vp, relief, want);
await b.close();
if (fails.length) { console.error('XATO:', fails.join(', ')); process.exit(1); }
console.log('OK: tanlash, quti, harakat, bino qo\'yish');
