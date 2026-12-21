'use strict';
// Kompyuter raqib (AI)
TB.AI = (function () {
  const T = TB.TILE;
  const E = () => TB.E;
  const PLAN = [
    ['power', 1], ['refinery', 1], ['barracks', 1], ['power', 2], ['factory', 1], ['turret', 1],
    ['refinery', 2], ['depot', 1], ['radar', 1], ['power', 3], ['turret', 2], ['cannon', 1], ['AA', 1], ['tech', 1],
    ['power', 4], ['airfield', 1], ['shipyard', 1], ['cannon', 2], ['LAB', 1], ['SUPP', 1], ['howitzer', 1], ['seafort', 1], ['AA', 2], ['power', 5], ['power', 6], ['SUPER', 1], ['barracks', 2],
    ['power', 7], ['factory', 2], ['turret', 3], ['cannon', 3], ['power', 8],
  ];

  function create(difficulty) {
    const D = TB.DIFFICULTY[difficulty];
    return { t: 0, waveSize: D.wave, nextWave: D.firstWave, attacked: null, waves: 0, gather: null, mcvT: 0, skip: {}, engT: 0 };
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

  // AI ham tuman bilan cheklangan: faqat o'z birlik va binolari ko'rgan narsani biladi.
  // Ko'rilgan binolar eslab qolinadi, birliklar esa faqat hozir ko'rinib turgan bo'lsa hisobga olinadi.
  function updateVision(S) {
    const ai = S.ai;
    ai.seen = ai.seen || new Set();
    ai.inSight = new Set();
    const eyes = [];
    for (const e of S.entities) if (!e.dead && e.owner === 1) eyes.push([e.x, e.y, (TB.E.def(e).sight + 1) * T]);
    for (const e of S.entities) {
      if (e.dead || e.owner !== 0) continue;
      for (const [x, y, r] of eyes) {
        if (Math.abs(e.x - x) < r && Math.abs(e.y - y) < r && Math.hypot(e.x - x, e.y - y) < r) {
          ai.inSight.add(e.id);
          if (e.t === 'b') ai.seen.add(e.id);
          break;
        }
      }
    }
  }
  function known(S, e) { return S.ai.inSight.has(e.id) || (e.t === 'b' && S.ai.seen.has(e.id) && e.owner === 0); }
  // O'yinchining boshlang'ich joyi (1 ga 1 jangda hamma biladi) — razvedka nishoni
  function playerHome(S) {
    const st = S.starts && S.starts[0];
    return st ? { x: st.x * T + T / 2, y: st.y * T + T / 2 } : { x: S.W * T * 0.2, y: S.H * T * 0.8 };
  }

  function enemyTarget(S, from, navalOnly) {
    let best = null, bd = 1e9;
    for (const e of S.entities) {
      if (e.dead || e.owner !== 0 || TB.E.isAir(e) || !known(S, e)) continue;
      if (navalOnly && !nearWater(S, e, 4)) continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y) + (e.t === 'u' ? 300 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best || (navalOnly ? null : playerHome(S));
  }

  // Nishon yonida (r katak ichida) suv bormi — kemalar faqat shunday nishonga yuboriladi
  function nearWater(S, e, r) {
    const cx = Math.floor(e.x / T), cy = Math.floor(e.y / T);
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (x >= 0 && y >= 0 && x < S.W && y < S.H && S.terrain[y * S.W + x] === TB.T.WATER) return true;
    }
    return false;
  }

  function repairBase(S, p) {
    for (const e of S.entities) {
      if (!e.dead && e.owner === 1 && e.t === 'b' && e.hp < TB.BUILDINGS[e.kind].hp * 0.6 && p.credits > 500) e.repairing = true;
    }
  }

  function update(S, dt) {
    const ai = S.ai;
    ai.t -= dt;
    if (ai.t > 0) return;
    ai.t = 1;
    const p = S.players[1];
    // 'off': hech narsa qurmaydi va hujum qilmaydi, faqat turgan joyida himoyalanadi va binolarini ta'mirlaydi
    if (ai.mode === 'off') { repairBase(S, p); return; }
    updateVision(S);
    const D = TB.DIFFICULTY[S.difficulty];
    const counts = S.cache[1].counts;
    const base = anyBase(S);
    const playerBase = playerHome(S);
    // Bazasi yonida suv bo'lmasa, Kema zavodi rejadan chiqariladi
    if (base && ai.water === undefined) ai.water = nearWater(S, base, 14);

    // MCV bo'lsa — joylashtirish
    for (const u of S.entities) {
      if (u.dead || u.owner !== 1 || u.kind !== 'mcv') continue;
      if (!E().deploy(S, u) && !u.path) E().orderMove(S, u, u.x + (Math.random() - 0.5) * T * 6, u.y + (Math.random() - 0.5) * T * 6);
    }
    if (!base) return;
    const hq = myHQ(S);

    // 1. Qurilish: binolar va mudofaa alohida navbatda, parallel quriladi
    const sup = p.faction === 0 ? 'orbital' : 'missile';
    const lab = p.faction === 0 ? 'railgun' : 'vortex';
    const aa = p.faction === 0 ? 'ironshield' : 'flak', supp = p.faction === 0 ? 'forcegen' : 'bazaar';
    for (const cat of TB.STRUCT_CATS) {
      const bq = p.queues[cat];
      if (bq.ready) {
        const kind = bq.list[0];
        const isDef = cat === 'defense' && !TB.BUILDINGS[kind].superweapon;
        const center = isDef ? {
          x: base.x + (playerBase.x - base.x) * 0.18, y: base.y + (playerBase.y - base.y) * 0.18,
        } : base;
        const spot = findSpot(S, kind, center, isDef ? playerBase : null);
        if (spot) E().place(S, 1, spot[0], spot[1], cat);
        else { E().cancel(S, 1, kind); ai.skip = ai.skip || {}; ai.skip[kind] = S.time + 240; }
      } else if (!bq.list.length && hq) {
        let next = null;
        if (cat === 'building' && p.powerUsed + 40 > p.power && (counts.power || 0) < 10) next = 'power';
        else {
          for (let [k, n] of PLAN) {
            if (k === 'SUPER') k = sup;
            if (k === 'LAB') k = lab;
            if (k === 'AA') k = aa;
            if (k === 'SUPP') k = supp;
            if (E().catOf(k) !== cat) continue;
            if (ai.skip[k] && S.time < ai.skip[k]) continue;
            if ((k === 'shipyard' || k === 'seafort') && !ai.water) continue;
            if ((counts[k] || 0) < n && E().available(S, 1, k).ok) { next = k; break; }
          }
          if (!next && p.credits > 2500) {
            if (cat === 'defense' && (counts.turret || 0) + (counts.cannon || 0) < 12) next = Math.random() < 0.5 ? 'turret' : 'cannon';
            else if (cat === 'building' && (counts.power || 0) < 10) next = 'power';
          }
        }
        if (next && E().available(S, 1, next).ok) E().enqueue(S, 1, next);
      }
    }

    // 2. Yig'uvchilar
    let harvesters = 0, army = [];
    for (const e of S.entities) {
      if (e.dead || e.owner !== 1 || e.t !== 'u') continue;
      if (e.kind === 'harvester') harvesters++;
      else if (TB.UNITS[e.kind].weapon || TB.UNITS[e.kind].healer) army.push(e);
    }
    const vq = p.queues.vehicle, iq = p.queues.infantry;
    const wantHarv = Math.min(6, Math.ceil((counts.refinery || 0) * 1.5));
    const queuedHarv = vq.list.filter((k) => k === 'harvester').length;
    if (counts.factory && harvesters + queuedHarv < wantHarv) E().enqueue(S, 1, 'harvester');

    // 3. Qo'shin
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    // Qurilish navbatda bo'lsa, pulni binolar uchun saqlash
    const reserve = TB.STRUCT_CATS.some((c) => p.queues[c].list.length && !p.queues[c].ready) ? 1200 : 0;
    // Koloniya birligi: hali yo'q bo'lsa, ochilishi bilan bittasini navbatga qo'yish
    if (counts.tech && p.colony) {
      const ck = Object.keys(TB.UNITS).find((k) => TB.UNITS[k].colony === p.colony);
      if (ck && !S.entities.some((e) => !e.dead && e.owner === 1 && e.kind === ck) && E().available(S, 1, ck).ok && !p.queues[TB.UNITS[ck].cat].list.includes(ck)) E().enqueue(S, 1, ck);
    }
    if (counts.barracks && iq.list.length < 2 && p.credits > 300 + reserve) {
      const inf = ['rifle', 'rifle', 'rocket'];
      if (p.faction === 1) inf.push('grenad', 'grenad');
      else if (counts.radar) inf.push('sniper');
      if (counts.tech) inf.push(p.faction === 0 ? 'shadow' : 'guard', p.faction === 0 ? 'rifle' : 'guard');
      // Dala shifokori: qo'shinda bittadan ortiq emas
      if (counts.tech && E().available(S, 1, 'medic').ok && S.entities.filter((e) => !e.dead && e.owner === 1 && e.kind === 'medic').length < 2) inf.push('medic');
      // Vaqti-vaqti bilan muhandis
      const engs = S.entities.filter((e) => !e.dead && e.owner === 1 && e.kind === 'engineer').length;
      // Tadqiqot markazidan keyin fraksiya robotini kamida bir marta albatta tayyorlaydi
      const sigInf = p.faction === 0 ? 'shadow' : 'guard';
      ai.made = ai.made || {};
      if (counts.tech && !ai.made[sigInf] && E().available(S, 1, sigInf).ok) { E().enqueue(S, 1, sigInf); ai.made[sigInf] = 1; }
      else if (S.time > 200 && engs < 1 && p.credits > 1200 && Math.random() < 0.25) E().enqueue(S, 1, 'engineer');
      else E().enqueue(S, 1, pick(inf));
    }
    if (counts.factory && vq.list.length < 2 && p.credits > 800 + reserve) {
      const opts = ['ltank', 'ltank', 'scout'];
      if (counts.tech) opts.push('htank', 'htank', p.faction === 0 ? 'laser' : 'flame', p.faction === 0 ? 'laser' : 'flame');
      if (counts.radar) opts.push('arty');
      for (const k of ['cryo', 'rtruck']) if (counts.tech && E().available(S, 1, k).ok) opts.push(k, k);
      // fraksiya tanki ham kamida bir marta
      const sigVeh = p.faction === 0 ? 'laser' : 'flame';
      ai.made = ai.made || {};
      if (counts.tech && !ai.made[sigVeh] && E().available(S, 1, sigVeh).ok) { E().enqueue(S, 1, sigVeh); ai.made[sigVeh] = 1; }
      else E().enqueue(S, 1, pick(opts));
    }
    if (counts.airfield && !p.queues.air.list.length && p.credits > 1500 && Math.random() < 0.5) {
      const plane = p.faction === 0 ? 'jet' : 'bomber';
      const planes = [plane]; if (E().available(S, 1, 'drone').ok) planes.push('drone');
      const pp = pick(planes);
      E().enqueue(S, 1, counts.tech && Math.random() < 0.5 && E().available(S, 1, pp).ok ? pp : 'heli');
    }
    if (counts.shipyard && !p.queues.naval.list.length && p.credits > 1200 && Math.random() < 0.4) {
      const ships = ['gunboat'];
      if (counts.radar) ships.push('destroyer');
      if (counts.tech) ships.push(p.faction === 0 ? 'cruiser' : 'sub');
      E().enqueue(S, 1, pick(ships));
    }

    // Superqurol: o'yinchining eng zich binolar to'plamiga
    for (const b of S.entities) {
      if (b.dead || b.owner !== 1 || b.t !== 'b' || !TB.BUILDINGS[b.kind].superweapon) continue;
      if (b.charge < TB.BUILDINGS[b.kind].superweapon.charge) continue;
      let best = null, bs = 0;
      const mine = S.entities.filter((e) => !e.dead && e.owner === 0 && (e.t === 'b' || TB.UNITS[e.kind].weapon) && known(S, e));
      for (const c of mine) {
        let sc = 0;
        for (const e of mine) if (Math.hypot(e.x - c.x, e.y - c.y) < T * 3.5) sc += e.t === 'b' ? 3 : 1;
        if (sc > bs) { bs = sc; best = c; }
      }
      if (best) E().fireSuper(S, b, best.x, best.y);
    }

    // Muhandislar: eng yaqin o'yinchi binosini egallash
    for (const u of S.entities) {
      if (u.dead || u.owner !== 1 || u.kind !== 'engineer' || u.order.type === 'capture') continue;
      let best = null, bd = 1e9;
      for (const e of S.entities) {
        const shop = e.kind === 'workshop' && e.owner !== 1;   // neytral yoki o'yinchining Ustaxonasi
        if (e.dead || e.t !== 'b' || (e.owner !== 0 && !shop) || (e.owner === 0 && !known(S, e)) || e.kind === 'wall') continue;
        const d = Math.hypot(e.x - u.x, e.y - u.y) + (e.kind === 'turret' || e.kind === 'cannon' ? 2000 : 0) - (shop ? 1500 : 0);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) E().orderEnter(S, u, best);
    }

    // Piyodalarni yaqin neytral binolarga joylash
    ai.garT = (ai.garT || 0) - 1;
    if (ai.garT <= 0) {
      ai.garT = 20;
      const house = S.entities.find((e) => !e.dead && e.kind === 'house' && (e.owner === 2 || e.owner === 1) && e.garrison.length < TB.E.garCap(e) && Math.hypot(e.x - base.x, e.y - base.y) < T * 26);
      if (house) {
        const inf = S.entities.filter((e) => !e.dead && e.owner === 1 && TB.UNITS[e.kind] && TB.UNITS[e.kind].infantry && TB.UNITS[e.kind].weapon && !TB.UNITS[e.kind].big && !e.wave && e.order.type === 'idle').slice(0, Math.min(2, TB.E.garCap(house) - house.garrison.length));
        for (const u of inf) { u.garrisoning = true; E().orderEnter(S, u, house); }
      }
    }

    // Yig'ilish nuqtasi
    const gx = base.x + (playerBase.x - base.x) * 0.22, gy = base.y + (playerBase.y - base.y) * 0.22;
    ai.gather = { x: gx, y: gy };

    // Og'ir shikastlanganlarni chekintirish: texnika ustaxonaga (yo'q bo'lsa zavodga), piyoda ham ustaxonaga
    const mine = (k) => S.entities.find((e) => !e.dead && e.owner === 1 && e.kind === k && e.built >= 1);
    const depot = mine('depot') || mine('factory'), hosp = mine('depot');
    for (const u of army) {
      const d = TB.UNITS[u.kind];
      if (d.air || d.naval) continue;
      const shop = d.infantry ? hosp : depot;
      if (d.infantry && !shop) continue;
      if (!u.retreat && shop && u.hp < d.hp * 0.3) {
        u.retreat = true; u.wave = false; u.target = 0;
        E().orderMove(S, u, (shop.tx + shop.w / 2) * T + (Math.random() - 0.5) * T * 3, (shop.ty + shop.h + 1.5) * T);
      } else if (u.retreat && (u.hp >= d.hp * 0.9 || !shop)) u.retreat = false;
    }
    const fighting = army.filter((u) => !u.retreat);

    // 4. Mudofaa
    if (ai.attacked && S.time - ai.attacked.t < 4) {
      const a = ai.attacked;
      for (const u of fighting) {
        if (u.wave) continue;
        if (Math.hypot(u.x - base.x, u.y - base.y) < T * 22 && (u.order.type === 'idle')) {
          E().orderMove(S, u, a.x, a.y, true);
        }
      }
    }

    // 5. Hujum to'lqinlari
    // Kemalar quruqlikdagi to'lqinga qo'shilmaydi: ular faqat suv yonidagi nishonlarga boradi
    const idle = fighting.filter((u) => !u.wave && !TB.UNITS[u.kind].naval);
    const ships = fighting.filter((u) => !u.wave && TB.UNITS[u.kind].naval && u.order.type === 'idle' && !u.target);
    if (ships.length && S.time >= ai.nextWave - 1) {
      const nt = enemyTarget(S, ships[0], true);
      if (nt) for (const u of ships) { u.wave = true; E().orderMove(S, u, nt.x, nt.y, true); }
    }
    for (const u of idle) {
      if (u.order.type === 'idle' && !u.target && Math.hypot(u.x - gx, u.y - gy) > T * 5 && !TB.UNITS[u.kind].naval) {
        E().orderMove(S, u, gx + (Math.random() - 0.5) * T * 4, gy + (Math.random() - 0.5) * T * 4, true);
      }
    }
    if (ai.mode !== 'defend' && S.time >= ai.nextWave && idle.length >= ai.waveSize) {
      const tgt = enemyTarget(S, base);
      if (tgt) {
        for (const u of idle) { u.wave = true; E().orderMove(S, u, tgt.x, tgt.y, true); }
        ai.waves++;
        ai.waveSize = Math.min(D.waveMax, ai.waveSize + D.waveGrow);
        ai.nextWave = S.time + (ai.waveEvery || 60);
        S.events.push({ type: 'alert', text: "Duşman hujumga ötdi!", x: base.x, y: base.y, silent: true });
      }
    }
    // Hujumdagi birliklarga yangi nishon
    for (const u of fighting) {
      if (!u.wave || u.order.type !== 'idle' || u.target) continue;
      const naval = TB.UNITS[u.kind].naval;
      const tgt = enemyTarget(S, u, naval);
      if (tgt && Math.hypot(tgt.x - u.x, tgt.y - u.y) > T * 2) E().orderMove(S, u, tgt.x, tgt.y, true);
      else if (naval) u.wave = false;
    }

    // Shtab yo'q bo'lsa — MCV qurish
    if (!hq && counts.factory && !vq.list.includes('mcv') && !S.entities.some((e) => !e.dead && e.owner === 1 && e.kind === 'mcv')) {
      p.credits += vq.progress;
      vq.list.unshift('mcv');
      vq.progress = 0;
    }

    // Shikastlangan binolarni ta'mirlash
    repairBase(S, p);
  }

  return { create, update };
})();
