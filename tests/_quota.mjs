import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file:///home/user/RA2-clon/index.html');
const r = await p.evaluate(() => {
  localStorage.clear();
  const big = 'x'.repeat(1024 * 1024);
  const mk = (n) => ({ time: 1, difficulty: 'normal', size: 64, players: [{ credits: 1 }], blob: big.repeat(n) });
  const a = TB.Storage.save('1', mk(1)), b2 = TB.Storage.save('2', mk(1));
  // filler: fill remaining space
  let i = 0; try { for (; i < 20; i++) localStorage.setItem('temirboron.fill' + i, big.slice(0, 200000)); } catch (e) {}
  const c = TB.Storage.save('3', mk(1));
  return { a, b2, c, freed: TB.Storage.freed, s1: !!TB.Storage.meta('1'), usage: TB.Storage.usage() };
});
console.log(r, errs);
await b.close();
