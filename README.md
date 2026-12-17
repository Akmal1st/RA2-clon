# Temir Bo'ron

Brauzerda o'ynaladigan original real vaqt strategiya (RTS) o'yini. Klassik "baza qurish, ruda yig'ish va qo'shin tayyorlash" janrida yozilgan. Nomi, fraksiyalari, birliklari, grafikasi va ovozlari to'liq original: hammasi kod orqali chiziladi va sintez qilinadi, tashqi fayllar yo'q.

## Ishga tushirish

Hech qanday o'rnatish yoki build kerak emas:

- `index.html` faylini brauzerda oching (ikki marta bosish kifoya), yoki
- lokal server: `python3 -m http.server` va `http://localhost:8000` ni oching, yoki
- GitHub Pages: repo sozlamalarida Pages'ni `main` branch, `/ (root)` ga yoqing.

## O'yin

**Fraksiyalar:** siz **Shimoliy Ittifoq** (ko'k), raqib **Qizil Qum Legioni** (qizil, kompyuter).

**Maqsad:** dushmanning barcha binolarini va ko'chma shtabini yo'q qilish.

**Binolar:** Shtab, Elektr stansiyasi, Ruda zavodi, Kazarma, Texnika zavodi, Radar, Pulemyot minorasi, To'p minorasi, Tadqiqot markazi.

**Birliklar:** Avtomatchi, Raketachi, Razvedka mashinasi, Yengil tank, Og'ir tank, Artilleriya, Ruda yig'uvchi, Ko'chma shtab.

**Imkoniyatlar:**
- Izometrik 2D grafika: silliq yer o'tishlari, suv va qirg'oq ko'piklari, 3D binolar (yorug'lik va soyalar bilan), qatlamli (sprite stacking) tanklar, yumshoq tuman, sichqoncha g'ildiragi bilan zoom
- Ikki grafika uslubi: **Realistik** va **Pikselli (retro)**, Sozlamalarda yoki `G` tugmasi bilan almashtiriladi
- Protsedural, simmetrik xaritalar (3 o'lcham, seed bo'yicha takrorlanadi)
- Ruda iqtisodi, qayta o'sadigan konlar, energiya tizimi (energiya yetmasa qurilish sekinlashadi)
- Tuman (fog of war), radar bilan mini-xarita
- Zirh/kallak tizimi: har bir qurol har xil nishonga har xil samarali
- 3 qiyinlik darajasidagi AI: baza quradi, iqtisod yuritadi, hujum to'lqinlari yuboradi, bazasini himoya qiladi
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
| G | Grafika: realistik / pikselli |
| H / Probel | Shtabga / tanlanganga o'tish |
| Q / W / E | Binolar / Piyoda / Texnika bo'limi |
| Delete | Binoni sotish |
| Esc / P | Pauza menyusi |

## Brauzer xotirasida saqlanadigan ma'lumotlar

Hammasi `localStorage`da, `temirboron.` prefiksi bilan:

- `temirboron.profile`: umumiy statistika (o'yinlar, g'alabalar, eng yaxshi ball, eng tez g'alaba, qiyinlik bo'yicha natijalar va h.k.)
- `temirboron.history`: oxirgi 50 ta o'yin natijasi
- `temirboron.save.auto`, `temirboron.save.1..3`: saqlangan o'yinlar (avtosaqlash har 60 soniyada va sahifa yopilganda)
- `temirboron.settings`: ovoz, musiqa, kamera tezligi

## Kod tuzilishi

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | Birliklar, binolar, qiyinlik sozlamalari |
| `js/map.js` | Xarita generatsiyasi |
| `js/path.js` | A* yo'l topish |
| `js/entities.js` | Harakat, jang, ruda yig'ish, ishlab chiqarish |
| `js/ai.js` | Kompyuter raqib |
| `js/render.js` | Izometrik canvas grafikasi |
| `js/game.js` | Simulyatsiya, saqlash/yuklash, g'alaba shartlari |
| `js/ui.js` | Kiritish, yon panel, menyular, asosiy tsikl |
| `js/storage.js` | localStorage bilan ishlash |
| `js/audio.js` | Sintezlangan ovozlar |
