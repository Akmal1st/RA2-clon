import { chromium } from 'playwright';
const b = await chromium.launch();
const errs = [];
for (const [vw, vh, name, mob] of [[1280, 760, 'desk', false], ]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: mob ? 2.6 : 2, isMobile: mob, hasTouch: mob });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/user/RA2-clon/index.html');
  await p.waitForFunction(() => TB.UI && TB.UI.cam);
  await p.click('text=Tezkor jang'); await p.fill('#ng-seed', '4242'); await p.click('text=Boshlash', { noWaitAfter: true });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const S = TB.UI.state, E = TB.E; S.players[0].credits = 99999;
    const hq = S.entities.find(e => e.owner === 0 && e.kind === 'hq');
    const pl = (k) => { for (let r = 2; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && E.canPlace(S, 0, k, hq.tx + dx, hq.ty + dy)) { E.createBuilding(S, 0, k, hq.tx + dx, hq.ty + dy, true); return; } };
    ['power', 'refinery', 'barracks', 'factory', 'radar', 'turret', 'cannon'].forEach(pl);
    for (const k of ['ltank', 'htank', 'arty', 'harvester', 'rifle', 'rocket', 'engineer', 'sniper', 'heli', 'flame']) E.createUnit(S, 0, k, hq.x + 40 + Math.random() * 120, hq.y + 80 + Math.random() * 80);
    for (let i = 0; i < 90; i++) TB.Game.step(S, TB.TICK);
    TB.UI.ui.selected.add(S.entities.find(e => e.kind === 'ltank').id);
    const x = hq.x + 60, y = hq.y - 60;
    S.effects.push({ type: 'exp', x, y, z: 4, t: 0.15, dur: 0.9, r: 26 }, { type: 'fire', x: x + 30, y: y + 20, z: 6, t: 0.2, dur: 0.9, r: 10 }, { type: 'smoke', x: x - 30, y: y + 30, z: 10, t: 0.3, dur: 1.6, r: 8 }, { type: 'scorch', x, y, t: 0, dur: 30, r: 16 });
    S.effects.forEach(f => f.t = Math.max(f.t, 0.1));
    TB.UI.ui.__freeze = true;
  });
  await p.waitForTimeout(150);
  await p.screenshot({ path: `/tmp/tbtest/fx-${name}.png` });
}
console.log(errs.join('\n') || 'no errors');
await b.close();
