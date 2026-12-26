# Birlashtiriş rejasi

Maqsad: foydasiz yoki bir-birini takrorlaydigan narsalarni kamaytiriş, öyinçiga aniqroq tanlov qoldiriş. **Bajarildi:** Radar va Aerodrom bitta bino böldi (Aerodrom, $1400). Qolgani hozirça reja.

**Asosi:** teng pulga ötkazilgan töliq janglar jadvali (`npm run godot:balance`, 23 jangovar tur). Natija −1 (doim yutqazadi) dan +1 (doim yutadi) gaça, «farq» — ikki turning barça raqiblarga qarşi natijalari qançalik farq qilişi (0 — bir xil).

## 1-bosqiç: aniq foydasiz yoki takror (tavsiya etiladi)

| Nima | Nega | Taklif |
|---|---|---|
| **Soya-android** (`shadow`, $800) | Teng pulga 22 raqibning hammasiga yutqazadi (örtaça −0,93). Bu kutilgan hol: u jangçi emas, razvedkaçi, körinmasligini jadval ölçamaydi. Lekin $800 ga faqat razvedka va belgi qöyiş qoladi | **Ştativ-snayper** bilan birlaştiriş: snayper qimirlamasa körinmas böladi va urgan nişonini belgilaydi. Snayperning özi ham kuçsiz (−0,50), bu uni kerakli qiladi |
| **Soya-mex** (`scout_shadow`) | Soya-android yöqolsa, unga hojat qolmaydi. U ham körinmas razvedkaçi, ya'ni ayni şu vazifaning maşinadagi nusxasi | **Snayper-mex** ga qöşiş (natijasi −0,42) |
| **Gorilla-tank** (`scout_guard`) | Raqiblarga natijasi oddiy Razvedka maşinasiniki bilan deyarli bir xil (farq 0,19) va Qöş-pulemyot mex ga ham yaqin (0,26) | **Qöş-pulemyot mex** bilan birlaştiriş: Android ham, Gorilla-mex ham şu turni beradi, Gorilla çiqsa zirhi qalinroq böladi |
| **Super radar** ($2500, −150 energiya) | Butun xaritani oçadi, ya'ni Radarning kuçliroq darajasi. Ammo $2500 lik alohida bino, raqib uni umuman qurmaydi, kampaniyada ham yöq | **Aerodrom** ning (Radar endi uning içida) yaxşilaniş darajasiga aylantiriş: Aerodrom tanlanib, pulga kuçaytiriladi va xaritani oçadi. Vazifasi saqlanadi, alohida bino kerak bölmaydi |
| **`duels` sinovi** | Öçirilgan brauzer versiyasi balansiga soliştiradi | Öçiriş (`duels.json` bilan) |

## 2-bosqiç: vazifasi öxşaş (öynab körib qaror qilinadi)

| Nima | Öxşaşligi | Taklif |
|---|---|---|
| **Ta'mirlaş ustaxonasi** va neytral **Ustaxona** | Ikkalasi yonidagi birliklarni ta'mirlaydi, lekin qoidasi har xil (3 katak, 12%, pullik va 4 katak, 20%, bepul) | Bitta qoida: egallangan Ustaxona = bepul Ta'mirlaş ustaxonasi. Ikkita kod yöli bitta böladi |
| **Kriyo tank** va **Qöçqor taran** | Jangdagi natijasi yaqin (farq 0,23), lekin muzlatiş va taran harakati boşqa | Birlaştirmasdan farqini kuçaytiriş: kriyoga kamroq zarar, köproq muzlatiş |
| **Artilleriya** va **Minomyot-mex** | Eng öxşaş juftlik (farq 0,14) | Birlaştirmasdan ajratiş: artilleriya uzoqroq va binoga kuçliroq, mex tez va guruhga qarşi |
| **Raketa yuk maşinasi** va **Raketa-mex** | Ikkalasi raketaçi va havoga otadi (farq 0,30) | Yuk maşinasi koloniya obyekti, qoladi: zalpi binolarga kuçliroq bölsin |

## Tegilmaydi

- **Temir qalqon va Zenit, Orbital zarba va Raketa şaxtasi, Relsli töp va Qum girdobi, Kuç maydoni va Bozor, Burgut va Qarçiğay:** vazifasi juft, lekin har biri faqat bitta fraksiyada. Bular takror emas, fraksiyalar farqi.
- **Koloniya obyektlari** (10 ta): har koloniyani alohida qiladigan narsa. Dengiz qal'asi Töp minorasiga öxşaydi, lekin olib taşlansa, Port bandargohi boş qoladi.
- **Neft minorasi, Kuzatuv minorasi:** xarita uçun kuraş sababi. Muhandis egallagan bino atrofida quriş mumkin bölgaç, neftning ahamiyati yana oşdi.

**Fraksiyalar:** Soya-android va Ştativ-snayper faqat Ittifoqda, Gorilla faqat Legionda. Demak 1-bosqiçda Ittifoq bitta robot va bitta maşina turini, Legion bitta maşina turini yöqotadi. Balans şunga qarab qayta ölçanadi.

## Qanday bajariladi

1. **Eski saqlaşlar:** yöqolgan turlar yuklanganda yangisiga aylantiriladi (`shadow` → `sniper`, `scout_shadow` → `scout_sniper`, `scout_guard` → `scout_rifle`, `superradar` → kuçaytirilgan `airfield`). `saqlash.eski_fayllar` sinovi buni tekşiradi.
2. **Har biri alohida:** bitta birlaştiriş → balans jadvali → raqib soliştiruvi (kamida 65%) → töliq sinovlar. Bittasi yomon çiqsa, boşqalariga ta'sir qilmaydi.
3. **Tartibi:** `duels` → Super radar → Gorilla-tank → Soya-android va Soya-mex → 2-bosqiç.
4. **Tegişli joylar:** raqib tarkibi (`AI._pick`, `_crews`), yon panel, qöllanma matnlari, tasvirlar va ovozlar.

Natija: qurişda 1 ta kam bino, 1 ta kam robot, 2 ta kam maşina turi. Koloniya va fraksiyalar farqi saqlanadi.
