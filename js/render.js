'use strict';
// Izometrik 2D grafika: realistik yer, 3D binolar, "sprite stacking" texnikasi, yumshoq tuman
TB.Iso = {
  // Dunyo koordinatasi (piksel) -> izometrik ekran
  toScreen(wx, wy, z = 0) { return [wx - wy, (wx + wy) / 2 - z]; },
  // Izometrik ekran -> dunyo (z = 0 tekislikda)
  toWorld(sx, sy) { return [sy + sx / 2, sy - sx / 2]; },
};

TB.R = (function () {
  const T = TB.TILE;
  const H = TB.U.hash;
  const M = 64; // yer rasmining yuqori zaxirasi (qoyalar uchun)
  let OX = 0, OY = 0;
  let terrainPx = null;
  // Yer rasmining ekran koordinatalaridagi boshlanishi (to'rtburchak xaritada aynan o'ynaladigan maydon)
  let TOX = 0, TOY = 0;
  // ink: tosh sprite'lari indeksi (katak bo'yicha) — birliklar ustidan qayta chizish uchun
  let stoneGrid = null, dbgCam = { x: 0, y: 0 }, dbgShadowIds = [];
  let terrain = null, miniBase = null, fogCanvas = null, fogCtx = null, fogImg = null;
  let trees = [], treeSprites = [], boulderSprites = [], vignette = null;

  // relief: birlik/bino/soya uchun balandlik (LIFT_NOW, faqat obyekt chizilayotganda o'rnatiladi)
  let LIFT_NOW = 0, relS = null;
  const P = (wx, wy, z = 0) => [wx - wy + OX, (wx + wy) / 2 - z - LIFT_NOW + OY];
  // Dunyo nuqtasidagi katak balandligi (piksel); ?relief=1 bo'lmasa 0
  function liftOf(wx, wy) {
    if (!TB.RELIEF || !relS || !relS.height) return 0;
    const tx = Math.floor(wx / TB.TILE), ty = Math.floor(wy / TB.TILE);
    if (tx < 0 || ty < 0 || tx >= relS.W || ty >= relS.H) return 0;
    return TB.Lift.liftPx(TB.reliefH(relS, ty * relS.W + tx));
  }

  // ---------- Ranglar ----------
  const rgbCache = {};
  function rgb(hex) {
    let c = rgbCache[hex];
    if (!c) {
      const n = parseInt(hex.slice(1), 16);
      c = rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c;
  }
  function shade(hex, f, a = 1) {
    const c = rgb(hex);
    const r = Math.min(255, c[0] * f) | 0, g = Math.min(255, c[1] * f) | 0, b = Math.min(255, c[2] * f) | 0;
    return a < 1 ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`;
  }
  const team = (t, k) => TB.TEAMS[t][k];

  // ---------- Geometriya yordamchilari ----------
  function poly(g, pts, fill, stroke, lw = 1) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function vgrad(g, pts, c, k0, k1) {
    let ymin = 1e9, ymax = -1e9;
    for (const p of pts) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
    const gr = g.createLinearGradient(0, ymax, 0, ymin);
    gr.addColorStop(0, shade(c, k0)); gr.addColorStop(1, shade(c, k1));
    return gr;
  }
  // Izometrik quti (x0..x1, y0..y1 dunyo pikselda, z0..z1 balandlik)
  // Ink-art: jamoa ranglari (brif bo'yicha) va grafit kontur
  const INK_TEAM = { '#3d8fe0': '#2B5B84', '#d9473b': '#A63A3A' };
  const INK_LINE = '#1e2022';
  function inkTeam(c) { return INK_TEAM[c] || null; }
  function box(g, x0, y0, x1, y1, z0, z1, c, opts = {}) {
    if (TB.STYLE_I) return inkBox(g, x0, y0, x1, y1, z0, z1, c, opts);
    const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
    const left = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
    const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
    poly(g, left, vgrad(g, left, opts.side || c, 0.55, 0.82));
    poly(g, right, vgrad(g, right, opts.side || c, 0.4, 0.62));
    poly(g, top, opts.topFill || shade(c, 1.0));
    if (opts.edge !== false) {
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(...P(x0, y1, z1)); g.lineTo(...P(x1, y1, z1)); g.lineTo(...P(x1, y0, z1)); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.moveTo(...P(x1, y1, z0)); g.lineTo(...P(x1, y1, z1)); g.stroke();
    }
    return top;
  }
  function inkBox(g, x0, y0, x1, y1, z0, z1, c, opts = {}) {
    const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
    const left = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
    const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
    const acc = inkTeam(c);
    // yon yuzlar: qog'oz, chap yuz biroz to'qroq (yorug'lik chapdan)
    poly(g, left, '#e4dfd2', INK_LINE, 1.4);
    poly(g, right, '#cfc9bb', INK_LINE, 1.4);
    // tom: jamoa bo'lsa jamoa rangi, aks holda qog'oz
    poly(g, top, acc || '#f2f0eb', INK_LINE, 1.4);
    if (acc) {
      // jamoa rangi tomida ingichka qog'oz chiziq (tanib olish uchun)
      const m = top.map(([x, y]) => [x, y]);
      g.strokeStyle = '#f2f0eb'; g.lineWidth = 1; g.beginPath();
      g.moveTo(m[0][0] + (m[1][0] - m[0][0]) * 0.2, m[0][1] + (m[1][1] - m[0][1]) * 0.2);
      g.lineTo(m[3][0] + (m[2][0] - m[3][0]) * 0.2, m[3][1] + (m[2][1] - m[3][1]) * 0.2); g.stroke();
    }
    return top;
  }
  // Silindr
  function cyl(g, cx, cy, r, z0, z1, c, topC) {
    const [sx, sy0] = P(cx, cy, z0);
    const sy1 = sy0 - (z1 - z0);
    const rx = r * 1.414, ry = r * 0.707;
    const gr = g.createLinearGradient(sx - rx, 0, sx + rx, 0);
    gr.addColorStop(0, shade(c, 0.95)); gr.addColorStop(0.35, shade(c, 1.1)); gr.addColorStop(1, shade(c, 0.45));
    g.beginPath();
    g.ellipse(sx, sy0, rx, ry, 0, 0, Math.PI);
    g.lineTo(sx - rx, sy1);
    g.ellipse(sx, sy1, rx, ry, 0, Math.PI, Math.PI * 2);
    g.closePath();
    g.fillStyle = gr; g.fill();
    g.beginPath(); g.ellipse(sx, sy1, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = topC || shade(c, 1.15); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.stroke();
    return [sx, sy1, rx, ry];
  }
  // Gumbaz
  function dome(g, cx, cy, r, z, h, c) {
    const [sx, sy] = P(cx, cy, z);
    const rx = r * 1.414, ry = r * 0.707;
    const gr = g.createRadialGradient(sx - rx * 0.35, sy - h * 0.7, 1, sx, sy - h * 0.2, rx * 1.1);
    gr.addColorStop(0, shade(c, 1.7)); gr.addColorStop(0.4, shade(c, 1.05)); gr.addColorStop(1, shade(c, 0.45));
    g.beginPath();
    g.ellipse(sx, sy, rx, ry, 0, 0, Math.PI);
    g.ellipse(sx, sy, rx, ry + h, 0, Math.PI, Math.PI * 2);
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1; g.stroke();
  }
  // Soya (quyosh chap-yuqoridan): poydevorni o'ngga-pastga cho'zadi
  function shadow(g, x0, y0, x1, y1, h) {
    const inMask = g === shCtx;
    if (!inMask) stats.shDirect++;
    const d = h * 0.8;
    const pts = [P(x0, y0), P(x1, y0), P(x1 + d, y0 + d * 0.2), P(x1 + d, y1 + d * 0.2), P(x0 + d, y1 + d * 0.2), P(x0, y1)];
    if (TB.STYLE_I && !inMask) {
      // ink: diagonal cross-hatching soya (qog'ozga shtrix)
      poly(g, pts, '#f2f0eb', INK_LINE, 1);
      g.save(); g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]); g.closePath(); g.clip();
      g.strokeStyle = INK_LINE; g.lineWidth = 0.8; g.beginPath();
      for (let i = -400; i < 400; i += 4) { g.moveTo(x0 + i, y0 + 400); g.lineTo(x0 + i + 400, y0); }
      g.stroke(); g.restore();
      return;
    }
    poly(g, pts, inMask ? '#000' : 'rgba(0,0,0,0.28)');
  }

  // ---------- Sprite stacking (birliklar va minoralar uchun) ----------
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function shapePath(g, s) {
    if (s[0] === 'c') { g.beginPath(); g.arc(s[1], s[2], s[3], 0, Math.PI * 2); }
    else if (s[0] === 'p') { g.beginPath(); g.moveTo(s[1][0], s[1][1]); for (let i = 2; i < s.length; i++) g.lineTo(s[i][0], s[i][1]); g.closePath(); }
    else rr(g, s[1], s[2], s[3], s[4], s[5] || 0);
  }
  // layers: [{z0,z1,shapes:[...], c, rot:'body'|'turret', top?:fn}]
  function stack(g, wx, wy, layers, dir, tdir, tm, extra) {
    const [sx, sy] = P(wx, wy, 0);
    for (const L of layers) {
      const col = L.c === 'team' ? tm.color : L.c === 'dark' ? tm.dark : L.c === 'light' ? tm.light : L.c;
      const ang = L.rot === 'turret' ? tdir : dir;
      const n = Math.max(1, L.z1 - L.z0);
      for (let k = 0; k <= n; k++) {
        const z = L.z0 + k;
        const isTop = k === n;
        g.save();
        g.translate(sx, sy - z);
        g.transform(1, 0.5, -1, 0.5, 0, 0);
        g.rotate(ang);
        g.fillStyle = isTop ? shade(col, L.topK || 1.08) : shade(col, 0.45 + 0.35 * (k / n));
        for (const s of L.shapes) { shapePath(g, s); g.fill(); }
        if (isTop && L.top) L.top(g, col, extra);
        g.restore();
      }
    }
  }

  const UNIT_LAYERS = {
    scout: [
      { z0: 0, z1: 4, c: '#1b1b1b', shapes: [['r', -8, -8, 6, 4, 1.5], ['r', 3, -8, 6, 4, 1.5], ['r', -8, 4, 6, 4, 1.5], ['r', 3, 4, 6, 4, 1.5]] },
      { z0: 3, z1: 8, c: 'team', shapes: [['r', -10, -6, 20, 12, 3]], top: (g) => { g.fillStyle = 'rgba(170,220,255,0.75)'; g.fillRect(3, -5, 3, 10); } },
      { z0: 8, z1: 10, c: 'dark', rot: 'turret', shapes: [['c', 0, 0, 3.5], ['r', 0, -1, 9, 2, 0]] },
    ],
    ltank: [
      { z0: 0, z1: 4, c: '#1e1e1c', shapes: [['r', -12, -9, 24, 5, 2], ['r', -12, 4, 24, 5, 2]] },
      { z0: 3, z1: 8, c: 'team', shapes: [['r', -11, -6.5, 22, 13, 2.5]] },
      { z0: 8, z1: 12, c: 'dark', rot: 'turret', shapes: [['c', -1, 0, 5.5]], top: (g, c) => { g.fillStyle = shade(c, 1.5); g.beginPath(); g.arc(-2, -1.5, 2, 0, 7); g.fill(); } },
      { z0: 9, z1: 11, c: '#2a2a2a', rot: 'turret', shapes: [['r', 2, -1.5, 14, 3, 1]] },
    ],
    htank: [
      { z0: 0, z1: 5, c: '#1e1e1c', shapes: [['r', -14, -11, 28, 6, 2], ['r', -14, 5, 28, 6, 2]] },
      { z0: 4, z1: 10, c: 'team', shapes: [['r', -13, -8, 26, 16, 3]] },
      { z0: 10, z1: 15, c: 'dark', rot: 'turret', shapes: [['r', -7, -6.5, 13, 13, 3]], top: (g, c) => { g.fillStyle = shade(c, 1.5); g.fillRect(-5, -4, 4, 3); } },
      { z0: 11, z1: 13, c: '#262626', rot: 'turret', shapes: [['r', 4, -4, 15, 2.5, 1], ['r', 4, 1.5, 15, 2.5, 1]] },
    ],
    arty: [
      { z0: 0, z1: 4, c: '#1e1e1c', shapes: [['r', -12, -8.5, 24, 5, 2], ['r', -12, 3.5, 24, 5, 2]] },
      { z0: 3, z1: 8, c: 'team', shapes: [['r', -11, -6, 22, 12, 2]] },
      { z0: 8, z1: 11, c: 'dark', rot: 'turret', shapes: [['r', -6, -5, 10, 10, 2]] },
      { z0: 10, z1: 12, c: '#252525', rot: 'turret', shapes: [['r', 0, -1.8, 22, 3.6, 1], ['r', 19, -2.6, 4, 5.2, 1]] },
    ],
    harvester: [
      { z0: 0, z1: 4, c: '#1e1e1c', shapes: [['r', -14, -10, 28, 5, 2], ['r', -14, 5, 28, 5, 2]] },
      { z0: 3, z1: 9, c: 'dark', shapes: [['r', -13, -8, 26, 16, 2]] },
      { z0: 9, z1: 14, c: '#6a665c', shapes: [['r', -12, -7, 15, 14, 1.5]], top: (g, c, cargo) => {
        g.fillStyle = '#2c2a26'; g.fillRect(-11, -6, 13, 12);
        if (cargo > 0) { g.fillStyle = '#d8b03a'; g.fillRect(-11, -6 + 12 * (1 - cargo), 13, 12 * cargo); g.fillStyle = '#f6e08a'; g.fillRect(-10, -5 + 12 * (1 - cargo), 4, 2); }
      } },
      { z0: 9, z1: 15, c: 'team', shapes: [['r', 5, -7, 8, 14, 2]], top: (g) => { g.fillStyle = 'rgba(170,220,255,0.8)'; g.fillRect(10, -5, 2, 10); } },
    ],
    mcv: [
      { z0: 0, z1: 5, c: '#1e1e1c', shapes: [['r', -16, -12, 32, 6, 2], ['r', -16, 6, 32, 6, 2]] },
      { z0: 4, z1: 10, c: 'dark', shapes: [['r', -15, -9, 30, 18, 3]] },
      { z0: 10, z1: 17, c: 'team', shapes: [['r', -13, -7.5, 19, 15, 2]], top: (g) => { g.fillStyle = '#e3b52b'; g.fillRect(-13, -1.5, 19, 3); } },
      { z0: 10, z1: 14, c: '#555', shapes: [['r', 7, -7, 7, 14, 2]] },
    ],
  };
  UNIT_LAYERS.laser = [
    { z0: 0, z1: 4, c: '#1e1e1c', shapes: [['r', -13, -9.5, 26, 5, 2], ['r', -13, 4.5, 26, 5, 2]] },
    { z0: 3, z1: 8, c: 'team', shapes: [['p', [-12, -7], [9, -7], [14, 0], [9, 7], [-12, 7]]] },
    { z0: 8, z1: 11, c: 'dark', rot: 'turret', shapes: [['c', -1, 0, 5]] },
    { z0: 11, z1: 15, c: '#7fe8ff', rot: 'turret', topK: 1.4, shapes: [['p', [-4, 0], [0, -3.5], [4, 0], [0, 3.5]]] },
    { z0: 9, z1: 11, c: '#bfc8cc', rot: 'turret', shapes: [['r', 3, -1, 13, 2, 1]] },
  ];
  UNIT_LAYERS.flame = [
    { z0: 0, z1: 4, c: '#1e1e1c', shapes: [['r', -13, -10, 26, 5, 2], ['r', -13, 5, 26, 5, 2]] },
    { z0: 3, z1: 9, c: 'dark', shapes: [['r', -12, -7.5, 24, 15, 3]] },
    { z0: 9, z1: 13, c: '#c8641e', shapes: [['c', -7, -3.5, 3.2], ['c', -7, 3.5, 3.2]] },
    { z0: 9, z1: 12, c: 'team', rot: 'turret', shapes: [['r', -2, -5, 9, 10, 2]] },
    { z0: 10, z1: 11, c: '#2a2a2a', rot: 'turret', shapes: [['r', 6, -1.5, 9, 3, 1]] },
  ];
  UNIT_LAYERS.gunboat = [
    { z0: 0, z1: 4, c: 'dark', shapes: [['p', [-15, -6], [7, -6], [17, 0], [7, 6], [-15, 6]]] },
    { z0: 4, z1: 5, c: '#9a9a92', shapes: [['p', [-14, -5], [7, -5], [15, 0], [7, 5], [-14, 5]]] },
    { z0: 5, z1: 9, c: 'team', shapes: [['r', -10, -3.5, 9, 7, 1.5]] },
    { z0: 6, z1: 8, c: '#2a2a2a', rot: 'turret', shapes: [['c', 0, 0, 3], ['r', 0, -1, 9, 2, 0.5]] },
  ];
  UNIT_LAYERS.destroyer = [
    { z0: 0, z1: 5, c: 'dark', shapes: [['p', [-21, -8], [11, -8], [24, 0], [11, 8], [-21, 8]]] },
    { z0: 5, z1: 6, c: '#8e8e86', shapes: [['p', [-20, -7], [11, -7], [22, 0], [11, 7], [-20, 7]]] },
    { z0: 6, z1: 12, c: 'team', shapes: [['r', -14, -4.5, 12, 9, 1.5]] },
    { z0: 12, z1: 16, c: '#6a6a64', shapes: [['r', -11, -1.5, 3, 3, 1]] },
    { z0: 7, z1: 10, c: '#3a3a36', rot: 'turret', shapes: [['r', -4, -4, 9, 8, 2]] },
    { z0: 9, z1: 10, c: '#222', rot: 'turret', shapes: [['r', 4, -2.5, 13, 2, 0.5], ['r', 4, 0.5, 13, 2, 0.5]] },
  ];
  UNIT_LAYERS.heli = [
    { z0: 40, z1: 47, c: 'team', shapes: [['r', -9, -4.5, 17, 9, 4.5], ['r', -22, -1.3, 15, 2.6, 1]] },
    { z0: 44, z1: 46, c: 'dark', shapes: [['r', -24, -4, 4, 8, 1]] },
    { z0: 41, z1: 43, c: '#2a2a2a', shapes: [['r', -3, -7.5, 8, 2, 1], ['r', -3, 5.5, 8, 2, 1]] },
    { z0: 45, z1: 47, c: '#9cd4ff', topK: 1.3, shapes: [['r', 3, -3, 5, 6, 2.5]] },
  ];

  const TURRET_LAYERS = {
    turret: [
      { z0: 6, z1: 10, c: 'team', rot: 'turret', shapes: [['c', 0, 0, 6]] },
      { z0: 8, z1: 9, c: '#1b1b1b', rot: 'turret', shapes: [['r', 3, -1.5, 13, 3, 1]] },
    ],
    cannon: [
      { z0: 9, z1: 15, c: 'dark', rot: 'turret', shapes: [['r', -8, -7, 14, 14, 3]], top: (g, c) => { g.fillStyle = shade(c, 1.6); g.fillRect(-6, -5, 5, 4); } },
      { z0: 11, z1: 13, c: '#222', rot: 'turret', shapes: [['r', 4, -2.5, 20, 5, 1.5]] },
    ],
  };

  // Piyoda askar (bilbord)
  function drawSoldier(g, wx, wy, kind, tm, dir, anim, scale = 1) {
    const [sx, sy] = P(wx, wy, 0);
    const c = Math.cos(dir), s = Math.sin(dir);
    const dx = c - s, dy = (c + s) / 2;
    const face = dx >= 0 ? 1 : -1;
    g.save(); g.translate(sx, sy); g.scale(scale * face, scale);
    const step = Math.sin(anim);
    // Oyoqlar
    g.strokeStyle = '#2d2a20'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1, -7); g.lineTo(-1 - step * 2, 0); g.moveTo(1, -7); g.lineTo(1 + step * 2, 0); g.stroke();
    // Tana
    const gr = g.createLinearGradient(-3, 0, 3, 0);
    gr.addColorStop(0, shade(tm.color, 1.15)); gr.addColorStop(1, shade(tm.color, 0.6));
    g.fillStyle = gr; rr(g, -3, -14, 6, 8, 2); g.fill();
    // Bosh va kaska
    g.fillStyle = '#c99c76'; g.beginPath(); g.arc(0.5, -16, 2.2, 0, Math.PI * 2); g.fill();
    const helmet = kind === 'engineer' ? '#e8c43a' : kind === 'sniper' ? '#3a4a2a' : shade(tm.dark, 1.1);
    g.fillStyle = helmet; g.beginPath(); g.arc(0.3, -16.8, 2.6, Math.PI, Math.PI * 2); g.fill();
    if (kind === 'grenad') { g.fillStyle = shade(tm.dark, 0.9); rr(g, -4, -14, 8, 5, 2); g.fill(); }
    // Qurol
    const up = dy < 0 ? -1.5 : 1;
    if (kind === 'engineer') {
      g.fillStyle = '#8a5a2a'; g.fillRect(2, -9, 5, 4); g.fillStyle = '#c0c0c0'; g.fillRect(3, -10, 3, 1);
    } else if (kind === 'sniper') {
      g.strokeStyle = '#151515'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-2, -10); g.lineTo(11, -10 + up * 1.4); g.stroke();
      g.fillStyle = '#222'; g.fillRect(3, -12, 3, 1.5);
    } else if (kind === 'grenad') {
      g.fillStyle = '#4a4a3a'; g.beginPath(); g.arc(4, -15, 2, 0, 7); g.fill();
      g.strokeStyle = '#151515'; g.lineWidth = 2; g.beginPath(); g.moveTo(1, -10); g.lineTo(6, -10 + up); g.stroke();
    } else if (kind === 'rocket') {
      g.fillStyle = '#4e5e30'; g.save(); g.translate(0, -13); g.rotate(-0.15 + up * 0.1); g.fillRect(-5, -2, 13, 3.5); g.fillStyle = '#222'; g.fillRect(7, -2, 2, 3.5); g.restore();
    } else {
      g.strokeStyle = '#151515'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(1, -10); g.lineTo(8, -10 + up); g.stroke();
    }
    g.restore();
  }

  // ---------- Spritelar keshi ----------
  // ink: daraxt qo'lda chizilgandek, tekis: qog'oz tanasi, grafit kontur, siyrak shtrix, qisqa tana
  function drawFlatTree(g, v) {
    const R = TB.U.rng(100 + v);
    const INK = '#1e2022', PAPER = '#f2f0eb';
    g.fillStyle = 'rgba(30,32,34,0.22)'; g.beginPath(); g.ellipse(28, 63, 15, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = INK; g.fillRect(26, 42, 4, 20);
    g.strokeStyle = INK; g.fillStyle = PAPER; g.lineWidth = 1.5;
    if (v >= 2) {
      // ignali daraxt: uchta uchburchak qatlam
      for (let k = 0; k < 3; k++) {
        const y0 = 10 + k * 11, w = 22 - k * 4;
        g.beginPath(); g.moveTo(28, y0); g.lineTo(28 + w, y0 + 18); g.lineTo(28 - w, y0 + 18); g.closePath();
        g.fill(); g.stroke();
      }
    } else {
      // yapraqli daraxt: bir necha doira birlashgan tanasi
      const cs = [[28, 24, 14], [20, 32, 10], [36, 32, 10], [28, 36, 11]];
      g.beginPath(); for (const [x, y, r] of cs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
      g.fill(); g.stroke();
    }
    // shtrix: o'ng pastki qismda, siyrak diagonal
    g.save(); g.beginPath(); g.rect(14, 8, 30, 40); g.clip();
    g.strokeStyle = INK; g.lineWidth = 1;
    for (let x = 30; x < 50; x += 4) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x - 14, 48); g.stroke(); }
    g.restore();
    // ozgina tasodifiy barg kesimi (ko'rinish uchun)
    g.fillStyle = INK; for (let k = 0; k < 3; k++) g.fillRect(16 + R() * 26, 14 + R() * 26, 1.5, 1.5);
  }
  function makeSprites() {
    treeSprites = [];
    for (let v = 0; v < 4; v++) {
      const c = document.createElement('canvas'); c.width = 56; c.height = 70;
      const g = c.getContext('2d');
      if (TB.STYLE_I) { drawFlatTree(g, v); treeSprites.push(c); continue; }
      const R = TB.U.rng(100 + v);
      // Soya
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(34, 62, 18, 7, 0, 0, Math.PI * 2); g.fill();
      // Tana
      const tg = g.createLinearGradient(25, 0, 31, 0); tg.addColorStop(0, '#6b4a2b'); tg.addColorStop(1, '#3a2614');
      g.fillStyle = tg; g.fillRect(25, 38, 6, 24);
      // Barglar
      const conifer = v >= 2;
      if (conifer) {
        for (let k = 0; k < 4; k++) {
          const y = 48 - k * 10, w = 18 - k * 3.5;
          const gr = g.createLinearGradient(28 - w, 0, 28 + w, 0);
          gr.addColorStop(0, '#3f6b2a'); gr.addColorStop(0.5, '#2d5220'); gr.addColorStop(1, '#173014');
          g.fillStyle = gr; g.beginPath(); g.moveTo(28 - w, y); g.lineTo(28, y - 18); g.lineTo(28 + w, y); g.closePath(); g.fill();
        }
      } else {
        const blobs = [];
        for (let k = 0; k < 9; k++) blobs.push([28 + (R() - 0.5) * 22, 28 + (R() - 0.5) * 22, 8 + R() * 6]);
        blobs.sort((a, b) => a[1] - b[1]);
        for (const [x, y, r] of blobs) {
          const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
          gr.addColorStop(0, v ? '#7ea84a' : '#6f9c3c'); gr.addColorStop(0.6, '#3d6a26'); gr.addColorStop(1, '#1c3812');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
      }
      treeSprites.push(c);
    }
    boulderSprites = [];
    for (let v = 0; v < 4; v++) {
      const c = document.createElement('canvas'); c.width = 48; c.height = 40;
      const g = c.getContext('2d');
      const R = TB.U.rng(200 + v);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(27, 32, 19, 7, 0, 0, Math.PI * 2); g.fill();
      const pts = [];
      const n = 7;
      for (let k = 0; k < n; k++) {
        const a = Math.PI + (k / (n - 1)) * Math.PI;
        const r = 14 + R() * 6;
        pts.push([24 + Math.cos(a) * r * 1.2, 30 + Math.sin(a) * r * (0.9 + R() * 0.5)]);
      }
      const gr = g.createLinearGradient(8, 8, 40, 32);
      gr.addColorStop(0, '#b8b0a0'); gr.addColorStop(0.5, '#827a6c'); gr.addColorStop(1, '#4a4438');
      g.fillStyle = gr; g.beginPath(); g.moveTo(4, 31);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.lineTo(44, 31); g.closePath(); g.fill();
      // Qirralar
      g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); g.lineTo(24, 30); g.lineTo(pts[4][0], pts[4][1]); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.moveTo(24, 30); g.lineTo(pts[5][0], pts[5][1]); g.stroke();
      boulderSprites.push(c);
    }
  }

  // ---------- Yer ----------
  function buildTerrain(S) {
    stoneGrid = (TB.RELIEF && TB.STYLE_I) ? new Map() : null; // ink bo'lmasa tosh indeksi yo'q (relief: tosh yo'q)
    if (!treeSprites.length) makeSprites();
    const W = S.W, Hh = S.H;
    const RB = S.rect || { x0: -Hh * T, x1: W * T, y0: 0, y1: ((W + Hh) * T) / 2 };
    const isRect = S.shape === 'rect';
    // Romb xaritada tepada qoyalar uchun zaxira; to'rtburchak xaritada qirralar tekis kesiladi
    TOX = RB.x0; TOY = isRect ? RB.y0 : RB.y0 - M;
    // ?relief=1: yer rasmi h>0 tepalarni ko'tarib chizadi, yuqoriga zaxira joy kerak
    const RELIEF = !!(TB.RELIEF && S.height); if (RELIEF) TOY -= 48;
    // tez yo'l: tekis-0 zona katakları uchun ko'rish nuri qidirilmaydi
    let flat0 = null, mx = 0;
    if (RELIEF) {
      mx = 0; for (let i = 0; i < S.height.length; i++) { const v = TB.reliefH(S, i); if (v > mx) mx = v; }
      flat0 = TB.Lift.flatZero(W, Hh, (i) => TB.reliefH(S, i), mx);
    }
    const cw = RB.x1 - RB.x0, ch = RB.y1 - TOY;
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    const img = g.createImageData(cw, ch);
    const d = img.data;

    // ---------- Piksel-art yer: har bir piksel rampadan, chegaralar shovqin bilan buzilgan ----------
    const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const RAMP = {
      grass: ['#1d3013', '#28431a', '#355a20', '#447026', '#56862e', '#6d9c3a'].map(hx),
      dry: ['#3d3d1d', '#535226', '#6a6730', '#827c3b', '#9a9147', '#b0a55a'].map(hx),
      dirt: ['#33251a', '#463324', '#5b432e', '#715439', '#876644', '#9c7a55'].map(hx),
      sand: ['#7a6644', '#927b52', '#a99060', '#bea46f', '#cfb67f', '#dec793'].map(hx),
      gravel: ['#35322c', '#47433b', '#5a554b', '#6d675b', '#80796b', '#958d7d'].map(hx),
      forest: ['#14230e', '#1c3113', '#253f17', '#2f4d1c', '#3b5d22', '#4a6e2a'].map(hx),
      chasm: ['#0b0907', '#120e0a', '#19130d', '#211911', '#2a2016', '#33271b'].map(hx),
      deep: ['#0a1a2b', '#0d2235', '#112b41', '#15344d', '#1a3e59', '#204a67'].map(hx),
      shallow: ['#174566', '#1d5479', '#24638b', '#2f749b', '#3e86aa', '#5199b8'].map(hx),
    };
    // "Quyoshli tosh" sinov uslubi (?uslub=quyosh): zaytun-ocher yer, tosh, sovuqroq suv (docs/yangi-uslub.md)
    if (TB.STYLE_T) {
      // "Terrakota" sinov uslubi: issiq qishloq palitrasi (Andy Romanchik rasmidan ilhom, nusxa emas)
      Object.assign(RAMP, {
        grass: ['#3a4a22', '#4a5c2a', '#5b6e33', '#6d8240', '#85974f', '#9aab62'].map(hx),
        dry: ['#5c2c1a', '#733822', '#8b4a2a', '#a45e36', '#bd7444', '#d68e58'].map(hx),
        dirt: ['#7a5a3a', '#8f6a44', '#a87c50', '#c49a6c', '#d4ad82', '#e0bf98'].map(hx),
        sand: ['#8a6a4a', '#a07c58', '#b8906a', '#cfa77e', '#e0bc96', '#ecd0b0'].map(hx),
        gravel: ['#4b4650', '#5e5a64', '#716d78', '#858090', '#9b97a6', '#b5b1bf'].map(hx),
        forest: ['#2e3a1a', '#3c4a22', '#4c5c2c', '#5e6f36', '#72843f', '#879a4c'].map(hx),
        chasm: ['#241a16', '#2f231e', '#3b2d26', '#483830', '#56453b', '#66554a'].map(hx),
        deep: ['#2a4a62', '#315670', '#3a6280', '#456f8e', '#527d9c', '#618ba9'].map(hx),
        shallow: ['#4f7f99', '#5b8fa8', '#6a9fb8', '#7ab0c6', '#8cc2d4', '#a0d2e0'].map(hx),
      });
    }
    const INK_DOT = hx('#d9d4c8');
    const INK_LINE = hx('#1e2022'), PAPER_LIGHT = hx('#f2f0eb');
    if (TB.STYLE_I) {
      // "Ink-art" (Akmal, 2026-12-23): iliq qog'oz foni, grafit siyoh, past kontrastli dot-grid zamin
      Object.assign(RAMP, {
        grass: ['#e4e0d6', '#e8e4da', '#ece8de', '#efebe2', '#f2f0eb', '#f5f3ee'].map(hx),
        dry: ['#e0dacb', '#e5dfd0', '#ebe5d6', '#efe9dc', '#f2eee3', '#f5f2ea'].map(hx),
        dirt: ['#dcd6c8', '#e2dccf', '#e8e2d5', '#ece7dc', '#f0ebe1', '#f4f1ea'].map(hx),
        sand: ['#e6e0d2', '#ebe6d9', '#f0ebe0', '#f3efe6', '#f5f2eb', '#f8f6f1'].map(hx),
        gravel: ['#d8d3c6', '#dfd9cc', '#e6e0d3', '#ebe6da', '#efebe1', '#f3f0e8'].map(hx),
        forest: ['#d0cbbd', '#d8d2c4', '#e0dacc', '#e6e0d3', '#ebe6da', '#efebe2'].map(hx),
        chasm: ['#2c2a26', '#34312d', '#3d3a35', '#47443e', '#524f47', '#5e5a52'].map(hx),
        deep: ['#cdd3d6', '#d5dade', '#dde2e5', '#e3e8eb', '#e9edef', '#eff2f3'].map(hx),
        shallow: ['#dbe1e3', '#e1e6e8', '#e7ecee', '#edf1f2', '#f1f4f5', '#f6f8f8'].map(hx),
      });
    }
    if (TB.STYLE_Q) {
      Object.assign(RAMP, {
        grass: ['#4f4f2a', '#5e6b2e', '#6b7a34', '#7a8f3c', '#8f9a4a', '#a8a86a'].map(hx),
        dry: ['#5c5628', '#6b6a36', '#7d7a40', '#8f8a4a', '#a59e5a', '#b2a866'].map(hx),
        dirt: ['#7a5a3a', '#8f6a44', '#a87c50', '#c49a6c', '#d4ad82', '#e0bf98'].map(hx),
        sand: ['#8a7a52', '#9d8d5e', '#b0a070', '#c4b384', '#d6c598', '#e4d6b0'].map(hx),
        gravel: ['#4a443d', '#5c5549', '#6e665a', '#80776a', '#9a9080', '#b1a998'].map(hx),
        forest: ['#2a3317', '#354020', '#425028', '#516332', '#63783c', '#78904a'].map(hx),
        chasm: ['#1f1a16', '#2a2420', '#342d27', '#3f372f', '#4a4238', '#574e44'].map(hx),
        deep: ['#1f3f52', '#25495e', '#2b546a', '#33607a', '#3c6e8a', '#4a7e9c'].map(hx),
        shallow: ['#3a6e8c', '#44809d', '#4f92ad', '#5b9fbb', '#6aaec8', '#7bbfd5'].map(hx),
      });
    }
    const ST = TB.STYLE_Q || TB.STYLE_T;
    TB.JAR_V = (location.search.match(/[?&]jar=([ABC])/) || [])[1] || 'A'; // jar varianti sinovi (A/B/C)
    TB.NOFOG = (TB.STYLE_T || TB.STYLE_I) && /[?&]nofog=1/.test(location.search); // faqat sinov suratlari uchun (terrakota va ink)
    // faqat sinov uchun qatlam bayroqlari (ink FPS tahlili)
    const qf = (k) => new RegExp('[?&]' + k + '=1').test(location.search);
    TB.NODOT = qf('nodot'); TB.NOHATCH = qf('nohatch'); TB.NOBLD = qf('nobld'); TB.NOTREE = qf('notree'); TB.REDRAW_ON = !qf('noredraw')
  TB.CLIFF = (((location.search.match(/[?&]cliff=(\w+)/) || [])[1]) || '').toUpperCase() || null; // TEST: devor varianti A|B|C; // ink: birlik toshlar ORTIDA bo'lsa, o'sha toshlar birlik ustidan qayta chiziladi (?noredraw=1 bilan o'chadi)
    const FOAM = TB.STYLE_T ? hx('#e8f4f2') : ST ? hx('#c8e6e8') : hx('#cde4ea'), WET = TB.STYLE_T ? hx('#7a4f30') : ST ? hx('#6b5a3a') : hx('#5e4f36'), EDGE = ST ? hx('#2a1d1a') : hx('#15240e');
    // Takrorlanuvchi qiymat shovqini (256x256), bir necha masshtabda
    const N = 256, R = TB.U.rng(S.seed + 7);
    const vnoise = (cell) => {
      const gn = N / cell, gv = new Float32Array(gn * gn);
      for (let i = 0; i < gv.length; i++) gv[i] = R();
      const out = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const a = gv[(iy % gn) * gn + (ix % gn)], b2 = gv[(iy % gn) * gn + ((ix + 1) % gn)];
        const c2 = gv[((iy + 1) % gn) * gn + (ix % gn)], d2 = gv[((iy + 1) % gn) * gn + ((ix + 1) % gn)];
        out[y * N + x] = a + (b2 - a) * sx + (c2 - a) * sy + (a - b2 - c2 + d2) * sx * sy;
      }
      return out;
    };
    const nBig = vnoise(64), nMid = vnoise(16), nSmall = vnoise(4), nWarp = vnoise(8), nWarp2 = vnoise(32);
    const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const TT = S.terrain;
    const tAt = (x, y) => TT[(y < 0 ? 0 : y >= Hh ? Hh - 1 : y) * W + (x < 0 ? 0 : x >= W ? W - 1 : x)];
    const HT = Hh * T;
    // Dunyo nuqtasidagi yer turi (chegara shovqin bilan siljigan)
    const typeAt = (wx, wy, px, py, amp) => {
      const k = (py & 255) * N + (px & 255);
      const tx0 = Math.floor(wx / T), ty0 = Math.floor(wy / T);
      const jarNear = TB.STYLE_I && (tAt(tx0, ty0) === 6 || tAt(tx0 + 1, ty0) === 6 || tAt(tx0 - 1, ty0) === 6 || tAt(tx0, ty0 + 1) === 6 || tAt(tx0, ty0 - 1) === 6);
      const am = TB.STYLE_I ? amp * 0.3 : amp; // ink: ko'l va qirg'oq shovqini kamaytirildi (silliq kontur)
      const ox = jarNear ? 0 : (nWarp[k] - 0.5) * am + (nWarp2[k] - 0.5) * am * 1.4, oy = jarNear ? 0 : (nWarp[(k + 97) & 65535] - 0.5) * am + (nWarp2[(k + 4111) & 65535] - 0.5) * am * 1.4;
      const t = tAt(Math.floor((wx + ox) / T), Math.floor((wy + oy) / T));
      // chegara katagi (to'rtburchakdan tashqari) qirra yonida siljishsiz katakka almashtiriladi
      return t === 5 ? tAt(Math.floor(wx / T), Math.floor(wy / T)) : t;
    };
    // ---------- Relyef: har katakning "ko'rinadigan" balandligi (qiyalik yarim daraja) ----------
    const HE = S.height && S.relief !== false ? new Float32Array(W * Hh) : null;
    if (HE) for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, h = S.height[i];
      let e = h;
      if (S.ramp && S.ramp[i]) {
        let up = false, dn = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= Hh) continue;
          const hh = S.height[yy * W + xx]; if (hh === h + 1) up = true; else if (hh === h - 1) dn = true;
        }
        e = up ? h + 0.5 : dn ? h - 0.5 : h;
      }
      HE[i] = S.terrain[i] === TB.T.CHASM ? e - 3 : e;   // jarlik: chuqur yoriq, devorlari özi chiziladi
    }
    // Tabiiy egri qirg'oq (B uslubi): balandlik ham shovqin bilan siljigan nuqtada o'qiladi
    const heAt = (wx, wy, px, py) => {
      const k = (py & 255) * N + (px & 255);
      const ox = TB.STYLE_I ? 0 : (nWarp[k] - 0.5) * 20 + (nWarp2[k] - 0.5) * 26, oy = TB.STYLE_I ? 0 : (nWarp[(k + 97) & 65535] - 0.5) * 20 + (nWarp2[(k + 4111) & 65535] - 0.5) * 26;
      let x = Math.floor((wx + ox) / T), y = Math.floor((wy + oy) / T);
      x = x < 0 ? 0 : x >= W ? W - 1 : x; y = y < 0 ? 0 : y >= Hh ? Hh - 1 : y;
      return HE[y * W + x];
    };
    // Tez yo'l: 2 katak radiusda hamma balandlik bir xil bo'lsa, devor qidirilmaydi
    const FLAT = HE ? new Uint8Array(W * Hh) : null;
    if (HE) for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const e = HE[y * W + x]; let ok = 1;
      for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = Math.min(W - 1, Math.max(0, x + dx)), yy = Math.min(Hh - 1, Math.max(0, y + dy));
        if (HE[yy * W + xx] !== e) { ok = 0; break; }
      }
      FLAT[y * W + x] = ok;
    }
    const CLIFF = ['#2a221a', '#3a3024', '#4b3f30', '#5d4f3c', '#716149', '#86755a'].map(hx);
    const CLIFF_PAPER = hx('#d3cdbf');
    const LIP = hx('#c9b98c'), RIM = hx('#1b150e'), FACE = 18; // jarlik devori balandligi (piksel, bir daraja)
    for (let py = 0; py < ch; py++) {
      const sy = py + TOY;
      for (let px = 0; px < cw; px++) {
        const sx = px + TOX;
        let wx = sy + sx / 2, wy = sy - sx / 2;
        // relief: ko'rinadigan yuza (tepa yoki devor) ekran nurida; rang shu nuqtadan olinadi
        let relW = null;
        if (RELIEF) {
          const gx = Math.floor((sy + sx / 2) / T), gy = Math.floor((sy - sx / 2) / T);
          if (gx >= 0 && gy >= 0 && gx < W && gy < Hh && flat0[gy * W + gx]) relW = { idx: gy * W + gx, z: 0, wall: false };
          else {
            // qidiruv: avval eng baland tepadan yer sathigacha; faqat xaritadan chiqqan nur uchun pastroqqa
            const zTop = Math.max(16, mx * TB.Lift.LIFT_PX);
            relW = TB.Lift.surfaceAt(sx, sy, W, Hh, T, (i) => TB.reliefH(S, i), -16, zTop);
            if (relW.idx < 0) relW = TB.Lift.surfaceAt(sx, sy, W, Hh, T, (i) => TB.reliefH(S, i), -240, zTop);
          }
          if (relW.idx < 0) continue;
          // ekran nuqtasi z balandlikda: wx + wy = 2 (sy + z), wx - wy = sx
          wx = (sy + relW.z) + sx / 2; wy = (sy + relW.z) - sx / 2;
        }
        if (wx < 0 || wy < 0 || wx >= W * T || wy >= Hh * T) continue;
        const k = (py & 255) * N + (px & 255);
        let t = typeAt(wx, wy, px, py, 18);
        if (t === 5) continue;
        const isW = t === 2;
        let col;
        const bay = BAY[(py & 3) * 4 + (px & 3)] / 16 - 0.5;
        if (isW) {
          // suv: chuqurlik qirg'oqdan uzoqlikka qarab, qirg'oqda ko'pik
          let near = 0;
          for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6], [-12, 0], [12, 0], [0, -12], [0, 12]]) if (typeAt(wx + dx, wy + dy, px, py, 18) !== 2) near++;
          const foam = near && typeAt(wx + 3, wy, px, py, 18) !== 2 || typeAt(wx - 3, wy, px, py, 18) !== 2 || typeAt(wx, wy + 3, px, py, 18) !== 2 || typeAt(wx, wy - 3, px, py, 18) !== 2;
          if (foam && nSmall[k] > 0.35) col = TB.STYLE_I ? ((py % 4 === 0) ? [0x8f, 0x93, 0x96] : [0xf2, 0xf0, 0xeb]) : FOAM;
          else {
            const ramp = near ? RAMP.shallow : RAMP.deep;
            const v = nMid[k] * 0.6 + nBig[k] * 0.4 + bay * 0.35 - (near ? 0 : 0.1);
            col = ramp[Math.max(0, Math.min(5, Math.floor(v * 6)))];
            if (nSmall[k] > 0.93 && (px + py * 3) % 11 === 0) col = RAMP.shallow[3];
            // ink: suv qog'ozda, gorizontal grafit shtrix bilan (ko'k emas)
            if (TB.STYLE_I) col = (py % 4 === 0) ? [0x8f, 0x93, 0x96] : (near ? [0xdc, 0xd7, 0xca] : [0xd2, 0xcc, 0xbd]);
          }
        } else {
          let ramp;
          if (t === 6) ramp = RAMP.chasm;
          else if (t === 1) ramp = RAMP.sand;
          else if (t === 3) ramp = RAMP.gravel;
          else if (t === 4) ramp = RAMP.forest;
          else {
            // o't: katta dog'lar quruq o't va tuproqqa aylanadi
            const b = nBig[k] * 0.7 + nMid[k] * 0.3;
            ramp = b > 0.72 ? RAMP.dry : b < 0.14 ? RAMP.dirt : RAMP.grass;
          }
          const v = nMid[k] * 0.45 + nSmall[k] * 0.35 + nBig[k] * 0.2 + bay * 0.3;
          let li = Math.max(0, Math.min(5, Math.floor(v * 6)));
          // Terrakota: sepilgan (dithering) tekstura, bir pikselda ±1 pog'ona
          if (TB.STYLE_T) li = Math.max(0, Math.min(5, li + (BAY[(px & 3) + ((py & 3) << 2)] > 10 ? 1 : BAY[(px & 3) + ((py & 3) << 2)] < 3 ? -1 : 0)));
          col = ramp[li];
          // suv bo'yidagi ho'l qum
          if (typeAt(wx + 4, wy, px, py, 18) === 2 || typeAt(wx, wy + 4, px, py, 18) === 2 || typeAt(wx - 4, wy, px, py, 18) === 2 || typeAt(wx, wy - 4, px, py, 18) === 2) col = WET;
          // o't chegarasida to'q chiziq (qum/tuproq ustiga o't qirrasi)
          else if (!TB.STYLE_I && (t === 0 || t === 4) && typeAt(wx, wy + 3, px, py, 18) === 1) col = EDGE; // ink: yashil chiziq yo'q (shovqinli manba)
          // mayda detallar: o't tutamlari, toshchalar
          const h = H(px, py, 3);
          if (h < 0.006 && (t === 0 || t === 4)) col = ramp[5];
          else if (h > 0.996 && (t === 1 || t === 3)) col = RAMP.gravel[1];
          // ink: nuqtali to'r (dot-grid) zamin, har 4 pikselda bir nuqta
          if (TB.STYLE_I && !TB.NODOT && (px & 3) === 0 && (py & 3) === 0) col = INK_DOT;
          // ink: rampa (qiyalik) yuzasi diagonal shtrix bilan, kirish joyi ajralib tursin
          if (TB.STYLE_I && S.ramp && t !== 6 && S.ramp[(Math.min(Hh - 1, Math.floor(wy / T)) * W) + Math.min(W - 1, Math.floor(wx / T))] && ((px + py) % (RELIEF ? 9 : 4)) === 0) col = [0x9a, 0x96, 0x8b];
          // ink: jar tubi (chuqurlik) qoramtir, diagonal grafit shtrix bilan; devorlar keyin ustidan chiziladi
          if (TB.STYLE_I && t === 6) {
            col = TB.CLIFF === 'A2' ? (((px + py) & 1) === 0 ? INK_LINE : [0x3a, 0x3c, 0x3e]) : (((px + py) & 3) === 0 ? INK_LINE : [0x9a, 0x96, 0x8b]);
            const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
            // yaqin (quyi) chekka: qalin to'g'ri chiziq, katak chegarasida
            if ((wx % T > T - 2.5 && tAt(tx + 1, ty) !== 6) || (wy % T > T - 2.5 && tAt(tx, ty + 1) !== 6)) col = INK_LINE;
          }
        }
        const fi = Math.min(Hh - 1, wy / T | 0) * W + Math.min(W - 1, wx / T | 0);
        if (RELIEF) {
          // relief: tepa/devor yuzasi ko'rinish nuri bilan aniqlandi; eski devor chizilmaydi
          const lv = relW.idx >= 0 ? TB.reliefH(S, relW.idx) : 0;
          if (!isW && !relW.wall) {
            // tepalik devori tagida yarim katakcha soya (pastki tomonda, devorga yaqin)
            const tx0 = Math.floor(wx / T), ty0 = Math.floor(wy / T);
            const fxr = wx - tx0 * T, fyr = wy - ty0 * T;
            const hAtT = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= Hh) ? -9 : TB.reliefH(S, ty * W + tx);
            if ((fxr > T - 16 && hAtT(tx0 + 1, ty0) > lv) || (fyr > T - 16 && hAtT(tx0, ty0 + 1) > lv)) col = [col[0] * 0.55 | 0, col[1] * 0.55 | 0, col[2] * 0.55 | 0];
            // tepalikning orqa qirrasi: ingichka kontur (pastki qo'shni past bo'lsa)
            if (lv >= 1 && ((fxr < 1.5 && hAtT(tx0 - 1, ty0) < lv) || (fyr < 1.5 && hAtT(tx0, ty0 - 1) < lv))) col = INK_LINE;
            const f = lv >= 2 ? 1.07 : lv >= 1 ? 1.035 : lv < 0 ? 0.6 : 1;
            col = [Math.min(255, col[0] * f) | 0, Math.min(255, col[1] * f) | 0, Math.min(255, col[2] * f) | 0];
            // past yer: siyrak diagonal grafit shtrix (suv emas)

          }
        } else if (HE && FLAT[fi]) {
          const h0 = HE[fi];
          if (!isW && h0 !== 0) { const f = TB.STYLE_I ? (h0 >= 1 ? 0.97 : 0.9) : (h0 >= 1 ? 1 + 0.1 * h0 : 0.8); col = [Math.min(255, col[0] * f) | 0, Math.min(255, col[1] * f) | 0, Math.min(255, col[2] * f) | 0]; }
        } else if (HE) {
          // yuqoridagi (ekranda) baland yer shu nuqtani devor bilan yopadimi?
          const h0 = heAt(wx, wy, px, py);
          let face = 0, top = 0;
          // ink: devor notekis, tishli tosh ustunlar (har ustun uchun turli balandlik)
          // ink: tosh ustunlar, har ustun 5px kenglikda, balandligi o'z ustuniga bog'liq
          const colId = Math.floor(px / 5);
          const tooth = FACE + 2; // ink: chekka to'g'ri (2:1), notekislik faqat toshlarda
          for (let s = 2; s <= FACE + 2; s += 2) {
            if (s > tooth) break;
            const hu = heAt(wx - s, wy - s, px, py - s);
            if (hu - h0 >= 0.75) { face = s; top = hu; break; }
          }
          if (face && !isW && !TB.STYLE_I) {
            // devor: vertikal qatlamlar, pastga qarab qorayadi, tepasida yorug' lab
            const v = nSmall[(k + px * 31) & 65535] * 0.5 + ((px * 7) % 5) / 10 + bay * 0.3 - face / (FACE * 2.2);
            col = face <= 2 ? LIP : CLIFF[Math.max(0, Math.min(5, Math.floor(v * 6)))];
            if (face > FACE - 2) col = [col[0] * 0.7 | 0, col[1] * 0.7 | 0, col[2] * 0.7 | 0];
            // ink: jar devori vertikal shtrix bilan (grafit chiziq + qog'oz), chetida qalin chiziq
            if (TB.STYLE_I) {
              // ink: ikki devor yuzi ikki zichlikda (tayl diagonali juftligi bo'yicha): izometrik ajralish
              const tw = ((Math.floor(wx / T) - Math.floor(wy / T)) & 1) === 0;
              col = face <= 2 ? INK_LINE : (px % 5 === 0 ? INK_LINE : (face <= 3 ? [0xf2, 0xf0, 0xeb] : ((colId & 1) ? CLIFF_PAPER : [0xbd, 0xb6, 0xa5]))); if (face > 2 && face <= 4 && !(px % 5 === 0)) col = [0xf2, 0xf0, 0xeb];
            }
          } else if (face && isW) {
            col = [col[0] * 0.55 | 0, col[1] * 0.55 | 0, col[2] * 0.6 | 0];
          } else if (!isW) {
            // daraja bo'yicha yorug'lik: tepalik yorug'roq, chuqurlik to'qroq
            const A2 = TB.CLIFF === 'A2';
            const f = TB.STYLE_I ? (A2 ? (h0 >= 1 ? 1 : h0 < 0 ? 0.8 : 1) : (h0 >= 1 ? 0.93 : h0 < 0 ? 0.9 : 1)) : (h0 >= 1 ? 1 + 0.1 * Math.floor(h0) : h0 < 0 ? 0.8 : h0 > 0 ? 1.05 : 1);
            if (f !== 1) col = [Math.min(255, col[0] * f) | 0, Math.min(255, col[1] * f) | 0, Math.min(255, col[2] * f) | 0];
            // A2: past yer siyrak gorizontal shtrix bilan ajraladi
            if (A2) {
              // past tub: to'qroq, siyrak diagonal shtrix (suv emas); keng soya baland yer tomondan; near qirra kontur
              const hR = heAt(wx - 6, wy - 6, px, py - 6), hF = heAt(wx + 3, wy + 3, px, py + 3), hB = heAt(wx - 3, wy - 3, px, py - 3);
              if (h0 <= 0 && hR > h0 + 0.5) col = [col[0] * 0.7 | 0, col[1] * 0.7 | 0, col[2] * 0.7 | 0]; // keng soya (baland yer tagidagi past yer)
              if (h0 < 0) {
                if ((px + py) % 9 === 0) col = [0x5e, 0x5a, 0x50];
                if (hF >= 0 && hF > h0 + 0.5) col = INK_LINE; // past yerning yaqin qirrasi
              } else if (h0 >= 1 && hB < h0 - 0.5) col = INK_LINE; // baland yerning orqa qirrasi
            }
            // pastki qirra oldida soya (sharq/janubga qaragan yonbag'ir)
            const hd = heAt(wx + 4, wy + 4, px, py + 4);
            if (TB.STYLE_I) { /* ink: LIP/RIM chizilmaydi */ }
            else if (h0 - hd >= 0.75) col = LIP;
            // orqa qirra: tepalik ortidagi past yer bilan chegara to'q chiziq
            else if (!TB.STYLE_I && h0 - heAt(wx - 3, wy - 3, px, py - 3) >= 0.75) col = RIM;
          }
        }
        // relief: yon devor (tepa emas) quyuq grafit, tosh devor tusi bilan
        if (relW && relW.wall) {
          // devor: to'ldirilgan, ikki xil tus (4 pikselli blok), zich vertikal shtrix, ustki qirrada qalin kontur
          const topZ = TB.Lift.liftPx(TB.reliefH(S, relW.idx));
          if (topZ - relW.z < 2) col = INK_LINE;
          else if (px % 3 === 0) col = [0x8f, 0x8a, 0x7e];
          else col = ((px >> 2) & 1) ? [0xd3, 0xcd, 0xbf] : [0xbd, 0xb6, 0xa5];
        }
        const o = (py * cw + px) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // Qoyalar: voksel tosh to'plamlari (orqadan oldinga)
    const order = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (S.terrain[y * W + x] === 3) order.push([x, y]);
    order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    for (const [x, y] of order) {
      for (let k = 0; k < 2; k++) {
        const wx = (x + 0.3 + H(x, y, 30 + k) * 0.5) * T, wy = (y + 0.3 + H(x, y, 40 + k) * 0.5) * T;
        const sx = Math.round(wx - wy - TOX), sy = Math.round((wx + wy) / 2 - TOY - (RELIEF ? TB.Lift.liftPx(TB.reliefH(S, y * W + x)) : 0));
        const v = Math.floor(H(x, y, 50 + k) * 6);
        const sc = Math.round((0.9 + H(x, y, 60 + k) * 0.5) * 4) / 4;
        const sp = TB.STYLE_I ? flatRockSprite(v, sc) : TB.VX.sprite('vrock|' + v + '|' + sc, () => TB.VX.render(TB.VXM.nature('rock', v), H(v, 1, 9) * 6, 2, 1, { scale: sc }));
        g.drawImage(sp.c, sx - sp.ox, sy - sp.oy);
      }
    }
    // ink: plato chekkasiga tosh ustunlar (notekis, qatlamli). Sprite'lar bir marta keshlanadi.
    if (TB.STYLE_I && !RELIEF) {
      const stoneCache = new Map();
      stoneGrid = new Map();
      const stoneSprite = (seed) => {
        if (stoneCache.has(seed)) return stoneCache.get(seed);
        let st = (seed * 2654435761) >>> 0 || 1; const rnd = () => (st = (st * 1664525 + 1013904223) >>> 0) / 4294967296;
        const SW = 16 + Math.round(rnd() * 10), SH = Math.round(SW * (1.4 + rnd() * 0.8)), SC = 2;
        const cv = TB.PX.canvas((SW + 6) * SC, (SH + 14) * SC), sg = cv.getContext('2d');
        sg.scale(SC, SC); sg.translate(3, 3); sg.lineJoin = 'round';
        const cx = SW / 2, cy = SW * 0.22, rx = SW / 2, ry = SW * (0.2 + rnd() * 0.1);
        const n = 5 + Math.floor(rnd() * 3), top = [];
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.4, q = 0.85 + rnd() * 0.2;
          top.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q * (rnd() < 0.5 ? 0.8 : 1.1)]);
        }
        top.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
        const tipL = top.reduce((a, q) => (q[0] < a[0] ? q : a)), tipR = top.reduce((a, q) => (q[0] > a[0] ? q : a));
        const bot = SH * 0.92, bl = [cx - rx * (1.1 + rnd() * 0.1), bot + rnd() * 1.5], br = [cx + rx * (1.1 + rnd() * 0.1), bot + rnd() * 1.5];
        const mid = [cx + (rnd() - 0.5) * SW * 0.2, cy + ry * 0.25]; // umumiy pastki qirra nuqtasi
        const brk = [mid[0] - SW * 0.04, bot + 1];
        const path = (pts) => { sg.beginPath(); sg.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sg.lineTo(pts[i][0], pts[i][1]); sg.closePath(); };
        const shadowPts = [tipL, mid, brk, bl, [tipL[0] - 0.5, tipL[1] + 3]];
        path(shadowPts); sg.fillStyle = '#8c8676'; sg.fill(); sg.strokeStyle = '#1e2022'; sg.lineWidth = 0.75; sg.stroke();
        path([tipR, mid, [brk[0] + SW * 0.1, brk[1] - SH * 0.04], br, [tipR[0] + 0.5, tipR[1] + 3]]);
        sg.fillStyle = '#c4bda9'; sg.fill(); sg.stroke();
        // yon yuzga faset (qiya siniq chiziq)
        sg.beginPath(); sg.moveTo(mid[0] + SW * 0.12, mid[1] + SH * 0.1); sg.lineTo(br[0] - SW * 0.05, bot * 0.55); sg.stroke();
        path(top); sg.fillStyle = '#f2f0eb'; sg.fill(); sg.lineWidth = 1.5; sg.stroke();
        sg.save(); path(shadowPts); sg.clip();
        sg.strokeStyle = 'rgba(30,32,34,0.75)'; sg.lineWidth = 0.6;
        for (let x = -SH; x < SW * 2; x += 2.6) { sg.beginPath(); sg.moveTo(x, 0); sg.lineTo(x + SH, SH); sg.stroke(); }
        sg.restore();
        const out = { c: cv, w: (SW + 6), h: (SH + 14) };
        stoneCache.set(seed, out); return out;
      };
      const hAt = (i) => S.height[i];
      // ko'prik kataklari va ularga tutash chekka: u yerda tosh qo'yilmaydi
      const brT = new Set();
      for (const e of S.entities || []) if (e.kind === 'bridge') for (const t of e.tiles) brT.add(t);
      for (let y = 0; y < Hh - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i = y * W + x, h = hAt(i);
        if (S.terrain[i] === TB.T.CHASM || S.terrain[i] === 2) continue;
        // +x qirrasi (o'ng pastga) va +y qirrasi (chap pastga) tushgan bo'lsa
        const dx = hAt(i + 1) < h - 0.5 || S.terrain[i + 1] === TB.T.CHASM, dy = hAt(i + W) < h - 0.5 || S.terrain[i + W] === TB.T.CHASM;
        const bx = x > 0 && hAt(i - 1) < h - 0.5, by = y > 0 && hAt(i - W) < h - 0.5;
        if (!dx && !dy && !bx && !by) continue;
        // TEST: uchta devor varianti (?cliff=A|B|C); tosh ustunlari o'rniga chiziladi
        if (TB.CLIFF && TB.STYLE_I) {
          const hh = (j) => S.height[j], cap = (v) => Math.min(3, v);
          const walls = [];
          const E0 = TB.CLIFF === 'A2' ? 0 : 0.08, E1 = TB.CLIFF === 'A2' ? 1 : 0.92; // A2: devorlar qo'shnisiga tutashadi
          if (dx && !brT.has(i + 1)) walls.push({ f: 'dx', ch: S.terrain[i + 1] === TB.T.CHASM, x0: (x + 1) * T, y0: (y + E0) * T, x1: (x + 1) * T, y1: (y + E1) * T, d: S.terrain[i + 1] === TB.T.CHASM ? (TB.CLIFF === 'A2' ? 1.2 : 3) : cap(h - hh(i + 1)) });
          if (dy && !brT.has(i + W)) walls.push({ f: 'dy', ch: S.terrain[i + W] === TB.T.CHASM, x0: (x + E0) * T, y0: (y + 1) * T, x1: (x + E1) * T, y1: (y + 1) * T, d: S.terrain[i + W] === TB.T.CHASM ? (TB.CLIFF === 'A2' ? 1.2 : 3) : cap(h - hh(i + W)) });
          for (const wl of walls) {
            const A2 = TB.CLIFF === 'A2';
            const hgt = wl.d * (A2 ? (wl.ch ? 14 : 16) : 7);
            if (hgt <= 0) continue;
            const P2 = (wx, wy) => [wx - wy - TOX, (wx + wy) / 2 - TOY];
            const seg = 8, top = [], jit = (k, a) => ((((x * 131 + y * 17 + k * 29 + a * 7) * 2654435761) >>> 0) / 4294967296 - 0.5);
            for (let k = 0; k <= seg; k++) {
              const t = k / seg, wx = wl.x0 + (wl.x1 - wl.x0) * t, wy = wl.y0 + (wl.y1 - wl.y0) * t;
              let [sx, sy] = P2(wx, wy);
              if (TB.CLIFF === 'C') { sx += jit(k, 1) * 4.5; sy += jit(k, 2) * 3; }
              top.push([sx, sy]);
            }
            const quad = (a, b, dy0, dy1, fill) => {
              g.beginPath(); g.moveTo(a[0], a[1] + dy0); g.lineTo(b[0], b[1] + dy0); g.lineTo(b[0], b[1] + dy1); g.lineTo(a[0], a[1] + dy1); g.closePath();
              g.fillStyle = fill; g.fill();
            };
            const edgeLine = (dy0, dy1, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(top[0][0], top[0][1] + dy0); for (let k = 1; k <= seg; k++) g.lineTo(top[k][0], top[k][1] + dy0); g.stroke(); };
            if (A2) {
              // A2: yaxlit, to'g'ri pastki chiziq (tapering yo'q), bir xil zichlikdagi shtrix (ekran x bo'yicha), ikki yuz turli tonda
              const bot = top.map((pt) => [pt[0], pt[1] + hgt]);
              const base = wl.ch ? ['#e6e2d8', '#d6d1c3'] : ['#c4bda9', '#b3ad9b'];
              const fill = wl.f === 'dy' ? base[1] : base[0];
              g.beginPath(); g.moveTo(top[0][0], top[0][1]);
              for (let k = 1; k <= seg; k++) g.lineTo(top[k][0], top[k][1]);
              for (let k = seg; k >= 0; k--) g.lineTo(bot[k][0], bot[k][1]);
              g.closePath(); g.fillStyle = fill; g.fill();
              const xa = top[0][0], xb = top[seg][0], ya = top[0][1], yb = top[seg][1];
              const slope = xb !== xa ? (yb - ya) / (xb - xa) : 0;
              g.strokeStyle = 'rgba(30,32,34,0.55)'; g.lineWidth = 0.6;
              for (let x = Math.ceil(Math.min(xa, xb) / 3) * 3; x <= Math.max(xa, xb); x += 3) {
                const yy = ya + (x - xa) * slope;
                g.beginPath(); g.moveTo(x, yy + 1.5); g.lineTo(x, yy + hgt - 2); g.stroke();
              }
              g.fillStyle = '#8c8676';
              g.beginPath(); g.moveTo(bot[0][0], bot[0][1] - 1.5);
              for (let k = 1; k <= seg; k++) g.lineTo(bot[k][0], bot[k][1] - 1.5);
              for (let k = seg; k >= 0; k--) g.lineTo(bot[k][0], bot[k][1] + 1);
              g.closePath(); g.fill();
              g.strokeStyle = '#1e2022'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(top[0][0], top[0][1]);
              for (let k = 1; k <= seg; k++) g.lineTo(top[k][0], top[k][1]); g.stroke();
              continue;
            }
            if (TB.CLIFF === 'B') {
              // qatlamli zinapoya: ikki pog'ona, har biri o'z soyasi bilan
              const hb = hgt / 2;
              for (let k = 0; k < seg; k++) quad(top[k], top[k + 1], 0, hb, '#d8d3c6');
              for (let k = 0; k < seg; k++) quad(top[k], top[k + 1], hb, hgt, '#b9b3a1');
              edgeLine(hb, hb, '#1e2022', 1);
              edgeLine(0, 0, '#1e2022', 1.5);
              edgeLine(hgt, hgt, '#1e2022', 1.5);
              g.strokeStyle = '#1e2022'; g.lineWidth = 0.5;
              for (let k = 0; k <= seg; k++) { g.beginPath(); g.moveTo(top[k][0], top[k][1] + hb); g.lineTo(top[k][0], top[k][1] + hgt); g.stroke(); }
            } else {
              // A (toza geometrik) va C (qo'lda chizilgan): devor, vertikal shtrix
              for (let k = 0; k < seg; k++) quad(top[k], top[k + 1], 0, hgt, '#e6e2d8');
              g.strokeStyle = '#1e2022'; g.lineWidth = 0.6;
              for (let k = 0; k <= seg * 3; k++) {
                const t = k / (seg * 3), j = Math.min(seg - 1, Math.floor(t * seg)), u = t * seg - j;
                const sx = top[j][0] + (top[j + 1][0] - top[j][0]) * u, sy = top[j][1] + (top[j + 1][1] - top[j][1]) * u;
                g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + hgt); g.stroke();
              }
              edgeLine(0, 0, '#1e2022', 1.5);
              edgeLine(hgt, hgt, '#1e2022', 1);
            }
          }
          continue;
        }
        const cnt = 6;
        for (let k = 0; k < cnt; k++) {
          const f = (k + 0.5) / cnt, seed = (x * 131 + y * 17 + k * 7 + 1) | 0;
          const sp = stoneSprite(seed % 12 + 1);
          const pair = (k % 2) ? 0.18 : -0.12; // juft toshlar: pastroq ikkinchi qator
          const sc = 0.8 + ((seed * 37) % 10) / 40;
          const dest = [];
          // rampa (chiqish yo'li) va uning qo'shnisida tosh qo'yilmaydi
          const rmp = (j) => !!(S.ramp && S.ramp[j]);
          if (dx && !brT.has(i + 1) && !rmp(i) && !rmp(i + 1)) dest.push([(x + 1) * T, (y + f) * T, S.terrain[i + 1] === TB.T.CHASM]);
          if (dy && !brT.has(i + W) && !rmp(i) && !rmp(i + W)) dest.push([(x + f) * T, (y + 1) * T, S.terrain[i + W] === TB.T.CHASM]);
          if (bx && !rmp(i) && !rmp(i - 1)) dest.push([x * T, (y + f) * T, false]);
          if (by && !rmp(i) && !rmp(i - W)) dest.push([(x + f) * T, y * T, false]);
          for (const [wx, wy, sink] of dest) {
            const sx = Math.round(wx - wy - TOX + pair * T), sy = Math.round((wx + wy) / 2 - TOY + (k % 2) * 3);
            const q = sink ? sc * 0.6 : sc, dy2 = sink ? 9 : 4;
            const rx = sx - sp.w * q / 2, ry = sy - sp.h * q + dy2, rw = sp.w * q, rh = sp.h * q;
            g.drawImage(sp.c, rx, ry, rw, rh);
            const rec = { x: rx, y: ry, w: rw, h: rh, c: sp.c, d: wx + wy };
            const gk = Math.floor(rx / 64) + ',' + Math.floor(ry / 64);
            if (!stoneGrid.has(gk)) stoneGrid.set(gk, []);
            stoneGrid.get(gk).push(rec);
          }
        }
      }
    }
    terrain = c;

    // Daraxtlar ro'yxati (ob'ektlar bilan birga saralanadi)
    trees = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      if (S.terrain[y * W + x] !== 4) continue;
      const n = 1 + Math.floor(H(x, y, 70) * 2.2);
      // ink: suv qirg'og'idagi daraxt suvdan uzoqroq chiziladi (sprite suv ustiga chiqmasin)
      let awX = 0, awY = 0;
      if (TB.STYLE_I) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < Hh && S.terrain[yy * W + xx] === TB.T.WATER) { awX -= dx; awY -= dy; }
      }
      for (let k = 0; k < n; k++) {
        trees.push({ x: (x + 0.2 + H(x, y, 71 + k) * 0.6 + awX * 0.3) * T, y: (y + 0.2 + H(x, y, 75 + k) * 0.6 + awY * 0.3) * T, v: Math.floor(H(x, y, 80 + k) * 4), s: 0.75 + H(x, y, 85 + k) * 0.45, tile: y * W + x });
      }
    }

    // Mini-xarita
    const m = document.createElement('canvas'); m.width = W; m.height = Hh;
    const mg = m.getContext('2d');
    // Ink: mini-xarita asosiy xarita bilan bir xil qog'oz palitrasida (klassik ranglar ink'da aralashmasin)
    const MC = TB.STYLE_I ? ['#e4dfd2', '#d6cdb4', '#2B5B84', '#8a8d8f', '#7d8170', '#1e2022', '#2a2c2e'] : ['#557a36', '#b09a66', '#1f4e70', '#6a645a', '#2f5220', '#050805', '#120d08'];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { mg.fillStyle = MC[S.terrain[y * W + x]]; mg.fillRect(x, y, 1, 1); }
    // Relyef: baland joylar yorug'roq, chuqurliklar qorong'iroq; jarlik chetlari to'q chiziq, qiyaliklar qum rang
    if (S.height) for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = S.terrain[i];
      if (t === 5 || t === 2 || t === 6) continue;
      const h = S.height[i];
      if (S.ramp && S.ramp[i]) { mg.fillStyle = TB.STYLE_I ? 'rgba(30,32,34,0.25)' : 'rgba(200,170,110,0.55)'; mg.fillRect(x, y, 1, 1); continue; }
      if (h > 0) { mg.fillStyle = TB.STYLE_I ? `rgba(255,255,255,${0.35 * h})` : `rgba(255,250,210,${0.13 * h})`; mg.fillRect(x, y, 1, 1); }
      else if (h < 0) { mg.fillStyle = TB.STYLE_I ? 'rgba(30,32,34,0.3)' : 'rgba(0,0,0,0.22)'; mg.fillRect(x, y, 1, 1); }
      const lower = (j) => S.height[j] < h && !(S.ramp && S.ramp[j]);
      if ((x + 1 < W && lower(i + 1)) || (y + 1 < Hh && lower(i + W))) { mg.fillStyle = TB.STYLE_I ? 'rgba(30,32,34,0.8)' : 'rgba(20,16,10,0.5)'; mg.fillRect(x, y, 1, 1); }
    }
    miniBase = m;

    // Tuman rasmi xarita chetidan 2 katak kengroq (chetdagi qoyalar ham yopilsin)
    fogCanvas = document.createElement('canvas'); fogCanvas.width = W + 4; fogCanvas.height = Hh + 4;
    fogCtx = fogCanvas.getContext('2d'); fogImg = fogCtx.createImageData(W + 4, Hh + 4);
    for (let i = 0; i < fogImg.data.length; i += 4) fogImg.data[i + 3] = 255;
    vignette = null;
    // Piksel-art uchun yerning kichik, palitraga keltirilgan nusxasi
    // Yer to'g'ridan-to'g'ri piksel-art sifatida yaratiladi (PSC = 1), alohida nusxa kerak emas
    terrainPx = terrain;
    TB.PX.clear();
  }

  // ---------- Binolar ----------
  // ---------- Soya niqobi (piksel-art rejim) ----------
  // Har bir obyektning soyasi yagona shMask ga qora siluet (alpha 255) bo'lib yig'iladi, keyin yer qatlamiga
  // SHADOW_ALPHA bilan bir marta qo'yiladi: ustma-ust tushgan soyalar qoraymaydi. Sprite'larning o'zida soya yo'q.
  const SHADOW_ALPHA = 92;
  const stats = { shDirect: 0, layers: [], order: [], puts: [], recording: false };
  let shMask = null, shCtx = null;
  // Voksel bo'lmagan (PX) sprite uchun siluet: alpha bo'yicha qora nusxa, o'ng-pastga biroz siljigan
  function silOf(sp) {
    if (sp.sh) return sp.sh;
    const dx = 3, dy = 2, c = TB.PX.canvas(sp.c.width + dx, sp.c.height + dy), cg = c.getContext('2d');
    cg.drawImage(sp.c, dx, dy);
    const im = cg.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let o = 0; o < d.length; o += 4) { const on = d[o + 3] >= 30; d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = on ? 255 : 0; }
    cg.putImageData(im, 0, 0);
    sp.sh = { c, ox: sp.ox, oy: sp.oy };
    return sp.sh;
  }
  // vec = true: vektor rejim (kamera va zoom transformi bilan), aks holda piksel koordinatalari
  function maskBegin(g, vec = false) {
    const W = g.canvas.width, H = g.canvas.height;
    if (!shMask || shMask.width !== W || shMask.height !== H) { shMask = TB.PX.canvas(W, H); shCtx = shMask.getContext('2d'); }
    shCtx.setTransform(1, 0, 0, 1, 0, 0); shCtx.clearRect(0, 0, W, H); shCtx.imageSmoothingEnabled = false;
    if (vec) shCtx.setTransform(g.getTransform());
  }
  // Siluetni niqobga qo'yish; (ax, ay) — sprite anchor nuqtasi (model markazining yerdagi nuqtasi)
  function maskPut(sp, ax, ay) { const s = silOf(sp); shCtx.drawImage(s.c, Math.round(ax) - s.ox, Math.round(ay) - s.oy); }
  // Niqobni yer qatlamiga bir marta qo'yish (SHADOW_ALPHA bilan)
  function maskFlush(g) {
    if (TB.STYLE_I && TB.NOHATCH) return;
    if (TB.STYLE_I) {
      // ink-art: soya diagonal shtrix bilan (grafit chiziqlar), niqob bo'yicha kesiladi
      if (!inkHatch) {
        const hc = TB.PX.canvas(6, 6), hg = hc.getContext('2d');
        hg.strokeStyle = 'rgba(30,32,34,0.9)'; hg.lineWidth = 1;
        hg.beginPath(); hg.moveTo(-1, 6); hg.lineTo(6, -1); hg.moveTo(-1, 0); hg.lineTo(0, -1); hg.moveTo(5, 7); hg.lineTo(7, 5); hg.stroke();
        inkHatch = g.createPattern(hc, 'repeat');
      }
      // ink: vaqtinchalik kanvas har kadr yaratilmaydi, bir marta ajratiladi va qayta ishlatiladi
      if (!inkTmp || inkTmp.width !== shMask.width || inkTmp.height !== shMask.height) inkTmp = TB.PX.canvas(shMask.width, shMask.height);
      const tmp = inkTmp, tg = tmp.getContext('2d');
      tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, tmp.width, tmp.height);
      tg.drawImage(shMask, 0, 0);
      tg.globalCompositeOperation = 'source-in'; tg.fillStyle = inkHatch; tg.fillRect(0, 0, tmp.width, tmp.height);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.85; g.imageSmoothingEnabled = false;
      g.drawImage(tmp, 0, 0); g.restore();
      stats.layers.push('shadow');
      return;
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = SHADOW_ALPHA / 255; g.imageSmoothingEnabled = false;
    g.drawImage(shMask, 0, 0); g.restore();
    stats.layers.push('shadow');
  }
  let inkHatch = null, inkTmp = null;
  // ink: soya ikki qatlamda. Qo'zg'almas narsalar (daraxt, bino, ruda, quduq) soyasi shtrix bilan keshlanadi
  // va faqat ob'ektlar o'zgarganda (yoki kamera siljiganda) qayta chiziladi. Birliklar soyasi har kadr,
  // shtrixsiz, bir tusli (kichik) qilib chiziladi.
  let shCache = null, shCacheKey = '';
  function inkShadowFrame(g, S, list, groundSp, cam, pxItem, Z) {
    const isU = (it) => !!(it.e && it.e.t === 'u');
    // Qo'zg'almas obyektlar: butun xarita bo'yicha (ekran kesimiga bog'liq emas)
    const statics = [];
    for (const t of trees) statics.push({ tree: t });
    for (const e of S.entities) if (!e.dead && e.t !== 'u' && e.kind !== 'bridge' && TB.E.visibleToPlayer(S, e)) statics.push({ e });
    let h = statics.length;
    for (const it of statics) {
      const x = it.tree ? it.tree.x : it.e.x, y = it.tree ? it.tree.y : it.e.y;
      h = (h * 31 + Math.round(x * 4) + Math.round(y * 4) * 7 + (it.tree ? it.tree.v * 3 + 1 : (it.e.owner || 0) * 5 + it.e.kind.length)) | 0;
    }
    dbgShadowIds = statics.filter((it) => it.e).map((it) => it.e.id);
    const cw = terrain.width, ch = terrain.height;
    const key = h + '|' + cw + 'x' + ch;
    if (!shCache || shCache.width !== cw || shCache.height !== ch) { shCache = TB.PX.canvas(cw, ch); shCacheKey = ''; }
    if (key !== shCacheKey) {
      // kesh kamera holatiga bog'liq emas: kanvas koordinatasi = terrain koordinatasi (kamera TOX,TOY da)
      const sCx = cam.x, sCy = cam.y, sOX = OX, sOY = OY;
      cam.x = TOX; cam.y = TOY; OX = -TOX; OY = -TOY;
      try {
        const cg = shCache.getContext('2d');
        cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, cw, ch);
        maskBegin({ canvas: { width: cw, height: ch } });
        for (const it of statics) pxItem(it, true);
        maskFlush(cg);
      } finally { cam.x = sCx; cam.y = sCy; OX = sOX; OY = sOY; }
      shCacheKey = key;
    }
    // keshni xuddi zamin kabi, kamera siljishi bo'yicha joylash
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.drawImage(shCache, Math.round((TOX - cam.x) * Z), Math.round((TOY - cam.y) * Z));
    g.restore();
    // dinamik qism: birliklar va ruda/quduq soyasi — shtrixsiz, yengil bir tusda
    maskBegin(g);
    for (const [sp, qx, qy] of groundSp) maskPut(sp, qx, qy);
    for (const it of list) if (isU(it)) pxItem(it, true);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.3; g.imageSmoothingEnabled = false; g.drawImage(shMask, 0, 0); g.restore();
  }

  // Voksel sprite va uning soya siluetini birga keshlaydi (mk(ex): render, ex — qo'shimcha opsiyalar)
  function vxSpr(key, mk) {
    return TB.VX.sprite(key, () => { const sp = mk({}); sp.sh = mk({ shadowOnly: true }); return sp; });
  }
  // Sprite'ni ekranga (sh = false) yoki soya niqobiga (sh = true) qo'yish; (ax, ay) — anchor
  function putSp(g, sp, ax, ay, sh, tag = '') {
    if (stats.recording) stats.puts.push({ tag, sh: !!sh, w: sp.c.width, h: sp.c.height, blackOk: sh ? silBlackOk(silOf(sp)) : null });
    if (sh) maskPut(sp, ax, ay); else g.drawImage(sp.c, ax - sp.ox, ay - sp.oy);
  }
  // Sinov: siluet barcha piksellari qora va alpha 0 yoki 255 ekanini tekshiradi
  function silBlackOk(sil) {
    const d = sil.c.getContext('2d').getImageData(0, 0, sil.c.width, sil.c.height).data;
    for (let o = 0; o < d.length; o += 4) {
      if (d[o + 3] !== 0 && d[o + 3] !== 255) return false;
      if (d[o + 3] === 255 && (d[o] || d[o + 1] || d[o + 2])) return false;
    }
    return true;
  }

  // ---------- Sprite binolar (sinov): img/sprite/ dagi tayyor rasmlar, footprint bo'yicha ----------
  const SPR = {};
  let sprLoaded = false;
  function loadSpr() {
    if (sprLoaded) return; sprLoaded = true;
    const set = TB.STYLE_S ? 'cold' : 'warm';
    // ?proto=1: radar va refinery yangi uslubdagi prototiplar bilan almashtiriladi (faqat sinov)
    const proto = /[?&]proto=1\b/.test(location.search);
    for (const k of ['hq', 'power', 'barracks', 'factory', 'tech']) { const im = new Image(); im.src = `img/sprite/${k}-${set}.png`; SPR[k] = im; }
    // prototiplar: har fraksiya uchun alohida san'at (ko'k va qizil)
    for (const k of ['radar', 'refinery']) {
      for (const fac of ['blue', 'red']) { const im = new Image(); im.src = `img/sprite/proto/${k}-${fac}-${set}.png`; SPR[`${k}-${fac}`] = im; }
    }
    if (!proto) { for (const k of ['radar', 'refinery']) { const im = new Image(); im.src = `img/sprite/${k}-${set}.png`; SPR[k] = im; } }
    // ?fsty=1: har fraksiya o'z uslubida (Ittifoq = Futuristik, Legion = Sanoat), hq va power uchun
    for (const fac of ['ittifoq', 'legion']) for (const k of ['hq', 'power']) { const im = new Image(); im.src = `img/sprite/faction/${fac}-${k}-${set}.png`; SPR[`${fac}-${k}`] = im; }
  }
  // Qaytaradi: true, agar bino sprite bilan chizilgan bo'lsa (faqat sinov uslublarida)
  function drawSprBuilding(g, e, L, sh) {
    if (!(TB.STYLE_T || TB.STYLE_S)) return false;
    loadSpr();
    const tmF = TB.TEAMS[e.owner];
    const protoKind = (e.kind === 'radar' || e.kind === 'refinery') && /[?&]proto=1\b/.test(location.search);
    const fstyKind = (e.kind === 'hq' || e.kind === 'power') && /[?&]fsty=1\b/.test(location.search);
    const im = protoKind ? SPR[`${e.kind}-${tmF && tmF.id === 1 ? 'red' : 'blue'}`]
      : fstyKind ? SPR[`${tmF && tmF.id === 1 ? 'legion' : 'ittifoq'}-${e.kind}`]
      : SPR[e.kind];
    if (!im || !im.complete || !im.naturalWidth) return false;
    const d = TB.BUILDINGS[e.kind], T = TB.TILE;
    const left = L(e.tx * T, (e.ty + d.h) * T), right = L((e.tx + d.w) * T, e.ty * T), bot = L((e.tx + d.w) * T, (e.ty + d.h) * T);
    const fw = right[0] - left[0];                                  // footprint'ning ekran kengligi
    // Qo'shni binolar va birliklar orasida bo'shliq qolishi uchun sprite footprint'dan kichikroq (82%)
    // HQ va stansiya (fsty) old qo'shnisini yopmasligi uchun kichikroq chiziladi
    const sc = (protoKind || fstyKind) ? 0.66 : 0.82;
    const w = Math.round(fw * sc), h = Math.round(w * im.naturalHeight / im.naturalWidth);
    const x = Math.round((left[0] + right[0]) / 2 - w / 2), y = Math.round(bot[1] - h - fw * 0.09); // pastki markaz footprint'ning old tomonida
    const top = L(e.tx * T, e.ty * T)[1];
    if (sh) {                                                       // soya: faqat footprint ichida, o'yin yo'nalishida
      const tp = L(e.tx * T, e.ty * T), rt = L((e.tx + d.w) * T, e.ty * T), bt = L((e.tx + d.w) * T, (e.ty + d.h) * T), lf = L(e.tx * T, (e.ty + d.h) * T);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.moveTo(tp[0], tp[1]); g.lineTo(rt[0], rt[1]); g.lineTo(bt[0], bt[1]); g.lineTo(lf[0], lf[1]); g.closePath(); g.fill();
      return true;
    }
    g.drawImage(im, x, y, w, h);
    // fraksiya rangi: san'at ichida (ko'k yoki qizil versiya), bayroqcha va chiziq yo'q
    return true;
  }
  function drawBuilding(g, kind, tm, tx, ty, w, h, time, b, sh = false) {
    const x0 = tx * T, y0 = ty * T, x1 = (tx + w) * T, y1 = (ty + h) * T;
    const k = b ? Math.max(0.05, b.built) : 1; // qurilish jarayonida balandlik o'sadi
    const Z = (z) => z * k;
    const C = '#8a877d', CD = '#6a675f';
    const tdir = b ? b.tdir : -Math.PI / 4;
    const hgt = { hq: 30, power: 34, refinery: 26, barracks: 22, factory: 26, radar: 30, turret: 10, cannon: 14, tech: 26, airfield: 16, shipyard: 26, orbital: 40, missile: 16, house: 30 }[kind];
    if (sh) { shadow(g, x0 + 3, y0 + 3, x1 - 3, y1 - 3, Z(hgt)); return; }
    // Beton poydevor
    if (kind !== 'house') box(g, x0 + 2, y0 + 2, x1 - 2, y1 - 2, 0, 3, kind === 'shipyard' ? '#6a675e' : '#77746b', { edge: false });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    switch (kind) {
      case 'hq': {
        box(g, x0 + 8, y0 + 8, x1 - 8, y1 - 8, 3, Z(16), C);
        box(g, x0 + 8, y1 - 14, x1 - 8, y1 - 8, Z(16), Z(18), tm.color);
        box(g, x0 + 18, y0 + 18, x1 - 18, y1 - 18, Z(16), Z(22), CD);
        dome(g, cx, cy, 16, Z(22), Z(12), tm.color);
        // Antenna
        const [ax, ay] = P(x1 - 14, y0 + 14, Z(16));
        g.strokeStyle = '#cfcfcf'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay - Z(26)); g.stroke();
        g.fillStyle = (time * 2) % 1 < 0.5 ? '#ff5040' : '#602018'; g.beginPath(); g.arc(ax, ay - Z(26), 2, 0, 7); g.fill();
        // Kran
        const ca = Math.sin(time * 0.4) * 0.7;
        const [kx, ky] = P(x0 + 14, y0 + 14, Z(16));
        const [ex, ey] = P(x0 + 14 + Math.cos(ca) * 40, y0 + 14 + Math.sin(ca) * 40, Z(36));
        g.strokeStyle = '#e0b030'; g.lineWidth = 3; g.beginPath(); g.moveTo(kx, ky); g.lineTo(kx, ky - Z(20)); g.lineTo(ex, ey); g.stroke();
        g.strokeStyle = '#555'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex, ey + 14); g.stroke();
        break;
      }
      case 'power': {
        box(g, x0 + 6, y1 - 18, x1 - 6, y1 - 6, 3, Z(10), CD);
        box(g, x0 + 6, y1 - 18, x1 - 6, y1 - 15, Z(10), Z(11), tm.color, { edge: false });
        for (const [px, py] of [[x0 + 18, y0 + 18], [x1 - 18, y0 + 20]]) {
          const [sx, sy, rx, ry] = cyl(g, px, py, 11, 3, Z(34), '#c9c5b8', '#a9a598');
          g.fillStyle = '#2b2b29'; g.beginPath(); g.ellipse(sx, sy, rx * 0.65, ry * 0.65, 0, 0, 7); g.fill();
          g.strokeStyle = shade(tm.color, 1); g.lineWidth = 2;
          g.beginPath(); g.ellipse(sx, sy + Z(10), rx, ry, 0, 0, Math.PI); g.stroke();
        }
        break;
      }
      case 'refinery': {
        cyl(g, x0 + 20, y0 + 20, 13, 3, Z(26), '#c7a24a', '#e6c76a');
        cyl(g, x0 + 50, y0 + 18, 12, 3, Z(22), '#c7a24a', '#e6c76a');
        box(g, x1 - 30, y0 + 8, x1 - 6, y0 + 58, 3, Z(18), C);
        box(g, x1 - 30, y0 + 8, x1 - 6, y0 + 16, Z(18), Z(20), tm.color);
        // Konveyer
        box(g, x0 + 34, y0 + 30, x1 - 30, y0 + 38, 3, Z(12), '#5a574f');
        // Tushirish maydoni
        const pad = [P(x0 + 6, y1 - 30, 3.5), P(x1 - 6, y1 - 30, 3.5), P(x1 - 6, y1 - 4, 3.5), P(x0 + 6, y1 - 4, 3.5)];
        poly(g, pad, '#4a4842');
        for (let i = 0; i < 10; i++) {
          const a = x0 + 6 + i * (x1 - x0 - 12) / 10, bb = a + (x1 - x0 - 12) / 10;
          poly(g, [P(a, y1 - 8, 3.6), P(bb, y1 - 8, 3.6), P(bb, y1 - 4, 3.6), P(a, y1 - 4, 3.6)], i % 2 ? '#222' : '#e3b52b');
        }
        const gl = 0.3 + 0.3 * Math.sin(time * 3);
        poly(g, [P(cx - 10, y1 - 24, 3.7), P(cx + 10, y1 - 24, 3.7), P(cx + 10, y1 - 14, 3.7), P(cx - 10, y1 - 14, 3.7)], `rgba(255,220,100,${gl})`);
        break;
      }
      case 'barracks': {
        box(g, x0 + 8, y0 + 8, x1 - 8, y1 - 8, 3, Z(12), '#7d7a6e');
        const ym = (y0 + y1) / 2, rz = Z(12), rh = Z(10);
        const back = [P(x0 + 6, y0 + 6, rz), P(x1 - 6, y0 + 6, rz), P(x1 - 6, ym, rz + rh), P(x0 + 6, ym, rz + rh)];
        const front = [P(x0 + 6, ym, rz + rh), P(x1 - 6, ym, rz + rh), P(x1 - 6, y1 - 6, rz), P(x0 + 6, y1 - 6, rz)];
        const gable = [P(x1 - 6, y0 + 6, rz), P(x1 - 6, y1 - 6, rz), P(x1 - 6, ym, rz + rh)];
        poly(g, back, shade(tm.color, 0.8));
        poly(g, gable, shade('#7d7a6e', 0.55));
        poly(g, front, vgrad(g, front, tm.color, 0.85, 1.15));
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(...P(x0 + 6, ym, rz + rh)); g.lineTo(...P(x1 - 6, ym, rz + rh)); g.stroke();
        // Eshik
        poly(g, [P(cx - 7, y1 - 8, 3), P(cx + 7, y1 - 8, 3), P(cx + 7, y1 - 8, Z(10)), P(cx - 7, y1 - 8, Z(10))], '#2a2622');
        // Bayroq
        const [fx, fy] = P(x0 + 10, y1 - 10, 3);
        g.strokeStyle = '#ddd'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - Z(34)); g.stroke();
        const wv = Math.sin(time * 5) * 2;
        g.fillStyle = tm.light; g.beginPath(); g.moveTo(fx, fy - Z(34)); g.lineTo(fx + 12, fy - Z(31) + wv); g.lineTo(fx, fy - Z(27)); g.fill();
        break;
      }
      case 'factory': {
        box(g, x0 + 6, y0 + 6, x1 - 6, y1 - 10, 3, Z(22), '#7e7b70');
        // Qovurg'ali tom
        for (let x = x0 + 10; x < x1 - 8; x += 10) {
          g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(...P(x, y0 + 6, Z(22))); g.lineTo(...P(x, y1 - 10, Z(22))); g.stroke();
        }
        box(g, x0 + 6, y0 + 6, x1 - 6, y0 + 14, Z(22), Z(24), tm.color);
        // Darvoza
        const door = [P(cx - 22, y1 - 10, 3), P(cx + 22, y1 - 10, 3), P(cx + 22, y1 - 10, Z(18)), P(cx - 22, y1 - 10, Z(18))];
        poly(g, door, '#2b2925');
        for (let i = 0; i < 4; i++) {
          g.strokeStyle = 'rgba(255,255,255,0.08)';
          g.beginPath(); g.moveTo(...P(cx - 22, y1 - 10, 6 + i * Z(3))); g.lineTo(...P(cx + 22, y1 - 10, 6 + i * Z(3))); g.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = cx - 22 + i * 5.5;
          poly(g, [P(a, y1 - 10, Z(18)), P(a + 5.5, y1 - 10, Z(18)), P(a + 5.5, y1 - 10, Z(20)), P(a, y1 - 10, Z(20))], i % 2 ? '#222' : '#e3b52b');
        }
        cyl(g, x1 - 18, y0 + 18, 4, Z(22), Z(36), '#5a5750');
        break;
      }
      case 'radar': {
        box(g, x0 + 10, y0 + 10, x1 - 10, y1 - 10, 3, Z(10), '#7d7a6e');
        box(g, x0 + 10, y1 - 16, x1 - 10, y1 - 10, Z(10), Z(11), tm.color, { edge: false });
        cyl(g, cx, cy, 3, Z(10), Z(24), '#888');
        const [sx, sy] = P(cx, cy, Z(28));
        const a = time * 1.6;
        const ex = Math.cos(a), ey = Math.sin(a);
        g.save(); g.translate(sx, sy);
        const rx = 18 * Math.max(0.25, Math.abs(ex - ey) / 1.414), ry = 10;
        const gr = g.createLinearGradient(-rx, 0, rx, 0);
        gr.addColorStop(0, '#f0f0f0'); gr.addColorStop(1, '#8a8a8a');
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
        g.strokeStyle = '#666'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#444'; g.beginPath(); g.arc((ex - ey) * 6, (ex + ey) * 3 - 2, 2, 0, 7); g.fill();
        g.restore();
        break;
      }
      case 'turret': {
        cyl(g, cx, cy, 12, 3, Z(8), '#a6966a', '#8e8058');
        stack(g, cx, cy, TURRET_LAYERS.turret, 0, tdir, tm);
        break;
      }
      case 'cannon': {
        // Olti burchakli beton
        const pts = [], top = [];
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          pts.push([cx + Math.cos(a) * 13, cy + Math.sin(a) * 13]);
        }
        for (let i = 0; i < 6; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 6];
          const face = [P(ax, ay, 3), P(bx, by, 3), P(bx, by, Z(10)), P(ax, ay, Z(10))];
          const nrm = Math.cos((i + 0.5) * Math.PI / 3 - Math.PI / 4);
          if (Math.sin((i + 0.5) * Math.PI / 3 + Math.PI / 4) > -0.2) poly(g, face, shade('#77746b', 0.55 + 0.3 * nrm));
          top.push(P(ax, ay, Z(10)));
        }
        poly(g, top, '#8f8b80');
        stack(g, cx, cy, TURRET_LAYERS.cannon, 0, tdir, tm);
        break;
      }
      case 'tech': {
        box(g, x0 + 6, y0 + 6, x1 - 6, y1 - 6, 3, Z(14), '#7d7a6e');
        box(g, x0 + 6, y1 - 12, x1 - 6, y1 - 6, Z(14), Z(15), tm.color, { edge: false });
        const p = 0.5 + 0.5 * Math.sin(time * 2.5);
        const [sx, sy] = P(cx, cy, Z(14));
        const gr = g.createRadialGradient(sx - 4, sy - 10, 1, sx, sy - 4, 22);
        gr.addColorStop(0, `rgba(210,255,255,${0.85 + p * 0.15})`); gr.addColorStop(0.5, 'rgba(70,190,220,0.9)'); gr.addColorStop(1, 'rgba(20,80,120,0.95)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(sx, sy, 18, 9, 0, 0, Math.PI); g.ellipse(sx, sy, 18, 9 + Z(12), 0, Math.PI, Math.PI * 2); g.fill();
        g.fillStyle = `rgba(150,255,255,${0.15 * p})`; g.beginPath(); g.arc(sx, sy - 6, 26, 0, 7); g.fill();
        break;
      }
    }
    switch (kind) {
      case 'airfield': {
        const pad = [P(x0 + 6, y0 + 6, 3.5), P(x1 - 6, y0 + 6, 3.5), P(x1 - 6, y1 - 6, 3.5), P(x0 + 6, y1 - 6, 3.5)];
        poly(g, pad, '#55534d');
        const [hx, hy] = P(cx + 4, cy + 4, 3.6);
        g.strokeStyle = '#e8e4d0'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(hx, hy, 18, 9, 0, 0, 7); g.stroke();
        g.fillStyle = '#e8e4d0'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('H', hx, hy + 4);
        box(g, x0 + 6, y0 + 6, x0 + 18, y0 + 18, 3, Z(16), '#7d7a6e');
        box(g, x0 + 6, y0 + 6, x0 + 18, y0 + 18, Z(16), Z(20), '#6aa8c8', { topFill: tm.color });
        const bl = (time * 3) % 1 < 0.5;
        g.fillStyle = bl ? '#ff4' : '#552'; g.beginPath(); g.arc(...P(x1 - 8, y1 - 8, 4), 2, 0, 7); g.fill();
        break;
      }
      case 'shipyard': {
        // Pirslar va havza
        const basin = [P(x0 + 16, y0 + 10, 3.2), P(x1 - 16, y0 + 10, 3.2), P(x1 - 16, y1 - 4, 3.2), P(x0 + 16, y1 - 4, 3.2)];
        poly(g, basin, '#24506e');
        box(g, x0 + 4, y0 + 4, x0 + 16, y1 - 4, 3, Z(7), '#7d7a6e');
        box(g, x1 - 16, y0 + 4, x1 - 4, y1 - 4, 3, Z(7), '#7d7a6e');
        box(g, x0 + 4, y0 + 4, x1 - 4, y0 + 12, 3, Z(12), '#6f6c62');
        box(g, x0 + 4, y0 + 4, x1 - 4, y0 + 7, Z(12), Z(13), tm.color, { edge: false });
        // Kran
        const [kx, ky] = P(x1 - 10, y0 + 30, Z(7));
        g.strokeStyle = '#e0b030'; g.lineWidth = 3;
        const ca = Math.sin(time * 0.5) * 0.5;
        const [ex, ey] = P(x1 - 10 - Math.cos(ca) * 40, y0 + 30 + Math.sin(ca) * 20, Z(40));
        g.beginPath(); g.moveTo(kx, ky); g.lineTo(kx, ky - Z(30)); g.lineTo(ex, ey); g.stroke();
        break;
      }
      case 'orbital': {
        box(g, x0 + 6, y0 + 6, x1 - 6, y1 - 6, 3, Z(12), '#7d7a6e');
        box(g, x0 + 6, y1 - 12, x1 - 6, y1 - 6, Z(12), Z(13), tm.color, { edge: false });
        const ch = b && b.charge !== undefined ? b.charge / TB.BUILDINGS.orbital.superweapon.charge : 0.3;
        cyl(g, cx, cy, 5, Z(12), Z(30), '#9aa');
        const [sx, sy] = P(cx, cy, Z(34));
        const gr = g.createLinearGradient(sx - 22, sy, sx + 22, sy);
        gr.addColorStop(0, '#f2f2f2'); gr.addColorStop(1, '#8a8a8a');
        g.fillStyle = gr; g.beginPath(); g.ellipse(sx, sy, 22, 10, 0, 0, 7); g.fill();
        g.strokeStyle = '#666'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#4a4a4a'; g.beginPath(); g.ellipse(sx, sy, 15, 6.5, 0, 0, 7); g.fill();
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        const glow = g.createRadialGradient(sx, sy - 8, 0, sx, sy - 8, 16);
        glow.addColorStop(0, `rgba(150,240,255,${0.3 + ch * 0.7 * pulse})`); glow.addColorStop(1, 'rgba(80,200,255,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(sx, sy - 8, 16, 0, 7); g.fill();
        g.strokeStyle = '#ccc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - 14); g.stroke();
        break;
      }
      case 'missile': {
        box(g, x0 + 4, y0 + 4, x1 - 4, y1 - 4, 3, Z(10), '#6f6c62');
        const ch = b && b.charge !== undefined ? b.charge / TB.BUILDINGS.missile.superweapon.charge : 0.2;
        const open = ch >= 1 ? 1 : 0;
        const hole = [P(cx - 14, cy - 14, Z(10)), P(cx + 14, cy - 14, Z(10)), P(cx + 14, cy + 14, Z(10)), P(cx - 14, cy + 14, Z(10))];
        poly(g, hole, '#1a1a18');
        if (open) {
          cyl(g, cx, cy, 5, Z(10), Z(30), '#ddd', '#c33');
        }
        const d1 = 14 * (1 - open * 0.9);
        poly(g, [P(cx - 14, cy - 14, Z(10.5)), P(cx - 14 + d1, cy - 14, Z(10.5)), P(cx - 14 + d1, cy + 14, Z(10.5)), P(cx - 14, cy + 14, Z(10.5))], '#8a8478', 'rgba(0,0,0,0.3)');
        poly(g, [P(cx + 14 - d1, cy - 14, Z(10.5)), P(cx + 14, cy - 14, Z(10.5)), P(cx + 14, cy + 14, Z(10.5)), P(cx + 14 - d1, cy + 14, Z(10.5))], '#8a8478', 'rgba(0,0,0,0.3)');
        for (let i = 0; i < 6; i++) {
          poly(g, [P(x0 + 6 + i * 8, y1 - 5, Z(10.6)), P(x0 + 10 + i * 8, y1 - 5, Z(10.6)), P(x0 + 10 + i * 8, y1 - 9, Z(10.6)), P(x0 + 6 + i * 8, y1 - 9, Z(10.6))], i % 2 ? '#222' : tm.color);
        }
        break;
      }
      case 'house': {
        const wall = '#a8765a';
        box(g, x0 + 5, y0 + 5, x1 - 5, y1 - 5, 0, 18, wall);
        // Derazalar
        for (let i = 0; i < 3; i++) {
          const wx = x0 + 12 + i * 15;
          poly(g, [P(wx, y1 - 5, 7), P(wx + 6, y1 - 5, 7), P(wx + 6, y1 - 5, 13), P(wx, y1 - 5, 13)], '#2a3a48');
          const wy = y0 + 12 + i * 15;
          poly(g, [P(x1 - 5, wy, 7), P(x1 - 5, wy + 6, 7), P(x1 - 5, wy + 6, 13), P(x1 - 5, wy, 13)], '#223040');
        }
        const ym = (y0 + y1) / 2;
        const back = [P(x0 + 3, y0 + 3, 18), P(x1 - 3, y0 + 3, 18), P(x1 - 3, ym, 30), P(x0 + 3, ym, 30)];
        const front = [P(x0 + 3, ym, 30), P(x1 - 3, ym, 30), P(x1 - 3, y1 - 3, 18), P(x0 + 3, y1 - 3, 18)];
        poly(g, back, '#6e3a2a');
        poly(g, [P(x1 - 5, y0 + 5, 18), P(x1 - 5, y1 - 5, 18), P(x1 - 5, ym, 30)], shade(wall, 0.6));
        poly(g, front, vgrad(g, front, '#9a4a32', 0.8, 1.15));
        box(g, x0 + 14, y0 + 12, x0 + 20, y0 + 18, 22, 36, '#7a5a4a');
        if (b && b.garrison && b.garrison.length) {
          const [fx, fy] = P(x1 - 10, y1 - 10, 22);
          g.strokeStyle = '#ddd'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - 22); g.stroke();
          g.fillStyle = TB.TEAMS[b.owner].color; g.beginPath(); g.moveTo(fx, fy - 22); g.lineTo(fx + 11, fy - 19 + Math.sin(time * 5) * 2); g.lineTo(fx, fy - 15); g.fill();
          if (!b.noText) { g.fillStyle = '#fff'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText(b.garrison.length, fx + 5, fy - 24); }
        }
        break;
      }
    }
    // Qurilish iskala
    if (b && b.built < 1) {
      g.strokeStyle = 'rgba(227,181,43,0.8)'; g.lineWidth = 1;
      const zt = Z(hgt) + 4;
      for (const [ax, ay] of [[x0 + 4, y1 - 4], [x1 - 4, y1 - 4], [x1 - 4, y0 + 4]]) {
        g.beginPath(); g.moveTo(...P(ax, ay, 0)); g.lineTo(...P(ax, ay, zt)); g.stroke();
      }
      g.beginPath(); g.moveTo(...P(x0 + 4, y1 - 4, zt)); g.lineTo(...P(x1 - 4, y1 - 4, zt)); g.lineTo(...P(x1 - 4, y0 + 4, zt)); g.stroke();
    }
  }
  const B_HEIGHT = { superradar: 58, howitzer: 30, railgun: 22, vortex: 30, depot: 30, wall: 8, workshop: 30, forcegen: 34, bazaar: 26, ironshield: 20, flak: 18, seafort: 28, hq: 46, power: 36, refinery: 28, barracks: 32, factory: 28, radar: 36, turret: 14, cannon: 18, tech: 36, airfield: 30, shipyard: 40, orbital: 50, missile: 22, house: 36 };

  function drawUnit(g, e, time, sh = false) {
    const d = TB.UNITS[e.kind];
    const tm = TB.TEAMS[e.owner];
    if (d.infantry) {
      const [sx, sy] = P(e.x, e.y);
      if (sh) { g.fillStyle = '#000'; g.beginPath(); g.ellipse(sx + 2, sy + 1, 6, 3, 0, 0, 7); g.fill(); return; }
      drawSoldier(g, e.x, e.y, e.kind, tm, e.dir, e.anim);
      return;
    }
    // Soya niqobda chiziladi; bu yerda faqat kema izi (suv) qoladi
    const [sx, sy] = P(e.x, e.y);
    if (sh) {
      g.fillStyle = '#000'; g.beginPath();
      if (d.naval) g.ellipse(sx, sy + 1, d.radius * 1.7, d.radius * 0.75, 0, 0, 7);
      else g.ellipse(sx + (d.air ? 10 : 4), sy + 2, d.radius * 1.6, d.radius * 0.8, 0, 0, 7);
      g.fill(); return;
    }
    if (d.naval && e.path) {
      g.fillStyle = 'rgba(230,245,255,0.35)';
      const [bx, by] = P(e.x - Math.cos(e.dir) * d.radius * 1.4, e.y - Math.sin(e.dir) * d.radius * 1.4);
      g.beginPath(); g.ellipse(bx, by, d.radius * 1.2, d.radius * 0.5, 0, 0, 7); g.fill();
    }
    stack(g, e.x, e.y + (d.naval ? Math.sin(time * 2 + e.id) * 0.6 : 0), UNIT_LAYERS[e.kind], e.dir, e.tdir, tm, e.cargo / (d.capacity || 1));
    if (d.air) {
      // Parrak
      const [rx, ry] = P(e.x, e.y, 49);
      g.fillStyle = 'rgba(40,40,40,0.18)'; g.beginPath(); g.ellipse(rx, ry, 26, 13, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(30,30,30,0.7)'; g.lineWidth = 1.5;
      const a = time * 25 + e.id;
      for (let k = 0; k < 2; k++) {
        const c = Math.cos(a + k * Math.PI / 2) * 24, s2 = Math.sin(a + k * Math.PI / 2) * 24;
        g.beginPath(); g.moveTo(rx - (c - s2) / 1.414, ry - (c + s2) / 2.828); g.lineTo(rx + (c - s2) / 1.414, ry + (c + s2) / 2.828); g.stroke();
      }
    }
  }

  // ---------- Ikonkalar ----------
  function icon(kind, owner) {
    if (!treeSprites.length) makeSprites();
    const c = document.createElement('canvas');
    c.width = 64; c.height = 48;
    let g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 48);
    // Pog'onali fon (piksel-art uslubida gradient o'rniga)
    (TB.STYLE_I ? ['#f2f0eb', '#ebe7dc', '#e2ddd0', '#d8d3c6'] : ['#2e3d2a', '#25321f', '#1c2717', '#151d11']).forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 12, 64, 12); });
    const tm = TB.TEAMS[owner];
    const saveO = [OX, OY];
    // Piksel-art: ob'ekt yarim o'lchamda chizilib, palitraga keltiriladi va 2 marta qirrali kattalashtiriladi
    const full = g;
    const small = TB.PX.canvas(32, 24);
    g = small.getContext('2d');
    g.scale(0.5, 0.5);
    if (TB.VXB.has(kind)) {
      // Voksel bino: ikonkaga sig'adigan masshtabda
      const info = TB.VXB.get(kind, 5, 0, 1, 0), mdl = info.body;
      const zs = Math.min(0.7, 60 / ((mdl.sx + mdl.sy) * 1.02), 44 / ((mdl.sx + mdl.sy) / 2 + info.h));
      const bs = TB.VX.render(mdl, 0, teamOf(owner), zs, { noShadow: true });
      full.imageSmoothingEnabled = false;
      full.drawImage(bs.c, 32 - bs.ox, Math.round(46 - (mdl.sx + mdl.sy) / 4 * zs) - bs.oy);
      if (info.turretM) {
        const ts = TB.VX.render(info.turretM, -Math.PI / 4, teamOf(owner), zs, { noShadow: true });
        full.drawImage(ts.c, 32 - ts.ox, Math.round(46 - (mdl.sx + mdl.sy) / 4 * zs - info.pivot[2] * zs) - ts.oy);
      }
      [OX, OY] = saveO;
      return c;
    } else if (TB.BUILDINGS[kind]) {
      const d = TB.BUILDINGS[kind];
      const wpx = (d.w + d.h) * T, hpx = ((d.w + d.h) * T) / 2 + B_HEIGHT[kind];
      const s = Math.min(58 / wpx, 44 / hpx);
      g.save(); g.translate(32, 46 - ((d.w + d.h) * T / 2) * s); g.scale(s, s);
      OX = d.h * T - (d.w + d.h) * T / 2; OY = 0;
      drawBuilding(g, kind, tm, 0, 0, d.w, d.h, 0.3, null);
      g.restore();
    } else if (TB.VXM.has(kind)) {
      // Voksel texnika: ikonkada katta masshtabda, yarim burilgan holatda
      g.setTransform(1, 0, 0, 1, 0, 0);
      const mdl = TB.VXM.get(kind, 0, 3), team = teamOf(owner);
      const zs = Math.min(1.6, 52 / (Math.hypot(mdl.hull.sx, mdl.hull.sy) * 1.5));
      const a = Math.PI * 0.82;
      const hs = TB.VX.render(mdl.hull, a, team, zs, { noShadow: true });
      const cy = 30 + (TB.UNITS[kind].air ? 4 : 0);
      full.imageSmoothingEnabled = false;
      full.drawImage(hs.c, 32 - hs.ox, cy - hs.oy);
      if (mdl.turret) {
        const ts = TB.VX.render(mdl.turret, a, team, zs, { noShadow: true });
        const [px, py, pz] = mdl.pivot, wx = px * Math.cos(a) - py * Math.sin(a), wy = px * Math.sin(a) + py * Math.cos(a);
        full.drawImage(ts.c, Math.round(32 + (wx - wy) * zs) - ts.ox, Math.round(cy + ((wx + wy) / 2 - pz) * zs) - ts.oy);
      }
      [OX, OY] = saveO;
      return c;
    } else {
      const d = TB.UNITS[kind];
      const s = d.infantry ? 2 : 1.25;
      g.save(); g.translate(32, d.infantry ? 44 : 32); g.scale(s, s);
      OX = 0; OY = 0;
      if (!d.infantry) stack(g, 0, 0, UNIT_LAYERS[kind], 0.5, 0.5, tm, 0.6);
      g.restore();
    }
    [OX, OY] = saveO;
    TB.PX.quantize(small, { outline: true });
    full.imageSmoothingEnabled = false;
    full.drawImage(small, 0, 0, 64, 48);
    if (TB.UNITS[kind] && TB.UNITS[kind].infantry) {
      // voksel askar ikonkada 2 baravar kattaroq, ozgina burilgan holda
      const sp = TB.VX.render(TB.VXM.inf(kind, 4), Math.PI * 0.85, teamOf(owner), 1, { scale: 1.05, noShadow: true });
      full.drawImage(sp.c, 32 - sp.ox, 45 - sp.oy);
    }
    return c;
  }

  // ---------- Asosiy chizish ----------
  // cam: izometrik ekran koordinatasidagi chap-yuqori nuqta; zoom: masshtab
  // ---------- Piksel-art sprite'lari (TB.PX keshida) ----------
  // Har bir ob'ekt bir marta PSC masshtabida chizilib, palitraga keltiriladi va qora kontur oladi.
  const PSC = 1;
  const ANIM_B = { hq: 1, refinery: 1, radar: 1, tech: 1, orbital: 1, missile: 1, shipyard: 1, airfield: 1, house: 1, barracks: 1 };
  const TURRET_B = { turret: 1, cannon: 1 };
  const q16 = (a) => ((Math.round((a || 0) / (Math.PI * 2) * 16) % 16) + 16) % 16;
  function withOrigin(ox, oy, fn) { const so = [OX, OY]; OX = ox; OY = oy; try { fn(); } finally { [OX, OY] = so; } }
  function buildingSprite(kind, owner, time, b, Z) {
    const d = TB.BUILDINGS[kind], tm = TB.TEAMS[owner];
    const frame = ANIM_B[kind] ? Math.floor(time * 6) % 24 : 0;
    const td = TURRET_B[kind] && b ? q16(b.tdir) : 0;
    const built = b ? Math.min(10, Math.floor((b.built || 0) * 10)) : 10;
    const sw = d.superweapon && b && b.charge !== undefined ? Math.min(8, Math.floor(b.charge / d.superweapon.charge * 8)) : -1;
    const garr = b && b.garrison ? b.garrison.length : 0;
    const key = ['b', kind, tm.color, frame, td, built, sw, garr, b ? 1 : 0, Z].join('|');
    const span = (d.w + d.h) * T, MG = 56, TOP = 150;
    return TB.PX.cached(key, (span + MG * 2) * Z, (TOP + span / 2 + 16) * Z, (g) => {
      g.setTransform(Z, 0, 0, Z, 0, 0);
      const fb = b ? { built: built / 10, tdir: td / 16 * Math.PI * 2, charge: sw >= 0 ? sw / 8 * d.superweapon.charge : undefined, garrison: { length: garr }, owner, noText: true } : null;
      const ox = d.h * T + MG;
      withOrigin(ox, TOP, () => drawBuilding(g, kind, tm, 0, 0, d.w, d.h, frame / 6, fb));
      return [ox * Z, TOP * Z];
    });
  }
  function unitSprite(e, time, Z) {
    const d = TB.UNITS[e.kind], tm = TB.TEAMS[e.owner];
    const dir = q16(e.dir), td = q16(e.tdir);
    const frame = d.air ? Math.floor(time * 12) % 4 : 0;
    const cargo = d.capacity ? Math.round((e.cargo || 0) / d.capacity * 4) : 0;
    const wake = d.naval && e.path ? 1 : 0;
    const key = ['u', e.kind, tm.color, dir, td, frame, cargo, wake, Z].join('|');
    return TB.PX.cached(key, 150 * Z, 150 * Z, (g) => {
      g.setTransform(Z, 0, 0, Z, 0, 0);
      const fe = { x: 0, y: 0, kind: e.kind, owner: e.owner, dir: dir / 16 * Math.PI * 2, tdir: td / 16 * Math.PI * 2, cargo: cargo / 4 * (d.capacity || 1), id: 0, path: wake ? 1 : null };
      withOrigin(75, 115, () => drawUnit(g, fe, frame * (Math.PI / 8) / 25));
      return [75 * Z, 115 * Z];
    });
  }
  // ---------- Voksel texnika ----------
  // Korpus va minora alohida keshlanadi (32 yo'nalish), shuning uchun minora mustaqil aylanadi.
  const VQ = TB.VX.QN;
  function teamOf(owner) { return TB.TEAMS[owner] ? TB.TEAMS[owner].id : 2; }
  function drawVehicle(g, e, x, y, time, Z, sh = false) {
    const d = TB.UNITS[e.kind], team = teamOf(e.owner);
    const q = TB.VX.qdir(e.dir), a = q / VQ * Math.PI * 2;
    const moving = e.path && e.path.length && !d.air && !d.naval;
    const f = moving ? Math.floor(time * 9 + e.id) % 3 : 0;
    const cargo = d.capacity ? Math.round((e.cargo || 0) / d.capacity * 4) : 0;
    const dmg = e.hp < d.hp * 0.35 ? 1 : 0;
    const lift = TB.alt(d, e);
    const mdl = TB.VXM.get(e.kind, f, cargo);
    if (e.cloaked && !sh) g.globalAlpha = 0.4;   // ko'rinmas suvosti kemasi (o'zimizniki yoki fosh qilingan)
    const hs = vxSpr(['vh', e.kind, team, q, f, cargo, dmg, Z, lift].join('|'), (ex) => TB.VX.render(mdl.hull, a, team, Z, Object.assign({ lift, dark: dmg ? 0.9 : 0 }, ex)));
    putSp(g, hs, x, y, sh, 'vh');
    if (mdl.turret) {
      const tq = TB.VX.qdir(e.tdir), ta = tq / VQ * Math.PI * 2;
      const [px, py, pz] = mdl.pivot;
      // minora pivot balandligida (lift + pz) chiziladi: uning soyasi ham shu balandlikka mos tushadi
      const tl = lift + pz;
      const ts = vxSpr(['vt', e.kind, team, tq, dmg, Z, tl].join('|'), (ex) => TB.VX.render(mdl.turret, ta, team, Z, Object.assign({ lift: tl, dark: dmg ? 0.9 : 0 }, ex)));
      // otgandan keyin minora biroz orqaga tepiladi
      const rc = d.weapon && e.cool > d.weapon.rate * 0.82 ? -1.6 : 0;
      const wx = px * Math.cos(a) - py * Math.sin(a) + rc * Math.cos(ta), wy = px * Math.sin(a) + py * Math.cos(a) + rc * Math.sin(ta);
      putSp(g, ts, Math.round(x + (wx - wy) * Z), Math.round(y + ((wx + wy) / 2) * Z), sh, 'vt');
    }
    if (!sh) g.globalAlpha = 1;
    if (d.air && !d.plane) {
      const rf = Math.floor(time * 20 + e.id) % 4;
      const rs = vxSpr(['vr', rf, Z, lift].join('|'), (ex) => TB.VX.render(TB.VXM.rotor(rf), 0, 2, Z, Object.assign({ lift: lift + 10.5 }, ex)));
      if (!sh) g.globalAlpha = 0.75;
      putSp(g, rs, x, y, sh, 'vr');
      if (!sh) g.globalAlpha = 1;
    }
  }
  // ---------- Voksel piyodalar ----------
  // 16 yo'nalish, 4 yurish kadri, otish holati
  function infSprite(kind, owner, dir, pose, Z) {
    const q = Math.round(((dir / (Math.PI * 2)) * 16 % 16 + 16)) % 16, team = teamOf(owner);
    const lift = pose === 5 ? 0 : TB.alt(TB.UNITS[kind]);   // past uchadigan dron (vayronasi yerda)
    return vxSpr(['vi', kind, team, q, pose, Z].join('|'), (ex) => TB.VX.render(TB.VXM.inf(kind, pose), q / 16 * Math.PI * 2, team, Z, Object.assign({ scale: 0.475, lift }, ex)));
  }
  function drawInfantry(g, e, x, y, Z, sh = false) {
    const d = TB.UNITS[e.kind];
    const moving = e.path && e.path.length;
    let pose = moving ? ((Math.floor(e.anim / (Math.PI / 2)) % 4) + 4) % 4 : 0;
    if (d.weapon && e.cool > d.weapon.rate * 0.78 && e.target) pose = 4;
    const s = infSprite(e.kind, e.owner, e.dir, pose, Z);
    // Ko'rinmas holatdagi o'z razvedkachimiz yarim shaffof (dushman payqagani ham shunday)
    if (e.cloaked && !sh) g.globalAlpha = 0.4;
    putSp(g, s, x, y, sh);
    if (!sh) g.globalAlpha = 1;
  }
  function vxVariant(S, e) {
    if (e.kind === 'house' && e.floors > 1) return 'house' + e.floors;
    if (e.kind === 'wall') {
      const isW = (x, y) => { if (x < 0 || y < 0 || x >= S.W || y >= S.H) return 0; const o = S.byId.get(S.bld[y * S.W + x]); return o && o.kind === 'wall' && !o.dead ? 1 : 0; };
      return 'wall' + (isW(e.tx, e.ty - 1) | isW(e.tx + 1, e.ty) << 1 | isW(e.tx, e.ty + 1) << 2 | isW(e.tx - 1, e.ty) << 3);
    }
    return e.kind;
  }
  // Köprik: taxta qoplama, yon to'siqlar va ostidagi tayanchlar (oddiy poligonlar)
  function drawBridge(g, e, L) {
    const along = e.w >= e.h;                 // köprik qaysi yo'nalishda chözilgan
    const x0 = e.tx * T, y0 = e.ty * T, x1 = (e.tx + e.w) * T, y1 = (e.ty + e.h) * T;
    const m = 2;                              // qirg'oqqa biroz kirib turadi
    const ax = along ? x0 - m : x0 + 3, ay = along ? y0 + 3 : y0 - m, bx = along ? x1 + m : x1 - 3, by = along ? y1 - 3 : y1 + m;
    const P = [L(ax, ay), L(bx, ay), L(bx, by), L(ax, by)];
    const f = e.hp / TB.BUILDINGS.bridge.hp, dk = f < 0.5 ? 0.75 : 1;
    // ink: qog'oz rangli taxta, grafit kontur va panjara
    const col = TB.STYLE_I ? (r) => (r > 100 ? '#f2f0eb' : '#1e2022') : (r, gg, b) => `rgb(${r * dk | 0},${gg * dk | 0},${b * dk | 0})`;
    const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill(); };
    const drop = (p, d) => [p[0], p[1] + d];
    // tayanchlar (old tomondagi qirra ostida)
    poly([P[3], P[2], drop(P[2], 7), drop(P[3], 7)], col(58, 44, 30));
    poly([P[1], P[2], drop(P[2], 7), drop(P[1], 7)], col(74, 56, 38));
    // qoplama
    poly(P, col(132, 100, 64));
    g.strokeStyle = col(92, 68, 42); g.lineWidth = 1;
    const n = Math.max(e.w, e.h) * 6;
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const [p, q] = along ? [L(ax + (bx - ax) * t, ay), L(ax + (bx - ax) * t, by)] : [L(ax, ay + (by - ay) * t), L(bx, ay + (by - ay) * t)];
      g.beginPath(); g.moveTo(p[0] + 0.5, p[1] + 0.5); g.lineTo(q[0] + 0.5, q[1] + 0.5); g.stroke();
    }
    // yon to'siqlar
    g.strokeStyle = col(60, 46, 32); g.lineWidth = 2;
    const rails = along ? [[L(ax, ay), L(bx, ay)], [L(ax, by), L(bx, by)]] : [[L(ax, ay), L(ax, by)], [L(bx, ay), L(bx, by)]];
    for (const [p, q] of rails) { g.beginPath(); g.moveTo(p[0], p[1] - 3); g.lineTo(q[0], q[1] - 3); g.stroke(); }
  }

  function drawBuildingVx(g, kind, owner, b, x, y, time, Z, sh = false) {
    const d = TB.BUILDINGS[kind] || TB.BUILDINGS[kind.replace(/\d+$/, '')], team = teamOf(owner);
    const stage = b && b.built < 1 ? Math.min(4, Math.floor(b.built * 5)) : 5;
    const dmg = b && stage === 5 ? (b.hp < d.hp * 0.25 ? 2 : b.hp < d.hp * 0.5 ? 1 : 0) : 0;
    const on = Math.floor(time * 1.6 + (b ? b.id * 0.37 : 0)) % 2;
    const ch = d.superweapon && b ? b.charge / d.superweapon.charge : 0;
    const ck = ch > 0.99 ? 2 : ch > 0.5 ? 1 : 0;
    const info = TB.VXB.get(kind, stage, dmg, on, ch);
    const bs = vxSpr(['vb', kind, team, stage, dmg, on, ck, Z].join('|'), (ex) => TB.VX.render(info.body, 0, team, Z, Object.assign({ dark: dmg === 2 ? 0.8 : dmg ? 0.35 : 0 }, ex)));
    putSp(g, bs, x, y, sh, 'vb');
    if (stage < 5) return;
    if (info.turretM) {
      const tq = TB.VX.qdir(b ? b.tdir : -Math.PI / 4), ta = tq / VQ * Math.PI * 2;
      const [px, py, pz] = info.pivot;
      const ts = vxSpr(['vbt', kind, team, tq, Z, pz].join('|'), (ex) => TB.VX.render(info.turretM, ta, team, Z, Object.assign({ lift: pz }, ex)));
      const w = d.weapon, rc = w && b && b.cool > w.rate * 0.82 ? -1.6 : 0;
      putSp(g, ts, Math.round(x + (px - py + rc * (Math.cos(ta) - Math.sin(ta))) * Z), Math.round(y + ((px + py + rc * (Math.cos(ta) + Math.sin(ta))) / 2) * Z), sh, 'vbt');
    }
    if (info.part) {
      const fr = Math.floor(time * 5 + (b ? b.id : 0)) % 16;
      const [px, py, pz] = info.part.pivot;
      const ps = vxSpr(['vbp', info.part.kind, fr, team, Z, pz].join('|'), (ex) => TB.VX.render(TB.VXB.part(info.part.kind, fr), 0, team, Z, Object.assign({ lift: pz }, ex)));
      putSp(g, ps, Math.round(x + (px - py) * Z), Math.round(y + ((px + py) / 2) * Z), sh, 'vbp');
    }
  }
  // ink: tekis tosh (qo'lda chizilgandek): notekis tana, grafit kontur, siyrak shtrix, keshlanadi
  const flatRockCache = new Map();
  function flatRockSprite(v, sc) {
    const key = v + '|' + sc;
    let sp = flatRockCache.get(key);
    if (sp) return sp;
    const c = document.createElement('canvas'); c.width = 44; c.height = 36;
    const g = c.getContext('2d');
    const INK = '#1e2022', PAPER = '#f2f0eb', SIDE = '#c9c4b5';
    const shape = v % 4, R = TB.U.rng(300 + v);
    const n = shape === 0 ? 7 : shape === 1 ? 5 : shape === 2 ? 9 : 6;
    const baseR = shape === 1 ? 13 : 12, squash = shape === 3 ? 0.45 : 0.6;
    const hgt = shape === 2 ? 11 : 8;
    // yerdagi soya
    g.fillStyle = 'rgba(30,32,34,0.22)'; g.beginPath(); g.ellipse(22, 31, 16, 4, 0, 0, Math.PI * 2); g.fill();
    // ustki tekis tepa: notekis qirrali ko'pburchak
    const top = [];
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + (R() - 0.5) * 0.4; const r = baseR * (0.75 + R() * 0.35); top.push([22 + Math.cos(a) * r, 22 - hgt + Math.sin(a) * r * squash]); }
    // yon yuz: ustki tepa pastga hgt ga ko'chirilgan, pastki qirra bo'yicha
    const bottom = top.map(([x, y]) => [x, y + hgt]);
    g.beginPath(); top.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    for (let k = bottom.length - 1; k >= 0; k--) g.lineTo(bottom[k][0], bottom[k][1]);
    g.closePath(); g.fillStyle = SIDE; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    // yon yuzga shtrix (diagonal, siyrak)
    g.save(); g.beginPath(); g.moveTo(top[0][0], top[0][1]); top.forEach(([x, y]) => g.lineTo(x, y)); bottom.slice().reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.clip();
    g.strokeStyle = INK; g.lineWidth = 1;
    for (let x = 4; x < 42; x += 4) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x - 6, 34); g.stroke(); }
    g.restore();
    // ochiq ustki yuza
    g.beginPath(); top.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    sp = { c, ox: 22 * sc, oy: 30 * sc, sh: null };
    sp.sh = sp;
    flatRockCache.set(key, sp);
    return sp;
  }
  // ink: tekis daraxt sprite'i (qo'lda chizilgandek), keshlanadi; tana tagi anchor
  const flatTreeCache = new Map();
  function flatTreeSprite(v, sc) {
    const k = Math.round(sc * 8) / 8, key = v + '|' + k;
    let sp = flatTreeCache.get(key);
    if (!sp) {
      const c = document.createElement('canvas'); c.width = Math.ceil(56 * k) + 2; c.height = Math.ceil(70 * k) + 2;
      const g = c.getContext('2d'); g.scale(k, k); g.translate(2 / k, 2 / k) ;
      drawFlatTree(g, v);
      sp = { c, ox: (28 + 1) * k, oy: (62 + 1) * k };
      sp.sh = sp;
      flatTreeCache.set(key, sp);
    }
    return sp;
  }
  function treeSprite(v, sc, Z) {
    if (TB.STYLE_I) return flatTreeSprite(v, sc * 0.95);
    const sb = Math.round(sc * 8) / 8;
    return vxSpr('vtree|' + v + '|' + sb + '|' + Z, (ex) => TB.VX.render(TB.VXM.nature('tree', v), 0, 2, Z, Object.assign({ scale: sb * 0.95 }, ex)));
  }
  function oreSprite(n, v, Z) {
    return vxSpr('vore|' + n + '|' + v + '|' + Z, (ex) => TB.VX.render(TB.VXM.nature('ore', n * 2 + 1, v), 0, 2, Z, ex));
  }
  const treeSilC = {};
  function treeSil(v) { if (!treeSilC[v]) treeSilC[v] = silOf({ c: treeSprites[v], ox: 0, oy: 0 }).c; return treeSilC[v]; }
  function treeSpriteOld(v, sc, Z) {
    const sb = Math.round(sc * 8) / 8;
    return TB.PX.cached('t|' + v + '|' + sb + '|' + Z, 60 * sb * Z, 74 * sb * Z, (g) => {
      g.setTransform(Z, 0, 0, Z, 0, 0);
      g.drawImage(treeSprites[v], 2, 2, 56 * sb, 70 * sb);
      return [(2 + 28 * sb) * Z, (2 + 64 * sb) * Z];
    });
  }
  function oreSpriteOld(n, v, Z) {
    return TB.PX.cached('o|' + n + '|' + v + '|' + Z, 80 * Z, 56 * Z, (g) => {
      g.setTransform(Z, 0, 0, Z, 0, 0);
      const bx = 1000 + v * 3, by = 2000 + v * 5;
      withOrigin(40, 20, () => {
        for (let k = 0; k < n; k++) {
          const [px, py] = P((0.15 + H(bx, by, k + 90) * 0.7) * T - T / 2, (0.15 + H(bx, by, k + 95) * 0.7) * T - T / 2);
          const s2 = 2.5 + H(bx, by, k + 99) * 2.5;
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(px + 2, py + 1, s2 * 1.2, s2 * 0.5, 0, 0, 7); g.fill();
          g.fillStyle = '#86650f';
          g.beginPath(); g.moveTo(px - s2, py); g.lineTo(px, py - s2 * 2.6); g.lineTo(px + s2, py); g.lineTo(px, py + s2 * 0.5); g.fill();
          g.fillStyle = '#f0cd45';
          g.beginPath(); g.moveTo(px - s2, py); g.lineTo(px, py - s2 * 2.6); g.lineTo(px + s2 * 0.1, py + s2 * 0.4); g.fill();
          g.fillStyle = '#fff1a3'; g.fillRect(px - s2 * 0.4, py - s2 * 1.8, 1.5, s2);
        }
      });
      return [40 * Z, 20 * Z];
    });
  }
  function wellSprite(fr, Z) {
    // voksel qazib chiqaruvchi mexanizm (16 kadr, neytral rang)
    if (TB.VXB && TB.VXB.has('minerig')) {
      const f = fr % 16;
      return vxSpr(['vwell', f, Z].join('|'), (ex) => TB.VX.render(TB.VXB.part('minerig', f), 0, 2, Z, Object.assign({ scale: 1 }, ex)));
    }
    return TB.PX.cached('w|' + fr + '|' + Z, 40 * Z, 22 * Z, (g) => {
      g.setTransform(Z, 0, 0, Z, 0, 0);
      g.fillStyle = '#2e2516'; g.beginPath(); g.ellipse(20, 11, 16, 8, 0, 0, 7); g.fill();
      const gl = 0.4 + 0.3 * Math.sin(fr / 8 * Math.PI * 2);
      const gr = g.createRadialGradient(20, 11, 1, 20, 11, 14);
      gr.addColorStop(0, `rgba(255,220,90,${gl + 0.3})`); gr.addColorStop(1, 'rgba(46,37,22,1)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(20, 11, 14, 7, 0, 0, 7); g.fill();
      return [20 * Z, 11 * Z];
    }, { outline: false });
  }
  function hpBarPx(g, x, y, w, f) {
    f = Math.max(0, Math.min(1, f));
    x = Math.round(x); y = Math.round(y); w = Math.max(5, Math.round(w));
    g.fillStyle = '#0e0c0a'; g.fillRect(x - 1, y - 1, w + 2, 4);
    g.fillStyle = f > 0.6 ? '#3ccf5a' : f > 0.3 ? '#f0cd45' : '#cf3a2c';
    g.fillRect(x, y, Math.max(1, Math.round(w * f)), 2);
  }

  TB.liftOf = (wx, wy) => liftOf(wx, wy); // tanlash (ui.js) uchun
  // relief: suv katakları bitta sathda (0 dan past emas), shunda devor qirg'oqda tugaydi
  TB.reliefH = (S, i) => (S.terrain[i] === TB.T.WATER ? 0 : S.height[i]);
  function draw(g, S, cam, ui, time, zoom, px = 1) {
    relS = S; LIFT_NOW = 0;
    // Piksel-art rejimi: px > 1 bo'lsa zoom === PSC, sprite'lar keshdan butun sonli koordinatalarda chiziladi
    const PXM = Math.abs(zoom - PSC) < 1e-6;
    stats.layers = []; stats.shDirect = 0;
    const Z = zoom;
    if (PXM) cam = { x: Math.round(cam.x * Z) / Z, y: Math.round(cam.y * Z) / Z };
    const L = (wx, wy, z = 0) => { const p = P(wx, wy, z); return [Math.round(p[0] * Z), Math.round(p[1] * Z)]; };
    const blit = (sp, x, y) => g.drawImage(sp.c, x - sp.ox, y - sp.oy);
    const vw = g.canvas.width, vh = g.canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#05070a'; g.fillRect(0, 0, vw, vh);
    if (!terrain) return;
    g.setTransform(zoom, 0, 0, zoom, 0, 0);
    const VW = vw / zoom, VH = vh / zoom;
    OX = -cam.x; OY = -cam.y; dbgCam = { x: cam.x, y: cam.y };
    // Yer
    const sx0 = Math.max(0, cam.x - TOX), sy0 = Math.max(0, cam.y - TOY);
    const sx1 = Math.min(terrain.width, cam.x - TOX + VW), sy1 = Math.min(terrain.height, cam.y - TOY + VH);
    if (PXM && terrainPx) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
      g.drawImage(terrainPx, Math.round((TOX - cam.x) * Z), Math.round((TOY - cam.y) * Z));
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
    } else if (sx1 > sx0 && sy1 > sy0) {
      g.imageSmoothingEnabled = zoom < 1;
      g.drawImage(terrain, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 + TOX - cam.x, sy0 + TOY - cam.y, sx1 - sx0, sy1 - sy0);
    }
    // Ko'rinadigan dunyo hududi (kesish uchun)
    const corners = [[0, 0], [VW, 0], [0, VH], [VW, VH]].map(([x, y]) => TB.Iso.toWorld(x + cam.x, y + cam.y));
    const wx0 = Math.min(...corners.map((c) => c[0])) - 64, wx1 = Math.max(...corners.map((c) => c[0])) + 128;
    const wy0 = Math.min(...corners.map((c) => c[1])) - 64, wy1 = Math.max(...corners.map((c) => c[1])) + 128;
    const inView = (x, y) => {
      const sx = x - y - cam.x, sy = (x + y) / 2 - cam.y;
      return sx > -100 && sx < VW + 100 && sy > -40 && sy < VH + 140;
    };
    const tx0 = Math.max(0, Math.floor(wx0 / T)), tx1 = Math.min(S.W - 1, Math.floor(wx1 / T));
    const ty0 = Math.max(0, Math.floor(wy0 / T)), ty1 = Math.min(S.H - 1, Math.floor(wy1 / T));

    // Yer sathidagi effektlar
    for (const f of S.effects) {
      if (f.type === 'scorch' && PXM) {
        // piksel krater: qoraygan yer, chetlari dither bilan, katta portlashda vayronalar
        const r = Math.max(3, Math.round(f.r * 1.4 / 2) * 2);
        const sp = TB.VX.sprite('crater|' + r, () => {
          const w = r * 2 + 4, h = r + 4, c = TB.PX.canvas(w, h), cg = c.getContext('2d');
          const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
          for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
            const dx = (xx - w / 2) / r, dy = (yy - h / 2) / (r / 2), dd = dx * dx + dy * dy;
            const th = BAY[(yy & 3) * 4 + (xx & 3)] / 16;
            if (dd > 1 || dd > 0.45 + th * 0.55) continue;
            cg.fillStyle = TB.STYLE_I ? (dd < 0.18 ? '#1e2022' : dd < 0.45 ? '#3a3d40' : '#5a5e62') : (dd < 0.18 ? '#0f0c09' : dd < 0.45 ? '#1f1a14' : '#2e271d');
            cg.fillRect(xx, yy, 1, 1);
          }
          if (r >= 12) for (let k = 0; k < r; k++) {
            const a = TB.U.hash(r, k, 1) * 6.28, dd = 0.3 + TB.U.hash(r, k, 2) * 0.8;
            cg.fillStyle = TB.STYLE_I ? (k % 3 ? '#1e2022' : '#6b6e70') : (k % 3 ? '#5a554b' : '#80796b');
            cg.fillRect(Math.round(w / 2 + Math.cos(a) * r * dd), Math.round(h / 2 + Math.sin(a) * r * dd / 2), 2, 1);
          }
          return { c, ox: w >> 1, oy: h >> 1 };
        });
        const [x, y] = L(f.x, f.y);
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = Math.min(1, 2 * (1 - f.t / f.dur));
        g.drawImage(sp.c, x - sp.ox, y - sp.oy); g.restore();
      } else if (f.type === 'scorch') {
        const [x, y] = P(f.x, f.y);
        const a = 0.5 * (1 - f.t / f.dur);
        const gr = g.createRadialGradient(x, y, 1, x, y, f.r * 1.4);
        const sc = TB.STYLE_I ? '30,32,34' : '15,12,8';
        gr.addColorStop(0, `rgba(${sc},${a})`); gr.addColorStop(1, `rgba(${sc},0)`);
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, f.r * 1.4, f.r * 0.7, 0, 0, 7); g.fill();
      } else if (f.type === 'corpse' && PXM && f.kind && TB.UNITS[f.kind]) {
        const s2 = infSprite(f.kind, f.team, f.dir || 0, 5, Z);
        const [x, y] = L(f.x, f.y);
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = f.t > f.dur - 1.5 ? (f.dur - f.t) / 1.5 : 1;
        g.drawImage(s2.c, x - s2.ox, y - s2.oy); g.restore();
      } else if (f.type === 'corpse') {
        const [x, y] = P(f.x, f.y);
        g.fillStyle = `rgba(70,25,18,${0.6 * (1 - f.t / f.dur)})`;
        g.beginPath(); g.ellipse(x, y, 6, 2.5, 0.2, 0, 7); g.fill();
      }
    }

    // ink: birlik toshlar ORTIDA bo'lsa (toshning chuqurligi birlikdan katta), o'sha toshlarni birlik ustidan qayta chizamiz.
    // Faqat birlik kesishadigan katak(lar) tekshiriladi, shuning uchun narx kichik.
    const redrawStonesOverUnits = (g, lst) => {
      const done = new Set();
      for (const it of lst) {
        const e = it.e;
        if (!e || e.t !== 'u' || (TB.UNITS[e.kind] && TB.UNITS[e.kind].air)) continue;
        const du = e.x + e.y;
        const ux = (e.x - e.y - cam.x) * Z, uy = ((e.x + e.y) / 2 - cam.y) * Z;
        const X0 = ux - 24, X1 = ux + 24, Y0 = uy - 56, Y1 = uy + 16;
        // ekran -> terrain kanvas (birlik uchun) koordinata: ekran = (p + TOX - cam.x) * Z
        const cx0 = X0 / Z - TOX + cam.x, cx1 = X1 / Z - TOX + cam.x, cy0 = Y0 / Z - TOY + cam.y, cy1 = Y1 / Z - TOY + cam.y;
        for (let gx = Math.floor(cx0 / 64); gx <= Math.floor(cx1 / 64); gx++) for (let gy = Math.floor(cy0 / 64); gy <= Math.floor(cy1 / 64); gy++) {
          const arr = stoneGrid.get(gx + ',' + gy); if (!arr) continue;
          for (const r of arr) {
            if (r.d <= du || done.has(r)) continue;
            if (r.x + r.w < cx0 || r.x > cx1 || r.y + r.h < cy0 || r.y > cy1) continue;
            done.add(r);
            g.drawImage(r.c, Math.round((r.x + TOX - cam.x) * Z), Math.round((r.y + TOY - cam.y) * Z), Math.round(r.w * Z), Math.round(r.h * Z));
          }
        }
      }
    };
    // Piksel-art rejimda bitta obyektni chizish (sh = true: faqat soyasi niqobga qo'shiladi)
    const pxItem = (it, sh) => {
      if (it.tree) { if (TB.NOTREE) return; const t = it.tree; LIFT_NOW = liftOf(t.x, t.y); const [x, y] = L(t.x, t.y); putSp(g, treeSprite(t.v, t.s, Z), x, y, sh); LIFT_NOW = 0; return; }
      const e = it.e;
      if (TB.NOBLD && e.t === 'b') return;
      if (e.t === 'b' && drawSprBuilding(g, e, L, sh)) return;
      if (e.kind === 'bridge') { if (!sh) drawBridge(g, e, L); return; }
      if (e.t === 'b') {
        if (TB.VXB.has(e.kind)) { const [x, y] = L(e.x, e.y); drawBuildingVx(g, vxVariant(S, e), e.owner, e, x, y, time, Z, sh); }
        else {
          const [x, y] = L(e.tx * T, e.ty * T), sp = buildingSprite(e.kind, e.owner, time + e.id, e, Z);
          if (!sh && e.built < 1) g.globalAlpha = 0.55 + e.built * 0.45;
          putSp(g, sp, x, y, sh);
          if (!sh) g.globalAlpha = 1;
        }
      } else if (TB.UNITS[e.kind].infantry) {
        const [x, y] = L(e.x, e.y);
        drawInfantry(g, e, x, y, Z, sh);
      } else {
        const d = TB.UNITS[e.kind];
        const [x, y] = L(e.x, e.y + (d.naval ? Math.sin(time * 2 + e.id) * 0.6 : 0));
        if (TB.VXM.has(e.kind)) drawVehicle(g, e, x, y, time, Z, sh);
        else putSp(g, unitSprite(e, time + e.id * 0.37, Z), x, y, sh);
      }
    };

    // Saralangan ob'ektlar: binolar, birliklar, daraxtlar
    const list = [];
    for (const e of S.entities) {
      if (e.dead || !inView(e.x, e.y) || !TB.E.visibleToPlayer(S, e)) continue;
      // Chizish tartibi: bino — oldingi (ekranda eng pastki) burchagi bo'yicha, shunda qo'shni binolar
      // va ularning yonidagi birliklar bir-birining ustiga chiqib qolmaydi; köprik doim birliklar ostida
      // Uchuvchi birliklar barcha yer obyektlaridan keyin chiziladi: bino ortida qolib ketmasin
      const air = e.t === 'u' && !!TB.UNITS[e.kind].air;
      list.push({ d: e.kind === 'bridge' ? -1e9 : air ? 1e7 + e.x + e.y : e.t === 'b' ? (e.tx + e.w + e.ty + e.h) * T - T * 0.9 : e.x + e.y, e });
    }
    for (const t of trees) {
      if (!S.explored[t.tile] || !inView(t.x, t.y)) continue;
      list.push({ d: t.x + t.y, tree: t });
    }
    list.sort((a, b) => a.d - b.d);
    stats.order = list.map((it) => it.d);
    stats.labels = list.map((it) => (it.tree ? 'tree' : it.e.kind + ':' + it.e.id));

    // Ruda kristallari va quduqlar (piksel-art): soyalari obyektlar bilan bitta niqobga yig'iladi va yer qatlamiga
    // bir marta qo'yiladi; o'zlari soyadan keyin chiziladi (shDefer)
    if (PXM) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      const groundSp = [];
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
        const i = y * S.W + x, o = S.ore[i];
        if (o <= 0 || !S.explored[i]) continue;
        const [qx, qy] = L(x * T + T / 2, y * T + T / 2);
        if (qx < -30 || qy < -30 || qx > VW * Z + 30 || qy > VH * Z + 30) continue;
        groundSp.push([oreSprite(Math.min(5, 1 + Math.floor(o / 90)), (x * 7 + y * 13) % 6, Z), qx, qy]);
      }
      for (const w of S.wells) {
        if (!S.explored[w]) continue;
        const [qx, qy] = L((w % S.W) * T + T / 2, ((w / S.W) | 0) * T + T / 2);
        groundSp.push([wellSprite(Math.floor(time * 8 + w) % 16, Z), qx, qy]);
      }
      stats.layers.push('ground');
      if (TB.STYLE_I) inkShadowFrame(g, S, list, groundSp, cam, pxItem, Z);
      else {
        maskBegin(g);
        for (const [sp, qx, qy] of groundSp) maskPut(sp, qx, qy);
        for (const it of list) pxItem(it, true);
        maskFlush(g);
      }
      for (const [sp, qx, qy] of groundSp) blit(sp, qx, qy);
      // suv yuzasidagi harakatlanuvchi to'lqin yaltirashlari
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
        const i = y * S.W + x;
        if (S.terrain[i] !== 2 || !S.explored[i]) continue;
        for (let k = 0; k < 2; k++) {
          const ph = H(x, y, 200 + k), sp = 0.6 + ph * 0.8, life = (time * sp + ph * 5) % 3;
          if (life > 1.2) continue;
          const [qx, qy] = L(x * T + ((ph * 97 + time * 6) % T), y * T + H(x, y, 210 + k) * T);
          g.fillStyle = life < 0.4 || life > 0.8 ? '#3e86aa' : '#8cc4dc';
          g.fillRect(qx, qy, 3, 1); g.fillRect(qx + 1, qy - 1, 1, 1);
        }
      }
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
    } else {
      // Soyalar bitta niqobga: obyektlar, daraxt siluetlari va ruda; keyin yer qatlamiga bir marta
      maskBegin(g, true);
      const vecShadow = (it) => {
        if (it.tree) {
          const t = it.tree, [x, y] = P(t.x, t.y), sil = treeSil(t.v);
          shCtx.drawImage(sil, x - 28 * t.s, y - 64 * t.s, sil.width * t.s, sil.height * t.s);
          return;
        }
        const e = it.e;
        if (e.kind === 'bridge') return;
        if (e.t === 'b') { LIFT_NOW = liftOf((e.tx + e.w / 2) * TB.TILE, (e.ty + e.h / 2) * TB.TILE); drawBuilding(shCtx, e.kind, TB.TEAMS[e.owner], e.tx, e.ty, e.w, e.h, time + e.id, e, true); LIFT_NOW = 0; }
        else { LIFT_NOW = liftOf(e.x, e.y); drawUnit(shCtx, e, time, true); LIFT_NOW = 0; }
      };
      for (const it of list) vecShadow(it);
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
        const i = y * S.W + x, o = S.ore[i];
        if (o <= 0 || !S.explored[i]) continue;
        const n = Math.min(5, 1 + Math.floor(o / 90));
        for (let k = 0; k < n; k++) {
          const [px, py] = P((x + 0.15 + H(x, y, k + 90) * 0.7) * T, (y + 0.15 + H(x, y, k + 95) * 0.7) * T);
          if (px < -20 || py < -20 || px > VW + 20 || py > VH + 20) continue;
          const s = 2.5 + H(x, y, k + 99) * 2.5;
          shCtx.fillStyle = '#000'; shCtx.beginPath(); shCtx.ellipse(px + 2, py + 1, s * 1.2, s * 0.5, 0, 0, 7); shCtx.fill();
        }
      }
      maskFlush(g);
      stats.layers.push('ground');
      for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = y * S.W + x;
      const o = S.ore[i];
      if (o <= 0 || !S.explored[i]) continue;
      const n = Math.min(5, 1 + Math.floor(o / 90));
      for (let k = 0; k < n; k++) {
        const [px, py] = P((x + 0.15 + H(x, y, k + 90) * 0.7) * T, (y + 0.15 + H(x, y, k + 95) * 0.7) * T);
        if (px < -20 || py < -20 || px > VW + 20 || py > VH + 20) continue;
        const s = 2.5 + H(x, y, k + 99) * 2.5;
        g.fillStyle = '#4c5560';
        g.beginPath(); g.moveTo(px - s, py); g.lineTo(px, py - s * 2.6); g.lineTo(px + s, py); g.lineTo(px, py + s * 0.5); g.fill();
        g.fillStyle = '#a4afbb';
        g.beginPath(); g.moveTo(px - s, py); g.lineTo(px, py - s * 2.6); g.lineTo(px + s * 0.1, py + s * 0.4); g.fill();
        g.fillStyle = 'rgba(255,255,220,0.8)'; g.fillRect(px - s * 0.4, py - s * 1.8, 1, s);
      }
    }
    }
    if (!PXM) for (const w of S.wells) {
      const x = w % S.W, y = (w / S.W) | 0;
      if (!S.explored[w]) continue;
      const [px, py] = P(x * T + T / 2, y * T + T / 2);
      if (px < -40 || py < -40 || px > VW + 40 || py > VH + 40) continue;
      g.fillStyle = '#2e2516'; g.beginPath(); g.ellipse(px, py, 16, 8, 0, 0, 7); g.fill();
      const gl = 0.4 + 0.3 * Math.sin(time * 2 + w);
      const gr = g.createRadialGradient(px, py, 1, px, py, 14);
      gr.addColorStop(0, `rgba(255,220,90,${gl})`); gr.addColorStop(1, 'rgba(255,200,60,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, 14, 7, 0, 0, 7); g.fill();
    }

    if (!PXM) stats.layers.push('objects');
    // Tanlash belgilarini yer sathida chizish
    const sel = ui.selected;
    if (PXM) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (const id of sel) {
        const e = S.byId.get(id);
        if (!e || e.dead) continue;
        const col = e.owner === 0 ? '#9cff9c' : '#ec6a50';
        if (e.t === 'u') {
          if (!TB.E.visibleToPlayer(S, e)) continue;
          const [x, y] = L(e.x, e.y), r = (TB.UNITS[e.kind].radius + 4) * Z;
          TB.PX.ellipse(g, x, y, Math.max(3, r * 1.45), Math.max(2, r * 0.72), col);
        } else {
          const c = [L(e.tx * T, e.ty * T), L((e.tx + e.w) * T, e.ty * T), L((e.tx + e.w) * T, (e.ty + e.h) * T), L(e.tx * T, (e.ty + e.h) * T)];
          for (let k = 0; k < 4; k++) TB.PX.line(g, c[k][0], c[k][1], c[(k + 1) % 4][0], c[(k + 1) % 4][1], col, true);
        }
      }
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
    }
    if (!PXM) for (const id of sel) {
      const e = S.byId.get(id);
      if (!e || e.dead || e.t !== 'u' || !TB.E.visibleToPlayer(S, e)) continue;
      const [x, y] = P(e.x, e.y);
      const r = TB.UNITS[e.kind].radius + 4;
      g.strokeStyle = e.owner === 0 ? 'rgba(125,255,125,0.9)' : 'rgba(255,125,125,0.9)'; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(x, y, r * 1.45, r * 0.72, 0, 0, 7); g.stroke();
    }
    if (!PXM) for (const id of sel) {
      const b = S.byId.get(id);
      if (!b || b.dead || b.t !== 'b') continue;
      const pts = [P(b.tx * T, b.ty * T), P((b.tx + b.w) * T, b.ty * T), P((b.tx + b.w) * T, (b.ty + b.h) * T), P(b.tx * T, (b.ty + b.h) * T)];
      g.setLineDash([6, 4]);
      poly(g, pts, null, b.owner === 0 ? 'rgba(125,255,125,0.8)' : 'rgba(255,125,125,0.8)', 1.5);
      g.setLineDash([]);
    }

    if (PXM) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
      stats.layers.push('objects');
      for (const it of list) pxItem(it, false);
      if (stoneGrid && TB.REDRAW_ON) redrawStonesOverUnits(g, list);
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
    } else for (const it of list) {
      if (it.tree) {
        const t = it.tree, [x, y] = P(t.x, t.y), sp = treeSprites[t.v];
        g.drawImage(sp, x - 28 * t.s, y - 64 * t.s, 56 * t.s, 70 * t.s);
        continue;
      }
      const e = it.e;
      if (e.t === 'b') {
        g.save();
        if (e.built < 1) g.globalAlpha = 0.55 + e.built * 0.45;
        LIFT_NOW = liftOf((e.tx + e.w / 2) * TB.TILE, (e.ty + e.h / 2) * TB.TILE);
        drawBuilding(g, e.kind, TB.TEAMS[e.owner], e.tx, e.ty, e.w, e.h, time + e.id, e);
        LIFT_NOW = 0;
        g.restore();
      } else { LIFT_NOW = liftOf(e.x, e.y); drawUnit(g, e, time); LIFT_NOW = 0; }
    }

    // Snaryadlar
    stats.layers.push('projectiles');
    for (const p of S.projectiles) {
      const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H || !S.visible[ty * S.W + tx]) continue;
      const k = p.t / p.dur;
      if (p.kind === 'torpedo') {
        // Torpeda: suv sathida oq iz qoldiruvchi qora nuqta
        const [x, y] = P(p.x, p.y, 1), [x0, y0] = P(p.x - (p.tx - p.sx) * 0.06, p.y - (p.ty - p.sy) * 0.06, 1);
        g.strokeStyle = 'rgba(230,245,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
        g.fillStyle = '#1a1916'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2);
        continue;
      }
      if (p.kind === 'arty' || p.kind === 'grenade') {
        const z = 8 + Math.sin(k * Math.PI) * (p.kind === 'arty' ? 90 : 35);
        const [gx, gy] = P(p.x, p.y);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(gx, gy, 3, 1.5, 0, 0, 7); g.fill();
        const [x, y] = P(p.x, p.y, z);
        g.fillStyle = '#ffe09a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,200,100,0.3)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      } else if (p.kind === 'rocket') {
        const pz = (p.z0 || 10) + ((p.z1 || 10) - (p.z0 || 10)) * k;
        const [x, y] = P(p.x, p.y, pz);
        const [ax, ay] = P(p.sx, p.sy, p.z0 || 10), [bx, by] = P(p.tx, p.ty, p.z1 || 10);
        const a = Math.atan2(by - ay, bx - ax);
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#e8e8e8'; g.fillRect(-5, -1.5, 9, 3);
        const fl = g.createLinearGradient(-14, 0, -5, 0); fl.addColorStop(0, 'rgba(255,120,20,0)'); fl.addColorStop(1, 'rgba(255,220,120,1)');
        g.fillStyle = fl; g.fillRect(-14, -2, 9, 4);
        g.restore();
      } else {
        const [x, y] = P(p.x, p.y, (p.z0 || 10) + ((p.z1 || 10) - (p.z0 || 10)) * k);
        g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,230,150,0.3)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      }
    }

    // Effektlar
    for (const f of S.effects) {
      if (f.t < 0) continue;
      const k = f.t / f.dur;
      if (drawFx(g, f, k)) continue;
      switch (f.type) {
        case 'exp': {
          const [x, y] = P(f.x, f.y, (f.z || 0) + 4 + k * 10);
          const r = f.r * (0.4 + k * 0.9);
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, TB.STYLE_I ? `rgba(255,236,190,${Math.max(0, 1 - k * 2)})` : `rgba(255,250,210,${Math.max(0, 1 - k * 2)})`);
          gr.addColorStop(0.35, TB.STYLE_I ? `rgba(200,96,52,${1 - k})` : `rgba(255,${170 - k * 100 | 0},40,${1 - k})`);
          gr.addColorStop(1, TB.STYLE_I ? `rgba(120,44,34,0)` : `rgba(90,60,40,0)`);
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          if (k > 0.3) {
            g.fillStyle = TB.STYLE_I ? `rgba(30,32,34,${(1 - k) * 0.5})` : `rgba(50,45,40,${(1 - k) * 0.5})`;
            g.beginPath(); g.arc(x, y - k * 14, r * 0.8, 0, 7); g.fill();
          }
          break;
        }
        case 'flash': {
          const [x, y] = P(f.x, f.y, f.z || 10);
          const gr = g.createRadialGradient(x, y, 0, x, y, f.r * 1.6);
          gr.addColorStop(0, TB.STYLE_I ? `rgba(255,240,200,${1 - k})` : `rgba(255,250,200,${1 - k})`); gr.addColorStop(1, TB.STYLE_I ? 'rgba(214,128,52,0)' : 'rgba(255,180,60,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, f.r * 1.6, 0, 7); g.fill();
          break;
        }
        case 'tracer': {
          const [x, y] = P(f.x, f.y, f.z || 10), [x2, y2] = P(f.x2, f.y2, f.z2 || 6);
          g.strokeStyle = TB.STYLE_I ? `rgba(160,70,40,${1 - k})` : `rgba(255,240,160,${1 - k})`; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
          break;
        }
        case 'beam': {
          const [x, y] = P(f.x, f.y, f.z || 12), [x2, y2] = P(f.x2, f.y2, f.z2 || 6);
          const col = f.col || (TB.TEAMS[f.team] ? TB.TEAMS[f.team].light : '#9cf');
          g.save(); g.globalAlpha = 1 - k; g.lineCap = 'round';
          const wd = f.wide ? 1.8 : 1;
          g.strokeStyle = col; g.lineWidth = 6 * wd; g.globalAlpha = (1 - k) * 0.35; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
          g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = 2 * wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
          g.restore();
          break;
        }
        case 'flame': {
          for (let i = 0; i < 7; i++) {
            const q = (i / 7 + k * 0.6) % 1;
            const [x, y] = P(f.x + (f.x2 - f.x) * q, f.y + (f.y2 - f.y) * q, 8 - q * 3);
            const r = 3 + q * 7;
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            if (TB.STYLE_I) { gr.addColorStop(0, `rgba(255,236,190,${(1 - k) * 0.9})`); gr.addColorStop(0.5, `rgba(200,96,52,${(1 - k) * 0.7})`); gr.addColorStop(1, 'rgba(120,44,34,0)'); }
            else { gr.addColorStop(0, `rgba(255,240,150,${(1 - k) * 0.9})`); gr.addColorStop(0.5, `rgba(255,120,20,${(1 - k) * 0.7})`); gr.addColorStop(1, 'rgba(180,40,0,0)'); }
            g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          }
          break;
        }
        case 'shock': {
          const [x, y] = P(f.x, f.y);
          const r = f.r * k;
          g.strokeStyle = TB.STYLE_I ? `rgba(30,32,34,${(1 - k) * 0.6})` : `rgba(255,230,180,${(1 - k) * 0.8})`; g.lineWidth = 4 * (1 - k) + 1;
          g.beginPath(); g.ellipse(x, y, r * 1.414, r * 0.707, 0, 0, 7); g.stroke();
          break;
        }
        case 'pulse': {
          // Qum girdobi to'lqini: kengayuvchi qum halqasi
          const [x, y] = P(f.x, f.y);
          const r = f.r * (0.2 + k * 0.8);
          g.strokeStyle = `rgba(226,190,110,${(1 - k) * 0.85})`; g.lineWidth = 5 * (1 - k) + 1;
          g.beginPath(); g.ellipse(x, y, r * 1.414, r * 0.707, 0, 0, 7); g.stroke();
          g.fillStyle = `rgba(200,160,80,${(1 - k) * 0.18})`; g.fill();
          break;
        }
        case 'bubble': {
          // Qalqon tanki: zarba tekkanda energiya qalqoni ko'rinadi
          const [x, y] = P(f.x, f.y, 8);
          g.strokeStyle = `rgba(140,220,255,${(1 - k) * 0.9})`; g.lineWidth = 1.5;
          g.beginPath(); g.ellipse(x, y, f.r * 1.3, f.r * 0.9, 0, 0, 7); g.stroke();
          g.fillStyle = `rgba(120,200,255,${(1 - k) * 0.2})`; g.fill();
          break;
        }
        case 'spark': {
          const [x, y] = P(f.x, f.y, f.z || 6);
          g.fillStyle = `rgba(255,200,100,${1 - k})`; g.fillRect(x - 1.5, y - 1.5, 3, 3);
          break;
        }
        case 'heal': {
          // Davolash: ko'tarilayotgan yashil "+" belgisi (piksel)
          const [x, y] = P(f.x, f.y, (f.z || 10) + k * 14);
          g.fillStyle = `rgba(110,255,130,${1 - k})`;
          g.fillRect(Math.round(x) - 1, Math.round(y) - 3, 2, 6); g.fillRect(Math.round(x) - 3, Math.round(y) - 1, 6, 2);
          break;
        }
        case 'smoke': {
          const [x, y] = P(f.x, f.y, (f.z || 8) + k * 26);
          const r = (f.r || 4) * (1 + k * 2);
          const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
          gr.addColorStop(0, `rgba(170,170,165,${0.55 * (1 - k)})`); gr.addColorStop(1, 'rgba(90,90,90,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          break;
        }
        case 'dust': {
          const [x, y] = P(f.x, f.y, 2 + k * 6);
          g.fillStyle = `rgba(200,170,90,${0.5 * (1 - k)})`;
          g.beginPath(); g.arc(x, y, 3 + k * 7, 0, 7); g.fill();
          break;
        }
      }
    }

    // Superqurol zarbalari
    stats.layers.push('effects');
    for (const st of S.strikes || []) {
      const [x, y] = P(st.x, st.y);
      const r = st.radius * T;
      const k = Math.min(1, st.t / st.delay);
      g.strokeStyle = `rgba(255,60,40,${0.4 + 0.4 * Math.sin(time * 12)})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x, y, r * 1.414, r * 0.707, 0, 0, 7); g.stroke();
      g.beginPath(); g.ellipse(x, y, r * 1.414 * (1 - k), r * 0.707 * (1 - k), 0, 0, 7); g.stroke();
      if (st.kind === 'orbital') {
        const a = Math.max(0, (k - 0.55) / 0.45);
        if (a > 0) {
          const w = 4 + a * 22;
          const gr = g.createLinearGradient(x - w, 0, x + w, 0);
          gr.addColorStop(0, 'rgba(120,220,255,0)'); gr.addColorStop(0.5, `rgba(240,255,255,${0.4 + a * 0.6})`); gr.addColorStop(1, 'rgba(120,220,255,0)');
          g.fillStyle = gr; g.fillRect(x - w, y - 700, w * 2, 700);
          const gl = g.createRadialGradient(x, y, 0, x, y, w * 2.5);
          gl.addColorStop(0, `rgba(255,255,255,${a})`); gl.addColorStop(1, 'rgba(120,220,255,0)');
          g.fillStyle = gl; g.beginPath(); g.ellipse(x, y, w * 3, w * 1.5, 0, 0, 7); g.fill();
        }
      } else {
        const fall = Math.max(0, (k - 0.5) / 0.5);
        if (fall > 0) {
          const z = 700 * (1 - fall);
          const [mx, my] = P(st.x, st.y, z);
          g.fillStyle = '#ddd'; g.fillRect(mx - 3, my - 22, 6, 22);
          g.fillStyle = '#c33'; g.beginPath(); g.moveTo(mx - 3, my); g.lineTo(mx + 3, my); g.lineTo(mx, my + 7); g.fill();
          const fl = g.createLinearGradient(0, my - 50, 0, my - 22);
          fl.addColorStop(0, 'rgba(255,150,40,0)'); fl.addColorStop(1, 'rgba(255,230,140,0.9)');
          g.fillStyle = fl; g.fillRect(mx - 3, my - 50, 6, 28);
        }
      }
    }

    // Devor chizig'i sharpasi
    if (ui.placing === 'wall' && ui.wallStart && ui.mouseWorld) {
      const pts = TB.E.wallLine(ui.wallStart[0], ui.wallStart[1], Math.floor(ui.mouseWorld[0] / T), Math.floor(ui.mouseWorld[1] / T));
      for (const [x, y] of pts) {
        const ok = TB.E.canPlace(S, 0, 'wall', x, y);
        poly(g, [P(x * T + 1, y * T + 1), P((x + 1) * T - 1, y * T + 1), P((x + 1) * T - 1, (y + 1) * T - 1), P(x * T + 1, (y + 1) * T - 1)], ok ? 'rgba(80,255,80,0.35)' : 'rgba(255,60,60,0.4)');
      }
    } else
    // Joylashtirish sharpasi
    if (ui.placing && ui.mouse.inside && ui.mouseWorld) {
      const d = TB.BUILDINGS[ui.placing];
      const tx = Math.floor(ui.mouseWorld[0] / T - d.w / 2 + 0.5), ty = Math.floor(ui.mouseWorld[1] / T - d.h / 2 + 0.5);
      const ok = TB.E.canPlace(S, 0, ui.placing, tx, ty);
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
        const i = (ty + y) * S.W + tx + x;
        const inb = tx + x >= 0 && ty + y >= 0 && tx + x < S.W && ty + y < S.H;
        const tok = inb && (d.naval ? S.terrain[i] === TB.T.WATER : TB.BUILDABLE[S.terrain[i]]) && !S.bld[i] && !S.ore[i];
        const pts = [P((tx + x) * T + 1, (ty + y) * T + 1), P((tx + x + 1) * T - 1, (ty + y) * T + 1), P((tx + x + 1) * T - 1, (ty + y + 1) * T - 1), P((tx + x) * T + 1, (ty + y + 1) * T - 1)];
        poly(g, pts, TB.STYLE_I ? (ok ? 'rgba(43,91,132,0.35)' : tok ? 'rgba(200,138,46,0.4)' : 'rgba(166,58,58,0.45)') : (ok ? 'rgba(80,255,80,0.3)' : tok ? 'rgba(255,200,80,0.35)' : 'rgba(255,60,60,0.4)'));
      }
      g.save(); g.globalAlpha = 0.6;
      if (PXM && TB.VXB.has(ui.placing)) { g.setTransform(1, 0, 0, 1, 0, 0); const [x, y] = L((tx + d.w / 2) * T, (ty + d.h / 2) * T); drawBuildingVx(g, ui.placing, 0, null, x, y, time, Z); }
      else if (PXM) { g.setTransform(1, 0, 0, 1, 0, 0); const [x, y] = L(tx * T, ty * T); blit(buildingSprite(ui.placing, 0, time, null, Z), x, y); }
      else drawBuilding(g, ui.placing, TB.TEAMS[0], tx, ty, d.w, d.h, time, null);
      g.restore();
    }

    stats.layers.push('fog');
    // Yumshoq tuman (past aniqlikdagi rasm + bilinear kattalashtirish)
    const fd = fogImg.data;
    const FW = S.W + 4;
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x;
      fd[((y + 2) * FW + x + 2) * 4 + 3] = (TB.NOFOG || S.terrain[i] === 5) ? 0 : !S.explored[i] ? 255 : !S.visible[i] ? 120 : 0;
    }
    fogCtx.putImageData(fogImg, 0, 0);
    g.save();
    g.translate(OX, OY);
    g.transform(1, 0.5, -1, 0.5, 0, 0);
    g.scale(T, T);
    // Piksel-art rejimida tuman ham qirrali (kataklar bo'yicha), aks holda silliq
    g.imageSmoothingEnabled = !PXM;
    g.drawImage(fogCanvas, -2, -2);
    g.restore();

    // HP va UI belgilari tumandan keyin chiziladi: tuman ularni yopmasin
    stats.layers.push('hp');
    // Ikonkalar va HP chiziqlari
    if (PXM) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (const it of list) {
        const e = it.e;
        if (!e) continue;
        const d = TB.E.def(e);
        const isSel = sel.has(e.id), hover = ui.hoverId === e.id;
        if (e.t === 'b') {
          const [x, y] = L(e.x, e.y, B_HEIGHT[e.kind] + 8 + (e.floors > 1 ? (e.floors - 1) * 14 : 0));
          // Qum-ruda bozori: keyingi daromadgacha taymer (oltin chiziq)
          if (d.income && e.owner < 2 && e.built >= 1 && (e.owner === 0 || TB.E.visibleToPlayer(S, e))) {
            const w = Math.round(18 * Z), f = (e.incT || 0) / d.income.every;
            g.fillStyle = '#0e0c0a'; g.fillRect(Math.round(x - w / 2) - 1, y + 4, w + 2, 4);
            g.fillStyle = '#f0cd45'; g.fillRect(Math.round(x - w / 2), y + 5, Math.max(1, Math.round(w * f)), 2);
          }
          if (e.repairing && (time * 3) % 1 < 0.6) TB.PX.glyph(g, 'wrench', x - 7, y - 7, '#f4f2ea');
          if (e.owner === 0 && d.power < 0 && S.players[0].lowPower && e.built >= 1 && (time * 2.5) % 1 < 0.6) TB.PX.glyph(g, 'bolt', x + 4, y - 7, '#f0cd45');
          // Garnizondagi askarlar soni piksel shriftda (masalan, 3/5)
          if (e.garrison && e.garrison.length) {
            const txt = e.garrison.length + '/' + TB.E.garCap(e), tw = txt.length * 4 + 1;
            g.fillStyle = '#10140e'; g.fillRect(Math.round(x - tw / 2) - 1, y - 9, tw + 1, 7);
            TB.PX.text(g, txt, x, y - 8, TB.TEAMS[e.owner].light, 1, true);
          }
          if (!isSel && !hover && e.hp >= d.hp) continue;
          const w = (e.w + e.h) * T * 0.45 * Z;
          hpBarPx(g, x - w / 2, y, w, e.hp / d.hp);
        } else {
          // Tanlangan birlik ustida burchak qavslari (yerdagi halqa tank ostida ko'rinmay qoladi)
          if (isSel && !d.infantry) {
            const [ux, uy] = L(e.x, e.y, TB.alt(d, e)), r = Math.round((d.radius + 3) * Z);
            const x0 = ux - r, x1 = ux + r, y0 = Math.round(uy - r * 1.3), y1 = Math.round(uy + r * 0.5);
            g.fillStyle = e.owner === 0 ? '#9cff9c' : '#ec6a50';
            for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
              g.fillRect(sx > 0 ? cx : cx - 2, cy, 3, 1); g.fillRect(cx, sy > 0 ? cy : cy - 2, 1, 3);
            }
          }
          if (!isSel && !hover && e.hp >= d.hp * 0.999) continue;
          if (!isSel && !hover && e.owner !== 0) continue;
          const h = (d.infantry ? 16 : 20 + d.radius * 0.4) + TB.alt(d, e);
          const [x, y] = L(e.x, e.y, h);
          const w = Math.round((d.infantry ? 12 : d.radius * 2.4) * Z);
          hpBarPx(g, x - w / 2, y, w, e.hp / d.hp);
          if (d.shield) { const sw = Math.round(w * Math.max(0, e.shield || 0) / d.shield.max); g.fillStyle = '#0e0c0a'; g.fillRect(Math.round(x - w / 2) - 1, y - 3, Math.round(w) + 2, 2); g.fillStyle = '#7fd6ff'; g.fillRect(Math.round(x - w / 2), y - 3, sw, 1); }
          if (e.kind === 'harvester' && isSel) { g.fillStyle = '#f0cd45'; g.fillRect(Math.round(x - w / 2), y + 3, Math.round(w * (e.cargo / d.capacity)), 1); }
          if (e.kills >= 3) { TB.PX.glyph(g, 'star', x - (e.kills >= 7 ? 4 : 1), y - 4, '#f0cd45'); if (e.kills >= 7) TB.PX.glyph(g, 'star', x + 1, y - 4, '#f0cd45'); }
        }
      }
      for (const id of sel) {
        const b = S.byId.get(id);
        if (!b || b.t !== 'b' || !b.rally || b.owner !== 0) continue;
        const [ax, ay] = L(b.x, b.y), [bx, by] = L(b.rally.x, b.rally.y);
        TB.PX.line(g, ax, ay, bx, by, '#9cff9c', true);
        TB.PX.ellipse(g, bx, by, 3, 2, '#9cff9c');
      }
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
    } else for (const it of list) {
      const e = it.e;
      if (!e) continue;
      const d = TB.E.def(e);
      const isSel = sel.has(e.id), hover = ui.hoverId === e.id;
      if (e.t === 'b') {
        const [x, y] = P(e.x, e.y, B_HEIGHT[e.kind] + 8);
        if (e.repairing) { g.font = '14px sans-serif'; g.textAlign = 'center'; g.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6); g.fillText('🔧', x - 10, y - 4); g.globalAlpha = 1; }
        if (e.owner === 0 && d.power < 0 && S.players[0].lowPower && e.built >= 1) {
          g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillStyle = `rgba(255,220,0,${0.5 + 0.5 * Math.sin(time * 5)})`; g.fillText('⚡', x + 10, y - 4);
        }
        if (!isSel && !hover && e.hp >= d.hp) continue;
        const w = (e.w + e.h) * T * 0.45;
        hpBar(g, x - w / 2, y, w, e.hp / d.hp);
      } else {
        if (!isSel && !hover && e.hp >= d.hp * 0.999) continue;
        if (!isSel && !hover && e.owner !== 0) continue;
        const h = (d.infantry ? 22 : 20 + d.radius * 0.4) + TB.alt(d, e);
        const [x, y] = P(e.x, e.y, h);
        const w = d.infantry ? 16 : d.radius * 2.4;
        hpBar(g, x - w / 2, y, w, e.hp / d.hp);
        if (e.kind === 'harvester' && isSel) { g.fillStyle = '#d8b03a'; g.fillRect(x - w / 2 + 0.5, y + 3.5, (w - 1) * (e.cargo / d.capacity), 2); }
        if (e.kills >= 3) { g.fillStyle = '#ffd84a'; g.font = '9px sans-serif'; g.textAlign = 'center'; g.fillText(e.kills >= 7 ? '★★' : '★', x, y - 3); }
      }
    }
    // Yig'ilish nuqtasi
    if (!PXM) for (const id of sel) {
      const b = S.byId.get(id);
      if (!b || b.t !== 'b' || !b.rally || b.owner !== 0) continue;
      const [ax, ay] = P(b.x, b.y), [bx, by] = P(b.rally.x, b.rally.y);
      g.strokeStyle = 'rgba(125,255,125,0.7)'; g.setLineDash([5, 4]); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#7dff7d'; g.beginPath(); g.ellipse(bx, by, 5, 2.5, 0, 0, 7); g.fill();
    }

    stats.layers.push('ui');
    // Ekran effektlari
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (PXM) { /* piksel-art: vinyetkasiz */ } else if (!vignette || vignette.width !== vw || vignette.height !== vh) {
      vignette = document.createElement('canvas'); vignette.width = vw; vignette.height = vh;
      const vg = vignette.getContext('2d');
      const gr = vg.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
      vg.fillStyle = gr; vg.fillRect(0, 0, vw, vh);
      const warm = vg.createLinearGradient(0, 0, vw, vh);
      warm.addColorStop(0, 'rgba(255,220,160,0.06)'); warm.addColorStop(1, 'rgba(40,60,90,0.08)');
      vg.fillStyle = warm; vg.fillRect(0, 0, vw, vh);
    }
    if (!PXM) g.drawImage(vignette, 0, 0);

    // Tanlash ramkasi va buyruq belgisi (ekran koordinatalarida)
    if (!PXM && px === 1) drawDragBox(g, ui);
    if (ui.marker && time - ui.marker.t < 0.6) {
      const k = (time - ui.marker.t) / 0.6;
      if (PXM) {
        const [x, y] = L(ui.marker.x, ui.marker.y), r = (16 * (1 - k) + 4) * Z;
        TB.PX.ellipse(g, x, y, r * 1.4, r * 0.7, ui.marker.color);
      } else {
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
      const [x, y] = P(ui.marker.x, ui.marker.y);
      g.strokeStyle = ui.marker.color; g.lineWidth = 2; g.globalAlpha = 1 - k;
      g.beginPath(); g.ellipse(x, y, (16 * (1 - k) + 4) * 1.4, (16 * (1 - k) + 4) * 0.7, 0, 0, 7); g.stroke();
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
  }

  function drawDragBox(g, ui) {
    if (!ui.drag || !ui.drag.active) return;
    const d = ui.drag;
    g.strokeStyle = '#7dff7d'; g.lineWidth = 1; g.fillStyle = 'rgba(125,255,125,0.08)';
    const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
    g.fillRect(x, y, w, h); g.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  // ---------- Kenney 'Smoke Particles' sprite effektlari ----------
  let fxImg = null;
  function fxReady() {
    if (!TB.FX_ATLAS) return false;
    if (!fxImg) { fxImg = new Image(); fxImg.src = TB.FX_ATLAS.src; }
    if (!(fxImg.complete && fxImg.naturalWidth > 0)) return false;
    if (!fxPx) {
      fxPx = TB.PX.canvas(fxImg.naturalWidth, fxImg.naturalHeight);
      fxPx.getContext('2d').drawImage(fxImg, 0, 0);
      TB.PX.quantize(fxPx, { cut: 70, noShadow: true });
    }
    return true;
  }
  let fxPx = null;
  function sprite(g, group, v, x, y, size, alpha, rot, add) {
    if (alpha <= 0.01 || size <= 0) return;
    const A = TB.FX_ATLAS, gr = A.groups[group], C = A.cell;
    const idx = gr[0] + (((v % gr[1]) + gr[1]) % gr[1]);
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    if (add) g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.drawImage(fxPx || fxImg, (idx % A.cols) * C, Math.floor(idx / A.cols) * C, C, C, -size / 2, -size / 2, size, size);
    g.restore();
  }
  // Effektni sprite bilan chizish; chizilmasa false
  function drawFx(g, f, k) {
    if (!fxReady()) return false;
    const v = ((f.x * 7 + f.y * 13) | 0) & 1023;
    switch (f.type) {
      case 'exp': {
        const r = f.r;
        if (k > 0.2) for (let i = 0; i < 2; i++) {
          const [x, y] = P(f.x + Math.cos(v + i * 3) * r * 0.3, f.y + Math.sin(v + i * 3) * r * 0.3, (f.z || 0) + 6 + k * 22 + i * 6);
          sprite(g, 'smoke', v + i, x, y, r * (1.2 + k * 1.8), Math.min(1, (k - 0.2) * 3) * (1 - k) * 0.9, v + i);
        }
        for (let i = 0; i < 3; i++) {
          const a = v + i * 2.1, d = r * 0.35 * (0.4 + k);
          const [x, y] = P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, (f.z || 0) + 5 + k * 10);
          sprite(g, 'fire', v + i, x, y, r * (1.0 + k * 1.4) * (i ? 0.8 : 1.1), k < 0.45 ? 1 : (1 - k) / 0.55, a);
        }
        if (k < 0.35) {
          const [x, y] = P(f.x, f.y, (f.z || 0) + 6);
          sprite(g, 'flash', v, x, y, r * 2.6 * (0.6 + k), (1 - k / 0.35) * 0.9, 0, true);
        }
        return true;
      }
      case 'fire': {
        const [x, y] = P(f.x, f.y, (f.z || 0) + k * 14);
        sprite(g, 'fire', v, x, y, f.r * (1.6 + k), (k < 0.3 ? k / 0.3 : (1 - k) / 0.7) * 0.95, v);
        return true;
      }
      case 'smoke': {
        const [x, y] = P(f.x, f.y, (f.z || 8) + k * 26);
        sprite(g, f.light ? 'puff' : 'smoke', v, x, y, (f.r || 4) * (1 + k * 2) * 2.6, (f.light ? 0.45 : 0.7) * (1 - k) * Math.min(1, k * 6), v + k);
        return true;
      }
      case 'dust': {
        const [x, y] = P(f.x, f.y, 2 + k * 6);
        sprite(g, 'puff', v, x, y, (3 + k * 7) * 2.6, 0.5 * (1 - k), v);
        return true;
      }
      case 'flash': {
        const [x, y] = P(f.x, f.y, f.z || 10);
        sprite(g, 'flash', v, x, y, f.r * 3.4, 1 - k, v, true);
        return true;
      }
    }
    return false;
  }

  function hpBar(g, x, y, w, f) {
    f = Math.max(0, Math.min(1, f));
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x - 1, y - 1, w + 2, 5);
    g.fillStyle = f > 0.6 ? '#3fdc4b' : f > 0.3 ? '#e8c83a' : '#e8473a';
    g.fillRect(x, y, w * f, 3);
  }

  // Mini-xarita xaritaning ekrandagi to'rtburchagini (S.rect) ko'rsatadi: RA2'dagidek ekranga parallel
  function miniRect(S) { return S.rect || { x0: -S.H * T, x1: S.W * T, y0: 0, y1: ((S.W + S.H) * T) / 2 }; }
  // Mini-xaritadagi nisbiy nuqta (0..1) -> dunyo koordinatasi
  function miniToWorld(S, fx, fy) {
    const R = miniRect(S);
    return TB.Iso.toWorld(R.x0 + fx * (R.x1 - R.x0), R.y0 + fy * (R.y1 - R.y0));
  }
  // Mini-xarita jamoa rangi: ink'da qog'oz palitrasidagi ko'k va qizil (asosiy xarita bilan bir xil)
  function miniTeam(owner) {
    const c = TB.TEAMS[owner].mini;
    if (!TB.STYLE_I) return c;
    return c === TB.TEAMS[0].mini ? '#2B5B84' : c === TB.TEAMS[1].mini ? '#A63A3A' : c;
  }
  function drawMinimap(g, S, cam, VW, VH, hasRadar) {
    const W = g.canvas.width, Hh = g.canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = TB.STYLE_I ? '#f2f0eb' : '#050805'; g.fillRect(0, 0, W, Hh);
    if (!hasRadar) {
      TB.PX.text(g, 'RADAR KERAK', W / 2, Hh / 2 - 8, TB.STYLE_I ? '#1e2022' : '#4a6e4a', 2, true);
      TB.PX.text(g, 'VA ENERGIYA', W / 2, Hh / 2 + 8, '#33483a', 1, true);
      return;
    }
    const R = miniRect(S), kx = W / (R.x1 - R.x0), ky = Hh / (R.y1 - R.y0);
    // katak (x, y) -> mini-xarita: izometrik proyeksiya, keyin to'rtburchakka masshtab
    g.setTransform(kx * T, ky * T / 2, -kx * T, ky * T / 2, -R.x0 * kx, -R.y0 * ky);
    g.imageSmoothingEnabled = false;
    g.drawImage(miniBase, 0, 0);
    g.fillStyle = TB.STYLE_I ? '#4a4d50' : '#8a6a44';   // köpriklar
    for (const e of S.entities) if (!e.dead && e.kind === 'bridge' && e.seen) for (const t of e.tiles) g.fillRect(t % S.W, (t / S.W) | 0, 1, 1);
    g.fillStyle = TB.STYLE_I ? '#C88A2E' : '#9aa6b2';   // ruda (ink: oltin)
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x;
      if (S.ore[i] > 0 && S.explored[i]) g.fillRect(x, y, 1, 1);
    }
    for (const e of S.entities) {
      // Köprik yerda neytral bino emas: mini-xaritada uning rangi qoplamasin
      if (e.dead || e.t !== 'b' || e.kind === 'bridge' || !TB.E.visibleToPlayer(S, e)) continue;
      g.fillStyle = miniTeam(e.owner);
      g.fillRect(e.tx, e.ty, e.w, e.h);
    }
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x;
      if (S.terrain[i] === 5) continue;
      if (!S.explored[i]) { g.fillStyle = TB.STYLE_I ? '#bdb8ac' : '#000'; g.fillRect(x - 0.05, y - 0.05, 1.1, 1.1); } // ink: sof qora emas, grafit
      else if (!S.visible[i]) { g.fillStyle = TB.STYLE_I ? 'rgba(242,240,235,0.45)' : 'rgba(0,0,0,0.4)'; g.fillRect(x, y, 1, 1); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const toM = (wx, wy) => { const [sx, sy] = TB.Iso.toScreen(wx, wy); return [(sx - R.x0) * kx, (sy - R.y0) * ky]; };
    for (const e of S.entities) {
      if (e.dead || e.t === 'b' || !TB.E.visibleToPlayer(S, e)) continue;
      const [mx, my] = toM(e.x, e.y);
      g.fillStyle = miniTeam(e.owner); g.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
    }
    // Kamera ko'rinishi: ekran to'rtburchagi
    g.strokeStyle = TB.STYLE_I ? '#1e2022' : '#fff'; g.lineWidth = 1;
    g.strokeRect(Math.round((cam.x - R.x0) * kx) + 0.5, Math.round((cam.y - R.y0) * ky) + 0.5, Math.round(VW * kx), Math.round(VH * ky));
  }

  // Sinov uchun: soya niqobining eng yuqori alpha qiymati (0..255)
  function maskAlphaMax() {
    if (!shMask) return 0;
    const d = shCtx.getImageData(0, 0, shMask.width, shMask.height).data;
    let mx = 0;
    for (let o = 3; o < d.length; o += 4) if (d[o] > mx) mx = d[o];
    return mx;
  }
  // sinov uchun: tosh indeksi va terrain koordinata kesimi (o'yin mantiqiga ta'sir qilmaydi)
  const dbg = { stones: () => stoneGrid, origin: () => [TOX, TOY], cam: () => dbgCam, shadowIds: () => dbgShadowIds };
  return { buildTerrain, draw, drawMinimap, miniToWorld, miniRect, drawDragBox, icon, B_HEIGHT, MARGIN: M, PSC, SHADOW_ALPHA, stats, maskAlphaMax, dbg };
})();
