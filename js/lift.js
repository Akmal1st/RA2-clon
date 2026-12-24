// Balandlik (ink rejimi): tekis yer sathidan ko'tarilgan kataklar uchun yagona hisob.
// Ekran y = asosiy y - h * LIFT_PX. Chizish va tanlash shu funksiyalardan foydalanadi.
// Bu fayl hozircha faqat hisob-kitob; chizish va o'yin qoidalari o'zgarmaydi.
(function (g) {
  const LIFT_PX = 16; // bitta balandlik darajasi (ink devor balandligi bilan bir xil)
  const TB = (g.TB = g.TB || {});

  // h darajali katakning ekran siljishi (piksel, yuqoriga musbat)
  function liftPx(h) { return (h || 0) * LIFT_PX; }

  // Dunyo nuqtasini (balandlik bilan) ekranga: sx = wx - wy, sy = (wx + wy)/2 - z
  function toScreenLifted(wx, wy, h) { return [wx - wy, (wx + wy) / 2 - liftPx(h)]; }

  // Kanvas nuqtasini tanlash: ko'rish nuri bo'ylab oldindan orqaga yuriladi, birinchi yer yuzasi
  // (yuqori katakning devori ham hisobga olinadi) qaytariladi. Nur z = s/2 - sy, s = wx + wy.
  // heightAt(idx) -> daraja; W, H -- xarita o'lchami; T -- katak o'lchami (dunyo birligi).
  function pickTileLifted(mx, my, zoom, cam, W, H, T, heightAt) {
    const [wx0, wy0] = TB.Iso.toWorld(mx / zoom + cam.x, my / zoom + cam.y);
    const sx = wx0 - wy0, sy = (wx0 + wy0) / 2;
    for (let s = 2 * (W + H) * T; s > -2 * T; s -= 0.5) {
      const z = s / 2 - sy;
      const wx = (s + sx) / 2, wy = (s - sx) / 2;
      const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
      const idx = ty * W + tx;
      if (heightAt(idx) * LIFT_PX >= z) return idx;
    }
    return -1;
  }

  TB.Lift = { LIFT_PX, liftPx, toScreenLifted, pickTileLifted };
})(typeof window !== 'undefined' ? window : globalThis);
