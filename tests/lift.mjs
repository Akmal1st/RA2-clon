// Balandlik sinovi (Node, Playwright kerak emas).
// 1. Zinapoya xarita: har bir katak markazi o'z darajasida ekranga chiqib, qaytarib tanlanganda
//    aynan o'sha katak chiqadi (oldida baland katak yo'q, hech narsa to'smaydi).
// 2. Tasodifiy xarita: tanlash natijasi, ko'rish nurini qadamma-qadam yurib topilgan natija bilan bir xil.
// Ishlatish: node tests/lift.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
const iso = src.match(/TB\.Iso = \{[\s\S]*?\n\};/);
if (!iso) { console.error('XATO: TB.Iso topilmadi'); process.exit(1); }
globalThis.window = globalThis;
globalThis.TB = {};
new Function(iso[0] + '\n' + readFileSync(new URL('../js/lift.js', import.meta.url), 'utf8'))();
const { Lift } = TB;
const { toScreenLifted, pickTileLifted, surfaceAt, LIFT_PX } = Lift;
const T = 32, W = 12, H = 12, cam = { x: 0, y: 0 }, zoom = 1;

if (LIFT_PX !== 16 || Lift.liftPx(2) !== 32) { console.error('XATO: balandlik birligi'); process.exit(1); }

function roundTrip(height) {
  const heightAt = (i) => height[i];
  let total = 0, bad = [];
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const idx = ty * W + tx, h = height[idx];
    const [sx, sy] = toScreenLifted((tx + 0.5) * T, (ty + 0.5) * T, h);
    const got = pickTileLifted(sx, sy, zoom, cam, W, H, T, heightAt);
    total++;
    if (got !== idx) bad.push({ tile: [tx, ty], h, got });
  }
  return { total, bad };
}

// 1) Zinapoya: orqa tomon baland, old tomon past (to'siq yo'q). Oldin ko'rinadigan
// tepalik to'smaydi, shuning uchun har bir markaz aniq chiqishi kerak.
const stair = new Int8Array(W * H);
for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) stair[ty * W + tx] = Math.max(-1, Math.min(2, 2 - Math.floor((tx + ty) / 4)));
const r1 = roundTrip(stair);
if (r1.bad.length) { console.log(`DIQQAT: zinapoya ${r1.bad.length}/${r1.total}`, JSON.stringify(r1.bad.slice(0, 4))); process.exit(1); }

// 2) Tasodifiy xarita: to'siq bo'lganda ham tanlash birinchi ko'rinadigan yer yuzasini topadi.
// Mustaqil tekshiruv: nur bo'ylab qadam bilan yurib birinchi ko'rinadigan katakni olamiz.
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const levels = [-1, 0, 1, 2];
const rnd2 = new Int8Array(W * H);
for (let i = 0; i < rnd2.length; i++) rnd2[i] = levels[Math.floor(rnd() * 4)];
const firstHit = (sx, sy) => {
  for (let s = 2 * (W + H) * T; s > -2 * T; s -= 0.25) {
    const z = s / 2 - sy, wx = (s + sx) / 2, wy = (s - sx) / 2;
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
    if (rnd2[ty * W + tx] * LIFT_PX >= z) return ty * W + tx;
  }
  return -1;
};
let mism = 0, occluded = 0;
for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
  const idx = ty * W + tx;
  const [sx, sy] = toScreenLifted((tx + 0.5) * T, (ty + 0.5) * T, rnd2[idx]);
  const got = pickTileLifted(sx, sy, zoom, cam, W, H, T, (i) => rnd2[i]);
  const truth = firstHit(sx, sy);
  if (got !== truth) mism++;
  if (truth !== idx) occluded++;
}
if (mism) { console.log(`DIQQAT: tasodifiy xaritada ${mism} ta farq`); process.exit(1); }
// Yer rasmi uchun yuza hisobi tanlash bilan bir xil bo'lishi kerak
let surfMism = 0;
for (let sy = -40; sy < 400; sy += 3) for (let sx = -200; sx < 400; sx += 3) {
  const a = surfaceAt(sx, sy, W, H, T, (i) => rnd2[i], -240, 48).idx;
  const b = pickTileLifted(sx, sy, 1, { x: 0, y: 0 }, W, H, T, (i) => rnd2[i]);
  if (a !== b) surfMism++;
}
if (surfMism) { console.log(`DIQQAT: surfaceAt va pick farqi ${surfMism}`); process.exit(1); }
console.log(`OK: balandlik tanlash — zinapoya ${r1.total}/${r1.total}; tasodifiy xarita: farq 0, to'silgan markazlar ${occluded}`);
