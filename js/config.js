// Temir Bo'ron — o'yin sozlamalari va birliklar/binolar ta'riflari
'use strict';
const TB = (window.TB = window.TB || {});

TB.VERSION = '1.6.0';
TB.TILE = 32;
TB.TICK = 1 / 30;

// Yer turlari
TB.T = { GRASS: 0, SAND: 1, WATER: 2, ROCK: 3, TREE: 4, EDGE: 5 };
// EDGE: izometrik to'rtburchak xaritadan tashqaridagi kataklar
TB.PASSABLE = [true, true, false, false, false, false];
TB.BUILDABLE = [true, true, false, false, false];

// Fraksiyalar (o'yinchi ulardan birini tanlaydi). TB.TEAMS — egasi bo'yicha ranglar (0: o'yinchi, 1: AI, 2: neytral)
TB.FACTIONS = [
  { id: 0, name: "Shimoliy Ittifoq", color: '#3d8fe0', dark: '#1c4b80', light: '#9ccbff', mini: '#4da3ff',
    desc: "Yuqori texnologiya: snayperlar, qalqonli tanklar, relsli to'p va orbital zarba." },
  { id: 1, name: "Qizil Qum Legioni", color: '#d9473b', dark: '#7a1f18', light: '#ffa197', mini: '#ff5a4a',
    desc: "Qo'pol kuch: granatachilar, taran tanklari, qum girdobi va ballistik raketa." },
];
// Koloniyalar: har fraksiyada 3 ta, har biri doimiy bonus beradi (laboratoriya obyektlari keyingi bosqichlarda)
// Bonus kalitlari: bldHp — binolar mustahkamligi, repair — bino ta'miri tezligi, airCost — Aerodrom va samolyotlar narxi,
// airSlots — Aerodromdagi o'rinlar, radarCost / radarSight — Radar narxi va ko'rish masofasi (+katak), navalSpeed / navalBuild —
// kemalar tezligi va qurilish vaqti, harvSpeed / harvHp — ruda yig'uvchilar, ore — rudadan daromad, defHp / defCost — himoya inshootlari,
// vehSpeed — texnika tezligi
TB.COLONIES = [
  { id: 'arctic', faction: 0, name: 'Muzli Shimol', desc: "Barcha binolar +15% mustahkam, ta'mirlash 2 baravar tez",
    perks: { bldHp: 1.15, repair: 2 } },
  { id: 'sky', faction: 0, name: 'Osmon porti', desc: "Aerodrom va samolyotlar 20% arzon, Radar 25% arzon va 3 katak uzoqroq ko'radi",
    perks: { airCost: 0.8, airSlots: 5, radarCost: 0.75, radarSight: 3 } },
  { id: 'port', faction: 0, name: 'Port bandargohi', desc: "Kemalar 20% tez va 15% tez quriladi, ruda yig'uvchilar 15% tez",
    perks: { navalSpeed: 1.2, navalBuild: 0.85, harvSpeed: 1.15 } },
  { id: 'oasis', faction: 1, name: 'Vohalar', desc: "Ruda 15% ko'proq pul beradi",
    perks: { ore: 1.15 } },
  { id: 'fort', faction: 1, name: "Tog'li qal'a", desc: "Himoya inshootlari 20% mustahkam va 10% arzon",
    perks: { defHp: 1.2, defCost: 0.9 } },
  { id: 'caravan', faction: 1, name: "Cho'l karvoni", desc: "Texnika 10% tez, ruda yig'uvchilar 25% mustahkam",
    perks: { vehSpeed: 1.1, harvHp: 1.25 } },
];
TB.colony = function (id) { return TB.COLONIES.find((c) => c.id === id) || null; };
TB.coloniesOf = function (faction) { return TB.COLONIES.filter((c) => c.faction === faction); };
TB.NEUTRAL = { id: 2, name: 'Neytral', color: '#a08f74', dark: '#5e5342', light: '#d8c8a8', mini: '#c8c0b0' };
TB.TEAMS = [TB.FACTIONS[0], TB.FACTIONS[1], TB.NEUTRAL];
TB.setFactions = function (playerFaction) {
  TB.TEAMS = [TB.FACTIONS[playerFaction], TB.FACTIONS[1 - playerFaction], TB.NEUTRAL];
};

// Jangovar kallak turlari va zirhga nisbatan samaradorlik
TB.WARHEAD = {
  // infheavy — zirhli piyoda (Temir gvardiyachi): o'qlarga chidamli, snayper/olov/artilleriyaga ojiz
  bullet:    { none: 1.0,  light: 0.6, heavy: 0.25, building: 0.25, infheavy: 0.5 },
  rocket:    { none: 0.3,  light: 1.0, heavy: 1.0,  building: 0.75, infheavy: 0.3 },
  shell:     { none: 0.45, light: 0.9, heavy: 1.0,  building: 0.9,  infheavy: 0.45 },
  artillery: { none: 1.0,  light: 0.8, heavy: 0.55, building: 1.1,  infheavy: 1.0 },
  sniper:    { none: 1.0,  light: 0.08, heavy: 0.04, building: 0.04, infheavy: 1.0 },
  laser:     { none: 0.8,  light: 1.0, heavy: 1.1,  building: 0.8,  infheavy: 0.8 },
  fire:      { none: 1.3,  light: 0.8, heavy: 0.4,  building: 1.0,  infheavy: 1.0 },
  rail:      { none: 1.0,  light: 1.0, heavy: 1.0,  building: 0.6,  infheavy: 1.0 },
  pulse:     { none: 1.0,  light: 1.0, heavy: 0.8,  building: 0,    infheavy: 1.0 },
  cryo:      { none: 0.8,  light: 1.0, heavy: 1.0,  building: 0.5,  infheavy: 0.8 },
  torpedo:   { none: 1.0,  light: 1.0, heavy: 1.0,  building: 0.8,  infheavy: 1.0 },
  ram:       { none: 0,    light: 1.0, heavy: 1.0,  building: 0,    infheavy: 0 },
  super:     { none: 1.0,  light: 1.0, heavy: 1.0,  building: 1.0,  infheavy: 1.0 },
};

TB.BUILDINGS = {
  hq: {
    name: 'Shtab', desc: "Bazaning yuragi. Binolarni quradi. Qo'shimcha Shtab qurilishni 40% tezlashtiradi.",
    w: 3, h: 3, hp: 1600, cost: 2500, power: 15, armor: 'building', sight: 7,
    req: [], buildable: false,
  },
  power: {
    name: 'Elektr stansiyasi', desc: "Bazani energiya bilan ta'minlaydi (+100).",
    w: 2, h: 2, hp: 500, cost: 300, power: 100, armor: 'building', sight: 4, req: [],
  },
  refinery: {
    name: 'Ruda zavodi', desc: "Rudani pulga aylantiradi. Bitta Ruda yig'uvchi bilan keladi (narxga kiritilgan).",
    w: 3, h: 3, hp: 900, cost: 2000, sellValue: 600, power: -30, armor: 'building', sight: 5, req: ['power'],
  },
  barracks: {
    name: 'Robot zavodi', desc: "Piyoda robotlarni yig'adi.",
    w: 2, h: 2, hp: 550, cost: 400, power: -20, armor: 'building', sight: 5, req: ['power'],
    produces: 'infantry',
  },
  factory: {
    name: 'Texnika zavodi', desc: "Tank va mashinalarni ishlab chiqaradi.",
    w: 3, h: 3, hp: 1100, cost: 1800, power: -40, armor: 'building', sight: 5, req: ['refinery', 'barracks'],
    produces: 'vehicle',
  },
  radar: {
    name: 'Radar', desc: "Mini-xaritani yoqadi.",
    w: 2, h: 2, hp: 700, cost: 900, power: -50, armor: 'building', sight: 9, req: ['factory'],
  },
  depot: {
    name: "Ta'mirlash ustaxonasi", desc: "Yonidagi (3 katak) texnika va vertolyotlarni tez ta'mirlaydi: soniyasiga 12%, narxi zavod yonidagidan arzon.",
    w: 2, h: 2, hp: 800, cost: 800, power: -20, armor: 'building', sight: 5, req: ['factory'],
  },
  hospital: {
    name: 'Robot ustaxonasi', desc: "Yonidagi (3 katak) piyoda robotlarni bepul ta'mirlaydi: soniyasiga 10%.",
    w: 2, h: 2, hp: 700, cost: 600, power: -15, armor: 'building', sight: 5, req: ['barracks'],
  },
  turret: {
    name: 'Pulemyot minorasi', desc: "Piyodalarga qarshi mudofaa. Vertolyotlarga ham otadi.",
    w: 1, h: 1, hp: 450, cost: 500, power: -10, defense: true, armor: 'building', sight: 6, req: ['barracks'],
    weapon: { dmg: 16, range: 5.5, rate: 0.35, warhead: 'bullet', proj: 'bullet', canAir: true }, turret: true,
  },
  cannon: {
    name: "To'p minorasi", desc: "Texnikaga qarshi kuchli mudofaa.",
    w: 1, h: 1, hp: 650, cost: 900, power: -25, defense: true, armor: 'building', sight: 7, req: ['factory'],
    weapon: { dmg: 55, range: 6.5, rate: 1.7, warhead: 'shell', proj: 'shell', speed: 420 }, turret: true,
  },
  // --- Laboratoriya (Tadqiqot markazi) mudofaasi ---
  railgun: {
    name: "Relsli to'p minorasi", desc: "Uzoqqa otadi, o'q chiziq bo'ylab hamma dushmanni teshib o'tadi. Sekin qayta zaryadlanadi.",
    w: 1, h: 1, hp: 900, cost: 1800, power: -60, defense: true, armor: 'building', sight: 9, req: ['tech'], faction: 0,
    weapon: { dmg: 110, range: 9, rate: 3, warhead: 'rail', proj: 'rail' }, turret: true,
  },
  vortex: {
    name: 'Qum girdobi minorasi', desc: "Har 2 soniyada atrofga (4 katak) qum to'lqini: yerdagi dushmanlarga zarar va 3 soniya 40% sekinlashtirish.",
    w: 1, h: 1, hp: 1000, cost: 1600, power: -60, defense: true, armor: 'building', sight: 6, req: ['tech'], faction: 1,
    pulse: { dmg: 30, radius: 4, rate: 2, slow: 0.4, dur: 3 },
  },
  tech: {
    name: 'Tadqiqot markazi', desc: "Ilg'or texnologiyalar markazi.",
    w: 2, h: 2, hp: 800, cost: 1500, power: -100, armor: 'building', sight: 5, req: ['radar', 'factory'],
  },
  airfield: {
    name: 'Aerodrom', desc: "Vertolyot va samolyotlarni ishlab chiqaradi. Har bir Aerodromda 4 ta samolyot turadi va qayta qurollanadi.",
    w: 2, h: 2, hp: 700, cost: 1000, power: -30, armor: 'building', sight: 6, req: ['radar'], produces: 'air',
  },
  shipyard: {
    name: 'Kema zavodi', desc: "Suvda quriladi. Harbiy kemalar ishlab chiqaradi.",
    w: 3, h: 3, hp: 1000, cost: 1000, power: -20, armor: 'building', sight: 6, req: ['refinery'], produces: 'naval', naval: true,
  },
  superradar: {
    name: 'Super radar', desc: "Mudofaa inshooti: energiya yetarli bo'lsa, butun xaritadagi qorong'u joylarni ochadi va dushman bazasini to'liq ko'rsatadi. Ko'rinmas birliklarni ochmaydi.",
    w: 2, h: 2, hp: 900, cost: 2500, power: -150, defense: true, armor: 'building', sight: 10, req: ['tech'], revealMap: true,
  },
  orbital: {
    name: 'Orbital zarba stansiyasi', desc: "Superqurol: har 5 daqiqada xaritaning istalgan nuqtasiga lazer zarbasi.",
    w: 2, h: 2, hp: 1000, cost: 3000, power: -150, defense: true, armor: 'building', sight: 5, req: ['tech'], faction: 0,
    superweapon: { name: 'Orbital zarba', charge: 300, dmg: 950, radius: 3.2, delay: 2.2 },
  },
  missile: {
    name: 'Raketa shaxtasi', desc: "Superqurol: har 5 daqiqada ulkan ballistik raketa.",
    w: 2, h: 2, hp: 1000, cost: 3000, power: -150, defense: true, armor: 'building', sight: 5, req: ['tech'], faction: 1,
    superweapon: { name: 'Ballistik raketa', charge: 300, dmg: 1100, radius: 3.6, delay: 3.5 },
  },
  // --- Koloniya obyekti (Tog'li qal'a) ---
  howitzer: {
    name: 'Gaubitsa bunkeri', desc: "Tog'li qal'a obyekti. Juda uzoqqa (14 katak) otadigan to'p: 120 zarar, keng portlash. 4 katakdan yaqinga ura olmaydi, o'zi uzoqni ko'rmaydi: siz ko'rib turgan nishonni uradi.",
    w: 2, h: 2, hp: 1100, cost: 2200, power: -50, defense: true, armor: 'building', sight: 6, req: ['tech'], faction: 1, colony: 'fort',
    weapon: { dmg: 120, range: 14, minRange: 4, rate: 5, warhead: 'artillery', proj: 'arty', speed: 260, splash: 1.4 }, turret: true,
  },
  house: {
    name: 'Fuqaro binosi', desc: "Piyodalar ichiga kirib mudofaa qila oladi (5 tagacha).",
    w: 2, h: 2, hp: 900, cost: 1000, power: 0, armor: 'building', sight: 5, req: [], buildable: false, garrison: 5,
  },
};
// Menyu tartibi texnologiya bosqichlari bo'yicha (arzon va erta ochilgani birinchi)
TB.BUILD_ORDER = ['power', 'refinery', 'barracks', 'hospital', 'factory', 'shipyard', 'depot', 'radar', 'airfield', 'tech'];
TB.DEFENSE_ORDER = ['turret', 'cannon', 'railgun', 'vortex', 'howitzer', 'superradar', 'orbital', 'missile'];

TB.UNITS = {
  rifle: {
    name: 'Android', desc: "Arzon piyoda robot. Yengil korpusli robotlarga qarshi yaxshi.",
    cat: 'infantry', cost: 100, hp: 100, speed: 42, armor: 'none', sight: 5, radius: 5, infantry: true,
    weapon: { dmg: 14, range: 4, rate: 0.9, warhead: 'bullet', proj: 'bullet' }, req: [],
  },
  rocket: {
    name: 'Kentavr-raketa', desc: "Texnika va binolarga qarshi samarali. Vertolyotlarga ham otadi.",
    cat: 'infantry', cost: 300, hp: 90, speed: 38, armor: 'none', sight: 6, radius: 5, infantry: true,
    weapon: { dmg: 46, range: 5.5, rate: 2.2, warhead: 'rocket', proj: 'rocket', speed: 280, canAir: true }, req: [],
  },
  scout: {
    name: 'Razvedka mashinasi', desc: "Tez, yengil zirhli. Pulemyoti vertolyotlarga ham otadi.",
    cat: 'vehicle', cost: 500, hp: 220, speed: 92, armor: 'light', sight: 8, radius: 9, turret: true,
    weapon: { dmg: 13, range: 4.5, rate: 0.45, warhead: 'bullet', proj: 'bullet', canAir: true }, req: [],
  },
  ltank: {
    name: 'Yengil tank', desc: "Universal jangovar tank. Yengil zirh, tez.",
    cat: 'vehicle', cost: 700, hp: 420, speed: 62, armor: 'light', sight: 6, radius: 11, turret: true,
    weapon: { dmg: 30, range: 5, rate: 1.4, warhead: 'shell', proj: 'shell', speed: 400 }, req: [],
  },
  htank: {
    name: "Og'ir tank", desc: "Qalin zirh, qo'sh stvol. Sekin.",
    cat: 'vehicle', cost: 1200, hp: 700, speed: 44, armor: 'heavy', sight: 6, radius: 13, turret: true,
    weapon: { dmg: 34, range: 5.5, rate: 1.6, warhead: 'shell', proj: 'shell', speed: 420, twin: true }, req: ['tech'],
  },
  arty: {
    name: 'Artilleriya', desc: "Uzoqdan otadi, keng zarar. Yaqin masofada ojiz.",
    cat: 'vehicle', cost: 950, hp: 200, speed: 40, armor: 'light', sight: 6, radius: 11, turret: true,
    weapon: { dmg: 90, range: 10, minRange: 2.5, rate: 3.6, warhead: 'artillery', proj: 'arty', speed: 220, splash: 1.3 },
    req: ['radar'],
  },
  harvester: {
    name: "Ruda yig'uvchi", desc: "Ruda yig'ib zavodga olib boradi.",
    cat: 'vehicle', cost: 1400, hp: 800, speed: 46, armor: 'heavy', sight: 4, radius: 12, capacity: 700,
    req: ['refinery'],
  },
  mcv: {
    name: "Ko'chma shtab", desc: "Yangi joyda Shtabga aylanadi (D tugmasi). Har bir qo'shimcha Shtab qurilishni 40% tezlashtiradi.",
    cat: 'vehicle', cost: 2500, hp: 1000, speed: 34, armor: 'heavy', sight: 5, radius: 14, req: [],
  },
  // --- Fraksiyaga xos birliklar ---
  sniper: {
    name: 'Shtativ-snayper', desc: "Uch oyoqli robot. Juda uzoqdan yengil korpusli robotni bir o'q bilan yo'q qiladi.",
    cat: 'infantry', cost: 600, hp: 80, speed: 36, armor: 'none', sight: 9, radius: 5, infantry: true, faction: 0,
    weapon: { dmg: 125, range: 8, rate: 3, warhead: 'sniper', proj: 'bullet' }, req: ['radar'],
  },
  grenad: {
    name: 'Minomyot-android', desc: "Orqasidagi minomyot va granatomyot bilan guruhlarga keng zarar beradi.",
    cat: 'infantry', cost: 250, hp: 115, speed: 36, armor: 'none', sight: 6, radius: 5, infantry: true, faction: 1,
    weapon: { dmg: 42, range: 5, rate: 2, warhead: 'artillery', proj: 'grenade', speed: 170, splash: 0.9 }, req: [],
  },
  // Ichki nomlar (laser, flame) eski saqlashlar bilan moslik uchun saqlangan
  laser: {
    name: 'Qalqon tanki', desc: "Lazer nuri va 300 birlik energiya qalqoni: zarar avval qalqonga tushadi, 4 soniya tinchlikdan keyin qalqon tiklanadi.",
    cat: 'vehicle', cost: 1400, hp: 450, speed: 56, armor: 'heavy', sight: 7, radius: 12, turret: true, faction: 0,
    shield: { max: 300, regen: 25, delay: 4 },
    weapon: { dmg: 100, range: 6, rate: 2, warhead: 'laser', proj: 'beam' }, req: ['tech'],
  },
  flame: {
    name: "Qo'chqor taran tanki", desc: "Olov purkagich va oldidagi taran: dushman texnikasiga urilib 150 zarar beradi (har 6 soniyada). Old tomoni 20% kam zarar oladi.",
    cat: 'vehicle', cost: 1400, hp: 700, speed: 50, armor: 'heavy', sight: 6, radius: 13, turret: true, faction: 1,
    ram: { dmg: 150, cd: 6 }, frontArmor: 0.8,
    weapon: { dmg: 20, range: 3.5, rate: 0.3, warhead: 'fire', proj: 'flame', splash: 0.8 }, req: ['tech'],
  },
  shadow: {
    name: 'Soya-android', desc: "2 soniya qimirlamasa ko'rinmas bo'ladi (3 katak yaqindagi dushman payqaydi). Uzoqni ko'radi, urgan nishoni 10 soniya 25% ko'proq zarar oladi.",
    cat: 'infantry', cost: 800, hp: 90, speed: 40, armor: 'none', sight: 11, radius: 5, infantry: true, faction: 0, cloak: true,
    weapon: { dmg: 15, range: 5, rate: 1.1, warhead: 'bullet', proj: 'bullet', mark: 10 }, req: ['tech'],
  },
  guard: {
    name: 'Gorilla-mex', desc: "Og'ir zirhli piyoda robot, ikki qo'lida minigun: o'qlardan yarim zarar oladi. Snayper, olov va artilleriya unga to'liq ta'sir qiladi.",
    cat: 'infantry', cost: 550, hp: 280, speed: 32, armor: 'infheavy', sight: 6, radius: 6, infantry: true, faction: 1,
    weapon: { dmg: 10, range: 4.5, rate: 0.2, warhead: 'bullet', proj: 'bullet', splash: 0 }, req: ['tech'],
  },
  // --- Umumiy maxsus birliklar ---
  engineer: {
    name: 'Shar-muhandis', desc: "Dushman binosini egallaydi yoki o'z binosini to'liq ta'mirlaydi.",
    cat: 'infantry', cost: 500, hp: 75, speed: 34, armor: 'none', sight: 4, radius: 5, infantry: true, engineer: true, req: [],
  },
  heli: {
    name: 'Hujumchi vertolyot', desc: "Uchadi, yer nishonlariga raketa otadi. Unga faqat raketachi, razvedka mashinasi, pulemyot minorasi va patrul kemasi ura oladi.",
    cat: 'air', cost: 1200, hp: 280, speed: 115, armor: 'light', sight: 7, radius: 12, air: true,
    weapon: { dmg: 36, range: 5, rate: 1.5, warhead: 'rocket', proj: 'rocket', speed: 330 }, req: [],
  },
  // --- Laboratoriya samolyotlari: o'q-dorisi tugasa Aerodromga qaytib qayta qurollanadi ---
  jet: {
    name: 'Burgut qiruvchisi', desc: "Tez reaktiv samolyot: 2 ta kuchli raketa (120 dan), keyin Aerodromga qaytib 8 soniyada qayta qurollanadi. Faqat buyruq bilan hujum qiladi.",
    cat: 'air', cost: 1600, hp: 260, speed: 210, armor: 'light', sight: 7, radius: 12, air: true, plane: true, faction: 0,
    ammo: 2, rearm: 8,
    weapon: { dmg: 120, range: 6, rate: 0.6, warhead: 'rocket', proj: 'rocket', speed: 440 }, req: ['tech'],
  },
  bomber: {
    name: "Qarchig'ay bombardimonchisi", desc: "Nishon ustidan uchib o'tib, chiziq bo'ylab 6 ta bomba tashlaydi (80 dan, o'zinikilarga zarar bermaydi). Aerodromda 15 soniyada qayta qurollanadi.",
    cat: 'air', cost: 2000, hp: 500, speed: 140, armor: 'light', sight: 7, radius: 15, air: true, plane: true, faction: 1,
    ammo: 1, rearm: 15, bomb: { count: 6, dmg: 80, splash: 1, spacing: 0.6 },
    weapon: { dmg: 80, range: 1, rate: 15, warhead: 'artillery', proj: 'bomb' }, req: ['tech'],
  },
  gunboat: {
    name: 'Patrul kemasi', desc: "Tez kema. Pulemyoti havo nishonlariga ham otadi.",
    cat: 'naval', cost: 600, hp: 360, speed: 72, armor: 'light', sight: 7, radius: 12, naval: true, turret: true,
    weapon: { dmg: 18, range: 5.5, rate: 0.4, warhead: 'bullet', proj: 'bullet', canAir: true }, req: [],
  },
  // --- Koloniya obyektlari (Tadqiqot markazidan keyin, faqat o'z koloniyasida) ---
  cryo: {
    name: 'Kriyo tank', desc: "Muzli Shimol obyekti. Muzlatuvchi nur: sekundiga 45 zarar va 50% sekinlashtirish; 3 soniya uzluksiz urilgan nishon 2 soniya muzlab qoladi (yurolmaydi, otolmaydi).",
    cat: 'vehicle', cost: 1100, hp: 650, speed: 54, armor: 'heavy', sight: 6, radius: 12, turret: true, faction: 0, colony: 'arctic',
    weapon: { dmg: 18, range: 5.5, rate: 0.4, warhead: 'cryo', proj: 'cryo', slow: 0.5, freeze: { after: 3, dur: 2 } }, req: ['tech'],
  },
  drone: {
    name: "Dron to'dasi", desc: "Osmon porti obyekti. 3 ta kichik tez dron: har zarbada uchtasi 10 dan uradi. 4 zarbadan keyin Aerodromga qaytib qayta qurollanadi.",
    cat: 'air', cost: 700, hp: 140, speed: 240, armor: 'light', sight: 6, radius: 10, air: true, plane: true, faction: 0, colony: 'sky',
    ammo: 4, rearm: 6,
    weapon: { dmg: 10, range: 4, rate: 0.5, warhead: 'bullet', proj: 'bullet', burst: 3, canAir: true }, req: ['tech'],
  },
  amphib: {
    name: 'Amfibiya tanki', desc: "Port bandargohi obyekti (Kema zavodida). Suvda ham, quruqlikda ham yuradi: daryo yoki ko'l orqali kutilmagan tomondan hujum qiladi. To'pi 35 zarar.",
    cat: 'naval', cost: 800, hp: 480, speed: 60, armor: 'light', sight: 6, radius: 12, turret: true, amphib: true, faction: 0, colony: 'port',
    weapon: { dmg: 35, range: 5, rate: 1.5, warhead: 'shell', proj: 'shell', speed: 400 }, req: ['tech'],
  },
  medic: {
    name: 'Kvadrokopter', desc: "Vohalar obyekti. Qurolsiz uchar ta'mir droni; 3 katak ichidagi o'z piyoda robotlarini sekundiga 12 HP ta'mirlaydi.",
    cat: 'infantry', cost: 400, hp: 100, speed: 40, armor: 'none', sight: 5, radius: 5, infantry: true, faction: 1, colony: 'oasis',
    healer: { rate: 12, radius: 3 }, req: ['tech'],
  },
  rtruck: {
    name: 'Raketa yuk mashinasi', desc: "Cho'l karvoni obyekti. 8 ta raketa zalpi (45 dan, masofa 10), so'ng 8 soniya qayta o'qlaydi. Vertolyotlarga ham otadi.",
    cat: 'vehicle', cost: 1200, hp: 420, speed: 64, armor: 'light', sight: 7, radius: 12, turret: true, faction: 1, colony: 'caravan',
    weapon: { dmg: 45, range: 10, rate: 0.18, warhead: 'rocket', proj: 'rocket', speed: 300, salvo: 8, reload: 8, canAir: true }, req: ['tech'],
  },
  // --- Laboratoriya kemalari ---
  cruiser: {
    name: 'Radar kreyseri', desc: "Havo hujumidan himoya kemasi: zenit raketalari faqat havo nishonlariga. Juda uzoqni ko'radi va 8 katak ichidagi suvosti kemalarini fosh qiladi.",
    cat: 'naval', cost: 1800, hp: 800, speed: 50, armor: 'heavy', sight: 14, radius: 17, naval: true, turret: true, faction: 0, detect: 8,
    weapon: { dmg: 40, range: 8, rate: 1.2, warhead: 'rocket', proj: 'rocket', speed: 380, canAir: true, airOnly: true }, req: ['tech'],
  },
  sub: {
    name: 'Qum suvosti kemasi', desc: "Suv ostida ko'rinmas. Torpedasi kemalar va qirg'oqdagi binolarga 140 zarar beradi. Otgandan keyin 3 soniya ko'rinib qoladi; yaqin (2 katak) dushman yoki Radar kreyseri fosh qiladi.",
    cat: 'naval', cost: 1300, hp: 500, speed: 56, armor: 'light', sight: 7, radius: 13, naval: true, faction: 1, sub: true,
    weapon: { dmg: 140, range: 6, rate: 3.5, warhead: 'torpedo', proj: 'torpedo', speed: 170, torpedo: true }, req: ['tech'],
  },
  destroyer: {
    name: 'Esminets', desc: "Og'ir kema, qirg'oqni uzoqdan o'qqa tutadi.",
    cat: 'naval', cost: 1400, hp: 750, speed: 48, armor: 'heavy', sight: 8, radius: 16, naval: true, turret: true,
    weapon: { dmg: 65, range: 8.5, minRange: 2, rate: 2.6, warhead: 'artillery', proj: 'arty', speed: 260, splash: 1.1 }, req: ['radar'],
  },
};

TB.PRODUCER = { building: 'hq', defense: 'hq', infantry: 'barracks', vehicle: 'factory', air: 'airfield', naval: 'shipyard' };
TB.CATS = ['building', 'defense', 'infantry', 'vehicle', 'air', 'naval'];
// Bino turkumlari: har biri o'z navbatiga ega, binolar va mudofaa parallel quriladi
TB.STRUCT_CATS = ['building', 'defense'];
// Veteranlik: 3 va 7 ta yo'q qilishda daraja oshadi
TB.rank = (kills) => (kills >= 7 ? 2 : kills >= 3 ? 1 : 0);

TB.DIFFICULTY = {
  easy:   { name: 'Oson',  income: 0.75, build: 0.8, firstWave: 330, wave: 5,  waveGrow: 1, waveMax: 12, credits: 4000 },
  normal: { name: "O'rta", income: 1.0,  build: 1.0, firstWave: 240, wave: 7,  waveGrow: 2, waveMax: 18, credits: 5000 },
  hard:   { name: 'Qiyin', income: 1.35, build: 1.25, firstWave: 170, wave: 9, waveGrow: 3, waveMax: 26, credits: 7000 },
};

TB.MAP_SIZES = { small: 48, medium: 64, large: 80 };
