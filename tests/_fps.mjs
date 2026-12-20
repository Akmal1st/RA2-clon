import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
for (const [vw, vh, label] of [[412, 915, 'telefon'], [1366, 768, 'kompyuter']]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh } });
  await p.goto('file:///home/user/RA2-clon/index.html');
  await p.evaluate(() => localStorage.setItem('temirboron.settings', JSON.stringify({ volume: 0, music: false, gfx: 'realistic', gfxV: 4, quality: 'high', scroll: 1, bright: 1 })));
  await p.reload();
  await p.waitForFunction(() => TB.R3.ready || TB.R3.failed, null, { timeout: 60000 });
  await p.click('text=Tezkor jang'); await p.fill('#ng-seed', '4242'); await p.click('text=Boshlash', { noWaitAfter: true });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const S = TB.UI.state; for (let i = 0; i < 30 * 60; i++) TB.Game.step(S, TB.TICK); S.explored.fill(1); });
  const res = {};
  for (const [gfx, q] of [['realistic', 'high'], ['realistic', 'low'], ['sketch', 'mid'], ['3d', 'mid'], ['real', 'mid'], ['pixel', 'mid']]) {
    await p.evaluate(([g, q]) => { const s = JSON.parse(localStorage['temirboron.settings']); s.gfx = g; s.quality = q; localStorage['temirboron.settings'] = JSON.stringify(s); TB.UI.settings && Object.assign(TB.UI.settings, s); }, [gfx, q]);
    await p.waitForTimeout(4000);
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else r(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
    res[gfx + '/' + q] = fps.toFixed(1);
  }
  console.log(label, res);
  await p.close();
}
await b.close();
