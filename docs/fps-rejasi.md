# Grafika tezligi va bir me'yordagi FPS: reja

Maqsad: 60 Hz ekranda kadrlar bir tekis çiqsin (16,7 ms). Örtaça FPS emas, keçikkan kadrlar soni muhim: köz uzilişni aynan şunda sezadi.

## Reja uç marta qayta körildi

**1-variant: hamma narsani kamroq çiziş.** Ölçov köp foyda bermasligini körsatdi: videokarta kadriga bor-yöği 4–6 ms ketadi, yuk protsessorda. Sifatni pasaytiriş uzilişni yöqotmaydi.

**2-variant: har bir oğir işni tezlaştiriş.** Örtaça vaqt kamaydi, lekin bir neça iş bitta kadrga töğri kelganda baribir uziliş boldi.

**3-variant (amalga oşirildi): kadr byudjeti.** Kuta oladigan iş qisqa bölaklarga bölinadi va boş kadrda bajariladi, doimiy yuk kamaytiriladi, şunda ham ulgurmasa köriniş vaqtinça yengillaşadi.

## Nima qilindi

1. **Byudjet va bölaklaş**
   - Ekran atrofidagi daraxt, qoya va suv röyxati oldindan (çetga 90 piksel qolganda) va bölaklab yangilanadi. Kamera siljiganda çizilgan qatorlar joyida qoladi.
   - Panel yangilanişi ikki kadrga bölindi, qadam oğir bölgan kadrda kutib turadi.
   - Oğir qadam qolgan işini bitta kadrga tiqmaydi, 6 kadrgaça bölinadi.
   - Yöl qidiriş qadamning alohida bölagi. Yiğuvçi, egallovçi va qaytayotgan birliklarning yöli ham umumiy navbatga tuşadi.
2. **Doimiy yukni kamaytiriş**
   - Tinç binolar (devor, elektr stansiyasi...) holati özgarmaguniça qayta hisoblanmaydi.
   - Minora va parrak rasmi yozuv emas, raqam böyiça topiladi.
   - Bino va köprik yeri har obyekt uçun bir marta çiziladi.
   - Siçqonça ostidagi bino faqat ekrandagilar orasidan qidiriladi.
3. **Özi moslaşiş:** 2 soniyada kadrlarning 8% idan köpi keçiksa, tutun va suv yaltiraşi bir poğona kamayadi, tinçlansa qaytadi. Sozlamadagi sifat özgarmaydi.

## Natija

Bir xil saqlangan janglar, 60 Hz ga moslangan, 1280x680, Intel HD 630, quvvatga ulangan.

| | Oldin (2.6.0 dan keyingi köriniş) | Hozir |
|---|---|---|
| 8 tomonlama jang (`npm run godot:fps`): kadrlarning 99% i şundan qisqa | 24,3 ms | 19,4 ms |
| şu jangda 25 ms dan uzun kadrlar | 5 | 2 |
| Keç bosqiç, 263 obyekt, 14 s: 20 ms dan uzun kadrlar | 28 va 34 | 13 |
| şu jangdagi eng uzun kadr | 35 va 31 ms | 29 ms |

Qolgan eng uzun kadrlarning asosiy sababi: butun xarita böylab bitta uzoq yöl qidiriş (10–15 ms). Uni bölaklaş qidiruvning özini qayta yozişni talab qiladi.
