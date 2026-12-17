'use strict';
// Kompyuter raqib (AI)
TB.AI = (function () {
  const T = TB.TILE;
  const E = () => TB.E;
  const PLAN = [
    ['power', 1], ['refinery', 1], ['barracks', 1], ['power', 2], ['factory', 1], ['turret', 1],
    ['refinery', 2], ['radar', 1], ['power', 3], ['turret', 2], ['cannon', 1], ['tech', 1],
    ['power', 4], ['cannon', 2], ['barracks', 2], ['power', 5], ['factory', 2], ['turret', 3], ['cannon', 3], ['power', 6],
  ];

  function create(difficulty) {
    const D = TB.DIFFICULTY[difficulty];
    return { t: 0, waveSize: D.wave, nextWave: D.firstWave, attacked: null, waves: 0, gather: null, mcvT: 0 };
  }

  function myHQ(S) { return S.entities.find((e) => !e.dead && e.t === 'b' && e.owner === 1 && e.kind === 'hq'); }
  function anyBase(S) { return myHQ(S) || S.entities.find((e) => !e.dead && e.t === 'b' && e.owner === 1); }

  function findSpot(S, kind, center, preferToward) {
    const d = TB.BUILDINGS[kind];
    const cx = Math.floor(center.x / T), cy = Math.floor(center.y / T);
    let best = null, bd = 1e9;
    for (let r = 2; r <= 16; r++) {
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        const tx = x - (d.w >> 1), ty = y - (d.h >> 1);
        if (!E().canPlace(S, 1, kind, tx, ty)) continue;
        // Binolar orasida yo'lak qoldirish
        let clear = true;
        for (let yy = ty - 1; yy <= ty + d.h && clear; yy++) for (let xx = tx - 1; xx <= tx + d.w; xx++) {
          if (xx < 0 || yy < 0 || xx >= S.W || yy >= S.H) continue;
          if (S.bld[yy * S.W + xx]) { clear = false; break; }
        }
        if (!clear && d.w > 1) continue;
        let score = r + Math.random() * 2;
        if (preferToward) score += Math.hypot(x - preferToward.x / T, y - preferToward.y / T) * 0.35;
        if (score < bd) { bd = score; best = [tx, ty]; }
      }
      if (best && r > 4) break;
    }
    return best;
  }

  function enemyTarget(S, from) {
    let best = null, bd = 1e9;
    for (const e of S.entities) {
      if (e.dead || e.owner !== 0) continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y) + (e.t === 'u' ? 300 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function update(S, dt) {
    const ai = S.ai;
    ai.t -= dt;
    if (ai.t > 0) return;
    ai.t = 1;
    const p = S.players[1];
    const D = TB.DIFFICULTY[S.difficulty];
    const counts = S.cache[1].counts;
    const base = anyBase(S);
    const playerBase = S.entities.find((e) => !e.dead && e.owner === 0 && e.t === 'b') || { x: S.W * T * 0.2, y: S.H * T * 0.8 };

    // MCV bo'lsa — joylashtirish
    for (const u of S.entities) {
      if (u.dead || u.owner !== 1 || u.kind !== 'mcv') continue;
      if (!E().deploy(S, u) && !u.path) E().orderMove(S, u, u.x + (Math.random() - 0.5) * T * 6, u.y + (Math.random() - 0.5) * T * 6);
    }
    if (!base) return;
    const hq = myHQ(S);

    // 1. Qurilish
    const bq = p.queues.building;
    if (bq.ready) {
      const kind = bq.list[0];
      const isDef = kind === 'turret' || kind === 'cannon';
      const center = isDef ? {
        x: base.x + (playerBase.x - base.x) * 0.18, y: base.y + (playerBase.y - base.y) * 0.18,
      } : base;
      const spot = findSpot(S, kind, center, isDef ? playerBase : null);
      if (spot) E().place(S, 1, spot[0], spot[1]);
      else { E().cancel(S, 1, kind); }
    } else if (!bq.list.length && hq) {
      let next = null;
      if (p.powerUsed + 40 > p.power && (counts.power || 0) < 10) next = 'power';
      else {
        for (const [k, n] of PLAN) if ((counts[k] || 0) < n) { next = k; break; }
        if (!next && p.credits > 2500) next = ['turret', 'cannon', 'power'][Math.floor(Math.random() * 3)];
      }
      if (next && E().available(S, 1, next).ok) E().enqueue(S, 1, next);
    }

    // 2. Yig'uvchilar
    let harvesters = 0, army = [];
    for (const e of S.entities) {
      if (e.dead || e.owner !== 1 || e.t !== 'u') continue;
      if (e.kind === 'harvester') harvesters++;
      else if (TB.UNITS[e.kind].weapon) army.push(e);
    }
    const vq = p.queues.vehicle, iq = p.queues.infantry;
    const wantHarv = Math.min(6, Math.ceil((counts.refinery || 0) * 1.5));
    const queuedHarv = vq.list.filter((k) => k === 'harvester').length;
    if (counts.factory && harvesters + queuedHarv < wantHarv) E().enqueue(S, 1, 'harvester');

    // 3. Qo'shin
    if (counts.barracks && iq.list.length < 2 && p.credits > 250) {
      E().enqueue(S, 1, Math.random() < 0.6 ? 'rifle' : 'rocket');
    }
    if (counts.factory && vq.list.length < 2 && p.credits > 700) {
      const opts = ['ltank', 'ltank', 'scout'];
      if (counts.tech) opts.push('htank', 'htank');
      if (counts.radar) opts.push('arty');
      E().enqueue(S, 1, opts[Math.floor(Math.random() * opts.length)]);
    }

    // Yig'ilish nuqtasi
    const gx = base.x + (playerBase.x - base.x) * 0.22, gy = base.y + (playerBase.y - base.y) * 0.22;
    ai.gather = { x: gx, y: gy };

    // 4. Mudofaa
    if (ai.attacked && S.time - ai.attacked.t < 4) {
      const a = ai.attacked;
      for (const u of army) {
        if (u.wave) continue;
        if (Math.hypot(u.x - base.x, u.y - base.y) < T * 22 && (u.order.type === 'idle')) {
          E().orderMove(S, u, a.x, a.y, true);
        }
      }
    }

    // 5. Hujum to'lqinlari
    const idle = army.filter((u) => !u.wave);
    for (const u of idle) {
      if (u.order.type === 'idle' && !u.target && Math.hypot(u.x - gx, u.y - gy) > T * 5) {
        E().orderMove(S, u, gx + (Math.random() - 0.5) * T * 4, gy + (Math.random() - 0.5) * T * 4, true);
      }
    }
    if (S.time >= ai.nextWave && idle.length >= ai.waveSize) {
      const tgt = enemyTarget(S, base);
      if (tgt) {
        for (const u of idle) { u.wave = true; E().orderMove(S, u, tgt.x, tgt.y, true); }
        ai.waves++;
        ai.waveSize = Math.min(D.waveMax, ai.waveSize + D.waveGrow);
        ai.nextWave = S.time + 60;
        S.events.push({ type: 'alert', text: "Dushman hujumga o'tdi!", x: base.x, y: base.y, silent: true });
      }
    }
    // Hujumdagi birliklarga yangi nishon
    for (const u of army) {
      if (!u.wave || u.order.type !== 'idle' || u.target) continue;
      const tgt = enemyTarget(S, u);
      if (tgt) E().orderMove(S, u, tgt.x, tgt.y, true);
    }

    // Shtab yo'q bo'lsa — MCV qurish
    if (!hq && counts.factory && !vq.list.includes('mcv') && !S.entities.some((e) => !e.dead && e.owner === 1 && e.kind === 'mcv')) {
      p.credits += vq.progress;
      vq.list.unshift('mcv');
      vq.progress = 0;
    }

    // Shikastlangan binolarni ta'mirlash
    for (const e of S.entities) {
      if (!e.dead && e.owner === 1 && e.t === 'b' && e.hp < TB.BUILDINGS[e.kind].hp * 0.6 && p.credits > 500) e.repairing = true;
    }
  }

  return { create, update };
})();
