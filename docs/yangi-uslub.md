# Yangi uslub: "Quyoshli tosh"

Maqsad: Temir Vodiy uchun o'z (original) vizual uslub. Uch manba uslubidan (yorqin vektor, qorong'i bo'yoqli tosh, issiq piksel-qishloq) faqat umumiy tamoyillar olinadi: qora-qo'ng'ir kontur, sepilgan tekstura, yuqoridan-chapdan yorug'lik va modulli tosh. Rasmlarning o'zi, ranglari va san'at elementlari nusxalanmaydi.

## Tamoyillar

1. **Kontur:** har bir ob'ekt iliq to'q kontur bilan chegaralanadi (`#2a1d1a`), sof qora emas.
2. **Yorug'lik:** yuqoridan-chapdan. Tepa yuz eng yorqin, chap yuz o'rtacha, o'ng yuz eng qorong'i.
3. **Soya:** issiq tusli, 35% shaffof, ob'ekt tagiga tushadi (yon yuzlarga emas).
4. **Tekstura:** yer va tosh sirtida 2 rangli sepilgan (dithering) naqsh, tekis rang emas.
5. **Modul:** devor, ustun, jarlik va yo'l alohida modul sifatida yasaladi, qo'shnisiga qarab ulanadi.
6. **O'qilish:** fraksiya ranglari (ko'k, qizil) saqlanadi, lekin biroz sovitiladi, shunda ular yer rangidan ajralib turadi.

## Palitra

Yer (zaytun-ocher):
- Asosiy: `#8f8a4a`
- To'q: `#6b6a36`
- Yorqin: `#b2a866`
- O't: `#7a8f3c`
- Yo'l (tosh plitka): `#c49a6c`

Tosh va jarlik:
- Tepa yuz: `#9a9080`
- Chap yuz: `#6e6558`
- O'ng yuz: `#4a443d`
- Qirra yorug'i: `#d9cfb8`

Suv:
- Asosiy: `#5b8fb0`
- Ko'pik: `#c8e6e8`

Fraksiyalar (sovitilgan):
- Shimoliy Ittifoq: `#3f7fc4` (yorqin), `#2b5a92` (soya)
- Qizil Qum Legioni: `#c4433a` (yorqin), `#8c2e28` (soya)

Yorug'lik aksentlari (mavjud, o'zgarmaydi): `lightY #ffd23a`, `lightR #ff4a2e`, `lightG #58f070`, `lightB #7fd8ff`.

Kontur va soya: kontur `#2a1d1a`, soya `#3a2a22` (35%).

## Amalga oshirish (keyingi bosqich)

- `js/render.js` (`buildTerrain`): yer va suv ranglarini yuqoridagi palitraga o'tkazish, sepilgan naqsh qo'shish.
- `js/voxel.js`: material palitrasi va yorug'lik yo'nalishini yangilash.
- `js/vxmodels.js`, `js/vxbuild.js`: fraksiya ranglarini sovitish, kontur rangini almashtirish.
- Soya va qatlam tartibi `js/render.js` da hozir o'zgarmoqda (boshqa PR), shuning uchun bu o'zgarishlar o'sha PR merge bo'lgach qilinadi.
- Sinov: `tests/smoke.mjs` va `tests/layout.mjs` ishlashi kerak. FPS pasaymasligi kerak (rang o'zgarishi FPS ga ta'sir qilmaydi, lekin yangi tekstura qo'shilsa tekshiriladi).

## Ochiq savollar

- Yer sepilgan naqshi har kadrda hisoblanadimi yoki bir marta oldindan chizilganmi (oldindan chizilgani tavsiya etiladi).
- Zoom 0.25 da kontur qalinligi 1 piksel qoladimi.
