'use strict';
// Brauzer xotirasi (localStorage): statistika, o'yinlar tarixi, saqlashlar, sozlamalar
TB.Storage = (function () {
  const P = 'temirboron.';
  const KEYS = { profile: P + 'profile', history: P + 'history', settings: P + 'settings', save: P + 'save.' };
  const SLOTS = ['auto', '1', '2', '3'];

  function get(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? def : JSON.parse(v);
    } catch (e) {
      return def;
    }
  }
  function set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.warn('Saqlab bo\'lmadi', e);
      return false;
    }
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
    SLOTS,
    profile() { return Object.assign(emptyProfile(), get(KEYS.profile, {})); },
    history() { return get(KEYS.history, []); },
    settings() {
      const s = Object.assign({ volume: 0.6, scroll: 1, music: true, gfx: 'realistic', bright: 1, quality: 'auto' }, get(KEYS.settings, {}));
      // 4-versiya: realistik 3D grafika standart bo'ldi
      if (!s.gfxV || s.gfxV < 4) { s.gfx = 'realistic'; s.gfxV = 4; }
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
  };
})();
