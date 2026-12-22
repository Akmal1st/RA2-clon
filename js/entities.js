'use strict';
// Birliklar, binolar, jang, ishlab chiqarish mantiqi
TB.E = (function () {
  const T = TB.TILE;
  const U = TB.U;

  const E = {};
  E.def = (e) => (e.t === 'b' ? TB.BUILDINGS[e.kind] : TB.UNITS[e.kind]);
  // 2-egasi — neytral; u hech kimga dushman emas
  E.isEnemy = (a, b) => a !== b && a !== 2 && b !== 2;
  E.moveMode = (kind) => { const d = TB.UNITS[kind]; return d.air ? 'air' : d.amphib ? 'amphib' : d.naval ? 'water' : 'land'; };
  E.isAir = (e) => e.t === 'u' && !!TB.UNITS[e.kind].air;
  E.canHit = (w, e) => {
    if (E.isAir(e)) return !!w.canAir;
    if (w.airOnly) return false;
    // Torpeda: faqat kemalar va qirg'oqdagi binolar
    if (w.torpedo) return e.t === 'u' ? !!TB.UNITS[e.kind].naval : !!e.coast;
    return true;
  };
  E.tileOf = (u) => [Math.floor(u.x / T), Math.floor(u.y / T)];

  function markBld(S, b, val) {
    // köprik: katakni band qilmaydi, aksincha jarlik ustidan ötishni ochadi
    if (b.kind === 'bridge') {
      if (!b.tiles || !S.brg) return;
      for (const t of b.tiles) S.brg[t] = val ? 1 : 0;
      S.bldVer = (S.bldVer || 0) + 1;
      return;
    }
    for (let y = b.ty; y < b.ty + b.h; y++) for (let x = b.tx; x < b.tx + b.w; x++) S.bld[y * S.W + x] = val;
    S.bldVer = (S.bldVer || 0) + 1; // yo'l topish hududlari qayta hisoblansin
  }
  E.markBld = markBld;

  // Ko'p qavatli Fuqaro binosi: har qavatga 5 robot
  E.garCap = (b) => (TB.BUILDINGS[b.kind].garrison || 0) * (b.floors || 1);
  // Kuch maydoni generatori: atrofidagi o'z binolariga kamroq zarar (energiya yetarli bo'lsa)
  E.fieldMult = function (S, b) {
    if (S.players[b.owner].lowPower) return 1;
    for (const g of S.entities) {
      if (g.dead || g.t !== 'b' || g.owner !== b.owner || g.built < 1) continue;
      const f = TB.BUILDINGS[g.kind].field;
      if (f && Math.hypot(g.x - b.x, g.y - b.y) <= f.radius * T) return f.mult;
    }
    return 1;
  };
  E.createBuilding = function (S, owner, kind, tx, ty, instant) {
    const d = TB.BUILDINGS[kind];
    const b = {
      id: S.nextId++, t: 'b', kind, owner, tx, ty, w: d.w, h: d.h,
      x: (tx + d.w / 2) * T, y: (ty + d.h / 2) * T, hp: d.hp, cool: 0, target: 0,
      tdir: owner === 0 ? -Math.PI / 4 : (Math.PI * 3) / 4, built: instant ? 1 : 0,
      repairing: false, seen: owner === 0, scanT: 0, rally: null,
    };
    if (d.garrison) b.garrison = [];
    // Qirg'oq binosi: yonida suv bor (torpeda ura oladi)
    for (let y = ty - 1; y <= ty + d.h && !b.coast; y++) for (let x = tx - 1; x <= tx + d.w; x++) {
      if (x >= 0 && y >= 0 && x < S.W && y < S.H && S.terrain[y * S.W + x] === TB.T.WATER) { b.coast = true; break; }
    }
    if (d.superweapon) b.charge = 0;
    S.entities.push(b); S.byId.set(b.id, b);
    markBld(S, b, b.id);
    return b;
  };

  // Köprik: jarlik kataklari (tögri chiziq) ustida neytral bino
  E.createBridge = function (S, tiles) {
    const xs = tiles.map((t) => t % S.W), ys = tiles.map((t) => (t / S.W) | 0);
    const tx = Math.min(...xs), ty = Math.min(...ys);
    const b = E.createBuilding(S, 2, 'bridge', tx, ty, true);
    b.w = Math.max(...xs) - tx + 1; b.h = Math.max(...ys) - ty + 1;
    b.x = (tx + b.w / 2) * T; b.y = (ty + b.h / 2) * T;
    b.tiles = tiles.slice(); b.seen = false;
    markBld(S, b, b.id);
    return b;
  };
  // Buzilgan köprik: yonida 20 soniya turgan Şar-muhandis uni tiklaydi
  E.updateRuins = function (S, dt) {
    for (const r of S.ruins) {
      const cx = r.x, cy = r.y;
      const eng = S.entities.find((u) => !u.dead && u.t === 'u' && TB.UNITS[u.kind].engineer && (u.owner === 0 || u.owner === 1) && Math.hypot(u.x - cx, u.y - cy) < T * (1.6 + r.tiles.length * 0.5));
      if (!eng) { r.rep = 0; continue; }
      r.rep = (r.rep || 0) + dt; r.by = eng.owner;
      if (r.rep >= 20) {
        r.done = true;
        const b = E.createBridge(S, r.tiles); b.seen = true;
        if (eng.owner === 0) S.events.push({ type: 'ready', text: 'Köprik tiklandi' });
        TB.Audio.play('place', cx, cy);
      }
    }
    S.ruins = S.ruins.filter((r) => !r.done);
  };

  E.createUnit = function (S, owner, kind, x, y) {
    const d = TB.UNITS[kind];
    const dir = owner === 0 ? -Math.PI / 4 : (Math.PI * 3) / 4;
    const u = {
      id: S.nextId++, t: 'u', kind, owner, x, y, hp: d.hp, dir, tdir: dir,
      path: null, pi: 0, order: { type: 'idle' }, cool: Math.random() * 0.5, repathT: 0,
      scanT: Math.random() * 0.5, target: 0, gx: x, gy: y, kills: 0, anim: Math.random() * 10,
      cargo: 0, hs: kind === 'harvester' ? 'seek' : null, htimer: 0, prefTile: -1, oreTile: -1, refId: 0, tries: 0,
    };
    if (d.shield) u.shield = d.shield.max;
    if (d.ammo) u.ammo = d.ammo;
    S.entities.push(u); S.byId.set(u.id, u);
    return u;
  };

  // ---------- Masofa va qidiruv ----------
  E.distTo = function (u, e) {
    if (e.t === 'b') {
      const x0 = e.tx * T, y0 = e.ty * T, x1 = x0 + e.w * T, y1 = y0 + e.h * T;
      const cx = U.clamp(u.x, x0, x1), cy = U.clamp(u.y, y0, y1);
      return Math.hypot(u.x - cx, u.y - cy);
    }
    return Math.max(0, Math.hypot(u.x - e.x, u.y - e.y) - TB.UNITS[e.kind].radius * 0.5);
  };

  E.findEnemy = function (S, src, rangeTiles, unitsFirst, w) {
    let best = null, bd = 1e9;
    const r = rangeTiles * T;
    for (const e of S.entities) {
      if (e.dead || !E.isEnemy(e.owner, src.owner) || e.kind === 'wall') continue;   // devorga faqat buyruq bilan otiladi
      if (src.owner === 0 ? !E.visibleToPlayer(S, e) : E.cloakedFrom(e, src.owner)) continue;
      if (w && !E.canHit(w, e)) continue;
      const d = E.distTo(src, e);
      if (d > r) continue;
      if (w && w.minRange && src.t === 'b' && d < w.minRange * T) continue;   // Gaubitsa: yaqinga ura olmaydi
      let score = d;
      if (e.t === 'b') score += unitsFirst ? 2000 : 120;
      else if (e.kind === 'harvester') score += 40;
      if (score < bd) { bd = score; best = e; }
    }
    return best;
  };

  // Ko'rinmas (Soya razvedkachi): yaqinda dushman bo'lmasa ko'rinmaydi
  E.cloakedFrom = (e, viewer) => !!e.cloaked && e.owner !== viewer && !(e.rev && e.rev[viewer]);
  E.seenBy = (S, viewer, e) => (viewer === 0 ? E.visibleToPlayer(S, e) : !E.cloakedFrom(e, viewer));
  E.visibleToPlayer = function (S, e) {
    if (e.owner === 0) return true;
    if (e.t === 'b') return e.seen;
    if (E.cloakedFrom(e, 0)) return false;
    const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T);
    return S.visible[ty * S.W + tx] === 1;
  };

  // ---------- Harakat ----------
  // avoid: ixtiyoriy band kataklar xaritasi (tiqilib qolganda boshqa birliklarni aylanib o'tish uchun)
  function setPath(S, u, px, py, avoid) {
    const [sx, sy] = E.tileOf(u);
    const d = TB.UNITS[u.kind];
    const gx = U.clamp(Math.floor(px / T), 0, S.W - 1), gy = U.clamp(Math.floor(py / T), 0, S.H - 1);
    const mode = E.moveMode(u.kind);
    if (mode === 'air') {
      // to'rtburchak xaritadan tashqariga uchmaydi: eng yaqin ichki katakka
      if (S.terrain[gy * S.W + gx] === TB.T.EDGE) {
        const n = TB.Path.nearestFree(S, gx, gy, gx, gy, 40, 'air');
        if (n) { px = n[0] * T + T / 2; py = n[1] * T + T / 2; }
      }
      u.path = [{ x: U.clamp(px, 4, S.W * T - 4), y: U.clamp(py, 4, S.H * T - 4) }]; u.pi = 0;
      return true;
    }
    const p = TB.Path.find(S, sx, sy, gx, gy, S.W * S.H, mode, { avoid, wide: !d.infantry && d.radius >= 11 });
    if (!p) { u.path = null; return false; }
    u.path = p.map((i) => ({ x: (i % S.W) * T + T / 2, y: ((i / S.W) | 0) * T + T / 2 }));
    u.stuckT = 0;
    // Oxirgi nuqta aniq maqsad bo'lsin (agar o'sha katak bo'lsa)
    if (u.path.length) {
      const l = u.path[u.path.length - 1];
      if (Math.floor(l.x / T) === gx && Math.floor(l.y / T) === gy) { l.x = px; l.y = py; }
    } else if (TB.Path.passable(S, gy * S.W + gx, mode)) {
      u.path.push({ x: px, y: py });
    }
    // Katakma-katak zigzag o'rniga to'g'ri chiziqlar: ko'rinadigan eng uzoq nuqtaga to'g'ridan-to'g'ri
    u.path = TB.Path.smooth(S, u.x, u.y, u.path, d.infantry ? 3 : d.radius * 0.6, mode);
    u.pi = 0;
    return true;
  }

  // Yaqin atrofdagi to'xtab turgan boshqa birliklar egallagan kataklar
  function occupied(S, u) {
    const W = S.W, m = new Uint8Array(W * S.H), air = E.isAir(u);
    for (const v of S.entities) {
      if (v.dead || v.t !== 'u' || v === u || E.isAir(v) !== air) continue;
      if (Math.abs(v.x - u.x) > T * 8 || Math.abs(v.y - u.y) > T * 8) continue;
      if (v.path && v.path.length) continue; // harakatdagilar o'tib ketadi
      m[Math.floor(v.y / T) * W + Math.floor(v.x / T)] = 1;
    }
    return m;
  }
  E.setPath = setPath;

  function moveAlong(S, u, dt) {
    if (!u.path || u.pi >= u.path.length) { u.path = null; return true; }
    const d = TB.UNITS[u.kind];
    const wp = u.path[u.pi];
    const dx = wp.x - u.x, dy = wp.y - u.y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    let speed = d.speed * E.speedMult(S, u);
    if (!d.infantry) {
      const diff = Math.abs(U.angDiff(u.dir, ang));
      u.dir = U.turn(u.dir, ang, 5 * dt);
      if (diff > 1.3) speed *= 0.25;
      if (!d.turret || u.target === 0) u.tdir = U.turn(u.tdir, u.dir, 6 * dt);
    } else u.dir = ang;
    const step = speed * dt;
    u.anim += dt * speed * 0.15;
    // Tiqilib qolishni aniqlash: oldinga qarab turib ham deyarli siljimasa (boshqa birliklar to'sgan)
    if (u.px !== undefined && !d.air && speed >= d.speed * E.speedMult(S, u) * 0.9) {
      const moved = Math.hypot(u.x - u.px, u.y - u.py);
      if (moved < step * 0.3) u.stuckT = (u.stuckT || 0) + dt;
      else u.stuckT = Math.max(0, (u.stuckT || 0) - dt * 0.5);
      if (u.stuckT > 1.1) {
        const goal = u.path[u.path.length - 1];
        u.stuckN = (u.stuckN || 0) + 1;
        u.px = undefined;
        // maqsad juda yaqin va band bo'lsa — yetib keldi deb hisoblaymiz (olomon ichida itarishmaslik uchun)
        if (Math.hypot(goal.x - u.x, goal.y - u.y) < T * (1.2 + u.stuckN * 0.4)) { u.path = null; u.stuckN = 0; return true; }
        setPath(S, u, goal.x, goal.y, occupied(S, u));
        return false;
      }
    }
    u.px = u.x; u.py = u.y;
    // Yo'lda paydo bo'lgan to'siqni tekshirish
    // (tekislangan yo'lda nuqtalar uzoq, shuning uchun oldindagi katak ham tekshiriladi)
    const la = Math.min(dist, T * 0.8);
    const ti = Math.floor(wp.y / T) * S.W + Math.floor(wp.x / T);
    const ta = Math.floor((u.y + dy / (dist || 1) * la) / T) * S.W + Math.floor((u.x + dx / (dist || 1) * la) / T);
    if ((S.bld[ti] || S.bld[ta]) && !d.air) { setPath(S, u, u.path[u.path.length - 1].x, u.path[u.path.length - 1].y); return false; }
    if (dist <= step) {
      u.x = wp.x; u.y = wp.y; u.pi++;
      if (u.pi >= u.path.length) { u.path = null; u.stuckN = 0; u.px = undefined; return true; }
    } else {
      u.x += (dx / dist) * step; u.y += (dy / dist) * step;
    }
    return false;
  }
  E.moveAlong = moveAlong;

  // ---------- Buyruqlar ----------
  E.orderMove = function (S, u, px, py, attackMove) {
    u.target = 0;
    u.tries = 0;
    if (u.kind === 'harvester') { u.hs = 'idle'; }
    u.order = { type: attackMove ? 'amove' : 'move', x: px, y: py };
    setPath(S, u, px, py);
  };
  E.orderAttack = function (S, u, tgt) {
    const w = TB.UNITS[u.kind].weapon;
    if (!w || !E.canHit(w, tgt)) { E.orderMove(S, u, tgt.x, tgt.y); return; }
    u.order = { type: 'attack', target: tgt.id };
    u.target = tgt.id; u.path = null; u.repathT = 0;
  };
  E.orderStop = function (S, u) {
    u.order = { type: 'idle' }; u.path = null; u.target = 0; u.gx = u.x; u.gy = u.y;
    if (u.kind === 'harvester') u.hs = 'idle';
  };
  // Muhandis: binoni egallash/ta'mirlash; piyoda: binoga kirish
  E.orderEnter = function (S, u, b) {
    u.order = { type: TB.UNITS[u.kind].engineer ? 'capture' : 'enter', target: b.id };
    u.target = 0; u.path = null; u.repathT = 0;
  };
  E.orderHarvest = function (S, u, tileIndex) {
    if (u.kind !== 'harvester') return;
    u.order = { type: 'idle' };
    u.prefTile = tileIndex; u.hs = 'seek'; u.path = null;
  };
  E.orderReturn = function (S, u, ref) {
    if (u.kind !== 'harvester') return;
    u.order = { type: 'idle' };
    u.refId = ref ? ref.id : 0; u.hs = 'return'; u.path = null;
  };

  // ---------- Jang ----------
  function aimAndFire(S, u, tgt, dt, w) {
    const d = E.def(u);
    const ang = Math.atan2(tgt.y - u.y, tgt.x - u.x);
    let aligned;
    if (d.turret) {
      u.tdir = U.turn(u.tdir, ang, (u.t === 'b' ? 3.5 : 4.5) * dt);
      aligned = Math.abs(U.angDiff(u.tdir, ang)) < 0.15;
    } else if (d.infantry) {
      u.dir = ang; aligned = true;
    } else {
      u.dir = U.turn(u.dir, ang, 4 * dt);
      u.tdir = u.dir;
      aligned = Math.abs(U.angDiff(u.dir, ang)) < 0.15;
    }
    if (aligned && u.cool <= 0) {
      u.cool = w.rate * (0.9 + Math.random() * 0.2);
      E.fire(S, u, tgt, w);
      // Zalp: ketma-ket salvo ta o'q, so'ng uzoq qayta o'qlash
      if (w.salvo) { u.shots = (u.shots || 0) + 1; if (u.shots >= w.salvo) { u.shots = 0; u.cool = w.reload; } }
    }
  }

  // Taran uchun nishon: yerdagi dushman texnikasi
  const rammable = (e) => e.t === 'u' && !TB.UNITS[e.kind].infantry && !TB.UNITS[e.kind].air && !TB.UNITS[e.kind].naval;
  function engage(S, u, tgt, dt) {
    const ud = TB.UNITS[u.kind], w = ud.weapon;
    const dist = E.distTo(u, tgt);
    const inRange = dist <= w.range * T && (!w.minRange || dist >= w.minRange * T);
    // Qo'chqor: taran tayyor bo'lsa, texnikaga urilguncha yaqinlashadi (yo'l-yo'lakay olov sochadi)
    if (ud.ram && rammable(tgt) && S.time >= (u.ramT || 0) && dist > 4) {
      if (inRange) aimAndFire(S, u, tgt, dt, w);
      u.repathT -= dt;
      if (u.repathT <= 0 || !u.path) { u.repathT = 0.5; setPath(S, u, tgt.x, tgt.y); }
      moveAlong(S, u, dt);
      return inRange;
    }
    if (inRange) {
      u.path = null;
      aimAndFire(S, u, tgt, dt, w);
      return true;
    }
    u.repathT -= dt;
    if (u.repathT <= 0 || !u.path) {
      u.repathT = 0.9 + Math.random() * 0.5;
      if (w.minRange && dist < w.minRange * T) {
        // Artilleriya: orqaga chekinish
        const a = Math.atan2(u.y - tgt.y, u.x - tgt.x);
        setPath(S, u, u.x + Math.cos(a) * T * 3, u.y + Math.sin(a) * T * 3);
      } else setPath(S, u, tgt.x, tgt.y);
    }
    moveAlong(S, u, dt);
    return false;
  }

  E.fire = function (S, src, tgt, w) {
    const d = E.def(src);
    const ang = d.turret ? src.tdir : src.dir;
    const r = src.t === 'b' ? 12 : d.radius + 2;
    const mx = src.x + Math.cos(ang) * r, my = src.y + Math.sin(ang) * r;
    const ownerMult = (S.players[src.owner].dmgMult || 1) * (1 + 0.25 * TB.rank(src.kills || 0));
    const mz = E.isAir(src) ? TB.alt(E.def(src), src) - 2 : src.t === 'b' ? 14 : 10, tz = E.isAir(tgt) ? TB.alt(TB.UNITS[tgt.kind], tgt) : 6;
    src.firedT = S.time;
    if (src.t === 'u' && d.ammo) src.ammo = Math.max(0, (src.ammo ?? d.ammo) - 1);
    S.effects.push({ type: 'flash', x: mx, y: my, z: mz, t: 0, dur: 0.08, r: w.proj === 'bullet' ? 4 : 7 });
    if (w.proj === 'rail') {
      // Relsli to'p: o'q to'liq masofagacha chiziq bo'ylab uchadi va yo'lidagi hamma dushmanni teshadi
      const a = Math.atan2(tgt.y - my, tgt.x - mx), L = w.range * T + T;
      const ex = mx + Math.cos(a) * L, ey = my + Math.sin(a) * L;
      S.effects.push({ type: 'beam', x: mx, y: my, z: mz, x2: ex, y2: ey, z2: 6, t: 0, dur: 0.5, team: src.owner, wide: 1 });
      for (const e of S.entities) {
        if (e.dead || !E.isEnemy(e.owner, src.owner) || E.isAir(e)) continue;
        if (e !== tgt && !E.seenBy(S, src.owner, e)) continue;   // tuman/ko'rinmas nishonga teşmaydi
        const k = U.clamp(((e.x - mx) * (ex - mx) + (e.y - my) * (ey - my)) / (L * L), 0, 1);
        const px = mx + (ex - mx) * k, py = my + (ey - my) * k;
        const near = e.t === 'b' ? E.distTo({ x: px, y: py }, e) < 4 : Math.hypot(e.x - px, e.y - py) < TB.UNITS[e.kind].radius + 6;
        if (near || e === tgt) { E.damage(S, e, w.dmg * ownerMult, w.warhead, src); S.effects.push({ type: 'spark', x: e.x, y: e.y, t: 0, dur: 0.3 }); }
      }
      TB.Audio.play('laser', src.x, src.y);
      return;
    }
    if (w.proj === 'cryo') {
      // Muzlatuvchi nur: sekinlashtiradi, uzluksiz urilsa muzlatib qo'yadi
      S.effects.push({ type: 'beam', x: mx, y: my, z: mz, x2: tgt.x, y2: tgt.y, z2: tz, t: 0, dur: 0.25, col: '#bfefff' });
      if (tgt.t === 'u' && !E.isAir(tgt)) {
        const was = tgt.slowT > S.time ? tgt.slowK || 0 : 0;
        tgt.slowT = Math.max(tgt.slowT || 0, S.time + 1); tgt.slowK = Math.max(w.slow, was);
        tgt.cryoAcc = S.time - (tgt.cryoLast ?? -99) < w.rate * 2 ? (tgt.cryoAcc || 0) + (S.time - tgt.cryoLast) : 0;
        tgt.cryoLast = S.time;
        if (tgt.cryoAcc >= w.freeze.after) { tgt.cryoAcc = 0; tgt.frozenT = S.time + w.freeze.dur; S.effects.push({ type: 'bubble', x: tgt.x, y: tgt.y, r: TB.UNITS[tgt.kind].radius + 4, t: 0, dur: w.freeze.dur, team: 0, ice: 1 }); }
      }
      E.damage(S, tgt, w.dmg * ownerMult, w.warhead, src);
      TB.Audio.play('laser', src.x, src.y);
      return;
    }
    if (w.proj === 'beam') {
      S.effects.push({ type: 'beam', x: mx, y: my, z: mz, x2: tgt.x, y2: tgt.y, z2: tz, t: 0, dur: 0.35, team: src.owner });
      S.effects.push({ type: 'spark', x: tgt.x, y: tgt.y, t: 0, dur: 0.3 });
      E.damage(S, tgt, w.dmg * ownerMult, w.warhead, src);
      TB.Audio.play('laser', src.x, src.y);
      return;
    }
    if (w.proj === 'flame') {
      S.effects.push({ type: 'flame', x: mx, y: my, x2: tgt.x, y2: tgt.y, t: 0, dur: 0.35 });
      E.damage(S, tgt, w.dmg * ownerMult, w.warhead, src);
      const r = (w.splash || 0) * T;
      for (const e of S.entities) {
        if (e.dead || e === tgt || !E.isEnemy(e.owner, src.owner) || E.isAir(e) || !E.seenBy(S, src.owner, e)) continue;
        const dd = e.t === 'b' ? E.distTo(tgt, e) : Math.hypot(e.x - tgt.x, e.y - tgt.y);
        if (dd < r) E.damage(S, e, w.dmg * ownerMult * 0.5, w.warhead, src);
      }
      if (Math.random() < 0.3) S.effects.push({ type: 'smoke', x: tgt.x, y: tgt.y, t: 0, dur: 1, r: 4 });
      TB.Audio.play('flame', src.x, src.y);
      return;
    }
    if (w.proj === 'bullet') {
      for (let k = 0; k < (w.burst || 1) && !tgt.dead; k++) {
        const jx = (Math.random() - 0.5) * 8, jy = (Math.random() - 0.5) * 8, ox = k ? (Math.random() - 0.5) * 12 : 0;
        S.effects.push({ type: 'tracer', x: mx + ox, y: my + ox, z: mz, x2: tgt.x + jx, y2: tgt.y + jy, z2: tz, t: 0, dur: 0.07 });
        S.effects.push({ type: 'spark', x: tgt.x + jx, y: tgt.y + jy, z: tz, t: 0, dur: 0.15 });
        if (w.mark && !tgt.dead) tgt.markT = S.time + w.mark;
        E.damage(S, tgt, w.dmg * ownerMult, w.warhead, src);
      }
      TB.Audio.play('mg', src.x, src.y);
      return;
    }
    const twin = w.twin ? 2 : 1;
    for (let k = 0; k < twin; k++) {
      const off = twin === 2 ? (k ? 4 : -4) : 0;
      const ox = Math.cos(ang + Math.PI / 2) * off, oy = Math.sin(ang + Math.PI / 2) * off;
      const spread = w.proj === 'arty' ? T * 0.6 : w.proj === 'grenade' ? T * 0.3 : 6;
      const tx = tgt.x + (Math.random() - 0.5) * spread, ty = tgt.y + (Math.random() - 0.5) * spread;
      const dist = Math.hypot(tx - mx, ty - my);
      S.projectiles.push({
        kind: w.proj, x: mx + ox, y: my + oy, sx: mx + ox, sy: my + oy, tx, ty, tid: tgt.id,
        t: 0, dur: Math.max(0.08, dist / w.speed), dmg: w.dmg * ownerMult, warhead: w.warhead,
        splash: w.splash || 0, owner: src.owner, src: src.id, z0: mz, z1: tz,
      });
    }
    TB.Audio.play(w.proj === 'rocket' ? 'rocket' : w.proj === 'arty' ? 'arty' : w.proj === 'grenade' ? 'click' : 'shell', src.x, src.y);
  };

  E.updateProjectiles = function (S, dt) {
    for (const p of S.projectiles) {
      p.t += dt;
      const tgt = S.byId.get(p.tid);
      if (p.kind === 'rocket' && tgt && !tgt.dead) { p.tx = tgt.x; p.ty = tgt.y; }
      const k = Math.max(0, Math.min(1, p.t / p.dur));
      const px = p.x, py = p.y;
      p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
      if (p.kind === 'rocket' && Math.random() < 0.6) S.effects.push({ type: 'smoke', x: px, y: py, t: 0, dur: 0.5, r: 3 });
      if (k >= 1) {
        p.done = true;
        const src = S.byId.get(p.src) || { owner: p.owner, id: p.src, x: p.sx, y: p.sy };
        if (tgt && !tgt.dead && (E.isEnemy(tgt.owner, p.owner) || tgt.kind === 'bridge')) {
          const near = tgt.t === 'b' ? E.distTo({ x: p.x, y: p.y }, tgt) < 10 : Math.hypot(tgt.x - p.x, tgt.y - p.y) < TB.UNITS[tgt.kind].radius + 10;
          if (near) E.damage(S, tgt, p.dmg, p.warhead, src);
        }
        if (p.splash) {
          const r = p.splash * T;
          for (const e of S.entities) {
            if (e.dead || !E.isEnemy(e.owner, p.owner) || e.id === p.tid || E.isAir(e) || !E.seenBy(S, p.owner, e)) continue;
            const d = e.t === 'b' ? E.distTo({ x: p.x, y: p.y }, e) : Math.hypot(e.x - p.x, e.y - p.y);
            if (d < r) E.damage(S, e, p.dmg * (1 - (d / r) * 0.6), p.warhead, src);
          }
        }
        const big = p.kind === 'arty' || p.kind === 'grenade' || p.kind === 'bomb';
        S.effects.push({ type: 'exp', x: p.x, y: p.y, z: p.z1 > 20 ? p.z1 : 0, t: 0, dur: big ? 0.6 : 0.35, r: p.kind === 'arty' ? 22 : big ? 15 : 11 });
        if (big) TB.Audio.play('boom', p.x, p.y);
      }
    }
    S.projectiles = S.projectiles.filter((p) => !p.done);
  };

  // ---------- Koloniya bonuslari ----------
  E.perk = function (S, owner, key, dflt = 1) {
    const p = S.players[owner], c = p && p.colony && TB.colony(p.colony);
    return c && c.perks[key] !== undefined ? c.perks[key] : dflt;
  };
  // Haqiqiy narx (koloniya chegirmalari bilan)
  E.costOf = function (S, owner, kind) {
    const b = TB.BUILDINGS[kind], d = b || TB.UNITS[kind];
    let m = 1;
    if (kind === 'airfield' || (!b && d.air)) m *= E.perk(S, owner, 'airCost');
    if (kind === 'radar') m *= E.perk(S, owner, 'radarCost');
    if (b && b.defense && !b.superweapon) m *= E.perk(S, owner, 'defCost');
    return Math.round(d.cost * m);
  };
  // Mustahkamlik ko'paytmasi: kelgan zarar shunga bo'linadi (HP ni oshirish bilan teng)
  E.toughness = function (S, e) {
    if (e.kind === 'house') return e.floors || 1;   // ko'p qavatli: har qavat 900 HP
    if (e.owner > 1) return 1;
    if (e.t === 'b') return E.perk(S, e.owner, 'bldHp') * (TB.BUILDINGS[e.kind].defense ? E.perk(S, e.owner, 'defHp') : 1);
    if (e.kind === 'harvester') return E.perk(S, e.owner, 'harvHp');
    return 1;
  };
  E.speedMult = function (S, u) {
    if (u.owner > 1) return 1;
    const d = TB.UNITS[u.kind];
    if (d.naval) return E.perk(S, u.owner, 'navalSpeed');
    if (u.frozenT > S.time) return 0;                          // Kriyo tank muzlatgan
    let slow = u.slowT > S.time ? 1 - (u.slowK || 0) : 1;   // Qum girdobi / Kriyo sekinlashtirishi
    if (d.air) return slow;
    // qiyalikda yerdagi birliklar 25% sekinroq
    if (S.relief && S.ramp && S.ramp[Math.floor(u.y / T) * S.W + Math.floor(u.x / T)]) slow *= 0.75;
    if (d.infantry) return slow;
    return slow * E.perk(S, u.owner, 'vehSpeed') * (u.kind === 'harvester' ? E.perk(S, u.owner, 'harvSpeed') : 1);
  };
  E.sightOf = function (S, e) {
    const s = E.def(e).sight;
    return e.kind === 'radar' && e.owner < 2 ? s + E.perk(S, e.owner, 'radarSight', 0) : s;
  };

  E.damage = function (S, tgt, raw, warhead, src) {
    if (tgt.dead) return;
    const td = E.def(tgt), armor = td.armor, wm = TB.WARHEAD[warhead][armor];
    let amt = raw * (wm === undefined ? 1 : wm) / E.toughness(S, tgt);
    if (amt <= 0) return;
    if (tgt.t === 'u') amt *= 1 - 0.1 * TB.rank(tgt.kills || 0);
    if (tgt.markT > S.time) amt *= 1.25;                       // Soya razvedkachi belgisi
    if (tgt.t === 'b' && tgt.owner < 2) amt *= E.fieldMult(S, tgt);   // Kuch maydoni generatori
    // Qo'chqor: old tomondan kelgan zarar kamroq
    if (td.frontArmor && src && src.x !== undefined && Math.abs(U.angDiff(tgt.dir, Math.atan2(src.y - tgt.y, src.x - tgt.x))) < 1.1) amt *= td.frontArmor;
    // Qalqon tanki: zarar avval qalqonga tushadi
    if (td.shield && tgt.shield > 0) {
      const ab = Math.min(tgt.shield, amt);
      tgt.shield -= ab; amt -= ab;
      if (!tgt.bubT || S.time - tgt.bubT > 0.25) { tgt.bubT = S.time; S.effects.push({ type: 'bubble', x: tgt.x, y: tgt.y, r: td.radius + 5, t: 0, dur: 0.35, team: tgt.owner }); }
    }
    tgt.hp -= amt;
    tgt.hitT = S.time;
    if (src && src.owner !== tgt.owner) {
      if (tgt.owner === 0 && S.time - (S.lastAlert || -99) > 12 && (tgt.t === 'b' || tgt.kind === 'harvester')) {
        S.lastAlert = S.time;
        S.events.push({ type: 'alert', x: tgt.x, y: tgt.y, text: tgt.t === 'b' ? 'Bazamiz hujumga uçradi!' : "Yiğuvçimiz hujumga uçradi!" });
      }
      if (tgt.owner === 1) { S.ai.attacked = { x: src.x, y: src.y, t: S.time, id: src.id }; }
      // Qarshi hujum
      if (tgt.t === 'u' && TB.UNITS[tgt.kind].weapon && E.canHit(TB.UNITS[tgt.kind].weapon, src) && !tgt.target && tgt.order.type === 'idle' && src.id && S.byId.get(src.id)) {
        tgt.target = src.id;
      }
    }
    if (tgt.hp <= 0) E.kill(S, tgt, src ? src.owner : -1, src);
  };

  E.kill = function (S, e, killerOwner, src) {
    if (e.dead) return;
    e.dead = true; e.hp = 0;
    const victim = S.players[e.owner];
    if (e.t === 'b') {
      markBld(S, e, 0);
      if (e.kind === 'bridge') {
        // ustidagi yerdagi birliklar jarlikka qulaydi
        const set = new Set(e.tiles);
        for (const u of S.entities) {
          if (u.dead || u.t !== 'u' || E.isAir(u) || TB.UNITS[u.kind].naval) continue;
          if (set.has(Math.floor(u.y / T) * S.W + Math.floor(u.x / T))) E.kill(S, u, killerOwner, src);
        }
        S.ruins = S.ruins || [];
        S.ruins.push({ tiles: e.tiles.slice(), x: e.x, y: e.y, rep: 0 });
        if (e.seen) S.events.push({ type: 'alert', x: e.x, y: e.y, text: 'Köprik buzildi!' });
      }
      if (e.garrison && e.garrison.length) E.evacuate(S, e);
      victim.stats.buildingsLost++;
      if (killerOwner >= 0 && killerOwner !== e.owner) S.players[killerOwner].stats.buildingsDestroyed++;
      for (let k = 0; k < e.w * e.h + 2; k++) {
        S.effects.push({
          type: 'exp', x: (e.tx + Math.random() * e.w) * T, y: (e.ty + Math.random() * e.h) * T,
          t: -Math.random() * 0.6, dur: 0.7, r: 18 + Math.random() * 14,
        });
      }
      S.effects.push({ type: 'scorch', x: e.x, y: e.y, t: 0, dur: 30, r: Math.max(e.w, e.h) * T * 0.6 });
      TB.Audio.play('bigboom', e.x, e.y);
    } else {
      victim.stats.unitsLost++;
      if (killerOwner >= 0 && killerOwner !== e.owner) {
        S.players[killerOwner].stats.unitsKilled++;
        if (src && src.t === 'u') src.kills = (src.kills || 0) + 1;
      }
      const d = TB.UNITS[e.kind];
      if (d.infantry) S.effects.push({ type: 'corpse', x: e.x, y: e.y, t: 0, dur: 6, team: e.owner, kind: e.kind, dir: e.dir });
      else {
        S.effects.push({ type: 'exp', x: e.x, y: e.y, t: 0, dur: 0.7, r: d.radius * 2 });
        S.effects.push({ type: 'scorch', x: e.x, y: e.y, t: 0, dur: 20, r: d.radius * 1.4 });
        TB.Audio.play('boom', e.x, e.y);
      }
    }
  };

  E.sell = function (S, b) {
    // null: bu binoni sotib bo'lmaydi (fuqaro binosi, köprik)
    if (b.dead || b.t !== 'b' || b.kind === 'house' || b.kind === 'bridge') return null;
    const d = TB.BUILDINGS[b.kind];
    // sellValue: narxga kiritilgan bepul birliksiz binoning o'z qiymati (masalan, Ruda zavodi)
    let refund = Math.floor((d.sellValue || d.cost) * 0.5 * (b.hp / d.hp));
    // Katta, to'liq qurilgan binodan bitta avtomatchi chiqadi; uning narxi qaytimdan ushlanadi
    const crew = b.built >= 1 && refund >= 200;
    if (crew) refund -= TB.UNITS.rifle.cost;
    S.players[b.owner].credits += refund;
    b.dead = true;
    markBld(S, b, 0);
    S.effects.push({ type: 'exp', x: b.x, y: b.y, t: 0, dur: 0.5, r: 20 });
    const p = crew && TB.Path.nearestFree(S, b.tx + (b.w >> 1), b.ty + b.h, b.tx, b.ty, 4);
    if (p) E.createUnit(S, b.owner, 'rifle', p[0] * T + T / 2, p[1] * T + T / 2);
    TB.Audio.play('cash');
    return refund;
  };

  E.deploy = function (S, u) {
    if (u.kind !== 'mcv' || u.dead) return false;
    const tx = Math.floor(u.x / T) - 1, ty = Math.floor(u.y / T) - 1;
    if (!E.canPlace(S, u.owner, 'hq', tx, ty, { ignoreAdj: true, ignoreUnit: u.id })) return false;
    u.dead = true;
    E.createBuilding(S, u.owner, 'hq', tx, ty, false);
    TB.Audio.play('place', u.x, u.y);
    return true;
  };

  // ---------- Garnizon ----------
  E.evacuate = function (S, b) {
    if (!b.garrison) return;
    let lost = 0;
    for (const g of b.garrison) {
      const p = TB.Path.nearestFree(S, b.tx + (b.w >> 1), b.ty + b.h, b.tx, b.ty, 12);
      if (!p) { if (g.owner === 0) lost++; continue; }
      const u = E.createUnit(S, g.owner, g.kind, p[0] * T + T / 2 + (Math.random() - 0.5) * 10, p[1] * T + T / 2 + (Math.random() - 0.5) * 10);
      u.hp = g.hp; u.kills = g.kills || 0;
    }
    if (lost) S.events.push({ type: 'alert', x: b.x, y: b.y, text: `Garnizondan ${lost} ta birlik çiqa olmadi` });
    b.garrison = [];
    if (!b.dead) { b.owner = 2; b.target = 0; }
  };

  function tryEnterOrCapture(S, u, dt) {
    const b = S.byId.get(u.order.target);
    const eng = TB.UNITS[u.kind].engineer;
    const bad = !b || b.dead || b.t !== 'b' ||
      (u.order.type === 'enter' && (!b.garrison || TB.UNITS[u.kind].big || TB.UNITS[u.kind].air || b.garrison.length >= E.garCap(b) || (b.owner !== 2 && b.owner !== u.owner))) ||
      (u.order.type === 'capture' && (b.kind === 'house' || b.kind === 'bridge' || b.kind === 'wall' || (b.owner === u.owner && b.hp >= TB.BUILDINGS[b.kind].hp) || (b.owner === 2 && b.kind !== 'workshop')));
    if (bad) { u.order = { type: 'idle' }; u.gx = u.x; u.gy = u.y; u.path = null; return; }
    if (E.distTo(u, b) < T * 0.7) {
      u.dead = true; // birlik binoga kiradi (statistikada yo'qotish emas)
      if (u.order.type === 'enter') {
        b.garrison.push({ kind: u.kind, owner: u.owner, hp: u.hp, kills: u.kills || 0, cool: 0 });
        b.owner = u.owner; b.seen = true;
        TB.Audio.play('select', b.x, b.y);
      } else if (b.owner === u.owner) {
        b.hp = TB.BUILDINGS[b.kind].hp;
        if (u.owner === 0) S.events.push({ type: 'unit', text: TB.BUILDINGS[b.kind].name + " ta'mirlandi" });
      } else {
        const old = b.owner;
        b.owner = u.owner; b.target = 0; b.repairing = false; b.rally = null; b.seen = true;
        if (b.charge !== undefined) b.charge = 0;
        S.players[u.owner].stats.captured = (S.players[u.owner].stats.captured || 0) + 1;
        if (old === 0) S.events.push({ type: 'alert', x: b.x, y: b.y, text: TB.BUILDINGS[b.kind].name + ' duşman tomonidan egallandi!' });
        else if (u.owner === 0) S.events.push({ type: 'ready', text: TB.BUILDINGS[b.kind].name + ' egallandi!' });
        TB.Audio.play('place', b.x, b.y);
      }
      return;
    }
    u.repathT -= dt;
    if (u.repathT <= 0 || !u.path) { u.repathT = 1; setPath(S, u, b.x, b.y); }
    moveAlong(S, u, dt);
  }

  // ---------- Superqurol ----------
  E.fireSuper = function (S, b, x, y) {
    const sw = TB.BUILDINGS[b.kind].superweapon;
    if (!sw || b.charge < sw.charge || b.dead || b.built < 1 || b.owner > 1) return false;
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (x < 0 || y < 0 || tx >= S.W || ty >= S.H) return false;
    // O'yinchi tuman ichidagi (hali ko'rmagan) katakka ura olmaydi
    if (b.owner === 0 && !S.explored[ty * S.W + tx]) return false;
    b.charge = 0;
    S.strikes = S.strikes || [];
    S.strikes.push({ kind: b.kind, x, y, t: 0, delay: sw.delay, dmg: sw.dmg, radius: sw.radius, owner: b.owner, sx: b.x, sy: b.y });
    if (b.owner !== 0) S.events.push({ type: 'alert', x, y, text: `Duşman ${sw.name.toLowerCase()} uçirdi!` });
    TB.Audio.play('alert');
    return true;
  };
  E.updateStrikes = function (S, dt) {
    if (!S.strikes || !S.strikes.length) return;
    for (const k of S.strikes) {
      k.t += dt;
      if (k.t >= k.delay && !k.done) {
        k.done = true;
        const r = k.radius * T;
        const src = { owner: k.owner, id: 0, x: k.x, y: k.y };
        for (const e of S.entities) {
          if (e.dead || !E.isEnemy(e.owner, k.owner) || !E.seenBy(S, k.owner, e)) continue;
          const d = e.t === 'b' ? E.distTo({ x: k.x, y: k.y }, e) : Math.hypot(e.x - k.x, e.y - k.y);
          if (d < r) E.damage(S, e, k.dmg * (1 - (d / r) * 0.55), 'super', src);
        }
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2, rr = Math.random() * r;
          S.effects.push({ type: 'exp', x: k.x + Math.cos(a) * rr, y: k.y + Math.sin(a) * rr, t: -Math.random() * 0.5, dur: 0.9, r: 22 + Math.random() * 20 });
        }
        S.effects.push({ type: 'shock', x: k.x, y: k.y, t: 0, dur: 1.2, r: r * 1.4 });
        S.effects.push({ type: 'scorch', x: k.x, y: k.y, t: 0, dur: 60, r: r * 0.8 });
        TB.Audio.play('bigboom'); TB.Audio.play('boom');
        if (TB.UI && TB.UI.shake) TB.UI.shake(14);
      }
    }
    S.strikes = S.strikes.filter((k) => k.t < k.delay + 0.1);
  };

  // ---------- Birlik yangilanishi ----------
  function updateCombat(S, u, dt) {
    const d = TB.UNITS[u.kind], w = d.weapon, o = u.order;
    if (o.type === 'attack') {
      const t = S.byId.get(o.target);
      if (!t || t.dead || !E.canHit(w, t) || !E.seenBy(S, u.owner, t)) {
        u.order = { type: 'idle' }; u.target = 0; u.gx = u.x; u.gy = u.y; u.path = null;
        return;
      }
      engage(S, u, t, dt);
      return;
    }
    let t = u.target ? S.byId.get(u.target) : null;
    if (t && (t.dead || !E.isEnemy(t.owner, u.owner) || !E.canHit(w, t) || E.distTo(u, t) > (d.sight + 2) * T || !E.seenBy(S, u.owner, t))) { t = null; u.target = 0; }
    u.scanT -= dt;
    if (!t && u.scanT <= 0) {
      u.scanT = 0.35 + Math.random() * 0.25;
      if (o.type !== 'move' || d.turret) {
        t = E.findEnemy(S, u, o.type === 'move' ? w.range : d.sight, false, w);
        if (t) u.target = t.id;
      }
    }
    if (o.type === 'move') {
      const arrived = moveAlong(S, u, dt);
      if (t && d.turret && E.distTo(u, t) <= w.range * T && (!w.minRange || E.distTo(u, t) >= w.minRange * T)) {
        const ang = Math.atan2(t.y - u.y, t.x - u.x);
        u.tdir = U.turn(u.tdir, ang, 4.5 * dt);
        if (Math.abs(U.angDiff(u.tdir, ang)) < 0.15 && u.cool <= 0) { u.cool = w.rate; E.fire(S, u, t, w); }
      } else if (t && !d.turret) { u.target = 0; }
      if (arrived) { u.order = { type: 'idle' }; u.gx = u.x; u.gy = u.y; }
      return;
    }
    if (o.type === 'amove') {
      if (t) {
        engage(S, u, t, dt);
        if (t.dead) { u.target = 0; u.path = null; }
        return;
      }
      if (!u.path) {
        if (Math.hypot(u.x - o.x, u.y - o.y) < T * 1.5 || u.tries > 3) {
          u.order = { type: 'idle' }; u.gx = u.x; u.gy = u.y; return;
        }
        u.tries++;
        setPath(S, u, o.x, o.y);
      }
      if (moveAlong(S, u, dt) && Math.hypot(u.x - o.x, u.y - o.y) < T * 1.5) {
        u.order = { type: 'idle' }; u.gx = u.x; u.gy = u.y;
      }
      return;
    }
    // idle — qo'riqlash rejimi
    if (t) {
      const leash = (d.sight + 4) * T;
      if (Math.hypot(u.x - u.gx, u.y - u.gy) > leash && E.distTo(u, t) > w.range * T) {
        u.target = 0; setPath(S, u, u.gx, u.gy);
      } else engage(S, u, t, dt);
    } else if (u.path) {
      moveAlong(S, u, dt);
    } else if (Math.hypot(u.x - u.gx, u.y - u.gy) > T * 2) {
      setPath(S, u, u.gx, u.gy);
      if (!u.path) { u.gx = u.x; u.gy = u.y; }
    }
  }

  function findOre(S, cx, cy, maxR, owner, self) {
    const W = S.W, H = S.H;
    const claimed = new Set();
    for (const e of S.entities) if (e.kind === 'harvester' && e.owner === owner && e !== self && !e.dead && e.oreTile >= 0) claimed.add(e.oreTile);
    for (let r = 0; r <= maxR; r++) {
      let best = -1, bd = 1e9, fallback = -1;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        if (S.ore[i] <= 0 || !TB.Path.passable(S, i, 'land')) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (claimed.has(i)) { if (fallback < 0) fallback = i; continue; }
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) return best;
      if (fallback >= 0 && r > 3) return fallback;
    }
    return -1;
  }

  function nearestRefinery(S, u) {
    let best = null, bd = 1e9;
    for (const e of S.entities) {
      if (e.dead || e.t !== 'b' || !(e.kind === 'refinery' || TB.BUILDINGS[e.kind].dock) || e.owner !== u.owner || e.built < 1) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function updateHarvester(S, u, dt) {
    const cap = TB.UNITS.harvester.capacity;
    if (u.order.type === 'move' || u.order.type === 'amove') {
      if (moveAlong(S, u, dt)) { u.order = { type: 'idle' }; u.hs = 'idle'; }
      return;
    }
    const W = S.W;
    switch (u.hs) {
      case 'seek': {
        const [tx, ty] = E.tileOf(u);
        let cx = tx, cy = ty;
        if (u.prefTile >= 0) { cx = u.prefTile % W; cy = (u.prefTile / W) | 0; }
        let i = findOre(S, cx, cy, 14, u.owner, u);
        if (i < 0) {
          const r = nearestRefinery(S, u);
          if (r) i = findOre(S, Math.floor(r.x / T), Math.floor(r.y / T), Math.max(S.W, S.H), u.owner, u);
        }
        if (i < 0) { u.hs = 'wait'; u.htimer = 4; u.oreTile = -1; break; }
        u.oreTile = i;
        setPath(S, u, (i % W) * T + T / 2, ((i / W) | 0) * T + T / 2);
        u.hs = 'goto';
        break;
      }
      case 'goto': {
        const arrived = moveAlong(S, u, dt);
        if (u.oreTile < 0 || S.ore[u.oreTile] <= 0) { u.hs = 'seek'; u.prefTile = u.oreTile; break; }
        if (arrived) {
          const [tx, ty] = E.tileOf(u);
          const here = ty * W + tx;
          if (S.ore[here] > 0) { u.hs = 'mine'; u.htimer = 0.3; u.oreTile = here; }
          else { u.prefTile = u.oreTile; u.hs = 'seek'; u.tries++; if (u.tries > 4) { u.hs = 'wait'; u.htimer = 3; u.tries = 0; } }
        }
        break;
      }
      case 'mine': {
        const [tx, ty] = E.tileOf(u);
        const i = ty * W + tx;
        u.dir += dt * 0.6; // yig'ish paytida ozgina aylanadi
        if (S.ore[i] <= 0) { u.prefTile = i; u.hs = u.cargo >= cap * 0.8 ? 'return' : 'seek'; break; }
        u.htimer -= dt;
        if (u.htimer <= 0) {
          u.htimer = 0.35;
          const take = Math.min(45, S.ore[i], cap - u.cargo);
          S.ore[i] -= take; u.cargo += take; u.tries = 0;
          if (Math.random() < 0.5) S.effects.push({ type: 'dust', x: u.x + (Math.random() - 0.5) * 20, y: u.y + (Math.random() - 0.5) * 20, t: 0, dur: 0.5 });
        }
        if (u.cargo >= cap) { u.prefTile = i; u.hs = 'return'; u.oreTile = -1; }
        break;
      }
      case 'return': {
        let r = u.refId ? S.byId.get(u.refId) : null;
        if (!r || r.dead) r = nearestRefinery(S, u);
        if (!r) { u.hs = 'wait'; u.htimer = 3; break; }
        u.refId = r.id;
        setPath(S, u, (r.tx + 1) * T + T / 2, (r.ty + r.h) * T + T / 2);
        u.hs = 'toref';
        break;
      }
      case 'toref': {
        const r = S.byId.get(u.refId);
        if (!r || r.dead) { u.hs = 'return'; u.refId = 0; break; }
        const arrived = moveAlong(S, u, dt);
        if (E.distTo(u, r) < T * 0.9) { u.hs = 'unload'; u.htimer = 0.3; u.path = null; break; }
        if (arrived) { u.tries++; u.hs = u.tries > 5 ? 'wait' : 'return'; u.htimer = 2; }
        break;
      }
      case 'unload': {
        const r = S.byId.get(u.refId);
        if (!r || r.dead) { u.hs = 'return'; break; }
        u.dir = U.turn(u.dir, -Math.PI / 2, dt * 3);
        u.htimer -= dt;
        if (u.htimer <= 0) {
          u.htimer = 0.15;
          const amt = Math.min(40, u.cargo);
          u.cargo -= amt;
          const p = S.players[u.owner];
          const gain = amt * (p.incomeMult || 1) * E.perk(S, u.owner, 'ore') * (TB.BUILDINGS[r.kind].dock || 1);
          p.credits += gain; p.stats.harvested += gain;
          if (u.owner === 0) TB.Audio.play('cash');
        }
        if (u.cargo <= 0) { u.cargo = 0; u.hs = 'seek'; u.tries = 0; }
        break;
      }
      case 'wait':
        u.htimer -= dt;
        if (u.htimer <= 0) u.hs = u.cargo >= cap * 0.5 ? 'return' : 'seek';
        break;
      default: // idle
        if (u.path) moveAlong(S, u, dt);
    }
  }

  // Ko'rinmaslik. Razvedkachi: 2 soniya qimirlamay va otmay tursa (3 katak ichidagi dushman payqaydi).
  // Suvosti kemasi: doim ko'rinmas, otgandan keyin 3 soniya ko'rinadi (2 katak ichidagi dushman payqaydi).
  // Radar kreyseri (detect) o'z radiusida ikkalasini ham fosh qiladi.
  function updateCloak(S, u, d) {
    if (d.sub) u.cloaked = S.time - (u.firedT ?? -99) >= 3;
    else {
      if (u.lx === undefined || Math.abs(u.x - u.lx) + Math.abs(u.y - u.ly) > 0.3) u.stillT = S.time;
      u.lx = u.x; u.ly = u.y;
      u.cloaked = S.time - (u.stillT ?? S.time) >= 2 && S.time - (u.firedT ?? -99) >= 2;
    }
    if (!u.cloaked) { u.rev = null; return; }
    const rev = [false, false], base = d.sub ? 2 : 3;
    for (const e of S.entities) {
      if (e.dead || e.owner > 1 || e.owner === u.owner) continue;
      if (E.distTo(u, e) < Math.max(base, E.def(e).detect || 0) * T) rev[e.owner] = true;
    }
    u.rev = rev;
  }
  // Taran: tegib turgan dushman texnikasiga zarba
  function tryRam(S, u, d) {
    for (const e of S.entities) {
      if (e.dead || !E.isEnemy(e.owner, u.owner) || !rammable(e)) continue;
      if (Math.hypot(e.x - u.x, e.y - u.y) > d.radius + TB.UNITS[e.kind].radius + 6) continue;
      u.ramT = S.time + d.ram.cd;
      const a = Math.atan2(e.y - u.y, e.x - u.x);
      S.effects.push({ type: 'exp', x: (u.x + e.x) / 2, y: (u.y + e.y) / 2, t: 0, dur: 0.4, r: 14 });
      S.effects.push({ type: 'shock', x: e.x, y: e.y, t: 0, dur: 0.4, r: T * 0.8 });
      TB.Audio.play('boom', e.x, e.y);
      E.damage(S, e, d.ram.dmg, 'ram', u);
      if (!e.dead) { e.x += Math.cos(a) * 6; e.y += Math.sin(a) * 6; }
      return;
    }
  }

  // Dala shifokori: atrofdagi o'z piyodalarini davolaydi
  function healAround(S, u, d, dt) {
    const r = d.healer.radius * T;
    for (const e of S.entities) {
      if (e.dead || e.t !== 'u' || e.owner !== u.owner || !TB.UNITS[e.kind].infantry) continue;
      const ed = TB.UNITS[e.kind];
      if (e.hp >= ed.hp || Math.hypot(e.x - u.x, e.y - u.y) > r) continue;
      e.hp = Math.min(ed.hp, e.hp + d.healer.rate * dt);
      if (Math.random() < dt * 2) S.effects.push({ type: 'heal', x: e.x, y: e.y, t: 0, dur: 0.8 });
    }
  }

  // ---------- Samolyotlar ----------
  // Uy aerodromi: avvalgisi bo'lmasa eng yaqin va eng bo'sh aerodrom
  function homeOf(S, u) {
    const h = u.home ? S.byId.get(u.home) : null;
    if (h && !h.dead && h.owner === u.owner && h.kind === 'airfield') return h;
    let best = null, bd = 1e18;
    for (const b of S.entities) {
      if (b.dead || b.t !== 'b' || b.kind !== 'airfield' || b.owner !== u.owner || b.built < 1) continue;
      const n = S.entities.filter((e) => !e.dead && e !== u && e.home === b.id).length;
      const dd = Math.hypot(b.x - u.x, b.y - u.y) + n * T * 30;
      if (dd < bd) { bd = dd; best = b; }
    }
    u.home = best ? best.id : 0;
    return best;
  }
  const SLOTS = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45], [0, 0]];
  function slotPos(S, h, u) {
    const mates = S.entities.filter((e) => !e.dead && e.t === 'u' && e.home === h.id).sort((a, b) => a.id - b.id);
    const s = SLOTS[Math.max(0, mates.indexOf(u)) % SLOTS.length];
    return { x: h.x + s[0] * T * 1.6, y: h.y + s[1] * T * 1.6 };
  }
  // Bo'sh joylar (koloniya bonusi airSlots); producing — navbatdagilarni hisoblamasdan
  E.planeRoom = function (S, owner, producing) {
    const slots = (S.cache[owner].counts.airfield || 0) * E.perk(S, owner, 'airSlots', 4);
    let have = 0;
    for (const e of S.entities) if (!e.dead && e.owner === owner && e.t === 'u' && TB.UNITS[e.kind].plane) have++;
    if (!producing) have += S.players[owner].queues.air.list.filter((k) => TB.UNITS[k].plane).length;
    return slots - have;
  };
  function updatePlane(S, u, dt, d) {
    if (u.ammo === undefined) u.ammo = d.ammo;
    const o = u.order;
    if (o.type === 'move' || ((o.type === 'attack' || o.type === 'amove') && u.ammo > 0)) {
      u.landed = false; u.rearmT = 0; u.goingHome = false;
      if (o.type === 'move') { if (moveAlong(S, u, dt)) u.order = { type: 'idle' }; return; }
      if (d.bomb) { bomberRun(S, u, dt, d); return; }
      updateCombat(S, u, dt);
      if (u.ammo <= 0) { u.order = { type: 'idle' }; u.target = 0; u.path = null; }
      return;
    }
    // O'q-dori tugagan yoki bo'sh: Aerodromga qaytish va qayta qurollanish
    if (o.type !== 'idle') { u.order = { type: 'idle' }; u.target = 0; }
    const h = homeOf(S, u);
    if (!h) { u.path = null; u.landed = false; return; }
    const sp = slotPos(S, h, u), dd = Math.hypot(sp.x - u.x, sp.y - u.y);
    if (dd > 6 && dd < T * 2) {
      // Qo'nishga yaqinlashish: burilish radiusiga qaramay to'g'ri sekin tushadi (aylanib qolmaslik uchun)
      const st = Math.min(dd, d.speed * 0.4 * dt);
      u.x += (sp.x - u.x) / dd * st; u.y += (sp.y - u.y) / dd * st;
      u.landed = false; u.path = null; u.goingHome = false;
      return;
    }
    if (dd > 6) {
      u.landed = false;
      if (!u.goingHome || !u.path) { setPath(S, u, sp.x, sp.y); u.goingHome = true; }
      moveAlong(S, u, dt);
      return;
    }
    u.path = null; u.landed = true; u.goingHome = false; u.x = sp.x; u.y = sp.y; u.gx = u.x; u.gy = u.y;
    if (u.ammo < d.ammo) {
      u.rearmT = (u.rearmT || 0) + dt * (S.players[u.owner].lowPower ? 0.5 : 1);
      if (u.rearmT >= d.rearm) { u.ammo = d.ammo; u.rearmT = 0; }
    }
  }
  // Bombardimonchi: nishon ustiga uchib borib, uchish yo'nalishi bo'ylab bombalar qatorini tashlaydi
  function bomberRun(S, u, dt, d) {
    const o = u.order;
    let tx, ty;
    if (o.type === 'attack') {
      const t = S.byId.get(o.target);
      if (!t || t.dead || E.isAir(t) || !E.seenBy(S, u.owner, t)) { u.order = { type: 'idle' }; u.target = 0; return; }
      tx = t.x; ty = t.y;
    } else {
      const t = E.findEnemy(S, u, d.sight, false, { canAir: false });
      if (t) { tx = t.x; ty = t.y; }
      else {
        if (Math.hypot(o.x - u.x, o.y - u.y) < T) { u.order = { type: 'idle' }; return; }
        if (!u.path) setPath(S, u, o.x, o.y);
        moveAlong(S, u, dt);
        return;
      }
    }
    if (Math.hypot(tx - u.x, ty - u.y) > T * 0.8) {
      u.repathT -= dt;
      if (u.repathT <= 0 || !u.path) { u.repathT = 0.3; setPath(S, u, tx, ty); }
      moveAlong(S, u, dt);
      return;
    }
    const B = d.bomb, a = u.dir, mult = (S.players[u.owner].dmgMult || 1) * (1 + 0.25 * TB.rank(u.kills || 0));
    for (let i = 0; i < B.count; i++) {
      const off = (i - (B.count - 1) / 2) * B.spacing * T;
      const bx = tx + Math.cos(a) * off, by = ty + Math.sin(a) * off;
      S.projectiles.push({ kind: 'bomb', x: u.x, y: u.y, sx: u.x, sy: u.y, tx: bx, ty: by, tid: 0, t: -i * 0.08, dur: 0.45,
        dmg: B.dmg * mult, warhead: 'artillery', splash: B.splash, owner: u.owner, src: u.id, z0: 38, z1: 0 });
    }
    TB.Audio.play('arty', u.x, u.y);
    u.ammo = 0; u.firedT = S.time; u.order = { type: 'idle' }; u.target = 0; u.path = null;
  }

  E.updateUnit = function (S, u, dt) {
    const d = TB.UNITS[u.kind];
    if (u.frozenT > S.time) return;                            // muzlagan: yurmaydi va otmaydi
    if (u.cool > 0) u.cool -= dt;
    if (d.healer) healAround(S, u, d, dt);
    // Elita birliklar o'zini tiklaydi
    if (u.kills >= 7 && u.hp < d.hp) u.hp = Math.min(d.hp, u.hp + d.hp * 0.02 * dt);
    if (d.shield && S.time - (u.hitT ?? -99) >= d.shield.delay) u.shield = Math.min(d.shield.max, (u.shield || 0) + d.shield.regen * dt);
    if (d.cloak || d.sub) updateCloak(S, u, d);
    if (d.ram && S.time >= (u.ramT || 0)) tryRam(S, u, d);
    if (u.order.type === 'enter' || u.order.type === 'capture') return tryEnterOrCapture(S, u, dt);
    if (d.plane) return updatePlane(S, u, dt, d);
    if (u.kind === 'harvester') return updateHarvester(S, u, dt);
    if (!d.weapon) {
      if (u.path) { if (moveAlong(S, u, dt)) u.order = { type: 'idle' }; }
      return;
    }
    updateCombat(S, u, dt);
  };

  // ---------- Bino yangilanishi ----------
  E.updateBuilding = function (S, b, dt) {
    if (b.built < 1) { b.built = Math.min(1, b.built + dt / 1.5); return; }
    const d = TB.BUILDINGS[b.kind];
    const p = S.players[b.owner];
    if (b.repairing) {
      if (b.hp < d.hp) {
        const heal = Math.min(d.hp - b.hp, 40 * dt * E.perk(S, b.owner, 'repair'));
        const cost = (heal / d.hp) * d.cost * 0.3;
        if (p.credits >= cost) { p.credits -= cost; b.hp += heal; }
      } else b.repairing = false;
    }
    // Qum-ruda bozori: taymer bilan daromad
    if (d.income && b.owner < 2) {
      b.incT = (b.incT || 0) + dt;
      if (b.incT >= d.income.every) {
        b.incT = 0; p.credits += d.income.amount; p.stats.harvested += d.income.amount;
        if (b.owner === 0) TB.Audio.play('cash');
      }
    }
    // Ustaxona: Temir qo'l yaqindagi o'z robot va texnikasini bepul ta'mirlaydi
    if (d.repairArm && b.owner < 2) {
      b.armT = (b.armT || 0) - dt;
      if (b.armT <= 0) {
        b.armT = 0.5;
        let best = null, bd = 1e9;
        for (const u of S.entities) {
          if (u.dead || u.t !== 'u' || u.owner !== b.owner) continue;
          const ud = TB.UNITS[u.kind];
          if (ud.air || ud.naval || u.hp >= ud.hp) continue;
          const dd = E.distTo(u, b);
          if (dd <= d.repairArm.radius * T && dd < bd) { bd = dd; best = u; }
        }
        b.armTarget = best ? best.id : 0;
        if (best) {
          const ud = TB.UNITS[best.kind];
          best.hp = Math.min(ud.hp, best.hp + ud.hp * d.repairArm.rate * 0.5);
          b.tdir = Math.atan2(best.y - b.y, best.x - b.x);
          S.effects.push({ type: 'spark', x: best.x, y: best.y, z: 8, t: 0, dur: 0.3, r: 3 });
        }
      }
    }
    if (d.superweapon && b.owner !== 2) {
      const before = b.charge;
      if (!p.lowPower) b.charge = Math.min(d.superweapon.charge, b.charge + dt);
      if (before < d.superweapon.charge && b.charge >= d.superweapon.charge) {
        S.events.push(b.owner === 0 ? { type: 'ready', text: d.superweapon.name + ' tayyor!' } : { type: 'alert', x: b.x, y: b.y, text: 'Duşman superquroli tayyor!' });
      }
    }
    if (b.garrison && b.garrison.length) {
      let t = b.target ? S.byId.get(b.target) : null;
      const maxR = Math.max(...b.garrison.map((g) => TB.UNITS[g.kind].weapon ? TB.UNITS[g.kind].weapon.range + 1 : 0));
      if (t && (t.dead || !E.isEnemy(t.owner, b.owner) || E.distTo(b, t) > maxR * T)) { t = null; b.target = 0; }
      b.scanT -= dt;
      if (!t && b.scanT <= 0) { b.scanT = 0.4; t = E.findEnemy(S, b, maxR, true); if (t) b.target = t.id; }
      for (const g of b.garrison) {
        const w = TB.UNITS[g.kind].weapon;
        if (g.cool > 0) g.cool -= dt;
        if (!w || !t || g.cool > 0 || !E.canHit(w, t) || E.distTo(b, t) > (w.range + 1) * T) continue;
        g.cool = w.rate * (0.9 + Math.random() * 0.2);
        b.tdir = Math.atan2(t.y - b.y, t.x - b.x);
        const shooter = { owner: b.owner, x: b.x + (Math.random() - 0.5) * T, y: b.y + (Math.random() - 0.5) * T, t: 'b', kind: b.kind, tdir: b.tdir, dir: b.tdir, id: b.id, kills: g.kills };
        E.fire(S, shooter, t, w);
        if (t.dead) { g.kills = (g.kills || 0) + 1; break; }
      }
    }
    if (d.pulse && b.owner < 2) {
      // Qum girdobi: atrofdagi yerdagi dushmanlarga to'lqin
      b.cool -= dt * (p.lowPower ? 0.35 : 1);
      if (b.cool <= 0) {
        const P = d.pulse, r = P.radius * T, hits = [];
        for (const e of S.entities) {
          if (e.dead || e.t !== 'u' || !E.isEnemy(e.owner, b.owner) || E.isAir(e) || TB.UNITS[e.kind].naval) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < r) hits.push(e);
        }
        if (hits.length) {
          b.cool = P.rate;
          S.effects.push({ type: 'pulse', x: b.x, y: b.y, r, t: 0, dur: 0.7 });
          TB.Audio.play('flame', b.x, b.y);
          for (const e of hits) { e.slowT = S.time + P.dur; e.slowK = P.slow; E.damage(S, e, P.dmg, 'pulse', b); }
        } else b.cool = 0.3;
      }
    }
    if (d.weapon) {
      if (b.cool > 0) b.cool -= dt * (p.lowPower ? 0.35 : 1);
      let t = b.target ? S.byId.get(b.target) : null;
      if (t && (t.dead || !E.isEnemy(t.owner, b.owner) || E.distTo(b, t) > d.weapon.range * T || (d.weapon.minRange && E.distTo(b, t) < d.weapon.minRange * T) || !E.seenBy(S, b.owner, t))) { t = null; b.target = 0; }
      b.scanT -= dt;
      if (!t && b.scanT <= 0) {
        b.scanT = 0.4;
        t = E.findEnemy(S, b, d.weapon.range, true, d.weapon);
        if (t) b.target = t.id;
      }
      if (t) aimAndFire(S, b, t, dt, d.weapon);
    }
  };

  // ---------- Qurilish va ishlab chiqarish ----------
  E.ownedCounts = function (S, owner) {
    const c = {};
    for (const e of S.entities) if (!e.dead && e.t === 'b' && e.owner === owner) c[e.kind] = (c[e.kind] || 0) + 1;
    return c;
  };

  E.catOf = (kind) => (TB.BUILDINGS[kind] ? (TB.BUILDINGS[kind].defense ? 'defense' : 'building') : TB.UNITS[kind].cat);
  E.isStruct = (cat) => cat === 'building' || cat === 'defense';

  E.available = function (S, owner, kind, producing) {
    const counts = S.cache[owner].counts;
    const cat = E.catOf(kind);
    const def = TB.BUILDINGS[kind] || TB.UNITS[kind];
    if (E.isStruct(cat) && def.buildable === false) return { ok: false, reason: '' };
    if (def.faction !== undefined && def.faction !== S.players[owner].faction) return { ok: false, reason: 'Boşqa fraksiyaniki' };
    if (def.superweapon && counts[kind]) return { ok: false, reason: 'Faqat bitta superqurol' };
    if (def.colony && def.colony !== S.players[owner].colony) return { ok: false, reason: 'Boşqa koloniyaniki' };
    const prod = TB.PRODUCER[cat];
    if (!counts[prod]) return { ok: false, reason: 'Kerak: ' + TB.BUILDINGS[prod].name };
    for (const r of def.req) if (!counts[r]) return { ok: false, reason: 'Kerak: ' + TB.BUILDINGS[r].name };
    if (def.plane && E.planeRoom(S, owner, producing) <= 0) return { ok: false, reason: "Aerodromda joy yöq" };
    return { ok: true };
  };

  E.buildTime = function (S, owner, kind) {
    const def = TB.BUILDINGS[kind] || TB.UNITS[kind];
    const cat = E.catOf(kind);
    const p = S.players[owner];
    const n = S.cache[owner].counts[TB.PRODUCER[cat]] || 1;
    let t = E.costOf(S, owner, kind) / 75;
    if (cat === 'naval') t *= E.perk(S, owner, 'navalBuild');
    t /= 1 + 0.4 * (n - 1);
    if (p.lowPower) t *= 2;
    t /= p.buildMult || 1;
    return Math.max(1.5, t);
  };

  E.enqueue = function (S, owner, kind, count = 1) {
    const cat = E.catOf(kind);
    const q = S.players[owner].queues[cat];
    if (!E.available(S, owner, kind).ok) return false;
    let added = 0;
    for (let k = 0; k < count; k++) {
      if (E.isStruct(cat)) { if (q.list.length) break; }
      else if (q.list.length >= 10) break;
      else if (TB.UNITS[kind].plane && E.planeRoom(S, owner) <= 0) break;
      q.list.push(kind); added++;
    }
    return added > 0;
  };

  E.cancel = function (S, owner, kind) {
    const cat = E.catOf(kind);
    const q = S.players[owner].queues[cat];
    const idx = q.list.lastIndexOf(kind);
    if (idx < 0) return false;
    if (idx === 0) {
      if (q.list.filter((k) => k === kind).length > 1 && !E.isStruct(cat)) {
        q.list.splice(q.list.lastIndexOf(kind), 1);
        return true;
      }
      S.players[owner].credits += q.progress;
      q.progress = 0; q.ready = false;
    }
    q.list.splice(idx, 1);
    return true;
  };

  E.updateProduction = function (S, owner, dt) {
    const p = S.players[owner];
    for (const cat of TB.CATS) {
      const q = p.queues[cat];
      if (!q || !q.list.length || q.ready) continue;
      // Navbat boshidagi birlikning talab binosi yo'qolgan bo'lsa (masalan Tadqiqot markazi portlatilgan),
      // butun navbat to'xtab qolmasligi uchun to'plangan pulni qaytarib, keyingi mavjudini oldinga o'tkazamiz
      const av = E.available(S, owner, q.list[0], true);
      if (!av.ok) {
        if (E.isStruct(cat)) {
          const kind = q.list.shift();
          if (q.progress > 0) p.credits += q.progress;
          q.progress = 0; q.ready = false;
          if (owner === 0) S.events.push({ type: 'alert', text: `${TB.BUILDINGS[kind].name} bekor qilindi: ${av.reason}` });
          continue;
        }
        const i = q.list.findIndex((k) => E.available(S, owner, k, true).ok);
        if (i < 0) continue;
        if (q.progress > 0) {
          p.credits += q.progress;
          if (owner === 0) S.events.push({ type: 'alert', text: `${TB.UNITS[q.list[0]].name} navbati vaqtinça toxtatildi: ${av.reason}` });
          q.progress = 0;
        }
        if (i > 0) q.list.unshift(q.list.splice(i, 1)[0]);
      }
      const kind = q.list[0];
      const def = TB.BUILDINGS[kind] || TB.UNITS[kind];
      const cost = E.costOf(S, owner, kind);
      if (q.progress >= cost - 0.01) {
        if (E.isStruct(cat)) {
          q.progress = cost; q.ready = true;
          if (owner === 0) S.events.push({ type: 'ready', text: def.name + ' qurilişga tayyor' });
        } else {
          // Chiqish joyi yo'q bo'lsa pul ham, birlik ham yo'qolmaydi: 0.5 s da bir qayta urinamiz
          q.retryT = (q.retryT || 0) - dt;
          if (q.retryT <= 0) {
            q.retryT = 0.5;
            if (E.spawnUnit(S, owner, kind)) {
              q.list.shift(); q.progress = 0; q.retryT = 0; q.warned = false;
            } else if (owner === 0 && !q.warned) {
              q.warned = true;
              S.events.push({ type: 'alert', text: def.name + ": çiqariş joyi yo'q" });
            }
          }
        }
        continue;
      }
      const rate = cost / E.buildTime(S, owner, kind);
      const spend = Math.min(rate * dt, cost - q.progress, p.credits);
      if (spend <= 0) continue;
      p.credits -= spend; q.progress += spend;
    }
  };

  E.spawnUnit = function (S, owner, kind) {
    const cat = TB.UNITS[kind].cat;
    const prodKind = TB.PRODUCER[cat];
    const p = S.players[owner];
    let b = p.primary[cat] ? S.byId.get(p.primary[cat]) : null;
    if (!b || b.dead || b.kind !== prodKind || b.owner !== owner || b.built < 1) {
      b = S.entities.find((e) => !e.dead && e.t === 'b' && e.kind === prodKind && e.owner === owner && e.built >= 1);
    }
    if (!b) return null;
    const mode = E.moveMode(kind);
    let u;
    if (mode === 'air') { u = E.createUnit(S, owner, kind, b.x, b.y); if (TB.UNITS[kind].plane) u.home = b.id; }
    else {
      const ex = TB.Path.nearestFree(S, b.tx + (b.w >> 1), b.ty + b.h, b.tx, b.ty, mode === 'water' ? 6 : 6, mode);
      if (!ex) return null;
      u = E.createUnit(S, owner, kind, ex[0] * T + T / 2, ex[1] * T + T / 2);
    }
    p.stats.unitsBuilt++;
    if (b.rally && kind !== 'harvester' && !TB.UNITS[kind].plane) E.orderMove(S, u, b.rally.x, b.rally.y);
    if (owner === 0) S.events.push({ type: 'unit', text: TB.UNITS[kind].name + ' tayyor' });
    return u;
  };

  E.canPlace = function (S, owner, kind, tx, ty, opts = {}) {
    const d = TB.BUILDINGS[kind];
    if (tx < 0 || ty < 0 || tx + d.w > S.W || ty + d.h > S.H) return false;
    for (let y = ty; y < ty + d.h; y++) for (let x = tx; x < tx + d.w; x++) {
      const i = y * S.W + x;
      if (S.bld[i] || S.ore[i] > 0 || (S.wells && S.wells.includes(i))) return false;
      if (d.naval ? S.terrain[i] !== TB.T.WATER : !TB.BUILDABLE[S.terrain[i]]) return false;
      if (owner === 0 && !S.explored[i]) return false;
      // relyef: bino faqat bir darajada, qiyalik ustiga qurilmaydi
      if (S.relief && S.height && !d.naval && (S.ramp[i] || S.height[i] !== S.height[ty * S.W + tx])) return false;
    }
    for (const e of S.entities) {
      if (e.dead || e.t !== 'u' || e.id === opts.ignoreUnit || E.isAir(e)) continue;
      const ux = Math.floor(e.x / T), uy = Math.floor(e.y / T);
      if (ux >= tx && ux < tx + d.w && uy >= ty && uy < ty + d.h) return false;
    }
    // Qirg'oq binosi (Dengiz qal'asi): yonida suv bo'lishi kerak
    if (d.coastal) {
      let wet = false;
      for (let y = ty - 1; y <= ty + d.h && !wet; y++) for (let x = tx - 1; x <= tx + d.w; x++) if (x >= 0 && y >= 0 && x < S.W && y < S.H && S.terrain[y * S.W + x] === TB.T.WATER) { wet = true; break; }
      if (!wet) return false;
    }
    if (opts.ignoreAdj) return true;
    // O'z binolariga yaqin bo'lishi kerak (devor qurish maydonini kengaytirmaydi)
    for (const e of S.entities) {
      if (e.dead || e.t !== 'b' || e.owner !== owner || e.kind === 'house' || e.kind === 'wall' || e.kind === 'workshop') continue;
      const gx = Math.max(e.tx - (tx + d.w), tx - (e.tx + e.w), 0);
      const gy = Math.max(e.ty - (ty + d.h), ty - (e.ty + e.h), 0);
      if (Math.max(gx, gy) <= (d.naval ? 8 : d.wall ? 6 : 3)) return true;
    }
    return false;
  };

  // cat: 'building' yoki 'defense'; berilmasa tayyor turgan birinchi navbat olinadi
  E.place = function (S, owner, tx, ty, cat) {
    const qs = S.players[owner].queues;
    if (!cat) cat = TB.STRUCT_CATS.find((c) => qs[c] && qs[c].ready) || 'building';
    const q = qs[cat];
    if (!q || !q.ready || !q.list.length) return null;
    const kind = q.list[0];
    if (!E.canPlace(S, owner, kind, tx, ty)) return null;
    const b = E.createBuilding(S, owner, kind, tx, ty, false);
    q.list.shift(); q.ready = false; q.progress = 0;
    S.players[owner].stats.buildingsBuilt++;
    if (kind === 'refinery') {
      const ex = TB.Path.nearestFree(S, tx + 1, ty + d_h(kind), tx, ty, 5);
      if (ex) {
        const h = E.createUnit(S, owner, 'harvester', ex[0] * T + T / 2, ex[1] * T + T / 2);
        h.htimer = 1.5; h.hs = 'wait';
      }
    }
    TB.Audio.play('place', b.x, b.y);
    return b;
  };
  function d_h(kind) { return TB.BUILDINGS[kind].h; }
  // Devor chizig'i: birinchi bo'lak navbatdagi tayyor devor, qolganlari darhol pulga quriladi
  E.wallLine = function (tx0, ty0, tx1, ty1) {
    const pts = [], dx = tx1 - tx0, dy = ty1 - ty0;
    // to'g'ri chiziq: asosiy o'q bo'ylab, keyin burchak (L shakl)
    if (Math.abs(dx) >= Math.abs(dy)) {
      for (let i = 0; i <= Math.abs(dx); i++) pts.push([tx0 + Math.sign(dx) * i, ty0]);
      for (let i = 1; i <= Math.abs(dy); i++) pts.push([tx1, ty0 + Math.sign(dy) * i]);
    } else {
      for (let i = 0; i <= Math.abs(dy); i++) pts.push([tx0, ty0 + Math.sign(dy) * i]);
      for (let i = 1; i <= Math.abs(dx); i++) pts.push([tx0 + Math.sign(dx) * i, ty1]);
    }
    return pts.slice(0, 40);
  };
  E.placeWallLine = function (S, owner, tx0, ty0, tx1, ty1) {
    const q = S.players[owner].queues.defense;
    if (!q || !q.ready || q.list[0] !== 'wall') return 0;
    const pts = E.wallLine(tx0, ty0, tx1, ty1);
    let n = 0;
    const firstIdx = pts.findIndex(([x, y]) => E.canPlace(S, owner, 'wall', x, y));
    if (firstIdx < 0 || !E.place(S, owner, pts[firstIdx][0], pts[firstIdx][1], 'defense')) return 0;
    n = 1;
    const p = S.players[owner], cost = E.costOf(S, owner, 'wall');
    for (let i = firstIdx + 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (p.credits < cost) break;
      if (!E.canPlace(S, owner, 'wall', x, y)) continue;
      p.credits -= cost; E.createBuilding(S, owner, 'wall', x, y, false); p.stats.buildingsBuilt++; n++;
    }
    return n;
  };

  E.computePower = function (S) {
    for (let o = 0; o < S.players.length; o++) {
      let prod = 0, use = 0;
      for (const e of S.entities) {
        if (e.dead || e.t !== 'b' || e.owner !== o) continue;
        const pw = TB.BUILDINGS[e.kind].power;
        // Qurilayotgan bino hali energiya bermaydi, lekin iste'moli darhol hisobga olinadi (oldindan ogohlantirish)
        if (pw > 0) {
          if (e.built < 1) continue;
          prod += pw * (0.5 + 0.5 * e.hp / TB.BUILDINGS[e.kind].hp);
        } else if (pw < 0) use -= pw;
      }
      const p = S.players[o];
      p.power = Math.round(prod); p.powerUsed = use; p.lowPower = use > prod;
    }
  };

  // Birliklar bir-birining ustiga chiqmasligi uchun itarish
  E.separate = function (S) {
    const grid = new Map();
    const units = [];
    for (const e of S.entities) {
      if (e.dead || e.t !== 'u') continue;
      units.push(e);
      const k = ((e.x / 48) | 0) + ',' + ((e.y / 48) | 0);
      let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(e);
    }
    for (const u of units) {
      const ru = TB.UNITS[u.kind].radius;
      const cx = (u.x / 48) | 0, cy = (u.y / 48) | 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const a = grid.get(cx + ox + ',' + (cy + oy));
        if (!a) continue;
        for (const v of a) {
          if (v.id <= u.id || E.isAir(u) !== E.isAir(v) || !!TB.UNITS[u.kind].naval !== !!TB.UNITS[v.kind].naval) continue;
          const rv = TB.UNITS[v.kind].radius;
          let dx = v.x - u.x, dy = v.y - u.y;
          let d = Math.hypot(dx, dy);
          const min = (ru + rv) * 0.8;
          if (d >= min) continue;
          if (d < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy); }
          const push = min - d;
          const nx = dx / d, ny = dy / d;
          // Kim chetga chiqadi: harakatdagi birlik turganni surib yubormaydi, o'zi aylanib o'tadi;
          // kichik birlik (robot) katta texnikani itarmaydi. Ikkalasi ham turgan bo'lsa — sekin ajraladi.
          const mu = !!u.path, mv = !!v.path;
          // manzilga yetib qolgan (2 katak ichida) birlik o'z guruhdoshlari orasiga sekin kiradi
          const near = (m) => { const g = m.path && m.path[m.path.length - 1]; return g && Math.hypot(g.x - m.x, g.y - m.y) < T * 2.5; };
          if (mu !== mv && !(u.owner === v.owner && near(mu ? u : v))) {
            // faqat harakatdagisi chetga suriladi va yon tomonga sirpanib aylanib o'tadi
            const m = mu ? u : v, sgn = mu ? -1 : 1;
            const px = nx * sgn, py = ny * sgn;               // turgan birlikdan harakatdagisiga
            const wp = m.path[m.pi] || m.path[m.path.length - 1];
            let hx = wp ? wp.x - m.x : 0, hy = wp ? wp.y - m.y : 0; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
            // yo'nalish to'siqqa qarab bo'lsa — o'ng tomonga burilib o'tadi
            const head = -(px * hx + py * hy);
            let sx = -hy, sy = hx; if (sx * px + sy * py < 0) { sx = -sx; sy = -sy; }
            const slide = head > 0.3 ? push * 0.9 : 0;
            tryShift(S, m, px * push + sx * slide, py * push + sy * slide);
            continue;
          }
          // ikkalasi ham turgan yoki ikkalasi ham harakatda: kichigi kattasini kamroq suradi
          const k = mu ? 0.5 : 0.25, sum = ru + rv;
          const um = rv / sum * k * 2, vm = ru / sum * k * 2;
          tryShift(S, u, -nx * push * um, -ny * push * um);
          tryShift(S, v, nx * push * vm, ny * push * vm);
        }
      }
    }
  };
  function tryShift(S, u, dx, dy) {
    const nx = u.x + dx, ny = u.y + dy;
    const tx = Math.floor(nx / T), ty = Math.floor(ny / T);
    if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) return;
    const mode = E.moveMode(u.kind), ni = ty * S.W + tx;
    if (!TB.Path.passable(S, ni, mode)) return;
    // itarilganda ham jarlik devoridan o'tib ketmaydi
    const ci = Math.floor(u.y / T) * S.W + Math.floor(u.x / T);
    if (ci !== ni && !TB.Path.step(S, ci, ni, mode)) return;
    u.x = nx; u.y = ny;
  }

  return E;
})();
