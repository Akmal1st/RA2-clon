'use strict';
// Piksel-art: yagona palitra, sprite'larni palitraga keltirish, qora kontur va qo'lda chizilgan askarlar.
// Barcha ob'ektlar bir marta chizilib keshga olinadi, shuning uchun har kadrda faqat tayyor rasmlar ko'chiriladi.
TB.PX = (function () {
  // Palitra: har bir material uchun yorug'likdan qorong'ilikka "rampa"
  const PAL = [
    // kontur va kulranglar
    '#0e0c0a', '#1c1a17', '#2e2c29', '#4a4843', '#6b6860', '#8d8a80', '#b0ada2', '#d6d3c8', '#f4f2ea', '#ffffff',
    // tuproq va yog'och
    '#2a1f14', '#46331f', '#634a2d', '#85663d', '#a8864f', '#c9a768',
    // qum
    '#d9c088', '#ead7a4',
    // o't va barglar
    '#141f0d', '#1f3314', '#2d4a1b', '#3e6223', '#527d2c', '#6a9837', '#87b347', '#a8cb63',
    // suv
    '#0d1e30', '#14334f', '#1e4d71', '#2c6b93', '#4689b0', '#6eabcb', '#a8d4e6',
    // ko'k jamoa
    '#0f1a36', '#1a2f68', '#24489e', '#3d72cf', '#6c9be9', '#a9c8f7',
    // qizil jamoa
    '#360e0e', '#661816', '#9c241d', '#cf3a2c', '#ec6a50', '#f8a48c',
    // neytral (fuqaro) va teri
    '#5e5342', '#a08f74', '#d8c8a8', '#7a4f33', '#c99c76',
    // oltin (ruda) va olov
    '#4f3a0e', '#86650f', '#bf951a', '#f0cd45', '#fff1a3', '#a8400e', '#dd701b', '#ffab3a',
    // yashil chiroqlar, binafsha (lazer)
    '#3ccf5a', '#9cff9c', '#7a5ad8', '#c8b8ff',
  ];
  const pal = PAL.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  let lut = null;
  function buildLut() {
    lut = new Uint8Array(32768);
    for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) {
      const R = r * 8.2, G = g * 8.2, B = b * 8.2;
      let best = 0, bd = 1e9;
      for (let i = 0; i < pal.length; i++) {
        const p = pal[i];
        const dr = R - p[0], dg = G - p[1], db = B - p[2];
        // inson ko'zi yashilga sezgirroq
        const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
        if (d < bd) { bd = d; best = i; }
      }
      lut[(r << 10) | (g << 5) | b] = best;
    }
  }
  const OUT = pal[0];

  // Canvasni palitraga keltiradi. opts.outline: shaffof qo'shni piksellarga qora kontur.
  // Yarim shaffof qora piksellar (soyalar) bir xil shaffof soyaga aylanadi.
  function quantize(c, opts = {}) {
    if (!lut) buildLut();
    const w = c.width, h = c.height;
    if (!w || !h) return c;
    const g = c.getContext('2d');
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const solid = new Uint8Array(w * h);
    const cut = opts.cut || 110;
    for (let i = 0, o = 0; i < w * h; i++, o += 4) {
      const a = d[o + 3];
      if (a >= cut) {
        const p = pal[lut[((d[o] >> 3) << 10) | ((d[o + 1] >> 3) << 5) | (d[o + 2] >> 3)]];
        d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
        solid[i] = 1;
      } else if (a >= 30 && d[o] + d[o + 1] + d[o + 2] < 150 && !opts.noShadow) {
        d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 84;
        solid[i] = 2;
      } else d[o + 3] = 0;
    }
    if (opts.outline) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i] === 1) continue;
        if ((x > 0 && solid[i - 1] === 1) || (x < w - 1 && solid[i + 1] === 1) || (y > 0 && solid[i - w] === 1) || (y < h - 1 && solid[i + w] === 1)) {
          const o = i * 4;
          d[o] = OUT[0]; d[o + 1] = OUT[1]; d[o + 2] = OUT[2]; d[o + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // Kesh: kalit -> {c, ox, oy}. make(g) chizadi va [ox, oy] langar nuqtasini qaytaradi.
  const cache = new Map();
  function cached(key, w, h, make, opts) {
    let s = cache.get(key);
    if (s) return s;
    if (cache.size > 6000) cache.clear();
    const c = canvas(w, h);
    const g = c.getContext('2d');
    const anchor = make(g, c);
    quantize(c, opts || { outline: true });
    s = { c, ox: anchor[0], oy: anchor[1] };
    cache.set(key, s);
    return s;
  }

  // ---------- Qo'lda chizilgan askarlar (o'ngga qaragan, 9x13) ----------
  // . shaffof, o kontur, T jamoa rangi, t jamoa qorong'i, L jamoa och, s teri, h kaska, g qurol, b etik,
  // y sariq (muhandis kaskasi), w qutisi, r raketa trubasi, k snayper kaskasi, n granata
  const BODY = [
    '...ooo...',
    '..ohhho..',
    '..ohhhho.',
    '..osssoo.',
    '..ossso..',
    '.otTTTto.',
    '.oTTLTto.',
    '.oTTTTto.',
    '.otTTTto.',
    '..ottto..',
  ];
  const LEGS = [
    ['..oto.o..', '..oto.oto', '..obo.obo'], // qadam 1
    ['..otto...', '..otto...', '..obbo...'], // turish
    ['.oto.oto.', '.oto..ot.', '.obo..ob.'], // qadam 2
  ];
  const GUNS = {
    rifle: [[5, 6, 'gggg'], [7, 7, 'g']],
    sniper: [[4, 6, 'gggggg'], [6, 5, 'g']],
    rocket: [[1, 3, 'rrrrrrrr'], [1, 4, 'orrrrrro']],
    grenad: [[6, 5, 'nn'], [6, 6, 'gg']],
    engineer: [[6, 7, 'www'], [6, 8, 'www']],
  };
  function soldierColors(kind, tm) {
    return {
      o: '#0e0c0a', T: tm.color, t: tm.dark, L: tm.light, s: '#c99c76', b: '#2a1f14', g: '#2e2c29',
      h: kind === 'engineer' ? '#f0cd45' : kind === 'sniper' ? '#3e6223' : tm.dark,
      w: '#85663d', r: '#527d2c', n: '#4a4843',
    };
  }
  // frame: 0..2 (oyoqlar), flip: chapga qaraganda
  function soldier(kind, tm, frame, flip) {
    const key = 'sol|' + kind + '|' + tm.color + '|' + frame + '|' + (flip ? 1 : 0);
    let s = cache.get(key);
    if (s) return s;
    const rows = BODY.concat(LEGS[frame]).map((r) => r.split(''));
    const W = 11, H = rows.length;
    const grid = rows.map((r) => ['.'].concat(r, ['.']));
    for (const [x, y, str] of GUNS[kind] || GUNS.rifle) {
      for (let i = 0; i < str.length; i++) {
        const gx = x + 1 + i;
        if (gx < W && grid[y]) grid[y][gx] = str[i];
      }
    }
    const col = soldierColors(kind, tm);
    const c = canvas(W, H + 2);
    const g = c.getContext('2d');
    // soya
    g.fillStyle = 'rgba(0,0,0,0.33)'; g.fillRect(2, H, 7, 1); g.fillRect(3, H + 1, 5, 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = grid[y][x];
      if (ch === '.' || !col[ch]) continue;
      g.fillStyle = col[ch];
      g.fillRect(flip ? W - 1 - x : x, y, 1, 1);
    }
    s = { c, ox: 5, oy: H };
    cache.set(key, s);
    return s;
  }

  // Butun sonli piksellarda ellips (tanlash halqalari uchun)
  function ellipse(g, cx, cy, rx, ry, color, dash) {
    g.fillStyle = color;
    const n = Math.max(12, Math.round((rx + ry) * 2.2));
    let lx = null, ly = null;
    for (let i = 0; i < n; i++) {
      if (dash && (i % 4) >= 2) continue;
      const a = (i / n) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
      if (x === lx && y === ly) continue;
      g.fillRect(x, y, 1, 1); lx = x; ly = y;
    }
  }
  // Butun sonli piksellarda chiziq
  function line(g, x0, y0, x1, y1, color, dash) {
    g.fillStyle = color;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, k = 0;
    for (let guard = 0; guard < 4000; guard++) {
      if (!dash || (k++ % 4) < 2) g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // Piksel shrift o'rniga kichik belgilar (3x5): yulduz, chaqmoq, kalit
  const GLYPH = {
    star: ['.o.', 'ooo', '.o.'],
    bolt: ['.oo', '.o.', 'oo.', '.o.', 'o..'],
    wrench: ['o.o', 'ooo', '.o.', '.o.', '.o.'],
  };
  // 3x5 piksel shrift (raqamlar va kerakli harflar)
  const FONT = {"0": ["ooo", "o.o", "o.o", "o.o", "ooo"], "1": [".o.", "oo.", ".o.", ".o.", "ooo"], "2": ["ooo", "..o", "ooo", "o..", "ooo"], "3": ["ooo", "..o", ".oo", "..o", "ooo"], "4": ["o.o", "o.o", "ooo", "..o", "..o"], "5": ["ooo", "o..", "ooo", "..o", "ooo"], "6": ["ooo", "o..", "ooo", "o.o", "ooo"], "7": ["ooo", "..o", ".o.", ".o.", ".o."], "8": ["ooo", "o.o", "ooo", "o.o", "ooo"], "9": ["ooo", "o.o", "ooo", "..o", "ooo"], "A": [".o.", "o.o", "ooo", "o.o", "o.o"], "D": ["oo.", "o.o", "o.o", "o.o", "oo."], "E": ["ooo", "o..", "oo.", "o..", "ooo"], "G": ["ooo", "o..", "o.o", "o.o", "ooo"], "I": ["ooo", ".o.", ".o.", ".o.", "ooo"], "K": ["o.o", "o.o", "oo.", "o.o", "o.o"], "L": ["o..", "o..", "o..", "o..", "ooo"], "N": ["o.o", "ooo", "ooo", "o.o", "o.o"], "R": ["oo.", "o.o", "oo.", "o.o", "o.o"], "T": ["ooo", ".o.", ".o.", ".o.", ".o."], "V": ["o.o", "o.o", "o.o", "o.o", ".o."], "Y": ["o.o", "o.o", ".o.", ".o.", ".o."], "/": ["..o", "..o", ".o.", "o..", "o.."]};
  // Piksel matn: s — piksel o'lchami, markazlashtirish uchun text(...).width
  function text(g, str, x, y, color, sc = 1, center = false) {
    str = String(str).toUpperCase();
    const w = str.length * 4 * sc - sc;
    let cx = Math.round(center ? x - w / 2 : x);
    g.fillStyle = color;
    for (const ch of str) {
      const rows = FONT[ch];
      if (rows) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (rows[j][i] === 'o') g.fillRect(cx + i * sc, Math.round(y) + j * sc, sc, sc);
      cx += 4 * sc;
    }
    return w;
  }

  function glyph(g, name, x, y, color) {
    const rows = GLYPH[name];
    g.fillStyle = color;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === 'o') g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }

  return { PAL, quantize, cached, canvas, soldier, ellipse, line, glyph, text, clear: () => cache.clear() };
})();
