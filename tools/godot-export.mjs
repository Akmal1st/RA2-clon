// JS o'yindan Godot versiyasi uchun ma'lumot eksporti:
//   godot/data/config.json    — balans (binolar, birliklar, fraksiyalar...)
//   godot/data/atlas*.png, sprites.json — voksel modellardan render qilingan sprite'lar
//   godot/tests/golden.json   — xarita, joylashuv va yo'l topish etalonlari (tests/run_tests.gd solishtiradi)
import { chromium } from 'playwright';
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'godot/';
// Qismlar: node tools/godot-export.mjs [config] [golden] [duels] [campaign] [sounds] [ui] [sprites] (standart: hammasi). Bir-biriga bog'liq emas, parallel ishlatsa bo'ladi.
const parts = process.argv.slice(2), want = (k) => !parts.length || parts.includes(k);
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await p.goto('file://' + root + 'index.html');
await p.waitForFunction(() => window.TB && TB.UI && TB.VXB);

if (want('config')) {
const config = await p.evaluate(() => {
  const o = {};
  for (const k of ['VERSION', 'FACTIONS', 'COLONIES', 'NEUTRAL', 'WARHEAD', 'BUILDINGS', 'UNITS', 'BUILD_ORDER', 'DEFENSE_ORDER',
    'PRODUCER', 'CATS', 'DIFFICULTY', 'MAP_SIZES', 'PASSABLE', 'BUILDABLE']) o[k] = TB[k];
  return o;
});
writeFileSync(out + 'data/config.json', JSON.stringify(config, null, 1));
}

if (want('golden')) {
const golden = await p.evaluate(() => {
  const h = (a) => { let r = 7; for (let i = 0; i < a.length; i++) r = (r * 31 + a[i] + 5) % 2147483647; return r; };
  const maps = [];
  for (const [seed, size] of [[1, 48], [2, 48], [12345, 64], [777, 64], [424242, 64], [5, 80], [99999, 80]]) {
    const S = TB.Game.newState({ seed, size, difficulty: 'normal', faction: 0 });
    const R = TB.U.rng(seed + 5), paths = [];
    const free = []; for (let i = 0; i < S.W * S.H; i++) if (TB.Path.passable(S, i, 'land')) free.push(i);
    for (let k = 0; k < 40; k++) {
      const a = free[Math.floor(R() * free.length)], c = free[Math.floor(R() * free.length)];
      const f = TB.Path.find(S, a % S.W, (a / S.W) | 0, c % S.W, (c / S.W) | 0, S.W * S.H, 'land', { wide: k % 2 === 1 });
      paths.push([a, c, f ? f.length : -1, f ? h(f) : 0]);
    }
    maps.push({ seed, size, W: S.W, H: S.H, starts: S.starts, rect: S.rect, terrain: h(S.terrain), ore: h(S.ore), height: h(S.height), ramp: h(S.ramp),
      wells: S.wells, bridges: S.bridgeSpots.map((x) => x.tiles),
      ents: S.entities.map((e) => [e.kind, e.owner, e.x, e.y, e.floors || 1]), paths });
  }
  const R = TB.U.rng(42);
  return { rng: Array.from({ length: 20 }, () => R()), hash: [[1, 2, 3], [100, 50, 0], [3000, 1500, 3], [7, 9, 85]].map((a) => [...a, TB.U.hash(...a)]), maps };
});
writeFileSync(out + 'tests/golden.json', JSON.stringify(golden));
}

if (want('campaign')) {
const c = await p.evaluate(() => ({
  data: { CHAPTERS: TB.Campaign.CHAPTERS, MISSIONS: TB.Campaign.MISSIONS },
  golden: TB.Campaign.MISSIONS.map((m) => ({ id: m.id, ents: TB.Game.newMission(m, 'normal').entities.map((e) => [e.kind, e.owner, e.x, e.y, e.floors || 1, e.tag || '']) })),
}));
writeFileSync(out + 'data/campaign.json', JSON.stringify(c.data, null, 1));
writeFileSync(out + 'tests/missions.json', JSON.stringify(c.golden));
}
if (want('sounds')) {
// js/audio.js dagi sintez kodi OfflineAudioContext ichida ishlatiladi: ovozlar JS bilan bir xil. Balandlik 0.6 (JS standarti).
const { readFileSync, mkdirSync } = await import('node:fs');
const src = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
const DUR = { mg: 0.12, shell: 0.3, rocket: 0.45, arty: 0.5, boom: 0.75, bigboom: 1.45, laser: 0.3, flame: 0.3, click: 0.1, select: 0.16, move: 0.19,
  attack: 0.22, ready: 0.5, place: 0.35, alert: 0.68, error: 0.2, cash: 0.09, win: 1.0, lose: 1.3 };
const wavs = await p.evaluate(async ([src, DUR]) => {
  const SR = 22050, STEP = 0.26, LOOP = 32, res = {};
  const render = async (dur, use) => {
    const ctx = new OfflineAudioContext(1, Math.ceil(dur * SR), SR);
    let now = 0, tick = null;
    Object.defineProperty(ctx, 'currentTime', { get: () => now });
    const tb = {};
    new Function('window', 'TB', 'setInterval', src)({ AudioContext: function () { return ctx; } }, tb, (f) => { tick = f; return 1; });
    tb.Audio.init();
    use(tb.Audio, (t) => { now = t; tick(); });
    return (await ctx.startRendering()).getChannelData(0);
  };
  const pcm = (a) => Array.from(a, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767));
  for (const k in DUR) res[k] = pcm(await render(DUR[k], (A) => A.play(k)));
  // Musiqa: ikki aylanma yozilib, ikkinchisi olinadi (halqa ulanishi sezilmasin)
  const L = Math.round(STEP * LOOP * SR);
  const m = await render(STEP * LOOP * 2, (A, at) => { A.startMusic(); for (let i = 0; i < LOOP * 2; i++) at(i * STEP); });
  res.music = pcm(m.slice(L, L * 2));
  return res;
}, [src, DUR]);
mkdirSync(out + 'data/sounds', { recursive: true });
for (const k in wavs) {
  const d = Int16Array.from(wavs[k]), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.byteLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(22050, 24); h.writeUInt32LE(44100, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.byteLength, 40);
  writeFileSync(out + `data/sounds/${k}.wav`, Buffer.concat([h, Buffer.from(d.buffer)]));
  console.log(k, 'cho\'qqi', (d.reduce((a, v) => Math.max(a, Math.abs(v)), 0) / 32767).toFixed(2));
}
}
if (want('duels')) {
// Teng narxli duellar ($6000): 3 xarita x 4 takror, o'rtacha (A qoldig'i - B qoldig'i) / 6000. tests/balance.mjs dagi usul.
const DUELS = [['htank', 'htank'], ['laser', 'htank'], ['flame', 'htank'], ['laser', 'flame'], ['cryo', 'htank'], ['rtruck', 'arty'], ['heli', 'ltank'],
  ['guard', 'rifle'], ['guard', 'sniper'], ['guard', 'rocket'], ['grenad', 'rifle'], ['ltank', 'htank'], ['rocket', 'ltank'], ['scout', 'rifle']];
const rows = await p.evaluate((DUELS) => DUELS.map(([a, b]) => {
  let sum = 0; const N = 12;
  for (let n = 0; n < N; n++) {
    const S = TB.Game.newState({ seed: 1 + n % 3, size: 64, difficulty: 'normal', faction: TB.UNITS[a].faction ?? 0 });
    S.entities.forEach((e) => { if (e.t === 'u' || e.kind !== 'hq') e.dead = true; else e.hp = 1e9; });
    let cx = 0, cy = 0;
    for (let y = 8; y < S.H - 8 && !cx; y++) for (let x = 8; x < S.W - 20 && !cx; x++) {
      let ok = true; for (let yy = -3; yy <= 3 && ok; yy++) for (let xx = -2; xx <= 14 && ok; xx++) { const i = (y + yy) * S.W + x + xx; if (!TB.PASSABLE[S.terrain[i]] || S.bld[i]) ok = false; }
      if (ok) { cx = x; cy = y; }
    }
    const T = TB.TILE, mk = (k, o, x0) => Array.from({ length: Math.max(1, Math.round(6000 / TB.UNITS[k].cost)) }, (_, i) => TB.E.createUnit(S, o, k, (x0 + (i % 3) * 0.8) * T, (cy - 2 + Math.floor(i / 3) * 0.8) * T));
    const A = mk(a, 0, cx), B = mk(b, 1, cx + 11);
    S.explored.fill(1); S.visible.fill(1);
    const go = (u) => TB.E.orderMove(S, u, (u.owner ? cx : cx + 12) * T, cy * T, true);
    A.forEach(go); B.forEach(go);
    for (let t = 0; t < 180; t += 0.05) {
      for (const e of S.entities) if (!e.dead && e.t === 'u') TB.E.updateUnit(S, e, 0.05);
      TB.E.separate(S); TB.E.updateProjectiles(S, 0.05); S.time += 0.05;
      for (const u of [...A, ...B]) if (!u.dead && u.order.type === 'idle') go(u);
      if (A.every((u) => u.dead) || B.every((u) => u.dead)) break;
    }
    const left = (arr) => arr.filter((u) => !u.dead).reduce((s, u) => s + TB.UNITS[u.kind].cost * u.hp / TB.UNITS[u.kind].hp, 0);
    sum += (left(A) - left(B)) / 6000;
  }
  return [a, b, sum / N];
}), DUELS);
writeFileSync(out + 'tests/duels.json', JSON.stringify(rows));
}
if (want('ui')) {
const ui = await p.evaluate(async () => {
  const im = new Image(); im.src = TB.FX_ATLAS.src; await im.decode();
  const fx = document.createElement('canvas'); fx.width = im.naturalWidth; fx.height = im.naturalHeight;
  fx.getContext('2d').drawImage(im, 0, 0); TB.PX.quantize(fx, { cut: 70, noShadow: true });
  // Ikonkalar: ustun — obyekt, qator — fraksiya
  const kinds = [...TB.BUILD_ORDER, ...TB.DEFENSE_ORDER, ...Object.keys(TB.UNITS)];
  const ic = document.createElement('canvas'); ic.width = kinds.length * 64; ic.height = 96;
  for (let f = 0; f < 2; f++) { TB.setFactions(f); kinds.forEach((k, i) => ic.getContext('2d').drawImage(TB.R.icon(k, 0), i * 64, f * 48)); }
  const a = TB.FX_ATLAS;
  return { fx: fx.toDataURL().slice(22), ic: ic.toDataURL().slice(22), meta: { icons: kinds, fx: { cell: a.cell, cols: a.cols, groups: a.groups } } };
});
writeFileSync(out + 'data/fx.png', Buffer.from(ui.fx, 'base64'));
writeFileSync(out + 'data/icons.png', Buffer.from(ui.ic, 'base64'));
writeFileSync(out + 'data/ui.json', JSON.stringify(ui.meta));
}
if (want('sprites')) {
await p.addScriptTag({ path: root + 'tools/godot-models.js' });
const res = await p.evaluate(() => {
  const SZ = 2048, PAD = 2, VX = TB.VX, TAU = Math.PI * 2;
  const uniq = new Map(), imgs = [], sprites = {}, models = {};
  // Bir xil rasmlar bir marta saqlanadi; bo'sh chetlari kesiladi
  function add(c, ox, oy) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height), a = new Uint32Array(d.data.buffer);
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[y * c.width + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    let h1 = 17, h2 = 91;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = a[y * c.width + x]; h1 = Math.imul(h1 ^ v, 16777619); h2 = Math.imul(h2 + v, 1540483477) ^ (h2 >>> 13); }
    const key = [w, h, h1, h2].join();
    let id = uniq.get(key);
    if (id === undefined) { id = imgs.length; uniq.set(key, id); imgs.push({ id, w, h, data: d, x0, y0 }); }
    return [id, ox - x0, oy - y0];
  }
  const put = (key, sp) => { sprites[key] = [add(sp.c, sp.ox, sp.oy), sp.sh ? add(sp.sh.c, sp.sh.ox, sp.sh.oy) : null]; };
  for (const [kind, d] of Object.entries(TB.UNITS)) {
    const lifts = d.plane ? [[1, TB.alt(d)], [0, 3]] : [[1, TB.alt(d)]];
    if (d.infantry) {
      for (let t = 0; t < 2; t++) for (let q = 0; q < 16; q++) for (let pose = 0; pose < 6; pose++)
        put(['i', kind, t, q, pose].join('|'), VX.render(TB.VXM.inf(kind, pose), q / 16 * TAU, t, 1, { scale: 0.475, lift: pose === 5 ? 0 : TB.alt(d) }));
      continue;
    }
    const frames = d.air || d.naval ? 1 : 3, cargos = d.capacity ? 5 : 1;
    const m0 = TB.VXM.get(kind, 0, 0);
    models[kind] = { frames, turret: m0.turret ? m0.pivot : null };
    for (const [fly, lift] of lifts) for (let t = 0; t < 2; t++) for (let q = 0; q < VX.QN; q++) {
      const a = q / VX.QN * TAU;
      for (let f = 0; f < frames; f++) for (let c = 0; c < cargos; c++) put(['u', kind, t, q, f, c, fly].join('|'), VX.render(TB.VXM.get(kind, f, c).hull, a, t, 1, { lift }));
      if (m0.turret) put(['ut', kind, t, q, fly].join('|'), VX.render(m0.turret, a, t, 1, { lift: lift + m0.pivot[2] }));
    }
  }
  for (let f = 0; f < 4; f++) put('rotor|' + f, VX.render(TB.VXM.rotor(f), 0, 2, 1, { lift: 50.5 }));
  const kinds = Object.keys(TB.BUILDINGS).filter((k) => k !== 'bridge' && k !== 'wall').concat(GODOT_KINDS, ['house2', 'house3'], Array.from({ length: 16 }, (_, i) => 'wall' + i));
  for (const kind of kinds) {
    if (!TB.VXB.has(kind)) throw new Error('model yo\'q: ' + kind);
    const d = TB.BUILDINGS[kind] || TB.BUILDINGS[kind.replace(/\d+$/, '')] || {};
    const neutral = /^(house|workshop|derrick|watchtower)/.test(kind);
    for (let t = 0; t < (neutral ? 3 : 2); t++) {
      for (let on = 0; on < 2; on++) {
        for (let st = 0; st < 5; st++) put(['b', kind, t, st, 0, on, 0].join('|'), VX.render(TB.VXB.get(kind, st, 0, on, 0).body, 0, t, 1, {}));
        for (let dm = 0; dm < 3; dm++) for (let ck = 0; ck < (d.superweapon ? 3 : 1); ck++)
          put(['b', kind, t, 5, dm, on, ck].join('|'), VX.render(TB.VXB.get(kind, 5, dm, on, [0, 0.6, 1][ck]).body, 0, t, 1, { dark: dm === 2 ? 0.8 : dm ? 0.35 : 0 }));
      }
      const info = TB.VXB.get(kind, 5, 0, 0, 0);
      models[kind] = { turret: info.turretM ? info.pivot : null, part: info.part ? info.part.pivot : null };
      if (info.turretM) for (let q = 0; q < VX.QN; q++) put(['bt', kind, t, q].join('|'), VX.render(info.turretM, q / VX.QN * TAU, t, 1, { lift: info.pivot[2] }));
      if (info.part) for (let f = 0; f < 16; f++) put(['bp', kind, t, f].join('|'), VX.render(TB.VXB.part(info.part.kind, f), 0, t, 1, { lift: info.part.pivot[2] }));
    }
  }
  for (let v = 0; v < 4; v++) for (let s = 6; s <= 10; s++) put(`tree|${v}|${s}`, VX.render(TB.VXM.nature('tree', v), 0, 2, 1, { scale: s / 8 * 0.95 }));
  for (let v = 0; v < 6; v++) for (let s = 3; s <= 6; s++) put(`rock|${v}|${s}`, VX.render(TB.VXM.nature('rock', v), TB.U.hash(v, 1, 9) * 6, 2, 1, { scale: s / 4 }));
  for (let n = 1; n <= 5; n++) for (let v = 0; v < 6; v++) put(`ore|${n}|${v}`, VX.render(TB.VXM.nature('ore', n * 2 + 1, v), 0, 2, 1));
  for (let f = 0; f < 16; f++) put('well|' + f, VX.render(TB.VXB.part('minerig', f), 0, 2, 1, { scale: 1 }));

  // Balandlik bo'yicha tokchali joylash
  const order = imgs.slice().sort((a, b2) => b2.h - a.h || b2.w - a.w);
  const pages = []; let g = null, x = 0, y = 0, row = 0;
  const page = () => { const c = document.createElement('canvas'); c.width = c.height = SZ; g = c.getContext('2d'); pages.push(c); x = y = PAD; row = 0; };
  page();
  const tmp = document.createElement('canvas'), tg = tmp.getContext('2d');
  for (const im of order) {
    if (x + im.w + PAD > SZ) { x = PAD; y += row + PAD; row = 0; }
    if (y + im.h + PAD > SZ) page();
    tmp.width = im.w; tmp.height = im.h; tg.putImageData(im.data, -im.x0, -im.y0);
    g.drawImage(tmp, x, y);
    im.r = [pages.length - 1, x, y, im.w, im.h]; x += im.w + PAD; row = Math.max(row, im.h);
  }
  return { rects: imgs.map((i) => i.r), sprites, models, pages: pages.map((c) => c.toDataURL('image/png').slice(22)) };
});
for (const f of readdirSync(out + 'data')) if (/^atlas\d+\.png$/.test(f)) unlinkSync(out + 'data/' + f);
res.pages.forEach((d, i) => writeFileSync(`${out}data/atlas${i}.png`, Buffer.from(d, 'base64')));
writeFileSync(out + 'data/sprites.json', JSON.stringify({ pages: res.pages.length, rects: res.rects, sprites: res.sprites, models: res.models }));
console.log(`${Object.keys(res.sprites).length} sprite, ${res.rects.length} noyob rasm, ${res.pages.length} atlas`);
}
await b.close();
