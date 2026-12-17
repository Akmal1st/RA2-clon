'use strict';
// Chizish: yer, binolar, birliklar, effektlar, tuman, mini-xarita (hammasi protsedural)
TB.R = (function () {
  const T = TB.TILE;
  const H = TB.U.hash;
  let terrainCanvas = null, miniBase = null;

  // ---------- Yer ----------
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r * f)); g = Math.max(0, Math.min(255, g * f)); b = Math.max(0, Math.min(255, b * f));
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  const BASE = ['#4f7232', '#a89260', '#21527a', '#6a645a', '#3f6428'];

  function buildTerrain(S) {
    const c = document.createElement('canvas');
    c.width = S.W * T; c.height = S.H * T;
    const g = c.getContext('2d');
    const tt = (x, y) => (x < 0 || y < 0 || x >= S.W || y >= S.H ? -1 : S.terrain[y * S.W + x]);
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const t = tt(x, y), px = x * T, py = y * T;
      const v = 0.92 + H(x, y) * 0.16;
      g.fillStyle = shade(BASE[t === 4 ? 0 : t], v);
      g.fillRect(px, py, T, T);
      // Mayda dog'lar
      for (let k = 0; k < 6; k++) {
        const r = H(x, y, k + 1);
        g.fillStyle = shade(BASE[t === 4 ? 0 : t], r > 0.5 ? 1.12 : 0.85);
        g.fillRect(px + H(x, y, k + 10) * T, py + H(x, y, k + 20) * T, 2, 2);
      }
      if (t === 2) {
        g.strokeStyle = 'rgba(160,210,255,0.18)';
        g.beginPath();
        const wy = py + 8 + H(x, y, 3) * 16;
        g.moveTo(px + 4, wy); g.quadraticCurveTo(px + 16, wy - 4, px + 28, wy); g.stroke();
        // Qirg'oq ko'piklari
        g.fillStyle = 'rgba(220,240,255,0.35)';
        if (tt(x, y - 1) !== 2 && tt(x, y - 1) >= 0) g.fillRect(px, py, T, 3);
        if (tt(x, y + 1) !== 2 && tt(x, y + 1) >= 0) g.fillRect(px, py + T - 3, T, 3);
        if (tt(x - 1, y) !== 2 && tt(x - 1, y) >= 0) g.fillRect(px, py, 3, T);
        if (tt(x + 1, y) !== 2 && tt(x + 1, y) >= 0) g.fillRect(px + T - 3, py, 3, T);
      }
    }
    // Qoya va daraxtlar ustma-ust chiqib turishi uchun ikkinchi bosqich
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const t = tt(x, y), px = x * T, py = y * T;
      if (t === 3) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        if (tt(x, y + 1) !== 3) g.fillRect(px + 2, py + T, T - 2, 6);
        for (let k = 0; k < 3; k++) {
          const rx = px + 4 + H(x, y, k + 30) * 20, ry = py + 4 + H(x, y, k + 40) * 18;
          const rs = 6 + H(x, y, k + 50) * 7;
          g.fillStyle = '#4d4840';
          g.beginPath(); g.moveTo(rx, ry + rs); g.lineTo(rx + rs * 0.5, ry); g.lineTo(rx + rs * 1.2, ry + rs * 0.3); g.lineTo(rx + rs, ry + rs); g.fill();
          g.fillStyle = '#8a8478';
          g.beginPath(); g.moveTo(rx + rs * 0.5, ry); g.lineTo(rx + rs * 1.2, ry + rs * 0.3); g.lineTo(rx + rs * 0.7, ry + rs * 0.5); g.fill();
        }
      } else if (t === 4) {
        for (let k = 0; k < 3; k++) {
          const rx = px + 6 + H(x, y, k + 60) * 20, ry = py + 6 + H(x, y, k + 70) * 18;
          const rs = 6 + H(x, y, k + 80) * 5;
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath(); g.ellipse(rx + 3, ry + 4, rs, rs * 0.7, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#5a3a1f'; g.fillRect(rx - 1, ry, 3, rs * 0.8);
          g.fillStyle = '#2c4a1b'; g.beginPath(); g.arc(rx, ry - 2, rs, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#3e6a26'; g.beginPath(); g.arc(rx - rs * 0.3, ry - rs * 0.4 - 2, rs * 0.6, 0, Math.PI * 2); g.fill();
        }
      }
    }
    terrainCanvas = c;

    // Mini-xarita fon rasmi
    const m = document.createElement('canvas');
    m.width = S.W; m.height = S.H;
    const mg = m.getContext('2d');
    const MC = ['#4f7232', '#a89260', '#21527a', '#55504a', '#2f4f1f'];
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      mg.fillStyle = MC[S.terrain[y * S.W + x]]; mg.fillRect(x, y, 1, 1);
    }
    miniBase = m;
  }

  // ---------- Binolar ----------
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function drawBuildingShape(g, kind, team, W, Hh, time, b) {
    const tm = TB.TEAMS[team];
    const tdir = b ? b.tdir : -Math.PI / 4;
    // Soya
    g.fillStyle = 'rgba(0,0,0,0.35)';
    rr(g, 4, 6, W, Hh, 4); g.fill();
    // Poydevor
    g.fillStyle = '#7a776e'; rr(g, 1, 1, W - 2, Hh - 2, 4); g.fill();
    g.strokeStyle = '#3a3833'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#8f8b80'; g.fillRect(4, 4, W - 8, 3);
    switch (kind) {
      case 'hq': {
        g.fillStyle = '#5f5c55'; rr(g, 8, 10, W - 16, Hh - 22, 4); g.fill();
        const grd = g.createRadialGradient(W / 2 - 6, Hh / 2 - 8, 2, W / 2, Hh / 2, 26);
        grd.addColorStop(0, tm.light); grd.addColorStop(1, tm.dark);
        g.fillStyle = grd; g.beginPath(); g.arc(W / 2, Hh / 2 - 2, 22, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.stroke();
        g.fillStyle = tm.color; g.fillRect(10, Hh - 16, W - 20, 6);
        g.strokeStyle = '#ddd'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(W - 14, 14); g.lineTo(W - 14, 2); g.stroke();
        g.fillStyle = (time * 2) % 1 < 0.5 ? '#ff4' : '#844'; g.fillRect(W - 16, 0, 4, 4);
        // Kran
        g.strokeStyle = '#e0b030'; g.lineWidth = 3;
        const ca = Math.sin(time * 0.4) * 0.6 - 0.8;
        g.beginPath(); g.moveTo(14, 14); g.lineTo(14 + Math.cos(ca) * 30, 14 + Math.sin(ca) * 30 + 20); g.stroke();
        g.fillStyle = '#222'; g.beginPath(); g.arc(W / 2, Hh / 2 - 2, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = tm.light; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('★', W / 2, Hh / 2 + 1);
        break;
      }
      case 'power': {
        for (const cx of [W * 0.3, W * 0.7]) {
          const grd = g.createRadialGradient(cx - 4, Hh * 0.45 - 4, 2, cx, Hh * 0.45, 14);
          grd.addColorStop(0, '#d8d4c8'); grd.addColorStop(1, '#8a867a');
          g.fillStyle = grd; g.beginPath(); g.arc(cx, Hh * 0.45, 12, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#3a3a38'; g.beginPath(); g.arc(cx, Hh * 0.45, 6, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = tm.color; g.fillRect(6, Hh - 14, W - 12, 6);
        g.fillStyle = '#ffe96a';
        g.beginPath(); g.moveTo(W / 2 + 2, Hh - 22); g.lineTo(W / 2 - 4, Hh - 13); g.lineTo(W / 2, Hh - 13); g.lineTo(W / 2 - 2, Hh - 6); g.lineTo(W / 2 + 4, Hh - 16); g.lineTo(W / 2, Hh - 16); g.fill();
        break;
      }
      case 'refinery': {
        for (const [cx, cy] of [[W * 0.27, Hh * 0.3], [W * 0.55, Hh * 0.3]]) {
          const grd = g.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
          grd.addColorStop(0, '#f3d77a'); grd.addColorStop(1, '#8c6a1e');
          g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#3a2e10'; g.lineWidth = 1.5; g.stroke();
        }
        g.fillStyle = '#5f5c55'; g.fillRect(W * 0.72, 8, W * 0.22, Hh * 0.5);
        g.fillStyle = tm.color; g.fillRect(W * 0.72, 8, W * 0.22, 8);
        // Tushirish maydoni
        g.fillStyle = '#4a4842'; g.fillRect(8, Hh * 0.62, W - 16, Hh * 0.34);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#222' : '#e3b52b';
          g.fillRect(8 + i * (W - 16) / 8, Hh - 10, (W - 16) / 8, 5);
        }
        g.fillStyle = 'rgba(255,220,100,' + (0.3 + 0.3 * Math.sin(time * 3)) + ')';
        g.fillRect(W / 2 - 10, Hh * 0.68, 20, 10);
        break;
      }
      case 'barracks': {
        g.fillStyle = shade(tm.dark, 1.2); g.fillRect(6, 10, W - 12, Hh - 22);
        g.fillStyle = tm.color; g.beginPath(); g.moveTo(4, 12); g.lineTo(W / 2, 4); g.lineTo(W - 4, 12); g.lineTo(W - 4, 20); g.lineTo(4, 20); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W / 2, 20); g.stroke();
        g.fillStyle = '#2a2622'; g.fillRect(W / 2 - 6, Hh - 20, 12, 10);
        g.strokeStyle = '#ccc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(W - 8, Hh - 8); g.lineTo(W - 8, Hh - 30); g.stroke();
        const wave = Math.sin(time * 5) * 2;
        g.fillStyle = tm.light; g.beginPath(); g.moveTo(W - 8, Hh - 30); g.lineTo(W + 4, Hh - 27 + wave); g.lineTo(W - 8, Hh - 23); g.fill();
        break;
      }
      case 'factory': {
        g.fillStyle = '#66625a'; rr(g, 6, 6, W - 12, Hh - 20, 3); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1;
        for (let x = 12; x < W - 8; x += 8) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, Hh - 16); g.stroke(); }
        g.fillStyle = tm.color; g.fillRect(6, 6, W - 12, 7);
        g.fillStyle = '#2b2925'; g.fillRect(W / 2 - 18, Hh - 30, 36, 22);
        for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#222' : '#e3b52b'; g.fillRect(W / 2 - 18 + i * 6, Hh - 10, 6, 4); }
        g.fillStyle = '#4a4740'; g.fillRect(W - 20, 14, 8, 14);
        break;
      }
      case 'radar': {
        g.fillStyle = '#5f5c55'; g.fillRect(8, 8, W - 16, Hh - 16);
        g.fillStyle = tm.color; g.fillRect(8, Hh - 16, W - 16, 5);
        const a = time * 1.6;
        g.save(); g.translate(W / 2, Hh / 2 - 2); g.rotate(a);
        g.fillStyle = '#ddd'; g.beginPath(); g.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#777'; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = '#555'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -10); g.stroke();
        g.restore();
        g.fillStyle = '#333'; g.beginPath(); g.arc(W / 2, Hh / 2 - 2, 3, 0, Math.PI * 2); g.fill();
        break;
      }
      case 'turret': {
        g.fillStyle = '#9a8c64'; g.beginPath(); g.arc(W / 2, Hh / 2, 13, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#5e5236'; g.lineWidth = 2; g.stroke();
        g.save(); g.translate(W / 2, Hh / 2); g.rotate(tdir);
        g.fillStyle = '#222'; g.fillRect(4, -1.5, 12, 3);
        g.fillStyle = tm.color; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
        g.restore();
        break;
      }
      case 'cannon': {
        g.fillStyle = '#6e6b64'; g.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(W / 2 + Math.cos(a) * 14, Hh / 2 + Math.sin(a) * 14); }
        g.fill(); g.strokeStyle = '#333'; g.lineWidth = 2; g.stroke();
        g.save(); g.translate(W / 2, Hh / 2); g.rotate(tdir);
        g.fillStyle = '#2a2a2a'; g.fillRect(2, -2.5, 18, 5);
        g.fillStyle = tm.dark; rr(g, -8, -7, 14, 14, 3); g.fill();
        g.fillStyle = tm.color; g.fillRect(-6, -5, 8, 10);
        g.restore();
        break;
      }
      case 'tech': {
        g.fillStyle = '#5f5c55'; g.fillRect(6, 8, W - 12, Hh - 16);
        const p = 0.5 + 0.5 * Math.sin(time * 2.5);
        const grd = g.createRadialGradient(W / 2, Hh / 2, 2, W / 2, Hh / 2, 16);
        grd.addColorStop(0, `rgba(180,255,255,${0.7 + p * 0.3})`); grd.addColorStop(1, 'rgba(30,120,160,0.9)');
        g.fillStyle = grd; g.beginPath(); g.arc(W / 2, Hh / 2 - 2, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = tm.color; g.fillRect(6, Hh - 14, W - 12, 5);
        break;
      }
    }
  }

  // ---------- Birliklar ----------
  function drawUnitShape(g, kind, team, dir, tdir, anim, cargoFrac) {
    const tm = TB.TEAMS[team];
    const d = TB.UNITS[kind];
    if (d.infantry) {
      g.save(); g.rotate(dir);
      const leg = Math.sin(anim) * 2.5;
      g.fillStyle = '#2b2b22';
      g.fillRect(-2 + leg, -3.5, 4, 2); g.fillRect(-2 - leg, 1.5, 4, 2);
      g.fillStyle = tm.color; g.beginPath(); g.ellipse(0, 0, 4, 5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
      if (kind === 'rocket') { g.fillStyle = '#556b2f'; g.fillRect(-3, -6, 12, 3.5); g.fillStyle = '#222'; g.fillRect(8, -6, 2, 3.5); }
      else { g.fillStyle = '#1a1a1a'; g.fillRect(2, 1, 9, 1.8); }
      g.fillStyle = tm.dark; g.beginPath(); g.arc(0, 0, 2.8, 0, Math.PI * 2); g.fill();
      g.restore();
      return;
    }
    g.save(); g.rotate(dir);
    const tread = (w, h) => {
      g.fillStyle = '#1e1e1c'; rr(g, -w / 2, -h / 2, w, 4, 1.5); g.fill(); rr(g, -w / 2, h / 2 - 4, w, 4, 1.5); g.fill();
      g.fillStyle = '#444';
      const off = (anim * 3) % 4;
      for (let x = -w / 2 + off; x < w / 2; x += 4) { g.fillRect(x, -h / 2, 1, 4); g.fillRect(x, h / 2 - 4, 1, 4); }
    };
    switch (kind) {
      case 'scout':
        g.fillStyle = '#151515';
        for (const [x, y] of [[-6, -7], [5, -7], [-6, 5], [5, 5]]) g.fillRect(x, y, 5, 3);
        g.fillStyle = tm.color; rr(g, -9, -6, 18, 12, 3); g.fill();
        g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(180,220,255,0.7)'; g.fillRect(4, -4, 3, 8);
        break;
      case 'ltank':
        tread(22, 16);
        g.fillStyle = tm.dark; rr(g, -10, -6, 20, 12, 2); g.fill();
        g.fillStyle = tm.color; rr(g, -8, -5, 16, 10, 2); g.fill();
        break;
      case 'htank':
        tread(27, 21);
        g.fillStyle = tm.dark; rr(g, -12, -7, 24, 14, 2); g.fill();
        g.fillStyle = tm.color; rr(g, -10, -6, 20, 12, 2); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
        break;
      case 'arty':
        tread(22, 15);
        g.fillStyle = tm.color; rr(g, -10, -5.5, 20, 11, 2); g.fill();
        g.fillStyle = tm.dark; g.fillRect(-10, -5.5, 6, 11);
        break;
      case 'harvester': {
        tread(26, 19);
        g.fillStyle = tm.dark; rr(g, -12, -7.5, 24, 15, 2); g.fill();
        g.fillStyle = '#5a564c'; g.fillRect(-11, -6, 15, 12);
        g.fillStyle = '#c9a227'; g.fillRect(-11, -6 + 12 * (1 - cargoFrac), 15, 12 * cargoFrac);
        g.fillStyle = tm.color; rr(g, 5, -6, 8, 12, 2); g.fill();
        g.fillStyle = 'rgba(180,220,255,0.8)'; g.fillRect(10, -4, 2, 8);
        break;
      }
      case 'mcv':
        tread(30, 22);
        g.fillStyle = tm.dark; rr(g, -14, -8.5, 28, 17, 3); g.fill();
        g.fillStyle = tm.color; rr(g, -12, -7, 18, 14, 2); g.fill();
        g.fillStyle = '#e3b52b'; g.fillRect(-12, -1.5, 18, 3);
        g.fillStyle = '#444'; g.fillRect(7, -6, 6, 12);
        break;
    }
    g.restore();
    if (d.turret) {
      g.save(); g.rotate(tdir);
      g.fillStyle = '#1e1e1e';
      if (kind === 'htank') { g.fillRect(4, -3.5, 14, 2.5); g.fillRect(4, 1, 14, 2.5); }
      else if (kind === 'arty') { g.fillRect(0, -1.8, 20, 3.6); g.fillRect(17, -2.5, 3, 5); }
      else if (kind === 'scout') g.fillRect(0, -1, 8, 2);
      else g.fillRect(2, -1.5, 13, 3);
      g.fillStyle = kind === 'scout' ? tm.dark : tm.dark;
      const r = kind === 'htank' ? 6.5 : kind === 'scout' ? 3.5 : kind === 'arty' ? 4.5 : 5.5;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = tm.light; g.beginPath(); g.arc(-1, -1, r * 0.45, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }

  // Tugma ikonkalari
  function icon(kind, team) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 48;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 48);
    bg.addColorStop(0, '#2c3a2a'); bg.addColorStop(1, '#1a221a');
    g.fillStyle = bg; g.fillRect(0, 0, 64, 48);
    if (TB.BUILDINGS[kind]) {
      const d = TB.BUILDINGS[kind];
      const s = Math.min(54 / (d.w * T), 40 / (d.h * T));
      g.save(); g.translate(32 - (d.w * T * s) / 2, 24 - (d.h * T * s) / 2); g.scale(s, s);
      drawBuildingShape(g, kind, team, d.w * T, d.h * T, 0.3, null);
      g.restore();
    } else {
      const s = TB.UNITS[kind].infantry ? 3.2 : 1.6;
      g.save(); g.translate(32, 26); g.scale(s, s);
      drawUnitShape(g, kind, team, -0.5, -0.5, 1, 0.6);
      g.restore();
    }
    return c;
  }

  // ---------- Asosiy chizish ----------
  function draw(g, S, cam, ui, time) {
    const vw = g.canvas.width, vh = g.canvas.height;
    g.fillStyle = '#000'; g.fillRect(0, 0, vw, vh);
    if (!terrainCanvas) return;
    const cx = Math.floor(cam.x), cy = Math.floor(cam.y);
    const sw = Math.min(vw, terrainCanvas.width - cx), sh = Math.min(vh, terrainCanvas.height - cy);
    g.drawImage(terrainCanvas, cx, cy, sw, sh, 0, 0, sw, sh);
    g.save(); g.translate(-cx, -cy);

    const x0 = Math.max(0, Math.floor(cx / T)), y0 = Math.max(0, Math.floor(cy / T));
    const x1 = Math.min(S.W - 1, Math.floor((cx + vw) / T)), y1 = Math.min(S.H - 1, Math.floor((cy + vh) / T));

    // Kuyik izlari va jasadlar (yer sathida)
    for (const f of S.effects) {
      if (f.type === 'scorch') {
        g.fillStyle = `rgba(20,15,10,${0.45 * (1 - f.t / f.dur)})`;
        g.beginPath(); g.ellipse(f.x, f.y, f.r, f.r * 0.7, 0, 0, Math.PI * 2); g.fill();
      } else if (f.type === 'corpse') {
        g.fillStyle = `rgba(60,20,15,${0.6 * (1 - f.t / f.dur)})`;
        g.beginPath(); g.ellipse(f.x, f.y, 5, 3, 0.4, 0, Math.PI * 2); g.fill();
      }
    }

    // Ruda
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * S.W + x;
      const o = S.ore[i];
      if (o <= 0 || !S.explored[i]) continue;
      const n = Math.min(5, 1 + Math.floor(o / 90));
      for (let k = 0; k < n; k++) {
        const px = x * T + 5 + H(x, y, k + 90) * 22, py = y * T + 6 + H(x, y, k + 95) * 20;
        const s = 3 + H(x, y, k + 99) * 3;
        g.fillStyle = '#9b7a17';
        g.beginPath(); g.moveTo(px, py - s * 1.3); g.lineTo(px + s, py); g.lineTo(px, py + s * 0.8); g.lineTo(px - s, py); g.fill();
        g.fillStyle = '#f2d24c';
        g.beginPath(); g.moveTo(px, py - s * 1.3); g.lineTo(px + s * 0.5, py - s * 0.2); g.lineTo(px - s * 0.4, py); g.fill();
      }
    }
    for (const w of S.wells) {
      const x = w % S.W, y = (w / S.W) | 0;
      if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1 || !S.explored[w]) continue;
      g.fillStyle = '#3b3020'; g.beginPath(); g.arc(x * T + T / 2, y * T + T / 2, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(255,210,80,${0.4 + 0.3 * Math.sin(time * 2 + w)})`;
      g.beginPath(); g.arc(x * T + T / 2, y * T + T / 2, 4, 0, Math.PI * 2); g.fill();
    }

    // Ob'ektlar (y bo'yicha tartiblangan)
    const list = [];
    const margin = 96;
    for (const e of S.entities) {
      if (e.dead) continue;
      if (e.x < cx - margin || e.y < cy - margin || e.x > cx + vw + margin || e.y > cy + vh + margin) continue;
      if (!TB.E.visibleToPlayer(S, e)) continue;
      list.push(e);
    }
    list.sort((a, b) => (a.t === 'b' ? (a.ty + a.h) * T - 8 : a.y) - (b.t === 'b' ? (b.ty + b.h) * T - 8 : b.y));
    const sel = ui.selected;
    for (const e of list) {
      if (e.t === 'b') {
        const W = e.w * T, Hh = e.h * T;
        g.save(); g.translate(e.tx * T, e.ty * T);
        if (e.built < 1) {
          g.globalAlpha = 0.5 + e.built * 0.5;
          g.beginPath(); g.rect(-6, Hh * (1 - e.built) - 6, W + 12, Hh * e.built + 12); g.clip();
        }
        drawBuildingShape(g, e.kind, e.owner, W, Hh, time + e.id, e);
        if (e.built < 1) {
          g.strokeStyle = '#e3b52b'; g.lineWidth = 1;
          for (let x = 0; x <= W; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
        }
        g.restore();
        if (e.repairing) {
          g.fillStyle = `rgba(80,255,80,${0.5 + 0.5 * Math.sin(time * 6)})`;
          g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('🔧', e.x, e.ty * T + 12);
        }
        if (e.owner === 0 && TB.BUILDINGS[e.kind].power < 0 && S.players[0].lowPower && e.built >= 1) {
          g.fillStyle = `rgba(255,220,0,${0.5 + 0.5 * Math.sin(time * 5)})`;
          g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('⚡', e.x + 10, e.ty * T + 12);
        }
      } else {
        const d = TB.UNITS[e.kind];
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath(); g.ellipse(e.x + 2, e.y + 3, d.radius, d.radius * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.save(); g.translate(e.x, e.y);
        drawUnitShape(g, e.kind, e.owner, e.dir, e.tdir, e.anim, e.cargo / (d.capacity || 1));
        g.restore();
        if (e.kills >= 3) {
          g.fillStyle = '#ffd84a'; g.font = '8px sans-serif'; g.textAlign = 'center';
          g.fillText(e.kills >= 7 ? '★★' : '★', e.x, e.y - d.radius - 6);
        }
      }
    }

    // Tanlov belgilari va HP chiziqlari
    for (const e of list) {
      const isSel = sel.has(e.id);
      const hover = ui.hoverId === e.id;
      const d = TB.E.def(e);
      const damaged = e.hp < d.hp;
      if (!isSel && !hover && !(damaged && e.t === 'b')) continue;
      let x, y, w;
      if (e.t === 'b') { x = e.tx * T; y = e.ty * T; w = e.w * T; }
      else { w = d.radius * 2 + 6; x = e.x - w / 2; y = e.y - d.radius - 4; }
      if (isSel) {
        g.strokeStyle = e.owner === 0 ? '#7dff7d' : '#ff7d7d'; g.lineWidth = 1.5;
        if (e.t === 'b') {
          const hh = e.h * T, L = 8;
          g.beginPath();
          g.moveTo(x, y + L); g.lineTo(x, y); g.lineTo(x + L, y);
          g.moveTo(x + w - L, y); g.lineTo(x + w, y); g.lineTo(x + w, y + L);
          g.moveTo(x, y + hh - L); g.lineTo(x, y + hh); g.lineTo(x + L, y + hh);
          g.moveTo(x + w - L, y + hh); g.lineTo(x + w, y + hh); g.lineTo(x + w, y + hh - L);
          g.stroke();
        } else {
          g.beginPath(); g.ellipse(e.x, e.y + 2, d.radius + 3, (d.radius + 3) * 0.75, 0, 0, Math.PI * 2); g.stroke();
        }
      }
      const f = Math.max(0, e.hp / d.hp);
      g.fillStyle = '#111'; g.fillRect(x, y - 5, w, 4);
      g.fillStyle = f > 0.6 ? '#3fdc4b' : f > 0.3 ? '#e8c83a' : '#e8473a';
      g.fillRect(x + 0.5, y - 4.5, (w - 1) * f, 3);
      if (e.kind === 'harvester' && isSel) {
        g.fillStyle = '#c9a227'; g.fillRect(x + 0.5, y - 1, (w - 1) * (e.cargo / d.capacity), 2);
      }
    }
    // Yig'ilish nuqtasi chizig'i
    for (const id of sel) {
      const b = S.byId.get(id);
      if (b && b.t === 'b' && b.rally && b.owner === 0) {
        g.strokeStyle = 'rgba(125,255,125,0.6)'; g.setLineDash([4, 4]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.rally.x, b.rally.y); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#7dff7d'; g.beginPath(); g.arc(b.rally.x, b.rally.y, 3, 0, Math.PI * 2); g.fill();
      }
    }

    // Snaryadlar
    for (const p of S.projectiles) {
      const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H || !S.visible[ty * S.W + tx]) continue;
      if (p.kind === 'arty') {
        const k = p.t / p.dur, h = Math.sin(k * Math.PI) * 60;
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffdd88'; g.beginPath(); g.arc(p.x, p.y - h, 3.5, 0, Math.PI * 2); g.fill();
      } else if (p.kind === 'rocket') {
        const a = Math.atan2(p.ty - p.sy, p.tx - p.sx);
        g.save(); g.translate(p.x, p.y); g.rotate(a);
        g.fillStyle = '#ddd'; g.fillRect(-5, -1.5, 8, 3);
        g.fillStyle = '#ff9a2a'; g.fillRect(-8, -1, 3, 2);
        g.restore();
      } else {
        g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(p.x, p.y, 2.2, 0, Math.PI * 2); g.fill();
      }
    }

    // Effektlar
    for (const f of S.effects) {
      if (f.t < 0) continue;
      const k = f.t / f.dur;
      switch (f.type) {
        case 'exp': {
          const r = f.r * (0.4 + k * 0.8);
          g.fillStyle = `rgba(255,${200 - k * 150 | 0},60,${1 - k})`;
          g.beginPath(); g.arc(f.x, f.y, r, 0, Math.PI * 2); g.fill();
          g.fillStyle = `rgba(255,255,200,${Math.max(0, 1 - k * 2.5)})`;
          g.beginPath(); g.arc(f.x, f.y, r * 0.5, 0, Math.PI * 2); g.fill();
          g.strokeStyle = `rgba(60,50,40,${(1 - k) * 0.6})`; g.lineWidth = 3;
          g.beginPath(); g.arc(f.x, f.y, r * 1.2, 0, Math.PI * 2); g.stroke();
          break;
        }
        case 'flash':
          g.fillStyle = `rgba(255,240,150,${1 - k})`;
          g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
          break;
        case 'tracer':
          g.strokeStyle = `rgba(255,240,160,${1 - k})`; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x2, f.y2); g.stroke();
          break;
        case 'spark':
          g.fillStyle = `rgba(255,200,100,${1 - k})`; g.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
          break;
        case 'smoke':
          g.fillStyle = `rgba(120,120,120,${0.5 * (1 - k)})`;
          g.beginPath(); g.arc(f.x, f.y - k * 10, (f.r || 4) * (1 + k * 1.5), 0, Math.PI * 2); g.fill();
          break;
        case 'dust':
          g.fillStyle = `rgba(200,170,80,${0.6 * (1 - k)})`;
          g.beginPath(); g.arc(f.x, f.y, 3 + k * 6, 0, Math.PI * 2); g.fill();
          break;
      }
    }

    // Joylashtirish sharpasi
    if (ui.placing && ui.mouse.inside) {
      const d = TB.BUILDINGS[ui.placing];
      const tx = Math.floor((ui.mouse.x + cx) / T - d.w / 2 + 0.5), ty = Math.floor((ui.mouse.y + cy) / T - d.h / 2 + 0.5);
      const ok = TB.E.canPlace(S, 0, ui.placing, tx, ty);
      g.save(); g.globalAlpha = 0.55; g.translate(tx * T, ty * T);
      drawBuildingShape(g, ui.placing, 0, d.w * T, d.h * T, time, null);
      g.restore();
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
        const i = (ty + y) * S.W + tx + x;
        const tok = tx + x >= 0 && ty + y >= 0 && tx + x < S.W && ty + y < S.H && TB.BUILDABLE[S.terrain[i]] && !S.bld[i] && !S.ore[i];
        g.fillStyle = ok ? 'rgba(80,255,80,0.25)' : tok ? 'rgba(255,200,80,0.3)' : 'rgba(255,60,60,0.35)';
        g.fillRect((tx + x) * T + 1, (ty + y) * T + 1, T - 2, T - 2);
      }
    }

    // Tuman (fog of war)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * S.W + x;
      if (!S.explored[i]) { g.fillStyle = '#000'; g.fillRect(x * T - 0.5, y * T - 0.5, T + 1, T + 1); }
      else if (!S.visible[i]) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x * T, y * T, T, T); }
    }
    g.restore();

    // Tanlash ramkasi
    if (ui.drag && ui.drag.active) {
      const d = ui.drag;
      g.strokeStyle = '#7dff7d'; g.lineWidth = 1; g.fillStyle = 'rgba(125,255,125,0.08)';
      const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
      g.fillRect(x, y, w, h); g.strokeRect(x + 0.5, y + 0.5, w, h);
    }
    // Buyruq belgisi
    if (ui.marker && time - ui.marker.t < 0.5) {
      const k = (time - ui.marker.t) / 0.5;
      g.strokeStyle = ui.marker.color; g.lineWidth = 2;
      g.beginPath(); g.arc(ui.marker.x - cx, ui.marker.y - cy, 12 * (1 - k) + 3, 0, Math.PI * 2); g.stroke();
    }
  }

  function drawMinimap(g, S, cam, vw, vh, hasRadar) {
    const W = g.canvas.width, Hh = g.canvas.height;
    g.fillStyle = '#050805'; g.fillRect(0, 0, W, Hh);
    if (!hasRadar) {
      g.fillStyle = '#3a5a3a'; g.font = '12px sans-serif'; g.textAlign = 'center';
      g.fillText('RADAR KERAK', W / 2, Hh / 2 - 4);
      g.fillStyle = '#2a3a2a'; g.font = '10px sans-serif'; g.fillText('(va yetarli energiya)', W / 2, Hh / 2 + 12);
      return;
    }
    const s = W / S.W;
    g.imageSmoothingEnabled = false;
    g.drawImage(miniBase, 0, 0, W, Hh);
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x;
      if (S.ore[i] > 0 && S.explored[i]) { g.fillStyle = '#d4b030'; g.fillRect(x * s, y * s, s, s); }
    }
    for (const e of S.entities) {
      if (e.dead || !TB.E.visibleToPlayer(S, e)) continue;
      g.fillStyle = TB.TEAMS[e.owner].mini;
      if (e.t === 'b') g.fillRect(e.tx * s, e.ty * s, e.w * s, e.h * s);
      else g.fillRect(e.x / T * s - 1, e.y / T * s - 1, 2.5, 2.5);
    }
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x;
      if (!S.explored[i]) { g.fillStyle = '#000'; g.fillRect(x * s, y * s, s + 0.5, s + 0.5); }
      else if (!S.visible[i]) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x * s, y * s, s + 0.5, s + 0.5); }
    }
    g.strokeStyle = '#fff'; g.lineWidth = 1;
    g.strokeRect(cam.x / T * s + 0.5, cam.y / T * s + 0.5, vw / T * s, vh / T * s);
  }

  return { buildTerrain, draw, drawMinimap, icon, drawUnitShape, drawBuildingShape };
})();
