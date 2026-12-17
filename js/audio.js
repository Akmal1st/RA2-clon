'use strict';
// Barcha ovozlar WebAudio orqali sintez qilinadi (tashqi fayl yo'q)
TB.Audio = (function () {
  let ctx = null, master = null, noiseBuf = null, musicGain = null, musicTimer = null;
  let volume = 0.6, musicOn = true;
  const last = {};

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.12;
    musicGain.connect(master);
  }

  function noise(dur, freq, type, gain, q = 1) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    return f;
  }
  function tone(freq, dur, type, gain, endFreq, delay = 0, dest = master) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  const SFX = {
    mg() { noise(0.06, 2500, 'bandpass', 0.25, 2); },
    shell() { noise(0.25, 500, 'lowpass', 0.5); tone(160, 0.15, 'square', 0.12, 60); },
    rocket() { const f = noise(0.4, 900, 'bandpass', 0.3, 3); f.frequency.exponentialRampToValueAtTime(3000, ctx.currentTime + 0.4); },
    arty() { noise(0.45, 300, 'lowpass', 0.7); tone(90, 0.3, 'sine', 0.3, 40); },
    boom() { noise(0.7, 400, 'lowpass', 0.6); tone(70, 0.5, 'sine', 0.35, 30); },
    bigboom() { noise(1.4, 250, 'lowpass', 0.9); tone(55, 1.0, 'sine', 0.5, 25); },
    laser() { tone(1800, 0.25, 'sawtooth', 0.12, 300); tone(900, 0.2, 'sine', 0.1, 2400); },
    flame() { noise(0.25, 1200, 'bandpass', 0.25, 0.7); },
    click() { tone(900, 0.05, 'square', 0.08); },
    select() { tone(660, 0.06, 'triangle', 0.12); tone(990, 0.06, 'triangle', 0.1, null, 0.05); },
    move() { tone(520, 0.07, 'triangle', 0.12); tone(780, 0.08, 'triangle', 0.1, null, 0.06); },
    attack() { tone(300, 0.08, 'sawtooth', 0.1); tone(240, 0.1, 'sawtooth', 0.1, null, 0.07); },
    ready() { tone(523, 0.12, 'triangle', 0.18); tone(659, 0.12, 'triangle', 0.18, null, 0.12); tone(784, 0.2, 'triangle', 0.18, null, 0.24); },
    place() { noise(0.3, 200, 'lowpass', 0.5); tone(220, 0.2, 'square', 0.1, 110); },
    alert() { tone(880, 0.18, 'square', 0.12); tone(660, 0.18, 'square', 0.12, null, 0.22); tone(880, 0.18, 'square', 0.12, null, 0.44); },
    error() { tone(200, 0.15, 'square', 0.12, 150); },
    cash() { tone(1200, 0.04, 'square', 0.05); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, null, i * 0.18)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.12, null, i * 0.25)); },
  };

  // Oddiy fon musiqasi: past bas va arpedjio (originally sintezlangan)
  const SCALE = [110, 130.81, 146.83, 164.81, 196, 220];
  let step = 0;
  function musicTick() {
    if (!ctx || !musicOn) return;
    const bar = Math.floor(step / 8) % 4;
    const roots = [0, 3, 4, 2];
    const root = SCALE[roots[bar]];
    if (step % 4 === 0) tone(root / 2, 0.5, 'triangle', 0.5, null, 0, musicGain);
    if (step % 2 === 1) tone(root * [1, 1.5, 2, 1.25][(step >> 1) % 4], 0.18, 'square', 0.12, null, 0, musicGain);
    if (step % 8 === 6) noise(0.08, 6000, 'highpass', 0.05);
    step++;
  }

  return {
    init,
    play(name, x, y) {
      if (!ctx || volume <= 0) return;
      const now = performance.now();
      if (last[name] && now - last[name] < 70) return;
      last[name] = now;
      // Ekrandan tashqaridagi ovozlarni o'chirish
      if (x != null && TB.UI && !TB.UI.onScreen(x, y, 200)) return;
      try { SFX[name] && SFX[name](); } catch (e) { /* e'tiborsiz */ }
    },
    setVolume(v) { volume = v; if (master) master.gain.value = v; },
    setMusic(on) {
      musicOn = on;
      if (on) this.startMusic(); else this.stopMusic();
    },
    startMusic() {
      if (!ctx || musicTimer || !musicOn) return;
      musicTimer = setInterval(musicTick, 260);
    },
    stopMusic() { clearInterval(musicTimer); musicTimer = null; },
  };
})();
