# Temir Bo'ron

Brauzerda o'ynaladigan original real vaqt strategiya (RTS) o'yini. Klassik "baza qurish, ruda yig'ish va qo'shin tayyorlash" janrida yozilgan. Nomi, fraksiyalari, birliklari, grafikasi va ovozlari to'liq original: hammasi kod orqali chiziladi va sintez qilinadi, tashqi fayllar yo'q.

## Ishga tushirish

Hech qanday build kerak emas:

- **Eng oddiy yo'l:** `index.html` faylini brauzerda oching (ikki marta bosish kifoya).
- **Lokal server:** Windows'da `start.bat`, Linux/macOS'da `./start.sh` ni ishga tushiring, yoki `npm start` buyrug'ini bering. Brauzer `http://localhost:8080/` manzilida ochiladi. Node.js bo'lmasa skript Python'ning `http.server` idan foydalanadi.
- **GitHub Pages:** repo sozlamalarida Pages'ni `main` branch, `/ (root)` ga yoqing.
- **Telefonga o'rnatish:** o'yinni http(s) orqali (Pages yoki lokal server) oching va brauzer menyusidan "Bosh ekranga qo'shish" ni tanlang. O'yin ilova kabi to'liq ekranda ochiladi va bir marta yuklangandan keyin internetsiz ishlaydi.

### Ishlab chiquvchilar uchun

- `npm install && npx playwright install chromium && npm test` uchala sinovni ishga tushiradi:
  - `tests/smoke.mjs`: qurilish, ishlab chiqarish, 2 daqiqalik simulyatsiya, dala ta'miri, saqlash/yuklash va 3D renderer;
  - `tests/campaign.mjs`: har bir missiyaning joylashuvi, vazifalar mantiqi (o'quv missiyasining ketma-ketligi ham), saqlash/yuklash, menyu va progress;
  - `tests/touch.mjs`: telefon rejimida sensorli boshqaruv.
- GitHub Actions (`.github/workflows/tests.yml`) har bir PR'da shu sinovlarni avtomatik ishga tushiradi.
- `npm run fetch-assets`, `npm run build-models` va `npm run build-fx` Kenney assetlarini qayta yig'adi.
- AI agentlar (OpenCode va boshqalar) uchun qo'llanma: [AGENTS.md](AGENTS.md).

## O'yin

**Fraksiyalar** (o'yin boshida tanlanadi, raqib ikkinchisini oladi):
- **Shimoliy Ittifoq** (ko'k): Snayper, Lazer tanki, superqurol: Orbital zarba
- **Qizil Qum Legioni** (qizil): Granatachi, Olovli tank, superqurol: Ballistik raketa

**O'quv mashg'uloti** (Kampaniya menyusining yuqorisida): yangi boshlovchilar uchun. Vazifalar birin-ketin ochiladi va har birining ostida nima qilish kerakligi haqida maslahat chiqadi: shtabni joylashtirish, elektr stansiyasi, ruda zavodi, kazarma, askar tayyorlash va hujum.

**Kampaniya** (asosiy menyu → Kampaniya): Temir vodiysi uchun urush haqida 6 ta hikoyali missiya, har bir tomon uchun 3 tadan. Har bir missiya brifingdan boshlanadi va o'z vazifalariga ega: postni yo'q qilish, minorani himoya qilib chidash, muhandis bilan texnologiya markazini egallash, bazasiz zarba guruhi bilan reyd, ruda yig'ish, superqurolni yo'q qilish. Vazifalar o'yin ekranining yuqori o'ng burchagida ko'rinadi. Missiya bajarilsa keyingisi ochiladi. Yulduzlar qiyinlikka qarab beriladi: Oson 1, O'rta 2, Qiyin 3.

**Tezkor jang:** tasodifiy xaritada AI'ga qarshi. Maqsad: dushmanning barcha binolarini va ko'chma shtabini yo'q qilish.

**Binolar:** Shtab, Elektr stansiyasi, Ruda zavodi, Kazarma, Texnika zavodi, Radar, Pulemyot minorasi, To'p minorasi, Aerodrom, Kema zavodi (suvda), Tadqiqot markazi, superqurol. Xaritada neytral fuqaro binolari ham bor.

**Birliklar:** Avtomatchi, Raketachi, Muhandis, Razvedka mashinasi, Yengil tank, Og'ir tank, Artilleriya, Ruda yig'uvchi, Ko'chma shtab, Hujumchi vertolyot, Patrul kemasi, Esminets va fraksiyaga xos birliklar.

**Maxsus mexanikalar:**
- Muhandis dushman binosini egallaydi yoki o'z binosini to'liq ta'mirlaydi
- Piyodalar fuqaro binolariga kirib, ichidan o'q uzadi (5 tagacha)
- Superqurollar har 5 daqiqada zaryadlanadi; raqib ogohlantiriladi
- Vertolyotlarga faqat zenit qurollari (raketachi, pulemyotlar) ura oladi; kemalar faqat suvda yuradi
- Veteranlik: 3 ta yo'q qilishda veteran (+25% zarar), 7 tada elita (+50% zarar, o'zini tiklaydi)

**Imkoniyatlar:**
- **Realistik 3D uslub** (standart): metall bo'yoqli (clearcoat) PBR materiallar, osmondan atrof-muhit aksi, ACES ton xaritalash, o't/qum detal teksturasi, ho'l qum, to'lqinli suv (normal xarita, quyosh aksi) va qirg'oq ko'piklari
- **Qo'lda chizilgan (eskiz) uslub**: o'zimizning protsedural harbiy modellarimiz (sovutish minoralari, radar, angarlar, gusenitsali tanklar, vertolyot, kemalar, askarlar), qora siyoh konturlar, qalam shtrixlari, qog'oz teksturasi va panel detallari
- Izometrik **Kenney 3D grafika**: [Kenney](https://kenney.nl) ning bepul (CC0) Space, Nature va Watercraft modellari, three.js (WebGL), quyosh soyalari, jamoa ranglari, aylanadigan minoralar, suv, sichqoncha g'ildiragi bilan zoom
- Portlash, olov va tutun effektlari Kenney'ning **Smoke Particles** (CC0) sprite'laridan; shikastlangan binolar yonadi, askarlar yurganda qo'l-oyoqlari harakatlanadi, portlash joylarida kuygan izlar qoladi
- **Grafika sifati** (Sozlamalar): Avtomatik, Yuqori, O'rta, Past. Avtomatik rejim telefonda O'rta darajadan boshlaydi va kadrlar soni past bo'lsa o'zi pasaytiradi (o'lcham va soyalar)
- Kenney modellari (1.3 MB) faqat "3D modellar (Kenney)" uslubi tanlanganda yuklanadi, shuning uchun o'yin tezroq ochiladi
- Besh grafika uslubi: **Realistik 3D** (standart), **Qo'lda chizilgan**, **Kenney 3D**, **Chizilgan 2D** va **Pikselli (retro)**, Sozlamalarda yoki `G` tugmasi bilan almashtiriladi. WebGL ishlamasa o'yin avtomatik 2D ga o'tadi
- Protsedural, simmetrik xaritalar (3 o'lcham, seed bo'yicha takrorlanadi)
- Ruda iqtisodi, qayta o'sadigan konlar, energiya tizimi (energiya yetmasa qurilish sekinlashadi)
- Tuman (fog of war), radar bilan mini-xarita
- Zirh/kallak tizimi: har bir qurol har xil nishonga har xil samarali
- 3 qiyinlik darajasidagi AI: baza quradi, iqtisod yuritadi, hujum to'lqinlari yuboradi, bazasini himoya qiladi, binolarini ta'mirlaydi va og'ir shikastlangan texnikani ta'mirga olib qaytadi
- **Dala ta'miri:** texnika zavodi yonida to'xtab turgan texnika sekin tiklanadi (narxi binolar ta'miri kabi)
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
| Strelkalar, ekran cheti | Kamera |
| Sichqoncha g'ildiragi | Zoom |
| G | Grafika: realistik 3D / qo'lda chizilgan / Kenney 3D / chizilgan 2D / pikselli |
| H / Probel | Shtabga / tanlanganga o'tish |
| Q / W / E | Binolar / Piyoda / Texnika bo'limi |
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
- `temirboron.settings`: ovoz, musiqa, kamera tezligi, grafika uslubi va sifati, yorqinlik

Xotira to'lsa, o'yin avval tarixni qisqartiradi, keyin eng eski saqlashlarni o'chirib qayta urinadi va bu haqda xabar beradi. "Yuklash" oynasida band joy ko'rsatiladi.
- `temirboron.campaign`: kampaniya progressi (yulduzlar, eng tez vaqt)

## Kod tuzilishi

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | Birliklar, binolar, qiyinlik sozlamalari |
| `js/map.js` | Xarita generatsiyasi |
| `js/path.js` | A* yo'l topish |
| `js/entities.js` | Harakat, jang, ruda yig'ish, ishlab chiqarish |
| `js/ai.js` | Kompyuter raqib |
| `js/campaign.js` | Kampaniya missiyalari, vazifalar, progress |
| `js/render.js` | Izometrik canvas grafikasi (2D uslublar, 3D ustidagi HP, tuman, effektlar) |
| `js/render3d.js` | 3D renderer: yer, suv, soyalar, Kenney modellari, eskiz post-effekti |
| `js/models-mil.js` | O'zimizning protsedural harbiy modellar (eskiz uslubi uchun) |
| `js/assets3d.js` | Kenney GLB modellari (base64, internetsiz ishlashi uchun) |
| `js/assetsfx.js` | Kenney portlash/tutun sprite atlasi (base64) |
| `lib/` | three.js r147 va GLTFLoader (MIT), Kenney litsenziyasi (CC0) |
| `js/game.js` | Simulyatsiya, saqlash/yuklash, g'alaba shartlari |
| `js/ui.js` | Kiritish, yon panel, menyular, asosiy tsikl |
| `js/storage.js` | localStorage bilan ishlash |
| `js/audio.js` | Sintezlangan ovozlar |

## Grafika manbalari

3D modellar va effektlar: **Kenney** (www.kenney.nl), Space Kit, Nature Kit, Watercraft Pack va Smoke Particles, Creative Commons Zero (CC0) litsenziyasi (`lib/KENNEY-LICENSE.txt`). Nature Kit ranglari tabiiyroq ko'rinish uchun o'zgartirilgan. Renderer: three.js (MIT, `lib/three.LICENSE`).

Realistik uslubdagi tanklar (Yengil tank, Og'ir tank, Artilleriya, Olovli tank) va fuqaro binolari: **Quaternius** (quaternius.com), Animated Tanks Pack va Ultimate Buildings Pack, CC0 (`lib/QUATERNIUS-LICENSE.txt`). Qayta yig'ish: `npm run build-quaternius`.

Realistik uslubdagi yer teksturalari (o't, qum, qoya) va osmon panoramasi: **Poly Haven** (polyhaven.com), CC0 (`lib/POLYHAVEN-LICENSE.txt`). Qayta yig'ish: `npm run build-textures`.
