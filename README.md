# Temir Vodiy

Godot 4 da yozilgan original izometrik real vaqt strategiya (RTS) öyini: baza quriş, ruda yiğiş va qöşin tayyorlaş. Nomi, fraksiyalari, birliklari, grafikasi va ovozlari original.

![Kunduzgi jang: baza va hujum](docs/kadrlar/kunduz.jpg)

| | |
|---|---|
| ![Şom](docs/kadrlar/shom.jpg) | ![Tun](docs/kadrlar/tun.jpg) |
| ![Qiş](docs/kadrlar/qish.jpg) | ![Missiya dialogi](docs/kadrlar/missiya.jpg) |
| ![Çöl xaritasi](docs/kadrlar/chol.jpg) | ![Yarim orol xaritasi](docs/kadrlar/orol.jpg) |
| ![Qişki xarita](docs/kadrlar/qishki.jpg) | ![Aerodromli baza hujum ostida](docs/kadrlar/baza.jpg) |

Kadrlar öyinning özidan olingan.

## Tayyor dastur

`npm run godot:build` `dist/` papkasida Linux va Windows (64 bit) arxivlarini yasaydi, öyinçiga Godot kerak emas. Yasaş uçun Godot'ning rasmiy eksport şablonlari örnatilgan bölişi kerak (muharrirda: Editor > Manage Export Templates).

## Manbadan işga tuşiriş

[Godot 4.7](https://godotengine.org) kerak:

```sh
godot --path godot     # yoki: npm run godot
```

Yoki Godot muharririda `godot/project.godot` faylini oçing.

## Öyin

- **Tezkor jang:** 8 tagaça öyinçi (siz va kompyuterlar), jamoalar, superqurollarni yoqiş yoki öçiriş, 7 xil xarita ölçami (74 dan 196 katakkaça), 3 qiyinlik darajasi, 4 xil xarita turi: vodiy (6 xil körinişi: tong, kunduz, şom, tun, kuz va qiş), çöl (vohalar, quruq özan, jarlar) va qişki (muzlagan köllar ustidan yuriladi) va Temirga boy yarim orol (boy konlar dengizga çözilgan yarim orolda).
- **Kampaniya:** öquv maşğuloti va 10 ta missiya. "Temir yurak siri" bobida bitta missiyadagi natija keyingisiga ötadi: omon qolgan birliklar va topilgan mayoq. "Oxirgi zavod" missiyasi rolik bilan boşlanadi, törtta bosqiçi, dialoglari va tanlovi bor.
- **Fraksiyalar:** Şimoliy Ittifoq va Qizil Qum Legioni, har birida 5 tadan koloniya va özining superquroli. Binolari, himoyasi, robotlari va texnikasi ham boşqaça: Ittifoq — töq pölat va havorang çiroq, Legion — töq metall zirh, qiya tirgaklar, sariq plitalar va qahrabo çiroq.
- **Imkoniyatlar:** iqtisod va energiya, devor va minoralar, suvga quriş, tepalik va örmon taktikasi, neft va kuzatuv minoralari, buziladigan daraxt va binolar, yaxşilaşlar, robot çiqadigan maşinalar, garnizon, samolyotlar, veteranlik.
- **Saqlaş:** 3 ta joy va avtosaqlaş.

Hamma qoidalar va tugmalar öyin içidagi **Qöllanma** sahifasida.

## Asosiy boşqaruv

| Tugma | Amal |
|---|---|
| Çap tugma / ramka | Tanlaş |
| Öng tugma | Yuriş, hujum, ruda yiğiş |
| A yoki Ctrl + öng tugma | Hujumkor yuriş |
| Shift + öng tugma | Buyruqni navbatga qöşiş |
| S / X / C | Töxtaş / joyida tur / öt oçma |
| Z / F | Patrul / qat'iy saf (bir xil oraliq, teng tezlik) |
| D / B | Ştabni joylaştiriş / robotni maşinaga çiqariş |
| Q W E R T | Quriş bölimlari |
| Ctrl+1..9 / 1..9 | Guruh saqlaş / tanlaş |
| H / M / V / N | Baza / katta radar / oxirgi voqea / bekor yiğuvçi |
| P / Esc | Pauza / menyu |
| + / - | Öyin tezligi (0,5× dan 3× gaça) |
| F3 | FPS hisoblagiçi |
| F4 | HP çiziği hamma obyektda |
| F11 | Butun ekran |

## Işlab çiquvçilar uçun

- `npm test`: kerakli oynasiz sinovlar (~1 daqiqa); bittasi: `sh tools/godot-test.sh harakat.saf`
- `npm run test:full`: hamma oynasiz sinov, uzoq öyinlar bilan (relizdan oldin)
- `npm run godot:shot`: oynali sinov, rasmlar `godot/tests/output/` da
- `npm run godot:fps`: tezlik ölçovi, doim bir xil 8 tomonlama jangda
- `npm run godot:soak`: çidamlilik sinovi, 30 daqiqalik 8 tomonlama jang (~5 daqiqa)
- `npm run godot:balance`, `npm run godot:match`: balans jadvali va raqib sinovi
- Balans raqamlari `godot/data/balance.json`, missiyalar `godot/data/campaign.json` da
- Tuzilişi va qoidalari: [AGENTS.md](AGENTS.md)

npm buyruqlari ixtiyoriy, özi heç narsa örnatmaydi.

## Grafika manbalari

Bino, texnika, robot, daraxt va ikonkalar loyihaning öz 3D modellaridan yasalgan (`tools/godot-sprites.js`), har obyektning 256x256 tasviri ham (`godot/data/portraits/`).

Portlaş, olov va tutun effektlari: **Kenney** (www.kenney.nl) Smoke Particles, CC0 (`godot/data/KENNEY-LICENSE.txt`). Ovoz effektlaridagi yozib olingan qatlamlar: **Kenney** Sci-Fi Sounds va **rubberduck** SFX töplamlari (OpenGameArt), CC0 (`godot/data/sounds/LITSENZIYA.txt`). Şriftlar: **Jersey 10, 15, 20** (The Soft Type Project) va **Tiny5** (The Tiny5 Project), SIL Open Font License 1.1 (`godot/data/fonts/JERSEY-OFL.txt`, `TINY5-OFL.txt`). Qolgan barça grafika va ovozlar loyihaning özida kod bilan yaratilgan.
