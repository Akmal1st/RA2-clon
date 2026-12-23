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
  const old = JSON.parse(json); old.v = 1; delete old.shape;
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

// Tuzatishlar regressiyasi: neytral Ustaxona, tuman/superqurol, saqlash, ğalaba sharti, navbat puli
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, T = TB.TILE, out = {};
    // 1. Neytral Ustaxonani muhandis egallaydi, oddiy uy egallanmaydi
    {
      const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
      S.ai.mode = 'off';
      const ws = E.createBuilding(S, 2, 'workshop', 20, 20, true);
      const house = E.createBuilding(S, 2, 'house', 30, 20, true);
      const e1 = E.createUnit(S, 0, 'engineer', ws.x - 10, ws.y);
      const e2 = E.createUnit(S, 0, 'engineer', house.x - 10, house.y);
      E.orderEnter(S, e1, ws); E.orderEnter(S, e2, house);
      for (let i = 0; i < 300 && !ws.dead && ws.owner !== 0; i++) G.step(S, 0.05);
      for (let i = 0; i < 20; i++) G.step(S, 0.05);
      out.workshop = ws.owner;
      out.house = house.owner;
    }
    // 2. Superqurol: tuman ichiga otilmaydi; zarba neytralga teşmaydi; saqlashda zarba qoladi
    {
      const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { if (e.owner === 1) e.dead = true; });
      const b = E.createBuilding(S, 0, 'orbital', 10, 10, true);
      const sw = TB.BUILDINGS.orbital.superweapon;
      b.charge = sw.charge;
      const tx = 24.5 * T, ty = 24.5 * T;
      const house = E.createBuilding(S, 2, 'house', 22, 24, true);
      const hp0 = house.hp;
      out.fogBlocked = !E.fireSuper(S, b, tx, ty) && b.charge === sw.charge;
      S.explored.fill(1); S.visible.fill(1);
      const enemy = E.createUnit(S, 1, 'ltank', tx, ty);
      out.fired = E.fireSuper(S, b, tx, ty) && b.charge === 0;
      const S2 = G.deserialize(JSON.parse(JSON.stringify(G.serialize(S))));
      out.savedStrike = S2.strikes.length === 1;
      S2.visible.fill(1);
      for (let i = 0; i < 120; i++) E.updateStrikes(S2, 0.05);
      out.neutralSafe = house.hp === hp0;
      out.enemyDead = S2.entities.find((e) => e.id === enemy.id).dead;
    }
    // 3. Nafaqat devor/köprik qolsa — baza yöq hisoblanadi
    {
      const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { if (e.owner === 1) e.dead = true; });
      E.createBuilding(S, 1, 'wall', 20, 20, true);
      S.winT = 0; G.step(S, TB.TICK);
      out.wallOnlyWin = S.over;
      const S2 = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
      S2.ai.mode = 'off';
      S2.entities.forEach((e) => { if (e.owner === 0) e.dead = true; });
      E.createBuilding(S2, 0, 'wall', 20, 20, true);
      S2.winT = 0; G.step(S2, TB.TICK);
      out.wallOnlyLoss = S2.over;
    }
    // 4. Talab yo'qolsa to'plangan pul qaytariladi va keyingi birlik oldinga ötadi
    {
      const S = G.newState({ seed: 77, size: 48, difficulty: 'normal', faction: 0 });
      S.ai.mode = 'off'; S.players[0].credits = 1000;
      E.createBuilding(S, 0, 'power', 14, 14, true);
      E.createBuilding(S, 0, 'power', 14, 18, true);
      E.createBuilding(S, 0, 'factory', 18, 14, true);
      G.step(S, TB.TICK);
      const q = S.players[0].queues.vehicle;
      q.list = ['htank', 'ltank']; q.progress = 300;
      const c0 = S.players[0].credits;
      G.step(S, TB.TICK);
      out.refunded = S.players[0].credits >= c0; // 300 qaytdi, shu qadamda ltankga ozgina sarflandi
      out.head = q.list[0];
      for (let i = 0; i < 60 * 30; i++) G.step(S, 0.5 / 30); // 30 s (past kuchda ham yetadi)
      out.ltankBuilt = S.entities.some((e) => !e.dead && e.owner === 0 && e.kind === 'ltank' && e.id > 0) && !q.list.includes('ltank');
      out.htankKept = q.list.includes('htank');
    }
    return out;
  });
  console.log('tuzatishlar', JSON.stringify(r));
  if (r.workshop !== 0) fail('neytral Ustaxona egallanmadi: ' + JSON.stringify(r));
  if (r.house !== 2) fail('fuqaro binosi egallandi: ' + JSON.stringify(r));
  if (!r.fogBlocked || !r.fired || !r.savedStrike || !r.enemyDead) fail('superqurol tekshiruvi/saqlash: ' + JSON.stringify(r));
  if (!r.neutralSafe) fail('superzarba neytralga zarar berdi: ' + JSON.stringify(r));
  if (r.wallOnlyWin !== 'win' || r.wallOnlyLoss !== 'loss') fail('devor/köprik ğalaba shartiga xalaqit berdi: ' + JSON.stringify(r));
  if (!r.refunded || r.head !== 'ltank' || !r.ltankBuilt || !r.htankKept) fail('navbat puli/birligi: ' + JSON.stringify(r));
}

// Render qatlamlari: havo birliklari bino ustida, tuman effektlarni yopadi, HP tuman ustida,
// qo'ngan samolyot balandligi va mini-xaritada ko'prik rangi
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, R = TB.R, T = TB.TILE;
    const cleanUI = () => ({ selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1, inside: false } });
    const render = (S, cam, w = 480, h = 320) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      R.draw(c.getContext('2d'), S, cam, cleanUI(), 1, 1, 1);
      return c;
    };
    const out = {};
    // 1) Uchuvchi birlik (orqada turgan bo'lsa ham) bino ustida chiziladi
    {
      const S = G.newState({ seed: 11, size: 48, difficulty: 'easy', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { e.dead = true; });
      S.effects = []; S.strikes = []; S.projectiles = [];
      S.explored.fill(1); S.visible.fill(1);
      const hq = E.createBuilding(S, 0, 'hq', 20, 20, true);
      E.createUnit(S, 0, 'heli', hq.x - 2, hq.y - 2);
      R.buildTerrain(S);
      const order = [];
      const orig = TB.VX.sprite;
      TB.VX.sprite = function (key, make) {
        if (key.startsWith('vb|hq|')) order.push('bino');
        if (key.startsWith('vh|heli|')) order.push('heli');
        return orig.call(this, key, make);
      };
      const [sx, sy] = TB.Iso.toScreen(hq.x, hq.y);
      try { render(S, { x: sx - 240, y: sy - 160 }); } finally { TB.VX.sprite = orig; }
      out.airAfterBuilding = order.lastIndexOf('heli') > order.lastIndexOf('bino') && order.includes('bino') && order.includes('heli');
    }
    // 2) Tuman snaryad/effektlarni yopadi, lekin HP chizig'ini yopmaydi
    {
      const S = G.newState({ seed: 12, size: 48, difficulty: 'easy', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { e.dead = true; });
      S.effects = []; S.strikes = []; S.projectiles = [];
      S.terrain.fill(TB.T.GRASS); if (S.height) S.height.fill(0); if (S.ramp) S.ramp.fill(0);
      S.explored.fill(0); S.visible.fill(0);
      R.buildTerrain(S);
      const cx = 20 * T, cy = 20 * T;
      const [sx, sy] = TB.Iso.toScreen(cx, cy);
      const cam = { x: sx - 240, y: sy - 160 };
      S.effects.push({ type: 'exp', x: cx, y: cy, z: 0, t: 0.05, dur: 0.35, r: 45 });
      // Ko'rinadigan rejimda effekt yorqin
      S.explored.fill(1); S.visible.fill(1);
      let lit = 0;
      { const c = render(S, cam), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 300) lit++; }
      // Tumanda effekt yopiladi
      S.explored.fill(0); S.visible.fill(0);
      let fogBright = 0;
      { const c = render(S, cam), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) fogBright++; }
      out.fxUnderFog = lit > 20 && fogBright === 0;
      // Tuman ostida ham o'z birlikning HP chizig'i (yashil) ko'rinadi
      S.effects = [];
      const u = E.createUnit(S, 0, 'rifle', cx, cy);
      u.hp = Math.round(TB.UNITS.rifle.hp * 0.8);
      const c = render(S, cam), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let hpGreen = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === 60 && d[i + 1] === 207 && d[i + 2] === 90) hpGreen++;
      out.hpAboveFog = hpGreen > 5;
    }
    // 3) Mini-xaritada ko'prik neytral bino rangi bilan qoplanmaydi
    {
      const S = G.newState({ seed: 13, size: 48, difficulty: 'easy', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { e.dead = true; });
      S.ore.fill(0); S.explored.fill(1); S.visible.fill(1);
      E.createBridge(S, [24 * S.W + 24]);
      S.entities[S.entities.length - 1].seen = true;
      R.buildTerrain(S);
      const c = document.createElement('canvas'); c.width = 480; c.height = 240;
      const g = c.getContext('2d');
      R.drawMinimap(g, S, { x: -1e6, y: -1e6 }, 480, 240, true);
      const MR = R.miniRect(S), kx = 480 / (MR.x1 - MR.x0), ky = 240 / (MR.y1 - MR.y0);
      const px = ((24 + 0.5) * T - (24 + 0.5) * T - MR.x0) * kx;
      const py = (((24 + 0.5) * T + (24 + 0.5) * T) / 2 - MR.y0) * ky;
      const d = g.getImageData(Math.round(px), Math.round(py), 1, 1).data;
      out.bridgeOwn = d[0] === 138 && d[1] === 106 && d[2] === 68;
      out.bridgeColor = [d[0], d[1], d[2]].join(',');
    }
    // 4) Qo'ngan samolyot balandligi yerda (3), uchayotgani havoda (40)
    out.landedAlt = [TB.alt(TB.UNITS.jet), TB.alt(TB.UNITS.jet, { landed: true })];
    // 5) Soyalar alohida qatlamga ajratilgan: asosiy spriteda yarim shaffof soya pikseli yo'q,
    //    soya kanvasi alohida qaytadi va hamma soyalar obyektlardan oldin chiziladi
    {
      const sp = TB.VX.render(TB.VXB.get('power', 5, 0, 1, 0).body, 0, 0, 1, {});
      const d = sp.c.getContext('2d').getImageData(0, 0, sp.c.width, sp.c.height).data;
      let semi = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0 && d[i] < 255) semi++;
      let shPx = 0;
      if (sp.sh) {
        const sd = sp.sh.c.getContext('2d').getImageData(0, 0, sp.sh.c.width, sp.sh.c.height).data;
        for (let i = 3; i < sd.length; i += 4) if (sd[i] > 0) shPx++;
      }
      out.shadowSplit = { semi, hasSh: !!sp.sh, shPx };
      // Chizish tartibi: soya kanvaslari korpus/binolardan oldin
      const S = G.newState({ seed: 14, size: 48, difficulty: 'easy', faction: 0 });
      S.ai.mode = 'off';
      S.entities.forEach((e) => { e.dead = true; });
      S.effects = []; S.strikes = []; S.projectiles = []; S.wells = [];
      S.terrain.fill(TB.T.GRASS); if (S.height) S.height.fill(0); if (S.ramp) S.ramp.fill(0);
      S.ore.fill(0); S.explored.fill(1); S.visible.fill(1);
      R.buildTerrain(S);
      const hq = E.createBuilding(S, 0, 'hq', 20, 20, true);
      E.createUnit(S, 0, 'heli', hq.x - 24, hq.y - 24);
      const origSprite = TB.VX.sprite;
      TB.VX.sprite = function (key, make) {
        const sp = origSprite.call(this, key, make);
        if (sp && sp.c && !sp.c.__tag) {
          const tag = key.startsWith('vb|hq|') ? 'hq' : key.startsWith('vh|heli|') ? 'heli' : null;
          if (tag) {
            sp.c.__tag = tag + '-c';
            if (sp.sh && sp.sh.c) { sp.sh.c.__tag = tag + '-sh'; sp.sh.c.__isShadow = true; }
          }
        }
        return sp;
      };
      const origDI = CanvasRenderingContext2D.prototype.drawImage;
      const order = [];
      // Soyalar bitta niqobga yig'iladi: asosiy kanvasga to'g'ridan-to'g'ri soya chizilmasligi
      // va niqobda ustma-ust tushgan soyalar to'liq qora (alpha 255) bo'lib qolishi tekshiriladi
      const [sx, sy] = TB.Iso.toScreen(hq.x, hq.y);
      const c = document.createElement('canvas'); c.width = 480; c.height = 320;
      const mainCtx = c.getContext('2d');
      const acc = document.createElement('canvas'); acc.width = 480; acc.height = 320;
      const accCtx = acc.getContext('2d');
      let shDirect = 0;
      CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
        if (src && src.__tag) order.push(src.__tag);
        if (src && src.__isShadow) {
          if (this === mainCtx) shDirect++;
          else origDI.call(accCtx, src, ...rest);
        }
        return origDI.call(this, src, ...rest);
      };
      try { R.draw(mainCtx, S, { x: sx - 240, y: sy - 160 }, cleanUI(), 1, 1, 1); }
      finally { CanvasRenderingContext2D.prototype.drawImage = origDI; TB.VX.sprite = origSprite; }
      out.shadowOrder = order;
      const lastSh = Math.max(order.indexOf('hq-sh'), order.indexOf('heli-sh'));
      const firstC = Math.min(order.indexOf('hq-c') >= 0 ? order.indexOf('hq-c') : 999, order.indexOf('heli-c') >= 0 ? order.indexOf('heli-c') : 999);
      out.shadowsGroundLayer = order.includes('hq-sh') && order.includes('heli-sh') && order.includes('hq-c') && order.includes('heli-c') && lastSh < firstC;
      const ad = accCtx.getImageData(0, 0, acc.width, acc.height).data;
      let maxA = 0;
      for (let i = 3; i < ad.length; i += 4) if (ad[i] > maxA) maxA = ad[i];
      out.shadowMask = { shDirect, maxA };
    }
    return out;
  });
  console.log('render qatlamlari', JSON.stringify(r));
  if (!r.airAfterBuilding) fail('havo birligi bino ustida chizilmadi: ' + JSON.stringify(r));
  if (!r.fxUnderFog || !r.hpAboveFog) fail('tuman qatlami: ' + JSON.stringify(r));
  if (!r.bridgeOwn) fail('mini-xaritada ko\'prik rangi: ' + JSON.stringify(r));
  if (r.landedAlt[0] !== 40 || r.landedAlt[1] !== 3) fail('qo\'ngan samolyot balandligi: ' + JSON.stringify(r));
  if (r.shadowSplit.semi !== 0 || !r.shadowSplit.hasSh || r.shadowSplit.shPx < 20) fail('soya alohida qatlamga ajratilmadi: ' + JSON.stringify(r.shadowSplit));
  if (!r.shadowsGroundLayer) fail('soyalar yer qatlamida obyektlardan oldin chizilmadi: ' + JSON.stringify(r.shadowOrder));
  if (r.shadowMask.shDirect !== 0 || r.shadowMask.maxA !== 255) fail('soyalar yagona niqobda birlashtirilmadi (ustma-ust qorayishi): ' + JSON.stringify(r.shadowMask));
}

// Detal soyalari: bino minoralari, radar likopchalari, texnika minoralari va parraklar soyasi
// o'z shakli va balandligiga mos holda yagona niqobga tushishi, asosiy kanvasga to'g'ridan-to'g'ri
// chizilmasligi va obyektlardan oldin qo'yilishi tekshiriladi
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, R = TB.R;
    const cleanUI = () => ({ selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1, inside: false } });
    const S = G.newState({ seed: 33, size: 64, difficulty: 'easy', faction: 0 });
    S.ai.mode = 'off';
    S.entities.length = 0; S.byId.clear();
    S.effects = []; S.strikes = []; S.projectiles = [];
    S.terrain.fill(TB.T.GRASS); if (S.height) S.height.fill(0); if (S.ramp) S.ramp.fill(0);
    S.ore.fill(0); S.explored.fill(1); S.visible.fill(1);
    R.buildTerrain(S);
    const bKinds = Object.keys(TB.BUILDINGS).filter((k) => k !== 'wall' && k !== 'bridge' && TB.VXB.has(k)).filter((k) => {
      const info = TB.VXB.get(k, 5, 0, 1, 0);
      return info && (info.turretM || info.part);
    });
    const uKinds = Object.keys(TB.UNITS).filter((k) => TB.VXM.has(k)).filter((k) => {
      const d = TB.UNITS[k], mdl = TB.VXM.get(k, 0, 0);
      return mdl && (mdl.turret || (d.air && !d.plane));
    });
    bKinds.forEach((k, i) => {
      const b = E.createBuilding(S, 0, k, 10 + (i % 5) * 5, 10 + Math.floor(i / 5) * 5, true);
      b.tdir = i * 0.7;
    });
    uKinds.forEach((k, i) => {
      const d = TB.UNITS[k], u = E.createUnit(S, 0, k, (10 + i * 4) * TB.TILE, (28 + Math.floor(i / 7) * 5) * TB.TILE);
      u.tdir = i * 0.6;
      if (d.air) u.landed = false;
    });
    // Barcha obyektlar ko'rinadigan katta kadr
    const pts = S.entities.map((e) => TB.Iso.toScreen(e.x, e.y));
    const x0 = Math.min(...pts.map((p) => p[0])) - 110, y0 = Math.min(...pts.map((p) => p[1])) - 150;
    const x1 = Math.max(...pts.map((p) => p[0])) + 110, y1 = Math.max(...pts.map((p) => p[1])) + 150;
    const c = document.createElement('canvas'); c.width = Math.ceil(x1 - x0); c.height = Math.ceil(y1 - y0);
    const mainCtx = c.getContext('2d');
    const isDetail = (k) => ['vbt', 'vbp', 'vt', 'vr'].includes(k.split('|')[0]);
    const rec = { sprites: [], shadows: [], direct: 0, order: 0 };
    const origSprite = TB.VX.sprite;
    TB.VX.sprite = function (key, make) {
      const sp = origSprite.call(this, key, make);
      if (sp && sp.c && isDetail(key)) {
        sp.c.__key = key; sp.c.__meta = { ox: sp.ox, oy: sp.oy };
        if (sp.sh && sp.sh.c) {
          sp.sh.c.__key = key + '#sh'; sp.sh.c.__meta = { ox: sp.sh.ox, oy: sp.sh.oy };
          if (sp.sh.c.__px === undefined) {
            const d = sp.sh.c.getContext('2d').getImageData(0, 0, sp.sh.c.width, sp.sh.c.height).data;
            let n = 0, maxA = 0;
            for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) n++; if (d[i] > maxA) maxA = d[i]; }
            sp.sh.c.__px = n; sp.sh.c.__maxA = maxA;
          }
        }
      }
      return sp;
    };
    const origDI = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
      const seq = rec.order++;
      if (src && src.__key) {
        const key = src.__key, meta = src.__meta;
        if (key.endsWith('#sh')) {
          const base = key.slice(0, -3);
          if (mainCtx && this === mainCtx) rec.direct++;
          else if (isDetail(base)) rec.shadows.push({ key: base, at: `${meta.ox + rest[0]},${meta.oy + rest[1]}`, px: src.__px, maxA: src.__maxA, ga: this.globalAlpha, seq });
        } else if (isDetail(key)) rec.sprites.push({ key, at: `${meta.ox + rest[0]},${meta.oy + rest[1]}`, seq });
      }
      return origDI.call(this, src, ...rest);
    };
    try { R.draw(mainCtx, S, { x: x0, y: y0 }, cleanUI(), 1, 1, 1); }
    finally { CanvasRenderingContext2D.prototype.drawImage = origDI; TB.VX.sprite = origSprite; }
    const counts = {};
    for (const p of ['vbt', 'vbp', 'vt', 'vr']) {
      const sp = rec.sprites.filter((r) => r.key.split('|')[0] === p);
      const sh = rec.shadows.filter((r) => r.key.split('|')[0] === p);
      const sig = (list) => list.map((r) => r.key + '@' + r.at).sort().join('|');
      counts[p] = {
        n: sp.length, sh: sh.length,
        anchorOk: sp.length > 0 && sp.length === sh.length && sig(sp) === sig(sh),
        solid: sh.every((r) => r.px > 0 && r.maxA === 255 && r.ga === 1),
        before: Math.max(...sh.map((r) => r.seq)) < Math.min(...sp.map((r) => r.seq)),
      };
    }
    return { counts, direct: rec.direct, bKinds, uKinds, sprites: rec.sprites.length, shadows: rec.shadows.length };
  });
  console.log('detal soyalari', JSON.stringify(r));
  for (const p of ['vbt', 'vbp', 'vt', 'vr']) {
    const q = r.counts[p];
    if (!q.anchorOk) fail(`detal soyasi ${p} mos joyga/obyektga chizilmadi: ` + JSON.stringify(q));
    if (!q.solid) fail(`detal soyasi ${p} niqobda to'liq qora emas: ` + JSON.stringify(q));
    if (!q.before) fail(`detal soyasi ${p} obyektdan keyin chizildi: ` + JSON.stringify(q));
  }
  if (r.direct !== 0) fail('detal soyasi asosiy kanvasga to\'g\'ridan-to\'g\'ri chizildi');
}

// 6) Bino atrofidagi devor ringi va harakatlanuvchi birliklar atrofida
{
  const r = await page.evaluate(() => {
    const G = TB.Game, E = TB.E, R = TB.R, T = TB.TILE;
    const out = {};
    const kinds = Object.keys(TB.BUILDINGS).filter((k) => !['wall', 'bridge'].includes(k) && !TB.BUILDINGS[k].naval);
    const unitKinds = Object.keys(TB.UNITS).filter((k) => !TB.UNITS[k].naval);
    for (const kind of kinds) {
      const S = G.newState({ seed: 21, size: 48, difficulty: 'easy', faction: 0 });
      S.ai.mode = 'off';
      S.entities.length = 0; S.byId.clear();
      S.effects = []; S.strikes = []; S.projectiles = [];
      S.terrain.fill(TB.T.GRASS); if (S.height) S.height.fill(0); if (S.ramp) S.ramp.fill(0);
      S.ore.fill(0); S.explored.fill(1); S.visible.fill(1);
      R.buildTerrain(S);
      const d = TB.BUILDINGS[kind];
      const tx = 14, ty = 14;
      const b = E.createBuilding(S, 0, kind, tx, ty, true);
      let wallCount = 0;
      for (let y = ty - 1; y <= ty + d.h; y++) for (let x = tx - 1; x <= tx + d.w; x++) {
        if (x >= tx && x < tx + d.w && y >= ty && y < ty + d.h) continue;
        E.createBuilding(S, 0, 'wall', x, y, true); wallCount++;
      }
      // Har bir harakatlanuvchi obyekt bino atrofiga alohida joyga qo'yiladi (ustma-ust emas)
      const cx = tx + d.w / 2, cy = ty + d.h / 2, rad = Math.max(3, Math.max(d.w, d.h) / 2 + 2.2);
      unitKinds.forEach((uk, k) => {
        const a = (k / unitKinds.length) * Math.PI * 2;
        E.createUnit(S, 0, uk, (cx + Math.cos(a) * rad) * T, (cy + Math.sin(a) * rad) * T);
      });
      const walls = S.entities.filter((e) => e.kind === 'wall');
      const sums = walls.map((w) => w.x + w.y);
      const c = b.x + b.y;
      out[kind] = { wantWalls: wallCount, gotWalls: walls.length, wantUnits: unitKinds.length,
        gotUnits: S.entities.filter((e) => e.t === 'u').length,
        minWallSum: Math.min(...sums), maxWallSum: Math.max(...sums), bSum: c };
    }
    return out;
  });
  for (const k of Object.keys(r)) {
    if (r[k].gotWalls !== r[k].wantWalls) fail('bino ' + k + ' atrofidagi devor ringi: ' + JSON.stringify(r[k]));
    if (r[k].gotUnits !== r[k].wantUnits) fail('bino ' + k + ' atrofidagi birliklar: ' + JSON.stringify(r[k]));
    // Qatlam tartibi: yonga/g'arigolda walllar bino qatlamiga oldin (sum kichikroq),
    // ston/yong'da walllar keyin (sum kattaroq)
    if (!(r[k].minWallSum < r[k].bSum && r[k].maxWallSum > r[k].bSum)) fail("bino " + k + " atrofidagi ring qatlam tartibi noto'g'ri: " + JSON.stringify(r[k]));
  }
}

if (errors.length) fail('sahifa xatolari:\n' + errors.join('\n'));
await browser.close();
console.log(process.exitCode ? 'SINOV MUVAFFAQIYATSIZ' : 'SINOV ÖTDI (skrinşotlar: tests/output/)');
