'use strict';
// O'yin holati, asosiy tsikl, saqlash/yuklash, g'alaba shartlari
TB.Game = (function () {
  const T = TB.TILE;

  function mkPlayer(owner, difficulty, faction, colony = null) {
    const D = TB.DIFFICULTY[difficulty];
    return {
      owner, faction, colony,
      credits: owner === 0 ? 5000 : D.credits,
      power: 0, powerUsed: 0, lowPower: false,
      queues: {
        building: { list: [], progress: 0, ready: false },
        defense: { list: [], progress: 0, ready: false },
        infantry: { list: [], progress: 0, ready: false },
        vehicle: { list: [], progress: 0, ready: false },
        air: { list: [], progress: 0, ready: false },
        naval: { list: [], progress: 0, ready: false },
      },
      primary: {},
      incomeMult: owner === 0 ? 1 : D.income,
      buildMult: owner === 0 ? 1 : D.build,
      dmgMult: 1,
      stats: {
        unitsBuilt: 0, unitsLost: 0, unitsKilled: 0, buildingsBuilt: 0,
        buildingsLost: 0, buildingsDestroyed: 0, harvested: 0,
      },
    };
  }

  // mapData: tayyor xarita (TB.Map.ready); berilmasa, seed dan protsedural xarita yaratiladi (eski saqlashlar va kampaniya)
  function baseState(seed, size, difficulty, faction = 0, shape = 'rect', colonies = [null, null], relief = true, mapData = null) {
    const m = mapData ? TB.Map.fromData(mapData) : TB.Map.generate(seed, size, shape, relief);
    return {
      seed, size: m.size || size, difficulty, mapId: mapData ? mapData.id : null, slots: m.slots || [], W: m.W, H: m.H, terrain: m.terrain, ore: m.ore, wells: m.wells, starts: m.starts, shape: m.shape, rect: m.rect,
      height: m.height, ramp: m.ramp, relief, bridgeSpots: m.bridges || [], brg: new Uint8Array(m.W * m.H), ruins: [],
      bld: new Int32Array(m.W * m.H), explored: new Uint8Array(m.W * m.H), visible: new Uint8Array(m.W * m.H),
      entities: [], byId: new Map(), nextId: 1, projectiles: [], effects: [], events: [],
      time: 0, players: [mkPlayer(0, difficulty, faction, colonies[0]), mkPlayer(1, difficulty, 1 - faction, colonies[1]), mkPlayer(2, difficulty, 2)],
      ai: TB.AI.create(difficulty), strikes: [],
      cache: [{ counts: {} }, { counts: {} }, { counts: {} }], over: false, wellT: 0, visT: 0, winT: 0, lastAlert: -99,
    };
  }

  function newState(opts) {
    const faction = opts.faction || 0;
    TB.setFactions(faction);
    // Tezkor jang: tayyor xarita (mapId). Eski chaqiruvlar (seed + size) uchun protsedural xarita
    const md = TB.Map.ready(opts.mapId);
    const seed = md ? md.id : opts.seed;
    // Koloniya: o'yinchi tanlagani (yoki fraksiyaning birinchisi); AI uchun xarita raqamidan tasodifiy
    const mine = TB.coloniesOf(faction), theirs = TB.coloniesOf(1 - faction);
    const col0 = (TB.colony(opts.colony) && TB.colony(opts.colony).faction === faction) ? opts.colony : mine[0].id;
    const col1 = opts.aiColony && TB.colony(opts.aiColony) ? opts.aiColony : theirs[Math.abs(seed * 7 + 3) % theirs.length].id;
    const S = baseState(seed, md ? md.size : opts.size, opts.difficulty, faction, 'rect', [col0, col1], true, md);
    S.starts.forEach((s, owner) => {
      TB.E.createBuilding(S, owner, 'hq', s.x - 1, s.y - 1, true);
      const dx = owner === 0 ? 1 : -1, dy = owner === 0 ? -1 : 1;
      const spots = [[3, 2], [3, 3], [2, 3], [4, 2], [2, 4]];
      const kinds = ['ltank', 'rifle', 'rifle', 'rifle', 'rocket'];
      kinds.forEach((k, i) => {
        const [ox, oy] = spots[i];
        const p = TB.Path.nearestFree(S, s.x + ox * dx, s.y + oy * dy, s.x, s.y, 5);
        if (p) TB.E.createUnit(S, owner, k, p[0] * T + T / 2, p[1] * T + T / 2);
      });
    });
    placeHouses(S);
    for (const br of S.bridgeSpots) TB.E.createBridge(S, br.tiles);
    return S;
  }

  // Kampaniya missiyasi
  function newMission(m, difficulty) {
    TB.setFactions(m.faction);
    // Kampaniyada koloniya bobga bog'langan: hikoya o'zgarmaydi
    // Kampaniya xaritalari hozircha tekis (missiyalar tekis xaritaga moslab yozilgan)
    const S = baseState(m.seed, m.size, difficulty, m.faction, 'rect', [m.colony || TB.coloniesOf(m.faction)[0].id, m.aiColony || TB.coloniesOf(1 - m.faction)[0].id], !!m.relief);
    TB.Campaign.setup(S, m);
    placeHouses(S);
    return S;
  }

  // Neytral fuqaro binolari (simmetrik juftlar)
  function placeHouses(S) {
    if (S.mapId) return placeHousesFree(S);
    const R = TB.U.rng(S.seed + 99);
    const n = S.size >= 64 ? 4 : 2;
    let placed = 0;
    for (let tries = 0; tries < 80 && placed < n; tries++) {
      const fx = 0.2 + R() * 0.6, fy = 0.35 + R() * 0.55;
      const tx = Math.floor(fx * S.W), ty = Math.floor(fy * S.H);
      const mx = S.W - 2 - tx, my = S.H - 2 - ty;
      if (Math.abs(tx - mx) < 4 && Math.abs(ty - my) < 4) continue;
      const near = S.starts.some((st) => Math.hypot(st.x - tx, st.y - ty) < 12 || Math.hypot(st.x - mx, st.y - my) < 12);
      if (near) continue;
      if (!TB.E.canPlace(S, 2, 'house', tx, ty, { ignoreAdj: true }) || !TB.E.canPlace(S, 2, 'house', mx, my, { ignoreAdj: true })) continue;
      // Atrofida yo'l bo'lsin
      // Ko'p qavatli: juftlikning ikkalasi bir xil (1–3 qavat)
      const floors = 1 + Math.floor(R() * 3);
      TB.E.createBuilding(S, 2, 'house', tx, ty, true).floors = floors;
      TB.E.createBuilding(S, 2, 'house', mx, my, true).floors = floors;
      placed += 2;
    }
    // Neytral Ustaxona: xarita markaziga yaqin bitta simmetrik juftlik
    for (let tries = 0; tries < 80; tries++) {
      const tx = Math.floor((0.3 + R() * 0.15) * S.W), ty = Math.floor((0.4 + R() * 0.2) * S.H);
      const mx = S.W - 2 - tx, my = S.H - 2 - ty;
      if (Math.abs(tx - mx) < 4 && Math.abs(ty - my) < 4) continue;
      if (S.starts.some((st) => Math.hypot(st.x - tx, st.y - ty) < 14 || Math.hypot(st.x - mx, st.y - my) < 14)) continue;
      if (!TB.E.canPlace(S, 2, 'workshop', tx, ty, { ignoreAdj: true }) || !TB.E.canPlace(S, 2, 'workshop', mx, my, { ignoreAdj: true })) continue;
      TB.E.createBuilding(S, 2, 'workshop', tx, ty, true);
      TB.E.createBuilding(S, 2, 'workshop', mx, my, true);
      break;
    }
  }

  // Tayyor xaritalar: neytral binolar simmetrik juftlik emas, tasodifiy (urug' bo'yicha) joylanadi
  function placeHousesFree(S) {
    const R = TB.U.rng(S.seed * 31 + 7);
    const want = S.size >= 64 ? 4 : 2;
    const far = (x, y, d) => S.starts.every((st) => Math.hypot(st.x - x, st.y - y) >= d);
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < want; tries++) {
      const tx = 2 + Math.floor(R() * (S.W - 4)), ty = 2 + Math.floor(R() * (S.H - 4));
      if (!far(tx, ty, 14) || !TB.E.canPlace(S, 2, 'house', tx, ty, { ignoreAdj: true })) continue;
      TB.E.createBuilding(S, 2, 'house', tx, ty, true).floors = 1 + Math.floor(R() * 3);
      placed++;
    }
    for (let tries = 0; tries < 400; tries++) {
      const tx = 2 + Math.floor(R() * (S.W - 4)), ty = 2 + Math.floor(R() * (S.H - 4));
      if (!far(tx, ty, 16) || !TB.E.canPlace(S, 2, 'workshop', tx, ty, { ignoreAdj: true })) continue;
      TB.E.createBuilding(S, 2, 'workshop', tx, ty, true);
      break;
    }
  }

  // ---------- Saqlash ----------
  function serialize(S, cam) {
    const ents = S.entities.filter((e) => !e.dead).map((e) => Object.assign({}, e));
    let explored = '';
    for (let i = 0; i < S.explored.length; i++) explored += S.explored[i] ? '1' : '0';
    return {
      v: 3, shape: S.shape, relief: !!S.relief, seed: S.seed, size: S.size, difficulty: S.difficulty, time: S.time, map: S.mapId || null,
      ore: Array.from(S.ore), explored, entities: ents, nextId: S.nextId, ruins: S.ruins || [],
      players: S.players, ai: Object.assign({}, S.ai, { seen: S.ai.seen ? [...S.ai.seen] : [], inSight: undefined }), lastAlert: S.lastAlert, mission: S.mission || null,
      // Uchayotgan snaryadlar va superqurol zarbalari (ularda faqat oddiy qiymatlar bor)
      projectiles: (S.projectiles || []).map((p) => Object.assign({}, p)), strikes: (S.strikes || []).map((k) => Object.assign({}, k)),
      cam: cam ? { x: cam.x, y: cam.y } : null,
    };
  }
  function deserialize(d) {
    const faction = (d.players[0] && d.players[0].faction) || 0;
    TB.setFactions(faction);
    // v1 saqlashlar romb xaritada o'ynalgan: o'sha shakl qayta yaratiladi
    // v3 dan boshlab xaritada relyef bor; eskilari tekis holda qayta yaratiladi
    // map: tayyor xarita raqami (eski saqlashlarda yo'q: ular protsedural xaritada)
    const S = baseState(d.seed, d.size, d.difficulty, faction, d.shape || 'diamond', [null, null], d.v >= 3 && d.relief !== false, d.map ? TB.Map.ready(d.map) : null);
    S.time = d.time; S.nextId = d.nextId; S.lastAlert = d.lastAlert || -99;
    S.ore = Uint16Array.from(d.ore);
    for (let i = 0; i < d.explored.length; i++) S.explored[i] = d.explored.charCodeAt(i) === 49 ? 1 : 0;
    // Eski saqlashlar bilan moslik
    // Robot ustaxonasi (hospital) Ta'mirlash ustaxonasiga qo'shilgan
    for (const e of d.entities) { if (e.kind === 'hospital') e.kind = 'depot'; if (e.kind === 'amphib') e.kind = 'ltank'; }
    d.players.forEach((p, i) => {
      for (const c in p.queues) p.queues[c].list = p.queues[c].list.map((k) => (k === 'hospital' ? 'depot' : k)).filter((k) => k !== 'amphib');
      if (p.faction === undefined) p.faction = i === 0 ? 0 : 1;
      for (const c of TB.CATS) if (!p.queues[c]) p.queues[c] = { list: [], progress: 0, ready: false };
      // Mudofaa alohida navbatga o'tgan: eski saqlashdagi minora/superqurol bino navbatidan ko'chiriladi
      const bq = p.queues.building, dq = p.queues.defense;
      if (bq.list.length && TB.BUILDINGS[bq.list[0]] && TB.BUILDINGS[bq.list[0]].defense && !dq.list.length) {
        Object.assign(dq, { list: bq.list.splice(0), progress: bq.progress, ready: bq.ready });
        Object.assign(bq, { progress: 0, ready: false });
      }
    });
    if (!d.players[2]) d.players[2] = S.players[2];
    S.players = d.players; S.ai = d.ai;
    S.ai.seen = new Set(Array.isArray(d.ai.seen) ? d.ai.seen : []); S.ai.inSight = new Set();
    if (d.mission && TB.Campaign.get(d.mission.id)) S.mission = d.mission;
    for (const e of d.entities) {
      S.entities.push(e); S.byId.set(e.id, e);
      if (e.t === 'b') TB.E.markBld(S, e, e.id);
    }
    S.ruins = Array.isArray(d.ruins) ? d.ruins : [];
    // Eski saqlashlarda snaryad va zarbalar bo'lmagan: bo'sh massiv
    S.projectiles = Array.isArray(d.projectiles) ? d.projectiles.map((p) => Object.assign({}, p)) : [];
    S.strikes = Array.isArray(d.strikes) ? d.strikes.map((k) => Object.assign({}, k)) : [];
    return S;
  }

  // ---------- Ko'rinish ----------
  // Super radar ishlayaptimi (qurilgan, energiya yetarli)
  function mapRevealed(S, owner = 0) {
    return !S.players[owner].lowPower && S.entities.some((e) => !e.dead && e.owner === owner && e.t === 'b' && e.built >= 1 && TB.BUILDINGS[e.kind].revealMap);
  }
  function computeVisibility(S) {
    const W = S.W, H = S.H;
    if (mapRevealed(S)) {
      // butun xarita ochiq: qorong'ulik ham, tuman ham yo'q
      S.visible.fill(1); S.explored.fill(1);
      for (const e of S.entities) if (!e.dead && e.t === 'b' && e.owner !== 0) e.seen = true;
      return;
    }
    S.visible.fill(0);
    for (const e of S.entities) {
      if (e.dead || e.owner !== 0) continue;
      const r = TB.E.sightOf(S, e);
      const cx = Math.floor(e.x / T), cy = Math.floor(e.y / T);
      const r2 = r * r;
      for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) {
        for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
          if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
            const i = y * W + x; S.visible[i] = 1; S.explored[i] = 1;
          }
        }
      }
    }
    for (const e of S.entities) {
      if (e.dead || e.t !== 'b' || e.owner === 0 || e.seen) continue;
      for (let y = e.ty; y < e.ty + e.h && !e.seen; y++) for (let x = e.tx; x < e.tx + e.w; x++) {
        if (S.visible[y * W + x]) { e.seen = true; break; }
      }
    }
  }

  function regrowOre(S) {
    for (const w of S.wells) {
      const wx = w % S.W, wy = (w / S.W) | 0;
      for (let k = 0; k < 2; k++) {
        const x = wx + Math.round((Math.random() - 0.5) * 5), y = wy + Math.round((Math.random() - 0.5) * 5);
        if (x < 0 || y < 0 || x >= S.W || y >= S.H) continue;
        const i = y * S.W + x;
        if (!TB.Path.passable(S, i, 'land')) continue;
        S.ore[i] = Math.min(450, S.ore[i] + 35);
      }
    }
  }

  const NOT_BASE = new Set(['house', 'wall', 'bridge']);
  function alive(S, owner) {
    // Bazani tirik saqlaydigan binolar: uy, devor va köprik hisobga olinmaydi
    return S.entities.some((e) => !e.dead && e.owner === owner && ((e.t === 'b' && !NOT_BASE.has(e.kind)) || e.kind === 'mcv'));
  }

  // ---------- Simulyatsiya qadami ----------
  // Dala ta'miri: texnika zavodi yonida (4.5 katak) to'xtab turgan texnika sekin tiklanadi.
  // Har ikki tomon uchun bir xil: soniyasiga 4% sog'liq, narxi binolar ta'miri kabi.
  // Ta'mirlash ustaxonasi (3 katak): piyoda robot, texnika va vertolyot, yurib kelayotgan bo'lsa ham, 12%/s, narxi 15%.
  function serviceBuildings(S) {
    const near = (u, b, r) => Math.hypot(u.x - (b.tx + b.w / 2) * TB.TILE, u.y - (b.ty + b.h / 2) * TB.TILE) < r;
    const svc = S.entities.filter((e) => !e.dead && e.t === 'b' && e.kind === 'depot' && e.built >= 1 && e.owner < 2);
    if (!svc.length) return new Set();
    const done = new Set(), R = TB.TILE * 3;
    for (const u of S.entities) {
      if (u.dead || u.t !== 'u' || u.owner > 1) continue;
      const d = TB.UNITS[u.kind];
      if (u.hp >= d.hp || d.naval) continue;
      const b = svc.find((s) => s.owner === u.owner && near(u, s, R + TB.alt(d, u)));
      if (!b) continue;
      const p = S.players[u.owner];
      const heal = Math.min(d.hp - u.hp, d.hp * 0.12);
      const cost = (heal / d.hp) * d.cost * 0.15;
      if (p.credits < cost) continue;
      p.credits -= cost; u.hp += heal;
      if (Math.random() < 0.6) S.effects.push({ type: 'spark', x: u.x, y: u.y, z: TB.alt(d, u) || 8, t: 0, dur: 0.3, r: 3 });
      done.add(u.id);
    }
    return done;
  }
  function fieldRepair(S) {
    const served = serviceBuildings(S);
    const shops = S.entities.filter((e) => !e.dead && e.t === 'b' && e.kind === 'factory' && e.built >= 1 && e.owner < 2);
    if (!shops.length) return;
    const R = TB.TILE * 4.5;
    for (const u of S.entities) {
      if (served.has(u.id)) continue;
      if (u.dead || u.t !== 'u' || u.owner > 1) continue;
      const d = TB.UNITS[u.kind];
      if (d.infantry || d.air || d.naval || u.hp >= d.hp || u.target || (u.path && u.path.length)) continue;
      const shop = shops.find((b) => b.owner === u.owner && Math.hypot(u.x - (b.tx + b.w / 2) * TB.TILE, u.y - (b.ty + b.h / 2) * TB.TILE) < R);
      if (!shop) continue;
      const p = S.players[u.owner];
      const heal = Math.min(d.hp - u.hp, d.hp * 0.04);
      const cost = (heal / d.hp) * d.cost * 0.3;
      if (p.credits < cost) continue;
      p.credits -= cost; u.hp += heal;
      if (Math.random() < 0.5) S.effects.push({ type: 'spark', x: u.x, y: u.y, z: 8, t: 0, dur: 0.3, r: 3 });
    }
  }

  function step(S, dt) {
    S.time += dt;
    for (let o = 0; o < 2; o++) S.cache[o].counts = TB.E.ownedCounts(S, o);
    TB.E.computePower(S);
    TB.E.updateProduction(S, 0, dt);
    TB.E.updateProduction(S, 1, dt);
    TB.AI.update(S, dt);
    for (const e of S.entities) {
      if (e.dead) continue;
      if (e.t === 'u') TB.E.updateUnit(S, e, dt);
      else TB.E.updateBuilding(S, e, dt);
    }
    TB.E.separate(S);
    S.repT = (S.repT || 0) - dt;
    if (S.repT <= 0) { S.repT = 1; fieldRepair(S); }
    TB.E.updateProjectiles(S, dt);
    TB.E.updateStrikes(S, dt);
    if (S.ruins && S.ruins.length) TB.E.updateRuins(S, dt);
    // Yonayotgan binolardan tutun
    for (const e of S.entities) {
      if (e.dead || e.t !== 'b') continue;
      const f = e.hp / TB.BUILDINGS[e.kind].hp;
      if (f < 0.5 && Math.random() < (0.6 - f) * dt * 8) {
        S.effects.push({ type: 'smoke', x: (e.tx + Math.random() * e.w) * T, y: (e.ty + Math.random() * e.h) * T, z: 14, t: 0, dur: 1.6, r: 6 });
      }
      if (f < 0.3 && e.built >= 1 && Math.random() < dt * 4) {
        S.effects.push({ type: 'fire', x: (e.tx + 0.2 + Math.random() * (e.w - 0.4)) * T, y: (e.ty + 0.2 + Math.random() * (e.h - 0.4)) * T, z: 8, t: 0, dur: 0.9, r: 7 });
      }
      if (e.kind === 'power' && e.built >= 1 && Math.random() < dt * 2) {
        const left = Math.random() < 0.5;
        S.effects.push({ type: 'smoke', x: left ? e.tx * T + 18 : (e.tx + e.w) * T - 18, y: e.ty * T + (left ? 18 : 20), z: 36, t: 0, dur: 2, r: 5, light: true });
      }
    }
    for (const f of S.effects) f.t += dt;
    S.effects = S.effects.filter((f) => f.t < f.dur);
    if (S.entities.some((e) => e.dead)) {
      S.entities = S.entities.filter((e) => {
        if (e.dead) S.byId.delete(e.id);
        return !e.dead;
      });
    }
    S.visT -= dt;
    if (S.visT <= 0) { S.visT = 0.2; computeVisibility(S); }
    S.wellT -= dt;
    if (S.wellT <= 0) { S.wellT = 3; regrowOre(S); }
    S.winT -= dt;
    if (S.winT <= 0 && !S.over) {
      S.winT = 1;
      if (S.mission) { const r = TB.Campaign.check(S); if (r) S.over = r; }
      else if (!alive(S, 1)) { S.over = 'win'; }
      else if (!alive(S, 0)) { S.over = 'loss'; }
    }
  }

  function score(S, result) {
    const s = S.players[0].stats;
    const mult = { easy: 1, normal: 1.5, hard: 2.2 }[S.difficulty] || 1;
    let v = s.unitsKilled * 10 + s.buildingsDestroyed * 50 + s.harvested / 20 + s.buildingsBuilt * 5 - s.unitsLost * 3;
    if (result === 'win') v += 1000 + Math.max(0, 1800 - S.time);
    return Math.max(0, Math.round(v * mult));
  }

  return { newState, newMission, serialize, deserialize, step, computeVisibility, score };
})();
