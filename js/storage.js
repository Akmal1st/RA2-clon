'use strict';
// Brauzer xotirasi (localStorage): statistika, o'yinlar tarixi, saqlashlar, sozlamalar
TB.Storage = (function () {
  const P = 'temirboron.';
  const KEYS = { profile: P + 'profile', history: P + 'history', settings: P + 'settings', save: P + 'save.', campaign: P + 'campaign' };
  const SLOTS = ['auto', '1', '2', '3'];

  function get(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? def : JSON.parse(v);
    } catch (e) {
      return def;
    }
  }
  // Xotira to'lganda joy bo'shatish: avval tarixni qisqartiramiz, keyin eng eski saqlashlarni
  // (yozilayotgan kalitdan tashqari) o'chiramiz. Har qadamdan keyin qayta urinamiz.
  let lastFreed = [];
  function freeSpace(exceptKey) {
    const steps = [];
    const h = get(KEYS.history, []);
    if (h.length > 10) steps.push(() => { localStorage.setItem(KEYS.history, JSON.stringify(h.slice(0, 10))); return "öyinlar tarixi qisqartirildi"; });
    const saves = SLOTS.map((s) => ({ s, key: KEYS.save + s, m: (get(KEYS.save + s, null) || {}).meta }))
      .filter((x) => x.m && x.key !== exceptKey)
      .sort((a, b) => (a.s === 'auto' ? -1 : b.s === 'auto' ? 1 : a.m.time - b.m.time));
    for (const x of saves) steps.push(() => { localStorage.removeItem(x.key); return (x.s === 'auto' ? 'avtosaqlash' : 'slot ' + x.s) + " öçirildi"; });
    return steps;
  }
  function set(key, val) {
    const str = JSON.stringify(val);
    lastFreed = [];
    try { localStorage.setItem(key, str); return true; } catch (e) { /* pastda joy bo'shatamiz */ }
    for (const step of freeSpace(key)) {
      try { lastFreed.push(step()); } catch (e) { /* e'tiborsiz */ }
      try { localStorage.setItem(key, str); return true; } catch (e) { /* yana urinamiz */ }
    }
    console.warn("Saqlab bölmadi: brauzer xotirasi tölgan");
    return false;
  }
  // Brauzer xotirasidan qancha joy band (taxminiy, baytlarda)
  function usage() {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(P)) n += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
    return n;
  }

  function emptyProfile() {
    return {
      games: 0, wins: 0, losses: 0, playTime: 0,
      unitsBuilt: 0, unitsLost: 0, unitsKilled: 0,
      buildingsBuilt: 0, buildingsLost: 0, buildingsDestroyed: 0,
      harvested: 0, bestScore: 0, fastestWin: 0,
      byDifficulty: { easy: { w: 0, l: 0 }, normal: { w: 0, l: 0 }, hard: { w: 0, l: 0 } },
    };
  }

  return {
    SLOTS, usage,
    // Oxirgi saqlashda joy bo'shatish uchun nima o'chirilgani (foydalanuvchiga aytish uchun)
    get freed() { return lastFreed.slice(); },
    profile() { return Object.assign(emptyProfile(), get(KEYS.profile, {})); },
    history() { return get(KEYS.history, []); },
    settings() {
      const s = Object.assign({ volume: 0.6, scroll: 1, music: true, fps: false }, get(KEYS.settings, {}));
      // Eski grafika sozlamalari endi ishlatilmaydi (faqat bitta, eng tez uslub qoldi)
      delete s.gfx; delete s.gfxV; delete s.bright; delete s.quality;
      return s;
    },
    saveSettings(s) { set(KEYS.settings, s); },

    // O'yin natijasini yozish
    recordResult(r) {
      const p = this.profile();
      p.games++;
      if (r.result === 'win') p.wins++; else p.losses++;
      const bd = p.byDifficulty[r.difficulty] || (p.byDifficulty[r.difficulty] = { w: 0, l: 0 });
      if (r.result === 'win') bd.w++; else bd.l++;
      p.playTime += r.duration;
      const s = r.stats;
      p.unitsBuilt += s.unitsBuilt; p.unitsLost += s.unitsLost; p.unitsKilled += s.unitsKilled;
      p.buildingsBuilt += s.buildingsBuilt; p.buildingsLost += s.buildingsLost;
      p.buildingsDestroyed += s.buildingsDestroyed; p.harvested += Math.round(s.harvested);
      p.bestScore = Math.max(p.bestScore, r.score);
      if (r.result === 'win' && (!p.fastestWin || r.duration < p.fastestWin)) p.fastestWin = r.duration;
      set(KEYS.profile, p);
      const h = this.history();
      h.unshift(r);
      set(KEYS.history, h.slice(0, 50));
      return p;
    },
    clearStats() {
      localStorage.removeItem(KEYS.profile);
      localStorage.removeItem(KEYS.history);
    },

    // O'yinni saqlash
    save(slot, data) {
      const meta = {
        slot, time: Date.now(), gameTime: data.time, difficulty: data.difficulty,
        size: data.size, credits: Math.floor(data.players[0].credits),
      };
      return set(KEYS.save + slot, { meta, data });
    },
    load(slot) { return get(KEYS.save + slot, null); },
    meta(slot) { const s = get(KEYS.save + slot, null); return s ? s.meta : null; },
    remove(slot) { localStorage.removeItem(KEYS.save + slot); },

    // Kampaniya progressi (yulduzlar, eng yaxshi vaqtlar)
    getCampaign() { const c = get(KEYS.campaign, null); return c && c.stars ? c : { stars: {} }; },
    setCampaign(c) { return set(KEYS.campaign, c); },
    clearCampaign() { localStorage.removeItem(KEYS.campaign); },
  };
})();
