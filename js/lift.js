// Balandlik (ink rejimi): tekis yer sathidan ko'tarilgan kataklar uchun yagona hisob.
// Ekran y = asosiy y - h * LIFT_PX. Chizish va tanlash shu funksiyalardan foydalanadi.
// Bu fayl hozircha faqat hisob-kitob; chizish va o'yin qoidalari o'zgarmaydi.
(function (g) {
  const LIFT_PX = 16; // bitta balandlik darajasi (ink devor balandligi bilan bir xil)
  const TB = (g.TB = g.TB || {});
  // ?relief=1 bayrog'i: balandlik bilan chizish (standart ko'rinish o'zgarmaydi)
  // Ink rejimida standart: relyef yoqilgan. ?relief=0 bilan o'chiriladi, ?relief=1 bilan (ink bo'lmasa) yoqiladi.
  const rq = (g.location && (g.location.search || '').match(/[?&]relief=(\d)/)) || null;
  TB.RELIEF = rq ? rq[1] === '1' : true; // standart: relyef yoqilgan (ink va klassik)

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


  // Yer rasmi uchun: ekran pikseli bo'yicha ko'rinadigan yuza. Qaytaradi:
  // { idx, z, wall } -- idx: katak, z: nur nuqtasining balandligi (piksel),
  // wall: nur yuqori katakning yon devoriga urilgan (top emas). Yo'q bo'lsa idx = -1.
  // zMin/zMax -- xaritadagi eng past va baland darajalar (piksel), qidiruv oralig'i.
  function surfaceAt(sx, sy, W, H, T, heightAt, zMin, zMax) {
    const sHi = 2 * (sy + zMax), sLo = 2 * (sy + zMin);
    for (let s = sHi; s >= sLo; s -= 1) {
      const z = s / 2 - sy;
      const wx = (s + sx) / 2, wy = (s - sx) / 2;
      const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
      const idx = ty * W + tx, top = heightAt(idx) * LIFT_PX;
      if (top >= z) return { idx, z, wall: top - z > 1 };
    }
    return { idx: -1, z: 0, wall: false };
  }


  // Tekis-0 zona: katak va uning R radiusidagi barcha qo'shnilari 0 sathda bo'lsa 1.
  // Shunday pikselda ko'rish nuri birinchi marta yer sathida uriladi, qidiruv kerak emas.
  // R = eng baland daraja + 1 (nur har katakda 16 px ko'tariladi, shuning uchun bundan uzoq baland yer yetmaydi).
  function flatZero(W, H, heightAt, maxLevel) {
    const R = Math.max(0, maxLevel) + 1;
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let ok = 1;
      for (let dy = -R; dy <= R && ok; dy++) for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || heightAt(yy * W + xx) !== 0) { ok = 0; break; }
      }
      out[y * W + x] = ok;
    }
    return out;
  }

  TB.Lift = { LIFT_PX, liftPx, toScreenLifted, pickTileLifted, surfaceAt, flatZero };
})(typeof window !== 'undefined' ? window : globalThis);
