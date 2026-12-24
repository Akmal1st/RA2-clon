# AGENTS.md: Temir Vodiy uchun agent qo'llanmasi

Bu fayl OpenCode (va boshqa AI kod agentlari) loyihada ishni davom ettirishi uchun yozilgan.

## Loyiha nima

**Temir Vodiy**: brauzerda ishlaydigan izometrik real vaqt strategiya (RTS) o'yini. U C&C Red Alert 2 uslubidagi mexanikalardan ilhomlangan, lekin to'liq original.

**Yozuv:** o'yinchiga ko'rinadigan barcha matnlar (UI, nomlar, kampaniya, README) o'zbek lotin alifbosining yangi (2026) variantida: o' → ö, g' → ğ, sh → ş, ch → ç; tutuq belgisi (ma'lumot) o'zgarmaydi. Kod, kalitlar, CSS sinflari va kod izohlari eski yozuvda qolishi mumkin. Sinovlardagi `text=...` selektorlari ham yangi yozuvda.

- Til: o'yin interfeysi, README, commit xabarlari va izohlar **o'zbek tilida** (lotin yozuvi). Kod identifikatorlari ingliz tilida.
- Build bosqichi yo'q: oddiy `<script>` teglari, global `TB` nomlar fazosi, ES modullar ishlatilmaydi. `index.html` ni `file://` orqali ochganda ham ishlashi shart.
- Natijalar, statistika va saqlangan o'yinlar `localStorage` da `temirboron.` prefiksi bilan saqlanadi.

## Qat'iy qoidalar

1. **Originallik.** Red Alert 2 / Westwood / EA nomlari, fraksiyalari, birlik nomlari, grafikasi, ovozlari, musiqasi va xaritalaridan foydalanmang. RA2 fayllari va modlaridan ham foydalanmang. Mexanikalar (garnizon, muhandis, superqurol va h.k.) mumkin, lekin o'z nomlari va grafikasi bilan bo'lsin.
2. **Faqat CC0 yoki ruxsat berilgan litsenziyali assetlar.** Hozir faqat Kenney Smoke Particles (CC0) ishlatilgan, qolgan grafika kod bilan chiziladi. Yangi asset qo'shsangiz, litsenziyasini `lib/` ga va README'dagi "Grafika manbalari" bo'limiga yozing.
3. **Internetsiz ishlash va tezlik.** Assetlar JS fayllarga base64 ko'rinishida joylanadi (`js/assetsfx.js`), chunki `file://` da `fetch` ishlamaydi. CDN ulamang. Foydalanuvchi eng yuqori FPS'ni talab qildi: 3D/WebGL uslublar olib tashlangan, ularni qaytarmang.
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

Har bir o'zgarishdan keyin `npm test` ni ishga tushiring (`tests/smoke.mjs`, `campaign.mjs`, `touch.mjs`, `pathfinding.mjs`, `techtree.mjs`, `layout.mjs` (1366x768 ekran), `balance.mjs` (AI har koloniya bilan 12 daqiqa o'ynaydi va laboratoriya/koloniya obyektlarini qurishi tekshiriladi; teng narxli duellar jadvali chiqadi, 4 baravardan katta ustunlik belgilanadi — yangi birlik qo'shsangiz `DUELS` ga ham yozing); bittasini alohida ham ishga tushirish mumkin). GitHub Actions ularni har bir PR'da ishga tushiradi (`.github/workflows/tests.yml`). Sahifa xatolari bo'lsa sinov muvaffaqiyatsiz tugaydi. Sinov ichida simulyatsiyani tezlashtirish uchun `TB.Game.step(S, TB.TICK)` ni sikl bilan chaqiring. Holatga `TB.UI.state` orqali kiriladi.

## Arxitektura

Skriptlar `index.html` da shu tartibda yuklanadi:

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | `TB.TILE`, yer turlari `TB.T`, fraksiyalar `TB.FACTIONS`/`TB.TEAMS`, `TB.WARHEAD`, `TB.BUILDINGS`, `TB.UNITS`, qiyinlik darajalari, xarita o'lchamlari |
| `js/util.js` | `TB.U`: hash, clamp, burchak yordamchilari |
| `js/storage.js` | `TB.Storage`: localStorage (profil, tarix, sozlamalar, saqlash slotlari) |
| `js/audio.js` | WebAudio bilan sintezlangan ovoz va musiqa |
| `js/map.js` | Protsedural, 180° simmetrik xarita. Pastki yarmi yuqori yarmidan ko'chiriladi, shuning uchun yangi xususiyatni yuqori yarmiga (`starts[1]` yoniga) qo'ying. Standart shakl `'rect'` (RA2'dagidek): katak to'ri `2a+1` (a = size/√2), o'ynaladigan maydon ekranga parallel izometrik to'rtburchak (`S.rect`, 2:1), tashqaridagi kataklar `TB.T.EDGE` (yurib/uchib bo'lmaydi, chizilmaydi). Joylashuvlar uchun `P(fu, fv)`. Bazalar chap va o'ng chetda. `'diamond'` faqat eski (v1) saqlashlar uchun |
| `js/path.js` | A* (binary heap, 8 yo'nalish, `land`/`water`/`air` rejimlari), mintaqalar (yetib bo'lmaydigan nishon → eng yaqin nuqta), yo'lni tekislash (string pulling), band kataklarni aylanib o'tish; sinov: `tests/pathfinding.mjs` |
| `js/entities.js` | `TB.E`: birlik/bino yaratish, harakat, jang, snaryadlar, ruda, ishlab chiqarish navbatlari, garnizon, muhandis, superqurollar, veteranlik |
| `js/ai.js` | Kompyuter raqib: qurilish rejasi, iqtisod, hujum to'lqinlari, superqurol, muhandis. `ai.mode`: `'off'` (qurmaydi, hujum qilmaydi, faqat turgan joyida himoyalanadi va binolarini ta'mirlaydi), `'defend'` (quradi, hujum qilmaydi; hozircha missiyalarda ishlatilmaydi), boshqa qiymat yoki yo'q bo'lsa odatiy. AI tuman bilan cheklangan (`updateVision`, `ai.seen`): faqat o'zi ko'rgan nishonlarni biladi, kemalarni faqat suv yonidagi nishonga yuboradi |
| `js/campaign.js` | `TB.Campaign`: missiyalar (`MISSIONS`), joylashtirish (`setup`), vazifalarni tekshirish (`check`, har soniyada `game.js` dan), HUD matni, progress (`temirboron.campaign`) |
| `js/assetsfx.js` | Kenney Smoke Particles atlasi (`TB.FX_ATLAS`), `tools/build-fx.py` yaratadi |
| `js/pixel.js` | `TB.PX`: piksel-art palitrasi (`PAL`), `quantize` (palitraga keltirish, qora kontur, bir xil shaffof soyalar), sprite keshi `cached`, qo'lda chizilgan askarlar `soldier`, piksel chiziq/ellips/belgilar |
| `js/voxel.js` | `TB.VX`: voksel modellar quruvchisi (`box`, `slope`, `cyl*`, `rod`, `sphere`, `prism`, `paint`), materiallar (`M`, jamoa rampalari) va renderer `render(model, angle, team, Z, opts)`: 32 yo'nalish, pog'onali yorug'lik, metall yaltirashi, qora kontur, ichki chiziqlar, soya. `sprite(key, make)` keshi |
| `js/vxmodels.js` | `TB.VXM`: texnika (korpus + minora + `pivot`, zanjir kadrlari), piyodalar (`inf(kind, pose)`: 0-3 yurish, 4 otish, 5 yiqilgan), daraxt/qoya/ruda (`nature`) |
| `js/vxbuild.js` | `TB.VXB`: binolar (`get(kind, stage, dmg, on, charge)`: qurilish 0-4, butun 5, shikast 1-2, chiroq kadri), minorali binolar va radar likopchasi (`part`) |
| `js/render.js` | `TB.Iso` proyeksiyasi va `TB.R`: 2D izometrik chizish, HP, tanlash, tuman, effektlar, mini-xarita. Binolar, texnika, piyodalar, daraxtlar, qoyalar va ruda voksel modellardan piksel sprite'ga render qilinib keshlanadi (`drawBuildingVx`, `drawVehicle`, `drawInfantry`), yer `buildTerrain` da to'g'ridan-to'g'ri piksel-art sifatida yaratiladi. `PSC = 1` |
| `js/game.js` | `TB.Game`: `newState`, `step`, `serialize`/`deserialize`, ko'rinish, g'alaba sharti |
| `js/ui.js` | `TB.UI`: kamera, sichqoncha/klaviatura, sensorli boshqaruv (`setupTouch`, `tapAt`, `#touchbar`), yon panel, menyular, asosiy tsikl, avtomatik saqlash. Telefonda (`body.touch`) chekka bo'ylab kamera siljishi o'chiriladi |

### Muhim tafsilotlar

- **Koordinatalar:** dunyo piksellarda, x sharqqa, y janubga, z yuqoriga. Bitta katak `TB.TILE = 32`. Izometrik proyeksiya: `TB.Iso.toScreen(x, y, z) = [x - y, (x + y) / 2 - z]`.
- **Egalar:** `0` o'yinchi, `1` AI, `2` neytral (fuqaro binolari). `E.isEnemy` neytralni dushman hisoblamaydi.
- **Grafika:** faqat piksel-art. `ui.js` dunyoni `TB.R.PSC` masshtabidagi kichik canvasga chizadi va butun songa qirrali kattalashtiradi, shuning uchun `zoom` faqat 1 va 2 (`ZOOMS`). Yangi rang kerak bo'lsa `TB.PX.PAL` ga qo'shing. Sprite kaliti animatsiya kadri, yo'nalish (16), qurilish darajasi va h.k. ni o'z ichiga oladi; yangi holat qo'shsangiz kalitga ham qo'shing. Grafika sozlamalari va `G` tugmasi yo'q.
- **Yangi bino yoki birlik qo'shish:**
  1. `config.js` da `TB.BUILDINGS`/`TB.UNITS` ga yozing (`BUILD_ORDER` yoki mudofaa uchun `DEFENSE_ORDER`, birliklar uchun `ui.js` dagi `TABS` ham; har bir ro'yxat bosqich bo'yicha tartiblangan). `req` texnologiya daraxtidagi o'rnini belgilaydi: Elektr → Ruda zavodi va Kazarma → Texnika zavodi (ikkalasini talab qiladi) → Radar → Tadqiqot markazi → superqurollar. `defense: true` bino Mudofaa tabiga va alohida `defense` navbatiga tushadi (`E.catOf`, `E.isStruct`), shuning uchun binolar va mudofaa parallel quriladi; `E.place(S, owner, tx, ty, cat)`. Maslahatdagi "Ochadi" ro'yxati `req` dan avtomatik chiqadi; `tests/techtree.mjs` zanjirni tekshiradi.
  2. Ko'rinish uchun `vxbuild.js` (bino) yoki `vxmodels.js` (texnika/piyoda) ga voksel model yozing.
  3. Kerak bo'lsa AI rejasini (`ai.js`, `PLAN`) yangilang.
  4. Fraksiya obyekti uchun `faction`, koloniya obyekti uchun `colony` (koloniya id) yozing. `tests/smoke.mjs` har fraksiya/koloniya uchun yon panelda barcha obyektlar borligini tekshiradi, shuning uchun `TABS` ga qo'shishni unutmang.
- **Koloniyalar** (`TB.COLONIES`): har biri faqat `element` (bitta obyekt) beradi, `perks` bo'sh; `E.perk` qoldirilgan, lekin hozir hamma qiymat 1. Yangi binolar: devor (`wall`, `E.wallLine`, `E.placeWallLine`, ko'rinishi `wall0..wall15` qo'shni bitmaskasi), `field` (`E.fieldMult`), `income`/`dock` (bozor), `repairArm` (neytral Ustaxona), `airOnly` minoralar, `coastal` (Dengiz qal'asi), ko'p qavatli bino (`floors`, `E.garCap`). WARHEAD jadvalidagi `wall` ustuni devorga zararni belgilaydi. Maxsus mexanikalar `entities.js` da: qalqon (`shield`), taran (`ram`, `frontArmor`), ko'rinmaslik (`cloak`, `sub`, fosh qilish `detect`), belgi (`mark`), girdob (`pulse`), muzlatish (`cryo`), zalp (`salvo`), davolash (`healer`), samolyotlar (`plane`, `ammo`, `rearm`, Aerodrom joylari `E.planeRoom`), amfibiya kodi qoldirilgan, lekin Amfibiya tanki olib tashlangan.
- **PWA:** `manifest.webmanifest`, `icons/`, `sw.js` (avval tarmoq, keyin kesh). Yangi JS fayl qo'shsangiz uni `sw.js` dagi `FILES` ro'yxatiga yozing va `VERSION` ni oshiring. Service worker faqat http(s) da ro'yxatdan o'tadi.
- **Dala ta'miri** (`game.js`, `fieldRepair`): texnika zavodi yonida to'xtagan texnika har soniyada 4% tiklanadi. AI (`ai.js`) 30% dan past texnikani `u.retreat` bilan zavodga chekintiradi.
- **Saqlash:** `storage.js` dagi `set()` xotira to'lganda tarixni qisqartiradi va eski slotlarni o'chirib qayta urinadi; nima o'chirilgani `TB.Storage.freed` da.
- **Yangi missiya qo'shish:** `campaign.js` dagi `MISSIONS` ga yozing. Bino koordinatalari start nuqtasiga nisbatan, musbat yo'nalish xarita markaziga (dushmanga) qarab; joy band bo'lsa eng yaqin bo'sh joy olinadi. Vazifa turlari: `build`, `destroyAll`, `destroyKind`, `destroyTag`, `survive` (`reinforce`: vaqt tugaganda keladigan birliklar, `arrive`: xabar), `protect`, `deadline` (vaqt chegarasi, o'tsa mag'lubiyat), `capture`, `harvest`, `train` (`kind`, `n`). `protect` va `deadline` g'alabaga xalaqit bermaydi, faqat buzilsa mag'lubiyat. `seq: true` bo'lsa vazifalar ketma-ket ochiladi va joriy vazifaning `hint` matni ko'rsatiladi (o'quv missiyasi). `tutorial: true` bob kampaniya menyusida alohida tugma bo'lib chiqadi. `tag` bino ob'ektiga yoziladi va saqlashda saqlanadi. `lose`: `'base'` yoki `'units'`. Keyin `node tests/campaign.mjs` ni ishga tushiring: u har bir missiyada barcha bino va birliklar joylashganini tekshiradi.
- **Effektlar** `S.effects` ga `{type, x, y, z, t, dur, r}` ko'rinishida qo'shiladi (`exp`, `smoke`, `fire`, `dust`, `flash`, `scorch`, `tracer`, `beam`, `flame`, `shock`, `spark`). `render.js` dagi `drawFx` sprite bilan chizadi.

## Assetlarni qayta yig'ish

```sh
npm run fetch-assets   # Kenney kutubxonasini .kenney/ ga yuklaydi (git sparse checkout)
npm run build-fx       # -> js/assetsfx.js (Python + Pillow)
```

## Godot versiyasi (`godot/`, ishlab chiqilmoqda)

Godot 4.7, GDScript, `gl_compatibility`. JS versiyasi asosiy bo'lib qoladi; Godot uning ma'lumotlaridan foydalanadi.

- **Mexanika rejasi (faqat Godot, JS ga ko'chirilmaydi):** 1) boshqaruv — tayyor; 2) joy taktikasi (balandlik, o'rmon, yon/orqa zarba) — tayyor; 3) balans — tayyor; 4) neft va kuzatuv minoralari, boy ruda — tayyor; 5) aqlliroq AI — tayyor; 6) tadqiqotlar.
- **Masshtab:** faqat 1x (`main.gd`, `ZOOMS`), foydalanuvchi qarori: qaytarmang.
- **Buyruqlar:** o'yinchi buyrug'i `S.give(u, {type, x, y, target}, append)` yoki `S.order_group(...)` orqali beriladi (navbat, patrul, saf); `order_*` funksiyalari ichki, navbatga tegmaydi (AI ham shularni ishlatadi). Holatlar: `Ent.HUNT/HOLD/CEASE`.
- **Joy taktikasi:** balandlik va o'rmon qoidalari `sim.gd` da (`HIGH_*`, `COVER_MULT`, `above`, `in_cover`, `_view_tiles`), zarar koeffitsiyentlari `combat.gd` dagi `_place_mult`. Nishonga olishda `S.seen_by` emas, `S.spots` ishlatiladi (raqib ham tumanga bo'ysunadi: `visible_ai`). Duel sinovida bu qoidalar o'chirilgan, alohida `terrain` qismi tekshiradi.
- **Balans:** Godot'ning o'z raqamlari `godot/data/balance.json` da (qo'lda yoziladi, `config.json` ustiga qo'yiladi; `strong`/`weak` qurish tugmasi izohida ko'rinadi). O'zgartirgach `npm run godot:balance` ni ishga tushiring (~1.5 daqiqa): teng pulli to'liq jadval, har birlikning kuchli raqibi va o'ljasi bo'lishi shart. `duels` qismi esa JS balansi bilan faqat jang kodini solishtiradi.
- **Yon panel:** so'zlar o'rniga `icons.gd` dagi 12x12 piksel-art ikonkalar (matn ko'rinishida chizilgan, yangisi `ART` ga qo'shiladi), tugmalar `icon_button.gd`. Nomlar va izohlar faqat tooltip'da hamda pastdagi ma'lumot oynasida (`_draw_info`). Panelga yangi matnli tugma qo'shmang.
- **Xarita nuqtalari** (`Sim._place_points`): `derrick` va `watchtower`, xossalari `balance.json` dagi `BUILDINGS` da (`point`: buzilmaydi, sotilmaydi, bazani kengaytirmaydi va tirik qolish hisobiga kirmaydi; `hold`: yonida turib egallash soniyasi). Kampaniyada yo'q. Modellari `tools/godot-models.js` da: o'zgarsa `node tools/godot-export.mjs sprites`. Boy ruda: `Sim.is_rich`. Bino egasi `Combat.take` orqali o'zgartiriladi.
- **Raqib** (`ai.gd`): `smart()` (O'rta va Qiyin, kampaniyadan tashqari) — `SMART_PLAN`, xarajat muvozanati (`_short`, `_broke`), ko'rilgan qo'shinga mos tarkib (`_pick`), saf va qanot hujumi, chekinish (`_lead`), yig'uvchilarga ov (`_raids`). Oson daraja va kampaniya eski mantiqda. `me`/`foe`: AI istalgan tomonda o'ynay oladi (`Sim.rival`, faqat sinovda). AI o'zgarsa `npm run godot:match` (~2.5 daqiqa): `tests/ai_old.gd` ga qarshi kamida 65% g'alaba; taktikalarni alohida o'lchash: `match=N:eco-raid` (zsh da `${i}` yozing).
- **Konlar:** `map_gen.gd` (JS dagi kabi) simmetriyada ko'p konni bo'sh qoldiradi, `Sim._fill_wells` ularni to'ldiradi (kampaniyada emas).
- **Holati:** uchala bosqich tayyor: xarita, harakat, iqtisod, jang, tuman, AI, koloniyalar, superqurollar, kampaniya, saqlash, statistika, ovoz, sensorli boshqaruv. Yo'q: tarmoq o'yini, tayyor dastur (export preset va shablonlar).
- Kampaniya matni va joylashuvi JS'da (`js/campaign.js`) o'zgartiriladi, keyin `node tools/godot-export.mjs campaign`. Ovoz: `js/audio.js`, keyin `node tools/godot-export.mjs sounds` (WAV, `data/sounds/`). Yangi vazifa turini `campaign.gd` ga ham qo'shing.
- **Saqlash** (`Sim.serialize`/`restore`, `store.gd`, `user://*.dat`): `Ent`, `Player`, `AI` dagi barcha maydonlar avtomatik saqlanadi, yo'q maydonlar standart qiymatida qoladi. `Sim` ga yangi holat maydoni qo'shsangiz `SAVED` ro'yxatiga ham yozing. Sinovlar `Store.dir` ni boshqa papkaga o'zgartiradi.
- **Sensor** (`main.gd`, `_touch_input`): sensordan yasalgan sichqoncha hodisalari (`DEVICE_ID_EMULATION`) faqat interfeys tugmalari uchun, xaritada e'tiborsiz qoldiriladi.
- **Buyruqlar:** `npm run godot` (o'yin), `npm run godot:test` (oynasiz sinovlar, 3 tadan parallel; bitta qism: `sh tools/godot-test.sh base`, `campaign`, `control`, `terrain`, `points`, `duels=0..2`, `ai=arctic`), `npm run godot:shot` (oynali sinov, rasmlar `godot/tests/output/`), `npm run godot:export` (JS dan qayta eksport).
- `godot/data/*` va `godot/tests/golden.json`, `duels.json` ni `tools/godot-export.mjs` yaratadi, qo'lda o'zgartirmang. `config.js`, voksel modellar, `map.js` yoki `path.js` o'zgarsa, eksportni qayta ishga tushiring.
- Xarita va yo'l topish JS bilan aynan bir xil natija berishi shart (`tests/run_tests.gd` etalon bilan solishtiradi). Buning uchun tasodifiy sonlar tartibi va kasr hisoblari saqlangan.
- Duellar natijasi JS bilan 0.3 dan kam farq qilishi kerak: jang yoki balans JS da o'zgarsa, `node tools/godot-export.mjs config duels sprites ui` ni ishlating va o'zgarishni `combat.gd` ga ham ko'chiring.
- Yangi `.gd` faylda `class_name` bo'lsa, avval `godot --headless --path godot --import` kerak.
- Fayllar: `sim.gd` (holat, harakat, tuman, asosiy qadam; renderdan mustaqil), `combat.gd`, `economy.gd` (navbatlar, qurilish, ruda, ta'mir), `ai.gd`, `player.gd`, `sidebar.gd`, `build_button.gd`, `campaign.gd`, `store.gd`, `snd.gd` (autoload `Snd`), `menu.gd` (barcha menyu sahifalari), `map_gen.gd`, `pathfinder.gd`, `ent.gd`, `db.gd` (balans), `sprites.gd` (atlas), `terrain_view.gd` + `shaders/terrain.gdshader` (yer, bir marta chiziladi), `world_view.gd` (qatlamlar), `minimap.gd`, `main.gd` (kamera, boshqaruv, panel).

## Git

- `main` asosiy branch. O'zgarishlarni alohida branchda qilib, PR oching.
- Commit xabarlari o'zbek tilida, qisqa sarlavha va kerak bo'lsa tushuntirish bilan yoziladi.

## Keyingi g'oyalar

- Binolarning shikastlangan holati uchun 2D ko'rinishlar
- Ko'proq kampaniya missiyalari, missiya ichidagi skript voqealar (qo'shimcha kuchlar, dialoglar), ko'p o'yinchi rejimi (WebRTC)
- Xarita muharriri, ko'proq xarita turlari (qishki, cho'l)
