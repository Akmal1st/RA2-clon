// Temir Bo'ron — o'yin sozlamalari va birliklar/binolar ta'riflari
'use strict';
const TB = (window.TB = window.TB || {});

TB.VERSION = '1.0.0';
TB.TILE = 32;
TB.TICK = 1 / 30;

// Yer turlari
TB.T = { GRASS: 0, SAND: 1, WATER: 2, ROCK: 3, TREE: 4 };
TB.PASSABLE = [true, true, false, false, false];
TB.BUILDABLE = [true, true, false, false, false];

TB.TEAMS = [
  { name: "Shimoliy Ittifoq", color: '#3d8fe0', dark: '#1c4b80', light: '#9ccbff', mini: '#4da3ff' },
  { name: "Qizil Qum Legioni", color: '#d9473b', dark: '#7a1f18', light: '#ffa197', mini: '#ff5a4a' },
];

// Jangovar kallak turlari va zirhga nisbatan samaradorlik
TB.WARHEAD = {
  bullet:    { none: 1.0,  light: 0.6, heavy: 0.25, building: 0.25 },
  rocket:    { none: 0.3,  light: 1.0, heavy: 1.0,  building: 0.75 },
  shell:     { none: 0.45, light: 0.9, heavy: 1.0,  building: 0.9 },
  artillery: { none: 1.0,  light: 0.8, heavy: 0.55, building: 1.1 },
};

TB.BUILDINGS = {
  hq: {
    name: 'Shtab', desc: "Bazaning yuragi. Binolarni quradi.",
    w: 3, h: 3, hp: 1600, cost: 2500, power: 15, armor: 'building', sight: 7,
    req: [], buildable: false,
  },
  power: {
    name: 'Elektr stansiyasi', desc: "Bazani energiya bilan ta'minlaydi (+100).",
    w: 2, h: 2, hp: 500, cost: 300, power: 100, armor: 'building', sight: 4, req: [],
  },
  refinery: {
    name: 'Ruda zavodi', desc: "Rudani pulga aylantiradi. Bitta yig'uvchi bilan keladi.",
    w: 3, h: 3, hp: 900, cost: 1600, power: -30, armor: 'building', sight: 5, req: ['power'],
  },
  barracks: {
    name: 'Kazarma', desc: "Piyoda askarlarni tayyorlaydi.",
    w: 2, h: 2, hp: 550, cost: 400, power: -20, armor: 'building', sight: 5, req: ['power'],
    produces: 'infantry',
  },
  factory: {
    name: 'Texnika zavodi', desc: "Tank va mashinalarni ishlab chiqaradi.",
    w: 3, h: 3, hp: 1100, cost: 1800, power: -40, armor: 'building', sight: 5, req: ['refinery'],
    produces: 'vehicle',
  },
  radar: {
    name: 'Radar', desc: "Mini-xaritani yoqadi. Artilleriyaga ruxsat beradi.",
    w: 2, h: 2, hp: 700, cost: 900, power: -50, armor: 'building', sight: 9, req: ['refinery'],
  },
  turret: {
    name: 'Pulemyot minorasi', desc: "Piyodalarga qarshi mudofaa.",
    w: 1, h: 1, hp: 450, cost: 500, power: -10, armor: 'building', sight: 6, req: ['barracks'],
    weapon: { dmg: 16, range: 5.5, rate: 0.35, warhead: 'bullet', proj: 'bullet' }, turret: true,
  },
  cannon: {
    name: "To'p minorasi", desc: "Texnikaga qarshi kuchli mudofaa.",
    w: 1, h: 1, hp: 650, cost: 900, power: -25, armor: 'building', sight: 7, req: ['factory'],
    weapon: { dmg: 55, range: 6.5, rate: 1.7, warhead: 'shell', proj: 'shell', speed: 420 }, turret: true,
  },
  tech: {
    name: 'Tadqiqot markazi', desc: "Og'ir tank va ilg'or texnologiyalar.",
    w: 2, h: 2, hp: 800, cost: 1500, power: -100, armor: 'building', sight: 5, req: ['radar'],
  },
};
TB.BUILD_ORDER = ['power', 'refinery', 'barracks', 'factory', 'radar', 'turret', 'cannon', 'tech'];

TB.UNITS = {
  rifle: {
    name: 'Avtomatchi', desc: "Arzon piyoda. Piyodalarga qarshi yaxshi.",
    cat: 'infantry', cost: 100, hp: 100, speed: 42, armor: 'none', sight: 5, radius: 5, infantry: true,
    weapon: { dmg: 14, range: 4, rate: 0.9, warhead: 'bullet', proj: 'bullet' }, req: [],
  },
  rocket: {
    name: 'Raketachi', desc: "Texnika va binolarga qarshi samarali.",
    cat: 'infantry', cost: 300, hp: 90, speed: 38, armor: 'none', sight: 6, radius: 5, infantry: true,
    weapon: { dmg: 46, range: 5.5, rate: 2.2, warhead: 'rocket', proj: 'rocket', speed: 280 }, req: [],
  },
  scout: {
    name: 'Razvedka mashinasi', desc: "Tez, yengil zirhli. Pulemyot bilan.",
    cat: 'vehicle', cost: 500, hp: 220, speed: 92, armor: 'light', sight: 8, radius: 9, turret: true,
    weapon: { dmg: 13, range: 4.5, rate: 0.45, warhead: 'bullet', proj: 'bullet' }, req: [],
  },
  ltank: {
    name: 'Yengil tank', desc: "Universal jangovar tank.",
    cat: 'vehicle', cost: 700, hp: 360, speed: 62, armor: 'heavy', sight: 6, radius: 11, turret: true,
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
    name: "Ko'chma shtab", desc: "Yangi joyda Shtabga aylanadi (D tugmasi).",
    cat: 'vehicle', cost: 2500, hp: 1000, speed: 34, armor: 'heavy', sight: 5, radius: 14, req: [],
  },
};

TB.PRODUCER = { building: 'hq', infantry: 'barracks', vehicle: 'factory' };

TB.DIFFICULTY = {
  easy:   { name: 'Oson',  income: 0.75, build: 0.8, firstWave: 330, wave: 5,  waveGrow: 1, waveMax: 12, credits: 4000 },
  normal: { name: "O'rta", income: 1.0,  build: 1.0, firstWave: 240, wave: 7,  waveGrow: 2, waveMax: 18, credits: 5000 },
  hard:   { name: 'Qiyin', income: 1.35, build: 1.25, firstWave: 170, wave: 9, waveGrow: 3, waveMax: 26, credits: 7000 },
};

TB.MAP_SIZES = { small: 48, medium: 64, large: 80 };
