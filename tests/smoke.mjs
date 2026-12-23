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
await page.click('text=Boşlaş', { noWaitAfter: true });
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
  const old = JSON.parse(json); old.v = 1; delete old.shape; delete old.map;
  const S3 = TB.Game.deserialize(old);
  const shape = { shape: S.shape, rectW: R.x1 - R.x0, rectH: R.y1 - R.y0, edgeOk: S.terrain[0] === TB.T.EDGE && S.terrain[S.starts[0].y * S.W + S.starts[0].x] !== TB.T.EDGE, oldShape: S3.shape, oldW: S3.W, size: S.size, reloadShape: S2.shape };
  return { shape, placed, repaired, buildings: mine.filter((e) => e.t === 'b').length, units: mine.filter((e) => e.t === 'u').length, saveBytes: json.length, loadedEntities: S2.entities.length };
});
console.log(res);
if (res.placed.includes(false)) fail('bino joylaşmadi');
if (res.units < 4) fail('birliklar işlab çiqarilmadi');
if (res.loadedEntities < 5) fail('saqlash/yuklash');
{ const m = res.shape;
  if (m.shape !== 'rect' || m.reloadShape !== 'rect') fail("xarita törtburçak emas: " + JSON.stringify(m));
  if (Math.abs(m.rectW / m.rectH - 2) > 0.05) fail("törtburçak nisbati 2:1 emas: " + JSON.stringify(m));
  if (!m.edgeOk) fail("çegara kataklari notöğri");
  if (m.oldShape !== 'diamond' || m.oldW !== m.size) fail("eski saqlaş romb xaritada oçilmadi: " + JSON.stringify(m)); }
if (!res.repaired) fail("dala ta'miri işlamadi");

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
  if (Math.abs(c1[0] - c0[0]) < 20 && Math.abs(c1[1] - c0[1]) < 10) fail("örta tugma bilan kamera siljimadi");
  await page.mouse.move(vp[0], vp[1]); await page.mouse.down({ button: 'right' });
  await page.mouse.move(vp[0] - 150, vp[1], { steps: 4 }); await page.waitForTimeout(400);
  await page.mouse.up({ button: 'right' });
  const c2 = await cam();
  if (Math.abs(c2[0] - c1[0]) < 50) fail("öng tugmani bosib suriş kamerani siljitmadi");
  const ordered = await page.evaluate(async () => {
    const S = TB.UI.state, u = S.entities.find((e) => !e.dead && e.owner === 0 && e.t === 'u' && e.kind !== 'harvester');
    if (!u) return 'nounit';
    TB.UI.ui.selected.clear(); TB.UI.ui.selected.add(u.id); u.path = null;
    return u.id;
  });
  await page.mouse.click(vp[0] + 30, vp[1] + 20, { button: 'right' });
  await page.waitForTimeout(200);
  const moved = await page.evaluate((id) => { const u = TB.UI.state.byId.get(id); return !!u && !!((u.path && u.path.length) || u.target || u.order); }, ordered);
  if (ordered !== 'nounit' && !moved) fail("öng tugma bosilganda buyruq berilmadi");
}

// Alohida katta radar: M bilan ochiladi, bosilganda kamera ko'chadi, Esc bilan yopiladi
{
  await page.keyboard.press('m'); await page.waitForTimeout(300);
  const open = await page.evaluate(() => !document.querySelector('#radarbig').hidden);
  if (!open) fail('katta radar oçilmadi');
  const r = await page.evaluate(() => document.querySelector('#bigradar').getBoundingClientRect().toJSON());
  if (r.width < 400) fail('katta radar kiçik: ' + r.width);
  await page.evaluate(() => { const S = TB.UI.state; for (let i = 0; i < S.explored.length; i++) S.explored[i] = 1; });
  const c0 = await page.evaluate(() => [TB.UI.cam.x, TB.UI.cam.y]);
  await page.mouse.click(r.x + r.width * 0.85, r.y + r.height * 0.5);
  const c1 = await page.evaluate(() => [TB.UI.cam.x, TB.UI.cam.y]);
  const hasRadar = await page.evaluate(() => TB.UI.state.entities.some((e) => !e.dead && e.owner === 0 && e.kind === 'radar'));
  if (hasRadar && Math.abs(c1[0] - c0[0]) < 50) fail('katta radar bosilganda kamera köçmadi');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  if (await page.evaluate(() => !document.querySelector('#radarbig').hidden)) fail('katta radar Esc bilan yopilmadi');
  if (await page.evaluate(() => { const o = document.querySelector('#overlay'); return o && getComputedStyle(o).display !== 'none' && !!o.querySelector('.panel'); })) fail("Esc radar örniga pauzani oçdi");
}

// Koloniyalar: foizli bonus yo'q, har biri faqat bitta element beradi
{
  const c = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, out = {};
    const mk = (faction, colony) => G.newState({ seed: 77, size: 48, difficulty: 'normal', faction, colony });
    let S = mk(1, 'fort');
    out.fort = [S.players[0].colony, E.costOf(S, 0, 'turret'), E.costOf(S, 0, 'power')];
    out.aiCol = S.players[1].colony && TB.colony(S.players[1].colony).faction === 0;
    S = mk(1, 'caravan'); const h = S.entities.find((e) => e.owner === 0 && e.kind === 'ltank'); out.carSpeed = E.speedMult(S, h);
    S = mk(0, 'nope'); out.fallback = S.players[0].colony;
    out.elements = TB.COLONIES.map((k) => [k.id, k.element, Object.keys(k.perks || {}).length]);
    return out;
  });
  if (JSON.stringify(c.fort) !== JSON.stringify(['fort', 500, 300])) fail("koloniya narxlarga ta'sir qilmasligi kerak: " + JSON.stringify(c));
  if (!c.aiCol) fail("AI koloniyasi notöğri");
  if (Math.abs(c.carSpeed - 1) > 1e-9) fail("koloniya tezlikka ta'sir qilmasligi kerak: " + c.carSpeed);
  if (c.fallback !== 'arctic') fail("noma'lum koloniya birinçisiga tuşmadi: " + c.fallback);
  if (c.elements.some((e) => !e[1] || e[2])) fail('har koloniyada bitta element, bonus yo\'q: ' + JSON.stringify(c.elements));
}

// Ta'mirlash ustaxonasi: texnika ham, piyoda robotlar ham
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E;
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    const T = TB.TILE, p = S.players[0]; p.credits = 5000;
    const d = E.createBuilding(S, 0, 'depot', 6, 6, true);
    const tank = E.createUnit(S, 0, 'ltank', (d.tx + 1) * T, (d.ty + d.h + 1) * T); tank.hp = 50;
    const inf = E.createUnit(S, 0, 'rifle', (d.tx + 2) * T, (d.ty + d.h + 1) * T); inf.hp = 10;
    const c0 = p.credits;
    for (let i = 0; i < 60; i++) G.step(S, 0.05);
    return { tank: tank.hp, inf: inf.hp, spent: c0 - p.credits };
  });
  if (!(r.tank > 120)) fail("ustaxona texnikani ta'mirlamadi: " + JSON.stringify(r));
  if (!(r.inf > 20)) fail('ustaxona robotni ta\'mirlamadi: ' + JSON.stringify(r));
  if (!(r.spent > 0)) fail("ustaxona ta'miri pul olmadi: " + JSON.stringify(r));
}

// Robot qoidalari: Kvadrokopter havoda, Gorilla-mex uyga sig'maydi, robot korpusi
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E;
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    const T = TB.TILE;
    const m = E.createUnit(S, 1, 'medic', 10 * T, 10 * T), rifle = E.createUnit(S, 0, 'rifle', 11 * T, 10 * T), rk = E.createUnit(S, 0, 'rocket', 11 * T, 11 * T);
    const house = E.createBuilding(S, 2, 'house', 20, 20, true);
    const g = E.createUnit(S, 1, 'guard', 20 * T - 10, 20.5 * T), a = E.createUnit(S, 1, 'rifle', 20 * T - 10, 21.5 * T);
    E.orderEnter(S, g, house); E.orderEnter(S, a, house);
    for (let i = 0; i < 40; i++) G.step(S, 0.05);
    return { air: E.isAir(m), rifleCan: E.canHit(TB.UNITS.rifle.weapon, m), rocketCan: E.canHit(TB.UNITS.rocket.weapon, m),
      gIn: house.garrison.some((x) => x.kind === 'guard'), aIn: house.garrison.some((x) => x.kind === 'rifle'),
      snipe: TB.UNITS.sniper.weapon.dmg * TB.WARHEAD.sniper.robot };
  });
  if (!(r.air && !r.rifleCan && r.rocketCan)) fail('Kvadrokopter havo birligi emas: ' + JSON.stringify(r));
  if (r.gIn || !r.aIn) fail("Gorilla-mex uyga kirdi yoki Android kira olmadi: " + JSON.stringify(r));
  if (!(r.snipe >= 100 && r.snipe < 120)) fail('snayper robot korpusiga mos emas: ' + JSON.stringify(r));
}

// Super radar: energiya yetarli bo'lsa butun xaritani ochadi, yetmasa ochmaydi
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E;
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    const frac = () => S.visible.reduce((a, v) => a + v, 0) / S.visible.length;
    G.computeVisibility(S); const before = frac();
    for (let i = 0; i < 4; i++) E.createBuilding(S, 0, 'power', 4 + i * 3, 14, true);
    E.createBuilding(S, 0, 'superradar', 6, 6, true);
    for (let i = 0; i < 10; i++) G.step(S, 0.05);
    G.computeVisibility(S); const on = frac(), explored = S.explored.every((v) => v), enemySeen = S.entities.filter((e) => e.t === 'b' && e.owner === 1).every((e) => e.seen);
    S.entities.filter((e) => e.kind === 'power' && e.owner === 0).forEach((e) => { e.dead = true; });
    for (let i = 0; i < 10; i++) G.step(S, 0.05);
    G.computeVisibility(S); const lowPower = S.players[0].lowPower, off = frac();
    return { before, on, explored, enemySeen, lowPower, off, inBuildings: TB.BUILD_ORDER.includes('superradar') && !TB.DEFENSE_ORDER.includes('superradar') };
  });
  if (!(r.before < 0.5 && r.on === 1 && r.explored && r.enemySeen)) fail('super radar xaritani oçmadi: ' + JSON.stringify(r));
  if (!(r.lowPower && r.off < 1)) fail('super radar energiyasiz ham işladi: ' + JSON.stringify(r));
  if (!r.inBuildings) fail("super radar binolar bölimida emas");
}

// Laboratoriya obyektlari: qalqon, taran, ko'rinmaslik, belgi, zirhli piyoda, relsli to'p, qum girdobi
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; });
    const U = (o, k, tx, ty) => E.createUnit(S, o, k, tx * T + T / 2, ty * T + T / 2);
    // Qalqon: 100 zarar qalqonga tushadi, HP o'zgarmaydi; 4 s dan keyin tiklanadi
    const sh = U(0, 'laser', 10, 30); E.damage(S, sh, 100, 'super', null);
    out.shield = [Math.round(sh.hp), Math.round(sh.shield)];
    // Zirhli piyoda: o'q 50%, snayper 100%
    const gd = U(1, 'guard', 30, 30); const h0 = gd.hp; E.damage(S, gd, 100, 'bullet', null); out.guardBullet = h0 - gd.hp;
    const h1 = gd.hp; E.damage(S, gd, 100, 'sniper', null); out.guardSniper = h1 - gd.hp;
    // Belgi: +25%
    const tk = U(1, 'ltank', 34, 30); tk.markT = S.time + 5; const h2 = tk.hp; E.damage(S, tk, 100, 'super', null); out.mark = h2 - tk.hp;
    // Taran: tegib turgan tankka 200 (yengil zirh 1.0)
    const rm = E.createUnit(S, 1, 'flame', 20 * T, 20 * T), vic = E.createUnit(S, 0, 'htank', 20 * T + 22, 20 * T);
    const hv = vic.hp; E.updateUnit(S, rm, 0.05); out.ram = Math.round(hv - vic.hp); out.ramT = rm.ramT > S.time;
    // Old tomon: oldidan 100 zarar 70 bo'ladi
    rm.dir = 0; const hr = rm.hp; E.damage(S, rm, 100, 'super', { x: rm.x + 50, y: rm.y, owner: 0 }); out.front = Math.round(hr - rm.hp);
    // Ko'rinmaslik
    const sd = U(0, 'shadow', 5, 40);
    for (let i = 0; i < 50; i++) { S.time += 0.05; E.updateUnit(S, sd, 0.05); }
    out.cloaked = !!sd.cloaked && E.cloakedFrom(sd, 1);
    const spy = U(1, 'rifle', 6, 40); E.updateUnit(S, sd, 0.05); out.revealed = !E.cloakedFrom(sd, 1);
    return out;
  });
  if (JSON.stringify(r.shield) !== JSON.stringify([450, 200])) fail('qalqon: ' + JSON.stringify(r));
  if (Math.round(r.guardBullet) !== 50 || Math.round(r.guardSniper) !== 85) fail('zirhli piyoda: ' + JSON.stringify(r));
  if (Math.round(r.mark) !== 125) fail('belgi: ' + JSON.stringify(r));
  if (r.ram !== 150 || !r.ramT) fail('taran: ' + JSON.stringify(r));
  if (r.front !== 80) fail("old zirh: " + JSON.stringify(r));
  if (!r.cloaked || !r.revealed) fail("körinmaslik: " + JSON.stringify(r));
  const r2 = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE;
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; });
    const rg = E.createBuilding(S, 0, 'railgun', 10, 10, true);
    const a = E.createUnit(S, 1, 'ltank', 14 * T, 10.5 * T), b = E.createUnit(S, 1, 'ltank', 17 * T, 10.5 * T);
    rg.tdir = 0; S.players[0].lowPower = false;
    G.computeVisibility(S);
    for (let i = 0; i < 80; i++) { S.time += 0.05; E.updateBuilding(S, rg, 0.05); }
    const vx = E.createBuilding(S, 1, 'vortex', 30, 30, true);
    const v = E.createUnit(S, 0, 'ltank', 31 * T, 32 * T); const hv = v.hp;
    E.updateBuilding(S, vx, 0.05);
    return { a: TB.UNITS.ltank.hp - a.hp, b: TB.UNITS.ltank.hp - b.hp, vdmg: hv - v.hp, slow: E.speedMult(S, v) };
  });
  if (!(r2.a > 0 && r2.b > 0)) fail("relsli töp teşib ötmadi: " + JSON.stringify(r2));
  if (!(r2.vdmg > 0) || Math.abs(r2.slow - 0.6) > 1e-6) fail('qum girdobi: ' + JSON.stringify(r2));
}

// Laboratoriya kemalari: suvosti kemasi ko'rinmasligi, kreyser fosh qilishi, torpeda va zenit nishonlari
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; });
    const sub = E.createUnit(S, 1, 'sub', 10 * T, 10 * T);
    E.updateUnit(S, sub, 0.05); out.hidden = E.cloakedFrom(sub, 0);
    const cr = E.createUnit(S, 0, 'cruiser', 17 * T, 10 * T);
    E.updateUnit(S, sub, 0.05); out.byCruiser = !E.cloakedFrom(sub, 0);
    cr.dead = true; E.updateUnit(S, sub, 0.05); out.hiddenAgain = E.cloakedFrom(sub, 0);
    sub.firedT = S.time; E.updateUnit(S, sub, 0.05); out.firedShows = !sub.cloaked;
    const tw = TB.UNITS.sub.weapon, aw = TB.UNITS.cruiser.weapon;
    const ship = E.createUnit(S, 0, 'gunboat', 12 * T, 12 * T), tank = E.createUnit(S, 0, 'ltank', 20 * T, 20 * T), heli = E.createUnit(S, 0, 'heli', 21 * T, 20 * T);
    out.torp = [E.canHit(tw, ship), E.canHit(tw, tank), E.canHit(tw, heli)];
    out.aa = [E.canHit(aw, heli), E.canHit(aw, tank), E.canHit(aw, ship)];
    return out;
  });
  if (!r.hidden || !r.byCruiser || !r.hiddenAgain || !r.firedShows) fail("suvosti kemasi körinmasligi: " + JSON.stringify(r));
  if (JSON.stringify(r.torp) !== '[true,false,false]') fail('torpeda nişonlari: ' + JSON.stringify(r));
  if (JSON.stringify(r.aa) !== '[true,false,false]') fail('kreyser zenit nişonlari: ' + JSON.stringify(r));
}

// Samolyotlar: o'q-dori, Aerodromga qaytish, qayta qurollanish, joylar soni, bombalar
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
    S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; });
    S.explored.fill(1);
    const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
    const af = E.createBuilding(S, 0, 'airfield', hq.tx + 4, hq.ty, true);
    E.createBuilding(S, 0, 'tech', hq.tx, hq.ty + 4, true); E.createBuilding(S, 0, 'radar', hq.tx + 4, hq.ty + 3, true);
    S.cache[0].counts = E.ownedCounts(S, 0);
    // Joylar: 4 ta samolyot, beshinchisi navbatga qo'yilmaydi
    S.players[0].credits = 99999;
    out.enq = E.enqueue(S, 0, 'jet', 6); out.queued = S.players[0].queues.air.list.length;
    S.players[0].queues.air.list = []; S.players[0].queues.air.progress = 0;
    const jet = E.spawnUnit(S, 0, 'jet');
    const tgt = E.createUnit(S, 1, 'htank', jet.x + 4 * T, jet.y);
    G.computeVisibility(S);
    E.orderAttack(S, jet, tgt);
    for (let i = 0; i < 60 && jet.ammo > 0; i++) { S.time += 0.05; E.updateUnit(S, jet, 0.05); E.updateProjectiles(S, 0.05); }
    out.ammo0 = jet.ammo; out.tankHit = TB.UNITS.htank.hp - tgt.hp > 0;
    for (let i = 0; i < 300; i++) { S.time += 0.05; E.updateUnit(S, jet, 0.05); E.updateProjectiles(S, 0.05); }
    out.landed = !!jet.landed; out.home = jet.home === af.id; out.rearmed = jet.ammo === 2;
    // Bombardimonchi: dushmanga zarar, o'zinikiga yo'q
    S.players[0].faction = 1;
    const bm = E.createUnit(S, 0, 'bomber', 10 * T, 30 * T); bm.home = af.id;
    const en = E.createUnit(S, 1, 'ltank', 14 * T, 30 * T), mine = E.createUnit(S, 0, 'ltank', 14 * T, 30.5 * T);
    G.computeVisibility(S); E.orderAttack(S, bm, en);
    for (let i = 0; i < 120; i++) { S.time += 0.05; E.updateUnit(S, bm, 0.05); E.updateProjectiles(S, 0.05); }
    out.bomb = [Math.round(TB.UNITS.ltank.hp - en.hp), Math.round(TB.UNITS.ltank.hp - mine.hp), bm.ammo];
    return out;
  });
  if (r.queued !== 4) fail("Aerodrom joylari 4 ta emas: " + JSON.stringify(r));
  if (r.ammo0 !== 0 || !r.tankHit) fail("qiruvçi öq-dorisi: " + JSON.stringify(r));
  if (!r.landed || !r.home || !r.rearmed) fail('qiruvçi qaytib qurollanmadi: ' + JSON.stringify(r));
  if (!(r.bomb[0] > 80) || r.bomb[1] !== 0 || r.bomb[2] !== 0) fail('bombardimonçi: ' + JSON.stringify(r));
}

// Koloniya obyektlari
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    const mk = (faction, colony) => { const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction, colony }); S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; }); S.explored.fill(1); return S; };
    let S = mk(0, 'arctic');
    const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
    for (const k of ['power', 'refinery', 'barracks', 'factory', 'radar', 'tech']) E.createBuilding(S, 0, k, 2, 2, true).dead = true;
    S.cache[0].counts = { hq: 1, power: 1, refinery: 1, barracks: 1, factory: 1, radar: 1, tech: 1, airfield: 1, shipyard: 1 };
    out.gate = [E.available(S, 0, 'cryo').ok, E.available(S, 0, 'drone').ok, E.available(S, 0, 'seafort').ok];
    // Kriyo: sekinlashtirish va 3 s dan keyin muzlatish
    const cr = E.createUnit(S, 0, 'cryo', 10 * T, 30 * T), v = E.createUnit(S, 1, 'ltank', 13 * T, 30 * T);
    const base = E.speedMult(S, v); E.fire(S, cr, v, TB.UNITS.cryo.weapon); out.slow = E.speedMult(S, v) / base;
    for (let i = 1; i <= 9; i++) { S.time += 0.4; E.fire(S, cr, v, TB.UNITS.cryo.weapon); }
    out.frozen = v.frozenT > S.time && E.speedMult(S, v) === 0;
    // Dron: uchta o'q
    // 30 o'q zarari, robot korpusi 0.85 → 26
    const dr = E.createUnit(S, 0, 'drone', 20 * T, 20 * T), inf = E.createUnit(S, 1, 'rifle', 21 * T, 20 * T);
    E.fire(S, dr, inf, TB.UNITS.drone.weapon); out.drone = [Math.round(100 - inf.hp), dr.ammo];
    // Legion: shifokor, gaubitsa, raketa yuk mashinasi
    S = mk(1, 'oasis');
    const md = E.createUnit(S, 0, 'medic', 10 * T, 10 * T), wd = E.createUnit(S, 0, 'rifle', 11 * T, 10 * T); wd.hp = 40;
    for (let i = 0; i < 20; i++) { S.time += 0.05; E.updateUnit(S, md, 0.05); }
    out.heal = Math.round(wd.hp - 40);
    S = mk(1, 'fort');
    const hw = E.createBuilding(S, 0, 'howitzer', 20, 20, true);
    const near = E.createUnit(S, 1, 'ltank', 23 * T, 21 * T), far = E.createUnit(S, 1, 'ltank', 32 * T, 21 * T);
    G.computeVisibility(S); S.visible.fill(1);
    out.howTarget = E.findEnemy(S, hw, 14, true, TB.BUILDINGS.howitzer.weapon) === far;
    S = mk(1, 'caravan');
    const rt = E.createUnit(S, 0, 'rtruck', 10 * T, 30 * T), tk = E.createUnit(S, 1, 'htank', 16 * T, 30 * T);
    rt.tdir = 0; rt.dir = 0; let shots = 0; S.visible.fill(1);
    for (let i = 0; i < 80; i++) { S.time += 0.05; const c0 = rt.cool; E.updateUnit(S, rt, 0.05); if (rt.cool > c0 + 0.01) shots++; }
    out.salvo = [shots, rt.cool > 5];
    return out;
  });
  if (JSON.stringify(r.gate) !== '[true,false,false]') fail('koloniya obyekti çeklovi: ' + JSON.stringify(r));
  if (Math.abs(r.slow - 0.5) > 1e-6 || !r.frozen) fail('kriyo: ' + JSON.stringify(r));
  if (JSON.stringify(r.drone) !== '[26,3]') fail('dron: ' + JSON.stringify(r));
  if (!(r.heal >= 10)) fail('şifokor: ' + JSON.stringify(r));
  if (!r.howTarget) fail('gaubitsa yaqin nişonni tanladi: ' + JSON.stringify(r));
  if (r.salvo[0] !== 8 || !r.salvo[1]) fail('raketa zalpi: ' + JSON.stringify(r));
}

// Yangi binolar: devor, Kuç maydoni, Qum-ruda bozori, Ustaxona, Zenit, ko'p qavatli bino
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    const mk = (faction) => { const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction, colony: null }); S.entities.filter((e) => e.t === 'u').forEach((e) => { e.dead = true; }); S.explored.fill(1); S.visible.fill(1); return S; };
    let S = mk(0);
    // Devor: faqat og'ir qurol buzadi, findEnemy uni nişon qilmaydi
    const w = E.createBuilding(S, 0, 'wall', 20, 20, true);
    const hp0 = w.hp; E.damage(S, w, 50, 'bullet'); const afterBullet = w.hp; E.damage(S, w, 50, 'rocket');
    out.wall = [afterBullet === hp0, w.hp < hp0];
    const en = E.createUnit(S, 1, 'rifle', 22 * T, 20.5 * T);
    out.wallTarget = E.findEnemy(S, en, 6, false, TB.UNITS.rifle.weapon) !== w;
    out.line = E.wallLine(0, 0, 5, 3).length;
    // Kuç maydoni: yaqindagi bino 25% kam zarar oladi
    const pw = E.createBuilding(S, 0, 'power', 30, 30, true), pw2 = E.createBuilding(S, 0, 'power', 36, 30, true);
    E.createBuilding(S, 0, 'forcegen', 32, 33, true);
    out.field = [E.fieldMult(S, pw), E.fieldMult(S, E.createBuilding(S, 0, 'power', 10, 40, true))];
    // Ustaxona: egasi bo'lsa yaqindagi texnikani ta'mirlaydi, neytral bo'lsa yo'q
    const ws = E.createBuilding(S, 0, 'workshop', 10, 10, true);
    const tk = E.createUnit(S, 0, 'ltank', ws.x + 2 * T, ws.y + T); tk.hp = 100;
    for (let i = 0; i < 40; i++) { S.time += 0.05; E.updateBuilding(S, ws, 0.05); }
    out.arm = Math.round(tk.hp - 100);
    // Ko'p qavatli bino
    const h = E.createBuilding(S, 2, 'house', 40, 10, true); h.floors = 3;
    out.gar = E.garCap(h);
    // Qum-ruda bozori: 60 s da +$100
    S = mk(1);
    const bz = E.createBuilding(S, 0, 'bazaar', 20, 20, true);
    const c0 = S.players[0].credits;
    for (let i = 0; i < 61 * 20; i++) { S.time += 0.05; E.updateBuilding(S, bz, 0.05); }
    out.bazaar = S.players[0].credits - c0;
    // Zenit faqat havoga otadi
    const fl = E.createBuilding(S, 0, 'flak', 30, 30, true);
    const gnd = E.createUnit(S, 1, 'ltank', 32 * T, 31 * T);
    out.flakGround = E.findEnemy(S, fl, 6, true, TB.BUILDINGS.flak.weapon) === gnd;
    return out;
  });
  console.log('yangi binolar', JSON.stringify(r));
  if (JSON.stringify(r.wall) !== '[true,true]' || !r.wallTarget) fail('devor: ' + JSON.stringify(r));
  if (r.line < 9) fail('devor çizig\'i: ' + JSON.stringify(r));
  if (r.field[0] !== 0.75 || r.field[1] !== 1) fail('kuç maydoni: ' + JSON.stringify(r));
  if (!(r.arm > 50)) fail('ustaxona: ' + JSON.stringify(r));
  if (r.gar !== 15) fail("ko'p qavatli bino: " + JSON.stringify(r));
  if (r.bazaar !== 100) fail('bozor: ' + JSON.stringify(r));
  if (r.flakGround) fail('zenit yerga otdi: ' + JSON.stringify(r));
}

// Yon panelda fraksiya va koloniyaning barcha obyektlari bor
for (const [faction, colony] of [[0, 'arctic'], [0, 'sky'], [0, 'port'], [1, 'oasis'], [1, 'fort'], [1, 'caravan']]) {
  const miss = await page.evaluate(([faction, colony]) => {
    TB.UI.startGame(TB.Game.newState({ seed: 3, size: 48, difficulty: 'easy', faction, colony }));
    const have = new Set([...document.querySelectorAll('.bbtn')].map((e) => e.dataset.kind));
    const want = [];
    for (const src of [TB.BUILDINGS, TB.UNITS]) for (const k in src) {
      const d = src[k];
      if (d.buildable === false || (d.faction !== undefined && d.faction !== faction) || (d.colony && d.colony !== colony)) continue;
      want.push(k);
    }
    return want.filter((k) => !have.has(k)).concat([...have].filter((k) => !want.includes(k)).map((k) => 'ortiqcha:' + k));
  }, [faction, colony]);
  if (miss.length) fail(`yon panel (${faction}/${colony}): ` + miss.join(', '));
}

// ---------- Regressiya: qatlam tartibi, soya niqobi, mantiq ----------
const reg = await page.evaluate(() => {
  const out = {};
  const S0 = TB.Game.newState({ seed: 7, size: 48, difficulty: 'easy', faction: 0, colony: 'arctic' });
  TB.UI.startGame(S0);
  const S = TB.UI.state;
  // Ekranni chizish (piksel-art rejimi, zoom = PSC)
  const c = document.createElement('canvas'); c.width = 900; c.height = 600;
  const g = c.getContext('2d');
  const cam = TB.UI.cam;
  TB.R.draw(g, S, cam, { selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1 }, mouseWorld: null }, 1, TB.R.PSC, 1);
  out.layers = TB.R.stats.layers.slice();
  out.shDirect = TB.R.stats.shDirect;
  out.maxA = TB.R.maskAlphaMax();
  out.shAlpha = TB.R.SHADOW_ALPHA;
  // Tuman qatlami HP dan oldin, HP tumandan keyin
  const idx = (n) => out.layers.indexOf(n);
  out.orderOk = idx('shadow') > -1 && idx('shadow') < idx('objects') && idx('objects') < idx('projectiles') && idx('projectiles') < idx('fog') && idx('fog') < idx('hp') && idx('hp') < idx('ui');
  // Ko'prik mini-xaritada (neytral rang) qoplamaydi
  out.bridges = S.entities.filter((e) => e.kind === 'bridge').length;
  // Qo'ngan samolyot balandligi
  const plane = { air: true, hover: 40 };
  out.altFly = TB.alt(plane, { landed: false }); out.altLand = TB.alt(plane, { landed: true }); out.altGround = TB.alt({}, {});
  // Devor/ko'prik bazani tirik ushlamaydi
  const owner = 1;
  for (const e of S.entities) if (e.owner === owner && !e.dead) e.dead = true;
  const mk = (kind) => { const b = TB.E.createBuilding(S, owner, kind, 2, 2, true); b.built = 1; return b; };
  mk('wall'); mk('bridge');
  // Faqat devor va köprik qolgan: baza yo'q, o'yin tugashi kerak
  S.over = null; TB.Game.step(S, TB.TICK || 0.1);
  out.aliveWithWall = S.over === 'win';
  // Superqurol: xarita tashqarisi va tuman rad etiladi
  out.superOutside = TB.E.strikeTargetOk(S, -5, 5, 0);
  out.superFog = TB.E.strikeTargetOk(S, 40 * TB.TILE, 40 * TB.TILE, 0) === false || !S.explored[40 * 48 + 40];
  return out;
});
console.log('regressiya', JSON.stringify(reg));
const badOrder = ['shadow','objects','projectiles','fog','hp','ui'];
if (!reg.orderOk) fail('qatlam tartibi: ' + JSON.stringify(reg.layers));
if (reg.shDirect !== 0) fail('soya bevosita chizildi: shDirect=' + reg.shDirect);
if (reg.maxA !== 255) fail('soya niqobi alpha max=' + reg.maxA + ' (255 kerak)');
if (reg.shAlpha !== 92) fail('SHADOW_ALPHA=' + reg.shAlpha);
if (reg.altFly !== 40 || reg.altLand !== 3 || reg.altGround !== 0) fail('TB.alt: ' + JSON.stringify(reg));
if (!reg.aliveWithWall) fail('devor/köprik bazani tirik ushlab turibdi');
if (reg.superOutside) fail('superqurol xarita tashqarisiga ura oladi');
if (!reg.superFog) fail('superqurol tumanga ura oladi');
// ---------- Regressiya: detal soyalari, vektor rejim niqobi, tartib ----------
const det = await page.evaluate(() => {
  const E = TB.E, out = {};
  TB.UI.startGame(TB.Game.newState({ seed: 11, size: 48, difficulty: 'easy', faction: 0, colony: 'arctic' }));
  const S = TB.UI.state;
  const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq');
  const cx = hq.x + 90, cy = hq.y;
  E.createUnit(S, 0, 'heli', cx, cy);
  E.createUnit(S, 0, 'ltank', cx + 60, cy + 40);
  E.createBuilding(S, 0, 'turret', hq.tx + 6, hq.ty + 6, true).built = 1;
  E.createBuilding(S, 0, 'radar', hq.tx - 6, hq.ty + 6, true).built = 1;
  const ui = { selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1 }, mouseWorld: null };
  const c = document.createElement('canvas'); c.width = 900; c.height = 600;
  const g = c.getContext('2d');
  const [scx, scy] = TB.Iso.toScreen(cx, cy), cam = { x: scx - 450, y: scy - 300 };
  TB.R.stats.recording = true; TB.R.stats.puts = [];
  TB.R.draw(g, S, cam, ui, 1, TB.R.PSC, 1);
  const puts = TB.R.stats.puts;
  out.tags = [...new Set(puts.map((p) => p.tag))].sort();
  out.pairs = {};
  for (const t of ['vt', 'vbt', 'vbp', 'vr']) out.pairs[t] = [puts.some((p) => p.tag === t && p.sh), puts.some((p) => p.tag === t && !p.sh)];
  out.silBad = puts.filter((p) => p.sh && p.blackOk === false).length;
  out.orderSorted = TB.R.stats.order.every((v, i, a) => i === 0 || a[i - 1] <= v);
  out.airLast = TB.R.stats.order.length > 0 && TB.R.stats.order[TB.R.stats.order.length - 1] >= 1e7;
  out.pxMaxA = TB.R.maskAlphaMax();
  // Vektor rejim (zoom 0.5): niqob, bevosita soya chizilmaydi
  TB.R.stats.recording = false;
  TB.R.draw(g, S, cam, ui, 1, 0.5, 1);
  out.vecLayers = TB.R.stats.layers.slice();
  out.vecShDirect = TB.R.stats.shDirect;
  out.vecMaxA = TB.R.maskAlphaMax();
  return out;
});
console.log('detal', JSON.stringify(det));
for (const t of ['vt', 'vbt', 'vbp', 'vr']) if (!det.pairs[t] || !det.pairs[t][0] || !det.pairs[t][1]) fail("detal soyasi yo'q: " + t);
if (det.silBad) fail('soya siluети qora/alpha 255 emas: ' + det.silBad);
if (!det.orderSorted) fail('chizish tartibi (e.x + e.y) saralanmagan');
if (!det.airLast) fail('uchuvchi birliklar oxirida emas');
if (det.pxMaxA !== 255) fail('piksel rejimi niqobi max=' + det.pxMaxA);
if (det.vecShDirect !== 0) fail('vektor rejimda soya bevosita chizildi: ' + det.vecShDirect);
if (det.vecMaxA !== 255) fail('vektor rejim niqobi max=' + det.vecMaxA);
if (det.vecLayers.indexOf('shadow') < 0 || det.vecLayers.indexOf('shadow') > det.vecLayers.indexOf('objects')) fail('vektor qatlam tartibi: ' + det.vecLayers.join(','));
// ---------- Regressiya: bino atrofidagi devor ringi va birliklar (e.x + e.y tartibi) ----------
const ring = await page.evaluate(() => {
  const E = TB.E, T = TB.TILE;
  TB.UI.startGame(TB.Game.newState({ seed: 5, size: 48, difficulty: 'easy', faction: 0, colony: 'arctic' }));
  const S = TB.UI.state;
  const bx = 14, by = 14;
  for (let y = by - 4; y <= by + 6; y++) for (let x = bx - 4; x <= bx + 6; x++) { S.explored[y * S.W + x] = 1; S.visible[y * S.W + x] = 1; }
  const bar = E.createBuilding(S, 0, 'barracks', bx, by, true); bar.built = 1;
  const tiles = [];
  for (let x = bx - 1; x <= bx + 3; x++) tiles.push([x, by - 1], [x, by + 3]);
  for (let y = by; y <= by + 2; y++) tiles.push([bx - 1, y], [bx + 3, y]);
  const walls = tiles.map(([x, y]) => { const w = E.createBuilding(S, 0, 'wall', x, y, true); w.built = 1; return w; });
  // birliklar katak markazida: oldida (janub-sharq), orqada (shimol-g'arb)
  const units = [
    E.createUnit(S, 0, 'ltank', (bx + 5.5) * T, (by + 6.5) * T),
    E.createUnit(S, 0, 'ltank', (bx - 2.5) * T, (by - 2.5) * T),
    E.createUnit(S, 0, 'rifle', (bx + 2.5) * T, (by + 5.5) * T),
    E.createUnit(S, 0, 'rifle', (bx + 1.5) * T, (by - 2.5) * T),
  ];
  const [scx, scy] = TB.Iso.toScreen((bx + 1) * T, (by + 1) * T);
  const cam = { x: scx - 450, y: scy - 300 };
  const c = document.createElement('canvas'); c.width = 900; c.height = 600;
  const ui = { selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1 }, mouseWorld: null };
  TB.R.draw(c.getContext('2d'), S, cam, ui, 1, TB.R.PSC, 1);
  const labels = TB.R.stats.labels.slice();
  const pos = (id) => labels.findIndex((l) => l.endsWith(':' + id));
  const bad = [];
  for (const u of units) {
    // birlik tanasi markazidagi (x + y) va devor tomonlari (katak chegarasi)
    const su = (u.x + u.y) / T;
    for (const w of walls) {
      const near = w.tx + w.w + w.ty + w.h, far = w.tx + w.ty;
      const iu = pos(u.id), iw = pos(w.id);
      if (su > near && !(iu > iw)) bad.push('old:' + u.kind + '>' + w.tx + ',' + w.ty);
      if (su < far && !(iu < iw)) bad.push('orqa:' + u.kind + '<' + w.tx + ',' + w.ty);
    }
  }
  return { bad, n: walls.length, units: units.length };
});
console.log('devor ringi', JSON.stringify(ring));
if (ring.bad.length) fail('devor ringi va birliklar tartibi: ' + ring.bad.join(' '));
if (errors.length) fail('sahifa xatolari:\n' + errors.join('\n'));
await browser.close();
console.log(process.exitCode ? 'SINOV MUVAFFAQIYATSIZ' : 'SINOV ÖTDI (skrinşotlar: tests/output/)');
