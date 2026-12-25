// Bino modellariga harbiy jihoz: tomda shamollatkich, quvur, bak, sensor machtasi va antenna, maydonchada bochka va yashiklar.
// Joylar butun modelning tekis yuzalaridan bir marta tanlanadi; shikastlangan binoda yuzasi buzilgan joydagi jihoz yo'qoladi.
'use strict';
module.exports = (TB) => {
  const VX = TB.VX, M = VX.M, H = (a, b, c) => TB.U.hash(a, b, c), plans = new Map(), UP = 12;
  // mayda vokselli modelda (m.k) ham hisob dunyo birligida yuradi
  const K = (m) => m.k || 1, at = (m, x, y, z) => m.get(Math.floor((x + 0.5) / K(m)), Math.floor((y + 0.5) / K(m)), Math.floor((z + 0.5) / K(m)));
  const grow = (m) => { const n = VX.model(m.sx * K(m), m.sy * K(m), m.sz * K(m) + UP); n.v.set(m.v); n.ant = []; return n; };
  const topOf = (m, x, y) => { for (let z = Math.floor(m.sz * K(m)) - 1; z >= 0; z--) if (at(m, x, y, z)) return z + 1; return 0; };
  // [uzunlik, en, chizish(m, x, y, z)]: x, y — markazga nisbatan o'rta nuqta
  const ROOF = [
    [6, 6, (m, x, y, z) => { m.box(x - 3, x + 3, y - 3, y + 3, z, z + 3, M.steel); m.paint(x - 2, x + 2, y - 2, y + 2, z + 2, z + 3, M.dark); m.box(x - 0.5, x + 0.5, y - 2, y + 2, z + 2, z + 3, M.steel); }],
    [10, 4, (m, x, y, z) => { m.cylX(x - 5, x + 5, y, z + 1.6, 1.6, M.steel); for (const d of [-3, 2]) m.box(x + d, x + d + 1, y - 2, y + 2, z, z + 3.4, M.dark); }],
    [5, 5, (m, x, y, z) => { m.cylZ(x, y, 0.8, z, z + 6, M.steel); m.box(x - 1.5, x + 1.5, y - 2.5, y + 2.5, z + 6, z + 9, M.dark); m.paint(x + 0.5, x + 1.5, y - 2, y + 2, z + 7, z + 8, M.lightB, (a, b) => Math.floor(b + 40) % 2 === 0); m.cylZ(x, y, 1.5, z + 9, z + 10, M.steel); m.ant.push([x - 2, y + 2, z, 13]); }],
    [6, 5, (m, x, y, z) => { m.cylZ(x, y, 2.6, z, z + 5, M.olive); m.cylZ(x, y, 2.7, z + 2, z + 3, M.dark); m.cylZ(x, y, 1, z + 5, z + 6, M.steel); }],
    [7, 5, (m, x, y, z) => { m.box(x - 3, x + 3, y - 2, y + 2, z, z + 2, M.olive); m.box(x - 1, x, y - 2, y + 2, z + 1, z + 2.4, M.dark); m.ant.push([x + 2, y, z + 2, 9]); }],
  ];
  ROOF.push(
    [8, 6, (m, x, y, z) => { m.box(x - 4, x + 4, y - 3, y + 3, z, z + 1, M.steel); m.box(x - 3.5, x + 3.5, y - 2.5, y + 2.5, z + 1, z + 1.5, M.water); for (const d of [-1.2, 1.1]) m.box(x + d, x + d + 0.5, y - 2.5, y + 2.5, z + 1, z + 1.7, M.steel); m.box(x - 3.5, x + 3.5, y - 0.2, y + 0.3, z + 1, z + 1.7, M.steel); }],   // quyosh paneli
    [7, 7, (m, x, y, z) => { m.box(x - 3.5, x + 3.5, y - 3.5, y + 3.5, z, z + 2.5, M.white); m.cylZ(x, y, 2.8, z + 2.5, z + 3, M.dark); for (const a of [0, 1.05, 2.1]) m.rod(x - Math.cos(a) * 2.4, y - Math.sin(a) * 2.4, z + 3, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, z + 3, 0.5, M.steel); m.paint(x + 3, x + 3.6, y - 3, y + 3, z + 0.5, z + 2, M.dark, (a, b) => Math.floor(b * 1.4 + 40) % 2 === 0); }],   // ventilyator
    [9, 3, (m, x, y, z) => { for (const d of [-1, 0.6]) m.cylX(x - 4.5, x + 4.5, y + d, z + 1, 0.6, d < 0 ? M.rust : M.steel); for (const d of [-3, 0, 3]) m.box(x + d - 0.4, x + d + 0.4, y - 1.6, y + 1.4, z, z + 1.2, M.dark); m.cylZ(x + 3.6, y - 1, 0.6, z + 1, z + 3.4, M.rust); }],
    [4, 4, (m, x, y, z) => { m.cylZ(x, y, 1.6, z, z + 1, M.steel); m.cylZ(x, y, 0.8, z + 1, z + 3, M.steel); m.cylZ(x, y, 1.8, z + 3, z + 4, M.dark); }]);
  const YARD = [
    [6, 6, (m, x, y, z) => { for (const [a, b, c] of [[-1.7, -1.7, M.rust], [1.7, -1.5, M.olive], [-1.5, 1.8, M.olive]]) { m.cylZ(x + a, y + b, 1.6, z, z + 4, c); m.cylZ(x + a, y + b, 0.8, z + 3, z + 4, M.dark); } }],
    [6, 6, (m, x, y, z) => { m.box(x - 3, x + 1, y - 3, y + 2, z, z + 3, M.olive); m.box(x - 2, x + 1, y - 2, y + 1, z + 3, z + 5, M.wood); m.box(x + 1, x + 3, y, y + 3, z, z + 2, M.steel); }],
    [6, 5, (m, x, y, z) => { m.box(x - 3, x + 3, y - 2.5, y + 2.5, z, z + 0.8, M.wood); for (const [a, b] of [[-1.6, -1], [1, -1], [-0.4, 1]]) { m.box(x + a - 1.1, x + a + 1.1, y + b - 1, y + b + 1, z + 0.8, z + 2.8, M.khaki); m.box(x + a - 0.2, x + a + 0.2, y + b - 1, y + b + 1, z + 0.8, z + 3, M.dark); } }],
    [5, 5, (m, x, y, z) => { m.cylY(x, z + 2, 2, y - 1.6, y - 1.1, M.wood); m.cylY(x, z + 2, 2, y + 1.1, y + 1.6, M.wood); m.cylY(x, z + 2, 1.4, y - 1.1, y + 1.1, M.dark); }],
  ];
  function plan(kind, src) {
    if (plans.has(kind)) return plans.get(kind);
    const seed = [...kind].reduce((a, c) => a * 31 + c.charCodeAt(0) & 0xffff, 7), n = grow(src), out = [], sx = src.sx * K(src), sy = src.sy * K(src), hx = sx / 2, hy = sy / 2;
    const flat = (x, y, l, w, ok) => { const z = topOf(n, Math.floor(x + hx), Math.floor(y + hy)); if (!z) return 0; for (let i = -Math.ceil(l / 2) - 1; i <= l / 2; i++) for (let j = -Math.ceil(w / 2) - 1; j <= w / 2; j++) { const X = Math.floor(x + hx + i), Y = Math.floor(y + hy + j); if (topOf(n, X, Y) !== z || !ok(at(n, X, Y, z - 1), z)) return 0; } return z; };
    const put = (it, x, y, z) => { it[2](n, x, y, z); out.push([it, x, y, z]); };
    const roof = (v, z) => z > 9 && [M.team, M.concrete, M.steel, M.white, M.olive].includes(v), yard = (v, z) => z < 6 && [M.concrete, M.steel].includes(v);
    const want = sx > 70 ? 10 : 7;
    for (let k = 0, got = 0; k < 900 && got < want; k++) { const it = ROOF[(got * 4 + seed) % ROOF.length], x = Math.round((H(seed, k, 1) - 0.5) * sx * 0.85), y = Math.round((H(seed, k, 2) - 0.5) * sy * 0.85), z = flat(x, y, it[0], it[1], roof); if (z) { put(it, x, y, z); got++; } }
    if (!/airfield|shipyard|bazaar|depot/.test(kind)) for (const [i, [ax, ay]] of [[-1, 1], [1, -1], [-1, -1], [1, 1]].entries()) {
      if (kind === 'refinery' && ax > 0) continue; const it = YARD[i % 2];
      for (let d = 6; d < 11; d++) { const x = ax * (hx - d), y = ay * (hy - d), z = flat(x, y, 4, 4, yard); if (z) { put(it, x, y, z); break; } }
      for (let d = 13; d < hy * 0.9; d += 2) { const it = YARD[2 + i % 2], x = ax * (hx - 5), y = ay * (hy - d), z = flat(x, y, 5, 5, yard); if (z) { put(it, x, y, z); break; } }
    }
    plans.set(kind, out); return out;
  }
  const done = new Map();
  // key — holat kaliti; body — shu holatdagi model, whole — butun binoniki
  function body(key, kind, src, whole) {
    if (/^wall|^turret|^cannon|^railgun|^ironshield|^flak|^vortex|^house$|^howitzer|^seafort|^missile|^shipyard|^airfield/.test(kind)) return src; if (done.has(key)) return done.get(key);
    const n = grow(src); for (const [it, x, y, z] of plan(kind, whole)) if (topOf(src, Math.floor(x + src.ox * K(src)), Math.floor(y + src.oy * K(src))) === z) it[2](n, x, y, z);
    done.set(key, n); return n;
  }
  // Minora boshi: kamera qutisi va antenna
  function turret(kind, m) {
    const key = 't' + kind; if (done.has(key)) return done.get(key); const n = grow(m), W = m.sx * K(m), D = m.sy * K(m), ox = W / 2, oy = D / 2; let best = null;
    for (let x = 3; x < W - 3; x++) for (let y = 3; y < D - 3; y++) { const z = topOf(m, x, y); if (!z || ![M.team, M.steel].includes(at(m, x, y, z - 1))) continue; let ok = true; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (Math.abs(topOf(m, x + a, y + b) - z) > 1) ok = false; const s = z * 3 - Math.abs(x - ox + 2) - Math.abs(y - oy + 3) * 0.5; if (ok && (!best || s > best[3])) best = [x - ox, y - oy, z, s]; }
    if (best && kind !== 'workshop') { const [x, y, z] = best; n.box(x - 1, x + 2, y - 1, y + 2, z - 1, z + 2, M.dark); n.box(x + 1, x + 2, y - 1, y + 2, z, z + 1, M.lightB); n.ant.push([x - 2, y - 1, z, 9]); }
    done.set(key, n); return n;
  }
  return { body, turret };
};
