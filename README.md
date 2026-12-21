# Temir Vodiy

Brauzerda öynaladigan original real vaqt strategiya (RTS) öyini. Klassik "baza quriş, ruda yiğiş va qöşin tayyorlaş" janrida yozilgan. Nomi, fraksiyalari, birliklari, grafikasi va ovozlari töliq original: hammasi kod orqali çiziladi va sintez qilinadi, taşqi fayllar yöq.

## Işga tuşiriş

Heç qanday build kerak emas:

- **Eng oddiy yöl:** `index.html` faylini brauzerda oçing (ikki marta bosiş kifoya).
- **Lokal server:** Windows'da `start.bat`, Linux/macOS'da `./start.sh` ni işga tuşiring, yoki `npm start` buyruğini bering. Brauzer `http://localhost:8080/` manzilida oçiladi. Node.js bölmasa skript Python'ning `http.server` idan foydalanadi.
- **GitHub Pages:** repo sozlamalarida Pages'ni `main` branç, `/ (root)` ga yoqing.

### Işlab çiquvçilar uçun

- `npm install && npx playwright install chromium && npm test` uçala sinovni işga tuşiradi:
  - `tests/smoke.mjs`: quriliş, işlab çiqariş, 2 daqiqalik simulyatsiya, dala ta'miri, saqlaş/yuklaş va grafika;
  - `tests/campaign.mjs`: har bir missiyaning joylaşuvi, vazifalar mantiqi (öquv missiyasining ketma-ketligi ham), saqlaş/yuklaş, menyu va progress;
  - `tests/touch.mjs`: telefon rejimida sensorli boşqaruv.
- GitHub Actions (`.github/workflows/tests.yml`) har bir PR'da şu sinovlarni avtomatik işga tuşiradi.
- `npm run fetch-assets` va `npm run build-fx` Kenney portlaş/tutun sprite'larini qayta yiğadi.
- AI agentlar (OpenCode va boşqalar) uçun qöllanma: [AGENTS.md](AGENTS.md).

## Örnatiş

Öyinni telefon yoki kompyuterga ilova sifatida örnatiş mumkin (PWA). Örnatilgan öyin töliq ekranda, öz belgisi bilan oçiladi va birinçi yuklanişdan keyin internetsiz işlaydi. Öyin içida: **Boş menyu → Örnatiş**. Bu oyna holatni körsatadi (örnatilganmi, oflayn rejim yoqilganmi) va brauzer ruxsat bersa, bir tugma bilan örnatadi.

- **Android (Chrome):** öyinni veb-manzildan oçing → Örnatiş → «Ilova sifatida örnatiş». Yoki Chrome menyusi (⋮) → «Ilovani örnatiş».
- **iPhone / iPad (Safari):** «Ulaşiş» → «Boş ekranga qöşiş».
- **Kompyuter (Chrome / Edge):** manzil satridagi «Örnatiş» belgisi yoki öyindagi tugma. Öyin alohida oynada oçiladi.
- **Fayllardan:** arxivni yuklab oling, `start.bat` / `start.sh` bilan lokal serverni işga tuşiring va `http://localhost:8080/` dan örnating. `index.html` ni töğridan-töğri oçsangiz ham öyin işlaydi, lekin `file://` dan ilova sifatida örnatib bölmaydi.

Natijalar va saqlangan öyinlar brauzer xotirasida (localStorage) saqlanadi; örnatilgan ilova ham şu brauzerning xotirasidan foydalanadi.

## Öyin

**Fraksiyalar** (öyin boşida tanlanadi, raqib ikkinçisini oladi):
- **Şimoliy Ittifoq** (kök): Ştativ-snayper; laboratoriyadan keyin Soya-android (qimirlamasa körinmas, nişonni belgilaydi), Qalqon tanki (lazer + tiklanadigan qalqon), Relsli töp minorasi (çiziq böylab teşib otadi), Radar kreyseri (havoga qarşi, suvosti kemalarini foş qiladi), Burgut qiruvçisi (2 raketa, Aerodromda qayta qurollanadi); superqurol: Orbital zarba
- **Qizil Qum Legioni** (qizil): Minomyot-android; laboratoriyadan keyin Gorilla-mex (zirhli piyoda robot, minigun), Qöçqor taran tanki (olov + texnikaga taran zarbasi), Qum girdobi minorasi (atrofga zarar va sekinlaştiriş), Legion suvosti kemasi (suv ostida körinmas, torpeda), Qarçiğay bombardimonçisi (6 bomba qatori); superqurol: Ballistik raketa
- **Koloniyalar** (har fraksiyada 3 ta): foizli bonus yöq, har biri Tadqiqot markazidan keyin bitta kuçli element oçadi. Ittifoq: Muzli Şimol — Kriyo tank (sekinlaştiradi va muzlatadi), Osmon porti — Dron tödasi, Port bandargohi — Dengiz qal'asi (qirğoqdagi katta töp).
- **Fraksiya binolari**: Ittifoq — Temir qalqon (havoga raketa), Kuç maydoni generatori (atrofdagi binolarga 25% kam zarar); Legion — Zenit (havoga töxtovsiz öq), Qum-ruda bozori (har 60 s da +$100, yiğuvçilar uçun +25% tuşiriş).
- **Devor**: $100, talabsiz, sudrab çizib quriladi, bölaklari özi ulanadi; faqat oğir qurollar (raketa, snaryad, artilleriya) buzadi.
- **Neytral obyektlar**: 1–3 qavatli Fuqaro binolari (har qavatga 5 robot) va Ustaxona (Şar-muhandis egallaydi, "Temir qöl" 4 katak içidagi texnikani bepul ta'mirlaydi). Legion: Vohalar — Kvadrokopter (piyodalarni davolaydi), Toğli qal'a — Gaubitsa bunkeri (14 katak), Çöl karvoni — Raketa yuk maşinasi (8 raketa zalpi)

**Öquv maşğuloti** (Kampaniya menyusining yuqorisida): yangi boşlovçilar uçun. Vazifalar birin-ketin oçiladi va har birining ostida nima qiliş kerakligi haqida maslahat çiqadi: ştabni joylaştiriş, elektr stansiyasi, ruda zavodi, kazarma, askar tayyorlaş va hujum.

**Kampaniya** (asosiy menyu → Kampaniya): Temir vodiysi uçun uruş haqida 6 ta hikoyali missiya, har bir tomon uçun 3 tadan. Har bir missiya brifingdan boşlanadi va öz vazifalariga ega: postni yöq qiliş, minorani himoya qilib çidaş, muhandis bilan texnologiya markazini egallaş, bazasiz zarba guruhi bilan reyd, ruda yiğiş, superqurolni yöq qiliş. Vazifalar öyin ekranining yuqori öng burçagida körinadi. Missiya bajarilsa keyingisi oçiladi. Yulduzlar qiyinlikka qarab beriladi: Oson 1, Örta 2, Qiyin 3.

**Tezkor jang:** tasodifiy xaritada AI'ga qarşi. Maqsad: duşmanning barça binolarini va köçma ştabini yöq qiliş.

**Binolar:** Ştab, Elektr stansiyasi, Ruda zavodi, Robot zavodi, Texnika zavodi, Radar, Pulemyot minorasi, Töp minorasi, Aerodrom, Kema zavodi (suvda), Tadqiqot markazi, superqurol. Xaritada neytral fuqaro binolari ham bor.

**Birliklar:** piyoda robotlar (Android, Kentavr-raketa, Şar-muhandis),  Razvedka maşinasi, Yengil tank, Oğir tank, Artilleriya, Ruda yiğuvçi, Köçma ştab, Hujumçi vertolyot, Patrul kemasi, Esminets va fraksiyaga xos birliklar.

**Maxsus mexanikalar:**
- Şar-muhandis duşman binosini egallaydi yoki öz binosini töliq ta'mirlaydi
- Piyodalar fuqaro binolariga kirib, içidan öq uzadi (5 tagaça)
- Superqurollar har 5 daqiqada zaryadlanadi; raqib ogohlantiriladi
- Vertolyotlarga faqat zenit qurollari (raketaçi, pulemyotlar) ura oladi; kemalar faqat suvda yuradi
- Veteranlik: 3 ta yöq qilişda veteran (+25% zarar), 7 tada elita (+50% zarar, özini tiklaydi)

**Imkoniyatlar:**
- **Klassik RTS piksel-art grafika:** texnika, binolar, piyodalar, daraxt va qoyalar kiçik voksel modellaridan har bir yönaliş uçun piksel sprite'ga render qilinadi (90-yillar izometrik strategiyalaridagi kabi): 32 yönaliş, aylanadigan minoralar, zanjir animatsiyasi, otişda tepki, quriliş iskalasi va şikast holatlari, qora kontur, metall yaltiraşi va soyalar. Yer töğridan-töğri piksel-art sifatida yaratiladi, suv yuzasi jonli. HUD harbiy pölat panel uslubida, piksel kursorlar bilan. Hammasi bir marta render qilinib keşga olinadi, şuning uçun öyin 60 kadr/soniyada işlaydi. Zoom 1x va 2x.
- Portlaş, olov va tutun effektlari Kenney'ning **Smoke Particles** (CC0) sprite'laridan; şikastlangan binolar yonadi, piyoda robotlar yurganda oyoqlari, ğildiraklari yoki vintlari harakatlanadi, portlaş joylarida kuygan izlar qoladi
- Protsedural, simmetrik xaritalar (3 ölçam, seed böyiça takrorlanadi)
- Ruda iqtisodi, qayta ösadigan konlar, energiya tizimi (energiya yetmasa quriliş sekinlaşadi)
- Tuman (fog of war), radar bilan mini-xarita
- Zirh/kallak tizimi: har bir qurol har xil nişonga har xil samarali
- 3 qiyinlik darajasidagi AI: baza quradi, iqtisod yuritadi, hujum tölqinlari yuboradi, bazasini himoya qiladi, binolarini ta'mirlaydi va oğir şikastlangan texnikani ta'mirga olib qaytadi
- **Dala ta'miri:** texnika zavodi yonida töxtab turgan texnika sekin tiklanadi (narxi binolar ta'miri kabi)
- **Ta'mirlaş ustaxonasi** (Robot zavodidan keyin): yonidagi piyoda robotlar, texnika va vertolyotlar sekundiga 12% tiklanadi, narxi birlik narxining 15% igacha
- Guruhlar (Ctrl+1..9), hujumkor yuriş, yiğiliş nuqtasi, ta'mirlaş, sotiş, veteranlik yulduzlari
- WebAudio bilan sintezlangan ovoz effektlari va fon musiqasi

## Boşqaruv

| Tugma | Amal |
|---|---|
| Çap tugma / ramka | Tanlaş (Shift: qöşiş, ikki marta bosiş: bir turdagilar) |
| Öng tugma | Yuriş / hujum / ruda yiğiş / yiğiliş nuqtasi |
| Ctrl + öng tugma yoki A | Hujumkor yuriş |
| S / D | Töxtaş / Köçma ştabni joylaştiriş |
| Ctrl+1..9 / 1..9 | Guruh saqlaş / tanlaş |
| Strelkalar, ekran çeti | Kamera (çetda tursa tezlaşadi) |
| M yoki ⤢ | Katta radar (telefonda mini-xaritani bosing) |
| Öng tugmani bosib suriş | Tezkor kamera |
| Örta tugma bilan sudraş | Xaritani uşlab siljitiş |
| Siçqonça ğildiragi | Zoom: 1x yoki 2x |
| H / Probel | Ştabga / tanlanganga ötiş |
| Q / W / E / R | Binolar / Piyoda / Texnika / Havo va dengiz bölimi |
| Delete | Binoni sotiş |
| Esc / P | Pauza menyusi |

**Telefon va planşet (sensorli ekran):**

| Harakat | Amal |
|---|---|
| Birlikni bosiş | Tanlaş (ikki marta bosiş: ekrandagi şu turdagilar) |
| Yerni / duşmanni bosiş | Tanlanganlar yuradi / hujum qiladi |
| Bir barmoq bilan suriş | Kamerani siljitiş |
| Ikki barmoq | Yaqinlaştiriş / uzoqlaştiriş |
| Uzoq bosib suriş yoki "Ramka" | Ramka bilan tanlaş |
| "Hammasi" / "Hujum" / ✕ | Barça jangçilarni tanlaş / hujumkor yuriş / bekor qiliş |
| Quriliş tugmasini uzoq bosiş | Navbatdan bekor qiliş |

## Brauzer xotirasida saqlanadigan ma'lumotlar

Hammasi `localStorage`da, `temirboron.` prefiksi bilan:

- `temirboron.profile`: umumiy statistika (öyinlar, ğalabalar, eng yaxşi ball, eng tez ğalaba, qiyinlik böyiça natijalar va h.k.)
- `temirboron.history`: oxirgi 50 ta öyin natijasi
- `temirboron.save.auto`, `temirboron.save.1..3`: saqlangan öyinlar (avtosaqlaş har 60 soniyada va sahifa yopilganda)
- `temirboron.settings`: ovoz, musiqa, kamera tezligi

Xotira tölsa, öyin avval tarixni qisqartiradi, keyin eng eski saqlaşlarni öçirib qayta urinadi va bu haqda xabar beradi. "Yuklaş" oynasida band joy körsatiladi.
- `temirboron.campaign`: kampaniya progressi (yulduzlar, eng tez vaqt)

## Kod tuzilişi

| Fayl | Vazifasi |
|---|---|
| `js/config.js` | Birliklar, binolar, qiyinlik sozlamalari |
| `js/map.js` | Xarita generatsiyasi |
| `js/path.js` | A* yöl topiş, mintaqalar va yölni tekislaş |
| `js/entities.js` | Harakat, jang, ruda yiğiş, işlab çiqariş |
| `js/ai.js` | Kompyuter raqib |
| `js/campaign.js` | Kampaniya missiyalari, vazifalar, progress |
| `js/pixel.js` | Piksel-art: palitra, sprite keşi, kontur, qölda çizilgan askarlar |
| `js/render.js` | Izometrik canvas grafikasi: yer, binolar, birliklar, HP, tuman, effektlar, mini-xarita |
| `js/assetsfx.js` | Kenney portlaş/tutun sprite atlasi (base64) |
| `lib/` | Kenney litsenziyasi (CC0) |
| `js/game.js` | Simulyatsiya, saqlaş/yuklaş, ğalaba şartlari |
| `js/ui.js` | Kiritiş, yon panel, menyular, asosiy tsikl |
| `js/storage.js` | localStorage bilan işlaş |
| `js/audio.js` | Sintezlangan ovozlar |

## Grafika manbalari

Portlaş, olov va tutun effektlari: **Kenney** (www.kenney.nl) Smoke Particles, Creative Commons Zero (CC0) litsenziyasi (`lib/KENNEY-LICENSE.txt`). Qolgan barça grafika öyinning özida kod bilan çiziladi.

