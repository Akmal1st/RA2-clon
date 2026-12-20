# AGENTS.md: Temir Bo'ron uchun agent qo'llanmasi

Bu fayl OpenCode (va boshqa AI kod agentlari) loyihada ishni davom ettirishi uchun yozilgan.

## Loyiha nima

**Temir Bo'ron**: brauzerda ishlaydigan izometrik real vaqt strategiya (RTS) o'yini. U C&C Red Alert 2 uslubidagi mexanikalardan ilhomlangan, lekin to'liq original.

- Til: o'yin interfeysi, README, commit xabarlari va izohlar **o'zbek tilida** (lotin yozuvi). Kod identifikatorlari ingliz tilida.
- Build bosqichi yo'q: oddiy `<script>` teglari, global `TB` nomlar fazosi, ES modullar ishlatilmaydi. `index.html` ni `file://` orqali ochganda ham ishlashi shart.
- Natijalar, statistika va saqlangan o'yinlar `localStorage` da `temirboron.` prefiksi bilan saqlanadi.

## Qat'iy qoidalar

1. **Originallik.** Red Alert 2 / Westwood / EA nomlari, fraksiyalari, birlik nomlari, grafikasi, ovozlari, musiqasi va xaritalaridan foydalanmang. RA2 fayllari va modlaridan ham foydalanmang. Mexanikalar (garnizon, muhandis, superqurol va h.k.) mumkin, lekin o'z nomlari va grafikasi bilan bo'lsin.
2. **Faqat CC0 yoki ruxsat berilgan litsenziyali assetlar.** Hozir Kenney (CC0) va three.js (MIT) ishlatilgan. Yangi asset qo'shsangiz, litsenziyasini `lib/` ga va README'dagi "Grafika manbalari" bo'limiga yozing.
3. **Internetsiz ishlash.** Assetlar JS fayllarga base64 ko'rinishida joylanadi (`js/assets3d.js`, `js/assetsfx.js`), chunki `file://` da `fetch` ishlamaydi. CDN ulamang.
4. **Eski saqlashlar buzilmasin.** `TB.Game.deserialize` yangi maydonlarni standart qiymat bilan to'ldirishi kerak.
5. Simulyatsiya (`entities.js`, `game.js`, `ai.js`) renderdan mustaqil. Grafika kodi o'yin holatini o'zgartirmasin.

## Ishga tushirish

```sh
npm start              # yoki: ./start.sh (Linux/macOS), start.bat (Windows)
# brauzerda: http://localhost:8080/
```

`index.html` ni to'g'ridan-to'g'ri ochish ham ishlaydi.

## Sinov

```sh
npm install
npx playwright install chromium
npm test               # tests/smoke.mjs, skrinshotlar tests/output/ ga yoziladi
```

Har bir o'zgarishdan keyin `npm test` ni ishga tushiring (uchala sinov: `tests/smoke.mjs`, `tests/campaign.mjs`, `tests/touch.mjs`; bittasini alohida ham ishga tushirish mumkin). GitHub Actions ularni har bir PR'da ishga tushiradi (`.github/workflows/tests.yml`). Sahifa xatolari bo'lsa sinov muvaffaqiyatsiz tugaydi. Sinov ichida simulyatsiyani tezlashtirish uchun `TB.Game.step(S, TB.TICK)` ni sikl bilan chaqiring. Holatga `TB.UI.state` orqali kiriladi.

## Arxitektura

Skriptlar `index.html` da shu tartibda yuklanadi:

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | `TB.TILE`, yer turlari `TB.T`, fraksiyalar `TB.FACTIONS`/`TB.TEAMS`, `TB.WARHEAD`, `TB.BUILDINGS`, `TB.UNITS`, qiyinlik darajalari, xarita o'lchamlari |
| `js/util.js` | `TB.U`: hash, clamp, burchak yordamchilari |
| `js/storage.js` | `TB.Storage`: localStorage (profil, tarix, sozlamalar, saqlash slotlari) |
| `js/audio.js` | WebAudio bilan sintezlangan ovoz va musiqa |
| `js/map.js` | Protsedural, 180° simmetrik xarita. Pastki yarmi yuqori yarmidan ko'chiriladi, shuning uchun yangi xususiyatni yuqori yarmiga (`starts[1]` yoniga) qo'ying |
| `js/path.js` | A* (binary heap, 8 yo'nalish, `land`/`water`/`air` rejimlari) |
| `js/entities.js` | `TB.E`: birlik/bino yaratish, harakat, jang, snaryadlar, ruda, ishlab chiqarish navbatlari, garnizon, muhandis, superqurollar, veteranlik |
| `js/ai.js` | Kompyuter raqib: qurilish rejasi, iqtisod, hujum to'lqinlari, superqurol, muhandis. `ai.mode`: `'off'` (faqat turgan joyida himoyalanadi), `'defend'` (quradi, hujum qilmaydi), boshqa qiymat yoki yo'q bo'lsa odatiy |
| `js/campaign.js` | `TB.Campaign`: missiyalar (`MISSIONS`), joylashtirish (`setup`), vazifalarni tekshirish (`check`, har soniyada `game.js` dan), HUD matni, progress (`temirboron.campaign`) |
| `js/assetsfx.js` | Kenney Smoke Particles atlasi (`TB.FX_ATLAS`), `tools/build-fx.py` yaratadi |
| `js/render.js` | `TB.Iso` proyeksiyasi va `TB.R`: 2D izometrik chizish (`real`, `pixel` uslublari), 3D ustidagi qatlam (HP, tanlash, tuman, effektlar), mini-xarita |
| `lib/three.min.js`, `lib/GLTFLoader.js` | three.js r147 (klassik global `THREE`) |
| `js/assets3d.js` | Kenney GLB modellari (`TB.MODELS3D`), `tools/build-models.cjs` yaratadi. `index.html` da yo'q: `render3d.js` dagi `ensureKenney()` uni faqat `'3d'` uslubi tanlanganda `<script>` bilan yuklaydi |
| `js/assetsq.js` | Quaternius CC0 GLB modellari (`TB.QMODELS`: tanklar, shahar binolari), `tools/build-quaternius.mjs` yaratadi. `render3d.js` dagi `QSPEC`/`QHOUSES` faqat `realistic` uslubda ishlatadi, qolganlari `TB.MIL` modellari |
| `js/assetstex.js` | Poly Haven CC0 fototeksturalari (`TB.TEXTURES`: grass, sand, rock, sky), `tools/build-textures.py` yaratadi. `render3d.js` dagi `photoGround()` ularni uchlardagi `splat` og'irliklari bo'yicha aralashtiradi (faqat `realistic`) |
| `js/models-mil.js` | `TB.MIL`: o'zimizning protsedural harbiy modellar (binolar, texnika, askarlar, tabiat), toon materiallar |
| `js/render3d.js` | `TB.R3`: WebGL renderer, yer, suv, soyalar; `'kenney'` va `'sketch'` uslublari; eskiz post-effekti (`renderSketch`) |
| `js/game.js` | `TB.Game`: `newState`, `step`, `serialize`/`deserialize`, ko'rinish, g'alaba sharti |
| `js/ui.js` | `TB.UI`: kamera, sichqoncha/klaviatura, sensorli boshqaruv (`setupTouch`, `tapAt`, `#touchbar`), yon panel, menyular, asosiy tsikl, avtomatik saqlash. Telefonda (`body.touch`) chekka bo'ylab kamera siljishi o'chiriladi |

### Muhim tafsilotlar

- **Koordinatalar:** dunyo piksellarda, x sharqqa, y janubga, z yuqoriga. Bitta katak `TB.TILE = 32`. Izometrik proyeksiya: `TB.Iso.toScreen(x, y, z) = [x - y, (x + y) / 2 - z]`.
- **3D proyeksiya** (`render3d.js`, `setCamera`) xuddi shu formulani affin matritsa sifatida ishlatadi. Shuning uchun 2D ustki qatlam (HP, tuman, tanlash) va sichqoncha bilan tanlash 3D bilan mos tushadi. Dunyo chap qo'lli bo'lgani uchun sahna `world.scale.y = -1` bilan ko'zgulangan. Buni o'zgartirmang, aks holda yuzalar ichidan ko'rinadi.
- **Egalar:** `0` o'yinchi, `1` AI, `2` neytral (fuqaro binolari). `E.isEnemy` neytralni dushman hisoblamaydi.
- **Grafika uslubi** `settings.gfx`: `'realistic'` (standart, PBR), `'sketch'` (qo'lda chizilgan), `'3d'` (Kenney), `'real'`, `'pixel'`. `realistic` va `sketch` bir xil `TB.MIL` modellaridan foydalanadi; material rejimi `TB.MIL.setMode('pbr'|'toon')`.
- **Kamera:** `render3d.js` da haqiqiy `OrthographicCamera` (30° balandlik, z o'qi sqrt(2/3) ga siqilgan ko'rinish matritsasi), shuning uchun PBR akslari to'g'ri. Proyeksiya baribir `TB.Iso` bilan aynan mos. `G` tugmasi almashtiradi. WebGL bo'lmasa avtomatik 2D ga o'tiladi.
- **Yangi bino yoki birlik qo'shish:**
  1. `config.js` da `TB.BUILDINGS`/`TB.UNITS` ga yozing (`BUILD_ORDER` va `ui.js` dagi `TABS` ham).
  2. 2D ko'rinish uchun `render.js` dagi `drawBuilding` / `UNIT_LAYERS` ga qo'shing.
  3. Eskiz uslubi uchun `models-mil.js` dagi `building()` / `vehicle()` / `soldier()` ga model yozing (o'lchamlar pikselda, birlik +X ga qaraydi, minora `turret` guruhida). Kenney uslubi uchun `render3d.js` dagi `BSPEC` / `USPEC` ga qo'shing; model `tools/build-models.cjs` ro'yxatida bo'lishi kerak.
  4. Kerak bo'lsa AI rejasini (`ai.js`, `PLAN`) yangilang.
- **Jamoa rangi:** Kenney Space modellaridagi `metalRed` materiali jamoa rangi bilan almashtiriladi.
- **Grafika sifati** `settings.quality`: `'auto'`, `'high'`, `'mid'`, `'low'`. `render3d.js` dagi `QUALITY` jadvali piksel nisbati va soya xaritasini belgilaydi; `auto` FPS ni kuzatib pasaytiradi.
- **PWA:** `manifest.webmanifest`, `icons/`, `sw.js` (avval tarmoq, keyin kesh). Yangi JS fayl qo'shsangiz uni `sw.js` dagi `FILES` ro'yxatiga yozing va `VERSION` ni oshiring. Service worker faqat http(s) da ro'yxatdan o'tadi.
- **Dala ta'miri** (`game.js`, `fieldRepair`): texnika zavodi yonida to'xtagan texnika har soniyada 4% tiklanadi. AI (`ai.js`) 30% dan past texnikani `u.retreat` bilan zavodga chekintiradi.
- **Saqlash:** `storage.js` dagi `set()` xotira to'lganda tarixni qisqartiradi va eski slotlarni o'chirib qayta urinadi; nima o'chirilgani `TB.Storage.freed` da.
- **Yangi missiya qo'shish:** `campaign.js` dagi `MISSIONS` ga yozing. Bino koordinatalari start nuqtasiga nisbatan, musbat yo'nalish xarita markaziga (dushmanga) qarab; joy band bo'lsa eng yaqin bo'sh joy olinadi. Vazifa turlari: `build`, `destroyAll`, `destroyKind`, `destroyTag`, `survive`, `protect`, `capture`, `harvest`, `train` (`kind`, `n`). `seq: true` bo'lsa vazifalar ketma-ket ochiladi va joriy vazifaning `hint` matni ko'rsatiladi (o'quv missiyasi). `tutorial: true` bob kampaniya menyusida alohida tugma bo'lib chiqadi. `tag` bino ob'ektiga yoziladi va saqlashda saqlanadi. `lose`: `'base'` yoki `'units'`. Keyin `node tests/campaign.mjs` ni ishga tushiring: u har bir missiyada barcha bino va birliklar joylashganini tekshiradi.
- **Effektlar** `S.effects` ga `{type, x, y, z, t, dur, r}` ko'rinishida qo'shiladi (`exp`, `smoke`, `fire`, `dust`, `flash`, `scorch`, `tracer`, `beam`, `flame`, `shock`, `spark`). `render.js` dagi `drawFx` sprite bilan chizadi.

## Assetlarni qayta yig'ish

```sh
npm run fetch-assets   # Kenney kutubxonasini .kenney/ ga yuklaydi (git sparse checkout)
npm run build-models   # -> js/assets3d.js
npm run build-fx       # -> js/assetsfx.js (Python + Pillow)
npm run build-textures    # -> js/assetstex.js (Python + Pillow, api.polyhaven.com va dl.polyhaven.org ga ulanish kerak)
npm run build-quaternius  # -> js/assetsq.js (avval: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions)
```

## Git

- `main` asosiy branch. O'zgarishlarni alohida branchda qilib, PR oching.
- Commit xabarlari o'zbek tilida, qisqa sarlavha va kerak bo'lsa tushuntirish bilan yoziladi.

## Keyingi g'oyalar

- Eskiz modellariga ko'proq detal (quvurlar, narvonlar, yozuvlar), binolarning shikastlangan holati
- Ko'proq kampaniya missiyalari, missiya ichidagi skript voqealar (qo'shimcha kuchlar, dialoglar), ko'p o'yinchi rejimi (WebRTC)
- Xarita muharriri, ko'proq xarita turlari (qishki, cho'l)
