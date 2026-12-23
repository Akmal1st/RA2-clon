// Temir Vodiy — o'yin sozlamalari va birliklar/binolar ta'riflari
'use strict';
const TB = (window.TB = window.TB || {});

TB.VERSION = '1.6.0';
TB.TILE = 32;
TB.TICK = 1 / 30;

// Yer turlari
TB.T = { GRASS: 0, SAND: 1, WATER: 2, ROCK: 3, TREE: 4, EDGE: 5, CHASM: 6 };
// EDGE: izometrik to'rtburchak xaritadan tashqaridagi kataklar
TB.PASSABLE = [true, true, false, false, false, false, false];
TB.BUILDABLE = [true, true, false, false, false, false, false];

// Fraksiyalar (o'yinchi ulardan birini tanlaydi). TB.TEAMS — egasi bo'yicha ranglar (0: o'yinchi, 1: AI, 2: neytral)
TB.FACTIONS = [
  { id: 0, name: "Şimoliy Ittifoq", color: '#3d8fe0', dark: '#1c4b80', light: '#9ccbff', mini: '#4da3ff',
    desc: "Yuqori texnologiya: snayperlar, qalqonli tanklar, relsli töp va orbital zarba." },
  { id: 1, name: "Qizil Qum Legioni", color: '#d9473b', dark: '#7a1f18', light: '#ffa197', mini: '#ff5a4a',
    desc: "Qöpol kuç: granataçilar, taran tanklari, qum girdobi va ballistik raketa." },
];
// Koloniyalar: har fraksiyada 3 ta, har biri doimiy bonus beradi (laboratoriya obyektlari keyingi bosqichlarda)
// Bonus kalitlari: bldHp — binolar mustahkamligi, repair — bino ta'miri tezligi, airCost — Aerodrom va samolyotlar narxi,
// airSlots — Aerodromdagi o'rinlar, radarCost / radarSight — Radar narxi va ko'rish masofasi (+katak), navalSpeed / navalBuild —
// kemalar tezligi va qurilish vaqti, harvSpeed / harvHp — ruda yig'uvchilar, ore — rudadan daromad, defHp / defCost — himoya inshootlari,
// vehSpeed — texnika tezligi
TB.COLONIES = [
  // Har bir koloniya bitta element beradi va u bitta kuchli tomonni ta'minlaydi (foizli bonuslar yo'q)
  { id: 'arctic', faction: 0, name: 'Muzli Şimol', element: 'cryo', desc: "Kriyo tanki: duşman texnikasini muzlatib töxtatadi", perks: {} },
  { id: 'sky', faction: 0, name: 'Osmon porti', element: 'drone', desc: "Dron tödasi: tez va arzon havo hujumi", perks: {} },
  { id: 'port', faction: 0, name: 'Port bandargohi', element: 'seafort', water: true, desc: "Dengiz qal'asi: qirğoqdan suvga ham, quruqlikka ham otadi", perks: {} },
  { id: 'oasis', faction: 1, name: 'Vohalar', element: 'medic', desc: "Kvadrokopter: jang maydonida robotlarni ta'mirlaydi", perks: {} },
  { id: 'fort', faction: 1, name: "Toğli qal'a", element: 'howitzer', desc: "Gaubitsa bunkeri: 14 katak uzoqqa otadigan artilleriya", perks: {} },
  { id: 'caravan', faction: 1, name: "Çöl karvoni", element: 'rtruck', desc: "Raketa yuk maşinasi: 8 raketalik zalp, havoga ham otadi", perks: {} },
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
  // infheavy — og'ir robot (Gorilla-mex): o'qlarga chidamli, snayper/olov/artilleriyaga ojiz
  // robot — piyoda robotlarning metall korpusi: o'q va raketaga chidamliroq, elektromagnit zarbaga (pulse) ojiz
  // wall — devor: faqat og'ir qurollar (raketa, snaryad, artilleriya, rels, taran, superqurol) buzadi
  bullet:    { none: 1.0,  light: 0.6, heavy: 0.25, building: 0.25, infheavy: 0.5, robot: 0.85, wall: 0 },
  rocket:    { none: 0.3,  light: 1.0, heavy: 1.0,  building: 0.75, infheavy: 0.3, robot: 0.35, wall: 1.0 },
  shell:     { none: 0.45, light: 0.9, heavy: 1.0,  building: 0.9,  infheavy: 0.45, robot: 0.5, wall: 1.0 },
  artillery: { none: 1.0,  light: 0.8, heavy: 0.55, building: 1.1,  infheavy: 1.0, robot: 0.95, wall: 1.0 },
  sniper:    { none: 1.0,  light: 0.08, heavy: 0.04, building: 0.04, infheavy: 0.85, robot: 0.7, wall: 0 },
  laser:     { none: 0.8,  light: 1.0, heavy: 1.1,  building: 0.8,  infheavy: 0.8, robot: 0.9, wall: 0.5 },
  fire:      { none: 1.3,  light: 0.8, heavy: 0.4,  building: 1.0,  infheavy: 1.0, robot: 1.0, wall: 0 },
  rail:      { none: 1.0,  light: 1.0, heavy: 1.0,  building: 0.6,  infheavy: 1.0, robot: 1.0, wall: 1.0 },
  pulse:     { none: 1.0,  light: 1.0, heavy: 0.8,  building: 0,    infheavy: 1.0, robot: 1.3, wall: 0 },
  cryo:      { none: 0.8,  light: 1.0, heavy: 1.0,  building: 0.5,  infheavy: 0.8, robot: 0.9, wall: 0 },
  torpedo:   { none: 1.0,  light: 1.0, heavy: 1.0,  building: 0.8,  infheavy: 1.0, robot: 1.0, wall: 0.8 },
  ram:       { none: 0,    light: 1.0, heavy: 1.0,  building: 0,    infheavy: 0,   robot: 0, wall: 1.0 },
  super:     { none: 1.0,  light: 1.0, heavy: 1.0,  building: 1.0,  infheavy: 1.0, robot: 1.0, wall: 1.0 },
};

TB.BUILDINGS = {
  hq: {
    name: 'Ştab', desc: "Bazaning yuragi. Binolarni quradi. Qöşimça Ştab qurilişni 40% tezlaştiradi.",
    w: 3, h: 3, hp: 1600, cost: 2500, power: 15, armor: 'building', sight: 7,
    req: [], buildable: false,
  },
  power: {
    name: 'Elektr stansiyasi', desc: "Bazani energiya bilan ta'minlaydi (+100).",
    w: 2, h: 2, hp: 500, cost: 300, power: 100, armor: 'building', sight: 4, req: [],
  },
  refinery: {
    name: 'Ruda zavodi', desc: "Rudani pulga aylantiradi. Bitta Ruda yiğuvçi bilan keladi (narxga kiritilgan).",
    w: 3, h: 3, hp: 1200, cost: 2000, sellValue: 600, power: -30, armor: 'building', sight: 5, req: ['power'],
  },
  barracks: {
    name: 'Robot zavodi', desc: "Piyoda robotlarni yiğadi.",
    w: 2, h: 2, hp: 550, cost: 400, power: -20, armor: 'building', sight: 5, req: ['power'],
    produces: 'infantry',
  },
  factory: {
    name: 'Texnika zavodi', desc: "Tank va maşinalarni işlab çiqaradi.",
    w: 3, h: 3, hp: 1100, cost: 1800, power: -40, armor: 'building', sight: 5, req: ['refinery', 'barracks'],
    produces: 'vehicle',
  },
  radar: {
    name: 'Radar', desc: "Mini-xaritani yoqadi.",
    w: 2, h: 2, hp: 700, cost: 900, power: -50, armor: 'building', sight: 9, req: ['factory'],
  },
  depot: {
    name: "Ta'mirlaş ustaxonasi", desc: "Yonidagi (3 katak) piyoda robotlar, texnika va vertolyotlarni tez ta'mirlaydi: soniyasiga 12%, narxi birlik narxining 15% iga qadar.",
    w: 2, h: 2, hp: 800, cost: 800, power: -20, armor: 'building', sight: 5, req: ['barracks'],
  },
  turret: {
    name: 'Pulemyot minorasi', desc: "Piyodalarga qarşi mudofaa. Vertolyotlarga ham otadi.",
    w: 1, h: 1, hp: 450, cost: 500, power: -10, defense: true, armor: 'building', sight: 6, req: ['barracks'],
    weapon: { dmg: 16, range: 5.5, rate: 0.35, warhead: 'bullet', proj: 'bullet', canAir: true }, turret: true,
  },
  cannon: {
    name: "Töp minorasi", desc: "Texnikaga qarşi kuçli mudofaa. Oğir tankni yakkama-yakka yengadi.",
    w: 1, h: 1, hp: 800, cost: 900, power: -25, defense: true, armor: 'building', sight: 7, req: ['factory'],
    weapon: { dmg: 65, range: 6.5, rate: 1.7, warhead: 'shell', proj: 'shell', speed: 420 }, turret: true,
  },
  // --- Laboratoriya (Tadqiqot markazi) mudofaasi ---
  railgun: {
    name: "Relsli töp minorasi", desc: "Uzoqqa otadi, öq çiziq böylab hamma duşmanni teşib ötadi. Sekin qayta zaryadlanadi.",
    w: 1, h: 1, hp: 900, cost: 1800, power: -60, defense: true, armor: 'building', sight: 9, req: ['tech'], faction: 0,
    weapon: { dmg: 110, range: 9, rate: 2.2, warhead: 'rail', proj: 'rail' }, turret: true,
  },
  vortex: {
    name: 'Qum girdobi minorasi', desc: "Har 2 soniyada atrofga (6 katak) qum tölqini: yerdagi duşmanlarga zarar va 3 soniya 40% sekinlaştiriş.",
    w: 1, h: 1, hp: 1000, cost: 1600, power: -60, defense: true, armor: 'building', sight: 6, req: ['tech'], faction: 1,
    pulse: { dmg: 30, radius: 6, rate: 2, slow: 0.4, dur: 3 },
  },
  tech: {
    name: 'Tadqiqot markazi', desc: "Ilğor texnologiyalar markazi.",
    w: 2, h: 2, hp: 800, cost: 1500, power: -100, armor: 'building', sight: 5, req: ['radar', 'factory'],
  },
  airfield: {
    name: 'Aerodrom', desc: "Vertolyot va samolyotlarni işlab çiqaradi. Har bir Aerodromda 4 ta samolyot turadi va qayta qurollanadi.",
    w: 3, h: 2, hp: 900, cost: 1000, power: -30, armor: 'building', sight: 6, req: ['radar'], produces: 'air',
  },
  shipyard: {
    name: 'Kema zavodi', desc: "Suvda quriladi. Harbiy kemalar işlab çiqaradi.",
    w: 3, h: 3, hp: 1000, cost: 1000, power: -20, armor: 'building', sight: 6, req: ['refinery', 'factory'], produces: 'naval', naval: true,
  },
  superradar: {
    name: 'Super radar', desc: "Energiya yetarli bölsa, butun xaritadagi qoronğu joylarni oçadi va duşman bazasini töliq körsatadi. Körinmas birliklarni oçmaydi.",
    w: 2, h: 2, hp: 900, cost: 2500, power: -150, armor: 'building', sight: 10, req: ['tech'], revealMap: true,
  },
  orbital: {
    name: 'Orbital zarba stansiyasi', desc: "Superqurol: har 5 daqiqada xaritaning istalgan nuqtasiga lazer zarbasi.",
    w: 2, h: 2, hp: 1000, cost: 3000, power: -150, armor: 'building', sight: 5, req: ['tech'], faction: 0,
    superweapon: { name: 'Orbital zarba', charge: 300, dmg: 950, radius: 3.2, delay: 2.2 },
  },
  missile: {
    name: 'Raketa şaxtasi', desc: "Superqurol: har 5 daqiqada ulkan ballistik raketa.",
    w: 2, h: 2, hp: 1000, cost: 3000, power: -150, armor: 'building', sight: 5, req: ['tech'], faction: 1,
    superweapon: { name: 'Ballistik raketa', charge: 300, dmg: 1100, radius: 3.6, delay: 3.5 },
  },
  // --- Koloniya obyekti (Tog'li qal'a) ---
  howitzer: {
    name: 'Gaubitsa bunkeri', desc: "Toğli qal'a obyekti. Juda uzoqqa (14 katak) otadigan töp: 120 zarar, keng portlaş. 4 katakdan yaqinga ura olmaydi, 10 katakkaça özi köradi, undan uzoğini siz körsatasiz.",
    w: 2, h: 2, hp: 1100, cost: 2200, power: -50, defense: true, armor: 'building', sight: 10, req: ['tech'], faction: 1, colony: 'fort',
    weapon: { dmg: 120, range: 14, minRange: 4, rate: 5, warhead: 'artillery', proj: 'arty', speed: 260, splash: 1.4 }, turret: true,
  },
  house: {
    name: 'Fuqaro binosi', desc: "Qurolli robotlar içiga kirib, undan otadi: har qavatga 5 tadan (1–3 qavat). Muhandis egallay olmaydi.",
    w: 2, h: 2, hp: 900, cost: 1000, power: 0, armor: 'building', sight: 5, req: [], buildable: false, garrison: 5,
  },
  // --- Neytral Ustaxona: Şar-muhandis egallaydi ---
  // --- Neytral: jarlik ustidagi köprik (xarita bilan paydo böladi) ---
  bridge: {
    name: 'Köprik', desc: "Jarlik ustidan ötish. Ctrl bilan buyruq berilsa, buziladi; Şar-muhandis buzilgan köprik yonida 20 soniya tursa, tiklanadi.",
    w: 1, h: 1, hp: 1500, cost: 0, power: 0, armor: 'building', sight: 0, req: [], buildable: false,
  },
  workshop: {
    name: 'Ustaxona', desc: "Neytral bino. Şar-muhandis egallasa, egasiga ötadi: Temir qöl 4 katak içidagi robot va texnikani bepul, sekundiga 20% ta'mirlaydi.",
    w: 2, h: 2, hp: 1000, cost: 1000, power: 0, armor: 'building', sight: 5, req: [], buildable: false, repairArm: { radius: 4, rate: 0.2 },
  },
  // --- Umumiy: devor ---
  wall: {
    name: 'Devor', desc: "Yerdagi birliklar öta olmaydigan töşiq. Sudrab çizib quriladi, qöşni bölaklar özi ulanadi. Faqat oğir qurollar buzadi; qurilish maydonini kengaytirmaydi.",
    w: 1, h: 1, hp: 300, cost: 100, power: 0, defense: true, armor: 'wall', sight: 1, req: [], wall: true,
  },
  // --- Havo mudofaasi (Radardan keyin) ---
  ironshield: {
    name: 'Temir qalqon', desc: "Faqat havoga: 9 katakka sekin, kuçli raketa. Samolyotlarga qarşi.",
    w: 1, h: 1, hp: 600, cost: 700, power: -30, defense: true, armor: 'building', sight: 9, req: ['radar'], faction: 0,
    weapon: { dmg: 130, range: 9, rate: 2.6, warhead: 'rocket', proj: 'rocket', speed: 420, canAir: true, airOnly: true }, turret: true,
  },
  flak: {
    name: 'Zenit', desc: "Faqat havoga: 6 katakka tez öq. Dron va vertolyotlarga qarşi.",
    w: 1, h: 1, hp: 600, cost: 650, power: -30, defense: true, armor: 'building', sight: 7, req: ['radar'], faction: 1,
    weapon: { dmg: 16, range: 6, rate: 0.2, warhead: 'bullet', proj: 'bullet', canAir: true, airOnly: true }, turret: true,
  },
  // --- Fraksiya yordamçi binolari (Tadqiqot markazidan keyin) ---
  forcegen: {
    name: 'Kuç maydoni generatori', desc: "5 katak içidagi öz binolariga 25% kam zarar. Energiya yetmasa işlamaydi.",
    w: 2, h: 2, hp: 900, cost: 1500, power: -75, armor: 'building', sight: 5, req: ['tech'], faction: 0, field: { radius: 5, mult: 0.75 },
  },
  bazaar: {
    name: "Qum-ruda bozori", desc: "Har 60 soniyada +$100 (taymer binoning ustida). Ruda yiğuvçi rudani bozorga topşirsa 25% köproq pul oladi.",
    w: 2, h: 2, hp: 900, cost: 1500, power: -30, armor: 'building', sight: 5, req: ['tech'], faction: 1, income: { every: 60, amount: 100 }, dock: 1.25,
  },
  // --- Koloniya obyekti (Port bandargohi) ---
  seafort: {
    name: "Dengiz qal'asi", desc: "Port bandargohi obyekti. Qirğoqda (suv yonida) quriladi; 10 katakka suvga ham, quruqlikka ham otadi.",
    w: 2, h: 2, hp: 1200, cost: 1400, power: -40, defense: true, armor: 'building', sight: 10, req: ['tech'], faction: 0, colony: 'port', coastal: true,
    weapon: { dmg: 60, range: 10, rate: 2, warhead: 'shell', proj: 'shell', speed: 420 }, turret: true,
  },
};
// Menyu tartibi texnologiya bosqichlari bo'yicha (arzon va erta ochilgani birinchi)
// Birlik qancha balandlikda uçadi (vertolyot 40, past uçadigan dron kamroq)
// Havo birligi balandligi: qo'ngan (landed) — 3, uçayotgan — hover yoki 40, yerdagi — 0
TB.alt = (d, e) => (d.air ? (e && e.landed ? 3 : (d.hover || 40)) : 0);
TB.BUILD_ORDER = ['power', 'refinery', 'barracks', 'depot', 'factory', 'shipyard', 'radar', 'airfield', 'tech', 'forcegen', 'bazaar', 'superradar', 'orbital', 'missile'];
TB.DEFENSE_ORDER = ['wall', 'turret', 'cannon', 'ironshield', 'flak', 'railgun', 'vortex', 'seafort', 'howitzer'];

TB.UNITS = {
  rifle: {
    name: 'Android', desc: "Arzon piyoda robot. Yengil korpusli robotlarga qarşi yaxşi.",
    cat: 'infantry', cost: 100, hp: 100, speed: 42, armor: 'robot', sight: 5, radius: 5, infantry: true,
    weapon: { dmg: 14, range: 4, rate: 0.9, warhead: 'bullet', proj: 'bullet' }, req: [],
  },
  rocket: {
    name: 'Kentavr-raketa', desc: "Texnika va binolarga qarşi samarali. Vertolyotlarga ham otadi.",
    cat: 'infantry', cost: 350, hp: 120, speed: 38, armor: 'robot', sight: 6, radius: 5, infantry: true,
    weapon: { dmg: 46, range: 5.5, rate: 2.2, warhead: 'rocket', proj: 'rocket', speed: 280, canAir: true }, req: [],
  },
  scout: {
    name: 'Razvedka maşinasi', desc: "Tez, yengil zirhli. Pulemyoti vertolyotlarga ham otadi.",
    cat: 'vehicle', cost: 500, hp: 220, speed: 92, armor: 'light', sight: 8, radius: 9, turret: true,
    weapon: { dmg: 13, range: 4.5, rate: 0.45, warhead: 'bullet', proj: 'bullet', canAir: true }, req: [],
  },
  ltank: {
    name: 'Yengil tank', desc: "Universal jangovar tank. Yengil zirh, tez.",
    cat: 'vehicle', cost: 700, hp: 420, speed: 62, armor: 'light', sight: 6, radius: 11, turret: true,
    weapon: { dmg: 37, range: 5, rate: 1.4, warhead: 'shell', proj: 'shell', speed: 400 }, req: [],
  },
  htank: {
    name: "Oğir tank", desc: "Qalin zirh, qöş stvol. Sekin.",
    cat: 'vehicle', cost: 1200, hp: 700, speed: 44, armor: 'heavy', sight: 6, radius: 13, turret: true,
    weapon: { dmg: 34, range: 5.5, rate: 1.6, warhead: 'shell', proj: 'shell', speed: 420, twin: true }, req: ['radar'],
  },
  arty: {
    name: 'Artilleriya', desc: "Uzoqdan otadi, keng zarar. Yaqin masofada ojiz.",
    cat: 'vehicle', cost: 950, hp: 200, speed: 40, armor: 'light', sight: 6, radius: 11, turret: true,
    weapon: { dmg: 90, range: 10, minRange: 2.5, rate: 3.6, warhead: 'artillery', proj: 'arty', speed: 220, splash: 1.3 },
    req: ['radar'],
  },
  harvester: {
    name: "Ruda yiğuvçi", desc: "Ruda yiğib zavodga olib boradi.",
    cat: 'vehicle', cost: 1400, hp: 600, speed: 46, armor: 'heavy', sight: 4, radius: 12, capacity: 700,
    req: ['refinery'],
  },
  mcv: {
    name: "Köçma ştab", desc: "Yangi joyda Ştabga aylanadi (D tugmasi). Har bir qöşimça Ştab qurilişni 40% tezlaştiradi.",
    cat: 'vehicle', cost: 2500, hp: 1000, speed: 34, armor: 'heavy', sight: 5, radius: 14, req: [],
  },
  // --- Fraksiyaga xos birliklar ---
  sniper: {
    name: 'Ştativ-snayper', desc: "Uç oyoqli robot. Juda uzoqdan yengil korpusli robotni bir öq bilan yöq qiladi.",
    cat: 'infantry', cost: 600, hp: 80, speed: 36, armor: 'robot', sight: 9, radius: 5, infantry: true, faction: 0,
    weapon: { dmg: 145, range: 8, rate: 3, warhead: 'sniper', proj: 'bullet' }, req: ['radar'],
  },
  grenad: {
    name: 'Minomyot-android', desc: "Orqasidagi minomyot va granatomyot bilan guruhlarga keng zarar beradi.",
    cat: 'infantry', cost: 250, hp: 115, speed: 36, armor: 'robot', sight: 6, radius: 5, infantry: true, faction: 1,
    weapon: { dmg: 42, range: 5, rate: 2, warhead: 'artillery', proj: 'grenade', speed: 170, splash: 0.9 }, req: [],
  },
  // Ichki nomlar (laser, flame) eski saqlashlar bilan moslik uchun saqlangan
  laser: {
    name: 'Qalqon tanki', desc: "Lazer nuri va 300 birlik energiya qalqoni: zarar avval qalqonga tuşadi, 4 soniya tinçlikdan keyin qalqon tiklanadi.",
    cat: 'vehicle', cost: 1400, hp: 450, speed: 56, armor: 'heavy', sight: 7, radius: 12, turret: true, faction: 0,
    shield: { max: 300, regen: 25, delay: 4 },
    weapon: { dmg: 100, range: 6, rate: 2, warhead: 'laser', proj: 'beam' }, req: ['tech'],
  },
  flame: {
    name: "Qöçqor taran tanki", desc: "Olov purkagiç va oldidagi taran: duşman texnikasiga urilib 150 zarar beradi (har 6 soniyada). Old tomoni 20% kam zarar oladi.",
    cat: 'vehicle', cost: 1400, hp: 700, speed: 50, armor: 'heavy', sight: 6, radius: 13, turret: true, faction: 1,
    ram: { dmg: 150, cd: 6 }, frontArmor: 0.8,
    weapon: { dmg: 20, range: 3.5, rate: 0.3, warhead: 'fire', proj: 'flame', splash: 0.8 }, req: ['tech'],
  },
  shadow: {
    name: 'Soya-android', desc: "2 soniya qimirlamasa körinmas böladi (3 katak yaqindagi duşman payqaydi). Uzoqni köradi, urgan nişoni 10 soniya 25% köproq zarar oladi. Jangçi emas, razvedkaçi.",
    cat: 'infantry', cost: 800, hp: 90, speed: 40, armor: 'robot', sight: 11, radius: 5, infantry: true, faction: 0, cloak: true,
    weapon: { dmg: 15, range: 5, rate: 1.1, warhead: 'bullet', proj: 'bullet', mark: 10 }, req: ['tech'],
  },
  guard: {
    name: 'Gorilla-mex', desc: "Oğir zirhli piyoda robot, ikki qölida minigun: öqlardan yarim zarar oladi. Snayper, olov va artilleriya unga töliq ta'sir qiladi. Katta, şuning uçun fuqaro binolariga sığmaydi.",
    cat: 'infantry', cost: 550, hp: 280, speed: 32, armor: 'infheavy', sight: 6, radius: 6, infantry: true, big: true, faction: 1,
    weapon: { dmg: 12, range: 4.5, rate: 0.2, warhead: 'bullet', proj: 'bullet', splash: 0 }, req: ['tech'],
  },
  // --- Umumiy maxsus birliklar ---
  engineer: {
    name: 'Şar-muhandis', desc: "Duşman binosini egallaydi yoki öz binosini töliq ta'mirlaydi.",
    cat: 'infantry', cost: 500, hp: 75, speed: 34, armor: 'robot', sight: 4, radius: 5, infantry: true, engineer: true, req: [],
  },
  heli: {
    name: 'Hujumçi vertolyot', desc: "Uçadi, yer nişonlariga raketa otadi. Unga faqat havoga otadigan qurollar ura oladi: Kentavr-raketa, razvedka maşinasi, pulemyot minorasi, patrul kemasi, Dron tödasi, Raketa yuk maşinasi va Radar kreyseri.",
    cat: 'air', cost: 1200, hp: 280, speed: 115, armor: 'light', sight: 7, radius: 12, air: true,
    weapon: { dmg: 55, range: 5, rate: 1.5, warhead: 'rocket', proj: 'rocket', speed: 330 }, req: [],
  },
  // --- Laboratoriya samolyotlari: o'q-dorisi tugasa Aerodromga qaytib qayta qurollanadi ---
  jet: {
    name: 'Burgut qiruvçisi', desc: "Tez reaktiv samolyot: 2 ta kuçli raketa (120 dan), keyin Aerodromga qaytib 8 soniyada qayta qurollanadi. Faqat buyruq bilan hujum qiladi.",
    cat: 'air', cost: 1600, hp: 260, speed: 210, armor: 'light', sight: 7, radius: 12, air: true, plane: true, faction: 0,
    ammo: 2, rearm: 8,
    weapon: { dmg: 120, range: 6, rate: 0.6, warhead: 'rocket', proj: 'rocket', speed: 440 }, req: ['tech'],
  },
  bomber: {
    name: "Qarçiğay bombardimonçisi", desc: "Nişon ustidan uçib ötib, çiziq böylab 6 ta bomba taşlaydi (80 dan, özinikilarga zarar bermaydi). Aerodromda 15 soniyada qayta qurollanadi.",
    cat: 'air', cost: 2000, hp: 500, speed: 140, armor: 'light', sight: 7, radius: 15, air: true, plane: true, faction: 1,
    ammo: 1, rearm: 15, bomb: { count: 6, dmg: 80, splash: 1, spacing: 0.6 },
    weapon: { dmg: 80, range: 1, rate: 15, warhead: 'artillery', proj: 'bomb' }, req: ['tech'],
  },
  gunboat: {
    name: 'Patrul kemasi', desc: "Tez kema. Pulemyoti havo nişonlariga ham otadi.",
    cat: 'naval', cost: 600, hp: 360, speed: 72, armor: 'light', sight: 7, radius: 12, naval: true, turret: true,
    weapon: { dmg: 18, range: 5.5, rate: 0.4, warhead: 'bullet', proj: 'bullet', canAir: true }, req: [],
  },
  // --- Koloniya obyektlari (Tadqiqot markazidan keyin, faqat o'z koloniyasida) ---
  cryo: {
    name: 'Kriyo tank', desc: "Muzli Şimol obyekti. Muzlatuvçi nur: sekundiga 40 zarar va 50% sekinlaştiriş; 3 soniya uzluksiz urilgan nişon 2 soniya muzlab qoladi (yurolmaydi, otolmaydi).",
    cat: 'vehicle', cost: 1100, hp: 650, speed: 54, armor: 'heavy', sight: 6, radius: 12, turret: true, faction: 0, colony: 'arctic',
    weapon: { dmg: 16, range: 5.5, rate: 0.4, warhead: 'cryo', proj: 'cryo', slow: 0.5, freeze: { after: 3, dur: 2 } }, req: ['tech'],
  },
  drone: {
    name: "Dron tödasi", desc: "Osmon porti obyekti. 3 ta kiçik tez dron: har zarbada uçtasi 10 dan uradi. 4 zarbadan keyin Aerodromga qaytib qayta qurollanadi.",
    cat: 'air', cost: 700, hp: 140, speed: 160, armor: 'light', sight: 6, radius: 10, air: true, plane: true, faction: 0, colony: 'sky',
    ammo: 4, rearm: 6,
    weapon: { dmg: 10, range: 4, rate: 0.5, warhead: 'bullet', proj: 'bullet', burst: 3, canAir: true }, req: ['tech'],
  },
  medic: {
    name: 'Kvadrokopter', desc: "Vohalar obyekti. Qurolsiz past uçadigan ta'mir droni; 3 katak içidagi öz piyoda robotlarini sekundiga 12 HP ta'mirlaydi. Yerdagi qurollar ura olmaydi, faqat havoga otadiganlar.",
    cat: 'infantry', cost: 400, hp: 100, speed: 48, armor: 'robot', sight: 5, radius: 5, infantry: true, air: true, hover: 14, faction: 1, colony: 'oasis',
    healer: { rate: 12, radius: 3 }, req: ['tech'],
  },
  rtruck: {
    name: 'Raketa yuk maşinasi', desc: "Çöl karvoni obyekti. 8 ta raketa zalpi (45 dan, masofa 8), söng 8 soniya qayta öqlaydi. Vertolyotlarga ham otadi.",
    cat: 'vehicle', cost: 1200, hp: 420, speed: 64, armor: 'light', sight: 7, radius: 12, turret: true, faction: 1, colony: 'caravan',
    weapon: { dmg: 45, range: 8, rate: 0.18, warhead: 'rocket', proj: 'rocket', speed: 300, salvo: 8, reload: 8, canAir: true }, req: ['tech'],
  },
  // --- Laboratoriya kemalari ---
  cruiser: {
    name: 'Radar kreyseri', desc: "Havo hujumidan himoya kemasi: zenit raketalari faqat havo nişonlariga. Juda uzoqni köradi va 8 katak içidagi suvosti kemalarini foş qiladi.",
    cat: 'naval', cost: 1800, hp: 800, speed: 50, armor: 'heavy', sight: 14, radius: 17, naval: true, turret: true, faction: 0, detect: 8,
    weapon: { dmg: 40, range: 8, rate: 1.2, warhead: 'rocket', proj: 'rocket', speed: 380, canAir: true, airOnly: true }, req: ['tech'],
  },
  sub: {
    name: 'Legion suvosti kemasi', desc: "Suv ostida körinmas. Torpedasi kemalar va qirğoqdagi binolarga 140 zarar beradi. Otgandan keyin 3 soniya körinib qoladi; yaqin (2 katak) duşman yoki Radar kreyseri foş qiladi.",
    cat: 'naval', cost: 1300, hp: 500, speed: 56, armor: 'light', sight: 7, radius: 13, naval: true, faction: 1, sub: true,
    weapon: { dmg: 140, range: 6, rate: 3.5, warhead: 'torpedo', proj: 'torpedo', speed: 170, torpedo: true }, req: ['tech'],
  },
  destroyer: {
    name: 'Esminets', desc: "Oğir kema, qirğoqni uzoqdan öqqa tutadi.",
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
  normal: { name: "Örta", income: 1.0,  build: 1.0, firstWave: 240, wave: 7,  waveGrow: 2, waveMax: 18, credits: 5000 },
  hard:   { name: 'Qiyin', income: 1.35, build: 1.25, firstWave: 170, wave: 9, waveGrow: 3, waveMax: 26, credits: 7000 },
};

TB.MAP_SIZES = { small: 48, medium: 64, large: 80 };
