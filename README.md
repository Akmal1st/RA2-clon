# Temir Bo'ron

Brauzerda o'ynaladigan original real vaqt strategiya (RTS) o'yini. Klassik "baza qurish, ruda yig'ish va qo'shin tayyorlash" janrida yozilgan. Nomi, fraksiyalari, birliklari, grafikasi va ovozlari to'liq original: hammasi kod orqali chiziladi va sintez qilinadi, tashqi fayllar yo'q.

## Ishga tushirish

Hech qanday build kerak emas:

- **Eng oddiy yo'l:** `index.html` faylini brauzerda oching (ikki marta bosish kifoya).
- **Lokal server:** Windows'da `start.bat`, Linux/macOS'da `./start.sh` ni ishga tushiring, yoki `npm start` buyrug'ini bering. Brauzer `http://localhost:8080/` manzilida ochiladi. Node.js bo'lmasa skript Python'ning `http.server` idan foydalanadi.
- **GitHub Pages:** repo sozlamalarida Pages'ni `main` branch, `/ (root)` ga yoqing.

### Ishlab chiquvchilar uchun

- `npm install && npx playwright install chromium && npm test` uchala sinovni ishga tushiradi:
  - `tests/smoke.mjs`: qurilish, ishlab chiqarish, 2 daqiqalik simulyatsiya, dala ta'miri, saqlash/yuklash va grafika;
  - `tests/campaign.mjs`: har bir missiyaning joylashuvi, vazifalar mantiqi (o'quv missiyasining ketma-ketligi ham), saqlash/yuklash, menyu va progress;
  - `tests/touch.mjs`: telefon rejimida sensorli boshqaruv.
- GitHub Actions (`.github/workflows/tests.yml`) har bir PR'da shu sinovlarni avtomatik ishga tushiradi.
- `npm run fetch-assets` va `npm run build-fx` Kenney portlash/tutun sprite'larini qayta yig'adi.
- AI agentlar (OpenCode va boshqalar) uchun qo'llanma: [AGENTS.md](AGENTS.md).

## O'rnatish

O'yinni telefon yoki kompyuterga ilova sifatida o'rnatish mumkin (PWA). O'rnatilgan o'yin to'liq ekranda, o'z belgisi bilan ochiladi va birinchi yuklanishdan keyin internetsiz ishlaydi. O'yin ichida: **Bosh menyu → O'rnatish**. Bu oyna holatni ko'rsatadi (o'rnatilganmi, oflayn rejim yoqilganmi) va brauzer ruxsat bersa, bir tugma bilan o'rnatadi.

- **Android (Chrome):** o'yinni veb-manzildan oching → O'rnatish → «Ilova sifatida o'rnatish». Yoki Chrome menyusi (⋮) → «Ilovani o'rnatish».
- **iPhone / iPad (Safari):** «Ulashish» → «Bosh ekranga qo'shish».
- **Kompyuter (Chrome / Edge):** manzil satridagi «O'rnatish» belgisi yoki o'yindagi tugma. O'yin alohida oynada ochiladi.
- **Fayllardan:** arxivni yuklab oling, `start.bat` / `start.sh` bilan lokal serverni ishga tushiring va `http://localhost:8080/` dan o'rnating. `index.html` ni to'g'ridan-to'g'ri ochsangiz ham o'yin ishlaydi, lekin `file://` dan ilova sifatida o'rnatib bo'lmaydi.

Natijalar va saqlangan o'yinlar brauzer xotirasida (localStorage) saqlanadi; o'rnatilgan ilova ham shu brauzerning xotirasidan foydalanadi.

## O'yin

**Fraksiyalar** (o'yin boshida tanlanadi, raqib ikkinchisini oladi):
- **Shimoliy Ittifoq** (ko'k): Shtativ-snayper; laboratoriyadan keyin Soya-android (qimirlamasa ko'rinmas, nishonni belgilaydi), Qalqon tanki (lazer + tiklanadigan qalqon), Relsli to'p minorasi (chiziq bo'ylab teshib otadi), Radar kreyseri (havoga qarshi, suvosti kemalarini fosh qiladi), Burgut qiruvchisi (2 raketa, Aerodromda qayta qurollanadi); superqurol: Orbital zarba
- **Qizil Qum Legioni** (qizil): Minomyot-android; laboratoriyadan keyin Gorilla-mex (zirhli piyoda robot, minigun), Qo'chqor taran tanki (olov + texnikaga taran zarbasi), Qum girdobi minorasi (atrofga zarar va sekinlashtirish), Qum suvosti kemasi (suv ostida ko'rinmas, torpeda), Qarchig'ay bombardimonchisi (6 bomba qatori); superqurol: Ballistik raketa
- **Koloniyalar** (har fraksiyada 3 ta): doimiy bonus va Tadqiqot markazidan keyin o'z obyekti. Ittifoq: Muzli Shimol — Kriyo tank (sekinlashtiradi va muzlatadi), Osmon porti — Dron to'dasi, Port bandargohi — Amfibiya tanki (suvda va quruqlikda). Legion: Vohalar — Kvadrokopter (piyodalarni davolaydi), Tog'li qal'a — Gaubitsa bunkeri (14 katak), Cho'l karvoni — Raketa yuk mashinasi (8 raketa zalpi)

**O'quv mashg'uloti** (Kampaniya menyusining yuqorisida): yangi boshlovchilar uchun. Vazifalar birin-ketin ochiladi va har birining ostida nima qilish kerakligi haqida maslahat chiqadi: shtabni joylashtirish, elektr stansiyasi, ruda zavodi, kazarma, askar tayyorlash va hujum.

**Kampaniya** (asosiy menyu → Kampaniya): Temir vodiysi uchun urush haqida 6 ta hikoyali missiya, har bir tomon uchun 3 tadan. Har bir missiya brifingdan boshlanadi va o'z vazifalariga ega: postni yo'q qilish, minorani himoya qilib chidash, muhandis bilan texnologiya markazini egallash, bazasiz zarba guruhi bilan reyd, ruda yig'ish, superqurolni yo'q qilish. Vazifalar o'yin ekranining yuqori o'ng burchagida ko'rinadi. Missiya bajarilsa keyingisi ochiladi. Yulduzlar qiyinlikka qarab beriladi: Oson 1, O'rta 2, Qiyin 3.

**Tezkor jang:** tasodifiy xaritada AI'ga qarshi. Maqsad: dushmanning barcha binolarini va ko'chma shtabini yo'q qilish.

**Binolar:** Shtab, Elektr stansiyasi, Ruda zavodi, Robot zavodi, Texnika zavodi, Radar, Pulemyot minorasi, To'p minorasi, Aerodrom, Kema zavodi (suvda), Tadqiqot markazi, superqurol. Xaritada neytral fuqaro binolari ham bor.

**Birliklar:** piyoda robotlar (Android, Kentavr-raketa, Shar-muhandis),  Razvedka mashinasi, Yengil tank, Og'ir tank, Artilleriya, Ruda yig'uvchi, Ko'chma shtab, Hujumchi vertolyot, Patrul kemasi, Esminets va fraksiyaga xos birliklar.

**Maxsus mexanikalar:**
- Shar-muhandis dushman binosini egallaydi yoki o'z binosini to'liq ta'mirlaydi
- Piyodalar fuqaro binolariga kirib, ichidan o'q uzadi (5 tagacha)
- Superqurollar har 5 daqiqada zaryadlanadi; raqib ogohlantiriladi
- Vertolyotlarga faqat zenit qurollari (raketachi, pulemyotlar) ura oladi; kemalar faqat suvda yuradi
- Veteranlik: 3 ta yo'q qilishda veteran (+25% zarar), 7 tada elita (+50% zarar, o'zini tiklaydi)

**Imkoniyatlar:**
- **Klassik RTS piksel-art grafika:** texnika, binolar, piyodalar, daraxt va qoyalar kichik voksel modellaridan har bir yo'nalish uchun piksel sprite'ga render qilinadi (90-yillar izometrik strategiyalaridagi kabi): 32 yo'nalish, aylanadigan minoralar, zanjir animatsiyasi, otishda tepki, qurilish iskalasi va shikast holatlari, qora kontur, metall yaltirashi va soyalar. Yer to'g'ridan-to'g'ri piksel-art sifatida yaratiladi, suv yuzasi jonli. HUD harbiy po'lat panel uslubida, piksel kursorlar bilan. Hammasi bir marta render qilinib keshga olinadi, shuning uchun o'yin 60 kadr/soniyada ishlaydi. Zoom 1x va 2x.
- Portlash, olov va tutun effektlari Kenney'ning **Smoke Particles** (CC0) sprite'laridan; shikastlangan binolar yonadi, piyoda robotlar yurganda oyoqlari, g'ildiraklari yoki vintlari harakatlanadi, portlash joylarida kuygan izlar qoladi
- Protsedural, simmetrik xaritalar (3 o'lcham, seed bo'yicha takrorlanadi)
- Ruda iqtisodi, qayta o'sadigan konlar, energiya tizimi (energiya yetmasa qurilish sekinlashadi)
- Tuman (fog of war), radar bilan mini-xarita
- Zirh/kallak tizimi: har bir qurol har xil nishonga har xil samarali
- 3 qiyinlik darajasidagi AI: baza quradi, iqtisod yuritadi, hujum to'lqinlari yuboradi, bazasini himoya qiladi, binolarini ta'mirlaydi va og'ir shikastlangan texnikani ta'mirga olib qaytadi
- **Dala ta'miri:** texnika zavodi yonida to'xtab turgan texnika sekin tiklanadi (narxi binolar ta'miri kabi)
- **Ta'mirlash ustaxonasi** (Texnika zavodidan keyin): yonidagi texnika va vertolyotlar sekundiga 12% tiklanadi; **Robot ustaxonasi** (Robot zavodidan keyin): piyoda robotlar sekundiga 10% bepul ta'mirlanadi
- Guruhlar (Ctrl+1..9), hujumkor yurish, yig'ilish nuqtasi, ta'mirlash, sotish, veteranlik yulduzlari
- WebAudio bilan sintezlangan ovoz effektlari va fon musiqasi

## Boshqaruv

| Tugma | Amal |
|---|---|
| Chap tugma / ramka | Tanlash (Shift: qo'shish, ikki marta bosish: bir turdagilar) |
| O'ng tugma | Yurish / hujum / ruda yig'ish / yig'ilish nuqtasi |
| Ctrl + o'ng tugma yoki A | Hujumkor yurish |
| S / D | To'xtash / Ko'chma shtabni joylashtirish |
| Ctrl+1..9 / 1..9 | Guruh saqlash / tanlash |
| Strelkalar, ekran cheti | Kamera (chetda tursa tezlashadi) |
| M yoki ⤢ | Katta radar (telefonda mini-xaritani bosing) |
| O'ng tugmani bosib surish | Tezkor kamera |
| O'rta tugma bilan sudrash | Xaritani ushlab siljitish |
| Sichqoncha g'ildiragi | Zoom: 1x yoki 2x |
| H / Probel | Shtabga / tanlanganga o'tish |
| Q / W / E / R | Binolar / Piyoda / Texnika / Havo va dengiz bo'limi |
| Delete | Binoni sotish |
| Esc / P | Pauza menyusi |

**Telefon va planshet (sensorli ekran):**

| Harakat | Amal |
|---|---|
| Birlikni bosish | Tanlash (ikki marta bosish: ekrandagi shu turdagilar) |
| Yerni / dushmanni bosish | Tanlanganlar yuradi / hujum qiladi |
| Bir barmoq bilan surish | Kamerani siljitish |
| Ikki barmoq | Yaqinlashtirish / uzoqlashtirish |
| Uzoq bosib surish yoki "Ramka" | Ramka bilan tanlash |
| "Hammasi" / "Hujum" / ✕ | Barcha jangchilarni tanlash / hujumkor yurish / bekor qilish |
| Qurilish tugmasini uzoq bosish | Navbatdan bekor qilish |

## Brauzer xotirasida saqlanadigan ma'lumotlar

Hammasi `localStorage`da, `temirboron.` prefiksi bilan:

- `temirboron.profile`: umumiy statistika (o'yinlar, g'alabalar, eng yaxshi ball, eng tez g'alaba, qiyinlik bo'yicha natijalar va h.k.)
- `temirboron.history`: oxirgi 50 ta o'yin natijasi
- `temirboron.save.auto`, `temirboron.save.1..3`: saqlangan o'yinlar (avtosaqlash har 60 soniyada va sahifa yopilganda)
- `temirboron.settings`: ovoz, musiqa, kamera tezligi

Xotira to'lsa, o'yin avval tarixni qisqartiradi, keyin eng eski saqlashlarni o'chirib qayta urinadi va bu haqda xabar beradi. "Yuklash" oynasida band joy ko'rsatiladi.
- `temirboron.campaign`: kampaniya progressi (yulduzlar, eng tez vaqt)

## Kod tuzilishi

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | Birliklar, binolar, qiyinlik sozlamalari |
| `js/map.js` | Xarita generatsiyasi |
| `js/path.js` | A* yo'l topish, mintaqalar va yo'lni tekislash |
| `js/entities.js` | Harakat, jang, ruda yig'ish, ishlab chiqarish |
| `js/ai.js` | Kompyuter raqib |
| `js/campaign.js` | Kampaniya missiyalari, vazifalar, progress |
| `js/pixel.js` | Piksel-art: palitra, sprite keshi, kontur, qo'lda chizilgan askarlar |
| `js/render.js` | Izometrik canvas grafikasi: yer, binolar, birliklar, HP, tuman, effektlar, mini-xarita |
| `js/assetsfx.js` | Kenney portlash/tutun sprite atlasi (base64) |
| `lib/` | Kenney litsenziyasi (CC0) |
| `js/game.js` | Simulyatsiya, saqlash/yuklash, g'alaba shartlari |
| `js/ui.js` | Kiritish, yon panel, menyular, asosiy tsikl |
| `js/storage.js` | localStorage bilan ishlash |
| `js/audio.js` | Sintezlangan ovozlar |

## Grafika manbalari

Portlash, olov va tutun effektlari: **Kenney** (www.kenney.nl) Smoke Particles, Creative Commons Zero (CC0) litsenziyasi (`lib/KENNEY-LICENSE.txt`). Qolgan barcha grafika o'yinning o'zida kod bilan chiziladi.

