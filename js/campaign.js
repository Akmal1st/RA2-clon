'use strict';
// Kampaniya: hikoyali missiyalar, vazifalar va progressni saqlash.
// Barcha nomlar, joylar va qahramonlar o'yinning o'zi uchun to'qilgan.
TB.Campaign = (function () {
  const T = TB.TILE;

  // ---------- Missiyalar ----------
  // base: tayyor bino ro'yxati (start nuqtasiga nisbatan, dushman tomonga qarab).
  // units: [tur, soni]. ai: 'off' (faqat himoya), 'defend' (quradi, hujum qilmaydi), 'waves' (hujum qiladi).
  const CHAPTERS = [
    { id: 'oquv', name: "O'quv mashg'uloti", faction: 0, tutorial: true },
    { id: 'ittifoq', name: "Shimoliy Ittifoq yo'li", faction: 0 },
    { id: 'legion', name: "Qizil Qum yo'li", faction: 1 },
  ];

  const MISSIONS = [
    {
      id: 'tut', chapter: 'oquv', title: "Birinchi qadamlar", place: "O'quv poligoni, ertalab",
      seed: 1201, size: 40, seq: true,
      briefing: [
        "Xush kelibsiz, kursant! Bu mashg'ulotda baza qurish, pul topish, qo'shin tayyorlash va hujum qilishni o'rganasiz.",
        "Vazifalar birin-ketin ochiladi. Har bir vazifa ostida nima qilish kerakligi yozilgan maslahat chiqadi.",
        "Instruktor Sabo: \"Poligonda xato qilish mumkin. Jangda esa yo'q. Shuning uchun hammasini shu yerda sinab ko'ring.\"",
      ],
      player: { credits: 6000, base: [], units: [['mcv', 1], ['ltank', 2]] },
      enemy: { credits: 0, ai: 'off', base: [['barracks', 3, 2], ['power', 6, 1]], units: [['rifle', 2]] },
      objectives: [
        { type: 'build', kind: 'hq', text: "Shtabni joylashtiring", hint: "Ko'chma shtabni bosib tanlang, keyin D tugmasini yoki pastdagi «Joylashtirish» tugmasini bosing." },
        { type: 'build', kind: 'power', text: "Elektr stansiyasini quring", hint: "«Binolar» bo'limidan Elektr stansiyasini bosing. Tayyor bo'lgach, shtab yonidagi bo'sh joyga qo'ying." },
        { type: 'build', kind: 'refinery', text: "Ruda zavodini quring", hint: "Ruda zavodi bilan birga yig'uvchi mashina keladi. U oltin rangli rudani yig'ib pulga aylantiradi." },
        { type: 'build', kind: 'barracks', text: "Kazarma quring", hint: "Kazarma piyoda askarlarni tayyorlaydi. Energiya yetmasa, qurilish sekinlashadi: paneldagi energiya ko'rsatkichiga qarang." },
        { type: 'train', kind: 'rifle', n: 4, text: "4 ta avtomatchi tayyorlang", hint: "«Piyoda» bo'limida Avtomatchini 4 marta bosing. Askarlar kazarmadan chiqib keladi." },
        { type: 'destroyAll', text: "Dushman postini yo'q qiling", hint: "Askar va tanklarni ramka bilan tanlang (telefonda «Hammasi» tugmasi), so'ng dushman binosini o'ng tugma bilan bosing (telefonda shunchaki bosing)." },
      ],
      lose: 'base',
    },
    {
      id: 'it1', chapter: 'ittifoq', title: 'Birinchi uchqun', place: "Oqtosh vodiysi, tong",
      seed: 4127, size: 48,
      briefing: [
        "Qo'mondon, Qizil Qum Legioni Oqtosh vodiysiga oldingi post qurib oldi. Ular bu yerdan shimoldagi ruda konlarini nazorat qilmoqchi.",
        "Sizga Ko'chma shtab va kichik razvedka guruhi berildi. Bazani yoying, iqtisodni yo'lga qo'ying va postni yer bilan yakson qiling.",
        "General Sabo: \"Shoshilmang. Avval ruda, keyin tanklar. Vodiy sabrlilarga bo'ysunadi.\"",
      ],
      player: { credits: 4000, base: [], units: [['mcv', 1], ['ltank', 2], ['rifle', 4], ['rocket', 1]] },
      enemy: { credits: 0, ai: 'off', base: [['barracks', 3, 2], ['power', 6, 1], ['turret', 1, 5], ['turret', 5, 5], ['cannon', 3, 6]], units: [['rifle', 5], ['rocket', 2], ['ltank', 1]] },
      objectives: [
        { type: 'build', kind: 'refinery', text: "Ruda zavodini quring" },
        { type: 'destroyAll', text: "Legion postini yo'q qiling" },
      ],
      lose: 'base',
    },
    {
      id: 'it2', chapter: 'ittifoq', title: 'Dovonni ushlab tur', place: "Burgut dovoni, kechki payt",
      seed: 9021, size: 64,
      briefing: [
        "Burgut dovonidagi radar minorasi butun shimoliy front bilan bog'lanishimizning yagona yo'li. Legion uni yo'q qilish uchun katta kuch to'plamoqda.",
        "Qo'shimcha kuchlar 7 daqiqada yetib keladi. Shu vaqtgacha minorani har qanday narxda saqlab qoling.",
        "Muhandis Lola: \"Minora yonida mudofaa qurilmalarini qurish uchun joy qoldirdik. Ulardan foydalaning.\"",
      ],
      player: {
        credits: 3500,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', -3, 3], ['refinery', 0, 3], ['barracks', 3, -1], ['factory', 3, 2], ['radar', -3, -3, 'protect'], ['turret', 6, 3], ['turret', 3, 6]],
        units: [['ltank', 3], ['rifle', 4], ['rocket', 3]],
      },
      enemy: {
        credits: 9000, ai: 'waves', firstWave: 100, waveEvery: 55, waveSize: 5,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', 0, -3], ['refinery', 3, -1], ['barracks', -3, 3], ['factory', 3, 3], ['turret', 2, 6], ['turret', 6, 2]],
        units: [['ltank', 3], ['rifle', 6], ['rocket', 2]],
      },
      objectives: [
        { type: 'survive', time: 420, text: "Qo'shimcha kuchlar kelguncha chidang",
          reinforce: [['htank', 3], ['ltank', 3], ['rocket', 4]], arrive: "Qo'shimcha kuchlar yetib keldi! Dovon saqlab qolindi." },
        { type: 'protect', tag: 'protect', text: "Radar minorasini saqlab qoling" },
      ],
      lose: 'base',
    },
    {
      id: 'it3', chapter: 'ittifoq', title: 'Temir yurak', place: "Qorasuv sanoat zonasi, tun",
      seed: 3310, size: 64,
      briefing: [
        "Legion Qorasuvda \"Temir yurak\" deb atalgan texnologiya markazini qurdi. U yerda ularning yangi qurollari loyihalanmoqda.",
        "Markazni vayron qilmang: uni muhandislar bilan egallab oling, so'ngra Legion bazasini butunlay yo'q qiling.",
        "General Sabo: \"Bu urushning burilish nuqtasi. Markaz biz bilan bo'lsa, Legion boshsiz qoladi.\"",
      ],
      player: {
        credits: 5000,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', -3, 3], ['refinery', 0, 3], ['barracks', 3, -1], ['factory', 3, 2]],
        units: [['ltank', 3], ['rifle', 4], ['rocket', 2], ['engineer', 3]],
      },
      enemy: {
        credits: 7000, ai: 'waves', firstWave: 200,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', 0, -3], ['power', -3, -3], ['refinery', 3, -1], ['barracks', -3, 3], ['factory', 3, 3], ['tech', 0, 4, 'capture'], ['cannon', 4, 7], ['turret', 7, 4], ['turret', 1, 8]],
        units: [['ltank', 3], ['flame', 1], ['rifle', 5], ['grenad', 2]],
      },
      objectives: [
        { type: 'capture', tag: 'capture', text: "Texnologiya markazini muhandis bilan egallang" },
        { type: 'destroyAll', text: "Legion bazasini yo'q qiling" },
      ],
      lose: 'base',
    },
    {
      id: 'lg1', chapter: 'legion', title: "Qum bo'roni", place: "Sariqqum cho'li, tush payti",
      seed: 5560, size: 48,
      briefing: [
        "Legioner, Ittifoq cho'l chekkasida yangi bazani quvvatlantirmoqda. Elektr stansiyalarisiz ularning mudofaasi ko'r va kar.",
        "Bazamiz yo'q, qo'shimcha kuch kelmaydi. Faqat zarba guruhingiz bor. Barcha elektr stansiyalarini yo'q qiling.",
        "Polkovnik Tursun: \"Qum bo'roni 15 daqiqada ko'tariladi. Undan oldin ishni bitiring. Har bir tank hisobda.\"",
      ],
      player: { credits: 0, base: [], units: [['ltank', 4], ['htank', 2], ['grenad', 3], ['rocket', 2], ['rifle', 3]] },
      enemy: {
        credits: 0, ai: 'off',
        base: [['hq', 0, 0], ['power', -3, 0], ['power', 0, -3], ['power', -3, 3], ['power', 3, -3], ['barracks', 3, 1], ['turret', 2, 5], ['turret', 5, 2], ['cannon', 5, 5]],
        units: [['rifle', 4], ['rocket', 2], ['ltank', 2]],
      },
      objectives: [
        { type: 'destroyKind', kind: 'power', text: "Barcha elektr stansiyalarini yo'q qiling" },
        { type: 'deadline', time: 900, text: "Qum bo'roni ko'tarilguncha ulguring" },
      ],
      lose: 'units',
    },
    {
      id: 'lg2', chapter: 'legion', title: 'Ruda daryosi', place: "Oltinsoy, yomg'irli kun",
      seed: 7788, size: 64,
      briefing: [
        "Legion urush mashinasi rudaga muhtoj. Oltinsoy konlari mintaqadagi eng boylari, ammo Ittifoq ham ularni ko'zlab turibdi.",
        "Ruda yig'uvchilarni ishga tushiring va $7000 lik ruda yig'ing. Ittifoq hujumlarini qaytarib, bazani saqlang.",
        "Polkovnik Tursun: \"Ruda bu qon. Har bir ruda yig'uvchi bitta tank qiymatiga teng, ularni asrang.\"",
      ],
      player: {
        credits: 2500,
        base: [['hq', 0, 0], ['power', -3, 0], ['refinery', 0, 3], ['barracks', 3, -1], ['factory', 3, 2]],
        units: [['ltank', 2], ['rifle', 4], ['grenad', 2]],
      },
      enemy: {
        credits: 6000, ai: 'waves', firstWave: 150, waveEvery: 75,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', 0, -3], ['refinery', 3, -1], ['barracks', -3, 3], ['factory', 3, 3], ['turret', 4, 6]],
        units: [['ltank', 2], ['rifle', 4]],
      },
      objectives: [
        { type: 'harvest', amount: 7000, text: "$7000 lik ruda yig'ing" },
      ],
      lose: 'base',
    },
    {
      id: 'lg3', chapter: 'legion', title: "So'nggi hujum", place: "Shimoliy qal'a, qish",
      seed: 2468, size: 80,
      briefing: [
        "Ittifoqning so'nggi tayanchi Shimoliy qal'a. Ular orbital zarba qurilmasini ishga tushirishga oz qoldi.",
        "Avval orbital qurilmani yo'q qiling, keyin qal'ani yer bilan yakson qiling. Bu urushning oxirgi jangi.",
        "Polkovnik Tursun: \"Tarix g'oliblarni eslaydi. Bugun biz tarix yozamiz.\"",
      ],
      player: {
        credits: 6000,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', -3, 3], ['refinery', 0, 3], ['barracks', 3, -1], ['factory', 3, 2], ['radar', -6, 1]],
        units: [['ltank', 3], ['htank', 2], ['rifle', 4], ['grenad', 2], ['rocket', 2]],
      },
      enemy: {
        credits: 9000, ai: 'waves', firstWave: 240,
        base: [['hq', 0, 0], ['power', -3, 0], ['power', 0, -3], ['power', -3, -3], ['refinery', 3, -1], ['barracks', -3, 3], ['factory', 3, 3], ['tech', -6, 0], ['orbital', -6, -3, 'target'],
          ['cannon', 4, 7], ['cannon', 7, 4], ['turret', 1, 8], ['turret', 8, 1], ['turret', 6, 6]],
        units: [['ltank', 3], ['laser', 1], ['rifle', 5], ['sniper', 1], ['rocket', 2]],
      },
      objectives: [
        { type: 'destroyTag', tag: 'target', text: "Orbital zarba qurilmasini yo'q qiling" },
        { type: 'destroyAll', text: "Shimoliy qal'ani yo'q qiling" },
      ],
      lose: 'base',
    },
  ];
  const byId = {};
  MISSIONS.forEach((m) => { byId[m.id] = m; m.faction = CHAPTERS.find((c) => c.id === m.chapter).faction; });

  // ---------- Joylashtirish ----------
  function placeNear(S, owner, kind, cx, cy) {
    for (let r = 0; r <= 9; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (TB.E.canPlace(S, 1, kind, x, y, { ignoreAdj: true })) return TB.E.createBuilding(S, owner, kind, x, y, true);
      }
    }
    return null;
  }

  function addUnits(S, owner, list, cx, cy) {
    let k = 0;
    for (const [kind, n] of list) {
      for (let i = 0; i < n; i++, k++) {
        const ang = k * 2.4, rad = 2 + Math.sqrt(k) * 1.1;
        const mode = TB.E.moveMode(kind);
        const p = TB.Path.nearestFree(S, Math.round(cx + Math.cos(ang) * rad), Math.round(cy + Math.sin(ang) * rad), cx, cy, 6, mode);
        if (p) TB.E.createUnit(S, owner, kind, p[0] * T + T / 2, p[1] * T + T / 2);
      }
    }
  }

  // S: Game.baseState natijasi. Missiya bo'yicha bazalar va qo'shinlarni joylaydi.
  function setup(S, m) {
    const sides = [m.player, m.enemy];
    const cxm = S.W / 2, cym = S.H / 2;
    sides.forEach((side, owner) => {
      const st = S.starts[owner];
      const sx = Math.sign(cxm - st.x) || 1, sy = Math.sign(cym - st.y) || 1;
      for (const [kind, ox, oy, tag] of side.base) {
        const b = placeNear(S, owner, kind, st.x - 1 + ox * sx, st.y - 1 + oy * sy);
        if (b && tag) b.tag = tag;
        if (b && kind === 'refinery') addUnits(S, owner, [['harvester', 1]], b.tx + 1, b.ty + 3 * sy);
      }
      const ux = st.x + (side.base.length ? 4 * sx : 0), uy = st.y + (side.base.length ? 4 * sy : 0);
      addUnits(S, owner, side.units, ux, uy);
      S.players[owner].credits = side.credits;
    });
    const ai = S.ai, e = m.enemy;
    ai.mode = e.ai;
    if (e.firstWave) ai.nextWave = e.firstWave;
    if (e.waveEvery) ai.waveEvery = e.waveEvery;
    if (e.waveSize) ai.waveSize = e.waveSize;
    S.mission = { id: m.id, done: m.objectives.map(() => false) };
  }

  // ---------- Vazifalarni tekshirish ----------
  function tagged(S, tag) { return S.entities.find((e) => e.tag === tag); }
  function hasBase(S, owner) {
    return S.entities.some((e) => !e.dead && e.owner === owner && ((e.t === 'b' && e.kind !== 'house') || e.kind === 'mcv'));
  }

  function objectiveState(S, o) {
    const p = S.players[0];
    switch (o.type) {
      case 'build': return S.entities.some((e) => !e.dead && e.owner === 0 && e.kind === o.kind && e.built >= 1) ? 'done' : '';
      case 'destroyAll': return hasBase(S, 1) ? '' : 'done';
      case 'destroyKind': return S.entities.some((e) => !e.dead && e.owner === 1 && e.kind === o.kind) ? '' : 'done';
      case 'destroyTag': { const b = tagged(S, o.tag); return !b || b.dead || b.owner === 0 ? 'done' : ''; }
      case 'survive': return S.time >= o.time ? 'done' : '';
      case 'deadline': return S.time >= o.time ? 'fail' : 'hold';
      case 'protect': { const b = tagged(S, o.tag); return !b || b.dead || b.owner !== 0 ? 'fail' : 'hold'; }
      case 'capture': { const b = tagged(S, o.tag); if (!b || b.dead) return 'fail'; return b.owner === 0 ? 'done' : ''; }
      case 'harvest': return p.stats.harvested >= o.amount ? 'done' : '';
      case 'train': return S.entities.filter((e) => !e.dead && e.owner === 0 && e.kind === o.kind).length >= o.n ? 'done' : '';
    }
    return '';
  }

  // Har soniyada chaqiriladi: 'win' | 'loss' | null
  function check(S) {
    const m = byId[S.mission.id];
    if (!m) return null;
    let all = true, blocked = false;
    m.objectives.forEach((o, i) => {
      if (S.mission.done[i]) return;
      // Ketma-ket missiyada (o'quv) faqat birinchi bajarilmagan vazifa tekshiriladi
      if (m.seq && blocked) { all = false; return; }
      if (m.seq) blocked = true;
      const st = objectiveState(S, o);
      // 'hold': shart (himoya qilish, vaqt chegarasi) hozircha buzilmagan, g'alabaga xalaqit bermaydi
      if (st === 'fail') { S.mission.failed = o.text; }
      else if (st === 'hold') { /* kuzatilmoqda */ }
      else if (st === 'done') {
        S.mission.done[i] = true;
        S.events.push({ type: 'ready', text: o.arrive || ('Vazifa bajarildi: ' + o.text) });
        if (o.reinforce) {
          const st0 = S.starts[0];
          addUnits(S, 0, o.reinforce, st0.x, st0.y);
        }
      } else all = false;
    });
    if (S.mission.failed) return 'loss';
    if (all) { m.objectives.forEach((o, i) => { S.mission.done[i] = true; }); return 'win'; }
    const lose = m.lose === 'units'
      ? !S.entities.some((e) => !e.dead && e.owner === 0 && e.t === 'u')
      : !hasBase(S, 0);
    if (lose) { S.mission.failed = m.lose === 'units' ? "Zarba guruhi yo'q qilindi" : 'Bazangiz vayron qilindi'; return 'loss'; }
    return null;
  }

  // HUD uchun: [{text, state: 'done'|'fail'|''}]
  function hud(S) {
    const m = byId[S.mission.id];
    const list = m.objectives.map((o, i) => {
      let text = o.text;
      if ((o.type === 'survive' || o.type === 'deadline') && !S.mission.done[i]) text += ' · ' + TB.U.fmtTime(Math.max(0, o.time - S.time));
      if (o.type === 'harvest' && !S.mission.done[i]) text += ` · $${Math.floor(S.players[0].stats.harvested)}`;
      if (o.type === 'destroyKind' && !S.mission.done[i]) text += ' · ' + S.entities.filter((e) => !e.dead && e.owner === 1 && e.kind === o.kind).length + ' ta qoldi';
      if (o.type === 'train' && !S.mission.done[i]) text += ' · ' + Math.min(o.n, S.entities.filter((e) => !e.dead && e.owner === 0 && e.kind === o.kind).length) + '/' + o.n;
      return { text, state: S.mission.done[i] ? 'done' : (S.mission.failed === o.text ? 'fail' : '') };
    });
    // Ketma-ket missiyada keyingi vazifalar yashirin, joriy vazifa maslahati ko'rsatiladi
    if (m.seq) {
      const cur = S.mission.done.indexOf(false);
      const shown = list.slice(0, cur < 0 ? list.length : cur + 1);
      if (cur >= 0 && m.objectives[cur].hint) shown[cur].hint = m.objectives[cur].hint;
      return shown;
    }
    return list;
  }

  // ---------- Progress (localStorage) ----------
  function progress() { return TB.Storage.getCampaign(); }
  const STARS = { easy: 1, normal: 2, hard: 3 };
  function record(id, difficulty, result, time) {
    const p = progress();
    if (result === 'win') {
      // O'quv missiyasida qiyinlik yo'q: bajarilsa to'liq 3 yulduz
      const stars = byId[id] && byId[id].chapter === 'oquv' ? 3 : (STARS[difficulty] || 1);
      p.stars[id] = Math.max(p.stars[id] || 0, stars);
      p.best = p.best || {};
      if (!p.best[id] || time < p.best[id]) p.best[id] = Math.round(time);
    }
    p.last = id;
    TB.Storage.setCampaign(p);
    return p;
  }
  function chapterMissions(ch) { return MISSIONS.filter((m) => m.chapter === ch); }
  function unlocked(id, p = progress()) {
    const m = byId[id];
    const list = chapterMissions(m.chapter);
    const i = list.indexOf(m);
    return i === 0 || !!p.stars[list[i - 1].id];
  }
  function next(id) {
    const m = byId[id];
    const list = chapterMissions(m.chapter);
    // O'quvdan keyin birinchi Ittifoq missiyasi taklif qilinadi
    return list[list.indexOf(m) + 1] || (m.chapter === 'oquv' ? MISSIONS.find((x) => x.chapter === 'ittifoq') : null);
  }
  function reset() { TB.Storage.clearCampaign(); }

  return { CHAPTERS, MISSIONS, get: (id) => byId[id], setup, check, hud, progress, record, unlocked, next, chapterMissions, reset };
})();
